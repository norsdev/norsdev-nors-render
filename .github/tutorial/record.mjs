// Generic screen-recording runner for tutorial Shorts.
//   node record.mjs <scene.json> <outdir>
// Reads scene.tutorial.recipe (delivered at run time by the NORS pipeline; nothing tool-specific lives in this repo):
//   { url, pace?, samples?: {name: {kind, count?, pages?}}, actions: [...] }
// Opens the page at an iPhone 13 viewport, runs the actions slowly with a visible finger (tap indicator),
// records the video (recordVideo) and writes screen.mp4 + events.json (phases, taps, waits) + still shots.
//
// Actions (target = {label} | {role, name} | {text} | {css} | {placeholder}, optional {nth}):
//   {do:"phase", n}                         marks where tutorial step n starts
//   {do:"upload", target, sample, key?}     finger goes to the drop area, the sample file(s) are attached
//   {do:"tap", target, key?, after?, optional?}   scroll into view, finger glides there, ripple, tap (optional: skipped when absent)
//   {do:"type", target, text, key?}         tap the field, type slowly
//   {do:"select", target, value, key?}      choose an option of a <select>
//   {do:"wait", for?, state?, ms?, timeout?, fast?}   wait for an element (visible|hidden|enabled) or a fixed time; fast = may be sped up
//   {do:"scroll", target}                   smooth scroll to the element
//   {do:"hold", ms}                         let the viewer look
//   {do:"shot", name, target?, fromSample?} still image (element or viewport), or a copy of the first sample file
//   {do:"download", target, key?}           tap and wait for the download (kept only in memory, then discarded)
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { makeSamples } from "./samples.mjs";

const [scenePath, outDir] = process.argv.slice(2);
if (!scenePath || !outDir) throw new Error("usage: record.mjs scene.json outdir");
const spec = JSON.parse(fs.readFileSync(scenePath, "utf8")).tutorial;
const recipe = spec?.recipe;
if (!recipe?.url || !Array.isArray(recipe.actions)) throw new Error("scene.tutorial.recipe is missing");
let host;
try { host = new URL(recipe.url); } catch { throw new Error("recipe.url is not a URL"); }
if (host.protocol !== "https:") throw new Error("recipe.url must be https");
fs.mkdirSync(outDir, { recursive: true });
const tmp = path.join(outDir, "rec-tmp");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

const VIEW = { width: 390, height: 844 }; // iPhone 13 (CSS px)
const SCALE = 2;
const pace = Math.max(0.5, Math.min(2, Number(recipe.pace) || 1));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * pace));

const proxy = process.env.RECORD_PROXY ? { server: process.env.RECORD_PROXY } : undefined;
const browser = await chromium.launch({ ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}), ...(proxy ? { proxy } : {}), args: ["--autoplay-policy=no-user-gesture-required"] });

// samples are drawn in a throw-away page first (not recorded)
const scratch = await browser.newPage();
const samples = await makeSamples(scratch, recipe.samples, path.join(tmp, "samples"));
await scratch.close();

