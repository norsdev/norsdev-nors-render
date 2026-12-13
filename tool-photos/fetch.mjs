// Ambil 3 kandidat foto stok (Pixabay, lisensi Pixabay Content License) per kata kunci. Log hanya angka.
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
const key = process.env.PIXABAY_API_KEY; const list = JSON.parse(readFileSync(new URL("./queries.json", import.meta.url)));
mkdirSync("out", { recursive: true }); const meta = {}; let n = 0;
for (const [slug, q] of Object.entries(list)) {
  const u = `https://pixabay.com/api/?key=${key}&q=${encodeURIComponent(q)}&image_type=photo&orientation=horizontal&safesearch=true&per_page=5&min_width=1200`;
  const r = await fetch(u); if (!r.ok) { console.log("err", r.status); continue; }
  const hits = (await r.json()).hits.slice(0, 3);
  for (let i = 0; i < hits.length; i++) {
    const b = Buffer.from(await (await fetch(hits[i].largeImageURL)).arrayBuffer());
    writeFileSync(`out/${slug}-${i}.jpg`, b); meta[`${slug}-${i}`] = { page: hits[i].pageURL, user: hits[i].user }; n++;
  }
}
writeFileSync("out/meta.json", JSON.stringify(meta, null, 1)); console.log("images", n);
