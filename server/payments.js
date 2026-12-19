// Payments. The bKash flow is SIMULATED: a real bKash merchant integration would replace
// `startCheckout` / `confirmCheckout` in routes/payments.js and keep everything else as it is.
import { createHash, randomBytes, randomInt } from "node:crypto";
import { shift } from "./sql.js";

export const DEMO_PIN = "12345";
export const CHECKOUT_MINUTES = 5;
export const MAX_ATTEMPTS = 3;

// Simulated checkout is on in development, and in production only when explicitly enabled.
export const simulatedPaymentsAllowed = () => process.env.NODE_ENV !== "production" || process.env.SIMULATED_PAYMENTS === "1";

export const maskPhone = (p) => `${p.slice(0, 3)}****${p.slice(-4)}`;
export const newTrxId = () => `BK${randomBytes(5).toString("hex").toUpperCase()}`;
export const newOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const hashOtp = (otp, id) => createHash("sha256").update(`${id}:${otp}`).digest("hex");

// A completed movement that needs no checkout: money paid out to a farmer or refunded to a buyer.
// `db` can be the database or a transaction. Returns the new payment id.
export async function addMoney(db, { orderId, kind, userId, amount, daysAgo = 0 }) {
  const user = await db.get("SELECT phone FROM users WHERE id = ?", userId);
  const row = await db.get(
    `INSERT INTO payments (order_id, kind, user_id, amount, msisdn, status, trx_id, created_at, completed_at)
     VALUES (?, ?, ?, ?, ?, 'completed', ?, ${shift()}, ${shift()}) RETURNING id`,
    orderId, kind, userId, amount, maskPhone(user.phone), newTrxId(), `-${daysAgo} days`, `-${daysAgo} days`
  );
  return row.id;
}
