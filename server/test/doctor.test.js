import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";
import { hooks } from "../routes/doctor.js";
import { clean, sniffImage } from "../doctor.js";

let server, base, t, sent, reply;
const realFetch = globalThis.fetch;
const KEY = process.env.ANTHROPIC_API_KEY;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]).toString("base64");
const P = (en, bn = en + "-bn") => ({ bn, en });
const good = {
  is_plant: true, clear_enough: true, healthy: false, crop: P("Tomato", "টমেটো"), disease: P("Late blight", "লেট ব্লাইট"), scientific_name: "Phytophthora infestans",
  confidence: 88, severity: "moderate", signs: [P("Brown spots")], steps: [P("Remove leaves"), P("Mancozeb 2 g/litre")], avoid: P("Do not mix sprays"),
};
const apiReply = (input) => new Response(JSON.stringify({ content: [{ type: "text", text: "ok" }, { type: "tool_use", name: "report_diagnosis", input }] }), { status: 200 });
hooks.fetchImpl = async (url, opts) => { sent = { url, ...opts, json: JSON.parse(opts.body) }; return reply(); };
const call = async (path, token, body) => {
  const res = await realFetch(base + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};
const login = async (phone) => {
  const r = await realFetch(base + "/auth/request-otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone }) });
  const { devCode } = await r.json();
  const v = await realFetch(base + "/auth/verify-otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, code: devCode }) });
  return (await v.json()).token;
};
before(async () => {
  const db = await openDb(":memory:");
  await seed(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  t = { rahim: await login("01711000001"), salma: await login("01711000002"), buyer: await login("01811000003") };
});
after(() => {
  server.close();
  if (KEY === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = KEY;
  delete process.env.DOCTOR_DAILY_LIMIT;
});

test("without a key the doctor says it is not configured", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal((await call("/doctor/status", t.rahim)).body.configured, false);
  const r = await call("/doctor", t.rahim, { image: JPEG });
  assert.equal(r.status, 501);
  assert.equal(r.body.code, "not_configured");
});

test("only signed-in farmers can use it", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  assert.equal((await call("/doctor", null, { image: JPEG })).status, 401);
  assert.equal((await call("/doctor", t.buyer, { image: JPEG })).status, 403);
});

test("a good photo is sent with the key and image, and the diagnosis comes back cleaned", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  reply = () => apiReply({ ...good, confidence: 140, extra: "ignored", steps: [...good.steps, { bn: "", en: "no bn" }] });
  const r = await call("/doctor", t.rahim, { image: `data:image/jpeg;base64,${JPEG}`, note: "spots since Monday", lang: "en" });
  assert.equal(r.status, 200);
  const d = r.body.diagnosis;
  assert.equal(d.disease.en, "Late blight");
  assert.equal(d.confidence, 100); // clamped
  assert.equal(d.steps.length, 2); // the step with no Bangla is dropped
  assert.equal(d.extra, undefined);
  assert.equal(sent.url, "https://api.anthropic.com/v1/messages");
  assert.equal(sent.headers["x-api-key"], "sk-test-key");
  assert.ok(sent.headers["anthropic-version"]);
  const content = sent.json.messages[0].content;
  assert.equal(content[0].type, "image");
  assert.equal(content[0].source.media_type, "image/jpeg");
  assert.equal(content[0].source.data, JPEG);
  assert.match(content[1].text, /spots since Monday/);
  assert.notEqual(sent.json.tool_choice?.type, "tool"); // forced tool use is rejected by some models
  assert.equal(JSON.stringify(sent).includes("sk-test-key"), true); // header only
  assert.equal(JSON.stringify(sent.json).includes("sk-test-key"), false);
});

test("bad uploads are refused before any AI call", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  sent = null;
  assert.equal((await call("/doctor", t.rahim, {})).status, 400);
  assert.equal((await call("/doctor", t.rahim, { image: "not base64!!" })).status, 400);
  assert.equal((await call("/doctor", t.rahim, { image: Buffer.from("GIF89a....").toString("base64") })).status, 400); // not jpeg/png/webp
  assert.equal((await call("/doctor", t.rahim, { image: JPEG, note: "x".repeat(301) })).status, 400);
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(6 * 1024 * 1024)]).toString("base64");
  assert.equal((await call("/doctor", t.rahim, { image: big })).status, 413);
  assert.equal(sent, null);
});

