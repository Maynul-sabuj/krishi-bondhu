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
const token = async (phone) => {
  const { body } = await call("POST", "/auth/request-otp", { phone });
  return (await call("POST", "/auth/verify-otp", { phone, code: body.devCode })).body.token;
};
before(async () => {
  const db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  t = { rahim: await token("01711000001"), salma: await token("01711000002"), buyer: await token("01811000003") };
});
after(() => server.close());

test("profile and courses are for farmers only", async () => {
  assert.equal((await call("GET", "/profile")).status, 401);
  assert.equal((await call("GET", "/profile", null, t.buyer)).status, 403);
  assert.equal((await call("GET", "/courses", null, t.buyer)).status, 403);
});

test("profile shows real totals and saves edits", async () => {
  const p = (await call("GET", "/profile", null, t.rahim)).body;
  assert.equal(p.stats.sales, 8);
  assert.ok(p.stats.score >= 300);
  assert.equal((await call("GET", "/profile", null, t.salma)).body.stats.sales, 0);
  const r = await call("PUT", "/profile", { name: "Rahim U.", district: "Jashore", village: "Maheshpur", land_acres: "1.5", crops: "Rice, tomato" }, t.rahim);
  assert.equal(r.status, 200);
  assert.equal(r.body.user.name, "Rahim U.");
  assert.equal(r.body.profile.land_acres, 1.5);
  assert.equal((await call("GET", "/profile", null, t.rahim)).body.profile.village, "Maheshpur");
  assert.equal((await call("GET", "/profile", null, t.salma)).body.profile.village, ""); // not shared
});

test("profile rejects bad input", async () => {
  const ok = { name: "X", district: "Jashore" };
  assert.equal((await call("PUT", "/profile", { ...ok, name: " " }, t.rahim)).status, 400);
  assert.equal((await call("PUT", "/profile", { ...ok, district: "Mars" }, t.rahim)).status, 400);
  assert.equal((await call("PUT", "/profile", { ...ok, land_acres: -2 }, t.rahim)).status, 400);
  assert.equal((await call("PUT", "/profile", { ...ok, land_acres: "abc" }, t.rahim)).status, 400);
  assert.equal((await call("PUT", "/profile", { ...ok, village: "x".repeat(81) }, t.rahim)).status, 400);
});

test("courses unlock in order and finishing one earns a certificate", async () => {
  const list = (await call("GET", "/courses", null, t.rahim)).body;
  assert.equal(list.courses.length, 6);
  const c = list.courses.find((x) => x.lessons === 4); // AWD course
  assert.equal(c.progress, 0);
  assert.equal((await call("POST", `/courses/${c.id}/lessons/2/complete`, null, t.rahim)).status, 409);
  assert.equal((await call("POST", `/courses/${c.id}/lessons/9/complete`, null, t.rahim)).status, 400);
  assert.equal((await call("POST", "/courses/999/lessons/1/complete", null, t.rahim)).status, 404);
  for (let i = 1; i <= 4; i++) await call("POST", `/courses/${c.id}/lessons/${i}/complete`, null, t.rahim);
  await call("POST", `/courses/${c.id}/lessons/1/complete`, null, t.rahim); // repeat is harmless
  const after = (await call("GET", "/courses", null, t.rahim)).body;
  const done = after.courses.find((x) => x.id === c.id);
  assert.equal(done.progress, 100);
  assert.equal(done.completed, true);
  assert.equal(done.enrolled, 1);
  assert.equal(after.certificates, 1);
  assert.equal((await call("GET", "/courses", null, t.salma)).body.courses.find((x) => x.id === c.id).progress, 0);
  const prof = (await call("GET", "/profile", null, t.rahim)).body.stats;
  assert.equal(prof.certificates, 1);
  assert.equal(prof.courses, 1);
});
