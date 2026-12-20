import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { payOrder } from "./pay.js";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base, buyer, farmer, other;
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
  [buyer, farmer, other] = await Promise.all(["01811000003", "01711000001", "01711000002"].map(token));
});
after(async () => { server.close(); await db.close(); });

const tomato = async () => (await call("GET", "/listings?crop=Tomato")).body.listings[0];
const act = (id, action, t) => call("POST", `/orders/${id}/${action}`, undefined, t);

test("full order flow releases escrow and counts towards credit", async () => {
  const before = (await call("GET", "/credit/score", undefined, farmer)).body.factors.find((f) => f.key === "sales_value");
  const listing = await tomato();
  const made = await call("POST", "/orders", { listing_id: listing.id, qty: 100 }, buyer);
  assert.equal(made.status, 201);
  assert.equal(made.body.order.amount, 2600);
  const { id } = made.body.order;

  assert.equal((await act(id, "ship", farmer)).status, 409); // not paid yet
  assert.equal((await act(id, "pay", buyer)).status, 404); // paying only happens through /payments
  assert.equal((await act(id, "toString", buyer)).status, 404);
  assert.equal((await payOrder(call, id, buyer)).status, 200);
  for (const [action, t] of [["ship", farmer], ["deliver", farmer], ["confirm", buyer]]) {
    assert.equal((await act(id, action, t)).status, 200, action);
  }
  assert.equal((await act(id, "cancel", buyer)).status, 409);
  const later = (await call("GET", "/credit/score", undefined, farmer)).body.factors.find((f) => f.key === "sales_value");
  assert.ok(later.value > before.value);
});

test("cannot oversell; cancelling returns stock and does not penalise the farmer", async () => {
  const listing = await tomato();
  const order = (qty) => call("POST", "/orders", { listing_id: listing.id, qty }, buyer);
  assert.equal((await order(listing.available + 1)).status, 409);
  assert.equal((await order(-1)).status, 400);
  const all = await order(listing.available);
  assert.equal(all.status, 201);
  assert.equal(await tomato(), undefined); // sold out
  assert.equal((await act(all.body.order.id, "cancel", buyer)).status, 200);
  assert.equal((await tomato()).available, listing.available);
  const score = (await call("GET", "/credit/score", undefined, farmer)).body;
  assert.equal(score.factors.find((f) => f.key === "reliability").value, 100);
});

test("an order keeps a dated history of each step and only its two parties can read it", async () => {
  const l = await tomato();
  const o = (await call("POST", "/orders", { listing_id: l.id, qty: 1 }, buyer)).body.order;
  await payOrder(call, o.id, buyer);
  await call("POST", `/orders/${o.id}/ship`, null, farmer);
  const got = (await call("GET", `/orders/${o.id}`, null, buyer)).body;
  assert.deepEqual(got.events.map((e) => e.status), ["placed", "paid_escrow", "in_transit"]);
  assert.ok(got.events[0].created_at);
  assert.equal((await call("GET", `/orders/${o.id}`, null, other)).status, 404);
});

test("buyers ordering at the same moment cannot take more than the stock", async () => {
  // Salma's brinjal listing has 300 kg. Eight simultaneous orders of 100 kg: exactly three may succeed.
  const listing = (await call("GET", "/listings?crop=Brinjal")).body.listings[0];
  const results = await Promise.all(Array.from({ length: 8 }, () => call("POST", "/orders", { listing_id: listing.id, qty: 100 }, buyer)));
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(results.filter((r) => r.status === 409 || r.status === 404).length, 5);
  const left = (await db.get("SELECT SUM(qty) AS n FROM orders WHERE listing_id = ? AND status != 'cancelled'", listing.id)).n;
  assert.equal(left, 300);
});

test("a finished sale and a new listing both become price observations", async () => {
  const n = (await db.get("SELECT COUNT(*) AS n FROM market_prices WHERE user_id IS NOT NULL")).n;
  assert.ok(n >= 1, "the completed sale in the first test should have been recorded");
  const made = await call("POST", "/listings", { crop_en: "Okra", crop_bn: "ঢেঁড়স", price: 44, qty: 30 }, farmer);
  assert.equal(made.status, 201);
  const row = await db.get("SELECT price FROM market_prices WHERE lower(crop_en) = 'okra'");
  assert.equal(row.price, 44);
});
