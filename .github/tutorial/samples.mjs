// Neutral sample files for tutorial recordings, generated at run time (nothing is stored in the repo).
// Kinds: product (an object on a busy table), portrait (an illustrated person), document (a paper page on a desk),
// scene (a landscape, big enough to be worth compressing), pdf (plain numbered pages).
import fs from "node:fs";
import path from "node:path";

// Drawn inside the browser page so no image library is needed.
const DRAW = `(async ({ kind, w, h, seed, index, total }) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const noise = (amount) => { const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * amount; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0); };
  const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };

  if (kind === "product") {
    // a wooden table with a few leaves, and a ceramic mug in the middle
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#c89a6a"); bg.addColorStop(1, "#8d5f3a"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(60,30,10,.18)"; g.lineWidth = 3;
    for (let i = 0; i < 46; i++) { const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 30 - 15, w * .6, y + rnd() * 30 - 15, w, y + rnd() * 20 - 10); g.stroke(); }
    for (const [x, y, r, a] of [[.14, .2, .2, -.5], [.88, .82, .24, 2.4], [.82, .14, .16, 1.2]]) {
      g.save(); g.translate(w * x, h * y); g.rotate(a); g.fillStyle = "#4f8a3c"; g.beginPath(); g.ellipse(0, 0, w * r, w * r * .38, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#2f5f26"; g.lineWidth = 6; g.beginPath(); g.moveTo(-w * r, 0); g.lineTo(w * r, 0); g.stroke(); g.restore();
    }
    const cx = w * .5, top = h * .3, bw = w * .3, bh = h * .38;
    g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(cx + 24, top + bh + 6, bw * .64, bh * .08, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#f2f2f2"; g.lineWidth = bw * .13; g.beginPath(); g.ellipse(cx + bw * .95, top + bh * .5, bw * .3, bh * .22, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
    const body = g.createLinearGradient(cx - bw, 0, cx + bw, 0); body.addColorStop(0, "#0f8f86"); body.addColorStop(.35, "#34c6bb"); body.addColorStop(1, "#0b6e68");
    g.fillStyle = body; g.beginPath(); g.moveTo(cx - bw, top); g.lineTo(cx + bw, top); g.lineTo(cx + bw * .86, top + bh); g.quadraticCurveTo(cx, top + bh + 38, cx - bw * .86, top + bh); g.closePath(); g.fill();
    g.fillStyle = "#f7f7f7"; g.beginPath(); g.ellipse(cx, top, bw, bh * .07, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#2b1b12"; g.beginPath(); g.ellipse(cx, top + 4, bw * .86, bh * .052, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,.9)"; rr(cx - bw * .42, top + bh * .38, bw * .84, bh * .2, 14); g.fill();
    g.fillStyle = "#0f8f86"; g.font = "bold " + Math.round(bh * .1) + "px sans-serif"; g.textAlign = "center"; g.fillText("COFFEE", cx, top + bh * .52);
    noise(14);
  } else if (kind === "portrait") {
    // a flat illustrated person in front of a plain wall (no real face)
    g.fillStyle = "#cfd8e3"; g.fillRect(0, 0, w, h);
    const cx = w / 2, skin = "#e0ac82";
    g.fillStyle = "#2f3e5c"; g.beginPath(); g.moveTo(cx - w * .46, h); g.quadraticCurveTo(cx - w * .44, h * .66, cx - w * .13, h * .62); g.lineTo(cx + w * .13, h * .62); g.quadraticCurveTo(cx + w * .44, h * .66, cx + w * .46, h); g.closePath(); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(cx - w * .13, h * .62); g.lineTo(cx, h * .76); g.lineTo(cx + w * .13, h * .62); g.closePath(); g.fill();
    g.fillStyle = skin; rr(cx - w * .06, h * .5, w * .12, h * .14, 20); g.fill();
    g.fillStyle = "#2a1a12"; g.beginPath(); g.ellipse(cx, h * .35, w * .205, h * .21, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, h * .385, w * .185, h * .205, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#2a1a12"; g.beginPath(); g.ellipse(cx, h * .26, w * .19, h * .09, 0, Math.PI, 0); g.fill();
    g.fillStyle = skin; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(cx + sx * w * .19, h * .39, w * .03, h * .04, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#1c1c1c"; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(cx + sx * w * .07, h * .37, w * .016, h * .012, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "#8a4b3a"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.arc(cx, h * .42, w * .06, .15 * Math.PI, .85 * Math.PI); g.stroke();
    noise(10);
  } else if (kind === "document") {
    // a printed page on a dark desk, slightly turned, as if photographed from above
    const desk = g.createLinearGradient(0, 0, w, h); desk.addColorStop(0, "#2b2f36"); desk.addColorStop(1, "#14161a"); g.fillStyle = desk; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate((index % 2 ? -1 : 1) * 0.07);
    const pw = w * .66, ph = h * .8;
    g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 40; g.shadowOffsetY = 18; g.fillStyle = "#fbfbf6"; g.fillRect(-pw / 2, -ph / 2, pw, ph); g.shadowColor = "transparent";
    g.fillStyle = "#1f2a44"; g.font = "bold " + Math.round(pw * .075) + "px sans-serif"; g.textAlign = "left"; g.fillText("Dokumen Contoh " + (index + 1), -pw / 2 + pw * .08, -ph / 2 + ph * .11);
    g.fillStyle = "#c9ccd3";
    for (let i = 0; i < 18; i++) { const y = -ph / 2 + ph * (.19 + i * .043); const ww = pw * (i % 6 === 5 ? .4 : .84 - rnd() * .12); g.fillRect(-pw / 2 + pw * .08, y, ww, ph * .014); }
    g.fillStyle = "#1f2a44"; g.fillRect(-pw / 2 + pw * .08, ph / 2 - ph * .14, pw * .22, ph * .04);
    g.restore();
    noise(12);
  } else {
    // scene: sky, sun, hills, with film grain so the file is big
    const sky = g.createLinearGradient(0, 0, 0, h * .7); sky.addColorStop(0, "#2d6fd6"); sky.addColorStop(1, "#ffd9a0"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff3c4"; g.beginPath(); g.arc(w * .72, h * .3, h * .09, 0, Math.PI * 2); g.fill();
    for (const [col, base, amp] of [["#5b7fa8", .62, .1], ["#3f7a4d", .72, .12], ["#2c5a38", .84, .1]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) g.lineTo(x, h * base + Math.sin(x / w * 7 + base * 9) * h * amp * .5 + Math.sin(x / w * 19 + base) * h * amp * .2);
      g.lineTo(w, h); g.closePath(); g.fill();
    }
    noise(60);
  }
  return c.toDataURL("image/jpeg", 0.93).split(",")[1];
})`;

