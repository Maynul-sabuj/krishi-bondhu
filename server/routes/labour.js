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
  const myProfile = async (id) => {
    await db.run("INSERT INTO worker_profiles (user_id) VALUES (?) ON CONFLICT (user_id) DO NOTHING", id);
    return parseSkills(await profile.get(id));
  };

  r.get("/workers", async (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const rows = await db
      .all(
        `SELECT w.user_id, u.name, u.district, w.wage, w.skills, w.available,
           (SELECT COUNT(*) FROM hire_requests WHERE worker_id = w.user_id AND status = 'completed') AS jobs,
           (SELECT ROUND(AVG(stars)::numeric, 1) FROM ratings WHERE ratee_id = w.user_id) AS rating, (SELECT COUNT(*) FROM ratings WHERE ratee_id = w.user_id) AS rating_count
         FROM worker_profiles w JOIN users u ON u.id = w.user_id ORDER BY w.available DESC, jobs DESC, u.name`
      );
    res.json({ workers: rows.map(parseSkills) });
  });

  r.get("/me", async (req, res) => {
    if (req.user.role !== "worker") return res.status(403).json({ error: "Not allowed for this role" });
    res.json({ profile: await myProfile(req.user.id) });
  });

  r.put("/me", async (req, res) => {
    if (req.user.role !== "worker") return res.status(403).json({ error: "Not allowed for this role" });
    const current = await myProfile(req.user.id);
    const { wage = current.wage, available = current.available, skills = current.skills } = req.body ?? {};
    if (!Number.isInteger(wage) || wage < 100 || wage > 5000) return res.status(400).json({ error: "wage must be a whole number from 100 to 5000" });
    if (typeof available !== "boolean") return res.status(400).json({ error: "available must be true or false" });
    if (!Array.isArray(skills) || !skills.every((s) => Number.isInteger(s) && s >= 0 && s < SKILL_COUNT)) {
      return res.status(400).json({ error: "skills must be a list of valid skill numbers" });
    }
    await db.run("UPDATE worker_profiles SET wage = ?, available = ?, skills = ? WHERE user_id = ?",
      wage, available ? 1 : 0, JSON.stringify([...new Set(skills)]), req.user.id
    );
    res.json({ profile: await myProfile(req.user.id) });
  });

  r.get("/requests", async (req, res) => {
    const col = req.user.role === "farmer" ? "h.farmer_id" : "h.worker_id";
    res.json({ requests: await db.all(`${REQ} WHERE ${col} = ? ORDER BY h.id DESC`, req.user.id) });
  });

  r.post("/requests", async (req, res) => {
    if (req.user.role !== "farmer") return res.status(403).json({ error: "Not allowed for this role" });
    const { worker_id, skill, start_date, days } = req.body ?? {};
    if (!Number.isInteger(worker_id) || !Number.isInteger(skill) || skill < 0 || skill >= SKILL_COUNT) {
      return res.status(400).json({ error: "worker_id and a valid skill are required" });
    }
    if (!isDate(start_date)) return res.status(400).json({ error: "start_date must look like 2026-12-20" });
    if (!Number.isInteger(days) || days < 1 || days > 60) return res.status(400).json({ error: "days must be from 1 to 60" });
    const worker = (await db.get("SELECT 1 FROM users WHERE id = ? AND role = 'worker'", worker_id)) && await myProfileOrNull(worker_id);
    if (!worker) return res.status(404).json({ error: "Worker not found" });
    if (!worker.available) return res.status(409).json({ error: "This worker is not available" });
    if (!worker.skills.includes(skill)) return res.status(409).json({ error: "This worker does not offer that kind of work" });
    if (await db.get("SELECT 1 FROM hire_requests WHERE farmer_id = ? AND worker_id = ? AND status = 'pending'", req.user.id, worker_id)) {
      return res.status(409).json({ error: "You already have a pending request for this worker" });
    }
    const id = await db.tx(async (t) => {
      const row = await t.get("INSERT INTO hire_requests (farmer_id, worker_id, skill, start_date, days, wage) VALUES (?, ?, ?, ?, ?, ?) RETURNING id", req.user.id, worker_id, skill, start_date, days, worker.wage);
      await notify(t, worker_id, "hire_new", { id: row.id, name: req.user.name, days });
      return row.id;
    });
    res.status(201).json({ request: await reqById.get(id) });
  });

  r.post("/requests/:id/:action", async (req, res) => {
    const hr = await reqById.get(req.params.id);
    if (!hr || (hr.farmer_id !== req.user.id && hr.worker_id !== req.user.id)) return res.status(404).json({ error: "Request not found" });
    const { action } = req.params;
    if (!Object.hasOwn(ACTIONS, action)) return res.status(404).json({ error: "Unknown action" });
    const rule = ACTIONS[action];
    if (rule.role !== req.user.role) return res.status(403).json({ error: "Not allowed for this role" });
    if (!rule.from.includes(hr.status)) return res.status(409).json({ error: `Cannot ${action} a request that is ${hr.status}` });
    // Only move it if nobody changed it since we read it (two quick taps, or both sides acting at once).
    const moved = await db.tx(async (t) => {
      const upd = await t.run(`UPDATE hire_requests SET status = ? WHERE id = ? AND status IN (${rule.from.map(() => "?").join(",")})`, rule.to, hr.id, ...rule.from);
      if (!upd.changes) return false;
      await notify(t, req.user.id === hr.farmer_id ? hr.worker_id : hr.farmer_id, "hire_update", { id: hr.id, status: rule.to, name: req.user.name });
      return true;
    });
    if (!moved) return res.status(409).json({ error: `Cannot ${action} this request now` });
    res.json({ request: await reqById.get(hr.id) });
  });

  async function myProfileOrNull(id) {
    const row = await profile.get(id);
    return row && parseSkills(row);
  }
  return r;
}
