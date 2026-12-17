// 候选陆块扫描：从 Natural Earth 50m 国界里找适合当架空国家自然底图的岛国/陆块
const fs = require("fs");
const gj = JSON.parse(fs.readFileSync("_dev/geo_src/ne_50m_admin_0_countries.geojson", "utf8"));
function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
const rows = [];
for (const f of gj.features) {
  const p = f.properties, g = f.geometry;
  if (!g) continue;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  let best = 0, bestR = null;
  for (const poly of polys) { const a = ringArea(poly[0]); if (a > best) { best = a; bestR = poly[0]; } }
  const xs = bestR.map(q => q[0]), ys = bestR.map(q => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = (x1 - x0) * Math.cos((y0 + y1) / 2 * Math.PI / 180), h = y1 - y0;
  rows.push({ n: p.NAME, iso: p.ADM0_A3, area: Math.round(p.AREA || 0), km2: Math.round(best * 12300), polys: polys.length, pts: bestR.length, ar: +(w / h).toFixed(2), bbox: [x0, y0, x1, y1].map(v => +v.toFixed(2)) });
}
rows.sort((a, b) => b.km2 - a.km2);
console.log(rows.filter(r => r.km2 > 20000 && r.km2 < 900000).slice(0, 80).map(r => `${r.n}|${r.iso}|km2~${r.km2}|polys ${r.polys}|pts ${r.pts}|ar ${r.ar}|bbox ${r.bbox.join(",")}`).join("\n"));
