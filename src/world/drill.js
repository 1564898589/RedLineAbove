/* ============================================================
   真地图下钻（V8-1b）
   ------------------------------------------------------------
   全国层已经用 GEO_BASE（Natural Earth 海岸线 + 高程晕渲 + 水系）。
   省 / 市 / 区县 / 乡镇每一层不再用砖排方块：同一幅真底图裁到父级地域，
   子级地域是在父级多边形里做加权幂图剖分（面积随经济体量走，Lloyd 松弛两轮），
   再按人均相对同级均值上色。自然地理是真的，行政区划与数字仍是虚构模拟。
   入局定地（placeDrillHtml）与全国地图下钻（mapScreenHtml）共用这一套。
   ============================================================ */
var HX_GD = (function () {
  var W = 680, H = 480;
  var VIEW = { z: 1, px: 0, py: 0 };
  var CUR = null;        /* 当前这一屏：{s, cx, cy, parD, par} */
  var DRAG = null, NOCLICK = 0;
  var CACHE = {};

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
  function staticItems(d, k, city, county) {
    if (d === 1) return citiesOfProvince(k);
    if (d === 2) return countiesOfCity(k, city);
    return townsOfCounty(k, city, county);
  }
  function parentOf(d, k, city, county) {
    if (d === 1) {
      var pr = GEO_PROVS.filter(function (x) { return x.k === k; })[0];
      var best = null, ba = -1;
      ((pr && pr.polys) || []).forEach(function (p) {
        var a = Math.abs(polyArea(p));
        if (a > ba) { ba = a; best = p; }
      });
      return best || null;
    }
    var up, name = d === 2 ? city : county;
    if (d === 2) up = geoCells(1, k, null, null);
    else up = geoCells(2, k, city, null);
    for (var i = 0; i < up.length; i++) if (up[i].t.n === name) return up[i].pts;
    return null;
  }
  function geoCells(d, k, city, county) {
    var key = "g|" + d + "|" + k + "|" + (city || "") + "|" + (county || "");
    if (CACHE[key]) return CACHE[key];
    var items = staticItems(d, k, city, county).slice();
    var parent = parentOf(d, k, city, county);
    if (!parent || !items.length) { CACHE[key] = []; return []; }
    var seed = "gd|" + d + "|" + k + "|" + (city || "") + "|" + (county || "") + "|" + items.map(function (e) { return e.n; }).join(",");
    var anchor = null, ai = 0;
    if (d === 1) {
      for (var i = 0; i < items.length; i++) if (isProvincialCapital(items[i].n)) { ai = i; break; }
      var pr = GEO_PROVS.filter(function (x) { return x.k === k; })[0];
      anchor = pr ? (pr.dot || pr.label) : null;
    } else if (d === 3) {
      for (var j = 0; j < items.length; j++) if (items[j].seat) { ai = j; break; }
    }
    if (ai > 0) { var tmp = items[0]; items[0] = items[ai]; items[ai] = tmp; }
    var cells = partition(parent, items, seed, anchor);
    CACHE[key] = cells;
    return cells;
  }
  /* 给当前这一层配上活数据（GDP/人口按当前年份），并补上地名标记 */
  function cells(d, k, city, county, items) {
    var g = geoCells(d, k, city, county);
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
      var tag = (live && live.tag) || "";
      if (!tag && d === 1 && isProvincialCapital(src.n)) tag = "省会";
      if (!tag && d === 3 && src.seat) tag = "城关";
      var t = {
        n: c.t.n, gdp: src.gdp, pop: src.pop, pc: pc,
        seat: !!src.seat, form: src.form || (d === 3 ? townFormOf(src.n) : ""), tag: tag,
        band: econBand(meanPc > 0 && pc > 0 ? pc / meanPc : 1),
        popRatio: meanPop > 0 ? (src.pop || 0) / meanPop : 1
      };
      return { t: t, pts: c.pts, d: c.d, x: c.x, y: c.y, w: c.w, h: c.h, cx: c.cx, cy: c.cy };
    });
  }

  /* ---------- 工地 / 设施 / 本级态势：与旧图同一口径，只是压在新地块上 ---------- */
  function decorate(cs, d, ctx) {
    if (!G || !G.juris || ctx.pick) return;
    var site = (typeof projGeoSite === "function") ? projGeoSite() : null;
    var pn = (typeof projActiveCount === "function") ? projActiveCount() : 0;
    var target = site ? (d === 1 ? site.city : (d === 2 ? site.county : site.town)) : null;
    cs.forEach(function (c) {
      if (target && pn && c.t.n === target) c.t.projN = pn;
      if (typeof hxFacRoster === "function" && typeof hxFacSame === "function") {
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
    if (layer === "terrain") return "真底图裁到本级 · 地貌晕渲（高程与河流为真实数据）· 地块按经济体量剖分";
    if (layer === "pop") return "真底图裁到本级 · 底色越深常住人口越多 · 地块按经济体量剖分";
    if (layer === "res") return "真底图裁到本级 · 经济底色 · 资源禀赋在省层看";
    if (layer === "fac") return "真底图裁到本级 · 经济底色 · 设施徽标见各地块名下";
    return "真底图裁到本级 · 地块 ≈ 经济体量 · 底色 = 人均相对同级均值";
  }
  function selfNameOf(d) {
    return (typeof pdSelfName === "function") ? pdSelfName(d) : "";
  }

  /* ---------- 标注：名字 / 建制 / 工地与设施 / 你在这里 ---------- */
  function labelHtml(c, ctx, inv) {
    var on = c.t.n === ctx.sel;
    var here = (!ctx.pick && G && G.juris && d_self(ctx) && c.t.n === d_self(ctx));
    var tip = c.t.n + ' · GDP ' + fmtGdp(c.t.gdp) + ' · 人均 ' + (Math.round(c.t.pc * 10) / 10)
      + (c.t.tag ? (' · ' + c.t.tag) : (c.t.seat ? ' · 城关所在' : '')) + (on ? ' · 已选' : '');
    if (c.t.projN) tip += ' · 工地 ' + c.t.projN;
    if (c.t.facN) tip += ' · 设施 ' + c.t.facN;
    var g = [];
    g.push('<g class="gd-lblg" data-n="' + esc(c.t.n) + '" data-mx="' + r2(c.cx) + '" data-my="' + r2(c.cy) + '" transform="translate(' + r2(c.cx) + ',' + r2(c.cy) + ') scale(' + inv + ')" pointer-events="none">');
    g.push('<title>' + esc(tip) + '</title>');
    if (on) g.push('<rect class="gd-onplate" x="' + (-(String(c.t.n).length * 15 + 14) / 2) + '" y="-15" width="' + (String(c.t.n).length * 15 + 14) + '" height="21" rx="5"/>');
    g.push('<text class="gd-name' + (on ? ' on' : '') + '" y="1" text-anchor="middle">' + esc(c.t.n) + '</text>');
    var subs = [];
    if (c.t.tag) subs.push('<tspan>' + esc(c.t.tag) + '</tspan>');
    if (here) subs.push('<tspan class="here">你在这里</tspan>');
    if (c.t.projN) subs.push('<tspan class="prj pd-proj">工地 ' + c.t.projN + '</tspan>');
    if (c.t.facN) subs.push('<tspan class="fac pd-fac">' + (c.t.facB ? '设施 ' + c.t.facN + '·建' + c.t.facB : '设施 ' + c.t.facN) + '</tspan>');
    if (subs.length) g.push('<text class="gd-sub" y="17" text-anchor="middle">' + subs.join('<tspan class="sep"> · </tspan>') + '</text>');
    g.push('</g>');
    return g.join("");
  }
  function d_self(ctx) { return selfNameOf(ctx.d); }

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
  function applyView() {
    if (!CUR) return;
    var svg = document.getElementById("gd-map-svg"); if (!svg) return;
    var g = document.getElementById("gd-view");
    if (g) g.setAttribute("transform", viewTr(VIEW.z));
    var inv = (1 / (CUR.s * VIEW.z)).toFixed(4);
    var lbls = svg.querySelectorAll(".gd-lblg");
    for (var i = 0; i < lbls.length; i++) {
      var e = lbls[i];
      e.setAttribute("transform", "translate(" + e.getAttribute("data-mx") + "," + e.getAttribute("data-my") + ") scale(" + inv + ")");
    }
    var fl = svg.querySelectorAll("#gd-view > .mp-flow");
    for (var j = 0; j < fl.length; j++) fl[j].setAttribute("transform", flowTr(CUR.s));
    var zv = document.getElementById("gd-zoom-val"); if (zv) zv.textContent = VIEW.z.toFixed(1) + "×";
  }
  function clampView() {
    VIEW.z = clp(VIEW.z, 1, 4);
    var mx = W * (VIEW.z - 1) * 0.5 + 30, my = H * (VIEW.z - 1) * 0.5 + 30;
    VIEW.px = clp(VIEW.px, -mx, mx); VIEW.py = clp(VIEW.py, -my, my);
  }
  function zoomAt(f, vx, vy) {
    if (!CUR) return;
    var z0 = VIEW.z, z1 = clp(z0 * f, 1, 4);
    if (Math.abs(z1 - z0) < 0.001) return;
    if (vx === undefined || vx === null) { vx = W / 2; vy = H / 2; }
    var s = CUR.s;
    var gx = CUR.cx + (vx - W / 2 - VIEW.px) / (s * z0);
    var gy = CUR.cy + (vy - H / 2 - VIEW.py) / (s * z0);
    VIEW.z = z1;
    VIEW.px = vx - W / 2 - (gx - CUR.cx) * s * z1;
    VIEW.py = vy - H / 2 - (gy - CUR.cy) * s * z1;
    clampView(); applyView();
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
  }
  function wheel(ev) {
    var t = ev.target;
    if (!t || !t.closest || !t.closest("#gd-map-svg")) return;
    ev.preventDefault();
    var svg = document.getElementById("gd-map-svg"), p = svgPt(svg, ev);
    zoomAt(Math.exp(-ev.deltaY * 0.0014), p[0], p[1]);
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
    var ctx = { k: opts.k, city: opts.city || null, county: opts.county || null, d: opts.d || 1, fn: opts.fn || "", sel: opts.sel || "", pick: !!opts.pick, items: opts.items || [] };
    var cs = cells(ctx.d, ctx.k, ctx.city, ctx.county, ctx.items);
    if (!cs.length) return { html: '<div class="empty">这一级还没有可画的地方。</div>', legend: "", cells: [], projN: 0, facN: 0 };
    decorate(cs, ctx.d, ctx);
    var par = parentOf(ctx.d, ctx.k, ctx.city, ctx.county);
    if (!par || par.length < 3) return { html: '<div class="empty">这块地方找不到地域底图。</div>', legend: "", cells: cs, projN: 0, facN: 0 };
    var pb = polyBBox(par), pcx = (pb.x0 + pb.x1) / 2, pcy = (pb.y0 + pb.y1) / 2;
    var padX = pb.w * 0.12 + 6, padY = pb.h * 0.12 + 6;
    var s = Math.min(W / (pb.w + padX * 2), H / (pb.h + padY * 2));
    if (!isFinite(s) || s <= 0) s = 1;
    VIEW.z = 1; VIEW.px = 0; VIEW.py = 0;
    CUR = { s: s, cx: pcx, cy: pcy, par: par, parD: polyStr(par) };
    var inv = (1 / s).toFixed(4);
    var layer = (typeof _mpLayer !== "undefined") ? _mpLayer : "econ";
    var geo = (typeof GEO_BASE !== "undefined" && GEO_BASE) || { W: 960, H: 1034, rivers: [], lakes: [] };
    var g = [];
    g.push(mpDefsSvg());
    g.push('<defs><clipPath id="gd-parent-clip"><path d="' + CUR.parD + '"/></clipPath></defs>');
    g.push('<rect class="mp-sea-bg" x="0" y="0" width="' + W + '" height="' + H + '"/>');
    g.push('<path class="mp-grat" d="' + mpGraticule() + '"/>');
    g.push('<g id="gd-view" transform="' + viewTr(1) + '">');
    /* 一、远底：整幅陆地压淡，标出这一块在什么位置 */
    g.push('<g class="gd-ctx">');
    g.push('<path class="mp-land gd-ctx-land" d="' + GEO_LAND_PATH + '"/>');
    g.push('<image class="mp-hill gd-ctx-hill" href="' + geo.hill.png + '" x="0" y="0" width="' + geo.W + '" height="' + geo.H + '" preserveAspectRatio="none"/>');
    (geo.lakes || []).forEach(function (l) { g.push('<path class="mp-lake" d="' + mpPathOf(l.pts) + '"/>'); });
    (geo.rivers || []).forEach(function (rv) {
      g.push('<path class="mp-river" style="stroke-width:' + (rv.w * 2.3).toFixed(2) + '" d="M' + rv.pts.map(function (q) { return q[0] + "," + q[1]; }).join("L") + '"/>');
    });
    g.push('<g clip-path="url(#mp-land-clip)">');
    MAP_REGIONS.forEach(function (p) {
      var sh = GEO_SHAPES[p.k]; if (!sh) return;
      g.push('<path class="mp-bord gd-ctx-bord" d="' + sh.d + '"/>');
    });
    g.push('</g></g>');
    /* 二、本级底图：同一幅真地形，裁到父级地域 */
    g.push('<g clip-path="url(#gd-parent-clip)">');
    g.push('<path class="mp-land" d="' + GEO_LAND_PATH + '"/>');
    g.push('<image class="mp-hill" href="' + geo.hill.png + '" x="0" y="0" width="' + geo.W + '" height="' + geo.H + '" preserveAspectRatio="none"/>');
    (geo.lakes || []).forEach(function (l) { g.push('<path class="mp-lake" d="' + mpPathOf(l.pts) + '"><title>' + esc(l.n || "湖泊") + '</title></path>'); });
    (geo.rivers || []).forEach(function (rv) {
      g.push('<path class="mp-river" style="stroke-width:' + (rv.w * 2.3).toFixed(2) + '" d="M' + rv.pts.map(function (q) { return q[0] + "," + q[1]; }).join("L") + '"/>');
    });
    g.push('<g clip-path="url(#mp-land-clip)">');
    cs.forEach(function (c) {
      var on = c.t.n === ctx.sel;
      var tip = c.t.n + ' · GDP ' + fmtGdp(c.t.gdp) + ' · 人均 ' + (Math.round(c.t.pc * 10) / 10)
        + (c.t.tag ? (' · ' + c.t.tag) : '') + (on ? ' · 已选' : '');
      g.push('<path class="gd-cell' + (on ? ' on' : '') + '" data-n="' + esc(c.t.n) + '" fill="' + cellFill(c.t, layer) + '" d="' + c.d + '"'
        + (ctx.fn ? (' onclick="' + ctx.fn + '(\'' + esc(c.t.n) + '\')"') : '') + '><title>' + esc(tip) + '</title></path>');
    });
    var selc = null; cs.forEach(function (c) { if (c.t.n === ctx.sel) selc = c; });
    if (selc) g.push('<path class="gd-sel" d="' + selc.d + '"/>');
    /* V8-4：交通网络叠加层（既有干线 / 已通车 / 在建线路与车站），与地块同一投影、随缩放拖动 */
    try {
      if (typeof window !== "undefined" && window.HX && window.HX.transport && window.HX.transport.mapOverlaySvg) {
        var trOv = window.HX.transport.mapOverlaySvg(ctx.d, ctx.k, ctx.city, cs);
        if (trOv) g.push(trOv);
      }
    } catch (eTr) { }
    g.push('<path class="gd-par-bord" d="' + CUR.parD + '"/>');
    g.push('</g>');
    g.push('</g>');
    /* 三、标注与线 */
    cs.forEach(function (c) { g.push(labelHtml(c, ctx, inv)); });
    g.push(flowHtml(cs, ctx, s));
    g.push('</g>');
    g.push(mpSealSvg());
    g.push('<rect class="mp-frame" x="4" y="4" width="672" height="472" rx="8"/>');
    var aria = "本地地图：海岸线与地形为真实自然地理数据，行政边界、地名与区划为虚构模拟";
    var svg = '<svg id="gd-map-svg" class="map-svg place-drill" data-layer="' + layer + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + aria + '"'
      + ' onpointerdown="HX.drill.down(event)" onpointermove="HX.drill.move(event)" onpointerup="HX.drill.up(event)" onpointercancel="HX.drill.up(event)">'
      + g.join("") + '</svg>';
    var lays = [["econ", "经济"], ["pop", "人口"], ["terrain", "地形"]].map(function (x) {
      return '<button class="gd-lay' + (layer === x[0] ? ' on' : '') + '" onclick="HX.drill.setLayer(\'' + x[0] + '\')">' + x[1] + '</button>';
    }).join("");
    var bar = '<div class="gd-bar">'
      + '<span class="gd-lays">' + lays + '</span>'
      + '<span class="gd-zooms"><button onclick="HX.drill.zoom(0.8)" title="缩小">－</button><button onclick="HX.drill.zoom(1.25)" title="放大">＋</button><button onclick="HX.drill.reset()" title="复位视图">复位</button><span id="gd-zoom-val">1.0×</span></span>'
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
    zoom: function (f) { zoomAt(f); },
    reset: function () { VIEW.z = 1; VIEW.px = 0; VIEW.py = 0; applyView(); },
    setLayer: function (l) { if (typeof _mpLayer !== "undefined") _mpLayer = l; if (typeof window !== "undefined" && typeof window.render === "function") window.render(); },
    down: down, move: move, up: up
  };
  if (typeof window !== "undefined") {
    window.HX = window.HX || {};
    window.HX.drill = api;
  }
  return api;
})();
