// Downloads the Pexels photos listed in src/photos.js into public/photos/.
import { mkdir, writeFile } from "node:fs/promises";
import { photos } from "../src/photos.js";

await mkdir(new URL("../public/photos/", import.meta.url), { recursive: true });
for (const [key, { id }] of Object.entries(photos)) {
  const url = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1920`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(new URL(`../public/photos/${key}.jpg`, import.meta.url), Buffer.from(await res.arrayBuffer()));
    console.log(`saved ${key}.jpg`);
  } catch (e) {
    console.warn(`skipped ${key}: ${e.message} (the site will load it from Pexels instead)`);
  }
}