const context = await browser.newContext({
  viewport: VIEW, screenSize: VIEW, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, locale: "id-ID", timezoneId: "Asia/Jakarta",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  acceptDownloads: true,
  recordVideo: { dir: tmp, size: VIEW },
});
// the visible finger: a soft ring that glides to each target and ripples on tap (drawn in the page, so it is in the video)
await context.addInitScript(() => {
  const mk = () => {
    if (document.getElementById("__finger")) return;
    const st = document.createElement("style");
    st.textContent = `#__finger{position:fixed;left:-80px;top:-80px;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;z-index:2147483647;pointer-events:none;background:rgba(255,107,107,.38);border:4px solid #fff;box-shadow:0 0 0 3px rgba(31,42,77,.85),0 6px 16px rgba(0,0,0,.35);transition:left .6s cubic-bezier(.4,0,.2,1),top .6s cubic-bezier(.4,0,.2,1),transform .12s}
#__finger.dn{transform:scale(.72)}
.__ripple{position:fixed;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;z-index:2147483646;pointer-events:none;border:5px solid #ff6b6b;animation:__rp .6s ease-out forwards}
@keyframes __rp{from{transform:scale(.6);opacity:.95}to{transform:scale(2.6);opacity:0}}`;
    document.documentElement.append(st);
    const f = document.createElement("div"); f.id = "__finger"; document.documentElement.append(f);
    window.__finger = {
      to: (x, y) => { f.style.left = x + "px"; f.style.top = y + "px"; },
      tap: (x, y) => { f.classList.add("dn"); const r = document.createElement("div"); r.className = "__ripple"; r.style.left = x + "px"; r.style.top = y + "px"; document.documentElement.append(r); setTimeout(() => f.classList.remove("dn"), 220); setTimeout(() => r.remove(), 700); },
    };
  };
  if (document.documentElement) mk(); else document.addEventListener("DOMContentLoaded", mk);
  new MutationObserver(mk).observe(document, { childList: true });
});
const t0 = Date.now();
const page = await context.newPage();
const T = () => +((Date.now() - t0) / 1000).toFixed(2);
page.setDefaultTimeout(30_000);

const events = { viewport: VIEW, phases: [], taps: [], waits: [], shots: {}, duration: 0, video: "screen.mp4" };
let phase = 0;
let lastXY = null;

const where = (t) => {
  if (!t || typeof t !== "object") throw new Error("action needs a target");
  let l;
  if (t.label) l = page.getByLabel(t.label, { exact: !!t.exact });
  else if (t.role) l = page.getByRole(t.role, { name: t.name, exact: !!t.exact });
  else if (t.text) l = page.getByText(t.text, { exact: !!t.exact });
  else if (t.placeholder) l = page.getByPlaceholder(t.placeholder);
  else if (t.css) l = page.locator(t.css);
  else throw new Error("bad target");
  return t.nth != null ? l.nth(t.nth) : l.first();
};

// where the finger should land: file inputs are hidden, so use the label/drop area around them
async function fingerBox(loc, isFile) {
  if (isFile) {
    const lab = loc.locator("xpath=ancestor::label[1]");
    if (await lab.count()) { const b = await lab.boundingBox(); if (b) return b; }
  }
  return loc.boundingBox();
}

async function glide(box, key, label) {
  const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + Math.min(box.height / 2, 60));
  const clamped = { x: Math.min(VIEW.width - 20, Math.max(20, x)), y: Math.min(VIEW.height - 30, Math.max(30, y)) };
  await page.evaluate(([a, b]) => window.__finger?.to(a, b), [clamped.x, clamped.y]);
  await sleep(750);
  await page.evaluate(([a, b]) => window.__finger?.tap(a, b), [clamped.x, clamped.y]);
  events.taps.push({ t: T(), x: +(clamped.x / VIEW.width).toFixed(3), y: +(clamped.y / VIEW.height).toFixed(3), key: !!key, phase, label: label || "" });
  lastXY = clamped;
  await sleep(260);
}

async function prepare(loc) {
  await loc.waitFor({ state: "attached" });
  await loc.evaluate((el) => (el.closest("label") || el).scrollIntoView({ block: "center", behavior: "smooth" }));
  await sleep(750);
}

await page.goto(recipe.url, { waitUntil: "networkidle", timeout: 60_000 }).catch(async () => { await page.waitForLoadState("domcontentloaded"); });
await sleep(1200);

