// Animated 3D backdrops: one living camera shot per scene.
// node bgvideo.mjs work/scene.json work/timeline.json OUTDIR [fps=15] [w=540] [h=960]
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const [scenePath, tlPath, out, fpsArg, wArg, hArg] = process.argv.slice(2);
const fps = Number(fpsArg || 15), w = Number(wArg || 540), h = Number(hArg || 960);
const spec = JSON.parse(fs.readFileSync(scenePath, "utf8"));
const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
const root = process.env.REPO_ROOT || process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".glb": "model/gltf-binary", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(4174);
const browser = await chromium.launch({ args: [...(process.env.NORS_GPU ? ["--enable-gpu", "--use-angle=default"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--ignore-gpu-blocklist"], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto("http://localhost:4174/.github/render2d/bg3d.html");
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await page.evaluate(([a, b]) => window.setSize(a, b), [w, h]);
const counts = [], anchors = [];
for (const [i, st] of spec.steps.entries()) {
  if (!st.bg3d) { counts.push(0); anchors.push([]); continue; }
  const an = [];
  const dur = tl.steps[i].dur + 0.4, n = Math.ceil(dur * fps);
  const dir = path.join(out, `s${i}`); fs.mkdirSync(dir, { recursive: true });
  await page.evaluate(([p, pr, ac, sh]) => window.renderPreset(p, pr, ac, sh), [st.bg3d, st.props3d || [], st.actors || [], st.shot || ""]);
  for (let f = 0; f < n; f++) {
    an.push(await page.evaluate(([t, d, s]) => window.renderShot(t, d, s), [f / fps, dur, i % 2 ? 1 : -1]));
    await page.locator("canvas").screenshot({ path: path.join(dir, `f_${String(f).padStart(4, "0")}.jpg`), type: "jpeg", quality: 85 });
  }
  counts.push(n); anchors.push(an); console.log("shot", i, st.bg3d, n, "frames");
}
spec.bgVideo = { fps, counts, anchors };
fs.writeFileSync(scenePath, JSON.stringify(spec));
await browser.close(); server.close();
