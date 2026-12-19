// A farmer's own profile: details they can edit, real totals, and recent activity.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { creditScore } from "../credit.js";

const DISTRICTS = ["Jhenaidah", "Jashore", "Dinajpur", "Bogura", "Munshiganj", "Rangpur"];
const optText = (v, max) => v == null || v === "" || (typeof v === "string" && v.trim().length <= max);

export default function profileRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  const load = async (user) => {
    const p = (await db.get("SELECT village, land_acres, crops FROM farmer_profiles WHERE user_id = ?", user.id)) ?? {};
    const sales = (await db.get(
      "SELECT COUNT(*) AS n FROM orders o JOIN listings l ON l.id = o.listing_id WHERE l.farmer_id = ? AND o.status = 'released'", user.id
    )).n;
    const courses = await db.get("SELECT COUNT(*) AS started, COALESCE(SUM(CASE WHEN p.lessons_done >= c.lessons THEN 1 ELSE 0 END), 0) AS done FROM course_progress p JOIN courses c ON c.id = p.course_id WHERE p.user_id = ?", user.id);
    const activity = (await db.all("SELECT id, kind, params, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 8", user.id))
      .map((a) => ({ ...a, params: JSON.parse(a.params) }));
    return {
      user: { name: user.name, phone: user.phone, district: user.district },
      profile: { village: p.village ?? "", land_acres: p.land_acres ?? null, crops: p.crops ?? "" },
      stats: { sales, score: (await creditScore(db, user)).score, courses: courses.started, certificates: courses.done },
      activity,
    };
  };

  r.get("/", async (req, res) => res.json(await load(req.user)));

  r.put("/", async (req, res) => {
    const { name, district, village, land_acres, crops } = req.body ?? {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > 80) return res.status(400).json({ error: "name is required (up to 80 characters)" });
    if (!DISTRICTS.includes(district)) return res.status(400).json({ error: "Pick a district from the list" });
    if (!optText(village, 80)) return res.status(400).json({ error: "village is too long (up to 80 characters)" });
    if (!optText(crops, 120)) return res.status(400).json({ error: "crops is too long (up to 120 characters)" });
    const land = land_acres === null || land_acres === "" || land_acres === undefined ? null : Number(land_acres);
    if (land !== null && !(land >= 0 && land <= 10000)) return res.status(400).json({ error: "land_acres must be between 0 and 10000" });
    await db.run("UPDATE users SET name = ?, district = ? WHERE id = ?", name.trim(), district, req.user.id);
    await db.run(
      `INSERT INTO farmer_profiles (user_id, village, land_acres, crops) VALUES (?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET village = excluded.village, land_acres = excluded.land_acres, crops = excluded.crops`,
      req.user.id, village?.trim() || null, land, crops?.trim() || null
    );
    res.json(await load({ ...req.user, name: name.trim(), district }));
  });

  return r;
}
