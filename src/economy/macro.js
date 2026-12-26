/* ============================================================
   HX.macro —— V8-5 宏观经济账本 + 企业生命周期 + 供应链 + 招商全流程
   ------------------------------------------------------------
   状态落在 G.macro（SAVE_DEFAULTS 已登记）：
   · prov[name]：省级 CPI/通胀/实际收入、失业率与失业测算、进出口与贸易差额、
     投资率/消费率（独立于 economy 的企业汇总口径建模）及企业行为计数；
   · nation：按人口/经济加权的全国汇总；
   · supply：企业间上下游供应链 links[]（同省按行业与确定性随机选链）；
   · promote：招商全流程 items[]（线索→洽谈→签约→落地→达产→退出）；
   · actions：涉外/供应链/招商行为台账（封顶 240 条）。
   其他模块钩子：
   · economy.tickEnterprise 读 en.tradeShock / en.supplyCut / en.supplyRisk（年度气候）；
   · economy.tickYear 跳过 status!=="active" 的企业（并购/撤资后退出经营池）；
   · economyYearTick 尾部调用 HX.macro.yearTick(G)；
   · 国际世界的「外部气候」（G.intl.climate，由 HX.intlSim 年初折算）在这里按各省口岸、
     产业外向度与能源企业占比差异化传导到物价、出口、企业订单、投资、失业与 GDP 增速；
   · flowFinish("nego") 调 HX.macro.onNegoResult 把谈成项目接进招商台账。
   全模块确定性（rngFrom 同种子同结果），不改 UI；UI 读只读视图。
   挂载：window.HX.macro
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  var IND = ["manufacture", "service", "agri", "energy", "tech"];
  var IND_CN = { manufacture: "制造", service: "服务", agri: "农业", energy: "能源", tech: "科技" };
  var EXPORT_PROP = { manufacture: 0.30, service: 0.07, agri: 0.10, energy: 0.20, tech: 0.34 };
  var UP_IND = { energy: 1, agri: 1, manufacture: 1, tech: 1 };
  var DOWN_IND = { manufacture: 1, service: 1, tech: 1 };
  function isPort(k) {
    if (!k) return 0;
    var rs = regions();
    for (var i = 0; i < rs.length; i++) if (rs[i].k === k) return rs[i].coastal ? 1 : 0;
    return 0;
  }
  /* 外资来源（0.21.1 改架空口径）：对应世界里的七个主要经济体，不再用现实地名。顺序与旧表一致，哈希取值不变 */
  var FDI_SRC = ["沧澜资", "银杉资", "艾瑟兰资", "维朗资", "曦和资", "洛迦资", "北原资"];
  var PM_A = ["华辰", "远洋", "金石", "绿洲", "星桥", "瑞丰", "天成", "启明", "云谷", "海拓", "恒信", "中科", "博雅", "联创"];
  var PM_B = ["智造", "储能", "半导体", "生物医药", "现代物流", "数字文旅", "精密装备", "新材料", "绿色食品", "跨境电商", "通用航空", "工业软件"];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function hashStr(s) {
    s = String(s); var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rngFrom(s) {
    var a = hashStr(String(s));
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function regions() { try { return root.MAP_REGIONS || []; } catch (e) { return []; } }
  function regionKeyOfName(name) {
    var rs = regions();
    for (var i = 0; i < rs.length; i++) if (rs[i].n === name) return rs[i].k;
    return null;
  }
  function provRows(G) {
    try {
      return (G && G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return !x.isNation; });
    } catch (e) { return []; }
  }
  function provRow(G, name) {
    var rs = provRows(G);
    for (var i = 0; i < rs.length; i++) if (rs[i].name === name) return rs[i];
    return null;
  }
  function allEnts(G) {
    var out = [];
    provRows(G).forEach(function (r) {
      (r.enterprises || []).forEach(function (en) { en._prov = r.name; out.push(en); });
    });
    return out;
  }
  function findEnterprise(G, id) {
    if (!G || !id) return null;
    var rows = provRows(G);
    for (var i = 0; i < rows.length; i++) {
      var es = rows[i].enterprises || [];
      for (var j = 0; j < es.length; j++) if (es[j].id === id) return es[j];
    }
    return null;
  }
  function isAlive(en) { return en && en.status === "active"; }

  function blank() {
    return {
      year: 0, lastYear: 0, prov: {}, nation: {},
      supply: { seq: 0, links: [] },
      promote: { seq: 0, items: [] },
      corp: { fdi: 0, jv: 0, mna: 0, divest: 0 },
      actions: []
    };
  }
  function baseProv(G, row) {
    var r = rngFrom(fin(G && G.seed, 0) + "|macroBase|" + row.name);
    var led = row.ledger || {};
    var u = r2(clamp(4.6 + (r() - 0.5) * 2.4, 2.8, 8.2));
    var lfr = Math.round(56 + r() * 5);
    var pop = fin(row.pop, 0);
    var unemployed = Math.round(pop * lfr / 100 * u / 100);
    var k = regionKeyOfName(row.name);
    var gWan0 = Math.max(fin(row.gdp, 1) * 10000, 1);
    var hh0 = Math.round(Math.max(fin(led.residentIncome, 0), gWan0 * 0.70));
    return {
      name: row.name, year: 0, cpi: 100, inflation: r2(1.4 + (r() - 0.5) * 1.2),
      realIncome: hh0, realIncomeYoY: 0, prevResident: hh0, nominalResident: hh0,
      unemployment: u, laborForceRate: lfr, employed: Math.max(0, Math.round(pop * lfr / 100) - unemployed), unemployed: unemployed,
      exports: 0, imports: 0, tradeBalance: 0, tradeOpen: 0,
      investmentRate: 0, consumptionRate: 0, inv: Math.round(gWan0 * 0.38), cons: Math.round(hh0 * 0.74),
      port: isPort(k) ? 1 : 0, logiCost: 0, supplyLinks: 0, supplyDisrupted: 0
    };
  }
  function ensure(G) {
    if (!G) return null;
    var M = G.macro;
    if (!M || typeof M !== "object" || Array.isArray(M)) M = G.macro = blank();
    if (!M.prov || typeof M.prov !== "object" || Array.isArray(M.prov)) M.prov = {};
    if (!M.nation || typeof M.nation !== "object" || Array.isArray(M.nation)) M.nation = {};
    if (typeof M.nation.cpi !== "number") {
      M.nation = { year: 0, provCount: provRows(G).length, cpi: 100, inflation: 0, unemployment: 0,
        exports: 0, imports: 0, tradeBalance: 0, inv: 0, cons: 0, investmentRate: 0, consumptionRate: 0, gdp: 0 };
    }
    if (!M.supply || typeof M.supply !== "object") M.supply = { seq: 0, links: [] };
    if (!Array.isArray(M.supply.links)) M.supply.links = [];
    if (typeof M.supply.seq !== "number") M.supply.seq = 0;
    if (!M.promote || typeof M.promote !== "object") M.promote = { seq: 0, items: [] };
    if (!Array.isArray(M.promote.items)) M.promote.items = [];
    if (typeof M.promote.seq !== "number") M.promote.seq = 0;
    if (!M.corp || typeof M.corp !== "object") M.corp = { fdi: 0, jv: 0, mna: 0, divest: 0 };
    ["fdi", "jv", "mna", "divest"].forEach(function (k) { if (typeof M.corp[k] !== "number") M.corp[k] = 0; });
    if (!Array.isArray(M.actions)) M.actions = [];
    if (typeof M.lastYear !== "number") M.lastYear = 0;
    if (typeof M.year !== "number") M.year = 0;
    provRows(G).forEach(function (row) { if (!M.prov[row.name]) M.prov[row.name] = baseProv(G, row); });
    return M;
  }
  function logAction(G, M, rec) {
    rec.year = fin(G && G.year, 0);
    M.actions.push(rec);
    if (M.actions.length > 240) M.actions.splice(0, M.actions.length - 240);
  }
  /* ---------------- 供应链：同省上下游链接 ---------------- */
  function linkId(a, b) { return "sl:" + a + ">" + b; }
  function ensureSupply(G) {
    var M = ensure(G); if (!M) return null;
    var have = {};
    M.supply.links.forEach(function (l) { have[l.id] = 1; });
    var r = rngFrom(fin(G.seed, 0) + "|supply|" + M.supply.seq);
    provRows(G).forEach(function (row) {
      var ents = (row.enterprises || []).filter(isAlive);
      var downs = ents.filter(function (en) { return DOWN_IND[en.industry]; });
      var ups = ents.filter(function (en) { return UP_IND[en.industry]; });
      if (!ups.length || !downs.length) return;
      downs.forEach(function (to) {
        var cand = ups.filter(function (u) { return u.id !== to.id; });
        if (!cand.length) return;
        var n = 1 + (r() < 0.36 ? 1 : 0);
        for (var i = 0; i < n && cand.length; i++) {
          var pick = cand[Math.floor(r() * cand.length)];
          var id = linkId(pick.id, to.id);
          cand = cand.filter(function (x) { return x.id !== pick.id; });
          if (have[id]) continue;
          have[id] = 1;
          var share = r2(clamp(0.18 + r() * 0.42, 0.15, 0.65));
          M.supply.links.push({
            id: id, prov: row.name, from: pick.id, to: to.id,
            fromName: pick.name, toName: to.name,
            fromInd: pick.industry, toInd: to.industry,
            share: share, status: "active", year: fin(G.year, 0)
          });
          M.supply.seq++;
        }
      });
    });
    /* 32 省各十多家企业，上下游链接上千条；上限留足，别把某几个省的整段链条裁掉 */
    if (M.supply.links.length > 1600) M.supply.links.splice(0, M.supply.links.length - 1600);
    return M.supply;
  }
  function upstreamBroken(G, id) {
    var u = findEnterprise(G, id);
    if (!u) return { broken: true, reason: "上游企业已不在册" };
    if (u.status !== "active") return { broken: true, reason: "上游" + (u.status === "merged" ? "被并购" : u.status === "bankrupt" ? "破产" : "退出经营") };
    if (u.stage === "bankrupt") return { broken: true, reason: "上游破产" };
    if (u.stage === "declining" && fin(u.risk, 0) >= 60) return { broken: true, reason: "上游困难限产" };
    if (fin(u.risk, 0) >= 72 && fin(u.profit, 0) < 0) return { broken: true, reason: "上游资金链紧张" };
    return { broken: false, reason: "" };
  }
  function evalSupply(G, M) {
    var out = {};
    M.supply.links.forEach(function (l) {
      var chk = upstreamBroken(G, l.from);
      l.status = chk.broken ? "disrupted" : "active";
      l.reason = chk.reason || "";
      l.year = fin(G.year, 0);
      if (chk.broken) {
        var to = findEnterprise(G, l.to);
        if (to && to.status === "active") {
          to.supplyCut = r3(clamp(fin(to.supplyCut, 0) - (0.025 + l.share * 0.05), -0.12, 0));
          to.supplyRisk = Math.round(clamp(fin(to.supplyRisk, 0) + 3 + l.share * 9, 0, 30));
        }
      }
      var p = out[l.prov] || (out[l.prov] = { links: 0, disrupted: 0 });
      p.links++; if (chk.broken) p.disrupted++;
    });
    return out;
  }

  /* ---------------- 企业涉外生命周期：fdi / jv / mna / divest ---------------- */
  function exportShareOf(G, en) {
    if (typeof en.exportShare === "number") return en.exportShare;
    var base = EXPORT_PROP[en.industry] || 0.08;
    var r = rngFrom(fin(G.seed, 0) + "|xs|" + en.id);
    en.exportShare = r2(clamp(base * (0.35 + r() * 1.25), 0.01, 0.65));
    return en.exportShare;
  }
  function pushCorp(en, year, type, note, extra) {
    if (!Array.isArray(en.corpActions)) en.corpActions = [];
    var rec = { year: year, type: type, note: note };
    if (extra) for (var k in extra) rec[k] = extra[k];
    en.corpActions.push(rec);
    if (en.corpActions.length > 16) en.corpActions.splice(0, en.corpActions.length - 16);
    return rec;
  }
  function bumpLedger(row, key, n) {
    if (!row || !row.ledger) { if (row) row.ledger = {}; else return; }
    row.ledger[key] = Math.round(fin(row.ledger[key], 0) + (n || 1));
  }
  function applyCorpAction(G, type, en, row, opts) {
    opts = opts || {};
    var M = ensure(G), year = fin(G.year, 0);
    if (!en) return { ok: false, msg: "找不到目标企业" };
    if (type === "fdi") {
      var add = opts.share !== undefined ? opts.share : Math.round(32 + rngFrom(fin(G.seed, 0) + "|fdi|" + en.id + "|" + year)() * 38);
      var before = fin(en.foreignShare, 0);
      en.foreignShare = Math.round(clamp(before + add, 0, 100));
      en.ownership = "foreign";
      en.foreignFrom = en.foreignFrom || FDI_SRC[hashStr(String(en.id) + year) % FDI_SRC.length];
      en.invest = Math.round(fin(en.invest, 0) * 1.12);
      en.risk = clamp(fin(en.risk, 0) - 4, 0, 100);
      pushCorp(en, year, "fdi", en.foreignFrom + "增资入股 " + en.foreignShare + "%（" + (en.foreignShare - before) + " 个百分点）");
      bumpLedger(row, "fdiIn", 1);
      M.corp.fdi++;
      logAction(G, M, { prov: en.prov, type: "fdi", entId: en.id, entName: en.name, note: en.name + " 引进" + en.foreignFrom + "，外资持股 " + en.foreignShare + "%" });
      return { ok: true, msg: en.name + " 引进" + en.foreignFrom + "，外资持股升至 " + en.foreignShare + "%", en: en };
    }
    if (type === "jv") {
      if (fin(en.foreignShare, 0) >= 50) return { ok: false, msg: en.name + " 外资持股已过半，无需再设合资" };
      var sh = opts.share !== undefined ? opts.share : Math.round(30 + rngFrom(fin(G.seed, 0) + "|jv|" + en.id + "|" + year)() * 18);
      en.foreignShare = Math.round(clamp(sh, 10, 49));
      en.ownership = "jv";
      en.foreignFrom = en.foreignFrom || FDI_SRC[hashStr(String(en.id) + "jv") % FDI_SRC.length];
      en.invest = Math.round(fin(en.invest, 0) * 1.08);
      en.risk = clamp(fin(en.risk, 0) - 2, 0, 100);
      pushCorp(en, year, "jv", "与" + en.foreignFrom + "合资，外资持股 " + en.foreignShare + "%");
      bumpLedger(row, "jvCount", 1);
      M.corp.jv++;
      logAction(G, M, { prov: en.prov, type: "jv", entId: en.id, entName: en.name, note: en.name + " 改组为合资企业，" + en.foreignFrom + "持股 " + en.foreignShare + "%" });
      return { ok: true, msg: en.name + " 改组为合资企业，外资持股 " + en.foreignShare + "%", en: en };
    }
    if (type === "mna") {
      var tgt = opts.targetId ? findEnterprise(G, opts.targetId) : null;
      if (!tgt) {
        var pool = allEnts(G).filter(function (x) { return x.prov === en.prov && x.id !== en.id && isAlive(x) && x.industry === en.industry; });
        pool.sort(function (a, b) { return fin(a.revenue, 0) - fin(b.revenue, 0); });
        tgt = pool[0] || null;
      }
      if (!tgt || tgt.id === en.id || tgt.status !== "active") return { ok: false, msg: "没有可并购的同省同业标的" };
      if (fin(tgt.revenue, 0) > fin(en.revenue, 0) * 1.6) return { ok: false, msg: tgt.name + " 体量过大，暂无力并购" };
      /* 先取标的的存量再注销：原来先清员工再相加，员工数永远不增长 */
      var tgtEmp = fin(tgt.employees, 0), tgtInv = fin(tgt.invest, 0), tgtRev = fin(tgt.revenue, 0);
      tgt.status = "merged"; tgt.mergedInto = en.id; tgt.mergedYear = year;
      tgt.stage = "merged"; tgt.employees = 0; tgt.tax = 0;
      en.employees = Math.round(fin(en.employees, 0) + tgtEmp * 0.75);
      en.invest = Math.round(fin(en.invest, 0) + tgtInv * 0.65);
      en.revenue = Math.round(fin(en.revenue, 0) + tgtRev * 0.7);
      if (!Array.isArray(en.subsidiaries)) en.subsidiaries = [];
      en.subsidiaries.push({ id: tgt.id, name: tgt.name, year: year });
      pushCorp(en, year, "mna", "并购" + tgt.name + "，承接其产能与员工");
      pushCorp(tgt, year, "mna", "被" + en.name + "并购，法人注销");
      bumpLedger(row, "mnaCount", 1);
      M.corp.mna++;
      logAction(G, M, { prov: en.prov, type: "mna", entId: en.id, entName: en.name, targetId: tgt.id, targetName: tgt.name, note: en.name + " 并购 " + tgt.name });
      return { ok: true, msg: en.name + " 并购 " + tgt.name + "，产能与员工并入母公司", en: en, target: tgt };
    }
    if (type === "divest") {
      if (fin(en.foreignShare, 0) <= 0) return { ok: false, msg: en.name + " 没有外资股份，无资可撤" };
      var was = en.foreignShare;
      en.foreignShare = 0; en.ownership = "domestic";
      en.invest = Math.round(fin(en.invest, 0) * 0.85);
      en.risk = clamp(fin(en.risk, 0) + 10, 0, 100);
      en.stage = en.stage === "mature" ? "declining" : en.stage;
      pushCorp(en, year, "divest", "外资股东退出（原持股 " + was + "%），由内资承接");
      bumpLedger(row, "divestCount", 1);
      M.corp.divest++;
      logAction(G, M, { prov: en.prov, type: "divest", entId: en.id, entName: en.name, note: en.name + " 外资退出，原持股 " + was + "%" });
      return { ok: true, msg: en.name + " 外资退出（原持股 " + was + "%），转入内资经营", en: en };
    }
    return { ok: false, msg: "未知的企业行为类型：" + type };
  }
  function autoCorp(G, row, M, r) {
    var year = fin(G.year, 0);
    var ents = (row.enterprises || []).filter(function (en) { return en.status === "active"; });
    if (!ents.length) return;
    var econ = fin(row.dims && row.dims.economy, 50);
    var k = regionKeyOfName(row.name);
    var port = isPort(k) ? 1 : 0;
    var open = clamp((econ - 35) / 60, 0.1, 1);
    /* 外资进入：口岸与开放度越高越容易招来外资 */
    var pFdi = clamp(0.03 + port * 0.12 * open + (econ - 50) * 0.0012, 0.01, 0.22);
    if (r() < pFdi) {
      var ind = IND[Math.floor(r() * IND.length)];
      var en = null;
      try {
        if (HX.economy && HX.economy.foundEnterprise)
          en = HX.economy.foundEnterprise(G.juris, row.name, fin(G.seed, 0) + "|fdi|" + row.name + "|" + year + "|" + ents.length, { industry: ind, scale: 1.0 + r() * 0.9, openedYear: Math.max(1, year - 1), foundedYear: (G.startYear || 2000) + Math.max(0, year - 2) });
      } catch (e) { en = null; }
      if (en) {
        en.ownership = "foreign"; en.foreignShare = Math.round(45 + r() * 50);
        en.foreignFrom = FDI_SRC[Math.floor(r() * FDI_SRC.length)];
        en.status = "active";
        pushCorp(en, year, "fdi", en.foreignFrom + "独资/控股设立，持股 " + en.foreignShare + "%");
        bumpLedger(row, "fdiIn", 1); M.corp.fdi++;
        logAction(G, M, { prov: row.name, type: "fdi", entId: en.id, entName: en.name, note: en.foreignFrom + "在" + row.name + "新设 " + en.name });
        ents.push(en);
      }
    }
    /* 合资：内资企业让出部分股权引入外资 */
    var dom = ents.filter(function (en) { return fin(en.foreignShare, 0) < 20 && en.status === "active"; });
    if (dom.length && r() < clamp(0.05 + port * 0.07 + (econ - 50) * 0.001, 0.02, 0.2)) {
      var je = dom[Math.floor(r() * dom.length)];
      var resj = applyCorpAction(G, "jv", je, row, { share: Math.round(25 + r() * 20) });
      if (!resj.ok) { /* 已跳过 */ }
    }
    /* 并购：成熟/成长企业吃下同省同业小厂 */
    var canBuy = ents.filter(function (en) { return en.status === "active" && (en.stage === "mature" || en.stage === "growing") && en.revenue > 800; });
    if (canBuy.length && r() < clamp(0.04 + (econ - 50) * 0.0012, 0.015, 0.14)) {
      canBuy.sort(function (a, b) { return fin(b.revenue, 0) - fin(a.revenue, 0); });
      var buyer = canBuy[Math.floor(r() * Math.min(3, canBuy.length))];
      applyCorpAction(G, "mna", buyer, row, {});
    }
    /* 撤资：外资/合资企业经营转差或本地景气走低时撤出 */
    var foreign = ents.filter(function (en) { return fin(en.foreignShare, 0) > 0; });
    if (foreign.length && r() < clamp(0.03 + (en2risk(foreign) + (50 - econ)) * 0.0025, 0.01, 0.2)) {
      var fe = foreign[Math.floor(r() * foreign.length)];
      if (fin(fe.risk, 0) >= 45 || econ < 48) applyCorpAction(G, "divest", fe, row, {});
    }
  }
  function en2risk(list) { var s = 0; list.forEach(function (e) { s += fin(e.risk, 0); }); return list.length ? s / list.length : 0; }
  /* ---------------- 玩家操作门槛：职级 / 精力 / 每家每年一次 / 条件 ----------------
     与 UI 同源：界面用 canCorpAct 渲染禁用态，corpAct 再用同一把尺子复核，
     不存在“按钮可点但点了只弹一句错”，也不存在连点复利。 */
  var CORP_ACT_META = {
    fdi: { lvl: 2, energy: 6, label: "引进外资" },
    jv: { lvl: 2, energy: 6, label: "推动合资" },
    mna: { lvl: 3, energy: 10, label: "实施并购" },
    divest: { lvl: 3, energy: 6, label: "有序撤资" }
  };
  function corpLvl(G) {
    var tier = (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "town";
    if (tier === "town" || tier === "county") return 1;
    if (tier === "city") return 2;
    if (tier === "prov") return 3;
    if (tier === "nation") return 4;
    if (tier === "state") return 5;
    return 1;
  }
  function corpLvlName(n) { return ["", "乡镇/县区级", "地市级", "省级", "部委级", "国家级"][n] || ""; }
  function ymOf(G) { return fin(G.year, 0) * 12 + fin(G.month, 1); }
  function corpActUsed(G, en, type) {
    var y = String(fin(G.year, 0));
    return !!(en && en.corpPlayerActs && en.corpPlayerActs[y] && en.corpPlayerActs[y][type]);
  }
  function mnaTargetOf(G, en) {
    if (!en) return null;
    var pool = allEnts(G).filter(function (x) { return x.prov === en.prov && x.id !== en.id && isAlive(x) && x.industry === en.industry; });
    pool.sort(function (a, b) { return fin(a.revenue, 0) - fin(b.revenue, 0); });
    return pool[0] || null;
  }
  function canCorpAct(G, type, en) {
    var M = ensure(G); if (!M) return { ok: false, why: "世界未就绪" };
    var meta = CORP_ACT_META[type];
    if (!meta) return { ok: false, why: "未知的企业行为类型：" + type };
    if (!en) return { ok: false, why: "找不到目标企业" };
    if (en.status !== "active") return { ok: false, why: en.name + " 已不在经营状态" };
    if (corpActUsed(G, en, type)) return { ok: false, why: en.name + " 今年已办理过「" + meta.label + "」，下一年再议" };
    if (corpLvl(G) < meta.lvl) return { ok: false, why: "需" + corpLvlName(meta.lvl) + "及以上职权才能" + meta.label };
    if (fin(G.energy, 0) < meta.energy) return { ok: false, why: "精力不足：「" + meta.label + "」需 " + meta.energy + " 精力（现有 " + Math.round(fin(G.energy, 0)) + "）" };
    if (type === "fdi") {
      if (fin(en.foreignShare, 0) >= 100) return { ok: false, why: en.name + " 外资持股已至 100%，无进一步引资空间" };
    } else if (type === "jv") {
      if (en.ownership === "jv" || fin(en.foreignShare, 0) >= 50) return { ok: false, why: en.name + " 已是合资企业（外资持股 " + Math.round(fin(en.foreignShare, 0)) + "%），无需再改组" };
    } else if (type === "mna") {
      var tgt = mnaTargetOf(G, en);
      if (!tgt) return { ok: false, why: "没有可并购的同省同业标的" };
      if (fin(tgt.revenue, 0) > fin(en.revenue, 0) * 1.6) return { ok: false, why: tgt.name + " 体量过大，暂无力并购" };
      return { ok: true, why: "", target: tgt, energy: meta.energy, lvl: meta.lvl, label: meta.label };
    } else if (type === "divest") {
      if (fin(en.foreignShare, 0) <= 0) return { ok: false, why: en.name + " 没有外资股份，无资可撤" };
    }
    return { ok: true, why: "", energy: meta.energy, lvl: meta.lvl, label: meta.label };
  }
  function corpAct(G, type, entId, opts) {
    var M = ensure(G); if (!M) return { ok: false, msg: "世界未就绪" };
    var en = findEnterprise(G, entId);
    if (!en) return { ok: false, msg: "找不到企业" };
    var row = provRow(G, en.prov);
    if (!row) return { ok: false, msg: "找不到所属省份" };
    var can = canCorpAct(G, type, en);
    if (!can.ok) return { ok: false, msg: can.why };
    var res = applyCorpAction(G, type, en, row, opts);
    if (res.ok) {
      G.energy = clamp(fin(G.energy, 0) - can.energy, 0, 100);
      var y = String(fin(G.year, 0));
      if (!en.corpPlayerActs) en.corpPlayerActs = {};
      if (!en.corpPlayerActs[y]) en.corpPlayerActs[y] = {};
      en.corpPlayerActs[y][type] = 1;
      res.msg = res.msg + "（耗 " + can.energy + " 精力）";
      res.energy = can.energy;
    }
    return res;
  }
  /* ---------------- 招商全流程：线索→洽谈→签约→落地→达产→退出 ---------------- */
  var PROMOTE_STAGES = ["lead", "talk", "sign", "land", "ramp", "exit"];
  var PROMOTE_CN = { lead: "线索", talk: "洽谈", sign: "签约", land: "落地", ramp: "达产", exit: "退出" };
  var PROMOTE_NEXT = { lead: "talk", talk: "sign", sign: "land", land: "ramp", ramp: "exit" };
  var PROMOTE_ACT = { lead: "推进洽谈", talk: "正式签约", sign: "落地建厂", land: "推进达产", ramp: "结项退出" };
  function prunePromote(M) {
    var items = M.promote.items;
    if (items.length <= 50) return;
    var exited = items.filter(function (x) { return x.status === "exited"; });
    exited.sort(function (a, b) { return fin(a.exitYear, 0) - fin(b.exitYear, 0); });
    var drop = {};
    var over = items.length - 50 + 3;
    for (var i = 0; i < Math.min(over, exited.length); i++) drop[exited[i].id] = 1;
    M.promote.items = items.filter(function (x) { return !drop[x.id]; });
  }
  var PROMOTE_ADD_ENERGY = 5, PROMOTE_STEP_ENERGY = 6, PROMOTE_OPEN_MAX = 8;
  function canAddLead(G) {
    var M = ensure(G); if (!M) return { ok: false, why: "世界未就绪" };
    var ym = ymOf(G);
    if (M.promote.lastAddYM === ym) return { ok: false, why: "本月已新增过招商线索，下个月再议" };
    var open = M.promote.items.filter(function (x) { return x.status === "open"; }).length;
    if (open >= PROMOTE_OPEN_MAX) return { ok: false, why: "在办招商项目已有 " + open + " 个，先推进或结项再增线索" };
    if (fin(G.energy, 0) < PROMOTE_ADD_ENERGY) return { ok: false, why: "精力不足：新增线索需 " + PROMOTE_ADD_ENERGY + " 精力" };
    return { ok: true, why: "", energy: PROMOTE_ADD_ENERGY };
  }
  function addLead(G, opts) {
    opts = opts || {};
    var M = ensure(G); if (!M) return null;
    if (!opts.auto) {
      var gate = canAddLead(G);
      if (!gate.ok) return null;
    }
    var rows = provRows(G); if (!rows.length) return null;
    var prov = opts.prov || (root.WORLD && root.WORLD.province) || rows[0].name;
    var row = provRow(G, prov); if (!row) return null;
    var seq = ++M.promote.seq, id = "pm:" + seq;
    var r = rngFrom(fin(G.seed, 0) + "|pm|" + id);
    var ind = opts.industry && IND.indexOf(opts.industry) >= 0 ? opts.industry : IND[Math.floor(r() * IND.length)];
    var name = opts.name || (PM_A[Math.floor(r() * PM_A.length)] + PM_B[Math.floor(r() * PM_B.length)] + "项目");
    var city = opts.city || null;
    if (!city) {
      try {
        var cs = (G.juris.city && G.juris.city.list || []).filter(function (x) { return !x.isNation; });
        if (cs.length) city = cs[Math.floor(r() * cs.length)].name;
      } catch (e) { }
    }
    var item = {
      id: id, name: name, industry: ind, industryName: IND_CN[ind],
      scale: r2(0.8 + r() * 0.7), prov: prov, city: city,
      stage: "lead", status: "open", createdYear: fin(G.year, 0),
      history: [{ stage: "lead", year: fin(G.year, 0), note: "列入招商线索" }],
      entId: null, entName: null, signedYear: 0, landYear: 0, rampYear: 0, exitYear: 0, note: "列入招商线索"
    };
    M.promote.items.push(item);
    logAction(G, M, { prov: prov, type: "pm:lead", itemId: id, note: "新增招商线索：" + name + "（" + IND_CN[ind] + "）" });
    prunePromote(M);
    if (!opts.auto) {
      G.energy = clamp(fin(G.energy, 0) - PROMOTE_ADD_ENERGY, 0, 100);
      M.promote.lastAddYM = ymOf(G);
    }
    return item;
  }
  function canAdvancePromote(G, id) {
    var M = ensure(G); if (!M) return { ok: false, why: "世界未就绪" };
    var item = M.promote.items.filter(function (x) { return x.id === id; })[0];
    if (!item) return { ok: false, why: "找不到招商项目" };
    if (item.stage === "exit" || item.status === "exited") return { ok: false, why: item.name + " 已退出招商流程" };
    if (item.lastStepYM === ymOf(G)) return { ok: false, why: item.name + " 本月已推进过一轮，下个月再谈" };
    if (fin(G.energy, 0) < PROMOTE_STEP_ENERGY) return { ok: false, why: "精力不足：推进一轮需 " + PROMOTE_STEP_ENERGY + " 精力" };
    return { ok: true, why: "", energy: PROMOTE_STEP_ENERGY };
  }
  function advancePromote(G, id, opts) {
    opts = opts || {};
    var M = ensure(G); if (!M) return { ok: false, msg: "世界未就绪" };
    var item = M.promote.items.filter(function (x) { return x.id === id; })[0];
    if (!item) return { ok: false, msg: "找不到招商项目" };
    if (item.stage === "exit" || item.status === "exited") return { ok: false, msg: item.name + " 已退出招商流程" };
    if (!opts.auto) {
      var gate = canAdvancePromote(G, id);
      if (!gate.ok) return { ok: false, msg: gate.why };
      G.energy = clamp(fin(G.energy, 0) - PROMOTE_STEP_ENERGY, 0, 100);
      item.lastStepYM = ymOf(G);
    }
    var next = PROMOTE_NEXT[item.stage], year = fin(G.year, 0);
    var row = provRow(G, item.prov), note = "";
    if (next === "talk") {
      note = "已与投资方建立联系，进入实质洽谈";
    } else if (next === "sign") {
      var econ = fin(row && row.dims && row.dims.economy, 50);
      var rr = rngFrom(fin(G.seed, 0) + "|pmsign|" + item.id + "|" + year + "|" + (item.history.length));
      var meter = Math.round(42 + econ * 0.4 + (isPort(regionKeyOfName(item.prov)) ? 6 : 0) + (rr() - 0.5) * 16);
      if (meter < 42) {
        item.history.push({ stage: "talk", year: year, note: "本轮洽谈诚意不足（" + meter + " 分），继续跟进" });
        item.note = "本轮洽谈未达签约线";
        return { ok: false, msg: item.name + " 本轮洽谈未达签约线（" + meter + " 分），可再推进一次", item: item };
      }
      item.signMeter = meter; item.signedYear = year;
      note = "正式签订投资协议（诚意 " + meter + " 分）";
    } else if (next === "land") {
      if (!HX.economy || !HX.economy.foundEnterprise) return { ok: false, msg: "经济引擎未就绪，无法落地" };
      var old = item.entId ? findEnterprise(G, item.entId) : null;
      if (old && old.status === "active") return { ok: false, msg: "项目已落地为 " + old.name };
      var en = HX.economy.foundEnterprise(G.juris, item.prov, fin(G.seed, 0) + "|pmland|" + item.id + "|" + year,
        { industry: item.industry, scale: item.scale, city: item.city || null, name: item.name, openedYear: year, foundedYear: (G.startYear || 2000) + year - 1 });
      if (!en) return { ok: false, msg: "落地失败：目标省不在辖区表" };
      en.name = item.name; en.industry = item.industry; en.industryName = IND_CN[item.industry];
      en.stage = "new"; en.pmId = item.id; en.pmYear = year;
      item.entId = en.id; item.entName = en.name; item.landYear = year;
      note = en.name + " 注册落地（" + IND_CN[item.industry] + "，" + en.employees + " 人起步）";
      try {
        if (row && row.name === (root.WORLD && root.WORLD.province) && typeof root.entPlaceFill === "function") root.entPlaceFill(row);
      } catch (e) { }
    } else if (next === "ramp") {
      var en2 = item.entId ? findEnterprise(G, item.entId) : null;
      if (!en2 || en2.status !== "active") return { ok: false, msg: "项目尚未落地或企业已不在营" };
      en2.stage = "mature";
      en2.employees = Math.round(fin(en2.employees, 0) * 1.25);
      en2.revenue = Math.round(fin(en2.revenue, 0) * 1.18);
      en2.invest = Math.round(fin(en2.invest, 0) * 1.15);
      en2.risk = clamp(fin(en2.risk, 0) - 8, 0, 100);
      item.rampYear = year;
      note = "建成投产并达产，产能与用工扩至设计规模";
    } else if (next === "exit") {
      item.status = "exited"; item.exitYear = year; item.exitReason = opts.reason || "达产验收结项";
      note = item.exitReason;
    }
    item.stage = next; item.note = note;
    item.history.push({ stage: next, year: year, note: note });
    if (item.history.length > 20) item.history.splice(0, item.history.length - 20);
    logAction(G, M, { prov: item.prov, type: "pm:" + next, itemId: item.id, note: item.name + "：" + note });
    return { ok: true, msg: item.name + " → " + PROMOTE_CN[next] + "：" + note, item: item };
  }
  function exitPromote(G, id, reason) {
    var M = ensure(G); if (!M) return { ok: false, msg: "世界未就绪" };
    var item = M.promote.items.filter(function (x) { return x.id === id; })[0];
    if (!item) return { ok: false, msg: "找不到招商项目" };
    if (item.status === "exited" || item.stage === "exit") return { ok: false, msg: item.name + " 已退出" };
    var year = fin(G.year, 0);
    item.stage = "exit"; item.status = "exited"; item.exitYear = year;
    item.exitReason = reason || "主动退出招商跟踪";
    item.note = item.exitReason;
    item.history.push({ stage: "exit", year: year, note: item.exitReason });
    logAction(G, M, { prov: item.prov, type: "pm:exit", itemId: item.id, note: item.name + "：" + item.exitReason });
    return { ok: true, msg: item.name + " 退出招商流程：" + item.exitReason, item: item };
  }
  function promoteAuto(G, M) {
    var year = fin(G.year, 0);
    var wp = (root.WORLD && root.WORLD.province) || "";
    provRows(G).forEach(function (row) {
      var r = rngFrom(fin(G.seed, 0) + "|pmauto|" + row.name + "|" + year);
      var open = M.promote.items.filter(function (x) { return x.prov === row.name && x.status === "open"; }).length;
      if (open >= 3) return;
      var econ = fin(row.dims && row.dims.economy, 50);
      var port = isPort(regionKeyOfName(row.name)) ? 1 : 0;
      var chance = clamp(0.18 + (econ - 50) * 0.003 + port * 0.12, 0.06, 0.48);
      if ((open === 0 && row.name === wp) || r() < chance) addLead(G, { prov: row.name });
    });
  }
  function onNegoResult(G, info) {
    var M = ensure(G); if (!M) return null;
    info = info || {};
    var year = fin(G.year, 0);
    var item = null;
    if (M._negoItem) {
      item = M.promote.items.filter(function (x) { return x.id === M._negoItem; })[0] || null;
      M._negoItem = null;
    }
    var wp = (root.WORLD && root.WORLD.province) || "";
    if (!item && wp) {
      var cands = M.promote.items.filter(function (x) {
        return x.prov === wp && x.status === "open" && (x.stage === "talk" || x.stage === "lead");
      });
      cands.sort(function (a, b) { return (b.stage === "talk" ? 1 : 0) - (a.stage === "talk" ? 1 : 0); });
      item = cands[0] || null;
    }
    var landed = !!info.landed, signed = !!info.signed || landed;
    if (!signed) {
      if (item && item.stage === "talk") {
        item.history.push({ stage: "talk", year: year, note: "本轮招商谈判未成（诚意 " + fin(info.meter, 0) + " 分），继续跟进" });
        item.note = "本轮谈判未成";
      }
      return item;
    }
    if (!item) {
      item = addLead(G, { prov: wp || provRows(G)[0] && provRows(G)[0].name, name: info.company || "招商项目" });
      if (!item) return null;
    }
    item.entId = info.entId || item.entId || null;
    item.entName = info.company || item.name;
    item.signedYear = year;
    if (item.stage === "lead") {
      item.stage = "talk";
      item.history.push({ stage: "talk", year: year, note: "招商谈判接洽" });
    }
    item.stage = "sign";
    item.history.push({ stage: "sign", year: year, note: "谈判签约（诚意 " + fin(info.meter, 0) + " 分）" });
    if (landed) {
      item.stage = "land"; item.landYear = year;
      item.history.push({ stage: "land", year: year, note: "签约落地：" + (item.entName || item.name) });
    }
    item.note = landed ? "谈判签约并落地" : "签订框架协议，待正式落地";
    logAction(G, M, { prov: item.prov, type: "pm:" + item.stage, itemId: item.id, note: item.name + "：" + item.note });
    return item;
  }
  function bindPromote(G, id) {
    var M = ensure(G); if (!M) return false;
    M._negoItem = id || null;
    return !!id;
  }

  /* 外部气候：只认当年由 HX.intlSim 折算出来的那一份（外需 / 关税 / 协定 / 制裁 / 能源粮价 / 汇率 / 外资 / 信心） */
  /* 潜在增速（0.21.1）：人均产出离前沿越远，追赶越快；到了前沿只剩前沿自己的速度。
     前沿取本作世界里的高收入国（开局现价人均约 30 万，实际年增 2%）。人均用不变价（扣 CPI）比，
     通胀泡不掉「差距」。名义增速 = 实际 × 物价：与各国现价口径、本省账本的现价口径一致。
     这里给的是「净基准」：在施政策、投资消费偏离、资源与交通红利是各地按治理水平另外拿到的
     加成（正常经营一年合计约 2.5 个百分点，见 econGrowth / policy / macro），所以净基准要把它扣掉——
     开局不变价人均 7.75 万时净基准约 2.3%，加上加成实际增速约 4.5%–5.5%；
     到了前沿净基准 −0.5%，加成照拿，实际增速约 2%，正好是前沿自己的速度。 */
  /* 0.93.137 内生宏观景气周期（7~12 年复合波）+ 正向前沿收敛（修复负不动点） */
  var FRONTIER_PC = 32, FRONTIER_G = 0.6, CONV_W = 1.4;
  function macroCycle(G) {
    var y = Math.max(1, fin(G && G.year, 1));
    var sd = fin(G && G.seed, 1);
    var ph1 = ((sd % 97) / 97) * Math.PI * 2;
    var ph2 = ((sd % 53) / 53) * Math.PI * 2;
    var wave = Math.sin(y * 0.62 + ph1) * 0.65 + Math.cos(y * 0.27 + ph2) * 0.35;
    wave = r2(clamp(wave, -1, 1));
    var phase = wave >= 0.45 ? "过热" : (wave >= 0.05 ? "扩张" : (wave <= -0.45 ? "收缩" : "放缓"));
    return { wave: wave, phase: phase };
  }
  function potential(G) {
    var M = ensure(G);
    var cyc = macroCycle(G);
    if (!G) return { real: 2.3, nom: 2.3, infl: 0, pc: 0, frontier: FRONTIER_PC, gap: 1.35, cycle: cyc };
    var gdp = 0, pop = 0;
    provRows(G).forEach(function (r) { gdp += fin(r.gdp, 0); pop += fin(r.pop, 0); });
    var n = M.nation || {}, cpi = fin(n.cpi, 100) || 100;
    var pc = pop > 0 ? gdp / pop / (cpi / 100) : 0;
    var t = Math.max(0, fin(G.year, 1) - 1);
    var frontier = FRONTIER_PC * Math.pow(1 + FRONTIER_G / 100, t);
    var gap = pc > 0.05 ? clamp(Math.log(frontier / pc), -0.8, 1.8) : 1.2;
    var real = clamp(FRONTIER_G + CONV_W * gap + cyc.wave * 1.4, -1.5, 6.2);
    var infl = clamp(fin(n.inflation, 3), -2, 25);
    return { real: r1(real), nom: r1((1 + real / 100) * (1 + infl / 100) * 100 - 100), infl: infl, pc: r1(pc), frontier: r1(frontier), gap: r2(gap), cycle: cyc };
  }
  function extClimate(G) {
    try {
      var I = G && G.intl;
      if (root.HX && HX.intlSim && I && I.climate && I.climate.y === fin(G.year, 0) && typeof I.climate.net === "number") return I.climate;
    } catch (e) { }
    return null;
  }

  /* ---------------- 年度推进：宏观账本 + 供应链 + 企业生命周期 + 招商线索 ---------------- */
  /* ---------------- 单品市场：五类大宗商品供需出清与行业构成（31.5-4 / 31.5-6） ---------------- */
  var GOODS = [
    { k: "food", n: "粮食", w: 0.28, inds: { agri: 1 } },
    { k: "energy", n: "能源", w: 0.14, inds: { energy: 1 } },
    { k: "build", n: "建材", w: 0.18, inds: { manufacture: 1 } },
    { k: "light", n: "日用消费品", w: 0.24, inds: { manufacture: 0.5, service: 1 } },
    { k: "equip", n: "装备与电子", w: 0.16, inds: { tech: 1, manufacture: 0.4 } }
  ];
  var IND_K = ["manufacture", "service", "agri", "energy", "tech"];
  var IND_N = { manufacture: "制造", service: "服务", agri: "农业", energy: "能源", tech: "科技" };
  function escG(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  /* 供给看本省企业营收的行业构成，需求看人口、投资、消费与出口；价格按缺口往均衡回归；
     贸易开放度大于 1 时，行业构成逐年往出口占比高的行业挪（31.5-6）。 */
  function goodsClear(eList, payroll, gdp, pop, ext, tradeOpen, prevLed) {
    var gWan = Math.max(1, gdp * 10000);
    var pg = (prevLed && prevLed.goods) || null;
    var prevInvRate = clamp(fin(prevLed && prevLed.investmentRate, 0.35), 0.05, 0.9);
    var prevConsRate = clamp(fin(prevLed && prevLed.consumptionRate, 0.55), 0.2, 0.95);
    var expRate = clamp(fin(prevLed && prevLed.exports, 0) / gWan, 0, 0.6);
    var popK = clamp(pop / 1000, 0.05, 9);
    var indRev = {}, indExp = {}, totRev = 0, totExp = 0;
    eList.forEach(function (x) {
      var ind = x.en.industry || "service";
      var rv = Math.max(0, fin(x.en.revenue, 0));
      indRev[ind] = (indRev[ind] || 0) + rv; totRev += rv;
      var ex = rv * fin(x.shr, 0);
      indExp[ind] = (indExp[ind] || 0) + ex; totExp += ex;
    });
    var led = { goods: {}, index: 100, infl: 0, indMix: {}, indShift: "", indShiftPct: 0 };
    var wsum = 0, psum = 0, shiftSum = 0;
    GOODS.forEach(function (g1) {
      var supShare = 0;
      Object.keys(g1.inds).forEach(function (ind) {
        supShare += (totRev > 0 ? (indRev[ind] || 0) / totRev : 0.2) * g1.inds[ind];
      });
      var sup = clamp(12 + supShare * 88, 8, 100);
      var dem;
      if (g1.k === "food") dem = 34 + popK * 9 + (ext ? clamp((ext.food - 100) * 0.35, -8, 8) : 0);
      else if (g1.k === "energy") dem = 28 + prevInvRate * 70 + (ext ? clamp((ext.energy - 100) * 0.3, -10, 10) : 0);
      else if (g1.k === "build") dem = 22 + prevInvRate * 95;
      else if (g1.k === "light") dem = 28 + prevConsRate * 55 + clamp(payroll / gWan * 45, 0, 22);
      else dem = 22 + expRate * 95 + prevInvRate * 26 + (ext ? clamp(ext.demand * 1.1, -8, 8) : 0);
      dem = clamp(dem, 8, 120);
      var p0 = pg && pg[g1.k] ? fin(pg[g1.k].p, 100) : 100;
      var gap = (dem - sup) / Math.max(20, sup);
      var p1 = r1(clamp(p0 * (1 + 0.4 * gap), 55, 190));
      led.goods[g1.k] = { n: g1.n, s: Math.round(sup), d: Math.round(dem), p: p1 };
      var chg = p0 > 0 ? p1 / p0 - 1 : 0;
      wsum += g1.w; psum += g1.w * p1; shiftSum += g1.w * chg;
    });
    led.index = r1(wsum > 0 ? psum / wsum : 100);
    led.infl = r2(clamp(shiftSum * 100, -8, 12));
    /* 行业构成：基数沿用上年构成（首次按企业营收占比），再往出口占比高的行业逐年推移 */
    var base = {}, hasBase = !!(prevLed && prevLed.indMix && typeof prevLed.indMix.manufacture === "number");
    IND_K.forEach(function (k) {
      base[k] = hasBase ? clamp(fin(prevLed.indMix[k], 0.2), 0.02, 0.75) : (totRev > 0 ? (indRev[k] || 0) / totRev : 0.2);
    });
    var open = clamp(tradeOpen - 1, -0.2, 0.35);
    var tilt = 0.16 * open;
    var nm = {}, nsum = 0;
    IND_K.forEach(function (k) {
      var exSh = totExp > 0 ? (indExp[k] || 0) / totExp : 0.2;
      var v = base[k] + tilt * (exSh - base[k]) + (base[k] - 0.2) * 0.02;
      nm[k] = clamp(v, 0.02, 0.75); nsum += nm[k];
    });
    var best = IND_K[0], bestGain = -9;
    IND_K.forEach(function (k) {
      nm[k] = Math.round(nm[k] / Math.max(0.01, nsum) * 1000) / 1000;
      led.indMix[k] = nm[k];
      var gain = nm[k] - base[k];
      if (gain > bestGain) { bestGain = gain; best = k; }
    });
    led.indShift = bestGain > 0.0005 ? (IND_N[best] || best) : "";
    led.indShiftPct = r2(bestGain * 100);
    return led;
  }
  function goodsHtml(goods, indMix) {
    if (!goods) return "";
    var h = "";
    GOODS.forEach(function (g) {
      var x = goods[g.k]; if (!x) return;
      var gap = x.d - x.s;
      var cls = gap > 8 ? "b" : (gap < -8 ? "g" : "m");
      var pct = Math.round(clamp(x.d / Math.max(1, x.s + x.d) * 100, 2, 98));
      h += '<div class="gd-row"><b>' + escG(x.n || g.n) + '</b>'
        + '<span>供给 ' + x.s + ' · 需求 ' + x.d + '</span>'
        + '<div class="gd-bar"><i class="' + cls + '" style="width:' + pct + '%"></i></div>'
        + '<em>价格指数 ' + x.p + (gap > 0 ? '（偏紧）' : (gap < 0 ? '（偏松）' : '（平衡）')) + '</em></div>';
    });
    if (indMix) {
      h += '<div class="gd-mix"><b>行业构成</b>';
      IND_K.forEach(function (k) {
        var v = fin(indMix[k], 0);
        h += '<span>' + escG(IND_N[k] || k) + ' ' + (Math.round(v * 1000) / 10) + '%</span>';
      });
      h += '</div>';
    }
    return h;
  }
  function yearTick(G) {
    if (!G || !G.juris || !G.juris.prov) return null;
    var M = ensure(G); if (!M) return null;
    var year = fin(G.year, 0);
    var ext = extClimate(G);
    var rows = provRows(G);
    rows.forEach(function (row) {
      if (!row.ledger) row.ledger = {};
      ["fdiIn", "jvCount", "mnaCount", "divestCount", "supplyLinks", "supplyDisrupted"].forEach(function (k) {
        if (typeof row.ledger[k] !== "number") row.ledger[k] = 0;
      });
      (row.enterprises || []).forEach(function (en) {
        en.tradeShock = 0; en.supplyCut = 0; en.supplyRisk = 0;
      });
    });
    /* 物流成本：从交通网络取各省物流成本（若尚未重算则先算一次） */
    var transLogi = {};
    try {
      if (root.HX && HX.transport && HX.transport.ensure) {
        var tr0 = HX.transport.ensure(G);
        if (tr0 && tr0.logi && tr0.logi.prov && Object.keys(tr0.logi.prov).length) transLogi = tr0.logi.prov;
        else if (HX.transport.recomputeLogi) {
          var rl = HX.transport.recomputeLogi(G);
          if (rl && rl.prov) transLogi = rl.prov;
        }
      }
    } catch (errTr) { }
    var supplyStat = evalSupply(G, M);
    ensureSupply(G);
    var nat = { popW: 0, cpiW: 0, infW: 0, uW: 0, labW: 0, exports: 0, imports: 0, inv: 0, cons: 0, gdp: 0 };
    rows.forEach(function (e) {
      var led = e.ledger || (e.ledger = {});
      var prev = M.prov[e.name] || (M.prov[e.name] = baseProv(G, e));
      var r = rngFrom(fin(G.seed, 0) + "|macro|" + e.name + "|" + year);
      var k = regionKeyOfName(e.name);
      var econ = clamp(fin(e.dims && e.dims.economy, 50), 0, 100);
      var pop = fin(e.pop, 0);
      var g = Math.max(1, fin(e.gdp, 1));
      var outG = clamp(fin(led.outputGrowth, 0), -0.2, 0.2);
      var gWan = Math.max(1, g * 10000);
      /* 外部气候的省份敏感度：口岸、企业外向度越高越吃外需；能源企业越多越受能源价格抬举 */
      var eList = [], revAll = 0, wAll = 0, eN = 0, eEnergy = 0;
      (e.enterprises || []).forEach(function (en) {
        if (en.status !== "active") return;
        eN++;
        if (en.industry === "energy") eEnergy++;
        var shr = exportShareOf(G, en);
        var rev = Math.max(0, fin(en.revenue, 0));
        eList.push({ en: en, shr: shr, w: rev * shr });
        revAll += rev; wAll += rev * shr;
      });
      var mixShare = revAll > 0 ? wAll / revAll : 0.12;
      var eShare = eN ? eEnergy / eN : 0;
      var extOpen = clamp(0.55 + mixShare * 1.6 + (isPort(k) ? 0.45 : 0), 0.45, 1.5);
      var extInfl = ext ? ((ext.energy - 100) * 0.018 * (0.7 + 0.3 * (1 - eShare)) + (ext.food - 100) * 0.012) : 0;
      /* 居民部门可支配收入估算：企业工资只是其中一小块，其余由 GDP 口径的家户收入补足（0.70） */
      var payroll = Math.round(Math.max(fin(led.residentIncome, fin(led.payroll, 0)), gWan * 0.70));
      var prevNom = Math.max(1, fin(prev.nominalResident, payroll || 1));
      var wageG = clamp(payroll / prevNom - 1, -0.2, 0.2);
      var defRatio = 0;
      if (fin(led.revenue, 0) > 0 && fin(led.balance, 0) < 0) defRatio = clamp(-fin(led.balance, 0) / led.revenue, 0, 1);

      /* 1) CPI 与通胀（0.21.1 改口径）：预期惯性 + 菲利普斯（失业低于 5.5% 抬物价、高于则压）
         + 财政缺口 + 景气过热 + 输入性成本。原先把名义产出与工资增速整项加进来（9% × 0.22 + 9% × 0.26），
         等于把实际增长也当成通胀，二十年全国物价涨到 3 倍。 */
      var cycWave = macroCycle(G).wave;
      var matDrag = fin(prev.cpi, 100) > 240 ? Math.min(7.0, Math.log(fin(prev.cpi, 100) / 180) * 3.0) : 0;
      var targetInf = 1.4 + cycWave * 2.1 - matDrag + clamp(5.5 - fin(prev.unemployment, 5), -4, 4) * 0.28 + clamp(outG, -0.1, 0.2) * 5.0 + defRatio * 1.8 + (econ - 50) * 0.012 + extInfl + (r() - 0.5) * 0.85;

      /* 2) 物流与口岸：从交通网络取物流成本，口岸省份出口更顺 */
      var logiCost = 0;
      if (k && transLogi[k]) logiCost = fin(transLogi[k].cost, 0);
      var logiRef = logiCost > 0 ? logiCost : 42;
      var logiFactor = clamp((55 - logiRef) / 120, -0.15, 0.3);
      var port = isPort(k) ? 1 : 0;
      var portBonus = port * (0.22 + clamp((60 - logiRef) / 150, -0.08, 0.25));
      var tradeOpen = clamp(0.85 + portBonus + logiFactor * 0.45 + (econ - 50) * 0.003 + (r() - 0.5) * 0.04, 0.55, 1.35);
      /* 单品市场出清（0.93.17）：五类商品供需定价，物价波动按 35% 并入通胀目标后统一结算通胀与物价 */
      var gm = null;
      try { gm = goodsClear(eList, payroll, g, pop, ext, tradeOpen, led); } catch (eG) { gm = null; }
      if (gm) targetInf += clamp(gm.infl * 0.35, -1.2, 1.5);
      var inflation = r2(clamp(fin(prev.inflation, 1.8) * 0.5 + targetInf * 0.5, -1.5, 12));
      var cpi = r2(fin(prev.cpi, 100) * (1 + inflation / 100));
      var realIncome = Math.round(payroll / (cpi / 100));
      var realIncomeYoY = r3(fin(prev.realIncome, 0) > 0 ? realIncome / prev.realIncome - 1 : -inflation / 100);

      /* 3) 进出口：出口按 GDP×行业外向度组合×口岸开放度建模，再按企业外向权重分摊到企业出口额；
         进口按消费+投资派生；同步写入企业下年贸易气候（tradeShock） */
      var exportRatio = clamp(0.08 + mixShare * 0.85 + portBonus * 0.12 + logiFactor * 0.05 +
        (econ - 50) * 0.001 + (r() - 0.5) * 0.02, 0.03, 0.55) * tradeOpen;
      /* 出口量随外需、关税与汇率变动；企业下年的订单气候同步写入 tradeShock */
      var extMult = ext ? clamp(1 + ext.demand * 0.012 * extOpen + ext.tariff * 0.01 - Math.max(0, ext.fx - 100) * 0.0012 * extOpen, 0.7, 1.3) : 1;
      var exports = Math.round(gWan * exportRatio * extMult);
      eList.forEach(function (x) {
        x.en.exportShare = x.shr;
        x.en.exports = wAll > 0 ? Math.round(exports * x.w / wAll) : 0;
        var extShock = ext ? (ext.demand * 0.004 * extOpen * x.shr
          + (x.en.industry === "energy" ? (ext.energy - 100) * 0.0012 : -(ext.energy - 100) * 0.0003)
          + (x.en.industry === "agri" ? (ext.food - 100) * 0.0008 : 0)) : 0;
        x.en.tradeShock = r3(clamp(x.shr * 0.6 * (tradeOpen - 1) * 0.20 + (r() - 0.5) * 0.02 * x.shr * 4 + extShock, -0.06, 0.07));
      });

      /* 4) 失业率：就业变动、破产、景气、通胀与投资共同建模（不拿人数除总人口） */
      var prevU = fin(prev.unemployment, 5);
      var empNow = fin(led.sectorEmployment, 0), jobsYoY = fin(led.jobsYoY, 0);
      var empRate = clamp(jobsYoY / Math.max(1, empNow - jobsYoY), -0.2, 0.2);
      var closed = fin(led.closed, 0), aliveN = Math.max(1, fin(led.alive, 0) + closed);
      var bRate = clamp(closed / aliveN, 0, 0.5);
      var uTarget = 6.5 - cycWave * 1.85 + (50 - econ) * 0.055 + (inflation - 2) * 0.48 + bRate * 16 - empRate * 20 - outG * 9 - (ext ? ext.demand * 0.08 * extOpen : 0) + (r() - 0.5) * 0.65;
      var u = r2(clamp(prevU * 0.62 + uTarget * 0.38, 2.0, 16));
      var lfr = clamp(fin(prev.laborForceRate, 58) + (r() - 0.5) * 0.6, 50, 68);
      var labor = Math.round(pop * lfr / 100);
      var unemployed = Math.round(pop * lfr / 100 * u / 100);
      var employed = Math.max(0, labor - unemployed);

      /* 5) 投资/消费独立建模：政府投资+全社会投资存量；居民可支配收入×边际消费倾向 */
      var govInv = Math.round(gWan * 0.07 * (0.78 + clamp(fin(e.dims && e.dims.finance, 50), 0, 100) / 100 * 0.44));
      var invBase = Math.max(fin(led.investment, 0), gWan * 0.32);
      var invMul = clamp(1 + (econ - 50) * 0.004 + (inflation - 2.2) * 0.008 + (r() - 0.5) * 0.06 - (u - 5.5) * 0.008 + (ext ? ext.fdi * 0.0012 * extOpen : 0), 0.72, 1.32);
      var inv = Math.round(Math.max(0, (invBase + govInv) * invMul));
      var propensity = clamp(0.74 + (5.5 - u) * 0.012 + clamp(realIncomeYoY, -0.08, 0.08) * 0.5 -
        (inflation - 2) * 0.008 + (econ - 50) * 0.0015 + (r() - 0.5) * 0.02, 0.55, 0.88);
      var cons = Math.round(payroll * propensity);
      /* 进口按消费+投资派生，贸易差额与贸易开放度反馈 GDP 增速 */
      var imports = Math.round((cons + inv) *
        clamp(0.19 + port * 0.09 + logiFactor * 0.06, 0.10, 0.40) * (0.9 + (tradeOpen - 1) * 0.5) + exports * 0.12);
      var tradeBalance = exports - imports;
      var invRate = r3(inv / gWan), consRate = r3(cons / gWan);
      var tradeBoost = clamp(tradeBalance / gWan * 0.15, -0.012, 0.012);
      /* 需求偏离：投资率、消费率相对本国常态（0.47 / 0.55）的高低才是加减分——水平本身不另算一层无条件增速 */
      var adjBase = clamp((invRate - 0.47) * 0.10 + (consRate - 0.55) * 0.06 + tradeBoost, -0.012, 0.012);
      /* 外部净影响（协定收益 + 外需 − 制裁/战事拖累）按本省外向度打折后进入增速，上下限 ±3% */
      var extG = ext ? ext.net / 100 * extOpen * 0.6 : 0;
      var growthAdj = clamp(adjBase + extG, -0.03, 0.03);
      e.gdp = Math.round(Math.max(1, g * (1 + growthAdj)) * 10) / 10;

      /* 6) 反馈 dims：贸易/需求→经济活力；实际收入/失业/通胀→民生 */
      if (e.dims) {
        var ecoShift = clamp(tradeBoost * 22 + clamp((invRate - 0.30) * 0.8 + (consRate - 0.55) * 0.5, -0.6, 0.6) * 0.25 + extG * 20, -0.9, 0.9);
        e.dims.economy = clamp(fin(e.dims.economy, 50) + ecoShift, 18, 90);
        var livShift = clamp(realIncomeYoY * 4 - (u - prevU) * 0.5 - Math.max(0, inflation - 3.5) * 0.2 - Math.max(0, extInfl - 0.5) * 0.4, -1.2, 0.8);
        e.dims.livelihood = clamp(fin(e.dims.livelihood, 50) + livShift, 18, 90);
      }

      var ss = supplyStat[e.name] || { links: 0, disrupted: 0 };
      led.growthAdj = Math.round(growthAdj * 1000) / 1000;
      led.cpi = cpi; led.inflation = inflation; led.realIncome = realIncome; led.realIncomeYoY = realIncomeYoY;
      led.unemployment = u; led.laborForceRate = lfr; led.employed = employed; led.unemployed = unemployed;
      led.exports = exports; led.imports = imports; led.tradeBalance = tradeBalance;
      led.exportOpenness = r3(tradeOpen);
      led.investment = inv; led.consumption = cons;
      led.investmentRate = invRate; led.consumptionRate = consRate;
      led.supplyLinks = ss.links; led.supplyDisrupted = ss.disrupted;
      led.extDemand = ext ? r2(ext.demand) : 0; led.extEnergy = ext ? Math.round(ext.energy) : 100; led.extNet = r2(extG * 100);
      if (gm) {
        led.goods = gm.goods; led.goodsIndex = gm.index; led.goodsInfl = gm.infl;
        led.indMix = gm.indMix; led.indShift = gm.indShift; led.indShiftPct = gm.indShiftPct;
      }

      M.prov[e.name] = {
        name: e.name, year: year, cpi: cpi, inflation: inflation,
        realIncome: realIncome, realIncomeYoY: realIncomeYoY, nominalResident: Math.round(payroll),
        unemployment: u, laborForceRate: lfr, employed: employed, unemployed: unemployed,
        exports: exports, imports: imports, tradeBalance: tradeBalance, tradeOpen: r3(tradeOpen),
        investmentRate: invRate, consumptionRate: consRate, inv: inv, cons: cons,
        port: port, logiCost: logiCost, supplyLinks: ss.links, supplyDisrupted: ss.disrupted,
        goods: gm ? gm.goods : null, goodsIndex: gm ? gm.index : 100, goodsInfl: gm ? gm.infl : 0,
        indMix: gm ? gm.indMix : null, indShift: gm ? gm.indShift : ""
      };

      /* 7) 企业涉外行为年度事件（外资/合资/并购/撤资） */
      try { autoCorp(G, e, M, r); } catch (err2) { }

      var w = Math.max(pop, 1);
      nat.popW += w; nat.cpiW += cpi * w; nat.infW += inflation * w;
      nat.uW += u * w * (lfr / 100); nat.labW += w * (lfr / 100);
      nat.exports += exports; nat.imports += imports; nat.inv += inv; nat.cons += cons; nat.gdp += fin(e.gdp, 0);
    });

    try { promoteAuto(G, M); } catch (err3) { }

    var popW = nat.popW || 1, labW = nat.labW || 1, gdpWan = Math.max(1, nat.gdp * 10000);
    M.nation = {
      year: year, provCount: rows.length,
      cpi: r2(nat.cpiW / popW), inflation: r2(nat.infW / popW),
      unemployment: r2(nat.uW / labW),
      exports: Math.round(nat.exports), imports: Math.round(nat.imports),
      tradeBalance: Math.round(nat.exports - nat.imports),
      inv: Math.round(nat.inv), cons: Math.round(nat.cons),
      investmentRate: r3(nat.inv / gdpWan), consumptionRate: r3(nat.cons / gdpWan),
      gdp: Math.round(nat.gdp * 10) / 10,
      cycle: macroCycle(G)
    };
    M.lastYear = year; M.year = year;
    return { year: year, prov: rows.length, nation: M.nation };
  }
  /* ---------------- 只读视图 ---------------- */
  function provView(G, name) {
    var M = ensure(G); if (!M) return null;
    var p = M.prov[name]; if (!p) return null;
    var row = provRow(G, name), led = row && row.ledger || {};
    var out = {};
    for (var k in p) out[k] = p[k];
    out.fdiIn = Math.round(fin(led.fdiIn, 0));
    out.jvCount = Math.round(fin(led.jvCount, 0));
    out.mnaCount = Math.round(fin(led.mnaCount, 0));
    out.divestCount = Math.round(fin(led.divestCount, 0));
    out.corp = { fdi: out.fdiIn, jv: out.jvCount, mna: out.mnaCount, divest: out.divestCount };
    out.portName = p.port ? "沿海口岸" : "内陆";
    return out;
  }
  function nationView(G) {
    var M = ensure(G); if (!M) return null;
    var n = M.nation || {}, out = {};
    ["year", "cpi", "inflation", "unemployment", "exports", "imports", "tradeBalance", "inv", "cons",
      "investmentRate", "consumptionRate", "gdp"].forEach(function (k) { out[k] = fin(n[k], 0); });
    out.cpi = fin(n.cpi, 100);
    out.provCount = fin(n.provCount, provRows(G).length);
    return out;
  }
  function supplyView(G, provName) {
    var M = ensure(G), links = [], active = 0, disrupted = 0;
    (M.supply.links || []).forEach(function (l) {
      if (provName && l.prov !== provName) return;
      var from = findEnterprise(G, l.from), to = findEnterprise(G, l.to);
      var broken = l.status === "disrupted";
      if (broken) disrupted++; else active++;
      links.push({
        id: l.id, prov: l.prov, fromId: l.from, toId: l.to,
        fromName: (from && from.name) || l.fromName || "—", toName: (to && to.name) || l.toName || "—",
        fromInd: l.fromInd, fromIndName: IND_CN[l.fromInd] || l.fromInd,
        toInd: l.toInd, toIndName: IND_CN[l.toInd] || l.toInd,
        share: fin(l.share, 0), status: l.status || "active", reason: l.reason || "", year: l.year || 0
      });
    });
    links.sort(function (a, b) {
      return (b.status === "disrupted" ? 1 : 0) - (a.status === "disrupted" ? 1 : 0) || b.share - a.share;
    });
    return { prov: provName || null, links: links, active: active, disrupted: disrupted, total: links.length };
  }
  function promoteView(G, provName) {
    var M = ensure(G), items = [], counts = {}, open = 0;
    PROMOTE_STAGES.forEach(function (s) { counts[s] = 0; });
    (M.promote.items || []).forEach(function (it) {
      if (provName && it.prov !== provName) return;
      var act = it.status === "open" ? (PROMOTE_ACT[it.stage] || "推进") : "";
      items.push({
        id: it.id, name: it.name, industry: it.industry,
        industryName: it.industryName || IND_CN[it.industry] || it.industry,
        prov: it.prov, city: it.city || "", scale: it.scale,
        stage: it.stage, stageName: PROMOTE_CN[it.stage] || it.stage, status: it.status,
        nextStage: PROMOTE_NEXT[it.stage] || "", actionLabel: act,
        nextLabel: it.stage === "talk" ? "招商谈判" : act,
        entId: it.entId || null, entName: it.entName || "",
        createdYear: it.createdYear || 0, signedYear: it.signedYear || 0, landYear: it.landYear || 0,
        rampYear: it.rampYear || 0, exitYear: it.exitYear || 0, exitReason: it.exitReason || "",
        note: it.note || "", history: (it.history || []).slice(-6)
      });
    });
    items.sort(function (a, b) {
      return (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) || (b.createdYear - a.createdYear);
    });
    items.forEach(function (x) {
      if (counts[x.stage] !== undefined) counts[x.stage]++;
      if (x.status === "open") open++;
    });
    return { prov: provName || null, items: items, counts: counts, open: open, total: items.length };
  }
  function corpView(G, provName) {
    var M = ensure(G), row = provName ? provRow(G, provName) : null, led = row && row.ledger || {};
    var acts = (M.actions || []).filter(function (a) {
      return (a.type === "fdi" || a.type === "jv" || a.type === "mna" || a.type === "divest") && (!provName || a.prov === provName);
    }).slice(-10).reverse();
    var ents = [];
    if (row) (row.enterprises || []).forEach(function (en) {
      if (en.status === "active" && (fin(en.foreignShare, 0) > 0 || (en.corpActions && en.corpActions.length)))
        ents.push({
          id: en.id, name: en.name, ownership: en.ownership || "domestic",
          foreignShare: Math.round(fin(en.foreignShare, 0)), foreignFrom: en.foreignFrom || "",
          subsidiaries: en.subsidiaries || []
        });
    });
    return {
      counts: {
        fdi: Math.round(fin(led.fdiIn, 0)), jv: Math.round(fin(led.jvCount, 0)),
        mna: Math.round(fin(led.mnaCount, 0)), divest: Math.round(fin(led.divestCount, 0))
      },
      actions: acts, foreignEnts: ents
    };
  }
  /* 企业→地图定位：返回可直接赋给 G.mapSel 的选中格（省/市/县/镇/村五级） */
  function locate(G, entId) {
    var en = findEnterprise(G, entId); if (!en) return null;
    var regs = regions();
    var k = regionKeyOfName(en.prov);
    if (!k) k = (root.WORLD && root.WORLD.home) || "P06";
    var p = regs.filter(function (x) { return x.k === k; })[0] || {};
    var sel = { k: k, d: 1, city: null, county: null, town: null, village: null, focusEnt: entId, focusName: en.name };
    if (en.city) {
      sel.city = en.city;
      if (en.county) {
        sel.county = en.county;
        if (en.town) { sel.town = en.town; sel.d = 3; } else sel.d = 2;
      }
    } else sel.city = p.cap || null;
    if (en.village && sel.town) { sel.village = en.village; sel.d = 4; }
    return sel;
  }
  function selfTest(G) {
    var f = [];
    try {
      if (!G) return ["G 为空"];
      var M = ensure(G);
      if (!M) return ["HX.macro.ensure 返回空"];
      var rows = provRows(G);
      if (!rows.length) f.push("没有省级辖区行");
      rows.forEach(function (row) {
        var p = M.prov[row.name];
        if (!p) { f.push(row.name + " 缺宏观账"); return; }
        ["cpi", "inflation", "unemployment", "exports", "imports", "investmentRate", "consumptionRate"].forEach(function (k) {
          if (typeof p[k] !== "number" || isNaN(p[k])) f.push(row.name + "." + k + " 非数");
        });
        if (M.lastYear > 0) {
          var led = row.ledger || {};
          ["cpi", "inflation", "unemployment", "exports", "imports", "investmentRate", "consumptionRate"].forEach(function (k) {
            if (typeof led[k] !== "number" || isNaN(led[k])) f.push(row.name + " 账本缺 " + k);
          });
        }
      });
      if (!M.nation || typeof M.nation.cpi !== "number") f.push("nation.cpi 非数");
      var ids = {};
      (M.supply.links || []).forEach(function (l) {
        if (ids[l.id]) f.push("供应链重复链接 " + l.id);
        ids[l.id] = 1;
        if (!l.from || !l.to || l.from === l.to) f.push("供应链链接无效 " + l.id);
        if (l.status !== "active" && l.status !== "disrupted") f.push("供应链状态无效 " + l.id);
      });
      (M.promote.items || []).forEach(function (it) {
        if (PROMOTE_STAGES.indexOf(it.stage) < 0) f.push("招商阶段无效 " + it.id + "=" + it.stage);
        if (it.status !== "open" && it.status !== "exited") f.push("招商状态无效 " + it.id);
        if (it.stage === "exit" && it.status !== "exited") f.push("招商退出未结项 " + it.id);
      });
      if (M.corp && typeof M.corp.fdi !== "number") f.push("corp 计数缺失");
    } catch (e) { f.push("异常:" + (e && e.message || e)); }
    return f;
  }

  var API = {
    ensure: ensure, yearTick: yearTick, ensureSupply: ensureSupply, evalSupply: evalSupply, extClimate: extClimate, potential: potential, cycle: macroCycle,
    findEnterprise: findEnterprise, exportShareOf: exportShareOf,
    corpAct: corpAct, applyCorpAction: applyCorpAction,
    canCorpAct: canCorpAct, CORP_ACT_META: CORP_ACT_META, corpLvl: corpLvl,
    addLead: addLead, advancePromote: advancePromote, exitPromote: exitPromote,
    canAddLead: canAddLead, canAdvancePromote: canAdvancePromote,
    onNegoResult: onNegoResult, bindPromote: bindPromote, promoteAuto: promoteAuto,
    locate: locate, provView: provView, nationView: nationView, supplyView: supplyView,
    promoteView: promoteView, corpView: corpView, selfTest: selfTest,
    STAGES: PROMOTE_STAGES, STAGE_CN: PROMOTE_CN, IND_CN: IND_CN,
    _rngFrom: rngFrom, _hashStr: hashStr,
    goodsHtml: goodsHtml, GOODS: GOODS, IND_N: IND_N
  };
  root.HX = root.HX || {};
  root.HX.macro = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