test("a photo that is not a plant, or unclear, is not stored as a diagnosis", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  reply = () => apiReply({ is_plant: false, clear_enough: true, healthy: false, confidence: 10, severity: "none" });
  const a = await call("/doctor", t.salma, { image: JPEG });
  assert.equal(a.body.diagnosis.is_plant, false);
  reply = () => apiReply({ ...good, steps: [] }); // no treatment = unusable
  const b = await call("/doctor", t.salma, { image: JPEG });
  assert.equal(b.body.diagnosis.clear_enough, false);
  assert.equal((await call("/doctor/history", t.salma)).body.length, 0);
});

test("history keeps the farmer's own good scans only", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  reply = () => apiReply(good);
  await call("/doctor", t.rahim, { image: JPEG });
  const h = (await call("/doctor/history", t.rahim)).body;
  assert.ok(h.length >= 1);
  assert.equal(h[0].disease, "Late blight");
  assert.equal((await call("/doctor/history", t.salma)).body.length, 0);
});

test("AI service errors become clear messages, and still count toward the daily limit", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  const quiet = console.error; console.error = () => {};
  try {
    reply = () => new Response("nope", { status: 401 });
    assert.equal((await call("/doctor", t.salma, { image: JPEG })).status, 502);
    reply = () => new Response("slow down", { status: 429 });
    assert.equal((await call("/doctor", t.salma, { image: JPEG })).status, 503);
    reply = () => new Response(JSON.stringify({ content: [{ type: "text", text: "sorry" }] }), { status: 200 });
    assert.equal((await call("/doctor", t.salma, { image: JPEG })).status, 502); // no tool call
    reply = () => { throw new Error("offline"); };
    assert.equal((await call("/doctor", t.salma, { image: JPEG })).status, 502);
  } finally { console.error = quiet; }
});

test("the daily limit stops a farmer, and the status shows what is left", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  process.env.DOCTOR_DAILY_LIMIT = "2";
  reply = () => apiReply(good);
  const s = (await call("/doctor/status", t.salma)).body;
  assert.equal(s.configured, true);
  assert.equal(s.remaining, 0); // salma already used scans above
  const r = await call("/doctor", t.salma, { image: JPEG });
  assert.equal(r.status, 429);
  assert.equal(r.body.code, "limit");
});

test("clean() and sniffImage() handle junk safely", () => {
  assert.equal(clean(null).confidence, 0);
  assert.equal(clean({ severity: "weird", confidence: "abc" }).severity, "moderate");
  assert.equal(sniffImage(Buffer.from("hello")), null);
  assert.equal(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), "image/png");
});

const textReply = (text) => new Response(JSON.stringify({ content: [{ type: "text", text }] }), { status: 200 });

test("free-text questions go to the AI with the last turns, and the answer comes back", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  delete process.env.DOCTOR_DAILY_LIMIT;
  reply = () => textReply("Use **mancozeb** 2 g per litre.");
  const r = await call("/doctor/ask", t.rahim, {
    message: "How much should I spray?",
    history: [{ me: false, text: "stray assistant turn first" }, { me: true, text: "my tomato has spots" }, { me: false, text: "Which spots?" }, { me: true, text: "How much should I spray?" }],
  });
  assert.equal(r.status, 200);
  assert.match(r.body.reply, /mancozeb/);
  const msgs = sent.json.messages;
  assert.equal(msgs[0].role, "user"); // must start with a user turn
  assert.equal(msgs.at(-1).content, "How much should I spray?");
  assert.ok(msgs.every((m, i) => i === 0 || m.role !== msgs[i - 1].role)); // roles alternate
  assert.match(sent.json.system, /Jhenaidah/);
});

