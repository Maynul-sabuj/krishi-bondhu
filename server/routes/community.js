// Farmer community: posts, replies and likes. Replies from verified experts carry a badge.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { notify } from "../notify.js";

const TAGS = ["question", "success", "market"];
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;

export default function communityRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "expert"));

  const postById = db.prepare("SELECT id, author_id FROM community_posts WHERE id = ?");

  r.get("/posts", (req, res) => {
    const posts = db
      .prepare(
        `SELECT p.id, p.tag, p.body, p.created_at, p.author_id, u.name AS author_name, u.district,
           (SELECT COUNT(*) FROM community_likes WHERE post_id = p.id) AS likes,
           EXISTS (SELECT 1 FROM community_likes WHERE post_id = p.id AND user_id = ?) AS liked
         FROM community_posts p JOIN users u ON u.id = p.author_id ORDER BY p.id DESC LIMIT 50`
      )
      .all(req.user.id);
    const replies = db.prepare(
      `SELECT c.id, c.body, c.created_at, u.name AS author_name,
         (u.role = 'expert' AND COALESCE(x.verified, 0) = 1) AS expert
       FROM community_replies c JOIN users u ON u.id = c.author_id LEFT JOIN expert_profiles x ON x.user_id = u.id
       WHERE c.post_id = ? ORDER BY c.id`
    );
    res.json({
      posts: posts.map((p) => ({
        ...p, liked: Boolean(p.liked), mine: p.author_id === req.user.id,
        replies: replies.all(p.id).map((c) => ({ ...c, expert: Boolean(c.expert) })),
      })),
    });
  });

  r.post("/posts", (req, res) => {
    const { tag = "question", body } = req.body ?? {};
    if (!TAGS.includes(tag)) return res.status(400).json({ error: `tag must be one of ${TAGS.join(", ")}` });
    if (!text(body, 1000)) return res.status(400).json({ error: "Write something (up to 1000 characters)" });
    const recent = db
      .prepare("SELECT COUNT(*) AS n FROM community_posts WHERE author_id = ? AND created_at >= datetime('now', '-1 hour')")
      .get(req.user.id).n;
    if (recent >= 10) return res.status(429).json({ error: "You are posting too fast. Try again later." });
    const info = db.prepare("INSERT INTO community_posts (author_id, tag, body) VALUES (?, ?, ?)").run(req.user.id, tag, body.trim());
    res.status(201).json({ id: info.lastInsertRowid });
  });

  r.post("/posts/:id/replies", (req, res) => {
    const post = postById.get(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    if (!text(req.body?.body, 500)) return res.status(400).json({ error: "Write a reply (up to 500 characters)" });
    const info = db.prepare("INSERT INTO community_replies (post_id, author_id, body) VALUES (?, ?, ?)").run(req.params.id, req.user.id, req.body.body.trim());
    if (post.author_id !== req.user.id) notify(db, post.author_id, "post_reply", { id: post.id, name: req.user.name });
    res.status(201).json({ id: info.lastInsertRowid });
  });

  // Like toggles on and off.
  r.post("/posts/:id/like", (req, res) => {
    if (!postById.get(req.params.id)) return res.status(404).json({ error: "Post not found" });
    const removed = db.prepare("DELETE FROM community_likes WHERE post_id = ? AND user_id = ?").run(req.params.id, req.user.id).changes;
    if (!removed) db.prepare("INSERT INTO community_likes (post_id, user_id) VALUES (?, ?)").run(req.params.id, req.user.id);
    res.json({ liked: !removed });
  });

  r.delete("/posts/:id", (req, res) => {
    const post = db.prepare("SELECT author_id FROM community_posts WHERE id = ?").get(req.params.id);
    if (!post || post.author_id !== req.user.id) return res.status(404).json({ error: "Post not found" });
    db.exec("BEGIN");
    try {
      for (const table of ["community_likes", "community_replies"]) db.prepare(`DELETE FROM ${table} WHERE post_id = ?`).run(req.params.id);
      db.prepare("DELETE FROM community_posts WHERE id = ?").run(req.params.id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.json({ ok: true });
  });

  return r;
}
