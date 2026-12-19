import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { seed } from "../seed.js";
import { createApp } from "../app.js";
import { clearWeatherCache, rainAlert } from "../weather.js";

let server, base, t, calls = 0, down = false;
const realFetch = globalThis.fetch;
const day = (i) => `2026-12-${String(18 + i).padStart(2, "0")}`;
const fake = (rain) => ({
  current: { temperature_2m: 27.6, weather_code: 2 },
  daily: {
    time: rain.map((_, i) => day(i)), temperature_2m_max: rain.map(() => 29.4), temperature_2m_min: rain.map(() => 19.2),
    precipitation_probability_max: rain, precipitation_sum: rain.map((r) => (r >= 70 ? 30 : 0)), weather_code: rain.map(() => 3),
  },
});
let body = fake([10, 20, 80, 30, 10, 5, 5]);
// Replace only calls to the weather service; everything else goes to the real fetch.
globalThis.fetch = async (url, opts) => {
  if (!String(url).includes("open-meteo.com")) return realFetch(url, opts);
  calls++;
  if (down) throw new Error("offline");
  return new Response(JSON.stringify(body), { status: 200 });
};
const call = async (path, token) => {
  const res = await realFetch(base + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
};
const post = async (path, b, token) => {
  const res = await realFetch(base + path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(b) });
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
  t = { farmer: await login("01711000001"), buyer: await login("01811000003") };
});
after(() => { server.close(); globalThis.fetch = realFetch; });

test("rain alert picks the first heavy day in the next five", () => {
  assert.equal(rainAlert([{ date: "a", rain: 10, mm: 0 }, { date: "b", rain: 75, mm: 3 }]).date, "b");
  assert.equal(rainAlert([{ date: "a", rain: 10, mm: 30 }]).mm, 30);
  assert.equal(rainAlert([{ date: "a", rain: 10, mm: 0 }]), null);
  assert.equal(rainAlert([1, 2, 3, 4, 5].map((i) => ({ date: i, rain: 0, mm: 0 })).concat([{ date: "late", rain: 90, mm: 40 }])), null); // day 6 is outside the window
});

test("weather is for signed-in farmers and returns a 7-day forecast with an alert", async () => {
  clearWeatherCache();
  assert.equal((await call("/weather")).status, 401);
  assert.equal((await call("/weather", t.buyer)).status, 403);
  const r = (await call("/weather", t.farmer)).body;
  assert.equal(r.district, "Jhenaidah");
  assert.equal(r.days.length, 7);
  assert.equal(r.current.temp, 28);
  assert.equal(r.days[0].tmax, 29);
  assert.equal(r.alert.date, day(2));
  assert.equal(r.alert.prob, 80);
});

test("forecasts are cached, and a stale copy is served when the service is down", async () => {
  clearWeatherCache(); calls = 0;
  await call("/weather", t.farmer); await call("/weather", t.farmer);
  assert.equal(calls, 1);
  down = true;
  assert.equal((await call("/weather", t.farmer)).status, 200); // from cache
  clearWeatherCache();
  assert.equal((await call("/weather", t.farmer)).status, 503); // nothing cached and service down
  down = false;
});

test("assistant answers weather questions from the forecast", async () => {
  clearWeatherCache(); body = fake([10, 20, 80, 30, 10, 5, 5]);
  const a = (await post("/assistant", { message: "Will it rain this week?" }, t.farmer)).body;
  assert.equal(a.intent, "weather");
  assert.match(a.reply.en, /Heavy rain likely/);
  assert.match(a.reply.en, /Open-Meteo/);
  clearWeatherCache(); body = fake([5, 5, 5, 5, 5, 5, 5]);
  const calm = (await post("/assistant", { message: "আবহাওয়া কেমন?" }, t.farmer)).body;
  assert.ok(!calm.reply.en.includes("Heavy rain"));
  assert.match(calm.reply.bn, /বৃষ্টির সম্ভাবনা কম/);
});
