import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base, farmer, otherFarmer, buyer, rival;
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
  farmer = await token("01711000001");
  otherFarmer = await token("01711000002");
  buyer = await token("01811000003");
  rival = await token("01999000333", { name: "Rival Store", role: "buyer" });
});
after(() => server.close());

const lot = { crop_bn: "আলু", crop_en: "Potato", qty: 100, start_price: 20, reserve_price: 24, step: 1, hours: 1 };
const create = async () => (await call("POST", "/auctions", lot, farmer)).body.auction.id;
const bid = (id, amount, who) => call("POST", `/auctions/${id}/bids`, { amount }, who);
const find = async (id, who) => (await call("GET", "/auctions", undefined, who)).body.auctions.find((a) => a.id === id);

test("bidding rules, hidden reserve, and the winner gets an order", async () => {
  assert.equal((await call("POST", "/auctions", lot, buyer)).status, 403);
  assert.equal((await call("POST", "/auctions", { ...lot, reserve_price: 10 }, farmer)).status, 400);
  const id = await create();
  assert.equal((await bid(id, 19, buyer)).status, 409);
  assert.equal((await bid(id, 20, farmer)).status, 403);
  assert.equal((await bid(id, 20, buyer)).status, 201);
  assert.equal((await bid(id, 20.5, rival)).status, 409); // below top + step
  assert.equal((await bid(id, 25, rival)).status, 201);
  assert.equal((await find(id, buyer)).reserve_price, undefined);
  assert.equal((await find(id, otherFarmer)), undefined);
  assert.equal((await call("POST", `/auctions/${id}/close`, undefined, otherFarmer)).status, 404);
  assert.equal((await call("POST", `/auctions/${id}/close`, undefined, farmer)).body.auction.status, "sold");
  assert.equal((await bid(id, 30, buyer)).status, 409);
  const order = (await call("GET", "/orders", undefined, rival)).body.orders[0];
  assert.equal(order.amount, 2500);
  assert.equal(order.status, "placed");
});

test("an expired auction below reserve is not sold", async () => {
  const id = await create();
  await bid(id, 21, buyer);
  await db.run("UPDATE auctions SET ends_at = ? WHERE id = ?", Date.now() - 1, id);
  const a = await find(id, farmer);
  assert.equal(a.status, "unsold");
  assert.equal(a.order_id, null);
});
