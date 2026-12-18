// Orders with escrow. Money movement is SIMULATED until a bKash merchant integration exists.
// Paying is done through /api/payments (checkout), not here.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { addMoney } from "../payments.js";

// action -> who may do it, from which statuses, to which status
const ACTIONS = {
  ship: { role: "farmer", from: ["paid_escrow"], to: "in_transit" },
  deliver: { role: "farmer", from: ["in_transit"], to: "delivered" },
  confirm: { role: "buyer", from: ["delivered"], to: "released" }, // releases escrow to the farmer
  cancel: { role: null, from: ["placed", "paid_escrow"], to: "cancelled" }, // either side, before shipping
};

const SELECT = `SELECT o.*, l.farmer_id, l.crop_en, l.crop_bn, l.unit, f.name AS farmer_name, b.name AS buyer_name
  FROM orders o JOIN listings l ON l.id = o.listing_id
  JOIN users f ON f.id = l.farmer_id JOIN users b ON b.id = o.buyer_id`;

// Quantity of a listing not yet taken by a live order.
export const AVAILABLE_SQL = `l.qty - COALESCE((SELECT SUM(qty) FROM orders WHERE listing_id = l.id AND status != 'cancelled'), 0)`;

export default function orderRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "buyer", "farmer"));

  const byId = db.prepare(`${SELECT} WHERE o.id = ?`);
  const logEvent = db.prepare("INSERT INTO order_events (order_id, status) VALUES (?, ?)");
  const events = db.prepare("SELECT status, created_at FROM order_events WHERE order_id = ? ORDER BY id");
  const isParty = (order, user) => order && (order.buyer_id === user.id || order.farmer_id === user.id);
  const available = db.prepare(`SELECT ${AVAILABLE_SQL} AS qty FROM listings l WHERE l.id = ?`);

  r.get("/", (req, res) => {
    const orders = db.prepare(`${SELECT} WHERE o.buyer_id = ? OR l.farmer_id = ? ORDER BY o.id DESC`).all(req.user.id, req.user.id);
    res.json({ orders });
  });

  r.get("/:id", (req, res) => {
    const order = byId.get(req.params.id);
    if (!isParty(order, req.user)) return res.status(404).json({ error: "Order not found" });
    const payments = db.prepare("SELECT id, kind, amount, msisdn, trx_id, completed_at FROM payments WHERE order_id = ? AND status = 'completed' ORDER BY id").all(order.id);
    res.json({ order, events: events.all(order.id), payments });
  });

  r.post("/", (req, res) => {
    if (req.user.role !== "buyer") return res.status(403).json({ error: "Not allowed for this role" });
    const { listing_id, qty } = req.body ?? {};
    if (!Number.isInteger(listing_id) || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: "listing_id and a positive qty are required" });
    }
    const listing = db.prepare("SELECT * FROM listings WHERE id = ? AND status = 'active'").get(listing_id);
    if (!listing) return res.status(404).json({ error: "Listing not found" });
    const left = available.get(listing.id).qty;
    if (qty > left) return res.status(409).json({ error: "Not enough quantity left", available: left });

    const amount = Math.round(qty * listing.price * 100) / 100;
    const info = db
      .prepare("INSERT INTO orders (listing_id, buyer_id, qty, amount) VALUES (?, ?, ?, ?)")
      .run(listing.id, req.user.id, qty, amount);
    logEvent.run(info.lastInsertRowid, "placed");
    if (qty === left) db.prepare("UPDATE listings SET status = 'sold' WHERE id = ?").run(listing.id);
    notify(db, listing.farmer_id, "order_new", { id: info.lastInsertRowid, crop: listing.crop_en, crop_bn: listing.crop_bn });
    res.status(201).json({ order: byId.get(info.lastInsertRowid) });
  });

  r.post("/:id/:action", (req, res) => {
    const order = byId.get(req.params.id);
    if (!isParty(order, req.user)) return res.status(404).json({ error: "Order not found" });
    const { action } = req.params;
    if (!Object.hasOwn(ACTIONS, action)) return res.status(404).json({ error: "Unknown action" });
    const rule = ACTIONS[action];
    if (rule.role && rule.role !== req.user.role) return res.status(403).json({ error: "Not allowed for this role" });
    if (!rule.from.includes(order.status)) {
      return res.status(409).json({ error: `Cannot ${action} an order that is ${order.status}` });
    }
    db.prepare("UPDATE orders SET status = ?, cancelled_by = ? WHERE id = ?").run(
      rule.to,
      action === "cancel" ? req.user.id : null,
      order.id
    );
    logEvent.run(order.id, rule.to);
    // Escrow ends: pay the farmer when the buyer confirms; give the buyer's money back on a cancel after payment.
    if (action === "confirm") addMoney(db, { orderId: order.id, kind: "payout", userId: order.farmer_id, amount: order.amount });
    if (action === "cancel" && order.status === "paid_escrow") addMoney(db, { orderId: order.id, kind: "refund", userId: order.buyer_id, amount: order.amount });
    notify(db, req.user.id === order.buyer_id ? order.farmer_id : order.buyer_id, "order_update", { id: order.id, status: rule.to });
    if (action === "cancel") {
      db.prepare("UPDATE listings SET status = 'active' WHERE id = ? AND status = 'sold'").run(order.listing_id);
    }
    res.json({ order: byId.get(order.id) });
  });

  return r;
}
