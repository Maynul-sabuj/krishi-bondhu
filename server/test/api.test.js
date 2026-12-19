import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";
import { normalizePhone, signToken, verifyToken } from "../auth.js";

let server, base;
before(async () => {
  const db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

const post = (path, body, token) =>
  fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });

async function login(phone, extra = {}) {
  const { devCode } = await (await post("/auth/request-otp", { phone })).json();
  const res = await post("/auth/verify-otp", { phone, code: devCode, ...extra });
  return { res, body: await res.clone().json() };
}

test("phone normalization", () => {
  assert.equal(normalizePhone("+8801711000001"), "01711000001");
  assert.equal(normalizePhone("017 1100-0001"), "01711000001");
  assert.equal(normalizePhone("12345"), null);
});

test("token tamper detection", () => {
  const t = signToken({ id: 1, role: "farmer" });
  assert.equal(verifyToken(t).sub, 1);
  assert.equal(verifyToken(t.slice(0, -2) + "xx"), null);
});

test("new user needs name+role, then can sign up and call /me", async () => {
  const first = await login("01999000111");
  assert.equal(first.res.status, 422);
  const ok = await login("01999000111", { name: "Test Farmer", role: "farmer", district: "Bogura" });
  assert.equal(ok.res.status, 200);
  const me = await (await fetch(base + "/auth/me", { headers: { authorization: `Bearer ${ok.body.token}` } })).json();
  assert.equal(me.user.name, "Test Farmer");
});

test("wrong OTP rejected", async () => {
  await post("/auth/request-otp", { phone: "01711000001" });
  const res = await post("/auth/verify-otp", { phone: "01711000001", code: "000000" });
  assert.equal(res.status, 401);
});

test("listings: public read, farmer-only create, validation", async () => {
  const list = await (await fetch(base + "/listings")).json();
  assert.ok(list.listings.length >= 2);

  assert.equal((await post("/listings", { crop_en: "Okra" })).status, 401);

  const buyer = await login("01811000003");
  const denied = await post("/listings", { crop_en: "Okra", crop_bn: "ঢেঁড়স", qty: 10, price: 40 }, buyer.body.token);
  assert.equal(denied.status, 403);

  const farmer = await login("01711000001");
  const bad = await post("/listings", { crop_en: "Okra", crop_bn: "ঢেঁড়স", qty: -5, price: 40 }, farmer.body.token);
  assert.equal(bad.status, 400);
  const good = await post("/listings", { crop_en: "Okra", crop_bn: "ঢেঁড়স", qty: 50, price: 40 }, farmer.body.token);
  assert.equal(good.status, 201);
  const filtered = await (await fetch(base + "/listings?crop=okra")).json();
  assert.equal(filtered.listings.length, 1);
});

test("fair price suggestion", async () => {
  const s = await (await fetch(base + "/listings/price-suggestion?crop=Tomato&grade=B")).json();
  assert.ok(s.low < s.median && s.median < s.high);
  assert.equal((await fetch(base + "/listings/price-suggestion?crop=Unobtainium")).status, 404);
});
