// Staff accounts (admin, lender) cannot sign up themselves. They are created at start-up from the server's
// environment, so a hosted database can have them without demo data. Safe to run on every start.
import { normalizePhone } from "./auth.js";

const STAFF = [
  { role: "admin", phone: "ADMIN_PHONE", name: "ADMIN_NAME", fallback: "Krishi Bondhu Admin" },
  { role: "lender", phone: "LENDER_PHONE", name: "LENDER_NAME", fallback: "Krishi Bondhu Lender" },
];

export async function ensureStaff(db, env = process.env, log = console) {
  for (const s of STAFF) {
    if (!env[s.phone]) continue;
    const phone = normalizePhone(env[s.phone]);
    if (!phone) { log.warn(`${s.phone} is not a valid Bangladesh mobile number, so no ${s.role} account was created.`); continue; }
    const existing = await db.get("SELECT role FROM users WHERE phone = ?", phone);
    if (existing && existing.role !== s.role) {
      log.warn(`${s.phone} (${phone}) already belongs to a ${existing.role} account, so it was not made ${s.role}. Use another number.`);
    } else if (!existing) {
      await db.run("INSERT INTO users (phone, name, role) VALUES (?, ?, ?) ON CONFLICT (phone) DO NOTHING", phone, (env[s.name] || s.fallback).slice(0, 80), s.role);
      log.log(`Created ${s.role} account for ${phone}`);
    }
  }
}
