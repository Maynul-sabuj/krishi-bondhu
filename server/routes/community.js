// Farmer community: posts, replies and likes. Replies from verified experts carry a badge.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";
import { ago } from "../sql.js";

const TAGS = ["question", "success", "market"];
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;

export default function communityRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "expert"));

  const postById = (id) => db.get("SELECT id, author_id FROM community_posts WHERE id = ?", id);

  r.get("/posts", async (req, res) => {
    const posts = await db.all(
        `SELECT p.id, p.tag, p.body, p.created_at, p.author_id, u.name AS author_name, u.district,
           (SELECT COUNT(*) FROM community_likes WHERE post_id = p.id) AS likes,
           EXISTS (SELECT 1 FROM community_likes WHERE post_id = p.id AND user_id = ?) AS liked
         FROM community_posts p JOIN users u ON u.id = p.author_id ORDER BY p.id DESC LIMIT 50`,
        req.user.id
      );
    const replySql =
      `SELECT c.id, c.body, c.created_at, u.name AS author_name,
         (u.role = 'expert' AND COALESCE(x.verified, 0) = 1) AS expert
       FROM community_replies c JOIN users u ON u.id = c.author_id LEFT JOIN expert_profiles x ON x.user_id = u.id
       WHERE c.post_id = ? ORDER BY c.id`;
    const repliesOf = new Map();
    for (const p of posts) repliesOf.set(p.id, (await db.all(replySql, p.id)).map((c) => ({ ...c, expert: Boolean(c.expert) })));
    res.json({
      posts: posts.map((p) => ({
        ...p, liked: Boolean(p.liked), mine: p.author_id === req.user.id,
        replies: repliesOf.get(p.id),
      })),
    });
  });

  r.post("/posts", async (req, res) => {
    const { tag = "question", body } = req.body ?? {};
    if (!TAGS.includes(tag)) return res.status(400).json({ error: `tag must be one of ${TAGS.join(", ")}` });
    if (!text(body, 1000)) return res.status(400).json({ error: "Write something (up to 1000 characters)" });
    const recent = (await db.get(`SELECT COUNT(*) AS n FROM community_posts WHERE author_id = ? AND created_at >= ${ago("1 hour")}`, req.user.id)).n;
    if (recent >= 10) return res.status(429).json({ error: "You are posting too fast. Try again later." });
    const row = await db.get("INSERT INTO community_posts (author_id, tag, body) VALUES (?, ?, ?) RETURNING id", req.user.id, tag, body.trim());
    res.status(201).json({ id: row.id });
  });

  r.post("/posts/:id/replies", async (req, res) => {
    const post = await postById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    if (!text(req.body?.body, 500)) return res.status(400).json({ error: "Write a reply (up to 500 characters)" });
    const row = await db.get("INSERT INTO community_replies (post_id, author_id, body) VALUES (?, ?, ?) RETURNING id", req.params.id, req.user.id, req.body.body.trim());
    if (post.author_id !== req.user.id) await notify(db, post.author_id, "post_reply", { id: post.id, name: req.user.name });
    res.status(201).json({ id: row.id });
  });

  // Like toggles on and off.
  r.post("/posts/:id/like", async (req, res) => {
    if (!(await postById(req.params.id))) return res.status(404).json({ error: "Post not found" });
    const removed = (await db.run("DELETE FROM community_likes WHERE post_id = ? AND user_id = ?", req.params.id, req.user.id)).changes;
    if (!removed) await db.run("INSERT INTO community_likes (post_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING", req.params.id, req.user.id);
    res.json({ liked: !removed });
  });

  r.delete("/posts/:id", async (req, res) => {
    const post = await db.get("SELECT author_id FROM community_posts WHERE id = ?", req.params.id);
    if (!post || post.author_id !== req.user.id) return res.status(404).json({ error: "Post not found" });
    await db.tx(async (t) => {
      for (const table of ["community_likes", "community_replies"]) await t.run(`DELETE FROM ${table} WHERE post_id = ?`, req.params.id);
      await t.run("DELETE FROM community_posts WHERE id = ?", req.params.id);
    });
    res.json({ ok: true });
  });

  return r;
}
