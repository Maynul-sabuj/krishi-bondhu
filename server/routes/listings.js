import { Router } from "express";
import { requireAuth } from "../auth.js";
import { forecastPrice, recordPrice, suggestPrice } from "../pricing.js";
import { AVAILABLE_SQL } from "./orders.js";
import { HAS_IMAGE, readUpload, saveImage } from "../images.js";

export default function listingRoutes(db) {
  const r = Router();

  r.get("/", async (req, res) => {
    const { crop, district } = req.query;
    const rows = await db.all(
        `SELECT l.*, ${HAS_IMAGE("listing", "l.id")} AS has_image, u.name AS farmer_name, ${AVAILABLE_SQL} AS available, (SELECT ROUND(AVG(stars), 1) FROM ratings WHERE ratee_id = l.farmer_id) AS farmer_rating, (SELECT COUNT(*) FROM ratings WHERE ratee_id = l.farmer_id) AS farmer_rating_count FROM listings l JOIN users u ON u.id = l.farmer_id
         WHERE l.status = 'active' AND (?::text IS NULL OR lower(l.crop_en) = lower(?::text))
           AND (?::text IS NULL OR l.district = ?::text)
         ORDER BY l.created_at DESC, l.id DESC`,
        crop ?? null, crop ?? null, district ?? null, district ?? null
    );
    res.json({ listings: rows });
  });

  r.get("/price-suggestion", async (req, res) => {
    const { crop, grade = "A" } = req.query;
    if (!crop) return res.status(400).json({ error: "crop is required" });
    const s = await suggestPrice(db, String(crop), String(grade));
    if (!s) return res.status(404).json({ error: "Not enough market data for this crop yet" });
    res.json(s);
  });

  r.get("/price-forecast", async (req, res) => {
    const { crop } = req.query;
    if (!crop) return res.status(400).json({ error: "crop is required" });
    res.json(await forecastPrice(db, String(crop)));
  });

  r.post("/", requireAuth(db, "farmer"), async (req, res) => {
    const { crop_bn, crop_en, grade = "A", qty, unit = "kg", price, harvest_date } = req.body ?? {};
    if (!crop_en || !crop_bn) return res.status(400).json({ error: "crop_en and crop_bn are required" });
    if (!["A", "B", "C"].includes(grade)) return res.status(400).json({ error: "grade must be A, B or C" });
    if (!(qty > 0) || !(price > 0)) return res.status(400).json({ error: "qty and price must be positive numbers" });
    const photo = req.body?.image ? readUpload(req.body.image) : null;
    if (photo?.error) return res.status(400).json({ error: photo.error });
    const listing = await db.tx(async (t) => {
      const row = await t.get(
        `INSERT INTO listings (farmer_id, crop_bn, crop_en, grade, qty, unit, price, district, harvest_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
        req.user.id, crop_bn, crop_en, grade, qty, unit, price, req.user.district, harvest_date ?? null
      );
      if (photo) await saveImage(t, "listing", row.id, photo);
      return { ...row, has_image: Boolean(photo) };
    });
    await recordPrice(db, { crop_en, userId: req.user.id, price });
    res.status(201).json({ listing });
  });

  r.delete("/:id", requireAuth(db, "farmer"), async (req, res) => {
    const info = await db.run("UPDATE listings SET status = 'closed' WHERE id = ? AND farmer_id = ? AND status = 'active'", req.params.id, req.user.id);
    if (!info.changes) return res.status(404).json({ error: "Listing not found" });
    res.json({ ok: true });
  });

  return r;
}
