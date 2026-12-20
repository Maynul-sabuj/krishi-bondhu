// Baseline fair-price suggestion: recent market observations, adjusted for grade.
// A trained regression model can replace this later behind the same function signature.
import { TODAY, shiftDay } from "./sql.js";

// Prices come from what happens on the platform: the asking price when a farmer lists a crop, and the real
// price when a sale is completed. One observation per person, crop and day, so nobody can swamp the average.
export async function recordPrice(db, { crop_en, userId, price }) {
  if (!crop_en || !(price > 0)) return;
  await db.run(
    `INSERT INTO market_prices (crop_en, district, price, observed_on, user_id)
     SELECT ?, u.district, ?, ${TODAY}, u.id FROM users u WHERE u.id = ?
       AND NOT EXISTS (SELECT 1 FROM market_prices m WHERE m.user_id = u.id AND lower(m.crop_en) = lower(?) AND m.observed_on = ${TODAY})`,
    crop_en, price, userId, crop_en
  );
}

const GRADE_FACTOR = { A: 1.0, B: 0.9, C: 0.8 };

export async function suggestPrice(db, crop_en, grade = "A", days = 14) {
  const rows = await db.all(
    `SELECT price, COALESCE(user_id, -id) AS source FROM market_prices
     WHERE lower(crop_en) = lower(?) AND observed_on >= ${shiftDay()}
     ORDER BY observed_on DESC`,
    crop_en, `-${days} days`
  );
  // Needs at least 3 observations from at least 2 different people before we call it a market price.
  if (rows.length < 3 || new Set(rows.map((r) => r.source)).size < 2) return null;
  const prices = rows.map((r) => r.price).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)];
  const f = GRADE_FACTOR[grade] ?? 1;
  const mid = median * f;
  return {
    crop_en,
    grade,
    low: Math.round(mid * 0.95 * 100) / 100,
    high: Math.round(mid * 1.05 * 100) / 100,
    median: Math.round(mid * 100) / 100,
    samples: rows.length,
    method: "median-baseline-v1",
  };
}

// Short-term price forecast from the platform's own daily prices: a straight-line trend (least squares) over the
// last 30 days, projected `ahead` days. It is a trend estimate, not a promise, so it needs real history first:
// at least 5 different days and 2 different people, and the move is capped at 15% of today's price.
export async function forecastPrice(db, crop_en, ahead = 7) {
  const rows = await db.all(
    `SELECT observed_on::text AS d, AVG(price) AS p, COUNT(DISTINCT COALESCE(user_id, -id)) AS people FROM market_prices
     WHERE lower(crop_en) = lower(?) AND observed_on >= ${shiftDay()} GROUP BY observed_on ORDER BY observed_on`,
    crop_en, "-30 days"
  );
  const pts = rows.map((r) => ({ x: Date.UTC(...String(r.d).slice(0, 10).split("-").map((v, i) => (i === 1 ? v - 1 : +v))) / 86400000, y: Number(r.p) }));
  const people = (await db.get(`SELECT COUNT(DISTINCT COALESCE(user_id, -id)) AS n FROM market_prices WHERE lower(crop_en) = lower(?) AND observed_on >= ${shiftDay()}`, crop_en, "-30 days")).n;
  if (pts.length < 5 || Number(people) < 2) return { crop_en, enough: false, days_of_data: pts.length, needed_days: 5 };
  const n = pts.length, mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const slope = sxx ? pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx : 0;
  const at = (x) => my + slope * (x - mx);
  const resid = Math.sqrt(pts.reduce((s, p) => s + (p.y - at(p.x)) ** 2, 0) / Math.max(1, n - 2));
  const lastX = pts[n - 1].x;
  const now = at(lastX);
  const raw = at(lastX + ahead);
  const forecast = Math.min(now * 1.15, Math.max(now * 0.85, raw));
  const change = now > 0 ? ((forecast - now) / now) * 100 : 0;
  const round = (v) => Math.round(v * 100) / 100;
  return {
    crop_en, enough: true, ahead_days: ahead, days_of_data: n,
    current: round(now), forecast: round(forecast), change_pct: round(change),
    low: round(Math.max(0, forecast - resid)), high: round(forecast + resid),
    direction: Math.abs(change) < 2 ? "steady" : change > 0 ? "up" : "down",
    confidence: n >= 14 && resid < now * 0.08 ? "medium" : "low",
    method: "linear-trend-v1",
  };
}
