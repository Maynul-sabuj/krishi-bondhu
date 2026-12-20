// An expert's certificate: proof of qualification that an admin looks at before verifying the expert.
// Mounted before the app-wide JSON parser because a scanned certificate is bigger than a normal request.
import express, { Router } from "express";
import { requireAuth } from "../auth.js";
import { MAX_CERT_BYTES, readUpload } from "../images.js";

export default function certificateRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "expert", "admin"));
  r.use(express.json({ limit: "5mb" }));

  r.get("/me", async (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    const c = await db.get("SELECT mime, created_at FROM expert_certificates WHERE user_id = ?", req.user.id);
    res.json({ uploaded: Boolean(c), ...(c && { mime: c.mime, uploaded_at: c.created_at }) });
  });

  r.put("/me", async (req, res) => {
    if (req.user.role !== "expert") return res.status(403).json({ error: "Not allowed for this role" });
    const f = readUpload(req.body?.file, { pdf: true, max: MAX_CERT_BYTES });
    if (f.error) return res.status(400).json({ error: f.error });
    await db.run(
      "INSERT INTO expert_certificates (user_id, mime, data) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, created_at = to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')",
      req.user.id, f.mime, f.data
    );
    res.json({ uploaded: true, mime: f.mime });
  });

  // The file itself: the expert who owns it, or an admin.
  r.get("/:userId/file", async (req, res) => {
    const id = Number(req.params.userId);
    if (!Number.isInteger(id) || (req.user.role !== "admin" && req.user.id !== id)) return res.status(403).json({ error: "Not allowed" });
    const c = await db.get("SELECT mime, data FROM expert_certificates WHERE user_id = ?", id);
    if (!c) return res.status(404).json({ error: "No certificate uploaded" });
    res.set({ "Content-Type": c.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" });
    res.send(Buffer.from(c.data, "base64"));
  });
  return r;
}
