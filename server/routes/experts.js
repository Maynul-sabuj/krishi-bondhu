// Written expert advice: farmers ask a verified expert, the expert replies.
// Experts who sign up themselves are not listed until `verified` is set to 1 by an admin.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";

const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;

export default function expertRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "expert"));

  const CONSULT = `SELECT c.*, f.name AS farmer_name, f.district AS farmer_district, e.name AS expert_name
    FROM consultations c JOIN users f ON f.id = c.farmer_id JOIN users e ON e.id = c.expert_id`;
  const byId = db.prepare(`${CONSULT} WHERE c.id = ?`);
  const profile = db.prepare(
    "SELECT x.user_id, u.name, u.district, x.field, x.verified FROM expert_profiles x JOIN users u ON u.id = x.user_id WHERE x.user_id = ?"
  );

  r.get("/", (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const experts = db
      .prepare(
        `SELECT x.user_id, u.name, u.district, x.field,
           (SELECT COUNT(*) FROM consultations WHERE expert_id = x.user_id AND status = 'answered') AS answered,
           (SELECT ROUND(AVG(stars), 1) FROM ratings WHERE ratee_id = x.user_id) AS rating, (SELECT COUNT(*) FROM ratings WHERE ratee_id = x.user_id) AS rating_count
         FROM expert_profiles x JOIN users u ON u.id = x.user_id WHERE x.verified = 1 ORDER BY answered DESC, u.name`
      )
      .all();
    res.json({ experts });
  });

  r.get("/me", (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    db.prepare("INSERT OR IGNORE INTO expert_profiles (user_id) VALUES (?)").run(req.user.id);
    res.json({ profile: { ...profile.get(req.user.id), verified: Boolean(profile.get(req.user.id).verified) } });
  });

  r.put("/me", (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    const field = req.body?.field;
    if (!text(field, 60)) return res.status(400).json({ error: "field is required (up to 60 characters)" });
    db.prepare("INSERT OR IGNORE INTO expert_profiles (user_id) VALUES (?)").run(req.user.id);
    db.prepare("UPDATE expert_profiles SET field = ? WHERE user_id = ?").run(field.trim(), req.user.id);
    const p = profile.get(req.user.id);
    res.json({ profile: { ...p, verified: Boolean(p.verified) } });
  });

  r.get("/consultations", (req, res) => {
    const col = req.user.role === "farmer" ? "c.farmer_id" : "c.expert_id";
    res.json({ consultations: db.prepare(`${CONSULT} WHERE ${col} = ? ORDER BY c.id DESC`).all(req.user.id) });
  });

  r.post("/consultations", (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const { expert_id, crop, question } = req.body ?? {};
    if (!Number.isInteger(expert_id)) return res.status(400).json({ error: "expert_id is required" });
    if (!text(crop, 60)) return res.status(400).json({ error: "crop is required (up to 60 characters)" });
    if (!text(question, 1000)) return res.status(400).json({ error: "question is required (up to 1000 characters)" });
    if (!db.prepare("SELECT 1 FROM expert_profiles WHERE user_id = ? AND verified = 1").get(expert_id)) {
      return res.status(404).json({ error: "Expert not found" });
    }
    const open = db.prepare("SELECT COUNT(*) AS n FROM consultations WHERE farmer_id = ? AND status = 'open'").get(req.user.id).n;
    if (open >= 5) return res.status(409).json({ error: "You have 5 unanswered questions already" });
    const info = db
      .prepare("INSERT INTO consultations (farmer_id, expert_id, crop, question) VALUES (?, ?, ?, ?)")
      .run(req.user.id, expert_id, crop.trim(), question.trim());
    notify(db, expert_id, "ask_new", { id: info.lastInsertRowid, name: req.user.name, crop: crop.trim() });
    res.status(201).json({ consultation: byId.get(info.lastInsertRowid) });
  });

  r.post("/consultations/:id/reply", (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    const c = byId.get(req.params.id);
    if (!c || c.expert_id !== req.user.id) return res.status(404).json({ error: "Question not found" });
    if (c.status !== "open") return res.status(409).json({ error: "Already answered" });
    const reply = req.body?.reply;
    if (!text(reply, 2000)) return res.status(400).json({ error: "reply is required (up to 2000 characters)" });
    db.prepare("UPDATE consultations SET reply = ?, status = 'answered', answered_at = datetime('now') WHERE id = ?").run(reply.trim(), c.id);
    notify(db, c.farmer_id, "ask_reply", { id: c.id, name: req.user.name, crop: c.crop });
    res.json({ consultation: byId.get(c.id) });
  });

  return r;
}
