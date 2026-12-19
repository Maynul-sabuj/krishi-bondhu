import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { agoDay } from "../sql.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base, farmer, other, buyer;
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
  [farmer, other, buyer] = await Promise.all(["01711000001", "01711000002", "01811000003"].map(token));
});
after(() => server.close());

const book = (body, t = farmer) => call("POST", "/warehouses/bookings", { warehouse_id: 3, tons: 10, months: 2, ...body }, t);
const free = async (id) => (await call("GET", "/warehouses", undefined, farmer)).body.warehouses.find((w) => w.id === id).free;

test("booking reserves space, prices rent, and is farmers-only", async () => {
  assert.equal((await call("GET", "/warehouses", undefined, buyer)).status, 403);
  const before = await free(3);
  const made = await book();
  assert.equal(made.status, 201);
  assert.equal(made.body.booking.rent, 10 * 2 * 1400);
  assert.equal(await free(3), before - 10);
});

test("validation and capacity", async () => {
  assert.equal((await book({ tons: 0 })).status, 400);
  assert.equal((await book({ months: 13 })).status, 400);
  assert.equal((await book({ months: 1.5 })).status, 400);
  assert.equal((await book({ warehouse_id: 99 })).status, 404);
  assert.equal((await book({ tons: 1000 })).status, 409);
  const left = await free(3);
  assert.equal((await book({ tons: left }, other)).status, 201);
  assert.equal(await free(3), 0);
  assert.equal((await book({ tons: 1 })).status, 409);
});

test("cancelling frees space; ended bookings free space too; others cannot cancel", async () => {
  const mine = (await call("GET", "/warehouses/bookings", undefined, farmer)).body.bookings[0];
  assert.equal((await call("POST", `/warehouses/bookings/${mine.id}/cancel`, undefined, other)).status, 404);
  assert.equal((await call("POST", `/warehouses/bookings/${mine.id}/cancel`, undefined, farmer)).body.booking.status, "cancelled");
  assert.equal(await free(3), 10);
  assert.equal((await call("POST", `/warehouses/bookings/${mine.id}/cancel`, undefined, farmer)).status, 409);
  const theirs = (await call("GET", "/warehouses/bookings", undefined, other)).body.bookings[0];
  await db.run(`UPDATE warehouse_bookings SET end_date = ${agoDay("1 day")} WHERE id = ?`, theirs.id);
  assert.equal(await free(3), 10 + theirs.tons);
  const ended = (await call("GET", "/warehouses/bookings", undefined, other)).body.bookings[0];
  assert.equal(ended.state, "ended");
  assert.equal((await call("POST", `/warehouses/bookings/${theirs.id}/cancel`, undefined, other)).status, 409);
});
