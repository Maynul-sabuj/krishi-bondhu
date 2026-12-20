import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import listingRoutes from "./routes/listings.js";
import creditRoutes from "./routes/credit.js";
import orderRoutes from "./routes/orders.js";
import auctionRoutes from "./routes/auctions.js";
import labourRoutes from "./routes/labour.js";
import expertRoutes from "./routes/experts.js";
import warehouseRoutes from "./routes/warehouses.js";
import communityRoutes from "./routes/community.js";
import notificationRoutes from "./routes/notifications.js";
import ratingRoutes from "./routes/ratings.js";
import adminRoutes from "./routes/admin.js";
import profileRoutes from "./routes/profile.js";
import courseRoutes from "./routes/courses.js";
import assistantRoutes from "./routes/assistant.js";
import dashboardRoutes from "./routes/dashboard.js";
import requestRoutes from "./routes/requests.js";
import weatherRoutes from "./routes/weather.js";
import paymentRoutes from "./routes/payments.js";
import doctorRoutes from "./routes/doctor.js";
import statsRoutes from "./routes/stats.js";
import imageRoutes from "./routes/images.js";
import certificateRoutes from "./routes/certificates.js";

export function createApp(db) {
  const app = express();
  // Behind a hosting proxy (Render etc.) set TRUST_PROXY=1 so req.ip is the visitor, not the proxy.
  if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
  app.use(cors());
  // The crop doctor takes base64 photos, so it is mounted first and parses its own (bigger) body after sign-in.
  app.use("/api/doctor", doctorRoutes(db));
  app.use("/api/certificate", certificateRoutes(db));
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => res.json({ ok: true, service: "krishi-bondhu-api" }));
  app.use("/api/images", imageRoutes(db));
  app.use("/api/auth", authRoutes(db));
  app.use("/api/listings", listingRoutes(db));
  app.use("/api/credit", creditRoutes(db));
  app.use("/api/orders", orderRoutes(db));
  app.use("/api/auctions", auctionRoutes(db));
  app.use("/api/labour", labourRoutes(db));
  app.use("/api/experts", expertRoutes(db));
  app.use("/api/warehouses", warehouseRoutes(db));
  app.use("/api/community", communityRoutes(db));
  app.use("/api/notifications", notificationRoutes(db));
  app.use("/api/ratings", ratingRoutes(db));
  app.use("/api/admin", adminRoutes(db));
  app.use("/api/profile", profileRoutes(db));
  app.use("/api/courses", courseRoutes(db));
  app.use("/api/assistant", assistantRoutes(db));
  app.use("/api/dashboard", dashboardRoutes(db));
  app.use("/api/requests", requestRoutes(db));
  app.use("/api/weather", weatherRoutes(db));
  app.use("/api/payments", paymentRoutes(db));
  app.use("/api/stats", statsRoutes(db));
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  });
  return app;
}
