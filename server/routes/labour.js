// Farm labour: workers publish a profile, farmers send hire requests, workers accept or decline.
// Wages are simulated like payments elsewhere: nothing is charged.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";

export const SKILL_COUNT = 6; // indexes into `skills` in src/data2.js
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const parseSkills = (row) => ({ ...row, skills: JSON.parse(row.skills), available: Boolean(row.available) });

// action -> who may do it, from which statuses, to which status
const ACTIONS = {
  accept: { role: "worker", from: ["pending"], to: "accepted" },
  decline: { role: "worker", from: ["pending"], to: "declined" },
  cancel: { role: "farmer", from: ["pending", "accepted"], to: "cancelled" },
  complete: { role: "farmer", from: ["accepted"], to: "completed" },
};

export default function labourRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "worker"));

  const profile = db.prepare(
    `SELECT w.user_id, u.name, u.district, w.wage, w.skills, w.available FROM worker_profiles w JOIN users u ON u.id = w.user_id WHERE w.user_id = ?`
  );
  const REQ = `SELECT h.*, f.name AS farmer_name, f.district AS farmer_district, w.name AS worker_name
    FROM hire_requests h JOIN users f ON f.id = h.farmer_id JOIN users w ON w.id = h.worker_id`;
  const reqById = db.prepare(`${REQ} WHERE h.id = ?`);

  // A worker's profile is created with defaults the first time they open it.
  const myProfile = (id) => {
    db.prepare("INSERT OR IGNORE INTO worker_profiles (user_id) VALUES (?)").run(id);
    return parseSkills(profile.get(id));
  };

  r.get("/workers", (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const rows = db
      .prepare(
        `SELECT w.user_id, u.name, u.district, w.wage, w.skills, w.available,
           (SELECT COUNT(*) FROM hire_requests WHERE worker_id = w.user_id AND status = 'completed') AS jobs,
           (SELECT ROUND(AVG(stars), 1) FROM ratings WHERE ratee_id = w.user_id) AS rating, (SELECT COUNT(*) FROM ratings WHERE ratee_id = w.user_id) AS rating_count
         FROM worker_profiles w JOIN users u ON u.id = w.user_id ORDER BY w.available DESC, jobs DESC, u.name`
      )
      .all();
    res.json({ workers: rows.map(parseSkills) });
  });

  r.get("/me", (req, res) => {
    if (req.user.role !== "worker") return res.status(403).json({ error: "Not allowed for this role" });
    res.json({ profile: myProfile(req.user.id) });
  });

  r.put("/me", (req, res) => {
    if (req.user.role !== "worker") return res.status(403).json({ error: "Not allowed for this role" });
    const current = myProfile(req.user.id);
    const { wage = current.wage, available = current.available, skills = current.skills } = req.body ?? {};
    if (!Number.isInteger(wage) || wage < 100 || wage > 5000) return res.status(400).json({ error: "wage must be a whole number from 100 to 5000" });
    if (typeof available !== "boolean") return res.status(400).json({ error: "available must be true or false" });
    if (!Array.isArray(skills) || !skills.every((s) => Number.isInteger(s) && s >= 0 && s < SKILL_COUNT)) {
      return res.status(400).json({ error: "skills must be a list of valid skill numbers" });
    }
    db.prepare("UPDATE worker_profiles SET wage = ?, available = ?, skills = ? WHERE user_id = ?").run(
      wage, available ? 1 : 0, JSON.stringify([...new Set(skills)]), req.user.id
    );
    res.json({ profile: myProfile(req.user.id) });
  });

  r.get("/requests", (req, res) => {
    const col = req.user.role === "farmer" ? "h.farmer_id" : "h.worker_id";
    res.json({ requests: db.prepare(`${REQ} WHERE ${col} = ? ORDER BY h.id DESC`).all(req.user.id) });
  });

  r.post("/requests", (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const { worker_id, skill, start_date, days } = req.body ?? {};
    if (!Number.isInteger(worker_id) || !Number.isInteger(skill) || skill < 0 || skill >= SKILL_COUNT) {
      return res.status(400).json({ error: "worker_id and a valid skill are required" });
    }
    if (!isDate(start_date)) return res.status(400).json({ error: "start_date must look like 2026-12-20" });
    if (!Number.isInteger(days) || days < 1 || days > 60) return res.status(400).json({ error: "days must be from 1 to 60" });
    const worker = db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'worker'").get(worker_id) && myProfileOrNull(worker_id);
    if (!worker) return res.status(404).json({ error: "Worker not found" });
    if (!worker.available) return res.status(409).json({ error: "This worker is not available" });
    if (!worker.skills.includes(skill)) return res.status(409).json({ error: "This worker does not offer that kind of work" });
    if (db.prepare("SELECT 1 FROM hire_requests WHERE farmer_id = ? AND worker_id = ? AND status = 'pending'").get(req.user.id, worker_id)) {
      return res.status(409).json({ error: "You already have a pending request for this worker" });
    }
    const info = db
      .prepare("INSERT INTO hire_requests (farmer_id, worker_id, skill, start_date, days, wage) VALUES (?, ?, ?, ?, ?, ?)")
      .run(req.user.id, worker_id, skill, start_date, days, worker.wage);
    notify(db, worker_id, "hire_new", { id: info.lastInsertRowid, name: req.user.name, days });
    res.status(201).json({ request: reqById.get(info.lastInsertRowid) });
  });

  r.post("/requests/:id/:action", (req, res) => {
    const hr = reqById.get(req.params.id);
    if (!hr || (hr.farmer_id !== req.user.id && hr.worker_id !== req.user.id)) return res.status(404).json({ error: "Request not found" });
    const { action } = req.params;
    if (!Object.hasOwn(ACTIONS, action)) return res.status(404).json({ error: "Unknown action" });
    const rule = ACTIONS[action];
    if (rule.role !== req.user.role) return res.status(403).json({ error: "Not allowed for this role" });
    if (!rule.from.includes(hr.status)) return res.status(409).json({ error: `Cannot ${action} a request that is ${hr.status}` });
    db.prepare("UPDATE hire_requests SET status = ? WHERE id = ?").run(rule.to, hr.id);
    notify(db, req.user.id === hr.farmer_id ? hr.worker_id : hr.farmer_id, "hire_update", { id: hr.id, status: rule.to, name: req.user.name });
    res.json({ request: reqById.get(hr.id) });
  });

  function myProfileOrNull(id) {
    const row = profile.get(id);
    return row && parseSkills(row);
  }
  return r;
}
