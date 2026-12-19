import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let server, base, farmer, other, worker, buyer;
const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const token = async (phone, extra) => {
  const { body } = await call("POST", "/auth/request-otp", { phone });
  return (await call("POST", "/auth/verify-otp", { phone, code: body.devCode, ...extra })).body.token;
};
before(async () => {
  const db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  farmer = await token("01711000001");
  other = await token("01711000002");
  worker = await token("01611000005");
  buyer = await token("01811000003");
});
after(() => server.close());

const hire = (body, t = farmer) => call("POST", "/labour/requests", { worker_id: 4, skill: 0, start_date: "2026-12-20", days: 2, ...body }, t);

test("worker ids and access", async () => {
  const list = (await call("GET", "/labour/workers", undefined, farmer)).body.workers;
  assert.equal(list.length, 2);
  assert.equal(list[0].user_id, 4);
  assert.equal((await call("GET", "/labour/workers", undefined, buyer)).status, 403);
  assert.equal((await call("GET", "/labour/workers", undefined, worker)).status, 403);
});

test("profile validation", async () => {
  assert.equal((await call("PUT", "/labour/me", { wage: 50 }, worker)).status, 400);
  assert.equal((await call("PUT", "/labour/me", { skills: [9] }, worker)).status, 400);
  assert.equal((await call("PUT", "/labour/me", { available: "yes" }, worker)).status, 400);
  assert.equal((await call("PUT", "/labour/me", { wage: 650 }, farmer)).status, 403);
  const ok = await call("PUT", "/labour/me", { wage: 650 }, worker);
  assert.equal(ok.body.profile.wage, 650);
  assert.deepEqual(ok.body.profile.skills, [0, 2, 3]);
});

test("hire, accept, complete; rules are enforced", async () => {
  assert.equal((await hire({ days: 0 })).status, 400);
  assert.equal((await hire({ start_date: "soon" })).status, 400);
  assert.equal((await hire({ skill: 4 })).status, 409); // worker does not offer it
  assert.equal((await hire({ worker_id: 99 })).status, 404);
  assert.equal((await hire({}, worker)).status, 403);
  const made = await hire({});
  assert.equal(made.status, 201);
  assert.equal(made.body.request.wage, 650);
  assert.equal((await hire({})).status, 409); // duplicate pending
  const url = `/labour/requests/${made.body.request.id}`;
  assert.equal((await call("POST", `${url}/accept`, undefined, farmer)).status, 403);
  assert.equal((await call("POST", `${url}/accept`, undefined, other)).status, 404);
  assert.equal((await call("POST", `${url}/complete`, undefined, farmer)).status, 409); // not accepted yet
  assert.equal((await call("POST", `${url}/toString`, undefined, worker)).status, 404);
  assert.equal((await call("POST", `${url}/accept`, undefined, worker)).body.request.status, "accepted");
  assert.equal((await call("POST", `${url}/complete`, undefined, farmer)).body.request.status, "completed");
  assert.equal((await call("POST", `${url}/cancel`, undefined, farmer)).status, 409);
  assert.equal((await call("GET", "/labour/requests", undefined, worker)).body.requests.length, 1);
  assert.equal((await call("GET", "/labour/requests", undefined, other)).body.requests.length, 0);
});

test("an unavailable worker cannot be hired", async () => {
  await call("PUT", "/labour/me", { available: false }, worker);
  assert.equal((await hire({})).status, 409);
});

test("a new self-registered worker gets a profile on first use", async () => {
  const w = await token("01999000444", { name: "New Worker", role: "worker" });
  const me = await call("GET", "/labour/me", undefined, w);
  assert.equal(me.body.profile.wage, 600);
  assert.deepEqual(me.body.profile.skills, []);
});
