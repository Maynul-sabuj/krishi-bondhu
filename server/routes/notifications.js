import { Router } from "express";
import { requireAuth } from "../auth.js";

export default function notificationRoutes(db) {
  const r = Router();
  r.use(requireAuth(db)); // any signed-in user

  r.get("/", async (req, res) => {
    const rows = await db.all("SELECT id, kind, params, read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30", req.user.id);
    const unread = (await db.get("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0", req.user.id)).n;
    res.json({ unread, notifications: rows.map((n) => ({ ...n, params: JSON.parse(n.params), read: Boolean(n.read) })) });
  });

  r.post("/read-all", async (req, res) => {
    await db.run("UPDATE notifications SET read = 1 WHERE user_id = ?", req.user.id);
    res.json({ ok: true });
  });

  r.post("/:id/read", async (req, res) => {
    const info = await db.run("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?", req.params.id, req.user.id);
    if (!info.changes) return res.status(404).json({ error: "Notification not found" });
    res.json({ ok: true });
  });

  return r;
}
