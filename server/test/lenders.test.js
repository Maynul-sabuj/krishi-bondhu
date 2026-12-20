import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { createApp } from "../app.js";

let server, base, db;
before(async () => {
  db = await openDb(":memory:");
  await db.run("INSERT INTO users (phone, name, role) VALUES ('01999000000', 'Admin', 'admin')");
  await db.run("INSERT INTO users (phone, name, role) VALUES ('01711000001', 'Farmer', 'farmer')");
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

const call = (path, body, token, method = "POST") => fetch(base + path, { method, headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
const otp = async (phone) => (await (await call("/auth/request-otp", { phone })).json()).devCode;
const login = async (phone) => { const code = await otp(phone); return call("/auth/verify-otp", { phone, code }); };
const form = { org_name: "Green Delta MFI", contact_name: "Rafiq", license_no: "MRA-0042", place: "Bogura" };

test("lender application: needs a real code, valid fields, and a new number", async () => {
  assert.equal((await call("/auth/lender-apply", { ...form, phone: "01922222222", code: "000000" })).status, 401);
  const code = await otp("01922222222");
  assert.equal((await call("/auth/lender-apply", { ...form, phone: "01922222222", code, license_no: "" })).status, 400);
  const c2 = await otp("01711000001");
  assert.equal((await call("/auth/lender-apply", { ...form, phone: "01711000001", code: c2 })).status, 409); // already a farmer
});

test("pending applicant cannot log in; admin approves; then the lender logs in with the right role", async () => {
  const phone = "01933333333";
  const code = await otp(phone);
  assert.equal((await call("/auth/lender-apply", { ...form, phone, code })).status, 201);
  const code2 = await otp(phone);
  assert.equal((await call("/auth/lender-apply", { ...form, phone, code: code2 })).status, 409); // duplicate while pending
  const pending = await login(phone);
  assert.equal(pending.status, 403);
  assert.equal((await pending.json()).code, "lender_pending");

  const admin = (await (await login("01999000000")).json()).token;
  assert.equal((await call("/admin/lenders", null, undefined, "GET")).status, 401);
  const farmer = (await (await login("01711000001")).json()).token;
  assert.equal((await call("/admin/lenders", null, farmer, "GET")).status, 403);
  const list = await (await call("/admin/lenders", null, admin, "GET")).json();
  assert.equal(list.pending, 1);
  const id = list.applications[0].id;
  assert.equal((await call(`/admin/lenders/${id}/decide`, { approve: "yes" }, admin)).status, 400);
  assert.equal((await call(`/admin/lenders/${id}/decide`, { approve: true }, admin)).status, 200);
  assert.equal((await call(`/admin/lenders/${id}/decide`, { approve: true }, admin)).status, 409); // already decided

  const ok = await login(phone);
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.user.role, "lender");
  assert.equal(body.user.name, "Green Delta MFI");
});

test("rejected applicant is blocked, and can re-apply", async () => {
  const phone = "01944444444";
  await call("/auth/lender-apply", { ...form, phone, code: await otp(phone) });
  const admin = (await (await login("01999000000")).json()).token;
  const id = (await (await call("/admin/lenders", null, admin, "GET")).json()).applications.find((a) => a.phone === phone).id;
  assert.equal((await call(`/admin/lenders/${id}/decide`, { approve: false, note: "Licence not valid" }, admin)).status, 200);
  const r = await login(phone);
  assert.equal(r.status, 403);
  assert.equal((await r.json()).code, "lender_rejected");
  assert.equal((await call("/auth/lender-apply", { ...form, phone, code: await otp(phone), license_no: "MRA-0099" })).status, 201);
  const row = await db.get("SELECT status, license_no, note FROM lender_applications WHERE phone = ?", phone);
  assert.deepEqual({ ...row }, { status: "pending", license_no: "MRA-0099", note: null });
});
