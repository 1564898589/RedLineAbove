/* ============================================================
   HX.dyn —— 世界闭环总成
   ------------------------------------------------------------
   这一层不新造世界，只把已经有的几摊接成回路：

     会议决议 / 年度预算  →  企业气候（扩张·风险·用工·新设·税负）
     辖区态势（平安/信访/生态/财政/舆情）  →  同一份企业气候
     企业兴衰（新设/注销/用工/利润/税）  →  你的成绩单（经济/财政/民生/信访/生态）
     企业主  →  送礼  →  审计/廉洁/伏笔  →  旧案重翻（走原有 resolveFacts）
     企业兴衰  →  邸报「商情」/ 风闻 / 年报  →  玩家看得见

   全部随机走种子派生，同种子同输入逐字节可复现；不改经济模块本体的因果，
   只通过 tickYear 的 opts.climateFor 与 tickEnterprise 的 climate 参数注入。
   挂载：window.HX.dyn。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(seed) {
    var f = HX.economy._rngFrom(seed);
    if (!f.chance) f.chance = function (p) { return f() < p; };
    return f;
  }
  function pick(r, a) { return a[Math.floor(r() * a.length) % a.length]; }

  var SURNAMES = ("王李张刘陈杨黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文").split("");
  var GIVEN_M = ["建国", "卫东", "志强", "海峰", "立新", "宏伟", "俊杰", "明远", "国栋", "永强", "少华", "振华", "子昂", "文博", "天佑", "守成", "有德", "广发", "德胜", "金生", "水生", "福来", "长顺", "万山", "春生", "跃进", "援朝", "红兵", "晓东", "承志", "秉坤", "立功", "建业", "正阳", "怀远", "向东", "德昌", "茂林", "庆丰", "长海"];
  var GIVEN_F = ["雅琴", "秀兰", "桂芳", "丽华", "小梅", "芳芳", "文静", "慧敏", "春燕", "玉兰", "淑珍", "秀英", "海燕", "丽娟", "雪梅", "晓燕", "春梅", "红梅", "爱华", "秀珍", "美玲", "玉梅", "金凤", "风华", "秀云", "桂英", "月华", "文娟"];
  var STYLES = ["稳健", "激进", "吝啬", "豪爽", "精明", "念旧"];

  /* ---------------- 状态 ---------------- */
  function ensure(G) {
    if (!G) return null;
    if (!Array.isArray(G.entClimate)) G.entClimate = [];
    if (!G.dyn || typeof G.dyn !== "object") G.dyn = {};
    var D = G.dyn;
    if (!Array.isArray(D.feed)) D.feed = [];
    if (!Array.isArray(D.news)) D.news = [];
    if (D.cash === undefined) D.cash = 0;
    if (D.gifts === undefined) D.gifts = 0;
    if (D.fbYear === undefined) D.fbYear = 0;
    if (D.lastGiftMonth === undefined) D.lastGiftMonth = 0;
    if (D.lastAgg === undefined) D.lastAgg = null;
    return D;
  }

  /* 老板：只给还在营的企业生成；名字与性子由企业 id 定死，同档读档不变 */
  function ownerFor(en, seed) {
    if (en.owner && en.owner.name) return en.owner;
    var r = rng(seed + "|owner|" + en.id);
    var g = r() < 0.8 ? "男" : "女";
    var given = g === "男" ? GIVEN_M : GIVEN_F;
    var o = {
      name: pick(r, SURNAMES) + pick(r, given),
      gender: g,
      age: Math.round(36 + r() * 27),
      style: pick(r, STYLES),
      like: 0
    };
    en.owner = o;
    return o;
  }
  function ensureAll(G) {
    ensure(G);
    try {
      (G.juris.prov.list || []).forEach(function (row) {
        if (row.isNation || !row.enterprises) return;
        row.enterprises.forEach(function (en) { if (en.status !== "bankrupt") ownerFor(en, G.seed); });
      });
    } catch (e) {}
    return G;
  }

  /* ---------------- 气候：同一份结构，三处来源 ---------------- */
  function blankClimate() { return { grow: 0, risk: 0, hire: 0, tax: 0, entry: 0, byInd: {} }; }
  function addInd(c, k, f, v) {
    if (!v) return;
    var b = c.byInd[k] || (c.byInd[k] = {});
    b[f] = fin(b[f], 0) + v;
  }
  function mergeClimate(dst, src, w) {
    if (!src) return dst;
    w = w === undefined ? 1 : w;
    ["grow", "risk", "hire", "tax", "entry"].forEach(function (k) { dst[k] = fin(dst[k], 0) + fin(src[k], 0) * w; });
    if (src.byInd) Object.keys(src.byInd).forEach(function (k) {
      Object.keys(src.byInd[k]).forEach(function (f) { addInd(dst, k, f, fin(src.byInd[k][f], 0) * w); });
    });
    return dst;
  }
  function clampClimate(c) {
    c.grow = clamp(fin(c.grow, 0), -0.06, 0.06);
    c.risk = clamp(fin(c.risk, 0), -12, 12);
    c.hire = clamp(fin(c.hire, 0), -0.03, 0.03);
    c.tax = clamp(fin(c.tax, 0), -0.3, 0.3);
    c.entry = clamp(fin(c.entry, 0), -0.15, 0.25);
    return c;
  }
  function addClimate(G, e) {
    var D = ensure(G);
    if (!D || !e) return null;
    e.y = G.year;
    e.m = G.month;
    e.prov = e.prov || ((root.WORLD && root.WORLD.province) || "");
    G.entClimate.push(e);
    if (G.entClimate.length > 60) G.entClimate.splice(0, G.entClimate.length - 60);
    return e;
  }
  /* 政策与预算只管你这个省；三年线性衰减，做过的事不能一直算数 */
  function storedClimate(G, provName) {
    var out = blankClimate();
    var yr = fin(G.year, 1) + (fin(G.month, 1) - 1) / 12;
    (G.entClimate || []).forEach(function (c) {
      if (c.prov && provName && c.prov !== provName) return;
      var age = yr - fin(c.y, 1) - (fin(c.m, 1) - 1) / 12;
      if (age < 0) age = 0;
      var w = age >= 3 ? 0 : 1 - age / 3;
      if (!w) return;
      mergeClimate(out, c, w);
    });
    return out;
  }
  /* 辖区态势 → 企业气候：平安、信访、生态、财政、舆情各有各的落点 */
  function localClimate(row) {
    var d = (row && row.dims) || {};
    var out = blankClimate();
    var pet = fin(d.petition, 50), saf = fin(d.safety, 50), liv = fin(d.livelihood, 50);
    var env = fin(d.environment, 50), fi = fin(d.finance, 50), eco = fin(d.economy, 50), sen = fin(d.sentiment, 50);
    out.risk += (pet - 50) * 0.05 + (50 - saf) * 0.04 + (50 - fi) * 0.015 + (sen - 50) * 0.02;
    out.grow += (fi - 50) * 0.0007 + (liv - 50) * 0.0005;
    out.hire += (liv - 50) * 0.0009;
    out.entry += (saf - 50) * 0.0015 - (pet - 50) * 0.002 + (fi - 50) * 0.0012 - (sen - 50) * 0.0008;
    if (env < 52) {
      addInd(out, "energy", "risk", (52 - env) * 0.06);
      addInd(out, "manufacture", "risk", (52 - env) * 0.035);
      addInd(out, "agri", "grow", -(52 - env) * 0.0004);
    }
    if (fi < 42) {
      addInd(out, "tech", "risk", (42 - fi) * 0.05);
      addInd(out, "service", "risk", (42 - fi) * 0.03);
    }
    if (eco > 60) {
      addInd(out, "service", "grow", (eco - 60) * 0.0005);
      addInd(out, "tech", "grow", (eco - 60) * 0.0004);
    }
    return clampClimate(out);
  }
  function climateForRow(G, row) {
    var out = localClimate(row);
    if (root.WORLD && row && row.name === root.WORLD.province) mergeClimate(out, storedClimate(G, row.name), 1);
    return clampClimate(out);
  }

  /* ---------------- 会议决议 → 气候 ---------------- */
  function fxMid(fx, k) {
    var v = fx ? fx[k] : undefined;
    if (v === undefined) return 0;
    return Array.isArray(v) ? (fin(v[0], 0) + fin(v[1], 0)) / 2 : fin(v, 0);
  }
  function policyShift(G, ag, opt, fx) {
    if (!G || !fx) return null;
    var c = blankClimate();
    var eco = fxMid(fx, "economy"), fi = fxMid(fx, "finance"), liv = fxMid(fx, "livelihood");
    var env = fxMid(fx, "environment"), saf = fxMid(fx, "safety"), pet = fxMid(fx, "petition");
    var debt = fxMid(fx, "debt"), ach = fxMid(fx, "achievement"), integ = fxMid(fx, "integrity"), aud = fxMid(fx, "audit");
    c.grow += eco * 0.0012 + fi * 0.0006 + ach * 0.0004;
    c.entry += eco * 0.0018 + saf * 0.0008 + fi * 0.0008;
    c.hire += liv * 0.0008 + eco * 0.0003;
    c.tax += -eco * 0.0018;
    c.risk += -saf * 0.18 + pet * 0.12 + debt * 0.08 + aud * 0.12 + (integ < 0 ? -integ * 0.1 : 0);
    if (env > 0) {
      addInd(c, "energy", "risk", env * 0.22);
      addInd(c, "manufacture", "risk", env * 0.14);
      addInd(c, "agri", "grow", env * 0.0006);
      addInd(c, "tech", "grow", env * 0.0003);
    }
    if (eco > 0) {
      addInd(c, "service", "grow", eco * 0.0009);
      addInd(c, "tech", "grow", eco * 0.0008);
      addInd(c, "manufacture", "grow", eco * 0.0006);
    }
    if (liv > 0) addInd(c, "agri", "grow", liv * 0.0004);
    clampClimate(c);
    c.src = "policy";
    c.name = (ag && (ag.t || ag.title)) || "会议决议";
    c.label = (opt && opt.t) || "";
    addClimate(G, c);

    var words = [];
    if (eco > 0.5) words.push("经济口放宽");
    if (eco < -0.5) words.push("经济口收紧");
    if (env > 0.5) words.push("环保约束收紧");
    if (saf > 0.5) words.push("平安托底");
    if (liv > 0.5) words.push("民生加码");
    if (aud > 0.5) words.push("审计盯得更紧");
    if (debt > 0.5) words.push("债务压力上桌");
    pushFeed(G, "policy", "会上定了「" + c.name + "」——" + (words.join("、") || "动静不大") + "，企业界的气候跟着变。", true);
    return c;
  }

  /* ---------------- 年度预算 → 气候 ---------------- */
  function budgetShift(G, b) {
    if (!G || !b || !b.items) return null;
    var it = b.items, c = blankClimate();
    function lv(k) { return clamp(fin(it[k], 0), 0, 4); }
    function t(k) { return (lv(k) - 2) / 2; }
    c.grow += 0.010 * t("industry") + 0.005 * t("infra");
    c.entry += 0.025 * t("industry") + 0.012 * t("infra") + 0.004 * t("livelihood");
    c.hire += 0.004 * t("livelihood") + 0.003 * t("education") + 0.003 * t("healthcare");
    c.tax += -0.02 * t("industry");
    if (lv("eco") > 2) {
      c.risk += (lv("eco") - 2) * 1.6;
      addInd(c, "energy", "risk", (lv("eco") - 2) * 2.2);
      addInd(c, "manufacture", "risk", (lv("eco") - 2) * 1.4);
      addInd(c, "agri", "grow", (lv("eco") - 2) * 0.0012);
    }
    if (lv("safety") > 2) c.risk -= (lv("safety") - 2) * 0.8;
    if (lv("debt") < 2) c.risk += (2 - lv("debt")) * 1.5;
    if (lv("admin") >= 4) c.risk += 1.5;
    clampClimate(c);
    c.src = "budget";
    c.name = "年度预算";
    addClimate(G, c);
    pushFeed(G, "budget", "预算的盘子定了：产业扶持 " + lv("industry") + " 档、基础设施 " + lv("infra") +
      " 档、生态环保 " + lv("eco") + " 档——钱往哪儿放，企业界看得懂。", true);
    return c;
  }

  /* ---------------- 回执与商情 ---------------- */
  function pushFeed(G, tag, text, mine) {
    var D = ensure(G);
    if (!D) return;
    D.feed.unshift({ y: G.year, m: G.month, tag: tag, text: text, mine: !!mine });
    if (D.feed.length > 40) D.feed.length = 40;
  }
  function pushNews(G, text) {
    var D = ensure(G);
    if (!D) return;
    D.news.unshift({ abs: (root.absYear ? root.absYear() : G.year), y: G.year, m: G.month, text: text });
    if (D.news.length > 40) D.news.length = 40;
    try { if (root.pushRumor) root.pushRumor("biz", text, 0, []); } catch (e) {}
  }

  /* ---------------- 本省与属地 ---------------- */
  function provRow(G) {
    try {
      return (G.juris.prov.list || []).filter(function (e) {
        return !e.isNation && e.name === root.WORLD.province;
      })[0] || null;
    } catch (e) { return null; }
  }
  function tierOf(G) {
    var r = root.ROLES && root.ROLES[G.rank];
    return (r && r.tier) || "county";
  }
  /* 你现在管到哪一层，就只认这一层的企业：市长看全市，县长看本县 */
  function scopeEnts(G, row) {
    var ents = ((row && row.enterprises) || []).filter(function (en) { return en.status !== "bankrupt"; });
    var t = tierOf(G);
    if (t === "prov" || t === "nation" || t === "state") return ents;
    var city = root.WORLD.city, county = root.WORLD.county, town = root.WORLD.town;
    var out = ents.filter(function (en) {
      if (t === "city") return en.city === city;
      if (t === "county") return en.city === city && (!en.county || en.county === county);
      if (t === "town") return en.city === city && (!en.county || en.county === county) && (!en.town || en.town === town);
      return true;
    });
    return out.length ? out : ents;
  }

  /* ---------------- 年度：企业 → 你的成绩单 ---------------- */
  function annualFeedback(G, row, ents) {
    var D = ensure(G);
    if (!D || D.fbYear === G.year) return [];
    D.fbYear = G.year;
    var lo = G.local;
    if (!lo) return [];
    var led = row.ledger || {};
    var scoped = scopeEnts(G, row);
    var emp = 0, heavy = 0, favors = 0;
    scoped.forEach(function (en) {
      emp += fin(en.employees, 0);
      if (en.industry === "energy" || en.industry === "manufacture") heavy += fin(en.employees, 0);
      if (en.favor && en.favor.until >= G.year) favors++;
    });
    var alive = ((row.enterprises) || []).filter(function (en) { return en.status !== "bankrupt"; }).length;
    var out = [];
    var prev = D.lastAgg;

    if (prev && prev.year === G.year - 1) {
      var de = prev.emp > 0 ? (emp - prev.emp) / prev.emp : 0;
      if (de <= -0.03) {
        lo.petition = clamp(fin(lo.petition, 0) + Math.min(2.2, -de * 30), 0, 100);
        lo.livelihood = clamp(fin(lo.livelihood, 0) + de * 6, 0, 100);
        out.push("企业减员，厂门口的安置问题浮了上来。");
      } else if (de >= 0.05) {
        lo.livelihood = clamp(fin(lo.livelihood, 0) + 0.6, 0, 100);
        lo.economy = clamp(fin(lo.economy, 0) + 0.4, 0, 100);
        out.push("企业扩产招工，街上的人气跟着起来。");
      }
      var dc = fin(prev.alive, alive) - alive;
      if (dc > 0) {
        lo.petition = clamp(fin(lo.petition, 0) + dc * 0.8, 0, 100);
        lo.sentiment = clamp(fin(lo.sentiment, 0) + dc * 0.5, 0, 100);
      }
      if (prev.tax > 0 && led.taxIncome > 0) {
        var dt = led.taxIncome / prev.tax - 1;
        if (dt > 0.05) lo.finance = clamp(fin(lo.finance, 0) + 0.6, 0, 100);
        else if (dt < -0.05) lo.finance = clamp(fin(lo.finance, 0) - 0.5, 0, 100);
      }
    }
    var margin = fin(led.margin, 0);
    if (margin > 0.08) lo.economy = clamp(fin(lo.economy, 0) + 0.5, 0, 100);
    else if (margin < 0) lo.economy = clamp(fin(lo.economy, 0) - 0.5, 0, 100);

    var share = emp > 0 ? heavy / emp : 0;
    if (share > 0.45 && fin(lo.environment, 50) < 60) {
      lo.environment = clamp(fin(lo.environment, 0) - Math.min(0.8, (share - 0.45) * 4), 0, 100);
      out.push("几家高耗能企业的排放，环保口的压力又添了一层。");
    }
    if (favors > 0) {
      lo.finance = clamp(fin(lo.finance, 0) - Math.min(1.2, favors * 0.25), 0, 100);
      out.push("受过你照顾的那几家企业，今年的税账明显轻了。");
    }
    D.lastAgg = { year: G.year, emp: emp, alive: alive, tax: Math.round(fin(led.taxIncome, 0)) };
    out.forEach(function (t) { pushFeed(G, "world", t, false); });
    return out;
  }

  function yearTick(G, reports) {
    var D = ensure(G);
    if (!D) return;
    ensureAll(G);
    var row = provRow(G);
    if (!row) return;
    var led = row.ledger || {};
    var ents = row.enterprises || [];
    var alive = ents.filter(function (en) { return en.status !== "bankrupt"; }).length;
    var founded = fin(led.founded, 0), closed = fin(led.closed, 0);
    if (reports) {
      reports.push("本省企业：新设 " + founded + " 家、注销 " + closed + " 家，在营 " + alive +
        " 家；企业所得税 " + Math.round(fin(led.taxIncome, 0)) + " 万元。");
    }
    if (founded) pushNews(G, "本省今年新登记企业 " + founded + " 家，市场主体又添了一批。");
    if (closed) pushNews(G, closed + " 家企业没能撑过今年，注销清算陆续办结。");
    /* 编年史也留一页：企业的进出是这个省这一年实打实的一笔账 */
    try {
      if (root.hxAnnalsLine && (founded || closed)) {
        root.hxAnnalsLine("econ", "企业新设 " + founded + " 家、注销 " + closed + " 家，在营 " + alive + " 家");
      }
    } catch (e) {}

    var favors = ents.filter(function (en) { return en.favor && en.favor.until >= G.year; });
    if (favors.length) {
      var lost = 0;
      favors.forEach(function (en) {
        if (en.profit > 0) lost += en.profit * industryTax(en) * fin(en.favor.taxCut, 0);
      });
      if (lost > 0 && reports) reports.push("有 " + favors.length + " 家企业受过你照顾，今年减免的税少收约 " +
        Math.round(lost) + " 万元。");
      /* 照顾不是白给的：税账上看得出来，审计那边也留着一笔 */
      G.hidden.audit = clamp(fin(G.hidden.audit, 0) + favors.length * 0.8, 0, 100);
    }
    /* 抽屉里的钱见不得光：攒得越多，外面盯得越紧 */
    if (D.cash > 0 && G.expose) {
      G.expose.heat = clamp(fin(G.expose.heat, 0) + Math.min(4, D.cash / 250), 0, 100);
    }
    var fb = annualFeedback(G, row, ents);
    if (reports) fb.forEach(function (t) { reports.push("【企业界】" + t); });
  }

  /* ---------------- 企业主 → 送礼 → 审计/伏笔 ---------------- */
  function findEnt(G, id) {
    var found = null;
    try {
      G.juris.prov.list.forEach(function (row) {
        (row.enterprises || []).forEach(function (en) { if (!found && en.id === id) found = en; });
      });
    } catch (e) {}
    return found;
  }
  function industryTax(en) {
    var list = (HX.economy && HX.economy.INDUSTRY) || [];
    var ind = list.filter(function (x) { return x.k === en.industry; })[0];
    return ind ? ind.tax : 0.055;
  }
  function giftValue(en) {
    return clamp(Math.round(fin(en.revenue, 0) * 0.0012 + fin(en.profit, 0) * 0.02), 3, 300);
  }
  function giftCandidates(G, row) {
    var ents = ((row && row.enterprises) || []).filter(function (en) {
      if (en.status === "bankrupt") return false;
      if (en.favor && en.favor.until >= G.year) return false;
      if (en.giftYear && G.year - en.giftYear < 4) return false;
      if (fin(en.profit, 0) < 0 && fin(en.revenue, 0) < 3000) return false;
      return true;
    });
    ents.sort(function (a, b) { return fin(b.revenue, 0) - fin(a.revenue, 0); });
    return ents.slice(0, 8);
  }
  function giftEvent(G, en, r) {
    var owner = ownerFor(en, G.seed);
    var gift = giftValue(en);
    var addr = owner.name + (owner.gender === "女" ? "女士" : "先生");
    var text = addr + "（" + en.name + "的董事长，今年 " + owner.age + " 岁，圈里人都说他做事" + owner.style +
      "）托人带话，想请你吃顿便饭，说有件事想当面请教。企业今年营收约 " + Math.round(fin(en.revenue, 0)) +
      " 万元，利润 " + Math.round(fin(en.profit, 0)) + " 万元。秘书补了一句：他准备的“伴手礼”，折下来不止 " +
      gift + " 万。";
    return {
      id: "biz_gift:" + en.id + ":" + G.year,
      title: "饭局上的“一点心意”",
      text: text,
      arg: en.id,
      choices: [
        { t: "收下这份心意", d: "钱进了抽屉，把柄也进了别人手里", cls: "danger",
          fx: { integrity: [-7, -4], audit: [5, 9] },
          fact: { id: "bribe", title: "企业主送的钱", detail: addr + "送的一份厚礼，没有登记", kind: "severe", arm: [2, 5] },
          runKey: "biz.take" },
        { t: "原样退回，登记在案", d: "得罪一个人，睡得安稳",
          fx: { integrity: [2, 4], peers: [1, 2] }, runKey: "biz.decline" },
        { t: "东西收下，事情也办", d: "拿人手短，账迟早要还", cls: "danger",
          fx: { integrity: [-10, -7], audit: [8, 12], discipline: [2, 4] },
          fact: { id: "biz_promise", title: "给企业主办的“私事”", detail: "受人所托，把公权力用在了" + en.name + "身上", kind: "severe", arm: [2, 4] },
          runKey: "biz.deal" }
      ]
    };
  }
  function maybeGift(G) {
    if (!G || G.ended) return null;
    var D = ensure(G);
    if (!D) return null;
    if (G.queue && G.queue.length) return null;
    if (fin(G.year, 1) < 2) return null;
    var row = provRow(G);
    if (!row) return null;
    var seq = fin(G.year, 1) * 12 + fin(G.month, 1);
    if (D.lastGiftMonth && seq - D.lastGiftMonth < 9) return null;
    var cands = giftCandidates(G, row);
    if (!cands.length) return null;
    var r = rng(G.seed + "|gift|" + seq);
    var t = tierOf(G);
    var p = (t === "prov" || t === "nation" || t === "state") ? 0.05 : (t === "city" ? 0.04 : 0.03);
    p += (55 - fin(G.stats && G.stats.integrity, 60)) * 0.001;
    if (fin(G.hidden && G.hidden.audit, 0) > 70) p *= 0.35;
    if (D.gifts > 0) p *= 0.85;
    if (!r.chance(clamp(p, 0.005, 0.12))) return null;
    var en = cands[Math.floor(r() * Math.min(cands.length, 4))];
    D.lastGiftMonth = seq;
    en.giftYear = G.year;
    var ev = giftEvent(G, en, r);
    if (!root.queueEvent) return null;
    root.queueEvent(ev);
    pushFeed(G, "bribe", "「" + en.name + "」的" + en.owner.name + "托人带话，想请你吃个便饭。", true);
    return ev;
  }
  function maybeWhisper(G, en, owner) {
    var r = rng(G.seed + "|whisper|" + en.id + "|" + G.year + "|" + G.month);
    if (!r.chance(0.5)) return;
    try {
      root.pushRumor("insider", "有人在饭桌上提起，「" + en.name + "」跟上面走得近，今年办事顺得反常。", 2, []);
    } catch (e) {}
  }
  var EVENT_RUNS = (root.EVENT_RUNS = root.EVENT_RUNS || {});
  EVENT_RUNS["biz.take"] = function (ev) {
    var G = root.G, en = findEnt(G, ev && ev.arg);
    if (!G || !en) return;
    var owner = ownerFor(en, G.seed);
    var D = ensure(G);
    en.favor = { until: G.year + 3, taxCut: 0.22, riskCut: 4, grow: 0.008, hire: 0.004 };
    en.favorNote = "收过你的礼";
    owner.like = fin(owner.like, 0) + 25;
    D.gifts++;
    D.cash = fin(D.cash, 0) + giftValue(en);
    if (G.expose) G.expose.heat = clamp(fin(G.expose.heat, 0) + 3, 0, 100);
    pushFeed(G, "bribe", "你把「" + en.name + "」的心意收下了。往后这家企业在账上会“好看”一点，你的抽屉里也多了一页纸。", true);
    maybeWhisper(G, en, owner);
  };
  EVENT_RUNS["biz.decline"] = function (ev) {
    var G = root.G, en = findEnt(G, ev && ev.arg);
    if (!G || !en) return;
    var owner = ownerFor(en, G.seed);
    en.favor = null;
    en.favorNote = "";
    owner.like = fin(owner.like, 0) - 15;
    en.risk = clamp(fin(en.risk, 0) + 2, 0, 100);
    pushFeed(G, "bribe", "你把东西原样退了回去，登记本上多了一行。「" + owner.name + "」脸上的笑淡了半分。", true);
  };
  EVENT_RUNS["biz.deal"] = function (ev) {
    var G = root.G, en = findEnt(G, ev && ev.arg);
    if (!G || !en) return;
    var owner = ownerFor(en, G.seed);
    var D = ensure(G);
    en.favor = { until: G.year + 4, taxCut: 0.38, riskCut: 8, grow: 0.016, hire: 0.01 };
    en.favorNote = "受你照顾";
    owner.like = fin(owner.like, 0) + 40;
    D.gifts++;
    D.cash = fin(D.cash, 0) + giftValue(en) * 2;
    if (G.expose) G.expose.heat = clamp(fin(G.expose.heat, 0) + 5, 0, 100);
    pushFeed(G, "bribe", "你收了东西，也真的替「" + en.name + "」把事办了。这笔账不会当场响，但它记在别人的本子上。", true);
    maybeWhisper(G, en, owner);
    maybeWhisper(G, en, owner);
  };

  /* ---------------- 工地发包：项目 ↔ 企业 ↔ 人情 ----------------
     工地开工前总要定一家承建单位。以前这一步是空的：项目自己长进度，
     企业自己算营收，两边从不碰面。现在这一笔落在企业身上 ——
     你定的那一家，今年多接一笔活、多雇几个人；你走的那条道（招标 /
     直接发包 / 陪标），也各自往廉洁、审计、程序那几本账上落数。 */
  var PROJ_IND = {
    infra: ["manufacture", "service"],
    livelihood: ["service", "manufacture"],
    industry: ["tech", "manufacture", "energy"],
    eco: ["service", "agri"]
  };
  function awardCandidates(G, p, row) {
    var want = PROJ_IND[p && p.type] || [];
    var ents = scopeEnts(G, row || provRow(G));
    var fit = ents.filter(function (en) { return want.indexOf(en.industry) >= 0; });
    if (!fit.length) fit = ents.slice();
    /* 同一张工地的候选名单必须每次都一样：按企业 id 排序后取种子派生的名次 */
    fit.sort(function (a, b) { return String(a.id) < String(b.id) ? -1 : 1; });
    var r = rng(G.seed + "|award|" + (p ? p.id : "?"));
    var out = fit.slice(0, 6);
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t;
    }
    /* 受过你照顾的那家排在前头 —— 不是照顾它，是你自己心里先想到了它 */
    out.sort(function (a, b) {
      var fa = (a.favor && a.favor.until >= G.year) ? 0 : 1;
      var fb = (b.favor && b.favor.until >= G.year) ? 0 : 1;
      return fa - fb;
    });
    return out.slice(0, 3);
  }
  function contractorLabel(way) {
    return way === "bid" ? "公开招标" : way === "direct" ? "直接发包" : way === "ring" ? "几家陪标" : "未定";
  }
  function projAwardEvent(G, p) {
    var cands = awardCandidates(G, p);
    if (!cands.length) return null;
    var top = cands[0];
    var owner = ownerFor(top, G.seed);
    var favored = top.favor && top.favor.until >= G.year;
    var addr = owner.name + (owner.gender === "女" ? "女士" : "先生");
    var cost = Math.round(fin(p.cost, 0));
    var others = cands.slice(1).map(function (en) { return "「" + en.name + "」"; }).join("、");
    return {
      id: "proj_award:" + p.id,
      title: "开工前的最后一道手续",
      text: "「" + p.name + "」要动土了，概算 " + cost + " 万元，工期 " + (p.dueMonths || 12) +
        " 个月。承建单位还没定下来。招标代理报上来三家：" +
        "「" + top.name + "」（" + addr + "，" + (favored ? "去年在你这儿受过照顾" : "圈里说他做事" + owner.style) +
        "）" + (others ? ("、" + others) : "") + "。秘书把话压低了：" +
        (favored ? "那一家等这个工程等了半年，话都递到你这儿了。" : "三家报价差得不远，就看你走哪条道。"),
      arg: p.id,
      tier: "local",
      choices: [
        { t: "公开招标，按程序走", d: "慢两个月，账上干净",
          fx: { procedure: [3, 6], peers: [1, 3], integrity: [1, 3], achievement: [-1, 0] },
          runKey: "proj.bid" },
        { t: "直接发包给「" + top.name + "」", d: "快，但这一笔记在账上", cls: favored ? "danger" : "",
          fx: { integrity: favored ? [-10, -7] : [-6, -4], audit: favored ? [9, 14] : [5, 9], peers: [-3, -1] },
          fact: { id: "proj_direct", title: "没走招标的那一个工程", detail: "「" + p.name + "」直接发包给了「" + top.name + "」", kind: favored ? "severe" : "governance", arm: [2, 5] },
          runKey: "proj.direct" },
        { t: "找两家来陪标", d: "程序齐了，里子是定的", cls: "danger",
          fx: { integrity: [-9, -6], audit: [7, 12], discipline: [2, 4], procedure: [-4, -2] },
          fact: { id: "proj_ring", title: "陪着走一趟的那两家", detail: "「" + p.name + "」的标是找人来陪的", kind: "severe", arm: [3, 6] },
          runKey: "proj.ring" },
        { t: "先不定，让招标代理再报一轮", d: "工期往后压，隐患往前挪",
          fx: { procedure: [1, 3], integrity: [1, 2], achievement: [-3, -1] },
          runKey: "proj.hold" }
      ]
    };
  }
  function setContractor(G, p, en, way) {
    if (!p || !en) return null;
    p.contractor = { enId: en.id, name: en.name, owner: (en.owner && en.owner.name) || "", way: way, year: G.year, paid: 0 };
    return p.contractor;
  }
  function findProj(G, id) {
    return ((G && G.projects) || []).filter(function (p) { return p && p.id === id; })[0] || null;
  }
  /* 月度：项目进到施工阶段还没定承建单位，就把那张手续推上桌 */
  function maybeAward(G) {
    if (!G || G.ended) return null;
    if (G.queue && G.queue.length) return null;
    var ps = G.projects || [];
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (!p || p.done || p.ruined || p.stopped) continue;
      if (p.contractor || p.awardSeen) continue;
      var seq = fin(G.year, 1) * 12 + fin(G.month, 1);
      if (fin(p.awardWait, 0) && seq < p.awardWait) continue;
      if (fin(p.stageIdx, 0) < 2 || fin(p.progress, 0) < 25) continue;
      p.awardSeen = 1;
      var ev = projAwardEvent(G, p);
      if (!ev || !root.queueEvent) continue;
      root.queueEvent(ev);
      pushFeed(G, "proj", "「" + p.name + "」要定承建单位了，桌上摆着三家。", true);
      return ev;
    }
    return null;
  }
  /* 年度：工地上的钱，落到承建那一家企业的营收与用工上 */
  function contractTick(G, reports) {
    var D = ensure(G);
    if (!D) return [];
    var out = [];
    var byEnt = {};
    ((G.projects) || []).forEach(function (p) {
      if (!p || !p.contractor) return;
      var spent = fin(p.spent, 0), last = fin(p.spentLast, spent);
      p.spentLast = spent;
      var delta = Math.max(0, spent - last);
      if (p.done || p.ruined || p.stopped) return;
      if (delta <= 0) return;
      var b = byEnt[p.contractor.enId] || (byEnt[p.contractor.enId] = { wan: 0, n: 0, names: [] });
      /* 概算里真正变成承建单位营收的那一份：材料、人工、机械都在里头 */
      b.wan += delta * 0.55;
      b.n++;
      if (b.names.indexOf(p.name) < 0) b.names.push(p.name);
      p.contractor.paid = Math.round(fin(p.contractor.paid, 0) + delta);
    });
    Object.keys(byEnt).forEach(function (id) {
      var en = findEnt(G, id);
      if (!en) return;
      var b = byEnt[id];
      /* 承建方先撑不住：工地上的钱断在中间，隐患往上走，邸报要写一笔 */
      if (en.status === "bankrupt") {
        ((G.projects) || []).forEach(function (p) {
          if (p && !p.done && !p.ruined && p.contractor && p.contractor.enId === id) {
            p.risk = clamp(fin(p.risk, 0) + 8, 0, 100);
            p.contractor.broken = 1;
            pushNews(G, "「" + en.name + "」资金链断裂，承建的「" + p.name + "」停工待处置。");
            if (G.local) {
              G.local.petition = clamp(fin(G.local.petition, 0) + 1.2, 0, 100);
              G.local.sentiment = clamp(fin(G.local.sentiment, 0) + 0.8, 0, 100);
            }
            out.push("承建「" + p.name + "」的「" + en.name + "」倒了，工地停在那儿，农民工的工资还欠着。");
          }
        });
        return;
      }
      en.contract = { wan: Math.round(b.wan), n: b.n, names: b.names.slice(0, 3), year: G.year };
      out.push("「" + en.name + "」今年承建 " + b.n + " 个工程，进账约 " + Math.round(b.wan) + " 万元。");
      if (fin(en.risk, 0) > 72) {
        ((G.projects) || []).forEach(function (p) {
          if (p && !p.done && p.contractor && p.contractor.enId === id) {
            p.risk = clamp(fin(p.risk, 0) + 6, 0, 100);
            pushNews(G, "「" + en.name + "」承建的「" + p.name + "」进度放缓，施工方资金链吃紧。");
          }
        });
        if (G.local) G.local.petition = clamp(fin(G.local.petition, 0) + 0.6, 0, 100);
      }
    });
    /* 去年在手、今年散了的：合同字段收回去，不挂着旧账 */
    try {
      G.juris.prov.list.forEach(function (row) {
        (row.enterprises || []).forEach(function (en) {
          if (en.contract && !byEnt[en.id]) en.contract = null;
        });
      });
    } catch (e) {}
    if (out.length && reports) out.slice(0, 3).forEach(function (t) { reports.push("【工程发包】" + t); });
    out.slice(0, 2).forEach(function (t) { pushFeed(G, "proj", t, false); });
    return out;
  }

  /* ---------------- 月度 ---------------- */
  function monthTick(G) {
    if (!G || G.ended) return;
    ensure(G);
    maybeGift(G);
    maybeAward(G);
  }

  /* ---------------- 发包那一张卡的四条道 ---------------- */
  EVENT_RUNS["proj.bid"] = function (ev) {
    var G = root.G, p = findProj(G, ev && ev.arg);
    if (!G || !p) return;
    var cands = awardCandidates(G, p);
    if (!cands.length) return;
    var r = rng(G.seed + "|awardpick|" + p.id);
    var en = cands[Math.floor(r() * cands.length) % cands.length];
    setContractor(G, p, en, "bid");
    /* 走程序要花时间：工期往后压一个月，隐患反而降下来 */
    p.dueMonths = fin(p.dueMonths, 12) + 1;
    p.risk = clamp(fin(p.risk, 0) - 3, 0, 100);
    try { if (root.behavAdd) root.behavAdd("procedure", 2); } catch (e) {}
    pushNews(G, "「" + p.name + "」完成公开招标，「" + en.name + "」中标，概算 " + Math.round(fin(p.cost, 0)) + " 万元。");
    pushFeed(G, "proj", "标是公开开的，中标的是「" + en.name + "」。工期多给一个月，账上没人挑得出话。", true);
  };
  EVENT_RUNS["proj.direct"] = function (ev) {
    var G = root.G, p = findProj(G, ev && ev.arg);
    if (!G || !p) return;
    var cands = awardCandidates(G, p);
    if (!cands.length) return;
    var en = cands[0];
    var owner = ownerFor(en, G.seed);
    var favored = !!(en.favor && en.favor.until >= G.year);
    setContractor(G, p, en, "direct");
    p.progress = clamp(fin(p.progress, 0) + 6, 0, 100);
    var D = ensure(G);
    var kick = clamp(Math.round(fin(p.cost, 0) * (favored ? 0.012 : 0.006)), 5, 260);
    if (D) D.cash = fin(D.cash, 0) + kick;
    if (G.expose) G.expose.heat = clamp(fin(G.expose.heat, 0) + (favored ? 4 : 2), 0, 100);
    if (favored) {
      en.favor.until = G.year + 4;
      en.favor.grow = fin(en.favor.grow, 0) + 0.004;
      en.favorNote = "收过你的礼，也接过你的工程";
    }
    owner.like = fin(owner.like, 0) + (favored ? 22 : 10);
    G.hidden.audit = clamp(fin(G.hidden.audit, 0) + (favored ? 5 : 2.5), 0, 100);
    pushNews(G, "「" + p.name + "」未进入公开招标程序，由「" + en.name + "」直接承建。");
    pushFeed(G, "proj", "你把「" + p.name + "」直接交给了「" + en.name + "」。工程动得快，抽屉里也多了一笔" + kick + " 万。", true);
    maybeWhisper(G, en, owner);
  };
  EVENT_RUNS["proj.ring"] = function (ev) {
    var G = root.G, p = findProj(G, ev && ev.arg);
    if (!G || !p) return;
    var cands = awardCandidates(G, p);
    if (!cands.length) return;
    var en = cands[0];
    var owner = ownerFor(en, G.seed);
    setContractor(G, p, en, "ring");
    p.progress = clamp(fin(p.progress, 0) + 4, 0, 100);
    p.risk = clamp(fin(p.risk, 0) + 3, 0, 100);
    var D = ensure(G);
    var kick = clamp(Math.round(fin(p.cost, 0) * 0.016), 8, 340);
    if (D) D.cash = fin(D.cash, 0) + kick;
    if (G.expose) G.expose.heat = clamp(fin(G.expose.heat, 0) + 6, 0, 100);
    G.hidden.audit = clamp(fin(G.hidden.audit, 0) + 6, 0, 100);
    owner.like = fin(owner.like, 0) + 30;
    /* 陪着走一趟的那两家也记住了这一回 —— 下次他们要办事，你欠一句 */
    cands.slice(1).forEach(function (x) {
      var o = ownerFor(x, G.seed);
      o.like = fin(o.like, 0) + 8;
      x.ringYear = G.year;
    });
    pushNews(G, "「" + p.name + "」的招标材料已备案，中标单位「" + en.name + "」。");
    pushFeed(G, "proj", "三家来投标，两家是陪着走的。纸面齐整，里子是你定的那一家。", true);
    maybeWhisper(G, en, owner);
    maybeWhisper(G, en, owner);
  };
  EVENT_RUNS["proj.hold"] = function (ev) {
    var G = root.G, p = findProj(G, ev && ev.arg);
    if (!G || !p) return;
    /* 三个月后再来一遍：这张卡不是一次性的，工程在那儿等着 */
    p.awardSeen = 0;
    p.awardWait = fin(G.year, 1) * 12 + fin(G.month, 1) + 3;
    p.risk = clamp(fin(p.risk, 0) + 2, 0, 100);
    pushFeed(G, "proj", "你把「" + p.name + "」的发包压了下来。工地上的人还在等一张中标通知书。", true);
  };

  /* ---------------- 只读视图 / 自检 ---------------- */
  function contractInfo(G, p) {
    if (!p || !p.contractor) return null;
    var en = findEnt(G, p.contractor.enId);
    return {
      name: p.contractor.name, owner: p.contractor.owner, way: contractorLabel(p.contractor.way),
      paid: fin(p.contractor.paid, 0), alive: !!(en && en.status !== "bankrupt"),
      broken: !!p.contractor.broken,
      favored: !!(en && en.favor && en.favor.until >= fin(G.year, 1))
    };
  }
  function projAwardView(G) {
    var ps = G.projects || [];
    var live = ps.filter(function (p) { return p && !p.done && !p.ruined && !p.stopped; });
    var byWay = { bid: 0, direct: 0, ring: 0, none: 0 };
    var paid = 0;
    live.forEach(function (p) {
      if (!p.contractor) { byWay.none++; return; }
      var k = byWay[p.contractor.way] === undefined ? "bid" : p.contractor.way;
      byWay[k]++;
      paid += fin(p.contractor.paid, 0);
    });
    return { live: live.length, byWay: byWay, paid: Math.round(paid) };
  }
  function climateWords(c) {
    var w = [];
    function add(v, pos, neg) {
      if (fin(v, 0) > 0.004) w.push(pos);
      else if (fin(v, 0) < -0.004) w.push(neg);
    }
    add(c.grow, "扩张加快", "扩张转冷");
    add(c.entry, "新设增多", "新设放缓");
    add(c.hire, "用工扩张", "用工收缩");
    if (fin(c.risk, 0) > 0.8) w.push("风险抬头");
    else if (fin(c.risk, 0) < -0.8) w.push("风险缓和");
    if (fin(c.tax, 0) < -0.01) w.push("税负减轻");
    else if (fin(c.tax, 0) > 0.01) w.push("税负加码");
    return w;
  }
  function climateView(G, provName) {
    ensure(G);
    var row = provRow(G) || { name: provName, dims: {} };
    var stored = storedClimate(G, provName || row.name);
    var local = localClimate(row);
    var names = [], budget = null;
    (G.entClimate || []).forEach(function (c) {
      if (c.prov && provName && c.prov !== provName) return;
      if (c.src === "budget") budget = c;
      else if (c.name && names.indexOf(c.name) < 0) names.push(c.name);
    });
    return {
      stored: stored, local: local, words: climateWords(stored), localWords: climateWords(local),
      names: names.slice(-4), budget: budget
    };
  }
  function cardModel(G) {
    ensure(G);
    ensureAll(G);
    var row = provRow(G);
    if (!row) return null;
    var ents = row.enterprises || [];
    var alive = ents.filter(function (en) { return en.status !== "bankrupt"; }).length;
    var led = row.ledger || {};
    var favors = ents.filter(function (en) { return en.favor && en.favor.until >= G.year; });
    var cv = climateView(G, row.name);
    var feed = (G.dyn.feed || []).filter(function (x) { return x.y >= G.year - 1; }).slice(0, 4);
    return {
      prov: row.name, alive: alive, founded: fin(led.founded, 0), closed: fin(led.closed, 0),
      tax: Math.round(fin(led.taxIncome, 0)), margin: fin(led.margin, 0),
      favors: favors.length, gifts: fin(G.dyn.gifts, 0), cash: Math.round(fin(G.dyn.cash, 0)),
      proj: projAwardView(G),
      climateWords: cv.words, localWords: cv.localWords, names: cv.names, feed: feed
    };
  }
  function selfTest(G) {
    var flags = [];
    try {
      ensure(G);
      if (!Array.isArray(G.entClimate)) flags.push("G.entClimate 没建起来");
      var row = provRow(G);
      if (row) {
        if (!row.enterprises.length) flags.push("本省没有企业池");
        var noOwner = row.enterprises.filter(function (en) {
          return en.status !== "bankrupt" && !(en.owner && en.owner.name);
        }).length;
        if (noOwner) flags.push(noOwner + " 家在营企业没有老板");
        var c = climateForRow(G, row);
        if (!c || typeof c.grow !== "number") flags.push("企业气候算不出来");
      }
      if (!root.EVENT_RUNS) flags.push("EVENT_RUNS 不在全局");
      else ["biz.take", "biz.decline", "biz.deal", "proj.bid", "proj.direct", "proj.ring", "proj.hold"].forEach(function (k) {
        if (typeof root.EVENT_RUNS[k] !== "function") flags.push("缺处理函数 " + k);
      });
      try { contractTick(G, null); } catch (e) { flags.push("工程发包年度结算抛错：" + e.message); }
      var pv = projAwardView(G);
      if (!pv || typeof pv.live !== "number") flags.push("工程发包视图算不出来");
      /* 真算一遍：同一注骰子，带气候的那家企业营收必须更高 */
      var list = (HX.economy && HX.economy.INDUSTRY) || [];
      if (list.length) {
        function proto() { return { id: "probe", name: "探针企业", industry: "manufacture", stage: "growing", age: 3, employees: 120, invest: 2000, revenue: 3000, profit: 120, tax: 0, debt: 400, risk: 30, status: "active" }; }
        var a = proto(), b = proto();
        HX.economy.tickEnterprise(a, list[0], rng("probe|a"), 1, blankClimate(), 2020);
        var warm = blankClimate(); warm.grow = 0.3;
        HX.economy.tickEnterprise(b, list[0], rng("probe|a"), 1, warm, 2020);
        if (!(b.revenue > a.revenue)) flags.push("气候没传进企业营收");
      }
    } catch (e) {
      flags.push("闭环自检抛错：" + (e && e.message));
    }
    return flags;
  }

  HX.dyn = {
    ensure: ensure, ensureAll: ensureAll, ownerFor: ownerFor,
    climateForRow: climateForRow, localClimate: localClimate, storedClimate: storedClimate,
    policyShift: policyShift, budgetShift: budgetShift,
    monthTick: monthTick, yearTick: yearTick,
    maybeGift: maybeGift, giftEvent: giftEvent, findEnt: findEnt,
    awardCandidates: awardCandidates, projAwardEvent: projAwardEvent, setContractor: setContractor,
    maybeAward: maybeAward, contractTick: contractTick, contractInfo: contractInfo,
    projAwardView: projAwardView, contractorLabel: contractorLabel,
    cardModel: cardModel, climateView: climateView, climateWords: climateWords,
    selfTest: selfTest,
    _blankClimate: blankClimate, _industryTax: industryTax, _giftValue: giftValue
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
