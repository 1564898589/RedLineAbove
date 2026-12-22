/* ============================================================
   HX.intlModel —— 列国内部模型：意识形态 / 政治制度 / 经济制度分建，
   兵役与军种体系，分层国家情报（V13 10 / 38 / 39 / 43 / 44）
   ------------------------------------------------------------
   三套制度各自独立取字段，互不代替：
   · 意识形态：谱系 + 具体流派（含原创思想流派），带自由/平等/秩序/传统四轴；
   · 政治制度：元首产生、议会、司法、军令、继承与权力集中度（政体名仍取 intl_data）；
   · 经济制度：协调方式、所有制结构、开放度、福利与关键行业。
   军事按人口、经济、军力指数与战争状态折出：兵役制度、现役/预备役/可动员、
   年度征集、八大军种、国防预算八科目，以及劳动力/企业/家庭/财政/教育五项影响读数。
   国家情报分五层（公开/外交/经济/军事/深层内部），按职位、机构与双边关系授予；
   每条情报带来源、时间、可信度、完整度、核验状态、事实/估计/推测与结论。
   挂载：window.HX.intlModel
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var S = HX.intlSim, D = HX.intlData, C = S.C, BY = S.BY;
  var M = HX.intlModel = HX.intlModel || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hs(s) { s = String(s); var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { var a = hs(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function wan(n) { n = Math.round(n); return n >= 10000 ? (n / 10000).toFixed(1) + " 万" : n + " 人"; }
  function yi(v) { v = Math.round(v); return v >= 10000 ? (v / 10000).toFixed(2) + " 万亿" : v + " 亿"; }

  /* ---------------- 政治制度模板（与政体名同源，不替玩家改写国名） ---------------- */
  var POL = {
    absmon: { n: "绝对君主制", pick: "世袭继承", leg: "御前咨询会议", legP: 18, jud: 22, cmd: "君主亲统军队", succ: "长子继承或君主指定", parties: "无独立政党", power: 90 },
    conmon: { n: "君主立宪制", pick: "世袭继承", leg: "民选议会", legP: 62, jud: 66, cmd: "文官内阁统军，君主为名义统帅", succ: "王位继承法", parties: "多党竞争", power: 38 },
    dualmon: { n: "二元君主制", pick: "世袭继承", leg: "君主与议会共治", legP: 40, jud: 42, cmd: "君主掌握军令，内阁管行政", succ: "王位继承法", parties: "受控政党", power: 68 },
    elecmon: { n: "选举君主制", pick: "贵族会议推选", leg: "贵族与部落代表会议", legP: 34, jud: 30, cmd: "可汗与部族首领共掌兵权", succ: "推选制，血缘与战功并重", parties: "部族派系", power: 72 },
    theo: { n: "神权君主制", pick: "宗教权威认定", leg: "教法会议", legP: 24, jud: 30, cmd: "宗教领袖为最高军事统帅", succ: "教廷认定继承人", parties: "禁止世俗政党", power: 86 },
    mil: { n: "军事统治体制", pick: "军方推举", leg: "军事委员会", legP: 12, jud: 18, cmd: "军方直接统军", succ: "军中资历与政变风险决定", parties: "政党活动受限", power: 92 },
    tribal: { n: "部族联邦制", pick: "部族首领推举", leg: "部族长老会议", legP: 30, jud: 28, cmd: "各部族武装联合", succ: "长老会议推举", parties: "部族与地域派系", power: 70 },
    council: { n: "委员会共和制", pick: "议事会轮值", leg: "城邦/群岛议事会", legP: 70, jud: 62, cmd: "议事会授权防务委员会", succ: "轮值主席，任期短", parties: "派系林立的议事团体", power: 30 },
    pres: { n: "总统共和制", pick: "全民直选", leg: "一院或两院制议会", legP: 55, jud: 60, cmd: "总统为武装力量统帅", succ: "定期选举，任期限制", parties: "两党或多党", power: 55 },
    semipres: { n: "半总统共和制", pick: "全民直选", leg: "民选议会", legP: 58, jud: 62, cmd: "总统与总理分享军令", succ: "定期选举，共治易生摩擦", parties: "多党联盟", power: 50 },
    parl: { n: "议会共和制", pick: "议会多数推举", leg: "议会为权力中心", legP: 78, jud: 70, cmd: "内阁对议会负责，文官统军", succ: "议会信任投票决定去留", parties: "多党联合", power: 32 },
    fedpres: { n: "联邦总统制", pick: "全民直选", leg: "联邦议会，州权保留", legP: 56, jud: 64, cmd: "联邦总统统军，各州有地方武装", succ: "定期选举，州权制衡", parties: "联邦与地方政党", power: 48 },
    fedparl: { n: "联邦议会制", pick: "议会多数推举", leg: "联邦议会", legP: 74, jud: 68, cmd: "联邦政府统军，州有治安权", succ: "议会信任投票", parties: "多党联合", power: 34 },
    socrep: { n: "社会主义共和制", pick: "最高代表机构选举", leg: "人民代表机构", legP: 66, jud: 58, cmd: "文官政府统军，执政党领导国防", succ: "代表机构按程序更替", parties: "执政党主导的协商体系", power: 62 },
    rep: { n: "共和制", pick: "选举或代表机构推举", leg: "代议机构", legP: 60, jud: 58, cmd: "文官政府统军", succ: "按宪法程序更替", parties: "多党或有限竞争", power: 46 }
  };

  function polityOf(co, r) {
    var s = co.system || "", k;
    if (/选王/.test(s)) k = "elecmon";
    else if (/神权/.test(s)) k = "theo";
    else if (/军事/.test(s)) k = "mil";
    else if (/君主立宪|议会君主/.test(s)) k = "conmon";
    else if (/二元/.test(s)) k = "dualmon";
    else if (/君主|公国|酋长国/.test(s)) k = "absmon";
    else if (/酋长会议|部族/.test(s)) k = "tribal";
    else if (/社会主义/.test(s)) k = "socrep";
    else if (/委员会|理事会|议事会|自治领/.test(s)) k = "council";
    else if (/半总统/.test(s)) k = "semipres";
    else if (/联邦/.test(s) && /总统/.test(s)) k = "fedpres";
    else if (/联邦/.test(s)) k = "fedparl";
    else if (/总统/.test(s)) k = "pres";
    else if (/议会|内阁/.test(s)) k = "parl";
    else k = "rep";
    var p = POL[k], j = Math.round((r() - 0.5) * 8);
    var power = clamp(p.power + j, 8, 96);
    return {
      k: k, n: p.n, sys: s, head: co.leadTitle, headPick: p.pick, leg: p.leg, legP: clamp(p.legP + j, 5, 95),
      jud: clamp(p.jud - j, 5, 95), cmd: p.cmd, succ: p.succ, parties: p.parties,
      power: power, checks: clamp(100 - power + Math.round((r() - 0.5) * 10), 4, 96), term: fin(co.term, 0)
    };
  }

  /* ---------------- 意识形态：谱系与具体流派 ---------------- */
  var IDE = {
    soc: { n: "社会主义", schools: ["民主社会主义", "市场社会主义", "宪政社会主义"], tags: [28, 86, 54, 38], d: "强调公共部门与社会再分配，容许市场在受约束的范围内运行。" },
    com: { n: "共产主义理想路线", schools: ["经典计划经济路线", "人民公社传统路线"], tags: [12, 95, 66, 44], d: "以生产资料公有和按劳分配为核心，对市场机制保持警惕。" },
    cap: { n: "资本主义", schools: ["保守自由主义", "企业家主义", "金融资本主义"], tags: [82, 30, 48, 42], d: "私有产权与利润动机优先，政府角色集中在产权保护与秩序维持。" },
    socdem: { n: "社会民主主义", schools: ["福利国家路线", "工会协商路线", "绿色社会民主"], tags: [64, 72, 58, 40], d: "在市场经济上叠加高福利与劳资协商，用税收与公共服务校正分配。" },
    statecap: { n: "国家资本主义", schools: ["战略产业主导路线", "国有财团路线", "发展型国家路线"], tags: [30, 46, 78, 48], d: "国家通过国有企业、产业政策与信贷配置深度介入市场。" },
    free: { n: "自由市场主义", schools: ["新自由主义", "小政府路线", "自由贸易主义"], tags: [92, 24, 40, 30], d: "主张低税、少管制、强产权，把资源配置尽量交给价格机制。" },
    mixed: { n: "混合经济", schools: ["社会市场经济", "务实调和路线", "产业协商主义"], tags: [55, 55, 60, 46], d: "公有与私有并存，政策随经济周期在效率与公平之间摆动。" },
    trad: { n: "传统主义", schools: ["王权传统主义", "部族共同体主义", "乡土秩序主义"], tags: [30, 48, 82, 88], d: "以血缘、部族与等级秩序为合法性来源，对剧烈变革保持戒心。" },
    theo: { n: "神权主义", schools: ["教法至上路线", "信仰共同体路线"], tags: [18, 58, 88, 92], d: "以宗教权威统摄法律与社会生活，世俗政治空间有限。" },
    mil: { n: "军事国家主义", schools: ["秩序优先路线", "动员型国家路线"], tags: [20, 40, 94, 60], d: "把国家安全与军队组织置于一切政策之上，社会动员能力强。" },
    orig: { n: "原创思想流派", schools: [], tags: [50, 55, 55, 55], d: "由本国历史与地理条件生发的地方思想，难以套进外来谱系。" }
  };
  var ORIG = [
    { n: "河谷共同体主义", d: "以灌溉协作与村社共耕为原型，主张水利、土地与公共工程由共同体共同持有。" },
    { n: "草原契约主义", d: "把部族间的牧场与通行权写成契约，以可汗仲裁而非官僚体系维持秩序。" },
    { n: "群岛共生主义", d: "岛际航路与渔场共有，强调小而散的共同体之间的互惠与轮值。" },
    { n: "绿洲平衡主义", d: "水权与商道是全部政治的中心，主张在部族、商团与教团之间保持均势。" },
    { n: "山海协同主义", d: "把山地资源与港口贸易绑成一体，以纵向产业链换取山区的公共服务。" },
    { n: "北原自治主义", d: "严酷气候下强调地方自治与实物储备，中央只保留外交与防务。" },
    { n: "稻作民本主义", d: "以稻作村社的稳定为治国尺度，重视粮食自给、户籍与基层互助。" },
    { n: "港湾实用主义", d: "不追求体系完整，按贸易与航运的实际需要拼接制度。" }
  ];

  function ideoOf(co, c, pol, r) {
    var s = co.system || "", pc = fin(c.gdp, 1) / Math.max(1, fin(c.pop, 1)), dev = pc > 13 ? 2 : (pc > 3.2 ? 1 : 0);
    var key;
    if (/社会主义/.test(s)) key = "soc";
    else if (/神权/.test(s)) key = "theo";
    else if (/军事/.test(s)) key = "mil";
    else if (/君主|酋长|汗|公国|部族|选王/.test(s)) key = "trad";
    else if (dev === 2 && /议会|总统|联邦|共和/.test(s)) key = pick(r, ["free", "socdem", "cap"]);
    else if (dev === 0) key = pick(r, ["trad", "statecap", "mixed"]);
    else key = pick(r, ["socdem", "mixed", "statecap"]);
    if (r() < 0.08) key = "com";
    var base = IDE[key], school, od = "";
    if (r() < 0.12) {
      var o = pick(r, ORIG); school = o.n; od = o.d; base = IDE.orig;
    } else school = pick(r, base.schools);
    var tags = base.tags.map(function (v) { return clamp(Math.round(v + (r() - 0.5) * 14), 5, 95); });
    return {
      k: key, fam: IDE[key].n, n: school, school: school, desc: od || IDE[key].d,
      tags: { free: tags[0], eq: tags[1], order: tags[2], trad: tags[3] }
    };
  }

  /* ---------------- 经济制度：协调方式 / 所有制 / 开放度 ---------------- */
  function econOf(co, c, ide, pol, r) {
    var pc = fin(c.gdp, 1) / Math.max(1, fin(c.pop, 1)), dev = pc > 13 ? 2 : (pc > 3.2 ? 1 : 0);
    var kind, st;
    if ((ide.k === "soc" || ide.k === "com") && /社会主义/.test(co.system || "")) kind = dev >= 1 ? "指导性计划经济" : "计划经济";
    else if (ide.k === "statecap") kind = "国家资本主义经济";
    else if (ide.k === "free") kind = "自由市场经济";
    else if (ide.k === "socdem") kind = "社会市场经济";
    else if (ide.k === "trad" || ide.k === "theo") kind = fin(co.res, 0) > 0.1 ? "资源租利经济" : "传统混合经济";
    else if (co.tier === "city" || co.geo === "island") kind = "小型开放经济";
    else kind = "混合经济";
    var STATE = { "计划经济": 64, "指导性计划经济": 50, "国家资本主义经济": 44, "自由市场经济": 8, "社会市场经济": 22, "资源租利经济": 52, "传统混合经济": 30, "小型开放经济": 12, "混合经济": 28 };
    st = clamp(Math.round(STATE[kind] + (r() - 0.5) * 12), 5, 72);
    var open = kind === "自由市场经济" ? 78 : (kind === "小型开放经济" ? 88 : (kind === "计划经济" ? 18 : (kind === "指导性计划经济" ? 32 : 50 + Math.round(r() * 18))));
    open = clamp(open + Math.round((r() - 0.5) * 10), 10, 95);
    var foreign = Math.round(clamp((open - 20) * 0.22 + r() * 8, 2, 34));
    var coll = clamp(Math.round(6 + (kind === "混合经济" || kind === "社会市场经济" ? 8 : 3) + r() * 8), 2, 24);
    if (st + foreign + coll > 92) st = Math.max(5, 92 - foreign - coll);
    var priv = 100 - st - foreign - coll;
    var plan = kind === "计划经济" ? 88 : (kind === "指导性计划经济" ? 62 : (kind === "国家资本主义经济" ? 42 : (kind === "资源租利经济" ? 38 : (kind === "传统混合经济" ? 26 : 14 + Math.round(r() * 12)))));
    var welfare = clamp(Math.round((ide.k === "socdem" ? 72 : ide.k === "soc" ? 62 : ide.k === "free" ? 22 : 40) + (1 - dev) * 8 + (r() - 0.5) * 10), 8, 90);
    var keys = String(co.industry || "").split(" · ").slice(0, 2);
    var ctrl = [];
    if (st >= 38) ctrl.push("能源");
    if (st >= 44 || /银行|金融/.test(co.industry || "")) ctrl.push("金融");
    if (st >= 30) ctrl.push(dev === 2 ? "通信与基础设施" : "土地与矿产");
    if (st >= 48) ctrl.push("军工");
    return {
      kind: kind, plan: clamp(plan, 5, 92), open: open, welfare: welfare,
      own: { state: st, private: priv, collective: coll, foreign: foreign },
      key: keys.join("、") || "农业与轻工业", ctrl: ctrl.slice(0, 3).join("、") || "无显著国有垄断",
      tariff: Math.round(clamp(28 - open * 0.24, 2, 28)), fin: plan >= 60 ? "政策性银行主导" : (dev === 2 ? "资本市场主导" : "银行信贷主导")
    };
  }

  /* ---------------- 兵役 / 军种 / 预算 ---------------- */
  function milOf(co, c, ide, pol, war) {
    var popN = Math.max(1, fin(c.pop, 100)) * 10000;
    var cons;
    if (pol.k === "mil" || pol.k === "absmon" || pol.k === "theo" || ide.k === "trad") cons = "义务兵役制";
    else if (ide.k === "free" || ide.k === "socdem" || co.tier === "city") cons = "志愿兵役制";
    else cons = "混合兵役制";
    var r = rng("mil|" + co.id + "|" + (war ? "w" : "p"));
    var activeRate = 0.0032 + fin(c.mil, 40) / 100 * 0.011 + (war ? 0.0038 : 0) + (cons === "义务兵役制" ? 0.0014 : 0);
    var active = Math.round(popN * activeRate);
    var reserve = Math.round(active * (1.6 + r() * 1.1 + (cons === "义务兵役制" ? 0.8 : 0)));
    var eligible = Math.round(popN * 0.105);
    var mobCap = Math.min(Math.round(popN * 0.05), Math.round(reserve * 1.3 + (cons === "义务兵役制" ? popN * 0.012 : popN * 0.006)));
    var conscripts = Math.round(active * (cons === "志愿兵役制" ? 0.10 : (cons === "义务兵役制" ? 0.42 : 0.26)) * (war ? 1.7 : 1));
    var laborF = popN * 0.52, called = war ? Math.round(mobCap * 0.32) : 0;
    var budgetPct = clamp(0.9 + fin(c.mil, 40) / 45 + (war ? 2.2 : 0) + (cons === "义务兵役制" ? 0.35 : 0), 0.7, 9.5);
    var budget = fin(c.gdp, 1) * budgetPct / 100;

    var w = [
      ["陆军", 1.0], ["海军", co.geo === "island" ? 0.22 : (co.geo === "coastal" ? 0.15 : 0.03)],
      ["空军", 0.17], ["防空力量", 0.07], ["战略支援", 0.025 + fin(c.tech, 50) * 0.0005],
      ["后勤保障", 0.12], ["军事科研", 0.02 + fin(c.tech, 50) * 0.0004], ["国防动员", 0.04]
    ];
    var sum = 0; w.forEach(function (x) { sum += x[1]; });
    var branches = w.map(function (x, i) {
      var share = x[1] / sum;
      var eq = clamp(Math.round(fin(c.tech, 50) * 0.5 + fin(c.mil, 40) * 0.32 + (hs(co.id + x[0]) % 15) - 7 - (x[0] === "海军" && co.geo === "inland" ? 18 : 0)), 8, 98);
      return { n: x[0], share: share, ppl: Math.round(active * share), eq: eq, role: ["地面作战与边防", "远海防卫与航线安全", "制空与空中打击", "要地防空与预警", "航天、网络与电子对抗", "运输、补给与维修", "装备研发与试验", "预备役训练与征召"][i] };
    });

    var cats = [["人员维持", 0.30 + (cons === "义务兵役制" ? 0.04 : 0)], ["训练", 0.09], ["装备采购", 0.19], ["装备维护", 0.10], ["军事科研", 0.07 + (fin(c.tech, 50) > 70 ? 0.03 : 0)], ["基础设施", 0.05], ["后勤保障", 0.12], ["退役保障", 0.08]];
    var cs = 0; cats.forEach(function (x) { cs += x[1]; });
    var budgetCats = cats.map(function (x) { return { n: x[0], pct: Math.round(x[1] / cs * 100), amt: budget * x[1] / cs }; });
    var corr = 0; budgetCats.forEach(function (x) { corr += x.pct; }); budgetCats[0].pct += 100 - corr;

    var laborShare = active / laborF * 100;
    var laborNow = (active + called) / laborF * 100;
    var households = active / (popN / 3.4) * 100;
    var cohort = conscripts / (popN * 0.012) * 100;
    var weakest = branches.slice().sort(function (a, b) { return a.eq - b.eq; })[0];
    var strongest = branches.slice().sort(function (a, b) { return b.eq - a.eq; })[0];
    return {
      cons: cons, active: active, reserve: reserve, eligible: eligible, mob: mobCap, called: called, conscripts: conscripts,
      labor: laborShare, laborNow: laborNow, mobShare: mobCap / laborF * 100, households: households, cohort: cohort,
      budgetPct: budgetPct, budget: budget, branches: branches, budgetCats: budgetCats,
      weakest: weakest, strongest: strongest, training: clamp(Math.round(40 + fin(c.mil, 40) * 0.35 + (war ? 8 : 0)), 10, 98),
      morale: clamp(Math.round(45 + fin(c.stability, 50) * 0.35 - (war ? 12 : 0)), 10, 98),
      logistics: clamp(Math.round(35 + fin(c.gdp, 1) / 12000 + (co.geo === "inland" ? -6 : 4)), 10, 95)
    };
  }

  function model(I, id) {
    var co = BY[id], c = I && I.c && I.c[id];
    if (!co || !c) return null;
    var r = rng("model|" + id + "|" + fin(root.G && root.G.seed, 0));
    var war = !!(c.war && c.war.status === "ongoing");
    var pol = polityOf(co, r);
    var ide = ideoOf(co, c, pol, r);
    var eco = econOf(co, c, ide, pol, r);
    var mil = milOf(co, c, ide, pol, war);
    return { id: id, ide: ide, pol: pol, eco: eco, mil: mil, war: war };
  }

  /* 行政名录按现有国家账本逐级分摊，静态层级由架空国家设定决定。 */
  var ADMIN_LEVELS = ["国家", "省级区", "市", "县区", "乡镇"];
  var ADMIN_LEADS = ["", "行政长官", "市政负责人", "县区负责人", "乡镇负责人"];
  var ADMIN_STEMS = ["青垣", "映石", "岚谷", "枫汀", "晴原", "澄湾", "溪屏", "百泉"];
  var ADMIN_SECTORS = ["辖区中部", "辖区北部", "辖区东部", "辖区南部", "辖区西部", "辖区西北部", "辖区东南部"];

  function adminChildren(co, parent) {
    var depth = parent.depth + 1;
    if (depth === ADMIN_LEVELS.length) return [];
    var r = rng("admin|" + parent.id);
    var provinces = { super: 7, great: 5, mid: 4, small: 3, city: 1 };
    var count = depth === 1 ? (provinces[co.tier] || 2) : 2 + Math.floor(r() * 2);
    var shift = Math.floor(r() * ADMIN_STEMS.length), weight = [], total = 0;
    for (var i = 0; i < count; i++) {
      weight[i] = 1 + r() + (i === 0 && parent.capital ? 0.6 : 0);
      total += weight[i];
    }
    var pool = D.NAME_POOLS[co.pool] || D.NAME_POOLS.zh;
    var industries = String(co.industry || "居民服务").split(/\s*·\s*/);
    var suffixes = ["", co.tier === "city" ? "直辖区" : (co.geo === "island" ? "辖区" : "省"), "市", "县区", "乡镇"];
    var used = 0, cumulative = 0;
    return weight.map(function (w, index) {
      cumulative += w;
      // 累计舍入能把余数留在兄弟单位之间，避免层层损失账面总量。
      var share = index === count - 1 ? 1 : cumulative / total;
      function split(value) { return Math.round(value * share) - Math.round(value * used); }
      var pop = split(parent.pop), gdp = split(parent.gdp), revenue = split(parent.revenue);
      used = share;
      var capital = parent.capital && index === 0;
      var stem = ADMIN_STEMS[(shift + index) % ADMIN_STEMS.length];
      var path = (parent.path ? parent.path + "." : "") + (index + 1);
      return {
        id: co.id + ":" + path, parentId: parent.id, path: path, depth: depth, level: ADMIN_LEVELS[depth],
        name: capital && depth === 2 ? co.capital : (depth === 1 ? co.short : "") + stem + suffixes[depth],
        location: parent.name + " · " + ADMIN_SECTORS[index],
        capital: capital, pop: pop, gdp: gdp, revenue: revenue, industry: industries[Math.floor(r() * industries.length)],
        official: pick(r, pool), role: ADMIN_LEADS[depth],
        buildings: depth <= 2 ? ["行政服务中心", capital ? "政务档案馆" : "货运集散站"] : ["综合服务站", "便民市场"],
        facilities: depth <= 2 ? ["公立医院", "公共图书馆"] : ["卫生服务点", "社区阅览室"]
      };
    });
  }

  function administration(I, id, path) {
    var co = BY[id], c = I && I.c && I.c[id];
    if (!co || !c || typeof path !== "string" || (path && !/^[1-7](\.[1-7]){0,3}$/.test(path))) return null;
    // 人口以人计，GDP 和财政收入以万元计，展示到页面时再换算。
    var gdp = Math.max(0, Math.round(fin(c.gdp, 0) * 10000));
    var unit = {
      id: id, parentId: null, path: "", name: co.name, depth: 0, level: ADMIN_LEVELS[0], location: co.capital, capital: true,
      pop: Math.max(0, Math.round(fin(c.pop, 0) * 10000)), gdp: gdp,
      revenue: Math.round(gdp * ({ city: 0.15, small: 0.18, mid: 0.21 }[co.tier] || 0.22)),
      industry: co.industry, official: c.lead || co.leader, role: co.leadTitle,
      buildings: ["中央政务厅"], facilities: ["国家档案馆"]
    };
    var trail = [unit], children = adminChildren(co, unit), steps = path ? path.split(".") : [];
    for (var i = 0; i < steps.length; i++) {
      unit = children[Number(steps[i]) - 1];
      if (!unit) return null;
      trail.push(unit);
      children = adminChildren(co, unit);
    }
    return { unit: unit, children: children, trail: trail };
  }

  /* ---------------- 情报：分层、授权与条目 ---------------- */
  var LAYERS = [
    { k: "pub", n: "公开资料", lvl: 1, d: "年鉴、公报与公开报道，人人可查。" },
    { k: "dip", n: "外交情报", lvl: 2, d: "驻外使馆与双边渠道，含对方未公开的谈判取向。" },
    { k: "eco", n: "经济情报", lvl: 3, d: "商务参赞、统计口径与金融数据交叉，含财政与债务实况。" },
    { k: "mil", n: "军事情报", lvl: 4, d: "武官处、卫星与信号侦察，含兵力、军种与动员。" },
    { k: "deep", n: "深层内部情报", lvl: 5, d: "内部线人与密电，含派系、继承与真实意图，可信度最低。" }
  ];
  function layerMeta(k) { for (var i = 0; i < LAYERS.length; i++) if (LAYERS[i].k === k) return LAYERS[i]; return LAYERS[0]; }
  function access(G, I, id, k) {
    var c = I.c[id], co = BY[id], lv = 1, dept = "", track = "";
    try { lv = (HX.intl && HX.intl._lvl) ? HX.intl._lvl(G) : 1; } catch (e) { }
    try { dept = root.curDeptKey ? root.curDeptKey() : ""; } catch (e2) { }
    try { track = root.curTrackKey ? root.curTrackKey() : ""; } catch (e3) { }
    if (!c) return { ok: false, why: "国家未建档" };
    if (k === "pub") return { ok: true, why: "" };
    var econDept = dept === "mof" || dept === "mofcom" || dept === "drc" || dept === "miit";
    var rel = fin(c.rel, 0), tr = c.treaties || {}, ally = rel >= 82;
    if (k === "dip") {
      if (lv >= 2) return { ok: true, why: "" };
      if (rel >= 45) return { ok: true, why: "双边关系达 45，使馆渠道开放" };
      if (dept === "mofcom" && rel >= 35) return { ok: true, why: "商务部驻外经商机构可代为接触" };
      return { ok: false, why: "需地市级以上职权，或双边关系 ≥45；商务部任职可将门槛降至 35" };
    }
    if (k === "eco") {
      if (lv >= 3) return { ok: true, why: "" };
      if (lv >= 2 && (rel >= 40 || tr.trade || tr.invest)) return { ok: true, why: "已有经贸协定或关系 ≥40，可调阅商务口径" };
      if (econDept) return { ok: true, why: "所在部门（财经/商务/发改/工信）可直接调阅" };
      if (track === "fiscal") return { ok: true, why: "财经发展线任职，可走财政口径" };
      return { ok: false, why: "需省级以上职权，或关系 ≥40 / 已签经贸协定；财政部、商务部、发改委、工信部任职可直接调阅" };
    }
    if (k === "mil") {
      if (lv >= 4) return { ok: true, why: "" };
      if (lv >= 3 && (fin(c.war && c.war.status === "ongoing" ? 1 : 0) || rel >= 60)) return { ok: true, why: "战时需要或关系 ≥60，武官处可提供研判" };
      return { ok: false, why: "需部委级以上职权，或（省级且关系 ≥60 / 处于战争状态）" };
    }
    if (k === "deep") {
      if (lv >= 5 && (rel >= 60 || ally)) return { ok: true, why: "" };
      if (lv >= 4 && rel >= 75) return { ok: true, why: "关系 ≥75，线人网络可及" };
      return { ok: false, why: "需国家级职权且关系 ≥60（或盟友）；部委级需关系 ≥75" };
    }
    return { ok: false, why: "未知层级" };
  }

  function mk(t, body, src, date, conf, comp, cls, concl) { return { t: t, body: body, src: src, date: date, conf: Math.round(clamp(conf, 5, 97)), comp: Math.round(clamp(comp, 5, 98)), cls: cls, concl: concl, ver: "" }; }

  function items(G, I, id, k, m) {
    var c = I.c[id], co = BY[id], year = fin(G && G.year, 1), rel = fin(c.rel, 0);
    var r = rng("intel|" + id + "|" + k + "|" + year);
    var j = function (n) { return Math.round((r() - 0.5) * n); };
    var out = [];
    if (k === "pub") {
      out.push(mk("国家基本档案", co.capital + "为首都，人口约 " + (fin(c.pop, 0) / 10000).toFixed(1) + " 亿。政治制度为" + m.pol.n + "（" + co.system + "），主流意识形态为" + m.ide.n + "，经济制度为" + m.eco.kind + "。", "公开年鉴与政府公报", year, 95 + j(4), 92, "事实", "制度与体量口径稳定，可作为研判基线。"));
      out.push(mk("公开经济读数", "经济总量约 " + yi(fin(c.gdp, 0)) + "，人均产出 " + (fin(c.gdp, 1) / Math.max(1, fin(c.pop, 1))).toFixed(2) + " 万元；本年增速 " + fin(c.g, 0).toFixed(1) + "%，通胀 " + fin(c.infl, 0).toFixed(1) + "%。主要产业：" + co.industry + "。", "统计公报与公开年报", year, 90 + j(5), 84, "事实", "公开口径与周边国家大体可比，适合做趋势判断。"));
      out.push(mk("公开军力与兵役制度", "公开军力指数 " + Math.round(fin(c.mil, 0)) + "/100；兵役制度为" + m.mil.cons + "；国防预算约占 GDP " + m.mil.budgetPct.toFixed(1) + "%。现役规模只作区间披露。", "国防白皮书摘要与公开报道", year, 82 + j(6), 68, "估计", "公开军力偏保守，实际可用兵力需军事情报核实。"));
    } else if (k === "dip") {
      var ps = S.pairList(I, id).slice(0, 2), ptxt = ps.map(function (p) { return p.name + "（关系 " + (p.rel > 0 ? "+" : "") + p.rel + (p.ally ? "，盟友" : "") + (p.war ? "，交战" : "") + "）"; }).join("；");
      out.push(mk("与主要国家的关系", "近期往来最密的是 " + ptxt + "。对方外交重心仍围绕" + co.interest + "。", "驻" + co.capital + "使馆政务参赞", year, 78 + j(8) + Math.round((rel - 50) * 0.12), 70, "估计", "关系面基本清楚，但私下承诺无法从公开渠道确认。"));
      var tr = c.treaties || {}, trs = [];
      if (tr.trade) trs.push("贸易"); if (tr.invest) trs.push("投资"); if (tr.tech) trs.push("科技"); if (tr.energy) trs.push("能源");
      out.push(mk("协定与制裁动向", "与本国已签 " + (trs.join("、") || "无") + " 协定；本国制裁：" + (c.sanction ? "在施" : "无") + "；对方制裁本国：" + (c.sanctionBy ? "在施" : "无") + "。", "外交部双边司与使馆电报", year, 76 + j(8), 74, "事实", "书面协定可核；对方内部批准节奏仍是估计。"));
      out.push(mk("外交取向判断", "对方当前对外姿态为「" + co.stance + "」，军事集团归属：" + (c.bloc ? (c.bloc === "oya" ? "环洋同盟" : "铁枢条约组织") : "不结盟") + "。", "使馆综合研判", year, 62 + j(10), 58, "推测", "取向判断随领导人更替会变，建议每年复核。"));
    } else if (k === "eco") {
      out.push(mk("经济实况", "上年经济总量约 " + yi(fin(c.gdp, 0) / (1 + fin(c.g, 0) / 100)) + "，增速 " + fin(c.g, 0).toFixed(1) + "%，通胀 " + fin(c.infl, 0).toFixed(1) + "%，政府债务率 " + Math.round(fin(c.debt, 0)) + "%。", "商务参赞与统计口径交叉", Math.max(1, year - 1), 72 + j(8), 76, "估计", fin(c.debt, 0) > 100 ? "债务率偏高，财政腾挪空间有限。" : "宏观数据大体可信，季度波动仍可能被平滑。"));
      out.push(mk("对东澜的经贸依存", "主要出口类别为" + ({ energy: "能源", agri: "农产品", manu: "制成品", tech: "技术产品", svc: "服务" }[co.exp] || "综合商品") + "；与本国" + (c.treaties.trade ? "已签贸易协定" : "尚无贸易协定") + "。关税平均水平约 " + m.eco.tariff + "%。", "海关与商务部门数据", Math.max(1, year - 1), 70 + j(8), 66, "估计", "依存度越高，制裁与航线中断的传导越快。"));
      out.push(mk("财政与外部风险", "所有制结构：国有 " + m.eco.own.state + "%、民营 " + m.eco.own.private + "%、集体 " + m.eco.own.collective + "%、外资 " + m.eco.own.foreign + "%。金融体系为" + m.eco.fin + "。", "财政部与央行口径", Math.max(1, year - 1), 64 + j(10), 62, "估计", "若遇外部融资收紧，国有部门将先于民营部门获得信贷。"));
    } else if (k === "mil") {
      out.push(mk("兵力与动员", "现役约 " + wan(m.mil.active) + "，预备役约 " + wan(m.mil.reserve) + "，可动员上限约 " + wan(m.mil.mob) + "；年度征集约 " + wan(m.mil.conscripts) + "（" + m.mil.cons + "）。", "武官处与卫星侦察", year, 64 + j(8), 72, "估计", m.war ? "已进入战时动员，实际征召可能高于公开估计。" : "平时动员体系完整度一般，战时扩编需要数月。"));
      out.push(mk("军种结构与短板", "最强为" + m.mil.strongest.n + "（装备 " + m.mil.strongest.eq + "），最弱为" + m.mil.weakest.n + "（装备 " + m.mil.weakest.eq + "）；训练 " + m.mil.training + "，士气 " + m.mil.morale + "，后勤 " + m.mil.logistics + "。", "技术侦察与军贸渠道", year, 58 + j(10), 60, "估计", "短板集中在" + m.mil.weakest.n + "，战时或被对手针对。"));
      out.push(mk("国防预算分配", "国防预算约 " + yi(m.mil.budget) + "（占 GDP " + m.mil.budgetPct.toFixed(1) + "%）；人员 " + m.mil.budgetCats[0].pct + "%、装备采购 " + m.mil.budgetCats[2].pct + "%、科研 " + m.mil.budgetCats[4].pct + "%、后勤 " + m.mil.budgetCats[6].pct + "%。", "预算文件与军工订单推断", year, 60 + j(10), 56, "估计", "人员开支占比高则装备更新慢，反之则兵员稳定性存疑。"));
    } else {
      var fac = pick(r, ["务实派", "强硬派", "改革派", "保守派", "地方派", "技术官僚", "元老集团", "少壮军官"]);
      var risk = clamp(18 + (100 - fin(c.stability, 50)) * 0.45 + (m.pol.power > 70 ? 8 : 0) + j(12), 5, 92);
      out.push(mk("领导层权力平衡", "现任" + c.lead + "倚重" + fac + "；权力集中度 " + m.pol.power + "/100，制衡度 " + m.pol.checks + "/100。", "内部线人与密电", year, 40 + j(10), 48, "推测", "派系判断来自间接信源，重大人事变动前可能出现误判。"));
      out.push(mk("继承与政争风险", "继承规则为「" + m.pol.succ + "」；未来三年权力交接风险指数约 " + Math.round(risk) + "/100。", "使馆政治处与流亡人士", year, 38 + j(8), 40, "推测", risk >= 55 ? "交接风险偏高，政策连续性可能中断。" : "交接风险可控，但地方派系仍可能借机要价。"));
      out.push(mk("对外真实意图", "对方核心利益为「" + co.interest + "」；密电显示其近期在" + (co.geo === "coastal" ? "海上通道" : "边境通道") + "问题上态度强硬。", "密电与线人", year, 36 + j(8), 34, "推测", "意图判断无法独立核实，需结合军事情报与外交动态交叉验证。"));
    }
    var base = { pub: 95, dip: 78, eco: 72, mil: 62, deep: 42 }[k] || 50;
    out.forEach(function (x, i) {
      x.idx = i; x.layer = k;
      x.conf = Math.round(clamp(x.conf + (rel - 50) * 0.08, 10, 97));
      var key = id + ":" + k + ":" + i, st = I.intel && I.intel[key];
      if (st && st.y === year) { x.conf = st.conf; x.ver = st.ver || "已核实"; x.comp = clamp(x.comp + 6, 5, 98); }
      x.stale = (year - x.date) >= 1;
    });
    return out;
  }

  function ensureIntel(I) { if (!I.intel || typeof I.intel !== "object") I.intel = {}; return I.intel; }

  function report(G, I, id) {
    var m = model(I, id); if (!m) return null;
    ensureIntel(I);
    return {
      m: m,
      layers: LAYERS.map(function (L) {
        var ac = access(G, I, id, L.k);
        return { meta: L, ok: ac.ok, why: ac.why, items: ac.ok ? items(G, I, id, L.k, m) : [] };
      })
    };
  }

  function verify(id, k, idx) {
    var G = root.G; if (!G) return { ok: false, msg: "尚未开局" };
    var I = S.ensure(G), co = BY[id]; if (!co || !I.c[id]) return { ok: false, msg: "国家未建档" };
    var ac = access(G, I, id, k); if (!ac.ok) return { ok: false, msg: ac.why };
    if (k === "pub") return { ok: false, msg: "公开资料无需再核" };
    var year = fin(G.year, 1), key = id + ":" + k + ":" + idx, st = ensureIntel(I)[key];
    if (st && st.y === year) return { ok: false, msg: "本年度已核实过这一条" };
    if (fin(G.energy, 0) < 2) return { ok: false, msg: "精力不足：核实情报需 2 精力" };
    var rep = report(G, I, id), ly = null;
    for (var i = 0; i < rep.layers.length; i++) if (rep.layers[i].meta.k === k) ly = rep.layers[i];
    var it = ly && ly.items[idx]; if (!it) return { ok: false, msg: "未找到该条情报" };
    G.energy = clamp(fin(G.energy, 0) - 2, 0, 100);
    var conf = Math.min(96, it.conf + 12 + (hs(key + "|" + year) % 9));
    I.intel[key] = { y: year, conf: conf, ver: "已核实" };
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.log === "function") root.log("核实了一条关于" + co.name + "的" + layerMeta(k).n + "（耗 2 精力）", "up"); } catch (e2) { }
    try { if (typeof root.render === "function") root.render(); } catch (e3) { }
    return { ok: true, msg: "已核实：可信度升至 " + conf + "%（耗 2 精力）" };
  }

  /* ---------------- 界面 ---------------- */
  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-intlm-css")) return;
    var st = document.createElement("style");
    st.id = "hx-intlm-css";
    st.textContent = [
      ".itlm-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
      ".itlm-cell{border:1px solid #E7DED0;border-radius:8px;padding:8px 9px;background:#FFFDF8;min-width:0}",
      ".itlm-cell span{display:block;font-size:11px;color:#8A8175;letter-spacing:.04em}",
      ".itlm-cell b{display:block;font-size:14px;color:#2E2A24;margin-top:2px;line-height:1.35}",
      ".itlm-cell em{display:block;font-size:11px;color:#6F675C;font-style:normal;margin-top:3px;line-height:1.5}",
      ".itlm-bars{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:11px;color:#6F675C}",
      ".itlm-bars i{display:inline-block;height:5px;border-radius:3px;background:#8C3A2B;vertical-align:middle;margin:0 4px 0 2px}",
      ".itlm-bars .mut{background:#D8CDBB}",
      ".itlm-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:6px}",
      ".itlm-kv{border:1px solid #EFE6D8;border-radius:6px;padding:5px 7px;font-size:12px;line-height:1.55;color:#3B352D;background:#FFFCF6}",
      ".itlm-kv span{color:#8A8175;font-size:11px;display:block}",
      ".itlm-br{display:grid;grid-template-columns:68px 1fr 86px;gap:6px;align-items:center;font-size:12px;color:#3B352D;padding:2px 0}",
      ".itlm-br i{display:block;height:6px;border-radius:3px;background:#D8CDBB;position:relative;overflow:hidden}",
      ".itlm-br i b{position:absolute;left:0;top:0;bottom:0;background:#8C3A2B;border-radius:3px}",
      ".itlm-br u{text-decoration:none;color:#6F675C;font-size:11px;text-align:right}",
      ".itlm-fx{font-size:12px;line-height:1.7;color:#3B352D;margin-top:5px}",
      ".itlm-fx b{color:#2E2A24}",
      ".itlm-det{border-top:1px dashed #E7DED0;padding:5px 0 3px}",
      ".itlm-sum{cursor:pointer;font-weight:700;font-size:13px;color:#2E2A24;display:flex;gap:7px;align-items:center;flex-wrap:wrap;list-style:none}",
      ".itlm-sum::-webkit-details-marker{display:none}",
      ".itlm-sum:before{content:'▸';color:#8C3A2B;font-size:11px;transition:transform .15s}",
      ".itlm-det[open] .itlm-sum:before{transform:rotate(90deg)}",
      ".itlm-sum .st{font-weight:400;font-size:11px;color:#8A8175;margin-left:auto}",
      ".itlm-item{padding:6px 0 5px;border-bottom:1px solid #F1EADF}",
      ".itlm-item:last-child{border-bottom:0}",
      ".itlm-item h5{margin:0 0 2px;font-size:12.5px;color:#2E2A24}",
      ".itlm-item p{margin:0;font-size:12px;line-height:1.62;color:#4A443B}",
      ".itlm-meta{font-size:11px;color:#8A8175;line-height:1.6;margin-top:2px}",
      ".itlm-meta b{color:#6F675C;font-weight:600}",
      ".itlm-concl{font-size:11.5px;color:#6F675C;line-height:1.6;margin-top:2px}",
      ".itlm-tag{display:inline-block;border:1px solid #D8CDBB;border-radius:4px;padding:0 4px;font-size:10.5px;color:#6F675C;margin-right:4px}",
      ".itlm-tag.est{border-color:#C9A96A;color:#8A6A2B}",
      ".itlm-tag.spec{border-color:#B9846A;color:#8C3A2B}",
      ".itlm-tag.v{border-color:#7E9B72;color:#4E6B43}",
      ".itlm-tag.stale{border-color:#B03A2E;color:#B03A2E}",
      ".itlm-vbtn{border:1px solid #D8CDBB;background:#FFFDF8;color:#6F675C;border-radius:5px;padding:1px 7px;font-size:11px;cursor:pointer;margin-left:6px}",
      ".itlm-vbtn:hover{border-color:#8C3A2B;color:#8C3A2B}",
      ".itlm-vbtn[disabled]{opacity:.45;cursor:not-allowed}",
      ".itlm-lock{font-size:12px;color:#8A8175;line-height:1.65;padding:3px 0}",
      "@media(max-width:640px){.itlm-grid{grid-template-columns:1fr 1fr}.itlm-3{grid-template-columns:1fr}}","@media(max-width:480px){.itlm-grid{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(st);
  }

  function panelHtml(G, I, id) {
    var rep = report(G, I, id); if (!rep) return "";
    injectCss();
    var m = rep.m, co = BY[id], c = I.c[id], mil = m.mil;
    var tagHtml = function (lbl, v, cls) { return '<span class="itlm-tag ' + (cls || "") + '">' + esc(lbl) + (v ? " " + v : "") + "</span>"; };
    var own = m.eco.own, bars = '<div class="itlm-bars"><span>国有</span><i style="width:' + own.state + 'px"></i><span>民营</span><i class="mut" style="width:' + Math.round(own.private * 0.6) + 'px"></i><span>外资</span><i class="mut" style="width:' + own.foreign + 'px"></i></div>';
    var inst = '<div class="itlm-3">'
      + '<div class="itlm-kv"><span>元首产生</span>' + esc(m.pol.headPick) + '</div>'
      + '<div class="itlm-kv"><span>议会 / 代表机构</span>' + esc(m.pol.leg) + '（权重 ' + m.pol.legP + '）</div>'
      + '<div class="itlm-kv"><span>司法独立</span>' + m.pol.jud + ' / 100</div>'
      + '<div class="itlm-kv"><span>军令</span>' + esc(m.pol.cmd) + '</div>'
      + '<div class="itlm-kv"><span>继承 / 更替</span>' + esc(m.pol.succ) + '</div>'
      + '<div class="itlm-kv"><span>政党格局</span>' + esc(m.pol.parties) + '</div></div>';
    var brHtml = mil.branches.map(function (b) { return '<div class="itlm-br"><span>' + esc(b.n) + '</span><i><b style="width:' + b.eq + '%"></b></i><u>' + wan(b.ppl) + ' · 装 ' + b.eq + '</u></div>'; }).join("");
    var catHtml = mil.budgetCats.map(function (x) { return '<span class="itlm-tag">' + esc(x.n) + " " + x.pct + "%</span>"; }).join("");
    var fx = '<div class="itlm-fx">'
      + '<div><b>劳动力</b>：现役占劳动力 ' + mil.labor.toFixed(1) + '%' + (m.war ? '，战时动员后达 ' + mil.laborNow.toFixed(1) + '%' : '，可动员上限 ' + mil.mobShare.toFixed(1) + '%') + '。</div>'
      + '<div><b>企业</b>：年度征集约 ' + wan(mil.conscripts) + '，其中六成处于在职年龄，企业需补位。</div>'
      + '<div><b>家庭</b>：每 100 户约 ' + mil.households.toFixed(1) + ' 户有成员在役；退役保障占军费 ' + mil.budgetCats[7].pct + '%。</div>'
      + '<div><b>财政</b>：国防预算约占 GDP ' + mil.budgetPct.toFixed(1) + '%，合 ' + yi(mil.budget) + '；人员维持 ' + mil.budgetCats[0].pct + '%。</div>'
      + '<div><b>教育</b>：年度征集约占同龄段 ' + mil.cohort.toFixed(1) + '%，在学可缓征。</div></div>';
    var layHtml = rep.layers.map(function (ly, li) {
      var openAttr = (ly.meta.k === "pub" || ly.ok) && li === 0 ? " open" : "";
      var head = '<summary class="itlm-sum">' + esc(ly.meta.n) + (ly.ok ? '<span class="st">' + ly.items.length + ' 条 · 可查</span>' : '<span class="st">受限 · ' + esc(ly.why) + '</span>') + '</summary>';
      var body = ly.ok ? ly.items.map(function (x) {
        var cls = x.cls === "事实" ? "" : (x.cls === "估计" ? "est" : "spec");
        var vbtn = x.ver ? '<span class="itlm-tag v">已核实</span>' : (ly.meta.k === "pub" ? "" : '<button class="itlm-vbtn" onclick="HX.intlModel.verify(\'' + id + "','" + ly.meta.k + "'," + x.idx + ')">核实（2 精力）</button>');
        return '<div class="itlm-item"><h5>' + esc(x.t) + '</h5><p>' + esc(x.body) + '</p>'
          + '<div class="itlm-meta">来源：<b>' + esc(x.src) + '</b> · 时间：' + x.date + ' 年' + (x.stale ? '（已过时）' : '') + ' · 可信度 ' + x.conf + '% · 完整度 ' + x.comp + '%</div>'
          + '<div class="itlm-meta">' + tagHtml(x.cls, "", cls) + (x.stale ? tagHtml("过时", "", "stale") : "") + vbtn + '</div>'
          + '<div class="itlm-concl">结论：' + esc(x.concl) + '</div></div>';
      }).join("") : '<div class="itlm-lock">' + esc(ly.why) + '。可提升职权、争取双边关系或到财经/商务部门任职后重查。</div>';
      return '<details class="itlm-det"' + openAttr + '>' + head + body + '</details>';
    }).join("");
    return '<div class="itlm-wrap">'
      + '<div class="itl-2col" style="align-items:start"><div class="itl-box"><h4>意识形态与制度 <em class="stat-help">三套独立建模</em></h4>'
      + '<div class="itlm-grid">'
      + '<div class="itlm-cell"><span>意识形态</span><b>' + esc(m.ide.n) + '</b><em>' + esc(m.ide.fam) + '谱系 · ' + esc(m.ide.desc) + '</em><div class="itlm-bars"><span>自由</span><i style="width:' + Math.round(m.ide.tags.free * 0.5) + 'px"></i><span>平等</span><i class="mut" style="width:' + Math.round(m.ide.tags.eq * 0.5) + 'px"></i><span>秩序</span><i class="mut" style="width:' + Math.round(m.ide.tags.order * 0.5) + 'px"></i><span>传统</span><i class="mut" style="width:' + Math.round(m.ide.tags.trad * 0.5) + 'px"></i></div></div>'
      + '<div class="itlm-cell"><span>政治制度</span><b>' + esc(m.pol.n) + '</b><em>' + esc(co.system) + ' · 元首：' + esc(co.leadTitle) + '</em><div class="itlm-bars"><span>集中</span><i style="width:' + Math.round(m.pol.power * 0.5) + 'px"></i><span>制衡</span><i class="mut" style="width:' + Math.round(m.pol.checks * 0.5) + 'px"></i></div></div>'
      + '<div class="itlm-cell"><span>经济制度</span><b>' + esc(m.eco.kind) + '</b><em>计划度 ' + m.eco.plan + ' · 开放度 ' + m.eco.open + ' · 福利 ' + m.eco.welfare + '</em>' + bars + '</div>'
      + '</div>' + inst
      + '<div class="stat-help" style="margin-top:6px">三套制度各自独立：同一政体可以配不同意识形态，同一意识形态也可以采用不同经济制度。</div></div>'
      + '<div class="itl-box"><h4>军事与兵役 <em class="stat-help">' + esc(mil.cons) + (m.war ? ' · 战时动员' : '') + '</em></h4>'
      + '<div class="itlm-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">'
      + '<div class="itlm-cell"><span>现役</span><b>' + wan(mil.active) + '</b><em>训练 ' + mil.training + ' · 士气 ' + mil.morale + '</em></div>'
      + '<div class="itlm-cell"><span>预备役</span><b>' + wan(mil.reserve) + '</b><em>年度征集 ' + wan(mil.conscripts) + '</em></div>'
      + '<div class="itlm-cell"><span>可动员上限</span><b>' + wan(mil.mob) + '</b><em>适龄人口 ' + wan(mil.eligible) + '</em></div></div>'
      + brHtml
      + '<div style="margin-top:5px">' + catHtml + '</div>' + fx
      + '<div class="stat-help" style="margin-top:4px">兵役制度与军种结构按人口、军力、科技与地理折出；战争状态会提高征召与动员。</div></div></div>'
      + '<div class="itl-box" style="margin-top:8px"><h4>国家情报 <em class="stat-help">按职位、机构与关系分层授予</em></h4>' + layHtml
      + '<div class="stat-help" style="margin-top:4px">事实、估计、推测分栏标注；每条情报都有来源、时间、可信度与完整度。核实耗 2 精力，每年同一机构每条情报只能核实一次。</div></div></div>';
  }

  function selfTest(I) {
    var f = [];
    C.forEach(function (co) {
      var m = model(I, co.id); if (!m) { f.push(co.id + " 无模型"); return; }
      if (m.ide.n === m.pol.n || m.ide.n === m.eco.kind || m.pol.n === m.eco.kind) f.push(co.id + " 三套制度重名");
      var o = m.eco.own, s = o.state + o.private + o.collective + o.foreign;
      if (s !== 100) f.push(co.id + " 所有制合计 " + s);
      if (m.pol.power < 0 || m.pol.power > 100) f.push(co.id + " 权力集中度越界");
      var bs = 0; m.mil.branches.forEach(function (b) { bs += b.share; }); if (Math.abs(bs - 1) > 0.001) f.push(co.id + " 军种占比 " + bs);
      var bp = 0; m.mil.budgetCats.forEach(function (x) { bp += x.pct; }); if (bp !== 100) f.push(co.id + " 预算科目 " + bp);
      if (m.mil.reserve < m.mil.active) f.push(co.id + " 预备役少于现役");
      if (!(m.mil.labor > 0 && m.mil.labor < 12)) f.push(co.id + " 劳动力占比 " + m.mil.labor);
    });
    return f;
  }

  M.POL = POL; M.LAYERS = LAYERS; M.model = model; M.report = report; M.access = access;
  M.administration = administration; M.verify = verify; M.panelHtml = panelHtml; M.selfTest = selfTest;
})(typeof window !== "undefined" ? window : this);