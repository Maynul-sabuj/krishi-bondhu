// Serves listing and auction photos. Public (the market is browsable), cached by the browser.
import { Router } from "express";

export default function imageRoutes(db) {
  const r = Router();
  r.get("/:kind/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!["listing", "auction"].includes(req.params.kind) || !Number.isInteger(id)) return res.status(404).end();
    const row = await db.get("SELECT mime, data FROM product_images WHERE kind = ? AND ref_id = ?", req.params.kind, id);
    if (!row) return res.status(404).end();
    res.set({ "Content-Type": row.mime, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" });
    res.send(Buffer.from(row.data, "base64"));
  });
  return r;
}
