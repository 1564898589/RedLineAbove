// 省界体检 + 预览：读取 src/data/geo_base.js 与 _dev/geo_src/provinces.json
// 输出 _dev/geo_src/preview-prov.html，并打印陆地未覆盖/重叠格数
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
const ROOT = path.resolve(".");
const SRC = path.join(ROOT, "_dev/geo_src");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "src/data/geo_base.js"), "utf8"), ctx);
const G = ctx.GEO_BASE;
const P = JSON.parse(fs.readFileSync(path.join(SRC, "provinces.json"), "utf8")).provinces;
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; }
function provAt(x, y) { const hit = []; for (const p of P) for (const poly of p.polys) if (inRing(x, y, poly)) { hit.push(p.k); break; } return hit; }
// 体检：5px 步长
let unc = 0, ov = 0, tot = 0; const uncPts = [], ovPts = [];
const cov = {};
for (let y = 2; y < G.H; y += 5) for (let x = 2; x < G.W; x += 5) {
  let land = false; for (const r of G.polys) if (inRing(x, y, r)) { land = true; break; }
  if (!land) continue; tot++;
  const h = provAt(x, y);
  if (h.length === 0) { unc++; if (uncPts.length < 40) uncPts.push(x + "," + y); }
  else if (h.length > 1) { ov++; if (ovPts.length < 40) ovPts.push(x + "," + y + ":" + h.join("+")); }
  else cov[h[0]] = (cov[h[0]] || 0) + 1;
}
console.log("land cells", tot, "uncovered", unc, "overlap", ov);
if (uncPts.length) console.log(" uncovered sample:", uncPts.join(" "));
if (ovPts.length) console.log(" overlap sample:", ovPts.join(" "));
console.log(" share:", P.map(p => p.k + " " + (100 * (cov[p.k] || 0) / tot).toFixed(1) + "%").join("  "));
// 预览
const pathOf = pts => "M" + pts.map(p => p[0] + "," + p[1]).join("L") + "Z";
const COLORS = ["#b9c7a8", "#a7c4c9", "#c9b9d6", "#d6c39a", "#a3b8d0", "#e0a878", "#b7cfa0", "#c8a8a0", "#9fc0a8", "#cfc59a"];
let grid = "";
for (let gx = 0; gx <= G.W; gx += 50) grid += `<line x1="${gx}" y1="0" x2="${gx}" y2="${G.H}" stroke="rgba(160,40,40,.22)" stroke-width=".6"/><text x="${gx + 2}" y="12" font-size="10" fill="#a02828">${gx}</text>`;
for (let gy = 0; gy <= G.H; gy += 50) grid += `<line x1="0" y1="${gy}" x2="${G.W}" y2="${gy}" stroke="rgba(160,40,40,.22)" stroke-width=".6"/><text x="2" y="${gy - 2}" font-size="10" fill="#a02828">${gy}</text>`;
const landClip = G.polys.map(p => `<path d="${pathOf(p)}"/>`).join("");
const fills = P.map((p, i) => p.polys.map(poly => `<path d="${pathOf(poly)}" fill="${COLORS[i % COLORS.length]}" fill-opacity=".55"/>`).join("")).join("");
const strokes = P.map(p => p.polys.map(poly => `<path d="${pathOf(poly)}" fill="none" stroke="#5a3a22" stroke-width="1.6" stroke-linejoin="round"/>`).join("")).join("");
const labels = P.map((p, i) => `<g><circle cx="${p.label[0]}" cy="${p.label[1]}" r="4" fill="#8b2e1c"/><text x="${p.label[0] + 8}" y="${p.label[1] + 4}" font-size="16" font-weight="700" fill="#3a2010" stroke="#fff" stroke-width="3" paint-order="stroke">${p.name}·${p.cap}</text></g>`).join("");
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#e8dfc8">
<svg viewBox="0 0 ${G.W} ${G.H}" style="width:1200px;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">
<rect width="${G.W}" height="${G.H}" fill="#c9d6d3"/>
<defs><clipPath id="lc">${landClip}</clipPath></defs>
<g clip-path="url(#lc)">
<image href="${G.hill.png}" x="0" y="0" width="${G.W}" height="${G.H}" preserveAspectRatio="none" opacity=".85"/>
${fills}
${G.lakes.map(l => `<path d="${pathOf(l.pts)}" fill="#9fbcc4" stroke="#6f95a1" stroke-width=".8"/>`).join("")}
${G.rivers.map(r => `<path d="M${r.pts.map(p => p[0] + "," + p[1]).join("L")}" fill="none" stroke="#4f7f96" stroke-width="${r.w}" opacity=".8"/>`).join("")}
</g>
${G.polys.map(p => `<path d="${pathOf(p)}" fill="none" stroke="#26384c" stroke-width="1.6"/>`).join("")}
${strokes}${labels}${grid}
</svg></body>`;
fs.writeFileSync(path.join(SRC, "preview-prov.html"), html);
console.log("preview-prov.html written");
