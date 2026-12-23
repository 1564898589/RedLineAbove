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

  /* 枢纽与既有干线按 32 省实时几何推导（模块加载早于 hx32，不能在这里固化 key） */
  function capKeyOf(rs) {
    for (var i = 0; i < rs.length; i++) if (rs[i].kind === "capital") return rs[i].k;
    return rs.length ? rs[0].k : "";
  }
  function hubsOf() {
    var rs = regions().slice();
    if (!rs.length) return [];
    var ck = capKeyOf(rs);
    var rest = rs.filter(function (p) { return p.k !== ck; })
      .sort(function (a, b) { return (b.gdp || 0) - (a.gdp || 0); });
    return [ck].concat(rest.slice(0, 2).map(function (p) { return p.k; }));
  }
  function cxyOf(p) { return [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2]; }
  function baseLinks() {
    var rs = regions().slice(), out = [];
    if (!rs.length) return out;
    var ck = capKeyOf(rs);
    var byGdp = rs.slice().sort(function (a, b) { return (b.gdp || 0) - (a.gdp || 0); });
    var gdpTop = byGdp.slice(0, 8).map(function (p) { return p.k; });
    /* 铁路干线：东西向成链，相邻两省连普速；两端都在 GDP 前八的相邻对升高铁 */
    var we = rs.slice().sort(function (a, b) { return cxyOf(a)[0] - cxyOf(b)[0]; });
    for (var i = 0; i < we.length - 1; i++) {
      var A = we[i].k, B = we[i + 1].k;
      var kind = (gdpTop.indexOf(A) >= 0 && gdpTop.indexOf(B) >= 0) ? "hsr" : "rail";
      out.push([A, B, kind]);
    }
    /* 首都枢纽：到 GDP 前六省各一条，前两条为高铁 */
    gdpTop.filter(function (k) { return k !== ck; }).slice(0, 6).forEach(function (k, ix) {
      out.push([ck, k, ix < 2 ? "hsr" : "rail"]);
    });
    /* 水运：沿海省份按南北相连 */
    var coast = rs.filter(function (p) { return p.coastal; }).sort(function (a, b) { return cxyOf(a)[1] - cxyOf(b)[1]; });
    for (var w = 0; w < coast.length - 1; w++) out.push([coast[w].k, coast[w + 1].k, "water"]);
    /* 民航：首都 ↔ GDP 前十；最富两省互飞 */
    byGdp.slice(0, 10).forEach(function (p) { if (p.k !== ck) out.push([ck, p.k, "air"]); });
    if (byGdp.length > 1) out.push([byGdp[0].k, byGdp[1].k, "air"]);
    return out;
  }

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
    /* 省内：地市 → 省会（普通公路标国道；GDP 前二加高速）＋地市间就近接省道（0.18.56 路网成图） */
    regions().forEach(function (p) {
      var cap = capOf(p.k); if (!cap) return;
      var list = nodes.filter(function (n) { return n.k === p.k && !n.cap; })
        .sort(function (x, y) { return y.gdp - x.gdp; });
      list.forEach(function (n, i) {
        var km = kmOf(n.id, cap);
        addEdge({ id: "rd:" + n.id + "-" + cap, kind: "road", a: n.id, b: cap, km: km, lv: "nat" });
        if (i < 2) addEdge({ id: "ex:" + n.id + "-" + cap, kind: "expr", a: n.id, b: cap, km: km, lv: "expr" });
      });
      /* 省道：按 GDP 序挨个并入「已连网集合」，每个地市连最近的一个，连成一张真正的网 */
      var linked = [cap];
      list.forEach(function (n) {
        var best = null, bd = 1e18;
        linked.forEach(function (id) {
          if (id === cap && (seen["rd:" + n.id + "-" + cap] || seen["rd:" + cap + "-" + n.id])) return;
          var dd = kmOf(n.id, id);
          if (dd < bd) { bd = dd; best = id; }
        });
        if (best) addEdge({ id: "rd:" + n.id + "-" + best, kind: "road", a: n.id, b: best, km: bd, lv: "prov" });
        linked.push(n.id);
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
        if (kind) addEdge({ id: (kind === "expr" ? "ex:" : "rd:") + a + "-" + b, kind: kind, a: a, b: b, km: km, lv: kind === "expr" ? "expr" : "nat" });
      }
    }
    /* 既有铁路 / 水运 / 民航（按 32 省几何生成） */
    baseLinks().forEach(function (t) {
      var a = capOf(t[0]), b = capOf(t[1]); if (!a || !b) return;
      var pre = t[2] === "water" ? "wt:" : (t[2] + ":");
      addEdge({ id: pre + a + "-" + b, kind: t[2], a: a, b: b, km: kmOf(a, b) });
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
    var hubs = hubsOf().map(function (k) {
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
  /* ---------- 道路拥堵与物流成本（31.4-5，0.93.18） ----------
     通行需求按本省 GDP、常住人口、景气折算；承载力按省内普通公路网当量里程、地市数
     与已通车干线折算（直辖市按城市路网保底）。拥堵指数 0.80~1.75（1.0 附近为平稳），
     乘进路网物流成本：成本 = 基础成本 ×（0.72 + 0.28 × 拥堵指数）。 */
  var CONG_W = { expr: 1.0, nat: 0.55, prov: 0.35 };
  function cClamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function cFin(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }
  function congLabel(c) {
    if (c >= 1.35) return "拥堵";
    if (c >= 1.15) return "偏挤";
    if (c >= 0.95) return "平稳";
    return "通畅";
  }
  function computeCongestion(G) {
    var T = G ? ensure(G) : null, out = { prov: {} };
    if (!G || !T) return out;
    var b = buildBase(), W = CONG_W, roadEq = {};
    b.edges.forEach(function (e) {
      if (!e.lv) return;
      var ka = e.a.split("|")[0];
      if (e.b.indexOf(ka + "|") !== 0) return;
      roadEq[ka] = (roadEq[ka] || 0) + (e.km || 0) * (W[e.lv] || 0.35);
    });
    var list = (G.juris && G.juris.prov && G.juris.prov.list) || [];
    regions().forEach(function (p) {
      var row = null;
      list.forEach(function (r) { if (!r.isNation && r.name === p.n) row = r; });
      var cs = citiesOf(p.k), muni = cs.length <= 2 || p.kind === "muni" || p.kind === "capital";
      var eq = muni ? Math.max(roadEq[p.k] || 0, 900) : (roadEq[p.k] || 300);
      var cityF = muni ? 1 : cClamp(cs.length / 11, 0.4, 1.2);
      var linesN = 0, lineBonus = 0;
      (T.lines || []).forEach(function (l) {
        if (!l || l.status !== "built") return;
        if (l.a === p.k || l.b === p.k) { linesN++; lineBonus += (l.kind === "hsr" ? 0.28 : 0.22); }
      });
      var gdp = cFin(row && row.gdp, p.gdp || 0), pop = cFin(row && row.pop, 1800);
      var econ = cFin(row && row.dims && row.dims.economy, 65);
      var load = 0.45 * (gdp / 12000) + 0.30 * (pop / 2000) + 0.25 * (econ / 70);
      var cap = 0.6 * (eq / 1000) + 0.4 * cityF + lineBonus;
      var ratio = cap > 0 ? load / cap : 3;
      var index = Math.round(cClamp(0.62 + 0.30 * ratio, 0.80, 1.75) * 100) / 100;
      out.prov[p.k] = {
        index: index, load: Math.round(load * 100) / 100, cap: Math.round(cap * 100) / 100,
        ratio: Math.round(ratio * 100) / 100, lines: linesN, label: congLabel(index)
      };
    });
    return out;
  }
  function congestionOf(G, k) {
    if (!G || !k) return null;
    return computeCongestion(G).prov[k] || null;
  }
  function recomputeLogi(G) {    var T = ensure(G); if (!T) return null;
    var g = graphOf(G);
    var now = logiOfGraph(g), base = baseLogi();
    var out = { prov: {}, city: now.city };
    var cg = computeCongestion(G);
    regions().forEach(function (p) {
      var b0 = base.prov[p.k] || 0, c0 = now.prov[p.k];
      if (c0 === undefined) return;
      var ci = (cg.prov && cg.prov[p.k]) ? cg.prov[p.k].index : 1;
      var cc = Math.round(c0 * (0.72 + 0.28 * ci) * 10) / 10;
      out.prov[p.k] = { cost: cc, base: b0, delta: Math.round((cc - b0) * 10) / 10, raw: c0, cong: ci };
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
    try {
      var P = G.roadPlan;
      if (P && P.list) P.list.forEach(function (f) {
        if (!f || f.st !== "ing") return;
        if (T.lines.some(function (l) { return l.id === f.id; })) return;
        out.push({ id: f.id, status: "building", kind: f.kind, name: f.name, from: f.from, to: f.to, a: f.a, b: f.b,
          km: f.km, year: f.y0, stations: [f.nodeA, f.nodeB], progress: f.pct || 0, planned: true });
      });
    } catch (eR) { }
    return out;
  }

  /* ---------- 基建×科技共推（31.6-7，0.93.12）----------
     以前通车只按 0.5% 硬加 GDP，科技指数另在列国模型里自己涨，两条线互不相干。
     现在合成一项判断：协同系数 = 0.75 + 科技指数 × 0.005（科技 50 为 1.0，封顶 1.25），
     通车红利按系数放大；反过来，成网的在运线路每年给科技指数添一点增速
     （每条 +0.02，封顶 +0.25）。通车多、科技强，两边互相推着走。 */
  function synergy(G) {
    var tech = 50;
    try { if (G && G.intl && G.intl.own && typeof G.intl.own.tech === "number") tech = G.intl.own.tech; } catch (e) { }
    if (!(tech >= 0)) tech = 50; if (tech > 100) tech = 100;
    var T = G ? ensure(G) : null;
    var linesN = 0;
    if (T && T.lines) T.lines.forEach(function (l) { if (l && l.status === "built") linesN++; });
    var coef = 0.75 + tech * 0.005;
    if (coef > 1.25) coef = 1.25; if (coef < 0.75) coef = 0.75;
    coef = Math.round(coef * 1000) / 1000;
    var bonus = Math.round(Math.min(0.25, linesN * 0.02) * 1000) / 1000;
    return { tech: Math.round(tech * 10) / 10, lines: linesN, coef: coef, techBonus: bonus,
      upliftPct: Math.round(0.5 * coef * 1000) / 1000 };
  }

  /* ---------- 年度后果：沿线经济 + 企业物流成本 + 财政/考核沿用既有结算 ---------- */
  function yearTick(G) {
    if (!G) return { applied: 0, upliftPct: 0 };
    var T = ensure(G);
    if (!T || T.lastYear === G.year) return { applied: 0, upliftPct: 0 };
    T.lastYear = G.year;
    var syn = synergy(G), upPct = syn.upliftPct;     /* 基建×科技协同：通车红利按科技水平放大 */
    var applied = 0, upliftPct = 0;
    T.lines.forEach(function (l) {
      if (l.status !== "built") return;
      if ((l.effectN || 0) >= 4) return;
      var seenP = {};
      [l.a, l.b].forEach(function (k) {
        if (!k || seenP[k]) return; seenP[k] = 1;
        var rg = regionOf(k); if (!rg) return;
        var row = null;
        try {
          (G.juris && G.juris.prov && G.juris.prov.list || []).forEach(function (e) { if (!e.isNation && e.name === rg.n) row = e; });
        } catch (e) { }
        if (!row) return;
        row.gdp = Math.round((row.gdp || 0) * (1 + upPct / 100) * 10) / 10;
        applied++;
        upliftPct += upPct;
      });
      l.effectN = (l.effectN || 0) + 1;
    });
    if (applied) {
      T.uplift = T.uplift || {};
      T.uplift[G.year] = { prov: applied, pct: Math.round(upliftPct * 10) / 10, coef: syn.coef, tech: syn.tech, per: Math.round(upPct * 1000) / 1000 };
    }
    recomputeLogi(G);
    return { applied: applied, upliftPct: Math.round(upliftPct * 10) / 10, coef: syn.coef, tech: syn.tech, lines: syn.lines, techBonus: syn.techBonus, per: Math.round(upPct * 1000) / 1000 };
  }

  /* ---------- 地图叠加（下钻 SVG 组内的普通公路网＋线路层；同一投影、随缩放拖动） ---------- */
  function curvePath(x1, y1, x2, y2, bend) {
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    var dx = x2 - x1, dy = y2 - y1;
    var L = Math.sqrt(dx * dx + dy * dy) || 1;
    var ox = -dy / L, oy = dx / L;
    var cx = mx + ox * (bend || 0), cy = my + oy * (bend || 0);
    return "M" + x1.toFixed(1) + "," + y1.toFixed(1) + "Q" + cx.toFixed(1) + "," + cy.toFixed(1) + " " + x2.toFixed(1) + "," + y2.toFixed(1);
  }
  /* ---- 普通公路网图层（0.18.56 路网成图）：高速/国道/省道/县道/乡道/村道 逐级成网 ---- */
  var CLS_CN = { expr: "高速", nat: "国道", prov: "省道", county: "县道", town: "乡道", vil: "村道" };
  var CLS_PFX = { expr: "G", nat: "G", prov: "S", county: "X", town: "Y", vil: "C" };
  var CLS_KMH = { expr: 95, nat: 55, prov: 55, county: 55, town: 55, vil: 55 };
  var HW_DRAW = ["vil", "town", "county", "prov", "nat", "expr"];
  function lcg(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hwPad(cls, v) {
    var two = (cls === "expr" || cls === "prov");
    return CLS_PFX[cls] + (two ? ("0" + v).slice(-2) : String(v));
  }
  function hwNum(cls, seed, used) {
    var h = strHash0(seed), two = (cls === "expr" || cls === "prov");
    var v = two ? (10 + (h % 90)) : (100 + (h % 900));
    var lim = two ? 99 : 999, num = hwPad(cls, v), guard = 0;
    while (used[num] && guard++ < 90) { v = v >= lim ? (two ? 10 : 100) : v + 1; num = hwPad(cls, v); }
    used[num] = 1;
    return num;
  }
  function roadMeta(cls, seed, used, A, B, km) {
    var num = hwNum(cls, seed, used);
    var min = Math.round(km / CLS_KMH[cls] * 60);
    var t = min >= 60 ? (Math.floor(min / 60) + " 小时" + (min % 60 ? (" " + (min % 60) + " 分") : "")) : (min + " 分钟");
    return { num: num, name: CLS_CN[cls] + num, km: km, min: min,
      tip: CLS_CN[cls] + num + " · " + A + "—" + B + " · " + km + " 公里 · 约 " + t };
  }
  function geoNet(cs, seedStr) {
    var n = cs.length, an = cs.map(function (c) { return [c.cx, c.cy]; });
    function dst(i, j) { var dx = an[i][0] - an[j][0], dy = an[i][1] - an[j][1]; return Math.sqrt(dx * dx + dy * dy); }
    var seat = -1, bp = -1;
    cs.forEach(function (c, i) { if (c.t.seat && seat < 0) seat = i; });
    if (seat < 0) cs.forEach(function (c, i) { var w = (c.t.pop || 0) * 1e6 + (c.t.gdp || 0); if (w > bp) { bp = w; seat = i; } });
    if (seat < 0) seat = 0;
    var inSet = {}, edges = [], cnt = 1, guard = 0, i, j;
    inSet[seat] = 1;
    while (cnt < n && guard++ < 400) {
      var bi = -1, bj = -1, bdt = 1e18;
      for (i = 0; i < n; i++) if (inSet[i]) for (j = 0; j < n; j++) if (!inSet[j]) { var dd = dst(i, j); if (dd < bdt) { bdt = dd; bi = i; bj = j; } }
      if (bj < 0) break;
      edges.push({ a: bi, b: bj, w: bdt }); inSet[bj] = 1; cnt++;
    }
    var rnd = lcg(strHash0(seedStr)), have = {};
    edges.forEach(function (e) { have[Math.min(e.a, e.b) + "-" + Math.max(e.a, e.b)] = 1; });
    var want = n - 1 + Math.max(1, Math.floor(n / 4)), tries = 0;
    while (Object.keys(have).length < want && tries++ < 24) {
      var xa = Math.floor(rnd() * n), xb = Math.floor(rnd() * n);
      if (xa === xb) continue;
      var hk = Math.min(xa, xb) + "-" + Math.max(xa, xb);
      if (have[hk]) continue;
      var dl = dst(xa, xb);
      if (!(dl > 0) || dl > bdt * 2.2) continue;
      have[hk] = 1; edges.push({ a: xa, b: xb, w: dl });
    }
    return { an: an, edges: edges, seat: seat };
  }
  /* 逐级路网：d=1 省层用基础图（高速/国道/省道）；d=2 市层（国道/省道）；d=3 县层（县道/乡道）；d=4 乡层（村道，按每村通村路里程/硬化率） */
  function roadNet(d, k, city, county, town, cs) {
    var out = { nodes: [], edges: [], cls: {} };
    HW_DRAW.forEach(function (x) { out.cls[x] = 0; });
    if (!cs || cs.length < 2) return out;
    var used = {}, i;
    if (d === 1) {
      var b = buildBase(), idx = {};
      cs.forEach(function (c, q) { idx[k + "|" + c.t.n] = q; out.nodes.push([c.cx, c.cy]); });
      var p0 = regionOf(k);
      if (p0 && p0.cap && idx[k + "|" + p0.cap] === undefined) {
        var sh0 = (root.GEO_SHAPES || {})[k];
        if (sh0 && sh0.c) { idx[k + "|" + p0.cap] = out.nodes.length; out.nodes.push([sh0.c[0], sh0.c[1]]); }
      }
      b.edges.forEach(function (e) {
        if (!e.lv) return;
        if (e.a.indexOf(k + "|") !== 0 || e.b.indexOf(k + "|") !== 0) return;
        var ia = idx[e.a], ib = idx[e.b];
        if (ia === undefined || ib === undefined) return;
        var meta = roadMeta(e.lv, e.id, used, e.a.split("|")[1], e.b.split("|")[1], e.km);
        out.edges.push({ cls: e.lv, a: ia, b: ib, w: 0, km: e.km, min: meta.min, num: meta.num, name: meta.name, tip: meta.tip, hard: 100 });
      });
    } else if (d === 2 || d === 3) {
      var net = geoNet(cs, "hw|" + d + "|" + k + "|" + (city || "") + "|" + (county || ""));
      net.edges.forEach(function (e, q) {
        var A = cs[e.a].t.n, B = cs[e.b].t.n;
        var km = Math.max(d === 2 ? 4 : 3, Math.round(e.w * KM_PER_PX));
        var onSeat = e.a === net.seat || e.b === net.seat;
        var cls = d === 2 ? (onSeat ? "nat" : "prov") : (onSeat ? "county" : "town");
        var meta = roadMeta(cls, "hw|" + d + "|" + k + "|" + (city || "") + "|" + (county || "") + "|" + q, used, A, B, km);
        out.edges.push({ cls: cls, a: e.a, b: e.b, w: e.w, km: km, min: meta.min, num: meta.num, name: meta.name, tip: meta.tip, hard: 100 });
      });
    } else if (d === 4) {
      var VM = root.HX && HX.village;
      var vt = null;
      if (VM) { try { vt = VM.forTown(k, city, county, town); } catch (eV) { vt = null; } }
      var cidx = {}, seatI = -1;
      cs.forEach(function (c, q) { cidx[c.t.n] = q; if (c.t.seat && seatI < 0) seatI = q; });
      if (vt && vt.list && vt.list.length && seatI >= 0) {
        var sName = vt.seat || cs[seatI].t.n;
        vt.list.forEach(function (v, q) {
          if (v.seat) return;
          var ib = cidx[v.n];
          if (ib === undefined) { out.miss = (out.miss || 0) + 1; return; }
          var km = Math.max(1, Math.round((v.roads && v.roads.km) || 1)), hard = (v.roads && v.roads.hard) || 0;
          var meta = roadMeta("vil", "vil|" + k + "|" + city + "|" + county + "|" + town + "|" + v.n, used, sName, v.n, km);
          out.edges.push({ cls: "vil", a: seatI, b: ib, w: 0, km: km, min: meta.min, num: meta.num, name: meta.name, tip: meta.tip + " · 硬化率 " + hard + "%", hard: hard });
        });
      }
    }
    out.edges.forEach(function (e) { out.cls[e.cls] = (out.cls[e.cls] || 0) + 1; });
    return out;
  }
  function hwSvg(d, k, city, county, town, cs, inv) {
    var net = roadNet(d, k, city, county, town, cs);
    if (!net.edges.length) return "";
    var an = (net.nodes && net.nodes.length) ? net.nodes : cs.map(function (c) { return [c.cx, c.cy]; });
    var g = ['<g class="gd-highway" data-n="' + net.edges.length + '">'];
    var tags = [], bendK = d === 1 ? 1 : (d === 2 ? 0.6 : (d === 3 ? 0.4 : 0.28));
    HW_DRAW.forEach(function (cls) {
      net.edges.forEach(function (e, ei) {
        if (e.cls !== cls) return;
        var A = an[e.a], B = an[e.b];
        var dx = B[0] - A[0], dy = B[1] - A[1], len = Math.sqrt(dx * dx + dy * dy) || 1e-6;
        var ux = dx / len, uy = dy / len, pxn = -uy, pyn = ux;
        var bend = ((e.a + e.b + ei) % 2 ? 1 : -1) * Math.min(len * 0.14, 9 * bendK);
        var bend2 = bend * 0.34 + (((e.a * 7 + e.b * 13) % 5) - 2) * len * 0.012;
        var c1x = A[0] + ux * len * 0.34 + pxn * bend, c1y = A[1] + uy * len * 0.34 + pyn * bend;
        var c2x = A[0] + ux * len * 0.68 + pxn * bend2, c2y = A[1] + uy * len * 0.68 + pyn * bend2;
        var dd = "M" + A[0].toFixed(1) + "," + A[1].toFixed(1)
          + "C" + c1x.toFixed(1) + "," + c1y.toFixed(1) + " " + c2x.toFixed(1) + "," + c2y.toFixed(1)
          + " " + B[0].toFixed(1) + "," + B[1].toFixed(1);
        g.push('<path class="gd-hw-case ' + cls + '" vector-effect="non-scaling-stroke" d="' + dd + '"/>');
        g.push('<path class="gd-hw ' + cls + '" vector-effect="non-scaling-stroke" d="' + dd + '"><title>' + esc(e.tip) + '</title></path>');
        if ((d === 1 && cls !== "vil") || (d === 2 && cls === "nat")) {
          var txx = (A[0] + B[0]) / 2 + pxn * bend * 0.75, tyy = (A[1] + B[1]) / 2 + pyn * bend * 0.75;
          /* 路号牌避开城标/县标处的名称标注密集区 */
          var minD = d === 1 ? 20 : 0, clear = true;
          for (var ai = 0; ai < an.length; ai++) {
            var adx = an[ai][0] - txx, ady = an[ai][1] - tyy;
            if (adx * adx + ady * ady < minD * minD) { clear = false; break; }
          }
          if (clear) tags.push({ cls: cls, num: e.num, x: txx, y: tyy, ord: cls === "expr" ? 0 : (cls === "nat" ? 1 : 2) });
        }
      });
    });
    /* 路号牌：省层给 高速/国道/省道，市层给国道；按等级排，封顶 12 枚防挤 */
    tags.sort(function (a, b) { return a.ord - b.ord; });
    tags.slice(0, d === 1 ? 12 : 4).forEach(function (t) {
      var X = t.x.toFixed(1), Y = t.y.toFixed(1);
      g.push('<g class="gd-hwtag ' + t.cls + '" data-mx="' + X + '" data-my="' + Y + '" transform="translate(' + X + ',' + Y + ') scale(' + (inv || 1) + ')">'
        + '<rect x="-13" y="-6" width="26" height="12" rx="3" vector-effect="non-scaling-stroke"/>'
        + '<text y="2.8" text-anchor="middle">' + esc(t.num) + '</text></g>');
    });
    g.push('</g>');
    return g.join("");
  }
  function mapOverlaySvg(d, k, city, cs, county, town, inv) {
    if (!root.HX || !HX.transport) return "";
    var hw = hwSvg(d, k, city, county, town, cs, inv);
    var g = [];
    if (d === 1) {
      var G = root.G;
      if (G) {
        var T = ensure(G);
        var all = lines(G);
        var b = buildBase();
        /* 既有铁路干线（细、暗） */
        baseLinks().filter(function (t) { return t[2] === "rail" || t[2] === "hsr"; }).forEach(function (t) {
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
          var A2 = b.byId[l.a + "|" + l.from] || b.byId[capId(l.a)], C2 = b.byId[l.b + "|" + l.to] || b.byId[capId(l.b)];
          if (!A2 || !C2) return;
          var pa2 = cityPos(A2.k)[A2.city] || [A2.x, A2.y], pc2 = cityPos(C2.k)[C2.city] || [C2.x, C2.y];
          var built = l.status === "built";
          var col = built ? (l.kind === "hsr" ? "#b3261e" : "#1d5f8a") : "#c9772a";
          var dd2 = built ? "" : ' stroke-dasharray="6 4"';
          g.push('<path class="gd-tline ' + (built ? "built" : "building") + ' ' + esc(l.kind) + '" d="'
            + curvePath(pa2[0], pa2[1], pc2[0], pc2[1], (l.a < l.b ? 14 : -14))
            + '" fill="none" stroke="' + col + '" stroke-width="' + (built ? 2.4 : 1.8) + '" stroke-linecap="round" stroke-opacity=".85"' + dd2 + '>'
            + '<title>' + esc(l.name) + (built ? " · 已通车" : (" · 在建 " + l.progress + "%")) + ' · ' + l.km + ' 公里 · 约 '
            + Math.round(minOf(l.kind, l.km)) + ' 分钟</title></path>');
          /* 车站（两端省会节点） */
          [[pa2, l.from], [pc2, l.to]].forEach(function (q) {
            g.push('<g class="gd-station" data-n="' + esc(q[1]) + '">'
              + '<circle cx="' + q[0][0].toFixed(1) + '" cy="' + q[0][1].toFixed(1) + '" r="' + (built ? 3.4 : 2.8) + '" fill="#fff" stroke="' + col + '" stroke-width="1.8"/>'
              + '<title>' + esc(q[1]) + (built ? '站 · ' : '站（在建）· ') + esc(l.name) + '</title></g>');
          });
        });
      }
    }
    if (!hw && !g.length) return "";
    return '<g class="gd-transport" pointer-events="auto">' + hw + g.join("") + '</g>';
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
  /* ---------- 玩家通道规划（31.4-1，0.93.21） ----------
     闭环：自选任意两市与制式 → 概算/工期/通行与货运成本预估（纯图计算，不改档）→
     按职级权限、同级直通道去重、月度/并发与财政承受力审查立项 → 本级账本 queueSpend 列支 →
     月度推进施工 → 竣工写入 G.transport.lines 进全国路网 → Dijkstra 通行时间、拥堵与物流成本重算 →
     企业 logiCost、宏观 logiFactor/tradeOpen、4 年沿线 GDP 红利（同省只计一次）与 cityPop 人口流向联动。 */
  var RP_UNIT = { hsr: 110, expr: 48 };   /* 万元/公里 */
  var RP_KIND_N = { hsr: "高速铁路", expr: "高速/高等级公路" };
  function rpEnsure(G) {
    if (!G.roadPlan || typeof G.roadPlan !== "object" || Array.isArray(G.roadPlan)) G.roadPlan = { seq: 0, list: [] };
    var P = G.roadPlan;
    if (!Array.isArray(P.list)) P.list = [];
    if (typeof P.seq !== "number") P.seq = P.list.length;
    if (!P.sel || typeof P.sel !== "object") P.sel = null;
    return P;
  }
  function rpAbsY(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function rpYm(G) { return ((G && G.year) || 1) * 12 + ((G && G.month) || 1); }
  function rpHomeK(G) {
    try { if (typeof root.playerRegionKey === "function") { var k = root.playerRegionKey(); if (k) return k; } } catch (e) { }
    return (root.WORLD && root.WORLD.home) || (G && G.home) || "";
  }
  function rpTier(G) {
    try { return (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "county"; } catch (e) { return "county"; }
  }
  function rpSelfRow(G) {
    var t = rpTier(G), J = G.juris || {}, b = J[t], row = null;
    if (b && b.list) b.list.forEach(function (e) { if (!row && e && e.self) row = e; });
    var p = J.prov && J.prov.list;
    if (!row && p) p.forEach(function (e) { if (!row && e && !e.isNation && e.self) row = e; });
    if (!row && p) p.forEach(function (e) { if (!row && e && e.isNation) row = e; });
    return row;
  }
  function rpGraphWith(G, cand) {
    var g0 = graphOf(G), adj = {};
    g0.ids.forEach(function (id) { adj[id] = (g0.adj[id] || []).slice(); });
    var na = cand.nodeA, nb = cand.nodeB, kind = cand.kind, km = cand.km;
    if (!adj[na] || !adj[nb]) return g0;
    adj[na].push({ to: nb, kind: kind, km: km, min: minOf(kind, km), fr: freightOf(kind, km), eid: cand.cid || "preview" });
    adj[nb].push({ to: na, kind: kind, km: km, min: minOf(kind, km), fr: freightOf(kind, km), eid: cand.cid || "preview" });
    return { adj: adj, ids: g0.ids, byId: g0.byId };
  }
  function quote(G, o) {
    if (!G || !o) return { ok: false, err: "缺少起终点" };
    var b = buildBase(), na = o.from || o.nodeA, nb = o.to || o.nodeB, kind = o.kind === "hsr" ? "hsr" : (o.kind === "expr" ? "expr" : null);
    if (!na || !nb || na === nb) return { ok: false, err: "起点与终点不能是同一座城" };
    var A = b.byId[na], B = b.byId[nb];
    if (!A || !B) return { ok: false, err: "所选城市不在交通节点表内" };
    if (!kind) return { ok: false, err: "请选择通道等级" };
    var dx = A.x - B.x, dy = A.y - B.y, km = Math.max(40, Math.round(Math.sqrt(dx * dx + dy * dy) * KM_PER_PX));
    var unit = RP_UNIT[kind], cost = Math.round(km * unit);
    var mo = kind === "hsr" ? Math.max(10, Math.min(32, Math.round(km / 14))) : Math.max(8, Math.min(24, Math.round(km / 18)));
    var t0 = timeBetweenG(G, na, nb), minBefore = t0 ? t0.min : null, minDirect = Math.round(minOf(kind, km));
    var g1 = rpGraphWith(G, { nodeA: na, nodeB: nb, kind: kind, km: km, cid: "q" + na + nb + kind });
    var d1 = dijkstraAll(g1, na), minAfterEst = d1.dist[nb] === undefined ? minDirect : Math.round(d1.dist[nb]);
    var lg0 = logiOfGraph(graphOf(G)), lg1 = logiOfGraph(g1);
    var fa0 = lg0.city[na] || 0, fa1 = lg1.city[na] || 0, fb0 = lg0.city[nb] || 0, fb1 = lg1.city[nb] || 0;
    var pa = regionOf(A.k), pb = regionOf(B.k);
    return {
      ok: true, nodeA: na, nodeB: nb, a: A.k, b: B.k, provA: pa ? pa.n : A.k, provB: pb ? pb.n : B.k,
      from: A.city, to: B.city, kind: kind, kindName: RP_KIND_N[kind], km: km, unit: unit, cost: cost, mo: mo,
      minBefore: minBefore, minDirect: minDirect, minAfterEst: minAfterEst,
      fa0: Math.round(fa0 * 10) / 10, fa1: Math.round(fa1 * 10) / 10,
      fb0: Math.round(fb0 * 10) / 10, fb1: Math.round(fb1 * 10) / 10,
      name: A.city + "—" + B.city + (kind === "hsr" ? "高铁" : "高速")
    };
  }
  function startWhy(G, q) {
    if (!G || G.ended) return "当前不在任职状态";
    if (!q || !q.ok) return (q && q.err) || "起终点无效";
    var tier = rpTier(G), home = rpHomeK(G);
    if (tier === "town") return "乡镇一级不批跨城干线，请到县级及以上岗位申报";
    if (tier === "county") {
      if (q.kind !== "expr") return "县级本级只承担高速/高等级公路建设，高铁需市级及以上立项";
      if (q.a !== home && q.b !== home) return "县级只能申报连通本省（" + (regionOf(home) ? regionOf(home).n : home) + "）的通道";
    } else if (tier === "city") {
      if (q.a !== home && q.b !== home) return "市级只能申报连通本省的通道，跨省干线请由省级统筹";
    }
    var T = ensure(G), P = rpEnsure(G);
    var dup = (T.lines || []).some(function (l) {
      return l && l.status === "built" && l.kind === q.kind &&
        ((l.a === q.a && l.b === q.b && l.from === q.from && l.to === q.to) || (l.a === q.b && l.b === q.a && l.from === q.to && l.to === q.from));
    });
    if (dup) return "这两城之间已有同类通道通车，不必重复建设";
    var ing = P.list.filter(function (f) { return f && f.st === "ing"; });
    if (ing.some(function (f) { return (f.nodeA === q.nodeA && f.nodeB === q.nodeB) || (f.nodeA === q.nodeB && f.nodeB === q.nodeA); })) {
      return "这条走廊已经在施工中";
    }
    if (ing.length >= 2) return "最多同时在建 2 条通道，先把在建的干完";
    if (P.lastYm === rpYm(G)) return "本月已新立一条通道，下月再报";
    var row = rpSelfRow(G), led = row && row.ledger;
    if (led && led.revenue > 0) {
      var room = Math.floor(led.revenue * 0.35 - (led.queueSpend || 0));
      if (q.cost > room) return "本级年度追加支出上限为本级收入 35%，本年额度余 " + Math.max(0, Math.round(room)) + " 万元，装不下这条线";
    } else if (G.local && G.local.finance !== undefined && G.local.finance < 25) {
      return "本级财力吃紧（财政维度低于 25），先恢复财政再上大工程";
    }
    return "";
  }
  function startWith(G, o) {
    G = G || root.G;
    var q = quote(G, o), why = startWhy(G, q);
    if (why) return { ok: false, err: why };
    var P = rpEnsure(G), T = ensure(G);
    var f = {
      id: "rp" + (++P.seq), kind: q.kind, a: q.a, b: q.b, from: q.from, to: q.to,
      nodeA: q.nodeA, nodeB: q.nodeB, name: q.name, km: q.km, unit: q.unit,
      cost: q.cost, mo: q.mo, left: q.mo, pct: 0, minBefore: q.minBefore,
      st: "ing", y0: G.year, m0: G.month, y0Abs: rpAbsY(G), tier: rpTier(G)
    };
    /* 本级财政列支：与预算、设施同一本 queueSpend 账；国家/中央岗位账挂全国行兜底 */
    var row = rpSelfRow(G), beforeQ = 0;
    if (row) { if (!row.ledger) row.ledger = {}; beforeQ = row.ledger.queueSpend || 0; }
    try { if (root.HX && HX.economy && HX.economy.addBudgetSpend) HX.economy.addBudgetSpend(G.juris, rpTier(G), q.cost); } catch (eS) { }
    if (row) {
      if (typeof row.ledger.queueSpend !== "number" || row.ledger.queueSpend < beforeQ + q.cost) row.ledger.queueSpend = beforeQ + q.cost;
      f.ledgerAfter = row.ledger.queueSpend;
    }
    P.list.push(f); P.lastYm = rpYm(G);
    P.sel = { from: q.nodeA, to: q.nodeB, kind: q.kind };
    try { if (typeof root.pushLog === "function") root.pushLog("开工·" + q.name + "（" + q.km + " 公里，概算 " + q.cost + " 万元，工期 " + q.mo + " 个月）", "up"); } catch (eL) { }
    return { ok: true, id: f.id, item: f, quote: q };
  }
  function tickMonth(G) {
    G = G || root.G;
    var out = { ticked: 0, done: [], items: [] };
    if (!G || G.ended) return out;
    var P = rpEnsure(G), T = ensure(G), changed = false;
    P.list.forEach(function (f) {
      if (!f || f.st !== "ing") return;
      f.left = Math.max(0, (f.left || 0) - 1);
      f.pct = Math.round((1 - f.left / (f.mo || 1)) * 100);
      out.ticked++;
      if (f.left > 0) return;
      f.st = "done"; f.doneY = G.year; f.doneM = G.month; f.doneAbsY = rpAbsY(G); f.pct = 100;
      var ex = null;
      (T.lines || []).forEach(function (l) { if (l && l.id === f.id) ex = l; });
      if (!ex) {
        var spec = {
          id: f.id, pid: "rp" + f.id, kind: f.kind, a: f.a, b: f.b, from: f.from, to: f.to,
          nodeA: f.nodeA, nodeB: f.nodeB, km: f.km, name: f.name, stations: [f.nodeA, f.nodeB],
          year: G.year, status: "built", effectN: 0, planned: true
        };
        T.lines.push(spec); ex = spec;
      }
      GC = { sig: "", graph: null };
      var cg0A = congestionOf(G, f.a), cg0B = f.b !== f.a ? congestionOf(G, f.b) : null;
      var t1 = timeBetweenG(G, f.nodeA, f.nodeB);
      f.minAfter = t1 ? t1.min : Math.round(minOf(f.kind, f.km));
      recomputeLogi(G);
      var lg1 = T.logi || { city: {} }, ca1 = lg1.city[f.nodeA], cb1 = lg1.city[f.nodeB];
      var qBefore = f.freightA0 !== undefined ? f.freightA0 : null;
      try {
        var lg0 = logiOfGraph(baseGraph()), bA = (lg0.city || {})[f.nodeA] || 0, bB = (lg0.city || {})[f.nodeB] || 0;
        f.vsBaseA = Math.round((bA - (ca1 || 0)) * 10) / 10;
        f.vsBaseB = Math.round((bB - (cb1 || 0)) * 10) / 10;
      } catch (eLg) { }
      f.cgA1 = congestionOf(G, f.a) ? congestionOf(G, f.a).index : null;
      /* 本级实绩：通道经过当前任职省才给本级七维与政绩，跨区域为全国贡献记少量政绩 */
      var home = rpHomeK(G), isHome = f.a === home || f.b === home, gain = isHome ? (f.kind === "hsr" ? 4 : 3) : 1;
      if (G.stats && typeof G.stats.achievement === "number") G.stats.achievement = Math.max(0, Math.min(100, Math.round(G.stats.achievement * 10) / 10 + gain));
      if (isHome) {
        var fx = f.kind === "hsr" ? { economy: 3.2, livelihood: 1.4, popularity: 1.4 } : { economy: 2.2, livelihood: 1.0, popularity: 1.2 };
        try {
          var rng = (typeof root.RNG === "function") ? new root.RNG((G.seed || 1) + strHash0(f.id) + G.year * 13 + G.month * 7) : { range: function (lo, hi) { return Math.round((lo + hi) / 2); } };
          if (typeof root.applyFx === "function") root.applyFx(fx, rng);
        } catch (eFx) { }
      }
      f.homeGain = isHome;
      changed = true;
      out.done.push(f.name);
      out.items.push(f);
      try { if (typeof root.pushLog === "function") root.pushLog("通车·" + f.name + "：两端通行由 " + (f.minBefore === null ? "—" : f.minBefore + " 分钟") + " 缩至 " + f.minAfter + " 分钟，接入全国路网", "good"); } catch (eL2) { }
      try { if (typeof root.hxAnnalsLine === "function") root.hxAnnalsLine("政事", "「" + f.name + "」建成通车，全长 " + f.km + " 公里，总投资 " + f.cost + " 万元。"); } catch (eAn) { }
    });
    if (changed || out.ticked) recomputeLogi(G);
    return out;
  }
  function rpDefaultSel(G, s) {
    var P = rpEnsure(G), b = buildBase(), sel = P.sel;
    if (sel && sel.from && sel.to && sel.from !== sel.to && b.byId[sel.from] && b.byId[sel.to]) return sel;
    var hk = (s && s.k && citiesOf(s.k).length ? s.k : rpHomeK(G)) || (regions()[0] && regions()[0].k);
    var pk = rpHomeK(G), fromId = pk + "|" + ((root.WORLD && WORLD.city) || (regionOf(pk) && regionOf(pk).cap) || "");
    if (!b.byId[fromId]) fromId = capId(hk) || (b.nodes[0] && b.nodes[0].id);
    var cs = citiesOf(hk), toId = null;
    for (var i = 0; i < cs.length; i++) {
      var cid = hk + "|" + cs[i].n;
      if (cid !== fromId && b.byId[cid]) { toId = cid; break; }
    }
    if (!toId) {
      for (var j = 0; j < b.nodes.length; j++) { if (b.nodes[j].id !== fromId) { toId = b.nodes[j].id; break; } }
    }
    P.sel = { from: fromId, to: toId || fromId, kind: "hsr" };
    return P.sel;
  }
  function rpQuoteInner(q) {
    if (!q || !q.ok) return '<span style="color:#a33">概算不可用：' + esc(q && q.err || "") + '</span>';
    var t0 = q.minBefore === null ? "不通直达" : fmtMin(q.minBefore), t1 = fmtMin(q.minAfterEst);
    var saveA = Math.round((q.fa0 - q.fa1) * 10) / 10, saveB = Math.round((q.fb0 - q.fb1) * 10) / 10;
    return '里程 <b>' + q.km + '</b> 公里 · 概算 <b>' + q.cost + '</b> 万元 · 工期 <b>' + q.mo + '</b> 个月'
      + '<br>通行时间：现在 ' + t0 + ' → 建成后 <b>' + t1 + '</b>（本线直达约 ' + fmtMin(q.minDirect) + '）'
      + '<br>货运到枢纽：' + esc(q.from) + ' ' + q.fa0 + ' → ' + q.fa1 + ' 元/吨（' + (saveA >= 0 ? '省 ' + saveA : '增 ' + (-saveA)) + '）'
      + '；' + esc(q.to) + ' ' + q.fb0 + ' → ' + q.fb1 + ' 元/吨（' + (saveB >= 0 ? '省 ' + saveB : '增 ' + (-saveB)) + '）';
  }
  function previewDom() {
    var G = root.G; if (!G || !root.document) return null;
    var ef = root.document.getElementById("rp-from"), et = root.document.getElementById("rp-to"), ek = root.document.getElementById("rp-kind");
    if (!ef || !et || !ek) return null;
    var P = rpEnsure(G); P.sel = { from: ef.value, to: et.value, kind: ek.value };
    var q = quote(G, P.sel), box = root.document.getElementById("rp-quote");
    if (box) box.innerHTML = rpQuoteInner(q);
    return q;
  }
  function startDom() {
    var G = root.G; if (!G) return { ok: false, err: "无档案" };
    var ef = root.document && root.document.getElementById("rp-from"), et = root.document && root.document.getElementById("rp-to"), ek = root.document && root.document.getElementById("rp-kind");
    var sel = (ef && et && ek) ? { from: ef.value, to: et.value, kind: ek.value } : (rpEnsure(G).sel || {});
    var q = quote(G, sel), why = startWhy(G, q);
    if (why) { if (typeof root.toast === "function") root.toast(why); return { ok: false, err: why }; }
    if (typeof root.confirm2 === "function" && !root.confirm2("立项「" + q.name + "」？\n里程 " + q.km + " 公里，概算 " + q.cost + " 万元从本级财政列支，工期 " + q.mo + " 个月。")) return { ok: false, cancel: true };
    var r = startWith(G, sel);
    if (typeof root.toast === "function") root.toast(r.ok ? ("已立项开工：" + q.name + "，" + q.mo + " 个月后竣工") : r.err);
    try { if (typeof root.save === "function") root.save(); if (typeof root.render === "function") root.render(); } catch (e) { }
    return r;
  }
  function rpHtml(G, s) {
    var P = rpEnsure(G), sel = rpDefaultSel(G, s), b = buildBase();
    var q = quote(G, sel);
    function optsFor(which) {
      var out = "";
      regions().forEach(function (p) {
        var ns = b.nodes.filter(function (n) { return n.k === p.k; });
        if (!ns.length) return;
        out += '<optgroup label="' + esc(p.n) + '">' + ns.map(function (n) {
          return '<option value="' + esc(n.id) + '"' + (n.id === sel[which] ? ' selected' : '') + '>' + esc(n.city) + '</option>';
        }).join("") + '</optgroup>';
      });
      return out;
    }
    var h = '<div class="sec-t" style="margin-top:14px">道路规划 · 自选走廊建设</div>';
    h += '<div class="kp-row" style="font-size:12.5px;color:var(--ink-2)">自选两端城市（不限省会）与等级，造价从本级财政追加支出列支；月度施工，竣工即并入上方全国路网，缩短通行、分流拥堵、压低物流成本并给沿线省份连续 4 年 GDP 红利。</div>';
    h += '<div class="kp-row" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px">'
      + '<label>起点 <select id="rp-from" onchange="HX.roadPlan.preview()">' + optsFor("from") + '</select></label>'
      + '<label>终点 <select id="rp-to" onchange="HX.roadPlan.preview()">' + optsFor("to") + '</select></label>'
      + '<label>等级 <select id="rp-kind" onchange="HX.roadPlan.preview()">'
      + '<option value="hsr"' + (sel.kind !== "expr" ? ' selected' : '') + '>高铁（250 km/h）</option>'
      + '<option value="expr"' + (sel.kind === "expr" ? ' selected' : '') + '>高速/高等级公路（95 km/h）</option></select></label>'
      + '<button type="button" class="fac-go" id="rp-go" onclick="HX.roadPlan.startDom()">立项修路</button></div>';
    h += '<div class="kp-row" id="rp-quote">' + rpQuoteInner(q) + '</div>';
    var tier = rpTier(G);
    h += '<div class="kp-row" style="font-size:12px;color:var(--ink-2)">权限与额度：'
      + (tier === "county" ? '县级可建高速类且须连通本省' : tier === "city" ? '市级可建高铁/高速但须连通本省' : tier === "town" ? '乡镇暂不可立项跨城干线' : '当前职级可建全国任意走廊')
      + '；每月新立 1 条、同时在建不超过 2 条；本年本级追加支出（含其他工程）累计不超过本级年收入 35%。货运预估为静态路网测算，未计入通车后拥堵缓解的额外收益。</div>';
    var ing = P.list.filter(function (f) { return f && f.st === "ing"; });
    var done = P.list.filter(function (f) { return f && f.st === "done"; }).slice(-6).reverse();
    if (ing.length) {
      h += '<div class="kp-row" style="margin-top:4px"><b>在建通道（' + ing.length + '/2）</b>：' + ing.map(function (f) {
        return esc(f.name) + ' ' + f.km + ' 公里（已 ' + f.pct + '%，剩 ' + f.left + '/' + f.mo + ' 个月）';
      }).join('；') + '</div>';
    }
    if (done.length) {
      h += '<div class="kp-row" style="font-size:12.5px"><b>已通车走廊</b>：' + done.map(function (f) {
        return esc(f.name) + '（' + (f.minBefore === null ? '—' : f.minBefore) + '→' + f.minAfter + ' 分钟' + (f.vsBaseA !== undefined ? '，较基础网省货运 ' + f.vsBaseA + ' 元/吨' : '') + '）';
      }).join('；') + '</div>';
    }
    return h;
  }
  var roadPlan = {
    ensure: rpEnsure, quote: quote, startWhy: startWhy, startWith: startWith, tickMonth: tickMonth,
    preview: previewDom, startDom: startDom, html: rpHtml, KIND: RP_KIND_N, UNIT: RP_UNIT
  };
  HX.roadPlan = roadPlan;

  function screenHtml(s) {
    var G = root.G;
    if (!G) return "";
    var T = ensure(G);
    var all = lines(G);
    var built = all.filter(function (l) { return l.status === "built"; });
    var bld = all.filter(function (l) { return l.status !== "built"; });
    var html = '<div class="sec-t" style="margin-top:18px">交通网络 · 线路与通行时间</div><div class="mp-info">';
    html += '<div class="scene-text" style="font-size:13px">已通车线路 <b>' + built.length + '</b> 条 · 在建 <b>' + bld.length + '</b> 条（铁路与高速按里程计通行时间；物流成本为到最近枢纽的元/吨，不含民航）</div>';
    var syn0 = synergy(G);
    html += '<div class="kp-row">基建×科技协同：科技指数 <b>' + syn0.tech + '</b>，协同系数 <b>' + syn0.coef.toFixed(2) + '</b>；通车线路每年给沿线省份 <b>+' + syn0.upliftPct.toFixed(3) + '%</b> 的 GDP 红利（连吃 4 年），成网 <b>' + syn0.lines + '</b> 条线路每年给科技指数添 <b>+' + syn0.techBonus.toFixed(2) + '</b>。</div>';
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
      var tos = [capKeyOf(regions())].concat(regions().slice().sort(function (a, b) { return (b.gdp || 0) - (a.gdp || 0); }).map(function (x) { return x.k; }))
        .filter(function (x, i, arr) { return x && x !== kk && arr.indexOf(x) === i; }).slice(0, 3);
      html += '<div class="kp-row" style="margin-top:8px"><b>' + esc(p.cap) + ' 出发最短路</b>：' + tos.map(function (tk) {
        var tp = regionOf(tk); if (!tp) return "";
        var res = timeBetween(G, from, capId(tk));
        return esc(tp.cap) + " " + legSummary(res);
      }).join(" · ") + '</div>';
      /* 物流成本 */
      var lg = T.logi && T.logi.prov && T.logi.prov[kk];
      if (lg) {
        var lc = (typeof lg.cong === "number") ? lg.cong : 1;
        html += '<div class="kp-row">全省物流成本均值 <b>' + lg.cost + ' 元/吨</b>（基础网 ' + lg.base + ' 元/吨'
          + (lg.delta < 0 ? ('，省 ' + Math.abs(lg.delta) + ' 元/吨') : (lg.delta > 0 ? ('，多 ' + lg.delta + ' 元/吨') : '')) + '）'
          + ' · 道路拥堵指数 <b>' + lc + '</b>（' + congLabel(lc) + '）</div>'
          + '<div class="kp-row">拥堵按本省通行需求与路网承载算，1.0 附近为平稳：堵车会抬高物流成本，修通干线能分流。</div>';
      }
    }
    html += rpHtml(G, s);
    /* 普通公路网（0.18.56）：逐级路网条数与代表性示例（省→市→县→乡四层） */
    try {
      var dcl = (root.HX && HX.drill) ? HX.drill : null;
      if (dcl && dcl.geoCells) {
        var cs1 = dcl.geoCells(1, kk) || [];
        if (cs1.length) {
          var rn1 = roadNet(1, kk, null, null, null, cs1);
          var rn2 = null, rn3 = null, rn4 = null, cityNm = cs1[0].t.n, ctyNm = "", townNm = "";
          var cs2 = dcl.geoCells(2, kk, cityNm) || [];
          if (cs2.length) {
            rn2 = roadNet(2, kk, cityNm, null, null, cs2);
            ctyNm = cs2[0].t.n;
            var cs3 = dcl.geoCells(3, kk, cityNm, ctyNm) || [];
            if (cs3.length) {
              rn3 = roadNet(3, kk, cityNm, ctyNm, null, cs3);
              townNm = cs3[0].t.n;
              var cs4 = dcl.geoCells(4, kk, cityNm, ctyNm, townNm) || [];
              if (cs4.length) rn4 = roadNet(4, kk, cityNm, ctyNm, townNm, cs4);
            }
          }
          html += '<div class="kp-row" style="margin-top:8px"><b>普通公路网</b>：本省高速 <b>' + rn1.cls.expr + '</b> 条 · 国道 <b>' + rn1.cls.nat + '</b> 条 · 省道 <b>' + rn1.cls.prov + '</b> 条'
            + (rn2 ? ('；' + esc(cityNm) + ' 市域 国道 ' + rn2.cls.nat + ' · 省道 ' + rn2.cls.prov) : '')
            + (rn3 ? ('；' + esc(ctyNm) + ' 县 县道 ' + rn3.cls.county + ' · 乡道 ' + rn3.cls.town) : '')
            + (rn4 ? ('；' + esc(townNm) + ' 村道 ' + rn4.cls.vil) : '')
            + '（地图下钻逐级按颜色绘出，悬停看路号/里程/约需时间；工具栏「公路」可开关该图层）</div>';
        }
      }
    } catch (eR) { }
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
      var rsT = regions().slice();
      var ck = capKeyOf(rsT);
      var cc0 = null;
      for (var qi = 0; qi < rsT.length; qi++) if (rsT[qi].k === ck) cc0 = cxyOf(rsT[qi]);
      var far = rsT.filter(function (p) { return p.k !== ck; }).sort(function (a, b) {
        if (!cc0) return 0;
        var ca = cxyOf(a), cb = cxyOf(b);
        var da = Math.abs(ca[0] - cc0[0]) + Math.abs(ca[1] - cc0[1]);
        var db = Math.abs(cb[0] - cc0[0]) + Math.abs(cb[1] - cc0[1]);
        return db - da;
      })[0];
      var t = timeBetween(G, capId(ck), capId(far ? far.k : ck));
      if (!t || !(t.min > 0)) flags.push("省会间通行时间缺失");
      var T = ensure(G);
      if (T && T.lines) {
        T.lines.forEach(function (l) { if (!(l.km > 0)) flags.push("线路缺里程：" + l.id); });
      }
      if (T && T.logi && T.logi.prov) {
        Object.keys(T.logi.prov).forEach(function (kk) {
          var row = T.logi.prov[kk];
          if (row && typeof row.cong === "number" && (row.cong < 0.8 || row.cong > 1.75)) flags.push("拥堵指数越界：" + kk);
        });
      }
      if (typeof root.SAVE_DEFAULTS !== "undefined" && !("transport" in root.SAVE_DEFAULTS)) flags.push("G.transport 没登记进 SAVE_DEFAULTS");
      if (G && G.roadPlan && Array.isArray(G.roadPlan.list)) {
        G.roadPlan.list.forEach(function (f) { if (f && f.st === "done" && !T.lines.some(function (l) { return l.id === f.id; })) flags.push("通道规划已竣工但未入路网：" + f.id); });
      }
      /* 普通公路网（0.18.56）：省层路网非空、每条有路号/名/里程、两次生成一致 */
      var gk1 = capKeyOf(regions());
      var rsG = regions();
      for (var gi = 0; gi < rsG.length; gi++) { if (citiesOf(rsG[gi].k).length >= 3) { gk1 = rsG[gi].k; break; } }
      var gd = (root.HX && HX.drill && HX.drill.geoCells) ? HX.drill.geoCells(1, gk1) : [];
      if (gd && gd.length) {
        var rn = roadNet(1, gk1, null, null, null, gd), rnB = roadNet(1, gk1, null, null, null, gd);
        if (!rn.edges.length) flags.push("普通公路网为空");
        ["expr", "nat", "prov"].forEach(function (cc) { if (!rn.cls[cc]) flags.push("普通公路网缺等级：" + cc); });
        rn.edges.forEach(function (e) { if (!(e.km > 0) || !/^[GS]\d+$/.test(e.num || "") || !e.name) flags.push("公路缺字段：" + (e.num || "?")); });
        if (JSON.stringify(rn) !== JSON.stringify(rnB)) flags.push("普通公路网不确定");
      }
    } catch (e) {
      flags.push("自检异常：" + (e && e.message || e));
    }
    return flags;
  }

  HX.transport = {
    ensure: ensure, graphOf: graphOf, base: buildBase, cityPos: cityPos, nodeId: function (k, city) { return k + "|" + city; },
    capId: capId, timeBetween: timeBetween, logiOfGraph: logiOfGraph, recomputeLogi: recomputeLogi,
    congestionOf: congestionOf, congLabel: congLabel,
    attachProject: attachProject, onProjectDone: onProjectDone, lines: lines, yearTick: yearTick, synergy: synergy,
    mapOverlaySvg: mapOverlaySvg, screenHtml: screenHtml, selfTest: selfTest,
    roadNet: roadNet, roadSvg: hwSvg, roadCls: CLS_CN, hwOn: true,
    roadPlan: roadPlan, modeName: MODE_N, speed: SPEED, freight: FREIGHT, baseRail: function () { return baseLinks().filter(function (t) { return t[2] === "rail" || t[2] === "hsr"; }); }, hubs: hubsOf
  };
  if (typeof root.hxTransportAttach === "undefined") {
    root.hxTransportAttach = function (p, G) { return attachProject(G || root.G, p); };
  }
})(typeof window !== "undefined" ? window : this);
