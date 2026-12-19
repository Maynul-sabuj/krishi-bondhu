import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let server, base, farmer, other, expert, buyer;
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
  [farmer, other, expert, buyer] = await Promise.all(["01711000001", "01711000002", "01511000007", "01811000003"].map(token));
});
after(() => server.close());

const posts = async (t = farmer) => (await call("GET", "/community/posts", undefined, t)).body.posts;

test("post, reply, like toggle, expert badge", async () => {
  assert.equal((await call("GET", "/community/posts", undefined, buyer)).status, 403);
  assert.equal((await call("POST", "/community/posts", { body: "  " }, farmer)).status, 400);
  assert.equal((await call("POST", "/community/posts", { body: "x", tag: "spam" }, farmer)).status, 400);
  assert.equal((await call("POST", "/community/posts", { body: "x".repeat(1001) }, farmer)).status, 400);
  const id = (await call("POST", "/community/posts", { body: "Potato leaves turning black <b>help</b>" }, farmer)).body.id;
  assert.equal((await call("POST", `/community/posts/${id}/replies`, { body: "" }, other)).status, 400);
  assert.equal((await call("POST", "/community/posts/999/replies", { body: "hi" }, other)).status, 404);
  await call("POST", `/community/posts/${id}/replies`, { body: "Try Mancozeb" }, expert);
  await call("POST", `/community/posts/${id}/replies`, { body: "Same here" }, other);
  assert.equal((await call("POST", `/community/posts/${id}/like`, undefined, other)).body.liked, true);
  const p = (await posts(other))[0];
  assert.equal(p.likes, 1);
  assert.equal(p.liked, true);
  assert.equal((await posts(farmer))[0].liked, false);
  assert.deepEqual(p.replies.map((r) => r.expert), [true, false]);
  assert.equal(p.body, "Potato leaves turning black <b>help</b>"); // stored as plain text, React escapes it
  assert.equal((await call("POST", `/community/posts/${id}/like`, undefined, other)).body.liked, false);
  assert.equal((await posts())[0].likes, 0);
});

test("only the author deletes, with replies and likes", async () => {
  const id = (await posts())[0].id;
  await call("POST", `/community/posts/${id}/like`, undefined, other);
  assert.equal((await call("DELETE", `/community/posts/${id}`, undefined, other)).status, 404);
  assert.equal((await call("DELETE", `/community/posts/${id}`, undefined, farmer)).status, 200);
  assert.equal((await posts()).length, 0);
});

test("posting is rate limited", async () => {
  for (let i = 0; i < 10; i++) assert.equal((await call("POST", "/community/posts", { body: `p${i}` }, other)).status, 201);
  assert.equal((await call("POST", "/community/posts", { body: "one more" }, other)).status, 429);
});
