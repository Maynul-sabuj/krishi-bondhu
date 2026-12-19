import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base, farmer, other, expert, newExpert, buyer, expertId;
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
  db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  [farmer, other, expert, buyer] = await Promise.all(["01711000001", "01711000002", "01511000007", "01811000003"].map((p) => token(p)));
  newExpert = await token("01999000555", { name: "Self Signup", role: "expert" });
  expertId = (await call("GET", "/experts", undefined, farmer)).body.experts[0].user_id;
});
after(() => server.close());

const ask = (body = {}, t = farmer) => call("POST", "/experts/consultations", { expert_id: expertId, crop: "Tomato", question: "Brown spots", ...body }, t);

test("only verified experts are listed or can be asked", async () => {
  const list = (await call("GET", "/experts", undefined, farmer)).body.experts;
  assert.deepEqual(list.map((e) => e.name), ["Tanzila Rahman"]);
  await call("GET", "/experts/me", undefined, newExpert); // creates the unverified profile
  const id = (await db.get("SELECT id FROM users WHERE phone = '01999000555'")).id;
  assert.equal((await ask({ expert_id: id })).status, 404);
  assert.equal((await call("GET", "/experts", undefined, buyer)).status, 403);
});

test("ask, reply, and visibility", async () => {
  assert.equal((await ask({ question: " " })).status, 400);
  assert.equal((await ask({ crop: "" })).status, 400);
  assert.equal((await ask({}, expert)).status, 403);
  const made = await ask();
  assert.equal(made.status, 201);
  const url = `/experts/consultations/${made.body.consultation.id}/reply`;
  assert.equal((await call("POST", url, { reply: "Spray" }, farmer)).status, 403);
  assert.equal((await call("POST", url, { reply: "Spray" }, newExpert)).status, 404); // not their question
  assert.equal((await call("POST", url, { reply: "" }, expert)).status, 400);
  const done = await call("POST", url, { reply: "Spray Mancozeb" }, expert);
  assert.equal(done.body.consultation.status, "answered");
  assert.equal((await call("POST", url, { reply: "Again" }, expert)).status, 409);
  assert.equal((await call("GET", "/experts/consultations", undefined, farmer)).body.consultations[0].reply, "Spray Mancozeb");
  assert.equal((await call("GET", "/experts/consultations", undefined, other)).body.consultations.length, 0);
  assert.equal((await call("GET", "/experts/consultations", undefined, newExpert)).body.consultations.length, 0);
});

test("a farmer can have at most 5 unanswered questions; profile validation", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await ask({}, other)).status, 201);
  assert.equal((await ask({}, other)).status, 409);
  assert.equal((await call("PUT", "/experts/me", { field: "" }, expert)).status, 400);
  assert.equal((await call("PUT", "/experts/me", { field: "Soil science" }, expert)).body.profile.field, "Soil science");
});
