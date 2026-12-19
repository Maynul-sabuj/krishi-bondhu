import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { ago } from "../sql.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";
import { payOrder } from "./pay.js";

let server, base, t, db;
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

const newOrder = async (qty = 10) => {
  const l = (await call("GET", "/listings?crop=Tomato")).body.listings[0];
  const owner = l.farmer_name.includes("Rahim") ? t.rahim : t.salma;
  return { order: (await call("POST", "/orders", { listing_id: l.id, qty }, t.buyer)).body.order, owner };
};

test("checkout: start, confirm, and the order moves into escrow with a receipt", async () => {
  const { order, owner } = await newOrder();
  const start = await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer);
  assert.equal(start.status, 201);
  assert.equal(start.body.payment.msisdn, "018****0003"); // never the full number
  assert.equal(start.body.payment.status, "initiated");
  assert.equal(start.body.payment.amount, order.amount);
  const done = await call("POST", `/payments/${start.body.payment.id}/confirm`, { otp: start.body.demo.otp, pin: start.body.demo.pin }, t.buyer);
  assert.equal(done.status, 200);
  assert.equal(done.body.payment.status, "completed");
  assert.match(done.body.payment.trx_id, /^BK[0-9A-F]{10}$/);
  const got = (await call("GET", `/orders/${order.id}`, null, t.buyer)).body;
  assert.equal(got.order.status, "paid_escrow");
  assert.equal(got.payments.length, 1);
  assert.equal((await call("POST", `/payments/${start.body.payment.id}/confirm`, { otp: "1", pin: "1" }, t.buyer)).status, 409); // no double charge
  assert.equal((await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).status, 409); // already paid
  assert.ok(owner);
});

test("only the buyer can pay, and input is validated", async () => {
  const { order, owner } = await newOrder();
  assert.equal((await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, owner)).status, 403);
  assert.equal((await call("POST", "/payments", { order_id: order.id, phone: "12345" }, t.buyer)).status, 400);
  assert.equal((await call("POST", "/payments", { order_id: 9999, phone: "01811000003" }, t.buyer)).status, 404);
  assert.equal((await call("POST", "/payments", { order_id: order.id, phone: "01811000003" })).status, 401);
});

test("wrong code or PIN is refused, and three misses cancel the checkout", async () => {
  const { order } = await newOrder();
  const s = (await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).body;
  const bad = await call("POST", `/payments/${s.payment.id}/confirm`, { otp: s.demo.otp, pin: "00000" }, t.buyer);
  assert.equal(bad.status, 400);
  assert.equal(bad.body.attempts_left, 2);
  await call("POST", `/payments/${s.payment.id}/confirm`, { otp: "000000", pin: s.demo.pin }, t.buyer);
  const last = await call("POST", `/payments/${s.payment.id}/confirm`, { otp: "000000", pin: "1" }, t.buyer);
  assert.match(last.body.error, /Too many/);
  assert.equal((await call("POST", `/payments/${s.payment.id}/confirm`, { otp: s.demo.otp, pin: s.demo.pin }, t.buyer)).status, 409); // locked even with the right code
  assert.equal((await call("GET", `/orders/${order.id}`, null, t.buyer)).body.order.status, "placed");
});

test("someone else cannot confirm my payment, and a new start replaces the old one", async () => {
  const { order, owner } = await newOrder();
  const a = (await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).body;
  assert.equal((await call("POST", `/payments/${a.payment.id}/confirm`, { otp: a.demo.otp, pin: a.demo.pin }, owner)).status, 404);
  const b = (await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).body;
  assert.equal((await call("POST", `/payments/${a.payment.id}/confirm`, { otp: a.demo.otp, pin: a.demo.pin }, t.buyer)).status, 409); // replaced
  assert.equal((await call("POST", `/payments/${b.payment.id}/confirm`, { otp: b.demo.otp, pin: b.demo.pin }, t.buyer)).status, 200);
});

test("an expired checkout cannot be confirmed", async () => {
  const { order } = await newOrder();
  const s = (await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).body;
  await db.run(`UPDATE payments SET created_at = ${ago("10 minutes")} WHERE id = ?`, s.payment.id);
  const r = await call("POST", `/payments/${s.payment.id}/confirm`, { otp: s.demo.otp, pin: s.demo.pin }, t.buyer);
  assert.equal(r.status, 409);
  assert.match(r.body.error, /expired/);
});

test("money history: charge on pay, payout on confirm, refund on cancel after payment", async () => {
  const a = await newOrder(5);
  await payOrder(call, a.order.id, t.buyer);
  for (const [act, who] of [["ship", a.owner], ["deliver", a.owner], ["confirm", t.buyer]]) await call("POST", `/orders/${a.order.id}/${act}`, null, who);
  const farmerList = (await call("GET", "/payments", null, a.owner)).body;
  const payout = farmerList.payments.find((p) => p.order_id === a.order.id);
  assert.equal(payout.kind, "payout");
  assert.equal(payout.amount, a.order.amount);
  assert.ok(farmerList.totals.received >= a.order.amount);

  const b = await newOrder(5);
  await payOrder(call, b.order.id, t.buyer);
  await call("POST", `/orders/${b.order.id}/cancel`, null, b.owner);
  const mine = (await call("GET", "/payments", null, t.buyer)).body;
  assert.ok(mine.payments.some((p) => p.order_id === b.order.id && p.kind === "refund" && p.amount === b.order.amount));
  assert.ok(mine.payments.some((p) => p.order_id === b.order.id && p.kind === "charge"));
  // cancelling an unpaid order refunds nothing
  const c = await newOrder(5);
  await call("POST", `/orders/${c.order.id}/cancel`, null, t.buyer);
  assert.ok(!(await call("GET", "/payments", null, t.buyer)).body.payments.some((p) => p.order_id === c.order.id));
});

test("seeded sales come with matching charges and payouts; nobody sees another person's money", async () => {
  const farmer = (await call("GET", "/payments", null, t.rahim)).body;
  assert.equal(farmer.payments.filter((p) => p.kind === "payout").length >= 8, true);
  assert.equal(farmer.totals.received >= 48000, true);
  const salma = (await call("GET", "/payments", null, t.salma)).body;
  assert.equal(salma.payments.every((p) => p.kind === "payout"), true);
  assert.ok(salma.totals.received < farmer.totals.received);
});

test("checkout is switched off in production unless enabled", async () => {
  const { order } = await newOrder();
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    assert.equal((await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).status, 501);
    process.env.SIMULATED_PAYMENTS = "1";
    assert.equal((await call("POST", "/payments", { order_id: order.id, phone: "01811000003" }, t.buyer)).status, 201);
  } finally { delete process.env.SIMULATED_PAYMENTS; if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
});
