/* ============================================================
   HX.intlSim ② 国与国 / 国际组织（逻辑层）
   ------------------------------------------------------------
   成对关系（G.intl.p）是国家间关系的唯一真相源：每一对都有关系值、同盟、制裁、
   贸易安排与战争状态。每年按「关系 → 事件 → 状态改写」推进，事件全部由状态触发：
     关系 < -62 且已互裁 → 战争；< -35 → 边境/海上冲突；< -42 → 制裁；
     大国间关系转负 → 关税战；关系 > 52 且有共同对手 → 结盟；> 30 → 贸易安排；
     制裁中关系回暖 → 解除；战争按军力与体量逐年推进，胜负或僵局都会收场。
   国际组织：环球理事会（停火呼吁 / 集体制裁 / 人道援助 / 贸易倡议）、两大军事集团
   （演习 / 扩员 / 对东澜共同立场）、能源输出国会议（减产保价 / 增产稳价）、
   环中洲经济合作组织（关税减让 / 紧急援助）。决议按成员关系与体量加权表决。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var S = HX.intlSim; if (!S) return;
  var C = S.C, N = C.length, BY = S.BY, ORGS = S.ORGS, D = HX.intlData;
  var fin = S.fin, clamp = S.clamp, r1 = S.r1, pairOf = S.pairOf, pairKey = S.pairKey, eachPair = S.eachPair, warsOf = S.warsOf, devOf = S.devOf, rng = S.rng;
  S.TMP = { drag: {}, kick: 0, prest: 0 };

  var FUSE = {
    energy: "争议地区的油气田开采权", minerals: "跨境矿区的划界与开采", water: "跨境河流的水源分配与水利工程",
    food: "粮食出口禁运与农产品关税", sealane: "海峡通行权与渔业海域划界", tech: "技术出口管制与人才争夺",
    finance: "金融制裁与境外资产冻结", hegemony: "势力范围与前沿军事部署"
  };
  var FRICT = [
    function (a, b) { return { t: a.name + "召回驻" + b.name + "大使，两国关系趋冷", s: "外交渠道收窄，双边事务转为临时代办级磋商" }; },
    function (a, b) { return { t: a.name + "与" + b.name + "互相加征部分商品关税", s: "涉及" + a.industry.split(" · ")[0] + "与" + b.industry.split(" · ")[0] + "，规模有限但信号明确" }; },
    function (a, b) { return { t: a.name + "与" + b.name + "在争议海域发生执法船对峙", s: "双方各自公布现场画面，均指责对方率先越线" }; },
    function (a, b) { return { t: a.name + "临时关闭与" + b.name + "接壤的口岸", s: "官方理由是「技术检修」，商界担心影响边贸" }; },
    function (a, b) { return { t: a.name + "就" + b.interest + "问题召见" + b.name + "使节提出交涉", s: "双方措辞强硬，但都表示希望通过对话解决" }; }
  ];
  function blocOf(I, co) { var c = I.c[co.id]; return (c && c.bloc) || ""; }
  function stepPairs(G, I, r, L, minor, year) {
    var W = I.w, TMP = S.TMP, rivals = {}, newWars = 0;
    C.forEach(function (co) { rivals[co.id] = []; });
    eachPair(I, function (a, b, p) { if (p.rel < -40) { rivals[a.id].push(b.id); rivals[b.id].push(a.id); } });
    function sharedRival(aid, bid) {
      var ra = rivals[aid];
      for (var i = 0; i < ra.length; i++) if (ra[i] !== bid && rivals[bid].indexOf(ra[i]) >= 0) return true;
      return false;
    }
    eachPair(I, function (a, b, p) {
      var ca = I.c[a.id], cb = I.c[b.id];
      /* —— 进行中的战争 —— */
      if (p.war && p.war.on) {
        p.war.yr++; TMP.kick += 0;
        var adv = (ca.mil - cb.mil) / 7 + (ca.gdp - cb.gdp) / Math.max(ca.gdp, cb.gdp) * 3 + (r() - 0.5) * 16;
        p.war.score = clamp(fin(p.war.score, 0) + adv, -100, 100); p.war.cas = fin(p.war.cas, 0) + 1 + r();
        TMP.kick += 1.5;
        if (Math.abs(p.war.score) >= 55 || p.war.yr >= 5 || p.war.peacePush) {
          var win = Math.abs(p.war.score) >= 55 ? (p.war.score > 0 ? a : b) : null, lose = win ? (win === a ? b : a) : null;
          p.war.on = false; p.war.end = year; p.war.peacePush = false; p.rel = -45; p.sanc = "";
          if (win) { I.c[win.id].stability = clamp(I.c[win.id].stability + 6, 5, 99); I.c[lose.id].stability = clamp(I.c[lose.id].stability - 6, 5, 99); }
          L({ title: win ? (win.name + "与" + lose.name + "签署停战协定，战争结束") : (a.name + "与" + b.name + "战争陷入僵局，双方就地停火"),
            sub: "战争历时 " + p.war.yr + " 年，伤亡与损耗指数 " + Math.round(p.war.cas) + (win ? "，" + win.name + "在战场上占优" : "，谁都没能推进战线"),
            body: ["在多方斡旋下，" + a.name + "与" + b.name + "代表在第三国签署停火协定，约定脱离接触并设立缓冲区。", win ? (lose.name + "接受了对其不利的停火线，国内出现要求追责的声音；" + win.name + "则承诺不借机提出额外领土要求。") : "双方均宣称达成了体面的结果，但悬而未决的分歧只是被暂时冻结。", "战后重建、难民返乡与战俘交换，将在后续数年逐步推进。"],
            importance: 3, cat: "breaking", place: (win || a).capital, related: { country: (win || a).id, country2: (win ? lose.id : b.id) },
            month: 1 + Math.floor(r() * 12), facts: [{ k: "历时", v: p.war.yr + " 年" }, { k: "结果", v: win ? win.name + "占优" : "僵局停火" }], kind: "peace" });
        }
        return;
      }
      /* —— 关系向目标值回归 —— */
      var ba = blocOf(I, a), bb = blocOf(I, b), sameBloc = ba && ba === bb, diffBloc = ba && bb && ba !== bb;
      var sh = sharedRival(a.id, b.id);
      var feud = S.FEUD && S.FEUD[pairKey(a.id, b.id)];
      var target = (sameBloc ? 48 : 0) + (diffBloc ? -12 : 0) + (a.cont === b.cont ? 6 : 0) + (p.ally ? 45 : 0) + (sh ? 18 : 0) + (feud ? -38 : 0)
        + (devOf(ca) === 2 && devOf(cb) === 2 ? 6 : 0) + (a.ik === b.ik ? (ca.gdp > 50000 && cb.gdp > 50000 ? -16 : -4) : 0)
        + (p.trade ? 14 : 0) - (p.sanc ? 30 : 0) - W.tension * (diffBloc ? 0.12 : 0.05);
      p.rel = clamp(p.rel + (target - p.rel) * 0.16 + (r() - 0.5) * 7, -100, 100);
      var relNow = Math.round(p.rel);
      /* —— 战争爆发：关系跌穿底线、已有制裁在身、无大国保护伞 —— */
      if (p.rel < -62 && (p.sanc || feud)) {
        var big = ca.gdp >= cb.gdp ? a : b, small = big === a ? b : a, deter = false;
        for (var i = 0; i < N; i++) { var x = C[i]; if (x.id === a.id || x.id === b.id) continue; if (pairOf(I, small.id, x.id).ally && I.c[x.id].gdp > I.c[big.id].gdp * 2) { deter = true; break; } }
        if (!deter && r() < 0.05 + Math.max(0, W.tension - 40) / 900 + (a.cont === b.cont ? 0.05 : 0) + (feud ? 0.04 : 0)) {
          p.war = { on: true, since: year, yr: 0, score: 0, cas: 0 }; p.ally = 0; p.trade = 0; p.rel = -100;
          newWars++; TMP.kick += 8;
          L({ title: a.name + "与" + b.name + "爆发边境战争", sub: "导火索：" + (feud || FUSE[a.ik] || FUSE[b.ik] || "边境争端") + "；两国关系 " + relNow,
            body: [a.name + "与" + b.name + "军队在接壤地带爆发激烈交火，双方均指责对方率先开火。", "此前两国已互相关闭边境、互相制裁多年，围绕" + (feud || FUSE[a.ik] || FUSE[b.ik]) + "的谈判数度破裂。", "周边国家已提升戒备，国际能源与大宗商品市场应声波动。"],
            importance: 3, cat: "breaking", place: a.capital, related: { country: a.id, country2: b.id }, month: 1 + Math.floor(r() * 12),
            facts: [{ k: "军力对比", v: Math.round(ca.mil) + " : " + Math.round(cb.mil) }, { k: "两国关系", v: relNow }], kind: "war" });
          return;
        }
      }
      /* —— 边境/海上冲突：战争前一级 —— */
      if (p.rel < -35 && r() < 0.07) {
        p.rel = clamp(p.rel - 8 - r() * 6, -100, 100); TMP.kick += 3;
        var sea = a.geo !== "inland" && b.geo !== "inland";
        L({ title: a.name + "与" + b.name + (sea ? "在争议海域发生军舰对峙" : "在边境地区发生交火"), sub: "两国关系 " + relNow + "，此前的制裁与外交摩擦未能化解",
          body: [sea ? (a.name + "与" + b.name + "的执法与海军舰艇在争议海域近距离对峙，持续数小时后脱离接触。") : (a.name + "与" + b.name + "边防部队在争议地段交火，双方各有人员伤亡。"), "两国均称是对方挑衅在先。国际社会呼吁保持克制，避免局势滑向全面战争。"],
          importance: 2, cat: "breaking", place: a.capital, related: { country: a.id, country2: b.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "两国关系", v: relNow }], kind: "clash" });
        return;
      }
      /* —— 世仇危机升级：历史积怨被现实事件点燃 —— */
      if (feud && p.rel > -70 && r() < 0.06 + W.tension / 1000) {
        var was2 = Math.round(p.rel); p.rel = clamp(p.rel - 14 - r() * 6, -100, 100); TMP.kick += 3;
        L({ title: a.name + "与" + b.name + "围绕" + feud + "的争端骤然升级", sub: "两国关系 " + was2 + " → " + Math.round(p.rel) + "，双方互相召回外交官",
          body: [a.name + "与" + b.name + "就" + feud + "再起争执，谈判破裂后双方互相召回外交官，边境与口岸气氛紧张。", "国际观察人士担心，若继续升级，两国可能滑向制裁乃至军事冲突。"],
          importance: 2, cat: "breaking", place: a.capital, related: { country: a.id, country2: b.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "争端", v: feud }, { k: "两国关系", v: Math.round(p.rel) }], kind: "crisis" });
        return;
      }
      /* —— 制裁 —— */
      if (p.rel < -42 && !p.sanc && r() < 0.10) {
        var agg = ca.gdp >= cb.gdp ? a : b, tgt = agg === a ? b : a;
        p.sanc = agg.id + ">" + tgt.id; p.sancY = year; p.rel = clamp(p.rel - 6, -100, 100); TMP.kick += 1;
        L({ title: agg.name + "宣布对" + tgt.name + "实施经济制裁", sub: "冻结资产、限制出口与投融资，两国关系 " + relNow,
          body: [agg.name + "政府宣布对" + tgt.name + "实施新一轮经济制裁，涉及" + tgt.industry.split(" · ")[0] + "等关键领域。", agg.leadTitle + "方面称，此举是对" + tgt.name + "在" + (FUSE[tgt.ik] || "争议问题") + "上「一再越线」的回应。", tgt.name + "斥之为「单边胁迫」，表示将采取反制措施。"],
          importance: 2, place: agg.capital, related: { country: agg.id, country2: tgt.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "制裁方", v: agg.name }, { k: "被制裁方", v: tgt.name }], kind: "sanction" });
        return;
      }
      /* —— 大国关税战 —— */
      if (p.rel < -8 && ca.gdp > 40000 && cb.gdp > 40000 && year - fin(p.tw, -9) >= 4 && r() < 0.08) {
        p.tw = year; p.rel = clamp(p.rel - 8, -100, 100); TMP.drag[a.id] = (TMP.drag[a.id] || 0) - 0.6; TMP.drag[b.id] = (TMP.drag[b.id] || 0) - 0.6;
        L({ title: a.name + "与" + b.name + "互相加征关税，贸易摩擦升级", sub: "两个经济体的年产出合计 " + r1((ca.gdp + cb.gdp) / 10000) + " 万亿，全球产业链承压",
          body: [a.name + "宣布对自" + b.name + "进口的部分商品加征关税，" + b.name + "随后公布反制清单。", ["受影响的企业开始评估调整供应链，市场担心两国关系进一步滑向「脱钩」。", "两国商会都接到企业问询，航运与报关订单出现观望，谁也不敢把长期合同签死。", "港口和货代最先感到风向，几家出口商开始打听第三国转口的路子。", "分析机构下调了两国双边贸易预期，企业财务部门忙着重算成本。", "边境口岸的货车排起长队，清关时间拉长，部分订单被推迟或取消。", "消息一出，相关行业股价走低，两国商界呼吁尽快回到谈判桌。"][(year * 3 + a.name.length + b.name.length + Math.round(Math.abs(p.rel))) % 6]],
          importance: 2, cat: "finance", outlet: "cjgc", related: { country: a.id, country2: b.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "两国关系", v: Math.round(p.rel) }] });
        return;
      }
      /* —— 结盟：有共同对手、关系够热 —— */
      if (p.rel > 52 && !p.ally && sh && r() < 0.14) {
        p.ally = year;
        L({ title: a.name + "与" + b.name + "签署共同防御条约", sub: "两国关系 " + relNow + "，面对共同压力走到一起",
          body: [a.name + "与" + b.name + "在" + a.capital + "签署共同防御条约，约定一方受攻击时另一方提供支援。", "条约还包括联合演习、情报共享与军购便利安排。观察人士认为，这是两国面对共同对手抱团取暖的结果。"],
          importance: 2, place: a.capital, related: { country: a.id, country2: b.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "缔约方", v: a.name + "、" + b.name }], kind: "alliance" });
        return;
      }
      /* —— 解除制裁 —— */
      if (p.sanc && (p.rel > -34 ? r() < 0.35 : (p.rel > -50 && year - fin(p.sancY, year) >= 8 && r() < 0.15))) {
        var t = p.sanc.split(">"), ag = BY[t[0]], tg = BY[t[1]]; p.sanc = "";
        L({ title: ag.name + "宣布解除对" + tg.name + "的经济制裁", sub: "两国关系回升至 " + Math.round(p.rel) + "，经贸往来逐步恢复",
          body: [ag.name + "宣布分阶段解除对" + tg.name + "的经济制裁，首批措施涵盖金融结算与部分商品出口。", "两国商界对此表示欢迎，预计双边贸易将在两年内恢复到制裁前水平。"],
          importance: 2, place: ag.capital, related: { country: ag.id, country2: tg.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "解除方", v: ag.name }, { k: "对象", v: tg.name }], kind: "lift" });
        return;
      }
      /* —— 关系解冻 —— */
      if (p.rel < -18 && !p.sanc && r() < 0.08) {
        var was = Math.round(p.rel); p.rel = clamp(p.rel + 18, -100, 100);
        var o = { title: a.name + "与" + b.name + "关系解冻，恢复大使级往来", sub: "两国关系由 " + was + " 回升至 " + Math.round(p.rel), body: [a.name + "与" + b.name + "宣布恢复大使级外交关系，并重启搁置多年的双边磋商。", "双方同意先从贸易与人文领域入手，逐步重建互信；核心分歧仍待后续谈判。"], place: a.capital, related: { country: a.id, country2: b.id }, importance: 2, facts: [{ k: "关系回升", v: was + " → " + Math.round(p.rel) }], kind: "thaw" };
        if (was < -40) L(o); else minor.push({ w: 1, o: o });
        return;
      }
      /* —— 贸易便利化安排 —— */
      if (p.rel > 30 && !p.trade && !p.sanc && r() < 0.03) {
        p.trade = year; TMP.drag[a.id] = (TMP.drag[a.id] || 0) + 0.15; TMP.drag[b.id] = (TMP.drag[b.id] || 0) + 0.15;
        minor.push({ w: 1, o: { title: a.name + "与" + b.name + "签署贸易便利化安排", sub: "涉及" + a.industry.split(" · ")[0] + "与" + b.industry.split(" · ")[0] + "，互降部分关税", body: [a.name + "与" + b.name + "签署贸易便利化安排，双方同意降低部分商品关税并简化通关程序。", "据测算，安排生效后双边贸易额有望逐年增长。"], importance: 1, place: a.capital, related: { country: a.id, country2: b.id }, facts: [] } });
        return;
      }
      /* —— 一般摩擦 —— */
      if (p.rel < 15 && p.rel > -35 && !p.sanc && r() < 0.025) {
        p.rel = clamp(p.rel - 6 - r() * 6, -100, 100);
        var f = FRICT[Math.floor(r() * FRICT.length) % FRICT.length](a, b);
        minor.push({ w: 1, o: { title: f.t, sub: f.s, body: [f.t + "。", f.s + "。双方均表示不希望事态扩大。"], importance: 1, place: a.capital, related: { country: a.id, country2: b.id }, facts: [] } });
        return;
      }
      /* —— 同盟峰会 —— */
      if (p.ally && r() < 0.06) {
        p.rel = clamp(p.rel + 4, -100, 100);
        minor.push({ w: 1, o: { title: a.name + "与" + b.name + "举行同盟峰会", sub: "双方重申" + (a.ik === b.ik ? a.interest : "共同安全") + "上的协调立场", body: [a.name + "与" + b.name + "领导人举行定期会晤，讨论安全、经贸与地区事务。", "会后声明强调两国同盟关系「不可动摇」。"], importance: 1, place: a.capital, related: { country: a.id, country2: b.id }, facts: [] } });
        return;
      }
    });
    I._newWars = newWars;
  }

  function orgMembers(og, I) {
    if (og.all) return C.map(function (c) { return c.id; }).concat(["own"]);
    if (og.id === "hca") return C.filter(function (c) { return c.hca; }).map(function (c) { return c.id; }).concat(["own"]);
    return C.filter(function (c) { return ((I.c[c.id] && I.c[c.id].bloc) || c.bl || "") === og.id; }).map(function (c) { return c.id; });
  }
  function deepRivals(I, id) {
    var n = 0;
    for (var i = 0; i < N; i++) { var o = C[i]; if (o.id !== id && pairOf(I, id, o.id).rel < -60) n++; }
    return n;
  }
  function stepOrgs(G, I, r, L, minor, year) {
    var W = I.w, TMP = S.TMP, seed = fin(G.seed, 0);
    ORGS.forEach(function (og) {
      var st = I.orgs[og.id];
      if (!st || st.lastSummit === year) return;
      var mem = orgMembers(og, I); if (!mem.length) return;
      var rr = rng(seed + "|org|" + year + "|" + og.id);
      var hostId = mem[fin(st.host, 0) % mem.length];
      st.host = fin(st.host, 0) + 1; st.lastSummit = year;
      var host = hostId === "own" ? { id: "own", name: S.ownName(), capital: "中京市" } : BY[hostId];
      var res = [], isOwn = mem.indexOf("own") >= 0, mo = 1 + Math.floor(rr() * 12);
      function rl(o) { o.place = o.place || (og.id === "gc" ? "云台城" : host.capital); o.kind = "org"; if (!o.month) o.month = mo; res.push(o.title); L(o); }
      if (og.id === "gc") {
        var wars = S.activeWars(I);
        var top2 = C.map(function (c) { return { id: c.id, g: I.c[c.id].gdp }; }).concat([{ id: "own", g: I.own.gdp }])
          .sort(function (x, y) { return y.g - x.g; }).slice(0, 2).map(function (x) { return x.id; });
        if (wars.length) {
          var veto = wars.some(function (w) { return top2.indexOf(w.a) >= 0 || top2.indexOf(w.b) >= 0; });
          if (veto) rl({ title: "环球理事会停火决议被否决", sub: "交战方之一为常任成员，动用否决权", body: ["环球理事会就当前战事表决停火呼吁决议，常任成员行使否决权，决议未获通过。", "多国代表对此表示遗憾，称将继续通过其它渠道推动停火。"], importance: 2, facts: [{ k: "进行中战事", v: wars.length + " 场" }] });
          else {
            rl({ title: "环球理事会通过停火呼吁决议", sub: "呼吁交战各方立即停火、开辟人道走廊", body: ["环球理事会以多数票通过停火呼吁决议，要求交战各方立即停止敌对行动。", "决议虽不具强制力，但为后续谈判提供了平台。"], importance: 2, facts: [{ k: "进行中战事", v: wars.length + " 场" }] });
            wars.forEach(function (w) { if (rr() < 0.4) w.p.war.peacePush = true; });
          }
        }
        var pariah = C.map(function (c) { return c.id; }).filter(function (id) { return warsOf(I, id).length >= 2 || deepRivals(I, id) >= 3; })[0];
        if (pariah) {
          var pc = I.c[pariah], yes = 0, tot = 0;
          mem.forEach(function (id) {
            var w = 1 + Math.sqrt((id === "own" ? I.own.gdp : I.c[id].gdp) / 50000); tot += w;
            if (id === pariah) return;
            if ((id === "own" ? pc.rel : pairOf(I, id, pariah).rel) <= 20) yes += w;
          });
          if (yes / Math.max(0.01, tot) >= 0.65) {
            mem.forEach(function (id) { if (id !== "own" && id !== pariah && pairOf(I, id, pariah).rel <= 20) { var px = pairOf(I, id, pariah); px.sanc = id + ">" + pariah; px.sancY = year; } });
            rl({ title: "环球理事会通过决议：对" + BY[pariah].name + "实施集体制裁", sub: "赞成权重 " + Math.round(yes / tot * 100) + "%，成员国须执行", body: ["环球理事会通过针对" + BY[pariah].name + "的集体制裁决议，要求成员国限制与其贸易与投融资往来。", BY[pariah].name + "称决议「不合法」，指责理事会已沦为少数国家的工具。"], importance: 3, cat: "breaking", related: { country: pariah }, facts: [{ k: "对象", v: BY[pariah].name }, { k: "赞成权重", v: Math.round(yes / tot * 100) + "%" }] });
          } else rl({ title: "环球理事会未通过对" + BY[pariah].name + "的集体制裁决议", sub: "赞成权重 " + Math.round(yes / tot * 100) + "%，未达 65% 门槛", body: ["针对" + BY[pariah].name + "的集体制裁决议未获通过，多国认为制裁无助于解决问题。", BY[pariah].name + "欢迎这一结果，称「公道自在人心」。"], importance: 2, related: { country: pariah }, facts: [{ k: "赞成权重", v: Math.round(yes / tot * 100) + "%" }] });
        }
        var need = C.filter(function (co) { return I.c[co.id].stability < 30; })[0];
        if (need && rr() < 0.7) {
          I.c[need.id].stability = clamp(I.c[need.id].stability + 6, 5, 99);
          rl({ title: "环球理事会通过决议：向" + need.name + "提供人道援助", sub: "粮食、药品与救援物资将在三个月内到位", body: ["环球理事会通过人道援助决议，向" + need.name + "提供紧急粮食与医疗物资。", "援助由各成员国分摊，预计三个月内运抵。"], importance: 2, related: { country: need.id }, facts: [{ k: "受援国", v: need.name }] });
        }
        if (W.gTrade < 2.5) {
          W.gTrade += 1.0;
          rl({ title: "环球理事会通过贸易便利化倡议", sub: "成员国承诺不新增贸易与投资壁垒", body: ["环球理事会通过贸易便利化倡议，成员国承诺在环球经济低迷期间不新增贸易壁垒。", "倡议不具约束力，但被视为避免「以邻为壑」的重要信号。"], importance: 2, cat: "finance", outlet: "cjgc", facts: [{ k: "世界贸易增速", v: r1(W.gTrade) + "%" }] });
        }
      } else if (og.id === "oya" || og.id === "tt") {
        var lead = BY[og.lead], bm = mem.filter(function (id) { return id !== "own"; });
        if (rr() < 0.5) {
          TMP.kick += 1.2;
          minor.push({ w: 2, o: { title: og.n + "举行联合军事演习", sub: bm.length + " 个成员国参加，课目含联合登陆与远程投送", body: [og.n + "多国部队举行年度联合军事演习，课目包括联合登陆、远程投送与网络防御。", "周边国家对此保持关注，称将持续跟踪演习动向。"], importance: 1, place: host.capital, related: {}, facts: [], month: mo } });
        }
        var cand = C.filter(function (co) { return !(I.c[co.id].bloc || "") && co.id !== lead.id && pairOf(I, co.id, lead.id).rel > 55 && I.c[co.id].gdp > 5000; })[0];
        if (cand && rr() < 0.35) {
          I.c[cand.id].bloc = og.id;
          C.forEach(function (o2) {
            if (o2.id === cand.id) return;
            var ob = (I.c[o2.id].bloc || "");
            if (ob === og.id) pairOf(I, cand.id, o2.id).ally = year;
            else if (ob) pairOf(I, cand.id, o2.id).rel = clamp(pairOf(I, cand.id, o2.id).rel - 10, -100, 100);
          });
          TMP.kick += 2;
          rl({ title: cand.name + "正式加入" + og.n, sub: "该组织成员国增至 " + (bm.length + 1) + " 个", body: [cand.name + "在" + host.capital + "递交加入书，正式成为" + og.n + "第 " + (bm.length + 1) + " 个成员国。", "该国领导人称，加入是为了「应对共同的安全挑战」。"], importance: 2, related: { country: cand.id }, facts: [{ k: "新成员", v: cand.name }] });
        }
        var avg = 0; bm.forEach(function (id) { avg += I.c[id].rel; }); avg = bm.length ? avg / bm.length : 0;
        var tone = avg >= 50 ? 1 : (avg < 35 ? -1 : 0);
        if (tone < 0) TMP.kick += 1;
        if ((avg >= 50 || avg < 35) && st.tone !== tone) {
          st.tone = tone;
          var hard = avg < 35, topic = og.lead === "weilan" ? "科技竞争与产业链安全" : "边境安全与势力范围";
          rl({ title: og.n + "峰会发表对东澜" + (hard ? "强硬" : "缓和") + "的联合声明", sub: "成员国对东澜平均关系 " + Math.round(avg) + " / 100",
            body: hard ? [og.n + "峰会发表联合声明，就" + topic + "问题点名东澜，宣布将加强协调应对。", "东澜外交部回应称，声明「冷战思维十足」，坚决反对任何集团政治。"]
              : [og.n + "峰会联合声明表示，愿与东澜在" + topic + "等领域加强对话与合作。", "声明未提及具体合作项目，但被外界解读为关系转暖的信号。"],
            importance: 2, facts: [{ k: "对东澜平均关系", v: Math.round(avg) }] });
        } else st.tone = tone;
      } else if (og.id === "eef") {
        if (W.oil < 70) {
          W.eefAdj = 0.15;
          rl({ title: "能源输出国会议宣布减产保价", sub: "国际能源价格指数 " + Math.round(W.oil) + "，成员国合计减产约 5%", body: ["能源输出国会议在" + host.capital + "决定协调减产，以阻止能源价格进一步下滑。", "进口国对此表示担忧，认为减产将抬高进口成本、拖慢复苏步伐。"], importance: 2, cat: "finance", outlet: "cjgc", facts: [{ k: "减产幅度", v: "约 5%" }] });
        } else if (W.oil > 140) {
          W.eefAdj = -0.12;
          rl({ title: "能源输出国会议宣布增产稳价", sub: "国际能源价格指数 " + Math.round(W.oil) + "，成员国合计增产约 4%", body: ["能源输出国会议在" + host.capital + "达成增产协议，以平抑过高的能源价格。", "市场随即出现回落，但分析人士认为增产幅度有限。"], importance: 2, cat: "finance", outlet: "cjgc", facts: [{ k: "增产幅度", v: "约 4%" }] });
        } else minor.push({ w: 1, o: { title: "能源输出国会议决定维持产量", sub: "能源价格指数 " + Math.round(W.oil) + "，处于各方都能接受的区间", body: ["能源输出国会议在" + host.capital + "举行例会，决定本年度维持现有产量。", "各国产量配额保持不变。"], importance: 1, cat: "finance", outlet: "cjgc", place: host.capital, facts: [], month: mo } });
      } else if (og.id === "hca") {
        var hm = mem.filter(function (id) { return id !== "own"; });
        for (var i = 0; i < hm.length; i++) for (var j = i + 1; j < hm.length; j++) { var pp = pairOf(I, hm[i], hm[j]); pp.rel = clamp(pp.rel + 3, -100, 100); }
        hm.forEach(function (id) { TMP.drag[id] = (TMP.drag[id] || 0) + 0.2; });
        if (isOwn) TMP.prest += 0.2;
        var needH = hm.filter(function (id) { return I.c[id].stability < 30; })[0];
        if (needH && rr() < 0.7) {
          I.c[needH].stability = clamp(I.c[needH].stability + 5, 5, 99);
          rl({ title: "环中洲经济合作组织启动对" + BY[needH].name + "的紧急援助", sub: "成员国共同出资，用于粮食保障与基础设施抢修", body: ["环中洲经济合作组织宣布对成员国" + BY[needH].name + "启动紧急援助，资金由各成员国按比例分摊。", "东澜作为创始成员参与出资，并派出了联合工作组。"], importance: 2, related: { country: needH }, facts: [{ k: "受援国", v: BY[needH].name }] });
        }
        if (year % 3 === 0) rl({ title: "环中洲经济合作组织通过新一年关税减让清单", sub: (hm.length + 1) + " 个成员国参与，关税平均下调 1.5 个百分点", body: ["环中洲经济合作组织在" + host.capital + "通过新一轮关税减让清单，覆盖农产品、电子产品与部分服务业。", "东澜作为创始成员出席，并提出加强跨境物流合作的倡议。"], importance: 2, facts: [{ k: "成员国", v: (hm.length + 1) + " 个" }] });
        else minor.push({ w: 1, o: { title: "环中洲经济合作组织举行年度峰会", sub: "东澜与 " + hm.length + " 个成员国审议区域贸易与投资便利化", body: ["峰会在" + host.capital + "举行，各国领导人就区域经济合作交换意见。", "会后发表的联合声明强调维护多边贸易体制。"], importance: 1, place: host.capital, facts: [], month: mo } });
      }
      st.res = res.slice(-6);
    });
  }

  S.stepPairs = stepPairs; S.stepOrgs = stepOrgs; S.orgMembers = orgMembers; S.deepRivals = deepRivals;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
