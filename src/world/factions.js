/* ============================================================
   HX.factions —— 派系纲领与联盟博弈（V13 第六部分深化）
   ------------------------------------------------------------
   只读聚合既有数据（G.world.npcs / G.policy / G.rel / G.factionLedger），
   不新增存档字段：
     · 五派纲领：主张、偏好政策、忌讳政策、底线、口号
     · 实力：在册人数与占比、近一年转入/转出
     · 态度：对在施政策「支持 / 抵触」逐项列出
     · 联盟：两两合流指数（纲领底分 + 在施政策满意度 + 近年人员渗透）
     · 年度钩子 tick()：出现「合流」时写入 factionLedger 与年报，并推风闻
   挂载：window.HX.factions，入口 G.screen='factions'
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  var PLATFORM = {
    dev: {
      motto: "把蛋糕做大，别的才有得谈",
      planks: ["增速与项目优先，GDP 是硬道理", "招商引资、基建先行，先把盘子做大", "反对以环保、安全名义拖慢项目进度"],
      prefer: ["p_industry", "p_infra", "p_rail", "p_tech", "p_tax_cut", "p_consumption", "p_trade"],
      avoid: ["p_green", "p_energy"],
      bottoms: ["keep_job"],
      color: "#8C3A2B"
    },
    stab: {
      motto: "不出事，就是最大的政绩",
      planks: ["安全生产、信访维稳压倒一切", "宁可慢一点，不能出乱子", "重大决策先看风险，再看收益"],
      prefer: ["p_safety", "p_food", "p_admin", "p_finance_risk"],
      avoid: ["p_rail"],
      bottoms: ["no_death", "no_riot", "keep_job"],
      color: "#27384B"
    },
    live: {
      motto: "账要算到老百姓身上",
      planks: ["教育、医疗、养老、住房是硬支出", "口碑比数字重要", "反对只算财政账、不算民生账"],
      prefer: ["p_edu", "p_health", "p_housing", "p_childcare", "p_pension", "p_population", "p_consumption"],
      avoid: ["p_industry"],
      bottoms: ["no_riot", "keep_job"],
      color: "#2F6B4F"
    },
    eco: {
      motto: "红线就是红线",
      planks: ["生态指标一票否决", "污染防治与能源转型优先", "高耗能高排放项目一律从严"],
      prefer: ["p_green", "p_energy", "p_tech"],
      avoid: ["p_industry", "p_infra"],
      bottoms: ["no_env"],
      color: "#3E6E8E"
    },
    prag: {
      motto: "先算账，再表态",
      planks: ["方案可行、财政可持续比口号重要", "不站队，看数据与执行力", "反对为表态上马无钱无人的项目"],
      prefer: ["p_admin", "p_soe", "p_finance_risk", "p_tax_cut", "p_tech"],
      avoid: ["p_consumption", "p_childcare"],
      bottoms: ["no_debt"],
      color: "#8A6A2F"
    }
  };

  /* 两两底分（对称）：正为亲近，负为角力 */
  var BASE = {
    "dev|prag": 0.55, "dev|live": -0.35, "dev|eco": -0.65, "dev|stab": 0.15,
    "stab|prag": 0.40, "stab|live": -0.25, "stab|eco": 0.10,
    "live|eco": 0.30, "live|prag": 0.10, "eco|prag": 0.15
  };
  function pairKey(a, b) { return a < b ? (a + "|" + b) : (b + "|" + a); }

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function pct(x) { return Math.round(fin(x, 0) * 100) + "%"; }

  function F() { return root.FACTIONS || {}; }
  function KEYS() { return root.FACTION_KEYS || ["dev", "stab", "live", "eco", "prag"]; }
  function facName(k) { var f = F()[k]; return f ? f.n : k; }
  function homeOf(k) { var f = F()[k]; return (f && f.home) ? f.home : k; }
  function platformOf(k) {
    var h = homeOf(k), p = PLATFORM[h] || PLATFORM.prag;
    var f = F()[k];
    if (k !== h && f) {
      return { motto: p.motto, planks: p.planks.slice(), prefer: p.prefer.slice(), avoid: p.avoid.slice(), bottoms: p.bottoms.slice(), color: p.color };
    }
    return p;
  }
  function canAct(n) {
    if (!n) return false;
    if (typeof root.hxCanAct === "function") { try { return root.hxCanAct(n); } catch (e) { } }
    return n.alive !== false && n.status !== "removed";
  }
  function activePolicies(G) {
    var out = [];
    try {
      var P = G && G.policy && G.policy.policies;
      if (P) {
        Object.keys(P).forEach(function (id) {
          var p = P[id];
          if (p && (p.stage === "implementing" || p.stage === "adjusting")) out.push(p);
        });
      }
    } catch (e) { }
    return out;
  }

  /* 核心统计：只读，每次调用现算 */
  function stats(G) {
    var res = { year: fin(G && G.year, 0), total: 0, list: [], byKey: {}, pols: activePolicies(G) };
    var facs = F(), keys = Object.keys(facs);
    keys.forEach(function (k) {
      res.byKey[k] = { k: k, n: facName(k), dyn: !!facs[k].dyn, home: homeOf(k), members: 0, share: 0, inYear: 0, outYear: 0, sat: 0, support: [], oppose: [], trust: 0, trustN: 0, relLabel: "观望" };
    });
    var npcs = (G && G.world && G.world.npcs) || [];
    npcs.forEach(function (n) {
      if (!canAct(n)) return;
      var k = n.faction;
      if (!k || !res.byKey[k]) return;
      var row = res.byKey[k];
      row.members++; res.total++;
      try {
        if (root.G && root.G.rel && root.G.rel[n.id]) {
          var t = fin(root.G.rel[n.id].trust, null);
          if (t !== null) { row.trust += t; row.trustN++; }
        }
      } catch (e) { }
    });
    /* 近一年人员进出（factionLedger 的 转投/分裂/散伙/合流） */
    var y = res.year;
    (G && G.factionLedger || []).forEach(function (L) {
      if (!L || L.y !== y) return;
      if (L.act === "转投" || L.act === "分裂") {
        if (L.from && res.byKey[L.from]) res.byKey[L.from].outYear++;
        if (L.f && res.byKey[L.f]) res.byKey[L.f].inYear++;
      } else if (L.act === "散伙") {
        if (L.f && res.byKey[L.f]) res.byKey[L.f].inYear++;
      }
    });
    /* 对在施政策的态度 */
    res.pols.forEach(function (p) {
      keys.forEach(function (k) {
        var pf = platformOf(k);
        if (pf.prefer.indexOf(p.tplId) >= 0) { res.byKey[k].sat++; res.byKey[k].support.push(p.name); }
        else if (pf.avoid.indexOf(p.tplId) >= 0) { res.byKey[k].sat--; res.byKey[k].oppose.push(p.name); }
      });
    });
    res.list = keys.map(function (k) {
      var r = res.byKey[k];
      r.share = res.total ? r.members / res.total : 0;
      r.trust = r.trustN ? Math.round(r.trust / r.trustN) : 0;
      r.relLabel = r.trustN ? (r.trust >= 55 ? "信任" : (r.trust >= 35 ? "尚可" : (r.trust >= 15 ? "观望" : "戒备"))) : "无往来";
      return r;
    });
    res.list.sort(function (a, b) { return b.members - a.members; });
    return res;
  }

  function labelOf(score) {
    if (score >= 0.55) return { k: "merge", n: "合流", cls: "merge" };
    if (score >= 0.30) return { k: "tacit", n: "默契", cls: "tacit" };
    if (score >= -0.15) return { k: "watch", n: "观望", cls: "watch" };
    return { k: "rival", n: "角力", cls: "rival" };
  }

  /* 联盟矩阵：底分 + 政策满意度 + 近年人员渗透 */
  function alliances(G, st) {
    st = st || stats(G);
    var keys = Object.keys(st.byKey);
    var out = [];
    var ledger = (G && G.factionLedger) || [];
    for (var i = 0; i < keys.length; i++) {
      for (var j = i + 1; j < keys.length; j++) {
        var a = keys[i], b = keys[j];
        var ha = homeOf(a), hb = homeOf(b);
        if (ha === hb) continue; /* 母派与分裂翼不单列 */
        var base = fin(BASE[pairKey(ha, hb)], 0);
        var ra = st.byKey[a], rb = st.byKey[b];
        var sat = (ra.sat + rb.sat) * 0.03;
        var seep = 0;
        ledger.forEach(function (L) {
          if (!L || fin(L.y, 0) < st.year - 3) return;
          if ((L.act === "转投") && ((L.from === a && L.f === b) || (L.from === b && L.f === a))) seep += 0.06;
        });
        var score = Math.max(-1, Math.min(1, base + sat + Math.min(0.18, seep)));
        var lab = labelOf(score);
        out.push({ a: a, b: b, an: facName(a), bn: facName(b), score: Math.round(score * 100) / 100, label: lab.n, cls: lab.cls, base: base, sat: sat, seep: seep, power: ra.share + rb.share });
      }
    }
    out.sort(function (x, y2) { return y2.score - x.score; });
    return out;
  }

  /* 年度钩子：合流写入年报与台账（不新增存档字段） */
  function tick(G, reports) {
    if (!G || G.ended) return;
    var st = stats(G);
    var al = alliances(G, st);
    if (!G.factionLedger) G.factionLedger = [];
    var top = null;
    for (var i = 0; i < al.length; i++) {
      if (al[i].label === "合流" && al[i].power >= 0.35) { top = al[i]; break; }
    }
    if (top) {
      var dup = G.factionLedger.some(function (L) { return L && L.y === G.year && L.act === "合流" && L.a === top.a && L.b === top.b; });
      if (!dup) {
        var txt = top.an + "与" + top.bn + "在预算与项目上合流，两派合计占在册干部 " + pct(top.power) + "（合流指数 " + top.score.toFixed(2) + "）";
        G.factionLedger.push({ y: G.year, m: G.month, f: top.a, a: top.a, b: top.b, act: "合流", text: txt });
        if (G.factionLedger.length > 120) G.factionLedger.splice(0, G.factionLedger.length - 120);
        if (reports) reports.push("派系格局：" + txt + "。");
        if (typeof root.pushRumor === "function") {
          try { root.pushRumor("insider", top.an + "和" + top.bn + "近来一个鼻孔出气，会上互相递话的次数多了。", 1, []); } catch (e) { }
        }
        if (typeof root.pushLog === "function") { try { root.pushLog("派系合流 · " + top.an + "与" + top.bn, "warn"); } catch (e) { } }
      }
    }
    maybeEvent(G, al);
  }

  /* ---------- 派系主动提案 / 施压事件（把合流与角力接入事件链） ----------
     用 factionLedger 里的 联名/角力 条目做同年冷却，不新增存档字段。 */
  var ER = root.EVENT_RUNS = root.EVENT_RUNS || {};
  function facPair(G, arg) {
    var p = String(arg || "").split("|");
    var a = p[0], b = p[1];
    if (!a || !b || !F()[a] || !F()[b]) return null;
    return { a: a, b: b, an: facName(a), bn: facName(b) };
  }
  function pushFacLedger(G, act, txt, a, b, res) {
    if (!G.factionLedger) G.factionLedger = [];
    G.factionLedger.push({ y: G.year, m: G.month, f: a, a: a, b: b, act: act, res: res || "", text: txt });
    if (G.factionLedger.length > 120) G.factionLedger.splice(0, G.factionLedger.length - 120);
  }
  ER["fac.bloc.accept"] = function (ev) {
    var G = root.G, p = facPair(G, ev && ev.arg); if (!G || !p) return;
    pushFacLedger(G, "联名", "你接下" + p.an + "与" + p.bn + "的联名建议，在会上替他们说话", p.a, p.b, "accept");
    if (typeof root.pushLog === "function") { try { root.pushLog("接下" + p.an + "与" + p.bn + "的联名建议", "warn"); } catch (e) { } }
  };
  ER["fac.bloc.terms"] = function (ev) {
    var G = root.G, p = facPair(G, ev && ev.arg); if (!G || !p) return;
    pushFacLedger(G, "联名", "对" + p.an + "与" + p.bn + "的联名建议只谈条件，没有当场点头", p.a, p.b, "terms");
  };
  ER["fac.bloc.decline"] = function (ev) {
    var G = root.G, p = facPair(G, ev && ev.arg); if (!G || !p) return;
    pushFacLedger(G, "联名", "当面回绝" + p.an + "与" + p.bn + "的联名建议：按程序来", p.a, p.b, "decline");
    if (typeof root.pushLog === "function") { try { root.pushLog("回绝" + p.an + "与" + p.bn + "的联名建议", ""); } catch (e) { } }
  };
  ER["fac.rival.balance"] = function (ev) {
    var G = root.G, p = facPair(G, ev && ev.arg); if (!G || !p) return;
    pushFacLedger(G, "角力", p.an + "与" + p.bn + "在会上顶起来，你两边都没得罪，事情挂了起来", p.a, p.b, "balance");
  };
  ER["fac.rival.data"] = function (ev) {
    var G = root.G, p = facPair(G, ev && ev.arg); if (!G || !p) return;
    pushFacLedger(G, "角力", p.an + "与" + p.bn + "争执不下，你按数据支持了占理的一方", p.a, p.b, "data");
  };
  ER["fac.rival.self"] = function (ev) {
    var G = root.G, p = facPair(G, ev && ev.arg); if (!G || !p) return;
    pushFacLedger(G, "角力", p.an + "与" + p.bn + "争执不下，你让他们自己回去协商", p.a, p.b, "self");
  };

  function maybeEvent(G, al) {
    if (!G || G.ended || !root.queueEvent) return null;
    if (fin(G.year, 0) < 2) return null;
    var ledger = G.factionLedger || [];
    if (ledger.some(function (L) { return L && L.y === G.year && (L.act === "联名" || L.act === "角力"); })) return null;
    al = al || alliances(G, stats(G));
    var merge = null, rival = null;
    al.forEach(function (x) {
      if (!merge && x.label === "合流" && x.power >= 0.35) merge = x;
      if (!rival && x.label === "角力" && x.score <= -0.35 && x.power >= 0.30) rival = x;
    });
    var ev = null;
    if (merge) {
      var pa = platformOf(merge.a), pb = platformOf(merge.b);
      var shared = (pa.planks && pa.planks[0]) || "把盘子做大";
      var share = Math.round(merge.power * 100);
      ev = {
        id: "fac_bloc:" + G.year, once: true, arg: merge.a + "|" + merge.b,
        title: "两派联手递来一份联名建议",
        text: "今年在册干部里，" + merge.an + "与" + merge.bn + "走得很近（合流指数 " + merge.score.toFixed(2) + "），两派合计占 " + share + "%。"
          + "他们的联名建议只有半页纸：希望你在预算与项目上替他们说话——「" + shared + "」。"
          + "递话的人说得很直白：「这事你点个头，会上就顺了；你不点，我们自己也会提。」",
        choices: [
          { t: "接下联名建议，在会上替他们说话", d: "多两个朋友，也多一笔要还的人情", cls: "danger",
            fx: { peers: [2, 4], achievement: [1, 2], integrity: [-2, -1] }, runKey: "fac.bloc.accept" },
          { t: "只谈条件，不接话头", d: "不站队，但把账算清楚",
            fx: { competence: [1, 2], trust: [0, 2] }, runKey: "fac.bloc.terms" },
          { t: "当面回绝：按程序来", d: "不得罪人，也不给把柄",
            fx: { integrity: [2, 3], peers: [-2, -1] }, runKey: "fac.bloc.decline" }
        ]
      };
    } else if (rival) {
      var qa = platformOf(rival.a), qb = platformOf(rival.b);
      var askA = (qa.planks && qa.planks[0]) || "按他们的主张办";
      var askB = (qb.planks && qb.planks[0]) || "按他们的主张办";
      ev = {
        id: "fac_rival:" + G.year, once: true, arg: rival.a + "|" + rival.b,
        title: "两派在会上顶了起来",
        text: "会上讨论预算安排时，" + rival.an + "与" + rival.bn + "当众顶了起来（角力指数 " + rival.score.toFixed(2) + "）。"
          + rival.an + "要的是「" + askA + "」；" + rival.bn + "坚持「" + askB + "」。"
          + "两边都看着你，等你先开口。",
        choices: [
          { t: "和稀泥：两边都不得罪", d: "会开完了，事还挂着",
            fx: { peers: [1, 2], trust: [0, 1] }, runKey: "fac.rival.balance" },
          { t: "支持占理的一方：按数据说话", d: "把账摆到桌面上，总会得罪一边", cls: "danger",
            fx: { integrity: [1, 2], achievement: [1, 2], peers: [-2, -1] }, runKey: "fac.rival.data" },
          { t: "让他们自己回去协商", d: "把球踢回去，看你压不压得住场",
            fx: { competence: [1, 2], peers: [-1, 1] }, runKey: "fac.rival.self" }
        ]
      };
    }
    if (!ev) return null;
    var n0 = (G.queue || []).length;
    try { root.queueEvent(ev); } catch (e) { return null; }
    return ((G.queue || []).length > n0) ? ev : null;
  }

  /* ---------- 界面 ---------- */
  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-fac-css")) return;
    var s = document.createElement("style");
    s.id = "hx-fac-css";
    s.textContent = [
      ".fac-wrap{max-width:1040px;margin:0 auto}",
      ".fac-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;margin-bottom:14px}",
      ".fac-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 14px}",
      ".fac-card h3{margin:0 0 2px;font-size:15px;color:var(--ink,#27384B)}",
      ".fac-motto{font-size:12px;color:var(--seal,#8C3A2B);margin-bottom:6px}",
      ".fac-bar{height:8px;background:#EDE7D8;border-radius:4px;overflow:hidden;margin:4px 0 8px}",
      ".fac-bar i{display:block;height:100%;background:var(--seal,#8C3A2B)}",
      ".fac-meta{font-size:12px;color:var(--ink-2,#4A5568);line-height:1.7}",
      ".fac-planks{margin:6px 0 0;padding-left:16px;font-size:12.5px;line-height:1.75;color:#2B3542}",
      ".fac-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}",
      ".fac-tag{font-size:11px;padding:1px 7px;border-radius:10px;background:#F1ECE0;color:#4A5568}",
      ".fac-tag.good{background:#E7F1E9;color:#2F6B4F}",
      ".fac-tag.bad{background:#F7E6E2;color:#9C3B2E}",
      ".fac-box{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 14px;margin-bottom:14px}",
      ".fac-box h3{margin:0 0 8px;font-size:14px;color:var(--ink,#27384B)}",
      ".fac-pair{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed #EDE7D8;font-size:12.5px}",
      ".fac-pair:last-child{border-bottom:0}",
      ".fac-pair b{min-width:120px}",
      ".fac-pair .fac-bar{flex:1;margin:0}",
      ".fac-pair .fac-sc{width:42px;text-align:right;font-variant-numeric:tabular-nums}",
      ".fac-lab{font-size:11px;padding:1px 7px;border-radius:10px;min-width:36px;text-align:center}",
      ".fac-lab.merge{background:#B03A2E;color:#fff}",
      ".fac-lab.tacit{background:#E7F1E9;color:#2F6B4F}",
      ".fac-lab.watch{background:#F1ECE0;color:#6B6456}",
      ".fac-lab.rival{background:#F7E6E2;color:#9C3B2E}",
      ".fac-log{font-size:12.5px;line-height:1.8;color:#2B3542}",
      ".fac-log div{padding:2px 0;border-bottom:1px dashed #F0EADB}",
      ".fac-log div:last-child{border-bottom:0}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(s);
  }

  function screenHtml() {
    var G = root.G;
    if (!G) return "";
    injectCss();
    var st = stats(G);
    var al = alliances(G, st);
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("派系格局", "五派纲领 · 实力对比 · 联盟与角力 · 在册干部 " + st.total + " 人", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var cards = st.list.map(function (r) {
      var pf = platformOf(r.k);
      var prefer = (pf.prefer || []).map(function (id) {
        var t = (HX.policy && HX.policy.TPL && HX.policy.TPL[id]) ? HX.policy.TPL[id].name : id;
        return '<span class="fac-tag good">' + esc(t) + '</span>';
      }).join("");
      var avoid = (pf.avoid || []).map(function (id) {
        var t = (HX.policy && HX.policy.TPL && HX.policy.TPL[id]) ? HX.policy.TPL[id].name : id;
        return '<span class="fac-tag bad">' + esc(t) + '</span>';
      }).join("");
      var bottom = (pf.bottoms || []).map(function (k) {
        var b = (root.BOTTOM_MAP && root.BOTTOM_MAP[k]) ? root.BOTTOM_MAP[k].n : k;
        return '<span class="fac-tag">底线 · ' + esc(b) + '</span>';
      }).join("");
      var att = r.support.length || r.oppose.length
        ? ('支持 ' + r.support.length + ' 项 · 抵触 ' + r.oppose.length + ' 项'
          + (r.oppose.length ? ('（' + esc(r.oppose.slice(0, 2).join("、")) + '）') : ""))
        : "对当前在施政策无明确表态";
      return '<div class="fac-card" style="border-top:3px solid ' + pf.color + '">'
        + '<h3>' + esc(r.n) + (r.dyn ? ' <span class="fac-tag">分裂翼</span>' : "") + '</h3>'
        + '<div class="fac-motto">「' + esc(pf.motto) + '」</div>'
        + '<div class="fac-bar"><i style="width:' + Math.round(r.share * 100) + '%;background:' + pf.color + '"></i></div>'
        + '<div class="fac-meta">在册 <b>' + r.members + '</b> 人 · 占 <b>' + pct(r.share) + '</b>'
        + ' · 今年转入 ' + r.inYear + ' / 转出 ' + r.outYear
        + ' · 对你在册成员平均信任 <b>' + (r.trustN ? r.trust : "—") + '</b>（' + r.relLabel + '）</div>'
        + '<ul class="fac-planks">' + (pf.planks || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>'
        + '<div class="fac-meta" style="margin-top:6px">在施政策态度：' + esc(att) + '</div>'
        + '<div class="fac-tags">' + prefer + avoid + bottom + '</div>'
        + '</div>';
    }).join("");
    var pairs = al.map(function (x) {
      var w = Math.round((x.score + 1) / 2 * 100);
      return '<div class="fac-pair"><b>' + esc(x.an) + ' × ' + esc(x.bn) + '</b>'
        + '<span class="fac-lab ' + x.cls + '">' + x.label + '</span>'
        + '<div class="fac-bar"><i style="width:' + w + '%;background:' + (x.score >= 0 ? "#2F6B4F" : "#B03A2E") + '"></i></div>'
        + '<span class="fac-sc">' + (x.score >= 0 ? "+" : "") + x.score.toFixed(2) + '</span>'
        + '<span class="fac-meta" style="min-width:120px">合计占 ' + pct(x.power) + '</span></div>';
    }).join("");
    var logs = (G.factionLedger || []).slice(-12).reverse().map(function (L) {
      var t = (L.y !== undefined) ? ((typeof root.absYearOf === "function" ? root.absYearOf(L.y) : L.y) + " 年 " + fin(L.m, 1) + " 月") : "";
      return '<div><span style="color:var(--ink-3,#7A7466)">' + esc(t) + '</span> · <b>' + esc(L.act || "动态") + '</b> · ' + esc(L.text || "") + '</div>';
    }).join("") || '<div class="fac-log"><div>暂无派系动态记录。</div></div>';
    return '<div class="screen"><div class="screen-in">' + top
      + '<div class="screen-body"><div class="fac-wrap">'
      + '<div class="fac-grid">' + cards + '</div>'
      + '<div class="fac-box"><h3>联盟与角力（合流指数 = 纲领底分 + 在施政策满意度 + 近年人员渗透）</h3>' + pairs + '</div>'
      + '<div class="fac-box"><h3>派系动态纪要</h3><div class="fac-log">' + logs + '</div></div>'
      + '<div class="stat-help" style="margin-top:10px">实力按在册干部人数计；对在施政策的态度只统计实施中或调整中的政策；信任取自你与本派在册成员的关系均值。合流指数 ≥ 0.55 且两派合计占在册干部 35% 以上时，年度结算会记一笔「合流」并写进年报与风闻。</div>'
      + '</div></div></div></div>';
  }

  function open() {
    var G = root.G; if (!G) return;
    G.screen = "factions";
    if (typeof root.render === "function") root.render();
  }
  function navHint(G) {
    try {
      var st = stats(G);
      var al = alliances(G, st);
      var m = al.filter(function (x) { return x.label === "合流"; }).length;
      var rv = al.filter(function (x) { return x.label === "角力"; }).length;
      return "五派纲领与联盟 · 在册 " + st.total + " 人 · 合流 " + m + " 对 · 角力 " + rv + " 对";
    } catch (e) { return "五派纲领与联盟博弈"; }
  }

  HX.factions = {
    stats: stats, alliances: alliances, tick: tick, maybeEvent: maybeEvent, screenHtml: screenHtml, open: open, navHint: navHint,
    PLATFORM: PLATFORM, BASE: BASE, _labelOf: labelOf
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
