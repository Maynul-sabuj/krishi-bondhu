// Open auctions for bulk lots. The winning bid becomes a normal order, so escrow and credit apply to it.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";

const round = (v) => Math.round(v * 100) / 100;
const positive = (v) => Number.isFinite(v) && v > 0;

export default function auctionRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "buyer"));

  const byId = db.prepare("SELECT * FROM auctions WHERE id = ?");
  const bidsFor = db.prepare(
    `SELECT b.amount, b.buyer_id, u.name AS buyer_name, b.created_at FROM bids b JOIN users u ON u.id = b.buyer_id
     WHERE b.auction_id = ? ORDER BY b.amount DESC`
  );

  // End one auction: sell to the top bidder if the reserve is met.
  function settle(a) {
    const top = bidsFor.get(a.id);
    db.exec("BEGIN");
    try {
      if (top && top.amount >= a.reserve_price) {
        const listing = db
          .prepare(
            `INSERT INTO listings (farmer_id, crop_bn, crop_en, grade, qty, unit, price, district, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT district FROM users WHERE id = ?), 'sold')`
          )
          .run(a.farmer_id, a.crop_bn, a.crop_en, a.grade, a.qty, a.unit, top.amount, a.farmer_id);
        const order = db
          .prepare("INSERT INTO orders (listing_id, buyer_id, qty, amount) VALUES (?, ?, ?, ?)")
          .run(listing.lastInsertRowid, top.buyer_id, a.qty, round(a.qty * top.amount));
        db.prepare("UPDATE auctions SET status = 'sold', order_id = ? WHERE id = ?").run(order.lastInsertRowid, a.id);
        notify(db, a.farmer_id, "auction_sold", { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn });
        notify(db, top.buyer_id, "auction_won", { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn });
      } else {
        db.prepare("UPDATE auctions SET status = 'unsold' WHERE id = ?").run(a.id);
        notify(db, a.farmer_id, "auction_unsold", { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn });
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  // No scheduler: expired auctions are settled on the next request.
  const settleExpired = () => db.prepare("SELECT * FROM auctions WHERE status = 'live' AND ends_at <= ?").all(Date.now()).forEach(settle);

  // The reserve price is visible to its owner only.
  function view(a, user) {
    const bids = bidsFor.all(a.id);
    const { reserve_price, ...rest } = a;
    const top = bids[0]?.amount ?? null;
    return {
      ...rest,
      ...(a.farmer_id === user.id && { reserve_price }),
      farmer_name: db.prepare("SELECT name FROM users WHERE id = ?").get(a.farmer_id).name,
      top_bid: top,
      next_bid: top === null ? a.start_price : round(top + a.step),
      reserve_met: top !== null && top >= reserve_price,
      bid_count: bids.length,
      leading: bids[0]?.buyer_id === user.id,
      bids: bids.slice(0, 5).map((b) => ({ amount: b.amount, buyer_name: b.buyer_name })),
    };
  }

  // Farmers see their own auctions; buyers see all.
  r.get("/", (req, res) => {
    settleExpired();
    const rows = db
      .prepare("SELECT * FROM auctions WHERE ? = 'buyer' OR farmer_id = ? ORDER BY status = 'live' DESC, id DESC")
      .all(req.user.role, req.user.id);
    res.json({ auctions: rows.map((a) => view(a, req.user)) });
  });

  r.post("/", (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const { crop_bn, crop_en, grade = "A", qty, unit = "kg", start_price, reserve_price, step, hours } = req.body ?? {};
    if (!crop_bn || !crop_en || !["A", "B", "C"].includes(grade)) return res.status(400).json({ error: "crop and grade are required" });
    if (![qty, start_price, reserve_price, step].every(positive)) {
      return res.status(400).json({ error: "qty, prices and step must be positive numbers" });
    }
    if (reserve_price < start_price) return res.status(400).json({ error: "Reserve price cannot be below the starting price" });
    if (!positive(hours) || hours > 72) return res.status(400).json({ error: "Duration must be up to 72 hours" });
    const info = db
      .prepare(
        `INSERT INTO auctions (farmer_id, crop_bn, crop_en, grade, qty, unit, start_price, reserve_price, step, ends_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.user.id, crop_bn, crop_en, grade, qty, unit, start_price, reserve_price, step, Date.now() + Math.round(hours * 3600_000));
    res.status(201).json({ auction: view(byId.get(info.lastInsertRowid), req.user) });
  });

  r.post("/:id/bids", (req, res) => {
    if (req.user.role !== "buyer") return res.status(403).json({ error: "Not allowed for this role" });
    settleExpired();
    const a = byId.get(req.params.id);
    if (!a) return res.status(404).json({ error: "Auction not found" });
    if (a.status !== "live") return res.status(409).json({ error: "This auction has ended" });
    const amount = req.body?.amount;
    const min = view(a, req.user).next_bid;
    if (!positive(amount) || amount < min) return res.status(409).json({ error: `Bid must be at least ${min}`, min });
    const previous = bidsFor.get(a.id);
    db.prepare("INSERT INTO bids (auction_id, buyer_id, amount) VALUES (?, ?, ?)").run(a.id, req.user.id, round(amount));
    const info = { id: a.id, crop: a.crop_en, crop_bn: a.crop_bn, amount: round(amount) };
    notify(db, a.farmer_id, "auction_bid", info);
    if (previous && previous.buyer_id !== req.user.id) notify(db, previous.buyer_id, "auction_outbid", info);
    res.status(201).json({ auction: view(a, req.user) });
  });

  r.post("/:id/close", (req, res) => {
    const a = byId.get(req.params.id);
    if (!a || a.farmer_id !== req.user.id) return res.status(404).json({ error: "Auction not found" });
    if (a.status !== "live") return res.status(409).json({ error: "This auction has ended" });
    settle(a);
    res.json({ auction: view(byId.get(a.id), req.user) });
  });

  return r;
}