test("ask is for signed-in farmers, validates input, and reports AI failures", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  assert.equal((await call("/doctor/ask", null, { message: "hi" })).status, 401);
  assert.equal((await call("/doctor/ask", t.buyer, { message: "hi" })).status, 403);
  assert.equal((await call("/doctor/ask", t.rahim, { message: "  " })).status, 400);
  assert.equal((await call("/doctor/ask", t.rahim, { message: "x".repeat(501) })).status, 400);
  const quiet = console.error; console.error = () => {};
  try {
    reply = () => new Response("busy", { status: 529 });
    assert.equal((await call("/doctor/ask", t.rahim, { message: "hello" })).status, 503);
    reply = () => textReply("");
    assert.equal((await call("/doctor/ask", t.rahim, { message: "hello" })).status, 502);
  } finally { console.error = quiet; }
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal((await call("/doctor/ask", t.rahim, { message: "hello" })).body.code, "not_configured");
});

test("questions have their own daily limit and do not use up photo scans", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-test-key";
  process.env.ASK_DAILY_LIMIT = "2";
  reply = () => textReply("ok");
  const before = (await call("/doctor/status", t.salma)).body;
  const used = before.ask_remaining;
  assert.equal(used, 2);
  assert.equal((await call("/doctor/ask", t.salma, { message: "one" })).status, 200);
  assert.equal((await call("/doctor/ask", t.salma, { message: "two" })).status, 200);
  const third = await call("/doctor/ask", t.salma, { message: "three" });
  assert.equal(third.status, 429);
  assert.equal((await call("/doctor/status", t.salma)).body.ask_remaining, 0);
  assert.equal((await call("/doctor/history", t.salma)).body.length, 0); // chats are not scan history
  delete process.env.ASK_DAILY_LIMIT;
});

test("gemini provider: free-tier key diagnoses a photo and answers questions", async () => {
  const saveA = process.env.ANTHROPIC_API_KEY, saveG = process.env.GEMINI_API_KEY, saveM = process.env.CROP_DOCTOR_MODEL;
  delete process.env.ANTHROPIC_API_KEY; delete process.env.CROP_DOCTOR_MODEL; process.env.GEMINI_API_KEY = "g-test";
  try {
    const { diagnose, ask, doctorConfigured, doctorModel } = await import("../doctor.js");
    assert.equal(doctorConfigured(), true);
    assert.match(doctorModel(), /^gemini/);
    const seen = [];
    const fake = (out) => async (url, opts) => { seen.push({ url, opts }); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: out }] } }] }) }; };
    const pair = (x) => ({ bn: x, en: x });
    const d = await diagnose({ base64: "AAAA", mediaType: "image/jpeg", note: "", lang: "en" }, fake("```json\n" + JSON.stringify({ is_plant: true, clear_enough: true, healthy: false, crop: pair("Rice"), disease: pair("Blast"), confidence: 80, severity: "early", steps: [pair("Spray")] }) + "\n```"));
    assert.equal(d.disease.en, "Blast");
    assert.match(seen[0].url, /generativelanguage\.googleapis\.com.*:generateContent/);
    assert.equal(seen[0].opts.headers["x-goog-api-key"], "g-test");
    assert.ok(!seen[0].url.includes("g-test"));
    const a = await ask({ message: "hi", history: [], district: "Bogura" }, fake("Hello farmer"));
    assert.equal(a, "Hello farmer");
    await assert.rejects(diagnose({ base64: "AAAA", mediaType: "image/jpeg" }, fake("not json")), (e) => e.status === 502);
  } finally {
    if (saveA === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = saveA;
    if (saveG === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = saveG;
    if (saveM === undefined) delete process.env.CROP_DOCTOR_MODEL; else process.env.CROP_DOCTOR_MODEL = saveM;
  }
});
