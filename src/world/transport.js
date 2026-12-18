/* ============================================================
   交通网络 · 节点-边-通行时间 + 线性工程（transport.js）
   ------------------------------------------------------------
   V8-4「全量辖区 + 交通网络 + 线性工程」的交通半边：
   ① 节点：十个省级区域的 110 个地市（每省 11 个，省会节点 cap=true），
      坐标取自下钻地图 HX.drill.geoCells(1,k) 的地块中心，与地图同一投影。
   ② 基础边（确定性生成，不落档）：
      - 省内：每个地市到省会一条普通公路（road 55km/h），GDP 前两位再加一条高速（expr 95km/h）；
      - 省际：省会之间按地图直线距离 <=140px 连高速、<=260px 连国道；
      - 既有干线：BASE_RAIL 普速/高铁骨架、BASE_WATER 沿海水运、BASE_AIR 省会民航航线。
   ③ 通行时间：Dijkstra（分钟）。公路/高速/普速/高铁/水运 按里程算，民航另加 AIR_WAIT 候机。
   ④ 物流成本：元/吨（里程 × 品类单价，不走民航），每个地市取到三大枢纽
      （中京、中州、中州? 见 HUBS）的最便宜路径；省级取 11 市均值。
   ⑤ 线性工程：铁路（tpl "rail"）与高速扩容（tpl "hwy"）项目在 projNew 时挂一条 line
      （两端省会 + 里程 + 站名）；竣工时由 hooks 调 onProjectDone 把这条边写进
      G.transport.lines（status "built"），从此进入图、通行时间与物流成本立刻重算；
      在建状态由 projectsTick 的进度体现（lines() 合并返回）。
   ⑥ 年度后果 yearTick：通车线路两端省份连续 4 年各 +0.5% GDP（沿线经济），
      企业行记 en.logiCost / en.logiSaved（物流成本）；干部考核与财政后果沿用
      finishProject 既有的 applyFx(gain) 与 p.spent 扣账，不另起炉灶。

   状态：G.transport = { seq, lines:[{id,pid,kind,a,b,from,to,km,name,stations,year,effectN}],
                         logi:{}, base:{}, uplift:{}, lastYear }
   挂载：window.HX.transport
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  var KM_PER_PX = 1.1;
  var SPEED = { road: 55, expr: 95, rail: 85, hsr: 250, water: 30, air: 620 };
  var AIR_WAIT = 120;                 /* 候机 + 安检 + 两端接驳（分钟） */
  var FREIGHT = { road: 0.9, expr: 0.65, rail: 0.35, hsr: 0.45, water: 0.15 }; /* 元/吨·公里 */
  var MODE_N = { road: "公路", expr: "高速公路", rail: "普速铁路", hsr: "高速铁路", water: "水运", air: "民航" };
  var HUBS = ["zhongjing", "zhongzhou", "donghai"];

  /* 既有干线（避免与地理完全脱节，按地图方位成环成链） */
  var BASE_RAIL = [
    ["beiyuan", "zhongjing", "rail"], ["zhongjing", "zhongzhou", "rail"],
    ["zhongzhou", "jianglan", "rail"], ["zhongjing", "donghai", "hsr"],
    ["donghai", "haiyun", "rail"], ["xichuan", "yunling", "rail"],
    ["yunling", "nanze", "rail"], ["zhongjing", "lingnan", "hsr"]
  ];
  var BASE_WATER = [["donghai", "haiyun"], ["donghai", "lingnan"], ["haiyun", "lingnan"]];
  var BASE_AIR = [["zhongjing", "donghai"], ["zhongjing", "lingnan"], ["zhongjing", "xichuan"],
    ["zhongjing", "haiyun"], ["zhongjing", "beiyuan"], ["donghai", "lingnan"],
    ["donghai", "xichuan"], ["donghai", "yunling"], ["lingnan", "xichuan"],
    ["lingnan", "yunling"], ["lingnan", "nanze"], ["zhongzhou", "yunling"]];

  function strHash0(s) {
    if (typeof root.strHash === "function") return root.strHash(s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function esc(s) {
    return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  function regions() { return root.MAP_REGIONS || []; }
  function regionOf(k) {
    var rs = regions();
    for (var i = 0; i < rs.length; i++) if (rs[i].k === k) return rs[i];
    return null;
  }
  function regionByName(n) {
    var rs = regions();
    for (var i = 0; i < rs.length; i++) if (rs[i].n === n) return rs[i];
    return null;
  }
  function citiesOf(k) {
    try { if (typeof root.citiesOfProvince === "function") return root.citiesOfProvince(k) || []; } catch (e) { }
    return [];
  }
  function cityNamesOf(k) {
    var p = regionOf(k), cs = citiesOf(k), out = [], has = false;
    cs.forEach(function (c) { out.push(c.n); if (p && c.n === p.cap) has = true; });
    if (p && p.cap && !has) out.push(p.cap);
    return out;
  }

  /* ---------- 城市坐标（与地图同一投影） ---------- */
  var POS = {};
  function cityPos(k) {
    if (POS[k]) return POS[k];
    var m = {}, cells = [];
    try {
      if (root.HX && HX.drill && HX.drill.geoCells) cells = HX.drill.geoCells(1, k, null, null) || [];
    } catch (e) { cells = []; }
    cells.forEach(function (c) { if (c && c.t && c.t.n) m[c.t.n] = [c.cx, c.cy]; });
    if (!Object.keys(m).length) {
      var p = regionOf(k), sh = (root.GEO_SHAPES || {})[k];
      var c0 = (sh && sh.c) || (p ? [(p.x0 + p.x1) / 2 * 1.45, (p.y0 + p.y1) / 2 * 2.1] : [480, 500]);
      citiesOf(k).forEach(function (c, i) {
        var a = (i / 11) * Math.PI * 2;
        m[c.n] = [c0[0] + Math.cos(a) * 26, c0[1] + Math.sin(a) * 26];
      });
    }
    var pr0 = regionOf(k);
    if (pr0 && pr0.cap && !m[pr0.cap]) {
      var sh0 = (root.GEO_SHAPES || {})[k];
      if (sh0 && sh0.c) m[pr0.cap] = [sh0.c[0], sh0.c[1]];
      else {
        var ks0 = Object.keys(m);
        if (ks0.length) {
          var sx0 = 0, sy0 = 0;
          ks0.forEach(function (q) { sx0 += m[q][0]; sy0 += m[q][1]; });
          m[pr0.cap] = [sx0 / ks0.length, sy0 / ks0.length];
        }
      }
    }
    POS[k] = m;
    return m;
  }
  function nodePos(id) {
    var k = id.split("|")[0], c = id.split("|")[1];
    var p = cityPos(k)[c];
    return p || [0, 0];
  }

  /* ---------- 基础图（静态、确定性） ---------- */
  var BASE = null;
  function buildBase() {
    if (BASE) return BASE;
    var nodes = [], byId = {}, edges = [], seen = {};
    regions().forEach(function (p) {
      var pos = cityPos(p.k);
      var cs0 = citiesOf(p.k).slice();
      if (p.cap && !cs0.some(function (c) { return c.n === p.cap; })) {
        cs0.push({ n: p.cap, gdp: Math.round((p.gdp || 0) * 0.3), pop: Math.round((p.pop || 0) * 0.12) });
      }
      cs0.forEach(function (c) {
        var id = p.k + "|" + c.n;
        var q = pos[c.n] || [0, 0];
        var n = { id: id, k: p.k, prov: p.n, city: c.n, cap: c.n === p.cap, x: q[0], y: q[1], gdp: c.gdp, pop: c.pop };
        byId[id] = n; nodes.push(n);
      });
    });
    function capOf(k) {
      var p = regionOf(k);
      return p ? (k + "|" + p.cap) : null;
    }
    function kmOf(a, b) {
      var A = byId[a], B = byId[b];
      if (!A || !B) return 0;
      var dx = A.x - B.x, dy = A.y - B.y;
      return Math.max(12, Math.round(Math.sqrt(dx * dx + dy * dy) * KM_PER_PX));
    }
    function addEdge(e) {
      if (seen[e.id]) return;
      seen[e.id] = 1;
      edges.push(e);
    }
    /* 省内：地市 → 省会（普通公路；GDP 前二加高速） */
    regions().forEach(function (p) {
      var cap = capOf(p.k); if (!cap) return;
      var list = nodes.filter(function (n) { return n.k === p.k && !n.cap; })
        .sort(function (x, y) { return y.gdp - x.gdp; });
      list.forEach(function (n, i) {
        var km = kmOf(n.id, cap);
        addEdge({ id: "rd:" + n.id + "-" + cap, kind: "road", a: n.id, b: cap, km: km });
        if (i < 2) addEdge({ id: "ex:" + n.id + "-" + cap, kind: "expr", a: n.id, b: cap, km: km });
      });
    });
    /* 省际：省会之间按距离连高速 / 国道 */
    for (var i = 0; i < regions().length; i++) {
      for (var j = i + 1; j < regions().length; j++) {
        var ka = regions()[i].k, kb = regions()[j].k;
        var a = capOf(ka), b = capOf(kb);
        if (!a || !b) continue;
        var km = kmOf(a, b);
        var kind = km <= 154 ? "expr" : (km <= 286 ? "road" : null);
        if (kind) addEdge({ id: (kind === "expr" ? "ex:" : "rd:") + a + "-" + b, kind: kind, a: a, b: b, km: km });
      }
    }
    /* 既有铁路 / 水运 / 民航 */
    BASE_RAIL.forEach(function (t) {
      var a = capOf(t[0]), b = capOf(t[1]); if (!a || !b) return;
      addEdge({ id: t[2] + ":" + a + "-" + b, kind: t[2], a: a, b: b, km: kmOf(a, b) });
    });
    BASE_WATER.forEach(function (t) {
      var a = capOf(t[0]), b = capOf(t[1]); if (!a || !b) return;
      addEdge({ id: "wt:" + a + "-" + b, kind: "water", a: a, b: b, km: kmOf(a, b) });
    });
    BASE_AIR.forEach(function (t) {
      var a = capOf(t[0]), b = capOf(t[1]); if (!a || !b) return;
      addEdge({ id: "air:" + a + "-" + b, kind: "air", a: a, b: b, km: kmOf(a, b) });
    });
    BASE = { nodes: nodes, byId: byId, edges: edges };
    return BASE;
  }

  function minOf(kind, km) {
    return km / SPEED[kind] * 60 + (kind === "air" ? AIR_WAIT : 0);
  }
  function freightOf(kind, km) {
    var u = FREIGHT[kind];
    return u === undefined ? 0 : km * u;
  }

  /* ---------- 状态 ---------- */
  function ensure(G) {
    if (!G) return null;
    if (!G.transport || typeof G.transport !== "object" || Array.isArray(G.transport)) {
      G.transport = { seq: 0, lines: [], logi: {}, base: {}, uplift: {}, lastYear: 0 };
    }
    var T = G.transport;
    if (!Array.isArray(T.lines)) T.lines = [];
    if (typeof T.seq !== "number") T.seq = 0;
    if (!T.logi || typeof T.logi !== "object") T.logi = {};
    if (!T.base || typeof T.base !== "object") T.base = {};
    if (!T.uplift || typeof T.uplift !== "object") T.uplift = {};
    return T;
  }

  /* 图：基础边 + 已通车直线（G.transport.lines）。按签名缓存邻接表。 */
  var GC = { sig: "", graph: null };
  function graphOf(G) {
    var b = buildBase();
    var T = ensure(G);
    var sig = (T ? T.lines.map(function (l) { return l.id + ":" + l.kind + ":" + l.a + "-" + l.b; }).join(",") : "");
    if (GC.graph && GC.sig === sig) return GC.graph;
    var adj = {}, edges = b.edges.slice();
    b.nodes.forEach(function (n) { adj[n.id] = []; });
    (T ? T.lines : []).forEach(function (l) {
      if (l.status === "plan") return;
      var a = l.a + "|" + l.from, c = l.b + "|" + l.to;
      if (!b.byId[a] || !b.byId[c]) return;
      edges.push({ id: l.id, kind: l.kind, a: a, b: c, km: l.km, lineId: l.id });
    });
    edges.forEach(function (e) {
      if (!b.byId[e.a] || !b.byId[e.b]) return;
      var m = minOf(e.kind, e.km), f = freightOf(e.kind, e.km);
      adj[e.a].push({ to: e.b, kind: e.kind, km: e.km, min: m, fr: f, eid: e.id });
      adj[e.b].push({ to: e.a, kind: e.kind, km: e.km, min: m, fr: f, eid: e.id });
    });
    GC = { sig: sig, graph: { adj: adj, edges: edges, nodes: b.nodes, byId: b.byId, ids: b.nodes.map(function (n) { return n.id; }) } };
    return GC.graph;
  }

  function dijkstra(g, src, mode) {
    var dist = {}, prev = {}, done = {};
    dist[src] = 0;
    var ids = g.ids, n = ids.length, i, j;
    for (i = 0; i < n; i++) {
      var u = null, best = Infinity;
      for (j = 0; j < n; j++) {
        var id = ids[j];
        if (!done[id] && dist[id] !== undefined && dist[id] < best) { best = dist[id]; u = id; }
      }
      if (u === null) break;
      done[u] = 1;
      var ad = g.adj[u] || [];
      for (j = 0; j < ad.length; j++) {
        var e = ad[j];
        if (e.kind === "air") continue; /* 货运不走民航；客运另算 */
        var w = mode === "fr" ? e.fr : e.min;
        var nd = best + w;
        if (dist[e.to] === undefined || nd < dist[e.to]) {
          dist[e.to] = nd;
          prev[e.to] = { from: u, kind: e.kind, km: e.km, min: e.min };
        }
      }
    }
    return { dist: dist, prev: prev };
  }
  function dijkstraAll(g, src) {
    var dist = {}, prev = {}, done = {};
    dist[src] = 0;
    var ids = g.ids, n = ids.length, i, j;
    for (i = 0; i < n; i++) {
      var u = null, best = Infinity;
      for (j = 0; j < n; j++) {
        var id = ids[j];
        if (!done[id] && dist[id] !== undefined && dist[id] < best) { best = dist[id]; u = id; }
      }
      if (u === null) break;
      done[u] = 1;
      var ad = g.adj[u] || [];
      for (j = 0; j < ad.length; j++) {
        var e = ad[j];
        var nd = best + e.min;
        if (dist[e.to] === undefined || nd < dist[e.to]) {
          dist[e.to] = nd;
          prev[e.to] = { from: u, kind: e.kind, km: e.km, min: e.min };
        }
      }
    }
    return { dist: dist, prev: prev };
  }

  function timeBetweenG(G, aId, bId) {
    var g = graphOf(G);
    if (!g.byId[aId] || !g.byId[bId]) return null;
    if (aId === bId) return { min: 0, legs: [], path: [aId] };
    var r = dijkstraAll(g, aId);
    if (r.dist[bId] === undefined) return null;
    var legs = [], cur = bId, guard = 0;
    while (cur !== aId && r.prev[cur] && guard++ < 400) {
      var pr = r.prev[cur];
      legs.unshift({ from: pr.from, to: cur, kind: pr.kind, km: pr.km, min: Math.round(pr.min) });
      cur = pr.from;
    }
    return { min: Math.round(r.dist[bId]), legs: legs, path: legs.map(function (l) { return l.from; }).concat([bId]) };
  }
  function timeBetween(G, aId, bId) { ensure(G); return timeBetweenG(G, aId, bId); }

  /* ---------- 物流成本（元/吨，到最近枢纽；不含民航） ---------- */
  function logiOfGraph(g) {
    var hubs = HUBS.map(function (k) {
      var p = regionOf(k); return p ? (k + "|" + p.cap) : null;
    }).filter(Boolean);
    var best = {};
    hubs.forEach(function (h) {
      if (!g.byId[h]) return;
      var r = dijkstra(g, h, "fr");
      Object.keys(r.dist).forEach(function (id) {
        if (best[id] === undefined || r.dist[id] < best[id]) best[id] = r.dist[id];
      });
    });
    var prov = {}, city = {};
    regions().forEach(function (p) {
      var sum = 0, cnt = 0;
      cityNamesOf(p.k).forEach(function (nm) {
        var id = p.k + "|" + nm;
        if (best[id] === undefined) return;
        var v = Math.round(best[id] * 10) / 10;
        city[id] = v; sum += v; cnt++;
      });
      if (cnt) prov[p.k] = Math.round(sum / cnt * 10) / 10;
    });
    return { city: city, prov: prov };
  }
  function baseLogi() {
    var g0 = baseGraph();
    if (!baseLogi._v) baseLogi._v = logiOfGraph(g0);
    return baseLogi._v;
  }
  var BASE_G = null;
  function baseGraph() {
    if (BASE_G) return BASE_G;
    var b = buildBase();
    var adj = {};
    b.nodes.forEach(function (n) { adj[n.id] = []; });
    b.edges.forEach(function (e) {
      if (!b.byId[e.a] || !b.byId[e.b]) return;
      var f = freightOf(e.kind, e.km), m = minOf(e.kind, e.km);
      adj[e.a].push({ to: e.b, kind: e.kind, km: e.km, min: m, fr: f, eid: e.id });
      adj[e.b].push({ to: e.a, kind: e.kind, km: e.km, min: m, fr: f, eid: e.id });
    });
    BASE_G = { adj: adj, edges: b.edges, nodes: b.nodes, byId: b.byId, ids: b.nodes.map(function (n) { return n.id; }) };
    return BASE_G;
  }
  function recomputeLogi(G) {
    var T = ensure(G); if (!T) return null;
    var g = graphOf(G);
    var now = logiOfGraph(g), base = baseLogi();
    var out = { prov: {}, city: now.city };
    regions().forEach(function (p) {
      var b0 = base.prov[p.k] || 0, c0 = now.prov[p.k];
      if (c0 === undefined) return;
      out.prov[p.k] = { cost: c0, base: b0, delta: Math.round((c0 - b0) * 10) / 10 };
      T.base[p.k] = b0;
    });
    T.logi = out;
    /* 本省企业的物流成本：每省企业的 en.logiCost / en.logiSaved 跟着线路走 */
    try {
      var W = G.juris && G.juris.prov && G.juris.prov.list || [];
      W.forEach(function (e) {
        if (e.isNation || !e.enterprises) return;
        var rg = regionByName(e.name); if (!rg) return;
        var row = out.prov[rg.k]; if (!row) return;
        e.enterprises.forEach(function (en) {
          en.logiCost = row.cost;
          en.logiSaved = Math.round((row.base - row.cost) * 10) / 10;
        });
      });
    } catch (err) { }
    return out;
  }

  /* ---------- 线性工程：挂线 / 竣工 / 在建 ---------- */
  function capId(k) { var p = regionOf(k); return p ? (k + "|" + p.cap) : null; }
  function kmBetweenCaps(ka, kb) {
    var b = buildBase();
    var a = b.byId[capId(ka)], c = b.byId[capId(kb)];
    if (!a || !c) return 200;
    var dx = a.x - c.x, dy = a.y - c.y;
    return Math.max(40, Math.round(Math.sqrt(dx * dx + dy * dy) * KM_PER_PX));
  }
  function hasLine(G, ka, kb) {
    var T = ensure(G);
    var key = ka < kb ? ka + "-" + kb : kb + "-" + ka;
    return T.lines.some(function (l) {
      var lk = l.a < l.b ? l.a + "-" + l.b : l.b + "-" + l.a;
      return lk === key;
    });
  }
  function attachProject(G, p) {
    if (!p || p.line) return p && p.line;
    if (p.tpl !== "rail" && p.tpl !== "hwy") return null;
    var rs = regions().filter(function (p2) { return p2.k !== "zhongjing"; });
    var pairs = [];
    for (var i = 0; i < rs.length; i++) {
      for (var j = i + 1; j < rs.length; j++) {
        if (rs[i].k === rs[j].k) continue;
        pairs.push([rs[i].k, rs[j].k]);
      }
    }
    var kind = p.tpl === "rail" ? "hsr" : "expr";
    var pool = pairs.filter(function (pr) { return !(G && hasLine(G, pr[0], pr[1])); });
    if (!pool.length) pool = pairs;
    /* 线路修在能省物流成本的地方：两端省会里，至少有一头经新线到枢纽比原来便宜 */
    try {
      var baseC = (baseLogi().city) || {};
      var improving = pool.filter(function (pr) {
        var ca = baseC[capId(pr[0])], cb = baseC[capId(pr[1])];
        if (ca === undefined || cb === undefined) return false;
        var f = kmBetweenCaps(pr[0], pr[1]) * (kind === "hsr" ? FREIGHT.hsr : FREIGHT.expr);
        return (cb + f < ca - 1) || (ca + f < cb - 1);
      });
      if (improving.length) pool = improving;
    } catch (e) { }
    var idx = strHash0(String(p.id) + "|" + p.tpl) % pool.length;
    var ka = pool[idx][0], kb = pool[idx][1];
    var A = regionOf(ka), B = regionOf(kb);
    if (!A || !B) return null;
    var nm = A.cap + "—" + B.cap + (kind === "hsr" ? "高速铁路" : "高速公路扩容");
    p.line = { a: ka, b: kb, from: A.cap, to: B.cap, kind: kind, km: kmBetweenCaps(ka, kb), name: nm,
      stations: [capId(ka), capId(kb)] };
    p.lineName = nm;
    return p.line;
  }
  function onProjectDone(G, p) {
    if (!p || !G) return null;
    var T = ensure(G);
    if (!p.line) attachProject(G, p);
    if (!p.line) return null;
    var ex = T.lines.filter(function (l) { return l.pid === p.id; })[0];
    if (ex) return ex;
    var spec = {
      id: "ln" + (++T.seq), pid: p.id, kind: p.line.kind, a: p.line.a, b: p.line.b,
      from: p.line.from, to: p.line.to, km: p.line.km, name: p.line.name,
      stations: (p.line.stations || []).slice(), year: G.year || p.doneYear || 0,
      status: "built", effectN: 0
    };
    T.lines.push(spec);
    GC = { sig: "", graph: null };
    p.lineOpened = spec.id;
    recomputeLogi(G);
    try {
      if (typeof root.pushLog === "function") root.pushLog((spec.kind === "hsr" ? "铁路通车 · " : "高速通车 · ") + spec.name, "good");
    } catch (e) { }
    return spec;
  }
  function lines(G) {
    var T = ensure(G), out = [];
    T.lines.forEach(function (l) {
      out.push({ id: l.id, status: "built", kind: l.kind, name: l.name, from: l.from, to: l.to, a: l.a, b: l.b,
        km: l.km, year: l.year, stations: l.stations || [], effectN: l.effectN || 0, projectId: l.pid });
    });
    try {
      (G.projects || []).forEach(function (p) {
        if (!p || p.done || !p.line) return;
        if (T.lines.some(function (l) { return l.pid === p.id; })) return;
        out.push({ id: "pj:" + p.id, status: "building", kind: p.line.kind, name: p.line.name, from: p.line.from,
          to: p.line.to, a: p.line.a, b: p.line.b, km: p.line.km, year: p.startYear || G.year,
          stations: p.line.stations || [], progress: Math.round(p.progress || 0), projectId: p.id, pname: p.name });
      });
    } catch (e) { }
    return out;
  }

  /* ---------- 年度后果：沿线经济 + 企业物流成本 + 财政/考核沿用既有结算 ---------- */
  function yearTick(G) {
    if (!G) return { applied: 0, upliftPct: 0 };
    var T = ensure(G);
    if (!T || T.lastYear === G.year) return { applied: 0, upliftPct: 0 };
    T.lastYear = G.year;
    var applied = 0, upliftPct = 0;
    T.lines.forEach(function (l) {
      if (l.status !== "built") return;
      if ((l.effectN || 0) >= 4) return;
      [l.a, l.b].forEach(function (k) {
        var rg = regionOf(k); if (!rg) return;
        var row = null;
        try {
          (G.juris && G.juris.prov && G.juris.prov.list || []).forEach(function (e) { if (!e.isNation && e.name === rg.n) row = e; });
        } catch (e) { }
        if (!row) return;
        row.gdp = Math.round((row.gdp || 0) * 1.005 * 10) / 10;
        applied++;
        upliftPct += 0.5;
      });
      l.effectN = (l.effectN || 0) + 1;
    });
    if (applied) {
      T.uplift = T.uplift || {};
      T.uplift[G.year] = { prov: applied, pct: Math.round(upliftPct * 10) / 10 };
      recomputeLogi(G);
    }
    return { applied: applied, upliftPct: Math.round(upliftPct * 10) / 10 };
  }

  /* ---------- 地图叠加（下钻 SVG 组内的线路层；clip 到当前父级地域） ---------- */
  function curvePath(x1, y1, x2, y2, bend) {
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    var dx = x2 - x1, dy = y2 - y1;
    var L = Math.sqrt(dx * dx + dy * dy) || 1;
    var ox = -dy / L, oy = dx / L;
    var cx = mx + ox * (bend || 0), cy = my + oy * (bend || 0);
    return "M" + x1.toFixed(1) + "," + y1.toFixed(1) + "Q" + cx.toFixed(1) + "," + cy.toFixed(1) + " " + x2.toFixed(1) + "," + y2.toFixed(1);
  }
  function mapOverlaySvg(d, k, city, cs) {
    if (!root.HX || !HX.transport) return "";
    if (d !== 1) return ""; /* 只在省级下钻叠加：市/县/乡层视野放大后线路会盖住地块 */
    var G = root.G;
    if (!G) return "";
    var T = ensure(G);
    var g = [];
    var all = lines(G);
    var b = buildBase();
    /* 既有铁路干线（细、暗） */
    BASE_RAIL.forEach(function (t) {
      if (t[0] !== k && t[1] !== k) return;
      var a = capId(t[0]), c = capId(t[1]);
      if (!a || !c) return;
      var A = b.byId[a], C = b.byId[c];
      if (!A || !C) return;
      var pa = cityPos(t[0])[A.city] || [A.x, A.y], pc = cityPos(t[1])[C.city] || [C.x, C.y];
      g.push('<path class="gd-tline rail-base" d="' + curvePath(pa[0], pa[1], pc[0], pc[1], (t[0] < t[1] ? 10 : -10))
        + '" fill="none" stroke="#8a6d4b" stroke-width="1.3" stroke-opacity=".55" stroke-dasharray="4 3"/>');
    });
    /* 在建 / 已通车线路 */
    all.forEach(function (l) {
      if (l.a !== k && l.b !== k) return;
      var A = b.byId[capId(l.a)], C = b.byId[capId(l.b)];
      if (!A || !C) return;
      var pa = cityPos(l.a)[A.city] || [A.x, A.y], pc = cityPos(l.b)[C.city] || [C.x, C.y];
      var built = l.status === "built";
      var col = built ? (l.kind === "hsr" ? "#b3261e" : "#1d5f8a") : "#c9772a";
      var dd = built ? "" : ' stroke-dasharray="6 4"';
      g.push('<path class="gd-tline ' + (built ? "built" : "building") + ' ' + esc(l.kind) + '" d="'
        + curvePath(pa[0], pa[1], pc[0], pc[1], (l.a < l.b ? 14 : -14))
        + '" fill="none" stroke="' + col + '" stroke-width="' + (built ? 2.4 : 1.8) + '" stroke-linecap="round" stroke-opacity=".85"' + dd + '>'
        + '<title>' + esc(l.name) + (built ? " · 已通车" : (" · 在建 " + l.progress + "%")) + ' · ' + l.km + ' 公里 · 约 '
        + Math.round(minOf(l.kind, l.km)) + ' 分钟</title></path>');
      /* 车站（两端省会节点） */
      [[pa, l.from], [pc, l.to]].forEach(function (q) {
        g.push('<g class="gd-station" data-n="' + esc(q[1]) + '">'
          + '<circle cx="' + q[0][0].toFixed(1) + '" cy="' + q[0][1].toFixed(1) + '" r="' + (built ? 3.4 : 2.8) + '" fill="#fff" stroke="' + col + '" stroke-width="1.8"/>'
          + '<title>' + esc(q[1]) + (built ? '站 · ' : '站（在建）· ') + esc(l.name) + '</title></g>');
      });
    });
    if (!g.length) return "";
    return '<g class="gd-transport" pointer-events="auto">' + g.join("") + '</g>';
  }

  /* ---------- 界面：地图屏「交通网络」卡片 ---------- */
  function fmtMin(m) {
    m = Math.round(m);
    if (m < 60) return m + " 分钟";
    var h = Math.floor(m / 60), r = m % 60;
    return h + " 小时" + (r ? (" " + r + " 分") : "");
  }
  function legSummary(res) {
    if (!res) return "—";
    var kinds = {};
    res.legs.forEach(function (l) { kinds[l.kind] = (kinds[l.kind] || 0) + l.km; });
    return fmtMin(res.min) + "（" + Object.keys(kinds).map(function (kk) { return MODE_N[kk] || kk; }).join("+") + "）";
  }
  function screenHtml(s) {
    var G = root.G;
    if (!G) return "";
    var T = ensure(G);
    var all = lines(G);
    var built = all.filter(function (l) { return l.status === "built"; });
    var bld = all.filter(function (l) { return l.status !== "built"; });
    var html = '<div class="sec-t" style="margin-top:18px">交通网络 · 线路与通行时间</div><div class="mp-info">';
    html += '<div class="scene-text" style="font-size:13px">已通车线路 <b>' + built.length + '</b> 条 · 在建 <b>' + bld.length + '</b> 条（铁路与高速按里程计通行时间；物流成本为到最近枢纽的元/吨，不含民航）</div>';
    if (all.length) {
      html += all.slice(0, 14).map(function (l) {
        var isB = l.status === "built";
        var st = isB ? ('已通车 · ' + l.year + ' 年') : ('在建 ' + l.progress + '%');
        return '<div style="display:flex;gap:8px;align-items:baseline;font-size:13px;line-height:1.7;padding:1px 0">'
          + '<span class="pill' + (isB ? '' : ' y') + '">' + esc(st) + '</span>'
          + '<span><b>' + esc(l.name) + '</b> · ' + l.km + ' 公里 · 约 ' + fmtMin(minOf(l.kind, l.km))
          + (isB ? '' : ' · 审批/预算/进度随工程卡结算') + '</span></div>';
      }).join("");
    } else {
      html += '<div class="empty">还没有新建的铁路或高速线路：在项目里立项一条「跨省高速铁路」或「省际通道高速扩容」，推进到竣工，线路会出现在地图上。</div>';
    }
    /* 通行时间：当前省会的例子 */
    var kk = (s && s.k) || (regions()[0] && regions()[0].k);
    var p = regionOf(kk);
    if (p) {
      var from = capId(kk);
      var tos = ["zhongjing", "donghai", "zhongzhou"].filter(function (x) { return x !== kk; });
      html += '<div class="kp-row" style="margin-top:8px"><b>' + esc(p.cap) + ' 出发最短路</b>：' + tos.map(function (tk) {
        var tp = regionOf(tk); if (!tp) return "";
        var res = timeBetween(G, from, capId(tk));
        return esc(tp.cap) + " " + legSummary(res);
      }).join(" · ") + '</div>';
      /* 物流成本 */
      var lg = T.logi && T.logi.prov && T.logi.prov[kk];
      if (lg) {
        html += '<div class="kp-row">全省物流成本均值 <b>' + lg.cost + ' 元/吨</b>（基础网 ' + lg.base + ' 元/吨'
          + (lg.delta < 0 ? ('，降 ' + Math.abs(lg.delta) + ' 元/吨') : '') + '）</div>';
      }
    }
    html += '</div>';
    return html;
  }

  /* ---------- 自检 ---------- */
  function selfTest(G) {
    var flags = [];
    try {
      var b = buildBase();
      if (!b || b.nodes.length < 100) flags.push("交通节点不足：" + (b ? b.nodes.length : 0));
      if (!b || b.edges.length < 150) flags.push("基础边不足：" + (b ? b.edges.length : 0));
      var g = graphOf(G);
      var kinds = {};
      g.edges.forEach(function (e) { kinds[e.kind] = 1; });
      ["road", "expr", "rail", "hsr", "air"].forEach(function (kk) { if (!kinds[kk]) flags.push("缺交通方式：" + kk); });
      var t = timeBetween(G, capId("zhongjing"), capId("donghai"));
      if (!t || !(t.min > 0)) flags.push("省会间通行时间缺失");
      var T = ensure(G);
      if (T && T.lines) {
        T.lines.forEach(function (l) { if (!(l.km > 0)) flags.push("线路缺里程：" + l.id); });
      }
      if (typeof root.SAVE_DEFAULTS !== "undefined" && !("transport" in root.SAVE_DEFAULTS)) flags.push("G.transport 没登记进 SAVE_DEFAULTS");
    } catch (e) {
      flags.push("自检异常：" + (e && e.message || e));
    }
    return flags;
  }

  HX.transport = {
    ensure: ensure, graphOf: graphOf, base: buildBase, cityPos: cityPos, nodeId: function (k, city) { return k + "|" + city; },
    capId: capId, timeBetween: timeBetween, logiOfGraph: logiOfGraph, recomputeLogi: recomputeLogi,
    attachProject: attachProject, onProjectDone: onProjectDone, lines: lines, yearTick: yearTick,
    mapOverlaySvg: mapOverlaySvg, screenHtml: screenHtml, selfTest: selfTest,
    modeName: MODE_N, speed: SPEED, freight: FREIGHT, baseRail: BASE_RAIL, hubs: HUBS
  };
  if (typeof root.hxTransportAttach === "undefined") {
    root.hxTransportAttach = function (p, G) { return attachProject(G || root.G, p); };
  }
})(typeof window !== "undefined" ? window : this);
