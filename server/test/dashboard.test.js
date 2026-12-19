import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base, t;
const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const token = async (phone) => {
  const { body } = await call("POST", "/auth/request-otp", { phone });
  return (await call("POST", "/auth/verify-otp", { phone, code: body.devCode })).body.token;
};
before(async () => {
  db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  t = { rahim: await token("01711000001"), salma: await token("01711000002"), buyer: await token("01811000003") };
});
after(async () => { server.close(); await db.close(); });

test("dashboard is for farmers and shows only their own numbers", async () => {
  assert.equal((await call("GET", "/dashboard")).status, 401);
  assert.equal((await call("GET", "/dashboard", null, t.buyer)).status, 403);
  const d = (await call("GET", "/dashboard", null, t.rahim)).body;
  assert.equal(d.sales.orders, 8);
  assert.equal(d.sales.income, 48000);
  assert.equal(d.sales.kg, 2400);
  assert.equal(d.open_count, 0);
  const s = (await call("GET", "/dashboard", null, t.salma)).body;
  assert.equal(s.sales.orders, 0);
  assert.equal(s.sales.income, 0);
});

test("a new order shows up as open until it is complete", async () => {
  const l = (await call("GET", "/listings?crop=Tomato")).body.listings[0];
  const o = (await call("POST", "/orders", { listing_id: l.id, qty: 1 }, t.buyer)).body.order;
  const owner = l.farmer_name.includes("Rahim") ? t.rahim : t.salma;
  const d = (await call("GET", "/dashboard", null, owner)).body;
  assert.equal(d.open_count, 1);
  assert.equal(d.open_orders[0].id, o.id);
  assert.ok(d.listings >= 1);
});
