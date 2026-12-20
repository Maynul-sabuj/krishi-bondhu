// Open auctions for bulk lots. The winning bid becomes a normal order, so escrow and credit apply to it.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { readUpload, saveImage } from "../images.js";
import { notify } from "../notify.js";

const round = (v) => Math.round(v * 100) / 100;
const positive = (v) => Number.isFinite(v) && v > 0;
// A non-numeric id in the URL simply matches nothing (Postgres would otherwise raise a type error).
const toId = (v) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : -1);

export default function auctionRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "buyer"));

  const BIDS = `SELECT b.amount, b.buyer_id, u.name AS buyer_name, b.created_at FROM bids b JOIN users u ON u.id = b.buyer_id
     WHERE b.auction_id = ? ORDER BY b.amount DESC`;
  const byId = (id) => db.get("SELECT * FROM auctions WHERE id = ?", id);

  // End one auction (its row must already be locked by `t`): sell to the top bidder if the reserve is met.
  async function settleLocked(t, a) {
    const top = await t.get(`${BIDS} LIMIT 1`, a.id);
    if (top && top.amount >= a.reserve_price) {
      const listing = await t.get(
        `INSERT INTO listings (farmer_id, crop_bn, crop_en, grade, qty, unit, price, district, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT district FROM users WHERE id = ?), 'sold') RETURNING id`,
        a.farmer_id, a.crop_bn, a.crop_en, a.grade, a.qty, a.unit, top.amount, a.farmer_id
      );
      const order = await t.get(
        "INSERT INTO orders (listing_id, buyer_id, qty, amount) VALUES (?, ?, ?, ?) RETURNING id",
        listing.id, top.buyer_id, a.qty, round(a.qty * top.amount)
      );
      await t.run("UPDATE auctions SET status = 'sold', order_id = ? WHERE id = ?", order.id, a.id);
      await notify(t, a.farmer_id, "auction_sold", { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn });
      await notify(t, top.buyer_id, "auction_won", { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn });
    } else {
      await t.run("UPDATE auctions SET status = 'unsold' WHERE id = ?", a.id);
      await notify(t, a.farmer_id, "auction_unsold", { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn });
    }
  }
  // Lock the auction row, then settle it if it is still live (and, when asked, really expired).
  // Returns false when someone else already ended it.
  const settle = (id, onlyIfExpired) =>
    db.tx(async (t) => {
      const a = await t.get("SELECT * FROM auctions WHERE id = ? FOR UPDATE", id);
      if (!a || a.status !== "live" || (onlyIfExpired && a.ends_at > Date.now())) return false;
      await settleLocked(t, a);
      return true;
    });
  // No scheduler: expired auctions are settled on the next request.
  async function settleExpired() {
    const due = await db.all("SELECT id FROM auctions WHERE status = 'live' AND ends_at <= ?", Date.now());
    for (const a of due) await settle(a.id, true);
  }

  // The reserve price is visible to its owner only.
  async function view(a, user) {
    const bids = await db.all(BIDS, a.id);
    const { reserve_price, ...rest } = a;
    const top = bids[0]?.amount ?? null;
    return {
      ...rest,
      ...(a.farmer_id === user.id && { reserve_price }),
      farmer_name: (await db.get("SELECT name FROM users WHERE id = ?", a.farmer_id)).name,
      has_image: Boolean(await db.get("SELECT 1 AS x FROM product_images WHERE kind = 'auction' AND ref_id = ?", a.id)),
      top_bid: top,
      next_bid: top === null ? a.start_price : round(top + a.step),
      reserve_met: top !== null && top >= reserve_price,
      bid_count: bids.length,
      leading: bids[0]?.buyer_id === user.id,
      bids: bids.slice(0, 5).map((b) => ({ amount: b.amount, buyer_name: b.buyer_name })),
    };
  }

  // Farmers see their own auctions; buyers see all.
  r.get("/", async (req, res) => {
    await settleExpired();
    const rows = await db.all(
      "SELECT * FROM auctions WHERE ?::text = 'buyer' OR farmer_id = ? ORDER BY status = 'live' DESC, id DESC",
      req.user.role, req.user.id
    );
    const auctions = [];
    for (const a of rows) auctions.push(await view(a, req.user));
    res.json({ auctions });
  });

  r.post("/", async (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const { crop_bn, crop_en, grade = "A", qty, unit = "kg", start_price, reserve_price, step, hours } = req.body ?? {};
    if (!crop_bn || !crop_en || !["A", "B", "C"].includes(grade)) return res.status(400).json({ error: "crop and grade are required" });
    if (![qty, start_price, reserve_price, step].every(positive)) {
      return res.status(400).json({ error: "qty, prices and step must be positive numbers" });
    }
    if (reserve_price < start_price) return res.status(400).json({ error: "Reserve price cannot be below the starting price" });
    if (!positive(hours) || hours > 72) return res.status(400).json({ error: "Duration must be up to 72 hours" });
    const photo = req.body?.image ? readUpload(req.body.image) : null;
    if (photo?.error) return res.status(400).json({ error: photo.error });
    const created = await db.tx(async (t) => {
      const row = await t.get(
        `INSERT INTO auctions (farmer_id, crop_bn, crop_en, grade, qty, unit, start_price, reserve_price, step, ends_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
        req.user.id, crop_bn, crop_en, grade, qty, unit, start_price, reserve_price, step, Date.now() + Math.round(hours * 3600_000)
      );
      if (photo) await saveImage(t, "auction", row.id, photo);
      return row;
    });
    res.status(201).json({ auction: await view(await byId(created.id), req.user) });
  });

  r.post("/:id/bids", async (req, res) => {
    if (req.user.role !== "buyer") return res.status(403).json({ error: "Not allowed for this role" });
    await settleExpired();
    const id = toId(req.params.id);
    const amount = req.body?.amount;
    // Check the bid against the current top bid and the end time while the auction row is locked, so two
    // simultaneous bids cannot both pass the same check and the auction cannot be closed under a new bid.
    const result = await db.tx(async (t) => {
      const a = await t.get("SELECT * FROM auctions WHERE id = ? FOR UPDATE", id);
      if (!a) return { status: 404, body: { error: "Auction not found" } };
      if (a.status === "live" && a.ends_at <= Date.now()) await settleLocked(t, a); // ended while we waited
      else if (a.status === "live") {
        const previous = await t.get(`${BIDS} LIMIT 1`, a.id);
        const min = previous ? round(previous.amount + a.step) : a.start_price;
        if (!positive(amount) || amount < min) return { status: 409, body: { error: `Bid must be at least ${min}`, min } };
        await t.run("INSERT INTO bids (auction_id, buyer_id, amount) VALUES (?, ?, ?)", a.id, req.user.id, round(amount));
        const info = { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn, amount: round(amount) };
        await notify(t, a.farmer_id, "auction_bid", info);
        if (previous && previous.buyer_id !== req.user.id) await notify(t, previous.buyer_id, "auction_outbid", info);
        return { status: 201, id: a.id };
      }
      return { status: 409, body: { error: "This auction has ended" } };
    });
    if (result.status !== 201) return res.status(result.status).json(result.body);
    res.status(201).json({ auction: await view(await byId(result.id), req.user) });
  });

  r.post("/:id/close", async (req, res) => {
    const id = toId(req.params.id);
    const a = await byId(id);
    if (!a || a.farmer_id !== req.user.id) return res.status(404).json({ error: "Auction not found" });
    // settle() re-checks the status under the row lock, so a concurrent bid-expiry or double close cannot settle twice.
    if (!(await settle(id, false))) return res.status(409).json({ error: "This auction has ended" });
    res.json({ auction: await view(await byId(id), req.user) });
  });

  return r;
}
