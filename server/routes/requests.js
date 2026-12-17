// Buyer requests: a buyer says what they need and at what price; farmers offer stock from a listing;
// the buyer accepts one offer, which creates a normal order at the buyer's price.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { AVAILABLE_SQL } from "./orders.js";

const MAX_OPEN = 5;

export default function requestRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "buyer", "farmer"));

  const REQ = `SELECT q.*, b.name AS buyer_name FROM buyer_requests q JOIN users b ON b.id = q.buyer_id`;
  const reqById = db.prepare(`${REQ} WHERE q.id = ?`);
  const OFFER = `SELECT o.*, f.name AS farmer_name, f.district AS farmer_district, l.price AS listing_price
    FROM request_offers o JOIN users f ON f.id = o.farmer_id JOIN listings l ON l.id = o.listing_id`;
  const left = db.prepare(`SELECT ${AVAILABLE_SQL} AS qty FROM listings l WHERE l.id = ?`);
  const role = (req, res, want) => (req.user.role === want ? true : (res.status(403).json({ error: "Not allowed for this role" }), false));

  r.get("/", (req, res) => {
    if (req.user.role === "buyer") {
      const requests = db.prepare(`${REQ} WHERE q.buyer_id = ? ORDER BY q.id DESC`).all(req.user.id).map((q) => ({
        ...q, offers: db.prepare(`${OFFER} WHERE o.request_id = ? ORDER BY o.id`).all(q.id),
      }));
      return res.json({ requests });
    }
    const requests = db.prepare(`${REQ} WHERE q.status = 'open' ORDER BY q.id DESC`).all().map((q) => ({
      ...q, my_offer: db.prepare("SELECT id, qty, status FROM request_offers WHERE request_id = ? AND farmer_id = ? ORDER BY id DESC LIMIT 1").get(q.id, req.user.id) ?? null,
    }));
    res.json({ requests });
  });

  r.post("/", (req, res) => {
    if (!role(req, res, "buyer")) return;
    const { crop_en, qty, offer_price, needed_by } = req.body ?? {};
    if (typeof crop_en !== "string" || !crop_en.trim() || crop_en.trim().length > 60) return res.status(400).json({ error: "crop is required (up to 60 characters)" });
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) return res.status(400).json({ error: "qty must be between 0 and 100000" });
    if (!Number.isFinite(offer_price) || offer_price <= 0 || offer_price > 100000) return res.status(400).json({ error: "offer_price must be a positive number" });
    if (needed_by != null && needed_by !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(needed_by)) return res.status(400).json({ error: "needed_by must be a date (YYYY-MM-DD)" });
    const open = db.prepare("SELECT COUNT(*) AS n FROM buyer_requests WHERE buyer_id = ? AND status = 'open'").get(req.user.id).n;
    if (open >= MAX_OPEN) return res.status(409).json({ error: `You already have ${MAX_OPEN} open requests` });
    const info = db.prepare("INSERT INTO buyer_requests (buyer_id, crop_en, qty, offer_price, needed_by) VALUES (?, ?, ?, ?, ?)")
      .run(req.user.id, crop_en.trim(), qty, offer_price, needed_by || null);
    res.status(201).json({ request: reqById.get(info.lastInsertRowid) });
  });

  // Buyer closes a request; pending offers are declined.
  r.post("/:id/close", (req, res) => {
    if (!role(req, res, "buyer")) return;
    const q = reqById.get(req.params.id);
    if (!q || q.buyer_id !== req.user.id) return res.status(404).json({ error: "Request not found" });
    if (q.status !== "open") return res.status(409).json({ error: "Request is already closed" });
    db.prepare("UPDATE buyer_requests SET status = 'closed' WHERE id = ?").run(q.id);
    for (const o of db.prepare("SELECT * FROM request_offers WHERE request_id = ? AND status = 'pending'").all(q.id)) {
      db.prepare("UPDATE request_offers SET status = 'declined' WHERE id = ?").run(o.id);
      notify(db, o.farmer_id, "offer_declined", { id: q.id, name: req.user.name, crop: q.crop_en });
    }
    res.json({ request: reqById.get(q.id) });
  });

  // Farmer offers stock from one of their listings, at the buyer's price.
  r.post("/:id/offers", (req, res) => {
    if (!role(req, res, "farmer")) return;
    const q = reqById.get(req.params.id);
    if (!q || q.status !== "open") return res.status(404).json({ error: "Request not found" });
    const { listing_id, qty } = req.body ?? {};
    if (!Number.isInteger(listing_id) || !Number.isFinite(qty) || qty <= 0) return res.status(400).json({ error: "listing_id and a positive qty are required" });
    const l = db.prepare("SELECT * FROM listings WHERE id = ? AND farmer_id = ? AND status = 'active'").get(listing_id, req.user.id);
    if (!l) return res.status(404).json({ error: "Listing not found" });
    if (l.crop_en.toLowerCase() !== q.crop_en.toLowerCase() || l.unit !== q.unit) return res.status(409).json({ error: "That listing is a different crop or unit" });
    if (qty > q.qty) return res.status(409).json({ error: "You cannot offer more than the buyer asked for", max: q.qty });
    const avail = left.get(l.id).qty;
    if (qty > avail) return res.status(409).json({ error: "Not enough quantity left", available: avail });
    if (db.prepare("SELECT 1 FROM request_offers WHERE request_id = ? AND farmer_id = ? AND status = 'pending'").get(q.id, req.user.id)) {
      return res.status(409).json({ error: "You already have an offer on this request" });
    }
    const info = db.prepare("INSERT INTO request_offers (request_id, farmer_id, listing_id, qty) VALUES (?, ?, ?, ?)").run(q.id, req.user.id, l.id, qty);
    notify(db, q.buyer_id, "offer_new", { id: q.id, name: req.user.name, crop: q.crop_en });
    res.status(201).json({ offer: db.prepare(`${OFFER} WHERE o.id = ?`).get(info.lastInsertRowid) });
  });

  r.post("/:id/offers/:offerId/:action", (req, res) => {
    if (!role(req, res, "buyer")) return;
    const q = reqById.get(req.params.id);
    if (!q || q.buyer_id !== req.user.id) return res.status(404).json({ error: "Request not found" });
    const offer = db.prepare("SELECT * FROM request_offers WHERE id = ? AND request_id = ?").get(req.params.offerId, q.id);
    if (!offer) return res.status(404).json({ error: "Offer not found" });
    const { action } = req.params;
    if (!["accept", "decline"].includes(action)) return res.status(404).json({ error: "Unknown action" });
    if (offer.status !== "pending" || q.status !== "open") return res.status(409).json({ error: "This offer can no longer be decided" });

    if (action === "decline") {
      db.prepare("UPDATE request_offers SET status = 'declined' WHERE id = ?").run(offer.id);
      notify(db, offer.farmer_id, "offer_declined", { id: q.id, name: req.user.name, crop: q.crop_en });
      return res.json({ ok: true });
    }
    const avail = left.get(offer.listing_id).qty;
    const listing = db.prepare("SELECT status FROM listings WHERE id = ?").get(offer.listing_id);
    if (listing.status !== "active" || offer.qty > avail) return res.status(409).json({ error: "The farmer no longer has enough stock" });
    const amount = Math.round(offer.qty * q.offer_price * 100) / 100;
    const info = db.prepare("INSERT INTO orders (listing_id, buyer_id, qty, amount) VALUES (?, ?, ?, ?)").run(offer.listing_id, req.user.id, offer.qty, amount);
    db.prepare("INSERT INTO order_events (order_id, status) VALUES (?, 'placed')").run(info.lastInsertRowid);
    if (offer.qty === avail) db.prepare("UPDATE listings SET status = 'sold' WHERE id = ?").run(offer.listing_id);
    db.prepare("UPDATE request_offers SET status = 'accepted' WHERE id = ?").run(offer.id);
    db.prepare("UPDATE buyer_requests SET status = 'fulfilled' WHERE id = ?").run(q.id);
    notify(db, offer.farmer_id, "offer_accepted", { id: info.lastInsertRowid, name: req.user.name, crop: q.crop_en });
    for (const o of db.prepare("SELECT * FROM request_offers WHERE request_id = ? AND status = 'pending'").all(q.id)) {
      db.prepare("UPDATE request_offers SET status = 'declined' WHERE id = ?").run(o.id);
      notify(db, o.farmer_id, "offer_declined", { id: q.id, name: req.user.name, crop: q.crop_en });
    }
    res.json({ ok: true, order_id: info.lastInsertRowid });
  });

  return r;
}
