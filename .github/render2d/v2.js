// NORS 2D player v2: a renderer of composition PRIMITIVES, not templates.
// Each video carries its own art direction (SPEC.look: palette, type pairing, caption treatment,
// motion language, transition) written by the storyboard model; each step picks a composition
// (step.comp.type) from a broad vocabulary with its own parameters. Old storyboards without
// look/comp still render: a look is derived from the content code and a composition from the
// step's fields (big -> number, uicard/flow -> list, compare -> wipe, kinetic -> type ...).
// Hard quality rules live here: <=3 elements per frame, text inside 8-72% height and the left
// ~85% width (YouTube action column), readable sizes, contrast, never a black frame
// (fallback ladder: licensed footage -> Ken Burns on licensed still -> colour typography).
(function () {
  const W = 1080, H = 1920;
  const TOP = 0.08 * H, BOT = 0.72 * H, SW = 0.85 * W, M = 60, CX = M + (SW - M) / 2, MAXW = SW - M - 24;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const norm = (w) => String(w || "").toUpperCase().normalize("NFKD").replace(/[^\p{L}\p{N}%]/gu, "");
  const words = (s) => String(s || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean); // collapsed: no double-space offset
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ───────── curated sets (the storyboard model chooses from these; unknown values are mapped back)
  const FONTS = { "Anton": { w: 400, up: true }, "Bebas Neue": { w: 400, up: true }, "Archivo Black": { w: 400, up: false }, "Poppins": { w: 900, up: false },
    "Montserrat": { w: 900, up: false }, "Oswald": { w: 700, up: true }, "DM Serif Display": { w: 400, up: false }, "Space Grotesk": { w: 700, up: false },
    "Bricolage Grotesque": { w: 800, up: false }, "Syne": { w: 800, up: false }, "Inter": { w: 800, up: false } };
  const PALETTES = [["#0E0E10", "#FFE600", "#FFFFFF"], ["#0B1F3A", "#22D3EE", "#F8FAFC"], ["#F4EDE1", "#E4572E", "#17171A"], ["#13241B", "#A3E635", "#F0FDF4"],
    ["#2A0D2E", "#FF4FA3", "#FFF1F7"], ["#F5F5F0", "#2E5BFF", "#0A0A0A"], ["#1A1A1A", "#FF7A00", "#FFFFFF"], ["#E8F3EF", "#0F766E", "#0B1215"], ["#3B0A0A", "#FFD166", "#FFF8E7"]];
  const FORMATS = ["explainer", "ranking", "news", "data", "diagram", "quiz", "mythfact"];
  const CAPS = ["pill", "outline", "marker", "box", "stack"], MOTIONS = ["snappy", "smooth", "drift"], TRANS = ["cut", "whip", "flash", "zoom", "slide"];
  const MEDIA_COMPS = ["full", "split", "pip", "closeup", "duo"];
  // layouts per format: which media compositions a video of that format draws from (4-5 each)
  const POOLS = {
    explainer: [["full", "closeup"], ["full", "split"], ["full", "duo", "closeup"], ["split", "full"], ["full", "pip"]],
    ranking: [["full", "closeup"], ["pip", "full"], ["duo", "full"], ["split", "closeup"], ["full", "split"]],
    news: [["full", "closeup"], ["full", "split"], ["full", "pip"], ["closeup", "full"]],
    data: [["split", "full"], ["pip", "closeup"], ["full", "duo"], ["closeup", "split"]],
    diagram: [["duo", "pip"], ["pip", "split"], ["duo", "full"], ["split", "duo"]],
    quiz: [["full", "closeup"], ["pip", "full"], ["duo", "closeup"], ["split", "full"]],
    mythfact: [["split", "full"], ["full", "closeup"], ["duo", "split"], ["pip", "full"]],
  };
  const hex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ""));
  const lum = (c) => { const n = parseInt(c.slice(1), 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const onColour = (bg) => (contrast(bg, "#ffffff") >= contrast(bg, "#0b0b0f") ? "#ffffff" : "#0b0b0f");

  let L = null, R = null;
  function lookOf(spec) {
    const seed = hash(spec.code || spec.posterSubject || JSON.stringify((spec.steps || []).map((s) => s.say)).slice(0, 400));
    const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
    const lk = spec.look || {};
    let pal = Array.isArray(lk.palette) ? lk.palette.filter(hex) : [];
    if (pal.length < 2) pal = pick(PALETTES);
    const bg = pal[0], acc = pal[1], ink = pal[2] && contrast(pal[2], bg) >= 4.5 ? pal[2] : onColour(bg);
    const fontNames = Object.keys(FONTS);
    const display = FONTS[lk.display] ? lk.display : pick(["Anton", "Archivo Black", "Montserrat", "Bricolage Grotesque", "Poppins"]);
    const body = FONTS[lk.body] ? lk.body : pick(["Inter", "Space Grotesk", "Poppins", "Montserrat"].filter((f) => f !== display));
    void fontNames;
    return {
      seed, news: spec.category === "Berita Panas", bg, acc, ink,
      display, body, up: lk.uppercase ?? FONTS[display].up,
      cap: CAPS.includes(lk.caption) ? lk.caption : pick(CAPS),
      motion: MOTIONS.includes(lk.motion) ? lk.motion : pick(MOTIONS),
      trans: TRANS.includes(lk.transition) ? lk.transition : pick(TRANS),
      capFont: ["Poppins", "Montserrat"].includes(lk.captionFont) ? lk.captionFont : pick(["Poppins", "Montserrat"]),
      capY: cl(Number(lk.captionY) || 0.55 + r() * 0.1, 0.5, 0.66) * H,
      capStyle: ["stroke", "pill", "box", "marker"].includes(lk.captionStyle) ? lk.captionStyle : pick(["stroke", "pill", "box", "marker"]),
      background: ["footage", "vector", "texture", "duotone"].includes(lk.background) ? lk.background : pick(["footage", "footage", "vector", "texture", "duotone"]),
      layouts: Array.isArray(lk.layouts) ? lk.layouts.filter((x) => ["full", "split", "pip", "closeup", "duo"].includes(x)) : null,
      format: FORMATS.includes(spec.format) ? spec.format : (spec.category === "Berita Panas" ? "news" : pick(["explainer", "data", "diagram", "mythfact"])),
      layout: Math.floor(r() * 5),
      grain: lk.texture === "grain" || (lk.texture == null && r() < 0.5),
      breakEvery: pick([5, 5.5, 6]),
    };
  }
  const FF = (f) => `'${f}', 'DejaVu Sans', sans-serif`;
  const cv = document.createElement("canvas").getContext("2d");
  const mw = (t, fs, f) => { cv.font = `${FONTS[f].w} ${fs}px ${FF(f)}`; return cv.measureText(t).width; };
  const T = (s) => (L.up ? String(s).toUpperCase() : String(s));

  // motion language
  function ease(x) {
    x = cl(x, 0, 1);
    if (L.motion === "snappy") return 1 - Math.pow(1 - x, 5);
    if (L.motion === "drift") return x * x * (3 - 2 * x);
    return 1 - Math.pow(1 - x, 3);
  }
  const inDur = () => (L.motion === "snappy" ? 0.16 : L.motion === "drift" ? 0.5 : 0.3);

  function wrap(list, fs, f, maxW) {
    const lines = [[]]; let lw = 0; const sp = mw(" ", fs, f);
    list.forEach((w) => { const ww = mw(w.t, fs, f); if (lines[lines.length - 1].length && lw + sp + ww > maxW) { lines.push([]); lw = 0; } const Ln = lines[lines.length - 1]; w.x = Ln.length ? lw + sp : 0; w.w = ww; Ln.push(w); lw = w.x + ww; });
    return lines.map((ws) => ({ ws, w: ws.length ? ws[ws.length - 1].x + ws[ws.length - 1].w : 0 }));
  }
  function fit(list, f, max, min, maxLines, maxW = MAXW) {
    let fs = max, lines;
    for (; fs >= min; fs -= 4) { lines = wrap(list.map((w) => ({ ...w })), fs, f, maxW); if (lines.length <= maxLines && lines.every((l) => l.w <= maxW)) break; }
    fs = Math.max(min, fs); lines = wrap(list.map((w) => ({ ...w })), fs, f, maxW);
    const widest = Math.max(...lines.map((l) => l.w)); if (widest > maxW) { fs = Math.floor(fs * maxW / widest); lines = wrap(list.map((w) => ({ ...w })), fs, f, maxW); }
    return { fs, lines };
  }

  // ───────── what the caption says right now
  function capWords(st, tm, local) {
    const key = norm(st.hl || (st.headline && (st.headline.em || [])[0]) || (st.kinetic && (st.kinetic.em || [])[0]) || "");
    let list, at;
    if (st.caption) {
      list = words(typeof st.caption === "string" ? st.caption : st.caption.text).slice(0, 9);
      const span = cl((tm.speech || tm.dur) * 0.7, 0.35, list.length * 0.32);
      at = list.map((_, k) => (k / list.length) * span);
    } else {
      const all = words(st.say); if (!all.length) return null;
      let starts;
      if (tm.words && tm.words.length === all.length) starts = tm.words.map((w) => w.t);
      else { const lens = all.map((w) => w.length + 1), tot = lens.reduce((a, b) => a + b, 0); let acc = 0; starts = lens.map((l) => { const s = acc / tot * Math.max(0.5, tm.speech || tm.dur); acc += l; return s; }); }
      let cur = 0; for (let k = 0; k < starts.length; k++) if (starts[k] <= local + 0.05) cur = k;
      const s0 = Math.floor(cur / 3) * 3; list = all.slice(s0, s0 + 3); at = starts.slice(s0, s0 + 3).map((x) => x - starts[s0]);
      local = local - starts[s0];
    }
    let hit = key ? list.findIndex((w) => norm(w) === key || (key.length > 2 && norm(w).includes(key))) : -1;
    if (hit < 0) hit = list.findIndex((w) => /\d/.test(w));
    return { list, at, hit, local };
  }

  // Captions (research rule): 1-3 words at a time, heavy rounded sans, white with a dark stroke,
  // keyword in the accent colour, pop to 110% then settle in ~120 ms, around 55-65% height.
  function chunkOf(st, tm, local) {
    const key = norm(st.hl || (st.headline && (st.headline.em || [])[0]) || (st.kinetic && (st.kinetic.em || [])[0]) || "");
    const all = words(st.caption ? (typeof st.caption === "string" ? st.caption : st.caption.text) : st.say);
    if (!all.length) return null;
    let starts;
    if (!st.caption && tm.words && tm.words.length === all.length) starts = tm.words.map((w) => w.t);
    else { const span = Math.max(0.5, (tm.speech || tm.dur) * (st.caption ? 0.85 : 1)); const lens = all.map((w) => w.length + 2), tot = lens.reduce((a, b) => a + b, 0); let acc = 0; starts = lens.map((l) => { const x = acc / tot * span; acc += l; return x; }); }
    // chunks of up to 3 words, broken after punctuation
    const chunks = []; let cur = [];
    all.forEach((w, k) => { cur.push(k); const len = cur.reduce((a, j) => a + all[j].length + 1, 0); if (cur.length === 3 || len > 14 || /[.,!?;:]$/.test(w) || (all[k + 1] && len + all[k + 1].length > 17)) { chunks.push(cur); cur = []; } });
    if (cur.length) chunks.push(cur);
    let ci = 0; chunks.forEach((c, j) => { if (starts[c[0]] <= local + 0.03) ci = j; });
    const ch = chunks[ci], t0 = starts[ch[0]];
    let hit = ch.findIndex((k) => key && (norm(all[k]) === key || (key.length > 2 && norm(all[k]).includes(key))));
    if (hit < 0 && !key) hit = ch.findIndex((k) => /\d/.test(all[k]));
    return { ws: ch.map((k) => all[k].replace(/[,;:]$/, "")), hit, age: local - t0, ci };
  }
  let caption = function (st, tm, local, cy, opt = {}) {
    const c = chunkOf(st, tm, local); if (!c) return "";
    const f = L.capFont, list = c.ws.slice(0, 3).map((w, k) => ({ t: w.toUpperCase(), k }));
    // ~5.5-6.5% of frame height per line, max 2 lines
    const { fs, lines } = fit(list, f, Math.round(0.058 * H), Math.round(0.042 * H), 2, opt.maxW || MAXW);
    const lh = fs * 1.08, bh = lh * lines.length, top = cl(cy - bh / 2, TOP, BOT - bh);
    const u = c.age / 0.12, sc = u < 1 ? 0.85 + 0.2 * u : Math.max(1, 1.05 - 0.05 * ((c.age - 0.12) / 0.12));
    const midY = top + bh / 2, X = opt.cx ?? CX;
    // local scrim behind the caption only (legible on bright frames)
    const sw = Math.max(...lines.map((l) => l.w));
    let s = `<ellipse cx="${X}" cy="${midY}" rx="${sw * 0.62 + 120}" ry="${bh * 0.75 + 70}" fill="url(#v2scrim)"/>`;
    s += `<g transform="translate(${X} ${midY}) scale(${sc.toFixed(3)}) translate(${-X} ${-midY})" style="font-family:${FF(f)}" font-weight="${FONTS[f].w}" font-size="${fs}" filter="url(#v2sh)">`;
    lines.forEach((Ln, li) => { const x0 = X - Ln.w / 2, y = top + li * lh + fs * 0.86;
      for (const w of Ln.ws) s += `<text x="${(x0 + w.x).toFixed(1)}" y="${y.toFixed(1)}" fill="${w.k === c.hit ? L.acc : "#ffffff"}">${esc(w.t)}</text>`; });
    return s + "</g>";
  }

  // ───────── media (fallback ladder)
  function mediaOf(st) {
    if (st.bgv && st.bgv.count) return { kind: "v", src: st.bgv };
    if (st.s3d && st.s3d.count) return { kind: "v", src: st.s3d };
    if (st.image && st.image.src) return { kind: "p", src: st.image.src };
    if (st.bgimg) return { kind: "p", src: st.bgimg };
    return null;
  }
  // a step without its own media borrows from the video's pool, rotating (never the same as the
  // previous step when the pool has more than one), so one photo is not held for the whole video
  function mediaNear(i) {
    const own = mediaOf(SPEC.steps[i]); if (own) return own;
    const pool = SPEC.steps.map(mediaOf).filter(Boolean); if (!pool.length) return null;
    const key = (m) => (m.kind === "v" ? m.src.dir : m.src);
    const prev = i ? mediaOf(SPEC.steps[i - 1]) : null;
    let m = pool[i % pool.length]; if (pool.length > 1 && prev && key(m) === key(prev)) m = pool[(i + 1) % pool.length];
    return { ...m, borrowed: true };
  }
  function frameOf(v, local) { // ping-pong instead of freezing on the last frame
    const n = v.count, f = Math.floor(Math.max(0, local) * (v.fps || 30));
    if (n <= 1 || f < n) return cl(f, 0, n - 1);
    const p = (f - (n - 1)) % (2 * (n - 1)); return p < n - 1 ? n - 1 - p : p - (n - 1);
  }
  function cam(i, local, dur, strong) {
    const k = cl(local / Math.max(0.6, dur), 0, 1), r = rng(L.seed + i * 7919), mv = Math.floor(r() * 5);
    const amt = (L.motion === "drift" ? 0.07 : 0.05) * (strong ? 1.8 : 1);
    if (mv === 0) return { z: 1.03 + amt * k, dx: 0, dy: 0 };
    if (mv === 1) return { z: 1.03 + amt * (1 - k), dx: 0, dy: 0 };
    if (mv === 2) return { z: 1.08 + amt * 0.4, dx: (k - 0.5) * 80, dy: 0 };
    if (mv === 3) return { z: 1.08 + amt * 0.4, dx: (0.5 - k) * 80, dy: 0 };
    return { z: 1.06 + amt * k, dx: 0, dy: (0.5 - k) * 70 };
  }
  // box media: draws media into rect (x,y,w,h) with camera move; clip id unique
  let CLIP = 0;
  function media(md, i, local, dur, x, y, w, h, opt = {}) {
    // visual change every ~2 s inside a step (cut-in crop), small punch on every beat (~1 s)
    const beat = Math.floor(local / 2), jump = beat % 2 ? 1.16 : 1, ph = local % 1, pulse = 1 + 0.025 * Math.max(0, 1 - ph / 0.15);
    const id = `m${++CLIP}`, c = cam(i + (opt.k || 0) + beat * 3, local % 2, Math.min(dur, 2), md.kind === "p"), z = c.z * (opt.zoom || 1) * jump * pulse;
    const href = md.kind === "v" ? `${md.src.dir}/f_${String(frameOf(md.src, opt.freeze ?? local)).padStart(4, "0")}.jpg` : md.src;
    const cx = x + w / 2 + (opt.fx || 0) + (beat % 2 ? (rng(L.seed + i + beat)() - 0.5) * w * 0.3 : 0), cy = y + h / 2 + (opt.fy || 0);
    const img = `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"${opt.filter ? ` filter="${opt.filter}"` : ""}/>`;
    return `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${opt.rx || 0}"/></clipPath></defs><g clip-path="url(#${id})"><g transform="translate(${cx + c.dx} ${cy + c.dy}) scale(${z.toFixed(4)}) translate(${-cx} ${-cy})">${img}</g></g>`;
  }

  // ───────── composition primitives. Each returns svg; every frame has <=3 elements.
  const capY = () => L.capY;
  const C = {
    // full-bleed footage + caption
    full(st, i, tm, local, md, p) {
      let s = media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z, freeze: p.freeze });
      const cy = capY();
      s += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#v2band)"/>`;
      return s + caption(st, tm, local, cy);
    },
    // split screen: media in one half, colour block with the caption in the other
    split(st, i, tm, local, md, p) {
      const up = true, hh = H * 0.5;
      const a = ease(local / (inDur() * 1.6));
      let s = ground(i, local, L.bg);
      s += up ? media(md, i, local, tm.dur, 0, 0, W, hh * (0.7 + 0.3 * a), { zoom: p.z }) : media(md, i, local, tm.dur, 0, H - hh * (0.7 + 0.3 * a), W, hh * (0.7 + 0.3 * a), { zoom: p.z });
      s += up ? `<rect x="0" y="${hh - 6}" width="${W * a}" height="12" fill="${L.acc}"/>` : `<rect x="${W - W * a}" y="${H - hh - 6}" width="${W * a}" height="12" fill="${L.acc}"/>`;
      const cy = up ? (hh + BOT) / 2 + 20 : (TOP + (H - hh)) / 2;
      return s + caption(st, tm, local, cy, { ink: L.ink, onMedia: false, top: up ? hh + 40 : TOP, bot: up ? BOT : H - hh - 40 });
    },
    // picture-in-picture: framed, slightly rotated card over the palette background
    pip(st, i, tm, local, md, p) {
      const r = rng(L.seed + i * 13), rot = (r() - 0.5) * 7, a = ease(local / (inDur() * 1.5));
      const w = 760, h = 860, x = M + (SW - M - w) / 2 + (rng(L.seed + i)() - 0.5) * 60, y = 0.1 * H + 20;
      let s = ground(i, local, L.bg);
      const ty = y + (1 - a) * 160;
      s += `<g transform="rotate(${rot * a} ${x + w / 2} ${ty + h / 2})"><rect x="${x - 14}" y="${ty - 14}" width="${w + 28}" height="${h + 28}" rx="30" fill="${L.acc}"/>${media(md, i, local, tm.dur, x, ty, w, h, { rx: 20, zoom: p.z })}</g>`;
      return s + caption(st, tm, local, Math.max(capY(), y + h + 150));
    },
    // close-up crop of the media with a label tag
    closeup(st, i, tm, local, md, p) {
      let s = media(md, i, local, tm.dur, 0, 0, W, H, { zoom: 1.35 * p.z, fx: (rng(L.seed + i)() - 0.5) * 200 });
      const cy = capY();
      s += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#v2band)"/>`;
      return s + caption(st, tm, local, cy);
    },
    // duotone: footage tinted in the palette with giant typography over it
    duo(st, i, tm, local, md, p) {
      const id = `duo${i}`;
      let s = `<defs><filter id="${id}"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues="${dt(L.bg, 0)} ${dt(L.acc, 0)}"/><feFuncG type="table" tableValues="${dt(L.bg, 1)} ${dt(L.acc, 1)}"/><feFuncB type="table" tableValues="${dt(L.bg, 2)} ${dt(L.acc, 2)}"/></feComponentTransfer></filter></defs>`;
      s += media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z, filter: `url(#${id})` }) + `<rect x="0" y="${capY() - 420}" width="${W}" height="840" fill="url(#v2band)"/>`;
      return s + caption(st, tm, local, capY(), { max: 150 });
    },
    // giant kinetic typography on colour (no media needed)
    type(st, i, tm, local, md, p) {
      const ch = chunkOf(st, tm, local), inv = ((rng(L.seed + i * 3)() < 0.4 ? 1 : 0) + (ch ? ch.ci : 0)) % 2 === 1, bg = inv ? L.acc : L.bg, ink = onColour(bg);
      let s = ground(i, local, bg);
      const keep = L.acc; if (inv) L.acc = ink === "#ffffff" ? "#0b0b0f" : L.bg;
      s += caption(st, tm, local, H * 0.5);
      L.acc = keep; return s;
    },
    // number reveal: counts up, one label
    number(st, i, tm, local, md, p) {
      const n = p.value ?? "";
      const m = String(n).match(/^([^0-9]*)([0-9][0-9.,]*)(.*)$/), k = i === 0 ? 1 : ease(local / 0.7);
      let txt = String(n);
      if (m) { const raw = m[2].replace(/[.,](?=\d{3}\b)/g, ""), v = parseFloat(raw.replace(",", ".")); if (isFinite(v)) { const dec = (raw.split(/[.,]/)[1] || "").length; const cur = (v * k).toFixed(dec); txt = m[1] + (v >= 1000 ? Number(cur).toLocaleString("id-ID") : cur.replace(".", ",")) + m[3]; } }
      txt = txt.slice(0, 9).toUpperCase();
      let fs = Math.round(0.17 * H); while (fs > 120 && mw(String(n).toUpperCase(), fs, L.display) > MAXW) fs -= 8;
      let s = md ? media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z }) + `<rect width="${W}" height="${H}" fill="#000" opacity=".28"/>` : `<rect width="${W}" height="${H}" fill="${L.bg}"/>`;
      return s + `<text x="${CX}" y="${0.44 * H + fs * 0.35}" text-anchor="middle" style="font-family:${FF(L.display)}" font-weight="${FONTS[L.display].w}" font-size="${fs}" fill="#fff" filter="url(#v2sh)">${esc(txt)}</text>`;
    },
    // list stack: 2-3 items arrive one by one
    list(st, i, tm, local, md, p) {
      const items = (p.items || []).slice(0, 3).map(String);
      let s = md ? media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z }) + `<rect width="${W}" height="${H}" fill="${L.bg}" opacity=".78"/>` : `<rect width="${W}" height="${H}" fill="${L.bg}"/>`;
      const span = Math.max(0.6, (tm.speech || tm.dur) * 0.75), gap = 280, y0 = cl(0.4 * H - (items.length * gap) / 2, TOP + 40, BOT - items.length * gap);
      items.forEach((it, k) => {
        const a = ease((local - (k / items.length) * span) / inDur()); if (a <= 0) return;
        const { fs, lines } = fit(words(it).map((w, j) => ({ t: w, j })), L.body, 84, 72, 2, MAXW - 150);
        const y = y0 + k * gap;
        s += `<g opacity="${a}" transform="translate(${(1 - a) * -60} 0)"><text x="${M}" y="${y + 120}" style="font-family:${FF(L.display)}" font-weight="${FONTS[L.display].w}" font-size="150" fill="${L.acc}">${k + 1}</text>`;
        lines.forEach((Ln, li) => { s += `<text x="${M + 140}" y="${y + 70 + li * fs * 1.1}" style="font-family:${FF(L.body)}" font-weight="${FONTS[L.body].w}" font-size="${fs}" fill="${L.ink}">${esc(Ln.ws.map((w) => w.t).join(" "))}</text>`; });
        s += `</g>`;
      });
      return s;
    },
    // before/after wipe: two labelled states, a moving divider
    wipe(st, i, tm, local, md, p) {
      const A = String(p.before || ""), B = String(p.after || ""), k = ease((local - Math.min(1.4, tm.dur * 0.4)) / 0.5), x = W * (1 - k);
      let s = md ? media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z }) : "";
      s += `<rect width="${x}" height="${H}" fill="${L.bg}" opacity="${md ? 0.86 : 1}"/><rect x="${x}" width="${W - x}" height="${H}" fill="${L.acc}" opacity="${md ? 0.9 : 1}"/><rect x="${x - 6}" width="12" height="${H}" fill="#fff"/>`;
      const lab = (t, fill, op) => { const { fs, lines } = fit(words(t).map((w, j) => ({ t: T(w), j })), L.display, 150, 84, 2); return lines.map((Ln, li) => `<text x="${CX}" y="${0.4 * H + li * fs * 1.05}" text-anchor="middle" style="font-family:${FF(L.display)}" font-weight="${FONTS[L.display].w}" font-size="${fs}" fill="${fill}" opacity="${op}">${esc(Ln.ws.map((w) => w.t).join(" "))}</text>`).join(""); };
      s += `<g opacity="${1 - k}">${lab(A, L.ink, 1)}</g><g opacity="${k}">${lab(B, onColour(L.acc), 1)}</g>`;
      if (p.myth) { const tag = k < 0.5 ? "MITOS" : "FAKTA", col = k < 0.5 ? "#DC2626" : "#16A34A"; s += `<g transform="translate(${CX} ${0.25 * H}) rotate(-6)"><rect x="-190" y="-70" width="380" height="140" rx="16" fill="${col}"/><text y="44" text-anchor="middle" style="font-family:${FF("Anton")}" font-size="110" fill="#fff" letter-spacing="6">${tag}</text></g>`; }
      return s;
    },
    // ranking: giant rank number, the item name as the only text
    rank(st, i, tm, local, md, p) {
      let s = md ? media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z }) + `<rect width="${W}" height="${H}" fill="${L.bg}" opacity=".55"/>` : `<rect width="${W}" height="${H}" fill="${L.bg}"/>` + shapes(i, local, L.bg);
      const a = ease(local / 0.2), fs = 520, cy = 0.36 * H;
      s += `<text x="${CX}" y="${cy + fs * 0.35}" text-anchor="middle" style="font-family:${FF(L.display)}" font-weight="${FONTS[L.display].w}" font-size="${fs}" fill="${L.acc}" opacity="${a}" paint-order="stroke" stroke="#000" stroke-width="18" transform="translate(${CX} ${cy}) scale(${1.4 - 0.4 * a}) translate(${-CX} ${-cy})">#${esc(p.n)}</text>`;
      return s + caption({ ...st, caption: p.text || st.caption, hl: p.text ? "" : st.hl }, tm, local, capY() + 60);
    },
    // data: comparison bars counting up (labels + values are the text layer)
    bars(st, i, tm, local, md, p) {
      const items = (p.items || []).slice(0, 3), max = Math.max(...items.map((x) => Number(x.value) || 0), 1);
      let s = `<rect width="${W}" height="${H}" fill="${L.bg}"/>${L.grain ? `<rect width="${W}" height="${H}" filter="url(#v2grain)" opacity=".15"/>` : ""}`;
      const gap = 360, y0 = cl(0.42 * H - (items.length * gap) / 2, TOP + 120, BOT - items.length * gap);
      items.forEach((it, k) => {
        const a = ease((local - 0.15 - k * 0.35) / 0.7), v = Number(it.value) || 0, w = (SW - M - 40) * (v / max) * a, y = y0 + k * gap;
        const col = k === items.length - 1 || it.hot ? L.acc : L.ink;
        s += `<text x="${M}" y="${y + 72}" style="font-family:${FF(L.capFont)}" font-weight="900" font-size="80" fill="${L.ink}">${esc(String(it.label).slice(0, 16).toUpperCase())}</text>`;
        s += `<rect x="${M}" y="${y + 100}" width="${Math.max(8, w)}" height="160" rx="18" fill="${col}" opacity="${col === L.ink ? 0.55 : 1}"/>`;
        const val = (v * a >= 100 ? Math.round(v * a).toLocaleString("id-ID") : (v * a).toFixed(v % 1 ? 1 : 0)) + (it.unit ? " " + it.unit : "");
        const tw = mw(val, 110, L.display), inside = w > tw + 60;
        s += `<text x="${inside ? M + w - 28 : M + w + 24}" y="${y + 220}" text-anchor="${inside ? "end" : "start"}" style="font-family:${FF(L.display)}" font-weight="${FONTS[L.display].w}" font-size="110" fill="${inside ? onColour(col) : L.ink}">${esc(val)}</text>`;
      });
      return s;
    },
    // quiz: question, 3-second timer bar, then a red/green stamp
    quiz(st, i, tm, local, md, p) {
      let s = md ? media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z }) + `<rect width="${W}" height="${H}" fill="${L.bg}" opacity=".7"/>` : `<rect width="${W}" height="${H}" fill="${L.bg}"/>` + shapes(i, local, L.bg);
      const T0 = Math.min(3, Math.max(1.2, tm.dur - 1.2)), k = cl(local / T0, 0, 1);
      if (local < T0) {
        s += `<rect x="${M}" y="${0.7 * H}" width="${SW - M}" height="26" rx="13" fill="#fff" opacity=".25"/><rect x="${M}" y="${0.7 * H}" width="${(SW - M) * (1 - k)}" height="26" rx="13" fill="${L.acc}"/>`;
        return s + caption({ ...st, caption: p.q || st.caption }, tm, local, 0.5 * H);
      }
      const ok = p.answer !== false, a = ease((local - T0) / 0.15), col = ok ? "#16A34A" : "#DC2626", txt = p.stamp || (ok ? "FAKTA" : "HOAKS");
      const cy = 0.45 * H;
      s += `<g transform="translate(${CX} ${cy}) rotate(-8) scale(${1.6 - 0.6 * a})" opacity="${a}"><rect x="-330" y="-120" width="660" height="240" rx="24" fill="none" stroke="${col}" stroke-width="22"/><text y="62" text-anchor="middle" style="font-family:${FF("Anton")}" font-size="180" fill="${col}" letter-spacing="8">${esc(txt)}</text></g>`;
      return s;
    },
    // quote: big quote mark + caption in the display face
    quote(st, i, tm, local, md, p) {
      let s = md ? media(md, i, local, tm.dur, 0, 0, W, H, { zoom: p.z }) + `<rect width="${W}" height="${H}" fill="${L.bg}" opacity=".82"/>` : `<rect width="${W}" height="${H}" fill="${L.bg}"/>`;
      s += `<text x="${M}" y="${0.3 * H}" style="font-family:${FF("DM Serif Display")}" font-size="420" fill="${L.acc}" opacity="${ease(local / inDur())}">“</text>`;
      return s + caption(st, tm, local, 0.44 * H, { ink: L.ink, onMedia: false, font: p.serif ? "DM Serif Display" : L.display, max: 120 });
    },
  };
  // background treatment for colour areas: vector shapes | paper/grain texture | plain
  function ground(i, local, bg) {
    let s = `<rect width="${W}" height="${H}" fill="${bg}"/>`;
    if (L.background === "texture" || L.grain) s += `<rect width="${W}" height="${H}" fill="url(#v2vig)"/><rect width="${W}" height="${H}" filter="url(#v2grain)" opacity=".16"/>`;
    return s;
  }
  // flat vector shapes (Kurzgesagt-lite): 2-3 shapes in the palette that grow and drift
  function shapes(i, local, bg) {
    const r = rng(L.seed + i * 17), out = [];
    for (let k = 0; k < 3; k++) {
      const x = r() * W, y = 0.1 * H + r() * 0.8 * H, R0 = 120 + r() * 260, g = ease((local - k * 0.12) / 0.6), col = k === 0 ? L.acc : L.ink, kind = Math.floor(r() * 3);
      const dx = Math.sin(local * 0.9 + k) * 20, op = k === 0 ? 0.22 : 0.08;
      if (kind === 0) out.push(`<circle cx="${x + dx}" cy="${y}" r="${R0 * g}" fill="${col}" opacity="${op}"/>`);
      else if (kind === 1) out.push(`<rect x="${x - R0 * g / 2 + dx}" y="${y - R0 * g / 2}" width="${R0 * g}" height="${R0 * g}" rx="${R0 * 0.18}" fill="${col}" opacity="${op}" transform="rotate(${15 + local * 8} ${x} ${y})"/>`);
      else out.push(`<path d="M${x + dx} ${y - R0 * g} L${x + dx + R0 * g} ${y + R0 * g * 0.7} L${x + dx - R0 * g} ${y + R0 * g * 0.7}Z" fill="${col}" opacity="${op}"/>`);
    }
    void bg; return out.join("");
  }
  const dt = (c, ch) => ((parseInt(c.slice(1), 16) >> (16 - 8 * ch)) & 255) / 255;

  // which composition a step uses (explicit comp, else inferred), never the same twice in a row
  function compOf(i) {
    if (!R) R = [];
    if (R[i]) return R[i];
    const st = SPEC.steps[i], md = mediaNear(i), prev = i ? compOf(i - 1).type : "";
    const c = st.comp && typeof st.comp === "object" ? { ...st.comp } : typeof st.comp === "string" ? { type: st.comp } : {};
    let num = st.number && st.number.value ? st.number : st.big && st.big.text && String(st.big.text).length <= 9 ? { value: st.big.text, label: st.big.sub } : null;
    if (num && !/\d/.test(String(num.value))) num = null; // a word is not a number beat
    if (c.type === "quote") c.type = "type";
    if (!C[c.type]) {
      if (st.rank != null) Object.assign(c, { type: "rank", n: st.rank, text: st.rankText });
      else if (st.quiz) Object.assign(c, { type: "quiz", ...st.quiz });
      else if (st.bars && st.bars.length >= 2) Object.assign(c, { type: "bars", items: st.bars });
      else if (st.myth) Object.assign(c, { type: "wipe", before: st.myth.myth, after: st.myth.fact, myth: true });
      else if (num) Object.assign(c, { type: "number", value: num.value, label: num.label });
      else if (st.compare && (st.compare.items || []).length >= 2 && L.format === "data") Object.assign(c, { type: "bars", items: st.compare.items });
      else if (st.compare && (st.compare.items || []).length >= 2) Object.assign(c, { type: "wipe", before: `${st.compare.items[0].label} ${st.compare.items[0].value ?? ""} ${st.compare.items[0].unit ?? ""}`.trim(), after: `${st.compare.items[1].label} ${st.compare.items[1].value ?? ""} ${st.compare.items[1].unit ?? ""}`.trim() });
      else if (st.uicard || st.flow || st.iceberg || st.notebook) { const src = st.uicard ? st.uicard.rows.map((r) => r.title) : st.flow ? st.flow.steps.map((r) => r.text) : st.notebook ? st.notebook.rows.map((r) => `${r.task} ${r.value}`) : st.iceberg.below; Object.assign(c, { type: "list", items: src }); }
      else if (md) { const r = rng(L.seed + i * 101); const pool = L.layouts && L.layouts.length ? L.layouts : L.background === "vector" ? ["pip", "split"] : L.background === "duotone" ? ["duo", "closeup", "pip"] : L.background === "texture" ? ["pip", "split", "closeup"] : POOLS[L.format][L.layout % POOLS[L.format].length]; const opts = pool.filter((x) => x !== prev); c.type = i === 0 ? pool[0] : opts[Math.floor(r() * opts.length)] || pool[0]; }
      else c.type = "type";
    }
    if (c.type === "number" && !c.value && num) Object.assign(c, { value: num.value, label: num.label });
    if (c.type === "number" && !c.value) c.type = "type";
    if (c.type === "list" && !(c.items || []).length) c.type = md ? "full" : "type";
    if (c.type === "wipe" && !(c.before && c.after)) c.type = md ? "full" : "type";
    if (MEDIA_COMPS.includes(c.type) && !md) c.type = "type"; // fallback ladder end: colour typography
    if (c.type === prev && c.type !== "full") { if (md) { const alt = MEDIA_COMPS.filter((x) => x !== prev); c.type = alt[i % alt.length]; } }
    // Owner review: image-led only. No split/pip/duotone cards, no flat data cards; the one
    // number of a data beat goes over the full-bleed image; plain colour only with no media at all.
    const numOf = () => { if (num) return num; const it = (c.items || []).map((x) => (typeof x === "object" ? x : { label: x })).find((x) => /\d/.test(String(x.value ?? x.label ?? ""))); return it ? { value: String(it.value ?? String(it.label).match(/[\d.,]+%?/)[0]) + (it.unit && String(it.unit).length <= 2 ? it.unit : "") } : null; };
    if (["list", "bars", "wipe", "rank", "quiz"].includes(c.type)) { const nn = c.type === "rank" ? { value: "#" + c.n } : numOf(); if (nn) Object.assign(c, { type: "number", value: nn.value }); else c.type = "full"; }
    if (["split", "pip", "duo", "quote"].includes(c.type)) c.type = rng(L.seed + i * 29)() < 0.6 ? "full" : "closeup";
    if (!md) c.type = c.type === "number" ? "number" : "type";
    if (c.type === prev && c.type === "closeup") c.type = "full";
    return (R[i] = c);
  }

  function pattern(t) { // pattern break every 5-6 s: zoom punch, alternating with a short freeze
    const P = L.breakEvery, n = Math.floor(t / P), u = t - n * P;
    if (n < 1 || u > 0.45) return { z: 1, freeze: undefined };
    return n % 2 ? { z: 1 + 0.1 * Math.sin(Math.PI * u / 0.45), freeze: undefined } : { z: 1.04, freeze: n * P };
  }

  function sceneSvg(i, local, t, noCap) {
    if (noCap) { const keep = caption; caption = () => ""; try { return sceneSvg(i, local, t, false); } finally { caption = keep; } }
    const st = SPEC.steps[i], tm = TL.steps[i], md = mediaNear(i), c = compOf(i), pt = pattern(t);
    const p = { ...c, z: pt.z, freeze: pt.freeze !== undefined ? cl(pt.freeze - tm.start, 0, tm.dur) : undefined };
    // number / list / bars / wipe hold at most ~2.2 s, then the step continues as a media or type beat
    // (visual change every 1.5-3 s); the caption carries the rest of the sentence
    const HOLD = { number: 1.8, wipe: 2.6, bars: 2.6, list: 2.8, rank: 2.2 };
    if (HOLD[c.type] && local > Math.max(HOLD[c.type], (tm.speech || tm.dur) * 0.6) && tm.dur - local > 0.6) {
      const alt = md ? (md.borrowed ? "duo" : "full") : "type";
      return C[alt](st, i, tm, local, md, p);
    }
    return C[c.type](st, i, tm, local, md, p);
  }

  function newsChrome(i, t) {
    let h = null, src = "";
    for (let k = 0; k <= i; k++) { const st = SPEC.steps[k]; if (st.headline && st.headline.text) h = st.headline; if (st.source) src = st.source; }
    if (!src) for (const st of SPEC.steps) if (st.source) { src = st.source; break; }
    // news recap chrome (small, one line): tag + date stamp + source; no headline bar (one text layer)
    const y0 = TOP + 6, a = Math.min(1, t / 0.25), tag = L.seed % 2 ? "UPDATE" : "BERITA", tagC = contrast(L.acc, "#000") > 3 ? "#E11D2E" : L.acc;
    const d = new Date(SPEC.date || Date.now()), date = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
    const tw = mw(tag, 52, "Anton") + 40;
    let s = `<g opacity="${a}"><rect x="${M}" y="${y0}" width="${tw}" height="74" fill="${tagC}"/><text x="${M + tw / 2}" y="${y0 + 56}" text-anchor="middle" style="font-family:${FF("Anton")}" font-size="52" fill="#fff" letter-spacing="4">${tag}</text>`
      + `<rect x="${M + tw}" y="${y0}" width="${mw(date, 34, "Inter") + 36}" height="74" fill="#0b0b0f" fill-opacity=".8"/><text x="${M + tw + 18}" y="${y0 + 50}" style="font-family:${FF("Inter")}" font-weight="800" font-size="34" fill="#fff">${date}</text></g>`;
    if (src) { const t2 = "SUMBER: " + String(src).toUpperCase(); s += `<g opacity="${a}"><rect x="${M}" y="${y0 + 84}" width="${mw(t2, 30, "Inter") + 32}" height="50" fill="#000" fill-opacity=".7"/><text x="${M + 16}" y="${y0 + 120}" style="font-family:${FF("Inter")}" font-weight="800" font-size="30" fill="#fff">${esc(t2)}</text></g>`; }
    void h;
    return s;
  }
  function presenterCircle(st, local) { // news presenter beat: bottom-left, clear of the right action column
    const k = { neutral: 0, senang: 2, kaget: 5, kepo: 4, mikir: 12 }[st.face] ?? 0, r = 110, cx = M + r, cy = 0.79 * H, a = Math.min(1, local / 0.2);
    return `<defs><clipPath id="v2pc"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs><g opacity="${a}"><circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1f2937"/><image href="presenter/c${k}.png" x="${cx - r}" y="${cy - r * 0.95}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMin slice" clip-path="url(#v2pc)"/></g>`;
  }

  // transitions between steps (0.2 s into the new step), the look's transition language
  function transition(i, local, svgNow) {
    const d = 0.22; if (i === 0 || local >= d || L.trans === "cut") return svgNow;
    const k = local / d, e = 1 - Math.pow(1 - k, 3);
    if (L.trans === "flash") return svgNow + `<rect width="${W}" height="${H}" fill="#fff" opacity="${(1 - k) * 0.85}"/>`;
    if (L.trans === "zoom") return `<g transform="translate(${W / 2} ${H / 2}) scale(${1.25 - 0.25 * e}) translate(${-W / 2} ${-H / 2})">${svgNow}</g>`;
    if (L.trans === "slide") return `<g transform="translate(0 ${(1 - e) * H * 0.35})">${svgNow}</g><rect y="${-H + (1 - e) * H * 0.35 + H * 0.0}" width="${W}" height="${H * 0}" />`;
    // whip: horizontal motion blur slide
    return `<g filter="url(#v2whip)" transform="translate(${(1 - e) * W * 0.6} 0)">${svgNow}</g>`;
  }

  window.renderV2 = function (t) {
    if (!L) L = lookOf(SPEC);
    const steps = TL.steps; let i = 0;
    while (i < steps.length - 1 && t >= steps[i + 1].start) i++;
    const st = SPEC.steps[i], local = t - steps[i].start;
    CLIP = 0;
    const defs = `<defs><linearGradient id="v2band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>`
      + `<radialGradient id="v2scrim"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".6" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><filter id="v2sh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#000" flood-opacity=".8"/></filter>`
      + `<radialGradient id="v2vig" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient><filter id="v2whip" x="-10%" y="0" width="120%" height="100%"><feGaussianBlur stdDeviation="40 0"/></filter>`
      + `<filter id="v2grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${Math.floor(t * 12)}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .9 0"/></filter></defs>`;
    let src = ""; if (L.news) for (const x of SPEC.steps) if (x.source) { src = x.source; break; }
    const showSrc = src && i === Math.min(1, steps.length - 1) && local < 2;
    let s = `<rect width="${W}" height="${H}" fill="${L.bg}"/>` + transition(i, local, sceneSvg(i, local, t, showSrc));
    // one text element at a time: the source line replaces the caption for those 2 s
    if (showSrc) s += `<text x="${M}" y="${BOT}" style="font-family:${FF("Inter")}" font-weight="700" font-size="${Math.round(0.022 * H)}" fill="#d4d4d8" opacity=".85" filter="url(#v2sh)">Sumber: ${esc(src)}</text>`;
    void newsChrome; void presenterCircle;
    const el = document.getElementById("v"); el.setAttribute("class", "v2"); el.innerHTML = defs + s;
  };
  window.v2Fonts = function (spec) {
    const lk = lookOf(spec);
    return Promise.all([lk.display, lk.body, "Anton", "Archivo Black", "Inter", "DM Serif Display"].map((f) => document.fonts.load(`${FONTS[f].w} 100px '${f}'`).catch(() => null)));
  };
  window.v2Look = () => (L || (L = lookOf(SPEC)));
  window.v2Comps = () => { if (!L) L = lookOf(SPEC); return SPEC.steps.map((_, i) => compOf(i).type); };
})();
