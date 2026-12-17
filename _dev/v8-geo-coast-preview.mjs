// 海岸线速览（不依赖 DEM，管线跑完前先用来划省界）
import fs from "node:fs";
import path from "node:path";
const SRC = path.resolve("_dev/geo_src");
const countries = JSON.parse(fs.readFileSync(path.join(SRC, "ne_50m_admin_0_countries.geojson"), "utf8"));
const idn = countries.features.find(f => f.properties.ADM0_A3 === "IDN");
const allPolys = idn.geometry.type === "Polygon" ? [idn.geometry.coordinates] : idn.geometry.coordinates;
const BOX = { lon0: 118.4, lon1: 126.6, lat0: -6.3, lat1: 2.3 };
function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
let picked = allPolys.filter(poly => {
  const r = poly[0]; let cx = 0, cy = 0; for (const q of r) { cx += q[0]; cy += q[1]; } cx /= r.length; cy /= r.length;
  return cx >= BOX.lon0 && cx <= BOX.lon1 && cy >= BOX.lat0 && cy <= BOX.lat1 && ringArea(r) * 12300 > 55;
});
picked.sort((a, b) => ringArea(b[0]) - ringArea(a[0]));
let minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
for (const poly of picked) for (const q of poly[0]) { if (q[0] < minLon) minLon = q[0]; if (q[0] > maxLon) maxLon = q[0]; if (q[1] < minLat) minLat = q[1]; if (q[1] > maxLat) maxLat = q[1]; }
const PAD = 30, W = 960, cosL = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
const s = (W - 2 * PAD) / ((maxLon - minLon) * cosL);
const H = Math.round((maxLat - minLat) * s + 2 * PAD);
const X = lon => (lon - minLon) * cosL * s + PAD, Y = lat => (maxLat - lat) * s + PAD;
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = 0, mi = -1; const ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const polys = picked.map(poly => {
  let pts = poly[0].map(q => [X(q[0]), Y(q[1])]);
  if (pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  pts = dp(pts, 1.1);
  return pts.map(q => [+q[0].toFixed(1), +q[1].toFixed(1)]);
});
console.log("W,H", W, H, "proj", JSON.stringify({ lon0: minLon, lat1: maxLat, s: +s.toFixed(4), cosL: +cosL.toFixed(5) }));
// 每座岛的中心与范围，便于命名/定位
polys.forEach((p, i) => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length; console.log("island", i, "pts", p.length, "c", cx.toFixed(0), cy.toFixed(0), "bbox", Math.min(...xs).toFixed(0), Math.min(...ys).toFixed(0), Math.max(...xs).toFixed(0), Math.max(...ys).toFixed(0)); });
// 经纬网：每 1° 的格线，标出经纬
let grid = "";
for (let lon = Math.ceil(minLon); lon <= maxLon; lon++) { const x = X(lon); grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="rgba(160,40,40,.3)" stroke-width=".7"/><text x="${x + 2}" y="14" font-size="11" fill="#a02828">${lon}E</text>`; }
for (let lat = Math.ceil(minLat); lat <= maxLat; lat++) { const y = Y(lat); grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="rgba(160,40,40,.3)" stroke-width=".7"/><text x="3" y="${y - 3}" font-size="11" fill="#a02828">${lat}</text>`; }
for (let gx = 0; gx <= W; gx += 100) grid += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="rgba(40,60,120,.18)" stroke-width=".5"/><text x="${gx + 2}" y="${H - 6}" font-size="10" fill="#28407a">x${gx}</text>`;
for (let gy = 0; gy <= H; gy += 100) grid += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="rgba(40,60,120,.18)" stroke-width=".5"/><text x="${W - 34}" y="${gy - 3}" font-size="10" fill="#28407a">y${gy}</text>`;
const pathOf = pts => "M" + pts.map(p => p[0] + "," + p[1]).join("L") + "Z";
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#ddd">
<svg viewBox="0 0 ${W} ${H}" style="width:1250px;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">
<rect width="${W}" height="${H}" fill="#cfdcd8"/>
${polys.map(p => `<path d="${pathOf(p)}" fill="#e7dcc2" stroke="#26384c" stroke-width="1.5"/>`).join("")}
${grid}
</svg></body>`;
fs.writeFileSync(path.join(SRC, "preview-coast.html"), html);
