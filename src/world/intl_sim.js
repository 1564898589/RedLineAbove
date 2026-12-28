/* ============================================================
   HX.intlSim —— 国际世界模拟引擎（逻辑层，不含界面）① 状态 / 全球 / 国家
   ------------------------------------------------------------
   世界不是随机弹窗：每个国家、每一对国家、每个国际组织都带状态，按年自主演变，
   每一条国际大事都由当时的状态（关系、增长、油价、稳定度、战争……）触发，
   并反过来改写状态；全部确定性（同种子同结果）、全部落存档（G.intl，v2）。
   拆三个文件：intl_sim.js（状态/全球/国家）→ intl_sim2.js（国与国/组织）→
   intl_sim3.js（对东澜/外部气候/年结编排）。
   状态结构（G.intl，v2）：
   · c[id]   各国对东澜的关系与国力：rel/gdp/pop/mil/tech/stability/treaties/sanction/
             sanctionBy/war/history + g(增速)/infl/debt/relHist/gdpHist/lead(现任领导人)/lean…
   · p[a|b]  国家对：rel(-100..100)/ally/sanc/war/trade（成对关系与冲突的真相源）
   · w       全球态势：cyc(周期)/gTrade/oil/food/fx/tension/shock + hist
   · own     东澜在世界中的位置：gdp/pop/growth/mil/tech/prestige/rank/share
   · orgs    国际组织：秘书长/轮值/最近决议
   · climate 本年外部气候（供 HX.macro 传导到各省 CPI/出口/企业/投资/失业）+ climateHist
   · log     国际大事记；chron 逐年世界快照
   挂载：window.HX.intlSim
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var D = HX.intlData, C = D.COUNTRIES, N = C.length, ORGS = D.ORGS, POOLS = D.NAME_POOLS;
  var BY = {}; C.forEach(function (c) { BY[c.id] = c; });
  var S = HX.intlSim = HX.intlSim || {};
  var COMP = { energy: 1.5, agri: 1.3, tech: 1.4, manu: 0.95, svc: 0.9 };

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function hstr(s) { s = String(s); var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) {
    var a = hstr(seed);
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function absY(y) { try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { } return fin(y, 1); }
  function provRows(G) {
    try { return (G && G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; }
  }
  function pairKey(a, b) { return a < b ? a + "|" + b : b + "|" + a; }
  var SELF = { rel: 100, ally: 0, sanc: "", war: null, trade: 0, tw: -9 };
  function pairOf(I, a, b) {
    if (a === b) return SELF;
    var k = pairKey(a, b), p = I.p[k];
    if (!p) { p = I.p[k] = { rel: 0, ally: 0, sanc: "", war: null, trade: 0, tw: -9 }; }
    return p;
  }
  function eachPair(I, fn) { for (var i = 0; i < N; i++) for (var j = i + 1; j < N; j++) fn(C[i], C[j], pairOf(I, C[i].id, C[j].id)); }
  function warsOf(I, id) {
    var out = [];
    for (var i = 0; i < N; i++) { var o = C[i]; if (o.id === id) continue; var p = pairOf(I, id, o.id); if (p.war && p.war.on) out.push({ a: id, b: o.id, p: p }); }
    return out;
  }
  function activeWars(I) {
    var out = [];
    eachPair(I, function (a, b, p) { if (p.war && p.war.on) out.push({ a: a.id, b: b.id, p: p }); });
    return out;
  }
  function sanctionsOn(I, id) {
    var out = [];
    for (var i = 0; i < N; i++) { var o = C[i]; if (o.id === id) continue; var p = pairOf(I, id, o.id); if (p.sanc) { var t = p.sanc.split(">"); if (t[1] === id) out.push({ by: t[0], p: p }); } }
    return out;
  }
  function sancFade(I, id, year) {
    var n = 0, f = 0;
    for (var i = 0; i < N; i++) { var o = C[i]; if (o.id === id) continue; var p = I.p[pairKey(id, o.id)]; if (p && p.sanc) { n++; f += clamp(1 - (year - fin(p.sancY, year)) / 8, 0.2, 1); } }
    return n ? f / n : 1;
  }
  function pcOf(c) { return fin(c.gdp, 1) / Math.max(1, fin(c.pop, 1)); }
  function devOf(c) { var pc = pcOf(c); return pc > 13 ? 2 : (pc > 3.2 ? 1 : 0); }
  function sizeF(I, c) { return clamp(Math.pow(fin(c.gdp, 1) / 473000, 0.6), 0.15, 2.6); }
  function compF(co) { return COMP[co.exp] || 1; }
  function phaseOf(W) {
    if (W.shock) return W.shock;
    if (W.cyc > 0.55) return "繁荣"; if (W.cyc > 0.15) return "扩张"; if (W.cyc > -0.2) return "平稳"; if (W.cyc > -0.55) return "放缓"; return "衰退";
  }
  function emit(G, kind, d) { try { if (HX.intl && HX.intl.onWorldEvent) HX.intl.onWorldEvent(G, kind, d); } catch (e) { } }
  function ownLvl(G) { try { if (HX.intl && HX.intl._lvl) return HX.intl._lvl(G); } catch (e) { } return 1; }
  function ownName() { return (root.GEO_COUNTRY || "本国"); }

  /* ---------------- 状态：初始化与迁移（v1 → v2） ---------------- */
  function newState() {
    return { v: 2, seq: 0, lastYear: 0, sel: null, view: "world",
      c: {}, p: {}, w: null, own: null, orgs: {}, climate: null, climateHist: [], log: [], logSeq: 0, chron: [], ui: null, last: null };
  }
  function initWorld() {
    return { cyc: 0.12, gTrade: 5.2, oil: 100, food: 100, fx: 100, tension: 32, shock: "", shockUntil: 0, lastCrisis: -9, eefAdj: 0, hist: [], year: 0 };
  }
  function initPair(seed, a, b) {
    var r = rng(seed + "|intlP|" + pairKey(a.id, b.id));
    var v = (r() - 0.5) * 24, ally = 0;
    if (a.bl && a.bl === b.bl) { v += 30 + r() * 20; ally = 1; }
    else if (a.bl && b.bl) v -= 26 + r() * 16;
    if (a.cont === b.cont) v += 8;
    if (a.ik === b.ik && a.gdp > 50000 && b.gdp > 50000) v -= 14;
    if (devOf({ gdp: a.gdp, pop: a.pop }) === 2 && devOf({ gdp: b.gdp, pop: b.pop }) === 2) v += 6;
    if (D.FEUD && D.FEUD[pairKey(a.id, b.id)]) v -= 40 + r() * 12;
    return { rel: clamp(Math.round(v), -85, 80), ally: ally, sanc: "", war: null, trade: 0, tw: -9 };
  }
  function ensure(G) {
    if (!G) return null;
    var I = G.intl;
    if (!I || typeof I !== "object" || Array.isArray(I)) I = G.intl = newState();
    var seed = fin(G.seed, 0), year = fin(G.year, 0), v1 = !I.v || I.v < 2;
    if (!I.c || typeof I.c !== "object") I.c = {};
    if (!I.p || typeof I.p !== "object") I.p = {};
    if (!Array.isArray(I.log)) I.log = [];
    if (typeof I.logSeq !== "number") I.logSeq = I.log.length ? fin(I.log[I.log.length - 1].id, 0) : 0;
    if (!I.orgs || typeof I.orgs !== "object") I.orgs = {};
    if (!Array.isArray(I.climateHist)) I.climateHist = [];
    if (!Array.isArray(I.chron)) I.chron = [];
    if (I.ui === undefined || !I.ui) I.ui = { cont: "", tier: "", q: "", sort: "gdp" };
    C.forEach(function (co) {
      var c = I.c[co.id], r = rng(seed + "|intl|" + co.id);
      if (!c) {
        c = I.c[co.id] = {
          rel: clamp(Math.round(co.rb + (r() - 0.5) * 14), 10, 80),
          gdp: Math.round(co.gdp * (0.97 + r() * 0.06)), pop: co.pop, mil: co.mil, tech: co.tech, stability: Math.round(55 + r() * 25),
          treaties: { trade: false, invest: false, tech: false, energy: false }, sanction: false, sanctionBy: false, actYear: {}, war: null, history: []
        };
      } else if (v1 && D.OLD_BASE[co.id]) {
        /* 旧口径体量换算到新标定：保留这局已经跑出来的相对增长，只换基数 */
        var ob = D.OLD_BASE[co.id];
        c.gdp = Math.round(co.gdp * clamp(fin(c.gdp, ob.gdp) / ob.gdp, 0.8, 1.6));
        c.pop = Math.round(co.pop * clamp(fin(c.pop, ob.pop) / ob.pop, 0.8, 1.3));
      }
      if (!c.treaties || typeof c.treaties !== "object") c.treaties = {};
      ["trade", "invest", "tech", "energy"].forEach(function (k) { if (c.treaties[k] === undefined) c.treaties[k] = false; });
      if (!c.actYear || typeof c.actYear !== "object") c.actYear = {};
      if (!Array.isArray(c.history)) c.history = [];
      if (c.sanctionBy === undefined || c.sanctionBy === null || typeof c.sanctionBy === "object") c.sanctionBy = false;
      if (typeof c.bloc !== "string") c.bloc = co.bl || "";
      if (typeof c.g !== "number" || isNaN(c.g)) c.g = r1(potGrowth(co, c));
      if (typeof c.infl !== "number" || isNaN(c.infl)) c.infl = r1(devOf(c) === 2 ? 2 : (devOf(c) === 1 ? 4 : 7));
      if (typeof c.debt !== "number" || isNaN(c.debt)) c.debt = Math.round((devOf(c) === 2 ? 52 : 38) + r() * 30);
      if (!Array.isArray(c.relHist)) c.relHist = [];
      if (!Array.isArray(c.gdpHist)) c.gdpHist = [];
      if (typeof c.lean !== "number" || isNaN(c.lean)) c.lean = 0;
      if (typeof c.lead !== "string" || !c.lead) c.lead = co.leader;
      if (typeof c.leadN !== "number") c.leadN = 0;
      if (typeof c.leadSince !== "number") c.leadSince = 0;
      if (typeof c.lastElec !== "number") c.lastElec = co.term > 0 ? year - Math.floor(r() * co.term) : year;
      if (typeof c.lastOffer !== "number") c.lastOffer = -9;
      if (c.retY === undefined) c.retY = -9;
      if (c.incY === undefined) c.incY = -9;
      if (c.needAid === undefined) c.needAid = false;
      if (c.dcY === undefined) c.dcY = -9;
    });
    for (var i = 0; i < N; i++) for (var j = i + 1; j < N; j++) {
      var k = pairKey(C[i].id, C[j].id);
      if (!I.p[k]) I.p[k] = initPair(seed, C[i], C[j]);
      var p = I.p[k];
      if (typeof p.rel !== "number" || isNaN(p.rel)) p.rel = 0;
      if (!p.ally) p.ally = 0;
      if (typeof p.sanc !== "string") p.sanc = "";
      if (!p.trade) p.trade = 0;
      if (typeof p.tw !== "number") p.tw = -9;
      if (p.war && p.war.on === undefined) p.war.on = !!(p.war.status && p.war.status !== "peace");
    }
    if (!I.w || typeof I.w !== "object") I.w = initWorld();
    var W = I.w;
    ["cyc", "gTrade", "oil", "food", "fx", "tension", "shockUntil", "lastCrisis", "eefAdj", "year"].forEach(function (k2) { if (typeof W[k2] !== "number" || isNaN(W[k2])) W[k2] = initWorld()[k2]; });
    if (typeof W.shock !== "string") W.shock = "";
    if (!Array.isArray(W.hist)) W.hist = [];
    if (!I.own || typeof I.own !== "object") I.own = {};
    var o = I.own;
    ["mil", "tech", "prestige", "gdp", "pop", "growth", "rank", "share", "milSpend"].forEach(function (k3) { if (typeof o[k3] !== "number" || isNaN(o[k3])) o[k3] = { mil: 66, tech: 62, prestige: 40, gdp: 473000, pop: 61000, growth: 0, rank: 2, share: 0.128, milSpend: 0 }[k3]; });
    ORGS.forEach(function (og) {
      var st = I.orgs[og.id];
      if (!st) { var r3 = rng(seed + "|org|" + og.id); st = I.orgs[og.id] = { sec: pick(r3, POOLS[og.id === "oya" || og.id === "gc" ? "west" : (og.id === "tt" ? "north" : (og.id === "eef" ? "des" : "zh"))]), secSince: year, lastSummit: year - 1, host: Math.floor(r3() * 4), res: [] }; }
      if (typeof st.host !== "number") st.host = 0;
      if (!Array.isArray(st.res)) st.res = [];
      if (typeof st.lastSummit !== "number") st.lastSummit = -1;
    });
    I.v = 2;
    return I;
  }
  function potGrowth(co, c) {
    var pc = pcOf(c), dev = devOf(c), pot;
    if (typeof co.grow === "number") pot = co.grow;
    else if (dev === 2) pot = 1.7 + clamp((fin(c.tech, 60) - 70) * 0.02, -0.4, 1.0);
    else if (dev === 1) pot = 3.6 + clamp(5.5 - pc * 0.32, 0, 2.2);
    else pot = 4.6 + clamp(9 - pc * 2.0, 0, 3.2);
    if (pc > 42) pot = 1.5;
    return pot;
  }

  /* ---------------- 大事记 ---------------- */
  function logPush(G, I, o) {
    var year = fin(o.year, fin(G ? G.year : I.lastYear, 0));
    var e = {
      id: ++I.logSeq, year: year, month: clamp(Math.round(fin(o.month, 6)), 1, 12),
      cat: o.cat || "intl", title: o.title, sub: o.sub || "",
      body: o.body || [o.title], place: o.place || "", related: o.related || {},
      importance: clamp(Math.round(fin(o.importance, 2)), 1, 3), outlet: o.outlet || (o.cat === "breaking" ? "hqss" : "hqss"),
      facts: o.facts || [], eventKey: o.eventKey || "", kind: o.kind || ""
    };
    I.log.push(e);
    if (I.log.length > 200) I.log.splice(0, I.log.length - 200);
    return e;
  }

  /* ---------------- 全球态势 ---------------- */
  function stepGlobal(G, I, r, L, year) {
    var W = I.w, wars = activeWars(I).length, sancN = 0, energyInstab = 0;
    var supBase = 0.1, supNow = 0.1, foodBase = 0.02, foodNow = 0.02;
    eachPair(I, function (a, b, p) { if (p.sanc) sancN++; });
    C.forEach(function (co) {
      var c = I.c[co.id], atWar = warsOf(I, co.id).length > 0, st = clamp(fin(c.stability, 60), 5, 99) / 100;
      supBase += co.res * 0.835; supNow += co.res * (0.45 + st * 0.55) * (atWar ? 0.7 : 1) * (sanctionsOn(I, co.id).length ? 0.85 : 1);
      foodBase += co.food * 0.85; foodNow += co.food * (0.5 + st * 0.5) * (atWar ? 0.75 : 1);
      if (co.res > 0.08 && (c.stability < 40 || atWar)) energyInstab += co.res;
    });
    /* 危机：由过热、能源产地动荡、周期性疫病触发，有起点、有持续时间、有退出 */
    var lastC = fin(W.lastCrisis, -9);
    if (!W.shock) {
      if (W.cyc > 0.5 && year - lastC >= 4 && r() < 0.08 + W.tension / 1500) startShock(G, I, L, "环球金融动荡", year + 2, year);
      else if (energyInstab > 0.3 && year - lastC >= 2 && r() < 0.22) startShock(G, I, L, "能源供应危机", year + 1, year);
      else if (year - lastC >= 9 && r() < 0.03) startShock(G, I, L, "跨洲疫病大流行", year + 2, year);
    } else if (year > fin(W.shockUntil, year)) {
      L({ title: W.shock + "阴影散去：环球经济重回扩张", sub: "持续 " + (year - fin(W.shockStart, year - 1)) + " 年的危机阶段结束，贸易与能源价格逐步回归常态", body: ["国际市场情绪回暖，跨国贸易与投资活动恢复。", "分析机构提醒，危机期间积累的债务与失业问题仍需数年消化。"], importance: 2, cat: "finance", outlet: "hqss", month: 2, facts: [{ k: "危机", v: W.shock }, { k: "持续时间", v: (year - fin(W.shockStart, year - 1)) + " 年" }] });
      W.shock = ""; W.lastCrisis = year;
    }
    var prevG = W.gTrade;
    W.cyc = clamp(W.cyc * 0.7 + (r() - 0.5) * 0.5 + (W.shock ? -0.5 : 0.035) - wars * 0.03, -1, 1);
    W.gTrade = clamp(5.2 + 3.4 * W.cyc - wars * 0.35 - sancN * 0.06 + (r() - 0.5) * 1.2, -9, 12);
    /* 能源价格：需求随世界贸易，供给随产地稳定度与战争；能源输出国会议的产量决定记在 eefAdj */
    var oilT = 100 * (1 + (W.gTrade - 4.5) * 0.035) * (supBase / Math.max(0.05, supNow)) * (W.shock === "能源供应危机" ? 1.38 : (W.shock ? 0.78 : 1)) * (1 + W.eefAdj);
    W.oil = clamp(W.oil + (oilT - W.oil) * 0.55 + (r() - 0.5) * 12, 35, 260);
    var foodT = 100 * (1 + (W.gTrade - 4.5) * 0.02) * (foodBase / Math.max(0.02, foodNow)) * (W.shock === "跨洲疫病大流行" ? 1.12 : 1);
    W.food = clamp(W.food + (foodT - W.food) * 0.5 + (r() - 0.5) * 8, 50, 220);
    W.eefAdj = W.eefAdj * 0.5;
    /* 东澜汇率指数（>100 本币偏强）：贸易顺差推升，被制裁与战争拖低 */
    var tb = tradeBalanceShare(G);
    var fxT = 100 + tb * 600 - sancOnOwn(I) * 1.5 - ownWarN(I) * 2;
    W.fx = clamp(W.fx + (fxT - W.fx) * 0.3 + (r() - 0.5) * 3, 80, 125);
    var tensionT = 28 + wars * 6 + Math.min(20, sancN) * 0.6 + (W.shock ? 8 : 0);
    W.tension = clamp(W.tension + (tensionT - W.tension) * 0.5 + (r() - 0.5) * 4, 5, 100);
    W.year = year;
    W.phase = phaseOf(W);
    if (W.gTrade < 0 && !W._recLogged) {
      L({ title: "环球贸易转入负增长", sub: "世界贸易增速 " + r1(W.gTrade) + "%，各国出口订单同步收缩", body: ["环球理事会贸易数据库显示，本年世界货物与服务贸易额出现下降，为多年来所仅见。", "出口导向型经济体受冲击最明显，多国已出台稳外贸措施。"], importance: 2, cat: "finance", outlet: "hqss", month: 9, facts: [{ k: "世界贸易增速", v: r1(W.gTrade) + "%" }] });
      W._recLogged = true;
    } else if (W.gTrade > 2) W._recLogged = false;
    if (W.oil > 135 && !W._oilLogged) {
      L({ title: "国际能源价格突破警戒线", sub: "能源价格指数 " + Math.round(W.oil) + "（100 为常年均值），进口国成本压力上升", body: ["能源输出地产量受限叠加需求回暖，国际能源价格持续走高。", "进口依存度较高的经济体面临输入性成本压力，运输、化工与电力行业首当其冲。"], importance: 2, cat: "finance", outlet: "cjgc", month: 5, facts: [{ k: "能源价格指数", v: Math.round(W.oil) }, { k: "粮食价格指数", v: Math.round(W.food) }] });
      W._oilLogged = true;
    } else if (W.oil < 110) W._oilLogged = false;
    if (W.food > 150 && !W._foodLogged) {
      L({ title: "国际粮价大幅上涨", sub: "粮食价格指数 " + Math.round(W.food) + "，主要出口国产量下降", body: ["多个粮食主产国因局势动荡削减出口，国际粮价升至高位。", "粮食进口国面临食品价格上涨压力，低收入群体受影响最大。"], importance: 2, cat: "finance", outlet: "cjgc", month: 4, facts: [{ k: "粮食价格指数", v: Math.round(W.food) }] });
      W._foodLogged = true;
    } else if (W.food < 125) W._foodLogged = false;
  }
  function startShock(G, I, L, name, until, year) {
    var W = I.w;
    W.shock = name; W.shockUntil = until; W.shockStart = year; W._shockLogged = false;
    var body = {
      "环球金融动荡": ["主要金融中心的资产价格连续下挫，信贷市场骤然收紧，多家跨国金融机构出现流动性困难。", "各国已陆续推出稳定市场措施，但信心修复尚需时日；新兴市场面临资本外流与货币贬值压力。"],
      "能源供应危机": ["主要能源产地因局势动荡减产，国际能源供应骤然吃紧，价格快速上行。", "能源进口国启动战略储备并限制部分出口，工业与运输成本同步抬升。"],
      "跨洲疫病大流行": ["一种新型传染病在多个大洲同时扩散，各国相继采取旅行限制与防护措施。", "跨境人员流动与部分产业链受阻，航空、旅游与线下服务业受到明显冲击；医药与远程办公需求上升。"]
    }[name] || ["环球经济遭遇重大冲击。"];
    L({ title: name + "爆发", sub: "环球经济进入危机阶段，预计持续 " + (until - year + 1) + " 年", body: body, importance: 3, cat: "breaking", outlet: "hqss", month: 3, facts: [{ k: "危机", v: name }, { k: "预计持续", v: (until - year + 1) + " 年" }], kind: "shock" });
  }
  function tradeBalanceShare(G) {
    try {
      var M = root.HX && HX.macro && HX.macro.nationView ? root.HX.macro.nationView(G) : null;
      if (M && typeof M.tradeBalance === "number" && typeof M.gdp === "number" && M.gdp > 0) return clamp(M.tradeBalance / (M.gdp * 10000), -0.3, 0.3);
    } catch (e) { }
    return 0.02;
  }
  function ownWarN(I) { var n = 0; C.forEach(function (co) { var c = I.c[co.id]; if (c && c.war && c.war.status === "ongoing") n++; }); return n; }
  function sancOnOwn(I) { var n = 0; C.forEach(function (co) { var c = I.c[co.id]; if (c && c.sanctionBy) n++; }); return n; }

  /* ---------------- 各国：增长 / 物价 / 债务 / 军力科技 / 稳定度 / 领导人 ---------------- */
  function newLeader(co, c, r) {
    var pool = POOLS[co.pool] || POOLS.zh, nm = c.lead, tries = 0;
    var bare = function (s) { return String(s || "").replace(/^[^ ]+ /, ""); };
    while (tries++ < 8) { var cand = pick(r, pool); if (bare(cand) !== bare(nm)) { nm = co.leadTitle + " " + cand; break; } }
    if (nm === c.lead) nm = co.leadTitle + " " + pick(r, pool);
    c.lead = nm; c.leadN = (c.leadN || 0) + 1; c.leadSince = fin(root.G && root.G.year, 0);
    c.lean = Math.round((r() - 0.5) * 22);
    return nm;
  }
  /* ---------------- 科技阶段切换（31.6-2，0.93.20） ----------
     发展方式分三档：要素驱动（0）→ 投资驱动（1）→ 创新驱动（2）。
     档位由科技指数与人均产出共同决定，升级看科技+人均，降级留缓冲带（不来回跳档）。 */
  var STAGE_N = ["要素驱动", "投资驱动", "创新驱动"];
  function techStage(c, prevK) {
    c = c || {};
    var tech = fin(c.tech, 50), pc = pcOf(c), k;
    if (prevK === 0 || prevK === 1 || prevK === 2) {
      k = prevK;
      if (k === 0 && tech >= 38 && pc >= 3.2) k = 1;
      if (k === 1 && tech >= 65 && pc >= 10) k = 2;
      if (k === 2 && tech < 60) k = 1;
      if (k === 1 && tech < 32) k = 0;
    } else {
      k = (tech >= 65 && pc >= 10) ? 2 : (tech >= 38 ? 1 : 0);
    }
    var desc, next, need;
    if (k === 0) {
      desc = "靠低成本劳动力、资源与要素投入铺规模，增长快但底子薄，技术积累慢（科技增速 ×0.85）。";
      next = "投资驱动"; need = "科技指数 ≥38 且人均产出 ≥3.2 万美元时升入投资驱动（科技跌破 32 也会退回要素驱动）。";
    } else if (k === 1) {
      desc = "靠资本深化、基建与制造业扩张拉增长，投资拉动强、杠杆负担也重（赤字每年多 0.6 个点）。";
      next = "创新驱动"; need = "科技指数 ≥65 且人均产出 ≥10 万美元时升入创新驱动（科技跌破 32 退回要素驱动）。";
    } else {
      desc = "增长引擎换成技术与生产率：科技越高增长越稳（+0~0.8 个点），科技积累更快（×1.35），创新压物价（−0.45），杠杆负担减轻。";
      next = ""; need = "已到最高发展阶段；科技指数跌破 60 会退回投资驱动。";
    }
    return { k: k, name: STAGE_N[k], desc: desc, next: next, need: need };
  }
  function stageEffect(c, k) {
    if (k === 0) return { g: 0.45, techMul: 0.85, infl: 0.2, def: 0.2 };
    if (k === 1) return { g: 0.25, techMul: 1.0, infl: 0.0, def: 0.6 };
    var tech = fin(c && c.tech, 65);
    return { g: r2(clamp((tech - 65) * 0.04, -0.3, 0.8)), techMul: 1.35, infl: -0.45, def: -0.3 };
  }
  function stepCountries(G, I, r, L, minor, year) {
    var W = I.w, TMP = S.TMP;
    C.forEach(function (co) {
      var c = I.c[co.id], dev = devOf(c), pc = pcOf(c), wars = warsOf(I, co.id).length, sancIn = sanctionsOn(I, co.id).length;
      var dl = TMP.drag[co.id] || 0; /* 贸易战等事件预记的增速拖累 */
      var ie = null; try { if (root.HX && HX.intlModel && HX.intlModel.institutionEffects) ie = HX.intlModel.institutionEffects(I, co.id); } catch (e) { }
      var ig = ie ? fin(ie.g, 0) : 0, ii = ie ? fin(ie.infl, 0) : 0, itc = ie ? fin(ie.tech, 0) : 0, ist = ie ? fin(ie.stab, 0) : 0, idf = ie ? fin(ie.def, 0) : 0;
      var prevSk = (c.stage && typeof c.stage.k === "number") ? c.stage.k : null;
      var stg = techStage(c, prevSk), se = stageEffect(c, stg.k);
      var sancDrag = Math.min(2.5, sancIn * 0.9 * sancFade(I, co.id, year)) + (c.sanction ? clamp(1.5 * Math.pow(I.own.gdp / Math.max(1, c.gdp), 0.35), 0.3, 2.6) * clamp(1 - (year - fin(c.sanctionY, year)) / 8, 0.2, 1) : 0);
      var g = potGrowth(co, c) + 2.6 * W.cyc + dl
        + (co.res > 0.04 ? (W.oil / 100 - 1) * 3.2 : -(W.oil / 100 - 1) * 1.0)
        + (c.stability - 50) * 0.035 + (c.tech - 60) * 0.012 - wars * 2.4 - sancDrag + ig + se.g + (r() - 0.5) * 2.4;
      if (W.shock === "跨洲疫病大流行") g -= 2.6;
      g = clamp(g, -13, 15);
      var pg = (dev === 2 ? 0.15 + r() * 0.5 : (dev === 1 ? 0.6 + r() * 0.7 : 1.1 + r() * 1.3)) - (wars ? 0.6 : 0) - (pc < 1 && c.stability < 35 ? 0.3 : 0);
      c.pop = Math.max(20, Math.round(c.pop * (1 + pg / 100)));
      var it = (dev === 2 ? 1.8 : (dev === 1 ? 4.2 : 7.5)) + (W.food / 100 - 1) * (dev === 2 ? 2 : 7) + (W.oil / 100 - 1) * (co.res > 0.04 ? 3 : 1.5)
        + wars * 3 + sancIn * 2.5 + (c.stability < 35 ? 4 : 0) + (c.debt > 120 ? 5 : 0) + ii + se.infl;
      c.infl = r1(clamp(c.infl * 0.42 + Math.min(26, it) * 0.5 + (r() - 0.5) * 1.6, -2, 30));
      c.g = r1(g); c.gdp = Math.max(50, Math.round(c.gdp * (1 + (g + c.infl) / 100)));
      var deficit = (dev === 2 ? -1.2 : (dev === 1 ? 0.8 : 2.2)) + wars * 4 + sancIn * 1.5 + (W.shock ? 3 : 0) - (co.res > 0.1 && W.oil > 120 ? 3 : 0) - clamp(g - 3, 0, 5) * 0.5 - (c.infl > 8 ? 1.5 : 0) - (c.debt > 90 ? 1.2 : 0) + idf + se.def;
      c.debt = clamp(c.debt + deficit, 3, 140);
      /* 军力目标只随「相对本国的经济体量变化」微调（以开局为基准，现价口径两边同步膨胀不改变判定） */
      var rel = I.own.gdp0 > 0 && I.own.gdp > 0 ? (c.gdp / Math.max(1, I.own.gdp)) / (co.gdp / I.own.gdp0) - 1 : 0;
      var milT = clamp(co.mil + clamp(rel, -0.4, 0.4) * 2 + (wars ? 6 : 0), 10, 97);
      c.mil = clamp(c.mil + (milT - c.mil) * 0.08 + (r() - 0.5) * 0.8, 5, 98);
      /* 0.93.138/139 防收敛：按静态初始禀赋与当前发展阶段取较低者定科技上限，避免百年名义GDP通胀致33国全部升档趋同 */
      var coPc0 = fin(co.gdp, 1000) / Math.max(1, fin(co.pop, 100));
      var structTier = (coPc0 >= 5.5 && fin(co.tech, 40) >= 46) ? 2 : ((coPc0 >= 2.0 || fin(co.tech, 40) >= 38) ? 1 : 0);
      var effTier = Math.min(dev, structTier);
      var techCap = effTier === 2 ? 96 : (effTier === 1 ? 79 : 58);
      var techErode = (wars > 0 ? 0.45 * wars : 0) + (sancIn > 0 ? 0.2 * sancIn : 0) + (c.stability < 40 ? 0.35 : 0);
      var techRoom = clamp(1 - c.tech / techCap, -0.15, 1);
      c.tech = clamp(c.tech + (0.28 + (dev === 2 ? 0.52 : (dev === 1 ? 0.24 : 0.10)) + itc + r() * 0.42) * se.techMul * techRoom * 1.8 - techErode, 12, 97);
      var coH = hstr("gov|" + co.id + "|" + fin(G && G.seed, 1));
      var govBase = 38 + (coH % 34) + (dev === 2 ? 6 : (dev === 0 ? -4 : 0)) + (co.res > 0.08 && c.stability < 45 ? -5 : 0);
      var cycSwing = Math.sin(year * 0.48 + (coH % 19)) * 7;
      var stT = clamp(govBase + cycSwing + (g - 3) * 1.2 - (c.infl > 10 ? 6 : 0) - (c.debt > 100 ? 6 : 0) - wars * 12 - Math.min(3, sancIn) * 4.5 + (c.stability < 28 ? 12 : 0) + ist * 1.4, 8, 96);
      c.stability = clamp(Math.round(c.stability + (stT - c.stability) * 0.32 + (r() - 0.5) * 6), 8, 96);
      c.inst = { y: year, g: ig, infl: ii, tech: itc, stab: ist, def: idf };
      c.stage = { k: stg.k, name: stg.name, since: (prevSk !== null && prevSk === stg.k && c.stage && c.stage.since) ? c.stage.since : year, y: year, g: se.g, techMul: se.techMul };
      if (prevSk !== null && prevSk !== stg.k) {
        L({ title: co.name + "发展方式换挡", sub: "由「" + STAGE_N[prevSk] + "」转入「" + stg.name + "」",
          body: [co.name + "科技指数 " + r1(c.tech) + "、人均产出 " + r2(pcOf(c)) + "，增长引擎由" + STAGE_N[prevSk] + "切换为" + stg.name + "。" + stg.desc],
          place: co.capital, related: { country: co.id }, importance: 2, month: 6, kind: "stage" });
      }
      /* 领导人更替：定期选举按周期；非选举制看稳定度 */
      if (co.term > 0 && year - c.lastElec >= co.term) {
        c.lastElec = year;
        if (r() < (c.stability < 40 ? 0.7 : 0.45)) {
          var nm = newLeader(co, c, r);
          var eSubs = c.lean > 4 ? ["新领导人主张加强与东澜往来", "新领导人表示愿同东澜扩大经贸合作", "新领导人把东澜看作重要伙伴", "新领导人上台后先派经贸团去了东澜"] : (c.lean < -4 ? ["新领导人对东澜立场转趋强硬", "新领导人指责东澜抢了本地市场", "新领导人称要重新审查对东澜的协议", "新领导人竞选时就放话要对东澜硬起来"] : ["新领导人称对外政策保持连续", "新领导人表示对外路线不会有大的改动", "新领导人上任后先强调平稳过渡", "新领导人说外交上不急着转向"]);
          var eIdx = (year * 3 + co.name.length + nm.length) % 4;
          var eBod = ["分析人士指出，此次选举主要围绕国内经济与民生议题展开，对外政策是否调整仍待观察。", "竞选期间，就业、物价和医疗是最常被提起的话题，外交并不是选民最关心的。", "这次投票率不低，支持者和反对者都认为，新政府先要解决的是国内的钱袋子问题。", "当地媒体评论说，选举结果算不上意外，真正的考验在组阁之后。"];
          var eBIdx = (year + co.name.length + Math.round(Math.abs(c.lean))) % eBod.length;
          L({ title: co.name + "大选：" + nm.replace(co.leadTitle + " ", "") + "出任" + co.leadTitle, sub: eSubs[eIdx], body: [co.name + "举行大选，" + nm + "击败对手当选，将于近期完成组阁。", eBod[eBIdx], "东澜外交部表示尊重" + co.name + "人民的选择，愿与新一届政府保持沟通。"], place: co.capital, related: { country: co.id }, importance: 2, month: 1 + Math.floor(r() * 12), facts: [{ k: "新任领导人", v: nm }, { k: "对东澜立场", v: (c.lean > 4 ? "倾向友好" : (c.lean < -4 ? "转趋强硬" : "保持连续")) }], kind: "election" });
        }
      } else if (co.term === 0) {
        if (c.stability < 25 && r() < 0.35) {
          var nm2 = newLeader(co, c, r);
          c.stability = clamp(c.stability + 22, 10, 80);
          for (var q = 0; q < N; q++) if (C[q].id !== co.id) { var pw = pairOf(I, co.id, C[q].id); pw.rel = clamp(pw.rel - 6, -100, 100); }
          L({ title: co.name + "发生政局突变：" + nm2.replace(co.leadTitle + " ", "") + "接管权力", sub: "此前国内稳定度仅 " + Math.round(c.stability - 22) + "，经济与物价压力持续累积", body: [co.name + "首都" + co.capital + "出现政局突变，" + nm2 + "宣布接管国家权力，并承诺尽快恢复秩序。", "国际社会呼吁各方保持克制，避免局势进一步升级。周边国家已加强边境管控。"], place: co.capital, related: { country: co.id }, importance: 3, cat: "breaking", month: 1 + Math.floor(r() * 12), facts: [{ k: "接管者", v: nm2 }, { k: "此前稳定度", v: Math.round(c.stability - 22) }], kind: "coup" });
        } else if (r() < 0.045) {
          var nm3 = newLeader(co, c, r);
          L({ title: co.name + "完成权力交接：" + nm3, sub: co.leadTitle + "之位易人，内外政策延续性待观察", body: [co.name + "宣布完成最高权力交接，" + nm3 + "接任" + co.leadTitle + "。", "新领导人表示将继续推进现行政策，国际观察人士关注其对外立场是否调整。"], place: co.capital, related: { country: co.id }, importance: 2, month: 1 + Math.floor(r() * 12), facts: [{ k: "新任领导人", v: nm3 }], kind: "succession" });
        }
      }
      /* 国内局势与经济事件 */
      if (c.stability < 28 && r() < 0.45) {
        var bad = c.stability < 18;
        L({ title: co.name + (bad ? "多地爆发大规模骚乱，局势濒临失控" : "爆发大规模抗议活动"), sub: "稳定度 " + Math.round(c.stability) + "，物价涨幅 " + r1(c.infl) + "%", body: [co.name + "多个城市出现大规模示威，抗议者不满物价上涨与就业困难。", "政府已部署安全力量维持秩序，部分地区的铁路与港口运输受到影响。"], place: co.capital, related: { country: co.id }, importance: bad ? 3 : 2, cat: bad ? "breaking" : "intl", month: 1 + Math.floor(r() * 12), facts: [{ k: "稳定度", v: Math.round(c.stability) }, { k: "通胀", v: r1(c.infl) + "%" }], kind: "unrest" });
        c.g = r1(c.g - 1); c.gdp = Math.max(50, Math.round(c.gdp * 0.99));
      }
      if (c.debt > 115 && c.dcY !== year && r() < 0.2) {
        c.dcY = year; c.g = r1(c.g - 3); c.gdp = Math.max(50, Math.round(c.gdp * 0.97)); c.stability = clamp(c.stability - 8, 5, 99); c.needAid = true; c.debt = Math.max(45, c.debt - 30);
        L({ title: co.name + "爆发债务危机", sub: "政府债务率 " + Math.round(c.debt) + "%，本币汇率与国债收益率剧烈波动", body: [co.name + "财政部承认偿债压力超出预期，国际评级机构下调其信用评级。", "该国已向国际机构申请紧急援助，各方正在磋商纾困方案。"], place: co.capital, related: { country: co.id }, importance: 3, cat: "finance", outlet: "cjgc", month: 1 + Math.floor(r() * 12), facts: [{ k: "债务率", v: Math.round(c.debt) + "%" }, { k: "通胀", v: r1(c.infl) + "%" }], kind: "debt" });
      }
      if (r() < 0.035) {
        c.g = r1(c.g - 1.8); c.gdp = Math.max(50, Math.round(c.gdp * 0.982)); c.stability = clamp(c.stability - 5, 5, 99); c.needAid = true;
        L({ title: co.name + "遭遇特大自然灾害", sub: ["受灾人口数以百万计，多处基础设施损毁", "暴雨与山洪冲毁道路桥梁，数万人紧急转移", "地震波及多个城镇，救援队伍已连夜抵达", "台风过境带来大面积停电，农田与港口受损", "严寒与暴雪压垮部分民房，交通干线一度中断"][(year + co.name.length + Math.round(c.gdp)) % 5], body: [co.name + "部分地区遭遇罕见的自然灾害，房屋、道路与电力设施大面积受损。", "该国政府已启动最高级别应急响应，多个国际组织表示将提供人道主义援助。"], place: co.capital, related: { country: co.id }, importance: 2, cat: "breaking", month: 1 + Math.floor(r() * 12), facts: [{ k: "救援", v: "最高级别应急响应" }], kind: "disaster" });
      }
      if (c.g > 8.5) minor.push({ w: 1, o: { title: co.name + "经济高速增长：全年增速 " + r1(c.g) + "%", sub: "人均产出 " + r1(pc) + " 万元，投资与出口同步扩张", body: [co.name + "统计部门公布，本年经济增长 " + r1(c.g) + "%，为主要经济体中最高。", co.industry + "等领域投资活跃，就业形势明显改善。"], place: co.capital, related: { country: co.id }, importance: 1, cat: "finance", outlet: "hqss", facts: [{ k: "增速", v: r1(c.g) + "%" }] } });
      else if (c.g < -6) L({ title: co.name + "经济陷入衰退", sub: "全年经济收缩 " + r1(-c.g) + "%，失业率快速攀升", body: [co.name + "经济本年出现明显收缩，" + co.industry.split(" · ")[0] + "行业受冲击最大。", "政府正酝酿新一轮刺激措施，但财政空间有限。"], place: co.capital, related: { country: co.id }, importance: 2, cat: "finance", outlet: "cjgc", facts: [{ k: "增速", v: r1(c.g) + "%" }], kind: "recession" });
      if (c.tech > 72 && r() < 0.05) minor.push({ w: 1, o: { title: co.name + "在" + co.industry.split(" · ")[0] + "领域取得技术突破", sub: "科技指数升至 " + Math.round(c.tech), body: [co.name + "研究机构宣布在" + co.industry.split(" · ")[0] + "领域取得重要突破，相关成果已开始产业化。", "业内认为，这可能改变该领域的国际竞争格局。"], place: co.capital, related: { country: co.id }, importance: 1, outlet: "hqss", facts: [{ k: "科技指数", v: Math.round(c.tech) }] } });
    });
  }

  S.fin = fin; S.clamp = clamp; S.r1 = r1; S.r2 = r2; S.rng = rng; S.pick = pick; S.absY = absY; S.provRows = provRows;
  S.pairKey = pairKey; S.pairOf = pairOf; S.eachPair = eachPair; S.warsOf = warsOf; S.activeWars = activeWars; S.sanctionsOn = sanctionsOn;
  S.pcOf = pcOf; S.sancFade = sancFade; S.devOf = devOf; S.sizeF = sizeF; S.compF = compF; S.phaseOf = phaseOf; S.emit = emit; S.ownLvl = ownLvl; S.ownName = ownName;
  S.newState = newState; S.ensure = ensure; S.potGrowth = potGrowth; S.logPush = logPush;
  S.stepGlobal = stepGlobal; S.startShock = startShock; S.stepCountries = stepCountries; S.techStage = techStage; S.stageEffect = stageEffect; S.STAGE_N = STAGE_N;
  S.C = C; S.BY = BY; S.ORGS = ORGS; S.FEUD = D.FEUD || {};
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
