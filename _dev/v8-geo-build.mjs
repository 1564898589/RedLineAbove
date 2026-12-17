// V8-1 地理底图数据管线（离线一次性生成，运行时零依赖）
// 输入：_dev/geo_src/  下的 Natural Earth 1:50m（公有领域）与 AWS Terrain Tiles DEM 瓦片
// 输出：src/data/geo_base.js（var GEO_BASE=…）、_dev/geo_src/preview.html、_dev/geo_src/preview-land.png
// 用法：node _dev/v8-geo-build.mjs
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";

const ROOT = path.resolve(".");
const SRC = path.join(ROOT, "_dev/geo_src");
const DEM = path.join(SRC, "dem");
fs.mkdirSync(DEM, { recursive: true });

/* ---------- 1. 取陆块：印度尼西亚几何里 苏拉威西及邻接岛链 ---------- */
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
console.log("picked landmasses:", picked.length, picked.map(p => Math.round(ringArea(p[0]) * 12300)).join(","));

let minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
for (const poly of picked) for (const q of poly[0]) { if (q[0] < minLon) minLon = q[0]; if (q[0] > maxLon) maxLon = q[0]; if (q[1] < minLat) minLat = q[1]; if (q[1] > maxLat) maxLat = q[1]; }
console.log("land bbox:", minLon.toFixed(2), maxLon.toFixed(2), minLat.toFixed(2), maxLat.toFixed(2));

/* ---------- 2. 投影（等距圆柱 + 纬向余弦） ---------- */
const PAD = 30, W = 960;
const cosL = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
const s = (W - 2 * PAD) / ((maxLon - minLon) * cosL);
const H = Math.round((maxLat - minLat) * s + 2 * PAD);
const proj = { lon0: minLon, lat1: maxLat, s: +s.toFixed(4), cosL: +cosL.toFixed(5), W, H, pad: PAD };
const X = lon => (lon - minLon) * cosL * s + PAD;
const Y = lat => (maxLat - lat) * s + PAD;
console.log("projection:", JSON.stringify(proj));

/* ---------- 3. 抽稀 ---------- */
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = 0, mi = -1;
    const ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const r1 = v => Math.round(v * 10) / 10;

