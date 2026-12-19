// Phone + OTP auth with HMAC-signed tokens (no external JWT library).
import { createHmac, randomInt, timingSafeEqual, createHash } from "node:crypto";

const SECRET = () => process.env.AUTH_SECRET || "dev-only-secret-change-me";
const OTP_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_S = 7 * 24 * 3600;
const MAX_ATTEMPTS = 5;

// Bangladesh mobile numbers: 01XXXXXXXXX, optionally prefixed by +880 / 880.
export function normalizePhone(input) {
  const digits = String(input ?? "").replace(/[\s-]/g, "").replace(/^\+/, "");
  const local = digits.startsWith("880") ? "0" + digits.slice(3) : digits;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}

const hash = (code, phone) => createHash("sha256").update(`${phone}:${code}:${SECRET()}`).digest("hex");

export async function issueOtp(db, phone) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.run(
    `INSERT INTO otps (phone, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0)
     ON CONFLICT(phone) DO UPDATE SET code_hash = excluded.code_hash,
       expires_at = excluded.expires_at, attempts = 0`,
    phone, hash(code, phone), Date.now() + OTP_TTL_MS
  );
  return code; // Day 6: send via SMS gateway instead of returning it
}

export async function checkOtp(db, phone, code) {
  const row = await db.get("SELECT * FROM otps WHERE phone = ?", phone);
  if (!row || row.expires_at < Date.now() || row.attempts >= MAX_ATTEMPTS) return false;
  await db.run("UPDATE otps SET attempts = attempts + 1 WHERE phone = ?", phone);
  const a = Buffer.from(hash(String(code), phone));
  const b = Buffer.from(row.code_hash);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (ok) await db.run("DELETE FROM otps WHERE phone = ?", phone);
  return ok;
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sign = (data) => createHmac("sha256", SECRET()).update(data).digest("base64url");

export function signToken(user) {
  const body = b64({ sub: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_S });
  return `${body}.${sign(body)}`;
}

export function verifyToken(token) {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString());
  return payload.exp > Date.now() / 1000 ? payload : null;
}

// Express middleware factory
export function requireAuth(db, ...roles) {
  return async (req, res, next) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
    const payload = m && verifyToken(m[1]);
    if (!payload) return res.status(401).json({ error: "Not signed in" });
    const user = await db.get("SELECT * FROM users WHERE id = ?", payload.sub);
    if (!user) return res.status(401).json({ error: "Unknown user" });
    if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: "Not allowed for this role" });
    req.user = user;
    next();
  };
}
