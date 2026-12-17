import { Router } from "express";
import { requireAuth } from "../auth.js";
import { getForecast } from "../weather.js";

export default function weatherRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));
  // Forecast for the farmer's own district.
  r.get("/", async (req, res) => {
    const data = await getForecast(req.user.district);
    if (!data) return res.status(503).json({ error: "Weather service is not reachable right now" });
    res.json(data);
  });
  return r;
}
