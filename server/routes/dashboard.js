// Farmer dashboard totals, all from the farmer's own orders and listings.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { creditScore } from "../credit.js";

export default function dashboardRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  r.get("/", (req, res) => {
    const id = req.user.id;
    const sales = db.prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(o.amount), 0) AS income, COALESCE(SUM(CASE WHEN l.unit = 'kg' THEN o.qty END), 0) AS kg
       FROM orders o JOIN listings l ON l.id = o.listing_id
       WHERE l.farmer_id = ? AND o.status = 'released' AND o.created_at >= datetime('now', '-180 days')`
    ).get(id);
    const open = db.prepare(
      `SELECT o.id, o.status, o.amount, o.qty, l.crop_bn, l.crop_en, l.unit, b.name AS buyer_name
       FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id
       WHERE l.farmer_id = ? AND o.status NOT IN ('released', 'cancelled') ORDER BY o.id DESC`
    ).all(id);
    const listings = db.prepare("SELECT COUNT(*) AS n FROM listings WHERE farmer_id = ? AND status = 'active'").get(id).n;
    const c = creditScore(db, req.user);
    res.json({
      sales, listings,
      open_orders: open.slice(0, 3), open_count: open.length,
      credit: { score: c.score, band: c.band, maxLoan: c.maxLoan },
    });
  });

  return r;
}
