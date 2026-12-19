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
const ask = (message, who = "rahim") => call("POST", "/assistant", { message }, t[who]);

test("farmers only, and message is validated", async () => {
  assert.equal((await call("POST", "/assistant", { message: "hi" })).status, 401);
  assert.equal((await ask("loan", "buyer")).status, 403);
  assert.equal((await ask("")).status, 400);
  assert.equal((await ask("x".repeat(301))).status, 400);
});

test("credit answer uses the farmer's own score", async () => {
  const mine = (await call("GET", "/credit/score", null, t.rahim)).body;
  const a = (await ask("How can I get a loan?")).body;
  assert.equal(a.intent, "credit");
  assert.ok(a.reply.en.includes(String(mine.score)));
  const s = (await ask("loan?", "salma")).body;
  assert.match(s.reply.en, /Not eligible/); // Salma has no sales
  assert.ok(!s.reply.en.includes(String(mine.score)));
});

test("price answer shows the market price and my own listing", async () => {
  const a = (await ask("What price should I sell tomatoes at?")).body;
  assert.equal(a.intent, "price");
  assert.match(a.reply.en, /Tomato/);
  assert.match(a.reply.en, /Market price/);
  const bn = (await ask("এখন টমেটো কত দামে বিক্রি করব?")).body;
  assert.equal(bn.intent, "price");
  assert.match(bn.reply.bn, /টমেটো/);
  const all = (await ask("price?")).body.reply.en;
  assert.match(all, /Brinjal/);
});

test("orders and stock answers", async () => {
  const buyerLogin = t.buyer;
  const listing = (await call("GET", "/listings", null, buyerLogin)).body.listings.find((l) => l.farmer_name?.includes("Rahim") && l.status === "active");
  if (listing) await call("POST", "/orders", { listing_id: listing.id, qty: 1 }, buyerLogin);
  const o = (await ask("my orders")).body;
  assert.equal(o.intent, "orders");
  assert.match(o.reply.en, /completed sale/);
  const st = (await ask("my listings")).body;
  assert.equal(st.intent, "stock");
});

test("unknown questions return no intent so the app can fall back", async () => {
  assert.equal((await ask("my rice leaves have spots")).body.intent, null);
  assert.equal((await ask("I need help with something")).body.intent, null);
});
