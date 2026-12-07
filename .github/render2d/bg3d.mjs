// Renders the 3D backdrops: node bg3d.mjs OUTDIR [preset ...]  (serves the repo root on :4173)
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const [out, ...names] = process.argv.slice(2);
const root = process.env.REPO_ROOT || process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".glb": "model/gltf-binary", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(4173);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: [...(process.env.NORS_GPU ? ["--enable-gpu", "--use-angle=default"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--ignore-gpu-blocklist"], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto("http://localhost:4173/.github/render2d/bg3d.html");
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
for (const spec of names.length ? names : ["study", "lounge", "library", "night", "bedroom", "cafe", "office", "terrace"]) {
  const [preset, list = ""] = spec.split(":");
  const props = list ? list.split("+") : [];
  await page.evaluate(([x, pr]) => window.renderPreset(x, pr), [preset, props]);
  const file = props.length ? `${preset}__${props.join("-")}` : preset;
  await page.locator("canvas").screenshot({ path: path.join(out, `${file}.jpg`), type: "jpeg", quality: 90 });
  console.log("bg", file);
}
await browser.close(); server.close();
