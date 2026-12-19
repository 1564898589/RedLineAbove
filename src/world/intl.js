/* ============================================================
   HX.intl —— 虚构国际世界：10 个架空国家 / 外交 / 贸易 / 战争
   ------------------------------------------------------------
   所有国家、人物、组织均为原创虚构设定，不对应任何现实国家或组织。
   状态落在 G.intl：{ v, seq, lastYear, sel, c:{id:{...}}, log[], logSeq }
   年度钩子：yearEnd() 调 HX.intl.yearTick(G, reports)
   新闻联动：国际事件写入 G.intl.log，HX.news.tick 读取生成国际/突发新闻
   挂载：window.HX.intl
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function rng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function absY(y) {
    try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { }
    return fin(y, 1);
  }

  /* 原创架空国家（10 个）：名称、首都、制度、产业、领导人、国旗配色均为虚构 */
  var COUNTRIES = [
    { id: "beiyuan", name: "北原联合体", short: "北原", capital: "铁枢城", flag: ["#2E4A6B", "#E8E2D2", "#8C3A2B"], pop: 8600, gdp: 41000, mil: 78, tech: 66, industry: "重工 · 军工 · 冶金", system: "联邦议会制", leader: "联邦执政官 裴玄朔", interest: "北方航道与陆路通道安全", stance: "谨慎", trait: "重工业强、对外部资源依赖高" },
    { id: "canglan", name: "沧澜共和国", short: "沧澜", capital: "澜港", flag: ["#1F6F8B", "#F2EFE6"], pop: 6200, gdp: 36000, mil: 46, tech: 72, industry: "航运 · 金融 · 精密制造", system: "共和内阁制", leader: "总统 沈望舒", interest: "海上贸易自由与港口联盟", stance: "友好", trait: "口岸经济发达、金融开放" },
    { id: "chisha", name: "赤砂联邦", short: "赤砂", capital: "砾城", flag: ["#B5651D", "#F4E9D8", "#2F2A24"], pop: 4300, gdp: 21000, mil: 55, tech: 44, industry: "能源 · 矿产 · 石化", system: "联邦酋长会议", leader: "首席执政 阿穆尔·哈桑", interest: "能源定价权与管道走向", stance: "中立", trait: "能源出口型、财政依赖资源价格" },
    { id: "yinshan", name: "银杉王国", short: "银杉", capital: "银都", flag: ["#4A6B5E", "#F5F1E6", "#B8963E"], pop: 3800, gdp: 30000, mil: 30, tech: 80, industry: "金融 · 医药 · 精密仪器", system: "君主立宪制", leader: "首相 艾琳·维尔", interest: "金融中心地位与技术标准", stance: "友好", trait: "高附加值产业、防务开支低" },
    { id: "cuizhou", name: "翠洲联盟", short: "翠洲", capital: "禾城", flag: ["#4E8A4E", "#F3F0E2", "#C99A2E"], pop: 7200, gdp: 19000, mil: 28, tech: 40, industry: "农业 · 食品加工 · 生态旅游", system: "联盟理事会", leader: "轮值主席 罗望田", interest: "粮食出口与农业技术引进", stance: "中立", trait: "农业大国、工业基础薄弱" },
    { id: "shuangyuan", name: "霜原公国", short: "霜原", capital: "雪枢", flag: ["#5B6E8C", "#FFFFFF", "#2A3550"], pop: 2100, gdp: 24000, mil: 34, tech: 88, industry: "科研 · 教育 · 半导体设计", system: "公国摄政制", leader: "大公 凌霜寒", interest: "技术出口管制与人才引进", stance: "友好", trait: "科研强、市场小、依赖出口" },
    { id: "nanyu", name: "南屿群岛国", short: "南屿", capital: "珊瑚港", flag: ["#2E8B9A", "#F7F3E3", "#E0A33A"], pop: 3100, gdp: 15000, mil: 36, tech: 52, industry: "港口物流 · 渔业 · 修造船", system: "群岛议会制", leader: "总理 郑南屏", interest: "海峡通行与港口中转", stance: "中立", trait: "扼守航道、物流枢纽" },
    { id: "tieling", name: "铁岭汗国", short: "铁岭", capital: "黑石城", flag: ["#5A3A2E", "#D9C7A8", "#1E1A16"], pop: 5200, gdp: 17000, mil: 70, tech: 42, industry: "采矿 · 钢铁 · 机械", system: "部族联邦制", leader: "大汗 巴图尔", interest: "矿产出口通道与边境安全", stance: "警惕", trait: "资源与武力并重、制度弹性大" },
    { id: "baijing", name: "白鲸自治领", short: "白鲸", capital: "鲸湾", flag: ["#3C6E8F", "#F4F1E8"], pop: 1400, gdp: 12000, mil: 22, tech: 58, industry: "渔业 · 航运服务 · 离岸金融", system: "自治领议会", leader: "总督 白令仪", interest: "渔场权益与航运保险", stance: "中立", trait: "体量小、航运服务发达" },
    { id: "yuntai", name: "云台城邦", short: "云台", capital: "云台城", flag: ["#6B4E8C", "#F3EFE6", "#C9A227"], pop: 900, gdp: 22000, mil: 18, tech: 84, industry: "数字服务 · 金融 · 会展", system: "城邦议事会", leader: "首席议事 官季明", interest: "数据流通与中立金融中心", stance: "友好", trait: "人均产出最高、无战略纵深" }
  ];

  var ACTS = [
    { k: "visit", n: "国事访问", energy: 8, lvl: 3, desc: "提升双边关系，为后续协定铺路" },
    { k: "trade", n: "贸易协定", energy: 6, lvl: 3, desc: "签署后每年带来约 +0.15% 的全国 GDP" },
    { k: "invest", n: "投资合作", energy: 6, lvl: 3, desc: "签署后每年带来约 +0.10% 的全国 GDP" },
    { k: "tech", n: "科技合作", energy: 6, lvl: 3, desc: "签署后每年带来约 +0.10% 的全国 GDP，对方科技提升" },
    { k: "aid", n: "国际援助", energy: 5, lvl: 2, desc: "关系 +12，对方稳定度上升" },
    { k: "sanction", n: "经济制裁", energy: 6, lvl: 4, desc: "关系大幅下降，对方每年损失产出" },
    { k: "war", n: "宣战", energy: 15, lvl: 5, desc: "进入战争状态：每年拖累全国 GDP 与民生" },
    { k: "ceasefire", n: "停火", energy: 8, lvl: 4, desc: "冻结战线，停止年度战争损耗" },
    { k: "peace", n: "和平条约", energy: 10, lvl: 5, desc: "需战局占优（战果 ≥ 20），结束战争并恢复关系" }
  ];
  function actMeta(k) { for (var i = 0; i < ACTS.length; i++) if (ACTS[i].k === k) return ACTS[i]; return null; }
  function lvl(G) {
    var tier = (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "town";
    if (tier === "town" || tier === "county") return 1;
    if (tier === "city") return 2;
    if (tier === "prov") return 3;
    if (tier === "nation") return 4;
    if (tier === "state") return 5;
    return 1;
  }
  var LVL_NAME = ["", "乡镇/县区级", "地市级", "省级", "部委级", "国家级"];

  function ensure(G) {
    if (!G) return null;
    if (!G.intl || typeof G.intl !== "object") {
      G.intl = { v: 1, seq: 0, lastYear: 0, sel: null, c: {}, log: [], logSeq: 0 };
    }
    var I = G.intl;
    if (!I.c) I.c = {};
    if (!I.log) I.log = [];
    if (!I.logSeq) I.logSeq = 0;
    COUNTRIES.forEach(function (co) {
      if (I.c[co.id]) return;
      var r = rng(fin(G.seed, 0) + "|intl|" + co.id);
      var base = co.stance === "友好" ? 52 : (co.stance === "警惕" ? 30 : 40);
      I.c[co.id] = {
        rel: clamp(Math.round(base + (r() - 0.5) * 16), 15, 75),
        gdp: Math.round(co.gdp * (0.9 + r() * 0.2)),
        pop: co.pop, mil: co.mil, tech: co.tech, stability: Math.round(55 + r() * 25),
        treaties: { trade: false, invest: false, tech: false },
        sanction: false, actYear: {}, war: null, history: []
      };
    });
    return I;
  }
  function countryOf(id) { for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i]; return null; }
  function ownName() { return (root.GEO_COUNTRY || "本国"); }

  function logPush(G, I, o) {
    var e = {
      id: ++I.logSeq, year: fin(o.year, fin(G.year, 0)), month: fin(o.month, fin(G.month, 1)),
      cat: o.cat || "intl", title: o.title, sub: o.sub || "",
      body: o.body || [o.title], place: o.place || "", related: o.related || {},
      importance: fin(o.importance, 2), outlet: o.outlet || "hqss", facts: o.facts || [],
      eventKey: o.eventKey || ""
    };
    I.log.push(e);
    if (I.log.length > 120) I.log.splice(0, I.log.length - 120);
    return e;
  }

  function canAct(G, id, k) {
    var I = ensure(G); if (!I) return { ok: false, why: "世界未就绪" };
    var co = countryOf(id), c = I.c[id], m = actMeta(k);
    if (!co || !c || !m) return { ok: false, why: "未知国家或行动" };
    if (lvl(G) < m.lvl) return { ok: false, why: "需" + LVL_NAME[m.lvl] + "及以上职权才能办理「" + m.n + "」" };
    if (c.actYear[k] === G.year) return { ok: false, why: "今年已对" + co.name + "办理过「" + m.n + "」，下一年再议" };
    if (fin(G.energy, 0) < m.energy) return { ok: false, why: "精力不足：「" + m.n + "」需 " + m.energy + " 精力" };
    if (k === "visit") { if (c.war && c.war.status === "ongoing") return { ok: false, why: "交战期间无法进行国事访问" }; if (c.rel < 35) return { ok: false, why: "双边关系低于 35，对方不接受访问" }; }
    if (k === "trade") { if (c.treaties.trade) return { ok: false, why: "已签署贸易协定" }; if (c.rel < 45) return { ok: false, why: "关系低于 45，暂不具备签署条件" }; }
    if (k === "invest") { if (c.treaties.invest) return { ok: false, why: "已签署投资合作" }; if (c.rel < 50) return { ok: false, why: "关系低于 50，暂不具备签署条件" }; }
    if (k === "tech") { if (c.treaties.tech) return { ok: false, why: "已签署科技合作" }; if (c.rel < 55) return { ok: false, why: "关系低于 55，暂不具备签署条件" }; }
    if (k === "aid") { if (c.rel >= 75) return { ok: false, why: "关系已足够紧密，无需再提供援助" }; }
    if (k === "sanction") { if (c.sanction) return { ok: false, why: "已对该国实施制裁" }; }
    if (k === "war") { if (c.war && c.war.status === "ongoing") return { ok: false, why: "已处于战争状态" }; if (c.rel > 25) return { ok: false, why: "关系高于 25，缺乏宣战理由（先经外交施压与制裁）" }; }
    if (k === "ceasefire") { if (!c.war || c.war.status !== "ongoing") return { ok: false, why: "当前没有进行中的战事" }; }
    if (k === "peace") {
      if (!c.war || c.war.status !== "ongoing") return { ok: false, why: "当前没有进行中的战事" };
      if (fin(c.war.score, 0) < 20) return { ok: false, why: "战果 " + Math.round(fin(c.war.score, 0)) + "，未达 20，对方拒绝和谈（先停火或继续作战）" };
    }
    return { ok: true, why: "", energy: m.energy, label: m.n };
  }

  function act(G, id, k) {
    var I = ensure(G); if (!I) return { ok: false, msg: "世界未就绪" };
    var co = countryOf(id), c = I.c[id], m = actMeta(k);
    var can = canAct(G, id, k);
    if (!can.ok) return { ok: false, msg: can.why };
    G.energy = clamp(fin(G.energy, 0) - m.energy, 0, 100);
    c.actYear[k] = G.year;
    var msg = "", year = fin(G.year, 0), month = fin(G.month, 1);
    if (k === "visit") {
      c.rel = clamp(c.rel + 8, 0, 100);
      msg = "对" + co.name + "进行国事访问，双边关系升至 " + Math.round(c.rel);
      logPush(G, I, { title: ownName() + "与" + co.name + "举行国事访问", sub: "双方就" + co.interest + "等议题交换意见", body: ["本月，" + ownName() + "代表团抵达" + co.capital + "，对" + co.name + "进行国事访问，会见" + co.leader + "。", "双方围绕" + co.interest + "等议题举行会谈，会后发表的联合新闻稿称，两国关系将保持沟通。", "访问后，双边关系指数由 " + Math.round(c.rel - 8) + " 升至 " + Math.round(c.rel) + "。"], place: co.capital, related: { country: co.id }, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":visit:" + year });
    } else if (k === "trade") {
      c.treaties.trade = true; c.rel = clamp(c.rel + 6, 0, 100);
      msg = "与" + co.name + "签署贸易协定，关系升至 " + Math.round(c.rel);
      logPush(G, I, { title: ownName() + "与" + co.name + "签署贸易协定", sub: "关税与通关便利化安排落地，预计每年带动全国 GDP 约 +0.15%", body: ["经过多轮磋商，" + ownName() + "与" + co.name + "在" + co.capital + "签署双边贸易协定。", "协定涵盖" + co.industry + "等领域，双方同意降低部分商品关税并简化通关程序。", "按测算，协定生效后每年可带动全国经济总量约 +0.15%，并扩大相关产业的出口与就业。"], place: co.capital, related: { country: co.id }, facts: [{ k: "协定", v: "贸易" }, { k: "GDP 拉动", v: "+0.15%/年" }], eventKey: "intl:" + co.id + ":trade" });
    } else if (k === "invest") {
      c.treaties.invest = true; c.rel = clamp(c.rel + 6, 0, 100);
      msg = "与" + co.name + "签署投资合作，关系升至 " + Math.round(c.rel);
      logPush(G, I, { title: ownName() + "与" + co.name + "达成投资合作", sub: "双向投资便利化安排：每年约 +0.10% 全国 GDP", body: ["双方签署投资合作备忘录，为两国企业相互设厂、并购与工程承包提供便利。", "根据安排，双方将为对方企业提供同等待遇，并建立投资争端协调机制。", "按测算，合作每年可带动全国经济总量约 +0.10%。"], place: co.capital, related: { country: co.id }, facts: [{ k: "协定", v: "投资" }, { k: "GDP 拉动", v: "+0.10%/年" }], eventKey: "intl:" + co.id + ":invest" });
    } else if (k === "tech") {
      c.treaties.tech = true; c.rel = clamp(c.rel + 6, 0, 100); c.tech = clamp(c.tech + 3, 0, 100);
      msg = "与" + co.name + "签署科技合作，关系升至 " + Math.round(c.rel);
      logPush(G, I, { title: ownName() + "与" + co.name + "签署科技合作框架", sub: "联合研发与人才交流：每年约 +0.10% 全国 GDP", body: ["双方签署科技合作框架协议，将在" + co.industry + "等领域开展联合研发与人才交流。", "协议同时设立联合实验室与青年学者互访计划。", "按测算，合作每年可带动全国经济总量约 +0.10%，并提升对方科技水平。"], place: co.capital, related: { country: co.id }, facts: [{ k: "协定", v: "科技" }, { k: "GDP 拉动", v: "+0.10%/年" }], eventKey: "intl:" + co.id + ":tech" });
    } else if (k === "aid") {
      c.rel = clamp(c.rel + 12, 0, 100); c.stability = clamp(c.stability + 5, 0, 100);
      msg = "向" + co.name + "提供国际援助，关系升至 " + Math.round(c.rel);
      logPush(G, I, { title: ownName() + "向" + co.name + "提供发展援助", sub: "民生与基础设施项目援助：双边关系 +12", body: ["" + ownName() + "宣布向" + co.name + "提供一批发展援助，用于民生与基础设施项目。", "援助物资与资金将由双方联合工作组监督执行。", "受援方" + co.leader + "表示，这一援助体现了两国友好关系。国际舆论注意到，援助也可能带来长期的政治影响。"], place: co.capital, related: { country: co.id }, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":aid:" + year });
    } else if (k === "sanction") {
      c.sanction = true; c.rel = clamp(c.rel - 22, 0, 100);
      msg = "对" + co.name + "实施经济制裁，关系降至 " + Math.round(c.rel);
      logPush(G, I, { title: ownName() + "宣布对" + co.name + "实施经济制裁", sub: "贸易与投资限制：双边关系降至 " + Math.round(c.rel), body: ["" + ownName() + "宣布对" + co.name + "部分商品与投资实施限制。", "制裁措施包括暂停部分贸易便利化安排、限制相关企业投资。", "分析人士指出，制裁将给双方经济带来损失，并可能引发反制。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, facts: [{ k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":sanction:" + year });
    } else if (k === "war") {
      c.war = { startYear: year, score: 0, status: "ongoing", battles: 0 };
      c.rel = clamp(c.rel - 30, 0, 100);
      msg = "对" + co.name + "宣战，进入战争状态";
      logPush(G, I, { title: ownName() + "宣布与" + co.name + "进入战争状态", sub: "边境冲突升级：战争将拖累经济、财政与民生", body: ["" + ownName() + "宣布对" + co.name + "采取军事行动，双方进入战争状态。", "首轮交火发生在边境地带，具体战果尚待确认。", "战争将每年消耗大量财政资源，并拖累全国经济与民生。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, facts: [{ k: "状态", v: "战争中" }], eventKey: "intl:" + co.id + ":war:" + year });
    } else if (k === "ceasefire") {
      c.war.status = "ceasefire"; c.rel = clamp(c.rel + 5, 0, 100);
      msg = "与" + co.name + "达成停火，战线冻结";
      logPush(G, I, { title: ownName() + "与" + co.name + "达成停火", sub: "双方同意冻结战线、停止军事行动", body: ["经过中间方斡旋，双方同意自本月起停火，战线维持现状。", "停火期间，战争对经济的直接拖累将停止，但双边关系仍处于低位。", "是否签署和平条约，仍取决于后续谈判。"], cat: "breaking", importance: 2, place: co.capital, related: { country: co.id }, facts: [{ k: "状态", v: "停火" }], eventKey: "intl:" + co.id + ":ceasefire:" + year });
    } else if (k === "peace") {
      c.war.status = "peace"; c.war.endYear = year; c.rel = Math.max(c.rel, 35);
      msg = "与" + co.name + "签署和平条约，战争结束";
      logPush(G, I, { title: ownName() + "与" + co.name + "签署和平条约", sub: "战后安排达成：关系恢复至 " + Math.round(c.rel) + "，重建开始", body: ["双方在第三国签署和平条约，确认停火线为临时边界，并同意启动战后重建。", "条约约定双方互不追究战争责任，恢复部分贸易与人员往来。", "战后重建需要数年时间，战争留下的财政与民生欠账仍待消化。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, facts: [{ k: "状态", v: "和平" }, { k: "双边关系", v: Math.round(c.rel) }], eventKey: "intl:" + co.id + ":peace:" + year });
    }
    c.history.push({ year: year, act: k, msg: msg });
    if (c.history.length > 12) c.history.splice(0, c.history.length - 12);
    try { if (HX.live && HX.live.fromIntl) HX.live.fromIntl(G, co, k, c); } catch (eLv) { }
    return { ok: true, msg: msg + "（耗 " + m.energy + " 精力）" };
  }

  function yearTick(G, reports) {
    var I = ensure(G); if (!I) return;
    var year = fin(G.year, 0);
    if (I.lastYear === year) return;
    I.lastYear = year;
    var r = rng(fin(G.seed, 0) + "|intlY|" + year);
    var rows = (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; });
    var tradeN = 0, investN = 0, techN = 0, sanctionN = 0, warN = 0;
    var playerMil = clamp(50 + lvl(G) * 8 + Math.round(fin(G.stats && G.stats.trust, 50) * 0.2), 20, 95);

    COUNTRIES.forEach(function (co) {
      var c = I.c[co.id]; if (!c) return;
      /* 关系自然漂移：向基准靠拢 */
      var base = co.stance === "友好" ? 55 : (co.stance === "警惕" ? 32 : 42);
      c.rel = clamp(Math.round(c.rel + (base - c.rel) * 0.08 + (r() - 0.5) * 4), 0, 100);
      /* 国力自然增长 */
      c.gdp = Math.round(c.gdp * (1.012 + r() * 0.02));
      c.tech = clamp(c.tech + r() * 1.2, 0, 100);
      c.mil = clamp(c.mil + (r() - 0.35) * 1.0, 0, 100);
      c.stability = clamp(c.stability + (r() - 0.5) * 4, 10, 100);
      if (c.treaties.trade && !c.sanction) tradeN++;
      if (c.treaties.invest && !c.sanction) investN++;
      if (c.treaties.tech && !c.sanction) techN++;
      if (c.sanction) sanctionN++;
      /* 战争推进 */
      if (c.war && c.war.status === "ongoing") {
        warN++;
        c.war.battles = fin(c.war.battles, 0) + 1;
        var delta = (playerMil - c.mil) / 8 + (r() - 0.5) * 14;
        c.war.score = clamp(fin(c.war.score, 0) + delta, -100, 100);
        if (c.war.score >= 60 && !c.war._sue) {
          c.war._sue = true;
          logPush(G, I, { title: co.name + "提出停战谈判", sub: "战局对其不利，对方通过中间方传话", body: [co.name + "方面通过中立国传话，表示愿意就停火与和平安排进行谈判。", "目前战果指数为 " + Math.round(c.war.score) + "，我方占据主动。"], cat: "breaking", importance: 2, place: co.capital, related: { country: co.id }, facts: [{ k: "战果", v: Math.round(c.war.score) }], eventKey: "intl:" + co.id + ":war:" + year });
        }
        if (c.war.score <= -60) {
          c.war.status = "ceasefire";
          logPush(G, I, { title: co.name + "战场取得优势，我方被迫停火", sub: "战局不利：战果指数 " + Math.round(c.war.score), body: ["战事持续，我方在战场上陷入被动，被迫接受停火安排。", "停火后战线冻结，但战争造成的财政与民生损失已经形成。"], cat: "breaking", importance: 3, place: co.capital, related: { country: co.id }, facts: [{ k: "战果", v: Math.round(c.war.score) }], eventKey: "intl:" + co.id + ":war:" + year });
        }
      }
      /* 他国之间的 AI 互动（每国每年最多一条） */
      if (r() < 0.18) {
        var other = pick(r, COUNTRIES.filter(function (x) { return x.id !== co.id; }));
        var kind = r();
        if (kind < 0.5) {
          logPush(G, I, { title: co.name + "与" + other.name + "签署贸易便利化安排", sub: "两国同意降低部分商品关税", body: [co.name + "与" + other.name + "宣布签署贸易便利化安排，涉及" + co.industry + "与" + other.industry + "等领域。", "双方称，此举旨在扩大双边贸易规模。"], importance: 1, place: co.capital, related: { country: co.id }, eventKey: "intl:pair:" + co.id + ":" + other.id + ":" + year });
        } else if (kind < 0.8) {
          logPush(G, I, { title: co.name + "与" + other.name + "发生外交摩擦", sub: "围绕" + co.interest + "出现分歧", body: [co.name + "与" + other.name + "近期围绕" + co.interest + "产生分歧，双方互相召见使节提出交涉。", "目前摩擦尚未升级为制裁或军事对峙。"], importance: 1, place: co.capital, related: { country: co.id }, eventKey: "intl:pair:" + co.id + ":" + other.id + ":" + year });
        } else {
          logPush(G, I, { title: co.name + "与" + other.name + "举行联合演习", sub: "双方称演习为例行安排", body: [co.name + "与" + other.name + "在边境地区举行联合演习，双方称其为年度例行安排。", "周边国家对此保持关注。"], importance: 1, place: co.capital, related: { country: co.id }, eventKey: "intl:pair:" + co.id + ":" + other.id + ":" + year });
        }
      }
      if (c.sanction && r() < 0.25) c.rel = clamp(c.rel - 3, 0, 100);
    });

    /* 经济传导：协定/制裁/战争对全国各省 GDP 与民生的年度影响 */
    var mod = tradeN * 0.0015 + investN * 0.0010 + techN * 0.0010 - sanctionN * 0.0010 - warN * 0.0040;
    if (mod !== 0 && rows.length) {
      rows.forEach(function (row) {
        row.gdp = Math.round(fin(row.gdp, 0) * (1 + mod) * 10) / 10;
        if (warN > 0 && row.dims) {
          row.dims.livelihood = clamp(fin(row.dims.livelihood, 50) - 0.5, 0, 100);
          row.dims.finance = clamp(fin(row.dims.finance, 50) - 0.4, 0, 100);
        }
      });
    }
    I.tradeBonus = Math.round(mod * 1000) / 10;
    if (reports && reports.push && (tradeN + investN + techN + sanctionN + warN > 0)) {
      reports.push("对外关系：贸易协定 " + tradeN + " 项、投资合作 " + investN + " 项、科技合作 " + techN + " 项、制裁 " + sanctionN + " 国、进行中战事 " + warN + " 场；对全国 GDP 年度影响约 " + (mod >= 0 ? "+" : "") + (Math.round(mod * 1000) / 10) + "%。");
    }
  }

  /* ---------- 界面 ---------- */
  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-intl-css")) return;
    var st = document.createElement("style");
    st.id = "hx-intl-css";
    st.textContent = [
      ".itl-wrap{max-width:1100px;margin:0 auto}",
      ".itl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-bottom:14px}",
      ".itl-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 13px;cursor:pointer;transition:border-color .15s}",
      ".itl-card:hover{border-color:var(--seal,#8C3A2B)}",
      ".itl-card.on{border-color:var(--seal,#8C3A2B);box-shadow:0 0 0 2px rgba(140,58,43,.12)}",
      ".itl-flag{position:relative;width:44px;height:28px;border-radius:4px;overflow:hidden;display:inline-flex;flex-direction:column;border:1px solid rgba(0,0,0,.15);vertical-align:middle;margin-right:8px;background:#EEE}",
      ".itl-flag i{flex:1;display:block}",
      ".itl-flag img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block}",
      ".itl-flag.lg{width:64px;height:40px;margin-right:10px}",
      ".itl-cover{position:relative;height:96px;margin:-12px -13px 10px;overflow:hidden;background:#E7E2D6}",
      ".itl-cover img{width:100%;height:100%;object-fit:cover;display:block}",
      ".itl-cover-tag{position:absolute;left:8px;bottom:6px;font-size:10.5px;color:#F6F2E7;background:rgba(16,24,34,.55);padding:1px 7px;border-radius:10px;letter-spacing:.04em}",
      ".itl-name{font-size:15px;font-weight:700;color:var(--ink,#27384B)}",
      ".itl-sub{font-size:11.5px;color:var(--ink-3,#7A7466);margin-top:2px}",
      ".itl-relbar{height:6px;border-radius:3px;background:#EDE7D8;margin:8px 0 4px;overflow:hidden}",
      ".itl-relbar i{display:block;height:100%}",
      ".itl-kv{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:6px;font-size:11.5px}",
      ".itl-kv span{display:block;color:var(--ink-3,#7A7466)}",
      ".itl-kv b{display:block;font-size:13px;color:var(--ink,#27384B)}",
      ".itl-detail{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:14px 16px;margin-bottom:14px}",
      ".itl-detail h3{margin:0 0 4px;font-size:17px;color:var(--ink,#27384B)}",
      ".itl-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
      ".itl-btn{all:unset;cursor:pointer;border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:6px 10px;font-size:12.5px;background:#FBF9F3;color:var(--ink,#27384B)}",
      ".itl-btn:hover{border-color:var(--seal,#8C3A2B)}",
      ".itl-btn[disabled]{opacity:.5;cursor:not-allowed}",
      ".itl-btn.war{border-color:#B03A2E;color:#B03A2E}",
      ".itl-log{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;overflow:hidden}",
      ".itl-logrow{padding:9px 12px;border-bottom:1px solid var(--line-2,#EDE7D8);font-size:12.5px;line-height:1.6}",
      ".itl-logrow b{color:var(--ink,#27384B)}",
      ".itl-chip{display:inline-block;font-size:11px;padding:1px 7px;border-radius:10px;margin-left:6px}",
      ".itl-chip.war{background:#F6E4E1;color:#B03A2E}.itl-chip.peace{background:#E5F0EA;color:#2F6B52}.itl-chip.trade{background:#E7EEF6;color:#2E4A6B}",
      "@media(max-width:640px){.itl-grid{grid-template-columns:1fr}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  /* 国旗：优先用 assets/flags/<id>.png（原创几何徽记）；图缺失时保留三色条兜底，不破版 */
  function flagHtml(co, lg) {
    var stripes = co.flag.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("");
    var A = root.HX && root.HX.assets;
    var src = (A && A.flagUrl) ? A.flagUrl(co.id) : ("assets/flags/" + co.id + ".png");
    return '<span class="itl-flag' + (lg ? " lg" : "") + '">' + stripes
      + '<img src="' + esc(src) + '" alt="' + esc(co.short || co.name) + '国旗" loading="lazy" decoding="async" onerror="this.remove()">'
      + '</span>';
  }
  function relColor(v) { return v >= 60 ? "#2F6B52" : (v >= 35 ? "#A9792B" : "#B03A2E"); }
  function stanceOf(c) {
    if (c.war && c.war.status === "ongoing") return ["交战", "war"];
    if (c.war && c.war.status === "ceasefire") return ["停火", "war"];
    if (c.sanction) return ["受制裁", "war"];
    if (c.rel >= 60) return ["友好", "peace"];
    if (c.rel >= 35) return ["一般", "trade"];
    return ["冷淡", "war"];
  }
  function cardHtml(co, c, sel) {
    var st = stanceOf(c);
    var tr = (c.treaties.trade ? "贸" : "") + (c.treaties.invest ? "投" : "") + (c.treaties.tech ? "科" : "");
    var A = root.HX && root.HX.assets;
    var capId = (A && A.intlCap) ? A.intlCap(co.id) : "";
    var cover = (capId && A.img) ? '<div class="itl-cover">' + A.img(capId) + '<span class="itl-cover-tag">' + esc(co.capital) + '</span></div>' : "";
    return '<div class="itl-card' + (sel === co.id ? " on" : "") + '" onclick="HX.intl.select(\'' + co.id + '\')">'
      + cover
      + '<div>' + flagHtml(co) + '<span class="itl-name">' + esc(co.name) + '</span><span class="itl-chip ' + st[1] + '">' + esc(st[0]) + '</span></div>'
      + '<div class="itl-sub">' + esc(co.capital) + ' · ' + esc(co.system) + ' · ' + esc(co.leader) + '</div>'
      + '<div class="itl-relbar"><i style="width:' + clamp(c.rel, 0, 100) + '%;background:' + relColor(c.rel) + '"></i></div>'
      + '<div class="itl-sub">双边关系 <b>' + Math.round(c.rel) + '</b> / 100' + (tr ? ' · 协定：' + tr : '') + '</div>'
      + '<div class="itl-kv"><div><span>人口(万)</span><b>' + Math.round(c.pop) + '</b></div><div><span>GDP(亿)</span><b>' + Math.round(c.gdp) + '</b></div><div><span>军力</span><b>' + Math.round(c.mil) + '</b></div><div><span>科技</span><b>' + Math.round(c.tech) + '</b></div></div>'
      + '</div>';
  }
  function detailHtml(G, I, id) {
    var co = countryOf(id), c = I.c[id]; if (!co || !c) return "";
    var lv = lvl(G);
    var acts = ACTS.map(function (a) {
      var can = canAct(G, id, a.k);
      var cls = "itl-btn" + (a.k === "war" ? " war" : "");
      if (can.ok) return '<button class="' + cls + '" title="' + esc(a.desc) + '" onclick="HX.intl.act(\'' + id + '\',\'' + a.k + '\')">' + esc(a.n) + '（' + a.energy + ' 精力）</button>';
      return '<button class="' + cls + '" disabled title="' + esc(can.why) + '">' + esc(a.n) + '（' + esc(can.why) + '）</button>';
    }).join("");
    var warTxt = "";
    if (c.war) {
      warTxt = '<div class="itl-sub" style="margin-top:8px;color:' + (c.war.status === "ongoing" ? "#B03A2E" : "var(--ink-3,#7A7466)") + '">'
        + (c.war.status === "ongoing" ? ('<b>战争进行中</b>：' + absY(c.war.startYear) + ' 年爆发，战果指数 ' + Math.round(fin(c.war.score, 0)) + '（≥20 可提和平条约，≤-60 将被迫停火）')
          : (c.war.status === "ceasefire" ? ('停火中：' + absY(c.war.startYear) + ' 年爆发，战果 ' + Math.round(fin(c.war.score, 0)) + '；可继续作战或待战果达标后签和平条约')
            : ('已签和平条约（' + absY(c.war.endYear || c.war.startYear) + ' 年）'))) + '</div>';
    }
    var hist = (c.history || []).slice(-5).reverse().map(function (h) { return '<div class="itl-sub">' + absY(h.year) + ' 年 · ' + esc(h.msg) + '</div>'; }).join("");
    /* 国家专属首都实景：平时/战时分开取图；旧版 intl-capital-a/b 仅作未登记国家的兜底 */
    var A = root.HX && root.HX.assets;
    var capId = (A && A.intlCap) ? A.intlCap(co.id) : "";
    var warOn = !!(c.war && c.war.status === "ongoing");
    var pic = warOn ? "intl-war" : (capId || "intl-capital-a");
    var picBanner = (A && A.banner) ? A.banner(pic, { t: co.name, s: co.capital + " · " + (warOn ? "战争进行中" : stanceOf(c)[0]), h: 150 }) : "";
    return '<div class="itl-detail">' + picBanner + '<h3>' + flagHtml(co, true) + esc(co.name) + ' <span class="itl-sub" style="font-weight:400">' + esc(co.system) + ' · 首都 ' + esc(co.capital) + '</span></h3>'
      + '<div class="itl-sub">领导人：' + esc(co.leader) + ' ｜ 核心利益：' + esc(co.interest) + ' ｜ 国家特征：' + esc(co.trait) + '</div>'
      + '<div class="itl-sub" style="margin-top:4px">产业结构：' + esc(co.industry) + ' ｜ 稳定度 ' + Math.round(c.stability) + ' ｜ 双边关系 ' + Math.round(c.rel) + ' / 100</div>'
      + warTxt
      + '<div class="itl-acts">' + acts + '</div>'
      + (hist ? '<div style="margin-top:10px"><div class="itl-sub" style="font-weight:700">交往记录</div>' + hist + '</div>' : "")
      + '<div class="stat-help" style="margin-top:8px">你现任' + esc((root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].title) || "干部") + '（' + esc(LVL_NAME[lv]) + '）。每项行动对同一国家每年限一次，消耗精力；职级不足时按钮置灰并写明原因。</div>'
      + '</div>';
  }
  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    var I = ensure(G);
    if (I.lastYear !== fin(G.year, 0)) { /* 由年度钩子负责结算；此处只显示，不重复结算 */ }
    var sel = I.sel;
    var cards = COUNTRIES.map(function (co) { return cardHtml(co, I.c[co.id], sel); }).join("");
    var logs = (I.log || []).slice(-14).reverse().map(function (e) {
      return '<div class="itl-logrow"><b>' + esc(absY(e.year) + " 年 " + fin(e.month, 1) + " 月") + '</b> · ' + esc(e.title)
        + '<div class="itl-sub">' + esc(e.sub || "") + '</div></div>';
    }).join("");
    var wars = COUNTRIES.filter(function (co) { return I.c[co.id] && I.c[co.id].war && I.c[co.id].war.status === "ongoing"; }).length;
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("国际世界", "中枢外交 · 10 个建交国 · 进行中战事 " + wars + " 场", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="itl-wrap">'
      + ((root.HX && root.HX.assets && root.HX.assets.banner) ? root.HX.assets.banner("intl-summit", { t: "国际世界", s: "中枢外交 · 10 个建交国 · 实景索引", h: 170 }) : "")
      + '<div class="stat-help" style="margin-bottom:10px">虚构国际社会：各国拥有独立的经济、军力、科技与外交立场，按年自主演变；贸易、投资、科技协定与制裁、战争都会传导到全国经济与民生。</div>'
      + (sel ? detailHtml(G, I, sel) : '<div class="itl-detail"><div class="itl-sub">点选一个国家查看详情并办理外交事务。</div></div>')
      + '<div class="itl-grid">' + cards + '</div>'
      + '<div class="sec-t">国际大事记 <span class="pill">最近 ' + Math.min(14, (I.log || []).length) + ' 条</span></div>'
      + (logs ? '<div class="itl-log">' + logs + '</div>' : '<div class="itl-log"><div class="itl-logrow">尚无国际事件记录。</div></div>')
      + '</div></div></div></div>';
  }
  function select(id) {
    var G = root.G; if (!G) return;
    var I = ensure(G); I.sel = (I.sel === id) ? null : id;
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function uiAct(id, k) {
    var G = root.G; if (!G) return;
    var res = act(G, id, k);
    try { if (typeof root.toast === "function") root.toast(res.msg); } catch (e) { }
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }

  HX.intl = {
    ensure: ensure, yearTick: yearTick, canAct: canAct, act: act,
    screenHtml: screenHtml, select: select, uiAct: uiAct,
    COUNTRIES: COUNTRIES, ACTS: ACTS, _lvl: lvl, flagHtml: flagHtml
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
