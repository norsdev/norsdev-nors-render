// Signature 3D shots: steps whose storyboard carries `scene3d.html` (a self-contained
// three.js page written by a scheduled Opus session from the Prompt Motion 3D template)
// are recorded frame by frame through window.seek(t), deterministic, then used by the
// player as the full-bleed visual of that scene.
// node scene3d.mjs work/scene.json work/timeline.json OUTDIR [fps=24]
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [scenePath, tlPath, out, fpsArg] = process.argv.slice(2);
const fps = Number(fpsArg || 24), W = 1080, H = 1920;
const spec = JSON.parse(fs.readFileSync(scenePath, "utf8"));
const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
if (typeof spec.full3d === "string") spec.steps.forEach((st) => { if (!st.scene3d) st.scene3d = { html: spec.full3d, full: true }; });
delete spec.full3d;
const jobs = spec.steps.map((st, i) => [st, i]).filter(([st]) => st.scene3d && typeof st.scene3d.html === "string");
if (!jobs.length) { console.log("no 3D shots"); process.exit(0); }
const browser = await chromium.launch({ args: [...(process.env.NORS_GPU ? ["--enable-gpu", "--use-angle=default"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--ignore-gpu-blocklist", "--disable-dev-shm-usage", "--js-flags=--max-old-space-size=6144"], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
// Frames are drawn on the CPU (no GPU on the runner). A few pages work in parallel;
// each page loads the scene ONCE and then seeks every frame it owns (all steps), so
// heavy HDRIs/textures are not reloaded per step (that ran the runner out of memory).
const WORKERS = Number(process.env.S3D_WORKERS || 3);
const groups = new Map(); // html → steps using it
for (const [st, i] of jobs) { const k = st.scene3d.html; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([st, i]); }
for (const [html, steps] of groups) {
  const gdir = path.join(out, `g${groups.size}_${steps[0][1]}`); fs.mkdirSync(gdir, { recursive: true });
  const file = path.join(gdir, "scene.html"); fs.writeFileSync(file, html);
  const frames = [];
  for (const [st, i] of steps) {
    const dir = path.join(out, `s${i}`); fs.mkdirSync(dir, { recursive: true });
    const dur = tl.steps[i].dur + 0.3, n = Math.ceil(dur * fps);
    st._n = n; st._dir = dir;
    for (let f = 0; f < n; f++) frames.push([st, i, f, dur]);
  }
  const ok = new Set();
  await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
    let page = null;
    const open = async () => {
      page = await browser.newPage({ viewport: { width: W, height: H } });
      page.on("pageerror", (e) => console.log("pageerror", e.message));
      await page.goto(pathToFileURL(file).href + "?render", { waitUntil: "load", timeout: 120000 });
      await page.waitForFunction(() => (typeof window.seekStep === "function" || typeof window.seek === "function") && window.ready !== false, null, { timeout: 240000 });
    };
    try {
      await open();
      for (let k = w; k < frames.length; k += WORKERS) {
        const [st, i, f, dur] = frames[k];
        // Read the frame straight from the WebGL canvas in the same task as the render:
        // page.screenshot waits for a compositor frame, which on the CPU runner can take
        // longer than its timeout and failed every worker.
        const fp = path.join(st._dir, `f_${String(f).padStart(4, "0")}.jpg`);
        const data = await page.evaluate(([full, i, t, d]) => {
          (full ? window.seekStep(i, t, d) : window.seek(t));
          const cs = [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height);
          try { return cs[0] ? cs[0].toDataURL("image/jpeg", 0.93) : null; } catch { return null; }
        }, [!!st.scene3d.full, i, f / fps, dur]);
        if (data && data.length > 5000) fs.writeFileSync(fp, Buffer.from(data.split(",")[1], "base64"));
        else await page.screenshot({ path: fp, type: "jpeg", quality: 93, timeout: 300000 });
      }
      ok.add(w);
      await page.close();
    } catch (e) { console.log("3D worker failed:", w, e.message); }
  }));
  for (const [st, i] of steps) {
    if (ok.size === WORKERS) { st.s3d = { dir: pathToFileURL(st._dir).href, fps, count: st._n }; console.log("3D shot", i, st._n, "frames"); }
    else console.log("3D shot failed, scene keeps its 2D visual:", i);
    delete st.scene3d; delete st._n; delete st._dir;
  }
}
fs.writeFileSync(scenePath, JSON.stringify(spec));
await browser.close();
