/* ============================================================
   HX.intl —— 国际世界：外交行动 / 世界事件卡 / 对外接口
   ------------------------------------------------------------
   数据在 intl_data.js，模拟在 intl_sim*.js，界面在 intl_ui.js / intl_detail.js。
   本文件只管三件事：
   · 玩家能办的事（12 项外交行动）：前置条件、代价、效果，按钮禁用原因与 act() 同源；
   · 世界找上门的事（协定要约 / 制裁反制 / 调停请求 / 援助请求 / 边境事端）：
     由引擎 emit，这里落成事件卡，选项结算统一写在 EVENT_RUNS（卡片要过存档往返，不挂函数）；
   · 对外接口：HX.intl.ensure / yearTick / COUNTRIES / flagHtml，供 index.html、
     新闻、直播、指挥中心、年表调用，口径全部来自 HX.intlSim 的同一份状态。
   挂载：window.HX.intl
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var S = HX.intlSim, D = HX.intlData, C = S.C, BY = S.BY;
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function rng(seed) { return S.rng(seed); }
  function ownName() { return root.GEO_COUNTRY || "本国"; }
  function absY(y) { return S.absY(y); }
  function countryOf(id) { return BY[id] || null; }

  var ACTS = [
    { k: "visit", n: "国事访问", energy: 8, lvl: 3, desc: "双边关系 +8，为后续协定铺路" },
    { k: "trade", n: "贸易协定", energy: 6, lvl: 3, desc: "" },
    { k: "invest", n: "投资合作", energy: 6, lvl: 3, desc: "" },
    { k: "tech", n: "科技合作", energy: 6, lvl: 3, desc: "" },
    { k: "energy", n: "能源协议", energy: 6, lvl: 3, desc: "" },
    { k: "aid", n: "国际援助", energy: 5, lvl: 2, desc: "双边关系 +12，对方稳定度 +5，本国威望 +1" },
    { k: "mediate", n: "出面斡旋", energy: 12, lvl: 4, desc: "" },
    { k: "sanction", n: "经济制裁", energy: 6, lvl: 4, desc: "双边关系 −22；对方增速受损、可能拉拢盟友反制；本国承担少量经贸代价，威望 −1" },
    { k: "unsanction", n: "解除制裁", energy: 4, lvl: 4, desc: "解除本国对该国的制裁，双边关系 +8" },
    { k: "war", n: "宣战", energy: 15, lvl: 5, desc: "进入战争状态：每年拖累全国 GDP 增速约 0.45%，压低投资信心与民生" },
    { k: "ceasefire", n: "停火", energy: 8, lvl: 4, desc: "冻结战线，停止年度战争损耗" },
    { k: "peace", n: "和平条约", energy: 10, lvl: 5, desc: "需战果 ≥ 20；结束战争，关系恢复至 35 以上" }
  ];
  function actMeta(k) { for (var i = 0; i < ACTS.length; i++) if (ACTS[i].k === k) return ACTS[i]; return null; }
  var LVL_NAME = ["", "乡镇/县区级", "地市级", "省级", "部委级", "国家级"];
  function lvl(G) {
    var tier = (G && root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "town";
    if (tier === "town" || tier === "county") return 1;
    if (tier === "city") return 2;
    if (tier === "prov") return 3;
    if (tier === "nation") return 4;
    if (tier === "state") return 5;
    return 1;
  }
  function ensure(G) { return S.ensure(G); }
  function yearTick(G, reports) { return S.yearTick(G, reports); }

  /* 行动说明里的数字全部现算，文案只描述引擎算出来的事 */
  function actDesc(G, id, k) {
    var I = ensure(G), co = countryOf(id), c = I && I.c[id];
    if (!co || !c) return actMeta(k) ? actMeta(k).desc : "";
    if (k === "trade") return "签署后预计每年带动全国 GDP 约 +" + r2(S.treatyGain(I, id, "trade")) + "%（按对方经济体量与产业互补测算）";
    if (k === "invest") return "签署后预计每年带动全国 GDP 约 +" + r2(S.treatyGain(I, id, "invest")) + "%，并改善外资环境";
    if (k === "tech") return "签署后预计每年带动全国 GDP 约 +" + r2(S.treatyGain(I, id, "tech")) + "%，本国科技指数每年 +0.35";
    if (k === "energy") return "锁定能源供应：对方减供风险不再计入本国能源价格，本国能源价格指数每年约 −" + r2(I.w.oil * 0.08) + "（最多叠加至 6 成）";
    if (k === "mediate") {
      var w = warOf(I, id), p = w ? mediateOdds(I, w) : 0;
      return w ? ("为" + co.name + "与" + BY[w.a === id ? w.b : w.a].name + "的战争斡旋；当前成功率 " + Math.round(p * 100) + "%（威望与双方关系越高越稳）") : "该国当前没有进行中的战争";
    }
    var m = actMeta(k); return m ? m.desc : "";
  }
  function warOf(I, id) {
    var ws = S.activeWars(I);
    for (var i = 0; i < ws.length; i++) if (ws[i].a === id || ws[i].b === id) return ws[i];
    return null;
  }
  function mediateOdds(I, w) {
    var ra = I.c[w.a].rel, rb = I.c[w.b].rel;
    return clamp(0.35 + I.own.prestige / 200 + ((ra + rb) / 2 - 40) / 100, 0.3, 0.9);
  }

  function canAct(G, id, k) {
    var I = ensure(G); if (!I) return { ok: false, why: "世界未就绪" };
    var co = countryOf(id), c = I.c[id], m = actMeta(k);
    if (!co || !c || !m) return { ok: false, why: "未知国家或行动" };
    var warOn = !!(c.war && c.war.status === "ongoing");
    if (lvl(G) < m.lvl) return { ok: false, why: "需" + LVL_NAME[m.lvl] + "及以上职权才能办理「" + m.n + "」" };
    if (c.actYear[k] === G.year) return { ok: false, why: "今年已对" + co.name + "办理过「" + m.n + "」，下一年再议" };
    if (fin(G.energy, 0) < m.energy) return { ok: false, why: "精力不足：「" + m.n + "」需 " + m.energy + " 精力" };
    if (k === "visit") {
      if (warOn) return { ok: false, why: "交战期间无法进行国事访问" };
      if (c.rel < 35) return { ok: false, why: "双边关系低于 35，对方不接受访问" };
    }
    if (k === "trade") { if (c.sanction) return { ok: false, why: "本国正在制裁该国，先解除制裁" }; if (c.sanctionBy) return { ok: false, why: "该国正在制裁本国，暂不具备签署条件" }; if (c.treaties.trade) return { ok: false, why: "已签署贸易协定" }; if (c.rel < 45) return { ok: false, why: "关系低于 45，暂不具备签署条件" }; }
    if (k === "invest") { if (c.sanction || c.sanctionBy) return { ok: false, why: "双方存在制裁，暂不具备签署条件" }; if (c.treaties.invest) return { ok: false, why: "已签署投资合作" }; if (c.rel < 50) return { ok: false, why: "关系低于 50，暂不具备签署条件" }; }
    if (k === "tech") { if (c.sanction || c.sanctionBy) return { ok: false, why: "双方存在制裁，暂不具备签署条件" }; if (c.treaties.tech) return { ok: false, why: "已签署科技合作" }; if (c.rel < 55) return { ok: false, why: "关系低于 55，暂不具备签署条件" }; }
    if (k === "energy") { if (co.res < 0.1) return { ok: false, why: "该国不是主要能源出口国" }; if (c.sanction || c.sanctionBy) return { ok: false, why: "双方存在制裁，暂不具备签署条件" }; if (c.treaties.energy) return { ok: false, why: "已签署能源协议" }; if (c.rel < 50) return { ok: false, why: "关系低于 50，暂不具备签署条件" }; }
    if (k === "aid") { if (warOn) return { ok: false, why: "交战期间不提供援助" }; if (c.rel >= 75) return { ok: false, why: "关系已足够紧密，无需再提供援助" }; }
    if (k === "mediate") {
      var w = warOf(I, id);
      if (!w) return { ok: false, why: "该国当前没有进行中的战争" };
      var o = w.a === id ? w.b : w.a;
      if (I.c[id].rel < 40 || I.c[o].rel < 40) return { ok: false, why: "需与交战双方关系都不低于 40才能出面" };
      if (w.p.war.yr < 1) return { ok: false, why: "战事刚起，双方都没有停下来的意思" };
    }
    if (k === "sanction") { if (c.sanction) return { ok: false, why: "已对该国实施制裁" }; if (warOn) return { ok: false, why: "已处于战争状态，制裁无额外意义" }; }
    if (k === "unsanction") { if (!c.sanction) return { ok: false, why: "当前没有对该国的制裁" }; }
    if (k === "war") { if (warOn) return { ok: false, why: "已处于战争状态" }; if (c.rel > 25) return { ok: false, why: "关系高于 25，缺乏宣战理由（先经外交施压与制裁）" }; }
    if (k === "ceasefire") { if (!warOn) return { ok: false, why: "当前没有进行中的战事" }; }
    if (k === "peace") {
      if (!warOn && !(c.war && c.war.status === "ceasefire")) return { ok: false, why: "当前没有可供和谈的战事" };
      if (fin(c.war.score, 0) < 20) return { ok: false, why: "战果 " + Math.round(fin(c.war.score, 0)) + "，未达 20，对方拒绝和谈（先停火或继续作战）" };
    }
    return { ok: true, why: "", energy: m.energy, label: m.n };
  }

  function bump(G, k, n) { if (G && G.stats && typeof G.stats[k] === "number") G.stats[k] = clamp(G.stats[k] + n, 0, 100); }
  function hist(G, c, k, msg) { c.history.push({ year: fin(G.year, 0), act: k, msg: msg }); if (c.history.length > 16) c.history.splice(0, c.history.length - 16); }

  function act(G, id, k) {
    var I = ensure(G); if (!I) return { ok: false, msg: "世界未就绪" };
    var co = countryOf(id), c = I.c[id], m = actMeta(k);
    var can = canAct(G, id, k);
    if (!can.ok) return { ok: false, msg: can.why };
    G.energy = clamp(fin(G.energy, 0) - m.energy, 0, 100);
    c.actYear[k] = G.year;
    var msg = "", year = fin(G.year, 0), month = fin(G.month, 1), me = ownName();
    var lp = function (o) { return S.logPush(G, I, o); };
    if (k === "visit") {
      c.rel = clamp(c.rel + 8, 0, 100);
      msg = "对" + co.name + "进行国事访问，双边关系升至 " + Math.round(c.rel);
      lp({ title: me + "与" + co.name + "举行国事访问", sub: "双方就" + co.interest + "等议题交换意见", body: ["本月，" + me + "代表团抵达" + co.capital + "，对" + co.name + "进行国事访问，会见" + c.lead + "。", "双方围绕" + co.interest + "等议题举行会谈，会后发表的联合新闻稿称，两国关系将保持沟通。", "访问后，双边关系指数由 " + Math.round(c.rel - 8) + " 升至 " + Math.round(c.rel) + "。"], place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":visit:" + year, kind: "visit" });
    } else if (k === "trade" || k === "invest" || k === "tech" || k === "energy") {
      S.treatyOn(G, I, id, k, month);
      c.rel = clamp(c.rel + 4, 0, 100);
      if (k === "tech") I.own.tech = clamp(I.own.tech + 2, 0, 100);
      msg = "与" + co.name + "签署" + m.n + "，关系升至 " + Math.round(c.rel);
    } else if (k === "aid") {
      c.rel = clamp(c.rel + 12, 0, 100); c.stability = clamp(c.stability + 5, 0, 100); I.own.prestige = clamp(I.own.prestige + 1, 0, 100);
      msg = "向" + co.name + "提供国际援助，关系升至 " + Math.round(c.rel);
      lp({ title: me + "向" + co.name + "提供发展援助", sub: "民生与基础设施项目援助：双边关系 +12", body: ["" + me + "宣布向" + co.name + "提供一批发展援助，用于民生与基础设施项目。", "援助物资与资金将由双方联合工作组监督执行。", "受援方" + c.lead + "表示，这一援助体现了两国友好关系。国际舆论注意到，援助也可能带来长期的政治影响。"], place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":aid:" + year, kind: "aid" });
    } else if (k === "mediate") {
      var w = warOf(I, id), o = w ? (w.a === id ? w.b : w.a) : null, oc = o ? BY[o] : null, p = mediateOdds(I, w), ok = rng(fin(G.seed, 0) + "|mediate|" + id + "|" + o + "|" + year)() < p;
      if (ok) {
        w.p.war.on = false; w.p.war.end = year; w.p.rel = -35; w.p.war.mediated = year;
        I.own.prestige = clamp(I.own.prestige + 6, 0, 100); c.rel = clamp(c.rel + 8, 0, 100); I.c[o].rel = clamp(I.c[o].rel + 8, 0, 100);
        bump(G, "achievement", 2); bump(G, "trust", 1);
        msg = "斡旋成功：" + co.name + "与" + oc.name + "同意停火，本国威望 +" + 6;
        lp({ title: "在" + me + "斡旋下，" + co.name + "与" + oc.name + "签署停火协定", sub: "战争历时 " + w.p.war.yr + " 年，双方代表团在东澜的调解下回到谈判桌", body: ["经过多轮穿梭外交，" + co.name + "与" + oc.name + "同意立即停火，并在停火线设立缓冲区。", "双方对东澜的斡旋表示感谢；国际舆论认为，这是东澜国际影响力上升的标志。", "战后重建与难民安置，将由国际组织与东澜共同协调。"], place: "中京市", related: { country: co.id, country2: o }, month: month, cat: "breaking", importance: 3, facts: [{ k: "调停方", v: me }, { k: "历时", v: w.p.war.yr + " 年" }], eventKey: "intl:mediate:" + id + ":" + o + ":" + year, kind: "peace" });
        try { if (HX.live && HX.live.fromWorld) HX.live.fromWorld(G, I.log[I.log.length - 1]); } catch (eLv) { }
      } else {
        I.own.prestige = clamp(I.own.prestige - 2, 0, 100); c.rel = clamp(c.rel - 2, 0, 100);
        msg = "斡旋未果：交战双方各不让步，本国威望 −2";
        lp({ title: me + "的斡旋未能奏效，" + co.name + "与" + oc.name + "战事继续", sub: "双方在停火线上各不相让", body: ["" + me + "提出的停火方案未获交战双方接受，" + co.name + "与" + oc.name + "的战事继续。", "东澜特使表示，将继续保持沟通渠道。"], place: "中京市", related: { country: co.id, country2: o }, month: month, importance: 2, facts: [{ k: "调停方", v: me }, { k: "结果", v: "未果" }], eventKey: "intl:mediate:" + id + ":" + o + ":" + year, kind: "war" });
      }
    } else if (k === "sanction") {
      c.sanction = true; c.sanctionY = year; c.rel = clamp(c.rel - 22, 0, 100); I.own.prestige = clamp(I.own.prestige - 1, 0, 100);
      msg = "对" + co.name + "实施经济制裁，关系降至 " + Math.round(c.rel);
      lp({ title: me + "宣布对" + co.name + "实施经济制裁", sub: "贸易与投资限制：双边关系降至 " + Math.round(c.rel), body: ["" + me + "宣布对" + co.name + "部分商品与投资实施限制。", "制裁措施包括暂停部分贸易便利化安排、限制相关企业投资。", "分析人士指出，制裁将给双方经济带来损失，并可能引发反制。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":sanction:" + year, kind: "sanction" });
    } else if (k === "unsanction") {
      c.sanction = false; c.rel = clamp(c.rel + 8, 0, 100);
      msg = "解除对" + co.name + "的制裁，关系升至 " + Math.round(c.rel);
      lp({ title: me + "宣布解除对" + co.name + "的经济制裁", sub: "双边关系回升至 " + Math.round(c.rel), body: ["" + me + "宣布解除此前对" + co.name + "实施的经济制裁，相关出口与投资限制同步取消。", "两国商界对此表示欢迎。"], importance: 2, place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":unsanction:" + year, kind: "lift" });
    } else if (k === "war") {
      c.war = { startYear: year, score: 0, status: "ongoing", battles: 0 };
      c.rel = clamp(c.rel - 30, 0, 100);
      msg = "对" + co.name + "宣战，进入战争状态";
      lp({ title: me + "宣布与" + co.name + "进入战争状态", sub: "边境冲突升级：战争将拖累经济、财政与民生", body: ["" + me + "宣布对" + co.name + "采取军事行动，双方进入战争状态。", "首轮交火发生在边境地带，具体战果尚待确认。", "战争将每年消耗大量财政资源，并拖累全国经济与民生。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "状态", v: "战争中" }], eventKey: "intl:" + co.id + ":war:" + year, kind: "war" });
    } else if (k === "ceasefire") {
      c.war.status = "ceasefire"; c.rel = clamp(c.rel + 5, 0, 100);
      msg = "与" + co.name + "达成停火，战线冻结";
      lp({ title: me + "与" + co.name + "达成停火", sub: "双方同意冻结战线、停止军事行动", body: ["经过中间方斡旋，双方同意自本月起停火，战线维持现状。", "停火期间，战争对经济的直接拖累将停止，但双边关系仍处于低位。", "是否签署和平条约，仍取决于后续谈判。"], cat: "breaking", importance: 2, place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "状态", v: "停火" }], eventKey: "intl:" + co.id + ":ceasefire:" + year, kind: "ceasefire" });
    } else if (k === "peace") {
      c.war.status = "peace"; c.war.endYear = year; c.rel = Math.max(c.rel, 35);
      msg = "与" + co.name + "签署和平条约，战争结束";
      lp({ title: me + "与" + co.name + "签署和平条约", sub: "战后安排达成：关系恢复至 " + Math.round(c.rel) + "，重建开始", body: ["双方在第三国签署和平条约，确认停火线为临时边界，并同意启动战后重建。", "条约约定双方互不追究战争责任，恢复部分贸易与人员往来。", "战后重建需要数年时间，战争留下的财政与民生欠账仍待消化。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, month: month, facts: [{ k: "状态", v: "和平" }, { k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":peace:" + year, kind: "peace" });
    }
    hist(G, c, k, msg);
    try { if (HX.live && HX.live.fromIntl) HX.live.fromIntl(G, co, k, c); } catch (eLv) { }
    return { ok: true, msg: msg + "（耗 " + m.energy + " 精力）" };
  }

  /* ---------------- 世界找上门：事件卡（声明式字段，结算在 EVENT_RUNS） ---------------- */
  var ER = root.EVENT_RUNS = root.EVENT_RUNS || {};
  function args(ev) { return String((ev && ev.arg) || "").split("|"); }
  function card(G, id, title, text, choices, arg) {
    var ev = { id: id, once: true, mustAsk: true, tier: [], w: 0, chainOnly: true, arg: arg || "", title: title, text: text, choices: choices };
    var n0 = (G.queue || []).length;
    try { if (typeof root.queueEvent === "function") root.queueEvent(ev); } catch (e) { return null; }
    return ((G.queue || []).length > n0 || (G.pending && G.pending.length)) ? ev : null;
  }
  function onWorldEvent(G, kind, d) {
    if (!G || G.ended || !d) return null;
    var I = ensure(G); if (!I) return null;
    var year = fin(G.year, 0), co, c, w, o, oc;
    if (kind === "offer") {
      co = countryOf(d.id); c = I.c[d.id]; if (!co || !c) return null;
      var names = { trade: "贸易协定", invest: "投资合作", tech: "科技合作", energy: "能源协议" }, kn = names[d.kind] || "协定";
      return card(G, "intl_offer:" + d.id + ":" + year, co.name + "递来" + kn + "草案",
        co.name + "通过外交渠道转来" + kn + "草案，希望本月内完成签署。" + (c.lead || co.leader || "对方领导人") + "在附信里写：「两国往来到了这一步，水到渠成。」"
        + "按对方经济体量与产业互补测算，签署后每年约带动全国经济总量 +" + r2(S.treatyGain(I, d.id, d.kind)) + "%。",
        [
          { t: "签署" + kn, d: "关系再进一步，协定收益当年生效", fx: { achievement: [1, 2] }, runKey: "intl.offer.accept" },
          { t: "先搁一搁：等国内评估再答复", d: "不伤和气，但对方会记着", runKey: "intl.offer.hold" },
          { t: "婉拒：条件还不成熟", d: "对方会不太高兴，关系回落", fx: {}, runKey: "intl.offer.decline" }
        ], d.id + "|" + d.kind);
    }
    if (kind === "retaliate") {
      co = countryOf(d.id); c = I.c[d.id]; if (!co || !c) return null;
      if (lvl(G) < 3) { c.rel = clamp(c.rel + 2, 0, 100); return null; }
      return card(G, "intl_ret:" + d.id + ":" + year, co.name + "宣布对" + ownName() + "实施经济制裁",
        co.name + "以「安全关切」为由，对" + ownName() + "的" + co.industry.split(" · ")[0] + "等相关行业实施出口与投资限制。"
        + "相关行业的进口成本与供应链稳定性将受到影响；外交部把应对方案摆到了你的桌上。",
        [
          { t: "对等反制：以制裁回敬制裁", d: "不吃哑巴亏，但两边的经贸都会受伤", cls: "danger", fx: { popularity: [1, 2], achievement: [0, 1] }, runKey: "intl.ret.counter" },
          { t: "先谈：派团磋商，争取对方收回", d: "耗 4 精力，关系回暖后制裁有望解除", fx: { competence: [0, 1] }, runKey: "intl.ret.talk" },
          { t: "冷静应对：不开口子也不升级", d: "稳住局面，威望略损", fx: {}, runKey: "intl.ret.calm" }
        ], d.id);
    }
    if (kind === "mediate") {
      co = BY[d.a]; oc = BY[d.b];
      var pw = I.p[S.pairKey(d.a, d.b)]; w = pw && pw.war;
      if (!co || !oc || !w || !w.on) return null;
      var p = mediateOdds(I, { a: d.a, b: d.b });
      return card(G, "intl_med:" + d.a + ":" + d.b + ":" + w.since, co.name + "与" + oc.name + "都希望" + ownName() + "出面调停",
        co.name + "与" + oc.name + "的战争打到第 " + (w.yr + 1) + "年，双方都点名希望" + ownName() + "斡旋。"
        + "按当前威望与双方关系估算，斡旋成功率约 " + Math.round(p * 100) + "%；谈成了是威望，谈不成则两边都得罪。",
        [
          { t: "出面斡旋：把双方拉回谈判桌", d: "耗 12 精力；成功则停火、威望大增", fx: { competence: [1, 2] }, runKey: "intl.med.go" },
          { t: "保持中立：只提供会场，不站队", d: "不担风险，也不得功劳", fx: {}, runKey: "intl.med.neutral" },
          { t: "公开支持关系更好的一方", d: "得一国之情，结另一国之怨", cls: "danger", fx: {}, runKey: "intl.med.side" }
        ], d.a + "|" + d.b);
    }
    if (kind === "aid") {
      co = countryOf(d.id); c = I.c[d.id]; if (!co || !c) return null;
      return card(G, "intl_aid:" + d.id + ":" + year, co.name + "请求" + ownName() + "伸出援手",
        co.name + "遭遇困难（当前稳定度 " + Math.round(c.stability) + "、通胀 " + S.r1(c.infl) + "%），正式请求" + ownName() + "提供援助。"
        + (c.lead || co.leader || "对方领导人") + "的来信只有一句话：「朋友这时候在不在，看得最清楚。」",
        [
          { t: "提供一批援助（5 精力）", d: "关系 +10、威望 +3，对方局势回稳", fx: { achievement: [1, 2] }, runKey: "intl.aid.give" },
          { t: "只派技术组，不出钱物（3 精力）", d: "关系 +5、威望 +1", fx: {}, runKey: "intl.aid.team" },
          { t: "婉拒：国内也有难处", d: "关系 −4，对方记在心里", fx: {}, runKey: "intl.aid.decline" }
        ], d.id);
    }
    if (kind === "incident") {
      co = countryOf(d.id); c = I.c[d.id]; if (!co || !c) return null;
      return card(G, "intl_inc:" + d.id + ":" + year, co.name + (co.geo === "inland" ? "在边境地带挑起事端" : "在近海挑起事端"),
        co.name + "的" + (co.geo === "inland" ? "边防力量越过实控线" : "执法船只进入争议海域") + "，与我方人员对峙数小时。画面已经传开，各方都等着看怎么回应。"
        + "当前双边关系 " + Math.round(c.rel) + "。",
        [
          { t: "强硬回应：实弹演练、口岸收紧", d: "国内叫好，关系再降、地区更紧", cls: "danger", fx: { popularity: [1, 3], achievement: [0, 1] }, runKey: "intl.inc.hard" },
          { t: "外交抗议：召见使节、提出交涉", d: "按规矩办，不升级", fx: {}, runKey: "intl.inc.protest" },
          { t: "冷处理：先脱离接触，再谈", d: "息事宁人，威望略损", fx: {}, runKey: "intl.inc.cool" }
        ], d.id);
    }
    return null;
  }
  ER["intl.offer.accept"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; S.treatyOn(G, I, a[0], a[1], fin(G.month, 1)); I.c[a[0]].rel = clamp(I.c[a[0]].rel + 4, 0, 100); if (a[1] === "tech") I.own.tech = clamp(I.own.tech + 2, 0, 100); log("签署了与" + BY[a[0]].name + "的" + ({ trade: "贸易协定", invest: "投资合作", tech: "科技合作", energy: "能源协议" })[a[1]], "up"); };
  ER["intl.offer.hold"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (I && I.c[a[0]]) I.c[a[0]].rel = clamp(I.c[a[0]].rel - 1, 0, 100); };
  ER["intl.offer.decline"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; I.c[a[0]].rel = clamp(I.c[a[0]].rel - 8, 0, 100); log("婉拒了" + BY[a[0]].name + "的协定草案", "warn"); };
  ER["intl.ret.counter"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; I.c[a[0]].sanction = true; I.c[a[0]].sanctionY = fin(G.year, 0); I.c[a[0]].rel = clamp(I.c[a[0]].rel - 10, 0, 100); I.own.prestige = clamp(I.own.prestige + 1, 0, 100); log("对" + BY[a[0]].name + "的制裁实施对等反制", "warn"); };
  ER["intl.ret.talk"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; G.energy = clamp(fin(G.energy, 0) - 4, 0, 100); I.c[a[0]].rel = clamp(I.c[a[0]].rel + 8, 0, 100); if (I.c[a[0]].rel > 45) { I.c[a[0]].sanctionBy = false; log(BY[a[0]].name + "收回了对本国的制裁", "up"); } else log("与" + BY[a[0]].name + "开始磋商，对方态度有所松动", ""); };
  ER["intl.ret.calm"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (I && I.c[a[0]]) I.c[a[0]].rel = clamp(I.c[a[0]].rel + 2, 0, 100); };
  ER["intl.med.go"] = function (ev, c) {
    var G = root.G, a = args(ev), I = ensure(G), pk = S.pairKey(a[0], a[1]), p = I.p[pk];
    G.energy = clamp(fin(G.energy, 0) - 12, 0, 100);
    if (!p || !p.war || !p.war.on) { log("赶到时，" + BY[a[0]].name + "与" + BY[a[1]].name + "的战事已经停了", ""); return; }
    var ok = rng(fin(G.seed, 0) + "|medEv|" + pk + "|" + G.year)() < mediateOdds(I, { a: a[0], b: a[1] });
    if (ok) {
      p.war.on = false; p.war.end = fin(G.year, 0); p.rel = -35; p.war.mediated = fin(G.year, 0);
      I.own.prestige = clamp(I.own.prestige + 6, 0, 100); I.c[a[0]].rel = clamp(I.c[a[0]].rel + 8, 0, 100); I.c[a[1]].rel = clamp(I.c[a[1]].rel + 8, 0, 100);
      bump(G, "achievement", 2); bump(G, "trust", 1);
      S.logPush(G, I, { title: "在" + ownName() + "斡旋下，" + BY[a[0]].name + "与" + BY[a[1]].name + "签署停火协定", sub: "战争历时 " + p.war.yr + " 年，双方代表团在本国调解下回到谈判桌", body: ["经过多轮穿梭外交，" + BY[a[0]].name + "与" + BY[a[1]].name + "同意立即停火，并在停火线设立缓冲区。", "国际舆论认为，这是本国国际影响力上升的标志。"], place: "中京市", related: { country: a[0], country2: a[1] }, month: fin(G.month, 1), cat: "breaking", importance: 3, facts: [{ k: "调停方", v: ownName() }, { k: "历时", v: p.war.yr + " 年" }], eventKey: "intl:mediate:" + pk + ":" + G.year, kind: "peace" });
      log("斡旋成功：" + BY[a[0]].name + "与" + BY[a[1]].name + "停火，威望 +6", "up");
    } else {
      I.own.prestige = clamp(I.own.prestige - 2, 0, 100); I.c[a[0]].rel = clamp(I.c[a[0]].rel - 2, 0, 100); I.c[a[1]].rel = clamp(I.c[a[1]].rel - 2, 0, 100);
      S.logPush(G, I, { title: ownName() + "的斡旋未能奏效，" + BY[a[0]].name + "与" + BY[a[1]].name + "战事继续", sub: "双方在停火线上各不相让", body: ["本国提出的停火方案未获交战双方接受，战事继续。", "特使表示，将继续保持沟通渠道。"], place: "中京市", related: { country: a[0], country2: a[1] }, month: fin(G.month, 1), importance: 2, facts: [{ k: "调停方", v: ownName() }], eventKey: "intl:mediate:" + pk + ":" + G.year, kind: "war" });
      log("斡旋未果，威望 −2", "warn");
    }
  };
  ER["intl.med.neutral"] = function (ev) { var G = root.G, a = args(ev); log("对" + BY[a[0]].name + "与" + BY[a[1]].name + "的战争保持中立", ""); };
  ER["intl.med.side"] = function (ev) {
    var G = root.G, a = args(ev), I = ensure(G), pk = S.pairKey(a[0], a[1]), p = I.p[pk], side = I.c[a[0]].rel >= I.c[a[1]].rel ? 0 : 1, other = 1 - side;
    I.c[a[side]].rel = clamp(I.c[a[side]].rel + 12, 0, 100); I.c[a[other]].rel = clamp(I.c[a[other]].rel - 15, 0, 100); I.own.prestige = clamp(I.own.prestige - 2, 0, 100);
    log("在" + BY[a[0]].name + "与" + BY[a[1]].name + "的战争中公开支持" + BY[a[side]].name, "warn");
  };
  ER["intl.aid.give"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; G.energy = clamp(fin(G.energy, 0) - 5, 0, 100); I.c[a[0]].rel = clamp(I.c[a[0]].rel + 10, 0, 100); I.c[a[0]].stability = clamp(I.c[a[0]].stability + 6, 0, 100); I.own.prestige = clamp(I.own.prestige + 3, 0, 100); log("向" + BY[a[0]].name + "提供援助，威望 +3", "up"); };
  ER["intl.aid.team"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; G.energy = clamp(fin(G.energy, 0) - 3, 0, 100); I.c[a[0]].rel = clamp(I.c[a[0]].rel + 5, 0, 100); I.own.prestige = clamp(I.own.prestige + 1, 0, 100); };
  ER["intl.aid.decline"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (I && I.c[a[0]]) I.c[a[0]].rel = clamp(I.c[a[0]].rel - 4, 0, 100); };
  ER["intl.inc.hard"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; I.c[a[0]].rel = clamp(I.c[a[0]].rel - 8, 0, 100); I.own.prestige = clamp(I.own.prestige + 1, 0, 100); I.w.tension = clamp(I.w.tension + 2, 5, 100); log("对" + BY[a[0]].name + "的事端作出强硬回应", "warn"); };
  ER["intl.inc.protest"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (I && I.c[a[0]]) I.c[a[0]].rel = clamp(I.c[a[0]].rel - 2, 0, 100); };
  ER["intl.inc.cool"] = function (ev) { var G = root.G, a = args(ev), I = ensure(G); if (!I || !I.c[a[0]]) return; I.c[a[0]].rel = clamp(I.c[a[0]].rel + 1, 0, 100); I.own.prestige = clamp(I.own.prestige - 1, 0, 100); };
  function log(t, cls) { try { if (typeof root.pushLog === "function") root.pushLog(t, cls); } catch (e) { } }

  var _listScroll = 0;
  function screenEl() { try { return (typeof document !== "undefined" && document.querySelector) ? document.querySelector(".screen") : null; } catch (e) { return null; } }
  function restoreListScroll() { var sc = screenEl(); if (sc) sc.scrollTop = _listScroll || 0; }
  function select(id) {
    var G = root.G; if (!G) return;
    var I = ensure(G), was = !!I.sel, next = (I.sel === id) ? null : id;
    if (!was && next) { var sc0 = screenEl(); if (sc0) _listScroll = sc0.scrollTop || 0; }
    I.sel = next;
    if (I.sel && I.ui && I.ui.view === "world") I.ui.view = "list";
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    if (typeof root.render === "function") root.render();
    if (I.sel) {
      var el = document.getElementById("itl-detail"), sc = screenEl();
      if (el && sc) {
        var head = sc.querySelector(".screen-top");
        sc.scrollTop = Math.max(0, el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - ((head ? head.getBoundingClientRect().height : 0) + 8));
      }
      else if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
    } else restoreListScroll();
  }
  function uiAct(id, k) {
    var G = root.G; if (!G) return;
    var res = act(G, id, k);
    try { if (typeof root.toast === "function") root.toast(res.msg); } catch (e) { }
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }
  /* 国旗：33 国统一使用矢量旗面（零网络请求，杜绝无 PNG 的 23 国 404 与两套画风叠加） */
  function flagHtml(co, lg, sm) {
    var art = root.HX && HX.intlArt;
    var svg = (art && co && BY[co.id]) ? art.flagSvg(co.id) : "";
    if (!svg && co && co.flag && co.flag.length) svg = '<svg class="itl-fsvg" viewBox="0 0 320 200" aria-hidden="true"><rect width="320" height="200" fill="' + co.flag[0] + '"/><circle cx="160" cy="100" r="34" fill="' + (co.flag[1] || "#F3EFE6") + '"/></svg>';
    return '<span class="itl-flag' + (lg ? " lg" : (sm ? " sm" : "")) + '" title="' + esc(co && (co.name || co.short) || "") + '">' + svg + '</span>';
  }

  HX.intl = {
    ensure: ensure, yearTick: yearTick, canAct: canAct, act: act, actDesc: actDesc, onWorldEvent: onWorldEvent,
    select: select, uiAct: uiAct, _restoreListScroll: restoreListScroll,
    COUNTRIES: C, ACTS: ACTS, actMeta: actMeta, _lvl: lvl, LVL_NAME: LVL_NAME, flagHtml: flagHtml, countryOf: countryOf, _bump: bump
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
