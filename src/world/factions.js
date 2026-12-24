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
     · 派系主动事件：合流→联名建议；角力→会上对峙（maybeEvent）
     · 派系专属剧情线：五派各一条三段连载（签约额 / 隐患清单 / 菜篮子 / 排污口 / 沉没成本），
       每年最多起一条，进度与取舍写 factionLedger（act:"剧情"，res:"st1/st2/st3"），不新增存档字段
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
      color: "#A63228"
    },
    stab: {
      motto: "不出事，就是最大的政绩",
      planks: ["安全生产、信访维稳压倒一切", "宁可慢一点，不能出乱子", "重大决策先看风险，再看收益"],
      prefer: ["p_safety", "p_food", "p_admin", "p_finance_risk"],
      avoid: ["p_rail"],
      bottoms: ["no_death", "no_riot", "keep_job"],
      color: "#2B4C7E"
    },
    live: {
      motto: "账要算到老百姓身上",
      planks: ["教育、医疗、养老、住房是硬支出", "口碑比数字重要", "反对只算财政账、不算民生账"],
      prefer: ["p_edu", "p_health", "p_housing", "p_childcare", "p_pension", "p_population", "p_consumption"],
      avoid: ["p_industry"],
      bottoms: ["no_riot", "keep_job"],
      color: "#4A6B3A"
    },
    eco: {
      motto: "红线就是红线",
      planks: ["生态指标一票否决", "污染防治与能源转型优先", "高耗能高排放项目一律从严"],
      prefer: ["p_green", "p_energy", "p_tech"],
      avoid: ["p_industry", "p_infra"],
      bottoms: ["no_env"],
      color: "#276B73"
    },
    prag: {
      motto: "先算账，再表态",
      planks: ["方案可行、财政可持续比口号重要", "不站队，看数据与执行力", "反对为表态上马无钱无人的项目"],
      prefer: ["p_admin", "p_soe", "p_finance_risk", "p_tax_cut", "p_tech"],
      avoid: ["p_consumption", "p_childcare"],
      bottoms: ["no_debt"],
      color: "#8C6423"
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
  /* 五派矢量徽记与软底色（锋芒 / 方印盾 / 禾穗 / 青叶 / 天平）：颜色 + 图形 + 简称三编码 */
  var EMB_SOFT = { dev: "#F9ECEA", stab: "#EBF0F8", live: "#EEF4EA", eco: "#E8F3F4", prag: "#F8F1E4" };
  function emblemSvg(hk) {
    var col = (PLATFORM[hk] || PLATFORM.prag).color;
    var inner = "";
    if (hk === "dev") {
      inner = '<path d="M5 17L11 11l3.5 3.5L19 10" fill="none" stroke="' + col + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M14.5 9.5H19.5V14.5" fill="none" stroke="' + col + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M4 20.5h16" stroke="' + col + '" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>';
    } else if (hk === "stab") {
      inner = '<path d="M12 3.2L19.5 6v5.4c0 4.6-3 7.7-7.5 9.4C7.5 19.1 4.5 16 4.5 11.4V6L12 3.2z" fill="none" stroke="' + col + '" stroke-width="1.9" stroke-linejoin="round"/>'
        + '<rect x="9" y="9.5" width="6" height="6" rx="1" fill="' + col + '" opacity=".85"/>';
    } else if (hk === "live") {
      inner = '<path d="M12 20V5" stroke="' + col + '" stroke-width="1.9" stroke-linecap="round"/>'
        + '<path d="M12 14c-3.5 0-5.5-2-5.5-5 3.5 0 5.5 2 5.5 5zm0 0c3.5 0 5.5-2 5.5-5-3.5 0-5.5 2-5.5 5z" fill="' + col + '" opacity=".88"/>'
        + '<path d="M12 9.5c-2.5-.3-3.8-1.8-3.8-4.2 2.5.3 3.8 1.8 3.8 4.2zm0 0c2.5-.3 3.8-1.8 3.8-4.2-2.5.3-3.8 1.8-3.8 4.2z" fill="' + col + '" opacity=".65"/>';
    } else if (hk === "eco") {
      inner = '<path d="M19.5 4.5c-8.5-.5-14.5 3-14.5 9.5 0 2.5 1.5 4.5 4.5 4.5 6.5 0 10-5.5 10-14z" fill="' + col + '" fill-opacity=".14" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round"/>'
        + '<path d="M5.5 18.5L16 8" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round"/>';
    } else {
      inner = '<path d="M12 4v15.5M6.5 19.5h11M4.5 7.5h15" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round"/>'
        + '<path d="M4.5 7.5L2.5 13h4L4.5 7.5zM19.5 7.5l-2 5.5h4l-2-5.5z" fill="' + col + '" opacity=".85"/>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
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
    /* 派系领袖与首席代表：优先读真实 G.factions[k].leaderId/leader，缺失时取该派在任最高职务者 */
    var facState = (G && G.factions) || {};
    var byIdNpc = {};
    npcs.forEach(function (n) { if (n && n.id) byIdNpc[n.id] = n; });
    keys.forEach(function (k) {
      var row = res.byKey[k];
      var fs = facState[k] || {};
      var lid = fs.leaderId || (typeof fs.leader === "string" ? fs.leader : null);
      var lnpc = (lid && byIdNpc[lid] && canAct(byIdNpc[lid])) ? byIdNpc[lid] : null;
      row.leaderRole = lnpc ? "派系领袖" : "首席代表";
      if (!lnpc) {
        npcs.forEach(function (n) {
          if (!canAct(n) || n.faction !== k) return;
          if (!lnpc || fin(n.rank, 0) > fin(lnpc.rank, 0) ||
              (fin(n.rank, 0) === fin(lnpc.rank, 0) && fin(n.age, 0) > fin(lnpc.age, 0))) lnpc = n;
        });
      }
      row.leaderId = lnpc ? lnpc.id : null;
      row.leaderName = lnpc ? lnpc.name : "";
      row.leaderTitle = lnpc ? (lnpc.title || "") : "";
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
          /* 跨派联动：剧情线收尾后的跟进态度，三年内微调两派合流指数 */
          if (L.act === "跨派" && ((L.a === a && L.b === b) || (L.a === b && L.b === a))) {
            if (L.res === "ally") seep += 0.06;
            else if (L.res === "split") seep -= 0.06;
          }
          /* 跨派回响：跨派联动次年的后续表态，三年内再微调两派合流指数 */
          if (L.act === "回响" && ((L.a === a && L.b === b) || (L.a === b && L.b === a))) {
            if (L.res === "ally") seep += 0.04;
            else if (L.res === "split") seep -= 0.04;
          }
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
    maybeStory(G, st);
    maybeCross(G, st, al);
    maybeEcho(G, st, al);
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

  /* ---------- 派系专属剧情线（五派各一条，每局每条只走一次） ----------
     每条三段：上门递话 → 事情摆到桌面 → 收尾与回响。
     用 HX.chain 的 then 排后续卡（next 月回来），卡上不写函数字段；
     事件对象 push 进全局 EVENTS 但带 chainOnly / tier:[] / w:0，不进随机池。
     进度与取舍记在 factionLedger（act:"剧情"），不新增存档字段。 */
  var STORY = [
    /* ===== 发展派 · 签约额 ===== */
    { id: "fac_st_dev_1", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "招商签约", series: { name: "签约额", no: 1 },
      title: "一份注了水的签约清单",
      text: "招商口的同志把季度签约清单放在你桌上，指着最后三行：三家公司名字各不相同，法人代表却是同一个人。他说，先把签约额报上去，资金到位是下一步的事——「发展派几位老同志都在看这个数，面上好看，市里也好交代。」",
      choices: [
        { t: "按实数上报，把这三家核掉", d: "数字难看，账是真的",
          fx: { integrity: [4, 6], competence: [2, 4], achievement: [-2, 0], peers: [-3, -1] },
          runKey: "fac.st.rec", arg: "dev|把注水的三家关联公司从签约清单里核掉，按实数上报",
          then: { id: "fac_st_dev_2", after: 1 } },
        { t: "先签框架协议，注明「意向」", d: "留了余地，也留了话柄",
          fx: { competence: [1, 3], achievement: [1, 2], audit: [2, 4] },
          runKey: "fac.st.rec", arg: "dev|把三家关联公司改列为意向框架协议，暂不计入签约额",
          then: { id: "fac_st_dev_2", after: 1 } },
        { t: "先报上去，资金到位再说", d: "数字上去了，窟窿留下了", cls: "danger",
          fx: { achievement: [2, 4], integrity: [-5, -3], audit: [4, 7], peers: [2, 3] },
          runKey: "fac.st.rec", arg: "dev|默许招商口把三家空壳公司的签约额先报了上去",
          then: { id: "fac_st_dev_2", after: 1 } }
      ] },
    { id: "fac_st_dev_2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "招商签约", series: { name: "签约额", no: 2 },
      title: "通报出来以后",
      text: "季度通报贴出来，签约额排在全市第二。没过半个月，省里转来一份核查函：名单上一家企业在邻市也被点过名，注册资本至今没有实缴，问的是「签约项目真实性」。招商口的人来打招呼：能不能统一口径，说成「框架协议，尚在履约」。",
      choices: [
        { t: "如实说明，该核减的核减", d: "核查函面前，口径救不了人",
          fx: { integrity: [4, 6], achievement: [-2, 0], audit: [-2, 0], peers: [-3, -1] },
          runKey: "fac.st.rec", arg: "dev|核查函面前如实说明签约项目情况，主动申请核减",
          then: { id: "fac_st_dev_3", after: 1 } },
        { t: "把责任落到经办人头上", d: "保住了口径，丢了一个人",
          fx: { audit: [3, 5], integrity: [-3, -1], peers: [-3, -1], suspicion: [2, 4] },
          runKey: "fac.st.rec", arg: "dev|把签约清单失实的责任落到经办人头上",
          then: { id: "fac_st_dev_3", after: 1 } },
        { t: "自己带队去把实缴资金追回来", d: "补窟窿，比解释管用",
          fx: { competence: [3, 5], energy: [-6, -4], achievement: [1, 2] },
          runKey: "fac.st.rec", arg: "dev|带队赴企业追缴实缴资金，把签约额补实",
          then: { id: "fac_st_dev_3", after: 1 } }
      ] },
    { id: "fac_st_dev_3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "招商签约", series: { name: "签约额", no: 3 },
      title: "年底核账",
      text: "年底一核账，三家公司只有一笔资金到账，规划中的厂房还是一片空地。发展派的人说「明年一定补上」，务实派在会上要求按实际到位核减、全市通报。两边都等着你拍板。",
      choices: [
        { t: "按实际到位核减，全市通报", d: "面子丢了，底数实了",
          fx: { integrity: [3, 5], competence: [2, 4], achievement: [-1, 1], peers: [-2, 0] },
          runKey: "fac.st.rec", arg: "dev|年底按实际到位核减签约额并全市通报" },
        { t: "再给半年宽限，到期再说", d: "把难题往后推半年",
          fx: { peers: [1, 3], achievement: [0, 1], audit: [2, 4] },
          runKey: "fac.st.rec", arg: "dev|给三家企业半年宽限，暂不核减签约额" },
        { t: "引入第三方重组，把空地真正建起来", d: "不核减，但要真见厂房",
          fx: { competence: [3, 5], achievement: [2, 4], energy: [-6, -4], audit: [-2, 0] },
          runKey: "fac.st.rec", arg: "dev|引入第三方重组三家关联公司，限期把厂房建起来" }
      ] },

    /* ===== 稳定派 · 隐患清单 ===== */
    { id: "fac_st_stab_1", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "安全隐患", series: { name: "隐患清单", no: 1 },
      title: "压下来的隐患清单",
      text: "稳定派的同志送来一份安全生产隐患清单，二十三处，其中六处在开发区那家利税大户的车间：消防通道被货堆堵死，配电室没有防火分隔。整改要停产两周。企业老板托人带话：停一周就丢两个大客户。",
      choices: [
        { t: "停产整改，一处不落", d: "宁可少收两个月的税",
          fx: { integrity: [3, 5], popularity: [-2, 0], peers: [-2, 0], achievement: [-1, 1] },
          runKey: "fac.st.rec", arg: "stab|要求开发区利税大户停产两周、逐项整改二十三处隐患",
          then: { id: "fac_st_stab_2", after: 1 } },
        { t: "边生产边整改，只封隐患车间", d: "折中，往往两头都不放心",
          fx: { competence: [2, 4], audit: [2, 4], achievement: [1, 2] },
          runKey: "fac.st.rec", arg: "stab|允许企业边生产边整改，只封停隐患车间",
          then: { id: "fac_st_stab_2", after: 1 } },
        { t: "先下整改通知，期限放到下季度", d: "通知下了，隐患还在", cls: "danger",
          fx: { peers: [2, 3], audit: [5, 8], suspicion: [3, 5] },
          runKey: "fac.st.rec", arg: "stab|把整改期限放宽到下季度，暂不停产",
          then: { id: "fac_st_stab_2", after: 1 } }
      ] },
    { id: "fac_st_stab_2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "安全隐患", series: { name: "隐患清单", no: 2 },
      title: "夜里的烟",
      text: "一个月后的夜里，开发区车间冒起黑烟，消防车去了四辆。明火扑灭得快，没有人员死亡，两名工人吸入烟尘住了院。稳定派的人赶到现场，脸色很难看：「省里明天就要问，这个口子当初是谁松的。」",
      choices: [
        { t: "主动向省里报告，揽下责任", d: "自己先开口，比被问出来强",
          fx: { integrity: [4, 6], trust: [-2, 0], suspicion: [-3, -1], peers: [-2, 0] },
          runKey: "fac.st.rec", arg: "stab|车间起火后主动向省里报告并揽下监管责任",
          then: { id: "fac_st_stab_3", after: 1 } },
        { t: "先按事故程序处置，责任后说", d: "先救火，再论责",
          fx: { competence: [2, 4], audit: [2, 4], suspicion: [1, 3] },
          runKey: "fac.st.rec", arg: "stab|按事故程序先处置现场，责任认定待调查结论",
          then: { id: "fac_st_stab_3", after: 1 } },
        { t: "连夜部署全区排查，把整改做实", d: "趁热打铁，把账补上",
          fx: { competence: [3, 5], energy: [-6, -4], achievement: [1, 3], audit: [-3, -1] },
          runKey: "fac.st.rec", arg: "stab|连夜部署全区安全隐患大排查",
          then: { id: "fac_st_stab_3", after: 1 } }
      ] },
    { id: "fac_st_stab_3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "安全隐患", series: { name: "隐患清单", no: 3 },
      title: "调查结论",
      text: "调查组待了五天，结论写得克制：企业主体责任未落实，属地监管存在薄弱环节。稳定派希望在整改会上把话说重一点、把制度补起来；也有人提醒，年底考核在即，通报太狠会扣分。",
      choices: [
        { t: "公开通报，举一反三建制度", d: "把一次事故变成一套规矩",
          fx: { integrity: [3, 5], competence: [2, 4], popularity: [1, 3], peers: [-2, 0] },
          runKey: "fac.st.rec", arg: "stab|公开通报事故并建立安全隐患月度排查制度" },
        { t: "内部处理，不扩大范围", d: "大事化小，考核保住",
          fx: { peers: [2, 3], suspicion: [2, 4], audit: [3, 5] },
          runKey: "fac.st.rec", arg: "stab|对事故作内部处理，不公开通报" },
        { t: "借机关停一批小散乱企业", d: "一刀下去，干净也伤人",
          fx: { integrity: [2, 4], achievement: [2, 4], popularity: [-3, -1], petition: [2, 4] },
          runKey: "fac.st.rec", arg: "stab|以事故整改为契机关停一批小散乱企业" }
      ] },

    /* ===== 民生派 · 菜篮子 ===== */
    { id: "fac_st_live_1", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "菜篮子", series: { name: "菜篮子", no: 1 },
      title: "菜市场里的账",
      text: "民生派的几位干部带着一份报告来找你：城西三座老菜场，区里打算拆掉一座建商业综合体，周边两万户居民买菜要多走两公里。投资方是区里好不容易招来的。他们只求你在会上说一句：先建后拆。",
      choices: [
        { t: "答应先建后拆", d: "两万户的菜篮子，比工期要紧",
          fx: { popularity: [3, 5], petition: [-4, -1], achievement: [-2, 0], peers: [1, 3] },
          runKey: "fac.st.rec", arg: "live|在会上拍板：城西老菜场先建后拆",
          then: { id: "fac_st_live_2", after: 1 } },
        { t: "让投资方补建临时菜场再动工", d: "两头都不得罪，两头都要盯",
          fx: { competence: [2, 4], popularity: [1, 3], peers: [-1, 1] },
          runKey: "fac.st.rec", arg: "live|要求投资方先补建临时菜场再动工",
          then: { id: "fac_st_live_2", after: 1 } },
        { t: "按原计划推进，配套另说", d: "工期不等人，居民再忍一忍", cls: "danger",
          fx: { achievement: [2, 4], popularity: [-4, -2], petition: [3, 6] },
          runKey: "fac.st.rec", arg: "live|按原计划推进综合体项目，菜场配套另行安排",
          then: { id: "fac_st_live_2", after: 1 } }
      ] },
    { id: "fac_st_live_2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "菜篮子", series: { name: "菜篮子", no: 2 },
      title: "过渡菜场的价签",
      text: "临时菜场搭起来了，租金比原来贵了一倍，摊主把青菜价签翻了两成。居民把电话打到民生热线，本地小报的记者也来问「过渡期要多久」。民生派把一摞投诉单放在你面前，没说话。",
      choices: [
        { t: "财政补贴摊位租金三个月", d: "先让菜价降下来",
          fx: { popularity: [2, 4], petition: [-4, -1], achievement: [-2, 0] },
          runKey: "fac.st.rec", arg: "live|财政补贴过渡菜场摊位租金三个月",
          then: { id: "fac_st_live_3", after: 1 } },
        { t: "约谈市场方，把租金降下来", d: "该压的价，不该财政全兜",
          fx: { competence: [2, 4], popularity: [1, 3], peers: [-1, 1] },
          runKey: "fac.st.rec", arg: "live|约谈市场运营方，压降过渡菜场摊位租金",
          then: { id: "fac_st_live_3", after: 1 } },
        { t: "组织平价直供，先把菜价稳住", d: "菜直接从地里来，少过一道手",
          fx: { competence: [2, 4], popularity: [2, 4], energy: [-5, -3] },
          runKey: "fac.st.rec", arg: "live|组织蔬菜平价直供进过渡菜场",
          then: { id: "fac_st_live_3", after: 1 } }
      ] },
    { id: "fac_st_live_3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "菜篮子", series: { name: "菜篮子", no: 3 },
      title: "回访",
      text: "新菜场开业，你去回访。菜是新鲜了，价格却没完全降下来：摊位租金定多少，市场方和摊主各说各的理。民生派的人小声说：「公益性菜场，租金得有个说法。」",
      choices: [
        { t: "定公益性菜场租金指导价", d: "把公益性写在价签上",
          fx: { popularity: [2, 4], integrity: [1, 3], achievement: [-1, 1] },
          runKey: "fac.st.rec", arg: "live|出台公益性菜场租金指导价" },
        { t: "交给市场定价，政府只做监管", d: "价由市场定，账由政府看",
          fx: { competence: [1, 3], achievement: [1, 2], popularity: [-2, 0] },
          runKey: "fac.st.rec", arg: "live|菜场租金交给市场定价，政府只做价格监管" },
        { t: "以奖代补，达标就返租金", d: "不压价，用奖励换价格",
          fx: { competence: [2, 4], popularity: [1, 3], audit: [-2, 0] },
          runKey: "fac.st.rec", arg: "live|对公益性菜场实行以奖代补、达标返还租金" }
      ] },

    /* ===== 环保派 · 排污口 ===== */
    { id: "fac_st_eco_1", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "排污口", series: { name: "排污口", no: 1 },
      title: "河边的取样瓶",
      text: "环保派的人拎着一只取样瓶来找你：下游支流监测点化学需氧量连续两月超标，上游是一家化工园区，也是县里的支柱。他把瓶子放在你桌上：「红线就是红线。可你要真查，这个月的财政账就吃紧。」",
      choices: [
        { t: "连夜突击取样，按程序查封", d: "红线碰不得，账再紧也得查",
          fx: { integrity: [4, 6], popularity: [1, 3], achievement: [-2, 0], peers: [-2, 0] },
          runKey: "fac.st.rec", arg: "eco|连夜突击取样，按程序查封化工园区排污口",
          then: { id: "fac_st_eco_2", after: 1 } },
        { t: "先下整改通知，限期三十天", d: "给整改留时间，也给台账留时间",
          fx: { competence: [2, 4], achievement: [0, 2] },
          runKey: "fac.st.rec", arg: "eco|向化工园区下达限期三十天整改通知",
          then: { id: "fac_st_eco_2", after: 1 } },
        { t: "先把数据压一压，等考核过了再说", d: "考核是眼前的，河是长远的", cls: "danger",
          fx: { achievement: [2, 4], integrity: [-5, -3], audit: [4, 7], suspicion: [3, 5] },
          runKey: "fac.st.rec", arg: "eco|暂缓上报支流超标数据，等年度考核后再处理",
          then: { id: "fac_st_eco_2", after: 1 } }
      ] },
    { id: "fac_st_eco_2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "排污口", series: { name: "排污口", no: 2 },
      title: "停工的日子",
      text: "园区停工整改，三百多号工人堵在厂门口要工资。园区主任带着报表来：停工一天，产值和税收各少多少。环保派的人站在门外没走，工人在楼下也没走。",
      choices: [
        { t: "整改不松口，工资财政先垫", d: "红线不退，工资不欠",
          fx: { integrity: [3, 5], popularity: [1, 3], achievement: [-2, 0], energy: [-5, -3] },
          runKey: "fac.st.rec", arg: "eco|坚持园区停工整改，协调财政先行垫付工人工资",
          then: { id: "fac_st_eco_3", after: 2 } },
        { t: "允许限负荷边改边产", d: "产量压下来，机器不停",
          fx: { competence: [2, 4], achievement: [1, 3], audit: [2, 4] },
          runKey: "fac.st.rec", arg: "eco|允许园区限负荷边整改边生产",
          then: { id: "fac_st_eco_3", after: 2 } },
        { t: "限时整改，达标即复工", d: "把时间表钉在墙上",
          fx: { competence: [2, 4], integrity: [2, 4], energy: [-5, -3] },
          runKey: "fac.st.rec", arg: "eco|要求园区限时整改，验收达标即复工",
          then: { id: "fac_st_eco_3", after: 2 } }
      ] },
    { id: "fac_st_eco_3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "排污口", series: { name: "排污口", no: 3 },
      title: "督察组来了",
      text: "省里环保督察组进驻，调阅这三十天的监测台账。环保派提前给你透了句话：「台账是死的，人是活的，怎么交，你定。」",
      choices: [
        { t: "台账全部如实交出", d: "经得起查的，才是自己的账",
          fx: { integrity: [4, 6], audit: [-2, 0], suspicion: [-3, -1], achievement: [-1, 1] },
          runKey: "fac.st.rec", arg: "eco|向省环保督察组如实交出三十天监测台账" },
        { t: "只交整改报告，台账另行请示", d: "话留三分，风险也留三分",
          fx: { suspicion: [3, 5], audit: [3, 5], integrity: [-2, 0] },
          runKey: "fac.st.rec", arg: "eco|向督察组只交整改报告，监测台账另行请示" },
        { t: "主动申请把园区列为重点监管", d: "把自家门口挂上牌子",
          fx: { integrity: [2, 4], competence: [2, 4], achievement: [-1, 1], popularity: [1, 2] },
          runKey: "fac.st.rec", arg: "eco|主动申请将化工园区列为省级重点监管对象" }
      ] },

    /* ===== 务实派 · 沉没成本 ===== */
    { id: "fac_st_prag_1", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "半拉子工程", series: { name: "沉没成本", no: 1 },
      title: "一张算不过来的表",
      text: "务实派的同志把一张表摊在你面前：去年立项的十一个工程里，有三个配套资金至今没到位，其中一个已经停了工，光利息一年就多出不少。他拿笔敲了敲表格最后一行：「继续垫，还是趁早停，你给个话。」",
      choices: [
        { t: "停掉一个，把钱挪给能完工的", d: "断一个，保十个",
          fx: { competence: [3, 5], achievement: [1, 2], audit: [-2, 0], peers: [-2, 0] },
          runKey: "fac.st.rec", arg: "prag|停掉一个停工工程，把资金挪给能按期完工的项目",
          then: { id: "fac_st_prag_2", after: 1 } },
        { t: "向上打报告，申请追加预算", d: "把缺口交给上面定",
          fx: { peers: [1, 3], achievement: [0, 1], audit: [2, 4], suspicion: [1, 2] },
          runKey: "fac.st.rec", arg: "prag|向上级打报告，为停工工程申请追加预算",
          then: { id: "fac_st_prag_2", after: 1 } },
        { t: "让业主单位自筹，边筹边干", d: "谁的项目谁想办法",
          fx: { competence: [2, 4], achievement: [1, 2], audit: [2, 4] },
          runKey: "fac.st.rec", arg: "prag|要求业主单位自筹资金、边筹边干",
          then: { id: "fac_st_prag_2", after: 1 } }
      ] },
    { id: "fac_st_prag_2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "半拉子工程", series: { name: "沉没成本", no: 2 },
      title: "停工的工地",
      text: "停工的消息传出去，农民工工资和材料款一起找上门。施工方说：只要再拨一笔就能封顶。务实派的人把你拉到一边：「这是沉没成本，再往里填，填不满。」",
      choices: [
        { t: "财政先垫工资，工程依法清算", d: "人的账先结，工程的账慢算",
          fx: { integrity: [3, 5], popularity: [1, 2], achievement: [-2, 0], energy: [-5, -3] },
          runKey: "fac.st.rec", arg: "prag|财政先行垫付农民工工资，工程依法清算",
          then: { id: "fac_st_prag_3", after: 1 } },
        { t: "找新投资方接盘", d: "换个东家，也许能封顶",
          fx: { competence: [2, 4], energy: [-6, -4], achievement: [1, 3], audit: [1, 3] },
          runKey: "fac.st.rec", arg: "prag|为停工工程寻找新投资方接盘续建",
          then: { id: "fac_st_prag_3", after: 1 } },
        { t: "对外先不说停，内部悄悄算账", d: "拖一天，债多一天", cls: "danger",
          fx: { achievement: [1, 2], suspicion: [3, 5], integrity: [-2, 0] },
          runKey: "fac.st.rec", arg: "prag|暂不公开停工消息，内部重新核算资金缺口",
          then: { id: "fac_st_prag_3", after: 1 } }
      ] },
    { id: "fac_st_prag_3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      kicker: "半拉子工程", series: { name: "沉没成本", no: 3 },
      title: "审计进场",
      text: "审计局对这笔工程开展专项审计。进点会上，审计组长只提了一个要求：把当时定下来的测算依据和会议记录都调出来。务实派的人提醒你：底稿交得越全，越经得起查；也越容易查出当时是谁拍的板。",
      choices: [
        { t: "主动交出当时的测算底稿", d: "账是自己的，不怕翻",
          fx: { integrity: [3, 5], audit: [-2, 0], suspicion: [-3, -1] },
          runKey: "fac.st.rec", arg: "prag|向审计组主动交出工程当时的测算底稿" },
        { t: "请审计往前追溯决策程序", d: "把程序也摊在灯下",
          fx: { competence: [2, 4], integrity: [1, 2], peers: [-2, 0] },
          runKey: "fac.st.rec", arg: "prag|请审计组对工程决策程序往前追溯" },
        { t: "先内部整改，再向审计说明", d: "先把能补的补上",
          fx: { audit: [2, 4], competence: [1, 3], suspicion: [1, 3] },
          runKey: "fac.st.rec", arg: "prag|先内部整改工程资金问题，再向审计组说明" }
      ] }
  ];
  ER["fac.st.rec"] = function (ev, c) {
    var G = root.G; if (!G) return;
    var raw = String((c && c.arg) || (ev && ev.arg) || "");
    var i = raw.indexOf("|");
    if (i <= 0) return;
    var k = raw.slice(0, i), txt = raw.slice(i + 1);
    if (!F()[k] || !txt) return;
    var eid = String((ev && ev.id) || "");
    var step = /_3$/.test(eid) ? "st3" : (/_2$/.test(eid) ? "st2" : "st1");
    pushFacLedger(G, "剧情", txt, k, "", step);
    if (step === "st3" && typeof root.pushLog === "function") { try { root.pushLog("派系剧情线收尾 · " + facName(k), ""); } catch (e) { } }
  };
  function registerStory() {
    if (!root.EVENTS || typeof root.EVENTS.push !== "function") return 0;
    var have = {};
    root.EVENTS.forEach(function (e) { if (e && e.id) have[e.id] = 1; });
    var n = 0;
    STORY.forEach(function (e) { if (e && e.id && !have[e.id]) { root.EVENTS.push(e); n++; } });
    return n;
  }
  function storyPending(G) {
    var i;
    var pd = (G && G.pending) || [];
    for (i = 0; i < pd.length; i++) if (pd[i] && String(pd[i].id || "").indexOf("fac_st_") === 0) return true;
    var q = (G && G.queue) || [];
    for (i = 0; i < q.length; i++) if (q[i] && q[i].event && String(q[i].event.id || "").indexOf("fac_st_") === 0) return true;
    return false;
  }
  /* none / active / done：按 factionLedger 的「剧情」条目与 pending 判定 */
  function storyState(G, k) {
    var ls = (G && G.factionLedger) || [], any = false;
    for (var i = 0; i < ls.length; i++) {
      var L = ls[i];
      if (!L || L.act !== "剧情" || L.f !== k) continue;
      if (L.res === "st3") return "done";
      any = true;
    }
    if (any) return "active";
    var pd = (G && G.pending) || [];
    for (var j = 0; j < pd.length; j++) if (pd[j] && String(pd[j].id || "").indexOf("fac_st_" + k + "_") === 0) return "active";
    return "none";
  }
  /* 年度钩子调用：每年最多起一条新线，五派每条一局只走一次；
     优先给「对你在册成员平均信任较高、占比也不低」的那一派。 */
  function maybeStory(G, st) {
    if (!G || G.ended || !root.queueEvent) return null;
    if (fin(G.year, 0) < 3) return null;
    if (!STORY.length) return null;
    if (storyPending(G)) return null;
    var ledger = G.factionLedger || [];
    if (ledger.some(function (L) { return L && L.y === G.year && L.act === "剧情" && L.res === "st1"; })) return null;
    st = st || stats(G);
    var best = null;
    (st.list || []).forEach(function (r) {
      if (r.dyn) return;
      if (r.members < 4 || r.share < 0.10) return;
      if (storyState(G, r.k) !== "none") return;
      if (r.trustN && r.trust < 30) return;
      var sc = (r.trustN ? r.trust : 30) + r.share * 100;
      if (!best || sc > best.sc) best = { k: r.k, sc: sc };
    });
    if (!best) return null;
    var ev = null, want = "fac_st_" + best.k + "_1";
    STORY.forEach(function (x) { if (x.id === want) ev = x; });
    if (!ev) return null;
    var n0 = (G.queue || []).length;
    try { root.queueEvent(ev); } catch (e) { return null; }
    return ((G.queue || []).length > n0) ? ev : null;
  }

  /* ---------- 跨派联动：某派剧情线收尾后，最近的一派对头/盟友来跟进 ----------
     不新增存档字段：以 factionLedger 的「剧情 st3」条目为触发凭据，「跨派」条目做冷却与关系微调。 */
  function storySeriesName(k) {
    var nm = "剧情线";
    STORY.forEach(function (x) { if (x && x.id === "fac_st_" + k + "_3" && x.series && x.series.name) nm = x.series.name; });
    return nm;
  }
  ER["fac.x.rec"] = function (ev, c) {
    var G = root.G; if (!G) return;
    var raw = String((c && c.arg) || (ev && ev.arg) || ""), parts = raw.split("|");
    if (parts.length < 4) return;
    var a = parts[0], b = parts[1], res = parts[2], txt = parts.slice(3).join("|");
    if (!F()[a] || !F()[b] || !txt) return;
    pushFacLedger(G, "跨派", txt, a, b, res);
    if (typeof root.pushLog === "function") { try { root.pushLog("跨派联动 · " + facName(a) + "与" + facName(b), res === "split" ? "warn" : ""); } catch (e) { } }
  };
  function maybeCross(G, st, al) {
    if (!G || G.ended || !root.queueEvent) return null;
    if (fin(G.year, 0) < 4) return null;
    if (storyPending(G)) return null;
    var ledger = G.factionLedger || [];
    if (ledger.some(function (L) { return L && L.y === G.year && L.act === "跨派"; })) return null;
    var done = null;
    for (var i = ledger.length - 1; i >= 0; i--) {
      var L = ledger[i];
      if (!L || L.act !== "剧情" || L.res !== "st3" || !L.f || !F()[L.f]) continue;
      if (fin(L.y, 0) < G.year - 1) continue;
      if (ledger.some(function (x) { return x && x.act === "跨派" && x.f === L.f; })) continue;
      done = L; break;
    }
    if (!done) return null;
    al = al || alliances(G, st || stats(G));
    var rival = null, ally = null;
    al.forEach(function (p) {
      if (!p || (p.a !== done.f && p.b !== done.f)) return;
      var other = p.a === done.f ? p.b : p.a;
      if (!F()[other]) return;
      if (p.score <= -0.15) { if (!rival || p.score < rival.p.score) rival = { p: p, other: other }; }
      else { if (!ally || p.score > ally.p.score) ally = { p: p, other: other }; }
    });
    var pick = rival || ally;
    if (!pick) return null;
    var a = done.f, an = facName(a);
    var line = storySeriesName(a);
    var take = String(done.text || "").replace(/[。；;]+$/, "");
    var ev = null;
    if (rival && ally) {
      /* 两派同时在场：对头在会上发难，盟友私下探口风，三个选项各对一边 */
      var bnR = facName(rival.other), bnA = facName(ally.other);
      ev = {
        id: "fac_x:" + G.year, once: true, arg: a + "|" + rival.other,
        title: "「" + line + "」收尾之后，" + bnR + "把话顶了回来，" + bnA + "来探口风",
        text: an + "的「" + line + "」收了尾：" + take + "。" + bnR + "的人随后在会上把话顶了回来——同样的办法，凭什么只用在" + an + "盯着的那件事上？"
          + "与此同时，" + bnA + "的人私下探了口风：想把你这次的做法，写进两派下一份联名建议里。一边要说法，一边递梯子，都等着你开口。",
        choices: [
          { t: "顺着" + bnA + "的意思，把做法往外推", d: "多一个朋友，也多一笔人情",
            fx: { peers: [1, 3], achievement: [0, 2], integrity: [-1, 1] },
            runKey: "fac.x.rec", arg: a + "|" + ally.other + "|ally|顺着" + bnA + "的意思，把「" + line + "」的做法往外推" },
          { t: "只把这一件办完，两边都不接话", d: "事情到这儿为止",
            fx: { competence: [1, 3], trust: [0, 2] },
            runKey: "fac.x.rec", arg: a + "|" + rival.other + "|neutral|只把「" + line + "」这一件办完，不往外扩" },
          { t: "当场回绝" + bnR + "，把界限划清", d: "不给把柄，也不留话头",
            fx: { integrity: [2, 4], peers: [-2, 0] },
            runKey: "fac.x.rec", arg: a + "|" + rival.other + "|split|当场回绝" + bnR + "，把「" + line + "」的界限划清" }
        ]
      };
    } else {
      var b = pick.other, bn = facName(b);
      ev = {
        id: "fac_x:" + G.year, once: true, arg: a + "|" + b,
        title: rival ? ("「" + line + "」收尾之后，" + bn + "把话顶了回来") : ("「" + line + "」收尾之后，" + bn + "来探口风"),
        text: rival
          ? (an + "的「" + line + "」收了尾：" + take + "。" + bn + "的人随后在会上把话顶了回来——同样的办法，凭什么只用在" + an + "盯着的那件事上？他们要求照着办，至少要个说法。")
          : (an + "的「" + line + "」收了尾：" + take + "。" + bn + "的人第二天就来探口风：想把你这次的做法，写进两派下一份联名建议里。"),
        choices: [
          { t: "顺着他们的意思，把做法往外推", d: "多一个朋友，也多一笔人情",
            fx: { peers: [1, 3], achievement: [0, 2], integrity: [-1, 1] },
            runKey: "fac.x.rec", arg: a + "|" + b + "|ally|顺着" + bn + "的意思，把「" + line + "」的做法往外推" },
          { t: "只把这一件办完，不往外扩", d: "事情到这儿为止",
            fx: { competence: [1, 3], trust: [0, 2] },
            runKey: "fac.x.rec", arg: a + "|" + b + "|neutral|只把「" + line + "」这一件办完，不往外扩" },
          { t: "当场回绝，把界限划清", d: "不给把柄，也不留话头",
            fx: { integrity: [2, 4], peers: [-2, 0] },
            runKey: "fac.x.rec", arg: a + "|" + b + "|split|当场回绝" + bn + "，把「" + line + "」的界限划清" }
        ]
      };
    }
    var n0 = (G.queue || []).length;
    try { root.queueEvent(ev); } catch (e) { return null; }
    return ((G.queue || []).length > n0) ? ev : null;
  }

  /* ---------- 跨派回响：跨派联动次年，按当时选的态度再落一张后续事件卡 ----------
     读前一年（或前年）的「跨派」台账条目，同一对派系只回响一次、每年最多一次；
     结果写「回响」台账（res: ally / neutral / split），三年内微调该对合流指数 ±0.04。 */
  ER["fac.echo.rec"] = function (ev, c) {
    var G = root.G; if (!G) return;
    var raw = String((c && c.arg) || (ev && ev.arg) || ""), parts = raw.split("|");
    if (parts.length < 4) return;
    var a = parts[0], b = parts[1], res = parts[2], txt = parts.slice(3).join("|");
    if (!F()[a] || !F()[b] || !txt) return;
    pushFacLedger(G, "回响", txt, a, b, res);
    if (typeof root.pushLog === "function") { try { root.pushLog("派系回响 · " + facName(a) + "与" + facName(b), res === "split" ? "warn" : ""); } catch (e) { } }
  };
  function maybeEcho(G, st, al) {
    if (!G || G.ended || !root.queueEvent) return null;
    if (fin(G.year, 0) < 5) return null;
    if (storyPending(G)) return null;
    var ledger = G.factionLedger || [];
    if (ledger.some(function (L) { return L && L.y === G.year && L.act === "回响"; })) return null;
    var src = null;
    for (var i = ledger.length - 1; i >= 0; i--) {
      var L = ledger[i];
      if (!L || L.act !== "跨派" || !L.a || !L.b || !F()[L.a] || !F()[L.b]) continue;
      if (fin(L.y, 0) > G.year - 1 || fin(L.y, 0) < G.year - 2) continue;
      if (ledger.some(function (x) { return x && x.act === "回响" && ((x.a === L.a && x.b === L.b) || (x.a === L.b && x.b === L.a)); })) continue;
      src = L; break;
    }
    if (!src) return null;
    var a = String(src.a), b = String(src.b), an = facName(a), bn = facName(b);
    var prev = String(src.res || "neutral");
    var line = storySeriesName(a);
    var ev = null;
    if (prev === "ally") {
      ev = {
        id: "fac_e:" + G.year, once: true, arg: a + "|" + b + "|ally",
        title: an + "与" + bn + "走近之后，联名成了惯例",
        text: an + "与" + bn + "自「" + line + "」之后走到了一起，如今会前先对口径已经成了惯例。这一回，两派把一份联名建议直接摆到你桌上，等你点头。",
        choices: [
          { t: "点头，把联名固定成惯例", d: "两派合流，往后省不少口舌",
            fx: { peers: [2, 4], achievement: [0, 2], integrity: [-1, 1] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|ally|默许" + an + "与" + bn + "把联名固定成惯例" },
          { t: "只批这一件，不让他们养成惯例", d: "事归事，规矩归规矩",
            fx: { competence: [1, 3], trust: [0, 2] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|neutral|只批" + an + "与" + bn + "这一件联名，不让他们养成惯例" },
          { t: "把两派叫到一起，当面把话挑明", d: "走近可以，别拿联名当筹码",
            fx: { integrity: [2, 4], peers: [-2, 0] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|split|把" + an + "与" + bn + "叫到一起，当面把联名的事挑明" }
        ]
      };
    } else if (prev === "split") {
      ev = {
        id: "fac_e:" + G.year, once: true, arg: a + "|" + b + "|split",
        title: "划清界限之后，" + an + "与" + bn + "下面的人开始站队",
        text: an + "与" + bn + "上次把界限划清之后，下面的处室跟着分了两边：同一份材料，一边签、一边压；开会时谁也不接谁的话。事情眼看要挂起来。",
        choices: [
          { t: "按分工办事，谁的活谁签字", d: "不划线，只认分工",
            fx: { competence: [2, 4], achievement: [0, 2] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|neutral|按分工办事，谁的活谁签字，不搞划线" },
          { t: "支持把界限写进流程，各管一摊", d: "把丑话写进制度里",
            fx: { integrity: [1, 3], peers: [-1, 1] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|split|把" + an + "与" + bn + "的界限写进流程，各管一摊" },
          { t: "把两派的人叫来，各让一步", d: "事情还得有人一起办",
            fx: { peers: [2, 4], energy: [-4, -2], integrity: [0, 2] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|ally|把" + an + "与" + bn + "的人叫来，各让一步，重新搭伙" }
        ]
      };
    } else {
      ev = {
        id: "fac_e:" + G.year, once: true, arg: a + "|" + b + "|neutral",
        title: "两边都留了余地之后，" + an + "与" + bn + "的人来问你的口风",
        text: an + "与" + bn + "上次在「" + line + "」之后各自留了余地，观望的人不少。如今两派的人都来问你的口风：往后到底是各走各的，还是还有得谈。",
        choices: [
          { t: "告诉他们，事情办完就过去了", d: "别急着划线",
            fx: { competence: [1, 3], trust: [0, 2] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|neutral|让" + an + "与" + bn + "别急着划线，事情办完就过去了" },
          { t: "透个话：两派能合作的地方还多", d: "给个台阶，看他们接不接",
            fx: { peers: [1, 3], achievement: [0, 2] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|ally|向" + an + "与" + bn + "透话，两派能合作的地方还多" },
          { t: "当面把话说明：各管一摊", d: "别互相试探",
            fx: { integrity: [2, 4], peers: [-1, 1] },
            runKey: "fac.echo.rec", arg: a + "|" + b + "|split|当面把话说明：" + an + "与" + bn + "各管一摊，别互相试探" }
        ]
      };
    }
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
      ".fac-wrap{max-width:1200px;margin:0 auto}",
      ".facx-head{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:center;margin-bottom:16px;background:#FDFCF8;border:1px solid var(--line,#E3E0D5);border-radius:var(--r-lg,16px);padding:16px 18px;box-shadow:var(--shadow-sm,0 1px 2px rgba(35,28,16,.08))}",
      ".facx-sharebar{display:flex;height:14px;border-radius:7px;overflow:hidden;background:#EFE9DB;gap:2px}",
      ".facx-sharebar i{display:block;height:100%}",
      ".facx-legend{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:11px}",
      ".facx-lg{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-2,#4A525A)}",
      ".facx-lg i{width:10px;height:10px;border-radius:3px;flex:none}",
      ".facx-lg b{font-variant-numeric:tabular-nums;color:var(--navy,#1B344D)}",
      ".facx-lg em{font-style:normal;font-size:11px;color:var(--ink-3,#6B7278)}",
      ".facx-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}",
      ".facx-stat{background:var(--paper-3,#F6F4EE);border:1px solid var(--line,#E3E0D5);border-radius:10px;padding:7px 10px;display:flex;flex-direction:column;gap:1px}",
      ".facx-stat span{font-size:10.5px;color:var(--ink-3,#6B7278)}",
      ".facx-stat b{font-family:var(--serif);font-size:18px;color:var(--navy,#1B344D);line-height:1.25}",
      ".facx-stat em{font-style:normal;font-size:10.5px;color:var(--ink-3,#6B7278)}",
      ".facx-cols{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:16px;align-items:start}",
      ".facx-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}",
      ".fac-card{background:#FDFCF8;border:1px solid var(--line,#E3E0D5);border-top:3px solid var(--fc,#8C3A2B);border-radius:var(--r,12px);padding:12px 14px;box-shadow:var(--shadow-sm,0 1px 2px rgba(35,28,16,.08))}",
      ".fac-card h3{margin:0 0 2px;font-size:15px;color:var(--navy,#1B344D);display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
      ".facx-card-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}",
      ".facx-share{text-align:right;flex:none}",
      ".facx-share b{display:block;font-family:var(--serif);font-size:20px;color:var(--fc,#8C3A2B);line-height:1.1;font-variant-numeric:tabular-nums}",
      ".facx-share span{font-size:10.5px;color:var(--ink-3,#6B7278)}",
      ".fac-motto{font-size:12px;color:var(--seal,#8C3A2B);margin:1px 0 8px}",
      ".fac-bar{height:7px;background:#EDE7D8;border-radius:4px;overflow:hidden;margin:0 0 8px}",
      ".fac-bar i{display:block;height:100%}",
      ".fac-meta{font-size:12px;color:var(--ink-2,#4A525A);line-height:1.7}",
      ".facx-meta{display:flex;flex-wrap:wrap;gap:2px 14px;margin-bottom:4px}",
      ".fac-planks{margin:4px 0 6px;padding-left:16px;font-size:12.5px;line-height:1.7;color:#2B3542}",
      ".fac-planks li{margin:1px 0}",
      ".facx-att{font-size:12px;color:var(--ink-2,#4A525A);background:var(--paper-3,#F6F4EE);border-radius:8px;padding:5px 9px;margin:6px 0 2px;line-height:1.6}",
      ".facx-att span{color:var(--ink-3,#6B7278);margin-right:6px;font-size:11px}",
      ".fac-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}",
      ".fac-tag{font-size:11px;padding:1px 7px;border-radius:10px;background:#F1ECE0;color:#4A5568}",
      ".fac-tag.good{background:#E7F1E9;color:#2F6B4F}",
      ".fac-tag.bad{background:#F7E6E2;color:#9C3B2E}",
      ".facx-side{display:flex;flex-direction:column;gap:12px;min-width:0}",
      ".fac-box{background:#FDFCF8;border:1px solid var(--line,#E3E0D5);border-radius:var(--r,12px);padding:12px 14px;box-shadow:var(--shadow-sm,0 1px 2px rgba(35,28,16,.08))}",
      ".fac-box h3{margin:0 0 8px;font-size:14px;color:var(--navy,#1B344D);display:flex;align-items:center;gap:8px}",
      ".fac-box h3 .pill{margin-left:auto;font-weight:400}",
      ".facx-box-sub{font-size:11px;color:var(--ink-3,#6B7278);line-height:1.55;margin:-4px 0 8px}",
      ".fac-pair{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed #EDE7D8;font-size:12.5px;flex-wrap:wrap}",
      ".fac-pair:last-child{border-bottom:0}",
      ".fac-pair b{min-width:104px;color:var(--navy,#1B344D)}",
      ".fac-pair .fac-bar{flex:1;margin:0;min-width:60px}",
      ".fac-pair .fac-sc{width:42px;text-align:right;font-variant-numeric:tabular-nums;color:var(--ink-2,#4A525A)}",
      ".fac-pair .fac-meta{min-width:72px;font-size:11px;color:var(--ink-3,#6B7278)}",
      ".fac-lab{font-size:11px;padding:1px 7px;border-radius:10px;min-width:36px;text-align:center}",
      ".fac-lab.merge{background:#B03A2E;color:#fff}",
      ".fac-lab.tacit{background:#E7F1E9;color:#2F6B4F}",
      ".fac-lab.watch{background:#F1ECE0;color:#6B6456}",
      ".fac-lab.rival{background:#F7E6E2;color:#9C3B2E}",
      ".fac-log{font-size:12.5px;line-height:1.7;color:#2B3542;max-height:330px;overflow-y:auto;padding-right:2px}",
      ".fac-log div{padding:3px 0;border-bottom:1px dashed #F0EADB}",
      ".fac-log div:last-child{border-bottom:0}",
      ".fac-log .fac-log-link{all:unset;cursor:pointer;margin-left:6px;font-size:11.5px;color:var(--seal,#8C3A2B);border-bottom:1px dashed var(--seal,#8C3A2B)}",
      ".fac-log .fac-log-link:hover{color:#B03A2E}",
      ".facx-note{margin-top:12px;line-height:1.7}",
      "@media(max-width:1180px){.facx-head{grid-template-columns:1fr}.facx-cols{grid-template-columns:1fr}.facx-side{position:static}.facx-side .fac-log{max-height:none}}",
      "@media(max-width:760px){.facx-grid{grid-template-columns:1fr}.facx-sharebar{height:12px}.fac-pair b{min-width:100%}.fac-card{padding:11px 12px}}"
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
    var sorted = st.list.slice().sort(function (a, b) { return b.share - a.share; });
    var segs = sorted.map(function (r) {
      var pf = platformOf(r.k);
      return '<i style="width:' + Math.max(0, r.share * 100).toFixed(1) + '%;background:' + pf.color + '" title="' + esc(r.n + " " + pct(r.share)) + '"></i>';
    }).join("");
    var legend = sorted.map(function (r) {
      var pf = platformOf(r.k);
      return '<span class="facx-lg"><i style="background:' + pf.color + '"></i>' + esc(r.n) + '<b>' + pct(r.share) + '</b><em>' + r.members + ' 人</em></span>';
    }).join("");
    var mergeN = al.filter(function (x) { return x.label === "合流"; }).length;
    var rivalN = al.filter(function (x) { return x.label === "角力"; }).length;
    var doneN = st.list.filter(function (r) { return storyState(G, r.k) === "done"; }).length;
    var head = '<div class="facx-head">'
      + '<div class="facx-shares"><div class="facx-sharebar">' + segs + '</div><div class="facx-legend">' + legend + '</div></div>'
      + '<div class="facx-stats">'
      + '<div class="facx-stat"><span>在册干部</span><b>' + st.total + ' 人</b><em>五派合计</em></div>'
      + '<div class="facx-stat"><span>合流</span><b>' + mergeN + ' 对</b><em>倾向走近</em></div>'
      + '<div class="facx-stat"><span>角力</span><b>' + rivalN + ' 对</b><em>公开较劲</em></div>'
      + '<div class="facx-stat"><span>剧情线</span><b>' + doneN + ' / 5</b><em>已收尾</em></div>'
      + '</div></div>';
    var cards = sorted.map(function (r) {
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
      var ss = storyState(G, r.k);
      var stTag = ss === "done" ? '<span class="fac-tag good">剧情线已收尾</span>'
        : (ss === "active" ? '<span class="fac-tag">剧情线推进中</span>' : "");
      var hk = homeOf(r.k);
      var softBg = EMB_SOFT[hk] || EMB_SOFT.prag;
      var lface = "";
      if (r.leaderId) {
        var lnpc = (typeof root.findNpc === "function" && root.findNpc(r.leaderId)) || null;
        if (!lnpc) lnpc = ((root.G && root.G.world && root.G.world.npcs) || []).filter(function (x) { return x.id === r.leaderId; })[0];
        if (lnpc && typeof root.npcPortraitHtml === "function") {
          try { lface = root.npcPortraitHtml(lnpc, { raw: true, w: 34 }) || ""; } catch (eLp) { lface = ""; }
        }
      }
      var leaderHtml = r.leaderId ? '<div class="facx-leader" title="' + esc(r.leaderName + (r.leaderTitle ? " · " + r.leaderTitle : "")) + '">'
        + '<div class="facx-leader-face">' + lface + '</div>'
        + '<div class="facx-leader-meta"><b>' + esc(r.leaderName) + '</b><span>' + esc(r.leaderTitle || "在任干部") + '</span></div>'
        + '<span class="facx-leader-role">' + esc(r.leaderRole || "首席代表") + '</span></div>' : "";
      return '<div class="fac-card" style="--fc:' + pf.color + '">'
        + '<div class="facx-card-top"><div class="facx-h-title"><div class="facx-emblem" style="border-color:' + pf.color + ';background:' + softBg + '">' + emblemSvg(hk) + '</div><div>'
        + '<h3>' + esc(r.n) + (r.dyn ? '<span class="fac-tag">分裂翼</span>' : "") + '</h3>'
        + '<div class="fac-motto">「' + esc(pf.motto) + '」</div>'
        + '</div></div><div class="facx-share"><b>' + pct(r.share) + '</b><span>在册 ' + r.members + ' 人</span></div></div>'
        + leaderHtml
        + '<div class="fac-bar"><i style="width:' + Math.round(r.share * 100) + '%;background:' + pf.color + '"></i></div>'
        + '<div class="fac-meta facx-meta"><span>今年转入 <b>' + r.inYear + '</b> / 转出 <b>' + r.outYear + '</b></span>'
        + '<span>平均信任 <b>' + (r.trustN ? r.trust : "—") + '</b>（' + r.relLabel + '）</span></div>'
        + '<ul class="fac-planks">' + (pf.planks || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>'
        + '<div class="facx-att"><span>在施政策</span>' + esc(att) + '</div>'
        + '<div class="fac-tags">' + prefer + avoid + bottom + stTag + '</div>'
        + '</div>';
    }).join("");
    var pairs = al.map(function (x) {
      var w = Math.round((x.score + 1) / 2 * 100);
      return '<div class="fac-pair"><b>' + esc(x.an) + ' × ' + esc(x.bn) + '</b>'
        + '<span class="fac-lab ' + x.cls + '">' + x.label + '</span>'
        + '<div class="fac-bar"><i style="width:' + w + '%;background:' + (x.score >= 0 ? "#2F6B4F" : "#B03A2E") + '"></i></div>'
        + '<span class="fac-sc">' + (x.score >= 0 ? "+" : "") + x.score.toFixed(2) + '</span>'
        + '<span class="fac-meta">合计占 ' + pct(x.power) + '</span></div>';
    }).join("");
    var logs = (G.factionLedger || []).slice(-12).reverse().map(function (L) {
      var t = (L.y !== undefined) ? ((typeof root.absYearOf === "function" ? root.absYearOf(L.y) : L.y) + " 年 " + fin(L.m, 1) + " 月") : "";
      var aid = articleOf(G, L);
      var link = aid ? '<button class="fac-log-link" onclick="HX.factions.openNews(\'' + esc(aid) + '\')">看报道</button>' : "";
      return '<div><span style="color:var(--ink-3,#5F676E)">' + esc(t) + '</span> · <b>' + esc(L.act || "动态") + '</b> · ' + esc(L.text || "") + link + '</div>';
    }).join("") || '<div>暂无派系动态记录。</div>';
    return '<div class="screen"><div class="screen-in">' + top
      + '<div class="screen-body"><div class="fac-wrap">'
      + head
      + '<div class="facx-cols">'
      + '<div class="facx-grid">' + cards + '</div>'
      + '<aside class="facx-side">'
      + '<div class="fac-box"><h3>联盟与角力<span class="pill">' + al.length + ' 对</span></h3>'
      + '<div class="facx-box-sub">合流指数 = 纲领底分 + 在施政策满意度 + 近年人员渗透与跨派/回响联动；≥ 0.55 且两派合计占在册干部 35% 以上，年度结算记一笔「合流」并写进年报与风闻。</div>'
      + pairs + '</div>'
      + '<div class="fac-box"><h3>派系动态纪要<span class="pill">近 ' + Math.min(12, (G.factionLedger || []).length) + ' 条</span></h3><div class="fac-log">' + logs + '</div></div>'
      + '</aside></div>'
      + '<div class="stat-help facx-note">实力按在册干部人数计；对在施政策的态度只统计实施中或调整中的政策；信任取自你与本派在册成员的关系均值。</div>'
      + '</div></div></div></div>';
  }

  /* 派系纪要 → 对应新闻稿：按 news.js 编发派系动态稿时的 eventKey 口径回查，找不到稿就不给入口 */
  function articleOf(G, L) {
    try {
      if (!L) return "";
      var act = String(L.act || ""), res = String(L.res || "");
      var kind = act === "合流" ? "merge" : (act === "跨派" ? "cross" : (act === "回响" ? "echo" : ((act === "剧情" && res === "st3") ? "story" : "")));
      if (!kind) return "";
      var y = fin(L.y, 0), a = String(L.a || ""), b = String(L.b || "");
      var want = kind === "story" ? ("fac:story:" + a + ":" + y)
        : (kind === "merge" ? ("fac:merge:" + a + ":" + b + ":" + y)
          : (kind === "echo" ? ("fac:echo:" + a + ":" + b + ":" + y) : ("fac:cross:" + a + ":" + b + ":" + y)));
      var items = (G && G.news && G.news.items) || [];
      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        if (it && it.eventKey === want) return it.id;
      }
    } catch (e) { }
    return "";
  }
  function openNews(id) {
    var G = root.G; if (!G || !id) return;
    if (root.HX && root.HX.news && root.HX.news.openArticle) {
      G.screen = "news";
      root.HX.news.openArticle(id);
      return;
    }
    G.screen = "news";
    if (typeof root.render === "function") root.render();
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
      var sd = (st.list || []).filter(function (r) { return storyState(G, r.k) === "done"; }).length;
      return "五派纲领与联盟 · 在册 " + st.total + " 人 · 合流 " + m + " 对 · 角力 " + rv + " 对 · 剧情线 " + sd + "/5";
    } catch (e) { return "五派纲领与联盟博弈"; }
  }

  HX.factions = {
    stats: stats, alliances: alliances, tick: tick, maybeEvent: maybeEvent, maybeStory: maybeStory, maybeCross: maybeCross, maybeEcho: maybeEcho, storyState: storyState, _storySeriesName: storySeriesName,
    screenHtml: screenHtml, open: open, navHint: navHint, openNews: openNews, _articleOf: articleOf,
    PLATFORM: PLATFORM, BASE: BASE, _labelOf: labelOf, STORY: STORY, registerStory: registerStory
  };
  registerStory();
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

