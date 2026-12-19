import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { payOrder } from "./pay.js";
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
const inbox = async (who) => (await call("GET", "/notifications", undefined, t[who])).body;
const kinds = async (who) => (await inbox(who)).notifications.map((n) => n.kind);

before(async () => {
  const db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  const phones = { farmer: "01711000001", other: "01711000002", buyer: "01811000003", worker: "01611000005", expert: "01511000007", lender: "01911000004" };
  t = Object.fromEntries(await Promise.all(Object.entries(phones).map(async ([k, p]) => [k, await token(p)])));
});
after(() => server.close());

test("requires sign-in, and users see only their own", async () => {
  assert.equal((await call("GET", "/notifications")).status, 401);
  assert.deepEqual((await inbox("farmer")).notifications, []);
});

test("events notify the right people", async () => {
  const listing = (await call("GET", "/listings?crop=Tomato")).body.listings[0];
  const order = (await call("POST", "/orders", { listing_id: listing.id, qty: 10 }, t.buyer)).body.order;
  assert.ok((await kinds("farmer")).includes("order_new"));
  await payOrder(call, order.id, t.buyer);
  assert.equal((await inbox("farmer")).notifications[0].params.status, "paid_escrow");
  assert.equal((await kinds("buyer")).length, 0); // you are not told about your own actions

  await call("POST", "/credit/applications", { amount: 15000, purpose: "Seed", consent: true }, t.farmer);
  assert.ok((await kinds("lender")).includes("loan_new"));
  await call("PATCH", "/credit/applications/1", { status: "approved" }, t.lender);
  assert.ok((await kinds("farmer")).includes("loan_decided"));

  await call("POST", "/labour/requests", { worker_id: 4, skill: 0, start_date: "2026-12-30", days: 2 }, t.farmer);
  assert.ok((await kinds("worker")).includes("hire_new"));
  const ask = (await call("POST", "/experts/consultations", { expert_id: 6, crop: "Tomato", question: "Spots" }, t.farmer)).body.consultation;
  assert.ok((await kinds("expert")).includes("ask_new"));
  await call("POST", `/experts/consultations/${ask.id}/reply`, { reply: "Spray" }, t.expert);
  assert.ok((await kinds("farmer")).includes("ask_reply"));

  const post = (await call("POST", "/community/posts", { body: "Help" }, t.farmer)).body.id;
  await call("POST", `/community/posts/${post}/replies`, { body: "Me too" }, t.farmer); // own post: no notification
  assert.ok(!(await kinds("farmer")).includes("post_reply"));
  await call("POST", `/community/posts/${post}/replies`, { body: "Try this" }, t.other);
  assert.ok((await kinds("farmer")).includes("post_reply"));
});

test("auction bids notify the seller and the outbid buyer; the sale notifies both", async () => {
  const lot = { crop_bn: "আলু", crop_en: "Potato", qty: 100, start_price: 20, reserve_price: 24, step: 1, hours: 1 };
  const id = (await call("POST", "/auctions", lot, t.farmer)).body.auction.id;
  const rival = await token("01999000333").then(async () => {
    const { body } = await call("POST", "/auth/request-otp", { phone: "01999000333" });
    return (await call("POST", "/auth/verify-otp", { phone: "01999000333", code: body.devCode, name: "Rival", role: "buyer" })).body.token;
  });
  await call("POST", `/auctions/${id}/bids`, { amount: 21 }, t.buyer);
  await call("POST", `/auctions/${id}/bids`, { amount: 30 }, rival);
  assert.ok((await kinds("buyer")).includes("auction_outbid"));
  await call("POST", `/auctions/${id}/close`, undefined, t.farmer);
  assert.ok((await kinds("farmer")).includes("auction_sold"));
  assert.equal((await call("GET", "/notifications", undefined, rival)).body.notifications[0].kind, "auction_won");
});

test("marking read", async () => {
  const before = await inbox("farmer");
  assert.ok(before.unread > 1);
  assert.equal((await call("POST", `/notifications/${before.notifications[0].id}/read`, undefined, t.farmer)).status, 200);
  assert.equal((await inbox("farmer")).unread, before.unread - 1);
  assert.equal((await call("POST", `/notifications/${before.notifications[0].id}/read`, undefined, t.buyer)).status, 404); // someone else's
  await call("POST", "/notifications/read-all", undefined, t.farmer);
  assert.equal((await inbox("farmer")).unread, 0);
});
