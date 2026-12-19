// Buyer requests: a buyer says what they need and at what price; farmers offer stock from a listing;
// the buyer accepts one offer, which creates a normal order at the buyer's price.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { AVAILABLE_SQL } from "./orders.js";

const MAX_OPEN = 5;
// A non-numeric id in the URL simply matches nothing (Postgres would otherwise raise a type error).
const toId = (v) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : -1);

export default function requestRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "buyer", "farmer"));

  const REQ = `SELECT q.*, b.name AS buyer_name FROM buyer_requests q JOIN users b ON b.id = q.buyer_id`;
  const reqById = (id, d = db) => d.get(`${REQ} WHERE q.id = ?`, id);
  const OFFER = `SELECT o.*, f.name AS farmer_name, f.district AS farmer_district, l.price AS listing_price
    FROM request_offers o JOIN users f ON f.id = o.farmer_id JOIN listings l ON l.id = o.listing_id`;
  const left = async (d, listingId) => (await d.get(`SELECT ${AVAILABLE_SQL} AS qty FROM listings l WHERE l.id = ?`, listingId)).qty;
  const role = (req, res, want) => (req.user.role === want ? true : (res.status(403).json({ error: "Not allowed for this role" }), false));
  // Every state change of a request happens in a transaction that first locks the request row.
  const lockReq = (t, id) => t.get("SELECT * FROM buyer_requests WHERE id = ? FOR UPDATE", id);
  const declinePending = async (t, q, name) => {
    for (const o of await t.all("SELECT * FROM request_offers WHERE request_id = ? AND status = 'pending'", q.id)) {
      await t.run("UPDATE request_offers SET status = 'declined' WHERE id = ?", o.id);
      await notify(t, o.farmer_id, "offer_declined", { id: q.id, name, crop: q.crop_en });
    }
  };

  r.get("/", async (req, res) => {
    if (req.user.role === "buyer") {
      const requests = [];
      for (const q of await db.all(`${REQ} WHERE q.buyer_id = ? ORDER BY q.id DESC`, req.user.id)) {
        requests.push({ ...q, offers: await db.all(`${OFFER} WHERE o.request_id = ? ORDER BY o.id`, q.id) });
      }
      return res.json({ requests });
    }
    const requests = [];
    for (const q of await db.all(`${REQ} WHERE q.status = 'open' ORDER BY q.id DESC`)) {
      requests.push({
        ...q,
        my_offer: (await db.get("SELECT id, qty, status FROM request_offers WHERE request_id = ? AND farmer_id = ? ORDER BY id DESC LIMIT 1", q.id, req.user.id)) ?? null,
      });
    }
    res.json({ requests });
  });

  r.post("/", async (req, res) => {
    if (!role(req, res, "buyer")) return;
    const { crop_en, qty, offer_price, needed_by } = req.body ?? {};
    if (typeof crop_en !== "string" || !crop_en.trim() || crop_en.trim().length > 60) return res.status(400).json({ error: "crop is required (up to 60 characters)" });
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) return res.status(400).json({ error: "qty must be between 0 and 100000" });
    if (!Number.isFinite(offer_price) || offer_price <= 0 || offer_price > 100000) return res.status(400).json({ error: "offer_price must be a positive number" });
    if (needed_by != null && needed_by !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(needed_by)) return res.status(400).json({ error: "needed_by must be a date (YYYY-MM-DD)" });
    // The open-request limit is checked and the insert done under a lock on the buyer's user row.
    const made = await db.tx(async (t) => {
      await t.get("SELECT id FROM users WHERE id = ? FOR UPDATE", req.user.id);
      const open = (await t.get("SELECT COUNT(*) AS n FROM buyer_requests WHERE buyer_id = ? AND status = 'open'", req.user.id)).n;
      if (open >= MAX_OPEN) return null;
      return t.get("INSERT INTO buyer_requests (buyer_id, crop_en, qty, offer_price, needed_by) VALUES (?, ?, ?, ?, ?) RETURNING id", req.user.id, crop_en.trim(), qty, offer_price, needed_by || null);
    });
    if (!made) return res.status(409).json({ error: `You already have ${MAX_OPEN} open requests` });
    res.status(201).json({ request: await reqById(made.id) });
  });

  // Buyer closes a request; pending offers are declined.
  r.post("/:id/close", async (req, res) => {
    if (!role(req, res, "buyer")) return;
    const result = await db.tx(async (t) => {
      const q = await lockReq(t, toId(req.params.id));
      if (!q || q.buyer_id !== req.user.id) return { status: 404, body: { error: "Request not found" } };
      if (q.status !== "open") return { status: 409, body: { error: "Request is already closed" } };
      await t.run("UPDATE buyer_requests SET status = 'closed' WHERE id = ?", q.id);
      await declinePending(t, q, req.user.name);
      return { status: 200, body: { request: await reqById(q.id, t) } };
    });
    res.status(result.status).json(result.body);
  });

  // Farmer offers stock from one of their listings, at the buyer's price.
  r.post("/:id/offers", async (req, res) => {
    if (!role(req, res, "farmer")) return;
    const { listing_id, qty } = req.body ?? {};
    const result = await db.tx(async (t) => {
      const locked = await lockReq(t, toId(req.params.id));
      if (!locked || locked.status !== "open") return { status: 404, body: { error: "Request not found" } };
      const q = await reqById(locked.id, t);
      if (!Number.isInteger(listing_id) || !Number.isFinite(qty) || qty <= 0) return { status: 400, body: { error: "listing_id and a positive qty are required" } };
      const l = await t.get("SELECT * FROM listings WHERE id = ? AND farmer_id = ? AND status = 'active'", listing_id, req.user.id);
      if (!l) return { status: 404, body: { error: "Listing not found" } };
      if (l.crop_en.toLowerCase() !== q.crop_en.toLowerCase() || l.unit !== q.unit) return { status: 409, body: { error: "That listing is a different crop or unit" } };
      if (qty > q.qty) return { status: 409, body: { error: "You cannot offer more than the buyer asked for", max: q.qty } };
      const avail = await left(t, l.id);
      if (qty > avail) return { status: 409, body: { error: "Not enough quantity left", available: avail } };
      if (await t.get("SELECT 1 FROM request_offers WHERE request_id = ? AND farmer_id = ? AND status = 'pending'", q.id, req.user.id)) {
        return { status: 409, body: { error: "You already have an offer on this request" } };
      }
      const info = await t.get("INSERT INTO request_offers (request_id, farmer_id, listing_id, qty) VALUES (?, ?, ?, ?) RETURNING id", q.id, req.user.id, l.id, qty);
      await notify(t, q.buyer_id, "offer_new", { id: q.id, name: req.user.name, crop: q.crop_en });
      return { status: 201, body: { offer: await t.get(`${OFFER} WHERE o.id = ?`, info.id) } };
    });
    res.status(result.status).json(result.body);
  });

  r.post("/:id/offers/:offerId/:action", async (req, res) => {
    if (!role(req, res, "buyer")) return;
    const { action } = req.params;
    // Lock the request row first: it serialises accept / decline / close on the same request, so only one
    // offer can be accepted. For an accept the listing row is locked too before stock is checked.
    const result = await db.tx(async (t) => {
      const q = await lockReq(t, toId(req.params.id));
      if (!q || q.buyer_id !== req.user.id) return { status: 404, body: { error: "Request not found" } };
      const offer = await t.get("SELECT * FROM request_offers WHERE id = ? AND request_id = ?", toId(req.params.offerId), q.id);
      if (!offer) return { status: 404, body: { error: "Offer not found" } };
      if (!["accept", "decline"].includes(action)) return { status: 404, body: { error: "Unknown action" } };
      if (offer.status !== "pending" || q.status !== "open") return { status: 409, body: { error: "This offer can no longer be decided" } };

      if (action === "decline") {
        await t.run("UPDATE request_offers SET status = 'declined' WHERE id = ?", offer.id);
        await notify(t, offer.farmer_id, "offer_declined", { id: q.id, name: req.user.name, crop: q.crop_en });
        return { status: 200, body: { ok: true } };
      }
      const listing = await t.get("SELECT status FROM listings WHERE id = ? FOR UPDATE", offer.listing_id);
      const avail = await left(t, offer.listing_id);
      if (listing.status !== "active" || offer.qty > avail) return { status: 409, body: { error: "The farmer no longer has enough stock" } };
      const amount = Math.round(offer.qty * q.offer_price * 100) / 100;
      const order = await t.get("INSERT INTO orders (listing_id, buyer_id, qty, amount) VALUES (?, ?, ?, ?) RETURNING id", offer.listing_id, req.user.id, offer.qty, amount);
      await t.run("INSERT INTO order_events (order_id, status) VALUES (?, 'placed')", order.id);
      if (offer.qty === avail) await t.run("UPDATE listings SET status = 'sold' WHERE id = ?", offer.listing_id);
      await t.run("UPDATE request_offers SET status = 'accepted' WHERE id = ?", offer.id);
      await t.run("UPDATE buyer_requests SET status = 'fulfilled' WHERE id = ?", q.id);
      await notify(t, offer.farmer_id, "offer_accepted", { id: order.id, name: req.user.name, crop: q.crop_en });
      await declinePending(t, q, req.user.name);
      return { status: 200, body: { ok: true, order_id: order.id } };
    });
    res.status(result.status).json(result.body);
  });

  return r;
}