// Minimal multi-page PDF (Helvetica text only), written by hand: no dependency.
export function makePdf(pages = 5) {
  const objs = [];
  const add = (s) => { objs.push(s); return objs.length; };
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(""); // pages, filled below
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const kids = [];
  for (let i = 1; i <= pages; i++) {
    const lines = [`BT /F1 26 Tf 72 740 Td (Dokumen Contoh - Bagian ${i}) Tj ET`];
    for (let l = 0; l < 22; l++) lines.push(`BT /F1 12 Tf 72 ${700 - l * 24} Td (Ini baris teks ke-${l + 1} pada halaman ${i}. Isi hanya contoh untuk demonstrasi.) Tj ET`);
    const body = lines.join("\n");
    const content = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${content} 0 R /Resources << /Font << /F1 ${font} 0 R >> >> >>`));
  }
  objs[1] = `<< /Type /Pages /Count ${pages} /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] >>`;
  let out = "%PDF-1.4\n";
  const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** Writes the sample files of a recipe into `dir` and returns {name: [paths]}. `page` is any open browser page. */
export async function makeSamples(page, specs, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const out = {};
  for (const [name, spec] of Object.entries(specs || {})) {
    const kind = spec.kind || "scene";
    const count = Math.max(1, Math.min(6, spec.count || 1));
    const paths = [];
    if (kind === "pdf") {
      const p = path.join(dir, `${spec.file || name}.pdf`);
      fs.writeFileSync(p, makePdf(spec.pages || 5));
      paths.push(p);
    } else {
      const [w, h] = kind === "scene" ? [spec.w || 3000, spec.h || 2250] : kind === "document" ? [1500, 2000] : [1200, 1200];
      for (let i = 0; i < count; i++) {
        const b64 = await page.evaluate(`${DRAW}(${JSON.stringify({ kind, w, h, seed: 7 + i * 31, index: i, total: count })})`);
        const p = path.join(dir, `${spec.file || name}${count > 1 ? `-${i + 1}` : ""}.jpg`);
        fs.writeFileSync(p, Buffer.from(b64, "base64"));
        paths.push(p);
      }
    }
    out[name] = paths;
  }
  return out;
}
