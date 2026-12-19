import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { ago } from "../sql.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";

let server, base, db, sent, reply;
const realFetch = globalThis.fetch;
// Replace only calls to the SMS provider; everything else uses the real fetch.
globalThis.fetch = async (url, opts) => {
  if (!String(url).includes("bulksmsbd.net")) return realFetch(url, opts);
  sent.push({ url: String(url), body: Object.fromEntries(new URLSearchParams(opts.body)) });
  if (reply === "down") throw new Error("offline");
  return new Response(JSON.stringify(reply), { status: 200 });
};
const OK = { response_code: 202, success_message: "SMS Submitted Successfully 1" };
const post = async (path, body) => {
  const res = await realFetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, headers: res.headers, body: await res.json() };
};
const ask = (phone = "01711000001") => post("/auth/request-otp", { phone });

before(async () => {
  db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(() => { server.close(); globalThis.fetch = realFetch; });
beforeEach(async () => {
  sent = []; reply = OK;
  process.env.SMS_PROVIDER = "bulksmsbd"; process.env.BULKSMSBD_API_KEY = "k"; process.env.BULKSMSBD_SENDER_ID = "KrishiBondhu";
  delete process.env.SMS_DAILY_LIMIT;
  await db.exec("DELETE FROM sms_log");
});
after(() => { for (const k of ["SMS_PROVIDER", "BULKSMSBD_API_KEY", "BULKSMSBD_SENDER_ID", "SMS_DAILY_LIMIT", "SHOW_DEV_CODES"]) delete process.env[k]; });

test("a real SMS carries the code, hides it from the response, and the code logs the user in", async () => {
  const r = await ask();
  assert.equal(r.status, 200);
  assert.equal(r.body.devCode, undefined); // never returned when a real SMS is sent
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body.number, "8801711000001");
  assert.equal(sent[0].body.senderid, "KrishiBondhu");
  assert.equal(sent[0].body.api_key, "k");
  const code = sent[0].body.message.match(/code is (\d{6})/)[1];
  const login = await post("/auth/verify-otp", { phone: "01711000001", code });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);
});

test("a provider refusal or outage gives a 502 and no code is exposed", async () => {
  reply = { response_code: 1007, error_message: "Balance insufficient" };
  const a = await ask();
  assert.equal(a.status, 502);
  assert.equal(a.body.devCode, undefined);
  assert.doesNotMatch(JSON.stringify(a.body), /1007|Balance/); // provider details stay in the server log
  reply = "down";
  assert.equal((await ask("01711000002")).status, 502);
  process.env.BULKSMSBD_API_KEY = "";
  assert.equal((await ask("01711000003")).status, 502);
  process.env.SMS_PROVIDER = "mystery";
  assert.equal((await ask("01711000004")).status, 502);
});

test("one code per minute per number", async () => {
  assert.equal((await ask()).status, 200);
  const again = await ask();
  assert.equal(again.status, 429);
  assert.ok(Number(again.headers.get("retry-after")) > 0);
  assert.equal(sent.length, 1); // no second text was sent
  assert.equal((await ask("01711000002")).status, 200); // other numbers are not affected
});

test("at most 3 codes per number in 10 minutes", async () => {
  for (let i = 0; i < 3; i++) {
    assert.equal((await ask()).status, 200);
    await db.run(`UPDATE sms_log SET created_at = ${ago("2 minutes")}`); // past the cooldown
  }
  const r = await ask();
  assert.equal(r.status, 429);
  assert.match(r.body.error, /Too many codes/);
});

test("a daily cap protects the SMS budget", async () => {
  process.env.SMS_DAILY_LIMIT = "2";
  assert.equal((await ask("01711000001")).status, 200);
  assert.equal((await ask("01711000002")).status, 200);
  const r = await ask("01711000003");
  assert.equal(r.status, 429);
  assert.match(r.body.error, /today/);
});

test("a per-network cap stops one source from spraying numbers", async () => {
  await ask("01711000008");
  const { ip } = await db.get("SELECT ip FROM sms_log LIMIT 1"); // whatever address the test client has
  for (let i = 0; i < 9; i++) await db.run("INSERT INTO sms_log (phone, ip, ok) VALUES (?, ?, 1)", `0171100010${i}`, ip);
  const r = await ask("01711000009");
  assert.equal(r.status, 429);
  assert.match(r.body.error, /network/);
});

test("console mode: no real SMS, code on screen in dev, hidden in production unless the demo flag is set", async () => {
  delete process.env.SMS_PROVIDER;
  assert.ok((await ask()).body.devCode);
  assert.equal(sent.length, 0);
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    await db.exec("DELETE FROM sms_log");
    assert.equal((await ask()).body.devCode, undefined);
    process.env.SHOW_DEV_CODES = "1";
    assert.ok((await ask()).body.devCode);
  } finally { delete process.env.SHOW_DEV_CODES; if (was === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = was; }
});
