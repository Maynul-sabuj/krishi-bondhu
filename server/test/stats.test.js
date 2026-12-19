import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base;
before(async () => {
  db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await db.close(); });

test("public stats match the seeded data and expose no personal fields", async () => {
  const res = await fetch(base + "/stats"); // no sign-in needed
  assert.equal(res.status, 200);
  const s = await res.json();
  assert.equal(s.users.farmers, 2);
  assert.equal(s.users.experts, 1);
  assert.equal(s.sales.orders, 8);
  assert.equal(s.sales.value, 48000);
  assert.equal(s.loans.approved, 0);
  assert.ok(!JSON.stringify(s).match(/0\d{10}/), "no phone numbers");
});
