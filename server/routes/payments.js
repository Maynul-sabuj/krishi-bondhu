// bKash-style checkout (simulated). Step 1 starts a payment and returns a one-time code (shown on screen
// because there is no SMS yet); step 2 confirms it with that code and the bKash PIN. Success moves the
// order into escrow.
import { Router } from "express";
import { requireAuth, normalizePhone } from "../auth.js";
import { notify } from "../notify.js";
import {
  CHECKOUT_MINUTES, DEMO_PIN, MAX_ATTEMPTS, hashOtp, maskPhone, newOtp, newTrxId, simulatedPaymentsAllowed,
} from "../payments.js";

export default function paymentRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "buyer", "farmer"));

  const order = db.prepare("SELECT o.*, l.farmer_id FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.id = ?");
  const pub = (p) => ({ id: p.id, order_id: p.order_id, kind: p.kind, amount: p.amount, method: p.method, msisdn: p.msisdn, status: p.status, trx_id: p.trx_id, created_at: p.created_at, completed_at: p.completed_at });
  const LIST = `SELECT p.*, l.crop_bn, l.crop_en FROM payments p JOIN orders o ON o.id = p.order_id JOIN listings l ON l.id = o.listing_id
    WHERE p.user_id = ? AND p.status = 'completed' ORDER BY p.id DESC`;

  r.get("/", (req, res) => {
    const payments = db.prepare(LIST).all(req.user.id).map((p) => ({ ...pub(p), crop_bn: p.crop_bn, crop_en: p.crop_en }));
    const sum = (k) => payments.filter((p) => p.kind === k).reduce((a, p) => a + p.amount, 0);
    res.json({ payments, totals: { paid: sum("charge"), received: sum("payout"), refunded: sum("refund") } });
  });

  r.post("/", (req, res) => {
    if (req.user.role !== "buyer") return res.status(403).json({ error: "Only the buyer pays for an order" });
    if (!simulatedPaymentsAllowed()) return res.status(501).json({ error: "Payments are not connected yet" });
    const { order_id } = req.body ?? {};
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ error: "Enter a valid bKash number (01XXXXXXXXX)" });
    const o = Number.isInteger(order_id) ? order.get(order_id) : null;
    if (!o || o.buyer_id !== req.user.id) return res.status(404).json({ error: "Order not found" });
    if (o.status !== "placed") return res.status(409).json({ error: `Cannot pay for an order that is ${o.status}` });
    db.prepare("UPDATE payments SET status = 'expired' WHERE order_id = ? AND kind = 'charge' AND status = 'initiated'").run(o.id);
    const id = db.prepare("INSERT INTO payments (order_id, kind, user_id, amount, msisdn) VALUES (?, 'charge', ?, ?, ?)")
      .run(o.id, req.user.id, o.amount, maskPhone(phone)).lastInsertRowid;
    const otp = newOtp();
    db.prepare("UPDATE payments SET otp_hash = ? WHERE id = ?").run(hashOtp(otp, id), id);
    // Dev/demo only: with real SMS this code would be texted, not returned.
    res.status(201).json({ payment: pub(db.prepare("SELECT * FROM payments WHERE id = ?").get(id)), demo: { otp, pin: DEMO_PIN }, expires_in_minutes: CHECKOUT_MINUTES });
  });

  r.post("/:id/confirm", (req, res) => {
    const p = db.prepare("SELECT * FROM payments WHERE id = ? AND kind = 'charge'").get(req.params.id);
    if (!p || p.user_id !== req.user.id) return res.status(404).json({ error: "Payment not found" });
    if (p.status !== "initiated") return res.status(409).json({ error: `This payment is ${p.status}` });
    const fresh = db.prepare("SELECT 1 FROM payments WHERE id = ? AND created_at >= datetime('now', ?)").get(p.id, `-${CHECKOUT_MINUTES} minutes`);
    if (!fresh) { db.prepare("UPDATE payments SET status = 'expired' WHERE id = ?").run(p.id); return res.status(409).json({ error: "This payment expired. Start again." }); }
    const o = order.get(p.order_id);
    if (o.status !== "placed") { db.prepare("UPDATE payments SET status = 'expired' WHERE id = ?").run(p.id); return res.status(409).json({ error: "The order is no longer waiting for payment" }); }

    const { otp, pin } = req.body ?? {};
    const ok = typeof otp === "string" && hashOtp(otp.trim(), p.id) === p.otp_hash && pin === DEMO_PIN;
    if (!ok) {
      const attempts = p.attempts + 1;
      db.prepare("UPDATE payments SET attempts = ?, status = ? WHERE id = ?").run(attempts, attempts >= MAX_ATTEMPTS ? "failed" : "initiated", p.id);
      return res.status(400).json({ error: attempts >= MAX_ATTEMPTS ? "Too many wrong attempts. Start again." : "Wrong code or PIN", attempts_left: Math.max(0, MAX_ATTEMPTS - attempts) });
    }
    db.exec("BEGIN");
    try {
      db.prepare("UPDATE payments SET status = 'completed', trx_id = ?, otp_hash = NULL, completed_at = datetime('now') WHERE id = ?").run(newTrxId(), p.id);
      db.prepare("UPDATE orders SET status = 'paid_escrow' WHERE id = ?").run(o.id);
      db.prepare("INSERT INTO order_events (order_id, status) VALUES (?, 'paid_escrow')").run(o.id);
      db.exec("COMMIT");
    } catch (e) { db.exec("ROLLBACK"); throw e; }
    notify(db, o.farmer_id, "order_update", { id: o.id, status: "paid_escrow" });
    res.json({ payment: pub(db.prepare("SELECT * FROM payments WHERE id = ?").get(p.id)) });
  });

  return r;
}
