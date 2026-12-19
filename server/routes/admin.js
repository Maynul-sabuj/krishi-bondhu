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

  r.get("/experts", async (_req, res) => {
    const rows = (await db.all(`${LIST} ORDER BY verified, u.id DESC`)).map((e) => ({ ...e, verified: Boolean(e.verified) }));
    res.json({ experts: rows, pending: rows.filter((e) => !e.verified).length });
  });

  r.post("/experts/:id/verify", async (req, res) => {
    const verified = req.body?.verified;
    if (typeof verified !== "boolean") return res.status(400).json({ error: "verified must be true or false" });
    const e = await db.get(`${LIST} AND u.id = ?`, req.params.id);
    if (!e) return res.status(404).json({ error: "Expert not found" });
    // One transaction; the profile row is locked so the "changed?" check and the notification match the real change.
    await db.tx(async (t) => {
      await t.run("INSERT INTO expert_profiles (user_id) VALUES (?) ON CONFLICT DO NOTHING", e.id);
      const cur = await t.get("SELECT verified FROM expert_profiles WHERE user_id = ? FOR UPDATE", e.id);
      await t.run("UPDATE expert_profiles SET verified = ? WHERE user_id = ?", verified ? 1 : 0, e.id);
      if (Boolean(cur.verified) !== verified) await notify(t, e.id, verified ? "expert_verified" : "expert_revoked", {});
    });
    res.json({ expert: { ...e, verified } });
  });

  return r;
}
