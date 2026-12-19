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

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

async function login(phone, extra = {}) {
  const { body } = await call("POST", "/auth/request-otp", { phone });
  return call("POST", "/auth/verify-otp", { phone, code: body.devCode, ...extra });
}
const token = async (phone, extra) => (await login(phone, extra)).body.token;

test("score reflects sales history and explains itself", async () => {
  const rahim = (await call("GET", "/credit/score", undefined, await token("01711000001"))).body;
  const salma = (await call("GET", "/credit/score", undefined, await token("01711000002"))).body;
  assert.ok(rahim.score > salma.score);
  assert.ok(rahim.score <= 900 && salma.score >= 300);
  assert.equal(rahim.factors.reduce((s, f) => s + f.weight, 0), 100);
  assert.ok(rahim.maxLoan > 0);
  assert.equal(salma.maxLoan, 0);
});

test("lender accounts cannot be self-registered", async () => {
  assert.equal((await login("01999000222", { name: "Fake", role: "lender" })).status, 422);
});

test("apply, then lender decides", async () => {
  const farmer = await token("01711000001");
  const lender = await token("01911000004");
  const apply = (extra) => call("POST", "/credit/applications", { amount: 15000, purpose: "Seed", consent: true, ...extra }, farmer);

  assert.equal((await apply({ consent: false })).status, 400);
  assert.equal((await apply({ amount: 10_000_000 })).status, 422);
  assert.equal((await apply({ amount: 1.5 })).status, 400);
  const created = await apply();
  assert.equal(created.status, 201);
  assert.equal((await apply()).status, 409);

  const id = created.body.application.id;
  const url = `/credit/applications/${id}`;
  assert.equal((await call("PATCH", url, { status: "approved" }, farmer)).status, 403);
  assert.equal((await call("GET", "/credit/applications", undefined, lender)).body.applications.length, 1);
  assert.equal((await call("PATCH", url, { status: "approved" }, lender)).body.application.status, "approved");
  assert.equal((await call("PATCH", url, { status: "declined" }, lender)).status, 404);

  const other = await token("01711000002");
  assert.equal((await call("GET", "/credit/applications", undefined, other)).body.applications.length, 0);
});
