import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { forecastPrice } from "../pricing.js";
import { shiftDay } from "../sql.js";

async function setup(prices, people = 2) {
  const db = await openDb(":memory:");
  for (let i = 1; i <= people; i++) await db.run("INSERT INTO users (phone, name, role) VALUES (?, ?, 'farmer')", `0171100000${i}`, `F${i}`);
  for (const [i, p] of prices.entries()) {
    await db.run(`INSERT INTO market_prices (crop_en, district, price, observed_on, user_id) VALUES ('Tomato', 'Bogura', ?, ${shiftDay()}, ?)`, p, `-${prices.length - 1 - i} days`, (i % people) + 1);
  }
  return db;
}

test("forecast: not enough days or people means no forecast", async () => {
  const few = await setup([30, 31, 32]);
  assert.deepEqual(await forecastPrice(few, "Tomato"), { crop_en: "Tomato", enough: false, days_of_data: 3, needed_days: 5 });
  const one = await setup([30, 31, 32, 33, 34, 35], 1);
  assert.equal((await forecastPrice(one, "Tomato")).enough, false);
  assert.equal((await forecastPrice(few, "Nothing")).enough, false);
});

test("forecast: a steady rise is projected forward and labelled up", async () => {
  const db = await setup([30, 31, 32, 33, 34, 35, 36, 37]);
  const f = await forecastPrice(db, "Tomato", 7);
  assert.equal(f.enough, true);
  assert.equal(f.direction, "up");
  assert.equal(f.current, 37);
  assert.ok(f.forecast > 37 && f.forecast <= 37 * 1.15 + 0.01, `forecast ${f.forecast}`);
  assert.equal(f.confidence, "low"); // under 14 days of data is never "medium"
});

test("forecast: a falling and a flat series", async () => {
  const down = await forecastPrice(await setup([40, 39, 38, 37, 36, 35]), "Tomato");
  assert.equal(down.direction, "down");
  assert.ok(down.forecast < down.current && down.forecast >= down.current * 0.85 - 0.01);
  const flat = await forecastPrice(await setup([30, 30, 30, 30, 30]), "Tomato");
  assert.equal(flat.direction, "steady");
  assert.equal(flat.forecast, 30);
});

test("forecast: a sudden jump cannot move the forecast more than 15%", async () => {
  const f = await forecastPrice(await setup([20, 20, 20, 20, 60, 90]), "Tomato");
  assert.ok(f.forecast <= f.current * 1.15 + 0.01);
});
