// Written expert advice: farmers ask a verified expert, the expert replies.
// Experts who sign up themselves are not listed until `verified` is set to 1 by an admin.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { NOW } from "../sql.js";

const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;

export default function expertRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "expert"));

  const CONSULT = `SELECT c.*, f.name AS farmer_name, f.district AS farmer_district, e.name AS expert_name
    FROM consultations c JOIN users f ON f.id = c.farmer_id JOIN users e ON e.id = c.expert_id`;
  const byId = (id, d = db) => d.get(`${CONSULT} WHERE c.id = ?`, id);
  const profile = (id) => db.get(
    "SELECT x.user_id, u.name, u.district, x.field, x.verified FROM expert_profiles x JOIN users u ON u.id = x.user_id WHERE x.user_id = ?", id
  );

  r.get("/", async (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const experts = await db.all(
        `SELECT x.user_id, u.name, u.district, x.field,
           (SELECT COUNT(*) FROM consultations WHERE expert_id = x.user_id AND status = 'answered') AS answered,
           (SELECT ROUND((AVG(stars))::numeric, 1) FROM ratings WHERE ratee_id = x.user_id) AS rating, (SELECT COUNT(*) FROM ratings WHERE ratee_id = x.user_id) AS rating_count
         FROM expert_profiles x JOIN users u ON u.id = x.user_id WHERE x.verified = 1 ORDER BY answered DESC, u.name`
      );
    res.json({ experts });
  });

  r.get("/me", async (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    await db.run("INSERT INTO expert_profiles (user_id) VALUES (?) ON CONFLICT DO NOTHING", req.user.id);
    const p = await profile(req.user.id);
    res.json({ profile: { ...p, verified: Boolean(p.verified) } });
  });

  r.put("/me", async (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    const field = req.body?.field;
    if (!text(field, 60)) return res.status(400).json({ error: "field is required (up to 60 characters)" });
    await db.run("INSERT INTO expert_profiles (user_id) VALUES (?) ON CONFLICT DO NOTHING", req.user.id);
    await db.run("UPDATE expert_profiles SET field = ? WHERE user_id = ?", field.trim(), req.user.id);
    const p = await profile(req.user.id);
    res.json({ profile: { ...p, verified: Boolean(p.verified) } });
  });

  r.get("/consultations", async (req, res) => {
    const col = req.user.role === "farmer" ? "c.farmer_id" : "c.expert_id";
    res.json({ consultations: await db.all(`${CONSULT} WHERE ${col} = ? ORDER BY c.id DESC`, req.user.id) });
  });

  r.post("/consultations", async (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const { expert_id, crop, question } = req.body ?? {};
    if (!Number.isInteger(expert_id)) return res.status(400).json({ error: "expert_id is required" });
    if (!text(crop, 60)) return res.status(400).json({ error: "crop is required (up to 60 characters)" });
    if (!text(question, 1000)) return res.status(400).json({ error: "question is required (up to 1000 characters)" });
    if (!(await db.get("SELECT 1 FROM expert_profiles WHERE user_id = ? AND verified = 1", expert_id))) {
      return res.status(404).json({ error: "Expert not found" });
    }
    // Lock the farmer's row so two simultaneous questions cannot both slip under the 5-open limit.
    const out = await db.tx(async (t) => {
      await t.get("SELECT id FROM users WHERE id = ? FOR UPDATE", req.user.id);
      const open = (await t.get("SELECT COUNT(*) AS n FROM consultations WHERE farmer_id = ? AND status = 'open'", req.user.id)).n;
      if (open >= 5) return { status: 409, body: { error: "You have 5 unanswered questions already" } };
      const row = await t.get("INSERT INTO consultations (farmer_id, expert_id, crop, question) VALUES (?, ?, ?, ?) RETURNING id", req.user.id, expert_id, crop.trim(), question.trim());
      await notify(t, expert_id, "ask_new", { id: row.id, name: req.user.name, crop: crop.trim() });
      return { status: 201, body: { consultation: await byId(row.id, t) } };
    });
    res.status(out.status).json(out.body);
  });

  r.post("/consultations/:id/reply", async (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    const c0 = await byId(req.params.id);
    if (!c0 || c0.expert_id !== req.user.id) return res.status(404).json({ error: "Question not found" });
    if (c0.status !== "open") return res.status(409).json({ error: "Already answered" });
    const reply = req.body?.reply;
    if (!text(reply, 2000)) return res.status(400).json({ error: "reply is required (up to 2000 characters)" });
    // Lock the question so two simultaneous replies cannot both answer it (and notify twice).
    const out = await db.tx(async (t) => {
      const c = await t.get("SELECT id, farmer_id, crop, status FROM consultations WHERE id = ? FOR UPDATE", c0.id);
      if (c.status !== "open") return { status: 409, body: { error: "Already answered" } };
      await t.run(`UPDATE consultations SET reply = ?, status = 'answered', answered_at = ${NOW} WHERE id = ?`, reply.trim(), c.id);
      await notify(t, c.farmer_id, "ask_reply", { id: c.id, name: req.user.name, crop: c.crop });
      return { status: 200, body: { consultation: await byId(c.id, t) } };
    });
    res.status(out.status).json(out.body);
  });

  return r;
}
