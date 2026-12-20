import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { ensureStaff } from "../staff.js";
import { recordPrice, suggestPrice } from "../pricing.js";

const quiet = () => { const out = []; return { out, log: (m) => out.push(m), warn: (m) => out.push("WARN " + m) }; };

test("admin and lender accounts are created from the environment, once, on a database with no demo data", async () => {
  const db = await openDb(":memory:");
  const log = quiet();
  const env = { ADMIN_PHONE: "+8801912345678", ADMIN_NAME: "Maynul", LENDER_PHONE: "01812345678" };
  await ensureStaff(db, env, log);
  await ensureStaff(db, env, log); // second start changes nothing
  const rows = await db.all("SELECT phone, name, role FROM users ORDER BY role");
  assert.deepEqual(rows, [{ phone: "01912345678", name: "Maynul", role: "admin" }, { phone: "01812345678", name: "Krishi Bondhu Lender", role: "lender" }]);
  assert.equal(log.out.filter((l) => l.startsWith("Created")).length, 2);
  await db.close();
});

test("a bad number, or one that belongs to someone else, is refused with a warning", async () => {
  const db = await openDb(":memory:");
  await db.run("INSERT INTO users (phone, name, role) VALUES ('01712345678', 'A farmer', 'farmer')");
  const log = quiet();
  await ensureStaff(db, { ADMIN_PHONE: "12345", LENDER_PHONE: "01712345678" }, log);
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin','lender')")).n, 0);
  assert.equal(log.out.filter((l) => l.startsWith("WARN")).length, 2);
  await db.close();
});

test("market prices come from real activity and need two different people", async () => {
  const db = await openDb(":memory:");
  const mk = async (phone, district) => (await db.get("INSERT INTO users (phone, name, role, district) VALUES (?, 'x', 'farmer', ?) RETURNING id", phone, district)).id;
  const a = await mk("01711111111", "Jashore"), b = await mk("01722222222", "Bogura");
  assert.equal(await suggestPrice(db, "Tomato"), null);
  await recordPrice(db, { crop_en: "Tomato", userId: a, price: 30 });
  await recordPrice(db, { crop_en: "tomato", userId: a, price: 99 }); // same person, same crop, same day: ignored
  await recordPrice(db, { crop_en: "Tomato", userId: a, price: -5 }); // nonsense: ignored
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM market_prices")).n, 1);
  await db.run("INSERT INTO market_prices (crop_en, price, observed_on, user_id) VALUES ('Tomato', 31, (to_char(now(),'YYYY-MM-DD')::date - 1)::text, ?)", a);
  await db.run("INSERT INTO market_prices (crop_en, price, observed_on, user_id) VALUES ('Tomato', 29, (to_char(now(),'YYYY-MM-DD')::date - 2)::text, ?)", a);
  assert.equal(await suggestPrice(db, "Tomato"), null); // 3 observations but only one person
  await recordPrice(db, { crop_en: "Tomato", userId: b, price: 32 });
  const s = await suggestPrice(db, "Tomato");
  assert.equal(s.samples, 4);
  assert.ok(s.median >= 29 && s.median <= 32);
  await db.close();
});
