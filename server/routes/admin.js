// Admin tools. For now: decide which self-registered experts farmers can see.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";

export default function adminRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "admin"));

  const LIST = `SELECT u.id, u.name, u.phone, u.district, u.created_at, COALESCE(x.field, 'General agronomy') AS field,
      COALESCE(x.verified, 0) AS verified,
      (SELECT COUNT(*) FROM consultations WHERE expert_id = u.id AND status = 'answered') AS answered
    FROM users u LEFT JOIN expert_profiles x ON x.user_id = u.id WHERE u.role = 'expert'`;

  r.get("/experts", (_req, res) => {
    const rows = db.prepare(`${LIST} ORDER BY verified, u.id DESC`).all().map((e) => ({ ...e, verified: Boolean(e.verified) }));
    res.json({ experts: rows, pending: rows.filter((e) => !e.verified).length });
  });

  r.post("/experts/:id/verify", (req, res) => {
    const verified = req.body?.verified;
    if (typeof verified !== "boolean") return res.status(400).json({ error: "verified must be true or false" });
    const e = db.prepare(`${LIST} AND u.id = ?`).get(req.params.id);
    if (!e) return res.status(404).json({ error: "Expert not found" });
    db.prepare("INSERT OR IGNORE INTO expert_profiles (user_id) VALUES (?)").run(e.id);
    db.prepare("UPDATE expert_profiles SET verified = ? WHERE user_id = ?").run(verified ? 1 : 0, e.id);
    if (Boolean(e.verified) !== verified) notify(db, e.id, verified ? "expert_verified" : "expert_revoked", {});
    res.json({ expert: { ...e, verified } });
  });

  return r;
}
