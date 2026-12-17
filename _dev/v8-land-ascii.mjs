// 把投影后的陆地栅格化成 ASCII 图（每格 10px），方便手画省界时量坐标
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
let minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
for (const poly of picked) for (const q of poly[0]) { if (q[0] < minLon) minLon = q[0]; if (q[0] > maxLon) maxLon = q[0]; if (q[1] < minLat) minLat = q[1]; if (q[1] > maxLat) maxLat = q[1]; }
const PAD = 30, W = 960, cosL = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
const s = (W - 2 * PAD) / ((maxLon - minLon) * cosL);
const H = Math.round((maxLat - minLat) * s + 2 * PAD);
const X = lon => (lon - minLon) * cosL * s + PAD, Y = lat => (maxLat - lat) * s + PAD;
const rings = picked.map(poly => poly[0].map(q => [X(q[0]), Y(q[1])]));
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; }
const CELL = 10, cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
let hdr = "    "; for (let c = 0; c < cols; c++) hdr += (c % 5 === 0) ? String((c * CELL / 10) % 100).padStart(1, " ").slice(-1) : " ";
// 每格横向 2 字符显示；列标每 50px 打一个数字
let colLbl = "     "; for (let c = 0; c < cols; c++) { colLbl += (c * CELL) % 50 === 0 ? String(Math.floor(c * CELL / 50)).padEnd(5, " ") : "  "; }
console.log(colLbl);
let idx = 0;
for (let r = 0; r < rows; r++) {
  let line = String(r * CELL).padStart(4, " ") + " ";
  for (let c = 0; c < cols; c++) {
    const x = c * CELL + 5, y = r * CELL + 5;
    let land = -1; for (let k = 0; k < rings.length; k++) if (inRing(x, y, rings[k])) { land = k; break; }
    line += land < 0 ? " ." : (land === 0 ? " #" : " o");
  }
  console.log(line);
}
// 同时输出每岛索引与中心
rings.forEach((r, i) => { const xs = r.map(q => q[0]), ys = r.map(q => q[1]); console.log("ring", i, "area", Math.round(ringArea(r) * 12300), "cc", (xs.reduce((a, b) => a + b) / xs.length).toFixed(0), (ys.reduce((a, b) => a + b) / ys.length).toFixed(0)); });
