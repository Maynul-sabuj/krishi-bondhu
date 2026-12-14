import { Router } from "express";
import { normalizePhone, issueOtp, checkOtp, signToken, requireAuth } from "../auth.js";

// Lenders can read farmers' credit data, so they are added by an admin, never self-registered.
const SIGNUP_ROLES = ["farmer", "buyer", "worker", "expert"];

export default function authRoutes(db) {
  const r = Router();

  r.post("/request-otp", (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ error: "Enter a valid Bangladesh mobile number" });
    const code = issueOtp(db, phone);
    const out = { ok: true, expiresInSeconds: 300 };
    if (process.env.NODE_ENV !== "production") out.devCode = code; // dev convenience only
    res.json(out);
  });

  r.post("/verify-otp", (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (!phone || !checkOtp(db, phone, req.body?.code)) {
      return res.status(401).json({ error: "Wrong or expired code" });
    }
    let user = db.prepare("SELECT * FROM users WHERE phone = ?").get(phone);
    if (!user) {
      const { name, gender, district, role } = req.body ?? {};
      if (!name?.trim() || !SIGNUP_ROLES.includes(role)) {
        return res.status(422).json({ error: "New account: name and role are required", needsSignup: true });
      }
      const info = db
        .prepare("INSERT INTO users (phone, name, gender, district, role) VALUES (?, ?, ?, ?, ?)")
        .run(phone, name.trim(), gender ?? null, district ?? null, role);
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid);
    }
    res.json({ token: signToken(user), user });
  });

  r.get("/me", requireAuth(db), (req, res) => res.json({ user: req.user }));
  return r;
}
