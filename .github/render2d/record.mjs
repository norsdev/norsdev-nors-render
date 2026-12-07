// Records the 2D player frame by frame: node record.mjs work/scene.json work/timeline.json outdir [fps] [onlyTimes]
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [specPath, tlPath, out, fpsArg, only] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
const fps = Number(fpsArg || 30);
fs.mkdirSync(out, { recursive: true });
// Frames are drawn by several pages in parallel (the runner has 4 cores): each
// page takes a contiguous slice of the timeline; files keep the global index.
const times = only ? only.split(",").map(Number) : Array.from({ length: Math.ceil(tl.total * fps) }, (_, i) => i / fps);
const workers = Math.max(1, Math.min(Number(process.env.RECORD_WORKERS || 3), Math.ceil(times.length / 30)));
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const player = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), "player.html")).href;
const per = Math.ceil(times.length / workers);
let done = 0;
await Promise.all(Array.from({ length: workers }, async (_, w) => {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto(player, { waitUntil: "networkidle" }).catch(() => {});
  await page.evaluate(([s, t]) => window.setup(s, t), [spec, tl]);
  for (let k = w * per; k < Math.min(times.length, (w + 1) * per); k++) {
    await page.evaluate((x) => window.render(x), times[k]);
    await page.screenshot({ path: path.join(out, `f_${String(k + 1).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    if (++done % 300 === 0) console.log("frame", done, "/", times.length);
  }
  await page.close();
}));
await browser.close();
console.log("frames", times.length, "workers", workers);
