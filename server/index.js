import { createApp } from "./app.js";
import { openDb } from "./db.js";
import { seed } from "./seed.js";
import { isRealSms } from "./sms.js";

const db = openDb();
if (seed(db)) console.log("Seeded demo data");
if (process.env.NODE_ENV === "production" && !isRealSms() && process.env.SHOW_DEV_CODES !== "1") {
  console.warn("WARNING: no SMS provider is set and SHOW_DEV_CODES is not 1, so nobody can receive a login code. Set SMS_PROVIDER or SHOW_DEV_CODES=1 (demo only).");
}
const port = Number(process.env.PORT) || 3001;
createApp(db).listen(port, () => console.log(`Krishi Bondhu API on http://localhost:${port}`));
