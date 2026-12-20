import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../db.js";
import { createApp } from "../app.js";
import { signToken } from "../auth.js";
import { parseVideo } from "../videos.js";

test("video links: YouTube forms become the embed address, files pass, everything else is refused", () => {
  const embed = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
  for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s", "https://youtu.be/dQw4w9WgXcQ", "https://m.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ", "https://www.youtube.com/shorts/dQw4w9WgXcQ"])
    assert.deepEqual(parseVideo(u), { kind: "youtube", src: embed }, u);
  assert.deepEqual(parseVideo("https://cdn.example.org/a/lesson1.mp4"), { kind: "file", src: "https://cdn.example.org/a/lesson1.mp4" });
  for (const u of ["http://youtu.be/dQw4w9WgXcQ", "https://youtube.com/watch?v=short", "https://evil.example/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "https://example.org/page.html", "not a url", "", null])
    assert.equal(parseVideo(u), null, String(u));
});

let server, base, farmer, admin;
before(async () => {
  const db = await openDb(":memory:");
  farmer = await db.get("INSERT INTO users (phone, name, role) VALUES ('01711000001', 'F', 'farmer') RETURNING *");
  admin = await db.get("INSERT INTO users (phone, name, role) VALUES ('01999000000', 'A', 'admin') RETURNING *");
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());
const call = (path, { method = "GET", body, user } = {}) => fetch(base + path, { method, headers: { "content-type": "application/json", ...(user && { authorization: `Bearer ${signToken(user)}` }) }, body: body && JSON.stringify(body) });

test("admin attaches videos to a course; farmers see them and the lesson count follows", async () => {
  assert.equal((await call("/admin/courses/1/videos", { method: "PUT", user: farmer, body: { videos: [] } })).status, 403);
  const bad = await call("/admin/courses/1/videos", { method: "PUT", user: admin, body: { videos: [{ title: "Intro", url: "https://example.org/x.html" }] } });
  assert.equal(bad.status, 400);
  assert.equal((await call("/admin/courses/999/videos", { method: "PUT", user: admin, body: { videos: [] } })).status, 404);
  const ok = await call("/admin/courses/1/videos", { method: "PUT", user: admin, body: { videos: [{ title: "Seed bed", url: "https://youtu.be/dQw4w9WgXcQ" }, { title: "Transplanting", url: "https://cdn.example.org/t.mp4" }, { title: "Water", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" }] } });
  assert.equal(ok.status, 200);
  const { courses } = await (await call("/courses", { user: farmer })).json();
  const c = courses.find((x) => x.id === 1);
  assert.equal(c.lessons, 3);
  assert.equal(c.videos.length, 3);
  assert.equal(c.videos[0].src, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(courses.find((x) => x.id === 2).videos.length, 4); // other courses keep their starter videos
  const adminList = await (await call("/admin/courses", { user: admin })).json();
  assert.equal(adminList.courses.find((x) => x.id === 1).videos[2].title, "Water");
});
