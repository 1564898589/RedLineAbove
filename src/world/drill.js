/* ============================================================
   真地图下钻（V8-1b；0.18.54「舆图详绘」重写渲染层）
   ------------------------------------------------------------
   全国层已经用 GEO_BASE（Natural Earth 海岸线 + 高程晕渲 + 水系）。
   省 / 市 / 区县 / 乡镇每一层不再用砖排方块：同一幅真底图裁到父级地域，
   子级地域是在父级多边形里做加权幂图剖分（面积随经济体量走，Lloyd 松弛两轮），
   再按人均相对同级均值上色。自然地理是真的，行政区划与数字仍是虚构模拟。

   0.18.54 起每一层按「一张真地图该有的东西」来画：
   · 地形底：世界坐标值噪声分层设色 + 西北向晕渲 + 等高线（8 档，计曲线加深），
     画在画布上按父级缓存；同一条经纬坐标在任何一层看到的是同一片山河。
   · 邻域：整幅陆地压淡露出邻居；市层看见邻市、县层看见邻县（虚线界 + 淡名）。
   · 要素：真实湖泊河流 → 建成区城廓与街巷 → 路网（最小生成树 + 联络线）→
     城关/省会/县市符号 → 乡镇村庄聚落点（放大到 1.5× 才出村名）。
   · 图饰：比例尺（按本层像素换算取整公里）与指北针画在屏幕像素里。
   · 标注：按地块大小贪心摆位，四向候选 + 远置两档，避让邻居、图饰与画框。
   入局定地（placeDrillHtml）与全国地图下钻（mapScreenHtml）共用这一套。
   ============================================================ */
