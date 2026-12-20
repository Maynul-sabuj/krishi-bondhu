// Orders with escrow. Money movement is SIMULATED until a bKash merchant integration exists.
// Paying is done through /api/payments (checkout), not here.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { addMoney } from "../payments.js";
import { recordPrice } from "../pricing.js";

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

// Route params are text; a non-numeric id can never match a row (Postgres would raise instead of returning nothing).
const idOf = (v) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : null);

export default function orderRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "buyer", "farmer"));

  const isParty = (order, user) => order && (order.buyer_id === user.id || order.farmer_id === user.id);
  const byId = (d, id) => (id == null ? undefined : d.get(`${SELECT} WHERE o.id = ?`, id));
  const logEvent = (d, id, status) => d.run("INSERT INTO order_events (order_id, status) VALUES (?, ?)", id, status);

  r.get("/", async (req, res) => {
    const orders = await db.all(`${SELECT} WHERE o.buyer_id = ? OR l.farmer_id = ? ORDER BY o.id DESC`, req.user.id, req.user.id);
    res.json({ orders });
  });

  r.get("/:id", async (req, res) => {
    const order = await byId(db, idOf(req.params.id));
    if (!isParty(order, req.user)) return res.status(404).json({ error: "Order not found" });
    const payments = await db.all("SELECT id, kind, amount, msisdn, trx_id, completed_at FROM payments WHERE order_id = ? AND status = 'completed' ORDER BY id", order.id);
    const evs = await db.all("SELECT status, created_at FROM order_events WHERE order_id = ? ORDER BY id", order.id);
    res.json({ order, events: evs, payments });
  });

  r.post("/", async (req, res) => {
    if (req.user.role !== "buyer") return res.status(403).json({ error: "Not allowed for this role" });
    const { listing_id, qty } = req.body ?? {};
    if (!Number.isInteger(listing_id) || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: "listing_id and a positive qty are required" });
    }
    // Stock check and insert happen under a lock on the listing row, so two buyers cannot both take the last kilos.
    const out = await db.tx(async (t) => {
      const listing = await t.get("SELECT * FROM listings WHERE id = ? AND status = 'active' FOR UPDATE", listing_id);
      if (!listing) return { status: 404, body: { error: "Listing not found" } };
      const left = (await t.get(`SELECT ${AVAILABLE_SQL} AS qty FROM listings l WHERE l.id = ?`, listing.id)).qty;
      if (qty > left) return { status: 409, body: { error: "Not enough quantity left", available: left } };

      const amount = Math.round(qty * listing.price * 100) / 100;
      const { id } = await t.get("INSERT INTO orders (listing_id, buyer_id, qty, amount) VALUES (?, ?, ?, ?) RETURNING id", listing.id, req.user.id, qty, amount);
      await logEvent(t, id, "placed");
      if (qty === left) await t.run("UPDATE listings SET status = 'sold' WHERE id = ?", listing.id);
      await notify(t, listing.farmer_id, "order_new", { id, crop: listing.crop_en, crop_bn: listing.crop_bn });
      return { status: 201, body: { order: await byId(t, id) } };
    });
    res.status(out.status).json(out.body);
  });

  r.post("/:id/:action", async (req, res) => {
    const id = idOf(req.params.id);
    const first = await byId(db, id); // party, listing and buyer never change, so this unlocked read is safe for access checks
    if (!isParty(first, req.user)) return res.status(404).json({ error: "Order not found" });
    const { action } = req.params;
    if (!Object.hasOwn(ACTIONS, action)) return res.status(404).json({ error: "Unknown action" });
    const rule = ACTIONS[action];
    if (rule.role && rule.role !== req.user.role) return res.status(403).json({ error: "Not allowed for this role" });

    // The status check and the move happen under a lock on the order (and its listing, always in that order, to
    // serialise with new orders), so double clicks and a simultaneous pay/cancel cannot both succeed.
    const out = await db.tx(async (t) => {
      await t.get("SELECT id FROM listings WHERE id = ? FOR UPDATE", first.listing_id);
      await t.get("SELECT id FROM orders WHERE id = ? FOR UPDATE", first.id);
      const order = await byId(t, first.id);
      if (!rule.from.includes(order.status)) {
        return { status: 409, body: { error: `Cannot ${action} an order that is ${order.status}` } };
      }
      await t.run("UPDATE orders SET status = ?, cancelled_by = ? WHERE id = ?", rule.to, action === "cancel" ? req.user.id : null, order.id);
      await logEvent(t, order.id, rule.to);
      // Escrow ends: pay the farmer when the buyer confirms; give the buyer's money back on a cancel after payment.
      if (action === "confirm") {
        await addMoney(t, { orderId: order.id, kind: "payout", userId: order.farmer_id, amount: order.amount });
        await recordPrice(t, { crop_en: order.crop_en, userId: order.farmer_id, price: order.amount / order.qty }); // a finished sale is the best price signal
      }
      if (action === "cancel" && order.status === "paid_escrow") await addMoney(t, { orderId: order.id, kind: "refund", userId: order.buyer_id, amount: order.amount });
      await notify(t, req.user.id === order.buyer_id ? order.farmer_id : order.buyer_id, "order_update", { id: order.id, status: rule.to });
      if (action === "cancel") {
        await t.run("UPDATE listings SET status = 'active' WHERE id = ? AND status = 'sold'", order.listing_id);
      }
      return { status: 200, body: { order: await byId(t, order.id) } };
    });
    res.status(out.status).json(out.body);
  });

  return r;
}
