import { Router } from "express";
import { requireAuth } from "../auth.js";

export default function notificationRoutes(db) {
  const r = Router();
  r.use(requireAuth(db)); // any signed-in user

  r.get("/", (req, res) => {
    const rows = db.prepare("SELECT id, kind, params, read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30").all(req.user.id);
    const unread = db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0").get(req.user.id).n;
    res.json({ unread, notifications: rows.map((n) => ({ ...n, params: JSON.parse(n.params), read: Boolean(n.read) })) });
  });

  r.post("/read-all", (req, res) => {
    db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").run(req.user.id);
    res.json({ ok: true });
  });

  r.post("/:id/read", (req, res) => {
    const info = db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    if (!info.changes) return res.status(404).json({ error: "Notification not found" });
    res.json({ ok: true });
  });

  return r;
}
