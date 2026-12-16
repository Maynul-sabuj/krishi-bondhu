// Storage bookings. Warehouses are platform-listed (seeded); farmers reserve space for a number of months.
// Rent is simulated like other payments. Space is reserved immediately, with no owner approval step yet.
import { Router } from "express";
import { requireAuth } from "../auth.js";

const round = (v) => Math.round(v * 100) / 100;
// Tons held by bookings that are still running today.
const USED = `COALESCE((SELECT SUM(tons) FROM warehouse_bookings WHERE warehouse_id = w.id AND status = 'active' AND end_date >= date('now')), 0)`;

export default function warehouseRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  const one = db.prepare(`SELECT w.*, w.cap - ${USED} AS free FROM warehouses w WHERE w.id = ?`);
  const parse = (w) => ({ ...w, feats: JSON.parse(w.feats) });
  const BOOKING = `SELECT b.*, w.name_bn, w.name_en, w.place_bn, w.place_en,
    CASE WHEN b.status = 'active' AND b.end_date < date('now') THEN 'ended' ELSE b.status END AS state
    FROM warehouse_bookings b JOIN warehouses w ON w.id = b.warehouse_id`;
  const bookingById = db.prepare(`${BOOKING} WHERE b.id = ?`);

  r.get("/", (req, res) => {
    const rows = db.prepare(`SELECT w.*, w.cap - ${USED} AS free FROM warehouses w ORDER BY w.id`).all();
    res.json({ warehouses: rows.map(parse) });
  });

  r.get("/bookings", (req, res) => {
    res.json({ bookings: db.prepare(`${BOOKING} WHERE b.farmer_id = ? ORDER BY b.id DESC`).all(req.user.id) });
  });

  r.post("/bookings", (req, res) => {
    const { warehouse_id, tons, months } = req.body ?? {};
    if (!Number.isInteger(warehouse_id)) return res.status(400).json({ error: "warehouse_id is required" });
    if (!Number.isFinite(tons) || tons <= 0) return res.status(400).json({ error: "tons must be a positive number" });
    if (!Number.isInteger(months) || months < 1 || months > 12) return res.status(400).json({ error: "months must be from 1 to 12" });
    const w = one.get(warehouse_id);
    if (!w) return res.status(404).json({ error: "Warehouse not found" });
    if (tons > w.free) return res.status(409).json({ error: "Not enough space left", free: w.free });
    const info = db
      .prepare(
        `INSERT INTO warehouse_bookings (warehouse_id, farmer_id, tons, months, rent, end_date)
         VALUES (?, ?, ?, ?, ?, date('now', '+' || ? || ' months'))`
      )
      .run(w.id, req.user.id, tons, months, round(tons * months * w.per_ton_month), months);
    res.status(201).json({ booking: bookingById.get(info.lastInsertRowid) });
  });

  r.post("/bookings/:id/cancel", (req, res) => {
    const b = bookingById.get(req.params.id);
    if (!b || b.farmer_id !== req.user.id) return res.status(404).json({ error: "Booking not found" });
    if (b.state !== "active") return res.status(409).json({ error: `Cannot cancel a booking that is ${b.state}` });
    db.prepare("UPDATE warehouse_bookings SET status = 'cancelled' WHERE id = ?").run(b.id);
    res.json({ booking: bookingById.get(b.id) });
  });

  return r;
}
