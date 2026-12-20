
/* 地区禀赋（world/region.js）—— 32 省的先天禀赋、制约因素、发展路径与潜力评估
   先天：自然/地理条件与资源结构（来自 hx2027 省份记录，读档不变、不耗 RNG）。
   后天：GDP、财政、人口、企业结构（来自 G.juris 省域行，逐年变化）。
   禀赋不直接等于 GDP 加成：经「产业与企业结构 × 财政投资能力」折算成有限的转化增速，
   并偏向相应的项目与产业类型。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var ORDER = ["nat", "loc", "agri", "ind", "sci", "biz", "cult"];
  var DIMN = { nat: "自然资源", loc: "区位交通", agri: "农业基础", ind: "工业基础", sci: "科技人才", biz: "商贸金融", cult: "文化旅游" };

  var TRAIT_E = {
    metro:       { nat: 40, loc: 80, agri: 34, ind: 70, sci: 88, biz: 92, cult: 72 },
    coastal_mfg: { nat: 48, loc: 82, agri: 50, ind: 86, sci: 62, biz: 76, cult: 56 },
    port_trade:  { nat: 44, loc: 88, agri: 44, ind: 68, sci: 56, biz: 88, cult: 60 },
    logi:        { nat: 46, loc: 84, agri: 58, ind: 56, sci: 50, biz: 68, cult: 52 },
    tech:        { nat: 40, loc: 66, agri: 42, ind: 66, sci: 90, biz: 64, cult: 58 },
    heavy:       { nat: 84, loc: 58, agri: 40, ind: 82, sci: 52, biz: 50, cult: 40 },
    energy:      { nat: 92, loc: 46, agri: 38, ind: 64, sci: 46, biz: 42, cult: 44 },
    agri:        { nat: 54, loc: 46, agri: 90, ind: 42, sci: 42, biz: 40, cult: 50 },
    eco:         { nat: 62, loc: 44, agri: 72, ind: 36, sci: 44, biz: 38, cult: 86 },
    tourism:     { nat: 56, loc: 60, agri: 46, ind: 38, sci: 40, biz: 58, cult: 94 },
    outflow:     { nat: 48, loc: 48, agri: 64, ind: 38, sci: 34, biz: 36, cult: 50 },
    rich:        { nat: 52, loc: 72, agri: 48, ind: 76, sci: 66, biz: 82, cult: 58 },
    transfer:    { nat: 80, loc: 42, agri: 68, ind: 50, sci: 42, biz: 38, cult: 54 }
  };
  var PATH = {
    metro:       { k: "cap",     n: "首都经济与综合服务", d: "以政务、金融、商务服务和总部经济为主轴，向周边输出服务与规则。" },
    coastal_mfg: { k: "mfg",     n: "先进制造与外向型经济", d: "靠港口与制造配套承接外向订单，升级方向是高端制造与研发设计。" },
    port_trade:  { k: "port",    n: "港口贸易与航运服务", d: "以港兴市，做大贸易结算、航运服务与临港加工。" },
    logi:        { k: "logi",    n: "枢纽经济与物流集散", d: "把交通区位变成集疏运能力，发展仓储、物流与要素交易。" },
    tech:        { k: "tech",    n: "科创策源与成果转化", d: "高校与研发平台密集，重点是把成果就地变成产业。" },
    heavy:       { k: "heavy",   n: "资源深加工与产业升级", d: "重化家底厚，重点是延链补链、降耗减排和技改。" },
    energy:      { k: "energy",  n: "能源基地与绿色转型", d: "资源型经济，需要在能源保供与绿色转型之间找平衡。" },
    agri:        { k: "agri",    n: "现代农业与粮食安全", d: "耕地与水利是根本，重点是稳产提质与农产品加工。" },
    eco:         { k: "eco",     n: "生态保育与文旅融合", d: "生态本底好，适合走生态旅游、康养与特色农林。" },
    tourism:     { k: "tour",    n: "文旅康养目的地", d: "以风景人文立省，服务与秩序决定了口碑。" },
    outflow:     { k: "outflow", n: "劳务经济与返乡创业", d: "劳动力输出多，重点是把外出收入变成本地创业与消费。" },
    rich:        { k: "rich",    n: "高端服务与总部经济", d: "家底殷实，靠高端服务业与资本集聚继续领先。" },
    transfer:    { k: "transfer",n: "承接转移与资源转化", d: "资源厚而区位偏，要争取转移支付与承接产业转移。" }
  };
  var RES_E = {
    "煤炭": { nat: 10 }, "铁矿": { nat: 9 }, "石灰石": { nat: 5 }, "矿产": { nat: 9 }, "水能": { nat: 7 },
    "风能": { nat: 6 }, "稀土": { nat: 11 }, "天然气": { nat: 10 }, "盐业": { nat: 6 },
    "农业耕地": { agri: 11 }, "水资源": { agri: 8, nat: 2 }, "渔业": { agri: 8 }, "林地": { agri: 5, nat: 5 },
    "森林": { agri: 4, nat: 5 }, "水源涵养": { agri: 6, nat: 4 }, "生态景观": { cult: 8, nat: 3 },
    "港口岸线": { loc: 12, biz: 6 }, "交通枢纽": { loc: 11 }, "航运": { loc: 8, biz: 4 },
    "仓储用地": { loc: 5, ind: 4 }, "劳动力": { ind: 8 }, "制造业配套": { ind: 11 }, "产业配套": { ind: 8 },
    "财政积累": { biz: 8 }, "金融资本": { biz: 10 }, "高校人才": { sci: 12 }, "研发平台": { sci: 10 },
    "人才": { sci: 8 }, "劳动力输出": { agri: 2 }, "自然景观": { cult: 10 }, "人文景观": { cult: 9 },
    "旅游资源": { cult: 11 }
  };
  function resDelta(nm) {
    if (RES_E[nm]) return RES_E[nm];
    var d = {};
    if (/煤|铁|矿|气|能|电|稀|盐/.test(nm)) d.nat = 8;
    if (/耕地|水|农|渔|林|森|粮|棉|茶/.test(nm)) d.agri = 7;
    if (/港|航|交通|枢纽|物流/.test(nm)) d.loc = 9;
    if (/制造|配套|劳动|仓|产/.test(nm)) d.ind = 7;
    if (/高校|研发|人才|科技/.test(nm)) d.sci = 9;
    if (/金融|财政|商|贸/.test(nm)) d.biz = 8;
    if (/景|旅游|人文|生态/.test(nm)) d.cult = 8;
    return d;
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(v) { return Math.round(v); }
  var _cache = {};
  var _provCache = null;

  function worldProvs() {
    var W = null;
    try { W = (HX.world && HX.world.get) ? HX.world.get("hx2027") : null; } catch (e) { W = null; }
    return W;
  }
  function staticProv(k) {
    var W = worldProvs();
    if (W && W.provinces) {
      for (var i = 0; i < W.provinces.length; i++) if (W.provinces[i].id === k) return W.provinces[i];
    }
    var reg = (typeof regionByKey === "function") ? regionByKey(k) : null;
    return reg ? { id: reg.k, name: reg.n, trait: reg.trait, traitLabel: "", terrain: reg.terrain, terrainLabel: "", coastal: !!reg.coastal, areaKm2: reg.areaKm2 || 0, climate: { temp: 15, rain: 650 }, resources: ((typeof resListOf === "function") ? resListOf(k).map(function (r) { return r.n; }) : []), cities: [], capName: reg.cap || "" } : null;
  }

  function compute(k) {
    if (_cache[k]) return _cache[k];
    var pv = staticProv(k);
    if (!pv) return null;
    var trait = pv.trait || "logi";
    var base = TRAIT_E[trait] || TRAIT_E.logi;
    var e = { nat: base.nat, loc: base.loc, agri: base.agri, ind: base.ind, sci: base.sci, biz: base.biz, cult: base.cult };
    var res = (pv.resources || []).slice();
    res.forEach(function (nm) {
      var d = resDelta(nm);
      Object.keys(d).forEach(function (kk) { e[kk] += d[kk]; });
    });
    var terr = pv.terrain || "plain";
    if (terr === "mountain") { e.agri -= 8; e.loc -= 6; e.nat += 4; e.cult += 3; }
    else if (terr === "hill") { e.agri -= 3; e.loc -= 2; }
    else { e.agri += 4; e.loc += 2; }
    if (pv.coastal) { e.loc += 7; e.biz += 4; e.agri += 2; }
    var cl = pv.climate || {};
    var rain = Number(cl.rain) || 650;
    if (rain < 480) e.agri -= 8; else if (rain < 560) e.agri -= 3; else if (rain > 800) { e.agri += 5; e.nat += 3; }
    var temp = Number(cl.temp);
    if (!isNaN(temp) && (temp < 6 || temp > 24)) e.agri -= 3;
    var area = Number(pv.areaKm2) || 0;
    if (area > 150000) { e.nat += 4; e.agri += 2; } else if (area && area < 80000) e.nat -= 3;
    var ncity = (pv.cities || []).length;
    if (ncity) e.biz += clamp((ncity - 9) * 2, -6, 6);

    ORDER.forEach(function (kk) {
      var v = rnd(e[kk]);
      if (v > 86) v = 86 + (v - 86) * 0.4;
      if (v < 24) v = 24 - (24 - v) * 0.4;
      e[kk] = clamp(rnd(v), 16, 92);
    });

    var constraints = [];
    if (rain < 520 || !res.some(function (x) { return /水资源|水能|水源涵养/.test(x); })) {
      constraints.push({ k: "water", n: "水资源偏紧", d: "降水与水源偏少，高耗水产业和城市扩容要先算水账。" });
    }
    if (e.loc < 50) constraints.push({ k: "traffic", n: "区位交通偏弱", d: "不靠海、不临枢纽，物流和招商成本偏高。" });
    if (/heavy|energy|agri|outflow/.test(trait)) constraints.push({ k: "single", n: "产业结构偏单一", d: "经济对单一资源或传统产业依赖较深，抗波动能力弱。" });
    if (e.sci < 48) constraints.push({ k: "talent", n: "科教人才短板", d: "高校与研发平台少，人才外流压力大。" });
    if (/heavy|energy/.test(trait)) constraints.push({ k: "eco", n: "生态承载压力", d: "重化与能源产业比重大，减排和生态修复任务重。" });
    if (terr === "mountain") constraints.push({ k: "land", n: "山地多平地少", d: "可开发平地有限，基础设施与用地成本高。" });
    try {
      var W = worldProvs(), b = W && W.base && W.base[k];
      if (b && b.rev && b.exp) {
        var rv = (b.rev.tax || 0) + (b.rev.nontax || 0) + (b.rev.special || 0);
        var ex = (b.exp.admin || 0) + (b.exp.public || 0) + (b.exp.invest || 0) + (b.exp.maint || 0);
        if (ex > 0 && rv / ex < 0.7) constraints.push({ k: "fiscal", n: "财政自给偏弱", d: "自有收入难以覆盖刚性支出，依赖上级转移支付。" });
      }
    } catch (e2) {}

    var potential = calcPotential(e, constraints);
    var grade = gradeOf(potential);
    var pf = {
      k: k, n: pv.name, trait: trait, traitLabel: pv.traitLabel || trait,
      terrain: terr, terrainLabel: pv.terrainLabel || terr, coastal: !!pv.coastal,
      areaKm2: area, climate: { temp: temp, rain: rain }, capName: pv.capName || "",
      citiesN: ncity, res: res, endow: e, potential: potential, grade: grade,
      path: PATH[trait] || PATH.logi, constraints: constraints
    };
    try { applyOverlay(k, pf); } catch (eO) {}
    _cache[k] = pf;
    return pf;
  }

  function calcPotential(e, constraints) {
    var p = 0.20 * e.nat + 0.16 * e.loc + 0.12 * e.agri + 0.18 * e.ind + 0.20 * e.sci + 0.08 * e.biz + 0.06 * e.cult;
    p -= Math.min(8, constraints.length * 2);
    return clamp(rnd(p), 15, 95);
  }
  function gradeOf(p) { return p >= 78 ? "优势突出" : (p >= 66 ? "潜力较好" : (p >= 54 ? "中规中矩" : "禀赋受限")); }

  /* 动态事件叠加：永久禀赋增减 + 进行中的短板；不改动底表，清缓存即回原始口径 */
  function applyOverlay(k, pf) {
    var G = (typeof root !== "undefined" && root.G) || null;
    var st = G && G.regEv && G.regEv.byProv && G.regEv.byProv[k];
    if (!st) return;
    var changed = false;
    if (st.perm) {
      ORDER.forEach(function (d) { if (st.perm[d]) { pf.endow[d] = clamp(pf.endow[d] + st.perm[d], 12, 96); changed = true; } });
    }
    var ay = absYear(G);
    (st.active || []).forEach(function (ev) {
      if (!ev || ev.until < ay) return;
      if (ev.cons && !pf.constraints.some(function (c) { return c.k === ev.cons.k; })) { pf.constraints.push(ev.cons); changed = true; }
    });
    if (changed) {
      pf.potential = calcPotential(pf.endow, pf.constraints);
      pf.grade = gradeOf(pf.potential);
    }
  }
  function invalidate() { _cache = {}; _provCache = null; }

  function all() {
    if (_provCache) return _provCache;
    var list = [];
    var M = (typeof MAP_REGIONS !== "undefined") ? MAP_REGIONS : [];
    M.forEach(function (p) { var pf = compute(p.k); if (pf) list.push(pf); });
    list.sort(function (a, b) { return b.potential - a.potential; });
    list.forEach(function (pf, i) { pf.rank = i + 1; });
    _provCache = list;
    return list;
  }
  function profile(k) {
    if (!k || typeof k !== "string") return null;
    var pf = compute(k);
    if (!pf) return null;
    if (pf.rank === undefined) all();
    return pf;
  }
  function rankOf(k) { var pf = profile(k); return pf ? (pf.rank || 0) : 0; }

  /* 先天禀赋折算的基础转化率（0~2.6%/年）：只用于展示与兼容口径 */
  function baseGrowth(k) {
    var pf = profile(k);
    if (!pf || !pf.res.length) return 0;
    var e = pf.endow;
    var raw = (e.nat * 0.34 + e.ind * 0.30 + e.loc * 0.20 + e.agri * 0.08 + e.biz * 0.08 - 34) / 100;
    if (raw <= 0) return 0;
    return clamp(rnd(raw * 0.042 * 10000) / 10000, 0.0012, 0.026);
  }
  /* 转化通道：禀赋 × 真实在营企业的产业结构 × 财政投资能力；封顶 2.8% */
  function growthRate(row) {
    if (!row || !row.name) return 0;
    var k = (typeof regionKeyByName === "function") ? regionKeyByName(row.name) : "";
    if (!k) return 0;
    var pf = profile(k);
    if (!pf) return 0;
    var e = pf.endow;
    var raw = (e.nat * 0.34 + e.ind * 0.30 + e.loc * 0.20 + e.agri * 0.08 + e.biz * 0.08 - 34) / 100;
    if (raw <= 0) return 0;
    var rate = raw * 0.042;
    var ents = row.enterprises || [], act = 0, linked = 0;
    ents.forEach(function (en) {
      if (!en || (en.status && en.status !== "active")) return;
      act++;
      var ind = String(en.industry || "");
      if (ind === "energy" || ind === "agri" || ind === "manufacture") linked++;
    });
    if (act) rate *= 0.75 + 0.5 * (linked / act);
    var l = row.ledger;
    if (l && l.revenue > 0 && l.expenditure > 0) {
      rate *= clamp(0.8 + 0.3 * (l.revenue / l.expenditure - 0.7), 0.75, 1.15);
    }
    try {
      var G = (typeof root !== "undefined" && root.G) || null;
      var st = G && G.regEv && G.regEv.byProv && G.regEv.byProv[k];
      if (st) {
        var ay = absYear(G), add = 0;
        (st.active || []).forEach(function (ev) { if (ev && ev.until >= ay) add += (+ev.mod || 0); });
        rate += add;
      }
    } catch (eM) {}
    return clamp(rate, 0, 0.03);
  }
  /* 当前发展水平：从省域行 GDP/人口 与全国均值比，纯动态、不写回 */
  function currentOf(k) {
    var pf = profile(k);
    if (!pf) return { level: 50, desc: "" };
    var pc = 0, avg = 0, n = 0;
    try {
      if (typeof G !== "undefined" && G && G.juris && G.juris.prov && G.juris.prov.list) {
        G.juris.prov.list.forEach(function (r) {
          if (r.isNation || !r.name) return;
          var p = (typeof regionKeyByName === "function") ? regionKeyByName(r.name) : "";
          if (!p) return;
          n++;
          avg += (r.pop > 0 ? r.gdp / r.pop : 0);
          if (p === k) pc = (r.pop > 0 ? r.gdp / r.pop : 0);
        });
      }
    } catch (e) {}
    if (!pc) {
      try {
        var W = worldProvs(), b = W && W.base && W.base[k];
        if (b && b.pop > 0) pc = (b.grp / 10000) / (b.pop / 10000);
      } catch (e3) {}
    }
    if (n > 0) avg = avg / n;
    var level = 50, desc = "";
    if (pc > 0 && avg > 0) {
      var ratio = pc / avg;
      level = clamp(rnd(48 + (ratio - 1) * 55), 22, 92);
      desc = ratio >= 1.25 ? "人均产出明显高于全国均值" : (ratio >= 1.05 ? "略高于全国均值" : (ratio >= 0.85 ? "接近全国均值" : (ratio >= 0.65 ? "低于全国均值" : "明显低于全国均值")));
    }
    return { level: level, pc: rnd(pc * 100) / 100, ratio: avg > 0 ? pc / avg : 1, desc: desc };
  }
  /* 双轨对照：当前水平 vs 潜力 */
  function gapText(k) {
    var pf = profile(k); if (!pf) return "";
    var cur = currentOf(k);
    var d = cur.level - pf.potential;
    if (d <= -12) return "潜力尚未充分兑现，属于「禀赋厚、发展慢」的一类，后发空间大。";
    if (d >= 12) return "当前发展水平高于先天禀赋所能解释的范围，多靠后天积累与政策倾斜，需防后劲不足。";
    return "当前水平与禀赋大体相称，关键是沿着既定路径把潜力做实。";
  }
  /* 项目倾向：让出生/任职省份的禀赋影响到可接工程的类型 */
  function projBias(k) {
    var pf = profile(k);
    if (!pf) return {};
    var e = pf.endow, out = {};
    out.industry = 0.8 + e.ind / 50 + (e.nat > 70 ? 0.5 : 0) + (e.loc > 70 ? 0.2 : 0);
    out.infra = 0.8 + (e.loc < 60 ? 0.8 : 0.2) + (pf.constraints.some(function (c) { return c.k === "traffic" || c.k === "land"; }) ? 0.5 : 0);
    out.eco = 0.6 + (e.cult > 70 ? 0.8 : 0) + (e.agri > 70 ? 0.4 : 0) + (/heavy|energy/.test(pf.trait) ? 0.9 : 0);
    out.livelihood = 0.8 + (e.agri > 65 ? 0.5 : 0) + (e.biz < 50 ? 0.5 : 0);
    return out;
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }
  function panelHtml(k) {
    var pf = profile(k);
    if (!pf) return "";
    var cur = currentOf(k);
    var rad = "";
    try {
      if (window.HX && HX.viz && HX.viz.radar) {
        rad = HX.viz.radar(ORDER.map(function (d) { return { l: DIMN[d], v: pf.endow[d] }; }), { aria: k + " 禀赋七维雷达图" });
      }
    } catch (e) {}
    var bars = ORDER.map(function (d) {
      var v = pf.endow[d], cls = v >= 70 ? "g" : (v >= 50 ? "m" : "b");
      return '<div class="ps-row rg-bar"><span class="ps-k">' + esc(DIMN[d]) + '</span>'
        + '<div class="ps-bar"><i class="' + cls + '" style="width:' + v + '%"></i></div>'
        + '<span class="ps-v">' + v + '</span></div>';
    }).join("");
    var cons = pf.constraints.length
      ? pf.constraints.map(function (c) { return '<span class="rg-con" title="' + esc(c.d) + '">' + esc(c.n) + '</span>'; }).join("")
      : '<span class="rg-ok">暂无明显短板</span>';
    var consD = pf.constraints.slice(0, 3).map(function (c) { return '<li><b>' + esc(c.n) + '</b>：' + esc(c.d) + '</li>'; }).join("");
    var rate = baseGrowth(k);
    return '<div class="rg-h sec-t">地区禀赋与潜力 <span class="pill ' + (pf.potential >= 66 ? "g" : "") + '">' + esc(pf.grade) + ' · 潜力第 ' + (pf.rank || "-") + ' / 32</span></div>'
      + '<div class="rg-top">'
      + (rad ? '<div class="rg-rad">' + rad + '</div>' : '')
      + '<div class="rg-main">'
      + '<div class="rg-path"><label>发展路径</label><b>' + esc(pf.path.n) + '</b><p>' + esc(pf.path.d) + '</p></div>'
      + '<div class="rg-dual"><div><label>当前水平</label><b>' + cur.level + '</b><em>' + esc(cur.desc) + '</em></div>'
      + '<div><label>综合潜力</label><b>' + pf.potential + '</b><em>先天禀赋加权 · 扣减制约项</em></div></div>'
      + '<p class="rg-gap">' + esc(gapText(k)) + '</p>'
      + '</div></div>'
      + '<div class="rg-sub">七类禀赋</div>' + bars
      + '<div class="rg-sub">制约因素</div><div class="rg-cons">' + cons + '</div>'
      + (consD ? '<ul class="rg-cons-l">' + consD + '</ul>' : '')
      + '<div class="rg-sub">区位与自然条件</div>'
      + '<div class="mp-kv">'
      + '<div class="cell"><div class="k">地形</div><div class="v">' + esc(pf.terrainLabel) + '</div></div>'
      + '<div class="cell"><div class="k">气候</div><div class="v">' + esc((pf.climate.temp || 0) + "℃ · 年降水 " + (pf.climate.rain || 0) + " 毫米") + '</div></div>'
      + '<div class="cell"><div class="k">陆域面积</div><div class="v">' + esc(Math.round(pf.areaKm2) + " 平方公里") + '</div></div>'
      + '<div class="cell"><div class="k">沿海</div><div class="v">' + esc(pf.coastal ? "沿海省份" : "内陆省份") + '</div></div>'
      + '</div>'
      + (((typeof window !== "undefined") && window.HX && HX.regEv && HX.regEv.panelHtml) ? (function () { try { return HX.regEv.panelHtml(k); } catch (eEv) { return ""; } })() : "")
      + '<p class="rg-note">' + (rate > 0 ? ('资源禀赋不直接当 GDP 加成：它先落到相关产业与在营企业上，再按企业与财政的转化能力折算，全省每年自然增速约 <b>' + (Math.round(rate * 10000) / 100) + '%</b>，并随企业结构与财况浮动。') : '缺少可转化的工矿与农业资源，经济增长主要靠后天产业与投资。') + '</p>';
  }

  function selfTest() {
    var list = all(), bad = [];
    if (list.length !== 32) bad.push("count:" + list.length);
    var tops = {};
    list.forEach(function (pf) {
      ORDER.forEach(function (d) { if (!(pf.endow[d] >= 15 && pf.endow[d] <= 95)) bad.push(pf.k + ":" + d); });
      if (!(pf.potential >= 15 && pf.potential <= 95)) bad.push(pf.k + ":potential");
      if (!pf.path || !pf.path.n) bad.push(pf.k + ":path");
      var top = ORDER.slice().sort(function (a, b) { return pf.endow[b] - pf.endow[a]; })[0];
      tops[top] = (tops[top] || 0) + 1;
    });
    return { ok: bad.length === 0, n: list.length, bad: bad.slice(0, 5), topDims: Object.keys(tops).length };
  }

  HX.region = {
    v: 1, ORDER: ORDER, DIMN: DIMN, profile: profile, all: all, rankOf: rankOf,
    baseGrowth: baseGrowth, growthRate: growthRate, currentOf: currentOf, gapText: gapText,
    projBias: projBias, panelHtml: panelHtml, selfTest: selfTest, invalidate: invalidate
  };
})(typeof window !== "undefined" ? window : this);