/* ---------- 4. 海岸线多边形 ---------- */
const polys = picked.map(poly => {
  let pts = poly[0].map(q => [X(q[0]), Y(q[1])]);
  // 闭环首尾同点会让抽稀的基线退化成零向量，先把末点摘掉（路径另以 Z 闭合）
  if (pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  pts = dp(pts, 1.1);
  return pts.map(q => [r1(q[0]), r1(q[1])]);
});
const coastPts = polys.reduce((a, p) => a + p.length, 0);
console.log("coast polys pts:", coastPts);

/* ---------- 5. DEM：AWS Terrain Tiles (terrarium) z=8 ---------- */
function lon2px(lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); }
function lat2px(lat, z) { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 256 * Math.pow(2, z); }
const Z = 8;
const bx0 = Math.floor(lon2px(minLon - 0.15, Z) / 256), bx1 = Math.floor(lon2px(maxLon + 0.15, Z) / 256);
const by0 = Math.floor(lat2px(maxLat + 0.15, Z) / 256), by1 = Math.floor(lat2px(minLat - 0.15, Z) / 256);
console.log("dem tiles z8:", bx0, bx1, by0, by1);
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
function decodePNG(buf) {
  let pos = 8, w = 0, h = 0, bd = 0, ct = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString("ascii", pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; }
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (bd !== 8 || (ct !== 2 && ct !== 6)) throw new Error("png unsupported " + bd + "/" + ct);
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(w * h * bpp);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride), cur = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
    cur.copy(out, y * stride); prev = cur;
  }
  return { w, h, bpp, data: out };
}
const TW = (bx1 - bx0 + 1) * 256, TH = (by1 - by0 + 1) * 256;
const elev = new Float32Array(TW * TH);
function elevWrite(x, y, v) { elev[y * TW + x] = v; }
for (let ty = by0; ty <= by1; ty++) for (let tx = bx0; tx <= bx1; tx++) {
  const file = path.join(DEM, `z${Z}_x${tx}_y${ty}.png`);
  if (!fs.existsSync(file) || fs.statSync(file).size < 100) {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`;
    let ok = false;
    for (let tr = 0; tr < 4 && !ok; tr++) {
      try { const res = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!res.ok) throw new Error("http " + res.status); fs.writeFileSync(file, Buffer.from(await res.arrayBuffer())); ok = true; }
      catch (e) { console.log("retry tile", tx, ty, e.message); }
    }
    if (!ok) { console.error("DEM tile failed", tx, ty); process.exit(1); }
  }
  const img = decodePNG(fs.readFileSync(file));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const o = (y * img.w + x) * img.bpp;
    const v = img.data[o] * 256 + img.data[o + 1] + img.data[o + 2] / 256 - 32768;
    elevWrite((tx - bx0) * 256 + x, (ty - by0) * 256 + y, v);
  }
}

function sampleElev(lon, lat) {
  const px = lon2px(lon, Z) - bx0 * 256, py = lat2px(lat, Z) - by0 * 256;
  const x = Math.max(1, Math.min(TW - 2, px)), y = Math.max(1, Math.min(TH - 2, py));
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const e = (xx, yy) => elev[yy * TW + xx];
  return (e(x0, y0) * (1 - fx) + e(x0 + 1, y0) * fx) * (1 - fy) + (e(x0, y0 + 1) * (1 - fx) + e(x0 + 1, y0 + 1) * fx) * fy;
}

/* ---------- 6. 山体晕渲 + 分层设色（真实高程） ---------- */
const HW = 480, HH = Math.round(H / W * HW);
const G = new Float32Array(HW * HH);
let emax = 0, emin = 1e9;
for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
  const mx = (i + 0.5) / HW * W, my = (j + 0.5) / HH * H;
  const lon = minLon + (mx - PAD) / (cosL * s), lat = maxLat - (my - PAD) / s;
  const v = sampleElev(Math.max(minLon - 0.14, Math.min(maxLon + 0.14, lon)), Math.max(minLat - 0.14, Math.min(maxLat + 0.14, lat)));
  G[j * HW + i] = Math.max(0, v); if (v > emax) emax = v; if (v < emin) emin = v;
}
// 轻微平滑两次，压掉瓦片噪点
function blur(G, n) {
  const T = new Float32Array(G.length);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
      let sum = 0, c = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const jj = j + dj, ii = i + di; if (jj < 0 || jj >= HH || ii < 0 || ii >= HW) continue;
        sum += G[jj * HW + ii]; c++;
      }
      T[j * HW + i] = sum / c;
    }
    G.set(T);
  }
}
blur(G, 1);
const pxM = (W / HW) / s * 111000; // 每个格子的地面米数
console.log("elev range:", Math.round(emin), "..", Math.round(emax), "cell m:", Math.round(pxM));
const rgb = Buffer.alloc(HW * HH * 3);
const AZ = 315 * Math.PI / 180, ALT = 42 * Math.PI / 180;
const lx = Math.cos(ALT) * Math.sin(AZ), ly = Math.cos(ALT) * Math.cos(AZ), lz = Math.sin(ALT);
function ramp(e) {
  // 低地：暖沙；中山：赭；高山：浅岩灰。与暖纸色系兼容
  const stops = [[0, 232, 224, 200], [250, 226, 213, 180], [700, 212, 194, 152], [1400, 196, 174, 128], [2300, 205, 193, 172], [3200, 224, 219, 206]];
  for (let k = 0; k < stops.length - 1; k++) {
    const a = stops[k], b = stops[k + 1];
    if (e <= b[0]) { const t = Math.max(0, Math.min(1, (e - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; }
  }
  const z = stops[stops.length - 1]; return [z[1], z[2], z[3]];
}
const ZEX = 5.0; // 垂直夸张
let kmin = 9, kmax = -9;
for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
  const e = G[j * HW + i];
  const il = Math.max(0, i - 1), ir = Math.min(HW - 1, i + 1), ju = Math.max(0, j - 1), jd = Math.min(HH - 1, j + 1);
  const dzdx = (G[j * HW + ir] - G[j * HW + il]) / ((ir - il) * pxM) * ZEX;
  const dzdy = (G[jd * HW + i] - G[ju * HW + i]) / ((jd - ju) * pxM) * ZEX;
  // 法线: (-dzdx, -dzdy, 1)；屏幕 y 向南，转世界北向取反
  const nx = -dzdx, ny = dzdy, nz = 1; const len = Math.hypot(nx, ny, nz);
  const hs = (nx * lx + ny * ly + nz * lz) / len;
  const k = Math.max(0.5, Math.min(1.5, 1 + (hs - lz) * 2.1));
  if (k < kmin) kmin = k; if (k > kmax) kmax = k;
  const c = ramp(e);
  const o = (j * HW + i) * 3;
  rgb[o] = Math.max(0, Math.min(255, Math.round(c[0] * k)));
  rgb[o + 1] = Math.max(0, Math.min(255, Math.round(c[1] * k)));
  rgb[o + 2] = Math.max(0, Math.min(255, Math.round(c[2] * k)));
}
console.log("shade k range:", kmin.toFixed(2), "..", kmax.toFixed(2));
function encodePNG(w, h, rgbBuf) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgbBuf.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const t = Buffer.from(type, "ascii"); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}
const hillPng = encodePNG(HW, HH, rgb);
fs.writeFileSync(path.join(SRC, "hill.png"), hillPng);
fs.writeFileSync(path.join(SRC, "preview-land.png"), hillPng);
console.log("hillshade png:", HW + "x" + HH, (hillPng.length / 1024).toFixed(1) + " KB");

/* ---------- 7. 水系：由真实 DEM 派生（D8 汇流累积）+ 真实坐标的湖泊示意轮廓 ---------- */
// 陆地掩膜（栅格中心落在投影多边形内）
const landMask = new Uint8Array(HW * HH);
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; }
for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
  const mx = (i + 0.5) / HW * W, my = (j + 0.5) / HH * H;
  for (const p of polys) if (inRing(mx, my, p)) { landMask[j * HW + i] = 1; break; }
}
// 填洼（优先队列洪泛）
function fillSinksFull(G0) {
  const N = G0.length, F = new Float32Array(G0), done = new Uint8Array(N);
  let hs = []; // 堆: [v, idx]
  const up = k => { while (k > 0) { const p = (k - 1) >> 1; if (hs[p][0] <= hs[k][0]) break; const t = hs[p]; hs[p] = hs[k]; hs[k] = t; k = p; } };
  const down = k => { for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < hs.length && hs[l][0] < hs[m][0]) m = l; if (r < hs.length && hs[r][0] < hs[m][0]) m = r; if (m === k) break; const t = hs[m]; hs[m] = hs[k]; hs[k] = t; k = m; } };
  const push = e => { hs.push(e); up(hs.length - 1); };
  const pop = () => { const t = hs[0]; const l = hs.pop(); if (hs.length) { hs[0] = l; down(0); } return t; };
  for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) if (i === 0 || j === 0 || i === HW - 1 || j === HH - 1) { const q = j * HW + i; done[q] = 1; push([F[q], q]); }
  const eps = 0.05;
  while (hs.length) {
    const [, q] = pop(); const j = (q / HW) | 0, i = q - j * HW;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const jj = j + dj, ii = i + di; if (jj < 0 || jj >= HH || ii < 0 || ii >= HW) continue;
      const n = jj * HW + ii; if (done[n]) continue; done[n] = 1;
      if (F[n] < F[q] + eps) F[n] = F[q] + eps;
      push([F[n], n]);
    }
  }
  return F;
}
const F = fillSinksFull(G);
const recv = new Int32Array(HW * HH).fill(-1);
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
for (let j = 1; j < HH - 1; j++) for (let i = 1; i < HW - 1; i++) {
  const q = j * HW + i; if (!landMask[q]) continue;
  let best = 0, bi = -1;
  for (const [di, dj, d] of DIRS) { const n = (j + dj) * HW + (i + di); const sl = (F[q] - F[n]) / d; if (sl > best) { best = sl; bi = n; } }
  recv[q] = bi;
}
const order = Array.from({ length: HW * HH }, (_, k) => k).sort((a, b) => F[b] - F[a]);
const acc = new Float32Array(HW * HH).fill(1);
for (const q of order) { if (!landMask[q]) continue; const r = recv[q]; if (r >= 0 && landMask[r]) acc[r] += acc[q]; }
const cellKm2 = (pxM / 1000) * (pxM / 1000);
const RTH = 150; // 河道阈值（格数），约 150 × 3.46 ≈ 520 km² 汇水
const isRiver = q => acc[q] >= RTH && landMask[q] === 1;
const upCnt = new Uint8Array(HW * HH);
for (let q = 0; q < HW * HH; q++) { if (isRiver(q)) { const r = recv[q]; if (r >= 0 && isRiver(r)) upCnt[r] = Math.min(255, upCnt[r] + 1); } }
const riverSets = [];
for (let q = 0; q < HW * HH; q++) {
  if (!isRiver(q) || upCnt[q] > 0) continue;
  const pts = []; let cur = q, guard = 0, maxAcc = 0;
  while (cur >= 0 && isRiver(cur) && guard++ < 4000) {
    const j = (cur / HW) | 0, i = cur - j * HW;
    if (acc[cur] > maxAcc) maxAcc = acc[cur];
    pts.push([(i + 0.5) / HW * W, (j + 0.5) / HH * H]);
    cur = recv[cur];
  }
  if (pts.length >= 3) riverSets.push({ pts, acc: maxAcc });
}
riverSets.sort((a, b) => b.acc - a.acc);
const rivers = riverSets.slice(0, 36).map(r => {
  const pts = dp(r.pts, 1.2);
  const km2 = r.acc * cellKm2;
  const w = Math.max(0.8, Math.min(2.4, 0.6 + 0.45 * Math.log10(Math.max(10, km2))));
  return { n: "", a: Math.round(km2), w: Math.round(w * 10) / 10, pts: pts.map(q => [r1(q[0]), r1(q[1])]) };
});
console.log("rivers:", rivers.length, "pts:", rivers.reduce((a, r) => a + r.pts.length, 0), "acc km2:", rivers.slice(0, 6).map(r => r.a).join(","));

// 湖泊：真实位置与走向的示意轮廓（投影到地图坐标）
const ll = (lon, lat) => [Math.round(X(lon) * 10) / 10, Math.round(Y(lat) * 10) / 10];
function lakeRing(lon0, lat0, lon1, lat1, rotDeg, n = 10) {
  const clon = (lon0 + lon1) / 2, clat = (lat0 + lat1) / 2, rot = rotDeg * Math.PI / 180;
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = k / n * Math.PI * 2, u = Math.cos(t), v = Math.sin(t) * 0.5;
    out.push(ll(clon + (lon1 - lon0) / 2 * (u * Math.cos(rot) - v * Math.sin(rot)), clat + (lat1 - lat0) / 2 * (u * Math.sin(rot) + v * Math.cos(rot))));
  }
  return out;
}
const lakes = [
  { n: "波索湖", pts: lakeRing(120.42, -1.86, 120.88, -2.07, 20, 10) },
  { n: "马塔诺湖", pts: lakeRing(121.28, -2.40, 121.44, -2.52, -25, 8) },
  { n: "托武蒂湖", pts: lakeRing(121.38, -2.56, 121.74, -2.86, 30, 12) },
  { n: "坦佩湖", pts: lakeRing(119.98, -3.98, 120.20, -4.16, 10, 10) },
  { n: "锡登伦湖", pts: lakeRing(119.84, -3.84, 119.96, -3.96, 0, 8) }
];
console.log("lakes:", lakes.length, lakes.map(l => l.n + ":" + l.pts.length).join(" "));

/* ---------- 8. 输出模块 ---------- */
// 省界（虚构行政边界）：读 provinces.json，并在陆地掩膜上量出每省陆域面积（km²）
const provsSrc = JSON.parse(fs.readFileSync(path.join(SRC, "provinces.json"), "utf8")).provinces;
const provArea = {};
for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
  const q = j * HW + i; if (!landMask[q]) continue;
  const mx = (i + 0.5) / HW * W, my = (j + 0.5) / HH * H;
  for (const p of provsSrc) {
    let hit = false; for (const poly of p.polys) if (inRing(mx, my, poly)) { hit = true; break; }
    if (hit) { provArea[p.k] = (provArea[p.k] || 0) + cellKm2; break; }
  }
}
const provs = provsSrc.map(p => ({ k: p.k, name: p.name, cap: p.cap, label: p.label, dot: p.dot || null, area: Math.round(provArea[p.k] || 0), polys: p.polys }));
console.log("provs:", provs.map(p => p.k + ":" + p.area + "km²").join(" "));
const base = {
  src: "Natural Earth 1:50m（公有领域）· AWS Terrain Tiles (Mapzen terrarium)",
  W, H, proj,
  polys: polys.map(p => p.map(q => [r1(q[0]), r1(q[1])])),
  rivers: rivers.map(r => ({ w: r.w, pts: r.pts })),
  lakes: lakes.map(l => ({ n: l.n, pts: l.pts })),
  provs,
  hill: { x: 0, y: 0, w: W, h: H, png: "data:image/png;base64," + hillPng.toString("base64") }
};
const out = "/* 自动生成 —— 由 _dev/v8-geo-build.mjs 产出，勿手改。\n"
  + "   自然地理底图：Natural Earth 1:50m（公有领域）海岸线；\n"
  + "   地形晕渲与河流：AWS Terrain Tiles（Mapzen terrarium）真实高程，D8 汇流累积派生河道；\n"
  + "   湖泊：真实位置与走向的示意轮廓。\n"
  + "   此处只有自然地理；省界、地名、行政层级与一切数字均为虚构模拟。 */\n"
  + "var GEO_BASE=" + JSON.stringify(base) + ";\n";
fs.mkdirSync(path.join(ROOT, "src/data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "src/data/geo_base.js"), out);
console.log("geo_base.js:", (out.length / 1024).toFixed(1) + " KB");

/* ---------- 9. 预览页（叠网格，便于手工画省界） ---------- */
const pathOf = pts => "M" + pts.map(p => p[0] + "," + p[1]).join("L") + "Z";
let grid = "";
for (let gx = 0; gx <= W; gx += 50) grid += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="rgba(160,40,40,.25)" stroke-width=".6"/><text x="${gx + 2}" y="12" font-size="10" fill="#a02828">${gx}</text>`;
for (let gy = 0; gy <= H; gy += 50) grid += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="rgba(160,40,40,.25)" stroke-width=".6"/><text x="2" y="${gy - 2}" font-size="10" fill="#a02828">${gy}</text>`;
const prev = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#e8dfc8">
<svg viewBox="0 0 ${W} ${H}" style="width:1200px;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">
<rect width="${W}" height="${H}" fill="#c9d6d3"/>
<defs><clipPath id="lc">${polys.map(p => `<path d="${pathOf(p)}"/>`).join("")}</clipPath></defs>
<image href="${base.hill.png}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" clip-path="url(#lc)"/>
${polys.map(p => `<path d="${pathOf(p)}" fill="none" stroke="#26384c" stroke-width="1.6"/>`).join("")}
${lakes.map(l => `<path d="${pathOf(l.pts)}" fill="#9fbcc4" stroke="#6f95a1" stroke-width=".8"/>`).join("")}
${rivers.map(r => `<path d="M${r.pts.map(p => p[0] + "," + p[1]).join("L")}" fill="none" stroke="#5f8b9b" stroke-width="${r.w}" opacity=".85"/>`).join("")}
${grid}
</svg></body>`;
fs.writeFileSync(path.join(SRC, "preview.html"), prev);
console.log("preview.html written; viewBox", W, "x", H);
