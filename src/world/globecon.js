/* 全球经济、多交易所股市、企业全生命周期、外资流动、历史基线与经济新闻（V19）
   状态落在 G.globecon（SAVE_DEFAULTS 已登记 globecon）。全部确定性（seed+year+id）。
   与旧系统关系：东澜交易所仍由 HX.stock 管账；全球屏把东澜作为 own 交易所接入统一行情，
   交易仍走 HX.stock 同一持仓与资金；海外市场独立持仓走 HX.wealth 同一活期账户。
   规则：死亡/退市/被并购企业永不删除；首日/停牌/退市/无交易所都有明确状态。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var V = 1;
  var ui = { tab: "home", q: "", ex: "", sector: "", sort: "cap", firm: null, tf: "M", span: 60,
    histCtry: "own", newsId: "", macroCtry: "own", evt: null };
  var _listScroll = 0, _restoreScroll = null;

  var SEC = {
    energy: { n: "能源", beta: 1.05, vol: 0.075, cyc: 1.15, res: 0.62 },
    materials: { n: "原材料", beta: 1.10, vol: 0.065, cyc: 1.20, res: 0.66 },
    industrial: { n: "工业制造", beta: 1.05, vol: 0.050, cyc: 1.10, res: 0.66 },
    consumer: { n: "消费", beta: 0.82, vol: 0.040, cyc: 0.65, res: 0.58 },
    health: { n: "医药健康", beta: 0.68, vol: 0.042, cyc: 0.35, res: 0.50 },
    finance: { n: "金融", beta: 1.02, vol: 0.055, cyc: 1.05, res: 0.00 },
    tech: { n: "科技", beta: 1.32, vol: 0.070, cyc: 0.85, res: 0.42 },
    telecom: { n: "通信传媒", beta: 0.90, vol: 0.048, cyc: 0.60, res: 0.46 },
    utilities: { n: "公用事业", beta: 0.45, vol: 0.028, cyc: 0.20, res: 0.45 },
    transport: { n: "交通运输", beta: 0.98, vol: 0.050, cyc: 1.05, res: 0.52 }
  };
  var SEC_KEYS = Object.keys(SEC);
  var SEC_CN_TO_KEY = { "装备制造": "industrial", "能源化工": "energy", "公用事业": "utilities", "金融": "finance",
    "电子科技": "tech", "建筑建材": "materials", "医药健康": "health", "交通物流": "transport", "农业食品": "consumer", "文化传媒": "telecom" };
  var IK_SEC = {
    energy: ["energy", "utilities", "materials"], food: ["consumer", "health", "materials"],
    minerals: ["materials", "energy", "industrial"], finance: ["finance", "tech", "transport"],
    tech: ["tech", "telecom", "finance"], sealane: ["transport", "industrial", "consumer"],
    water: ["utilities", "industrial", "consumer"], hegemony: ["finance", "tech", "industrial"]
  };
  var DEV_N = ["发展中", "中等发展", "发达"];
  var STAGE_N = { new: "初创", growing: "成长", mature: "成熟", declining: "衰退", bankrupt: "破产" };
  var OWN_N = { private: "民营", state: "国有", foreign: "外资控股", mixed: "混合", public: "公众公司" };
  var STATUS_N = { active: "存续", bankrupt: "破产清算", acquired: "被收购", merged: "已合并", liquidated: "已清算",
    split: "已分拆", nationalized: "已国有化", privatized: "已私有化" };
  var TF_N = { I: "分时", D: "日K", W: "周K", M: "月K", Y: "年K" };
  var INV = [
    { id: "pension", n: "主权与养老基金", cap: 90000, risk: 0.32, w: { rate: 0.45, value: 0.65, growth: 0.20, fx: 0.15, stability: 0.55, risk: 0.9, momentum: 0.10 } },
    { id: "mutual", n: "共同基金", cap: 70000, risk: 0.55, w: { rate: 0.55, value: 0.55, growth: 0.45, fx: 0.30, stability: 0.35, risk: 1.0, momentum: 0.35 } },
    { id: "hedge", n: "对冲基金", cap: 42000, risk: 0.92, w: { rate: 1.35, value: 0.30, growth: 0.35, fx: 0.75, stability: 0.10, risk: 1.2, momentum: 0.85 } },
    { id: "sovereign", n: "战略主权资本", cap: 52000, risk: 0.46, w: { rate: 0.25, value: 0.40, growth: 0.50, fx: 0.15, stability: 0.80, risk: 0.7, momentum: 0.15 } },
    { id: "strategic", n: "产业战略投资者", cap: 38000, risk: 0.62, w: { rate: 0.20, value: 0.55, growth: 0.75, fx: 0.15, stability: 0.60, risk: 0.9, momentum: 0.10 } }
  ];
  var FOUNDER_A = ["云岭", "东华", "澜江", "中州", "南泽", "海云", "岭南", "西川", "北原", "江海", "青禾", "华胥", "越山", "临川", "松岭", "启元", "恒泰", "汇通", "博远", "正维", "曜石", "鹰堡", "银湖", "白桦", "极光", "晨光", "湄安", "棕榈", "圣辉", "铁岭", "赤砂", "霜原", "云台", "南屿", "瀚海", "金川"];
  var FOUNDER_B = ["实业", "科技", "能源", "制造", "建设", "材料", "物流", "金融", "医药", "食品", "电子", "传媒", "公用", "航运", "矿业", "农垦", "智能", "精工", "化工", "重工"];
  var FOUNDER_C = ["集团", "股份", "控股", "有限公司", "工业", "公司"];
  var PROD_POOL = ["新一代主机", "节能电机", "工业软件", "储能系统", "特种钢材", "冷链物流", "创新药", "智能终端", "清洁发电", "高端面料", "精密轴承", "跨境电商", "数据服务", "绿色建材", "海工装备"];

  function fin(v, d) { v = +v; return isFinite(v) ? v : d; }
  function r2(v) { return Math.round(fin(v, 0) * 100) / 100; }
  function r1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function ay() { try { if (typeof root.absYear === "function") return root.absYear(); } catch (e) { } return fin(root.G && root.G.year, 1) + 1999; }
  function curAbs(G) { return ay() * 12 + fin(G && G.month, 1) - 1; }
  function monthOf(abs) { return abs % 12 + 1; }
  function yearOf(abs) { return Math.floor(abs / 12); }
  function dateTxt(abs) { abs = Math.round(abs); return yearOf(abs) + "年" + monthOf(abs) + "月"; }
  function h01(s) {
    s = String(s); var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h / 4294967296;
  }
  function rng(s) {
    s = String(s); var a = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 16777619) >>> 0; }
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function money(v) {
    v = fin(v, 0); var neg = v < 0, s; v = Math.abs(v);
    if (v >= 100000000) s = (Math.round(v / 1000000) / 100) + " 亿";
    else if (v >= 10000) s = (Math.round(v / 100) / 100) + " 万";
    else s = String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + "¥" + s;
  }
  function num(v, d) { v = fin(v, 0); return v.toFixed(d == null ? 2 : d).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function pct(v, d) { return (v >= 0 ? "+" : "") + fin(v, 0).toFixed(d == null ? 2 : d) + "%"; }
  function seedOf(G) { return fin(G && G.seed, 1); }

  function D() { return HX.intlData || {}; }
  function metas() {
    var out = [{ id: "own", name: (root.GEO_COUNTRY || "东澜"), short: "东澜", capital: "云津", ik: "hegemony", exp: "manu", pool: "zh", gdp: 473000, pop: 61000, tech: 62, mil: 66, stability: 82, society: "", cont: "dong" }];
    (D().COUNTRIES || []).forEach(function (co) { out.push(co); });
    return out;
  }
  function metaMap() { var m = {}; metas().forEach(function (c) { m[c.id] = c; }); return m; }
  function metaOf(cid) { var m = metaMap(); return m[cid] || { id: cid, name: cid, short: cid, capital: "", ik: "hegemony", exp: "manu" }; }

  /* ---------- 历史遗产：把 1950—1999 国家历史折成当代经济参数 ---------- */
  function buildBase(G, st, onlyCid) {
    metas().forEach(function (co) {
      var cid = co.id; if (onlyCid && cid !== onlyCid) return;
      var hc = null;
      try { if (HX.worldArc && HX.worldArc.countryHistory) hc = HX.worldArc.countryHistory(cid); } catch (e) { hc = null; }
      var seed = seedOf(G) + "|glbBase|" + cid, r = rng(seed);
      var eras = [], ents = [], bl = null;
      if (hc) {
        bl = hc.baseline || null;
        (hc.eras || []).forEach(function (e) { eras.push({ y: e.y, type: e.type, title: e.title, legacy: e.legacy || "", detail: String(e.detail || "").slice(0, 90) }); });
        (hc.enterprises || []).forEach(function (e) { ents.push({ id: e.id, name: e.name, industry: e.industry, founded: e.founded, status: e.status, listed: e.listed || 0, note: e.note || "" }); });
      }
      if (!bl) {
        var gNow = fin(co.gdp, 30000), g50 = Math.max(40, Math.round(gNow / Math.pow(1.04, 50) * (0.6 + r() * 0.3)));
        bl = { gdp1950: g50, gdp1975: Math.round(g50 * (1.5 + r() * 0.9)), gdp1995: Math.round(gNow * (0.5 + r() * 0.2)), gdp2000: gNow };
      }
      var tags = [], riskPrem = 0, openness = 0, tradeBoost = 0, maturity = 0, commodityBeta = 0, stabilityLegacy = 0;
      eras.forEach(function (e) {
        var tx = (e.title || "") + (e.legacy || "") + (e.detail || "");
        if (/危机|债务|风暴|紧缩/.test(tx)) { riskPrem += 0.55; stabilityLegacy -= 2; tags.push("金融危机记忆"); }
        if (/改革|开放|市场化|特区|贸易自由化|关税减让|对外贸易|通行议定|港口|港务|验尺/.test(tx)) { openness += 0.08; tradeBoost += 0.12; tags.push("开放传统"); }
        if (/战争|冲突|停火|边境/.test(tx)) { riskPrem += 0.45; stabilityLegacy -= 3; tags.push("冲突记忆"); }
        if (/证券交易所|股权改革|金融|货票|托收|联网/.test(tx)) { maturity += 0.14; tags.push("资本市场根基"); }
        if (/矿业|油气|能源|资源|用电错峰|铸炉/.test(tx)) { commodityBeta += 0.22; tags.push("资源依赖"); }
        if (/制造|工业化|出口加工|陶管|烘房|冷柜|零件/.test(tx)) { tradeBoost += 0.10; tags.push("工业化基础"); }
        if (/农业|粮食|土地改革|春霜|农垦|排淤|水样|水利/.test(tx)) { stabilityLegacy += 1; tags.push("农业传统"); }
        if (/教育|医疗|教具|夜诊|环保|回用/.test(tx)) { maturity += 0.02; tags.push("公共服务基础"); }
        if (/国有化/.test(tx)) { riskPrem += 0.12; tags.push("国有化记忆"); }
      });
      if (co.id === "own") { openness += 0.06; maturity += 0.08; }
      var histEffect = {
        riskPrem: clamp(r2(riskPrem), 0, 2.2), openness: clamp(r2(openness), -0.05, 0.36),
        tradeBoost: clamp(r2(tradeBoost), 0, 0.42), maturity: clamp(r2(maturity), 0, 0.42),
        commodityBeta: clamp(r2(commodityBeta), 0, 0.55), stabilityLegacy: clamp(stabilityLegacy, -6, 4),
        tags: tags.filter(function (x, i) { return tags.indexOf(x) === i; }).slice(0, 5)
      };
      st.base[cid] = {
        id: cid, name: co.name, short: co.short || co.name, capital: co.capital || "",
        basisLabel: hc && hc.basisLabel ? hc.basisLabel : "自洽架空基线（非现实映射）",
        gdp1950: fin(bl.gdp1950, 100), gdp1975: fin(bl.gdp1975, 200), gdp1995: fin(bl.gdp1995, 500), gdp2000: fin(bl.gdp2000, fin(co.gdp, 1000)),
        eras: eras.slice(0, 14), enterprises: ents.slice(0, 4), histEffect: histEffect,
        histSrc: hc && hc.src ? hc.src : "", histRev: hc ? fin(hc.srcRev, 0) : 0
      };
    });
  }

  /* ---------- 国家当前读数 ---------- */
  function rawCountry(G, cid) {
    var co = metaOf(cid), I = G && G.intl;
    if (cid === "own") {
      var o = I && I.own, sumG = 0, sumP = 0;
      try { ((G.juris && G.juris.prov && G.juris.prov.list) || []).forEach(function (r) { if (!r.isNation) { sumG += fin(r.gdp, 0); sumP += fin(r.pop, 0); } }); } catch (e) { }
      var gdp = o && fin(o.gdp, 0) > 0 ? o.gdp : (sumG || 473000);
      var pop = o && fin(o.pop, 0) > 0 ? o.pop : (sumP || 61000);
      var infl = (G && G.macro && G.macro.nation && typeof G.macro.nation.inflation === "number") ? G.macro.nation.inflation : 2.4;
      var growth = o && typeof o.growth === "number" ? (o.growth - infl / 100) * 100 : 4.0;
      var tech = o ? fin(o.tech, 62) : 62, mil = o ? fin(o.mil, 66) : 66;
      var stab = 78 + (G && G.macro && G.macro.nation && fin(G.macro.nation.unemployment, 4) < 6 ? 3 : -2);
      return { gdp: gdp, pop: pop, growth: growth, infl: infl, tech: tech, mil: mil, stability: stab, debt: 58,
        g: growth, ik: co.ik, exp: co.exp, capital: co.capital, pool: co.pool, war: false, sanction: false };
    }
    var c = I && I.c && I.c[cid];
    if (c) {
      var sanc = !!(c.sanction || c.sanctionBy), war = !!(c.war && (c.war.on !== false && c.war.status !== "ended"));
      if (!sanc && I && I.p) {
        try {
          Object.keys(I.p).forEach(function (k) { var p = I.p[k]; if (p && p.sanc) { var t = String(p.sanc).split(">"); if (t[1] === cid) sanc = true; } });
        } catch (e) { }
      }
      return { gdp: fin(c.gdp, co.gdp), pop: fin(c.pop, co.pop), growth: fin(c.g, 3), infl: fin(c.infl, 2.5), tech: fin(c.tech, co.tech),
        mil: fin(c.mil, co.mil), stability: fin(c.stability, 60), debt: fin(c.debt, 50), g: fin(c.g, 3),
        ik: co.ik, exp: co.exp, capital: co.capital, pool: co.pool, war: war, sanction: sanc };
    }
    return { gdp: fin(co.gdp, 20000), pop: fin(co.pop, 5000), growth: 3.2 + h01(seedOf(G) + cid) * 2, infl: 2 + h01(seedOf(G) + cid + "i") * 3,
      tech: fin(co.tech, 45), mil: fin(co.mil, 40), stability: 58 + h01(seedOf(G) + cid + "s") * 15, debt: 45,
      ik: co.ik, exp: co.exp, capital: co.capital, pool: co.pool, war: false, sanction: false };
  }

  function creditRating(m) {
    var score = 100 - fin(m.debt, 50) * 0.32 - Math.max(0, 100 - fin(m.stability, 60)) * 0.35 - Math.max(0, fin(m.infl, 2) - 6) * 1.2 - Math.max(0, -fin(m.growth, 3)) * 2.4 - (m.sanction ? 14 : 0) - (m.war ? 10 : 0) - fin(m.histRisk, 0) * 5;
    if (score >= 78) return "AAA"; if (score >= 68) return "AA"; if (score >= 58) return "A"; if (score >= 48) return "BBB";
    if (score >= 38) return "BB"; if (score >= 28) return "B"; return "CCC";
  }
  function spreadOf(rating) { return ({ AAA: 0.2, AA: 0.6, A: 1.0, BBB: 1.8, BB: 3.2, B: 5.5, CCC: 9.0 })[rating] || 4; }

  function initMacro(G, st, cid) {
    var co = metaOf(cid), raw = rawCountry(G, cid), hf = st.base[cid] ? st.base[cid].histEffect : { riskPrem: 0, openness: 0, maturity: 0, stabilityLegacy: 0, commodityBeta: 0, tradeBoost: 0, tags: [] };
    var seed = seedOf(G) + "|glbMac|" + cid, r = rng(seed);
    var pc = fin(raw.gdp, 100) / Math.max(1, fin(raw.pop, 1));
    var dev = cid === "own" ? 1 : (pc >= 13 ? 2 : pc >= 3.2 ? 1 : 0);
    var infl = clamp(fin(raw.infl, 2.4) + (r() - 0.5) * 1.2, 0.2, 18);
    var histRisk = fin(hf.riskPrem, 0);
    var ratePrem = (dev === 2 ? 0.6 : dev === 1 ? 1.6 : 3.2) + histRisk * 0.7 + (raw.sanction ? 3 : 0) + (raw.war ? 2.2 : 0);
    var rate = clamp(infl * 0.85 + ratePrem + (r() - 0.5) * 0.8, 0.5, 22);
    var growth = clamp(fin(raw.growth, 3), -10, 15);
    var unemp = clamp((dev === 2 ? 4.2 : dev === 1 ? 5.6 : 7.4) + (3 - growth) * 0.45 + (r() - 0.5) * 1.2, 1.5, 28);
    var debt = clamp(fin(raw.debt, 50) + histRisk * 8 + (dev === 0 ? 10 : 0), 5, 240);
    var control = dev === 2 ? "开放" : dev === 1 ? (hf.openness > 0.15 ? "部分开放" : "部分管制") : (hf.openness > 0.12 ? "部分管制" : "严格管制");
    var fx = cid === "own" ? 1 : clamp(Math.pow(7.75 / Math.max(0.35, pc), 0.55) * (0.85 + r() * 0.3), 0.15, 8);
    return {
      id: cid, name: co.name, dev: dev, year: 0, gdp: fin(raw.gdp, 100), pop: fin(raw.pop, 100),
      growth: r2(growth), infl: r2(infl), rate: r2(rate), prevRate: r2(rate), rateDelta: 0,
      unemp: r2(unemp), debt: r2(debt), stability: clamp(Math.round(fin(raw.stability, 60) + hf.stabilityLegacy), 5, 99),
      tech: fin(raw.tech, 45), war: !!raw.war, sanction: !!raw.sanction,
      open: clamp((dev === 2 ? 0.72 : dev === 1 ? 0.42 : 0.16) + hf.openness, 0.05, 0.95),
      control: control, histRisk: histRisk, histTags: (hf.tags || []).slice(0, 4),
      fx: r2(fx), fx0: r2(fx), fxHist: (function () { var a = [], v = fx; for (var i = 0; i < 12; i++) { v = v / (1 + (r() - 0.5) * 0.055); a.push(Math.round(clamp(v, 0.08, 20) * 10000) / 10000); } a[a.length - 1] = r2(fx); return a; })(), fxFwd: 0,
      flow: 0, flowHist: (function () { var a = []; for (var i = 0; i < 8; i++) a.push(0); return a; })(), financing: 0, credit: "A", spread: 1.0,
      gdpHist: (function () { var a = []; for (var i = 0; i < 12; i++) a.push(Math.round(fin(raw.gdp, 100) * (0.55 + i * 0.04 + (r() - 0.5) * 0.03))); a[a.length - 1] = Math.round(fin(raw.gdp, 100)); return a; })(),
      rateHist: (function () { var a = []; for (var i = 0; i < 12; i++) a.push(r2(clamp(rate + (r() - 0.5) * 1.4, 0.3, 24))); a[a.length - 1] = r2(rate); return a; })(),
      growthHist: (function () { var a = []; for (var i = 0; i < 12; i++) a.push(r2(clamp(growth + (r() - 0.5) * 2.0, -12, 16))); a[a.length - 1] = r2(growth); return a; })(),
      inflHist: (function () { var a = []; for (var i = 0; i < 12; i++) a.push(r2(clamp(infl + (r() - 0.5) * 1.2, 0.1, 20))); a[a.length - 1] = r2(infl); return a; })(),
      updated: 0, histEff: hf
    };
  }

  function updateMacro(G, st, Y) {
    var W = G && G.intl && G.intl.w || {};
    var cyc = fin(W.cyc, 0), oil = fin(W.oil, 100), gTrade = fin(W.gTrade, 4), tension = fin(W.tension, 30);
    var globalRateAvg = 0, cnt = 0;
    Object.keys(st.macro).forEach(function (k) { var m = st.macro[k]; if (m.dev >= 1) { globalRateAvg += m.rate; cnt++; } });
    globalRateAvg = cnt ? globalRateAvg / cnt : 4;
    st.macro._globalRate = r2(globalRateAvg);
    Object.keys(st.macro).forEach(function (cid) {
      if (cid.charAt(0) === "_") return;
      var m = st.macro[cid], raw = rawCountry(G, cid), hf = m.histEff || {}, r = rng(seedOf(G) + "|glbMacU|" + cid + "|" + Y);
      var prev = { rate: m.rate, infl: m.infl, growth: m.growth, fx: m.fx, debt: m.debt };
      var prevFx = fin(m._fxPrev, prev.fx);
      m.fxYearChg = r2((prev.fx / prevFx - 1) * 100);
      m._fxPrev = prev.fx;
      m.prevRate = m.rate;
      var extG = fin(raw.growth, m.growth);
      var shock = 0;
      if (m.sanction) shock -= 1.6;
      if (m.war) shock -= 2.0;
      var commodity = fin(hf.commodityBeta, 0) * (oil - 100) * 0.018;
      var openness = fin(m.open, 0.3);
      var rateDrag = (prev.rate - prev.infl - 2) * 0.14;
      var targetG = extG + commodity + (gTrade - 4) * openness * 0.22 + shock + (r() - 0.5) * 1.6 - (m.growth > 0 ? rateDrag : 0);
      m.growth = r2(clamp(prev.growth * 0.35 + targetG * 0.65 + fin(hf.tradeBoost, 0) * 0.6, -14, 18));
      var inflT = clamp(fin(raw.infl, prev.infl) + (m.growth - 3.5) * 0.12 + (oil - 100) * 0.008 * (0.4 + fin(hf.commodityBeta, 0)) + (r() - 0.5) * 1.0, -2, 40);
      if (m.sanction) inflT += 1.2;
      m.infl = r2(clamp(prev.infl * 0.55 + inflT * 0.45, -2, 40));
      var targetRate = clamp(m.infl * 0.95 + (m.dev === 2 ? 0.7 : m.dev === 1 ? 1.8 : 3.4) + m.histRisk * 0.6 + (m.growth > 5 ? 0.7 : (m.growth < 1 ? -0.5 : 0)) + (m.sanction ? 2.5 : 0), 0.4, 26);
      m.rate = r2(clamp(prev.rate * 0.62 + targetRate * 0.38, 0.4, 26));
      m.rateDelta = r2(m.rate - m.prevRate);
      m.unemp = r2(clamp(m.unemp + (3.8 - m.growth) * 0.32 + (m.sanction ? 0.8 : 0) - 0.1, 1.2, 36));
      m.debt = r2(clamp(prev.debt + (m.growth < 2.2 ? (2.2 - m.growth) * 0.9 : -0.7) + (m.war ? 2.5 : 0) + (r() - 0.5) * 0.6, 5, 260));
      m.stability = clamp(Math.round(fin(raw.stability, m.stability) + fin(hf.stabilityLegacy, 0) * 0.3 - (m.sanction ? 5 : 0) - (m.war ? 8 : 0) + (m.growth > 4 ? 2 : m.growth < 0 ? -3 : 0)), 5, 99);
      m.war = !!raw.war; m.sanction = !!raw.sanction;
      if (cid === "own") m.sanction = false;
      m.credit = creditRating(m);
      m.spread = spreadOf(m.credit);
      m.open = clamp(m.open + (Math.abs(m.rateDelta) > 0.01 ? 0 : 0), 0.05, 0.95);
      if (m.sanction) m.control = "严格管制";
      m.gdp = Math.max(10, Math.round(m.gdp * (1 + (m.growth + m.infl) / 100)));
      m.year = Y; m.updated = Y;
      if (Y - fin(m.rateHist._y, -1) !== 0) { }
      m.gdpHist.push(m.gdp); m.rateHist.push(m.rate); m.growthHist.push(m.growth); m.inflHist.push(m.infl);
      if (m.gdpHist.length > 40) m.gdpHist.shift();
      if (m.rateHist.length > 40) m.rateHist.shift();
      if (m.growthHist.length > 40) m.growthHist.shift();
      if (m.inflHist.length > 40) m.inflHist.shift();
    });
  }

  /* ---------- 交易所：随国家发展条件设立 ---------- */
  function exEligible(G, cid) {
    if (cid === "own") return true;
    var m = stMacroForRate(G, cid);
    return m;
  }
  function stMacroForRate() { return true; }
  function buildExchanges(G, st) {
    metas().forEach(function (co) {
      var cid = co.id;
      if (cid === "own") return;
      var raw = rawCountry(G, cid), pc = fin(raw.gdp, 100) / Math.max(1, fin(raw.pop, 1));
      var m = st.macro[cid];
      var eligible = pc >= 2.5 || ((co.ik === "finance" || co.ik === "sealane") && fin(raw.gdp, 0) >= 9000);
      if (!eligible) return;
      var tier = pc >= 13 ? 1 : (pc >= 4 ? 2 : 3);
      var hf = m.histEff || {};
      var seed = seedOf(G) + "|glbEx|" + cid, r = rng(seed);
      var openYear = 1950 + Math.floor(r() * 38);
      if (hf.maturity > 0.2) openYear = Math.min(openYear, 1985);
      var histYear = [];
      var idx = 1000;
      for (var y = 1990; y < 2000; y++) {
        var gr = fin(co.grow, 3) * 0.7 + (r() - 0.45) * 0.18;
        idx = Math.round(idx * (1 + gr / 100) * 10) / 10;
        histYear.push({ y: y, v: idx });
      }
      var ex = {
        id: "ex:" + cid, country: cid, name: co.name + "证券交易所", short: (co.short || co.name) + "交易所",
        city: co.capital || "", tier: tier, dev: m.dev, currency: (co.short || co.name).slice(0, 2) + "元",
        symbol: String(cid).slice(0, 3).toUpperCase(), fx: m.fx,
        openYear: openYear, status: "open",
        rule: { limit: tier === 1 ? 0.15 : tier === 2 ? 0.10 : 0.07, feeBps: tier === 1 ? 2.5 : tier === 2 ? 3.5 : 5, stampBps: tier === 1 ? 2 : tier === 2 ? 8 : 10, settlement: tier === 1 ? "T+2" : "T+1" },
        regulator: { quality: clamp(Math.round(35 + tier * 15 + m.stability * 0.3 + hf.maturity * 35 - m.histRisk * 8), 10, 98), strict: tier === 1 ? "严" : tier === 2 ? "中" : "宽" },
        investor: { local: tier === 1 ? 55 : tier === 2 ? 68 : 80, inst: clamp(Math.round(35 + tier * 12 + hf.maturity * 30), 15, 88), foreignLimit: tier === 1 ? 0.85 : tier === 2 ? (m.open > 0.4 ? 0.5 : 0.3) : (m.open > 0.3 ? 0.25 : 0.12) },
        capControl: m.control, index: 1000, baseCap: 0, prevIndex: 1000, idxHist: histYear.map(function (x) { return x.v; }).slice(-12).concat([1000]), idxHistY: histYear,
        turnover: 0, listed: 0, breadth: { up: 0, down: 0, flat: 0 }, haltedAll: false, risk: r2(clamp(20 + (3 - tier) * 8 + m.histRisk * 8 + (100 - m.stability) * 0.2, 5, 95)),
        fxHist: (m.fxHist || [m.fx]).slice(-12), turnoverHist: []
      };
      st.ex.push(ex);
    });
  }

  /* ---------- 企业：出生/成长/衰退/资本运作/退市，永久留存 ---------- */
  function uniqueName(st, cid, r) {
    var co = metaOf(cid), short = (co.short || co.name || "环").replace(/共和国|王国|联邦|联盟|公国|自治领|城邦|汗国|群岛国|联合体/, "").slice(0, 2);
    for (var t = 0; t < 40; t++) {
      var nm = short + FOUNDER_A[Math.floor(r() * FOUNDER_A.length)].slice(0, 2) + FOUNDER_B[Math.floor(r() * FOUNDER_B.length)] + FOUNDER_C[Math.floor(r() * FOUNDER_C.length)];
      var dup = false;
      for (var i = 0; i < st.firms.length; i++) if (st.firms[i].name === nm) { dup = true; break; }
      if (!dup) return nm;
    }
    return short + "企业" + (st.seq++);
  }
  function founderName(cid, seed) {
    var Dp = D(), poolKey = metaOf(cid).pool || "zh";
    var pool = Dp.NAME_POOLS && (Dp.NAME_POOLS[poolKey] || Dp.NAME_POOLS.zh);
    if (pool && pool.length) {
      var it = pool[Math.floor(h01(seed + "fn") * pool.length)];
      return typeof it === "string" ? it : (it.name || it.n || "创始人");
    }
    return ["沈望舒", "裴玄朔", "凌霜寒", "郑南屏", "罗望田", "白令仪", "顾之遥", "陆行舟"][Math.floor(h01(seed + "fn") * 8)];
  }
  function seedIndustrial(cid) {
    var co = metaOf(cid), ik = co.ik || "manu", list = IK_SEC[ik] || ["industrial", "consumer", "finance"];
    var exp = co.exp;
    if (exp === "tech" && list.indexOf("tech") < 0) list = ["tech"].concat(list);
    return list;
  }
  function makeFirm(G, st, cid, opts) {
    opts = opts || {};
    var co = metaOf(cid), raw = rawCountry(G, cid), m = st.macro[cid];
    var seq = ++st.seq, id = "gf:" + cid + ":" + seq;
    var seed = seedOf(G) + "|glbFirm|" + id, r = rng(seed);
    var inds = seedIndustrial(cid);
    var sector = opts.sector || inds[Math.floor(r() * inds.length)];
    var baseY = opts.founded || (1950 + Math.floor(r() * Math.max(1, Math.max(1, ay() - 1950 - 3))));
    var name = opts.name || uniqueName(st, cid, r);
    var share = 0.0009 + r() * (m.dev === 2 ? 0.0055 : 0.004);
    var revenue = Math.round(clamp(fin(raw.gdp, 20000) * 10000 * share, 6000, 6000000));
    var employees = Math.round(clamp(revenue / (48 + r() * 28), 80, 260000));
    var assets = Math.round(revenue * (1.1 + r() * 0.7));
    var debtR = 0.22 + r() * 0.32 + (sector === "finance" ? 0.18 : 0);
    var debt = Math.round(assets * debtR), equity = Math.max(500, assets - debt), cash = Math.round(assets * (0.05 + r() * 0.10));
    var margin = (r() * 0.14 - 0.025) + (m.dev === 2 ? 0.025 : 0) + (sector === "tech" || sector === "health" ? 0.025 : 0);
    var profit = Math.round(revenue * margin);
    var price = r2(clamp(5 + r() * 34 + (sector === "tech" ? 14 : 0), 3, 180));
    var mcap = Math.round(equity * (0.8 + r() * 2.1));
    var shares = Math.round(clamp(mcap / (price * 10000), 0.2, 600) * 100) / 100;
    var freeRatio = 0.25 + r() * 0.45;
    var eps = r2(profit / Math.max(1, shares * 10000));
    var bvps = r2(equity / Math.max(1, shares * 10000));
    var payout = r2(0.12 + r() * 0.32);
    var risk = Math.round(clamp(18 + r() * 36 + (debtR - 0.25) * 40 + (m.histRisk || 0) * 5, 5, 95));
    var ownership = opts.ownership || (r() < 0.28 ? "state" : r() < 0.20 ? "foreign" : r() < 0.55 ? "private" : "mixed");
    if (m.dev === 0 && r() < 0.35) ownership = "state";
    var tech = clamp(Math.round(30 + r() * 35 + (sector === "tech" ? 22 : 0) + (m.dev === 2 ? 12 : 0)), 10, 95);
    var exportShare = r2(clamp((sector === "industrial" || sector === "energy" || sector === "materials" || sector === "tech" ? 0.25 : 0.08) + r() * 0.3 + fin(m.histEff && m.histEff.openness, 0) * 0.4, 0.02, 0.85));
    var f = {
      id: id, country: cid, countryName: co.name, region: opts.region || (co.capital || "首都"), industry: sector, sector: SEC[sector] ? SEC[sector].n : "综合",
      name: name, founder: opts.founder || founderName(cid, seed), founded: opts.founded || baseY,
      capital: Math.round(assets * (0.2 + r() * 0.2)), initialFunds: Math.round(clamp(assets * (0.08 + r() * 0.12), 200, 500000)),
      employees: employees, capacity: Math.round(revenue * (0.8 + r() * 0.5)), branches: 1 + Math.floor(r() * 5),
      factories: 1 + Math.floor(r() * 4), overseas: 0, regions: [opts.region || (co.capital || "首都")], products: [PROD_POOL[Math.floor(r() * PROD_POOL.length)]],
      ownership: ownership, status: "active", stage: opts.stage || (baseY < ay() - 12 ? "mature" : (r() < 0.55 ? "growing" : "new")),
      shares: shares, freeSh: r2(shares * freeRatio), freeRatio: r2(freeRatio), price: price, prevPx: price, ipoPx: price,
      eps: eps, bvps: bvps, dps: r2(Math.max(0, eps) * payout), payout: payout,
      revenue: revenue, profit: profit, assets: assets, debt: debt, equity: equity, cash: cash,
      rd: Math.round(revenue * (0.008 + r() * 0.025)), loans: 0, risk: risk, tech: tech, exportShare: exportShare,
      cycleBeta: r2(fin(SEC[sector] && SEC[sector].beta, 1) * (0.8 + r() * 0.45)),
      listed: false, everListed: false, listYear: 0, ex: null, halted: 0, delistReason: "",
      age: Math.max(0, ay() - baseY), lossStreak: 0, winStreak: 0, lowMonths: 0, foreignOwn: ownership === "foreign" ? Math.round(40 + r() * 50) : 0,
      stateStake: ownership === "state" ? Math.round(45 + r() * 40) : 0, parent: null, subs: [],
      bars: [], ybars: [], hist: [], events: [], createdYear: ay(), closedYear: 0, actions: []
    };
    f.capital = Math.max(f.capital, 200);
    /* 历史财务：从 1995 或成立年起合成真实基数，给历史页与财务图用 */
    var fromY = Math.max(f.founded, 1990);
    var curRev = revenue, curProf = profit, curEmp = employees;
    for (var yy = ay() - 1; yy >= Math.max(fromY, ay() - 10); yy--) {
      f.hist.unshift({ y: yy, rev: Math.round(curRev), prof: Math.round(curProf), emp: Math.round(curEmp), assets: Math.round(f.assets * 0.9), debt: Math.round(f.debt * 0.9), eps: 0 });
      curRev = curRev / (1 + (raw.growth || 3) / 100 * 0.7 + (r() - 0.4) * 0.08);
      curProf = curProf / (1 + (r() * 0.2));
      curEmp = curEmp / 1.02;
    }
    f.hist.forEach(function (hh) { hh.eps = r2(hh.prof / Math.max(1, f.shares * 10000)); });
    /* 历史事件：至少一条成立/上市/财报标记，事件标记与 K 线对齐 */
    pushEvt(G, st, f, { y: f.founded, m: 1 + Math.floor(r() * 12), type: "founding", title: f.name + "成立", detail: "注册资本 " + money(f.capital) + " 万元，主营" + f.sector + "，创始人" + f.founder + "。", cause: "创业与市场需求", effect: "形成初始产能与用工" }, false);
    pushEvt(G, st, f, { y: ay(), m: 1, type: "report", title: f.name + "年度经营概况", detail: "营收 " + money(f.revenue) + " 万元，利润 " + money(f.profit) + " 万元，员工 " + f.employees + " 人。", cause: "年度经营", effect: "财报入档" }, false);
    return f;
  }

  function listFirm(G, st, f, price, reason) {
    if (f.listed) return true;
    var ex = null;
    for (var i = 0; i < st.ex.length; i++) if (st.ex[i].country === f.country) { ex = st.ex[i]; break; }
    if (!ex) return false;
    var px = r2(clamp(fin(price, Math.max(1, f.eps * 14 + f.bvps * 0.7)), 0.8, 1200));
    f.listed = true; f.everListed = true; f.listYear = ay(); f.ex = ex.id; f.ipoPx = px; f.price = px; f.prevPx = px; f.halted = 0; f.lowMonths = 0;
    if (f.shares <= 0) f.shares = 1;
    f.freeSh = r2(clamp(f.shares * fin(f.freeRatio, 0.35), 0.08, f.shares));
    ex.listed = (ex.listed || 0) + 1;
    var ipoEffects = ["股份可公开交易，融资能力上升", "股票进入公开市场，后续融资渠道拓宽", "流通股可在交易所买卖，估值有了市价", "挂牌后可用增发与配股补充项目资金", "公众持股比例提高，股权结构更分散"];
    var ipoEffect = ipoEffects[Math.floor(h01(seedOf(G) + "|glbIpoEff|" + f.id) * ipoEffects.length) % ipoEffects.length];
    pushEvt(G, st, f, { y: ay(), m: fin(root.G && root.G.month, 1), type: "ipo", title: f.name + "在" + ex.name + "挂牌上市", detail: "发行价 " + px.toFixed(2) + " 元，发行流通股 " + f.freeSh + " 亿股，募资用于" + (reason || "扩产与研发") + "。", cause: "成长阶段盈利与融资需求", effect: f.name + ipoEffect + "，本次发行 " + f.freeSh + " 亿股" }, h01(seedOf(G) + "|glbIpoNews|" + f.id + "|" + ay()) < 0.55);
    return true;
  }

  function delistFirm(G, st, f, abs, price, why, status) {
    var wasListed = f.listed;
    f.listed = false; f.status = status || f.status || "delisted"; f.delistReason = why || "终止上市";
    f.closedYear = yearOf(abs); slimClosed(f);
    var h = st.hold[f.id];
    if (wasListed && h && h.sh > 0 && root.HX && HX.wealth) {
      var amtLocal = fin(price, f.price) * h.sh / Math.max(0.01, fin(st.macro[f.country] && st.macro[f.country].fx, 1));
      var amt = r2(amtLocal * (status === "bankrupt" ? 0.65 : 0.9));
      var pr = HX.wealth.post(G, { t: "glblq", from: "ext", to: "demand", amt: amt, key: "glblq|" + f.id + "|" + abs, note: f.name + "退市/终止上市清算" });
      if (pr && pr.ok) { delete st.hold[f.id]; pushEvt(G, st, f, { y: yearOf(abs), m: monthOf(abs), type: "delist", title: f.name + "退市清算", detail: "你持有的 " + h.sh + " 股按最后价折价兑现 " + money(amt) + "。", cause: why, effect: "持仓结清" }, false); }
    }
    if (wasListed) {
      var ex = exById(st, f.ex); if (ex && ex.listed > 0) ex.listed--;
      pushEvt(G, st, f, { y: yearOf(abs), m: monthOf(abs), type: "delist", title: f.name + "终止上市", detail: why || "不再满足上市条件", cause: f.status === "bankrupt" ? "破产清算" : (why || "退市规则"), effect: "股票停止交易，历史仍在册" }, true);
    }
  }
  function exById(st, id) { for (var i = 0; i < st.ex.length; i++) if (st.ex[i].id === id) return st.ex[i]; return null; }
  function exByCountry(st, cid) { for (var i = 0; i < st.ex.length; i++) if (st.ex[i].country === cid) return st.ex[i]; return null; }

  function seedFirms(G, st) {
    st.ex.forEach(function (ex) {
      var cid = ex.country, raw = rawCountry(G, cid);
      /* 每个交易所有足够多的企业底座：核心所 10 家、区域所 7 家、新兴所 5 家，
         覆盖本国主要行业，避免一国只有一两家公司、板块与上市退市无从谈起 */
      var n = ex.tier === 1 ? 10 : ex.tier === 2 ? 7 : 5;
      var seed = seedOf(G) + "|glbSeedFirms|" + cid, r = rng(seed);
      var inds = seedIndustrial(cid);
      var newly = [];
      for (var k = 0; k < n; k++) {
        var founded = 1950 + Math.floor(r() * Math.max(1, ay() - 1954));
        if (k === 0) founded = Math.min(founded, 1985); /* 每国至少一家老牌企业，接入 1950—1999 历史 */
        else if (k < inds.length) founded = Math.min(founded, ay() - 9); /* 每个主要行业至少一家够条件挂牌的企业 */
        var f = makeFirm(G, st, cid, { founded: founded, stage: k === 0 ? "mature" : undefined, sector: inds[k % inds.length] });
        st.firms.push(f); newly.push(f);
      }
      /* 上市条件：成熟/成长且盈利、满足交易所监管门槛；按盈利与成熟度排序，
         每家交易所至少保留 minList 家上市公司，保证一国不是只有一两只股票可看 */
      var ranked = newly.slice().sort(function (a, b) {
        function w(x) { return (x.stage === "mature" ? 3 : x.stage === "growing" ? 2 : 1) * 1e12 + x.profit; }
        return w(b) - w(a);
      });
      var listedN = 0, minList = ex.tier === 1 ? 5 : 3;
      /* 首批挂牌先保证每个行业至少一家（有合格企业的行业），再按盈利与成熟度补齐 */
      function canListFirm(x) { return x.stage === "mature" || x.stage === "growing" || x.founded < ay() - 8; }
      var perSec = {}, preferred = [], rest = [];
      ranked.forEach(function (f0) { if (!perSec[f0.industry] && canListFirm(f0)) perSec[f0.industry] = f0; });
      Object.keys(perSec).forEach(function (sec) { preferred.push(perSec[sec]); });
      ranked.forEach(function (f0) { if (preferred.indexOf(f0) < 0) rest.push(f0); });
      var order = preferred.concat(rest);
      order.forEach(function (f2, idx) {
        if (f2.listed) return;
        var h = h01(seedOf(G) + "|glbInitList|" + f2.id);
        if (!canListFirm(f2)) return;
        var p = ex.tier === 1 ? 0.68 : ex.tier === 2 ? 0.58 : 0.50;
        if (idx < minList || h < p) {
          listFirm(G, st, f2, Math.max(2, f2.eps * (10 + h * 16) + f2.bvps * 0.6), idx < minList ? "交易所首批挂牌" : "既有产能改造");
          listedN++;
        }
      });
      if (listedN < minList) {
        ranked.forEach(function (f3) {
          if (listedN >= minList || f3.listed) return;
          listFirm(G, st, f3, Math.max(2, f3.eps * 13 + f3.bvps * 0.5), "交易所首批挂牌");
          listedN++;
        });
      }
      var exFirms = st.firms.filter(function (x) { return x.country === cid && x.listed; });
      var cap = 0;
      exFirms.forEach(function (f4) { cap += f4.shares * f4.price * 10000; seedHistory(f4, ex, G, r); });
      ex.baseCap = Math.max(1, cap); ex.index = 1000; ex.prevIndex = 1000;
      var preHist = (ex.idxHist && ex.idxHist.length > 2) ? ex.idxHist.slice(-12) : ((ex.idxHistY || []).map(function (x) { return x.v; }).slice(-12));
      if (!preHist.length) preHist = [1000];
      ex.idxHist = preHist.concat([1000]);
    });
  }
  function seedHistory(f, ex, G, r) {
    var base = f.price;
    var n = 72, arr = [];
    var absLast = curAbs(G) - 1;
    var px = base / (1 + (0.10 + r() * 0.25));
    for (var i = 0; i < n; i++) {
      var a = absLast - (n - 1 - i);
      var dr = (h01(seedOf(G) + "|seedBar|" + f.id + "|" + a) - 0.48) * (SEC[f.industry] ? SEC[f.industry].vol : 0.05) * 2 + 0.006;
      var prev = px;
      px = Math.max(0.5, px * (1 + dr));
      if (i === n - 1) px = base;
      var hi = Math.max(prev, px) * (1 + 0.006 + h01(seedOf(G) + "|seedHi|" + f.id + "|" + a) * 0.05);
      var lo = Math.min(prev, px) * (1 - 0.006 - h01(seedOf(G) + "|seedLo|" + f.id + "|" + a) * 0.05);
      var vol = Math.max(1, Math.round(f.freeSh * 10000 * (0.004 + h01(seedOf(G) + "|seedV|" + f.id + "|" + a) * 0.012)));
      arr.push([a, r2(prev), r2(hi), r2(lo), r2(px), vol]);
    }
    f.price = base; f.prevPx = arr[n - 2] ? arr[n - 2][4] : base;
    f.bars = arr.slice(-72);
    f.ybars = [];
    for (var y = Math.max(f.founded, ay() - 6); y < ay(); y++) {
      var yc = base * (0.45 + 0.55 * (y - Math.max(f.founded, ay() - 6) + 1) / Math.max(1, ay() - Math.max(f.founded, ay() - 6)));
      var yo = yc * (0.9 + h01(f.id + "yo" + y) * 0.16), yl = yc * (0.82 + h01(f.id + "yl" + y) * 0.1), yh = yc * (1.03 + h01(f.id + "yh" + y) * 0.15);
      f.ybars.push([y * 12, r2(yo), r2(Math.max(yh, yc, yo)), r2(Math.min(yl, yc, yo)), r2(yc), Math.round(f.freeSh * 10000 * 12 * (0.01 + h01(f.id + "yv" + y) * 0.02))]);
      if (f.ybars.length > 8) f.ybars.shift();
    }
    f.ybars.sort(function (a, b) { return a[0] - b[0]; });
    var repEv = f.events.find(function (e) { return e.type === "report"; });
    if (!repEv) pushEvt(G, null, f, { y: ay(), m: 1, type: "report", title: f.name + "年度经营概况", detail: "营收 " + money(f.revenue) + " 万元，利润 " + money(f.profit) + " 万元。", cause: "年度经营", effect: "财报入档" }, false);
  }

  function pushEvt(G, st, f, e, emit) {
    var year = fin(e.y, ay()), month = fin(e.m, 1);
    var abs = year * 12 + month - 1;
    var ev = { id: "ge" + (++_evSeq), abs: abs, y: year, m: month, type: e.type || "firm", title: e.title || "", detail: e.detail || "",
      cause: e.cause || "", effect: e.effect || "", firm: f ? f.id : "", firmName: f ? f.name : "", country: f ? f.country : (e.country || "own"), imp: fin(e.imp, 2) };
    if (f) {
      f.events.unshift({ abs: abs, y: year, m: month, type: ev.type, title: ev.title, detail: ev.detail, cause: ev.cause, effect: ev.effect });
      if (f.events.length > 4) f.events.length = 4;
    }
    if (st) {
      st.events.unshift(ev);
      if (st.events.length > 90) st.events.length = 90;
      if (!st.history) st.history = [];
      st.history.push({ abs: abs, y: year, m: month, type: ev.type, title: ev.title, country: ev.country, firm: ev.firm });
      if (st.history.length > 500) st.history.splice(0, st.history.length - 500);
      if (!st.stats) st.stats = {};
      st.stats[ev.type] = fin(st.stats[ev.type], 0) + 1;
    }
    if (emit && st) emitNews(G, st, ev, f);
    return ev;
  }
  var _evSeq = 0;

  function emitNews(G, st, ev, f) {
    if (!G || !HX.news || !HX.news.add) return;
    try {
      var key = "glb:" + ev.type + ":" + (f ? f.id : ev.country) + ":" + ev.abs + ":" + (ev.title || "").slice(0, 12);
      if (!st.newsKeys) st.newsKeys = [];
      if (st.newsKeys.indexOf(key) >= 0) return;
      st.newsKeys.push(key); if (st.newsKeys.length > 160) st.newsKeys.shift();
      var cat = ev.type === "rate" || ev.type === "fx" || ev.type === "flow" ? "intl" : "finance";
      var co = metaOf(ev.country);
      var cTxt = String(ev.cause || "").replace(/[。；;，,]+$/, ""), eTxt = String(ev.effect || "").replace(/[。；;，,]+$/, "");
      var ceTxt = "";
      if (cTxt && eTxt) {
        var ceSubj = f ? "「" + f.name + "」" : ((co && co.name) ? "「" + co.name + "」" : "这桩事");
        ceTxt = [
          ceSubj + "这边，起因是" + cTxt + "；落到结果上，" + eTxt + "。",
          ceSubj + "这件事，起于" + cTxt + "，带来的变化是：" + eTxt + "。",
          ceSubj + "的起因是" + cTxt + "，后头的影响是" + eTxt + "。",
          ceSubj + "的缘由在" + cTxt + "，于是有了这样的结果：" + eTxt + "。",
          "按披露的说法，" + ceSubj + "起于" + cTxt + "；往后看，" + eTxt + "。",
          ceSubj + "这边的情况是：" + cTxt + "。接下来的变化，" + eTxt + "。"
        ][Math.floor(h01((ev.title || "") + ev.abs + ev.type + (f ? f.id : "")) * 6) % 6];
      } else if (cTxt) ceTxt = "起因是" + cTxt + "。";
      else if (eTxt) ceTxt = "影响是：" + eTxt + "。";
      var whoTxt = (f ? "企业「" + f.name + "」与" : "") + "「" + (co.name || ev.country) + "」";
      var noteTxt = [
        "（本报据交易所公告与行业数据整理，涉及" + whoTxt + "。）",
        "这条消息牵涉" + whoTxt + "的市场，记者已向多方核对。",
        "（以上数据来自公开披露与行业统计，涉及" + whoTxt + "。）"
      ][Math.floor(h01((ev.title || "") + ev.abs + (f ? f.id : ev.country)) * 3) % 3];
      var body = [
        ev.detail || ev.title,
        ceTxt,
        noteTxt
      ];
      HX.news.add(G, {
        cat: cat, importance: ev.imp || 2, outlet: f ? "cygc" : "cjgc", src: "tongbao",
        title: ev.title, sub: (f ? f.name + " · " : "") + (co.name || "") + " · " + dateTxt(ev.abs),
        body: body, facts: [{ k: "类型", v: ev.type }, { k: "国家", v: co.name || ev.country }, { k: "时间", v: dateTxt(ev.abs) }].concat(f ? [{ k: "企业", v: f.name }] : []),
        related: f ? { firms: [f.id], firmNames: f.name, countries: [ev.country] } : { countries: [ev.country] },
        eventKey: key, year: fin(G.year, 1), month: fin(G.month, 1)
      });
    } catch (e) { }
  }

  /* ---------- 供应链与跨境连接 ---------- */
  function linkEffect(st, f) {
    var out = { supply: 0, cost: 0, tech: 0 };
    if (!st.links) return out;
    for (var i = 0; i < st.links.length; i++) {
      var l = st.links[i]; if (l.a !== f.id && l.b !== f.id) continue;
      var other = l.a === f.id ? firmById(st, l.b) : firmById(st, l.a);
      if (l.tech) { out.tech += 0.25 * fin(l.w, 0.5); continue; }
      if (!other) continue;
      if (other.status === "bankrupt" || other.status === "liquidated") out.supply -= 0.07 * fin(l.w, 0.5);
      else if (other.status === "merged" || other.status === "acquired") out.supply -= 0.02 * fin(l.w, 0.5);
      var m1 = st.macro[f.country], m2 = st.macro[other.country];
      if (l.cross && ((m1 && m1.sanction) || (m2 && m2.sanction))) out.cost += 0.035 * fin(l.w, 0.5);
      if (l.cross && G_tension(st) > 55) out.cost += 0.015 * fin(l.w, 0.5);
    }
    return out;
  }
  function G_tension(st) { return fin(st.tension, 30); }
  function firmById(st, id) { for (var i = 0; i < st.firms.length; i++) if (st.firms[i].id === id) return st.firms[i]; return null; }

  function rebuildLinks(G, st, Y) {
    var active = st.firms.filter(function (f) { return f.status === "active"; });
    var links = (st.links || []).filter(function (l) { var a = firmById(st, l.a), b = firmById(st, l.b); return a && b && a.status === "active" && b.status === "active"; });
    var seen = {};
    links.forEach(function (l) { seen[l.a + "|" + l.b] = 1; });
    var r = rng(seedOf(G) + "|glbLinks|" + Y);
    var want = Math.min(260, Math.max(links.length, Math.round(active.length * 1.6)));
    var tries = 0;
    while (links.length < want && tries < 400) {
      tries++;
      var a = active[Math.floor(r() * active.length)], b = active[Math.floor(r() * active.length)];
      if (!a || !b || a.id === b.id) continue;
      var key = a.id + "|" + b.id, rev = b.id + "|" + a.id;
      if (seen[key] || seen[rev]) continue;
      var ga = SEC[a.industry] ? SEC[a.industry].n : "", gb = SEC[b.industry] ? SEC[b.industry].n : "";
      var tech = (a.industry === "tech" || b.industry === "tech") && r() < 0.45;
      var cross = a.country !== b.country;
      var sameChain = tech || a.industry === b.industry || ga === gb || (a.industry === "industrial" && b.industry === "materials") || (a.industry === "industrial" && b.industry === "energy") || (a.industry === "consumer" && b.industry === "transport");
      if (!sameChain && r() > 0.25) continue;
      seen[key] = 1;
      links.push({ a: a.id, b: b.id, cross: cross, tech: tech, y: Y, w: r2(0.25 + r() * 0.75), val: Math.round(Math.min(a.revenue, b.revenue) * (0.02 + r() * 0.08)) });
    }
    st.links = links.slice(-260);
    st.tension = fin(G && G.intl && G.intl.w && G.intl.w.tension, 30);
  }

  /* ---------- 企业年度经营、生命周期与资本运作 ---------- */
  function sectorCycle(st, sector, country) {
    var W = st.world || {};
    var oil = fin(st.oil, 100), gTrade = fin(st.gTrade, 4), cyc = fin(st.cyc, 0);
    var base = 0;
    if (sector === "energy") base = (oil - 100) * 0.004;
    else if (sector === "materials") base = (oil - 100) * 0.003 + (gTrade - 4) * 0.02;
    else if (sector === "industrial") base = (gTrade - 4) * 0.025 + cyc * 0.05;
    else if (sector === "transport") base = (gTrade - 4) * 0.03 + (oil - 100) * -0.002;
    else if (sector === "consumer") base = cyc * 0.025;
    else if (sector === "health") base = 0.012;
    else if (sector === "finance") base = (st.macro._globalRate ? (5 - st.macro._globalRate) * 0.01 : 0);
    else if (sector === "tech") base = cyc * 0.04 + 0.015;
    else if (sector === "utilities") base = -0.002;
    else if (sector === "telecom") base = 0.006;
    var m = st.macro[country];
    if (m && m.histEff) base += fin(m.histEff.commodityBeta, 0) * (sector === "energy" || sector === "materials" ? (oil - 100) * 0.002 : 0);
    return base;
  }

  function annualFirms(G, st, Y, abs) {
    var W = G && G.intl && G.intl.w || {};
    st.cyc = fin(W.cyc, 0); st.oil = fin(W.oil, 100); st.gTrade = fin(W.gTrade, 4); st.tension = fin(W.tension, 30);
    var births = [];
    var activeBefore = st.firms.filter(function (f) { return f.status === "active"; });
    /* 1. 已有企业年度经营 */
    activeBefore.forEach(function (f) {
      var m = st.macro[f.country] || st.macro.own, r = rng(seedOf(G) + "|glbFirmY|" + f.id + "|" + Y);
      var le = linkEffect(st, f);
      var fxChg = m.fxHist && m.fxHist.length > 1 ? (m.fx && m.fxHist[m.fxHist.length - 2] ? (m.fx - m.fxHist[m.fxHist.length - 2]) / m.fxHist[m.fxHist.length - 2] : 0) : 0;
      var sc = sectorCycle(st, f.industry, f.country);
      var finCost = Math.max(0, (m.rate + m.spread) / 100);
      var tradeShock = 0;
      if (m.sanction) tradeShock -= 0.08 * f.exportShare;
      if (m.war) tradeShock -= 0.05;
      if (m.histEff) tradeShock += fin(m.histEff.tradeBoost, 0) * 0.4 * f.exportShare * ((fin(st.gTrade, 4) - 3) / 3);
      var exportFx = f.exportShare * (-fxChg) * 0.55; /* 本币贬值利好出口 */
      var realG = m.growth / 100 * fin(SEC[f.industry] && SEC[f.industry].cyc, 1) + sc + exportFx + tradeShock + le.supply + (r() - 0.5) * 0.10 * fin(SEC[f.industry] && SEC[f.industry].vol, 0.05) / 0.05;
      if (f.stage === "new" || f.stage === "growing") realG += 0.04;
      if (f.stage === "declining") realG -= 0.07;
      if (f.risk > 70) realG -= 0.045;
      if (f.tech > 60) realG += 0.008 * (f.tech - 60) / 40 * (1 + le.tech);
      if (f.overseas > 0) realG += Math.min(0.05, f.overseas * 0.012);
      realG = clamp(realG, -0.40, 0.45);
      var nom = (1 + realG) * (1 + Math.max(-0.02, m.infl / 100)) - 1;
      f.revenue = Math.max(500, Math.round(f.revenue * (1 + clamp(nom, -0.42, 0.55))));
      /* 成本与利润 */
      var resShare = SEC[f.industry] ? SEC[f.industry].res : 0.58;
      var oilShock = (fin(st.oil, 100) - 100) * 0.0012 * (f.industry === "energy" ? -0.2 : f.industry === "transport" ? 1 : resShare);
      var material = f.revenue * clamp(resShare + oilShock + le.cost, 0.35, 0.85);
      var salary = 8.2 * (1 + Math.max(0, m.infl) / 200);
      var payroll = f.employees * salary;
      var interest = f.debt * finCost;
      var rdCost = f.revenue * (0.008 + f.tech / 100 * 0.012) * (1 + le.tech);
      var overhead = f.revenue * 0.115;
      var netFx = f.revenue * f.exportShare * (-fxChg) * 0.20;
      var profit = f.revenue - material - payroll - interest - rdCost - overhead + netFx;
      /* 扩张：真实消耗资金/借款 */
      var capex = 0, borrowed = 0, expanded = [];
      var canBorrow = m.credit !== "CCC" && f.debt < f.assets * 0.72 && !m.sanction;
      if (profit > 0 && (f.stage === "growing" || f.stage === "mature") && r() < (f.stage === "growing" ? 0.46 : 0.24)) {
        var kindR = r();
        var costPct = 0.04 + r() * 0.08;
        var cost = Math.round(f.revenue * costPct);
        if (f.cash + Math.max(0, profit * 0.5) >= cost * 0.45) {
          f.cash -= Math.round(cost * 0.55); capex += Math.round(cost * 0.55);
          if (canBorrow && f.cash < 0) { borrowed += -f.cash; f.cash = 0; }
          if (kindR < 0.22) { f.employees = Math.round(f.employees * 1.06); expanded.push("扩招"); }
          else if (kindR < 0.42) { f.capacity = Math.round(f.capacity * 1.10); f.factories++; expanded.push("产能与工厂"); }
          else if (kindR < 0.58) { f.branches++; expanded.push("增设分支"); }
          else if (kindR < 0.72) {
            var home = metaOf(f.country); var regions = (D().COUNTRIES || []).map(function (c) { return c.capital || c.short; }).filter(function (x) { return x && x !== f.region; });
            var reg = regions[Math.floor(r() * regions.length)] || "外省";
            if (f.regions.indexOf(reg) < 0) f.regions.push(reg);
            f.capacity = Math.round(f.capacity * 1.06); expanded.push("跨区域布局（" + reg + "）");
          } else if (kindR < 0.84 && m.open > 0.25 && f.exportShare > 0.1) {
            f.overseas++; f.exportShare = r2(clamp(f.exportShare + 0.04, 0, 0.9)); expanded.push("海外子公司");
            if (f.subs.length < 4) f.subs.push({ name: f.name.replace(/集团|股份|公司|控股/, "") + "海外公司", country: f.country === "own" ? ((D().COUNTRIES || [])[Math.floor(r() * (D().COUNTRIES || []).length)] || {}).id : "own", year: Y });
          } else if (kindR < 0.94) { var pr = PROD_POOL[Math.floor(r() * PROD_POOL.length)]; if (f.products.indexOf(pr) < 0) f.products.push(pr); expanded.push("新品（" + pr + "）"); }
          else { f.rd = Math.round(f.rd + cost * 0.6); f.tech = clamp(Math.round(f.tech + 2), 5, 99); expanded.push("研发投入"); }
          f.assets += capex;
        } else if (canBorrow && r() < 0.5) {
          borrowed = Math.round(f.revenue * (0.03 + r() * 0.05)); f.debt += borrowed; f.cash += borrowed; f.loans++;
          expanded.push("银行借款");
        }
      }
      if (f.cash < 0 && canBorrow) { var need = Math.round(-f.cash * 1.1); f.debt += need; f.cash += need; f.loans++; }
      if (f.cash < 0) f.cash = 0;
      var tax = profit > 0 ? profit * (m.dev === 2 ? 0.24 : m.dev === 1 ? 0.20 : 0.16) : 0;
      var net = profit - tax;
      f.profit = Math.round(profit); f.revenue = Math.round(f.revenue);
      f.tax = Math.round(tax);
      f.cash = Math.max(0, Math.round(f.cash + net * 0.55 - borrowed * 0.0));
      f.debt = Math.max(0, Math.round(f.debt - (net > 0 ? net * 0.06 : 0)));
      f.assets = Math.max(f.revenue * 0.35, Math.round(f.assets + net * 0.35));
      f.equity = Math.max(-f.assets, f.assets - f.debt);
      f.eps = r2(net / Math.max(1, f.shares * 10000));
      f.bvps = r2(f.equity / Math.max(1, f.shares * 10000));
      f.dps = r2(Math.max(0, f.eps) * f.payout);
      if (f.listed && f.eps <= 0) f.lowMonths += 1;
      f.lossStreak = profit < 0 ? f.lossStreak + 1 : 0;
      f.winStreak = profit > 0 ? f.winStreak + 1 : 0;
      f.risk = Math.round(clamp(f.risk + (profit < 0 ? 6 : -2.5) + (f.debt > f.assets * 0.65 ? 4 : -1) + (m.histRisk || 0) * 1.3, 3, 100));
      f.age = Math.max(0, Y - f.founded);
      /* 阶段迁移 */
      if (f.stage === "new" && (f.age >= 2 || profit > 0)) f.stage = "growing";
      else if (f.stage === "growing" && f.age >= 5 && profit > 0 && realG < 0.12) f.stage = "mature";
      else if (f.stage === "mature" && profit < 0 && (f.lossStreak >= 2 || f.risk > 60)) f.stage = "declining";
      else if (f.stage === "declining" && f.winStreak >= 2 && f.risk < 48) f.stage = "growing";
      if (f.lossStreak >= 3) f.stage = "declining";
      /* 分红（真实入账） */
      if (f.listed && f.dps > 0 && f.status === "active") {
        var h = st.hold[f.id];
        if (h01(seedOf(G) + "|glbDivEv|" + f.id + "|" + Y) < 0.09) pushEvt(G, st, f, { y: Y, m: 3, type: "dividend", title: f.name + "年度派息", detail: "每股派息 " + f.dps.toFixed(2) + "，派息率 " + Math.round(fin(f.payout, 0) * 100) + "%，除权后股价与股东权益按规则调整。", cause: "年度盈利与分红政策", effect: "股东获得现金回报" + (h && h.sh > 0 ? "，你的持仓将同步到账" : "") }, false);
        if (h && h.sh > 0 && root.HX && HX.wealth) {
          var amtOwn = r2(f.dps * h.sh / Math.max(0.01, m.fx));
          if (amtOwn > 0) {
            var pr = HX.wealth.post(G, { t: "glbdiv", from: "ext", to: "demand", amt: amtOwn, key: "glbdiv|" + f.id + "|" + Y, note: f.name + " 股息入账" });
            if (pr && pr.ok) pushEvt(G, st, f, { y: Y, m: 3, type: "dividend", title: f.name + "派息", detail: "每股派息 " + f.dps.toFixed(2) + " " + (exByCountry(st, f.country) || {}).currency + "，你的 " + h.sh + " 股到账 " + money(amtOwn) + "。", cause: "年度盈利", effect: "股东回报" }, false);
          }
        }
      }
      /* 拆股 / 配股 / 回购（公司行为） */
      if (f.listed && f.price > 520 && r() < 0.62) {
        f.shares = r2(f.shares * 2); f.freeSh = r2(f.freeSh * 2); f.price = r2(f.price / 2); f.prevPx = r2(f.prevPx / 2); f.ipoPx = r2(f.ipoPx / 2);
        var hh2 = st.hold[f.id]; if (hh2) hh2.sh *= 2;
        f.bars.forEach(function (b) { b[1] = r2(b[1] / 2); b[2] = r2(b[2] / 2); b[3] = r2(b[3] / 2); b[4] = r2(b[4] / 2); });
        pushEvt(G, st, f, { y: Y, m: 6, type: "split", title: f.name + "实施 1 拆 2 拆股", detail: "总股本增至 " + f.shares + " 亿股，股价与持仓股数同步调整，股东权益不变。", cause: "股价过高提升流动性", effect: "股本翻倍、每股价格折半" }, false);
      }
      if (f.listed && ((f.debt > f.assets * 0.34 && f.cash < f.revenue * 0.15) || (f.profit < 0 && f.debt > f.assets * 0.26)) && r() < 0.28) {
        var rr = 0.2; var issueSh = r2(f.shares * rr * (f.freeRatio || 0.35));
        f.shares = r2(f.shares + issueSh); f.freeSh = r2(f.freeSh + issueSh);
        var raise = r2(issueSh * f.price * 0.9 * 10000); f.cash += Math.round(raise); f.debt = Math.max(0, Math.round(f.debt - Math.min(f.debt, raise * 0.5)));
        var hh3 = st.hold[f.id];
        if (hh3 && hh3.sh > 0) {
          var needOwn = r2(hh3.sh * rr * f.price * 0.9 / Math.max(0.01, m.fx));
          if (needOwn > 0 && root.HX && HX.wealth) {
            var prr = HX.wealth.post(G, { t: "glbrights", from: "demand", to: "ext", amt: needOwn, key: "glbrights|" + f.id + "|" + Y, note: f.name + " 配股认购" });
            if (prr && prr.ok) { hh3.sh += hh3.sh * rr; hh3.cost = r2(hh3.cost + needOwn); }
          }
        }
        f.price = r2(f.price * 0.92);
        pushEvt(G, st, f, { y: Y, m: 7, type: "rights", title: f.name + "按 10 配 2 实施配股", detail: "配股价折价一成，募资 " + money(raise) + " 万元用于偿债；股东可按持股比例认购。", cause: "债务与现金压力", effect: "股本扩大、杠杆下降" }, h01(seedOf(G) + "|glbRightsNews|" + f.id + "|" + Y) < 0.7);
      }
      if (f.listed && f.cash > f.revenue * 0.15 && r() < 0.16 && f.price < f.bvps * 1.6) {
        var buySh = r2(Math.min(f.freeSh * 0.08, f.cash * 0.25 / Math.max(0.1, f.price * 10000)));
        if (buySh > 0.01) {
          f.shares = r2(f.shares - buySh); f.freeSh = r2(f.freeSh - buySh); f.cash = Math.max(0, Math.round(f.cash - buySh * f.price * 10000));
          f.price = r2(f.price * (1 + buySh / Math.max(0.01, f.shares) * 0.5));
          pushEvt(G, st, f, { y: Y, m: 8, type: "buyback", title: f.name + "回购 " + buySh.toFixed(2) + " 亿股", detail: "以自有资金回购股份，成交金额约 " + money(buySh * f.price * 10000) + " 万元，股本缩减。", cause: "估值低于账面价值", effect: "每股收益增厚" }, false);
        }
      }
      /* 历史与事件 */
      f.hist.push({ y: Y, rev: f.revenue, prof: f.profit, emp: f.employees, assets: Math.round(f.assets), debt: Math.round(f.debt), eps: f.eps });
      if (f.hist.length > 6) f.hist.shift();
      if (expanded.length && r() < 0.55) pushEvt(G, st, f, { y: Y, m: 2 + Math.floor(r() * 8), type: "expand", title: f.name + "扩张：" + expanded.join("、"), detail: "年度资本开支与经营投入落地，营收 " + money(f.revenue) + " 万元、利润 " + money(f.profit) + " 万元。", cause: "成长阶段与盈利再投资", effect: "产能/员工/产品提升" }, f.overnight || false);
      f.actions.push({ y: Y, kind: expanded.join("/") || (profit > 0 ? "经营盈利" : "经营亏损"), rev: f.revenue, prof: f.profit });
      if (f.actions.length > 3) f.actions.shift();
      /* 破产：由真实净资产/债务/亏损/现金条件触发，不按固定年数 */
      var insolv = f.equity <= 0 || (f.debt > f.assets * 1.25 && f.cash < f.revenue * 0.015) || (f.lossStreak >= 4 && f.risk > 70);
      var roll = h01(seedOf(G) + "|glbFail|" + f.id + "|" + Y);
      if (insolv || (f.stage === "declining" && profit < 0 && f.risk > 66 && roll < 0.16)) {
        bankruptFirm(G, st, f, abs, insolv ? "资不抵债、现金链断裂" : "连续亏损且风险高企，债权人申请清算");
      }
    });
    /* 2. 持续出生：按增长/信用/稳定/开放条件 */
    Object.keys(st.macro).forEach(function (cid) {
      if (cid.charAt(0) === "_") return;
      var m = st.macro[cid], ex = exByCountry(st, cid);
      if (!ex && cid !== "own") return;
      var nBase = m.dev === 2 ? 0.13 : m.dev === 1 ? 0.17 : 0.09;
      var chance = clamp(nBase + m.growth * 0.014 + (m.open - 0.3) * 0.18 - (m.sanction ? 0.35 : 0) - (m.war ? 0.3 : 0), 0.03, 0.52);
      var seed = seedOf(G) + "|glbBirth|" + cid + "|" + Y, r = rng(seed);
      if (r() >= chance) return;
      var count = r() < 0.12 ? 2 : 1;
      for (var i = 0; i < count && st.firms.length < 1100; i++) {
        var f = makeFirm(G, st, cid, { founded: Y, stage: "new", ownership: r() < 0.62 ? "private" : (r() < 0.5 ? "state" : "foreign") });
        f.region = (metaOf(cid).capital || "首都");
        st.firms.push(f);
        births.push(f);
        if (r() < 0.16) listFirm(G, st, f, Math.max(2, f.eps * 15 + f.bvps), "初创融资");
        pushEvt(G, st, f, { y: Y, m: 1 + Math.floor(r() * 12), type: "birth", title: cidName(cid) + "新设企业 " + f.name, detail: "注册资本 " + money(f.capital) + " 万元，初始资金 " + money(f.initialFunds) + " 万元，进入" + f.sector + "，创始人" + f.founder + "。", cause: "市场需求与资本进入", effect: "新增就业与竞争" }, h01(seedOf(G) + "|glbBirthNews|" + f.id) < 0.14);
      }
    });
    /* 3. 资本运作：并购/合并/分拆/重组/战略投资/国有化/私有化 */
    corporateActions(G, st, Y, abs);
    /* 4. IPO 与退市 */
    ipoYear(G, st, Y, abs);
    delistRules(G, st, Y, abs);
    st.birthsYear = births.length;
    return births;
  }
  function cidName(cid) { return metaOf(cid).name || cid; }

  function bankruptFirm(G, st, f, abs, why) {
    if (f.status !== "active") return;
    f.status = "bankrupt"; f.stage = "bankrupt"; f.closedYear = yearOf(abs); f.employees = 0; f.cash = 0; f.risk = 100;
    if (f.listed) delistFirm(G, st, f, abs, f.price, "企业破产清算，终止上市", "bankrupt");
    else { f.delistReason = "破产清算"; slimClosed(f); }
    pushEvt(G, st, f, { y: yearOf(abs), m: monthOf(abs), type: "bankrupt", title: f.name + "破产清算", detail: why + "；资产 " + money(f.assets) + " 万元、负债 " + money(f.debt) + " 万元，员工全部离岗，企业档案永久保留。", cause: why, effect: "员工 " + f.employees + "（清盘前）受影响，上下游供应受冲击，股东权益归零" }, true);
  }
  function corporateActions(G, st, Y, abs) {
    var r = rng(seedOf(G) + "|glbCorp|" + Y);
    var active = st.firms.filter(function (f) { return f.status === "active"; });
    /* 战略投资/重组：困境企业引入战投或债务重组（每年限额，避免一次性出清） */
    var restN = 0;
    active.forEach(function (f) {
      if (restN >= 6) return;
      if (f.status !== "active") return;
      if ((f.stage === "declining" || f.debt > f.assets * 0.55 || f.lossStreak >= 2) && r() < 0.2) {
        restN++;
        var inj = Math.round(f.assets * (0.08 + r() * 0.12));
        f.debt = Math.max(0, Math.round(f.debt - inj * 0.55)); f.cash += Math.round(inj * 0.45); f.assets += Math.round(inj * 0.2); f.equity = Math.max(0, f.assets - f.debt);
        var fo = r() < 0.45; if (fo) { f.ownership = "foreign"; f.foreignOwn = clamp(f.foreignOwn + 20, 0, 100); }
        f.risk = Math.max(10, f.risk - 18); f.stage = "growing"; f.lossStreak = 0;
        pushEvt(G, st, f, { y: Y, m: 2 + Math.floor(r() * 9), type: "restructure", title: f.name + "引入" + (fo ? "外资战略投资者" : "战投并实施债务重组"), detail: "注资 " + money(inj) + " 万元、削减债务，股权结构与治理重排；员工 " + f.employees + " 人留任。", cause: "困境与债务压力", effect: "杠杆下降、控制权变化" }, h01(seedOf(G) + "|glbRestNews|" + f.id + "|" + Y) < 0.7);
      }
    });
    /* 并购：盈利大企业收购同业/上下游小企业 */
    var buyers = active.filter(function (f) { return f.status === "active" && f.profit > 0 && (f.stage === "growing" || f.stage === "mature") && f.revenue > 2000; });
    buyers.sort(function (a, b) { return b.revenue - a.revenue; });
    var used = {}, acqN = 0;
    for (var bi = 0; bi < buyers.length && acqN < 2; bi++) {
      var b = buyers[bi];
      if (used[b.id] || b.status !== "active" || r() > 0.07 + (st.cyc || 0) * 0.02) continue;
      var cands = active.filter(function (t) { return t.status === "active" && t.id !== b.id && !used[t.id] && t.revenue < b.revenue * 0.55 && (t.industry === b.industry || (b.industry === "industrial" && (t.industry === "materials" || t.industry === "energy"))) && (t.stage === "declining" || t.risk > 45 || r() < 0.3); });
      if (!cands.length) continue;
      cands.sort(function (a, c) { return a.risk - c.risk; });
      var t = cands[Math.floor(r() * Math.min(3, cands.length))];
      var price = Math.round(t.assets * (0.55 + r() * 0.45));
      used[b.id] = used[t.id] = 1; acqN++;
      b.cash -= Math.round(price * 0.35); if (b.cash < 0) { b.debt += -b.cash + Math.round(price * 0.25); b.cash = 0; }
      b.employees += t.employees; b.revenue += t.revenue; b.assets += Math.round(t.assets * 0.7); b.debt += Math.round(t.debt * 0.6); b.branches += 1; b.factories += Math.max(0, t.factories - 1);
      b.products = b.products.concat(t.products.slice(0, 1)); if (b.products.length > 6) b.products = b.products.slice(-6);
      t.status = "acquired"; t.closedYear = Y; t.acquiredBy = b.id; t.employees = 0;
      if (t.listed) delistFirm(G, st, t, abs, Math.max(0.5, t.price * 0.85), "被" + b.name + "收购，私有化退市", "acquired");
      else { t.delistReason = "被" + b.name + "收购"; slimClosed(t); }
      pushEvt(G, st, b, { y: Y, m: 3 + Math.floor(r() * 8), type: "acquirer", title: b.name + "收购" + t.name, detail: "交易对价约 " + money(price) + " 万元；并入员工 " + t.employees + "（收购前）、产能与市场份额，竞争格局收紧。", cause: "行业整合与规模扩张", effect: "份额提升、员工并入、目标企业退市但档案保留" }, h01(seedOf(G) + "|glbAcqNews|" + b.id + "|" + t.id + "|" + Y) < 0.5);
      pushEvt(G, st, t, { y: Y, m: monthOf(abs), type: "acquired", title: t.name + "被" + b.name + "收购", detail: "交易对价约 " + money(price) + " 万元，原有股东按方案退出，企业条目永久保留。", cause: "行业并购", effect: "股东退出、员工并入收购方" }, false);
    }
    /* 合并：两家规模接近的同业企业合并（每年至多 1 起） */
    var mrgN = 0;
    for (var i = 0; i < active.length && mrgN < 1; i++) {
      var a = active[i]; if (a.status !== "active" || used[a.id] || r() > 0.022) continue;
      for (var j = i + 1; j < active.length; j++) {
        var c = active[j]; if (c.status !== "active" || used[c.id] || c.country !== a.country || c.industry !== a.industry) continue;
        if (Math.max(a.revenue, c.revenue) / Math.max(1, Math.min(a.revenue, c.revenue)) > 2.2) continue;
        used[a.id] = used[c.id] = 1; mrgN++;
        var big = a.revenue >= c.revenue ? a : c, small = big === a ? c : a;
        big.revenue += small.revenue; big.employees += small.employees; big.assets += Math.round(small.assets * 0.72); big.debt += Math.round(small.debt * 0.65); big.branches += small.branches; big.factories += small.factories;
        if (small.listed) delistFirm(G, st, small, abs, small.price * 0.9, "换股合并终止上市", "merged");
        small.status = "merged"; small.closedYear = Y; small.mergedInto = big.id; small.employees = 0; small.delistReason = "与" + big.name + "合并"; slimClosed(small);
        pushEvt(G, st, big, { y: Y, m: 4 + Math.floor(r() * 7), type: "merger", title: big.name + "与" + small.name + "换股合并", detail: "合并后营收 " + money(big.revenue) + " 万元、员工 " + big.employees + " 人；行业集中度提高，少数股东按换股比例退出。", cause: "规模协同与竞争压力", effect: "竞争减少、股东换股/退出、员工整合" }, h01(seedOf(G) + "|glbMrgNews|" + big.id + "|" + small.id + "|" + Y) < 0.55);
        break;
      }
    }
    /* 分拆：大型企业剥离新业务成立独立公司（每年至多 2 家） */
    var spinN = 0;
    active.forEach(function (f) {
      if (spinN >= 2) return;
      if (f.status !== "active" || (f.revenue < 6000 && !f.listed) || used[f.id] || r() > 0.025) return;
      if (st.firms.length >= 1200) return;
      var nf = makeFirm(G, st, f.country, { founded: Y, stage: "new", sector: f.industry, ownership: f.ownership === "state" ? "state" : "private" });
      nf.parent = f.id; nf.capital = Math.round(Math.max(300, f.assets * 0.03)); nf.revenue = Math.round(f.revenue * 0.12); nf.assets = Math.round(f.assets * 0.09); nf.employees = Math.max(40, Math.round(f.employees * 0.10)); nf.shares = r2(Math.max(0.2, f.shares * 0.12));
      f.revenue = Math.round(f.revenue * 0.9); f.assets = Math.round(f.assets * 0.91); f.employees = Math.max(20, f.employees - nf.employees);
      st.firms.push(nf); used[f.id] = 1; spinN++;
      pushEvt(G, st, f, { y: Y, m: 5 + Math.floor(r() * 6), type: "spinoff", title: f.name + "分拆" + nf.name + "独立运营", detail: "新公司承接 " + nf.employees + " 名员工与部分业务，注册资本 " + money(nf.capital) + " 万元，原股东按比例享有分拆权益。", cause: "业务聚焦与独立融资", effect: "新增独立企业、母公司轻装上阵" }, h01(seedOf(G) + "|glbSpinNews|" + f.id + "|" + Y) < 0.35);
    });
    /* 国有化 / 私有化（每年各至多 1 起） */
    var natN = 0, priN = 0;
    active.forEach(function (f) {
      var m = st.macro[f.country];
      if (!m || f.status !== "active" || used[f.id] || r() > 0.024) return;
      var strategic = f.industry === "energy" || f.industry === "utilities" || f.industry === "transport" || f.industry === "finance";
      if (strategic && f.ownership === "private" && (f.country === "own" || m.sanction || m.war || m.histRisk > 0.8) && r() < 0.32) {
        if (natN >= 1) return; natN++;
        f.ownership = "state"; f.stateStake = 51;
        if (f.listed) f.halted = Math.max(f.halted || 0, yearOf(abs) * 12 + monthOf(abs) + 2);
        if (f.listed) { var hz = st.haltY ? 0 : 0; f._haltY = f.halted; }
        pushEvt(G, st, f, { y: Y, m: 2 + Math.floor(r() * 8), type: "nationalize", title: cidName(f.country) + "对" + f.name + "实施国有化", detail: "政府收购控股权 51%，涉及资产 " + money(f.assets) + " 万元；员工留任，战略行业控制权回到国家手中。", cause: "战略安全、危机或资源主权", effect: "控股权变更、员工稳定、股票停牌核查" }, true);
      } else if (strategic && (f.ownership === "state" || f.stateStake > 0) && m.open > 0.26 && m.growth < 5.5 && r() < 0.34) {
        if (priN >= 1) return; priN++;
        f.ownership = "private"; f.stateStake = 0; f.cash += Math.round(f.revenue * 0.05);
        pushEvt(G, st, f, { y: Y, m: 2 + Math.floor(r() * 8), type: "privatize", title: cidName(f.country) + "启动" + f.name + "私有化/股权多元化", detail: "向民间与战略投资者出让国有股权，引入市场化考核，债务与经营自主权一并下放。", cause: "财政压力与效率改革", effect: "股权多元化、经营市场化" }, true);
      }
    });
  }
  function ipoYear(G, st, Y, abs) {
    var r = rng(seedOf(G) + "|glbIpo|" + Y);
    var cands = st.firms.filter(function (f) {
      if (f.listed || f.status !== "active" || f.everListed === false && f.stage === "new" && f.age < 2) return false;
      if (f.stage !== "growing" && f.stage !== "mature") return false;
      if (f.profit <= 0 || f.revenue < 1500 || f.risk > 68) return false;
      var ex = exByCountry(st, f.country); if (!ex) return false;
      if (ex.regulator.quality < 30 && r() > 0.4) return false;
      return true;
    });
    cands.sort(function (a, b) { return b.profit - a.profit; });
    var made = 0;
    for (var i = 0; i < cands.length && made < 8; i++) {
      var f = cands[i], ex = exByCountry(st, f.country);
      if (r() > clamp(0.16 + ex.tier * 0.05 + (st.macro[f.country].growth > 4 ? 0.08 : 0) + (fin(st.cyc, 0) > 0 ? 0.03 : 0) - (ex.haltedAll ? 0.3 : 0), 0.05, 0.50)) continue;
      var px = Math.max(1.2, r2((f.eps * (12 + r() * 14) + f.bvps * 0.6) * (ex.tier === 1 ? 1.1 : 0.9)));
      var raise = Math.round(f.shares * f.freeRatio * px * 10000 * 0.3);
      f.cash += Math.round(raise * 0.6); f.assets += Math.round(raise * 0.4);
      f.ownership = "public";
      listFirm(G, st, f, px, "扩产、研发与偿还银行贷款");
      f.freeSh = r2(Math.max(0.08, f.shares * clamp(f.freeRatio, 0.2, 0.55)));
      made++;
    }
  }
  function delistRules(G, st, Y, abs) {
    st.firms.forEach(function (f) {
      if (!f.listed || f.status !== "active") return;
      if (f.status === "active" && f.eps <= 0 && f.lossStreak >= 3) f.lowMonths += 1;
      if (f.price < 0.5 || f.price / Math.max(0.01, f.ipoPx) < 0.22) f.lowMonths += 1;
      if (f.lowMonths >= 12) delistFirm(G, st, f, abs, f.price, "连续亏损或股价长期低于面值，交易所终止上市", "delisted");
      else if (f.lowMonths >= 4 && !f.st) { f.st = 1; pushEvt(G, st, f, { y: Y, m: 1, type: "st", title: f.name + "被实施退市风险警示", detail: "因连续亏损/股价低迷被冠以 ST，涨跌幅限制收紧。", cause: "财务状况恶化", effect: "风险警示、流动性下降" }, true); }
    });
  }

  /* ---------- 外资流 ---------- */
  function exchangeEarningsYield(st, cid) {
    var ex = exByCountry(st, cid); if (!ex) return 4;
    var sumCap = 0, sumE = 0;
    st.firms.forEach(function (f) { if (f.country === cid && f.listed && f.status === "active" && f.price > 0) { var cap = f.shares * f.price; sumCap += cap; sumE += Math.max(0, f.eps) * f.shares; } });
    return sumCap > 0 ? clamp(sumE / sumCap * 100, -5, 20) : 4;
  }
  function computeFlows(G, st, Y) {
    var globalRate = 0, nEx = 0;
    st.ex.forEach(function (ex) { if (ex.status === "open") { var m = st.macro[ex.country]; if (m) { globalRate += m.rate; nEx++; } } });
    globalRate = nEx ? globalRate / nEx : 4;
    st.macro._globalRate = r2(globalRate);
    var byCountry = {}, byType = {}, yearFlow = {};
    var countries = Object.keys(st.macro).filter(function (k) { return k.charAt(0) !== "_"; });
    INV.forEach(function (inv) {
      var total = 0;
      countries.forEach(function (cid) {
        var m = st.macro[cid]; if (!m) return;
        var ex = exByCountry(st, cid);
        if (!ex && cid !== "own") return;
        var ey = exchangeEarningsYield(st, cid);
        var fxHist = m.fxHist || [m.fx];
        var fxChg = fxHist.length > 6 ? (m.fx / fxHist[Math.max(0, fxHist.length - 7)] - 1) : (fin(m.fxFwd, 0));
        var risk = (100 - m.stability) * 0.045 + (m.sanction ? 4.5 : 0) + (m.war ? 3.2 : 0) + spreadOf(m.credit) * 0.35 + m.histRisk * 1.2;
        var capCost = m.control === "开放" ? 0 : m.control === "部分开放" ? 0.8 : m.control === "部分管制" ? 1.6 : 3.4;
        var carry = m.rate - m.infl * 0.35 - globalRate * 0.55;
        var erp = ey - m.rate * 0.85 - m.histRisk * 0.8;
        var w = inv.w;
        var score = w.rate * carry * 0.55 + w.value * erp * 0.55 + w.growth * (m.growth - 3) * 0.42 + w.fx * (-fxChg * 100) * 0.30 + w.stability * (m.stability - 55) * 0.055 - w.risk * (risk - 1.8) - capCost - (m.sanction ? 3.5 : 0);
        var noise = 1 + (h01(seedOf(G) + "|flow|" + Y + "|" + cid + "|" + inv.id) - 0.5) * 0.35;
        var alloc = inv.cap * inv.risk * Math.tanh(score / 8.5) * noise;
        if (cid === "own") alloc *= 0.55;
        alloc = r2(alloc);
        yearFlow[cid] = r2(fin(yearFlow[cid], 0) + alloc);
        byCountry[cid] = r2(fin(byCountry[cid], 0) + alloc);
        byType[inv.id] = r2(fin(byType[inv.id], 0) + alloc);
        total += alloc;
      });
      byType[inv.id + "_total"] = r2(total);
    });
    countries.forEach(function (cid) {
      var m = st.macro[cid]; if (!m) return;
      m.flow = r2(fin(yearFlow[cid], 0));
      m.flowHist = m.flowHist || [0];
      m.flowHist.push(m.flow); if (m.flowHist.length > 30) m.flowHist.shift();
      var gross = Math.max(1, m.gdp * 0.012);
      m.flowPressure = r2(clamp(m.flow / gross, -1.5, 1.5));
      m.financing = r2(clamp(m.flow / Math.max(1, m.gdp * 0.02), -1, 1));
    });
    st.flows = st.flows || {};
    st.flows.last = { y: Y, total: r2(fin(st.flows.last && st.flows.last.total, 0) * 0.2 + Object.keys(byType).reduce(function (s, k) { return k.indexOf("_total") < 0 ? s + byType[k] : s; }, 0) * 0.8), byCountry: byCountry, byType: byType, globalRate: r2(globalRate) };
    st.flows.hist = st.flows.hist || [];
    st.flows.hist.push({ y: Y, total: st.flows.last.total });
    if (st.flows.hist.length > 40) st.flows.hist.shift();
    return st.flows.last;
  }

  /* ---------- 年度总入口 ---------- */
  function annualStep(G, st, abs, Y) {
    updateMacro(G, st, Y);
    computeFlows(G, st, Y);
    rebuildLinks(G, st, Y);
    annualFirms(G, st, Y, abs);
    /* 宏观事件新闻（利率决议、降息/加息、制裁/危机） */
    var rateCands = [];
    Object.keys(st.macro).forEach(function (cid) {
      if (cid.charAt(0) === "_") return;
      var m = st.macro[cid];
      if (Math.abs(m.rateDelta || 0) >= 0.2) rateCands.push({ cid: cid, m: m, d: Math.abs(m.rateDelta) });
      if (m.sanction && !m._sancNews) { m._sancNews = 1; pushEvt(G, st, null, { y: Y, m: 2, country: cid, type: "sanction", imp: 2, title: cidName(cid) + "遭受制裁，资本管制收紧", detail: "外资风险溢价上升，出口与跨境结算受阻，交易所外资额度受限。", cause: "国际制裁", effect: "汇率承压、外资流出、融资成本上升" }, true); }
      if (m.growth < -2 && !m._recNews) { m._recNews = 1; pushEvt(G, st, null, { y: Y, m: 3, country: cid, type: "recession", imp: 2, title: cidName(cid) + "经济陷入衰退", detail: "年度增长 " + m.growth.toFixed(1) + "%，失业率 " + m.unemp.toFixed(1) + "%，企业盈利与股价承压。", cause: "需求收缩与金融条件收紧", effect: "企业营收下降、不良上升、财政压力加大" }, true); }
      if (m.growth > 2) { m._recNews = 0; }
    });
    rateCands.sort(function (a, b) { return b.d - a.d; });
    rateCands.slice(0, 1).forEach(function (rc) {
      var cid = rc.cid, m = rc.m, dir = m.rateDelta > 0 ? "加息" : "降息";
      pushEvt(G, st, null, { y: Y, m: 1, country: cid, type: "rate", imp: 2,
        title: cidName(cid) + "央行" + dir + " " + Math.abs(m.rateDelta).toFixed(2) + " 个百分点至 " + m.rate.toFixed(2) + "%",
        detail: "通胀 " + m.infl.toFixed(1) + "%、增长 " + m.growth.toFixed(1) + "%、失业 " + m.unemp.toFixed(1) + "%，信用评级 " + m.credit + "。",
        cause: "通胀与增长缺口", effect: "融资成本与估值贴现率变化，跨境资本重新配置" }, true);
    });
    var fxCands = [];
    Object.keys(st.macro).forEach(function (cid) {
      if (cid.charAt(0) === "_") return;
      var m = st.macro[cid];
      if (Math.abs(fin(m.fxYearChg, 0)) >= 3.5) fxCands.push({ cid: cid, m: m, d: Math.abs(m.fxYearChg) });
    });
    fxCands.sort(function (a, b) { return b.d - a.d; });
    fxCands.slice(0, 1).forEach(function (fc) {
      var m = fc.m, up = fin(m.fxYearChg, 0) > 0;
      pushEvt(G, st, null, { y: Y, m: 6, country: fc.cid, type: "fx", imp: 2,
        title: cidName(fc.cid) + "本币年度" + (up ? "升值" : "贬值") + " " + Math.abs(fin(m.fxYearChg, 0)).toFixed(1) + "%",
        detail: "汇率 " + fin(m.fx, 1).toFixed(2) + "，通胀 " + fin(m.infl, 0).toFixed(1) + "%，利率 " + fin(m.rate, 0).toFixed(2) + "%，外资流动压力 " + fin(m.flowPressure, 0).toFixed(2) + "。",
        cause: "利差、跨境资本流动与贸易条件变化", effect: up ? "进口成本下降、出口与外资收益承压" : "出口竞争力改善、输入性通胀与外资流出压力上升" }, true);
    });
    if (st.flows.last && st.flows.hist.length > 1 && st._flowNewsY !== Y) {
      var pv = st.flows.hist[st.flows.hist.length - 2].total, cur = st.flows.last.total;
      var byC = st.flows.last.byCountry || {}, bigCid = "", bigVal = 0;
      Object.keys(byC).forEach(function (k) { if (Math.abs(byC[k]) > Math.abs(bigVal)) { bigVal = byC[k]; bigCid = k; } });
      if (Math.abs(cur - pv) > Math.max(180, Math.abs(pv) * 0.3) || (bigCid && Math.abs(bigVal) > Math.max(120, Math.abs(cur) * 0.16))) {
        st._flowNewsY = Y;
        pushEvt(G, st, null, { y: Y, m: 4, country: bigCid || "own", type: "flow", imp: 3, title: (function () { var fb = bigCid ? cidName(bigCid) : ""; var fup = cur >= pv; var fpos = bigCid && bigVal >= 0; var hs = fup ? (fpos ? ["全球跨境证券资本加速流入，" + fb + "最受外资青睐", "跨境证券资金加快入场，" + fb + "获外资增持", "海外资金加仓，" + fb + "净流入居前", "外资回流证券市场，" + fb + "吸金最多"] : (bigCid ? ["全球跨境证券资本加速流入，" + fb + "仍遭净流出", "跨境证券资金加快入场，但" + fb + "遭减持", "外资回流证券市场，" + fb + "却未见起色"] : ["全球跨境证券资本加速流入", "跨境证券资金加快入场", "海外资金加仓风险资产", "外资回流全球证券市场"])) : (bigCid && bigVal < 0 ? ["全球跨境证券资本加速流出，" + fb + "失血最多", "跨境证券资金加快撤出，" + fb + "净流出居前", "海外资金减持风险资产，" + fb + "遭抛售", "外资撤离证券市场，" + fb + "流出明显"] : (bigCid ? ["全球跨境证券资本加速流出，" + fb + "逆势获增持", "跨境证券资金加快撤出，唯独" + fb + "仍有净流入", "外资撤离证券市场，" + fb + "却接到买盘"] : ["全球跨境证券资本加速流出", "跨境证券资金加快撤出", "海外资金减持风险资产", "外资撤离全球证券市场"])); return hs[(Y + Math.abs(Math.round(cur - pv)) + fb.length) % hs.length]; })(),
          detail: "本年全球主要交易所外资净流 " + cur.toFixed(0) + " 亿元（上年 " + pv.toFixed(0) + " 亿元）" + (bigCid ? "；" + cidName(bigCid) + " 净流 " + bigVal.toFixed(0) + " 亿元" : "") + "。",
          cause: "利差、汇率预期、国家风险与盈利估值变化", effect: "东道国汇率、股指与融资条件随之调整" }, true);
      }
    }
  }

  /* ---------- 月度市场推演 ---------- */
  function stepOne(G, st, abs, skipAnnual) {
    var Y = yearOf(abs), mo = monthOf(abs);
    if (mo === 1 && !skipAnnual) { try { annualStep(G, st, abs, Y); } catch (e) { try { if (root.console) console.warn("globe annual", e); } catch (e2) { } } }
    var W = G && G.intl && G.intl.w || {};
    var gCyc = fin(W.cyc, 0), gTrade = fin(W.gTrade, 4), oil = fin(W.oil, 100), tension = fin(W.tension, 30), gfx = fin(W.fx, 100);
    st.world = { cyc: gCyc, gTrade: gTrade, oil: oil, tension: tension };
    st.cyc = gCyc; st.oil = oil; st.gTrade = gTrade; st.tension = tension;
    var avgRate = fin(st.macro._globalRate, 4);
    /* 汇率与利率预期月度漂移：利率→汇率→外资→股指→融资 */
    Object.keys(st.macro).forEach(function (cid) {
      if (cid.charAt(0) === "_") return;
      var m = st.macro[cid], r = rng(seedOf(G) + "|glbFx|" + cid + "|" + abs);
      if (cid !== "own") {
        var rateDiff = (m.rate - m.infl * 0.35) - (avgRate - fin(st.macro._globalInfl, 2.4) * 0.35);
        var flowDrift = fin(m.flowPressure, 0) * 0.0011;
        var riskDrift = ((m.sanction ? 0.0022 : 0) + (m.war ? 0.0018 : 0) + (m.histRisk || 0) * 0.0006) - (m.stability - 55) * 0.00002;
        var tradeDrift = clamp((m.growth - 3) * 0.00025, -0.001, 0.001);
        var d = clamp(rateDiff * 0.00045 + flowDrift + riskDrift - tradeDrift + (r() - 0.5) * 0.004, -0.035, 0.035);
        m.fx = Math.round(clamp(m.fx * (1 + d), 0.08, 20) * 10000) / 10000;
      }
      m.fxHist.push(m.fx); if (m.fxHist.length > 36) m.fxHist.shift();
    });
    var sectorMove = {};
    SEC_KEYS.forEach(function (k) { sectorMove[k] = 0; });
    var globalMove = clamp(gCyc * 0.010 + (gTrade - 4) * 0.0042 - (tension - 32) * 0.00012 + (h01(seedOf(G) + "|glbMkt|" + abs) - 0.5) * 0.012, -0.05, 0.05);
    /* 每个交易所的国别因子不同 */
    var exMove = {};
    st.ex.forEach(function (ex) {
      var m = st.macro[ex.country] || st.macro.own;
      var flowP = fin(m.flowPressure, 0);
      var rateShock = -(m.rateDelta || 0) * 0.006;
      var growthShock = (m.growth - 3) * 0.0004;
      var riskShock = -((m.sanction ? 0.015 : 0) + (m.war ? 0.010 : 0) + (100 - m.stability) * 0.00018 + m.histRisk * 0.0015);
      var histM = fin(m.histEff && m.histEff.maturity, 0) * 0.0005;
      var em = clamp(globalMove * ex.tier * 0.35 + rateShock + growthShock + riskShock + flowP * 0.002 + histM + (h01(seedOf(G) + "|exMove|" + ex.id + "|" + abs) - 0.5) * 0.012, -0.05, 0.05);
      exMove[ex.id] = em;
      ex.prevIndex = ex.index;
    });
    Object.keys(sectorMove).forEach(function (k) {
      var r = rng(seedOf(G) + "|sec|" + k + "|" + abs);
      var cyc = SEC[k].cyc;
      var move = globalMove * (0.25 + cyc * 0.55) + (oil - 100) * (k === "energy" ? 0.0014 : k === "transport" ? -0.0010 : k === "materials" ? 0.0008 : 0) + (gTrade - 4) * (k === "industrial" || k === "transport" ? 0.0038 : 0.0008) + (r() - 0.5) * 0.022;
      sectorMove[k] = clamp(move, -0.07, 0.07);
    });
    var listByEx = {};
    st.firms.forEach(function (f) {
      if (!f.listed || f.status !== "active") return;
      var ex = exById(st, f.ex); if (!ex || ex.status !== "open" || ex.haltedAll) return;
      var m = st.macro[f.country] || st.macro.own;
      /* 停牌 */
      if (fin(f.halted, 0) > abs) { f.bars.push([abs, f.prevPx, f.prevPx, f.prevPx, f.prevPx, 0]); trimBars(f); return; }
      var idio = (h01(seedOf(G) + "|glbPx|" + f.id + "|" + abs) - 0.5) * (SEC[f.industry] ? SEC[f.industry].vol : 0.05) * 2.0;
      var ey = f.eps > 0 ? f.eps / Math.max(0.1, f.price) : -0.04;
      var pb = f.price / Math.max(0.1, f.bvps);
      var fair = Math.max(0.3, f.bvps * 1.35, f.eps > 0 ? f.eps * (8 + Math.max(0, Math.min(8, m.growth)) * 0.8) : 0);
      var gap = f.price / fair - 1;
      var val = clamp((ey - (m.rate / 100 + 0.045)) * 0.20 - clamp(gap * 0.075, -0.014, 0.032) + (pb < 1 ? 0.002 : 0) - (pb > 9 ? 0.004 : 0) + clamp((f.stage === "growing" ? 0.001 : f.stage === "declining" ? -0.003 : 0), -0.006, 0.004), -0.03, 0.016);
      var countryFactor = exMove[ex.id] || 0;
      var secFactor = sectorMove[f.industry] || 0;
      var firmCap = clamp((f.profit / Math.max(1, f.assets) - 0.05) * 0.06, -0.015, 0.015);
      var ret = clamp(val + countryFactor * fin(f.cycleBeta, 1) * 0.55 + secFactor * fin(SEC[f.industry] && SEC[f.industry].beta, 1) * 0.5 + globalMove * 0.25 * fin(f.cycleBeta, 1) + firmCap * 0.6 + idio, -0.28, 0.30);
      var prev = Math.max(0.2, f.price);
      var next = Math.max(0.08, r2(prev * (1 + ret)));
      f.prevPx = prev; f.price = next;
      var intraband = 0.004 + h01(seedOf(G) + "|glbHi|" + f.id + "|" + abs) * (0.018 + Math.abs(ret) * 0.35);
      var hi = r2(Math.max(prev, next) * (1 + intraband));
      var lo = r2(Math.min(prev, next) * (1 - 0.004 - h01(seedOf(G) + "|glbLo|" + f.id + "|" + abs) * (0.018 + Math.abs(ret) * 0.3)));
      var liq = ex.tier === 1 ? 0.55 : ex.tier === 2 ? 0.42 : 0.3;
      var vol = Math.max(1, Math.round(f.freeSh * 10000 * (0.002 + liq * 0.010) * (0.6 + h01(seedOf(G) + "|glbVol|" + f.id + "|" + abs) * 1.2 + Math.abs(ret) * 8)));
      f.bars.push([abs, r2(prev), hi, lo, next, vol]);
      trimBars(f);
      if (mo === 12) {
        var yStart = 0, yHi = 0, yLo = Infinity, yClose = next, yVol = 0, yM = Y;
        f.bars.forEach(function (b) { if (yearOf(b[0]) === yM) { if (!yStart) yStart = b[1]; yHi = Math.max(yHi, b[2]); yLo = Math.min(yLo, b[3]); yClose = b[4]; yVol += b[5] || 0; } });
        if (yStart) {
          var exY = f.ybars.filter(function (b) { return b[0] !== yM * 12; });
          exY.push([yM * 12, r2(yStart), r2(Math.max(yHi, yStart, yClose)), r2(Math.min(yLo, yStart, yClose)), r2(yClose), Math.round(yVol)]);
          exY.sort(function (a, b) { return a[0] - b[0]; });
          if (exY.length > 8) exY.splice(0, exY.length - 8);
          f.ybars = exY;
        }
      }
      listByEx[ex.id] = listByEx[ex.id] || []; listByEx[ex.id].push(f);
    });
    /* 交易所指数、成交、涨跌家数 */
    st.ex.forEach(function (ex) {
      var firms = st.firms.filter(function (f) { return f.ex === ex.id && f.listed && f.status === "active"; });
      var cap = 0, up = 0, down = 0, flat = 0, turn = 0;
      firms.forEach(function (f) {
        var mc = f.shares * f.price * 10000; cap += mc;
        var b = f.bars.length ? f.bars[f.bars.length - 1] : null;
        var prevPx = f.prevPx || f.price;
        if (f.price > prevPx * 1.0001) up++; else if (f.price < prevPx * 0.9999) down++; else flat++;
        turn += f.price * (f.bars[f.bars.length - 1] ? f.bars[f.bars.length - 1][5] : 0) / Math.max(0.01, ex.fx);
      });
      if (ex.baseCap <= 0) ex.baseCap = Math.max(1, cap);
      var retSum = 0, retN = 0;
      firms.forEach(function (f) { var pv = f.prevPx || f.price; if (pv > 0 && isFinite(pv)) { retSum += (f.price / pv - 1); retN++; } });
      var avgRet = retN ? clamp(retSum / retN, -0.025, 0.025) * 0.72 : 0;
      var oldIdx = fin(ex.prevIndex, fin(ex.index, 1000));
      ex.index = r2(clamp(oldIdx * (1 + avgRet), 50, 500000));
      ex.prevIndex = oldIdx;
      ex.idxHist.push(ex.index); if (ex.idxHist.length > 160) ex.idxHist.shift();
      ex.turnover = Math.round(turn); ex.listed = firms.length; ex.breadth = { up: up, down: down, flat: flat };
      ex.turnoverHist.push(ex.turnover); if (ex.turnoverHist.length > 60) ex.turnoverHist.shift();
      ex.fx = st.macro[ex.country] ? st.macro[ex.country].fx : ex.fx;
      ex.fxHist.push(ex.fx); if (ex.fxHist.length > 40) ex.fxHist.shift();
      ex.risk = r2(clamp(ex.risk + (exMove[ex.id] || 0) * 10 + (ex.breadth.down > ex.breadth.up ? 0.4 : -0.2), 5, 98));
    });
    st.lastAbs = abs;
    st.tickCount = (st.tickCount || 0) + 1;
  }
  function slimClosed(f) {
    if (!f) return;
    var oldClosed = f.closedYear && (ay() - f.closedYear) >= 2;
    if (oldClosed) {
      if (f.bars && f.bars.length) f.bars = [];
      if (f.ybars && f.ybars.length) f.ybars = [];
      if (f.actions && f.actions.length) f.actions = [];
      if (f.subs && f.subs.length) f.subs = [];
      if (f.products && f.products.length > 1) f.products = f.products.slice(0, 1);
    } else {
      if (f.bars && f.bars.length > 16) f.bars.splice(0, f.bars.length - 16);
      if (f.ybars && f.ybars.length > 4) f.ybars.splice(0, f.ybars.length - 4);
      if (f.actions && f.actions.length > 2) f.actions.splice(0, f.actions.length - 2);
    }
    if (f.hist && f.hist.length > 2) f.hist.splice(0, f.hist.length - 2);
    if (f.events && f.events.length > 1) f.events.length = 1;
  }
  function trimBars(f) { var cap = f.closedYear ? 0 : 48; if (f.bars.length > cap) f.bars.splice(0, f.bars.length - cap); }
  function tick(G) {
    if (!G) return;
    var st = ensure(G); if (!st) return;
    var target = curAbs(G);
    if (target - fin(st.lastAbs, target) > 720) st.lastAbs = target - 720; /* 旧档最多补 60 年，不卡死 */
    (st.firms || []).forEach(function (f) { if (f && f.closedYear && (ay() - f.closedYear) >= 2 && ((f.bars && f.bars.length) || (f.actions && f.actions.length))) slimClosed(f); });
    var guard = 0;
    while (st.lastAbs < target && guard < 760) { st.lastAbs++; guard++; try { stepOne(G, st, st.lastAbs); } catch (e) { st.lastErr = String(e && e.message || e); break; } }
  }

  /* ---------- 初始化 ---------- */
  function blank(G) {
    return { v: V, ready: 0, initYear: ay(), lastAbs: curAbs(G), ex: [], firms: [], base: {}, macro: {}, flows: { last: null, hist: [] },
      links: [], events: [], hold: {}, trades: [], newsKeys: [], seq: 0, eventsYear: 0, ui: null, tickCount: 0,
      world: { cyc: 0, gTrade: 4, oil: 100, tension: 30 }, history: [], stats: {}, lastErr: "" };
  }
  function ensure(G) {
    if (!G) return null;
    var st = G.globecon;
    if (!st || typeof st !== "object" || Array.isArray(st)) st = G.globecon = blank(G);
    if (st.v !== V) { st.v = V; }
    if (!st.ready) {
      st.initYear = ay(); st.lastAbs = curAbs(G);
      buildBase(G, st);
      st.ex = []; st.firms = [];
      metas().forEach(function (co) { if (!st.macro[co.id]) st.macro[co.id] = initMacro(G, st, co.id); });
      buildExchanges(G, st);
      seedFirms(G, st);
      rebuildLinks(G, st, ay());
      try { computeFlows(G, st, ay()); } catch (e) { }
      st.ready = 1;
    }
    var hcOwn = null;
    try { if (HX.worldArc && HX.worldArc.countryHistory) hcOwn = HX.worldArc.countryHistory("own"); } catch (e) { hcOwn = null; }
    if (!st.base) st.base = {};
    if (hcOwn && (!st.base.own || st.base.own.histSrc !== "histsim" || fin(st.base.own.histRev, 0) !== fin(hcOwn.srcRev, 0))) {
      try { buildBase(G, st, "own"); } catch (e) { }
    }
    if (!st.macro.own) st.macro.own = initMacro(G, st, "own");
    if (st.ui) for (var k in st.ui) if (Object.prototype.hasOwnProperty.call(st.ui, k)) ui[k] = st.ui[k];
    return st;
  }

  /* 适配东澜旧交易所：统一进入全球行情/榜单/详情 */
  function ownStocks(G) {
    if (!root.HX || !HX.stock) return [];
    var S = HX.stock.ensure(G), out = [];
    HX.stock.all(S).forEach(function (c) {
      var px = fin(S.px[c.id], c.px0), prevArr = S.hist[c.id] || [px];
      var prev = prevArr.length > 1 ? prevArr[prevArr.length - 2] : px;
      var bars = [];
      var oh = S.ohlc[c.id] || [];
      var lastAbs = fin(S.lastAbs, curAbs(G));
      var del = S.status[c.id] === "delisted";
      for (var i = 0; i < oh.length; i++) { var a = lastAbs - (oh.length - 1 - i); bars.push([a, oh[i][0], oh[i][1], oh[i][2], oh[i][3], Math.round(fin(oh[i][4], 0) * 100)]); }
      var hist = prevArr.map(function (v, i) { return { y: yearOf(lastAbs - (prevArr.length - 1 - i)), rev: fin(S.rev[c.id], 0) * 10000, prof: fin(S.eps[c.id], 0) * c.sh * 10000, emp: Math.max(50, Math.round(fin(S.rev[c.id], 1000) * 6)), assets: fin(S.rev[c.id], 0) * 16000, debt: fin(S.rev[c.id], 0) * 6000, eps: fin(S.eps[c.id], 0) }; });
      if (!hist.length) hist = [{ y: ay(), rev: Math.round(fin(S.rev[c.id], 1000) * 10000), prof: Math.round(fin(S.eps[c.id], 0) * c.sh * 10000), emp: 500, assets: 100000, debt: 30000, eps: fin(S.eps[c.id], 0) }];
      var evs = (S.events || []).filter(function (e) { return e.id === c.id; }).map(function (e) { return { abs: e.abs, y: yearOf(e.abs), m: monthOf(e.abs), type: "stock", title: e.text, detail: e.text, cause: "交易所公告", effect: "价格与持仓" }; });
      evs.push({ abs: curAbs(G), y: ay(), m: Math.max(1, fin(G.month, 1)), type: "report", title: c.name + "年度经营概况", detail: "每股收益 " + fin(S.eps[c.id], 0).toFixed(2) + " 元，营收 " + money(fin(S.rev[c.id], 0) * 10000) + "。", cause: "年度经营", effect: "财报入档" });
      var eps = fin(S.eps[c.id], c.eps0), div = fin(S.div[c.id], r2(c.eps0 * c.pay));
      out.push({
        id: "own:" + c.id, stkId: c.id, code: c.code, name: c.name, country: "own", countryName: "东澜", region: "云津",
        industry: SEC_CN_TO_KEY[c.sector] || "industrial", sector: c.sector, industries: c.sector,
        founded: c.listed, founder: "东澜交易所", capital: Math.round(c.sh * c.px0 * 10000), initialFunds: Math.round(c.sh * c.px0 * 10000 * 0.3),
        employees: Math.max(500, Math.round(fin(S.rev[c.id], 0) * 9)), capacity: 0, branches: 1, factories: 1, overseas: 0, regions: ["云津"], products: [c.brief || c.sector],
        ownership: "public", status: del ? "delisted" : (fin(S.halt[c.id], 0) > curAbs(G) ? "halted" : "active"), stage: "mature",
        shares: c.sh, freeSh: r2(c.sh * 0.7), freeRatio: 0.7, price: px, prevPx: prev, ipoPx: c.px0, eps: eps,
        bvps: r2(Math.max(0.5, px / clamp(px / Math.max(0.1, eps), 1, 80))),
        dps: div, payout: c.pay, revenue: fin(S.rev[c.id], 0) * 10000, profit: eps * c.sh * 10000, assets: fin(S.rev[c.id], 0) * 16000,
        debt: fin(S.rev[c.id], 0) * 6000, equity: fin(S.rev[c.id], 0) * 8000, cash: fin(S.rev[c.id], 0) * 1200, rd: 0, loans: 0,
        risk: del ? 100 : (S.st[c.id] ? 75 : 35), tech: 55, exportShare: 0.15, cycleBeta: c.beta || 1,
        listed: !del, everListed: true, listYear: c.listed, ex: "own", halted: del ? 0 : fin(S.halt[c.id], 0), delistReason: del ? "退市整理" : "",
        age: ay() - c.listed, lossStreak: 0, winStreak: 0, lowMonths: 0, foreignOwn: 0, stateStake: 0, parent: null, subs: [],
        bars: bars, ybars: [], hist: hist.slice(-12), events: evs.slice(0, 8), actions: [], createdYear: c.listed, closedYear: del ? ay() : 0,
        st: !!S.st[c.id], brief: c.brief || "", own: true
      });
    });
    return out;
  }
  function ownExchange(G) {
    var S = root.HX && HX.stock ? HX.stock.ensure(G) : null; if (!S) return null;
    var cos = ownStocks(G), cap = 0, turn = 0, up = 0, down = 0, flat = 0;
    cos.forEach(function (f) { cap += f.shares * f.price * 10000; turn += f.price * (f.bars.length ? f.bars[f.bars.length - 1][5] : 0) / 100; var pv = f.prevPx || f.price; if (f.price > pv * 1.0001) up++; else if (f.price < pv * 0.9999) down++; else flat++; });
    var ex = { id: "own", country: "own", name: "东澜证券交易所", short: "东澜交易所", city: "云津", tier: 2, dev: 1, currency: "东澜元", symbol: "DLY", fx: 1,
      openYear: 1989, status: "open", rule: { limit: 0.10, feeBps: 3, stampBps: 10, settlement: "T+1" }, regulator: { quality: 76, strict: "中" },
      investor: { local: 62, inst: 58, foreignLimit: 0.45 }, capControl: "部分开放", index: fin(S.idx, 1000), prevIndex: fin(S.idxHist && S.idxHist.length > 1 ? S.idxHist[S.idxHist.length - 2] : S.idx, 1000),
      idxHist: (S.idxHist || [1000]).slice(-160), idxHistY: [{ y: 1990, v: 420 }, { y: 1995, v: 610 }, { y: 1999, v: 880 }, { y: 2000, v: 1000 }],
      turnover: Math.round(turn), listed: cos.filter(function (x) { return x.listed; }).length, breadth: { up: up, down: down, flat: flat }, haltedAll: false, risk: 42, own: true, fxHist: [1] };
    return ex;
  }
  function allExchanges(G, st) {
    var arr = [];
    var own = ownExchange(G); if (own) arr.push(own);
    st.ex.forEach(function (ex) { arr.push(ex); });
    return arr;
  }
  function exOf(G, st, id) {
    if (id === "own") return ownExchange(G);
    return exById(st, id);
  }
  function allInstruments(G, st) {
    return ownStocks(G).concat(st.firms);
  }
  function findInst(G, st, id) {
    if (!id) return null;
    if (id.indexOf("own:") === 0) {
      var os = ownStocks(G);
      for (var i = 0; i < os.length; i++) if (os[i].id === id) return os[i];
      return null;
    }
    return firmById(st, id);
  }

  /* ---------- 交易 ---------- */
  function exForFirm(G, st, f) {
    if (f.country === "own" || f.own) return ownExchange(G);
    return exById(st, f.ex) || exByCountry(st, f.country);
  }
  function buy(G, id, shares) {
    var st = ensure(G); if (!st) return { err: "全球经济未就绪" };
    var f = findInst(G, st, id);
    if (!f) return { err: "找不到这只证券" };
    if (f.own || f.country === "own") {
      var r0 = root.HX && HX.stock ? HX.stock.buy(G, f.stkId, shares) : { err: "东澜交易所未就绪" };
      if (r0 && r0.ok) { st.trades.unshift({ abs: curAbs(G), id: id, k: "买", sh: r0.sh, px: r0.px, market: "东澜" }); if (st.trades.length > 50) st.trades.length = 50; }
      return r0;
    }
    if (!f.listed || f.status !== "active") return { err: f.status === "bankrupt" ? "这一只已经破产退市，不能交易" : "这一只没有上市或已退市，不能交易" };
    var ex = exForFirm(G, st, f);
    if (!ex) return { err: "该企业所在国没有证券交易所" };
    if (ex.haltedAll) return { err: "该交易所临时休市" };
    if (fin(f.halted, 0) > curAbs(G)) return { err: "这一只停牌中，暂不能成交" };
    shares = Math.floor(fin(shares, 0) / 100) * 100;
    if (shares < 100) return { err: "一手一百股，请按整手买入" };
    var fx = fin(st.macro[f.country] && st.macro[f.country].fx, ex.fx || 1) || 1;
    var px = fin(f.price, 0); if (px <= 0) return { err: "暂无有效报价" };
    var local = r2(px * shares), amt = r2(local / fx);
    var fee = Math.max(5, r2(amt * fin(ex.rule && ex.rule.feeBps, 4) / 10000));
    var tot = r2(amt + fee);
    if (!root.HX || !HX.wealth) return { err: "银行账户还没开" };
    var res = HX.wealth.post(G, { t: "glbbuy", from: "demand", to: "ext", amt: tot, key: "glbb|" + f.id + "|" + curAbs(G) + "|" + (st.seq++) + "|" + shares, note: "买入 " + f.name + " " + shares + " 股" });
    if (!res || !res.ok) return { err: (res && res.err) || "活期余额不足" };
    var h = st.hold[f.id] || (st.hold[f.id] = { sh: 0, cost: 0 });
    h.sh += shares; h.cost = r2(h.cost + tot);
    st.trades.unshift({ abs: curAbs(G), id: f.id, k: "买", sh: shares, px: px, fx: r2(fx), amt: tot, fee: fee, market: ex.short || ex.name });
    if (st.trades.length > 50) st.trades.length = 50;
    st.ui = { t: "买入 " + f.name + " " + shares + " 股，成交价 " + px.toFixed(2) + "（折 " + (px / fx).toFixed(2) + " 东元），含费共划出 " + money(tot) + "。", cls: "up" };
    return { ok: true, sh: shares, px: px, amt: tot, fee: fee, fx: r2(fx) };
  }
  function sell(G, id, shares) {
    var st = ensure(G); if (!st) return { err: "全球经济未就绪" };
    var f = findInst(G, st, id);
    if (!f) return { err: "找不到这只证券" };
    if (f.own || f.country === "own") {
      var r0 = root.HX && HX.stock ? HX.stock.sell(G, f.stkId, shares) : { err: "东澜交易所未就绪" };
      if (r0 && r0.ok) { st.trades.unshift({ abs: curAbs(G), id: id, k: "卖", sh: r0.sh, px: r0.px, pnl: r0.pnl, market: "东澜" }); if (st.trades.length > 50) st.trades.length = 50; }
      return r0;
    }
    if (!f.listed || f.status !== "active") return { err: "这一只已经退市，不能交易" };
    var ex = exForFirm(G, st, f);
    if (!ex) return { err: "该企业所在国没有证券交易所" };
    if (fin(f.halted, 0) > curAbs(G)) return { err: "这一只停牌中，暂不能成交" };
    var h = st.hold[f.id];
    if (!h || h.sh <= 0) return { err: "手里没有这一只" };
    shares = Math.min(Math.floor(fin(shares, 0) / 100) * 100, h.sh);
    if (shares < 100) return { err: "一手一百股，请按整手卖出" };
    var fx = fin(st.macro[f.country] && st.macro[f.country].fx, ex.fx || 1) || 1;
    var px = fin(f.price, 0), local = r2(px * shares), amt = r2(local / fx);
    var fee = Math.max(5, r2(amt * fin(ex.rule && ex.rule.feeBps, 4) / 10000));
    var stamp = r2(amt * fin(ex.rule && ex.rule.stampBps, 8) / 10000);
    var net = r2(amt - fee - stamp);
    var unitCost = h.cost / h.sh, pnl = r2(net - unitCost * shares);
    var res = HX.wealth.post(G, { t: "glbsell", from: "ext", to: "demand", amt: net, key: "glbs|" + f.id + "|" + curAbs(G) + "|" + (st.seq++) + "|" + shares, note: "卖出 " + f.name + " " + shares + " 股" });
    if (!res || !res.ok) return { err: (res && res.err) || "没有成交" };
    h.sh -= shares; h.cost = r2(Math.max(0, h.cost - unitCost * shares));
    if (h.sh <= 0) delete st.hold[f.id];
    st.trades.unshift({ abs: curAbs(G), id: f.id, k: "卖", sh: shares, px: px, fx: r2(fx), net: net, pnl: pnl, market: ex.short || ex.name });
    if (st.trades.length > 50) st.trades.length = 50;
    st.ui = { t: "卖出 " + f.name + " " + shares + " 股，成交价 " + px.toFixed(2) + "，扣费税后到账 " + money(net) + "（本笔落袋 " + (pnl >= 0 ? "+" : "") + money(pnl) + "）。", cls: "up" };
    return { ok: true, sh: shares, px: px, net: net, pnl: pnl };
  }
  function holdingValue(G, st) {
    var v = 0;
    Object.keys(st.hold || {}).forEach(function (id) { var h = st.hold[id], f = firmById(st, id); if (h && h.sh > 0 && f) { var m = st.macro[f.country]; v += h.sh * f.price / Math.max(0.01, fin(m && m.fx, 1)); } });
    return r2(v);
  }
  function holdingList(G, st) {
    var out = [];
    Object.keys(st.hold || {}).forEach(function (id) {
      var h = st.hold[id], f = firmById(st, id);
      if (!h || h.sh <= 0 || !f) return;
      var fx = fin(st.macro[f.country] && st.macro[f.country].fx, 1) || 1;
      var mv = r2(h.sh * f.price / fx), pnl = r2(mv - h.cost);
      out.push({ id: id, name: f.name, sh: h.sh, cost: h.cost, mv: mv, pnl: pnl, pnlPct: h.cost > 0 ? pnl / h.cost * 100 : 0, price: f.price, fx: fx });
    });
    /* 东澜旧持仓一并列出 */
    try {
      if (root.HX && HX.stock) {
        var S = HX.stock.ensure(G);
        Object.keys(S.hold || {}).forEach(function (sid) { var h = S.hold[sid]; if (!h || !h.sh) return; var c = HX.stock._company(sid, S); if (!c) return; var px = S.px[sid], mv = h.sh * px; out.push({ id: "own:" + sid, name: c.name, sh: h.sh, cost: h.cost, mv: r2(mv), pnl: r2(mv - h.cost), pnlPct: h.cost > 0 ? (mv - h.cost) / h.cost * 100 : 0, price: px, fx: 1, own: true }); });
      }
    } catch (e) { }
    return out;
  }

  /* ---------- K 线：多周期确定性派生、均线、量、事件对齐 ---------- */
  function aggBars(arr, keyFn, absOut, labelOut) {
    var m = {}, order = [];
    arr.forEach(function (b) {
      var k = keyFn(b[0]);
      if (!m[k]) { m[k] = { abs: absOut(b[0], k), o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] || 0, n: 1 }; order.push(k); }
      else { var t = m[k]; t.h = Math.max(t.h, b[2]); t.l = Math.min(t.l, b[3]); t.c = b[4]; t.v += (b[5] || 0); t.n++; }
    });
    return order.sort(function (a, b) { return a - b; }).map(function (k, i) { var t = m[k]; return { abs: t.abs, o: r2(t.o), h: r2(t.h), l: r2(t.l), c: r2(t.c), v: Math.round(t.v), n: t.n, srcAbs: labelOut ? labelOut(k) : t.abs }; });
  }
  function subBars(monthly, perMonth, idSeed) {
    var out = [];
    monthly.forEach(function (b) {
      var n = perMonth, o = b[1], c = b[4], hi = b[2], lo = b[3], vol = b[5] || 0;
      var path = [], p = o;
      for (var i = 0; i < n; i++) {
        var t = (i + 1) / n;
        var base = o + (c - o) * t;
        var r = h01(seedOf({ seed: idSeed }) + "|sub|" + b[0] + "|" + i + "|" + perMonth);
        path.push(base + (r - 0.5) * Math.abs(c - o + (hi - lo) * 0.2) * 0.55);
      }
      path[n - 1] = c;
      var prev = o, remV = vol;
      for (var j = 0; j < n; j++) {
        var cls = path[j];
        var r2h = h01(idSeed + "|sbh|" + b[0] + "|" + j + "|" + perMonth), r2l = h01(idSeed + "|sbl|" + b[0] + "|" + j + "|" + perMonth);
        var span = Math.abs(cls - prev) + (hi - lo) * 0.12;
        var bhi = Math.min(hi, Math.max(prev, cls) + span * r2h * 0.6);
        var blo = Math.max(lo, Math.min(prev, cls) - span * r2l * 0.6);
        if (j === 0) bhi = Math.max(bhi, Math.min(hi, Math.max(prev, o) + (hi - Math.max(o, c)) * 0.4));
        if (j === n - 1) blo = Math.min(blo, Math.max(lo, Math.min(prev, c) - (Math.min(o, c) - lo) * 0.4));
        if (j === Math.floor(n / 2)) { bhi = hi; blo = lo; }
        var v = j === n - 1 ? Math.max(0, remV) : Math.round(vol * (0.5 + r2h) / n * 1.4);
        v = Math.min(v, remV); remV -= v;
        out.push({ abs: b[0] + j / n, o: r2(prev), h: r2(Math.max(bhi, prev, cls)), l: r2(Math.min(blo, prev, cls)), c: r2(cls), v: Math.max(0, v), n: 1, srcAbs: b[0], sub: j });
        prev = cls;
      }
    });
    return out;
  }
  function intraday(f, G) {
    var b = f.bars[f.bars.length - 1];
    if (!b) return [];
    var seed = seedOf(G) + "|intra|" + f.id + "|" + b[0];
    var n = 48, o = b[1], c = b[4], hi = b[2], lo = b[3], vol = b[5] || 0;
    var p = [], cur = o, drift = (c - o) / n;
    for (var i = 0; i < n; i++) {
      var t = (i + 1) / n;
      var target = o + (c - o) * t;
      var noise = (h01(seed + "|" + i) - 0.5) * (hi - lo) * 0.28;
      cur = clamp(target + noise, lo, hi);
      if (i === Math.floor(n * 0.33)) cur = clamp(Math.max(cur, hi * 0.995), lo, hi);
      if (i === Math.floor(n * 0.7)) cur = clamp(Math.min(cur, lo * 1.005), lo, hi);
      if (i === n - 1) cur = c;
      p.push(cur);
    }
    var out = [], prev = o, rem = vol;
    for (var j = 0; j < n; j++) {
      var cl = p[j], wick = (hi - lo) * (0.02 + h01(seed + "|w|" + j) * 0.05);
      var v = j === n - 1 ? rem : Math.max(0, Math.min(rem, Math.round(vol * (0.6 + h01(seed + "|v|" + j) * 1.2) / n * 1.25)));
      if (j === n - 1) rem = 0; else rem -= v;
      out.push({ abs: b[0] + j / n, o: r2(prev), h: r2(Math.min(hi, Math.max(prev, cl) + wick)), l: r2(Math.max(lo, Math.min(prev, cl) - wick)), c: r2(cl), v: v, n: 1, srcAbs: b[0], sub: j });
      prev = cl;
    }
    return out;
  }
  function seriesFor(G, st, f, tf, span) {
    var all = [], n = 60;
    if (tf === "M") all = f.bars.map(function (b) { return Array.isArray(b) ? { abs: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] } : b; });
    else if (tf === "Y") {
      if (f.ybars && f.ybars.length) all = f.ybars.map(function (b) { return { abs: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] }; });
      else all = aggBars(f.bars, function (a) { return yearOf(a); }, function (a, k) { return k * 12; });
    } else if (tf === "W") all = subBars(f.bars.slice(-36), 4, seedOf(G) + "|" + f.id);
    else if (tf === "D") all = subBars(f.bars.slice(-18), 21, seedOf(G) + "|" + f.id + "|D");
    else if (tf === "I") all = intraday(f, G);
    var lim = tf === "I" ? 48 : (tf === "D" ? (span === 60 ? 120 : span === 120 ? 240 : 420) : tf === "W" ? (span === 60 ? 60 : span === 120 ? 120 : 180) : tf === "M" ? (span === 60 ? 72 : span === 120 ? 144 : 240) : (span === 60 ? 8 : span === 120 ? 12 : 20));
    if (all.length > lim) all = all.slice(-lim);
    return { bars: all, all: tf === "D" ? subBars(f.bars.slice(-24), 21, seedOf(G) + "|" + f.id + "|D") : all };
  }
  function maAt(bars, i, n) { if (i < n - 1) return null; var s = 0; for (var k = i - n + 1; k <= i; k++) s += bars[k].c; return s / n; }
  function klineSvg(G, st, f, tf, span, wpx) {
    var ser = seriesFor(G, st, f, tf, span), bars = ser.bars;
    if (!bars.length) return '<div class="gl-empty">暂无行情数据：该证券尚未上市或所在交易所未开市。</div>';
    var W = 760, H = 380, padL = 52, padR = 54, padT = 12, pvH = 250, vTop = padT + pvH + 18, vH = 78, padB = 18;
    var lo = Infinity, hi = -Infinity, vmax = 1;
    bars.forEach(function (b) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); vmax = Math.max(vmax, b.v || 0); });
    if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
    if (hi === lo) { hi = lo * 1.05 + 0.1; lo = lo * 0.95; }
    var padv = (hi - lo) * 0.08; hi += padv; lo = Math.max(0, lo - padv);
    var n = bars.length, step = (W - padL - padR) / Math.max(1, n);
    var bw = Math.max(1.2, Math.min(9, step * 0.68));
    function X(i) { return padL + (i + 0.5) * step; }
    function Y(v) { return padT + (hi - v) / (hi - lo) * pvH; }
    function VY(v) { return vTop + vH - clamp(v / vmax, 0, 1) * vH; }
    var svg = '<svg class="gl-kline" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" data-tf="' + tf + '" data-bars="' + n + '" data-w="' + (wpx || 0) + '">';
    for (var g = 0; g <= 4; g++) {
      var gy = padT + pvH * g / 4, gv = hi - (hi - lo) * g / 4;
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="' + (g === 4 ? "#B8AD94" : "#E3DCCB") + '" stroke-width="0.7" opacity="0.9"/>';
      svg += '<text x="' + (padL - 5) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" class="gl-ax">' + gv.toFixed(2) + '</text>';
    }
    svg += '<text x="' + (W - padR + 4) + '" y="' + (vTop - 5) + '" class="gl-ax">成交量</text>';
    svg += '<line x1="' + padL + '" y1="' + vTop + '" x2="' + (W - padR) + '" y2="' + vTop + '" stroke="#B8AD94" stroke-width="0.6" opacity="0.8"/>';
    bars.forEach(function (b, i) {
      var up = b.c >= b.o, col = up ? "#B03A2E" : "#2F6B52";
      var x = X(i), x1 = padL + i * step, x2 = padL + (i + 1) * step;
      var yo = Y(b.o), yc = Y(b.c), yh = Y(b.h), yl = Y(b.l);
      var top = Math.min(yo, yc), bh = Math.max(1, Math.abs(yc - yo));
      svg += '<line x1="' + x.toFixed(2) + '" y1="' + yh.toFixed(2) + '" x2="' + x.toFixed(2) + '" y2="' + yl.toFixed(2) + '" stroke="' + col + '" stroke-width="' + Math.max(0.8, bw * 0.12).toFixed(2) + '"/>';
      svg += '<rect x="' + (x - bw / 2).toFixed(2) + '" y="' + top.toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + bh.toFixed(2) + '" fill="' + (up ? col : col) + '" opacity="' + (up ? 0.85 : 0.9) + '" data-i="' + i + '" data-o="' + b.o + '" data-h="' + b.h + '" data-l="' + b.l + '" data-c="' + b.c + '" data-v="' + b.v + '"><title>' + dateTxt(Math.floor(b.abs)) + ' 开 ' + b.o.toFixed(2) + ' 高 ' + b.h.toFixed(2) + ' 低 ' + b.l.toFixed(2) + ' 收 ' + b.c.toFixed(2) + ' 量 ' + b.v + '</title></rect>';
      var vh = Math.max(0.6, (vTop + vH) - VY(b.v || 0));
      svg += '<rect x="' + (x - bw / 2).toFixed(2) + '" y="' + VY(b.v || 0).toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + vh.toFixed(2) + '" fill="' + col + '" opacity="0.55"/>';
    });
    [["MA5", 5, "#8A5F1E"], ["MA10", 10, "#2E5F8A"], ["MA20", 20, "#6B3F82"], ["MA60", 60, "#6F6A5E"]].forEach(function (mm) {
      var pts = [];
      for (var i = 0; i < n; i++) { var v = maAt(bars, i, mm[1]); if (v != null) pts.push(X(i).toFixed(1) + "," + Y(v).toFixed(1)); }
      if (pts.length > 1) svg += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + mm[2] + '" stroke-width="1.5" opacity="0.95" data-ma="' + mm[1] + '"/>';
    });
    /* 事件对齐标记：把事件时间映射到最近的可见 K 线 */
    var evs = (f.events || []).filter(function (e) { return e.abs <= bars[n - 1].abs + 1.5 && e.abs >= bars[0].abs - 0.99; }).slice(0, 12);
    evs.forEach(function (e, k) {
      var idx = -1, best = 1e9;
      for (var i = 0; i < n; i++) { var d = Math.abs((bars[i].srcAbs != null ? bars[i].srcAbs : Math.floor(bars[i].abs)) - e.abs); if (d < best) { best = d; idx = i; } }
      if (idx < 0 || best > 14) return;
      var ex = X(idx), ey = Math.max(padT + 4, Math.min(vTop - 4, Y(bars[idx].h) - 8));
      svg += '<g class="gl-evm" data-ev="' + esc(e.type) + '" data-title="' + esc(e.title) + '"><path d="M' + ex.toFixed(1) + ' ' + (ey - 7).toFixed(1) + ' l4 6 l-8 0 z" fill="#C9962E" stroke="#6B4A12" stroke-width="0.6"/><line x1="' + ex.toFixed(1) + '" y1="' + (ey - 1).toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + (vTop + vH).toFixed(1) + '" stroke="#B8860B" stroke-width="0.6" stroke-dasharray="2 3" opacity="0.7"/><title>' + dateTxt(e.abs) + ' ' + esc(e.title) + '</title></g>';
    });
    var loB = bars[Math.min(2, n - 1)], hiB = bars[n - 1];
    svg += '<text x="' + (padL + 2) + '" y="' + (H - 3) + '" class="gl-ax">' + dateTxt(Math.floor(bars[0].abs)) + '</text>';
    svg += '<text x="' + (W - padR) + '" y="' + (H - 3) + '" text-anchor="end" class="gl-ax">' + dateTxt(Math.floor(bars[n - 1].abs)) + '</text>';
    svg += '</svg>';
    var leg = '<div class="gl-chartleg"><span class="lk up">红涨</span><span class="lk dn">绿跌</span><span style="color:#7A5316">MA5</span><span style="color:#24527A">MA10</span><span style="color:#6B3F82">MA20</span><span style="color:#5F5A50">MA60</span><span>事件 ▲ ' + evs.length + '</span></div>';
    return svg + leg;
  }
  function sparkSvg(vals, w, h, color) {
    vals = (vals || []).filter(function (v) { return typeof v === "number" && isFinite(v); });
    if (vals.length < 2) return '<span class="gl-nospark">数据不足</span>';
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (hi === lo) hi = lo + 1;
    var pts = [], i, x, y;
    for (i = 0; i < vals.length; i++) { x = i / (vals.length - 1) * (w - 4) + 2; y = h - 3 - (vals[i] - lo) / (hi - lo) * (h - 7); pts.push(x.toFixed(1) + "," + y.toFixed(1)); }
    var line = pts.join(" "), fx = pts[0].split(",")[0], lx = pts[pts.length - 1].split(",")[0];
    var area = line + " " + lx + "," + (h - 1) + " " + fx + "," + (h - 1);
    var col = color || "#B03A2E";
    return '<svg class="gl-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><line x1="2" y1="' + (h - 3) + '" x2="' + (w - 2) + '" y2="' + (h - 3) + '" stroke="#CFC5AC" stroke-width="0.6" opacity="0.7"/><polygon points="' + area + '" fill="' + col + '" opacity="0.10"/><polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function barsSvg(vals, w, h, colors) {
    if (!vals || vals.length < 1) return "";
    var lo = Math.min(0, Math.min.apply(null, vals)), hi = Math.max(0, Math.max.apply(null, vals));
    if (hi === lo) hi = lo + 1;
    var slot = (w - 4) / Math.max(vals.length, 8), bw = Math.min(slot, 16);
    var offX = 2 + (w - 4 - slot * vals.length) / 2;
    var s = '<svg class="gl-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">';
    vals.forEach(function (v, i) {
      var y0 = h - 3 - (Math.max(0, v) - lo) / (hi - lo) * (h - 6), y1 = h - 3 - (Math.min(0, v) - lo) / (hi - lo) * (h - 6);
      var c = colors ? colors[i] : (v >= 0 ? "#B03A2E" : "#2F6B52");
      s += '<rect x="' + (offX + i * slot + (slot - bw) / 2).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + Math.max(2, bw - 1).toFixed(1) + '" height="' + Math.max(1, Math.abs(y0 - y1)).toFixed(1) + '" fill="' + c + '" opacity="0.85"/>';
    });
    return s + '</svg>';
  }

  /* ---------- 页面 ---------- */
  function _glScreen() { try { return document.querySelector(".scr-globe"); } catch (e) { return null; } }
  function _glScroll() { var sc = _glScreen(); return sc ? sc.scrollTop : 0; }
  function _glSetScroll(y) { var sc = _glScreen(); if (sc) sc.scrollTop = y || 0; }
  function setUi(patch) { var G = root.G; var st = G ? ensure(G) : null; for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) ui[k] = patch[k]; if (st) st.ui = { tab: ui.tab, q: ui.q, ex: ui.ex, sector: ui.sector, sort: ui.sort, firm: ui.firm, tf: ui.tf, span: ui.span, histCtry: ui.histCtry, macroCtry: ui.macroCtry, newsId: ui.newsId }; }
  function refreshGlobeLocal(opts) {
    var G = root.G, doc = root.document;
    if (!G || !doc || G.screen !== "globe") return false;
    var sc = doc.querySelector(".scr-globe"); if (!sc) return false;
    var slot = sc.querySelector(".gl-body-slot"), tabsBox = sc.querySelector(".gl-tabs");
    if (!slot || !tabsBox) return false;
    opts = opts || {};
    var prevTop = _glScroll(), active = doc.activeElement, restoreKey = null, restoreKind = "";
    if (active && slot.contains(active)) {
      if (active.id) { restoreKey = active.id; restoreKind = "id"; }
      else if (active.getAttribute("onchange")) { restoreKey = active.getAttribute("onchange"); restoreKind = "onchange"; }
      else if (active.getAttribute("onclick")) { restoreKey = active.getAttribute("onclick"); restoreKind = "onclick"; }
    }
    if (ui.tab === "exchanges" || ui.tab === "firms") ui.lastTab = ui.tab;
    slot.innerHTML = bodyHtml(G, ensure(G));
    if (typeof root.armClickables === "function") { try { root.armClickables(slot); } catch (eA) { } }
    if (typeof root.armLandmarks === "function") { try { root.armLandmarks(slot); } catch (eL) { } }
    var btns = tabsBox.querySelectorAll(".gl-tab[data-gt]");
    for (var i = 0; i < btns.length; i++) {
      var on = ui.tab === btns[i].getAttribute("data-gt");
      if (btns[i].classList.contains("on") !== on) btns[i].classList.toggle("on", on);
      btns[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (opts.qFocus) {
      var qel = doc.getElementById("gl-q");
      if (qel && qel.focus) {
        try { qel.focus({ preventScroll: true }); var L = qel.value ? qel.value.length : 0; if (qel.setSelectionRange) qel.setSelectionRange(L, L); } catch (e2) { }
      }
    } else if (restoreKey) {
      var cands = slot.querySelectorAll("[id],[onchange],[onclick]"), hit = null;
      for (var j = 0; j < cands.length; j++) {
        if (restoreKind === "id" && cands[j].id === restoreKey) { hit = cands[j]; break; }
        if (restoreKind !== "id" && cands[j].getAttribute(restoreKind) === restoreKey) { hit = cands[j]; break; }
      }
      if (hit && hit.focus) { try { hit.focus({ preventScroll: true }); } catch (e3) { } }
    }
    if (opts.scrollTop) _glSetScroll(0);
    else if (typeof opts.scrollY === "number") _glSetScroll(opts.scrollY);
    else _glSetScroll(prevTop);
    return true;
  }
  function act(k, v, ev) {
    var G = root.G; if (!G) return false;
    if (ev && ev.stopPropagation) ev.stopPropagation();
    var isView = (k === "tab" || k === "open" || k === "back" || k === "tf" || k === "span" || k === "ex" || k === "sector" || k === "sort" || k === "q" || k === "hctry" || k === "mctry" || k === "news");
    if (isView) {
      if (k === "tab") { setUi({ tab: v, firm: null }); }
      else if (k === "open") { if (ui.tab !== "detail") _listScroll = _glScroll(); setUi({ tab: "detail", firm: v }); }
      else if (k === "back") { setUi({ tab: ui.lastTab || "firms", firm: null }); }
      else if (k === "tf") { setUi({ tf: v }); }
      else if (k === "span") { setUi({ span: parseInt(v, 10) || 60 }); }
      else if (k === "ex") { setUi({ ex: v, tab: "firms" }); }
      else if (k === "sector") { setUi({ sector: v, tab: "firms" }); }
      else if (k === "sort") { setUi({ sort: v }); }
      else if (k === "q") { var inp = document.getElementById("gl-q"); setUi({ q: inp ? String(inp.value || "").trim() : "" , tab: "firms" }); }
      else if (k === "hctry") { setUi({ histCtry: v, tab: "history" }); }
      else if (k === "mctry") { setUi({ macroCtry: v, tab: "macro" }); }
      else if (k === "news") { setUi({ newsId: v, tab: "news" }); }
      var lopts = {};
      if (k === "open" || k === "tab" || k === "ex" || k === "sector" || k === "q" || k === "hctry" || k === "mctry" || k === "news") lopts.scrollTop = true;
      else if (k === "back") lopts.scrollY = _listScroll || 0;
      if (k === "q") lopts.qFocus = true;
      if (refreshGlobeLocal(lopts)) { _restoreScroll = null; return true; }
      _restoreScroll = k === "open" ? 0 : (k === "back" ? (_listScroll || 0) : null);
    } else if (k === "trade") {
      var st = ensure(G); var inp = document.getElementById(v === "b" ? "gl-buy" : "gl-sell");
      var sh = inp ? parseInt(inp.value, 10) : 0;
      if (!sh || sh <= 0) { st.ui = { t: "请先填写整手股数（100 的整数倍）。", cls: "dn" }; }
      else {
        var f = findInst(G, st, ui.firm);
        var res = v === "b" ? buy(G, ui.firm, sh) : sell(G, ui.firm, sh);
        if (res && res.ok) st.ui = { t: st.ui && st.ui.t ? st.ui.t : (v === "b" ? "买入成功" : "卖出成功"), cls: "up" };
        else st.ui = { t: (res && res.err) || "交易未完成", cls: "dn" };
      }
    }
    try {
      if (root.save) root.save();
      if (root.render) root.render();
      if (_restoreScroll !== null) { _glSetScroll(_restoreScroll); _restoreScroll = null; }
      else if (k === "tab" || k === "ex" || k === "sector" || k === "q" || k === "hctry" || k === "mctry" || k === "news") _glSetScroll(0);
    } catch (e) { _restoreScroll = null; }
    return false;
  }
  function refresh() { try { if (root.save) root.save(); if (root.render) root.render(); } catch (e) { } }

  function fmtFx(v) { return fin(v, 1).toFixed(4).replace(/0+$/, "").replace(/\.$/, ""); }
  function navHint(G) {
    var st = ensure(G);
    var exN = st.ex.length + 1, li = st.firms.filter(function (f) { return f.listed && f.status === "active"; }).length + 10;
    return "全球 " + exN + " 所交易所 · " + li + " 只在市股票 · 宏观/企业/外资/历史";
  }

  function topbar(G, st, title) {
    var tabs = [["home", "行情首页"], ["exchanges", "交易所"], ["firms", "全球个股"], ["chain", "产业链"], ["macro", "宏观外资"], ["history", "历史基线"], ["news", "财经新闻"]];
    var h = '<div class="gl-head"><div class="gl-title"><button class="gl-back" onclick="closeScreen()">返回</button><span>' + esc(title || "全球经济与全球市场") + '</span><span class="gl-sub">' + esc((GEO_COUNTRY || "东澜")) + " · " + ay() + "年" + fin(G && G.month, 1) + "月</span></div><div class=\"gl-tabs\">";
    tabs.forEach(function (t) { h += '<button class="gl-tab' + (ui.tab === t[0] ? " on" : "") + '" data-gt="' + t[0] + '" aria-pressed="' + (ui.tab === t[0] ? "true" : "false") + '" onclick="HX.globe.act(\'tab\',\'' + t[0] + '\')">' + t[1] + '</button>'; });
    h += '<button class="gl-tab' + (ui.tab === "detail" ? " on" : "") + '" data-gt="detail" aria-pressed="' + (ui.tab === "detail" ? "true" : "false") + '" onclick="HX.globe.act(\'tab\',\'detail\')">个股详情</button>';
    h += '</div></div>';
    if (st.ui && st.ui.t) h += '<div class="gl-msg ' + esc(st.ui.cls || "up") + '">' + esc(st.ui.t) + '</div>';
    return h;
  }

  function homeHtml(G, st) {
    var exs = allExchanges(G, st), inst = allInstruments(G, st).filter(function (f) { return f.listed && f.status === "active" && f.price > 0; });
    var upN = 0, downN = 0, flatN = 0, turnSum = 0;
    inst.forEach(function (f) { if (f.price > (f.prevPx || f.price) * 1.0001) upN++; else if (f.price < (f.prevPx || f.price) * 0.9999) downN++; else flatN++; });
    exs.forEach(function (ex) { turnSum += fin(ex.turnover, 0); });
    var sorted = inst.slice().sort(function (a, b) { var ra = (a.price / Math.max(0.01, a.prevPx || a.price) - 1), rb = (b.price / Math.max(0.01, b.prevPx || b.price) - 1); return rb - ra; });
    var gainers = sorted.slice(0, 8), losers = sorted.slice(-8).reverse();
    var caps = inst.slice().sort(function (a, b) { return (b.shares * b.price) - (a.shares * a.price); }).slice(0, 10);
    var secs = {};
    inst.forEach(function (f) { var k = f.industry; if (!secs[k]) secs[k] = { n: (SEC[k] ? SEC[k].n : f.sector || k), r: 0, c: 0, cap: 0 }; secs[k].r += (f.price / Math.max(0.01, f.prevPx || f.price) - 1); secs[k].c++; secs[k].cap += f.shares * f.price; });
    var secArr = Object.keys(secs).map(function (k) { return { k: k, n: secs[k].n, avg: secs[k].r / secs[k].c * 100, c: secs[k].c, cap: secs[k].cap }; }).sort(function (a, b) { return b.avg - a.avg; });
    var h = "";
    var W = st.world || {};
    h += '<div class="gl-pulse"><div class="gl-pulse-i"><b>' + inst.length + '</b><span>在市证券</span></div><div class="gl-pulse-i"><b>' + exs.length + '</b><span>交易所</span></div><div class="gl-pulse-i"><b class="up">' + upN + '</b><span>上涨家数</span></div><div class="gl-pulse-i"><b class="dn">' + downN + '</b><span>下跌家数</span></div><div class="gl-pulse-i"><b>' + flatN + '</b><span>平盘</span></div><div class="gl-pulse-i"><b>' + money(turnSum) + '</b><span>月成交额</span></div><div class="gl-pulse-i"><b>' + (W.oil != null ? r1(W.oil) : "—") + '</b><span>油价指数</span></div><div class="gl-pulse-i"><b>' + (W.gTrade != null ? r1(W.gTrade) + "%" : "—") + '</b><span>全球贸易</span></div></div>';
    /* 全球指数卡片 */
    h += '<div class="gl-sec-h">全球主要指数<span class="gl-note">按国家成交市值加权，基点 1000，代码于月初更新</span></div><div class="gl-idxgrid">';
    exs.slice(0, 9).forEach(function (ex) {
      var chg = (ex.index / Math.max(1, ex.prevIndex || ex.index) - 1) * 100;
      var m = st.macro[ex.country] || {};
      h += '<div class="gl-idx" onclick="HX.globe.act(\'ex\',\'' + ex.id + '\')"><div class="gl-idx-t"><b>' + esc(ex.short || ex.name) + '</b><span class="gl-pill">' + (ex.tier === 1 ? "核心" : ex.tier === 2 ? "区域" : "新兴") + '</span></div><div class="gl-idx-v">' + num(ex.index, 1) + ' <span class="' + (chg >= 0 ? "up" : "dn") + '">' + pct(chg) + '</span></div>' + sparkSvg((ex.idxHist || []).slice(-36), 220, 44, chg >= 0 ? "#B03A2E" : "#2F6B52") + '<div class="gl-idx-m">' + esc(ex.currency) + ' · 成交 ' + money(ex.turnover) + ' · 涨' + (ex.breadth ? ex.breadth.up : 0) + '/跌' + (ex.breadth ? ex.breadth.down : 0) + '</div></div>';
    });
    h += '</div>';
    /* 国家表现 */
    h += '<div class="gl-sec-h">国家/地区经济与市场表现</div><div class="gl-grid2">';
    exs.slice(0, 8).forEach(function (ex) {
      var m = st.macro[ex.country]; if (!m) return;
      var chg = (ex.index / Math.max(1, ex.prevIndex || ex.index) - 1) * 100;
      h += '<div class="gl-card"><div class="gl-c-h"><b>' + esc(m.name || ex.country) + '</b><span class="gl-pill">' + DEV_N[m.dev] + ' · ' + esc(m.credit) + '</span></div><div class="gl-kv"><span>增长 <b class="' + (m.growth >= 0 ? "up" : "dn") + '">' + pct(m.growth, 1) + '</b></span><span>通胀 ' + r1(m.infl) + '%</span><span>利率 ' + r2(m.rate) + '%</span><span>股指 ' + pct(chg) + '</span></div>' + sparkSvg(m.growthHist.slice(-20), 260, 38, "#B8860B") + '<div class="gl-mini">汇率 ' + fmtFx(m.fx) + ' · 外资流 ' + (fin(m.flow, 0) >= 0 ? "+" : "") + Math.round(fin(m.flow, 0)) + ' 亿 · 评级 ' + m.credit + '</div></div>';
    });
    h += '</div>';
    /* 热门板块 */
    h += '<div class="gl-sec-h">热门板块（月度涨跌均值）</div><div class="gl-secgrid">';
    secArr.forEach(function (s) {
      h += '<div class="gl-sector" onclick="HX.globe.act(\'sector\',\'' + s.k + '\')"><span>' + esc(s.n) + ' <em>' + s.c + ' 只</em></span><b class="' + (s.avg >= 0 ? "up" : "dn") + '">' + pct(s.avg) + '</b><div class="gl-bar"><i style="width:' + clamp(Math.abs(s.avg) * 8, 2, 100).toFixed(0) + '%" class="' + (s.avg >= 0 ? "bg-up" : "bg-dn") + '"></i></div></div>';
    });
    h += '</div>';
    function rankTable(title, arr, mode) {
      var s = '<div class="gl-card"><div class="gl-c-h"><b>' + title + '</b><span class="gl-note">' + (mode === "cap" ? "总市值（亿元）" : "月涨跌幅") + '</span></div><div class="gl-tbl">';
      arr.forEach(function (f, i) {
        var chg = (f.price / Math.max(0.01, f.prevPx || f.price) - 1) * 100;
        s += '<div class="gl-row" onclick="HX.globe.act(\'open\',\'' + f.id + '\')"><span class="gl-rk">' + (i + 1) + '</span><span class="gl-nm">' + esc(f.name) + '<em>' + esc(metaOf(f.country).short || f.countryName || "") + '</em></span><span class="gl-px">' + f.price.toFixed(2) + '</span><b class="' + (chg >= 0 ? "up" : "dn") + '">' + (mode === "cap" ? money(f.shares * f.price * 10000) : pct(chg)) + '</b></div>';
      });
      return s + '</div></div>';
    }
    h += '<div class="gl-grid3">' + rankTable("市值榜 TOP10", caps, "cap") + rankTable("涨幅榜", gainers, "chg") + rankTable("跌幅榜", losers, "chg") + '</div>';
    /* 财经新闻与事件 */
    var evs = (st.events || []).slice(0, 10);
    h += '<div class="gl-sec-h">财经快讯与事件<span class="gl-note">自动生成，与真实企业/国家事件绑定，点击查看成因与影响</span></div><div class="gl-news">';
    if (!evs.length) h += '<div class="gl-empty">尚无自动事件：推进月份后，利率决议、IPO、并购、破产、外资异动会进入这里与新闻中心。</div>';
    evs.forEach(function (e) {
      h += '<div class="gl-newsi" onclick="HX.globe.act(\'news\',\'' + esc(e.id) + '\')"><span class="gl-nt">' + esc(typeName(e.type)) + '</span><div><b>' + esc(e.title) + '</b><p>' + esc(e.detail) + '</p><span class="gl-nd">' + dateTxt(e.abs) + ' · ' + esc(cidName(e.country)) + '</span></div></div>';
    });
    h += '</div>';
    h += '<div class="gl-sec-h">我的全球持仓</div>' + holdingsHtml(G, st);
    return h;
  }
  function typeName(t) {
    return ({ rate: "利率", fx: "汇率", flow: "资本流", ipo: "IPO", delist: "退市", bankrupt: "破产", acquirer: "并购", acquired: "被收购", merger: "合并",
      spinoff: "分拆", restructure: "重组", nationalize: "国有化", privatize: "私有化", dividend: "分红", split: "拆股", rights: "配股", buyback: "回购",
      birth: "新设", expand: "扩张", st: "ST", report: "财报", founding: "成立", sanction: "制裁", recession: "衰退", stock: "交易所" })[t] || "事件";
  }
  function holdingsHtml(G, st) {
    var hs = holdingList(G, st);
    if (!hs.length) return '<div class="gl-empty">暂无持仓。在个股详情里按整手买入后，这里显示成本、市值与浮动盈亏；东澜旧账户持仓一并并入。</div>';
    var h = '<div class="gl-card"><div class="gl-tbl">';
    hs.forEach(function (x) {
      h += '<div class="gl-row" onclick="HX.globe.act(\'open\',\'' + x.id + '\')"><span class="gl-nm">' + esc(x.name) + '<em>' + x.sh + ' 股</em></span><span class="gl-px">成本 ' + money(x.cost) + '</span><span class="gl-px">市值 ' + money(x.mv) + '</span><b class="' + (x.pnl >= 0 ? "up" : "dn") + '">' + (x.pnl >= 0 ? "+" : "") + money(x.pnl) + ' (' + pct(x.pnlPct) + ')</b></div>';
    });
    return h + '</div></div>';
  }

  function exchangesHtml(G, st) {
    var exs = allExchanges(G, st);
    var h = '<div class="gl-sec-h">全球交易所<span class="gl-note">共 ' + exs.length + ' 所 · 是否设立由人均 GDP、金融/海运产业特征、历史金融成熟度与规模决定（不是静态文本）</span></div><div class="gl-exgrid">';
    exs.forEach(function (ex) {
      var m = st.macro[ex.country] || {}, chg = (ex.index / Math.max(1, ex.prevIndex || ex.index) - 1) * 100;
      var lim = ex.rule ? Math.round(ex.rule.limit * 100) : 10;
      h += '<div class="gl-ex"><div class="gl-c-h"><b>' + esc(ex.name) + '</b><span class="gl-pill">' + (ex.tier === 1 ? "核心所" : ex.tier === 2 ? "区域所" : "新兴所") + '</span></div>' +
        '<div class="gl-kv"><span>国家/城市 ' + esc(cidName(ex.country)) + ' · ' + esc(ex.city) + '</span></div>' +
        '<div class="gl-kv"><span>币种 ' + esc(ex.currency) + ' · 汇率 ' + fmtFx(ex.fx) + '</span><span>设立 ' + fin(ex.openYear, 0) + ' 年</span></div>' +
        '<div class="gl-kv"><span>指数 <b>' + num(ex.index, 1) + '</b> <b class="' + (chg >= 0 ? "up" : "dn") + '">' + pct(chg) + '</b></span><span>上市 ' + fin(ex.listed, 0) + ' 家</span></div>' + sparkSvg((ex.idxHist || []).slice(-40), 280, 40, chg >= 0 ? "#B03A2E" : "#2F6B52") +
        '<div class="gl-kv"><span>规则 T+' + (ex.rule && ex.rule.settlement === "T+2" ? "2" : "1") + ' · 涨跌停 ±' + lim + '%</span><span>佣金 ' + (ex.rule ? ex.rule.feeBps : 0) + '‰ · 印花 ' + (ex.rule ? ex.rule.stampBps : 0) + '‰</span></div>' +
        '<div class="gl-kv"><span>监管 ' + esc(ex.regulator && ex.regulator.strict || "中") + '（评分 ' + (ex.regulator ? ex.regulator.quality : 0) + '）</span><span>资本管制 ' + esc(ex.capControl || "开放") + '</span></div>' +
        '<div class="gl-kv"><span>投资者结构 本地 ' + (ex.investor ? ex.investor.local : 0) + '% / 机构 ' + (ex.investor ? ex.investor.inst : 0) + '%</span><span>外资上限 ' + Math.round((ex.investor ? ex.investor.foreignLimit : 0) * 100) + '%</span></div>' +
        '<div class="gl-kv"><span>涨跌家数 ' + (ex.breadth ? ex.breadth.up : 0) + '/' + (ex.breadth ? ex.breadth.down : 0) + '/' + (ex.breadth ? ex.breadth.flat : 0) + '</span><span>月成交 ' + money(ex.turnover) + ' · 风险 ' + r1(ex.risk) + '</span></div>' +
        '<button class="gl-btn" onclick="HX.globe.act(\'ex\',\'' + ex.id + '\')">查看本所股票</button></div>';
    });
    return h + '</div>';
  }

  function firmsHtml(G, st) {
    var exs = allExchanges(G, st);
    var inst = allInstruments(G, st).filter(function (f) { if (!f.listed || f.status !== "active") return false; if (ui.ex && ui.ex !== "all" && (f.ex || "own") !== ui.ex && !(ui.ex === "own" && f.country === "own")) return false; if (ui.sector && f.industry !== ui.sector) return false; if (ui.q && (f.name + " " + f.code + " " + f.countryName).toLowerCase().indexOf(ui.q.toLowerCase()) < 0) return false; return true; });
    var sorters = { cap: function (a, b) { return b.shares * b.price - a.shares * a.price; }, chg: function (a, b) { return (b.price / Math.max(0.01, b.prevPx || b.price)) - (a.price / Math.max(0.01, a.prevPx || a.price)); }, pe: function (a, b) { return (a.price / Math.max(0.01, a.eps)) - (b.price / Math.max(0.01, b.eps)); }, name: function (a, b) { return a.name.localeCompare(b.name); } };
    inst.sort(sorters[ui.sort] || sorters.cap);
    var h = '<div class="gl-filter"><input id="gl-q" class="gl-inp" aria-label="搜索全球经济名称、代码或国家" placeholder="搜索名称/代码/国家" value="' + esc(ui.q) + '"><button class="gl-btn" onclick="HX.globe.act(\'q\')">搜索</button>' +
      '<select class="gl-sel" aria-label="交易所筛选" onchange="HX.globe.act(\'ex\',this.value)"><option value="all"' + (!ui.ex || ui.ex === "all" ? " selected" : "") + '>全部交易所</option>' + exs.map(function (e) { return '<option value="' + e.id + '"' + (ui.ex === e.id ? " selected" : "") + '>' + esc(e.short || e.name) + '</option>'; }).join("") + '</select>' +
      '<select class="gl-sel" aria-label="行业筛选" onchange="HX.globe.act(\'sector\',this.value)"><option value="">全部行业</option>' + SEC_KEYS.map(function (k) { return '<option value="' + k + '"' + (ui.sector === k ? " selected" : "") + '>' + SEC[k].n + '</option>'; }).join("") + '</select>' +
      '<select class="gl-sel" aria-label="证券排序方式" onchange="HX.globe.act(\'sort\',this.value)"><option value="cap"' + (ui.sort === "cap" ? " selected" : "") + '>按总市值</option><option value="chg"' + (ui.sort === "chg" ? " selected" : "") + '>按涨跌幅</option><option value="pe"' + (ui.sort === "pe" ? " selected" : "") + '>按市盈率</option><option value="name"' + (ui.sort === "name" ? " selected" : "") + '>按名称</option></select></div>';
    h += '<div class="gl-count">筛选到 ' + inst.length + ' 只在市证券（含东澜旧交易所 10 只）</div>';
    /* 行业排名表 */
    if (inst.length) {
      var rankMap = {};
      SEC_KEYS.forEach(function (k) { inst.filter(function (f) { return f.industry === k; }).sort(function (a, b) { return b.shares * b.price - a.shares * a.price; }).forEach(function (f, i) { rankMap[f.id] = i + 1; }); });
      h += '<div class="gl-firmgrid">';
      inst.slice(0, 160).forEach(function (f) {
        var chg = (f.price / Math.max(0.01, f.prevPx || f.price) - 1) * 100;
        h += '<div class="gl-firm" onclick="HX.globe.act(\'open\',\'' + f.id + '\')"><div class="gl-c-h"><b>' + esc(f.name) + '</b><span class="gl-code">代码 ' + esc(String(f.code || f.id).split(":").pop()) + '</span></div>' +
          '<div class="gl-kv"><span>' + esc(cidName(f.country)) + ' · ' + esc(f.sector) + '</span><span class="gl-pill">' + esc(OWN_N[f.ownership] || f.ownership) + '</span></div>' +
          '<div class="gl-firm-px"><b class="gl-px">' + f.price.toFixed(2) + '</b><span class="' + (chg >= 0 ? "up" : "dn") + '">' + pct(chg) + '</span></div>' +
          '<div class="gl-kv"><span>市值 ' + money(f.shares * f.price * 10000) + '</span><span>PE ' + (f.eps > 0 ? (f.price / f.eps).toFixed(1) : "亏损") + ' · PB ' + (f.bvps > 0 ? (f.price / f.bvps).toFixed(1) : "—") + '</span></div>' +
          '<div class="gl-kv"><span>行业排名 #' + (rankMap[f.id] || 1) + '</span><span>风险 ' + fin(f.risk, 0) + '</span></div></div>';
      });
      h += '</div>';
    } else h += '<div class="gl-empty">没有符合筛选的证券。可切换交易所/行业或清空搜索。</div>';
    return h;
  }

  function detailHtml(G, st) {
    var f = findInst(G, st, ui.firm);
    if (!f) {
      var list = allInstruments(G, st).filter(function (x) { return x.listed && x.status === "active"; }).slice(0, 20);
      return '<div class="gl-empty">还没有选择个股。可从行情首页/全球个股点开，或先看这几只：</div><div class="gl-firmgrid">' + list.map(function (x) { return '<div class="gl-firm" onclick="HX.globe.act(\'open\',\'' + x.id + '\')"><div class="gl-c-h"><b>' + esc(x.name) + '</b></div><div class="gl-firm-px"><b class="gl-px">' + x.price.toFixed(2) + '</b></div></div>'; }).join("") + '</div>';
    }
    var ex = f.own || f.country === "own" ? ownExchange(G) : (exById(st, f.ex) || exByCountry(st, f.country));
    var chg = (f.price / Math.max(0.01, f.prevPx || f.price) - 1) * 100;
    var h = '<div class="gl-dhead"><button class="gl-back" onclick="HX.globe.act(\'back\')">← 返回列表</button><div class="gl-dtitle"><b>' + esc(f.name) + '</b><span class="gl-code">代码 ' + esc(String(f.code || f.id).split(":").pop()) + '</span><span class="gl-pill">' + esc(ex ? ex.name : "无交易所") + '</span><span class="gl-pill">' + esc(OWN_N[f.ownership] || f.ownership) + '</span></div></div>';
    h += '<div class="gl-dquote"><div><b class="gl-big ' + (chg >= 0 ? "up" : "dn") + '">' + f.price.toFixed(2) + '</b><span class="' + (chg >= 0 ? "up" : "dn") + '">' + pct(chg) + '</span><em>' + esc(ex ? ex.currency : "") + '</em></div><div class="gl-dmeta">' + esc(cidName(f.country)) + ' · ' + esc(f.sector) + ' · ' + esc(f.region) + ' · 成立于 ' + fin(f.founded, 0) + ' 年 · 创始人 ' + esc(f.founder || "—") + '</div></div>';
    var stages = ["new", "growing", "mature", "declining", "bankrupt"];
    h += '<div class="gl-stagebar">' + stages.map(function (s) { return '<span class="gl-stage' + (f.stage === s ? " on" : "") + '">' + STAGE_N[s] + '</span>'; }).join("<i>→</i>") + '<span class="gl-pill">' + (STATUS_N[f.status] || f.status) + '</span>' + (f.everListed ? '<span class="gl-pill">' + (f.listYear || "") + ' 上市' + (f.listed ? "" : " · 已退市") + '</span>' : "") + '</div>';
    var tfs = ["I", "D", "W", "M", "Y"];
    var barL = (f.bars || [])[(f.bars || []).length - 1];
    h += '<div class="gl-dlayout"><div class="gl-dmain">';
    /* 图表卡 */
    h += '<div class="gl-card gl-chartcard"><div class="gl-chartctl">';
    tfs.forEach(function (t) { h += '<button class="gl-tf' + (ui.tf === t ? " on" : "") + '" aria-pressed="' + (ui.tf === t ? "true" : "false") + '" data-tf="' + t + '" onclick="HX.globe.act(\'tf\',\'' + t + '\')">' + TF_N[t] + '</button>'; });
    h += '<span class="gl-zoom">区间：' + [60, 120, 240].map(function (s) { return '<button class="gl-z' + (fin(ui.span, 60) === s ? " on" : "") + '" aria-pressed="' + (fin(ui.span, 60) === s ? "true" : "false") + '" onclick="HX.globe.act(\'span\',' + s + ')">' + (s === 60 ? "1 年/60" : s === 120 ? "2 年/120" : "更长") + '</button>'; }).join("") + '</span></div>';
    h += '<div class="gl-chartbox" id="gl-chart">' + klineSvg(G, st, f, ui.tf || "M", fin(ui.span, 60)) + '</div>';
    if (barL) h += '<div class="gl-ohlc">' + dateTxt(barL[0]) + ' 开 ' + barL[1] + ' 高 ' + barL[2] + ' 低 ' + barL[3] + ' 收 ' + barL[4] + ' 量 ' + (barL[5] || 0) + '（OHLC 与成交量来自月度真实轨迹，分时/日/周由同源派生并保持守恒）</div>';
    h += '</div>';
    /* 指标全表 */
    var pe = f.eps > 0 ? (f.price / f.eps) : null, pb = f.bvps > 0 ? (f.price / f.bvps) : null, dy = f.price > 0 ? fin(f.dps, 0) / f.price * 100 : 0;
    var hi52 = 0, lo52 = 1e9; (f.bars || []).slice(-12).forEach(function (b) { hi52 = Math.max(hi52, b[2]); lo52 = Math.min(lo52, b[3]); });
    var indCap = allInstruments(G, st).filter(function (x) { return x.industry === f.industry && x.listed && x.status === "active"; }).sort(function (a, b) { return b.shares * b.price - a.shares * a.price; });
    var indRank = 0; for (var ri = 0; ri < indCap.length; ri++) if (indCap[ri].id === f.id) { indRank = ri + 1; break; }
    h += '<div class="gl-sec-h">核心指标<span class="gl-note">估值 / 交易 / 区间</span></div><div class="gl-indgrid">';
    [["现价", f.price.toFixed(2)], ["涨跌幅", pct(chg)], ["总市值", money(f.shares * f.price * 10000)], ["成交额", money(f.price * (barL ? barL[5] : 0) / Math.max(0.01, ex ? ex.fx : 1))], ["换手率", (f.freeSh > 0 && barL ? Math.min(99, barL[5] / (f.freeSh * 10000) * 100) : 0).toFixed(2) + "%"],
      ["PE", pe != null ? pe.toFixed(1) : "亏损"], ["PB", pb != null ? pb.toFixed(1) : "—"], ["EPS", fin(f.eps, 0).toFixed(2)], ["股息率", dy.toFixed(2) + "%"], ["总股本", num(f.shares, 2) + " 亿"], ["流通股", num(f.freeSh, 2) + " 亿"], ["流通比例", (f.shares > 0 ? f.freeSh / f.shares * 100 : 0).toFixed(1) + "%"],
      ["52周高", hi52 ? hi52.toFixed(2) : "—"], ["52周低", lo52 < 1e8 ? lo52.toFixed(2) : "—"], ["行业排名", "#" + (indRank || 1) + " / " + indCap.length], ["风险评分", Math.round(fin(f.risk, 0)) + " / 100"]].forEach(function (x) { h += '<div class="gl-ind"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; });
    h += '</div>';
    /* 基本面 */
    h += '<div class="gl-card"><div class="gl-c-h"><b>基本面与企业信息</b><span class="gl-note">' + esc(STATUS_N[f.status] || "") + '</span></div><div class="gl-kvwrap">';
    [["注册资本", money(f.capital)], ["初始资金", money(f.initialFunds)], ["员工", num(f.employees, 0) + " 人"], ["产能", num(f.capacity || 0, 0)], ["分支/工厂", (f.branches || 0) + " / " + (f.factories || 0)], ["海外子公司", (f.overseas || 0) + " 家"], ["区域", (f.regions || []).join("、")], ["产品", (f.products || []).join("、")],
      ["营业收入", money(f.revenue)], ["净利润", money(f.profit)], ["总资产", money(f.assets)], ["总负债", money(f.debt)], ["净资产", money(f.equity)], ["现金", money(f.cash)], ["研发投入", money(f.rd || 0)], ["银行贷款", fin(f.loans, 0) + " 笔"], ["出口占比", (fin(f.exportShare, 0) * 100).toFixed(1) + "%"], ["技术评分", Math.round(fin(f.tech, 0))], ["国有/外资持股", (f.stateStake || 0) + "% / " + (f.foreignOwn || 0) + "%"], ["历史上市/退市", (f.listYear || "—") + " / " + (f.delistReason || "—")]].forEach(function (x) { h += '<div class="gl-kv2"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; });
    h += '</div></div>';
    /* 财务历史 */
    var hist = (f.hist || []).filter(function (x) { return x.y >= 1990; });
    if (hist.length >= 2) {
      var rv = hist.map(function (x) { return fin(x.rev, 0) / 10000; }), pf = hist.map(function (x) { return fin(x.prof, 0) / 10000; });
      h += '<div class="gl-card"><div class="gl-c-h"><b>财务历史（营收 / 利润）</b><span class="gl-note">' + hist[0].y + "—" + hist[hist.length - 1].y + ' 年 · 单位万元</span></div><div class="gl-fin">';
      h += '<div class="gl-fin-l"><span>营收</span>' + barsSvg(rv, 300, 90, rv.map(function () { return "#2E5F8A"; })) + '<em>' + money(rv[0] * 10000) + " → " + money(rv[rv.length - 1] * 10000) + '</em></div>';
      h += '<div class="gl-fin-l"><span>净利润</span>' + barsSvg(pf, 300, 90) + '<em>' + money(pf[0] * 10000) + " → " + money(pf[pf.length - 1] * 10000) + '</em></div>';
      h += (f.ybars && f.ybars.length ? '<div class="gl-fin-l wide"><span>年度股价区间（高/低/收）</span><div class="gl-yearbars">' + f.ybars.slice(-10).map(function (b) { return '<div class="gl-ybar"><i style="bottom:' + clamp((b[3] / Math.max(0.1, b[2]) - 0.7) * 100, 0, 65).toFixed(0) + '%;height:' + clamp((b[2] - b[3]) / Math.max(0.1, b[2]) * 100, 6, 70).toFixed(0) + '%"></i><b>' + b[4].toFixed(1) + '</b><em>' + yearOf(b[0]) + '</em></div>'; }).join("") + '</div></div>' : "") + '</div></div>';
    }
    /* 事件时间线 */
    h += '<div class="gl-sec-h">事件与公告<span class="gl-note">对应 K 线标记，含成因与影响</span></div><div class="gl-evtlist">';
    (f.events || []).slice(0, 12).forEach(function (e) {
      h += '<div class="gl-evte"><span class="gl-nt">' + esc(typeName(e.type)) + '</span><div><b>' + esc(e.title) + '</b> <em>' + dateTxt(e.abs) + '</em><p>' + esc(e.detail || "") + '</p>' + (e.cause || e.effect ? '<span class="gl-cause">成因：' + esc(e.cause || "—") + ' · 影响：' + esc(e.effect || "—") + '</span>' : "") + '</div></div>';
    });
    h += '</div>';
    /* 供应链与关联 */
    var links = (st.links || []).filter(function (l) { return l.a === f.id || l.b === f.id; }).slice(0, 8);
    if (links.length) {
      h += '<div class="gl-sec-h">供应链、技术合作与跨境连接</div><div class="gl-linklist">';
      links.forEach(function (l) {
        var other = firmById(st, l.a === f.id ? l.b : l.a); if (!other) return;
        h += '<div class="gl-link" onclick="HX.globe.act(\'open\',\'' + other.id + '\')"><b>' + esc(other.name) + '</b><span class="gl-pill">' + (l.tech ? "技术合作" : "供需") + (l.cross ? " · 跨境" : "") + '</span><em>' + esc(cidName(other.country)) + ' · 权重 ' + (l.w || 0) + ' · 年金额 ' + money(l.val) + '</em><span>' + (other.status === "active" ? "正常" : "状态：" + (STATUS_N[other.status] || other.status)) + '</span></div>';
      });
      h += '</div>';
    }
    h += '</div><aside class="gl-dside">';
    /* 交易台 */
    h += '<div class="gl-trade"><div class="gl-c-h"><b>交易台 · 整手 100 股</b><span class="gl-note">' + (f.listed && f.status === "active" ? "佣金 " + (ex ? ex.rule.feeBps : 4) + "‰" + (f.country === "own" ? " · 印花税走交易所规则" : " · 卖出税 " + (ex ? ex.rule.stampBps : 8) + "‰") : "当前不可交易：" + esc(STATUS_N[f.status] || f.status) + (f.delistReason ? "（" + esc(f.delistReason) + "）" : "")) + '</span></div>';
    if (f.listed && f.status === "active") {
      h += '<div class="gl-trow"><span class="gl-tlab">买入股数</span><input id="gl-buy" class="gl-inp" aria-label="买入股数" type="number" min="100" step="100" value="100" placeholder="股数"><button class="gl-btn buy" onclick="HX.globe.act(\'trade\',\'b\')">买入</button></div>';
      h += '<div class="gl-trow"><span class="gl-tlab">卖出股数</span><input id="gl-sell" class="gl-inp" aria-label="卖出股数" type="number" min="100" step="100" value="100" placeholder="股数"><button class="gl-btn sell" onclick="HX.globe.act(\'trade\',\'s\')">卖出</button></div>';
      h += '<div class="gl-own">持有 ' + ((st.hold[f.id] && st.hold[f.id].sh) || 0) + ' 股</div>';
      h += '<div class="gl-tnote">买入金额按成交价 × 股数 ÷ 汇率 + 佣金从个人活期扣款；卖出扣佣金与印花税回到活期。停牌/交易所休市/退市/破产会拒绝成交。</div>';
    } else h += '<div class="gl-blocked">' + (f.status === "bankrupt" ? "已破产清算，禁止交易；历史与档案永久保留。" : "已退市或未上市，禁止交易；历史与档案永久保留。") + '</div>';
    h += '</div></aside></div>';
    return h;
  }

  function chainHtml(G, st) {
    var fs = st.firms || [], links = st.links || [];
    var cross = links.filter(function (l) { return l.cross; }), tech = links.filter(function (l) { return l.tech; });
    var subs = [];
    fs.forEach(function (f) { (f.subs || []).forEach(function (s) { subs.push({ f: f, s: s }); }); });
    var exporters = fs.filter(function (f) { return f.status === "active" && f.exportShare > 0.25; }).sort(function (a, b) { return b.exportShare - a.exportShare; }).slice(0, 10);
    var h = '<div class="gl-sec-h">全球企业生态<span class="gl-note">' + fs.length + ' 家企业（永久保留，含破产/被并购） · ' + links.length + ' 条供应/技术链接 · 跨境 ' + cross.length + ' 条 · 海外子公司 ' + subs.length + ' 家</span></div>';
    h += '<div class="gl-grid2"><div class="gl-card"><div class="gl-c-h"><b>跨境供需与技术合作（实时）</b></div><div class="gl-linklist">';
    links.slice().sort(function (a, b) { return (b.cross ? 1 : 0) - (a.cross ? 1 : 0) || (b.w || 0) - (a.w || 0); }).slice(0, 14).forEach(function (l) {
      var a = firmById(st, l.a), b = firmById(st, l.b); if (!a || !b) return;
      h += '<div class="gl-link"><b>' + esc(a.name) + '</b><span class="gl-pill">' + (l.tech ? "技术" : "供需") + (l.cross ? " · 跨境" : " · 境内") + '</span><b>' + esc(b.name) + '</b><em>' + esc(cidName(a.country)) + ' ↔ ' + esc(cidName(b.country)) + ' · 权重 ' + l.w + ' · 年额 ' + money(l.val) + ' · ' + (a.status === "active" && b.status === "active" ? "传导中" : "受冲击/中断") + '</em></div>';
    });
    if (!links.length) h += '<div class="gl-empty">供应链将在首次年度结算时生成。</div>';
    h += '</div></div>';
    h += '<div class="gl-card"><div class="gl-c-h"><b>出口导向与海外布局</b></div><div class="gl-tbl">';
    exporters.forEach(function (f) { h += '<div class="gl-row" onclick="HX.globe.act(\'open\',\'' + f.id + '\')"><span class="gl-nm">' + esc(f.name) + '<em>' + esc(cidName(f.country)) + ' · ' + esc(f.sector) + '</em></span><span class="gl-px">出口 ' + (f.exportShare * 100).toFixed(0) + '%</span><b>海外子公司 ' + (f.overseas || 0) + '</b></div>'; });
    h += '</div></div></div>';
    /* 永久企业档案：all statuses */
    var byStatus = {}; fs.forEach(function (f) { byStatus[f.status] = (byStatus[f.status] || 0) + 1; });
    h += '<div class="gl-sec-h">企业全生命周期档案<span class="gl-note">' + Object.keys(byStatus).map(function (k) { return (STATUS_N[k] || k) + " " + byStatus[k]; }).join(" · ") + '（死亡企业永不移除）</span></div><div class="gl-lifegrid">';
    fs.slice().sort(function (a, b) { return (b.status === "active" ? 1 : 0) - (a.status === "active" ? 1 : 0) || b.assets - a.assets; }).slice(0, 60).forEach(function (f) {
      h += '<div class="gl-life ' + (f.status !== "active" ? "dead" : "") + '" onclick="HX.globe.act(\'open\',\'' + f.id + '\')"><div class="gl-c-h"><b>' + esc(f.name) + '</b><span class="gl-pill">' + esc(STATUS_N[f.status] || f.status) + '</span></div><div class="gl-kv"><span>' + esc(cidName(f.country)) + ' · ' + esc(f.sector) + '</span><span>' + STAGE_N[f.stage] + '</span></div><div class="gl-kv"><span>成立 ' + f.founded + ' · ' + esc(f.founder) + '</span><span>' + esc(OWN_N[f.ownership] || "") + '</span></div><div class="gl-kv"><span>员工 ' + num(f.employees, 0) + '</span><span>营收 ' + money(f.revenue) + '</span></div><div class="gl-kv"><span>总资产 ' + money(f.assets) + '</span><span>负债 ' + money(f.debt) + '</span></div>' + (f.status !== "active" ? '<div class="gl-dead">' + fin(f.closedYear, 0) + ' 年退出：' + esc(f.delistReason || (STATUS_N[f.status] || "")) + '</div>' : "") + '</div>';
    });
    h += '</div>';
    return h;
  }

  function macroHtml(G, st) {
    var cids = Object.keys(st.macro).filter(function (k) { return k.charAt(0) !== "_"; });
    if (ui.macroCtry && cids.indexOf(ui.macroCtry) < 0) ui.macroCtry = "own";
    var sel = ui.macroCtry && cids.indexOf(ui.macroCtry) >= 0 ? ui.macroCtry : (cids[0] || "own");
    var m = st.macro[sel] || {};
    var fl = st.flows && st.flows.last;
    var h = '<div class="gl-filter"><select class="gl-sel" aria-label="选择宏观分析国家" onchange="HX.globe.act(\'mctry\',this.value)">' + cids.map(function (c) { return '<option value="' + c + '"' + (c === sel ? " selected" : "") + '>' + esc(cidName(c)) + '</option>'; }).join("") + '</select><span class="gl-note">全球利率均值 ' + (st.macro._globalRate != null ? r2(st.macro._globalRate) : "—") + '% · 外资由五类投资者按利差/汇率/风险/盈利/管制/制裁逐国计算</span></div>';
    h += '<div class="gl-grid2"><div class="gl-card"><div class="gl-c-h"><b>' + esc(cidName(sel)) + ' 宏观决定链</b><span class="gl-pill">' + DEV_N[m.dev] + ' · ' + esc(m.credit) + ' 级 · 利差 ' + r2(m.spread) + '%</span></div><div class="gl-kvwrap">';
    [["GDP", money(fin(m.gdp, 0) * 10000)], ["增长率", pct(m.growth, 1)], ["通胀率", r2(m.infl) + "%"], ["政策利率", r2(m.rate) + "%" + (m.rateDelta ? " (" + (m.rateDelta > 0 ? "+" : "") + r2(m.rateDelta) + ")" : "")], ["失业率", r2(m.unemp) + "%"], ["债务率", r2(m.debt) + "%"], ["稳定度", fin(m.stability, 0)], ["信用评级", esc(m.credit) + "（利差 " + r2(m.spread) + "%）"],
      ["汇率", fmtFx(m.fx) + " / 东元"], ["资本管制", esc(m.control)], ["开放度", Math.round(fin(m.open, 0) * 100) + "%"], ["制裁/战争", (m.sanction ? "受制裁" : "否") + " / " + (m.war ? "战争中" : "和平")], ["年度外资净流", (fin(m.flow, 0) >= 0 ? "+" : "") + Math.round(fin(m.flow, 0)) + " 亿"], ["融资条件指数", r2(m.financing || 0)]].forEach(function (x) { h += '<div class="gl-kv2"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; });
    h += '</div></div>';
    h += '<div class="gl-card"><div class="gl-c-h"><b>趋势（近 ' + Math.max(1, (m.growthHist || []).length - 1) + ' 年）</b></div>' +
      '<div class="gl-chartrow"><span>增长</span>' + sparkSvg(m.growthHist || [], 260, 44, "#B8860B") + '</div>' +
      '<div class="gl-chartrow"><span>通胀</span>' + sparkSvg(m.inflHist || [], 260, 44, "#B03A2E") + '</div>' +
      '<div class="gl-chartrow"><span>政策利率</span>' + sparkSvg(m.rateHist || [], 260, 44, "#2E5F8A") + '</div>' +
      '<div class="gl-chartrow"><span>汇率（越低越弱）</span>' + sparkSvg(m.fxHist || [], 260, 44, "#6B3F82") + '</div>' +
      '<div class="gl-chartrow"><span>年度外资流</span>' + barsSvg((m.flowHist || []).slice(-16), 260, 54) + '</div>' +
      '<div class="gl-note">因果链：利率随通胀/风险反应 → 利差与汇率预期驱动外资流 → 汇率反馈出口与企业盈利 → 外资流与盈利/估值驱动股指与企业融资成本。</div></div></div>';
    h += '<div class="gl-sec-h">国际投资者类型与流向<span class="gl-note">五类风险偏好不同的投资者，各自按不同权重对每个国家打分</span></div><div class="gl-invgrid">';
    INV.forEach(function (iv) {
      var amt = fl && fl.byType ? fin(fl.byType[iv.id], 0) : 0;
      h += '<div class="gl-card"><div class="gl-c-h"><b>' + esc(iv.n) + '</b><span class="gl-pill">风险偏好 ' + Math.round(iv.risk * 100) + '</span></div><div class="gl-kv"><span>可配资本 ' + money(iv.cap * 100000000) + '</span><span>本年配置 <b class="' + (amt >= 0 ? "up" : "dn") + '">' + (amt >= 0 ? "+" : "") + Math.round(amt) + ' 亿</b></span></div>' +
        '<div class="gl-ws">' + Object.keys(iv.w).map(function (k) { return '<span>' + ({ rate: "利差", value: "估值", growth: "增长", fx: "汇率", stability: "稳定", risk: "风险", momentum: "动量" })[k] + ' ' + Math.round(iv.w[k] * 100) + '%</span>'; }).join("") + '</div></div>';
    });
    h += '</div>';
    h += '<div class="gl-sec-h">全球宏观对照<span class="gl-note">点击某行切换上方分析国家</span></div><div class="gl-card"><div class="gl-mtbl-wrap"><div class="gl-tbl gl-mtbl"><div class="gl-mrow gl-mhead"><span>国家</span><span>增长</span><span>通胀</span><span>利率</span><span>失业</span><span>评级</span><span>汇率</span><span>外资流</span><span>管制</span></div>';
    cids.forEach(function (c) {
      var x = st.macro[c];
      h += '<div class="gl-row gl-mrow' + (c === sel ? " sel" : "") + '" onclick="HX.globe.act(\'mctry\',\'' + c + '\')"><span class="gl-nm">' + esc(cidName(c)) + '</span><span class="' + (x.growth >= 0 ? "up" : "dn") + '">' + pct(x.growth, 1) + '</span><span>' + r1(x.infl) + '%</span><span>' + r2(x.rate) + '%</span><span>' + r1(x.unemp) + '%</span><span>' + esc(x.credit) + '</span><span>' + fmtFx(x.fx) + '</span><span class="' + (fin(x.flow, 0) >= 0 ? "up" : "dn") + '">' + Math.round(fin(x.flow, 0)) + '</span><span>' + esc(x.control) + '</span></div>';
    });
    return h + '</div></div></div>';
  }

  function historyHtml(G, st) {
    var cids = Object.keys(st.base);
    var sel = ui.histCtry && st.base[ui.histCtry] ? ui.histCtry : "own";
    var b = st.base[sel], m = st.macro[sel] || {};
    var h = '<div class="gl-filter"><select class="gl-sel" aria-label="选择历史基线国家" onchange="HX.globe.act(\'hctry\',this.value)">' + cids.map(function (c) { return '<option value="' + c + '"' + (c === sel ? " selected" : "") + '>' + esc(st.base[c].name) + '</option>'; }).join("") + '</select><span class="gl-note">' + (sel === "own" ? "东澜国 1940—1999 年历史与国史模拟同源，由 HX.worldArc 提供" : "1950—1999 各国历史由 HX.worldArc 生成并复用") + '；历史遗产直接进入当代宏观与估值</span></div>';
    if (!b) return h + '<div class="gl-empty">没有历史基线。</div>';
    var isHs = b.histSrc === "histsim";
    var spanTxt = isHs ? "1940—2000" : "1950—2000";
    h += '<div class="gl-card"><div class="gl-c-h"><b>' + esc(b.name) + ' · ' + spanTxt + ' 历史基线</b><span class="gl-pill">' + esc(b.basisLabel) + '</span></div>';
    h += '<div class="gl-basebars"><div class="gl-bb"><span>1950</span><b>' + money(b.gdp1950 * 10000) + '</b></div><div class="gl-bb"><span>1975</span><b>' + money(b.gdp1975 * 10000) + '</b></div><div class="gl-bb"><span>1995</span><b>' + money(b.gdp1995 * 10000) + '</b></div><div class="gl-bb"><span>2000</span><b>' + money(b.gdp2000 * 10000) + '</b></div></div>';
    h += '<div class="gl-note">' + (isHs ? '基线口径：自洽架空基线（非现实映射）—— 东澜国 1940—1999 年事件与年度账本同源；1950/1975/1995/2000 为同一历史基线节点，不冒充真实统计。' : '基线口径：自洽架空基线（非现实映射）—— 生成器明确标注 basis，数值与本世界 34 国入口及 1950/1975/1995 基线一致，不冒充真实统计。') + '</div></div>';
    /* 历史遗产到当下 */
    var he = b.histEffect || {};
    h += '<div class="gl-grid2"><div class="gl-card"><div class="gl-c-h"><b>历史遗产 → 当代经济参数</b></div><div class="gl-kvwrap">';
    [["风险溢价", "+" + r2(he.riskPrem) + " → 利率 +" + r2((he.riskPrem || 0) * 0.7) + "%、外资风险扣分 +" + r2((he.riskPrem || 0) * 1.2)], ["开放传统", "+" + r2(he.openness) + " → 开放度 " + Math.round(fin(m.open, 0) * 100) + "%"], ["贸易增益", "+" + r2(he.tradeBoost) + " → 出口企业营收/出口占比"], ["金融成熟度", "+" + r2(he.maturity) + " → 交易所层级/监管评分"], ["商品贝塔", "+" + r2(he.commodityBeta) + " → 油价传导至增长与行业"], ["稳定遗产", (he.stabilityLegacy >= 0 ? "+" : "") + he.stabilityLegacy + " → 稳定度 " + fin(m.stability, 0)]].forEach(function (x) { h += '<div class="gl-kv2"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; });
    h += '</div><div class="gl-tags">' + (he.tags || []).map(function (t) { return '<span class="gl-tag">' + esc(t) + '</span>'; }).join("") + '</div></div>';
    h += '<div class="gl-card"><div class="gl-c-h"><b>历史企业 → 全球企业永久档案</b></div><div class="gl-tbl">';
    (b.enterprises || []).forEach(function (e) { h += '<div class="gl-row"><span class="gl-nm">' + esc(e.name) + '<em>' + fmtYear(e.founded) + ' 年 · ' + esc(e.industry) + '</em></span><span class="gl-pill">' + esc(e.status) + '</span><span>' + (e.listed ? "曾上市" : "未上市") + '</span></div>'; });
    h += '</div><div class="gl-note">以上为历史档案条目；活体企业池另保有从 1950 年代延续至今的存续企业与全部退出企业。</div></div></div>';
    /* 历史事件年表 */
    h += '<div class="gl-sec-h">历史事件与遗产</div><div class="gl-timeline">';
    (b.eras || []).forEach(function (e) { h += '<div class="gl-tli"><span class="gl-ty">' + e.y + '</span><div><b>' + esc(e.type || "") + ' · ' + esc(e.title || "") + '</b><p>' + esc(e.detail || "") + '</p>' + (e.legacy ? '<em>遗产：' + esc(e.legacy) + '</em>' : "") + '</div></div>'; });
    if (!(b.eras || []).length) h += '<div class="gl-empty">该国有历史档案但无大事条目。</div>';
    h += '</div>';
    return h;
  }
  function fmtYear(y) { return fin(y, 0) ? String(Math.round(fin(y, 0))) : "—"; }

  function newsHtml(G, st) {
    var evs = (st.events || []).slice(0, 80);
    var sel = null; for (var i = 0; i < evs.length; i++) if (evs[i].id === ui.newsId) sel = evs[i];
    if (!sel && evs.length) sel = evs[0];
    var items = [];
    try { if (G && G.news && G.news.items) items = G.news.items.filter(function (x) { return x && (String(x.eventKey || "").indexOf("glb:") === 0); }).slice(0, 30); } catch (e) { }
    var h = '<div class="gl-sec-h">全球经济金融新闻<span class="gl-note">自动生成并进入新闻中心档案；共 ' + items.length + ' 条已归档 · 页面可钻取成因与影响</span></div><div class="gl-grid2"><div class="gl-card"><div class="gl-c-h"><b>事件快讯</b></div><div class="gl-news">';
    if (!evs.length) h += '<div class="gl-empty">尚无事件。推进月份或查看市场首页的自动快讯。</div>';
    evs.forEach(function (e) {
      h += '<div class="gl-newsi' + (sel && sel.id === e.id ? " sel" : "") + '" onclick="HX.globe.act(\'news\',\'' + esc(e.id) + '\')"><span class="gl-nt">' + esc(typeName(e.type)) + '</span><div><b>' + esc(e.title) + '</b><p>' + esc(e.detail) + '</p><span class="gl-nd">' + dateTxt(e.abs) + ' · ' + esc(cidName(e.country)) + '</span></div></div>';
    });
    h += '</div></div><div class="gl-card"><div class="gl-c-h"><b>钻取详情</b></div>';
    if (sel) {
      var co = metaOf(sel.country), m = st.macro[sel.country];
      h += '<div class="gl-drill"><span class="gl-nt">' + esc(typeName(sel.type)) + '</span><h3>' + esc(sel.title) + '</h3><div class="gl-nd">' + dateTxt(sel.abs) + ' · ' + esc(co.name || sel.country) + '</div><p>' + esc(sel.detail) + '</p>' +
        '<div class="gl-kvwrap"><div class="gl-kv2"><span>成因</span><b>' + esc(sel.cause || "—") + '</b></div><div class="gl-kv2"><span>影响</span><b>' + esc(sel.effect || "—") + '</b></div>' + (m ? '<div class="gl-kv2"><span>当时宏观</span><b>增长 ' + pct(m.growth, 1) + ' · 通胀 ' + r1(m.infl) + '% · 利率 ' + r2(m.rate) + '% · 评级 ' + esc(m.credit) + '</b></div><div class="gl-kv2"><span>随后市场</span><b>股指 ' + (exByCountry(st, sel.country) ? num(exByCountry(st, sel.country).index, 1) : "—") + ' · 外资 ' + Math.round(fin(m.flow, 0)) + ' 亿</b></div>' : "") + '</div>' +
        (sel.firmName ? '<button class="gl-btn" onclick="HX.globe.act(\'open\',\'' + esc(sel.firm) + '\')">查看关联企业 ' + esc(sel.firmName) + '</button>' : "") + '</div>';
    } else h += '<div class="gl-empty">点击左侧事件查看详情。</div>';
    h += '<div class="gl-sec-h">新闻中心档案（eventKey 以 glb: 开头）</div><div class="gl-news">';
    items.forEach(function (it) { h += '<div class="gl-newsi"><span class="gl-nt">' + esc((HX.news && HX.news.CAT_NAME && HX.news.CAT_NAME[it.cat]) || it.cat || "经济") + '</span><div><b>' + esc(it.title) + '</b><p>' + esc(it.sub || "") + '</p><span class="gl-nd">' + esc(it.eventKey) + '</span></div></div>'; });
    if (!items.length) h += '<div class="gl-empty">本局尚无全球经济新闻入档；年度事件发生时会自动写入。</div>';
    h += '</div></div></div>';
    return h;
  }

  function cssText() {
    return [
      '.gl-wrap{max-width:1180px;margin:0 auto;padding:0 16px 46px;color:var(--ink,#21262C)}',
      '.gl-head{position:sticky;top:0;z-index:9;display:flex;flex-direction:column;align-items:stretch;gap:9px;margin:0 -16px 14px;padding:11px 16px 10px;background:rgba(244,240,230,.96);backdrop-filter:blur(6px);border-bottom:1px solid var(--line-2,#CFC5AC)}',
      '.gl-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0}',
      '.gl-title > span:not(.gl-sub){font-family:var(--serif,"Noto Serif SC",serif);font-size:19px;font-weight:700;color:var(--navy,#27384B);letter-spacing:1.2px}',
      '.gl-sub{font-size:11.5px;color:var(--ink-2,#545B63);font-weight:400;white-space:nowrap}',
      '.gl-back{padding:5px 11px;border-radius:8px;border:1px solid var(--line-2,#CFC5AC);background:var(--paper-2,#FCFAF3);color:var(--navy,#27384B);cursor:pointer;font-size:12px;font-family:inherit;line-height:1.5}',
      '.gl-back:hover{background:var(--paper-3,#EFE9DA);border-color:var(--navy,#27384B)}',
      '.gl-tabs{display:flex;gap:4px;flex-wrap:wrap}',
      '.gl-tab{padding:5px 12px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--ink-2,#545B63);font-size:12.5px;cursor:pointer;font-family:inherit;line-height:1.5;transition:background-color .16s,color .16s,border-color .16s}',
      '.gl-tab:hover{background:var(--paper-3,#EFE9DA);color:var(--navy,#27384B)}',
      '.gl-tab.on{background:var(--navy,#27384B);color:#F6F1E4;border-color:var(--navy,#27384B);font-weight:600}',
      '.gl-msg{padding:8px 12px;border-radius:9px;background:var(--seal-soft,#F3E2DF);border:1px solid #E6C3BD;color:#7E2A21;font-size:12px;margin-bottom:10px;line-height:1.5}',
      '.gl-msg.up{color:#7E2A21}.gl-msg.dn{background:var(--pine-soft,#E2ECE7);border-color:#BFD8CE;color:#245240}',
      '.gl-card{padding:14px 16px;border-radius:12px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);margin:0;min-width:0}',
      '.gl-c-h{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap}',
      '.gl-c-h b{font-family:var(--serif,"Noto Serif SC",serif);font-size:13.5px;color:var(--navy,#27384B);letter-spacing:.4px}',
      '.gl-sec-h{font-family:var(--serif,"Noto Serif SC",serif);font-size:16px;font-weight:700;color:var(--navy,#27384B);letter-spacing:.8px;margin:20px 0 10px;display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;padding-left:10px;border-left:3px solid var(--seal,#B03A2E)}',
      '.gl-note{font-family:var(--sans,sans-serif);font-size:11.5px;font-weight:400;color:var(--ink-2,#545B63);letter-spacing:0;line-height:1.5}',
      '.gl-mini{font-size:11px;color:var(--ink-2,#545B63);line-height:1.5}',
      '.gl-pulse{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:2px 0 6px}',
      '.gl-pulse-i{padding:11px 13px;border-radius:12px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);display:flex;flex-direction:column;gap:1px;min-width:0}',
      '.gl-pulse-i b{font-size:21px;line-height:1.25;font-weight:700;color:var(--navy,#27384B);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}',
      '.gl-pulse-i b.up{color:#B03A2E}.gl-pulse-i b.dn{color:#2F6B52}',
      '.gl-pulse-i span{font-size:11px;color:var(--ink-2,#545B63)}',
      '.gl-idxgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
      '.gl-idx{padding:12px 14px;border-radius:12px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s;min-width:0}',
      '.gl-idx:hover{border-color:var(--line-2,#CFC5AC);box-shadow:var(--shadow);transform:translateY(-1px)}',
      '.gl-idx-t{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-2,#545B63)}',
      '.gl-idx-t b{font-weight:600;color:var(--navy,#27384B)}',
      '.gl-idx-v{font-size:20px;font-weight:700;color:var(--navy,#27384B);margin:5px 0 4px;font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}',
      '.gl-idx-v .up,.gl-idx-v .dn{font-size:12.5px;font-weight:600}',
      '.gl-idx .gl-spark{height:42px;margin:2px 0 6px}',
      '.gl-idx-m{font-size:11px;color:var(--ink-2,#545B63);line-height:1.45;font-variant-numeric:tabular-nums}',
      '.gl-pill{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;background:var(--gold-soft,#F1E8D2);color:#73500F;font-size:10.5px;line-height:1.55;white-space:nowrap;font-weight:500}',
      '.gl-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}',
      '.gl-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}',
      '.gl-tbl{display:flex;flex-direction:column;gap:2px}',
      '.gl-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;cursor:pointer;font-size:12.5px;min-height:30px;min-width:0}',
      '.gl-row:hover{background:var(--paper-3,#EFE9DA)}',
      '.gl-row.sel{background:var(--gold-soft,#F1E8D2)}',
      '.gl-rk{flex:none;width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;color:var(--ink-2,#545B63);background:var(--paper-3,#EFE9DA);font-variant-numeric:tabular-nums}',
      '.gl-tbl > .gl-row:first-child .gl-rk{background:var(--navy,#27384B);color:#F6F1E4}',
      '.gl-nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink,#21262C)}',
      '.gl-nm em{font-style:normal;color:var(--ink-2,#545B63);margin-left:6px;font-size:10.5px}',
      '.gl-px{font-variant-numeric:tabular-nums;color:var(--ink-2,#545B63);flex:none}',
      '.up{color:#B03A2E}.dn{color:#2F6B52}',
      '.gl-secgrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}',
      '.gl-sector{padding:10px 12px;border-radius:10px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);cursor:pointer;display:flex;flex-direction:column;gap:5px;font-size:12.5px;transition:border-color .15s,box-shadow .15s;min-width:0}',
      '.gl-sector:hover{border-color:var(--line-2,#CFC5AC);box-shadow:var(--shadow-sm)}',
      '.gl-sector > span{display:flex;justify-content:space-between;align-items:baseline;gap:6px;color:var(--ink,#21262C);font-weight:600}',
      '.gl-sector em{font-style:normal;color:var(--ink-2,#545B63);font-weight:400;font-size:10.5px}',
      '.gl-sector b{font-size:14px;font-variant-numeric:tabular-nums}',
      '.gl-bar{height:4px;border-radius:99px;background:var(--paper-3,#EFE9DA);overflow:hidden}',
      '.gl-bar i{display:block;height:100%;border-radius:99px}',
      '.bg-up{background:#B03A2E}.bg-dn{background:#2F6B52}',
      '.gl-news{display:flex;flex-direction:column;gap:8px;max-height:560px;overflow:auto;padding-right:2px}',
      '.gl-newsi{display:flex;gap:9px;padding:9px 10px;border-radius:10px;background:var(--paper,#F4F0E6);border:1px solid var(--line,#DED6C2);cursor:pointer;transition:border-color .15s,background .15s}',
      '.gl-newsi:hover{background:var(--paper-2,#FCFAF3);border-color:var(--line-2,#CFC5AC)}',
      '.gl-newsi.sel{border-color:var(--seal,#B03A2E);background:var(--seal-soft,#F3E2DF)}',
      '.gl-newsi > div{min-width:0}',
      '.gl-newsi b{font-size:12.5px;color:var(--navy,#27384B);font-weight:600;line-height:1.45}',
      '.gl-newsi p{margin:3px 0;font-size:11.5px;color:var(--ink-2,#545B63);line-height:1.5}',
      '.gl-nt{flex:none;height:19px;padding:0 7px;border-radius:5px;background:var(--navy-soft,#E4E9EE);color:var(--navy,#27384B);font-size:10px;font-weight:600;line-height:19px;white-space:nowrap}',
      '.gl-nd{font-size:10.5px;color:var(--ink-2,#545B63)}',
      '.gl-exgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
      '.gl-ex{padding:13px 15px;border-radius:12px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);transition:border-color .15s,box-shadow .15s;min-width:0}',
      '.gl-ex:hover{border-color:var(--line-2,#CFC5AC);box-shadow:var(--shadow)}',
      '.gl-ex .gl-c-h b{font-size:14.5px}',
      '.gl-ex .gl-kv{gap:4px 14px;font-size:12px;color:var(--ink-2,#545B63);margin:3px 0}',
      '.gl-ex .gl-kv b{color:var(--ink,#21262C)}',
      '.gl-ex .gl-spark{height:44px;margin:6px 0}',
      '.gl-ex .gl-btn{margin-top:8px}',
      '.gl-kv{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:11.5px;color:var(--ink-2,#545B63);margin:2px 0;align-items:baseline}',
      '.gl-kv b{color:var(--ink,#21262C)}',
      '.gl-filter{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:2px 0 10px;padding:10px 12px;border-radius:11px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2)}',
      '.gl-inp,.gl-sel{padding:6px 9px;border-radius:8px;border:1px solid var(--line-2,#CFC5AC);background:#FFFDF8;color:var(--ink,#21262C);font-size:12.5px;font-family:inherit;height:31px;box-sizing:border-box}',
      '.gl-inp{width:180px}',
      '.gl-inp:focus,.gl-sel:focus{outline:2px solid var(--navy,#27384B);outline-offset:1px}',
      '.gl-btn{padding:6px 12px;border-radius:8px;border:1px solid var(--line-2,#CFC5AC);background:var(--paper-2,#FCFAF3);color:var(--navy,#27384B);cursor:pointer;font-size:12.5px;font-family:inherit;line-height:1.5;min-height:31px}',
      '.gl-btn:hover{background:var(--paper-3,#EFE9DA)}',
      '.gl-btn.buy{background:var(--seal,#B03A2E);border-color:var(--seal,#B03A2E);color:#fff}',
      '.gl-btn.buy:hover{background:#9A3227}',
      '.gl-btn.sell{background:#2F6B52;border-color:#2F6B52;color:#fff}',
      '.gl-btn.sell:hover{background:#275A45}',
      '.gl-count{font-size:11.5px;color:var(--ink-2,#545B63);margin:0 0 10px}',
      '.gl-firmgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}',
      '.gl-firm{padding:11px 12px;border-radius:11px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s;min-width:0}',
      '.gl-firm:hover{border-color:var(--line-2,#CFC5AC);box-shadow:var(--shadow);transform:translateY(-1px)}',
      '.gl-firm .gl-c-h{gap:6px;margin-bottom:6px;flex-wrap:nowrap}',
      '.gl-firm .gl-c-h b{font-family:var(--sans,sans-serif);font-size:12.5px;font-weight:600;color:var(--navy,#27384B);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;letter-spacing:0}',
      '.gl-code{font-size:10px;color:var(--ink-2,#545B63);white-space:nowrap}',
      '.gl-firm .gl-kv{gap:3px 8px;font-size:11px;color:var(--ink-2,#545B63);margin:3px 0;align-items:center}',
      '.gl-firm-px{display:flex;gap:8px;align-items:baseline;margin:4px 0 2px}',
      '.gl-firm-px .gl-px{font-size:17px;font-weight:700;color:var(--navy,#27384B)}',
      '.gl-firm-px span{font-size:12px;font-weight:600}',
      '.gl-dhead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}',
      '.gl-dtitle{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
      '.gl-dtitle b{font-family:var(--serif,"Noto Serif SC",serif);font-size:17px;color:var(--navy,#27384B);letter-spacing:.5px}',
      '.gl-dquote{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:14px 16px;border-radius:12px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);margin-bottom:10px}',
      '.gl-dquote > div:first-child{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}',
      '.gl-big{font-size:30px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--navy,#27384B)}',
      '.gl-big.up{color:#B03A2E}.gl-big.dn{color:#2F6B52}',
      '.gl-dquote > div:first-child > span{font-size:13px;font-weight:600}',
      '.gl-dquote em{font-style:normal;font-size:11px;color:var(--ink-2,#545B63);margin-left:2px}',
      '.gl-dmeta{font-size:11.5px;color:var(--ink-2,#545B63);line-height:1.6;text-align:right;max-width:60%}',
      '.gl-stagebar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 12px;font-size:12px;color:var(--ink-2,#545B63)}',
      '.gl-stagebar i{font-style:normal;color:var(--ink-2,#545B63);font-size:10px}',
      '.gl-stage{padding:3px 10px;border-radius:999px;border:1px solid var(--line-2,#CFC5AC);background:var(--paper-2,#FCFAF3);color:var(--ink-2,#545B63)}',
      '.gl-stage.on{background:var(--navy,#27384B);color:#F6F1E4;border-color:var(--navy,#27384B);font-weight:600}',
      '.gl-dlayout{display:grid;grid-template-columns:minmax(0,1fr) 292px;gap:14px;align-items:start}',
      '.gl-dmain{min-width:0}',
      '.gl-dside{position:sticky;top:100px;display:flex;flex-direction:column;gap:10px;min-width:0}',
      '.gl-chartcard{margin:0 0 2px}',
      '.gl-chartctl{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 9px}',
      '.gl-tf,.gl-z{padding:5px 11px;border-radius:8px;border:1px solid var(--line-2,#CFC5AC);background:var(--paper-2,#FCFAF3);color:var(--ink-2,#545B63);cursor:pointer;font-size:12px;font-family:inherit;line-height:1.5}',
      '.gl-tf:hover,.gl-z:hover{background:var(--paper-3,#EFE9DA);color:var(--navy,#27384B)}',
      '.gl-tf.on,.gl-z.on{background:var(--navy,#27384B);color:#F6F1E4;border-color:var(--navy,#27384B);font-weight:600}',
      '.gl-zoom{margin-left:auto;display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12px;color:var(--ink-2,#545B63)}',
      '.gl-kline{width:100%;background:var(--paper,#F4F0E6);border:1px solid var(--line,#DED6C2);border-radius:10px;display:block}',
      '.gl-ax{font-size:10px;fill:#545B63;font-family:monospace}',
      '.gl-chartleg{display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:11px;margin-top:6px;color:var(--ink-2,#545B63)}',
      '.gl-chartleg .lk{padding:1px 6px;border-radius:4px;font-size:10px}',
      '.gl-chartleg .lk.up{background:#B03A2E;color:#fff}',
      '.gl-chartleg .lk.dn{background:#2F6B52;color:#fff}',
      '.gl-ohlc{font-size:11.5px;color:var(--ink-2,#545B63);margin:6px 0 0;line-height:1.5}',
      '.gl-indgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 12px}',
      '.gl-ind{padding:8px 10px;border-radius:9px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2)}',
      '.gl-ind span{display:block;font-size:10.5px;color:var(--ink-2,#545B63);margin-bottom:1px}',
      '.gl-ind b{font-size:13px;color:var(--navy,#27384B);font-variant-numeric:tabular-nums}',
      '.gl-kvwrap{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
      '.gl-kv2{display:flex;flex-direction:column;gap:2px;padding:7px 9px;border-radius:8px;background:var(--paper,#F4F0E6);border:1px solid var(--line,#DED6C2);min-width:0}',
      '.gl-kv2 span{font-size:10.5px;color:var(--ink-2,#545B63)}',
      '.gl-kv2 b{font-size:12px;color:var(--ink,#21262C);line-height:1.45;word-break:break-word}',
      '.gl-dmain > .gl-card{margin-bottom:12px}',
      '.gl-trade{padding:14px 16px;border-radius:12px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);margin:0}',
      '.gl-trade .gl-c-h b{font-size:13.5px}',
      '.gl-trow{display:flex;gap:7px;align-items:center;flex-wrap:nowrap;margin:8px 0}',
      '.gl-tlab{flex:none;font-size:11.5px;color:var(--ink-2,#545B63);width:54px}',
      '.gl-trow .gl-inp{flex:1;min-width:0;width:auto}',
      '.gl-trow .gl-btn{flex:none;min-height:32px}',
      '.gl-own{font-size:12px;color:var(--ink,#21262C);font-weight:600;padding:6px 9px;border-radius:8px;background:var(--paper,#F4F0E6);border:1px solid var(--line,#DED6C2);margin:4px 0}',
      '.gl-tnote{font-size:11px;color:var(--ink-2,#545B63);margin-top:6px;line-height:1.55}',
      '.gl-blocked{font-size:12px;color:#7E2A21;background:var(--seal-soft,#F3E2DF);border:1px solid #E6C3BD;border-radius:8px;padding:8px 10px;margin-top:6px;line-height:1.5}',
      '.gl-evtlist,.gl-linklist{display:flex;flex-direction:column;gap:7px}',
      '.gl-evte,.gl-link{display:flex;gap:9px;padding:9px 10px;border-radius:9px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);font-size:12px;align-items:flex-start;min-width:0}',
      '.gl-evte > div{min-width:0}',
      '.gl-evte b{font-size:12.5px;color:var(--navy,#27384B);font-weight:600}',
      '.gl-evte em{font-style:normal;color:var(--ink-2,#545B63);font-size:10.5px;margin-left:4px}',
      '.gl-evte p{margin:3px 0;font-size:11.5px;color:var(--ink-2,#545B63);line-height:1.5}',
      '.gl-cause{font-size:10.5px;color:var(--ink-2,#545B63);line-height:1.5}',
      '.gl-link{align-items:center;flex-wrap:wrap;cursor:pointer}',
      '.gl-link:hover{border-color:var(--line-2,#CFC5AC);background:var(--paper,#F4F0E6)}',
      '.gl-link b{color:var(--navy,#27384B);font-weight:600}',
      '.gl-link em{font-style:normal;font-size:10.5px;color:var(--ink-2,#545B63);flex-basis:100%}',
      '.gl-life{padding:11px 12px;border-radius:11px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);box-shadow:var(--shadow-sm);cursor:pointer;min-width:0;transition:border-color .15s,box-shadow .15s}',
      '.gl-life:hover{border-color:var(--line-2,#CFC5AC);box-shadow:var(--shadow)}',
      '.gl-life.dead{background:var(--paper-3,#EFE9DA);border-style:dashed;border-color:#C9B9A6;box-shadow:none}',
      '.gl-life.dead .gl-c-h b{color:var(--ink-2,#545B63)}',
      '.gl-lifegrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
      '.gl-dead{font-size:10.5px;color:#8A2A20;margin-top:5px;line-height:1.5}',
      '.gl-spark{width:100%;height:44px;display:block}',
      '.gl-nospark{font-size:10.5px;color:var(--ink-2,#545B63)}',
      '.gl-fin{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '.gl-fin-l{display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:var(--ink-2,#545B63)}',
      '.gl-fin-l.wide{grid-column:1/-1}',
      '.gl-fin-l em{font-style:normal;color:var(--ink-2,#545B63);font-size:10.5px}',
      '.gl-yearbars{display:flex;gap:5px;align-items:flex-end;height:96px;padding-top:4px}',
      '.gl-ybar{flex:1;position:relative;height:100%;display:flex;flex-direction:column;justify-content:space-between;align-items:center;font-size:9px;color:var(--ink-2,#545B63)}',
      '.gl-ybar i{position:absolute;width:8px;left:50%;margin-left:-4px;background:linear-gradient(#B03A2E,#2F6B52);border-radius:2px;opacity:.85}',
      '.gl-ybar b{position:relative;z-index:1;font-size:9px;color:var(--ink,#21262C)}',
      '.gl-ybar em{font-style:normal;color:var(--ink-2,#545B63);font-size:9px}',
      '.gl-invgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
      '.gl-ws{display:flex;flex-wrap:wrap;gap:4px;font-size:10.5px;color:var(--ink-2,#545B63);margin-top:6px}',
      '.gl-ws span{padding:2px 6px;border-radius:5px;background:var(--paper-3,#EFE9DA);color:var(--ink-2,#545B63)}',
      '.gl-chartrow{display:flex;align-items:center;gap:10px;font-size:11.5px;margin:5px 0;color:var(--ink-2,#545B63)}',
      '.gl-chartrow span{flex:none;width:104px}',
      '.gl-chartrow .gl-spark{height:40px}',
      '.gl-basebars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}',
      '.gl-bb{padding:9px 10px;border-radius:9px;background:var(--paper,#F4F0E6);border:1px solid var(--line,#DED6C2);display:flex;flex-direction:column;gap:2px;font-size:10.5px;color:var(--ink-2,#545B63)}',
      '.gl-bb b{font-size:13px;color:var(--navy,#27384B);font-variant-numeric:tabular-nums}',
      '.gl-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}',
      '.gl-tag{padding:2px 8px;border-radius:999px;background:var(--gold-soft,#F1E8D2);color:#73500F;font-size:10.5px}',
      '.gl-timeline{display:flex;flex-direction:column;gap:8px}',
      '.gl-tli{display:flex;gap:10px;padding:10px 12px;border-radius:10px;background:var(--paper-2,#FCFAF3);border:1px solid var(--line,#DED6C2);font-size:12px;min-width:0}',
      '.gl-tli > div{min-width:0}',
      '.gl-ty{flex:none;width:44px;font-weight:700;color:var(--navy,#27384B);font-variant-numeric:tabular-nums}',
      '.gl-tli b{color:var(--navy,#27384B)}',
      '.gl-tli p{margin:3px 0;font-size:11.5px;color:var(--ink-2,#545B63);line-height:1.5}',
      '.gl-tli em{font-style:normal;font-size:10.5px;color:var(--ink-2,#545B63)}',
      '.gl-drill h3{margin:6px 0;font-size:16px;font-family:var(--serif,"Noto Serif SC",serif);color:var(--navy,#27384B)}',
      '.gl-drill p{font-size:12.5px;line-height:1.65;color:var(--ink,#21262C)}',
      '.gl-drill .gl-nd{margin:2px 0 6px}',
      '.gl-drill .gl-btn{margin-top:8px}',
      '.gl-empty{padding:14px;border-radius:10px;background:var(--paper-2,#FCFAF3);border:1px dashed var(--line-2,#CFC5AC);font-size:12px;color:var(--ink-2,#545B63);line-height:1.6}',
      '.gl-mrow{display:grid;grid-template-columns:1.5fr .75fr .75fr .7fr .7fr .55fr .8fr .85fr .85fr;gap:6px;align-items:center}',
      '.gl-mtbl-wrap{overflow-x:auto;margin:0 -2px;padding:0 2px}',
      '.gl-mtbl{min-width:720px;display:flex;flex-direction:column;gap:2px}',
      '.gl-mhead{font-size:10.5px;color:var(--ink-2,#545B63);padding:5px 8px;border-bottom:1px solid var(--line,#DED6C2);cursor:default}',
      '.gl-mhead span{white-space:nowrap}',
      '.gl-mhead span:not(:first-child){text-align:right}',
      '.gl-mrow.gl-row{display:grid;min-height:30px;padding:6px 8px;font-size:12px}',
      '.gl-mrow.gl-row > span{white-space:nowrap;font-variant-numeric:tabular-nums;text-align:right}',
      '.gl-mrow.gl-row > span.gl-nm{text-align:left;overflow:visible}',
      '@media(max-width:900px){.gl-idxgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.gl-secgrid{grid-template-columns:repeat(3,minmax(0,1fr))}.gl-grid3{grid-template-columns:minmax(0,1fr)}.gl-firmgrid{grid-template-columns:repeat(3,minmax(0,1fr))}.gl-dlayout{grid-template-columns:minmax(0,1fr) 260px}.gl-invgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@media(max-width:760px){.gl-wrap{padding:0 11px 40px}.gl-head{flex-direction:column;align-items:flex-start;margin:0 -11px 12px;padding:9px 11px 8px;gap:7px}.gl-title > span:not(.gl-sub){font-size:17px}.gl-tab{padding:5px 10px;font-size:12px}.gl-sec-h{flex-direction:column;align-items:flex-start;gap:2px;font-size:15px;margin:16px 0 8px}.gl-pulse{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.gl-pulse-i{padding:9px 10px}.gl-pulse-i b{font-size:15px}.gl-idxgrid,.gl-grid2,.gl-grid3,.gl-exgrid,.gl-firmgrid,.gl-lifegrid,.gl-invgrid,.gl-dlayout{grid-template-columns:minmax(0,1fr)}.gl-secgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.gl-indgrid,.gl-basebars,.gl-kvwrap{grid-template-columns:repeat(2,minmax(0,1fr))}.gl-dside{position:static}.gl-dquote{flex-direction:column;align-items:flex-start}.gl-dmeta{text-align:left;max-width:none}.gl-trade .gl-trow{flex-wrap:wrap}.gl-mtbl{min-width:700px}.gl-mrow{grid-template-columns:1.35fr .7fr .7fr .65fr .65fr .5fr .75fr .8fr .8fr;font-size:10.5px}.gl-chartrow{flex-direction:column;align-items:stretch;gap:2px}.gl-chartrow span{width:auto}.gl-kline{min-height:220px}.gl-row{min-height:30px;padding:6px 6px}.gl-filter{padding:8px 9px;gap:6px}.gl-inp{width:100%}.gl-fin{grid-template-columns:1fr}.gl-zoom{margin-left:0}}'
    ].join("");
  }

  function installCss() {
    try {
      if (document.getElementById("hx-globe-css")) return;
      var s = document.createElement("style"); s.id = "hx-globe-css"; s.textContent = cssText(); document.head.appendChild(s);
    } catch (e) { }
  }
  function bodyHtml(G, st) {
    var body = "";
    try {
      if (ui.tab === "exchanges") body = exchangesHtml(G, st);
      else if (ui.tab === "firms") body = firmsHtml(G, st);
      else if (ui.tab === "detail") body = detailHtml(G, st);
      else if (ui.tab === "chain") body = chainHtml(G, st);
      else if (ui.tab === "macro") body = macroHtml(G, st);
      else if (ui.tab === "history") body = historyHtml(G, st);
      else if (ui.tab === "news") body = newsHtml(G, st);
      else body = homeHtml(G, st);
    } catch (e) { body = '<div class="gl-empty">页面渲染出错：' + esc(e && (e.stack || e.message) || e) + '</div>'; }
    return body;
  }
  function screenHtml() {
    var G = root.G; if (!G) return "";
    installCss();
    var st = ensure(G);
    try { tick(G); } catch (e) { }
    if (!ui.tab) ui.tab = "home";
    if (ui.tab === "exchanges") ui.lastTab = "exchanges";
    if (ui.tab === "firms") ui.lastTab = "firms";
    return '<div class="screen scr-globe" data-screen="globe"><div class="gl-wrap">' + topbar(G, st) + '<div class="gl-body-slot">' + bodyHtml(G, st) + '</div></div></div>';
  }

  HX.globe = {
    V: V, ensure: ensure, tick: tick, buy: buy, sell: sell,
    allExchanges: function (G) { var st = ensure(G); return allExchanges(G, st); },
    instruments: function (G) { var st = ensure(G); return allInstruments(G, st); },
    firms: function (G) { var st = ensure(G); return st.firms.slice(); },
    exchanges: function (G) { var st = ensure(G); return st.ex.slice(); },
    macro: function (G, cid) { var st = ensure(G); return cid ? st.macro[cid] : st.macro; },
    flows: function (G) { return ensure(G).flows; },
    history: function (G, cid) { var st = ensure(G); return st.base[cid || "own"] || null; },
    chain: function (G) { var st = ensure(G); return { firms: st.firms, links: st.links, events: st.events }; },
    find: function (G, id) { var st = ensure(G); return findInst(G, st, id); },
    holdings: function (G) { var st = ensure(G); return holdingList(G, st); },
    _state: function (G) { return ensure(G); },
    _ui: function () { return ui; },
    _stepFlows: function (G, Y) { var st = ensure(G); return computeFlows(G, st, Y || ay()); },
    _market: function (G, abs) { var st = ensure(G); stepOne(G, st, abs, true); st.lastAbs = Math.max(fin(st.lastAbs, 0), abs); return st; },
    _annual: function (G, Y) { var st = ensure(G); var a = (Y || ay()) * 12; annualStep(G, st, a, Y || ay()); return st; },
    _curAbs: curAbs, _dateTxt: dateTxt, yearOf: yearOf, monthOf: monthOf,
    _listFirm: function (G, f, px, why) { return listFirm(G, ensure(G), f, px, why); },
    _delist: function (G, id, why, status) { var st = ensure(G), f = firmById(st, id); if (!f) return null; delistFirm(G, st, f, curAbs(G), f.price, why || "测试退市", status || "delisted"); return f; },
    _makeFirm: function (G, cid, opts) { var st = ensure(G), f = makeFirm(G, st, cid, opts || {}); st.firms.push(f); return f; },
    _bankrupt: function (G, id) { var st = ensure(G), f = firmById(st, id); if (!f) return null; bankruptFirm(G, st, f, curAbs(G), "条件触发破产"); return f; }
  };
  HX.globe.screenHtml = screenHtml;
  HX.globe.navHint = navHint;
  HX.globe.act = act;
  HX.globe.refreshLocal = function () { return refreshGlobeLocal({}); };
  function openDetail(id) {
    if (ui.tab !== "detail") _listScroll = _glScroll();
    setUi({ tab: "detail", firm: id });
    refresh();
    _glSetScroll(0);
  }
  function closeDetail() {
    setUi({ tab: ui.lastTab || "firms", firm: null });
    refresh();
    _glSetScroll(_listScroll || 0);
  }
  HX.globe.openDetail = openDetail;
  HX.globe.closeDetail = closeDetail;
  HX.globe.setTab = function (t) { act("tab", t); };
  HX.globe._css = cssText;
  try { HX.globe._install && HX.globe._install(); } catch (e) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
