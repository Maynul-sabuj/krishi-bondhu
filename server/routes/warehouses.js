// Storage bookings. Warehouses are platform-listed (seeded); farmers reserve space for a number of months.
// Rent is simulated like other payments. Space is reserved immediately, with no owner approval step yet.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { TODAY, shiftDay } from "../sql.js";

const round = (v) => Math.round(v * 100) / 100;
// Tons held by bookings that are still running today.
const USED = `COALESCE((SELECT SUM(tons) FROM warehouse_bookings WHERE warehouse_id = w.id AND status = 'active' AND end_date >= ${TODAY}), 0)`;

export default function warehouseRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  const FREE = `SELECT w.*, w.cap - ${USED} AS free FROM warehouses w WHERE w.id = ?`;
  const parse = (w) => ({ ...w, feats: JSON.parse(w.feats) });
  const BOOKING = `SELECT b.*, w.name_bn, w.name_en, w.place_bn, w.place_en,
    CASE WHEN b.status = 'active' AND b.end_date < ${TODAY} THEN 'ended' ELSE b.status END AS state
    FROM warehouse_bookings b JOIN warehouses w ON w.id = b.warehouse_id`;
  const bookingById = (id, d = db) => d.get(`${BOOKING} WHERE b.id = ?`, id);

  r.get("/", async (req, res) => {
    const rows = await db.all(`SELECT w.*, w.cap - ${USED} AS free FROM warehouses w ORDER BY w.id`);
    res.json({ warehouses: rows.map(parse) });
  });

  r.get("/bookings", async (req, res) => {
    res.json({ bookings: await db.all(`${BOOKING} WHERE b.farmer_id = ? ORDER BY b.id DESC`, req.user.id) });
  });

  r.post("/bookings", async (req, res) => {
    const { warehouse_id, tons, months } = req.body ?? {};
    if (!Number.isInteger(warehouse_id)) return res.status(400).json({ error: "warehouse_id is required" });
    if (!Number.isFinite(tons) || tons <= 0) return res.status(400).json({ error: "tons must be a positive number" });
    if (!Number.isInteger(months) || months < 1 || months > 12) return res.status(400).json({ error: "months must be from 1 to 12" });
    // Lock the warehouse row so two simultaneous bookings cannot both fit into the same free space.
    const out = await db.tx(async (t) => {
      const w = await t.get(`${FREE} FOR UPDATE OF w`, warehouse_id);
      if (!w) return { status: 404, body: { error: "Warehouse not found" } };
      if (tons > w.free) return { status: 409, body: { error: "Not enough space left", free: w.free } };
      const row = await t.get(
        `INSERT INTO warehouse_bookings (warehouse_id, farmer_id, tons, months, rent, end_date)
         VALUES (?, ?, ?, ?, ?, ${shiftDay()}) RETURNING id`,
        w.id, req.user.id, tons, months, round(tons * months * w.per_ton_month), `+${months} months`
      );
      return { status: 201, body: { booking: await bookingById(row.id, t) } };
    });
    res.status(out.status).json(out.body);
  });

  r.post("/bookings/:id/cancel", async (req, res) => {
    const out = await db.tx(async (t) => {
      const b = await t.get(`${BOOKING} WHERE b.id = ? FOR UPDATE OF b`, req.params.id);
      if (!b || b.farmer_id !== req.user.id) return { status: 404, body: { error: "Booking not found" } };
      if (b.state !== "active") return { status: 409, body: { error: `Cannot cancel a booking that is ${b.state}` } };
      await t.run("UPDATE warehouse_bookings SET status = 'cancelled' WHERE id = ?", b.id);
      return { status: 200, body: { booking: await bookingById(b.id, t) } };
    });
    res.status(out.status).json(out.body);
  });

  return r;
}
