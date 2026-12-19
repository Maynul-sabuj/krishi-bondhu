import { Router } from "express";
import { normalizePhone, issueOtp, checkOtp, signToken, requireAuth } from "../auth.js";
import { isRealSms, otpText, sendSms, smsBlocked } from "../sms.js";

// Lenders can read credit data and admins verify experts, so neither can self-register.
const SIGNUP_ROLES = ["farmer", "buyer", "worker", "expert"];

export default function authRoutes(db) {
  const r = Router();

  r.post("/request-otp", async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ error: "Enter a valid Bangladesh mobile number" });
    const real = isRealSms();
    // Without TRUST_PROXY, a hosted server sees only its proxy's address, so a per-network cap would block everyone.
    const ip = process.env.NODE_ENV === "production" && !process.env.TRUST_PROXY ? null : req.ip ?? null;
    if (real) {
      const blocked = await smsBlocked(db, phone, ip);
      if (blocked) return res.status(429).set("Retry-After", String(blocked.retryAfterSeconds)).json(blocked);
    }
    const code = await issueOtp(db, phone);
    const sent = await sendSms(phone, otpText(code));
    if (real) await db.run("INSERT INTO sms_log (phone, ip, ok) VALUES (?, ?, ?)", phone, ip, sent.ok ? 1 : 0);
    if (!sent.ok) {
      console.error(`[sms] failed for ${phone.slice(0, 3)}****${phone.slice(-4)}: ${sent.error}`);
      return res.status(502).json({ error: "We could not send the SMS. Please try again in a moment." });
    }
    const out = { ok: true, expiresInSeconds: 300 };
    // The code goes on screen only when no real SMS is sent: in development, or in a hosted demo (SHOW_DEV_CODES=1).
    if (!real && (process.env.NODE_ENV !== "production" || process.env.SHOW_DEV_CODES === "1")) out.devCode = code;
    res.json(out);
  });

  r.post("/verify-otp", async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (!phone || !(await checkOtp(db, phone, req.body?.code))) {
      return res.status(401).json({ error: "Wrong or expired code" });
    }
    let user = await db.get("SELECT * FROM users WHERE phone = ?", phone);
    if (!user) {
      const { name, gender, district, role } = req.body ?? {};
      if (!name?.trim() || !SIGNUP_ROLES.includes(role)) {
        return res.status(422).json({ error: "New account: name and role are required", needsSignup: true });
      }
      user = await db.get(
        "INSERT INTO users (phone, name, gender, district, role) VALUES (?, ?, ?, ?, ?) ON CONFLICT (phone) DO NOTHING RETURNING *",
        phone, name.trim(), gender ?? null, district ?? null, role
      ) ?? await db.get("SELECT * FROM users WHERE phone = ?", phone); // a simultaneous signup may have won
    }
    res.json({ token: signToken(user), user });
  });

  r.get("/me", requireAuth(db), (req, res) => res.json({ user: req.user }));
  return r;
}
