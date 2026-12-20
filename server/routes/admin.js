// Admin tools: decide which self-registered experts farmers can see, and keep the list of real storage warehouses.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { parseVideoList } from "../videos.js";
import { NOW, TODAY } from "../sql.js";

export default function adminRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "admin"));

  const LIST = `SELECT u.id, u.name, u.phone, u.district, u.created_at, COALESCE(x.field, 'General agronomy') AS field,
      COALESCE(x.verified, 0) AS verified, EXISTS (SELECT 1 FROM expert_certificates c WHERE c.user_id = u.id) AS has_certificate,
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

  // Lender applications: a lender account is created only when an admin approves.
  r.get("/lenders", async (_req, res) => {
    const rows = await db.all("SELECT * FROM lender_applications ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC");
    res.json({ applications: rows, pending: rows.filter((a) => a.status === "pending").length });
  });

  r.post("/lenders/:id/decide", async (req, res) => {
    const { approve, note } = req.body ?? {};
    if (typeof approve !== "boolean") return res.status(400).json({ error: "approve must be true or false" });
    const out = await db.tx(async (t) => {
      const a = await t.get("SELECT * FROM lender_applications WHERE id = ? FOR UPDATE", req.params.id);
      if (!a) return { status: 404, error: "Application not found" };
      if (a.status !== "pending") return { status: 409, error: `Already ${a.status}` };
      if (approve) {
        if (await t.get("SELECT 1 AS x FROM users WHERE phone = ?", a.phone)) return { status: 409, error: "This number already has an account" };
        await t.run("INSERT INTO users (phone, name, district, role) VALUES (?, ?, ?, 'lender')", a.phone, a.org_name, a.place);
      }
      await t.run(`UPDATE lender_applications SET status = ?, note = ?, decided_at = ${NOW} WHERE id = ?`, approve ? "approved" : "rejected", typeof note === "string" ? note.trim().slice(0, 300) || null : null, a.id);
      return { ok: true };
    });
    if (out.error) return res.status(out.status).json({ error: out.error });
    res.json({ ok: true, status: approve ? "approved" : "rejected" });
  });

  // Course videos: the admin attaches one video per lesson. The lesson count follows the list.
  r.get("/courses", async (_req, res) => {
    const rows = await db.all("SELECT id, title_bn, title_en, lessons, videos FROM courses ORDER BY id");
    res.json({ courses: rows.map((c) => ({ ...c, videos: JSON.parse(c.videos || "[]") })) });
  });

  r.put("/courses/:id/videos", async (req, res) => {
    const parsed = parseVideoList(req.body?.videos);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const c = await db.get("SELECT id, lessons FROM courses WHERE id = ?", Number(req.params.id));
    if (!c) return res.status(404).json({ error: "Course not found" });
    const lessons = parsed.videos.length || c.lessons; // an empty list keeps the old lesson count
    await db.run("UPDATE courses SET videos = ?, lessons = ? WHERE id = ?", JSON.stringify(parsed.videos), lessons, c.id);
    res.json({ ok: true, lessons, videos: parsed.videos });
  });

  // Warehouses: the admin lists real storage facilities; farmers book space in them.
  const WH = `SELECT w.*, COALESCE((SELECT COUNT(*) FROM warehouse_bookings b WHERE b.warehouse_id = w.id AND b.status = 'active' AND b.end_date >= ${TODAY}), 0) AS active_bookings FROM warehouses w`;
  const parseWh = (w) => ({ ...w, feats: JSON.parse(w.feats) });

  r.get("/warehouses", async (_req, res) => {
    res.json({ warehouses: (await db.all(`${WH} ORDER BY w.id DESC`)).map(parseWh) });
  });

  r.post("/warehouses", async (req, res) => {
    const b = req.body ?? {};
    const text = (v, max) => (typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null);
    const name = text(b.name, 80), place = text(b.place, 80), owner = text(b.owner, 80);
    if (!name || !place || !owner) return res.status(400).json({ error: "Name, place and owner are required (80 characters at most each)" });
    if (!["dry", "cold"].includes(b.type)) return res.status(400).json({ error: "type must be dry or cold" });
    if (!Number.isFinite(b.cap) || b.cap <= 0 || b.cap > 100000) return res.status(400).json({ error: "Capacity (tons) must be a positive number" });
    if (!Number.isInteger(b.per_ton_month) || b.per_ton_month <= 0 || b.per_ton_month > 100000) return res.status(400).json({ error: "Rent per ton per month must be a positive whole number" });
    const feats = Array.isArray(b.feats) ? b.feats.filter((f) => typeof f === "string" && f.trim()).map((f) => f.trim().slice(0, 40)).slice(0, 6) : [];
    // One text is stored for both languages; the admin writes it in whichever language the place is known by.
    const row = await db.get(
      `INSERT INTO warehouses (name_bn, name_en, place_bn, place_en, owner_bn, owner_en, type, cap, per_ton_month, feats)
       VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`,
      name, name, place, place, owner, owner, b.type, b.cap, b.per_ton_month, JSON.stringify(feats)
    );
    res.status(201).json({ warehouse: parseWh(await db.get(`${WH} WHERE w.id = ?`, row.id)) });
  });

  r.delete("/warehouses/:id", async (req, res) => {
    const out = await db.tx(async (t) => {
      const w = await t.get(`${WH} WHERE w.id = ? FOR UPDATE OF w`, req.params.id);
      if (!w) return { status: 404, error: "Warehouse not found" };
      if (w.active_bookings > 0) return { status: 409, error: "Farmers have active bookings here, so it cannot be removed yet" };
      await t.run("DELETE FROM warehouse_bookings WHERE warehouse_id = ?", w.id); // only ended or cancelled ones remain
      await t.run("DELETE FROM warehouses WHERE id = ?", w.id);
      return { status: 200, ok: true };
    });
    if (out.error) return res.status(out.status).json({ error: out.error });
    res.json({ ok: true });
  });

  return r;
}