for (const a of recipe.actions) {
  switch (a.do) {
    case "phase": {
      phase = a.n;
      events.phases.push({ n: a.n, start: T() });
      break;
    }
    case "upload": {
      const loc = where(a.target);
      await prepare(loc);
      const files = samples[a.sample];
      if (!files?.length) throw new Error(`sample ${a.sample} not generated`);
      await glide(await fingerBox(loc, true), a.key, "upload");
      await loc.setInputFiles(files);
      await sleep(500);
      break;
    }
    case "tap": {
      const loc = where(a.target);
      if (a.optional) { // e.g. closing a sheet that only appears sometimes
        const here = await loc.waitFor({ state: "visible", timeout: 2500 }).then(() => true, () => false);
        if (!here) break;
      }
      await prepare(loc);
      await loc.waitFor({ state: "visible" });
      const box = await fingerBox(loc, false);
      if (!box) throw new Error("target has no box");
      await glide(box, a.key, a.label || a.target.name || a.target.text || "");
      await loc.tap();
      await sleep(a.after ?? 600);
      break;
    }
    case "type": {
      const loc = where(a.target);
      await prepare(loc);
      const box = await fingerBox(loc, false);
      await glide(box, a.key, "type");
      await loc.tap();
      await loc.pressSequentially(String(a.text), { delay: 110 * pace });
      await sleep(500);
      break;
    }
    case "select": {
      const loc = where(a.target);
      await prepare(loc);
      await glide(await fingerBox(loc, false), a.key, "select");
      await loc.selectOption(a.value);
      await sleep(600);
      break;
    }
    case "wait": {
      const from = T();
      if (a.for) {
        const loc = where(a.for);
        const state = a.state || "visible";
        if (state === "enabled") {
          await loc.waitFor({ state: "visible", timeout: a.timeout || 90_000 });
          await page.waitForFunction((el) => !el.disabled, await loc.elementHandle(), { timeout: a.timeout || 90_000 });
        } else await loc.waitFor({ state, timeout: a.timeout || 90_000 });
      } else await sleep(a.ms || 1000);
      if (a.fast && T() - from > 1.2) events.waits.push({ from, to: T() });
      break;
    }
    case "scroll": {
      await prepare(where(a.target));
      break;
    }
    case "hold": await sleep(a.ms || 800); break;
    case "shot": {
      const file = path.join(outDir, `${a.name}.jpg`);
      if (a.fromSample) {
        const src = samples[a.fromSample]?.[0];
        if (!src) throw new Error(`sample ${a.fromSample} not generated`);
        fs.copyFileSync(src, file);
      } else if (a.target) await where(a.target).screenshot({ path: file, type: "jpeg", quality: 92 });
      else await page.screenshot({ path: file, type: "jpeg", quality: 92 });
      events.shots[a.name] = `${a.name}.jpg`;
      break;
    }
    case "download": {
      const loc = where(a.target);
      await prepare(loc);
      const box = await fingerBox(loc, false);
      await glide(box, a.key, a.label || "download");
      const dl = page.waitForEvent("download", { timeout: 5_000 }).catch(() => null);
      await loc.tap();
      await dl; // a login sheet instead of a download is fine: the video shows what happens
      await sleep(900);
      break;
    }
    default: throw new Error(`unknown action ${a.do}`);
  }
}

// finish: closing the context flushes the video file
await sleep(700);
events.duration = T();
if (events.phases.length) events.phases.forEach((p, i) => { p.end = i + 1 < events.phases.length ? events.phases[i + 1].start : events.duration; });
const video = page.video();
await context.close();
const webm = await video.path();
await browser.close();
const mp4 = path.join(outDir, "screen.mp4");
const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-vf", "fps=30,scale=780:1688:flags=lanczos", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-an", mp4], { stdio: "inherit" });
if (r.status !== 0) throw new Error("ffmpeg failed");
const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4], { encoding: "utf8" });
events.videoDuration = +(parseFloat(probe.stdout) || 0).toFixed(2);
fs.writeFileSync(path.join(outDir, "events.json"), JSON.stringify(events));
fs.rmSync(tmp, { recursive: true, force: true });
console.log("recorded", events.videoDuration, "s;", events.taps.length, "taps;", events.phases.length, "phases;", events.waits.length, "waits");
