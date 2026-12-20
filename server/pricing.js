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
