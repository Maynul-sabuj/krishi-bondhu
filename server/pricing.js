// Baseline fair-price suggestion: recent market observations, adjusted for grade.
// Day 3 replaces this with a trained regression model behind the same function signature.
import { shiftDay } from "./sql.js";

const GRADE_FACTOR = { A: 1.0, B: 0.9, C: 0.8 };

export async function suggestPrice(db, crop_en, grade = "A", days = 14) {
  const rows = await db.all(
    `SELECT price FROM market_prices
     WHERE lower(crop_en) = lower(?) AND observed_on >= ${shiftDay()}
     ORDER BY observed_on DESC`,
    crop_en, `-${days} days`
  );
  if (rows.length < 3) return null;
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
