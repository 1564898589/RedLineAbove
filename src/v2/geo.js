/* world/geo —— 架空国家「东澜共和国」的国土几何、地形、河湖与多边形剖分工具
   底图采用真实自然地理骨架：Natural Earth 1:50m 海岸线/岛屿 + AWS Terrain Tiles 真实高程晕渲
   （数据见 data/geo_base.js；省界/市界/县界/地名/数字均为虚构模拟）。
   高程采样网格见 data/geo_elev.js（由真实晕渲解码，供地形分类与环境判定）。 */
(function () {
  var HX = window.HX = window.HX || {};
  var GB = (typeof GEO_BASE !== "undefined") ? GEO_BASE : null;
  var W = GB && GB.W ? GB.W : 960, H = GB && GB.H ? GB.H : 1034;

  /* ---------- 多边形工具 ---------- */
  function polyArea(p) {
    var a = 0;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]);
    return a / 2;
  }
  function polyCentroid(p) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      var f = p[j][0] * p[i][1] - p[i][0] * p[j][1];
      a += f; cx += (p[j][0] + p[i][0]) * f; cy += (p[j][1] + p[i][1]) * f;
    }
    if (Math.abs(a) < 1e-9) return [p[0][0], p[0][1]];
    return [cx / (3 * a), cy / (3 * a)];
  }
  function bbox(p) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (var i = 0; i < p.length; i++) {
      var q = p[i];
      if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0];
      if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1];
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }
  function perim(p) {
    var s = 0;
    for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    return s;
  }
  function pointInPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function distSeg(px, py, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }
  function distToPolyEdge(px, py, poly) {
    var m = 1e9;
    for (var i = 0; i < poly.length; i++) {
      var d = distSeg(px, py, poly[i], poly[(i + 1) % poly.length]);
      if (d < m) m = d;
    }
    return m;
  }
  /* 近似「不可达极点」：面内离边界最远的采样点，用于标签与驻地锚点 */
  function pole(poly) {
    var bb = bbox(poly), best = null, bd = -1;
    var N = 22;
    for (var gy = 0; gy < N; gy++) for (var gx = 0; gx < N; gx++) {
      var x = bb.x0 + (gx + 0.5) / N * (bb.x1 - bb.x0), y = bb.y0 + (gy + 0.5) / N * (bb.y1 - bb.y0);
      if (!pointInPoly(x, y, poly)) continue;
      var d = distToPolyEdge(x, y, poly);
      if (d > bd) { bd = d; best = [x, y]; }
    }
    return best || polyCentroid(poly);
  }
  /* 保留 nx*x + ny*y <= d 的一侧 */
  function clipHalf(poly, nx, ny, d) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var da = nx * a[0] + ny * a[1] - d, db = nx * b[0] + ny * b[1] - d;
      var ina = da <= 0, inb = db <= 0;
      if (ina) out.push(a);
      if (ina !== inb) {
        var t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }
  function compact(poly) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = out[out.length - 1], b = poly[i];
      if (!a || Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.4) out.push(b);
    }
    if (out.length > 2) { var f = out[0], l = out[out.length - 1]; if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 0.4) out.pop(); }
    return out;
  }
  /* 用一条直线把多边形按面积比例切成两半 */
  function splitPoly(poly, angle, ratio) {
    var nx = Math.cos(angle), ny = Math.sin(angle);
    ratio = Math.max(0.08, Math.min(0.92, ratio));
    var lo = 1e18, hi = -1e18;
    for (var i = 0; i < poly.length; i++) { var v = nx * poly[i][0] + ny * poly[i][1]; if (v < lo) lo = v; if (v > hi) hi = v; }
    var total = Math.abs(polyArea(poly)) || 1;
    for (var it = 0; it < 26; it++) {
      var mid = (lo + hi) / 2;
      var a = Math.abs(polyArea(clipHalf(poly, nx, ny, mid)));
      if (a / total > ratio) hi = mid; else lo = mid;
    }
    var dd = (lo + hi) / 2;
    return [compact(clipHalf(poly, nx, ny, dd)), compact(clipHalf(poly, -nx, -ny, -dd))];
  }
  function genWeights(n, rng, lo, hi) {
    var w = [];
    for (var i = 0; i < n; i++) w.push(Math.exp(rng.range(lo == null ? -0.5 : lo, hi == null ? 0.5 : hi)));
    return w;
  }
  /* 递归剖分：把 poly 切成 weights.length 块，返回顺序与 weights 对应 */
  function partition(poly, weights, rng) {
    if (weights.length <= 1) return [poly];
    var tot = 0, i;
    for (i = 0; i < weights.length; i++) tot += weights[i];
    var half = tot / 2, acc = 0, k = 1;
    for (i = 0; i < weights.length - 1; i++) { acc += weights[i]; if (acc >= half * 0.98) { k = i + 1; break; } k = i + 1; }
    if (k < 1) k = 1; if (k > weights.length - 1) k = weights.length - 1;
    var w1 = 0; for (i = 0; i < k; i++) w1 += weights[i];
    var ratio = w1 / tot;
    var base = rng.range(0, Math.PI);
    var best = null, bestScore = -1;
    for (var t = 0; t < 6; t++) {
      var ang = base + t * (Math.PI / 6) + rng.range(-0.12, 0.12);
      var parts = splitPoly(poly, ang, ratio);
      if (parts[0].length < 3 || parts[1].length < 3) continue;
      var a1 = Math.abs(polyArea(parts[0])), a2 = Math.abs(polyArea(parts[1]));
      if (a1 < 1e-3 || a2 < 1e-3) continue;
      var p1 = perim(parts[0]), p2 = perim(parts[1]);
      var sc = a1 / (p1 * p1) + a2 / (p2 * p2); /* 越紧凑（不细长）越好 */
      if (sc > bestScore) { bestScore = sc; best = parts; }
    }
    if (!best) best = splitPoly(poly, base, ratio);
    return partition(best[0], weights.slice(0, k), rng).concat(partition(best[1], weights.slice(k), rng));
  }
  function blob(cx, cy, rx, ry, rot, rng, rough) {
    var n = 18, pts = [], p1 = rng.range(0, 6.28), p2 = rng.range(0, 6.28);
    var r = rough == null ? 0.18 : rough;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2;
      var k = 1 + r * Math.sin(a * 3 + p1) + r * 0.6 * Math.sin(a * 5 + p2);
      var x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
      pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    return pts;
  }
  function chaikin(poly, iters, closed) {
    var p = poly;
    for (var k = 0; k < iters; k++) {
      var out = []; if (closed !== false) out.push(p[0]);
      for (var i = 0; i < p.length - 1; i++) {
        var a = p[i], b = p[i + 1];
        out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      if (closed !== false) out.push(out[0]); else out.push(p[p.length - 1]);
      p = out;
    }
    return p;
  }

  /* ---------- 噪声（仅用于细微纹理；主地形来自真实晕渲网格） ---------- */
  function vnoise(x, y, seed) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    function h(ix, iy) {
      var n = (Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ seed) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  function fbm(x, y, seed, oct) {
    var s = 0, a = 0.5, f = 1, n = 0;
    for (var i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, seed + i * 131); n += a; a *= 0.5; f *= 2; }
    return s / n;
  }

  /* ---------- 高程网格解码（真实晕渲亮度→起伏） ---------- */
  var GRID = null;
  function decodeB64(s) {
    if (typeof atob === "function") {
      var bin = atob(s), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(s, "base64"));
    return new Uint8Array(0);
  }
  function elevGrid() {
    if (GRID) return GRID;
    if (typeof GEO_ELEV === "undefined" || !GEO_ELEV || !GEO_ELEV.data) { GRID = null; return null; }
    GRID = { w: GEO_ELEV.w, h: GEO_ELEV.h, d: decodeB64(GEO_ELEV.data) };
    return GRID;
  }
  function sampleGrid(g, x, y) {
    var gx = Math.max(0, Math.min(g.w - 1, x / W * (g.w - 1)));
    var gy = Math.max(0, Math.min(g.h - 1, y / H * (g.h - 1)));
    var x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    var x1 = Math.min(g.w - 1, x0 + 1), y1 = Math.min(g.h - 1, y0 + 1);
    var a = g.d[y0 * g.w + x0], b = g.d[y0 * g.w + x1], c = g.d[y1 * g.w + x0], d = g.d[y1 * g.w + x1];
    return ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy) / 255;
  }

  /* 底图真实多边形：主陆 + 岛屿 + 河湖 */
  var ISLAND_NAMES = ["澜屿", "东屿", "北碛屿", "上礁", "青螺屿", "小屿", "南沙洲", "星屿", "双石屿"];
  var BASE = null;
  function base() {
    if (BASE) return BASE;
    var land = [], islands = [], lakes = [], rivers = [];
    if (GB) {
      var polys = GB.polys || [];
      if (polys[0]) land = polys[0].map(function (p) { return [p[0], p[1]]; });
      for (var i = 1; i < polys.length; i++) islands.push({ n: ISLAND_NAMES[(i - 1) % ISLAND_NAMES.length], pts: polys[i] });
      lakes = (GB.lakes || []).map(function (l) { return { n: l.n || "湖", pts: l.pts }; });
      rivers = (GB.rivers || []).map(function (rv, k) { return { w: rv.w || 1.5, pts: rv.pts, k: k }; });
    }
    BASE = { land: land, islands: islands, lakes: lakes, rivers: rivers, hillSrc: GB && GB.hill ? GB.hill.png : "" };
    return BASE;
  }

  /* 真实地形起伏（0..1）+ 极轻噪声纹理，保证确定性 */
  function realElev(x, y, seed) {
    var g = elevGrid();
    var e;
    if (g) e = sampleGrid(g, x, y);
    else e = Math.max(0, Math.min(1, fbm(x / 160, y / 160, 71, 3) * 1.1 - 0.1));
    var n = (vnoise(x / 11, y / 11, (seed | 0) + 7) - 0.5) * 0.04;
    return Math.max(0, Math.min(1.25, e * 1.08 + n));
  }

  function makeBuild(seed) {
    var b = base();
    var r = HX.seedRng("geo|" + seed);
    var land = b.land;
    var used = {};
    var rivers = b.rivers.map(function (rv) {
      var nm = "";
      try { nm = HX.names && HX.names.river ? HX.names.river(r.fork("rv" + rv.k)) : ""; } catch (e) { }
      var tries = 0;
      while (nm && used[nm] && tries < 40) { tries++; try { nm = HX.names.river(r.fork("rv" + rv.k + "_" + tries + "_" + nm)); } catch (e2) { break; } }
      if (nm && used[nm]) nm = nm + "支流";
      if (nm) used[nm] = 1;
      return { n: nm, w: rv.w, pts: rv.pts };
    });
    var lakes = b.lakes.slice();
    var islands = b.islands.slice();
    function inLand(x, y) { return pointInPoly(x, y, land); }
    function nearCoast(x, y, rad) {
      rad = rad || 30;
      if (!pointInPoly(x, y, land)) return true;
      for (var k = 0; k < 12; k++) {
        var a = k / 12 * Math.PI * 2;
        if (!pointInPoly(x + Math.cos(a) * rad, y + Math.sin(a) * rad, land)) return true;
      }
      return false;
    }
    function elevAt(x, y) { return realElev(x, y, 0); }
    return {
      W: W, H: H, seed: seed, land: land, neighbors: [], islands: islands, lakes: lakes, rivers: rivers,
      hillSrc: b.hillSrc, hill: { x: 0, y: 0, w: W, h: H }, realGeo: true,
      src: GB ? GB.src : "",
      elevAt: elevAt, realElev: function (x, y) { return realElev(x, y, 0); },
      inLand: inLand, nearCoast: nearCoast
    };
  }

  HX.geo = {
    W: W, H: H,
    polyArea: polyArea, polyCentroid: polyCentroid, bbox: bbox, perim: perim, pointInPoly: pointInPoly,
    distSeg: distSeg, distToPolyEdge: distToPolyEdge, pole: pole, clipHalf: clipHalf, splitPoly: splitPoly,
    partition: partition, genWeights: genWeights, blob: blob, chaikin: chaikin, compact: compact,
    vnoise: vnoise, fbm: fbm, build: makeBuild, base: base, elevGrid: elevGrid
  };
})();
