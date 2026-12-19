// bKash-style checkout (simulated). Step 1 starts a payment and returns a one-time code (shown on screen
// because there is no SMS yet); step 2 confirms it with that code and the bKash PIN. Success moves the
// order into escrow.
import { Router } from "express";
import { requireAuth, normalizePhone } from "../auth.js";
import { notify } from "../notify.js";
import { NOW, shift } from "../sql.js";
import {
  CHECKOUT_MINUTES, DEMO_PIN, MAX_ATTEMPTS, hashOtp, maskPhone, newOtp, newTrxId, simulatedPaymentsAllowed,
} from "../payments.js";

const ORDER_SQL = "SELECT o.*, l.farmer_id FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.id = ?";

export default function paymentRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "buyer", "farmer"));

  const pub = (p) => ({ id: p.id, order_id: p.order_id, kind: p.kind, amount: p.amount, method: p.method, msisdn: p.msisdn, status: p.status, trx_id: p.trx_id, created_at: p.created_at, completed_at: p.completed_at });
  const LIST = `SELECT p.*, l.crop_bn, l.crop_en FROM payments p JOIN orders o ON o.id = p.order_id JOIN listings l ON l.id = o.listing_id
    WHERE p.user_id = ? AND p.status = 'completed' ORDER BY p.id DESC`;

  r.get("/", async (req, res) => {
    const payments = (await db.all(LIST, req.user.id)).map((p) => ({ ...pub(p), crop_bn: p.crop_bn, crop_en: p.crop_en }));
    const sum = (k) => payments.filter((p) => p.kind === k).reduce((a, p) => a + p.amount, 0);
    res.json({ payments, totals: { paid: sum("charge"), received: sum("payout"), refunded: sum("refund") } });
  });

  r.post("/", async (req, res) => {
    if (req.user.role !== "buyer") return res.status(403).json({ error: "Only the buyer pays for an order" });
    if (!simulatedPaymentsAllowed()) return res.status(501).json({ error: "Payments are not connected yet" });
    const { order_id } = req.body ?? {};
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ error: "Enter a valid bKash number (01XXXXXXXXX)" });
    // Lock the order so a start cannot interleave with a confirm or a cancel of the same order.
    const out = await db.tx(async (t) => {
      const valid = Number.isInteger(order_id) && order_id > 0 && order_id <= 2147483647;
      if (valid) await t.get("SELECT id FROM orders WHERE id = ? FOR UPDATE", order_id);
      const o = valid ? await t.get(ORDER_SQL, order_id) : null;
      if (!o || o.buyer_id !== req.user.id) return { status: 404, body: { error: "Order not found" } };
      if (o.status !== "placed") return { status: 409, body: { error: `Cannot pay for an order that is ${o.status}` } };
      await t.run("UPDATE payments SET status = 'expired' WHERE order_id = ? AND kind = 'charge' AND status = 'initiated'", o.id);
      const { id } = await t.get("INSERT INTO payments (order_id, kind, user_id, amount, msisdn) VALUES (?, 'charge', ?, ?, ?) RETURNING id", o.id, req.user.id, o.amount, maskPhone(phone));
      const otp = newOtp();
      await t.run("UPDATE payments SET otp_hash = ? WHERE id = ?", hashOtp(otp, id), id);
      const payment = await t.get("SELECT * FROM payments WHERE id = ?", id);
      // Dev/demo only: with real SMS this code would be texted, not returned.
      return { status: 201, body: { payment: pub(payment), demo: { otp, pin: DEMO_PIN }, expires_in_minutes: CHECKOUT_MINUTES } };
    });
    res.status(out.status).json(out.body);
  });

  r.post("/:id/confirm", async (req, res) => {
    const pid = /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null;
    const first = pid == null ? null : await db.get("SELECT * FROM payments WHERE id = ? AND kind = 'charge'", pid);
    if (!first || first.user_id !== req.user.id) return res.status(404).json({ error: "Payment not found" });

    // Lock order, then payment (same order as "start") so attempts, expiry and the order move are race-safe:
    // two simultaneous confirms cannot both succeed, and wrong guesses cannot be raced past the attempt limit.
    const out = await db.tx(async (t) => {
      await t.get("SELECT id FROM orders WHERE id = ? FOR UPDATE", first.order_id);
      const p = await t.get("SELECT * FROM payments WHERE id = ? FOR UPDATE", first.id);
      if (p.status !== "initiated") return { status: 409, body: { error: `This payment is ${p.status}` } };
      const fresh = await t.get(`SELECT 1 AS ok FROM payments WHERE id = ? AND created_at >= ${shift()}`, p.id, `-${CHECKOUT_MINUTES} minutes`);
      if (!fresh) { await t.run("UPDATE payments SET status = 'expired' WHERE id = ?", p.id); return { status: 409, body: { error: "This payment expired. Start again." } }; }
      const o = await t.get(ORDER_SQL, p.order_id);
      if (o.status !== "placed") { await t.run("UPDATE payments SET status = 'expired' WHERE id = ?", p.id); return { status: 409, body: { error: "The order is no longer waiting for payment" } }; }

      const { otp, pin } = req.body ?? {};
      const ok = typeof otp === "string" && hashOtp(otp.trim(), p.id) === p.otp_hash && pin === DEMO_PIN;
      if (!ok) {
        const attempts = p.attempts + 1;
        await t.run("UPDATE payments SET attempts = ?, status = ? WHERE id = ?", attempts, attempts >= MAX_ATTEMPTS ? "failed" : "initiated", p.id);
        return { status: 400, body: { error: attempts >= MAX_ATTEMPTS ? "Too many wrong attempts. Start again." : "Wrong code or PIN", attempts_left: Math.max(0, MAX_ATTEMPTS - attempts) } };
      }
      await t.run(`UPDATE payments SET status = 'completed', trx_id = ?, otp_hash = NULL, completed_at = ${NOW} WHERE id = ?`, newTrxId(), p.id);
      await t.run("UPDATE orders SET status = 'paid_escrow' WHERE id = ?", o.id);
      await t.run("INSERT INTO order_events (order_id, status) VALUES (?, 'paid_escrow')", o.id);
      await notify(t, o.farmer_id, "order_update", { id: o.id, status: "paid_escrow" });
      return { status: 200, body: { payment: pub(await t.get("SELECT * FROM payments WHERE id = ?", p.id)) } };
    });
    res.status(out.status).json(out.body);
  });

  return r;
}
