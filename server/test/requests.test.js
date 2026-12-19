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
  t = { rahim: await token("01711000001"), salma: await token("01711000002"), buyer: await token("01811000003"), worker: await token("01611000005") };
});
after(() => server.close());
const post = (qty = 100, price = 25, crop = "Tomato") => call("POST", "/requests", { crop_en: crop, qty, offer_price: price, needed_by: "2027-01-10" }, t.buyer);
const myListing = async (who, crop) => {
  const ls = (await call("GET", "/listings?crop=" + crop)).body.listings;
  return ls.find((l) => l.farmer_name.includes(who === "rahim" ? "Rahim" : "Salma"));
};

test("only buyers post requests; input is validated", async () => {
  assert.equal((await call("GET", "/requests")).status, 401);
  assert.equal((await call("GET", "/requests", null, t.worker)).status, 403);
  assert.equal((await call("POST", "/requests", { crop_en: "Tomato", qty: 5, offer_price: 20 }, t.rahim)).status, 403);
  assert.equal((await post(0)).status, 400);
  assert.equal((await post(10, -1)).status, 400);
  assert.equal((await post(10, 20, "")).status, 400);
  assert.equal((await call("POST", "/requests", { crop_en: "Tomato", qty: 5, offer_price: 20, needed_by: "soon" }, t.buyer)).status, 400);
});

test("full flow: request, offer, accept creates an order at the buyer's price", async () => {
  const q = (await post(100, 25)).body.request;
  assert.equal(q.status, "open");
  const seen = (await call("GET", "/requests", null, t.rahim)).body.requests;
  assert.ok(seen.some((x) => x.id === q.id));
  const l = await myListing("rahim", "Tomato") ?? await myListing("salma", "Tomato");
  const owner = l.farmer_name.includes("Rahim") ? t.rahim : t.salma;
  const bad = await call("POST", `/requests/${q.id}/offers`, { listing_id: l.id, qty: 500 }, owner);
  assert.equal(bad.status, 409); // more than asked
  const offer = (await call("POST", `/requests/${q.id}/offers`, { listing_id: l.id, qty: 10 }, owner)).body.offer;
  assert.equal(offer.status, "pending");
  assert.equal((await call("POST", `/requests/${q.id}/offers`, { listing_id: l.id, qty: 10 }, owner)).status, 409); // duplicate
  const mine = (await call("GET", "/requests", null, t.buyer)).body.requests.find((x) => x.id === q.id);
  assert.equal(mine.offers.length, 1);
  assert.equal((await call("POST", `/requests/${q.id}/offers/${offer.id}/accept`, null, owner)).status, 403); // farmer cannot accept
  const ok = await call("POST", `/requests/${q.id}/offers/${offer.id}/accept`, null, t.buyer);
  assert.equal(ok.status, 200);
  const order = (await call("GET", `/orders/${ok.body.order_id}`, null, t.buyer)).body.order;
  assert.equal(order.amount, 250); // 10 kg at the buyer's 25
  assert.equal(order.status, "placed");
  const after = (await call("GET", "/requests", null, t.buyer)).body.requests.find((x) => x.id === q.id);
  assert.equal(after.status, "fulfilled");
  assert.equal((await call("POST", `/requests/${q.id}/offers/${offer.id}/accept`, null, t.buyer)).status, 409);
});

test("offers must match the crop, and closing declines pending offers", async () => {
  const q = (await post(50, 30, "Potato")).body.request;
  const tomato = await myListing("rahim", "Tomato") ?? await myListing("salma", "Tomato");
  const owner = tomato.farmer_name.includes("Rahim") ? t.rahim : t.salma;
  assert.equal((await call("POST", `/requests/${q.id}/offers`, { listing_id: tomato.id, qty: 5 }, owner)).status, 409); // wrong crop
  const potato = await myListing("rahim", "Potato");
  if (potato) {
    const o = await call("POST", `/requests/${q.id}/offers`, { listing_id: potato.id, qty: 5 }, t.rahim);
    assert.equal(o.status, 201);
  }
  assert.equal((await call("POST", `/requests/${q.id}/close`, null, t.buyer)).status, 200);
  assert.equal((await call("POST", `/requests/${q.id}/close`, null, t.buyer)).status, 409);
  const gone = (await call("GET", "/requests", null, t.rahim)).body.requests;
  assert.ok(!gone.some((x) => x.id === q.id));
});

test("a buyer is limited to 5 open requests", async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await post(10, 20, "Brinjal");
  assert.equal(last.status, 409);
});
