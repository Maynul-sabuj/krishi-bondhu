import { createApp } from "./app.js";
import { openDb } from "./db.js";
import { seed } from "./seed.js";

const db = openDb();
if (seed(db)) console.log("Seeded demo data");
const port = Number(process.env.PORT) || 3001;
createApp(db).listen(port, () => console.log(`Krishi Bondhu API on http://localhost:${port}`));
