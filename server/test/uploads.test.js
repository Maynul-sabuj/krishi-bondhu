import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { createApp } from "../app.js";
import { signToken } from "../auth.js";

let server, base, db, farmer, buyer, expert, admin, other;
before(async () => {
  db = await openDb(":memory:");
  const mk = async (phone, name, role) => db.get("INSERT INTO users (phone, name, role, district) VALUES (?, ?, ?, 'Bogura') RETURNING *", phone, name, role);
  farmer = await mk("01711000001", "Farmer", "farmer"); buyer = await mk("01811000003", "Buyer", "buyer");
  expert = await mk("01511000007", "Expert", "expert"); other = await mk("01511000008", "Other Expert", "expert"); admin = await mk("01999000000", "Admin", "admin");
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

const tok = (u) => signToken(u);
const call = (path, { method = "GET", body, user } = {}) =>
  fetch(base + path, { method, headers: { "content-type": "application/json", ...(user && { authorization: `Bearer ${tok(user)}` }) }, body: body && JSON.stringify(body) });
// Smallest valid 1x1 PNG and JPEG and WebP headers for type sniffing.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==";
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]).toString("base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF").toString("base64");
const listing = { crop_bn: "টমেটো", crop_en: "Tomato", qty: 50, price: 30 };

test("a listing can carry a photo that everyone can see, and the list says so", async () => {
  const bad = await call("/listings", { method: "POST", user: farmer, body: { ...listing, image: Buffer.from("not an image").toString("base64") } });
  assert.equal(bad.status, 400);
  const res = await call("/listings", { method: "POST", user: farmer, body: { ...listing, image: `data:image/png;base64,${PNG}` } });
  assert.equal(res.status, 201);
  const { listing: l } = await res.json();
  assert.equal(l.has_image, true);
  const img = await fetch(`${base}/images/listing/${l.id}`); // no login needed
  assert.equal(img.status, 200);
  assert.equal(img.headers.get("content-type"), "image/png");
  assert.equal(Buffer.from(await img.arrayBuffer()).toString("base64"), PNG);
  const list = (await (await call("/listings")).json()).listings;
  assert.equal(list.find((x) => x.id === l.id).has_image, true);
  // a listing without a photo still works
  const plain = await (await call("/listings", { method: "POST", user: farmer, body: listing })).json();
  assert.equal(plain.listing.has_image, false);
  assert.equal((await fetch(`${base}/images/listing/${plain.listing.id}`)).status, 404);
  assert.equal((await fetch(`${base}/images/other/1`)).status, 404);
  const big = await call("/listings", { method: "POST", user: farmer, body: { ...listing, image: Buffer.alloc(600 * 1024, 0xff).toString("base64") } });
  assert.equal(big.status, 400);
});

test("an auction can carry a photo", async () => {
  const res = await call("/auctions", { method: "POST", user: farmer, body: { crop_bn: "বেগুন", crop_en: "Brinjal", qty: 100, start_price: 20, reserve_price: 22, step: 1, hours: 4, image: JPG } });
  assert.equal(res.status, 201);
  const { auction } = await res.json();
  assert.equal(auction.has_image, true);
  assert.equal((await fetch(`${base}/images/auction/${auction.id}`)).headers.get("content-type"), "image/jpeg");
  const seen = (await (await call("/auctions", { user: buyer })).json()).auctions.find((a) => a.id === auction.id);
  assert.equal(seen.has_image, true);
});

test("expert certificate: upload, privacy, and admin can open it", async () => {
  assert.equal((await call("/certificate/me", { user: farmer })).status, 403);
  assert.equal((await call("/certificate/me")).status, 401);
  assert.equal((await (await call("/certificate/me", { user: expert })).json()).uploaded, false);
  assert.equal((await call("/certificate/me", { method: "PUT", user: expert, body: { file: Buffer.from("hello").toString("base64") } })).status, 400);
  assert.equal((await call("/certificate/me", { method: "PUT", user: farmer, body: { file: PDF } })).status, 403);
  assert.equal((await call("/certificate/me", { method: "PUT", user: expert, body: { file: PDF } })).status, 200);
  assert.deepEqual(await (await call("/certificate/me", { user: expert })).json().then(({ uploaded, mime }) => ({ uploaded, mime })), { uploaded: true, mime: "application/pdf" });
  // replacing works
  assert.equal((await call("/certificate/me", { method: "PUT", user: expert, body: { file: `data:image/png;base64,${PNG}` } })).status, 200);
  const file = await call(`/certificate/${expert.id}/file`, { user: admin });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "image/png");
  assert.equal((await call(`/certificate/${expert.id}/file`, { user: expert })).status, 200);
  assert.equal((await call(`/certificate/${expert.id}/file`, { user: other })).status, 403); // another expert cannot read it
  assert.equal((await call(`/certificate/${other.id}/file`, { user: admin })).status, 404);
  const list = await (await call("/admin/experts", { user: admin })).json();
  assert.equal(list.experts.find((e) => e.id === expert.id).has_certificate, true);
  assert.equal(list.experts.find((e) => e.id === other.id).has_certificate, false);
});