var HX_GD = (function () {
  var W = 680, H = 480;
  var VIEW = { z: 1, px: 0, py: 0 };
  var CUR = null;        /* 当前这一屏：{s, cx, cy, parD, par, d, pick, fn} */
  var DRAG = null, NOCLICK = 0, VIEW_ANIM = null, EXITLOCK = 0, AUTO_TIMER = 0, LASTPT = null, LASTLB = null, LBPT = null;
  var CACHE = {};
  var TR = {};           /* 地形栅格缓存：父级键 → {url} */
  var KM_PER_U = 4.4;    /* 一图单位约合公里（本世界虚构尺度） */
  var HW_ON = true;      /* 普通公路网图层开关（工具栏「公路」按钮） */

  function clp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function num(v, d) { return typeof v === "number" && isFinite(v) ? v : d; }
  function r2(v) { return Math.round(v * 100) / 100; }

  /* ---------- 多边形几何 ---------- */
  function polyArea(p) {
    var a = 0;
    for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
    return a / 2;
  }
  function polyCentroid(p) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0; i < p.length; i++) {
      var q = p[(i + 1) % p.length], cr = p[i][0] * q[1] - q[0] * p[i][1];
      a += cr; cx += (p[i][0] + q[0]) * cr; cy += (p[i][1] + q[1]) * cr;
    }
    if (Math.abs(a) < 1e-9) {
      var sx = 0, sy = 0;
      for (var j = 0; j < p.length; j++) { sx += p[j][0]; sy += p[j][1]; }
      return [sx / p.length, sy / p.length];
    }
    return [cx / (3 * a), cy / (3 * a)];
  }
  function polyBBox(p) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (var i = 0; i < p.length; i++) {
      var x = p[i][0], y = p[i][1];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0, h: y1 - y0 };
  }
  function inPoly(x, y, p) {
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      var xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi)) c = !c;
    }
    return c;
  }
  /* 半平面裁切：只留 A*x + B*y <= C 的那一半 */
  function clipHalf(poly, A, B, C) {
    var out = [], n = poly.length;
    for (var i = 0; i < n; i++) {
      var P = poly[i], Q = poly[(i + 1) % n];
      var dp = A * P[0] + B * P[1] - C, dq = A * Q[0] + B * Q[1] - C;
      if (dp <= 1e-9) out.push(P);
      if ((dp < -1e-9 && dq > 1e-9) || (dp > 1e-9 && dq < -1e-9)) {
        var t = dp / (dp - dq);
        out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
      }
    }
    return out;
  }
  function polyStr(p) {
    if (!p || !p.length) return "";
    var d = "M" + r2(p[0][0]) + "," + r2(p[0][1]);
    for (var i = 1; i < p.length; i++) d += "L" + r2(p[i][0]) + "," + r2(p[i][1]);
    return d + "Z";
  }
  function ptSegMin(x, y, poly) {
    var mn = 1e18;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var vx = b[0] - a[0], vy = b[1] - a[1];
      var t = ((x - a[0]) * vx + (y - a[1]) * vy) / ((vx * vx + vy * vy) || 1e-9);
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      var dx = x - (a[0] + vx * t), dy = y - (a[1] + vy * t);
      var d = dx * dx + dy * dy;
      if (d < mn) mn = d;
    }
    return Math.sqrt(mn);
  }

  /* ---------- 加权幂图剖分：n 个中心，各占一块，面积随 weight 走 ---------- */
  function partition(parent, items, seedStr, anchor) {
    var n = items.length;
    if (!n) return [];
    var pb = polyBBox(parent);
    function wrap(poly, it) {
      if (!poly || poly.length < 3) return null;
      var bb = polyBBox(poly), c = polyCentroid(poly);
      return { t: it, pts: poly, d: polyStr(poly), x: bb.x0, y: bb.y0, w: bb.w, h: bb.h, cx: c[0], cy: c[1], area: Math.abs(polyArea(poly)) };
    }
    if (n === 1) return [wrap(parent, items[0])];
    var r = new RNG(strHash("gdp|" + seedStr));
    var sites = [];
    var ax = anchor ? anchor[0] : (pb.x0 + pb.x1) / 2, ay = anchor ? anchor[1] : (pb.y0 + pb.y1) / 2;
    if (!isFinite(ax) || !isFinite(ay) || !inPoly(ax, ay, parent)) { var c0 = polyCentroid(parent); ax = c0[0]; ay = c0[1]; }
    sites.push([ax, ay]);
    var guard = 0;
    var pc0 = polyCentroid(parent);
    /* 细长/小地块里随机命中率低：命中不了就沿「顶点→重心」方向取内部点，绝不把中心点撒到地块外面 */
    function innerPoint() {
      for (var t = 0; t < 20; t++) {
        var x = pb.x0 + r.next() * pb.w, y = pb.y0 + r.next() * pb.h;
        if (inPoly(x, y, parent)) return [x, y];
      }
      for (var t2 = 0; t2 < 20; t2++) {
        var V = parent[Math.floor(r.next() * parent.length) % parent.length];
        var w = Math.sqrt(r.next()) * 0.96;
        var px = pc0[0] + (V[0] - pc0[0]) * w, py = pc0[1] + (V[1] - pc0[1]) * w;
        if (inPoly(px, py, parent)) return [px, py];
      }
      return [pc0[0], pc0[1]];
    }
    while (sites.length < n && guard++ < 600) {
      var bx = 0, by = 0, bd = -1;
      for (var c = 0; c < 26; c++) {
        var pt = innerPoint(), x = pt[0], y = pt[1];
        var dmin = 1e9;
        for (var k = 0; k < sites.length; k++) {
          var dx = x - sites[k][0], dy = y - sites[k][1], dd = dx * dx + dy * dy;
          if (dd < dmin) dmin = dd;
        }
        if (dmin > bd) { bd = dmin; bx = x; by = y; }
      }
      sites.push([bx, by]);
    }
    while (sites.length < n) sites.push(innerPoint());
    /* 权重：静态经济体量的立方根归一，再折成幂图的平移量 */
    var ws = items.map(function (e) { return Math.pow(Math.max(num(e.gdp, 1), 1), 0.34); });
    var mean = ws.reduce(function (a, b) { return a + b; }, 0) / n;
    var nd = 0;
    for (var i = 0; i < n; i++) {
      var best = 1e9;
      for (var j = 0; j < n; j++) if (j !== i) {
        var ex = sites[i][0] - sites[j][0], ey = sites[i][1] - sites[j][1];
        var dd2 = Math.sqrt(ex * ex + ey * ey);
        if (dd2 < best) best = dd2;
      }
      nd += best;
    }
    var dm = nd / n || 10;
    var pw0 = ws.map(function (w) { return 0.40 * dm * dm * (w / mean - 1); });
    function diagram(ss, pw) {
      var out = [];
      for (var a = 0; a < n; a++) {
        var poly = parent;
        for (var b = 0; b < n && poly.length; b++) {
          if (b === a) continue;
          var A = 2 * (ss[b][0] - ss[a][0]);
          var B = 2 * (ss[b][1] - ss[a][1]);
          var C = ss[b][0] * ss[b][0] + ss[b][1] * ss[b][1] - ss[a][0] * ss[a][0] - ss[a][1] * ss[a][1] + pw[a] - pw[b];
          poly = clipHalf(poly, A, B, C);
        }
        out.push(poly);
      }
      return out;
    }
    /* 权重差过大时小权重那一格会被挤成空块；逐档减轻权重，保证 n 格一格里都不能少 */
    var FACT = [1, 0.75, 0.5, 0.3, 0.15, 0];
    var polys = null, bestSites = sites;
    for (var f = 0; f < FACT.length; f++) {
      var pw = pw0.map(function (w) { return w * FACT[f]; });
      var ss = sites;
      var pl = diagram(ss, pw);
      for (var it = 0; it < 2; it++) {
        ss = ss.map(function (s, idx) {
          if (!pl[idx] || pl[idx].length < 3) return s;
          var cc = polyCentroid(pl[idx]);
          return (isFinite(cc[0]) && isFinite(cc[1])) ? cc : s;
        });
        pl = diagram(ss, pw);
      }
      var allOk = true;
      for (var t0 = 0; t0 < n; t0++) { if (!pl[t0] || pl[t0].length < 3) { allOk = false; break; } }
      polys = pl; bestSites = ss;
      if (allOk) break;
    }
    sites = bestSites;
    var res = [];
    for (var q = 0; q < n; q++) { var w = wrap(polys[q], items[q]); if (w) res.push(w); }
    return res;
  }

  /* ---------- 层级取数与父级多边形 ---------- */
  function staticItems(d, k, city, county, town) {
    if (d === 1) return citiesOfProvince(k);
    if (d === 2) return countiesOfCity(k, city);
    if (d === 3) return townsOfCounty(k, city, county);
    /* 0.18.55 全量村级：乡级再往下一级是该乡镇的村（社区），由 HX.village 全量生成 */
    var V = (typeof window !== "undefined" && window.HX && window.HX.village) ? window.HX.village : null;
    return V ? V.itemsFor(k, city, county, town) : [];
  }
  function parentOf(d, k, city, county, town) {
    if (d === 1) {
      var pr = GEO_PROVS.filter(function (x) { return x.k === k; })[0];
      var best = null, ba = -1;
      ((pr && pr.polys) || []).forEach(function (p) {
        var a = Math.abs(polyArea(p));
        if (a > ba) { ba = a; best = p; }
      });
      return best || null;
    }
    var up, name = d === 2 ? city : (d === 3 ? county : town);
    if (d === 2) up = geoCells(1, k, null, null);
    else if (d === 3) up = geoCells(2, k, city, null);
    else up = geoCells(3, k, city, county, null);
    for (var i = 0; i < up.length; i++) if (up[i].t.n === name) return up[i].pts;
    return null;
  }
  function geoCells(d, k, city, county, town) {
    var key = "g|" + d + "|" + k + "|" + (city || "") + "|" + (county || "") + (d === 4 ? "|" + (town || "") : "");
    if (CACHE[key]) return CACHE[key];
    var items = staticItems(d, k, city, county, town).slice();
    var parent = parentOf(d, k, city, county, town);
    if (!parent || !items.length) { CACHE[key] = []; return []; }
    var seed = "gd|" + d + "|" + k + "|" + (city || "") + "|" + (county || "") + "|" + (d === 4 ? (town || "") + "|" : "") + items.map(function (e) { return e.n; }).join(",");
    var anchor = null, ai = 0;
    if (d === 1) {
      for (var i = 0; i < items.length; i++) if (isProvincialCapital(items[i].n)) { ai = i; break; }
      var pr = GEO_PROVS.filter(function (x) { return x.k === k; })[0];
      anchor = pr ? (pr.dot || pr.label) : null;
    } else if (d >= 3) {
      for (var j = 0; j < items.length; j++) if (items[j].seat) { ai = j; break; }
    }
    if (ai > 0) { var tmp = items[0]; items[0] = items[ai]; items[ai] = tmp; }
    var cells = partition(parent, items, seed, anchor);
    CACHE[key] = cells;
    return cells;
  }
  /* 给当前这一层配上活数据（GDP/人口按当前年份），并补上地名标记 */
  function cells(d, k, city, county, items, town) {
    var g = geoCells(d, k, city, county, town);
    items = items || [];
    var mp = 0, np = 0, npop = 0;
    items.forEach(function (e) {
      var pc = e.pop > 0 ? e.gdp / e.pop : 0;
      if (pc > 0) { mp += pc; np++; }
      npop += e.pop || 0;
    });
    var meanPc = np ? mp / np : 0, meanPop = items.length ? npop / items.length : 0;
    return g.map(function (c) {
      var live = null;
      for (var i = 0; i < items.length; i++) if (items[i].n === c.t.n) { live = items[i]; break; }
      var src = live || c.t;
      var pc = src.pop > 0 ? src.gdp / src.pop : 0;
      var tag = (live && live.tag) || src.tag || "";
      if (!tag && d === 1 && isProvincialCapital(src.n)) tag = "省会";
      if (!tag && d === 3 && src.seat) tag = "城关";
      var t = {
        n: c.t.n, gdp: src.gdp, pop: src.pop, pc: pc,
        seat: !!src.seat, form: src.form || (d === 3 ? townFormOf(src.n) : ""), tag: tag,
        band: econBand(meanPc > 0 && pc > 0 ? pc / meanPc : 1),
        popRatio: meanPop > 0 ? (src.pop || 0) / meanPop : 1
      };
      return { t: t, pts: c.pts, d: c.d, x: c.x, y: c.y, w: c.w, h: c.h, cx: c.cx, cy: c.cy, area: c.area };
    });
  }

  /* ---------- 工地 / 设施 / 本级态势：与旧图同一口径，只是压在新地块上 ---------- */
  function decorate(cs, d, ctx) {
    if (!G || !G.juris || ctx.pick) return;
    var site = (typeof projGeoSite === "function") ? projGeoSite() : null;
    var pn = (typeof projActiveCount === "function") ? projActiveCount() : 0;
    var target = site ? (d === 1 ? site.city : (d === 2 ? site.county : (d === 3 ? site.town : null))) : null;
    cs.forEach(function (c) {
      if (target && pn && c.t.n === target) c.t.projN = pn;
      if (d <= 3 && typeof hxFacRoster === "function" && typeof hxFacSame === "function") {
        var u = { k: ctx.k, city: d === 1 ? c.t.n : ctx.city, county: d === 2 ? c.t.n : (d === 3 ? ctx.county : null), town: d === 3 ? c.t.n : null };
        try {
          var ro = hxFacRoster(u).length, done = 0, ing = 0;
          ((G.hxFac && G.hxFac.list) || []).forEach(function (f) {
            if (f.u && hxFacSame(f.u, u)) { if (f.st === "ing") ing++; else done++; }
          });
          if (ro || done || ing) { c.t.facN = ro + done; c.t.facB = ing; }
        } catch (e) { }
      }
    });
  }
  function cellFill(t, layer) {
    if (layer === "terrain") return "rgba(0,0,0,0)";
    if (layer === "pop") {
      var r = t.popRatio;
      return r >= 1.15 ? "#7f98ab" : (r >= 1.0 ? "#9fb4bf" : (r >= 0.85 ? "#c2c9bf" : "#ded8c4"));
    }
    return t.band.c;
  }
  function layerNote(layer) {
    if (layer === "terrain") return "真底图裁到本级 · 地形晕渲与等高线按地貌示意生成（计曲线加深）· 水系为真实走向";
    if (layer === "pop") return "真底图裁到本级 · 底色越深常住人口越多 · 路网、城廓与聚落为示意";
    if (layer === "res") return "真底图裁到本级 · 经济底色 · 资源禀赋在省层看";
    if (layer === "fac") return "真底图裁到本级 · 经济底色 · 设施徽标见各地块名下";
    return "真底图裁到本级 · 地块 ≈ 经济体量 · 底色 = 人均相对同级均值 · 路网/城廓/聚落为示意";
  }
  function selfNameOf(d) {
    return (typeof pdSelfName === "function") ? pdSelfName(d) : "";
  }

  /* ============================================================
     地形栅格：世界坐标值噪声 → 分层设色 + 晕渲 + 等高线
     同一世界坐标在任何一层都是同一片山河；按父级缓存一次。
     ============================================================ */
  var NT = (function () {
    var r = new RNG(0x51E7A3), a = [], i, j, t;
    for (i = 0; i < 256; i++) a.push(i);
    for (i = 255; i > 0; i--) { j = Math.floor(r.next() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    var p = new Uint8Array(512);
    for (i = 0; i < 512; i++) p[i] = a[i & 255];
    return p;
  })();
  function vn(ix, iy) { return NT[(NT[ix & 255] + (iy & 255)) & 255] / 255; }
  function vnz(x, y) {
    var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = vn(x0, y0), b = vn(x0 + 1, y0), c = vn(x0, y0 + 1), d = vn(x0 + 1, y0 + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function elev(x, y) {
    var s = 0, amp = 0.5, f = 1 / 58, n = 0, o;
    for (o = 0; o < 6; o++) {
      s += amp * vnz(x * f + o * 19.7, y * f - o * 7.3);
      n += amp; amp *= 0.5; f *= 2.05;
    }
    var e = s / n;
    return e * 0.72 + 0.28 * Math.pow(vnz(x / 150 + 3.1, y / 150 - 1.7), 1.2);
  }
  var RAMP = [
    [0.00, 233, 234, 216], [0.16, 220, 227, 200], [0.34, 227, 221, 190],
    [0.52, 229, 211, 172], [0.70, 215, 194, 156], [0.85, 202, 177, 140],
    [1.00, 182, 156, 122]
  ];
  function rampAt(t) {
    var i = 0;
    while (i < RAMP.length - 2 && t > RAMP[i + 1][0]) i++;
    var a = RAMP[i], b = RAMP[i + 1], u = clp((t - a[0]) / (b[0] - a[0]), 0, 1);
    return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u];
  }
  function terrainRaster(key, x0, y0, ww, wh) {
    if (TR[key] !== undefined) return TR[key];
    var out = null;
    try {
      if (typeof document === "undefined") return null;
      var cw = 1020, ch = Math.round(cw * H / W);
      var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
      var ctx = cv.getContext("2d"); if (!ctx) return null;
      var gw = 255, gh = Math.round(gw * H / W);
      var stepX = ww / gw, stepY = wh / gh;
      var E = new Float32Array(gw * gh), gx, gy, mn = 9, mx = -9;
      for (gy = 0; gy < gh; gy++) {
        for (gx = 0; gx < gw; gx++) {
          var e = elev(x0 + (gx + 0.5) * stepX, y0 + (gy + 0.5) * stepY);
          E[gy * gw + gx] = e; if (e < mn) mn = e; if (e > mx) mx = e;
        }
      }
      var rng = mx - mn; if (rng < 1e-6) rng = 1;
      var img = ctx.createImageData(cw, ch), D = img.data, px, py;
      var sx = gw / cw, sy = gh / ch;
      for (py = 0; py < ch; py++) {
        var fy = (py + 0.5) * sy - 0.5; if (fy < 0) fy = 0;
        var y1 = Math.floor(fy), ty = fy - y1, y2 = Math.min(gh - 1, y1 + 1);
        if (y1 > gh - 1) y1 = gh - 1;
        for (px = 0; px < cw; px++) {
          var fx = (px + 0.5) * sx - 0.5; if (fx < 0) fx = 0;
          var x1 = Math.floor(fx), tx = fx - x1, x2 = Math.min(gw - 1, x1 + 1);
          if (x1 > gw - 1) x1 = gw - 1;
          var i00 = y1 * gw + x1, i10 = y1 * gw + x2, i01 = y2 * gw + x1, i11 = y2 * gw + x2;
          var e00 = E[i00], e10 = E[i10], e01 = E[i01], e11 = E[i11];
          var ev = (e00 * (1 - tx) + e10 * tx) * (1 - ty) + (e01 * (1 - tx) + e11 * tx) * ty;
          var ddx = (e10 - e00) * (1 - ty) + (e11 - e01) * ty;
          var ddy = (e01 - e00) * (1 - tx) + (e11 - e10) * tx;
          var t = (ev - mn) / rng; if (t < 0) t = 0; else if (t > 1) t = 1;
          var c = rampAt(t);
          var lit = 1 + (-(ddx / stepX) * 0.62 - (ddy / stepY) * 0.62) * 3.15;
          if (lit < 0.72) lit = 0.72; else if (lit > 1.24) lit = 1.24;
          var o = (py * cw + px) * 4;
          var r0 = c[0] * lit, g0 = c[1] * lit, b0 = c[2] * lit;
          D[o] = r0 > 255 ? 255 : r0; D[o + 1] = g0 > 255 ? 255 : g0; D[o + 2] = b0 > 255 ? 255 : b0; D[o + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      /* 等高线：在高程网上做行进方格，7 档，每 2 档一条计曲线 */
      var NL = 8, li, lv;
      var sxp = cw / gw, syp = ch / gh;
      for (li = 1; li < NL; li++) {
        lv = mn + rng * (li / NL);
        ctx.beginPath();
        for (gy = 0; gy < gh - 1; gy++) {
          for (gx = 0; gx < gw - 1; gx++) {
            var iA = gy * gw + gx, v0 = E[iA], v1 = E[iA + 1], v2 = E[iA + gw + 1], v3 = E[iA + gw];
            var m = (v0 >= lv ? 1 : 0) | (v1 >= lv ? 2 : 0) | (v2 >= lv ? 4 : 0) | (v3 >= lv ? 8 : 0);
            if (m === 0 || m === 15) continue;
            var tAx = (gx + (lv - v0) / ((v1 - v0) || 1e-9)) * sxp, tAy = gy * syp;
            var tBx = (gx + 1) * sxp, tBy = (gy + (lv - v1) / ((v2 - v1) || 1e-9)) * syp;
            var tDx = (gx + (lv - v3) / ((v2 - v3) || 1e-9)) * sxp, tDy = (gy + 1) * syp;
            var tEx = gx * sxp, tEy = (gy + (lv - v0) / ((v3 - v0) || 1e-9)) * syp;
            if (m === 1 || m === 14) { ctx.moveTo(tEx, tEy); ctx.lineTo(tAx, tAy); }
            else if (m === 2 || m === 13) { ctx.moveTo(tAx, tAy); ctx.lineTo(tBx, tBy); }
            else if (m === 3 || m === 12) { ctx.moveTo(tEx, tEy); ctx.lineTo(tBx, tBy); }
            else if (m === 4 || m === 11) { ctx.moveTo(tBx, tBy); ctx.lineTo(tDx, tDy); }
            else if (m === 6 || m === 9) { ctx.moveTo(tAx, tAy); ctx.lineTo(tDx, tDy); }
            else if (m === 7 || m === 8) { ctx.moveTo(tEx, tEy); ctx.lineTo(tDx, tDy); }
            else if (m === 5) { ctx.moveTo(tEx, tEy); ctx.lineTo(tAx, tAy); ctx.moveTo(tBx, tBy); ctx.lineTo(tDx, tDy); }
            else if (m === 10) { ctx.moveTo(tAx, tAy); ctx.lineTo(tBx, tBy); ctx.moveTo(tEx, tEy); ctx.lineTo(tDx, tDy); }
          }
        }
        var major = (li % 2 === 0);
        ctx.strokeStyle = major ? "rgba(106,80,50,0.40)" : "rgba(124,96,64,0.22)";
        ctx.lineWidth = major ? 1.3 : 0.8;
        ctx.stroke();
      }
      out = { url: cv.toDataURL("image/jpeg", 0.8) };
    } catch (e) { out = null; }
    TR[key] = out;
    var ks = Object.keys(TR);
    if (ks.length > 20) delete TR[ks[0]];
    return out;
  }

  /* ============================================================
     地图要素：城廓 · 路网 · 符号 · 聚落
     ============================================================ */
  function anchorOf(c) {
    if (inPoly(c.cx, c.cy, c.pts)) return [c.cx, c.cy];
    var n = c.pts.length, i, sx = 0, sy = 0;
    for (i = 0; i < n; i++) { sx += c.pts[i][0]; sy += c.pts[i][1]; }
    var mx = sx / n, my = sy / n;
    if (inPoly(mx, my, c.pts)) return [mx, my];
    var bb = polyBBox(c.pts), bx = (bb.x0 + bb.x1) / 2, by = (bb.y0 + bb.y1) / 2;
    if (inPoly(bx, by, c.pts)) return [bx, by];
    for (i = 0; i < n; i++) {
      var px = c.pts[i][0] * 0.72 + mx * 0.28, py = c.pts[i][1] * 0.72 + my * 0.28;
      if (inPoly(px, py, c.pts)) return [px, py];
    }
    return [bx, by];
  }
  function starPath(R, r) {
    var d = "";
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
      d += (i ? "L" : "M") + (Math.cos(a) * rad).toFixed(2) + "," + (Math.sin(a) * rad).toFixed(2);
    }
    return d + "Z";
  }
  /* 闭合多边形改圆滑轮廓：过各边中点、以原顶点为控制点 */
  function smoothPoly(pp) {
    var n = pp.length, d = "", i;
    function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    var m0 = mid(pp[0], pp[1]);
    d = "M" + m0[0].toFixed(1) + "," + m0[1].toFixed(1);
    for (i = 1; i <= n; i++) {
      var p = pp[i % n], q = pp[(i + 1) % n], mq = mid(p, q);
      d += "Q" + p[0].toFixed(1) + "," + p[1].toFixed(1) + " " + mq[0].toFixed(1) + "," + mq[1].toFixed(1);
    }
    return d + "Z";
  }
  var VIL_A = "上东西南北新石柳河溪岭桥湾坪塘坳青白松柏梅桃杨槐桐枫".split("");
  var VIL_B = "河溪岭桥湾坪塘坳滩岗坡林泉源渡口".split("");
  var VIL_S = ["村", "庄", "湾", "铺", "岗", "寨", "坊"];
  function vilName(r) {
    return r.pick(VIL_A) + (r.chance(0.5) ? r.pick(VIL_B) : "") + r.pick(VIL_S);
  }
  function overlayParts(cs, ctx, s, U, inv) {
    var d = ctx.d, n = cs.length, i, j;
    var an = cs.map(anchorOf);
    var blobs = [], roads = "", syms = [], vils = [], blobR = [];
    cs.forEach(function (c, idx) {
      var ax = an[idx][0], ay = an[idx][1];
      var r = new RNG(strHash("urb|" + d + "|" + c.t.n));
      var ar = Math.sqrt(Math.max(Math.abs(polyArea(c.pts)), 1e-6)) * s;
      var br = clp(ar * (d === 1 ? 0.16 : (d === 2 ? 0.2 : (d === 3 ? 0.22 : 0.19))), 4.2, d === 1 ? 22 : (d === 2 ? 14 : (d === 3 ? 11 : 8)));
      var cap = d === 1 && (c.t.tag === "省会" || isProvincialCapital(c.t.n));
      if (cap) br = Math.min(br * 1.25, 26);
      blobR.push(br);
      var pp = [], m = 9 + Math.floor(r.next() * 3), k;
      for (k = 0; k < m; k++) {
        var a = k / m * Math.PI * 2 + (r.next() - 0.5) * 0.28;
        var rr = br * (0.74 + r.next() * 0.34);
        pp.push([Math.cos(a) * rr * 1.08, Math.sin(a) * rr * 0.92]);
      }
      var bd = smoothPoly(pp);
      var st = "";
      if (d === 3 || (d === 4 && c.t.seat) || (d === 2 && c.t.seat) || (d === 1 && cap)) {
        var sr = br * 0.78, sl = [];
        var ang = r.next() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang);
        var cnt = d === 3 ? 2 : (d === 4 ? 1 : (d === 2 ? 3 : 4));
        for (k = 0; k < cnt; k++) {
          var off = (k - (cnt - 1) / 2) * sr * 0.42;
          var len = sr * (0.62 + r.next() * 0.28);
          var mx0 = ca * len, my0 = sa * len, px0 = -sa * off, py0 = ca * off;
          sl.push([px0 - mx0, py0 - my0, px0 + mx0, py0 + my0]);
          var len2 = sr * (0.5 + r.next() * 0.3), off2 = (k - (cnt - 1) / 2) * sr * 0.4;
          sl.push([-sa * len2 + ca * off2, ca * len2 + sa * off2, sa * len2 + ca * off2, -ca * len2 + sa * off2]);
        }
        st = '<path class="gd-street" d="' + sl.map(function (q) { return "M" + q[0].toFixed(1) + "," + q[1].toFixed(1) + "L" + q[2].toFixed(1) + "," + q[3].toFixed(1); }).join("") + '"/>';
      }
      blobs.push('<g class="gd-urbg" data-mx="' + r2(ax) + '" data-my="' + r2(ay) + '" transform="translate(' + r2(ax) + ',' + r2(ay) + ') scale(' + inv + ')"><path class="gd-urban" d="' + bd + '"/>' + st + '</g>');
      var sy;
      if (d === 1) {
        if (cap) sy = '<circle class="gd-sym-pin" r="7"/><circle class="gd-sym-pin in" r="5"/><path class="gd-star" d="' + starPath(3.5, 1.45) + '"/>'
          + '<path class="gd-airp" transform="translate(11,-6.5) rotate(36) scale(.8)" d="' + MP_PLANE + '"><title>机场</title></path>';
        else sy = '<circle class="gd-sym-city" r="4.4"/><circle class="gd-sym-dot" r="1.7"/>';
      } else if (d === 2) sy = '<circle class="gd-sym-cty" r="3.7"/><circle class="gd-sym-dot" r="1.4"/>';
      else if (d === 4) sy = c.t.seat ? '<circle class="gd-sym-vil" r="3.1"/><circle class="gd-sym-dot" r="1.2"/>' : '<circle class="gd-sym-vil dot" r="1.5"/>';
      else sy = c.t.seat ? '<circle class="gd-sym-town" r="3.6"/><circle class="gd-sym-dot" r="1.5"/>' : '<circle class="gd-sym-town dot" r="1.8"/>';
      syms.push('<g class="gd-symg" data-mx="' + r2(ax) + '" data-my="' + r2(ay) + '" transform="translate(' + r2(ax) + ',' + r2(ay) + ') scale(' + inv + ')">' + sy + '</g>');
    });
    /* 路网：最小生成树 + 少量联络线（让路成网不成树），每条略弯 */
    if (n >= 2) {
      function E2(a, b) { var dx = an[a][0] - an[b][0], dy = an[a][1] - an[b][1]; return Math.sqrt(dx * dx + dy * dy); }
      var edges = [], inSet = { 0: 1 }, cnt = 1, guard = 0;
      while (cnt < n && guard++ < 60) {
        var bi = -1, bj = -1, bdt = 1e18;
        for (i = 0; i < n; i++) if (inSet[i]) for (j = 0; j < n; j++) if (!inSet[j]) { var dd = E2(i, j); if (dd < bdt) { bdt = dd; bi = i; bj = j; } }
        if (bj < 0) break;
        edges.push([bi, bj]); inSet[bj] = 1; cnt++;
      }
      var rr = new RNG(strHash("roadx|" + d + "|" + ctx.k + "|" + (ctx.city || "") + "|" + (ctx.county || "")));
      function hasE(a, b) {
        for (var q = 0; q < edges.length; q++) {
          if ((edges[q][0] === a && edges[q][1] === b) || (edges[q][0] === b && edges[q][1] === a)) return true;
        }
        return false;
      }
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        if (hasE(i, j)) continue;
        var dj = E2(i, j), near = 1e18, k2;
        for (k2 = 0; k2 < n; k2++) if (k2 !== i && k2 !== j) { var dn = Math.min(E2(i, k2), E2(j, k2)); if (dn < near) near = dn; }
        if (dj < near * 1.5 && rr.chance(0.42)) edges.push([i, j]);
      }
      var rd = "";
      edges.forEach(function (e) {
        var A = an[e[0]], B = an[e[1]];
        var dx = B[0] - A[0], dy = B[1] - A[1], len = Math.sqrt(dx * dx + dy * dy) || 1e-6;
        var ux = dx / len, uy = dy / len, px = -uy, py = ux;
        var bw = (rr.next() * 0.5 + 0.1) * (rr.chance(0.5) ? 1 : -1) * Math.min(len * 0.16, 60 * U);
        var bw2 = bw * 0.32 + (rr.next() - 0.5) * len * 0.03;
        rd += "M" + r2(A[0]) + "," + r2(A[1])
          + "C" + r2(A[0] + ux * len * 0.34 + px * bw) + "," + r2(A[1] + uy * len * 0.34 + py * bw)
          + " " + r2(A[0] + ux * len * 0.68 + px * bw2) + "," + r2(A[1] + uy * len * 0.68 + py * bw2)
          + " " + r2(B[0]) + "," + r2(B[1]);
      });
      roads = '<path class="gd-road-case" vector-effect="non-scaling-stroke" d="' + rd + '"/><path class="gd-road d' + d + '" vector-effect="non-scaling-stroke" d="' + rd + '"/>';
    }
    /* 聚落点：市层零星、县层每镇若干（0.18.55 起写 HX.village 里该镇真实的村名），放大以后带村名 */
    if (d >= 2 && d !== 4) {
      var VM = (typeof window !== "undefined" && window.HX && window.HX.village) ? window.HX.village : null;
      cs.forEach(function (c, idx) {
        var ax = an[idx][0], ay = an[idx][1];
        var r = new RNG(strHash("vil|" + d + "|" + c.t.n));
        var want = d === 3 ? clp(Math.round(3 + c.t.popRatio * 3), 3, 8) : (c.t.popRatio > 1.0 ? 2 : 1);
        var realV = null;
        if (d === 3 && VM) {
          try {
            var vt = VM.forTown(ctx.k, ctx.city, ctx.county, c.t.n);
            if (vt && vt.list && vt.list.length) realV = vt.list;
          } catch (eV) { }
        }
        var bb = polyBBox(c.pts), got = [], tries = 0;
        var minEdge = 5.5 * U, minAnch = blobR[idx] * U + 7 * U, minSep = 13 * U;
        while (got.length < want && tries++ < 90) {
          var x = bb.x0 + r.next() * bb.w, y = bb.y0 + r.next() * bb.h;
          if (!inPoly(x, y, c.pts)) continue;
          if (ptSegMin(x, y, c.pts) < minEdge) continue;
          var dax = x - ax, day = y - ay;
          if (Math.sqrt(dax * dax + day * day) < minAnch) continue;
          var ok = true, q;
          for (q = 0; q < got.length; q++) {
            var gx = got[q][0] - x, gy = got[q][1] - y;
            if (Math.sqrt(gx * gx + gy * gy) < minSep) { ok = false; break; }
          }
          if (!ok) continue;
          got.push([x, y]);
          var vn = realV ? realV[got.length - 1].n : vilName(r);
          vils.push('<g class="gd-vilg" data-mx="' + r2(x) + '" data-my="' + r2(y) + '" transform="translate(' + r2(x) + ',' + r2(y) + ') scale(' + inv + ')">'
            + '<circle class="gd-vil-dot" r="1.7"/>'
            + '<text class="gd-vil-lbl" x="4" y="3" style="display:none">' + esc(vn) + '</text></g>');
        }
      });
    }
    return { blobs: blobs.join(""), roads: roads, syms: syms.join(""), vils: vils.join("") };
  }

  /* ---------- 标注摆位：按地块大小贪心避让（屏幕像素，缩放不变） ---------- */
  function ovl(x, y, w, h, b) {
    var ox = Math.min(x + w, b.x + b.w) - Math.max(x, b.x);
    var oy = Math.min(y + h, b.y + b.h) - Math.max(y, b.y);
    return (ox > 0 && oy > 0) ? ox * oy : 0;
  }
  function subParts(c, ctx) {
    var subs = [];
    var here = (!ctx.pick && G && G.juris && d_self(ctx) && c.t.n === d_self(ctx));
    if (c.t.tag) subs.push({ cls: "", t: c.t.tag });
    if (here) subs.push({ cls: "here", t: "你在这里" });
    if (c.t.projN) subs.push({ cls: "prj pd-proj", t: "工地 " + c.t.projN });
    else if (c.t.facN && ctx.d >= 2) subs.push({ cls: "fac pd-fac", t: c.t.facB ? "设施 " + c.t.facN + "·建" + c.t.facB : "设施 " + c.t.facN });
    return subs;
  }
  function labelMetrics(ctx) {
    if (ctx.d >= 3) return { name: 11.8, sub: 8.8, sep: "·", gap: 12, top: 3.2, subY: 16.5 };
    return { name: 13.5, sub: 10, sep: " · ", gap: 14, top: 3.5, subY: 18.5 };
  }
  function placeLabels(cs, ctx, s) {
    var fm = labelMetrics(ctx);
    var obst = [
      { x: W - 48, y: 6, w: 44, h: 48 },      /* 指北针 */
      { x: 12, y: H - 48, w: 154, h: 42 }     /* 比例尺 */
    ];
    /* 邻域淡名（邻镇/邻县名）也占一块，本级标注尽量不压上去 */
    siblingCells(ctx).forEach(function (c2) {
      var w2 = String(c2.t.n).length * 10 + 8, h2 = 14;
      obst.push({
        x: (c2.cx - CUR.cx) * s + W / 2 - w2 / 2,
        y: (c2.cy - CUR.cy) * s + H / 2 - h2 / 2 - 3,
        w: w2, h: h2, wgt: 1.2
      });
    });
    /* 各地块中心符号先占位，标注不压别人的城标 */
    var symR = ctx.d >= 3 ? 7 : 9;
    var hereN = d_self(ctx);
    cs.forEach(function (c) {
      var ax = (c.cx - CUR.cx) * s + W / 2, ay = (c.cy - CUR.cy) * s + H / 2;
      obst.push({ x: ax - symR, y: ay - symR, w: symR * 2, h: symR * 2, wgt: 2.2 });
    });
    /* 你在这里/已选先摆：最好的位置留给最要紧的那一格，其余按地块大小排 */
    var order = cs.map(function (c, i) { return i; }).sort(function (a, b) {
      var pa = (String(cs[a].t.n) === hereN || String(cs[a].t.n) === ctx.sel) ? 1 : 0;
      var pb = (String(cs[b].t.n) === hereN || String(cs[b].t.n) === ctx.sel) ? 1 : 0;
      return pb - pa || (cs[b].area || 0) - (cs[a].area || 0);
    });
    var pos = new Array(cs.length);
    order.forEach(function (i) {
      var c = cs[i];
      var name = String(c.t.n);
      var subs = subParts(c, ctx);
      var subTxt = subs.map(function (x) { return x.t; }).join(fm.sep);
      var w = Math.max(name.length * fm.name + 10, subTxt.length * fm.sub * 0.98 + 8);
      var h = subs.length ? (fm.subY + fm.sub + 1) : (fm.name + 2);
      var cyOff = subs.length ? 6 : -2.5;
      var sx0 = (c.cx - CUR.cx) * s + W / 2, sy0 = (c.cy - CUR.cy) * s + H / 2;
      var g = fm.gap, hy = g + h / 2;
      var cand = [
        [0, hy], [0, -hy],
        [g - 2 + w / 2, 0], [-(g - 2 + w / 2), 0],
        [w / 2 + 4, hy * 0.86], [-(w / 2 + 4), hy * 0.86],
        [w / 2 + 4, -hy * 0.86], [-(w / 2 + 4), -hy * 0.86],
        [0, hy + 18], [0, -(hy + 18)],
        [0, hy + 36], [0, -(hy + 36)],
        [w / 2 + 10, hy + 18], [-(w / 2 + 10), hy + 18],
        [w / 2 + 10, -(hy + 18)], [-(w / 2 + 10), -(hy + 18)],
        [0, hy + 54], [0, -(hy + 54)]
      ];
      var best = null, bs = 1e18, bestOv = 0;
      for (var ci = 0; ci < cand.length; ci++) {
        var bx = sx0 + cand[ci][0] - w / 2, by = sy0 + cand[ci][1] - h / 2;
        var score = ci * 0.7, ovA = 0;
        if (bx < 8) score += (8 - bx) * 40;
        if (by < 8) score += (8 - by) * 40;
        if (bx + w > W - 8) score += (bx + w - W + 8) * 40;
        if (by + h > H - 8) score += (by + h - H + 8) * 40;
        for (var k = 0; k < obst.length; k++) {
          var a = ovl(bx, by, w, h, obst[k]);
          if (a > 0) ovA += a;
          score += a * (obst[k].wgt || 6);
        }
        if (score < bs) { bs = score; best = [cand[ci][0], cand[ci][1] - cyOff]; bestOv = ovA; }
      }
      /* 实在摆不开：先把副标题藏掉只留地名，仍压着就淡一档——字号与格线不动 */
      var tight = false, faint = false;
      var wUse = w, hUse = h;
      if (subs.length && bestOv > w * h * 0.16) {
        tight = true;
        wUse = name.length * fm.name + 10; hUse = fm.name + 2;
        var bs2 = 1e18, best2 = best, ov2 = 0;
        for (var cj = 0; cj < cand.length; cj++) {
          var bx2 = sx0 + cand[cj][0] - wUse / 2, by2 = sy0 + cand[cj][1] - hUse / 2;
          var sc2 = cj * 0.7, oa2 = 0;
          if (bx2 < 8) sc2 += (8 - bx2) * 40;
          if (by2 < 8) sc2 += (8 - by2) * 40;
          if (bx2 + wUse > W - 8) sc2 += (bx2 + wUse - W + 8) * 40;
          if (by2 + hUse > H - 8) sc2 += (by2 + hUse - H + 8) * 40;
          for (var k2 = 0; k2 < obst.length; k2++) {
            var a2 = ovl(bx2, by2, wUse, hUse, obst[k2]);
            if (a2 > 0) oa2 += a2;
            sc2 += a2 * (obst[k2].wgt || 6);
          }
          if (sc2 < bs2) { bs2 = sc2; best2 = [cand[cj][0], cand[cj][1] - cyOff]; ov2 = oa2; }
        }
        best = best2;
        if (ov2 > wUse * hUse * 0.3) faint = true;
        bestOv = ov2;
      } else if (bestOv > w * h * 0.3) faint = true;
      pos[i] = { dx: best[0], dy: best[1], tight: tight, faint: faint };
      obst.push({ x: sx0 + best[0] - wUse / 2, y: sy0 + best[1] + cyOff - hUse / 2, w: wUse, h: hUse });
    });
    return pos;
  }

  /* ---------- 标注：名字 / 建制 / 工地与设施 / 你在这里 ---------- */
  function labelHtml(c, ctx, inv, pl) {
    var on = c.t.n === ctx.sel;
    var tip = c.t.n + ' · GDP ' + fmtGdp(c.t.gdp) + ' · 人均 ' + (Math.round(c.t.pc * 10) / 10)
      + (c.t.tag ? (' · ' + c.t.tag) : (c.t.seat ? ' · 城关所在' : '')) + (on ? ' · 已选' : '');
    if (c.t.projN) tip += ' · 工地 ' + c.t.projN;
    if (c.t.facN) tip += ' · 设施 ' + c.t.facN;
    var fm = labelMetrics(ctx);
    var g = [];
    var cls = 'gd-lblg' + (pl && pl.tight ? ' tight' : '') + (pl && pl.faint ? ' faint' : '');
    g.push('<g class="' + cls + '" data-n="' + esc(c.t.n) + '" data-mx="' + r2(c.cx) + '" data-my="' + r2(c.cy) + '" transform="translate(' + r2(c.cx) + ',' + r2(c.cy) + ') scale(' + inv + ')"'
      + (ctx.fn ? ' onclick="' + ctx.fn + '(\'' + esc(c.t.n) + '\')"' : '') + ' pointer-events="' + (ctx.fn ? 'all' : 'none') + '">');
    g.push('<title>' + esc(tip) + '</title>');
    g.push('<g transform="translate(' + r2(pl ? pl.dx : 0) + ',' + r2(pl ? pl.dy : 0) + ')">');
    if (on) g.push('<rect class="gd-onplate" x="' + (-(String(c.t.n).length * fm.name + 14) / 2) + '" y="-13" width="' + (String(c.t.n).length * fm.name + 14) + '" height="20" rx="5"/>');
    g.push('<text class="gd-name' + (on ? ' on' : '') + '" y="' + fm.top + '" text-anchor="middle">' + esc(c.t.n) + '</text>');
    var subs = subParts(c, ctx);
    if (subs.length) {
      var ss = subs.map(function (x) { return '<tspan' + (x.cls ? ' class="' + x.cls + '"' : '') + '>' + esc(x.t) + '</tspan>'; }).join('<tspan class="sep">' + fm.sep + '</tspan>');
      g.push('<text class="gd-sub" y="' + fm.subY + '" text-anchor="middle">' + ss + '</text>');
    }
    g.push('</g></g>');
    return g.join("");
  }
  function d_self(ctx) { return selfNameOf(ctx.d); }

  /* ---------- 图饰：比例尺与指北针（屏幕像素） ---------- */
  function furnHtml(s) {
    var pxPerKm = s / KM_PER_U;
    var nice = [1, 2, 5, 10, 20, 25, 50, 100, 150, 200, 300, 500, 1000, 2000];
    var km = 0, i;
    for (i = 0; i < nice.length; i++) { if (nice[i] * pxPerKm >= 54 && nice[i] * pxPerKm <= 124) { km = nice[i]; break; } }
    if (!km) {
      var bd = 1e9;
      for (i = 0; i < nice.length; i++) { var dd = Math.abs(nice[i] * pxPerKm - 86); if (dd < bd) { bd = dd; km = nice[i]; } }
    }
    var L = km * pxPerKm, x0 = 26, y0 = H - 24, sh = 5;
    var sb = [];
    sb.push('<g class="gd-furn" pointer-events="none">');
    sb.push('<g class="gd-scale" transform="translate(' + x0 + ',' + (y0 - 20) + ')">');
    sb.push('<rect class="gd-scale-bg" x="-8" y="-18" width="' + r2(L + 40) + '" height="38" rx="6"/>');
    for (i = 0; i < 4; i++) sb.push('<rect class="gd-scale-seg' + (i % 2 ? ' alt' : '') + '" x="' + r2(i * L / 4) + '" y="0" width="' + r2(L / 4) + '" height="' + sh + '"/>');
    sb.push('<rect class="gd-scale-box" x="0" y="0" width="' + r2(L) + '" height="' + sh + '"/>');
    sb.push('<text class="gd-scale-t" x="0" y="-6">0</text>');
    sb.push('<text class="gd-scale-t" x="' + r2(L) + '" y="-6" text-anchor="end">' + km + ' 公里</text>');
    sb.push('</g>');
    sb.push('<g class="gd-north" transform="translate(' + (W - 30) + ',40)">');
    sb.push('<circle class="gd-north-bg" r="15"/>');
    sb.push('<path class="gd-north-n" d="M0,-9 L-4,7 L0,3 Z"/><path class="gd-north-s" d="M0,-9 L4,7 L0,3 Z"/>');
    sb.push('<text class="gd-north-t" x="0" y="-18" text-anchor="middle">北</text>');
    sb.push('</g></g>');
    return sb.join("");
  }

  /* ---------- 邻域：这一层的同级邻居（市层邻市 / 县层邻县 / 乡层邻乡） ---------- */
  function siblingCells(ctx) {
    if (ctx.d === 2) return geoCells(1, ctx.k, null, null).filter(function (c) { return c.t.n !== ctx.city; });
    if (ctx.d === 3) return geoCells(2, ctx.k, ctx.city, null).filter(function (c) { return c.t.n !== ctx.county; });
    if (ctx.d === 4) return geoCells(3, ctx.k, ctx.city, ctx.county, null).filter(function (c) { return c.t.n !== ctx.town; });
    return [];
  }

  /* ---------- 角标与流向线：画在屏幕像素里（外层再 scale(inv) 抵消视图缩放） ---------- */
  /* 线画在"静止时的屏幕像素"里：外层 #gd-view 有 translate(T)·scale(S)，
     内层再 translate(-T/S)·scale(1/S) 才能把 p 落到 T + S·(-T/S + p/S) = p。 */
  function flowTr(s) {
    var S = s * VIEW.z;
    var Tx = W / 2 + VIEW.px - CUR.cx * S, Ty = H / 2 + VIEW.py - CUR.cy * S;
    return "translate(" + (-Tx / S).toFixed(4) + "," + (-Ty / S).toFixed(4) + ") scale(" + (1 / S).toFixed(4) + ")";
  }
  function flowHtml(cs, ctx, s) {
    var g = [];
    var ftr = flowTr(s);
    var selC = null, selfC = null;
    cs.forEach(function (c) {
      if (c.t.n === ctx.sel) selC = c;
      if (ctx.d && c.t.n === d_self(ctx)) selfC = c;
    });
    function ticksFor(c) {
      if (!c) return "";
      var x = c.x * s + 5, y = c.y * s + 5, w = Math.max(c.w * s - 10, 8), h = Math.max(c.h * s - 10, 8);
      var t = Math.max(6, Math.min(11, w / 4, h / 4));
      var dd = "";
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(function (p) {
        dd += 'M' + (p[0] + p[2] * t).toFixed(1) + ',' + p[1].toFixed(1) + 'H' + p[0].toFixed(1) + 'V' + (p[1] + p[3] * t).toFixed(1);
      });
      return '<path class="gd-tick-p" d="' + dd + '"/>';
    }
    if (ctx.pick) {
      return '<g class="mp-flow" transform="' + ftr + '" pointer-events="none">' + ticksFor(selC) + '</g>';
    }
    /* 顶部锚点（屏幕相对坐标，外乘 s） */
    function topOf(c) { return [(c.cx) * s, (c.y + c.h * 0.28) * s]; }
    var inner = [];
    inner.push(ticksFor(selfC));
    var plan = (typeof pdFlowPlan === "function") ? pdFlowPlan(cs, ctx.d) : null;
    if (plan && plan.self && plan.src) {
      var A = topOf(plan.src), S = topOf(plan.self);
      var bow = 16;
      inner.push('<path class="mp-case" d="' + mpArc(A, S, bow) + '"/><path class="mp-doc" d="' + mpArc(A, S, bow) + '"/>');
      inner.push(mpArrowHead(A, S, bow, "mp-doc-head"));
      var ap = (G.appointments || []), rec = ap.length ? ap[ap.length - 1] : null;
      var close = Math.abs(S[0] - A[0]) < 110 && Math.abs(S[1] - A[1]) < 46;
      var q = close ? mpArcPt(A, S, bow, 0.5) : mpArcPt(A, S, bow, 0.14);
      inner.push('<text class="mp-flow-lbl doc" x="' + r2(q[0]) + '" y="' + r2(q[1] - (close ? 9 : 5)) + '">'
        + esc(rec ? docShort(rec.file) : "公文") + '</text>');
      if (plan.fund) {
        var Fa = [(plan.src.cx) * s, (plan.src.y + plan.src.h * 0.42) * s];
        var Fs = [(plan.self.cx) * s, (plan.self.y + plan.self.h * 0.42) * s];
        var from = plan.fund > 0 ? Fs : Fa, to = plan.fund > 0 ? Fa : Fs;
        var dd2 = mpArc(from, to, -bow);
        inner.push('<path class="mp-case" d="' + dd2 + '"/><path class="mp-fund" stroke-width="'
          + (1.6 + Math.min(2.2, (Math.abs(plan.fund) - 1) * 3)).toFixed(2) + '" d="' + dd2 + '"/>');
        inner.push(mpArrowHead(from, to, -bow, "mp-fund-head"));
        var m = close ? mpArcPt(from, to, -bow, 0.5) : mpArcPt(from, to, -bow, (plan.fund > 0 ? 0.12 : 0.88));
        inner.push('<text class="mp-flow-lbl fund" x="' + r2(m[0]) + '" y="' + r2(m[1] - 8) + '">'
          + (plan.fund > 0 ? "净上解" : "净补助") + '</text>');
      }
    }
    return '<g class="mp-flow" transform="' + ftr + '" pointer-events="none">' + inner.join("") + '</g>';
  }

  /* ---------- 视图：缩放 / 拖动 / 复位（同全国图一副手势） ---------- */
  function viewTr(z) {
    if (!CUR) return "";
    var s = CUR.s * z;
    return "translate(" + (W / 2 + VIEW.px - CUR.cx * s).toFixed(2) + "," + (H / 2 + VIEW.py - CUR.cy * s).toFixed(2) + ") scale(" + s.toFixed(4) + ")";
  }
  function reduced() { try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function stopAnim() { if (VIEW_ANIM) { cancelAnimationFrame(VIEW_ANIM); VIEW_ANIM = null; } }
  function animateTo(z, ms) {
    stopAnim();
    if (reduced() || !ms) { VIEW.z = z; VIEW.px = 0; VIEW.py = 0; clampView(); applyView(); return; }
    var z0 = VIEW.z, x0 = VIEW.px, y0 = VIEW.py, t0 = 0;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      VIEW.z = z0 + (z - z0) * e; VIEW.px = x0 * (1 - e); VIEW.py = y0 * (1 - e);
      applyView();
      if (k < 1) VIEW_ANIM = requestAnimationFrame(step);
      else { VIEW_ANIM = null; VIEW.z = z; VIEW.px = 0; VIEW.py = 0; clampView(); applyView(); }
    }
    VIEW_ANIM = requestAnimationFrame(step);
  }
  function applyView() {
    if (!CUR) return;
    var svg = document.getElementById("gd-map-svg"); if (!svg) return;
    var g = document.getElementById("gd-view");
    if (g) g.setAttribute("transform", viewTr(VIEW.z));
    var inv = (1 / (CUR.s * VIEW.z)).toFixed(4);
    var lbls = svg.querySelectorAll(".gd-lblg,.gd-symg,.gd-urbg,.gd-vilg,.gd-ctx-lbl,.gd-hwtag");
    for (var i = 0; i < lbls.length; i++) {
      var e = lbls[i];
      e.setAttribute("transform", "translate(" + e.getAttribute("data-mx") + "," + e.getAttribute("data-my") + ") scale(" + inv + ")");
    }
    var vl = svg.querySelectorAll(".gd-vil-lbl"), showV = VIEW.z >= 1.5;
    for (var k = 0; k < vl.length; k++) vl[k].style.display = showV ? "" : "none";
    var fl = svg.querySelectorAll("#gd-view > .mp-flow");
    for (var j = 0; j < fl.length; j++) fl[j].setAttribute("transform", flowTr(CUR.s));
    var zv = document.getElementById("gd-zoom-val"); if (zv) zv.textContent = VIEW.z.toFixed(1) + "×";
    var dp = document.getElementById("gd-depth");
    if (dp) dp.textContent = CUR.d === 1 ? (VIEW.z >= 2.6 ? "放大到 3.4× 自动进市" : "省内看地市")
      : CUR.d === 2 ? (VIEW.z >= 2.6 ? "放大到 3.4× 自动进县" : "市内看县区")
      : CUR.d === 3 ? "县内看乡镇（街道）" : "乡镇看村（社区）";
  }
  function clampView() {
    VIEW.z = clp(VIEW.z, 1, 4);
    var mx = W * (VIEW.z - 1) * 0.5 + 30, my = H * (VIEW.z - 1) * 0.5 + 30;
    VIEW.px = clp(VIEW.px, -mx, mx); VIEW.py = clp(VIEW.py, -my, my);
  }
  function zoomAt(f, vx, vy) {
    if (!CUR) return;
    stopAnim();
    var z0 = VIEW.z, z1 = z0 * f;
    /* 缩到本层边界还继续往回缩：自然退回上一级，而不是卡在 1× */
    if (z1 < 0.94 && CUR.d >= 1) {
      if (Date.now() < EXITLOCK) return true;
      EXITLOCK = Date.now() + 900;
      try { window.__hxMapDive = { s: CUR.s * VIEW.z, t: Date.now(), k: CUR.k }; } catch (e) { }
      if (CUR.pick) {
        if (typeof homeDrillGo === "function") homeDrillGo(CUR.d - 1);
        return true;
      }
      if (typeof mapUp === "function") mapUp();
      return true;
    }
    z1 = clp(z1, 1, 4);
    if (Math.abs(z1 - z0) < 0.001) return false;
    if (vx === undefined || vx === null) { vx = W / 2; vy = H / 2; }
    var s = CUR.s;
    var gx = CUR.cx + (vx - W / 2 - VIEW.px) / (s * z0);
    var gy = CUR.cy + (vy - H / 2 - VIEW.py) / (s * z0);
    VIEW.z = z1;
    VIEW.px = vx - W / 2 - (gx - CUR.cx) * s * z1;
    VIEW.py = vy - H / 2 - (gy - CUR.cy) * s * z1;
    clampView(); applyView();
    return false;
  }
  function svgPt(svg, ev) {
    var r = svg.getBoundingClientRect();
    return [(ev.clientX - r.left) / (r.width || 1) * W, (ev.clientY - r.top) / (r.height || 1) * H];
  }
  function down(ev) {
    var svg = ev.currentTarget;
    if (!svg || !svg.getBoundingClientRect) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    var p = svgPt(svg, ev);
    stopAnim();
    DRAG = { svg: svg, x: p[0], y: p[1], px: VIEW.px, py: VIEW.py, moved: false };
    try { svg.setPointerCapture(ev.pointerId); } catch (e) { }
  }
  function move(ev) {
    var d = DRAG; if (!d) return;
    var p = svgPt(d.svg, ev), dx = p[0] - d.x, dy = p[1] - d.y;
    if (!d.moved) { if (Math.sqrt(dx * dx + dy * dy) < 4) return; d.moved = true; }
    VIEW.px = d.px + dx; VIEW.py = d.py + dy;
    clampView(); applyView();
    if (ev.cancelable) ev.preventDefault();
  }
  function up(ev) {
    var d = DRAG; if (!d) return;
    DRAG = null;
    try { d.svg.releasePointerCapture(ev.pointerId); } catch (e) { }
    if (d.moved) { NOCLICK = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); }
    else if (ev && ev.pointerType !== "touch") {
      try {
        var el = document.elementFromPoint(ev.clientX, ev.clientY);
        var t = el && el.closest ? el.closest("[onclick]") : null;
        if (t && t.closest && t.closest("#gd-map-svg")) t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      } catch (e2) { }
    }
  }
  /* 连续滚轮从省一路放大到市、再到县时，进市那一下会把 EXITLOCK 锁 1.2 秒；
     锁未到期就返回，会让紧接着滚到阈值的情况再也进不去县。
     这里改成：锁未到期就排队等它到期再判一次，而不是直接放弃。 */
  function diveTick() {
    AUTO_TIMER = 0;
    if (!CUR || CUR.d < 1 || VIEW.z < 3.35 || !CUR.fn) return;
    var maxD = CUR.pick ? (typeof drillDepth === "function" ? drillDepth() : 3) : 3;
    if (CUR.d >= maxD) return;
    if (Date.now() < EXITLOCK) {
      AUTO_TIMER = setTimeout(diveTick, EXITLOCK - Date.now() + 40);
      return;
    }
    var el = LASTPT && document.elementFromPoint(LASTPT[0], LASTPT[1]);
    var lb = el && el.closest ? el.closest(".gd-lblg") : null;
    var nm = lb && lb.getAttribute("data-n");
    if (!nm && el && el.closest) { var ce = el.closest(".gd-cell"); if (ce) nm = ce.getAttribute("data-n"); }
    if (!nm && LASTLB && LASTPT && LBPT && Math.abs(LASTPT[0] - LBPT[0]) < 6 && Math.abs(LASTPT[1] - LBPT[1]) < 6) nm = LASTLB;
    if (!nm) return;
    EXITLOCK = Date.now() + 1200;
    try { window.__hxMapDive = { s: CUR.s * VIEW.z, t: Date.now(), k: CUR.k }; } catch (e) { }
    if (typeof window[CUR.fn] === "function") window[CUR.fn](nm);
  }
  function wheel(ev) {
    var t = ev.target;
    if (!t || !t.closest || !t.closest("#gd-map-svg")) return;
    ev.preventDefault();
    var svg = document.getElementById("gd-map-svg"), p = svgPt(svg, ev);
    LASTPT = [ev.clientX, ev.clientY];
    /* 记下滚轮前压在指针下的地名：放大后标注会随锚点漂开几个像素，进层时仍按最初指向的那一格 */
    var hit0 = ev.target && ev.target.closest ? ev.target.closest(".gd-lblg") : null;
    var n0 = hit0 && hit0.getAttribute("data-n");
    if (n0) { LASTLB = n0; LBPT = [ev.clientX, ev.clientY]; }
    else if (LBPT && (Math.abs(ev.clientX - LBPT[0]) > 4 || Math.abs(ev.clientY - LBPT[1]) > 4)) { LASTLB = null; LBPT = null; }
    var exited = zoomAt(Math.exp(-ev.deltaY * 0.0014), p[0], p[1]);
    if (AUTO_TIMER) { clearTimeout(AUTO_TIMER); AUTO_TIMER = 0; }
    if (exited) { LASTLB = null; LBPT = null; return; }
    AUTO_TIMER = setTimeout(diveTick, 240);
  }
  document.addEventListener("wheel", wheel, { passive: false });
  /* 拖完松手那一下的 click 不算"点选"；程序合成的 click（isTrusted=false）不拦 */
  document.addEventListener("click", function (ev) {
    if (ev.isTrusted && Date.now() - NOCLICK < 240 && ev.target && ev.target.closest && ev.target.closest("#gd-map-svg")) {
      ev.stopPropagation(); ev.preventDefault();
    }
  }, true);

  /* ---------- 主入口：返回 {html, legend, cells, projN, facN} ---------- */
  function render(opts) {
    opts = opts || {};
    var ctx = { k: opts.k, city: opts.city || null, county: opts.county || null, town: opts.town || null, d: opts.d || 1, fn: opts.fn || "", sel: opts.sel || "", pick: !!opts.pick, items: opts.items || [] };
    var cs = cells(ctx.d, ctx.k, ctx.city, ctx.county, ctx.items, ctx.town);
    if (!cs.length) return { html: '<div class="empty">这一级还没有可画的地方。</div>', legend: "", cells: [], projN: 0, facN: 0 };
    decorate(cs, ctx.d, ctx);
    var par = parentOf(ctx.d, ctx.k, ctx.city, ctx.county, ctx.town);
    if (!par || par.length < 3) return { html: '<div class="empty">这块地方找不到地域底图。</div>', legend: "", cells: cs, projN: 0, facN: 0 };
    var pb = polyBBox(par), pcx = (pb.x0 + pb.x1) / 2, pcy = (pb.y0 + pb.y1) / 2;
    var padK = ctx.d >= 2 ? 0.08 : 0.12, padC = ctx.d >= 2 ? 4 : 6;
    var padX = pb.w * padK + padC, padY = pb.h * padK + padC;
    var s = Math.min(W / (pb.w + padX * 2), H / (pb.h + padY * 2));
    if (!isFinite(s) || s <= 0) s = 1;
    var inh = null;
    try {
      var dv = window.__hxMapDive;
      if (dv && dv.s > 0 && Date.now() - dv.t < 2600) inh = clp(dv.s / s, 0.5, 1.28);
      window.__hxMapDive = null;
    } catch (e) { }
    VIEW.z = inh == null ? 1 : inh; VIEW.px = 0; VIEW.py = 0;
    CUR = { k: ctx.k, s: s, cx: pcx, cy: pcy, par: par, parD: polyStr(par), d: ctx.d, pick: !!ctx.pick, fn: ctx.fn || "" };
    var inv = (1 / (s * VIEW.z)).toFixed(4);
    var U = 1 / s;
    var layer = (typeof _mpLayer !== "undefined") ? _mpLayer : "econ";
    var geo = (typeof GEO_BASE !== "undefined" && GEO_BASE) || { W: 960, H: 1034, rivers: [], lakes: [] };
    /* 地形栅格：覆盖整个视窗的世界矩形，按父级缓存 */
    var vx0 = pcx - (W / 2) / s, vy0 = pcy - (H / 2) / s, vw = W / s, vh = H / s;
    var trKey = ctx.d + "|" + ctx.k + "|" + (ctx.city || "") + "|" + (ctx.county || "") + (ctx.d === 4 ? "|" + (ctx.town || "") : "");
    var tr = terrainRaster(trKey, vx0, vy0, vw, vh);
    var hillImg = tr
      ? '<image class="mp-hill" href="' + tr.url + '" x="' + r2(vx0) + '" y="' + r2(vy0) + '" width="' + r2(vw) + '" height="' + r2(vh) + '" preserveAspectRatio="none"/>'
      : '<image class="mp-hill" href="' + geo.hill.png + '" x="0" y="0" width="' + geo.W + '" height="' + geo.H + '" preserveAspectRatio="none"/>';
    /* 地块之上的晕渲：设色半透明，靠这层把起伏压回来 */
    var shadeImg = tr
      ? '<image class="mp-shade" href="' + tr.url + '" x="' + r2(vx0) + '" y="' + r2(vy0) + '" width="' + r2(vw) + '" height="' + r2(vh) + '" preserveAspectRatio="none"/>'
      : '<image class="mp-shade" href="' + geo.hill.png + '" x="0" y="0" width="' + geo.W + '" height="' + geo.H + '" preserveAspectRatio="none"/>';
    var g = [];
    g.push(mpDefsSvg());
    g.push('<defs><clipPath id="gd-parent-clip"><path d="' + CUR.parD + '"/></clipPath></defs>');
    g.push('<rect class="mp-sea-bg" x="0" y="0" width="' + W + '" height="' + H + '"/>');
    g.push('<path class="mp-grat" d="' + mpGraticule() + '"/>');
    g.push('<g id="gd-view" transform="' + viewTr(1) + '">');
    /* 一、邻域：整幅陆地压淡，露一圈邻居，标出这一块在什么位置 */
    g.push('<g class="gd-ctx">');
    g.push('<path class="mp-land gd-ctx-land" d="' + GEO_LAND_PATH + '"/>');
    g.push('<g clip-path="url(#mp-land-clip)">' + hillImg + '</g>');
    (geo.lakes || []).forEach(function (l) { g.push('<path class="mp-lake" vector-effect="non-scaling-stroke" d="' + mpPathOf(l.pts) + '"/>'); });
    (geo.rivers || []).forEach(function (rv) {
      g.push('<path class="mp-river" vector-effect="non-scaling-stroke" style="stroke-width:' + (rv.w * 2.3).toFixed(2) + '" d="M' + rv.pts.map(function (q) { return q[0] + "," + q[1]; }).join("L") + '"/>');
    });
    g.push('<g clip-path="url(#mp-land-clip)">');
    MAP_REGIONS.forEach(function (p) {
      var sh = GEO_SHAPES[p.k]; if (!sh) return;
      g.push('<path class="mp-bord gd-ctx-bord" vector-effect="non-scaling-stroke" d="' + sh.d + '"/>');
    });
    /* 同级邻居（市层邻市 / 县层邻县）：虚线界 + 淡名；省层给邻省淡名 */
    siblingCells(ctx).forEach(function (c2) {
      g.push('<path class="gd-ctx-sib" d="' + c2.d + '"/>');
      if (ctx.d >= 2) g.push('<g class="gd-ctx-lbl" data-mx="' + r2(c2.cx) + '" data-my="' + r2(c2.cy) + '" transform="translate(' + r2(c2.cx) + ',' + r2(c2.cy) + ') scale(' + inv + ')"><text font-size="10" y="3" text-anchor="middle">' + esc(c2.t.n) + '</text></g>');
    });
    if (inh != null) setTimeout(function () { animateTo(1, 420); }, 60);
    if (ctx.d === 1) {
      MAP_REGIONS.forEach(function (p) {
        if (p.k === ctx.k) return;
        var sh = GEO_SHAPES[p.k]; if (!sh) return;
        g.push('<g class="gd-ctx-lbl" data-mx="' + r2(sh.c[0]) + '" data-my="' + r2(sh.c[1]) + '" transform="translate(' + r2(sh.c[0]) + ',' + r2(sh.c[1]) + ') scale(' + inv + ')"><text font-size="11" y="3" text-anchor="middle">' + esc(p.n) + '</text></g>');
      });
    }
    g.push('</g></g>');
    /* 二、本级：同一幅真地形裁到父级地域；水系 → 地块 → 城廓/路网/符号/聚落 → 选线 */
    g.push('<g clip-path="url(#gd-parent-clip)">');
    g.push('<path class="mp-land" d="' + GEO_LAND_PATH + '"/>');
    g.push('<g clip-path="url(#mp-land-clip)">' + hillImg + '</g>');
    (geo.lakes || []).forEach(function (l) { g.push('<path class="mp-lake" vector-effect="non-scaling-stroke" d="' + mpPathOf(l.pts) + '"><title>' + esc(l.n || "湖泊") + '</title></path>'); });
    (geo.rivers || []).forEach(function (rv) {
      g.push('<path class="mp-river" vector-effect="non-scaling-stroke" style="stroke-width:' + (rv.w * 2.3).toFixed(2) + '" d="M' + rv.pts.map(function (q) { return q[0] + "," + q[1]; }).join("L") + '"/>');
    });
    g.push('<g clip-path="url(#mp-land-clip)">');
    cs.forEach(function (c) {
      var on = c.t.n === ctx.sel;
      var tip = c.t.n + ' · GDP ' + fmtGdp(c.t.gdp) + ' · 人均 ' + (Math.round(c.t.pc * 10) / 10)
        + (c.t.tag ? (' · ' + c.t.tag) : '') + (on ? ' · 已选' : '');
      g.push('<path class="gd-cell' + (on ? ' on' : '') + '" data-n="' + esc(c.t.n) + '" fill="' + cellFill(c.t, layer) + '" d="' + c.d + '"'
        + (ctx.fn ? (' onclick="' + ctx.fn + '(\'' + esc(c.t.n) + '\')"') : '') + '><title>' + esc(tip) + '</title></path>');
    });
    var ovp = overlayParts(cs, ctx, s, U, inv);
    g.push(shadeImg);
    g.push(ovp.blobs); g.push(ovp.roads); g.push(ovp.syms);
    var selc = null; cs.forEach(function (c) { if (c.t.n === ctx.sel) selc = c; });
    /* 企业定位（REQ-M10）：从企业页「在地图上看看」进来时，把这家企业钉在它所在的格子上 */
    try {
      if (typeof G !== "undefined" && G && G.mapSel && G.mapSel.focusEnt && window.HX && HX.macro && HX.macro.findEnterprise) {
        var fen = HX.macro.findEnterprise(G, G.mapSel.focusEnt);
        if (fen) {
          var want = ctx.d >= 4 ? fen.village : ctx.d >= 3 ? fen.town : ctx.d >= 2 ? fen.county : fen.city;
          var hitc = null;
          cs.forEach(function (c) { if (!hitc && want && c.t.n === want) hitc = c; });
          if (!hitc && ctx.d >= 2) hitc = cs[0];
          if (hitc) {
            g.push('<g class="gd-entpin" data-ent="' + esc(fen.id) + '" data-mx="' + r2(hitc.cx) + '" data-my="' + r2(hitc.cy) + '" transform="translate(' + r2(hitc.cx) + ',' + r2(hitc.cy) + ') scale(' + inv + ')">'
              + '<path class="gd-entpin-head" d="M0,-18 C7.6,-18 11,-11 9.8,-5.4 C8.6,-1 3.4,5.4 0,10 C-3.4,5.4 -8.6,-1 -9.8,-5.4 C-11,-11 -7.6,-18 0,-18Z"/>'
              + '<circle class="gd-entpin-dot" cx="0" cy="-7" r="2.8"/>'
              + '<text class="gd-entpin-lbl" y="27" text-anchor="middle">' + esc(fen.name) + '</text></g>');
          }
        }
      }
    } catch (eEnt) { }
    if (selc) g.push('<path class="gd-sel" d="' + selc.d + '"/>');
    /* V8-4/0.18.56：普通公路网图层（高速/国道/省道/县道/乡道/村道）＋ 省级铁路线路与车站，同一投影、随缩放拖动 */
    try {
      if (typeof window !== "undefined" && window.HX && window.HX.transport && window.HX.transport.mapOverlaySvg) {
        var trOv = window.HX.transport.mapOverlaySvg(ctx.d, ctx.k, ctx.city, cs, ctx.county, ctx.town, inv);
        if (trOv) g.push(trOv);
      }
    } catch (eTr) { }
    g.push('</g>');
    g.push('<path class="gd-par-bord" d="' + CUR.parD + '"/>');
    g.push('</g>');
    /* 三、标注与线（聚落放在裁剪组外：点仍落在格内，村名可越界不被裁半截） */
    g.push(ovp.vils);
    var places = placeLabels(cs, ctx, s);
    cs.forEach(function (c, i2) { g.push(labelHtml(c, ctx, inv, places[i2])); });
    g.push(flowHtml(cs, ctx, s));
    g.push('</g>');
    g.push(furnHtml(s));
    g.push(mpSealSvg());
    g.push('<rect class="mp-frame" x="4" y="4" width="672" height="472" rx="8"/>');
    var aria = "本地地图：海岸线与水系为真实自然地理数据，地形晕渲与等高线按地貌示意生成；行政边界、地名、区划与道路为虚构模拟";
    var svg = '<svg id="gd-map-svg" class="map-svg place-drill" data-layer="' + layer + '" data-d="' + ctx.d + '" data-hw="' + (HW_ON ? "on" : "off") + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + aria + '"'
      + ' onpointerdown="HX.drill.down(event)" onpointermove="HX.drill.move(event)" onpointerup="HX.drill.up(event)" onpointercancel="HX.drill.up(event)">'
      + g.join("") + '</svg>';
    var lays = [["econ", "经济"], ["pop", "人口"], ["terrain", "地形"]].map(function (x) {
      return '<button class="gd-lay' + (layer === x[0] ? ' on' : '') + '" onclick="HX.drill.setLayer(\'' + x[0] + '\')">' + x[1] + '</button>';
    }).join("");
    var bar = '<div class="gd-bar">'
      + '<span class="gd-lays">' + lays + '</span>'
      + '<button class="gd-hwbtn' + (HW_ON ? ' on' : '') + '" onclick="HX.drill.toggleHighway()" title="显示/隐藏普通公路网图层（高速/国道/省道/县道/乡道/村道）">公路</button>'
      + '<span class="gd-zooms"><button onclick="HX.drill.zoom(0.8)" title="缩小">－</button><button onclick="HX.drill.zoom(1.25)" title="放大">＋</button><button onclick="HX.drill.reset()" title="复位视图">复位</button><span id="gd-zoom-val">' + VIEW.z.toFixed(1) + '×</span></span>'
      + '<span class="gd-depth" id="gd-depth"></span>'
      + '<span class="gd-lay-note">' + esc(layerNote(layer)) + '</span></div>';
    var projN = 0, facN = 0;
    cs.forEach(function (c) { if (c.t.projN) projN += c.t.projN; if (c.t.facN) facN += c.t.facN; });
    var legend = (typeof pdFlowLegend === "function") ? pdFlowLegend(cs, ctx.d) : "";
    return { html: '<div class="map-wrap">' + svg + bar + '</div>', legend: legend, cells: cs, projN: projN, facN: facN };
  }

  var api = {
    render: render,
    cells: cells,
    geoCells: geoCells,
    parentOf: parentOf,
    partition: partition,
    view: VIEW,
    viewScale: function () { return CUR ? CUR.s * VIEW.z : 0; },
    zoom: function (f) { zoomAt(f); },
    reset: function () { stopAnim(); VIEW.z = 1; VIEW.px = 0; VIEW.py = 0; applyView(); },
    setLayer: function (l) { if (typeof _mpLayer !== "undefined") _mpLayer = l; if (typeof window !== "undefined" && typeof window.render === "function") window.render(); },
    toggleHighway: function () { HW_ON = !HW_ON; if (typeof window !== "undefined" && typeof window.render === "function") window.render(); },
    highway: function () { return HW_ON; },
    down: down, move: move, up: up
  };
  if (typeof window !== "undefined") {
    window.HX = window.HX || {};
    window.HX.drill = api;
  }
  return api;
})();
