// V8-1b 省界重划：把虚构 10 省从粗手绘块改为"真实陆地 ∩ 加权幂图"——
// 每省边界沿真实海岸线走，面积仍按原陆域面积目标配平。
// 产出：_dev/geo_src/provinces.json（随后重跑 _dev/v8-geo-build.mjs 重算面积与 geo_base.js）
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const ROOT = path.resolve(".");
const SRC = path.join(ROOT, "_dev/geo_src");
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "src/data/geo_base.js"), "utf8"), ctx);
const base = ctx.GEO_BASE;
const oldProvs = JSON.parse(fs.readFileSync(path.join(SRC, "provinces.json"), "utf8")).provinces;

function ringArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a / 2); }
function centroid(p) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], cr = p[i][0] * q[1] - q[0] * p[i][1]; a += cr; cx += (p[i][0] + q[0]) * cr; cy += (p[i][1] + q[1]) * cr; }
  if (Math.abs(a) < 1e-9) { let sx = 0, sy = 0; p.forEach(q => { sx += q[0]; sy += q[1]; }); return [sx / p.length, sy / p.length]; }
  return [cx / (3 * a), cy / (3 * a)];
}
function inRing(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi)) c = !c;
  }
  return c;
}
function clipHalf(poly, A, B, C) {
  const out = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const P = poly[i], Q = poly[(i + 1) % n];
    const dp = A * P[0] + B * P[1] - C, dq = A * Q[0] + B * Q[1] - C;
    if (dp <= 1e-9) out.push(P);
    if ((dp < -1e-9 && dq > 1e-9) || (dp > 1e-9 && dq < -1e-9)) {
      const t = dp / (dp - dq);
      out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
    }
  }
  return out;
}
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9;
  let t = ((px - ax) * dx + (py - ay) * dy) / L; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function distRing(px, py, p) { let m = 1e9; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; m = Math.min(m, distSeg(px, py, p[i][0], p[i][1], q[0], q[1])); } return m; }
function nearestInside(pt, ring) {
  if (inRing(pt[0], pt[1], ring)) return pt;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  ring.forEach(q => { minX = Math.min(minX, q[0]); minY = Math.min(minY, q[1]); maxX = Math.max(maxX, q[0]); maxY = Math.max(maxY, q[1]); });
  let best = null, bd = 1e18;
  for (let y = minY; y <= maxY; y += 4) for (let x = minX; x <= maxX; x += 4) {
    if (!inRing(x, y, ring)) continue;
    const d = (x - pt[0]) * (x - pt[0]) + (y - pt[1]) * (y - pt[1]);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return best || pt;
}

const rings = base.polys.map(p => p.map(q => [q[0], q[1]]));
const idx = rings.map((_, i) => i).sort((a, b) => ringArea(rings[b]) - ringArea(rings[a]));
const main = rings[idx[0]];
const islands = idx.slice(1).filter(i => ringArea(rings[i]) > 4).map(i => rings[i]);

const names = oldProvs.map(p => p.k);
const targets = oldProvs.map(p => p.area || 10000);
const sites = oldProvs.map(p => nearestInside(p.label || centroid(rings[0]), main).map(v => Math.round(v * 10) / 10));

const totalT = targets.reduce((a, b) => a + b, 0), meanT = totalT / names.length;
const dm = Math.sqrt(ringArea(main) / names.length);
let w = names.map(() => 0);
function buildCells(w) {
  const cells = [];
  for (let a = 0; a < names.length; a++) {
    let poly = main;
    for (let b = 0; b < names.length && poly.length; b++) {
      if (b === a) continue;
      const A = 2 * (sites[b][0] - sites[a][0]), B = 2 * (sites[b][1] - sites[a][1]);
      const C = sites[b][0] ** 2 + sites[b][1] ** 2 - sites[a][0] ** 2 - sites[a][1] ** 2 + w[a] - w[b];
      poly = clipHalf(poly, A, B, C);
    }
    cells.push(poly);
  }
  return cells;
}
let cells;
for (let it = 0; it < 120; it++) {
  cells = buildCells(w);
  const areas = cells.map(ringArea);
  const sum = areas.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < names.length; i++) {
    const shareT = targets[i] / totalT, shareA = areas[i] / sum;
    w[i] += 5.0 * dm * dm * (shareT - shareA);
  }
  w = w.map(v => v - w.reduce((a, b) => a + b, 0) / w.length);
}
cells = buildCells(w);
const areas = cells.map(ringArea);
console.log("cells:", names.map((k, i) => k + ":" + (areas[i] | 0) + "/" + targets[i]).join(" "));
const empty = cells.map((c, i) => c.length < 3 ? names[i] : "").filter(Boolean);
if (empty.length) { console.error("empty cells:", empty.join(",")); process.exit(1); }

/* 岛屿归属：按最近省中心（到中心点距离） */
const own = names.map(() => []);
islands.forEach(r => {
  const c = centroid(r);
  let bi = 0, bd = 1e18;
  sites.forEach((s, i) => { const d = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2; if (d < bd) { bd = d; bi = i; } });
  own[bi].push(r);
});

/* 抽稀：去掉近共线冗余点（保持形状） */
function simplify(pts, tol) {
  if (pts.length <= 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
    for (let i = a + 1; i < b; i++) { const d = distSeg(pts[i][0], pts[i][1], ax, ay, bx, by); if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const r1 = v => Math.round(v * 10) / 10;
const outProvs = oldProvs.map((p, i) => {
  const cell = simplify(cells[i], 1.1).map(q => [r1(q[0]), r1(q[1])]);
  const polys = [cell].concat(own[i].map(r => simplify(r, 1.1).map(q => [r1(q[0]), r1(q[1])])));
  const label = sites[i].map(r1);
  let dot = p.dot || null;
  if (!dot || !inRing(dot[0], dot[1], cell)) dot = label;
  return { k: p.k, name: p.name, cap: p.cap, label: label, dot: dot, polys: polys };
});
fs.writeFileSync(path.join(SRC, "provinces.json"), JSON.stringify({ provinces: outProvs }));
console.log("provinces.json written:", outProvs.map(p => p.k + "(" + p.polys.length + " polys," + p.polys[0].length + " pts)").join(" "));
