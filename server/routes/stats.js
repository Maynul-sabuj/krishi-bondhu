// Public platform totals for the Landing and Impact pages. Counts only, no personal data.
import { Router } from "express";

export default function statsRoutes(db) {
  const r = Router();
  const one = (sql) => db.get(sql);
  r.get("/", async (_req, res) => {
    const users = Object.fromEntries((await db.all("SELECT role, COUNT(*) AS n FROM users GROUP BY role")).map((x) => [x.role, x.n]));
    const orders = await one("SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS value, COUNT(DISTINCT buyer_id) AS buyers FROM orders WHERE status = 'released'");
    const loans = await one("SELECT COUNT(*) AS n, COUNT(DISTINCT farmer_id) AS farmers, COALESCE(SUM(amount), 0) AS value FROM loan_applications WHERE status = 'approved'");
    res.json({
      users: { farmers: users.farmer ?? 0, buyers: users.buyer ?? 0, workers: users.worker ?? 0, experts: (await one("SELECT COUNT(*) AS n FROM expert_profiles WHERE verified = 1")).n },
      districts: (await one("SELECT COUNT(DISTINCT district) AS n FROM users WHERE district IS NOT NULL AND role IN ('farmer','buyer','worker','expert')")).n,
      sales: { orders: orders.n, value: orders.value },
      loans: { approved: loans.n, farmers: loans.farmers, value: loans.value },
      jobs: (await one("SELECT COUNT(*) AS n FROM hire_requests WHERE status = 'completed'")).n,
      answers: (await one("SELECT COUNT(*) AS n FROM consultations WHERE status = 'answered'")).n,
    });
  });
  return r;
}
