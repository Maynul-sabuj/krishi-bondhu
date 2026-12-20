import { createApp } from "./app.js";
import { openDb } from "./db.js";
import { seed } from "./seed.js";
import { isRealSms } from "./sms.js";
import { ensureStaff } from "./staff.js";

const db = await openDb();
// Demo accounts, listings and prices are for local development only. A hosted (production) database starts empty and
// holds only what real users create; set SEED_DEMO=1 to fill a hosted demo.
if ((process.env.NODE_ENV !== "production" || process.env.SEED_DEMO === "1") && await seed(db)) console.log("Seeded demo data");
await ensureStaff(db);
console.log(`Database: ${db.kind === "postgres" ? "Postgres (DATABASE_URL)" : "local PGlite (set DATABASE_URL to use Supabase)"}`);
if (process.env.NODE_ENV === "production" && db.kind !== "postgres") {
  console.warn("WARNING: production is running on the local PGlite database, which is wiped on most hosts. Set DATABASE_URL to your Supabase connection string.");
}
if (process.env.NODE_ENV === "production" && !isRealSms() && process.env.SHOW_DEV_CODES !== "1") {
  console.warn("WARNING: no SMS provider is set and SHOW_DEV_CODES is not 1, so nobody can receive a login code. Set SMS_PROVIDER or SHOW_DEV_CODES=1 (demo only).");
}
const port = Number(process.env.PORT) || 3001;
createApp(db).listen(port, () => console.log(`Krishi Bondhu API on http://localhost:${port}`));
