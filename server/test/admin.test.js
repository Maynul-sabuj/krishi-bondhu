import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let server, base, t;
const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const login = async (phone, extra) => {
  const { body } = await call("POST", "/auth/request-otp", { phone });
  return (await call("POST", "/auth/verify-otp", { phone, code: body.devCode, ...extra })).body;
};
before(async () => {
  const db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  t = { admin: (await login("01999000000")).token, farmer: (await login("01711000001")).token, expert: (await login("01511000007")).token };
});
after(() => server.close());

test("only admins can use admin routes", async () => {
  assert.equal((await call("GET", "/admin/experts")).status, 401);
  assert.equal((await call("GET", "/admin/experts", null, t.farmer)).status, 403);
  assert.equal((await call("POST", "/admin/experts/6/verify", { verified: false }, t.expert)).status, 403);
});

test("admin cannot be self-registered", async () => {
  const { body } = await call("POST", "/auth/request-otp", { phone: "01911999999" });
  const r = await call("POST", "/auth/verify-otp", { phone: "01911999999", code: body.devCode, name: "Sneaky", role: "admin" });
  assert.equal(r.status, 422);
});

test("verify a new expert, then they appear to farmers and are notified", async () => {
  const s = await login("01511999999", { name: "New Expert", role: "expert", district: "Jashore" });
  await call("GET", "/experts/me", null, s.token);
  let list = (await call("GET", "/admin/experts", null, t.admin)).body;
  const e = list.experts.find((x) => x.name === "New Expert");
  assert.equal(e.verified, false);
  assert.equal(list.pending, 1);
  await call("PUT", "/experts/me", { field: "Soil science" }, s.token);
  assert.equal((await call("GET", "/experts", null, t.farmer)).body.experts.some((x) => x.name === "New Expert"), false);
  assert.equal((await call("POST", `/admin/experts/${e.id}/verify`, { verified: true }, t.admin)).status, 200);
  assert.equal((await call("GET", "/experts", null, t.farmer)).body.experts.some((x) => x.name === "New Expert"), true);
  const notes = (await call("GET", "/notifications", null, s.token)).body.notifications;
  assert.ok(notes.some((x) => x.kind === "expert_verified"));
  // revoke hides them again
  await call("POST", `/admin/experts/${e.id}/verify`, { verified: false }, t.admin);
  assert.equal((await call("GET", "/experts", null, t.farmer)).body.experts.some((x) => x.name === "New Expert"), false);
});

test("bad input is rejected", async () => {
  assert.equal((await call("POST", "/admin/experts/6/verify", { verified: "yes" }, t.admin)).status, 400);
  assert.equal((await call("POST", "/admin/experts/9999/verify", { verified: true }, t.admin)).status, 404);
  assert.equal((await call("POST", "/admin/experts/1/verify", { verified: true }, t.admin)).status, 404); // a farmer, not an expert
});

test("admin lists real warehouses, farmers see them, and one with bookings cannot be removed", async () => {
  const bad = await call("POST", "/admin/warehouses", { name: "X", place: "Y", owner: "Z", type: "hot", cap: 10, per_ton_month: 100 }, t.admin);
  assert.equal(bad.status, 400);
  assert.equal((await call("POST", "/admin/warehouses", { name: "X", place: "Y", owner: "Z", type: "dry", cap: 10, per_ton_month: 100 }, t.farmer)).status, 403);
  const made = await call("POST", "/admin/warehouses", { name: "Jashore Cold Store", place: "Jashore", owner: "Rahman Traders", type: "cold", cap: 50, per_ton_month: 900, feats: ["Cold room", " "] }, t.admin);
  assert.equal(made.status, 201);
  assert.deepEqual(made.body.warehouse.feats, ["Cold room"]);
  const id = made.body.warehouse.id;
  const seen = (await call("GET", "/warehouses", undefined, t.farmer)).body.warehouses;
  assert.ok(seen.some((w) => w.id === id && w.name_en === "Jashore Cold Store" && w.free === 50));
  const booked = await call("POST", "/warehouses/bookings", { warehouse_id: id, tons: 5, months: 2 }, t.farmer);
  assert.equal(booked.status, 201);
  assert.equal((await call("DELETE", `/admin/warehouses/${id}`, undefined, t.admin)).status, 409);
  await call("POST", `/warehouses/bookings/${booked.body.booking.id}/cancel`, undefined, t.farmer);
  assert.equal((await call("DELETE", `/admin/warehouses/${id}`, undefined, t.admin)).status, 200);
  assert.equal((await call("DELETE", `/admin/warehouses/${id}`, undefined, t.admin)).status, 404);
});
