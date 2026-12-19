import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { payOrder } from "./pay.js";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let db, server, base, t;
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
  const phones = { farmer: "01711000001", other: "01711000002", buyer: "01811000003", worker: "01611000005", expert: "01511000007" };
  t = Object.fromEntries(await Promise.all(Object.entries(phones).map(async ([k, p]) => [k, await token(p)])));
});
after(async () => { server.close(); await db.close(); });

const rate = (kind, ref_id, stars, who) => call("POST", "/ratings", { kind, ref_id, stars }, t[who]);

test("an order can be rated by its buyer, once, after it is complete", async () => {
  const listing = (await call("GET", "/listings?crop=Tomato")).body.listings[0];
  const { id } = (await call("POST", "/orders", { listing_id: listing.id, qty: 10 }, t.buyer)).body.order;
  assert.equal((await rate("order", id, 5, "buyer")).status, 409); // not finished yet
  await payOrder(call, id, t.buyer);
  for (const [a, who] of [["ship", "farmer"], ["deliver", "farmer"], ["confirm", "buyer"]]) await call("POST", `/orders/${id}/${a}`, undefined, t[who]);
  assert.equal((await rate("order", id, 5, "farmer")).status, 404); // sellers cannot rate themselves
  assert.equal((await rate("order", id, 0, "buyer")).status, 400);
  assert.equal((await rate("order", id, 4.5, "buyer")).status, 400);
  assert.equal((await rate("nonsense", id, 5, "buyer")).status, 400);
  assert.equal((await rate("order", id, 4, "buyer")).status, 201);
  assert.equal((await rate("order", id, 1, "buyer")).status, 409); // only once
  assert.deepEqual((await call("GET", "/ratings/mine", undefined, t.buyer)).body.ratings, [{ kind: "order", ref_id: id, stars: 4 }]);
  const seen = (await call("GET", "/listings?crop=Tomato")).body.listings[0];
  assert.equal(seen.farmer_rating, 4);
  assert.equal(seen.farmer_rating_count, 1);
});

test("hire and expert ratings appear on the worker and expert", async () => {
  const hire = (await call("POST", "/labour/requests", { worker_id: 4, skill: 0, start_date: "2026-12-30", days: 1 }, t.farmer)).body.request;
  assert.equal((await rate("hire", hire.id, 5, "farmer")).status, 409);
  await call("POST", `/labour/requests/${hire.id}/accept`, undefined, t.worker);
  await call("POST", `/labour/requests/${hire.id}/complete`, undefined, t.farmer);
  assert.equal((await rate("hire", hire.id, 5, "other")).status, 404);
  assert.equal((await rate("hire", hire.id, 5, "farmer")).status, 201);
  assert.equal((await call("GET", "/labour/workers", undefined, t.farmer)).body.workers.find((w) => w.user_id === 4).rating, 5);

  const ask = (await call("POST", "/experts/consultations", { expert_id: 6, crop: "Tomato", question: "Spots" }, t.farmer)).body.consultation;
  await call("POST", `/experts/consultations/${ask.id}/reply`, { reply: "Spray" }, t.expert);
  assert.equal((await rate("consult", ask.id, 3, "farmer")).status, 201);
  const x = (await call("GET", "/experts", undefined, t.farmer)).body.experts[0];
  assert.equal(x.rating, 3);
  assert.equal(x.rating_count, 1);
});
