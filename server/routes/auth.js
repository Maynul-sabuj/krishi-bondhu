import { Router } from "express";
import { normalizePhone, issueOtp, checkOtp, signToken, requireAuth } from "../auth.js";
import { NOW } from "../sql.js";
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
      const app = await db.get("SELECT status FROM lender_applications WHERE phone = ?", phone);
      if (app?.status === "pending") return res.status(403).json({ error: "Your lender application is waiting for admin approval.", code: "lender_pending" });
      if (app?.status === "rejected") return res.status(403).json({ error: "Your lender application was not approved. Contact the Krishi Bondhu team.", code: "lender_rejected" });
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

  // A microfinance institution applies for a lender account. The phone is proved with an OTP, then an admin decides.
  r.post("/lender-apply", async (req, res) => {
    const b = req.body ?? {};
    const phone = normalizePhone(b.phone);
    const text = (v, max) => (typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null);
    const org = text(b.org_name, 100), contact = text(b.contact_name, 80), lic = text(b.license_no, 60), place = text(b.place, 80);
    if (!phone) return res.status(400).json({ error: "Enter a valid Bangladesh mobile number" });
    if (!org || !contact || !lic || !place) return res.status(400).json({ error: "Organisation name, contact person, licence number and place are all required" });
    if (!(await checkOtp(db, phone, b.code))) return res.status(401).json({ error: "Wrong or expired code" });
    if (await db.get("SELECT 1 AS x FROM users WHERE phone = ?", phone)) return res.status(409).json({ error: "This number already has an account. Log in instead, or use a different number for the lender account." });
    const inserted = await db.get(
      `INSERT INTO lender_applications (phone, org_name, contact_name, license_no, place) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (phone) DO UPDATE SET org_name = EXCLUDED.org_name, contact_name = EXCLUDED.contact_name, license_no = EXCLUDED.license_no, place = EXCLUDED.place,
         status = 'pending', note = NULL, decided_at = NULL, created_at = ${NOW}
       WHERE lender_applications.status = 'rejected' RETURNING id`,
      phone, org, contact, lic, place
    );
    if (!inserted) return res.status(409).json({ error: "An application for this number is already waiting for approval." });
    res.status(201).json({ ok: true, status: "pending" });
  });

  r.get("/me", requireAuth(db), (req, res) => res.json({ user: req.user }));
  return r;
}
