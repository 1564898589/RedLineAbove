/* ============================================================
   HX.intlSim ③ 对东澜 / 外部气候 / 年结编排（逻辑层）
   ------------------------------------------------------------
   · stepOwnRelations：各国对东澜关系向「立场 + 机制绑定 + 第三方牵连」回归；
     世界会主动找上东澜——协定要约、制裁反制、调停请求、援助请求、边境事端，
     职级够高的玩家收到事件卡亲自处理，职级不够时由本国政府自动应对并见报。
   · computeClimate：把整个世界折成一份「外部气候」交给 HX.macro：
     外需（伙伴加权增速）、关税与制裁拖累、协定收益、能源/粮价指数、汇率、
     外资与信心，合计为对全国 GDP 增速的净影响（有上限，不会爆炸）。
   · yearTick：年度编排（同一年只结算一次）。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var S = HX.intlSim; if (!S) return;
  var C = S.C, N = C.length, BY = S.BY, ORGS = S.ORGS, REST = HX.intlData.WORLD_REST;
  var fin = S.fin, clamp = S.clamp, r1 = S.r1, r2 = S.r2, rng = S.rng, pairOf = S.pairOf, eachPair = S.eachPair,
    warsOf = S.warsOf, activeWars = S.activeWars, sanctionsOn = S.sanctionsOn, sizeF = S.sizeF, compF = S.compF,
    logPush = S.logPush, ownLvl = S.ownLvl, emit = S.emit, provRows = S.provRows;
  var TR_NAME = { trade: "贸易协定", invest: "投资合作", tech: "科技合作", energy: "能源协议" };

  function alliesOf(I, id) {
    var out = [];
    for (var i = 0; i < N; i++) { var x = C[i]; if (x.id !== id && pairOf(I, id, x.id).ally) out.push(x.id); }
    return out;
  }
  /* 签署协定（玩家办理或本国政府自动应对共用同一入口，口径唯一） */
  function treatyOn(G, I, id, kind, month) {
    var co = BY[id], c = I.c && I.c[id]; if (!co || !c || !c.treaties) return null;
    c.treaties[kind] = true; c.rel = clamp(c.rel + 6, 0, 100);
    var eff = treatyGain(I, id, kind);
    return logPush(G, I, {
      title: "东澜与" + co.name + "签署" + TR_NAME[kind], sub: kind === "trade" ? "关税与通关便利化安排落地" : (kind === "energy" ? "约定长期供应与价格稳定机制" : "双向合作安排落地"),
      body: ["东澜与" + co.name + "在" + co.capital + "签署" + TR_NAME[kind] + "，涵盖" + co.industry + "等领域。", "按对方经济体量与产业互补测算，协定生效后预计每年带动全国经济总量约 " + (eff >= 0 ? "+" : "") + r2(eff) + "%。", (c.lead || co.leader || "对方领导人") + "表示，这一安排「对两国有利」；东澜方面称将继续扩大开放。"],
      place: co.capital, related: { country: id }, importance: 2, month: fin(month, 6),
      facts: [{ k: "协定", v: TR_NAME[kind] }, { k: "GDP 拉动", v: "+" + r2(eff) + "%/年" }], eventKey: "intl:" + id + ":" + kind, kind: "treaty"
    });
  }
  /* 单份协定的年化收益（% GDP），与 computeClimate 的口径同源 */
  function treatyGain(I, id, kind) {
    var co = BY[id], c = I.c[id];
    if (kind === "trade") return 0.09 * sizeF(I, c) * compF(co);
    if (kind === "invest") return 0.06 * sizeF(I, c);
    if (kind === "tech") return 0.06 * (c.tech / 60) * sizeF(I, c);
    return 0;
  }

  function updateOwn(G, I, year) {
    var o = I.own, gdp = 0, pop = 0;
    provRows(G).forEach(function (row) { gdp += fin(row.gdp, 0); pop += fin(row.pop, 0); });
    if (gdp > 0) {
      if (o.gdp > 0 && fin(o.gdpYear, -1) === year - 1) o.growth = gdp / o.gdp - 1;
      o.gdp = gdp; o.gdpYear = year;
    }
    if (!(o.gdp0 > 0)) o.gdp0 = gdp; /* 开局体量基准：军力/份额类判定用相对变化，不用绝对现价 */
    if (pop > 0) o.pop = pop;
  }

  function stepOwnRelations(G, I, r, L, minor, year) {
    var TMP = S.TMP, o = I.own, lv = ownLvl(G), offer = null;
    function W(o) { var e = L(o); try { if (e && root.HX && root.HX.live && root.HX.live.fromWorld) root.HX.live.fromWorld(G, e); } catch (eLv) { } return e; }
    C.forEach(function (co) {
      var c = I.c[co.id];
      /* —— 与东澜交战中：战果按双方军力逐年推进 —— */
      if (c.war && c.war.status === "ongoing") {
        c.war.battles = fin(c.war.battles, 0) + 1;
        var pm = o.mil + (lv - 3) * 2;
        c.war.score = clamp(fin(c.war.score, 0) + (pm - c.mil) / 8 + (r() - 0.5) * 14, -100, 100);
        c.g = r1(fin(c.g, 2) - 1.5); c.gdp = Math.max(50, Math.round(c.gdp * 0.985)); c.stability = clamp(c.stability - 3, 5, 99);
        if (c.war.score >= 60 && !c.war._sue) {
          c.war._sue = true;
          W({ title: co.name + "提出停战谈判", sub: "战局对其不利，对方通过中间方传话；战果指数 " + Math.round(c.war.score), body: [co.name + "方面通过中立国传话，表示愿意就停火与和平安排进行谈判。", "目前战果指数为 " + Math.round(c.war.score) + "，我方占据主动。"], cat: "breaking", importance: 2, place: co.capital, related: { country: co.id }, facts: [{ k: "战果", v: Math.round(c.war.score) }], kind: "war" });
        }
        if (c.war.score <= -60) {
          c.war.status = "ceasefire"; o.prestige = clamp(o.prestige - 5, 0, 100);
          W({ title: co.name + "战场取得优势，我方被迫停火", sub: "战局不利：战果指数 " + Math.round(c.war.score), body: ["战事持续，我方在战场上陷入被动，被迫接受停火安排。", "停火后战线冻结，战争造成的财政与民生损失已经形成。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, facts: [{ k: "战果", v: Math.round(c.war.score) }], kind: "war" });
        } else if (c.war.battles >= 6) {
          c.war.status = "ceasefire";
          W({ title: "与" + co.name + "的战事进入僵局，双方同意停火", sub: "战争已持续 " + c.war.battles + " 年，战果指数 " + Math.round(c.war.score), body: ["经过多年消耗，双方均无力取得决定性突破，在中间方斡旋下同意停火。", "战后关系仍处低位，和平条约有待后续谈判。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, facts: [{ k: "战果", v: Math.round(c.war.score) }], kind: "war" });
        }
      }
      /* —— 东澜制裁它，它反制 —— */
      if (c.sanction && !c.sanctionBy && c.retY !== year && r() < 0.6) {
        c.retY = year; c.sanctionBy = true; TMP.kick += 1.5;
        W({ title: co.name + "宣布对东澜实施反制措施", sub: "针对东澜此前对其制裁，限制" + co.industry.split(" · ")[0] + "对东澜出口与投资", body: [co.name + "政府宣布对东澜实施反制，涉及" + co.industry.split(" · ")[0] + "等领域的出口与投资限制。", "东澜相关行业的进口成本与供应链稳定性将受到影响。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "双边关系", v: Math.round(c.rel) }], kind: "retaliate" });
        alliesOf(I, co.id).forEach(function (xid) { I.c[xid].rel = clamp(I.c[xid].rel - 8, 0, 100); });
        emit(G, "retaliate", { id: co.id, first: false });
      }
      /* —— 关系跌到冰点的大国主动制裁东澜 —— */
      if (!c.sanctionBy && !c.sanction && c.rel < 12 && c.gdp > 25000 && !co.hca && !(c.war && c.war.status === "ongoing") && r() < 0.08) {
        c.sanctionBy = true; TMP.kick += 2;
        W({ title: co.name + "宣布对东澜实施经济制裁", sub: "双边关系 " + Math.round(c.rel) + "，限制" + co.industry.split(" · ")[0] + "等领域对东澜出口", body: [co.name + "以「安全关切」为由，宣布对东澜部分行业实施出口与投资限制。", "东澜外交部表示强烈反对，称将采取必要措施维护本国企业权益。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "双边关系", v: Math.round(c.rel) }], kind: "retaliate" });
        emit(G, "retaliate", { id: co.id, first: true });
      }
      if (c.sanctionBy && c.rel > 35 && !c.sanction) {
        c.sanctionBy = false;
        W({ title: co.name + "宣布解除对东澜的经济制裁", sub: "双边关系回升至 " + Math.round(c.rel) + "，经贸往来逐步恢复", body: [co.name + "宣布解除此前对东澜实施的经济制裁，相关出口与投资限制同步取消。", "两国商界对此表示欢迎，预计双边贸易将在两年内恢复到制裁前水平。"], importance: 2, place: co.capital, related: { country: co.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "双边关系", v: Math.round(c.rel) }], kind: "lift" });
      }
      /* —— 对东澜关系回归 —— */
      var tone = (c.bloc && I.orgs[c.bloc] && typeof I.orgs[c.bloc].tone === "number") ? I.orgs[c.bloc].tone : 0;
      var t = co.rb + fin(c.lean, 0) + (co.hca ? 8 : 0) + ((c.bloc || "") === "oya" ? -8 : ((c.bloc || "") === "tt" ? -2 : 0)) + tone * 4 + (o.prestige - 40) * 0.12;
      if (c.treaties.trade) t += 10;
      if (c.treaties.invest) t += 6;
      if (c.treaties.tech) t += 6;
      if (c.treaties.energy) t += 6;
      if (c.sanction) t -= 35;
      if (c.sanctionBy) t -= 15;
      if (c.war && c.war.status === "ongoing") t = Math.min(t, 8);
      var third = 0;
      alliesOf(I, co.id).forEach(function (xid) {
        var cx = I.c[xid];
        third += (cx.rel - co.rb) * 0.05;
        if (cx.sanction) third -= 6;
        if (cx.war && cx.war.status === "ongoing") third -= 8;
      });
      t = clamp(t + clamp(third, -10, 10), 3, 92);
      c.rel = clamp(Math.round(c.rel + (t - c.rel) * 0.14 + (r() - 0.5) * 5), 0, 100);
      /* —— 协定要约候选（关系够热、尚未签署、近四年没提过） —— */
      if (year - fin(c.lastOffer, -9) >= 4 && !c.sanction && !c.sanctionBy && !(c.war && c.war.status === "ongoing")) {
        var kind = !c.treaties.trade ? (c.rel >= 62 ? "trade" : "")
          : (!c.treaties.invest ? (c.rel >= 68 ? "invest" : "")
            : (!c.treaties.tech && co.tech >= 60 && c.rel >= 70 ? "tech" : (!c.treaties.energy && co.res >= 0.1 && c.rel >= 58 ? "energy" : "")));
        if (kind && (!offer || c.rel > I.c[offer.id].rel)) offer = { id: co.id, kind: kind };
      }
    });
    /* —— 协定要约：省部级以上收到事件卡；否则由本国政府应对 —— */
    if (offer && r() < 0.4) {
      I.c[offer.id].lastOffer = year;
      if (lv >= 3) emit(G, "offer", offer);
      else if (r() < 0.6) { var te = treatyOn(G, I, offer.id, offer.kind, 1 + Math.floor(r() * 12)); try { if (te && root.HX && root.HX.live && root.HX.live.fromWorld) root.HX.live.fromWorld(G, te); } catch (eLv) { } }
    }
    /* —— 调停请求：别国的战争打到第二年，双方与东澜关系都不差 —— */
    var med = null;
    activeWars(I).forEach(function (w) {
      if (med) return;
      if (w.p.war.yr >= 2 && !w.p.war.medAsked && I.c[w.a].rel >= 40 && I.c[w.b].rel >= 40 && o.prestige >= 30) med = w;
    });
    if (med && r() < 0.7) {
      med.p.war.medAsked = true;
      L({ title: BY[med.a].name + "与" + BY[med.b].name + "先后向国际社会发出调停请求", sub: "战争已进入第 " + (med.p.war.yr + 1) + " 年，双方均点名希望东澜出面", body: [BY[med.a].name + "与" + BY[med.b].name + "的战争已持续 " + med.p.war.yr + " 年，双方都表示愿意在国际调停下停火。", "两国均与东澜保持往来，东澜是否出面，被视为影响停火前景的关键。"], importance: 2, place: "云台城", related: { country: med.a, country2: med.b }, month: 1 + Math.floor(r() * 12), facts: [{ k: "交战方", v: BY[med.a].name + "、" + BY[med.b].name }], kind: "mediation" });
      if (lv >= 4) emit(G, "mediate", { a: med.a, b: med.b });
    }
    /* —— 援助请求 —— */
    var aidC = C.filter(function (co) { var c = I.c[co.id]; return c.needAid && c.rel >= 45; })[0];
    if (aidC && r() < 0.6) {
      var ac = I.c[aidC.id]; ac.needAid = false;
      if (lv >= 3) emit(G, "aid", { id: aidC.id });
      else if (r() < 0.5) {
        ac.rel = clamp(ac.rel + 6, 0, 100); o.prestige = clamp(o.prestige + 2, 0, 100);
        L({ title: "东澜向" + aidC.name + "提供人道主义援助", sub: "援助物资启运，双边关系升至 " + Math.round(ac.rel), body: ["东澜宣布向" + aidC.name + "提供一批人道主义援助，用于民生与基础设施抢修。", (ac.lead || aidC.leader || "对方领导人") + "表示感谢，称这体现了两国友好关系。"], importance: 2, place: aidC.capital, related: { country: aidC.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "双边关系", v: Math.round(ac.rel) }] });
      }
    }
    /* —— 中洲邻国的边境/海上事端 —— */
    var incC = C.filter(function (co) { var c = I.c[co.id]; return co.cont === "zhong" && c.rel < 14 && c.incY !== year && !(c.war && c.war.status === "ongoing"); })[0];
    if (incC && r() < 0.10) {
      var ic = I.c[incC.id]; ic.incY = year; ic.rel = clamp(ic.rel - 3, 0, 100); TMP.kick += 3;
      L({ title: incC.name + (incC.geo === "inland" ? "在边境地带挑起事端" : "在近海挑起事端"), sub: "双方执法力量对峙数小时，双边关系 " + Math.round(ic.rel), body: [incC.name + "的" + (incC.geo === "inland" ? "边防力量越过实控线" : "执法船只进入争议海域") + "，与我方人员形成对峙。", "目前双方已脱离接触，东澜外交部已提出严正交涉。"], cat: "breaking", importance: 2, place: incC.capital, related: { country: incC.id }, month: 1 + Math.floor(r() * 12), facts: [{ k: "双边关系", v: Math.round(ic.rel) }], kind: "incident" });
      if (lv >= 2) emit(G, "incident", { id: incC.id });
    }
    /* —— 国际压力：仗打得多、制裁撒得多，声望受损 —— */
    var ownWars = 0, sancN = 0;
    C.forEach(function (co) { var c = I.c[co.id]; if (c.war && c.war.status === "ongoing") ownWars++; if (c.sanction) sancN++; });
    if ((ownWars >= 2 || sancN >= 4) && year - fin(I._condemnY, -9) >= 3) {
      I._condemnY = year; o.prestige = clamp(o.prestige - 4, 0, 100);
      L({ title: "多国谴责东澜的对外强硬做法", sub: "进行中战事 " + ownWars + " 场、对外制裁 " + sancN + " 国", body: ["环球理事会多个成员国的代表发言，谴责东澜近年在对外事务中频繁使用武力与制裁。", "东澜代表回应称，有关指责「站不住脚」，东澜的行动都是为了维护正当权益。"], importance: 2, place: "云台城", month: 1 + Math.floor(r() * 12), facts: [{ k: "战事", v: ownWars + " 场" }, { k: "对外制裁", v: sancN + " 国" }], kind: "condemn" });
    }
  }

  /* ---------------- 外部气候（交给宏观账本传导） ---------------- */
  /* 伙伴权重：经济体量 × 关系 × 协定，洲内与中洲经合成员加成，制裁与战争折减（外部环境与详情页同源） */
  function partnerWeight(I, co) {
    var c = I.c[co.id], war = c.war && c.war.status === "ongoing";
    return Math.sqrt(Math.max(1, c.gdp)) * (0.35 + c.rel / 100) * (c.treaties.trade ? 1.9 : 1) * (c.treaties.invest ? 1.3 : 1)
      * ((c.sanction || c.sanctionBy) ? 0.25 : 1) * (war ? 0.05 : 1) * (co.cont === "zhong" ? 1.35 : (co.hca ? 1.2 : 0.8));
  }
  function weightTotal(I) { var t = 0; C.forEach(function (co) { t += partnerWeight(I, co); }); return t; }
  function computeClimate(G, I, year) {
    var W = I.w, tot = 0, wt = {}, o = I.own;
    var demand = 0, sancDrag = 0, trN = 0, invN = 0, techN = 0, enN = 0, supplyRisk = 0;
    var warN = 0, sancN = 0, sancByN = 0, fdi = 0;
    C.forEach(function (co) {
      var wf = partnerWeight(I, co);
      wt[co.id] = wf; tot += wf;
    });
    C.forEach(function (co) {
      var c = I.c[co.id], s = tot > 0 ? wt[co.id] / tot : 0, sz = sizeF(I, c), war = c.war && c.war.status === "ongoing";
      demand += s * fin(c.g, 0);
      if (c.sanctionBy) { sancDrag += 0.25 * sz; sancByN++; }
      if (c.sanction) { sancN++; sancDrag += 0.08 * sz; }
      if (war) warN++;
      if (c.treaties.trade && !c.sanctionBy && !c.sanction) trN += 0.09 * sz * compF(co);
      if (c.treaties.invest && !c.sanction && !c.sanctionBy) { invN += 0.06 * sz; fdi += 0.5 * sz; }
      if (c.treaties.tech && !c.sanction && !c.sanctionBy) techN += 0.06 * (c.tech / 60) * sz;
      if (c.treaties.energy) enN++;
      if (co.res > 0.04) supplyRisk += co.res * (Math.max(0, 35 - c.rel) / 35 * (c.sanction ? 1 : 0.6) + (war ? 1.5 : 0));
    });
    demand = clamp(demand - 4.4, -2.6, 2.6);
    var trade = 0.90 * (1 - Math.exp(-trN / 0.011)), invest = 0.60 * (1 - Math.exp(-invN / 0.008)), tech = 0.60 * (1 - Math.exp(-techN / 0.008));
    var sancCost = clamp(sancDrag, 0, 0.9), warCost = warN > 0 ? 0.45 + 0.3 * (warN - 1) : 0;
    var energy = W.oil * (1 + clamp(supplyRisk, 0, 0.5) * (1 - Math.min(0.6, enN * 0.08)));
    var conf = clamp(100 - warN * 12 - W.tension * 0.22 - (W.shock ? 16 : 0) + (trN + invN + techN) * 8, 25, 125);
    var fdiNet = clamp(2 + fdi - sancByN * 1.2 - warN * 2 + W.cyc * 2 + (conf - 100) * 0.06, -8, 8);
    var fxExp = -(W.fx - 100) * 0.06;
    var net = clamp(trade + invest + tech - sancCost - warCost + demand * 0.28 + fxExp * 0.2, -3.2, 3.2);
    I.climate = {
      y: year, demand: r2(demand), trade: r2(trade), invest: r2(invest), tech: r2(tech), sancCost: r2(sancCost), warCost: r2(warCost),
      warN: warN, sancN: sancN, sancByN: sancByN, tariff: -Math.min(6, sancByN * 0.5), energy: r1(energy), food: r1(W.food), fx: r1(W.fx), fdi: r2(fdiNet), conf: Math.round(conf),
      net: r2(net), gTrade: r1(W.gTrade), oil: r1(W.oil), tension: Math.round(W.tension), phase: W.phase || S.phaseOf(W), shock: W.shock, treatyN: trN
    };
    return I.climate;
  }

  function updateStanding(G, I, year) {
    var TMP = S.TMP, o = I.own, W = I.w, cl = I.climate || {};
    var techN = 0, ownWars = 0, sancN = 0;
    C.forEach(function (co) { var c = I.c[co.id]; if (c.treaties.tech) techN++; if (c.war && c.war.status === "ongoing") ownWars++; if (c.sanction) sancN++; });
    o.prestige = clamp(o.prestige + TMP.prest + cl.trade * 1.5 + cl.invest * 1.0 + cl.tech * 1.0 - ownWars * 3 - sancN * 0.8 - (o.prestige - 40) * 0.12, 0, 100);
    TMP.prest = 0; TMP.kick = 0; TMP.drag = {};
    /* 世界其余经济体按常态增长，保证世界合计口径连贯 */
    var rg = clamp(3.4 + W.cyc * 1.6 + (W.shock ? -2 : 0), -6, 8) + 5.5; /* 其余世界：实际增速 + 物价（现价口径） */
    W.restGdp = Math.round(fin(W.restGdp, REST.gdp) * (1 + rg / 100)); W.restPop = Math.round(fin(W.restPop, REST.pop) * 1.009);
    var world = W.restGdp + o.gdp;
    C.forEach(function (co) { world += I.c[co.id].gdp; });
    var rank = 1; C.forEach(function (co) { if (I.c[co.id].gdp > o.gdp) rank++; });
    o.rank = rank; o.share = world > 0 ? o.gdp / world : 0;
    o.world = { gdp: world, pop: W.restPop + o.pop + C.reduce(function (a, co) { return a + I.c[co.id].pop; }, 0) };
    o.mil = clamp(o.mil + 0.25 + (o.share - 0.128) * 8, 30, 97);
    /* 基建×科技共推（0.93.12）：成网的交通线路每年给科技指数添一点增速（每条 +0.02，封顶 +0.25），
       通车红利又在 HX.transport.yearTick 里按科技指数放大 —— 两条线合成一项判断。 */
    var netBonus = 0;
    try { if (root.HX && root.HX.transport && root.HX.transport.synergy) netBonus = fin(root.HX.transport.synergy(G).techBonus, 0); } catch (eNb) { netBonus = 0; }
    o.tech = clamp(o.tech + 0.5 + techN * 0.35 + netBonus, 5, 97);
  }

  function snapshot(G, I, year) {
    var W = I.w, o = I.own, cl = I.climate, wars = activeWars(I).length, sanc = 0;
    eachPair(I, function (a, b, p) { if (p.sanc) sanc++; });
    C.forEach(function (co) {
      var c = I.c[co.id];
      c.relHist.push(c.rel); c.gdpHist.push(c.gdp);
      if (c.relHist.length > 40) c.relHist.splice(0, c.relHist.length - 40);
      if (c.gdpHist.length > 40) c.gdpHist.splice(0, c.gdpHist.length - 40);
    });
    W.hist.push({ y: year, gTrade: r1(W.gTrade), oil: Math.round(W.oil), food: Math.round(W.food), tension: Math.round(W.tension), phase: W.phase || "" });
    if (W.hist.length > 60) W.hist.splice(0, W.hist.length - 60);
    I.chron.push({ y: year, g: r1(W.gTrade), oil: Math.round(W.oil), ten: Math.round(W.tension), wars: wars, sanc: sanc, rank: o.rank, share: r2(o.share * 100), net: cl ? cl.net : 0 });
    if (I.chron.length > 60) I.chron.splice(0, I.chron.length - 60);
    if (cl) { I.climateHist.push({ y: year, net: cl.net, demand: cl.demand, energy: cl.energy, oil: cl.oil }); if (I.climateHist.length > 60) I.climateHist.splice(0, I.climateHist.length - 60); }
  }
  /* 小事按权重抽几条入记，月份在年内摊开 */
  function flushMinor(I, minor, r) {
    if (!minor.length) return 0;
    minor.sort(function (a, b) { return (b.w + r() * 2) - (a.w + r() * 2); });
    var keep = minor.slice(0, 4), n = 0;
    keep.forEach(function (m, i) {
      m.o.month = 1 + Math.floor(i * 12 / keep.length); m.o.kind = m.o.kind || "minor";
      logPush(null, I, m.o); n++;
    });
    return n;
  }
  function reportLine(G, I) {
    var cl = I.climate, W = I.w;
    if (!cl) return "";
    var parts = [];
    if (cl.treatyN > 0) parts.push("协定收益 +" + r2(cl.trade + cl.invest + cl.tech) + "%");
    if (cl.sancCost > 0) parts.push("制裁拖累 -" + r2(cl.sancCost) + "%");
    if (cl.warCost > 0) parts.push("战事拖累 -" + r2(cl.warCost) + "%");
    parts.push("外需 " + (cl.demand >= 0 ? "+" : "") + r2(cl.demand) + " 个百分点");
    return "对外关系：世界经济增长 " + r1(W.gTrade) + "%（" + cl.phase + "），能源价格指数 " + Math.round(W.oil) + "、粮食 " + Math.round(W.food)
      + "，全球紧张度 " + Math.round(W.tension) + "；进行中战事 " + S.activeWars(I).length + " 场；外部环境对全国经济增速的净影响 " + (cl.net >= 0 ? "+" : "") + r2(cl.net) + "%（" + parts.join("，") + "）。";
  }

  function yearTick(G, reports) {
    var I = S.ensure(G); if (!G || !I) return null;
    var year = fin(G.year, 0);
    if (I.lastYear === year) return I.last;
    I.lastYear = year;
    var r = rng(fin(G.seed, 0) + "|intlY|" + year), ev = { major: 0, minor: 0 }, minor = [];
    var TMP = S.TMP; TMP.drag = {}; TMP.kick = 0; TMP.prest = 0;
    function L(o) { ev.major++; return logPush(G, I, o); }
    updateOwn(G, I, year);
    S.stepGlobal(G, I, r, L, year);
    S.stepCountries(G, I, r, L, minor, year);
    if (root.HX && root.HX.intlModel && root.HX.intlModel.factionYearTick) root.HX.intlModel.factionYearTick(G, I, year);
    S.stepPairs(G, I, r, L, minor, year);
    S.stepOrgs(G, I, r, L, minor, year);
    stepOwnRelations(G, I, r, L, minor, year);
    I.w.tension = clamp(I.w.tension + TMP.kick, 5, 100);
    computeClimate(G, I, year);
    updateStanding(G, I, year);
    ev.minor = flushMinor(I, minor, r);
    snapshot(G, I, year);
    I.last = ev;
    if (reports && reports.push) { var line = reportLine(G, I); if (line) reports.push(line); }
    return ev;
  }

  /* ---------------- 只读视图（界面与探针用，不改状态） ---------------- */
  function worldStats(I) {
    var o = I.own, W = I.w, wars = activeWars(I).length, sanc = 0, ally = 0;
    eachPair(I, function (a, b, p) { if (p.sanc) sanc++; if (p.ally) ally++; });
    return { wars: wars, pairSanc: sanc, allies: ally, gTrade: r1(W.gTrade), oil: Math.round(W.oil), food: Math.round(W.food), tension: Math.round(W.tension),
      phase: W.phase || S.phaseOf(W), shock: W.shock, rank: o.rank, share: r2(o.share * 100), prestige: Math.round(o.prestige), world: o.world || null };
  }
  function pairList(I, id) {
    var out = [];
    for (var i = 0; i < N; i++) {
      var x = C[i]; if (x.id === id) continue;
      var p = pairOf(I, id, x.id);
      out.push({ id: x.id, name: x.name, rel: Math.round(p.rel), ally: p.ally, sanc: p.sanc, war: p.war && p.war.on, trade: !!p.trade, warYr: p.war && p.war.on ? p.war.yr : 0, score: p.war ? Math.round(fin(p.war.score, 0)) : 0 });
    }
    out.sort(function (a, b) { return Math.abs(b.rel) - Math.abs(a.rel); });
    return out;
  }
  function selfTest(G) {
    var f = [], I = S.ensure(G);
    if (!I) return ["G.intl 未就绪"];
    if (C.length < 24) f.push("国家数不足 24：" + C.length);
    var keys = 0; for (var k in I.p) keys++;
    if (keys !== N * (N - 1) / 2) f.push("国家对数量 " + keys + " ≠ " + N * (N - 1) / 2);
    C.forEach(function (co) {
      var c = I.c[co.id];
      if (!c) { f.push("缺国家 " + co.id); return; }
      ["rel", "gdp", "pop", "mil", "tech", "stability", "g", "infl", "debt"].forEach(function (x) { if (typeof c[x] !== "number" || !isFinite(c[x])) f.push(co.id + "." + x + " 非数"); });
      if (c.gdp <= 0 || c.pop <= 0) f.push(co.id + " 体量非正");
      if (c.rel < 0 || c.rel > 100) f.push(co.id + " 对东澜关系越界 " + c.rel);
    });
    ["cyc", "gTrade", "oil", "food", "fx", "tension"].forEach(function (x) { if (typeof I.w[x] !== "number" || !isFinite(I.w[x])) f.push("w." + x + " 非数"); });
    if (I.climate && !isFinite(I.climate.net)) f.push("climate.net 非数");
    return f;
  }

  S.partnerWeight = partnerWeight; S.weightTotal = weightTotal;
  S.treatyOn = treatyOn; S.treatyGain = treatyGain; S.alliesOf = alliesOf; S.updateOwn = updateOwn;
  S.stepOwnRelations = stepOwnRelations; S.computeClimate = computeClimate; S.updateStanding = updateStanding; S.snapshot = snapshot;
  S.yearTick = yearTick; S.worldStats = worldStats; S.pairList = pairList; S.selfTest = selfTest; S.reportLine = reportLine;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
