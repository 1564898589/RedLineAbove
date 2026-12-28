/* ============================================================
   HX.policy —— 历届领导集体与时代政策系统（0.19.0 / 第七章）
   ------------------------------------------------------------
   独立核心模块：不改 UI 直接写 DOM，只改世界数据；界面由 screenHtml 提供。
   · 每届领导集体由真实底账（GDP/人口/债务/七维/企业/增速）推时代主题；
   · 施政纲领：背景、历史任务、发展理念、国家战略、目标、部门分工、
     财政安排、重点工程、阶段目标、风险；
   · 政策生命周期：提出→论证→批准→实施→评估→调整/暂停/结束；
   · 执行链条：国家战略→部门计划→省级落实（财力/匹配度/债务）→
     真实财政追加支出（province.ledger.queueSpend）→年度见效（有滞后期）→
     指标/企业/民生反馈→评估；各省执行状态与原因来自真实指标差异；
   · 跨届继承：未完结政策由下一届决定继续/调整/暂停/终止，已建成效果、
     已发生支出、债务与历史记录不清零；
   · 届中评估与任期总结全部由记录生成；玩家按职级参与各级环节。
   ------------------------------------------------------------
   挂载：window.HX.policy
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function push(arr, v, cap) { arr.push(v); if (cap && arr.length > cap) arr.splice(0, arr.length - cap); }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  /* 确定性微扰（-1..1）：只用来模拟各省执行中的小幅差异，
     主因仍是财力/匹配度/债务等真实指标，原因文本里逐项写明。 */
  function noise(seedStr) {
    var h = hashStr(seedStr) | 0;
    h = (h + 0x6D2B79F5) | 0;
    var t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    var u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return u * 2 - 1;
  }
  function every() { return (root.BAL && root.BAL.termEvery) || 5; }
  function rows(G) {
    var l = (G && G.juris && G.juris.prov && G.juris.prov.list) || [];
    return l.filter(function (x) { return x && !x.isNation; });
  }
  function Gnow() { return root.G || null; }
  function absY() {
    var G = Gnow();
    return (root.absYear && G) ? root.absYear() : (G ? fin(G.startYear, 2000) + G.year - 1 : 2000);
  }
  function displayTerm(G, idx) {
    var history = (G && G.histsim && G.histsim.leaders) || [];
    var start = (G && G.startYear) || 2000;
    return idx + 1 + history.filter(function (p) { return !p.current && p.termTo < start; }).length;
  }
  function absYOf(G, gameYear) {
    G = G || Gnow();
    if (!G) return gameYear;
    var base = fin(G.startYear, 2000);
    return base + fin(gameYear, 1) - 1;
  }
  function pct(x) { return (fin(x, 0) * 100).toFixed(1) + "%"; }
  function fmtWan(v) {
    v = fin(v, 0);
    var yi = v / 10000;
    if (yi >= 10000) return (yi / 10000).toFixed(2) + " 万亿元";
    if (yi >= 100) return Math.round(yi) + " 亿元";
    return (Math.round(yi * 10) / 10) + " 亿元";
  }
  function fmtG(v) {
    v = fin(v, 0);
    if (v >= 10000) return (Math.round(v / 1000) / 10) + " 万亿";
    if (v >= 1000) return (Math.round(v / 100) / 10) + " 千亿";
    return (Math.round(v * 10) / 10) + " 亿";
  }
  function fmtPop(v) {
    v = fin(v, 0);
    if (v >= 10000) return (Math.round(v / 1000) / 10) + " 亿";
    return (Math.round(v * 10) / 10) + " 万";
  }
  function num1(v) { return String(Math.round(fin(v, 0) * 10) / 10); }

  var DIMS = ["economy", "finance", "livelihood", "environment", "safety", "petition", "sentiment"];
  var DIM_NAME = {
    economy: "经济活力", finance: "财政质量", livelihood: "民生保障", environment: "生态环境",
    safety: "平安建设", petition: "治理压力", sentiment: "口碑压力"
  };
  function isNegDim(k) { return k === "petition" || k === "sentiment"; }

  var STAGE_N = {
    proposed: "提出", reviewed: "论证", approved: "批准", implementing: "实施",
    evaluating: "评估", adjusting: "调整", paused: "暂停", ended: "结束"
  };
  var STATUS_N = {
    complete: "完整执行", partial: "部分执行", delayed: "延迟执行",
    adjusted: "调整执行", paused: "暂缓执行", pending: "待启动", none: "未安排"
  };
  var STATUS_C = {
    complete: "#4F7A57", partial: "#C79A46", delayed: "#8C7A66",
    adjusted: "#4E6E8E", paused: "#9B4B3F", pending: "#B9B2A2", none: "#DDD5C4"
  };
  function isActive(p) { return !!p && (p.stage === "implementing" || p.stage === "adjusting"); }

  /* ============================================================
     一、时代主题库 —— 适用条件、资源需要、利弊、风险、周期、退出条件
     ============================================================ */
  var THEMES = [
    {
      id: "growth", name: "发展提质", short: "稳增长", type: "发展", keyDims: ["economy"],
      score: function (s, b) {
        var sc = Math.max(0, (57 - s.dims.economy) * 1.35);
        if (s.growth !== null && s.growth !== undefined) sc += Math.max(0, (0.052 - s.growth) * 420);
        return sc + ((b && b.growth) || 0);
      },
      why: function (s) {
        return "全国加权经济活力 " + num1(s.dims.economy) + " 分" +
          (s.growth !== null && s.growth !== undefined ? ("，上年 GDP 增速 " + pct(s.growth)) : "（首年无同比）") +
          "，财政质量 " + num1(s.dims.finance) + " 分；GDP " + fmtG(s.gdp) + "、人口 " + fmtPop(s.pop) + "。";
      },
      task: "把经济活力与增速拉回合理区间，推动产业升级与有效投资。",
      strategy: "扩大有效投资与产业升级并举",
      benefit: "经济活力与 GDP 增速回升，企业税源扩大。",
      cost: "年度财政投入约合财政收入 0.4%–0.6%，挤占其他支出。",
      risk: "重工业与投资扩张可能推高环境压力、增加债务。",
      duration: "3–5 年见效",
      exit: "经济活力回升至 58 分以上且增速连续两年高于 5%，或财政承压时压减退出。",
      need: { budget: "中高（占年财政收入约 0.4%–0.6%）", talent: "中等（产业工人与经营人才）", time: "2–4 年见效" },
      picks: ["p_industry", "p_tax_cut", "p_consumption"]
    },
    {
      id: "livelihood", name: "民生兜底", short: "惠民生", type: "民生", keyDims: ["livelihood", "petition"],
      score: function (s, b) {
        return Math.max(0, (60 - s.dims.livelihood) * 1.5) + Math.max(0, (s.dims.petition - 45) * 0.5) + ((b && b.livelihood) || 0);
      },
      why: function (s) {
        return "全国加权民生保障 " + num1(s.dims.livelihood) + " 分，治理压力 " + num1(s.dims.petition) +
          " 分、口碑压力 " + num1(s.dims.sentiment) + " 分；人口 " + fmtPop(s.pop) + "、GDP " + fmtG(s.gdp) + "。";
      },
      task: "补齐教育、医疗、养老与住房短板，把治理压力降下来。",
      strategy: "保基本、补短板、提质量，把民生投入与人口结构挂钩",
      benefit: "民生保障改善，治理压力与口碑压力下降。",
      cost: "刚性支出增长快，见效周期较长（教育类需 4 年以上）。",
      risk: "重投入轻绩效导致花钱不见效，人口流出省份校舍与床位闲置。",
      duration: "2–5 年见效（教育 4 年以上）",
      exit: "民生保障达到 60 分以上且治理压力降至 45 分以下，或人口财政结构变化时转段。",
      need: { budget: "高（占年财政收入约 0.4%–0.6%）", talent: "中高（教师、医护与社工）", time: "2–5 年，教育 4 年以上" },
      picks: ["p_health", "p_edu", "p_housing"]
    },
    {
      id: "infra", name: "基建联通", short: "强基建", type: "基建", keyDims: ["economy", "livelihood"],
      score: function (s, b) {
        return Math.max(0, (56 - s.dims.economy) * 0.6) + Math.max(0, (56 - s.dims.livelihood) * 0.7) +
          Math.max(0, (56 - s.dims.finance) * 0.3) + ((b && b.infra) || 0);
      },
      why: function (s) {
        return "全国加权经济活力 " + num1(s.dims.economy) + " 分、民生保障 " + num1(s.dims.livelihood) +
          " 分、财政质量 " + num1(s.dims.finance) + " 分；人口 " + fmtPop(s.pop) + "、GDP " + fmtG(s.gdp) +
          "，交通与水利瓶颈制约内联外通。";
      },
      task: "补上交通、水利与物流枢纽短板，用工程联通带动欠发达地区。",
      strategy: "交通水利先行，枢纽带动县域",
      benefit: "经济活力与民生改善，物流联通带来长期增长。",
      cost: "资金需求大（约合财政收入 0.6%–0.7%），回收期长。",
      risk: "建设期沉没投入大，建成三年后才见效；债务率高企时容易烂尾或延期。",
      duration: "3–5 年见效（滞后 3 年）",
      exit: "重点工程建成通车或届满结项；资金不到位连续两年则压减规模。",
      need: { budget: "高（占年财政收入约 0.6%–0.7%）", talent: "中高（工程与项目管理）", time: "3 年以上才见效" },
      picks: ["p_infra", "p_rail"]
    },
    {
      id: "green", name: "生态转型", short: "护生态", type: "生态", keyDims: ["environment"],
      score: function (s, b) {
        return Math.max(0, (60 - s.dims.environment) * 1.6) + Math.max(0, (s.dims.petition - 48) * 0.2) + ((b && b.green) || 0);
      },
      why: function (s) {
        return "全国加权生态环境 " + num1(s.dims.environment) + " 分，治理压力 " + num1(s.dims.petition) +
          " 分；重工业与能源省份的环境欠账拖累民生与口碑。";
      },
      task: "污染防治与能源转型并举，处理生态欠账。",
      strategy: "减污降碳协同推进，先解决群众身边的突出环境问题",
      benefit: "生态环境明显改善，民生与口碑随之改善。",
      cost: "环保约束会压住重工业与能源省份的短期增长，财政需持续投入。",
      risk: "“一刀切”限产冲击企业与就业；治理设施建成后运行费不足会反弹。",
      duration: "2–5 年见效",
      exit: "生态环境回升至 60 分以上或减排任务完成；经济受损过大时调整节奏。",
      need: { budget: "中高（占年财政收入约 0.4%–0.5%）", talent: "中等（环保与能源技术）", time: "1–3 年" },
      picks: ["p_green", "p_energy"]
    },
    {
      id: "safety", name: "平安建设", short: "守平安", type: "安全", keyDims: ["safety", "petition", "sentiment"],
      score: function (s, b) {
        return Math.max(0, (60 - s.dims.safety) * 1.5) + Math.max(0, (s.dims.petition - 45) * 0.7) +
          Math.max(0, (s.dims.sentiment - 45) * 0.7) + ((b && b.safety) || 0);
      },
      why: function (s) {
        return "全国加权平安建设 " + num1(s.dims.safety) + " 分，治理压力 " + num1(s.dims.petition) +
          " 分、口碑压力 " + num1(s.dims.sentiment) + " 分；事故与食品药品风险侵蚀群众安全感。";
      },
      task: "守住安全生产、应急与食品药品安全底线，压降治理压力。",
      strategy: "关口前移、隐患排查与市场秩序整治并重",
      benefit: "平安建设提升，治理压力与口碑压力下降。",
      cost: "检查监管的人力投入大，短期不直接产生 GDP。",
      risk: "运动式检查扰企；基层监管力量不足时留于形式。",
      duration: "1–3 年见效",
      exit: "平安建设达到 60 分以上且治理压力降至 45 分以下，或隐患清零后转常规。",
      need: { budget: "中等（占年财政收入约 0.2%–0.3%）", talent: "中等（应急与市场监管）", time: "1–2 年" },
      picks: ["p_safety", "p_food"]
    },
    {
      id: "reform", name: "改革攻坚", short: "促改革", type: "改革", keyDims: ["finance", "economy"],
      score: function (s, b) {
        var sc = Math.max(0, (54 - s.dims.finance) * 1.2) + Math.max(0, (s.debtRatio - 0.3) * 80);
        sc += (s.growth !== null && s.growth !== undefined) ? Math.max(0, (0.05 - s.growth) * 350) : 14;
        return sc + ((b && b.reform) || 0);
      },
      why: function (s) {
        return "全国加权财政质量 " + num1(s.dims.finance) + " 分，政府债务率 " + pct(s.debtRatio) +
          (s.growth !== null && s.growth !== undefined ? ("，上年 GDP 增速 " + pct(s.growth)) : "（首年无同比）") + "。";
      },
      task: "以行政审批、国资与债务化解改革提效财政、释放市场活力。",
      strategy: "放管服与财政可持续并重，先立后破",
      benefit: "财政质量与经济活力改善，债务风险缓释。",
      cost: "改革触动既得利益，短期增长与治理压力可能承压。",
      risk: "改革被消解为“纸面清单”；债务化解力度大时项目停摆、增长受拖累。",
      duration: "2–5 年见效",
      exit: "财政质量达到 56 分以上且债务率回落；或改革阻力过大时调整。",
      need: { budget: "中低（占年财政收入约 0.2%–0.3%）", talent: "中高（制度与财政管理）", time: "2–4 年" },
      picks: ["p_admin", "p_soe", "p_finance_risk"]
    },
    {
      id: "open", name: "对外开放", short: "扩开放", type: "开放", keyDims: ["economy", "finance"],
      score: function (s, b) {
        return 20 + Math.max(0, (s.dims.economy - 54) * 0.9) + Math.max(0, (s.dims.finance - 52) * 0.5) -
          Math.max(0, (s.debtRatio - 0.4) * 70) + ((b && b.open) || 0);
      },
      why: function (s) {
        return "全国加权经济活力 " + num1(s.dims.economy) + " 分、财政质量 " + num1(s.dims.finance) +
          " 分，债务率 " + pct(s.debtRatio) + "；沿海与内陆开放条件差异大。";
      },
      task: "稳外贸外资、扩大开放与科技创新，形成新增长点。",
      strategy: "以开放促改革、以科创提能级",
      benefit: "经济活力与财政质量改善，增长动能增强。",
      cost: "对外部环境敏感，科创投入见效慢（3 年后）。",
      risk: "外部需求波动与贸易摩擦；科创投入分散难以形成突破。",
      duration: "1–5 年见效",
      exit: "经济活力达到 60 分以上或届期结束；外需恶化时调整。",
      need: { budget: "中等（占年财政收入约 0.25%–0.4%）", talent: "高（外贸与科技人才）", time: "贸易 1–2 年，科创 3 年以上" },
      picks: ["p_trade", "p_tech"]
    },
    {
      id: "aging", name: "人口均衡", short: "调人口", type: "人口", keyDims: ["livelihood"],
      score: function (s, b) {
        var sc = 16 + Math.max(0, (60 - s.dims.livelihood) * 0.6);
        if (s.popGrowth !== null && s.popGrowth !== undefined) sc += Math.max(0, -s.popGrowth * 2600);
        else sc += 6;
        return sc + ((b && b.aging) || 0);
      },
      why: function (s) {
        return "全国人口 " + fmtPop(s.pop) +
          (s.popGrowth !== null && s.popGrowth !== undefined ? ("，上年人口变化 " + pct(s.popGrowth)) : "（首年无同比）") +
          "；民生保障 " + num1(s.dims.livelihood) + " 分，育儿与养老压力显现。";
      },
      task: "完善生育支持、托育养老与青年就业，应对人口结构变化。",
      strategy: "一老一小服务补短与青年就业支持结合",
      benefit: "民生保障与家庭发展能力改善，治理压力下降。",
      cost: "长期刚性支出，短期内人口指标未必立即好转。",
      risk: "服务设施建了没人用或供给不足并存；政策见效慢于任期。",
      duration: "3–5 年见效",
      exit: "民生保障达到 60 分以上或届期结束；人口继续加速流出时调整。",
      need: { budget: "中高（占年财政收入约 0.35%–0.4%）", talent: "中等（托育、养老与就业服务）", time: "3 年以上" },
      picks: ["p_childcare", "p_pension", "p_population"]
    }
  ];

  /* ============================================================
     二、政策模板库 —— 完整字段：部门/范围/周期/滞后期/效果/目标/代价/风险/调整与退出条件
     ============================================================ */
  var TPL = {
    p_industry: {
      id: "p_industry", name: "产业升级与技术改造专项", theme: "growth", dept: "政务院发展改革委",
      lead: "发展改革委牵头，财政部、工业与信息化部门配合", rate: 0.004, lag: 2, dur: 5, risk: 0.35, talent: 0.55,
      effect: { economy: 0.85, gdpPct: 0.006, environment: -0.22, finance: 0.15 },
      goals: [{ k: "economy", delta: 5 }, { k: "gdp", delta: 0.02 }],
      background: "制造业与能源大省设备老化、链条偏短，技改投资不足，急需以专项资金撬动企业设备更新与产业链延伸。",
      projects: ["重点行业技改示范工程", "县域特色产业集群培育"],
      adjustCond: "连续两年平均执行率低于门槛，或环境与债务压力明显上升时，压减规模并放慢节奏。",
      exitCond: "经济活力与 GDP 目标达成，或五年期满结项；未达目标在任期总结中说明原因。",
      related: ["p_tax_cut", "p_tech"], conflicts: ["p_green"],
      side: "重工业扩张挤压环境容量（生态环境 −0.22/年）。"
    },
    p_tax_cut: {
      id: "p_tax_cut", name: "结构性减税降费", theme: "growth", dept: "政务院财政部",
      lead: "财政部牵头，税务部门落实", rate: 0.003, lag: 1, dur: 4, risk: 0.4, talent: 0.4,
      effect: { economy: 0.7, gdpPct: 0.004, finance: -0.45, livelihood: 0.2 },
      goals: [{ k: "economy", delta: 3 }],
      background: "企业特别是中小微企业与制造业税负感偏重，现金流紧张，减税降费可直接改善经营与就业预期。",
      projects: ["小微企业普惠性减税", "制造业留抵退税直达机制"],
      adjustCond: "财政收支矛盾突出、财政质量连续下降时压缩减免范围。",
      exitCond: "经济活力目标达成或期满；财政难以承受时提前退出。",
      related: ["p_industry", "p_consumption"], conflicts: [],
      side: "政策性减收与征管成本拖累财政质量（−0.45/年）。"
    },
    p_consumption: {
      id: "p_consumption", name: "促消费与县域商业行动", theme: "growth", dept: "政务院商务部",
      lead: "商务部牵头，财政与地方政府落实", rate: 0.0025, lag: 1, dur: 4, risk: 0.3, talent: 0.35,
      effect: { livelihood: 0.55, economy: 0.5, gdpPct: 0.003, finance: 0.1 },
      goals: [{ k: "livelihood", delta: 3 }, { k: "economy", delta: 2 }],
      background: "县域商业设施薄弱、消费场景不足，居民消费潜力未释放，服务业就业吸纳不足。",
      projects: ["县域商业体系建设", "一刻钟便民生活圈"],
      adjustCond: "执行率偏低或资金被挪作他用时调整项目清单。",
      exitCond: "目标达成或期满；消费未见起色时并入其他政策。",
      related: ["p_tax_cut", "p_infra"], conflicts: [],
      side: "以补贴为主的地区财政配套压力较大。"
    },
    p_edu: {
      id: "p_edu", name: "教育优质均衡与技能培训", theme: "livelihood", dept: "政务院教育部",
      lead: "教育部牵头，人力资源与社会保障部门配合", rate: 0.005, lag: 4, dur: 5, risk: 0.25, talent: 0.8,
      effect: { livelihood: 1.0, economy: 0.3, gdpPct: 0.002 },
      goals: [{ k: "livelihood", delta: 5 }],
      background: "城乡教育资源差距大、技能人才与产业需求错配；教育投入不会立即转化为人才，需要完整学制周期。",
      projects: ["义务教育薄弱环节改善", "产教融合实训基地"],
      adjustCond: "资金到位不足或教师缺口长期无法补齐时调整布点。",
      exitCond: "民生保障目标达成或期满；人口流出地区校舍闲置须在评估中说明。",
      related: ["p_health", "p_tech"], conflicts: [],
      side: "见效最慢（滞后 4 年），本届内基本只见投入不见产出。"
    },
    p_health: {
      id: "p_health", name: "基层医疗与公共卫生补短板", theme: "livelihood", dept: "政务院卫生健康委",
      lead: "卫生健康委牵头，医保与财政部门配合", rate: 0.0045, lag: 2, dur: 5, risk: 0.3, talent: 0.6,
      effect: { livelihood: 0.9, safety: 0.35, petition: 0.4 },
      goals: [{ k: "livelihood", delta: 4 }],
      background: "基层医疗机构设备与人才不足，群众看病向上集中，因病致贫与公共卫生事件风险仍存。",
      projects: ["县域医共体建设", "乡镇卫生院标准化改造"],
      adjustCond: "地方配套资金不到位、基层医护流失时调整建设节奏。",
      exitCond: "民生保障目标达成或期满；服务能力仍不足则转入调整。",
      related: ["p_edu", "p_safety"], conflicts: [],
      side: "设备与人员经费刚性增长。"
    },
    p_housing: {
      id: "p_housing", name: "保障性住房与老旧小区改造", theme: "livelihood", dept: "政务院住房建设部门",
      lead: "住房建设部门牵头，财政与自然资源部门配合", rate: 0.006, lag: 2, dur: 5, risk: 0.4, talent: 0.45,
      effect: { livelihood: 0.6, economy: 0.45, gdpPct: 0.003, finance: -0.3 },
      goals: [{ k: "livelihood", delta: 3 }, { k: "economy", delta: 2 }],
      background: "中低收入群体住房困难与老旧小区设施老化并存，改造能同时改善民生、稳住建筑业与就业。",
      projects: ["保障性租赁住房建设", "老旧小区改造与加装电梯"],
      adjustCond: "地方财政配套不足或征地拆迁拖延导致进度滞后时调整清单。",
      exitCond: "目标达成或届满；债务压力大时压减新开工。",
      related: ["p_infra", "p_childcare"], conflicts: [],
      side: "资金需求大，偿债与维护支出推高地方财政压力（财政质量 −0.3/年）。"
    },
    p_infra: {
      id: "p_infra", name: "综合交通与水利基建", theme: "infra", dept: "政务院交通运输部",
      lead: "交通运输部与水利部门牵头，发展改革、财政部门配合", rate: 0.006, lag: 3, dur: 5, risk: 0.45, talent: 0.5,
      effect: { economy: 0.6, livelihood: 0.55, gdpPct: 0.005, environment: -0.15 },
      goals: [{ k: "economy", delta: 3 }, { k: "gdp", delta: 0.015 }],
      background: "部分省份交通与水利欠账明显，物流成本高、农产品外运难；工程建成前不产生效益。",
      projects: ["省际干线公路联网工程", "县域水利与防洪提升工程"],
      adjustCond: "连续两年资金到位不足或债务超警戒时压减开工规模、调整线位。",
      exitCond: "重点工程建成投运或届期结项；未完工项目移交下届。",
      related: ["p_rail", "p_infra"], conflicts: [],
      side: "建设期占地与施工影响环境（−0.15/年），且前三年基本无产出。"
    },
    p_rail: {
      id: "p_rail", name: "铁路与物流枢纽建设", theme: "infra", dept: "政务院交通运输部",
      lead: "交通运输部牵头，铁路建设与地方平台配合", rate: 0.007, lag: 3, dur: 5, risk: 0.5, talent: 0.5,
      effect: { economy: 0.75, gdpPct: 0.006, finance: -0.2 },
      goals: [{ k: "gdp", delta: 0.025 }],
      background: "省际与沿海通道能力不足，货物中转成本高；铁路与枢纽投资额大、回报周期长。",
      projects: ["省际铁路扩能改造", "多式联运物流枢纽"],
      adjustCond: "资金到位长期不足、客流货运预测下调时调整建设标准。",
      exitCond: "线路通车或届期结项；超支严重时暂停或压减。",
      related: ["p_infra", "p_trade"], conflicts: [],
      side: "资本开支巨大，运营平衡前加重财政负担（−0.2/年）。"
    },
    p_green: {
      id: "p_green", name: "污染防治与生态修复", theme: "green", dept: "政务院生态环境部",
      lead: "生态环境部牵头，自然资源与农业部门配合", rate: 0.004, lag: 1, dur: 5, risk: 0.35, talent: 0.45,
      effect: { environment: 1.0, livelihood: 0.25, economy: -0.25 },
      goals: [{ k: "environment", delta: 5 }],
      background: "大气、水体与土壤污染欠账叠加，群众身边的环境问题直接推高治理压力与口碑压力。",
      projects: ["重点流域水环境综合治理", "历史遗留矿山与土壤修复"],
      adjustCond: "整改影响企业生产和就业太大、经济指标下滑时调整节奏。",
      exitCond: "生态环境目标达成或届期；环境持续改善后转入常态化监管。",
      related: ["p_energy", "p_health"], conflicts: ["p_industry"],
      side: "限产与整改压住重工业省份的短期增长（经济活力 −0.25/年）。"
    },
    p_energy: {
      id: "p_energy", name: "能源结构转型与节能降碳", theme: "green", dept: "政务院能源主管部门",
      lead: "能源主管部门牵头，生态环境与发展改革部门配合", rate: 0.005, lag: 2, dur: 5, risk: 0.4, talent: 0.55,
      effect: { environment: 0.8, economy: 0.2, gdpPct: 0.002, safety: 0.2 },
      goals: [{ k: "environment", delta: 4 }],
      background: "能源结构偏煤、能效偏低，新能源消纳与电网改造滞后，既污染环境也埋下安全隐患。",
      projects: ["新能源基地与电网升级", "重点行业节能降碳改造"],
      adjustCond: "能源保供压力大时放慢退出节奏，先立后破。",
      exitCond: "生态环境目标达成或期满；能源短缺风险上升时转入调整。",
      related: ["p_green", "p_industry"], conflicts: ["p_industry"],
      side: "转型期能源成本上升，对重工业省份形成压力。"
    },
    p_safety: {
      id: "p_safety", name: "安全生产与应急体系", theme: "safety", dept: "政务院应急管理部门",
      lead: "应急管理部门牵头，行业主管部门各负其责", rate: 0.003, lag: 1, dur: 4, risk: 0.25, talent: 0.4,
      effect: { safety: 0.9, petition: 0.3, sentiment: 0.2 },
      goals: [{ k: "safety", delta: 4 }],
      background: "矿山、危化与消防领域隐患点多面广，基层应急力量与监测预警薄弱，事故易发并冲击群众安全感。",
      projects: ["重点行业安全隐患排查整治", "县域应急指挥与救援能力建设"],
      adjustCond: "检查流于形式、隐患整改率低时加强督办或调整方式。",
      exitCond: "平安建设目标达成或届满；重大隐患清零后转常态化。",
      related: ["p_food", "p_health"], conflicts: [],
      side: "密集检查增加企业合规成本。"
    },
    p_food: {
      id: "p_food", name: "食品药品安全与市场秩序", theme: "safety", dept: "政务院市场监管部门",
      lead: "市场监管部门牵头，卫生健康与公安部门配合", rate: 0.002, lag: 1, dur: 4, risk: 0.25, talent: 0.4,
      effect: { safety: 0.5, sentiment: 0.5, petition: 0.25 },
      goals: [{ k: "safety", delta: 3 }, { k: "sentiment", delta: 3 }],
      background: "基层市场监管力量不足，食品药品与消费欺诈案件时有发生，直接损害政府口碑。",
      projects: ["食品药品全链条追溯", "农村市场与校园食品安全整治"],
      adjustCond: "基层监管覆盖面不足时追加力量或调整重点。",
      exitCond: "目标达成或届满；群众满意度回升后转常态化。",
      related: ["p_safety"], conflicts: [],
      side: "基层人手与检验经费投入增加。"
    },
    p_admin: {
      id: "p_admin", name: "行政审批改革与营商环境", theme: "reform", dept: "政务院办公厅",
      lead: "政务院办公厅牵头，发展改革与市场监管部门落实", rate: 0.0015, lag: 1, dur: 5, risk: 0.2, talent: 0.5,
      effect: { economy: 0.55, finance: 0.3, petition: 0.2, sentiment: 0.35 },
      goals: [{ k: "economy", delta: 3 }, { k: "finance", delta: 2.5 }],
      background: "审批环节多、材料重复提交、基层执行标准不一，企业制度性交易成本高，群众办事跑腿多。",
      projects: ["一网通办与证照分离改革", "工程建设项目审批提速"],
      adjustCond: "部门间数据不共享、改革停留在纸面时由主要负责同志督办或调整。",
      exitCond: "目标达成或届满；形成制度安排后长期保持。",
      related: ["p_soe", "p_trade"], conflicts: [],
      side: "触动了部门与基层审批权力，阻力大，短期办事效率可能先乱后治。"
    },
    p_soe: {
      id: "p_soe", name: "国资国企改革", theme: "reform", dept: "政务院国资管理部门",
      lead: "国资管理部门牵头，财政部门配合", rate: 0.002, lag: 2, dur: 5, risk: 0.45, talent: 0.6,
      effect: { finance: 0.6, economy: 0.35, gdpPct: 0.003 },
      goals: [{ k: "finance", delta: 3 }],
      background: "部分国有企业机制僵化、债务偏高、盈利能力弱，依赖财政补贴与资源倾斜。",
      projects: ["国有企业战略性重组", "经营性国有资产集中统一监管"],
      adjustCond: "涉及职工安置与债务处置阻力大时调整方案。",
      exitCond: "财政质量目标达成或期满；改革完成后转常规监管。",
      related: ["p_admin", "p_finance_risk"], conflicts: [],
      side: "重组期间可能引起失业与信访压力，执行价高。"
    },
    p_finance_risk: {
      id: "p_finance_risk", name: "地方债务风险化解", theme: "reform", dept: "政务院财政部",
      lead: "财政部牵头，金融监管部门与地方政府配合", rate: 0.001, lag: 1, dur: 5, risk: 0.3, talent: 0.5,
      effect: { finance: 0.8, petition: 0.1, economy: -0.15, debtReduce: 0.006 },
      goals: [{ k: "finance", delta: 4 }],
      background: "部分省份债务率偏高、付息压力挤占民生与项目资金，化解存量债务是重建财政健康的前提。",
      projects: ["存量隐性债务置换与清退", "政府综合债务率监测预警"],
      adjustCond: "化解力度过大导致项目停摆、增长下滑时放缓节奏。",
      exitCond: "财政质量目标达成或债务率回落至警戒线内；否则延期。",
      related: ["p_soe", "p_admin"], conflicts: ["p_infra", "p_rail"],
      side: "压减投资与支出拖累短期增长（经济活力 −0.15/年）。"
    },
    p_trade: {
      id: "p_trade", name: "对外开放与外贸稳规模", theme: "open", dept: "政务院商务部",
      lead: "商务部牵头，海关与口岸地方政府配合", rate: 0.0025, lag: 1, dur: 5, risk: 0.35, talent: 0.5,
      effect: { economy: 0.6, finance: 0.25, gdpPct: 0.004 },
      goals: [{ k: "economy", delta: 3 }],
      background: "沿海与内陆开放条件差异大，外贸企业订单与通关效率受限，口岸与物流基础有待完善。",
      projects: ["重点口岸提升与通关便利化", "外贸企业市场开拓支持"],
      adjustCond: "外部需求骤降或资金分散时调整支持方向。",
      exitCond: "目标达成或届满；外贸形势变化时转段。",
      related: ["p_rail", "p_admin"], conflicts: [],
      side: "对外部环境敏感，资金易流向条件好的沿海省份，内陆受益慢。"
    },
    p_tech: {
      id: "p_tech", name: "科技创新与人才引进", theme: "open", dept: "政务院科技部",
      lead: "科技部牵头，财政与教育部门配合", rate: 0.004, lag: 3, dur: 5, risk: 0.45, talent: 0.75,
      effect: { economy: 0.75, gdpPct: 0.004, livelihood: 0.2 },
      goals: [{ k: "economy", delta: 3.5 }],
      background: "研发投入不足、高层次人才短缺，科研成果转化率低；引才与平台建设需要数年才见产出。",
      projects: ["关键领域联合攻关计划", "高层次人才引进与安居保障"],
      adjustCond: "投入分散、成果转化率低时调整重点领域。",
      exitCond: "目标达成或届满；财力难以持续时压减。",
      related: ["p_edu", "p_industry"], conflicts: [],
      side: "见效慢（滞后 3 年），对人才与科研基础弱的省份效果有限。"
    },
    p_childcare: {
      id: "p_childcare", name: "普惠托育与养老服务", theme: "aging", dept: "政务院民政部",
      lead: "民政部门牵头，卫生健康与教育部门配合", rate: 0.0035, lag: 2, dur: 5, risk: 0.3, talent: 0.5,
      effect: { livelihood: 0.7, petition: 0.3, sentiment: 0.25 },
      goals: [{ k: "livelihood", delta: 3 }],
      background: "双职工家庭托育供给不足、老龄化加快，养老床位与社区服务缺口大，家庭照护负担沉重。",
      projects: ["社区普惠托育点建设", "居家社区养老服务网络"],
      adjustCond: "运营补贴不足、设施空置时调整建设与运营方式。",
      exitCond: "目标达成或届满；若设施利用率偏低须在评估中调整。",
      related: ["p_pension", "p_housing"], conflicts: [],
      side: "建成后运营补贴是长期刚性支出。"
    },
    p_pension: {
      id: "p_pension", name: "养老服务体系", theme: "aging", dept: "政务院民政部",
      lead: "民政部门牵头，社会保险与卫生健康部门配合", rate: 0.0035, lag: 2, dur: 5, risk: 0.3, talent: 0.5,
      effect: { livelihood: 0.65, petition: 0.3, sentiment: 0.25 },
      goals: [{ k: "livelihood", delta: 3 }],
      background: "老年人口快速增长，失能照护与基本养老服务供给不足，养老金与照护成本长期上升。",
      projects: ["失能老人照护服务体系", "基本养老服务清单落实"],
      adjustCond: "地方配套不足、护理员流失时调整服务标准。",
      exitCond: "目标达成或届满；老龄化继续加深则移交下届。",
      related: ["p_childcare", "p_health"], conflicts: [],
      side: "长期刚性支出，短期难以显著改善口碑。"
    },
    p_population: {
      id: "p_population", name: "生育支持与青年就业", theme: "aging", dept: "政务院人力资源与人口部门",
      lead: "人力资源部门牵头，卫生健康、教育与财政部门配合", rate: 0.004, lag: 3, dur: 5, risk: 0.4, talent: 0.6,
      effect: { livelihood: 0.6, economy: 0.3, gdpPct: 0.002, popPct: 0.001 },
      goals: [{ k: "livelihood", delta: 3 }],
      background: "育龄人口生育意愿偏低、青年就业压力大，人口增长放缓甚至流出，影响长期劳动力供给。",
      projects: ["生育支持与育儿补贴", "高校毕业生与青年就业见习"],
      adjustCond: "政策效果慢、财政投入分散时调整补贴方式。",
      exitCond: "目标达成或届满；人口趋势未逆转须如实写入遗留问题。",
      related: ["p_childcare", "p_edu"], conflicts: [],
      side: "人口与就业指标见效极慢，任期内容易只见支出不见结果。"
    }
  };

  /* ============================================================
     三、状态容器 / 存档默认
     ============================================================ */
  function emptyPolicy() {
    return { v: 1, terms: [], policies: {}, order: [], log: [], ops: [], history: [], lastYear: 0, seq: 0 };
  }
  function cloneSnap(s) {
    return {
      y: s.y, absY: s.absY, gdp: s.gdp, pop: s.pop, debt: s.debt, rev: s.rev, exp: s.exp,
      dims: { economy: s.dims.economy, finance: s.dims.finance, livelihood: s.dims.livelihood, environment: s.dims.environment, safety: s.dims.safety, petition: s.dims.petition, sentiment: s.dims.sentiment },
      ents: s.ents, entAlive: s.entAlive, debtRatio: s.debtRatio, growth: s.growth, popGrowth: s.popGrowth
    };
  }
  function blankRegion() {
    return { status: "pending", reason: "已立项，待年度预算到位后启动。", exec: 0, spend: 0, alloc: 0, budgetFit: 0, year: 0, execBonus: 0, allocMul: 1, intensity: 1, feedback: 0, lastFbYear: 0, lastPlanYear: 0, lastAdjYear: 0 };
  }

  /* 全国底账快照：只读 G.juris.prov.list 的真实字段，不造数 */
  function snapshot(G) {
    var rs = rows(G), gdp = 0, pop = 0, debt = 0, rev = 0, exp = 0, ents = 0, entAlive = 0, wsum = 0;
    var dims = {};
    DIMS.forEach(function (k) { dims[k] = 0; });
    rs.forEach(function (row) {
      var g = fin(row.gdp, 0), p = Math.max(fin(row.pop, 1), 1), L = row.ledger || {};
      gdp += g; pop += p;
      debt += fin(L.debt, g * 10000 * 0.30);
      rev += fin(L.revenue, g * 10000 * 0.175 * 0.95);
      exp += fin(L.expenditure, g * 10000 * 0.16);
      var es = row.enterprises || [];
      ents += es.length;
      for (var i = 0; i < es.length; i++) if (es[i] && es[i].status !== "bankrupt") entAlive++;
      wsum += p;
      DIMS.forEach(function (k) {
        dims[k] += clamp(fin(row.dims && row.dims[k], 50), 0, 100) * p;
      });
    });
    if (!rs.length) { wsum = 1; DIMS.forEach(function (k) { dims[k] = 50; }); }
    DIMS.forEach(function (k) { dims[k] = r1(dims[k] / (wsum || 1)); });
    var nat = (G && G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && x.isNation; })[0] || {};
    if (!gdp && nat.gdp) gdp = nat.gdp;
    if (!pop && nat.pop) pop = nat.pop;
    return {
      y: G.year, absY: absYOf(G, G.year), gdp: r1(gdp), pop: r1(pop), debt: Math.round(debt),
      rev: Math.round(rev), exp: Math.round(exp), dims: dims, ents: ents, entAlive: entAlive,
      debtRatio: r4(debt / Math.max(1, gdp * 10000)), growth: null, popGrowth: null
    };
  }

  /* ============================================================
     四、领导集体治理特质
     ============================================================ */
  function leaderProfile(npc) {
    var trait = npc ? (npc.trait || "") : "";
    var p = (npc && npc.persona) || { amb: .5, guile: .5, warm: .5, risk: .5 };
    var prob = fin(npc && npc.probity, 0.5);
    var risk = fin(npc && npc.risk, 40);
    var traits = [], bias = {};
    var style = "均衡统筹", budgetCapShare = 0.05, adjustThreshold = 0.47, inheritTolerance = 0.5;
    if (p.amb >= 0.66) {
      style = "进取开拓";
      traits.push({ n: "进取型", d: "倾向上新项目、扩大投入；增长与基建类主题给分略高，债务约束放得较松。" });
      bias.growth = 3; bias.infra = 3; bias.open = 2;
      budgetCapShare = 0.062; adjustThreshold = 0.40; inheritTolerance = 0.60;
    } else if (p.amb <= 0.40) {
      style = "稳健守成";
      traits.push({ n: "稳健型", d: "优先存量项目完工与财政安全；新的扩张政策较难获批，调整与暂停更果断。" });
      bias.reform = 2; bias.livelihood = 2;
      budgetCapShare = 0.038; adjustThreshold = 0.55; inheritTolerance = 0.35;
    } else {
      traits.push({ n: "统筹型", d: "在发展与民生之间求平衡；预算约束与调整门槛居中。" });
      bias.livelihood = 1;
    }
    if (prob >= 0.66) {
      traits.push({ n: "清廉守规", d: "重视程序与资金绩效，改革与民生类政策更易获批，铺张项目经论证会打折。" });
      bias.reform = (bias.reform || 0) + 2; bias.livelihood = (bias.livelihood || 0) + 1; bias.green = (bias.green || 0) + 1;
      budgetCapShare = Math.min(budgetCapShare, 0.055) * 0.95;
    } else if (prob <= 0.40) {
      traits.push({ n: "重关系轻程序", d: "偏好见效快、能立竿见影的项目，执行监督偏弱，风险项目更易上马。" });
      bias.growth = (bias.growth || 0) + 2; bias.infra = (bias.infra || 0) + 1;
      adjustThreshold = Math.max(0.35, adjustThreshold - 0.05);
    }
    if (risk >= 62 || p.risk >= 0.62) {
      traits.push({ n: "铁腕强势", d: "推进力度大，执行不下去时更可能强制调整或暂停；安全与治理类主题给分略高。" });
      bias.safety = (bias.safety || 0) + 3; bias.reform = (bias.reform || 0) + 1;
      adjustThreshold = Math.min(0.60, adjustThreshold + 0.05);
    } else if (risk <= 28) {
      traits.push({ n: "谨慎稳妥", d: "对高风险政策容忍度低，负债偏高时宁可压减规模。" });
      budgetCapShare *= 0.92; inheritTolerance = Math.max(0.30, inheritTolerance - 0.10);
    }
    if (p.warm >= 0.70) {
      traits.push({ n: "协调凝聚", d: "善于做地方工作，民生与基层反馈落实更顺，跨届延续的容忍度略高。" });
      bias.livelihood = (bias.livelihood || 0) + 2; bias.aging = (bias.aging || 0) + 2;
      inheritTolerance = Math.min(0.75, inheritTolerance + 0.10);
    }
    if (trait) traits.unshift({ n: "作风：" + trait, d: "个性底子「" + trait + "」，影响政策排序、预算松紧与取舍方式。" });
    return { traits: traits, style: style, label: style + "型", bias: bias, budgetCapShare: budgetCapShare, adjustThreshold: adjustThreshold, inheritTolerance: inheritTolerance };
  }
  function leaderFromLeadership(G) {
    var L = (G && G.leadership) || [];
    var order = ["东澜国总议事长", "国家主席", "政务院总理", "全国议会议长", "全国协商会议主席", "中枢监察长"];
    var pick = null;
    for (var i = 0; i < order.length && !pick; i++) {
      pick = L.filter(function (x) { return x && x.post === order[i] && x.npc; })[0] || null;
    }
    if (!pick) pick = L.filter(function (x) { return x && x.npc; })[0] || null;
    var npc = pick ? pick.npc : null;
    var members = L.filter(function (x) { return x && x.npc; }).slice(0, 8).map(function (x) {
      return { post: x.post, name: x.npc.name, age: x.npc.age, trait: x.npc.trait || "" };
    });
    var prof = leaderProfile(npc);
    return {
      id: npc ? npc.id : null, name: npc ? npc.name : "（空缺）", post: pick ? pick.post : "—", age: npc ? npc.age : 0,
      trait: npc ? (npc.trait || "") : "", traits: prof.traits, label: prof.label, style: prof.style,
      bias: prof.bias, budgetCapShare: prof.budgetCapShare, adjustThreshold: prof.adjustThreshold,
      inheritTolerance: prof.inheritTolerance, members: members
    };
  }
  function evaluateThemes(snap, leader) {
    var bias = (leader && leader.bias) || {};
    var out = THEMES.map(function (t) {
      return {
        id: t.id, name: t.name, short: t.short, type: t.type, keyDims: t.keyDims.slice(),
        score: r1(t.score(snap, bias)), why: t.why(snap), task: t.task, strategy: t.strategy,
        benefit: t.benefit, cost: t.cost, risk: t.risk, duration: t.duration, exit: t.exit,
        need: t.need, picks: t.picks.slice()
      };
    });
    out.sort(function (a, b) { return (b.score - a.score) || (a.id < b.id ? -1 : 1); });
    return out;
  }

  /* ============================================================
     五、记录 / 评估基础
     ============================================================ */
  function addRecord(G, p, phase, text) {
    if (!p.records) p.records = [];
    push(p.records, { y: absYOf(G, G.year), g: G.year, phase: phase, text: text }, 70);
  }
  function pushLog(P, kind, text, G) {
    if (!P.log) P.log = [];
    push(P.log, { y: absYOf(G || Gnow(), (G || Gnow()).year), kind: kind, text: text }, 220);
  }
  function annal(kind, text) {
    if (root.hxAnnalsLine) { try { root.hxAnnalsLine(kind || "政事", text); } catch (e) {} }
  }

  /* 目标进度口径：
     · 七维与 GDP 目标都扣除“自然趋势”（地方底账每年自身也在变），只看政策带来的超额部分；
     · 债务率目标按“相对接任压降”计；论证未通过/无趋势字段的旧目标退回直接比较。 */
  var TREND_DIM = 2.5, TREND_NEG = 1.5, TREND_GDP = 0.06;
  var TREND_BY = { economy: 2.98, finance: 2.70, livelihood: 2.55, environment: 1.93, safety: 1.83, petition: 1.35, sentiment: 1.73 };
  function trendOf(k) { return TREND_BY[k] !== undefined ? TREND_BY[k] : (isNegDim(k) ? TREND_NEG : TREND_DIM); }
  function goalState(g, snap) {
    var cur;
    if (g.k === "gdp") cur = snap.gdp;
    else if (g.k === "debtRatio") cur = snap.debtRatio;
    else cur = snap.dims[g.k] !== undefined ? snap.dims[g.k] : 0;
    var progress, met, label;
    if (g.k === "debtRatio") {
      var den = g.target - g.base, ratio = den !== 0 ? (cur - g.base) / den : (cur <= g.target ? 1 : 0);
      progress = den < 0 ? clamp(ratio, 0, 1.2) : (cur <= g.target ? 1 : 0);
      met = cur <= g.target + 1e-9;
      label = "当前 " + pct(cur) + " / 目标 " + pct(g.target);
    } else if (g.baseYear === undefined) {
      var d2 = g.target - g.base, r2 = d2 !== 0 ? (cur - g.base) / d2 : (cur === g.target ? 1 : 0);
      met = d2 > 0 ? cur >= g.target - 1e-9 : (d2 < 0 ? cur <= g.target + 1e-9 : true);
      progress = clamp(r2, 0, 1.2);
      label = g.k === "gdp" ? ("当前 " + fmtG(cur) + " / 目标 " + fmtG(g.target)) : ("当前 " + num1(cur) + " / 目标 " + num1(g.target));
    } else {
      var e = Math.max(0, (snap.y !== undefined ? snap.y : G.year) - g.baseYear);
      var excess, delta;
      if (g.k === "gdp") {
        excess = (g.base > 0 ? cur / g.base - 1 : 0) - TREND_GDP * e;
        delta = fin(g.delta, 0.02);
        progress = delta !== 0 ? clamp(excess / delta, 0, 1.2) : (excess >= 0 ? 1 : 0);
        met = excess >= delta - 1e-9;
        label = "当前 " + fmtG(cur) + "（较自然趋势超额 " + pct(excess) + "，目标 +" + (delta * 100).toFixed(1) + "%）";
      } else {
        var imp = isNegDim(g.k) ? -(cur - g.base) : (cur - g.base);
        var tr = fin(g.trend, trendOf(g.k));
        excess = imp - tr * e;
        delta = fin(g.delta, g.target - g.base);
        progress = delta !== 0 ? clamp(excess / delta, 0, 1.2) : (excess >= 0 ? 1 : 0);
        met = excess >= delta - 1e-9;
        label = "当前 " + num1(cur) + "（剔除自然趋势后超额 " + (excess >= 0 ? "+" : "") + num1(excess) + "，目标 +" + delta + "）";
      }
    }
    return { cur: cur, progress: progress, met: met, label: label };
  }
  function recalcGoal(g) {
    if (!g || g.baseYear === undefined || g.k === "debtRatio") return;
    var years = fin(g.planYears, 5);
    if (g.k === "gdp") g.target = r1(g.base * (1 + TREND_GDP * years + fin(g.delta, 0.02)));
    else {
      var tr = fin(g.trend, trendOf(g.k));
      g.target = clamp(r1(isNegDim(g.k) ? g.base - (tr * years + g.delta) : g.base + (tr * years + g.delta)), 5, 95);
    }
  }
  function policyEval(G, p, snap) {
    if (p.stage === "ended" && p.outcome === "论证未通过") {
      return p.result || { verdict: "论证未通过", progressAvg: 0, goals: [], achieved: 0, total: (p.goals || []).length };
    }
    var goals = (p.goals || []).map(function (g) {
      var st = goalState(g, snap);
      return { k: g.k, name: g.name, base: g.base, target: g.target, actual: st.cur, progress: r4(st.progress), met: st.met, label: st.label };
    });
    var sum = 0, achieved = 0;
    goals.forEach(function (g) { sum += clamp(g.progress, 0, 1.2); if (g.met) achieved++; });
    var avg = goals.length ? sum / goals.length : 0;
    var verdict = avg >= 0.95 ? "达成" : (avg >= 0.5 ? "部分达成" : "未达成");
    return { verdict: verdict, progressAvg: r4(avg), goals: goals, achieved: achieved, total: goals.length };
  }
  function evalForUI(G, p, snap, archived) {
    if (archived && p.result) return p.result;
    if (p.result && p.stage === "ended") return p.result;
    return p.lastEval || policyEval(G, p, snap);
  }
  function activeConflictMap(P, term) {
    var act = (term.policies || []).map(function (id) { return P.policies[id]; }).filter(isActive);
    var map = {};
    act.forEach(function (p) {
      var conf = (p.conflicts || []);
      if (!conf.length) return;
      var hits = [];
      act.forEach(function (q) {
        if (q.id === p.id) return;
        if (conf.indexOf(q.tplId) >= 0) hits.push(q.name);
      });
      if (hits.length) map[p.id] = { count: hits.length, names: hits };
    });
    return map;
  }
  function themeFit(themeId, x) {
    switch (themeId) {
      case "growth": return 0.55 * x.eco + 0.30 * x.finq + 0.15 * x.liv;
      case "livelihood": return 0.50 * x.liv + 0.30 * x.finq + 0.20 * x.eco;
      case "infra": return 0.45 * x.finq + 0.35 * x.eco + 0.20 * x.liv;
      case "green": return 0.50 * x.env + 0.30 * x.finq + 0.20 * x.liv;
      case "safety": return 0.50 * x.saf + 0.30 * x.finq + 0.20 * (100 - x.pet);
      case "reform": return 0.40 * x.finq + 0.35 * x.eco + 0.25 * (100 - x.pet);
      case "open": return 0.50 * x.eco + 0.35 * x.finq + 0.15 * x.liv;
      default: return 0.55 * x.liv + 0.25 * x.finq + 0.20 * x.eco;
    }
  }
  function needFactor(p, row) {
    var d = row.dims || {}, k;
    if (p.themeId === "livelihood" || p.themeId === "aging") k = "livelihood";
    else if (p.themeId === "green") k = "environment";
    else if (p.themeId === "safety") k = "safety";
    else if (p.themeId === "growth") k = "economy";
    else k = "finance";
    return (100 - fin(d[k], 50)) / 50;
  }
  function countStatuses(reg) {
    var c = {};
    Object.keys(reg || {}).forEach(function (name) { var s = reg[name].status || "pending"; c[s] = (c[s] || 0) + 1; });
    return c;
  }
  function statusSummaryTxt(p) {
    var c = countStatuses(p.regional);
    var keys = ["complete", "partial", "delayed", "adjusted", "paused", "pending"];
    var parts = [];
    keys.forEach(function (k) { if (c[k]) parts.push(STATUS_N[k] + " " + c[k] + " 省"); });
    return parts.join("、") || "暂无";
  }

  /* ============================================================
     六、政策立项：提出 → 论证 → 批准 → 实施（或论证未通过结束）
     ============================================================ */
  function initRegional(G, term, p) {
    p.regional = {};
    rows(G).forEach(function (row) { p.regional[row.name] = blankRegion(); });
  }

  function createPolicy(G, term, tpl, themeId, snap, via) {
    var P = G.policy;
    P.seq = (P.seq || 0) + 1;
    var id = "pol" + P.seq + "_" + tpl.id;
    var revenue = Math.max(1, snap.rev);
    var need = Math.round(revenue * fin(tpl.rate, 0.003));
    var durY = fin(tpl.dur, 5);
    var baseGoals = (tpl.goals || []).map(function (g) {
      var base, goal;
      if (g.k === "gdp") {
        base = snap.gdp;
        goal = { k: "gdp", name: "全国 GDP 总量", base: r1(base), target: 0, delta: g.delta, baseYear: G.year, planYears: durY, trend: TREND_GDP };
      } else {
        base = snap.dims[g.k] !== undefined ? snap.dims[g.k] : 50;
        goal = { k: g.k, name: DIM_NAME[g.k] || g.k, base: r1(base), target: 0, delta: g.delta, baseYear: G.year, planYears: durY, trend: trendOf(g.k) };
      }
      recalcGoal(goal);
      return goal;
    });
    var p = {
      id: id, tplId: tpl.id, name: tpl.name, themeId: themeId, dept: tpl.dept, lead: tpl.lead || "",
      background: tpl.background, scope: "全国（按各省财力与匹配度差异化落实）",
      budgetNeed: need, budgetAlloc: 0, spent: 0, yearSpend: 0,
      cycle: { startYear: term.startYear, startAbs: absYOf(G, G.year), endYear: term.endYear, durationYears: tpl.dur || 5, lagYears: tpl.lag || 1 },
      stage: "proposed", createdYear: G.year, createdAbs: absYOf(G, G.year), termIdx: term.idx,
      goals: baseGoals, metrics: {}, records: [], costs: { budgetNeed: need, budgetAlloc: 0, spent: 0, revenueShare: r4(need / revenue) },
      risks: [tpl.side || ("风险系数 " + (tpl.risk || 0.35))],
      risk: fin(tpl.risk, 0.35), talent: fin(tpl.talent, 0.5), lag: fin(tpl.lag, 1), dur: fin(tpl.dur, 5),
      adjustCond: tpl.adjustCond, exitCond: tpl.exitCond, related: (tpl.related || []).slice(), conflicts: (tpl.conflicts || []).slice(),
      regional: {}, age: 0, yearLog: [], adjustments: [], inherit: null, result: null,
      lastExec: 0, lastEval: null, effect: tpl.effect || {}, via: via || "program"
    };
    addRecord(G, p, "提出", "由" + tpl.dept + "牵头提出，列为第" + displayTerm(G, term.idx) + "届施政纲领备选政策。背景：" + tpl.background);
    var capShare = fin(term.leader && term.leader.budgetCapShare, 0.05);
    var committed = 0;
    (term.policies || []).forEach(function (pid) { var q = P.policies[pid]; if (q && isActive(q)) committed += fin(q.budgetAlloc, 0); });
    var avail = Math.max(0, revenue * capShare - committed);
    var debtHigh = snap.debtRatio > 0.50;
    var pass = true, alloc = 0, reviewTxt = "";
    if (debtHigh && fin(tpl.rate, 0.003) >= 0.005) {
      pass = false;
      reviewTxt = "论证未通过：全国政府债务率 " + pct(snap.debtRatio) + " 已超过 50% 警戒线，年度投入需求约 " + fmtWan(need) + " 过大，本届暂不上马高投入项目。";
    } else if (avail < need * 0.4) {
      pass = false;
      reviewTxt = "论证未通过：年度可用财力空间约 " + fmtWan(avail) + "，不足政策年度需求 " + fmtWan(need) + " 的 40%；财政质量 " + num1(snap.dims.finance) + " 分，需先化解债务或压缩其他项目。";
    } else if (avail < need) {
      alloc = Math.round(avail);
      reviewTxt = "论证通过但预算打折：年度需求 " + fmtWan(need) + "，可用空间仅 " + fmtWan(avail) + "，按 " + Math.round(avail / need * 100) + "% 安排，执行可能延迟。";
    } else {
      alloc = Math.round(need);
      reviewTxt = "论证通过：年度需求 " + fmtWan(need) + " 占全国财政收入 " + pct(need / revenue) + "，在年度政策预算空间 " + fmtWan(avail) + " 之内；财政质量 " + num1(snap.dims.finance) + " 分、债务率 " + pct(snap.debtRatio) + "，具备启动条件。";
    }
    p.reviewTxt = reviewTxt;
    addRecord(G, p, "论证", reviewTxt);
    if (!pass) {
      p.stage = "ended"; p.outcome = "论证未通过"; p.endedYear = G.year;
      addRecord(G, p, "结束", "论证未通过，不进入实施，本年度不安排预算。");
      p.result = { verdict: "论证未通过", progressAvg: 0, goals: [], achieved: 0, total: p.goals.length, spent: 0, alloc: 0, years: 0 };
      p.lastEval = p.result;
    } else {
      p.budgetAlloc = alloc;
      addRecord(G, p, "批准", "经政务院常务会议审议，批准列入本届施政纲领；年度预算安排 " + fmtWan(alloc) + "，周期 " + p.dur + " 年，见效滞后期 " + p.lag + " 年。");
      p.stage = "implementing";
      addRecord(G, p, "实施", "进入实施阶段：由" + tpl.dept + "下达年度计划，各省按财力与条件编报落实安排。");
      initRegional(G, term, p);
      try { if (root.HX && root.HX.live && root.HX.live.fromPolicy) root.HX.live.fromPolicy(G, p); } catch (eLv) { }
    }
    p.costs.budgetAlloc = p.budgetAlloc;
    p.costs.spent = p.spent;
    p.costs.revenueShare = r4(p.budgetAlloc / revenue);
    P.policies[id] = p;
    P.order.push(id);
    return p;
  }

  /* ============================================================
     七、政策调整 / 暂停 / 恢复 / 终止
     ============================================================ */
  function adjustPolicy(G, p, by, why) {
    if (!p || p.stage === "ended") return false;
    p.adjustCount = (p.adjustCount || 0) + 1;
    p.stage = "adjusting";
    p.adjustYear = G.year;
    p.budgetAlloc = Math.max(0, Math.round(fin(p.budgetAlloc, 0) * 0.85));
    (p.goals || []).forEach(function (g) {
      if (g.baseYear !== undefined) g.delta = r1(fin(g.delta, 0) * 0.85);
      if (g.k === "gdp") g.target = r1(g.base + (g.target - g.base) * 0.85);
      else g.target = clamp(r1(g.base + (g.target - g.base) * 0.85), 5, 95);
      recalcGoal(g);
    });
    p.costs.budgetAlloc = p.budgetAlloc;
    push(p.adjustments || (p.adjustments = []), { y: absYOf(G, G.year), g: G.year, by: by || "系统", why: why || "" }, 20);
    addRecord(G, p, "调整", (by ? ("【" + by + "】") : "") + (why || "执行偏离预期") + "；年度预算压减 15%，目标下调一档，调整后继续实施。");
    return true;
  }
  function pausePolicy(G, p, by, why) {
    if (!p || p.stage === "ended" || p.stage === "paused") return false;
    p.stage = "paused";
    p.pause = { y: absYOf(G, G.year), g: G.year, by: by || "系统", why: why || "" };
    addRecord(G, p, "暂停", (by ? ("【" + by + "】") : "") + (why || "条件不具备") + "；年度预算停止拨付，已建成部分与已发生记录保留。");
    return true;
  }
  function resumePolicy(G, p, by, why) {
    if (!p || p.stage !== "paused") return false;
    p.stage = "implementing";
    p.pause = null;
    addRecord(G, p, "恢复实施", (by ? ("【" + by + "】") : "") + (why || "条件好转，恢复实施") + "。");
    return true;
  }
  function terminatePolicy(G, p, by, why, outcome) {
    if (!p || p.stage === "ended") return false;
    var snap = snapshot(G);
    if (!p.result || p.outcome === "论证未通过") p.result = p.result || policyEval(G, p, snap);
    p.stage = "ended";
    p.outcome = outcome || "经决策终止";
    p.endedYear = G.year;
    addRecord(G, p, "结束", (by ? ("【" + by + "】") : "") + (why || "经决策终止") + "；未支用预算不再拨付，已投入形成的资产与历史记录保留。");
    return true;
  }

  /* ============================================================
     八、年度推进（幂等：每年只结算一次）
     ============================================================ */
  var POL_GDP_CAP = 0.008;
  function applyPolicyEffect(G, p, row, mult) {
    var eff = p.effect || {}, rd = row.dims || (row.dims = {});
    DIMS.forEach(function (k) {
      var v = fin(eff[k], 0);
      if (!v) return;
      var imp = (isNegDim(k) ? -v : v) * mult;
      rd[k] = clamp(fin(rd[k], 50) + imp, 18, 90);
    });
    if (eff.gdpPct) {
      /* 同一地区同一年，所有在施政策的 GDP 额外增速合计封顶 0.8%（0.21.1）：
         单项政策照常有用，头三项基本足额，再往上边际递减——不至于每多推一项就永久多涨一截，
         三十多年后本国占世界的比例被政策一项项顶到四分之一。 */
      var stG = (row._polG && row._polG.y === G.year) ? row._polG : (row._polG = { y: G.year, v: 0 });
      var useG = Math.max(0, Math.min(eff.gdpPct * mult, POL_GDP_CAP - stG.v));
      stG.v += useG;
      if (useG > 0) row.gdp = Math.round(clamp(fin(row.gdp, 0) * (1 + useG), 0, 1e9) * 10) / 10;
    }
    if (eff.popPct) row.pop = Math.round(clamp(fin(row.pop, 0) * (1 + eff.popPct * mult), 0, 1e9) * 10) / 10;
    if (eff.debtReduce) {
      var L = row.ledger || (row.ledger = {});
      if (L.debt !== undefined) L.debt = Math.max(0, Math.round(L.debt - fin(row.gdp, 0) * 10000 * eff.debtReduce * mult));
    }
    var prov = (root.WORLD && root.WORLD.province) || "";
    if (row.name === prov && G.local) {
      DIMS.forEach(function (k) {
        if (G.local[k] === undefined) return;
        var v = fin(eff[k], 0);
        if (!v) return;
        var imp = (isNegDim(k) ? -v : v) * mult * 0.45;
        G.local[k] = clamp(G.local[k] + imp, 4, 92);
      });
    }
  }

  function tick(G, reports) {
    var P = ensure(G);
    if (!P) return;
    if (P.lastYear === G.year) return;
    var term = P.terms[P.terms.length - 1];
    var rs = rows(G);
    if (!term || !rs.length) { P.lastYear = G.year; return; }
    rs.forEach(function (row) { delete row._polG; });   /* 政策 GDP 增速的本年累计（见 applyPolicyEffect），年初清零、不入长期状态 */
    var evEvery = every();
    var doneYears = clamp(G.year - fin(term.entryYear, term.startYear), 0, evEvery);
    var events = [];

    var act0 = (term.policies || []).map(function (id) { return P.policies[id]; }).filter(isActive);
    act0.forEach(function (p) {
      if (p.stage === "adjusting" && p.adjustYear < G.year) {
        p.stage = "implementing";
        addRecord(G, p, "实施", "调整方案执行满一年，转回常态化实施。");
      }
    });
    var active = (term.policies || []).map(function (id) { return P.policies[id]; }).filter(isActive);
    var conflictMap = activeConflictMap(P, term);
    var snap0 = snapshot(G);
    var remCap = {};
    rs.forEach(function (row) {
      var L = row.ledger || {};
      var rev = fin(L.revenue, fin(row.gdp, 0) * 10000 * 0.175 * 0.95);
      remCap[row.name] = Math.max(0, rev * 0.075);
    });

    active.forEach(function (p) {
      p.conflictMul = 1;
      var cf = conflictMap[p.id];
      if (cf && cf.count > 0) p.conflictMul = Math.max(0.72, 1 - 0.12 * cf.count);
      if (cf && cf.count > 0 && p.conflictLogged !== term.idx) {
        p.conflictLogged = term.idx;
        addRecord(G, p, "评估", "与《" + cf.names.join("》《") + "》目标存在冲突（支持与约束相抵），执行效率按 " + Math.round(p.conflictMul * 100) + "% 折减。");
      }
      p.age = fin(p.age, 0) + 1;
      var planAnnual = fin(p.budgetAlloc, 0);
      var weights = {}, wsum = 0;
      rs.forEach(function (row) {
        var reg = p.regional[row.name] || (p.regional[row.name] = blankRegion());
        var w = Math.max(fin(row.pop, 1), 1) * (1 + 0.35 * needFactor(p, row)) * fin(reg.allocMul, 1) * fin(reg.intensity, 1);
        weights[row.name] = w; wsum += w;
      });
      var spend = 0, execSum = 0, popSum = 0;
      rs.forEach(function (row) {
        var reg = p.regional[row.name];
        var share = wsum > 0 ? weights[row.name] / wsum : 0;
        var planned = Math.round(planAnnual * share);
        var cap = Math.max(0, remCap[row.name] || 0);
        var pay = Math.min(planned, cap);
        var budgetFit = planned > 0 ? pay / planned : 0;
        remCap[row.name] = cap - pay;
        var rd = row.dims || {};
        var eco = fin(rd.economy, 50), finq = fin(rd.finance, 50), liv = fin(rd.livelihood, 50);
        var env = fin(rd.environment, 50), saf = fin(rd.safety, 50), pet = fin(rd.petition, 50), sen = fin(rd.sentiment, 50);
        var g = fin(row.gdp, 1);
        var debt = fin((row.ledger || {}).debt, g * 10000 * 0.30);
        var dr = debt / Math.max(1, g * 10000);
        var fit = themeFit(p.themeId, { eco: eco, finq: finq, liv: liv, env: env, saf: saf, pet: pet, sen: sen }) / 100;
        var capability = 0.32 * (finq / 70) + 0.24 * (eco / 70) + 0.20 * (liv / 70) + 0.24 * fit;
        var debtPen = Math.max(0, dr - 0.45) * 1.6;
        var nz = noise(fin(G.seed, 0) + "|" + p.id + "|" + row.name + "|" + G.year) * 0.05;
        var execBonus = fin(reg.execBonus, 0);
        var raw = capability * 1.25 - debtPen + execBonus + nz;
        var exec = clamp(raw * budgetFit, 0, 1.05);
        var st, reason;
        if (dr > 0.55 && pay < planned * 0.9) {
          st = "paused"; exec = 0;
          reason = "政府债务率 " + pct(dr) + " 超过 55% 警戒线，年度到位资金仅 " + pct(budgetFit) + "，本省暂缓执行。";
        } else if (budgetFit < 0.55) {
          st = "delayed"; exec = clamp(exec * 0.55, 0, 1.05);
          reason = "年度可用财力不足：计划 " + fmtWan(planned) + "，实际到位 " + fmtWan(pay) + "（" + pct(budgetFit) + "），执行推迟。";
        } else if (raw < 0.52) {
          st = "partial"; exec = clamp(exec * 0.78, 0, 1.05);
          reason = "财力与配套能力偏弱：财政质量 " + num1(finq) + " 分、经济活力 " + num1(eco) + " 分、债务率 " + pct(dr) + "，仅完成计划的一部分。";
        } else if (fit < 0.52) {
          st = "adjusted"; exec = clamp(exec * 0.82, 0, 1.05);
          reason = "本省条件与政策主方向匹配度偏低（匹配度 " + Math.round(fit * 100) + " 分），结合本地重点调整实施，执行打八折。";
        } else {
          st = "complete"; exec = clamp(exec, 0, 1.05);
          reason = "财力、产业与人才条件较好（财政质量 " + num1(finq) + " 分、匹配度 " + Math.round(fit * 100) + " 分），按计划落实。";
        }
        reg.status = st; reg.reason = reason; reg.exec = r4(exec); reg.spend = pay; reg.alloc = planned;
        reg.budgetFit = r4(budgetFit); reg.year = absYOf(G, G.year);
        if (pay > 0) {
          var L = row.ledger || (row.ledger = {});
          L.queueSpend = fin(L.queueSpend, 0) + pay;
        }
        spend += pay; execSum += exec * Math.max(fin(row.pop, 1), 1); popSum += Math.max(fin(row.pop, 1), 1);
        if (p.age > p.lag && exec > 0) {
          if (!p.effectFromYear) { p.effectFromYear = G.year; p.effectFromAbs = absYOf(G, G.year); }
          var ramp = clamp(0.55 + 0.45 * ((p.age - p.lag) / Math.max(1, p.dur - p.lag)), 0.55, 1);
          applyPolicyEffect(G, p, row, exec * ramp * p.conflictMul);
        }
      });
      var avgExec = popSum > 0 ? execSum / popSum : 0;
      p.lastExec = r4(avgExec);
      p.yearSpend = spend;
      if (spend > 0 && !p.firstSpendYear) { p.firstSpendYear = G.year; p.firstSpendAbs = absYOf(G, G.year); }
      p.spent = fin(p.spent, 0) + spend;
      p.costs.spent = p.spent;
      p.metrics.last = { y: absYOf(G, G.year), avgExec: r4(avgExec), spend: spend };
      push(p.yearLog || (p.yearLog = []), {
        y: absYOf(G, G.year), g: G.year, exec: r4(avgExec), spend: spend, planned: planAnnual,
        statuses: countStatuses(p.regional)
      }, 14);
      addRecord(G, p, "实施", "本年度（" + absYOf(G, G.year) + "年）执行：平均执行率 " + Math.round(avgExec * 100) + "%，预算到位 " + fmtWan(spend) + "／计划 " + fmtWan(planAnnual) + "；省份状态：" + statusSummaryTxt(p) + "。");
    });

    if (root.syncNationalTotals) { try { root.syncNationalTotals(); } catch (e) {} }
    var snap = snapshot(G);
    var hist = P.history || (P.history = []);
    var prev = hist.length ? hist[hist.length - 1] : null;
    if (prev && prev.y !== G.year) {
      snap.growth = prev.gdp > 0 ? (snap.gdp / prev.gdp - 1) : null;
      snap.popGrowth = prev.pop > 0 ? (snap.pop / prev.pop - 1) : null;
    } else if (prev) {
      snap.growth = prev.growth; snap.popGrowth = prev.popGrowth;
    }
    push(hist, { y: G.year, absY: snap.absY, gdp: snap.gdp, pop: snap.pop, debt: snap.debt, rev: snap.rev, dims: snap.dims, debtRatio: snap.debtRatio, growth: snap.growth, popGrowth: snap.popGrowth }, 90);

    active.forEach(function (p) {
      p.lastEval = policyEval(G, p, snap);
      p.lastEvalState = { y: G.year, absY: snap.absY };
      var goalDim = null, goalChg = null;
      (p.goals || []).forEach(function (gd) {
        if (!goalDim && gd.k && gd.k !== "gdp" && gd.k !== "debtRatio" && snap.dims && snap.dims[gd.k] !== undefined) goalDim = gd;
      });
      if (goalDim) goalChg = { k: goalDim.k, name: DIM_NAME[goalDim.k] || goalDim.name, delta: r1(fin(snap.dims[goalDim.k], 0) - fin(goalDim.base, 0)) };
      p.lastTransmit = {
        y: absYOf(G, G.year), g: G.year, budget: fin(p.yearSpend, 0),
        projects: ((TPL[p.tplId] || {}).projects || []).length,
        pop: snap.pop, popGrowth: snap.popGrowth,
        goalChg: goalChg,
        service: snap.dims ? { livelihood: r1(snap.dims.livelihood), environment: r1(snap.dims.environment), safety: r1(snap.dims.safety) } : null
      };
    });

    if (doneYears === 3 && !term.midReview) {
      try { buildMidReview(G, term, snap, reports); } catch (e) {}
    }

    active.forEach(function (p) {
      if (!isActive(p)) return;
      var ev = p.lastEval || policyEval(G, p, snap);
      var yl = p.yearLog || [];
      var l1 = yl.length >= 1 ? yl[yl.length - 1].exec : 1;
      var l2 = yl.length >= 2 ? yl[yl.length - 2].exec : l1;
      var th = fin(term.leader && term.leader.adjustThreshold, 0.47);
      if (p.age >= 2 && l1 < th && l2 < th && p.stage !== "adjusting") {
        var why = "连续两年平均执行率 " + Math.round(l2 * 100) + "%、" + Math.round(l1 * 100) + "% 低于本届门槛 " + Math.round(th * 100) + "%（" + statusSummaryTxt(p) + "）";
        if (p.adjustCount >= 1 && (l1 < 0.32 || !(term.leader && term.leader.inheritTolerance >= 0.5))) {
          if (pausePolicy(G, p, "系统评估", why)) events.push("《" + p.name + "》暂停实施");
        } else {
          if (adjustPolicy(G, p, "系统评估", why)) events.push("《" + p.name + "》转入调整");
        }
      } else if (p.age >= fin(p.dur, 5) && ev.verdict === "达成" && ev.achieved >= ev.total && isActive(p)) {
        p.result = ev;
        p.stage = "ended"; p.outcome = "目标达成，如期收官"; p.endedYear = G.year;
        addRecord(G, p, "结束", "目标达成（平均进度 " + Math.round(ev.progressAvg * 100) + "%），如期收官，资金不再拨付，成果长期保留。");
        events.push("《" + p.name + "》目标达成收官");
      }
    });

    P.lastYear = G.year;
    var actN = active.length;
    if (reports && reports.push) {
      var totPlan = 0, totSpend = 0;
      active.forEach(function (p) { totPlan += fin(p.budgetAlloc, 0); totSpend += fin(p.yearSpend, 0); });
      var line = "【时代政策】第" + displayTerm(G, term.idx) + "届第 " + doneYears + " 年：实施 " + actN + " 项，年度预算到位 " + fmtWan(totSpend) + "／计划 " + fmtWan(totPlan);
      if (term.midReview && term.midReview.g === G.year) line += "；届中评估结论：" + term.midReview.verdict;
      if (events.length) line += "；" + events.join("；");
      reports.push(line + "。");
    }
    events.forEach(function (t) { annal("政事", t); });
    return P;
  }

  /* ============================================================
     九、届中评估
     ============================================================ */
  function buildMidReview(G, term, snap, reports) {
    var P = G.policy;
    var ids = term.policies || [];
    var planned = 0, spent = 0, goalSum = 0, goalN = 0;
    var activeRows = [];
    ids.forEach(function (id) {
      var p = P.policies[id]; if (!p) return;
      (p.yearLog || []).forEach(function (l) { planned += fin(l.planned, 0); spent += fin(l.spend, 0); });
      if (p.stage === "ended" && p.outcome === "论证未通过") return;
      var ev = p.lastEval || policyEval(G, p, snap);
      goalSum += clamp(ev.progressAvg, 0, 1.2); goalN++;
      activeRows.push({ p: p, ev: ev });
    });
    var goalAvg = goalN ? goalSum / goalN : 0;
    var issues = [];
    var adjustments = [];
    activeRows.forEach(function (x) {
      if (isActive(x.p) && x.ev.progressAvg < 0.40) issues.push("《" + x.p.name + "》目标进度仅 " + Math.round(x.ev.progressAvg * 100) + "%（" + x.ev.verdict + "）");
    });
    if (planned > 0 && spent / planned < 0.85) issues.push("预算到位率 " + Math.round(spent / planned * 100) + "%（实际 " + fmtWan(spent) + "／计划 " + fmtWan(planned) + "），多省财力不匹配");
    var debtDelta = fin(snap.debtRatio, 0) - fin(term.accession && term.accession.debtRatio, 0);
    if (debtDelta > 0.015) issues.push("债务率较接任上升 " + (debtDelta * 100).toFixed(1) + " 个百分点（" + pct(term.accession.debtRatio) + " → " + pct(snap.debtRatio) + "）");
    var cf = activeConflictMap(P, term);
    Object.keys(cf).forEach(function (pid) {
      var p = P.policies[pid];
      if (p) issues.push("《" + p.name + "》与《" + cf[pid].names.join("》《") + "》目标冲突，执行效率折减");
    });
    var worst = null;
    activeRows.forEach(function (x) {
      if (!isActive(x.p)) return;
      if (x.ev.progressAvg < 0.55 && (!worst || x.ev.progressAvg < worst.ev.progressAvg)) worst = x;
    });
    if (worst) {
      var why = "届中评估认定目标进度 " + Math.round(worst.ev.progressAvg * 100) + "% 低于预期（" + worst.ev.verdict + "；" + statusSummaryTxt(worst.p) + "）";
      if (adjustPolicy(G, worst.p, "届中评估", why)) adjustments.push("《" + worst.p.name + "》：预算压减 15%，目标下调一档，转为调整后继续实施。");
      worst.ev = worst.p.lastEval || policyEval(G, worst.p, snap);
    }
    var verdict = (issues.length <= 1 && goalAvg >= 0.5) ? "总体符合预期" : (goalAvg >= 0.30 ? "执行慢于预期，已作调整" : "明显偏离目标，需压减或暂停");
    var mr = {
      y: absYOf(G, G.year), g: G.year, label: "届中评估（第 3 年结算后）", verdict: verdict,
      goalAvg: r4(goalAvg), budgetExec: r4(planned > 0 ? spent / planned : 0), planned: planned, spent: spent,
      issues: issues, adjustments: adjustments,
      policyRows: activeRows.map(function (x) {
        return { id: x.p.id, name: x.p.name, stage: STAGE_N[x.p.stage] || x.p.stage, progress: r4(x.ev.progressAvg), verdict: x.ev.verdict, exec: x.p.lastExec, spent: x.p.spent || 0 };
      })
    };
    term.midReview = mr;
    var txt = "第" + displayTerm(G, term.idx) + "届" + mr.label + "：" + verdict + "；平均目标进度 " + Math.round(goalAvg * 100) + "%，预算到位率 " + Math.round(mr.budgetExec * 100) + "%；问题 " + issues.length + " 项，调整 " + adjustments.length + " 项。";
    pushLog(P, "review", txt, G);
    annal("政事", txt);
    if (reports && reports.push) reports.push("【时代政策】" + txt + (issues.length ? (" 主要问题：" + issues.slice(0, 2).join("；")) : ""));
    return mr;
  }

  /* ============================================================
     十、任期总结与新旧交替
     ============================================================ */
  function closeTerm(G, term, reports) {
    var P = G.policy;
    if (!P || !term || term.summary) return term && term.summary;
    var snap = snapshot(G);
    var start = term.accession || snap;
    var results = [], achievements = [], shortfalls = [], legacy = [];
    var planned = 0, spent = 0;
    (term.policies || []).forEach(function (pid) {
      var p = P.policies[pid]; if (!p) return;
      var ev;
      if (p.stage === "ended" && p.outcome === "论证未通过") {
        ev = p.result || { verdict: "论证未通过", progressAvg: 0, goals: [], achieved: 0, total: 0 };
      } else if (isActive(p) || p.stage === "adjusting") {
        ev = policyEval(G, p, snap);
        p.result = { verdict: ev.verdict, progressAvg: ev.progressAvg, goals: ev.goals, achieved: ev.achieved, total: ev.total, spent: p.spent || 0, alloc: p.budgetAlloc || 0, years: p.age || 0 };
        p.pendInherit = true;
        addRecord(G, p, "评估", "第" + displayTerm(G, term.idx) + "届期末评估：目标" + ev.verdict + "（平均进度 " + Math.round(ev.progressAvg * 100) + "%），累计支出 " + fmtWan(p.spent || 0) + "；未完结事项交下届接续决定。");
      } else {
        ev = p.result || policyEval(G, p, snap);
        p.result = ev;
      }
      (p.yearLog || []).forEach(function (l) { planned += fin(l.planned, 0); spent += fin(l.spend, 0); });
      var pr = clamp(fin(ev.progressAvg, 0), 0, 1);
      results.push({
        id: p.id, name: p.name, tplId: p.tplId, themeId: p.themeId, stage: p.stage, outcome: p.outcome || "",
        verdict: ev.verdict || "", progress: r4(ev.progressAvg || 0), achieved: ev.achieved || 0, total: ev.total || 0,
        spent: p.spent || 0, alloc: p.budgetAlloc || 0, years: p.age || 0
      });
      if (p.stage === "ended" && p.outcome === "论证未通过") { shortfalls.push("《" + p.name + "》论证未通过：" + (p.reviewTxt || "财力或条件不满足")); return; }
      if ((ev.verdict === "达成" || pr >= 0.6) && p.outcome !== "经决策终止" && p.outcome !== "交接终止") {
        achievements.push("《" + p.name + "》" + (ev.verdict || "") + "（进度 " + Math.round(pr * 100) + "%，支出 " + fmtWan(p.spent || 0) + "）");
      } else {
        shortfalls.push("《" + p.name + "》" + (ev.verdict || "未达成") + "（进度 " + Math.round(pr * 100) + "%）" + (p.outcome ? ("；" + p.outcome) : ""));
      }
      if (isActive(p)) legacy.push("《" + p.name + "》尚未完结（进度 " + Math.round(pr * 100) + "%），交下届决定去留");
      if (p.stage === "paused") legacy.push("《" + p.name + "》处于暂停状态：" + (p.pause && p.pause.why ? p.pause.why : "待条件好转"));
      if (p.stage === "ended" && (p.outcome === "经决策终止" || p.outcome === "交接终止")) legacy.push("《" + p.name + "》已终止：" + p.outcome);
    });
    var gdpBefore = fin(start.gdp, 0), gdpAfter = fin(snap.gdp, 0);
    var gdpChg = gdpBefore > 0 ? (gdpAfter / gdpBefore - 1) * 100 : 0;
    var dimsBefore = start.dims || {}, dimsAfter = snap.dims || {};
    var debtDelta = fin(snap.debtRatio, 0) - fin(start.debtRatio, 0);
    if (debtDelta > 0.015) legacy.push("政府债务率由 " + pct(start.debtRatio) + " 升至 " + pct(snap.debtRatio) + "（+" + (debtDelta * 100).toFixed(1) + " 个百分点），付息压力留给下届");
    if (gdpChg < 10) shortfalls.push("任期内全国 GDP 累计增长 " + gdpChg.toFixed(1) + "%（" + fmtG(gdpBefore) + " → " + fmtG(gdpAfter) + "），低于五年扩张预期");
    else achievements.push("任期内全国 GDP 累计增长 " + gdpChg.toFixed(1) + "%（" + fmtG(gdpBefore) + " → " + fmtG(gdpAfter) + "）");
    var topT = term.themes && term.themes[0];
    if (topT && topT.keyDims) {
      topT.keyDims.forEach(function (k) {
        var before = fin(dimsBefore[k], 0), after = fin(dimsAfter[k], 0);
        if ((isNegDim(k) && after > 47) || (!isNegDim(k) && after < 54)) {
          legacy.push("主线主题「" + topT.name + "」对应的" + (DIM_NAME[k] || k) + "现为 " + num1(after) + " 分（任初 " + num1(before) + " 分），结构性短板仍在");
        }
      });
    }
    var adopted = results.filter(function (r) { return r.verdict !== "论证未通过"; });
    var avgProg = adopted.length ? adopted.reduce(function (a, b) { return a + clamp(b.progress, 0, 1); }, 0) / adopted.length : 0;
    var verdict = avgProg >= 0.65 ? "总体达标" : (avgProg >= 0.4 ? "部分达标" : "未达预期");
    var goalsMet = results.filter(function (r) { return r.verdict === "达成"; }).length;
    var pjAct = 0, pjDone = 0;
    (G.projects || []).forEach(function (p) { if (p && p.done) pjDone++; else if (p) pjAct++; });
    var fcDone = 0, fcIng = 0;
    ((G.hxFac && G.hxFac.list) || []).forEach(function (f) { if (!f) return; if (f.st === "done") fcDone++; else if (f.st === "ing") fcIng++; });
    var summary = {
      y: absYOf(G, G.year), g: G.year, verdict: verdict,
      gdpBefore: gdpBefore, gdpAfter: gdpAfter, gdpChg: r1(gdpChg),
      debtRatioBefore: start.debtRatio, debtRatioAfter: snap.debtRatio,
      dimsBefore: dimsBefore, dimsAfter: dimsAfter,
      budget: { planned: planned, spent: spent, exec: planned > 0 ? r4(spent / planned) : 0 },
      policies: results, achievements: achievements, shortfalls: shortfalls, legacy: legacy, inherited: [],
      stocks: { projectsActive: pjAct, projectsDone: pjDone, facDone: fcDone, facIng: fcIng },
      impact: "本届形成的产能、设施、制度与支出责任随换届保留，不因人事更替清零；任内已花预算 " + fmtWan(spent) +
        "。离任移交存量：在建项目 " + pjAct + " 个、已完工 " + pjDone + " 个；辖区设施已竣工 " + fcDone + " 处、在建 " + fcIng + " 处。"
    };
    term.summary = summary;
    term.endSnap = cloneSnap(snap);
    var txt = "第" + displayTerm(G, term.idx) + "届任期总结（" + term.absStart + "–" + term.absEnd + "）：" + verdict + "；政策目标达成 " + goalsMet + "／" + adopted.length + " 项，GDP 累计 " + gdpChg.toFixed(1) + "%，债务率 " + pct(start.debtRatio) + "→" + pct(snap.debtRatio) + "，遗留问题 " + legacy.length + " 项。";
    pushLog(P, "term", txt, G);
    annal("政事", txt);
    if (reports && reports.push) reports.push("【时代政策】" + txt);
    return summary;
  }

  function legacyOf(G, term, snap, leader) {
    var P = G.policy || {};
    var pAct = 0, pDone = 0;
    (G.projects || []).forEach(function (p) { if (p && p.done) pDone++; else if (p) pAct++; });
    var fDone = 0, fIng = 0;
    ((G.hxFac && G.hxFac.list) || []).forEach(function (f) { if (!f) return; if (f.st === "done") fDone++; else if (f.st === "ing") fIng++; });
    var fb = 0, fbPol = 0;
    Object.keys(P.policies || {}).forEach(function (id) {
      var q = P.policies[id]; if (!q || fin(q.termIdx, 0) >= term.idx || !q.regional) return;
      var any = 0;
      Object.keys(q.regional).forEach(function (pn) {
        var r = q.regional[pn];
        if (r && fin(r.feedback, 0) > 0) { fb += fin(r.feedback, 0); any++; }
      });
      if (any) fbPol++;
    });
    var prev = (P.terms || []).filter(function (t) { return t.idx === term.idx - 1; })[0];
    var prevLeader = prev && prev.leader ? prev.leader.name : "";
    var low = DIMS.map(function (k) { return { k: k, v: fin(snap.dims[k], 50) }; }).sort(function (a, b) { return a.v - b.v; }).slice(0, 2);
    return {
      projectsActive: pAct, projectsDone: pDone, facDone: fDone, facIng: fIng,
      feedbackCount: Math.round(fb), feedbackPolicies: fbPol,
      prevLeader: prevLeader, leaderChanged: prevLeader ? (prevLeader !== leader.name) : true,
      lowDims: low.map(function (x) { return { k: x.k, name: DIM_NAME[x.k], v: r1(x.v) }; })
    };
  }
  function buildProgram(G, term, themes, snap, leader) {
    var t0 = themes[0] || {}, t1 = themes[1] || {};
    var title = (leader.style || "统筹") + "·" + (t0.short || "施政") + (t1.short ? ("+" + t1.short) : "");
    var legacy = legacyOf(G, term, snap, leader);
    var background = "第" + displayTerm(G, term.idx) + "届中央领导集体于 " + term.absStart + " 年接任。接任底账：全国 GDP " +
      fmtG(snap.gdp) + "、人口 " + fmtPop(snap.pop) + "，政府债务率 " + pct(snap.debtRatio) +
      "，经济活力 " + num1(snap.dims.economy) + "、财政质量 " + num1(snap.dims.finance) + "、民生保障 " + num1(snap.dims.livelihood) +
      "、生态环境 " + num1(snap.dims.environment) + "、平安建设 " + num1(snap.dims.safety) + "、治理压力 " + num1(snap.dims.petition) +
      "、口碑压力 " + num1(snap.dims.sentiment) + "；在册企业 " + snap.ents + " 家（存活 " + snap.entAlive + " 家）；" +
      (snap.growth !== null && snap.growth !== undefined ? ("上年 GDP 增速 " + pct(snap.growth) + "。") : "首年接任，无上年同比。") +
      " 上届移交存量：在建项目 " + legacy.projectsActive + " 个、已完工 " + legacy.projectsDone + " 个；辖区公共服务设施已竣工 " + legacy.facDone +
      " 处、在建 " + legacy.facIng + " 处；上届政策累计地方反馈 " + legacy.feedbackCount + " 次（涉及 " + legacy.feedbackPolicies + " 项）；" +
      (legacy.prevLeader ? ("上一届领导集体：" + legacy.prevLeader + (legacy.leaderChanged ? "（本届换任）" : "（连任）")) : "接续既有国史，开局前政策交接见国家编年史") +
      "；接任短板：" + legacy.lowDims.map(function (x) { return x.name + " " + num1(x.v) + " 分"; }).join("、") + "。";
    var tasks = themes.map(function (t, i) { return "任务" + (i + 1) + "（" + t.type + "）：" + t.task + "（依据：" + t.why + "）"; });
    tasks.push("交接任务：承接在建项目 " + legacy.projectsActive + " 个与在建设施 " + legacy.facIng + " 处，优先补齐" +
      legacy.lowDims.map(function (x) { return x.name; }).join("、") + "短板" +
      (legacy.feedbackCount > 0 ? ("，回应上届收集的 " + legacy.feedbackCount + " 条地方反馈") : "") + "。");
    var philosophy = "执政路数：" + (leader.traits || []).slice(0, 3).map(function (x) { return x.n; }).join("、") +
      "。发展理念：" + (t0.id === "growth" ? "在发展中保障和改善民生，兼顾速度与质量" :
        t0.id === "livelihood" ? "民生优先，把有限财力用在群众最急需处" :
        t0.id === "infra" ? "基础设施先行，以联通换发展空间" :
        t0.id === "green" ? "生态先守住，发展慢一点也认，不搞一刀切" :
        t0.id === "safety" ? "底线思维，平安是发展的前提" :
        t0.id === "reform" ? "以改革提效、向制度要红利" :
        t0.id === "open" ? "以开放促改革、以创新提能级" : "人口均衡发展，一老一小一起抓") +
      "；主线为「" + (t0.name || "") + "」" + (t1.name ? ("，支撑为「" + t1.name + "」") : "") + "。";
    var strategy = {
      name: (t0.short || "施政") + (t1.short ? ("+" + t1.short) : "") + "·" + (leader.style || ""),
      line: "国家战略：以「" + (t0.name || "") + "」为主线——" + (t0.strategy || "") + "；以「" + (t1.name || "") + "」为支撑——" + (t1.strategy || "") +
        (themes[2] ? ("；同时统筹「" + themes[2].name + "」——" + themes[2].strategy + "。") : "。")
    };
    var goals = [], evEvery = every();
    function addDimGoal(k, delta) {
      var base = fin(snap.dims[k], 50), neg = isNegDim(k);
      var g = { k: k, name: DIM_NAME[k], base: r1(base), target: 0, delta: delta, baseYear: G.year, planYears: evEvery, trend: trendOf(k), dir: neg ? "降" : "升", unit: "dim" };
      recalcGoal(g);
      goals.push(g);
    }
    if (t0.keyDims && t0.keyDims[0]) addDimGoal(t0.keyDims[0], 4);
    if (t1.keyDims && t1.keyDims[0] && (!t0.keyDims || t1.keyDims[0] !== t0.keyDims[0])) addDimGoal(t1.keyDims[0], 3);
    var gdpExtra = 0.015 + (t0.id === "growth" ? 0.01 : 0);
    var gdpGoal = { k: "gdp", name: "全国 GDP 总量", base: r1(snap.gdp), target: 0, delta: gdpExtra, baseYear: G.year, planYears: evEvery, trend: TREND_GDP, dir: "升", unit: "gdp" };
    recalcGoal(gdpGoal);
    goals.push(gdpGoal);
    goals.push({ k: "debtRatio", name: "政府债务率（上限）", base: snap.debtRatio, target: r4(snap.debtRatio * 0.85), delta: 0, dir: "≤", unit: "ratio" });
    var stageGoals = [
      { span: "第 1 年", text: "完成政策论证与立项，下达年度计划与预算；跨届未完结事项完成交接。" },
      { span: "第 2–3 年", text: "进入执行期；滞后期满的政策开始见效；第 3 年结算后开展届中评估并调整偏离政策。" },
      { span: "第 4–5 年", text: "见效与考核期，逐项对照目标评估；期末形成任期总结与遗留问题清单。" }
    ];
    var risks = themes.map(function (t) { return t.name + "：" + t.risk; });
    if (snap.debtRatio > 0.45) risks.push("财政风险：接任债务率已为 " + pct(snap.debtRatio) + "，叠加周期支出可能推高付息压力与债务率，挤压民生支出。");
    if (fin(leader.budgetCapShare, 0.05) >= 0.058) risks.push("支出冲动：" + leader.style + "倾向扩大投入，年度政策预算上限设为财政收入 " + pct(leader.budgetCapShare) + "，超限项目须压减或放弃。");
    if (snap.dims.finance < 48) risks.push("财源偏弱：财政质量 " + num1(snap.dims.finance) + " 分，政策资金到位不足将导致部分省份延迟执行或打折。");
    return {
      title: title, background: background, tasks: tasks, philosophy: philosophy, strategy: strategy,
      goals: goals, depts: [], fiscal: { capacity: snap.rev, committed: 0, share: 0, debtRatio: snap.debtRatio, plan: [] },
      projects: [], stageGoals: stageGoals, risks: risks, legacyRead: legacy
    };
  }

  function refreshProgram(G, term) {
    var P = G.policy; if (!P || !term || !term.program) return;
    var prog = term.program, depts = [], plan = [], committed = 0, projects = [];
    var deptMap = {};
    (term.policies || []).forEach(function (pid) {
      var p = P.policies[pid]; if (!p) return;
      var act = isActive(p), alloc = act ? fin(p.budgetAlloc, 0) : 0;
      if (act) committed += alloc;
      plan.push({ id: p.id, name: p.name, dept: p.dept, alloc: p.budgetAlloc || 0, spent: p.spent || 0, stage: p.stage, stageLabel: STAGE_N[p.stage] || p.stage, active: act, themeId: p.themeId });
      var tpl = TPL[p.tplId] || {};
      var dm = deptMap[p.dept] || (deptMap[p.dept] = { dept: p.dept, duty: tpl.lead || "按职责分工落实", budget: 0, count: 0, active: 0, plan: [] });
      dm.count++;
      if (act) {
        dm.active++; dm.budget += alloc;
        var goalTxt = (p.goals || []).slice(0, 2).map(function (g) {
          return g.name + (g.k === "gdp" ? " " + fmtG(g.target) : (g.k === "debtRatio" ? " ≤" + pct(g.target) : " " + num1(g.target)));
        }).join("、");
        dm.plan.push("《" + p.name + "》年度预算 " + fmtWan(alloc) + "，阶段“" + (STAGE_N[p.stage] || p.stage) + "”，推进" +
          ((tpl.projects && tpl.projects.length) ? tpl.projects.slice(0, 2).join("、") : "年度任务") +
          (goalTxt ? ("，目标 " + goalTxt) : ""));
      }
      (tpl.projects || []).forEach(function (nm) {
        projects.push({
          name: nm, policyId: p.id, policyName: p.name, dept: p.dept, stage: p.stage, stageLabel: STAGE_N[p.stage] || p.stage,
          status: p.stage === "ended" ? "已结项/终止" : (p.age > p.lag ? "持续发挥效益" : (act ? "开工推进" : "待启动"))
        });
      });
    });
    Object.keys(deptMap).sort().forEach(function (k) { depts.push(deptMap[k]); });
    depts.forEach(function (d) {
      d.share = committed > 0 ? r4(d.budget / committed) : 0;
      d.planTxt = (d.plan || []).join("；") || "本年度无在办政策，按职责做好常规管理与跨届事项交接。";
    });
    prog.depts = depts;
    prog.fiscal = { capacity: term.accession ? term.accession.rev : 0, committed: committed, share: term.accession && term.accession.rev > 0 ? r4(committed / term.accession.rev) : 0, debtRatio: term.accession ? term.accession.debtRatio : 0, plan: plan };
    prog.projects = projects;
  }

  function openTerm(G, reports) {
    var P = G.policy;
    var evEvery = every();
    var idx = Math.floor((G.year - 1) / evEvery);
    var exist = P.terms.filter(function (t) { return t.idx === idx; })[0];
    if (exist) return exist;
    var startYear = idx * evEvery + 1, endYear = startYear + evEvery - 1;
    var snap = snapshot(G);
    var hist = P.history || [];
    var last = hist.length ? hist[hist.length - 1] : null;
    snap.growth = last ? last.growth : null;
    snap.popGrowth = last ? last.popGrowth : null;
    var leader = leaderFromLeadership(G);
    var all = evaluateThemes(snap, leader);
    var chosen = all.slice(0, Math.min(3, all.length));
    var term = {
      id: "term" + idx, idx: idx, startYear: startYear, endYear: endYear,
      absStart: absYOf(G, startYear), absEnd: absYOf(G, endYear), entryYear: G.year,
      partialEntry: G.year > startYear, leader: leader, members: leader.members,
      accession: cloneSnap(snap),
      themes: chosen.map(function (t) { return { id: t.id, name: t.name, short: t.short, type: t.type, keyDims: t.keyDims.slice(), score: t.score, why: t.why, task: t.task, strategy: t.strategy, benefit: t.benefit, cost: t.cost, risk: t.risk, duration: t.duration, exit: t.exit, need: t.need, picks: t.picks.slice() }; }),
      themeScores: all.map(function (t) { return { id: t.id, name: t.name, score: t.score, why: t.why }; }),
      policies: [], inherit: [], program: null, midReview: null, summary: null, createdAt: G.year
    };
    var prev = P.terms.length ? P.terms[P.terms.length - 1] : null;
    /* --- 跨届接续：上届未完结政策，新一届逐项决定去留 --- */
    var carried = P.order.map(function (id) { return P.policies[id]; }).filter(function (p) { return p && p.termIdx < idx && (isActive(p) || p.stage === "adjusting"); });
    var inherited = [];
    carried.forEach(function (p) {
      var ev = p.lastEval || policyEval(G, p, snap);
      var prog = clamp(fin(ev.progressAvg, 0), 0, 1);
      var overlap = chosen.some(function (t) { return t.id === p.themeId; }) ||
        (p.related || []).some(function (rid) { return chosen.some(function (t) { return t.picks.indexOf(rid) >= 0; }); });
      var finRoom = snap.debtRatio < 0.52 && snap.dims.finance >= 40;
      var decision, why;
      if (overlap && prog >= 0.42 && finRoom) { decision = "continue"; why = "与新一届主题方向一致，前期进度 " + Math.round(prog * 100) + "%，继续实施。"; }
      else if (overlap && prog >= 0.22) { decision = "adjust"; why = "方向仍有必要，但进度仅 " + Math.round(prog * 100) + "%，压减规模并下调目标后继续。"; }
      else if (!overlap && prog >= 0.55 && finRoom && fin(leader.inheritTolerance, 0.5) >= 0.45) { decision = "continue"; why = "虽非新届主打，但前期进度 " + Math.round(prog * 100) + "% 且财力可承受，保持延续。"; }
      else if (prog < 0.28 && (!overlap || !finRoom)) { decision = "terminate"; why = "进度仅 " + Math.round(prog * 100) + "%" + (!overlap ? "，且与新届主题不符" : "，且财政空间不足") + "，终止实施；已有效果与支出保留。"; }
      else if (!finRoom) { decision = "pause"; why = "债务率 " + pct(snap.debtRatio) + "、财政质量 " + num1(snap.dims.finance) + " 分，财力偏紧，暂停实施待条件好转。"; }
      else { decision = "adjust"; why = "新届主题调整，进展 " + Math.round(prog * 100) + "%，保留方向但压缩 15% 规模并下调目标。"; }
      p.inherit = { fromTerm: prev ? prev.idx : null, toTerm: idx, decision: decision, why: why, y: absYOf(G, G.year), progress: r4(prog) };
      addRecord(G, p, "交接", "第" + displayTerm(G, idx) + "届接续评估（" + ({ continue: "继续实施", adjust: "调整后继续", pause: "暂停", terminate: "终止" }[decision]) + "）：" + why);
      if (decision === "continue") {
        p.stage = "implementing"; term.policies.push(p.id);
      } else if (decision === "adjust") {
        p.stage = "adjusting"; p.adjustYear = G.year; p.adjustCount = (p.adjustCount || 0) + 1;
        p.budgetAlloc = Math.max(0, Math.round(fin(p.budgetAlloc, 0) * 0.85));
        (p.goals || []).forEach(function (g) {
          if (g.baseYear !== undefined) g.delta = r1(fin(g.delta, 0) * 0.85);
          if (g.k === "gdp") g.target = r1(g.base + (g.target - g.base) * 0.85);
          else g.target = clamp(r1(g.base + (g.target - g.base) * 0.85), 5, 95);
          recalcGoal(g);
        });
        p.costs.budgetAlloc = p.budgetAlloc;
        addRecord(G, p, "调整", "交接调整：年度预算压减 15%，目标下调一档，调整后继续实施。");
        term.policies.push(p.id);
      } else if (decision === "pause") {
        p.stage = "paused"; p.pause = { y: absYOf(G, G.year), g: G.year, by: "换届交接", why: why };
      } else {
        p.result = ev; p.stage = "ended"; p.outcome = "交接终止"; p.endedYear = G.year;
      }
      p.pendInherit = false;
      inherited.push({ id: p.id, name: p.name, decision: decision, label: ({ continue: "继续", adjust: "调整", pause: "暂停", terminate: "终止" })[decision], why: why, progress: r4(prog) });
    });
    term.inherit = inherited;
    term.program = buildProgram(G, term, chosen, snap, leader);
    P.terms.push(term);
    P.curIdx = idx;
    /* --- 新政策立项 --- */
    var activeTpl = {};
    term.policies.forEach(function (pid) { var q = P.policies[pid]; if (q && isActive(q)) activeTpl[q.tplId] = 1; });
    var picked = {}, list = [];
    function take(theme, n) {
      var c = 0;
      (theme.picks || []).forEach(function (pid) { if (c < n && !picked[pid] && !activeTpl[pid] && TPL[pid]) { picked[pid] = 1; list.push({ tplId: pid, themeId: theme.id }); c++; } });
    }
    if (chosen[0]) take(chosen[0], 2);
    if (chosen[1]) take(chosen[1], 2);
    if (chosen[2]) take(chosen[2], 1);
    chosen.forEach(function (t) {
      (t.picks || []).forEach(function (pid) { if (list.length < 4 && !picked[pid] && !activeTpl[pid] && TPL[pid]) { picked[pid] = 1; list.push({ tplId: pid, themeId: t.id }); } });
    });
    list.forEach(function (x) {
      var tpl = TPL[x.tplId];
      var p = createPolicy(G, term, tpl, x.themeId, snap, "program");
      term.policies.push(p.id);
    });
    refreshProgram(G, term);
    /* --- 接续决定写回上届总结的长期影响 --- */
    if (prev && prev.summary) {
      prev.summary.inherited = inherited;
      var cont = inherited.filter(function (x) { return x.decision === "continue" || x.decision === "adjust"; }).map(function (x) { return x.name + "（" + x.label + "）"; });
      var pau = inherited.filter(function (x) { return x.decision === "pause"; }).map(function (x) { return x.name; });
      var ter = inherited.filter(function (x) { return x.decision === "terminate"; }).map(function (x) { return x.name; });
      prev.summary.impact = (prev.summary.impact || "") + (inherited.length ?
        (" 进入第" + displayTerm(G, idx) + "届：接续 " + (cont.length ? cont.join("、") : "无") +
          (pau.length ? ("；暂停 " + pau.join("、")) : "") + (ter.length ? ("；终止 " + ter.join("、")) : "") + "。") : " 上届政策已全部结项或结束，无跨届延续。");
    }
    var actList = term.policies.map(function (id) { return P.policies[id]; }).filter(function (p) { return p && isActive(p); });
    var sumAlloc = 0; actList.forEach(function (p) { sumAlloc += fin(p.budgetAlloc, 0); });
    var rejected = term.policies.map(function (id) { return P.policies[id]; }).filter(function (p) { return p && p.outcome === "论证未通过"; });
    var txt = "第" + displayTerm(G, idx) + "届领导集体（" + leader.name + "，" + leader.label + "）施政纲领《" + term.program.title + "》出台：时代主题「" +
      chosen.map(function (t) { return t.name; }).join("」「") + "」；立项政策 " + term.policies.length + " 项（实施 " + actList.length + " 项" +
      (rejected.length ? ("、论证未通过 " + rejected.length + " 项") : "") + "），年度政策预算 " + fmtWan(sumAlloc) +
      "，占财政收入 " + pct(term.accession.rev > 0 ? sumAlloc / term.accession.rev : 0) +
      (inherited.length ? ("；跨届接续 " + inherited.length + " 项") : "") + "。";
    pushLog(P, "term", txt, G);
    annal("政事", txt);
    if (reports && reports.push) reports.push("【时代政策】" + txt);
    return term;
  }

  function termHook(G, reports) {
    var P = ensure(G);
    if (!P) return;
    var term = P.terms[P.terms.length - 1];
    if (!term) return;
    var idx = Math.floor((G.year - 1) / every());
    if (idx === term.idx) return;
    if (!term.summary) { try { closeTerm(G, term, reports); } catch (e) {} }
    if (!P.terms.some(function (t) { return t.idx === idx; })) { try { openTerm(G, reports); } catch (e) {} }
  }

  function ensure(G) {
    if (!G) return null;
    if (!G.policy || typeof G.policy !== "object" || Array.isArray(G.policy)) G.policy = emptyPolicy();
    var P = G.policy;
    if (!Array.isArray(P.terms)) P.terms = [];
    if (!P.policies || typeof P.policies !== "object" || Array.isArray(P.policies)) P.policies = {};
    if (!Array.isArray(P.order)) P.order = [];
    if (!Array.isArray(P.log)) P.log = [];
    if (!Array.isArray(P.ops)) P.ops = [];
    if (!Array.isArray(P.history)) P.history = [];
    if (P.lastYear === undefined) P.lastYear = 0;
    if (typeof P.seq !== "number") P.seq = Object.keys(P.policies).length;
    if (!P.terms.length) {
      try { openTerm(G, null); } catch (e) { if (root.console && console.warn) console.warn("[policy] openTerm failed", e); }
    }
    return P;
  }
  function boot(G) { return ensure(G); }

  /* ============================================================
     十一、玩家参与（按职级解锁）
     ============================================================ */
  var OP_REQ = { feedback: 1, localPlan: 2, adjustProv: 3, proposeAdjust: 4, proposeNew: 4, pause: 5, terminate: 5, resume: 5 };
  var OP_LABEL = {
    feedback: "报送基层执行反馈", localPlan: "报送本市落实方案", adjustProv: "调整本省执行安排",
    proposeAdjust: "提出政策调整建议", proposeNew: "提请新增政策议题", pause: "暂停实施", terminate: "终止实施", resume: "恢复实施"
  };
  var LEVEL_NAME = {
    1: "乡镇/县区级", 2: "地市级（市长及以上）", 3: "省级（副省长及以上）",
    4: "部委级（副部长及以上）", 5: "国家级（政务院副总理及以上）"
  };
  function playerLevel(G) {
    var tier = (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "town";
    if (tier === "town" || tier === "county") return 1;
    if (tier === "city") return 2;
    if (tier === "prov") return 3;
    if (tier === "nation") return 4;
    if (tier === "state") return 5;
    return 1;
  }
  function playerProv() { return (root.WORLD && root.WORLD.province) || ""; }
  function provRow(G, name) {
    var rs = rows(G);
    for (var i = 0; i < rs.length; i++) if (rs[i].name === name) return rs[i];
    return null;
  }
  function currentTerm(P) { return P.terms && P.terms.length ? P.terms[P.terms.length - 1] : null; }
  function availableTemplatesForNew(G) {
    var P = ensure(G), term = currentTerm(P);
    if (!term) return [];
    var used = {};
    (term.policies || []).forEach(function (id) { var p = P.policies[id]; if (p && (isActive(p) || p.stage === "adjusting")) used[p.tplId] = 1; });
    var order = {};
    (term.themes || []).forEach(function (t, i) { (t.picks || []).forEach(function (pid, j) { order[pid] = i * 10 + j; }); });
    var out = Object.keys(TPL).filter(function (k) { return !used[k]; }).map(function (k) { return TPL[k]; });
    out.sort(function (a, b) { return (fin(order[a.id], 99) - fin(order[b.id], 99)) || (a.id < b.id ? -1 : 1); });
    return out;
  }

  function act(G, op, arg) {
    var P = ensure(G);
    if (!P) return { ok: false, msg: "政策系统尚未就绪" };
    var req = OP_REQ[op];
    if (!req) return { ok: false, msg: "未知操作" };
    var lvl = playerLevel(G);
    var roleTitle = (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].title) || "干部";
    var res = { ok: false, msg: "" };
    if (lvl < req) {
      res.msg = "权限不足：" + OP_LABEL[op] + "需要" + LEVEL_NAME[req] + "，你现任" + roleTitle + "。";
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    var term = currentTerm(P);
    if (!term) return { ok: false, msg: "当前没有在任领导集体" };
    if (op === "proposeNew") {
      var tpl = TPL[arg];
      if (!tpl) return { ok: false, msg: "没有这项政策模板" };
      var dup = (term.policies || []).map(function (id) { return P.policies[id]; }).filter(function (p) { return p && p.tplId === tpl.id && (isActive(p) || p.stage === "adjusting"); })[0];
      if (dup) return finishOp(G, P, op, arg, { ok: false, msg: "《" + tpl.name + "》已在实施，不能重复立项。" }, roleTitle);
      var snap = snapshot(G);
      var p = createPolicy(G, term, tpl, tpl.theme, snap, "player");
      term.policies.push(p.id);
      refreshProgram(G, term);
      if (p.stage === "implementing") {
        res.ok = true;
        res.msg = "提请新增《" + p.name + "》获准立项：" + p.reviewTxt;
        pushLog(P, "player", "【" + roleTitle + "】提请新增《" + p.name + "》获准立项，年度预算 " + fmtWan(p.budgetAlloc) + "。", G);
        annal("政事", "新增政策《" + p.name + "》获准立项。");
      } else {
        res.msg = "提请新增《" + p.name + "》未获通过：" + p.reviewTxt;
        pushLog(P, "player", "【" + roleTitle + "】提请新增《" + p.name + "》未通过论证。", G);
      }
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    var pol = arg ? P.policies[arg] : null;
    if (!pol) return finishOp(G, P, op, arg, { ok: false, msg: "没有选定政策" }, roleTitle);
    var prov = playerProv(), row = provRow(G, prov);
    var region = pol.regional ? pol.regional[prov] : null;

    if (op === "feedback" || op === "localPlan" || op === "adjustProv") {
      if (!row || !region) return finishOp(G, P, op, arg, { ok: false, msg: "你所在的" + (prov || "辖区") + "没有这项政策的执行记录" }, roleTitle);
      if (pol.stage === "ended" || pol.stage === "paused") {
        if (!(op === "localPlan" && pol.stage === "paused")) {
          return finishOp(G, P, op, arg, { ok: false, msg: "《" + pol.name + "》当前为「" + (STAGE_N[pol.stage] || pol.stage) + "」，不能再办理该项操作。" }, roleTitle);
        }
      }
      if (op === "feedback") {
        if (region.lastFbYear === G.year) return finishOp(G, P, op, arg, { ok: false, msg: "今年已就这项政策报送过基层反馈，下一年再报。" }, roleTitle);
        region.lastFbYear = G.year; region.feedback = fin(region.feedback, 0) + 1;
        region.execBonus = clamp(fin(region.execBonus, 0) + 0.04, 0, 0.16);
        addRecord(G, pol, "反馈", "【" + roleTitle + "·" + (G.pcName || "你") + "】报送基层执行反馈：本省当前为「" + (STATUS_N[region.status] || region.status) + "」，" + (region.reason || "") + "；已记入下年度执行修正（+4%）。");
        res.ok = true; res.msg = "已报送《" + pol.name + "》基层执行反馈（" + prov + "）：下年度执行修正 +4%。";
      } else if (op === "localPlan") {
        if (region.lastPlanYear === G.year) return finishOp(G, P, op, arg, { ok: false, msg: "今年已就这项政策报送过本市落实方案。" }, roleTitle);
        region.lastPlanYear = G.year;
        region.execBonus = clamp(fin(region.execBonus, 0) + 0.08, 0, 0.2);
        region.plan = fin(region.plan, 0) + 1;
        addRecord(G, pol, "落实方案", "【" + roleTitle + "·" + (G.pcName || "你") + "】报送本市落实方案，针对「" + (STATUS_N[region.status] || region.status) + "」堵点提出配套措施；下年度执行修正 +8%。");
        res.ok = true; res.msg = "已报送《" + pol.name + "》本市落实方案：下年度执行修正 +8%。";
      } else {
        if (region.lastAdjYear === G.year) return finishOp(G, P, op, arg, { ok: false, msg: "今年已调整过本省对该政策的执行安排。" }, roleTitle);
        region.lastAdjYear = G.year;
        region.allocMul = clamp(fin(region.allocMul, 1) + 0.10, 1, 1.4);
        region.intensity = clamp(fin(region.intensity, 1) + 0.08, 1, 1.45);
        addRecord(G, pol, "调整", "【" + roleTitle + "·" + (G.pcName || "你") + "】调整本省执行安排：省级配套资金与推进力度上调（预算份额 ×" + num1(region.allocMul) + "、执行强度 ×" + num1(region.intensity) + "），相应增加本省财政支出责任。");
        res.ok = true; res.msg = "已调整本省对《" + pol.name + "》的执行安排：配套资金权重与强度上调，本省支出相应增加。";
      }
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    if (op === "proposeAdjust") {
      if (!isActive(pol)) return finishOp(G, P, op, arg, { ok: false, msg: "《" + pol.name + "》当前不在实施阶段，无需调整。" }, roleTitle);
      var ev = pol.lastEval || policyEval(G, pol, snapshot(G));
      var badExec = fin(pol.lastExec, 1) < 0.75;
      if (!(badExec || ev.progressAvg < 0.55)) {
        return finishOp(G, P, op, arg, { ok: false, msg: "《" + pol.name + "》当前执行率 " + Math.round(fin(pol.lastExec, 1) * 100) + "%、目标进度 " + Math.round(ev.progressAvg * 100) + "%，运行尚可，调整建议不予采纳。" }, roleTitle);
      }
      var why2 = "根据执行数据（平均执行率 " + Math.round(fin(pol.lastExec, 1) * 100) + "%、目标进度 " + Math.round(ev.progressAvg * 100) + "%、" + statusSummaryTxt(pol) + "）提出调整";
      adjustPolicy(G, pol, roleTitle + "建议", why2);
      refreshProgram(G, term);
      res.ok = true; res.msg = "调整建议获采纳：《" + pol.name + "》转入调整，年度预算压减 15%，目标下调一档。";
      pushLog(P, "player", "【" + roleTitle + "】建议调整《" + pol.name + "》获采纳。", G);
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    if (op === "pause") {
      if (!isActive(pol)) return finishOp(G, P, op, arg, { ok: false, msg: "《" + pol.name + "》不在实施阶段，无法暂停。" }, roleTitle);
      pausePolicy(G, pol, roleTitle, "经决策暂停：" + statusSummaryTxt(pol) + "，平均执行率 " + Math.round(fin(pol.lastExec, 1) * 100) + "%");
      refreshProgram(G, term);
      res.ok = true; res.msg = "已暂停《" + pol.name + "》：停止年度拨付，已建成部分与记录保留。";
      pushLog(P, "player", "【" + roleTitle + "】决定暂停《" + pol.name + "》。", G);
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    if (op === "resume") {
      if (pol.stage !== "paused") return finishOp(G, P, op, arg, { ok: false, msg: "《" + pol.name + "》不是暂停状态，无法恢复。" }, roleTitle);
      if (!(term.policies || []).some(function (id) { return id === pol.id; })) term.policies.push(pol.id);
      resumePolicy(G, pol, roleTitle, "经决策恢复实施，重新列入本届执行清单");
      refreshProgram(G, term);
      res.ok = true; res.msg = "已恢复实施《" + pol.name + "》，重新列入本届预算与执行安排。";
      pushLog(P, "player", "【" + roleTitle + "】决定恢复《" + pol.name + "》实施。", G);
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    if (op === "terminate") {
      if (pol.stage === "ended") return finishOp(G, P, op, arg, { ok: false, msg: "《" + pol.name + "》已经结束。" }, roleTitle);
      terminatePolicy(G, pol, roleTitle, "经决策终止：平均执行率 " + Math.round(fin(pol.lastExec, 1) * 100) + "%、" + statusSummaryTxt(pol), "经决策终止");
      refreshProgram(G, term);
      res.ok = true; res.msg = "已终止《" + pol.name + "》：未支用预算不再拨付，已投入形成的资产与历史记录保留。";
      pushLog(P, "player", "【" + roleTitle + "】决定终止《" + pol.name + "》。", G);
      return finishOp(G, P, op, arg, res, roleTitle);
    }
    return { ok: false, msg: "未知操作" };
  }
  function finishOp(G, P, op, arg, res, roleTitle) {
    push(P.ops || (P.ops = []), { y: absYOf(G, G.year), g: G.year, op: op, arg: arg || "", ok: !!res.ok, msg: res.msg, who: roleTitle }, 100);
    if (res.ok) pushLog(P, "player", "【" + roleTitle + "】" + res.msg, G);
    return res;
  }

  /* ============================================================
     十二、界面（全屏）
     ============================================================ */
  var _sel = null, _selTerm = null, _selRegion = null, _uiMsg = "";
  function chip(text, cls) { return '<span class="pill' + (cls ? " " + cls : "") + '">' + esc(text) + '</span>'; }
  function card(title, body, right) {
    return '<div class="card"><div class="card-h"><h2>' + esc(title) + '</h2>' + (right || "") + '</div><div class="card-b">' + body + '</div></div>';
  }
  function evtClass(phase) {
    if (/结束|终止|未通过/.test(phase)) return "bad";
    if (/调整|暂停/.test(phase)) return "warn";
    if (/批准|达成/.test(phase)) return "up";
    return "";
  }
  function vizRadar(dimsA, dimsB, labelA, labelB) {
    var W = 560, H = 360, cx = 280, cy = 180, R = 112, n = DIMS.length;
    function pt(i, r) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }
    var g = "";
    [20, 40, 60, 80, 100].forEach(function (v) {
      var ps = [];
      for (var i = 0; i < n; i++) { var p = pt(i, R * v / 100); ps.push(p[0].toFixed(1) + "," + p[1].toFixed(1)); }
      g += '<polygon points="' + ps.join(" ") + '" fill="none" stroke="#DED6C2" stroke-width="1"/>';
    });
    for (var i = 0; i < n; i++) {
      var p = pt(i, R);
      g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="#DED6C2" stroke-width="1"/>';
    }
    function poly(dims) {
      var ps = [];
      for (var i = 0; i < n; i++) {
        var v = clamp(fin((dims || {})[DIMS[i]], 0), 0, 100);
        var p = pt(i, R * v / 100);
        ps.push(p[0].toFixed(1) + "," + p[1].toFixed(1));
      }
      return ps.join(" ");
    }
    g += '<polygon points="' + poly(dimsA) + '" fill="rgba(176,58,46,0.10)" stroke="#B03A2E" stroke-width="2" stroke-dasharray="5 4"/>';
    g += '<polygon points="' + poly(dimsB) + '" fill="rgba(62,107,94,0.20)" stroke="#3E6B5E" stroke-width="2.5"/>';
    for (var i = 0; i < n; i++) {
      var v2 = clamp(fin((dimsB || {})[DIMS[i]], 0), 0, 100);
      var p2 = pt(i, R * v2 / 100);
      g += '<circle cx="' + p2[0].toFixed(1) + '" cy="' + p2[1].toFixed(1) + '" r="4" fill="#3E6B5E" stroke="#FBF7EE" stroke-width="1.5"/>';
      var lp = pt(i, R + 24);
      var lp2 = pt(i, R + 38);
      var cos = Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n);
      var anchor = cos > 0.25 ? "start" : (cos < -0.25 ? "end" : "middle");
      g += '<text x="' + lp[0].toFixed(1) + '" y="' + lp[1].toFixed(1) + '" text-anchor="' + anchor + '" font-size="12" fill="#545B63" font-weight="600">' + esc(DIM_NAME[DIMS[i]]) + '</text>';
      g += '<text x="' + lp2[0].toFixed(1) + '" y="' + lp2[1].toFixed(1) + '" text-anchor="' + anchor + '" font-size="11" fill="#8C8F93">' + num1(fin((dimsB || {})[DIMS[i]], 0)) + '</text>';
    }
    g += '<rect x="14" y="12" width="16" height="8" rx="2" fill="rgba(176,58,46,0.10)" stroke="#B03A2E" stroke-dasharray="4 3"/>'
      + '<text x="36" y="20" font-size="11.5" fill="#545B63">' + esc(labelA) + '</text>'
      + '<rect x="118" y="12" width="16" height="8" rx="2" fill="rgba(62,107,94,0.20)" stroke="#3E6B5E"/>'
      + '<text x="140" y="20" font-size="11.5" fill="#545B63">' + esc(labelB) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="七维指标雷达图" style="width:100%;max-width:560px;height:auto;display:block;margin:0 auto">' + g + '</svg>';
  }
  function vizSpark(values, color) {
    var vals = (values || []).map(function (v) { return fin(v, 0); });
    if (!vals.length) return "";
    if (vals.length === 1) vals = [vals[0], vals[0]];
    var W = 170, H = 48, pad = 6, min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max === min) max = min + 1;
    var pts = [], i;
    for (i = 0; i < vals.length; i++) {
      var x = pad + (W - pad * 2) * (vals.length === 1 ? 0.5 : i / (vals.length - 1));
      var y = H - pad - (H - pad * 2) * ((vals[i] - min) / (max - min));
      pts.push([x, y]);
    }
    var pl = pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    var area = "M" + pts[0][0].toFixed(1) + "," + (H - pad) + " L" + pl.replace(/ /g, " L") + " L" + pts[pts.length - 1][0].toFixed(1) + "," + (H - pad) + " Z";
    var last = pts[pts.length - 1];
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" style="width:100%;height:48px;display:block;overflow:visible">'
      + '<line x1="' + pad + '" y1="' + (H - pad) + '" x2="' + (W - pad) + '" y2="' + (H - pad) + '" stroke="#DED6C2" stroke-dasharray="3 3"/>'
      + '<path d="' + area + '" fill="' + color + '" fill-opacity="0.10"/>'
      + '<polyline points="' + pl + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
      + '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="3.2" fill="' + color + '" stroke="#FBF7EE" stroke-width="1.5"/>'
      + '</svg>';
  }
  function vizRankBars(items) {
    var arr = items || []; if (!arr.length) return "";
    var W = 680, rowH = 30, H = arr.length * rowH + 6, left = 108, maxW = 500;
    var g = "";
    arr.forEach(function (t, i) {
      var y = 6 + i * rowH, sc = clamp(fin(t.score, 0), 0, 100), w = maxW * sc / 100;
      var col = i === 0 ? "#B03A2E" : (i === 1 ? "#A9792B" : (i === 2 ? "#3E6B5E" : "#8A826F"));
      g += '<text x="0" y="' + (y + 14) + '" font-size="12" fill="' + (i < 3 ? "#21262C" : "#545B63") + '" font-weight="' + (i < 3 ? "700" : "400") + '">' + esc(t.name) + '</text>'
        + '<rect x="' + left + '" y="' + (y + 3) + '" width="' + maxW + '" height="14" rx="4" fill="#EFE9DB"/>'
        + '<rect x="' + left + '" y="' + (y + 3) + '" width="' + Math.max(2, w).toFixed(1) + '" height="14" rx="4" fill="' + col + '"/>'
        + '<text x="' + (left + maxW + 8) + '" y="' + (y + 14) + '" font-size="11.5" fill="#545B63">' + Math.round(sc) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="主题必要度条形图" style="width:100%;height:auto;display:block;margin-bottom:6px">' + g + '</svg>';
  }
  function vizGauge(progress, color) {
    var p = clamp(fin(progress, 0), 0, 1), c = 2 * Math.PI * 38;
    return '<svg viewBox="0 0 96 96" aria-hidden="true" style="width:86px;height:86px;flex:none;display:block">'
      + '<circle cx="48" cy="48" r="38" fill="none" stroke="#EFE9DB" stroke-width="10"/>'
      + '<circle cx="48" cy="48" r="38" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 48 48)"/>'
      + '<text x="48" y="53" text-anchor="middle" font-size="21" font-weight="700" fill="#21262C">' + Math.round(p * 100) + '%</text>'
      + '</svg>';
  }
  var VIZ_COLORS = ["#3E6B5E", "#A9792B", "#B03A2E", "#5B7C99", "#8A6F4E", "#7A8B6F", "#9C6B98", "#4F6B80"];
  function vizDonut(items, centerTop, centerSub) {
    var arr = (items || []).filter(function (x) { return fin(x.value, 0) > 0; });
    var total = arr.reduce(function (a, b) { return a + fin(b.value, 0); }, 0);
    if (!total) return '<div class="empty">暂无数据</div>';
    var W = 200, H = 200, cx = 100, cy = 100, r = 70, c = 2 * Math.PI * r, acc = 0, g = "";
    g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#EFE9DB" stroke-width="26"/>';
    arr.forEach(function (it, i) {
      var frac = fin(it.value, 0) / total, len = c * frac, gap = c - len;
      g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + (it.color || VIZ_COLORS[i % VIZ_COLORS.length]) + '" stroke-width="26" stroke-dasharray="' + len.toFixed(1) + ' ' + gap.toFixed(1) + '" stroke-dashoffset="' + (-acc).toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"><title>' + esc(it.name + "：" + (it.text || it.value)) + '</title></circle>';
      acc += len;
    });
    g += '<text x="100" y="98" text-anchor="middle" font-size="18" font-weight="700" fill="#21262C">' + esc(centerTop || String(Math.round(total))) + '</text>'
      + '<text x="100" y="116" text-anchor="middle" font-size="11" fill="#8C8F93">' + esc(centerSub || "合计") + '</text>';
    var legend = arr.map(function (it, i) {
      return '<div style="display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--ink-2);margin:3px 0"><i style="width:10px;height:10px;border-radius:2px;background:' + (it.color || VIZ_COLORS[i % VIZ_COLORS.length]) + ';flex:none"></i><span style="flex:1">' + esc(it.name) + '</span><b>' + esc(it.text || String(it.value)) + '</b></div>';
    }).join("");
    return '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center">'
      + '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="分布环形图" style="width:170px;height:170px;flex:none;display:block">' + g + '</svg>'
      + '<div style="flex:1;min-width:150px">' + legend + '</div></div>';
  }
  function vizBudgetBars(rows) {
    var arr = rows || []; if (!arr.length) return "";
    var maxV = 1;
    arr.forEach(function (r) { maxV = Math.max(maxV, fin(r.plan, 0), fin(r.spent, 0)); });
    var W = 680, rowH = 46, H = arr.length * rowH + 22, g = "";
    g += '<rect x="160" y="3" width="10" height="8" rx="2" fill="#D8CFB8"/><text x="174" y="11" font-size="11" fill="#545B63">累计计划</text>'
      + '<rect x="240" y="3" width="10" height="8" rx="2" fill="#3E6B5E"/><text x="254" y="11" font-size="11" fill="#545B63">累计到位</text>';
    arr.forEach(function (r, i) {
      var y = 22 + i * rowH, maxW = 420, pw = maxW * fin(r.plan, 0) / maxV, sw = maxW * fin(r.spent, 0) / maxV;
      var name = r.name.length > 11 ? r.name.slice(0, 11) + "…" : r.name;
      g += '<text x="0" y="' + (y + 12) + '" font-size="11.5" fill="#21262C">' + esc(name) + '<title>' + esc(r.name) + '</title></text>'
        + '<rect x="160" y="' + (y + 2) + '" width="' + Math.max(1, pw).toFixed(1) + '" height="9" rx="3" fill="#D8CFB8"/>'
        + '<rect x="160" y="' + (y + 14) + '" width="' + Math.max(1, sw).toFixed(1) + '" height="9" rx="3" fill="#3E6B5E"/>'
        + '<text x="' + (160 + maxW + 8) + '" y="' + (y + 14) + '" font-size="11" fill="#545B63">' + Math.round(fin(r.rate, 0) * 100) + '%</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="政策预算到位对比图" style="width:100%;height:auto;display:block;margin-bottom:8px">' + g + '</svg>';
  }
  function termSeries(P, term, G, key, accVal, endVal) {
    var pts = [{ label: String(term.absStart), v: accVal }];
    var endG = term.summary ? term.summary.g : G.year;
    (P.history || []).forEach(function (h) {
      if (h.g >= term.entryYear && h.g <= endG && h[key] !== undefined && h[key] !== null) {
        pts.push({ label: h.absY !== undefined ? String(h.absY) : String(h.g), v: h[key] });
      }
    });
    if (!pts.length || Math.abs(fin(pts[pts.length - 1].v, 0) - fin(endVal, 0)) > 1e-6) {
      pts.push({ label: term.summary ? String(term.absEnd) : String(term.absEnd), v: endVal });
    }
    return pts;
  }
  function overviewCard(G, term, curTerm, snap, P) {
    var L = term.leader || {}, prog = term.program || {};
    var acc = term.accession || snap;
    var afterSnap = term.summary ? (term.endSnap || { gdp: term.summary.gdpAfter, dims: term.summary.dimsAfter, debtRatio: term.summary.debtRatioAfter, rev: acc.rev, pop: acc.pop, entAlive: acc.entAlive, ents: acc.ents }) : (term.idx === curTerm.idx ? snap : acc);
    var after = term.summary ? term.summary.dimsAfter : (term.idx === curTerm.idx ? snap.dims : acc.dims);
    var members = (term.members || []).slice(0, 8).map(function (m) { return esc(m.post) + "：" + esc(m.name); }).join(" · ") || "—";
    var gdpNow = term.summary ? term.summary.gdpAfter : (term.idx === curTerm.idx ? snap.gdp : acc.gdp);
    var debtNow = term.summary ? term.summary.debtRatioAfter : (term.idx === curTerm.idx ? snap.debtRatio : acc.debtRatio);
    var labelB = term.idx === curTerm.idx ? "当前" : "任末";
    var radar = vizRadar(acc.dims, after, "接任 " + term.absStart + " 年", labelB + " " + (term.summary ? term.absEnd : (snap.absY || absY())) + " 年");
    var deltaCells = DIMS.map(function (k) {
      var a = fin(acc.dims[k], 50), b = fin(after[k], 50), d = r1(b - a);
      var good = isNegDim(k) ? d <= 0 : d >= 0;
      var col = d === 0 ? "var(--ink-3)" : (good ? "var(--pine)" : "var(--seal)");
      var arrow = d > 0 ? "▲ +" : (d < 0 ? "▼ " : "— ");
      return '<div style="padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:var(--paper-2)">'
        + '<div style="font-size:11.5px;color:var(--ink-2)">' + esc(DIM_NAME[k]) + '</div>'
        + '<div style="font-size:15px;font-weight:700;color:' + col + '">' + num1(b) + ' <span style="font-size:11px;font-weight:600">' + arrow + num1(Math.abs(d)) + '</span></div>'
        + '<div style="font-size:10.5px;color:var(--ink-3)">接任 ' + num1(a) + '</div></div>';
    }).join("");
    function kpi(label, key, fmt, goodUp, color) {
      var startV = key === "debtRatio" ? fin(acc.debtRatio, 0) : fin(acc[key], 0);
      var endV = key === "debtRatio" ? fin(afterSnap.debtRatio, 0) : fin(afterSnap[key], 0);
      var pts = termSeries(P, term, G, key, startV, endV);
      var vals = pts.map(function (p) { return p.v; });
      var d = endV - startV;
      var rel = key === "debtRatio" ? d : (startV > 0 ? (endV / startV - 1) : 0);
      var good = goodUp ? d >= 0 : d <= 0;
      var col = Math.abs(rel) < 1e-9 ? "var(--ink-3)" : (good ? "var(--pine)" : "var(--seal)");
      var dTxt = key === "debtRatio" ? ((rel >= 0 ? "+" : "") + (rel * 100).toFixed(1) + " 个百分点") : ((rel >= 0 ? "+" : "") + (rel * 100).toFixed(1) + "%");
      return '<div style="padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:var(--paper-2)">'
        + '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px"><span style="font-size:11.5px;color:var(--ink-2)">' + esc(label) + '</span><b style="font-size:14px">' + fmt(endV) + '</b></div>'
        + '<div style="font-size:11px;color:' + col + ';margin:1px 0 3px">较接任 ' + dTxt + '</div>'
        + vizSpark(vals, color) + '</div>';
    }
    var kpis = kpi("全国 GDP", "gdp", fmtG, true, "#3E6B5E")
      + kpi("财政收入", "rev", fmtWan, true, "#A9792B")
      + kpi("全国人口", "pop", fmtPop, true, "#5B7C99")
      + kpi("政府债务率", "debtRatio", pct, false, "#B03A2E");
    var body = '<div class="net-row"><div class="net-info"><div class="net-name">' + esc(L.name) + ' · ' + esc(L.post) + ' ' + chip(L.label || "领导气质", "g") + '</div>'
      + '<div class="net-role">' + esc((L.traits || []).map(function (x) { return x.n; }).join("、")) + '</div></div></div>'
      + '<div class="era-row"><i>任期</i>第 ' + displayTerm(G, term.idx) + ' 届（' + term.absStart + '–' + term.absEnd + ' 年，游戏第 ' + term.startYear + '–' + term.endYear + ' 年）'
      + (term.idx === curTerm.idx ? (' · 本届' + (term.partialEntry ? "（中途接档）" : "")) : ' · 已归档') + '</div>'
      + '<div class="era-row"><i>领导集体</i>' + members + '</div>'
      + '<div class="era-row"><i>接任底账</i>GDP ' + fmtG(acc.gdp) + ' · 人口 ' + fmtPop(acc.pop) + ' · 债务率 ' + pct(acc.debtRatio) + ' · 企业 ' + acc.entAlive + '／' + acc.ents + ' 家存活</div>'
      + '<div class="era-row"><i>任末／当前</i>GDP ' + fmtG(gdpNow) + ' · 债务率 ' + pct(debtNow) + '</div>'
      + '<div class="sec-t" style="margin-top:12px">任内核心指标走势（接任 → ' + esc(labelB) + '）</div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px;margin-bottom:10px">' + kpis + '</div>'
      + '<div class="sec-t" style="margin-top:12px">七维治理指标雷达图（接任 vs ' + esc(labelB) + '）</div>'
      + radar
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px;margin:4px 0 10px">' + deltaCells + '</div>'
      + '<div class="era-row"><i>时代背景</i><span style="flex:1;min-width:0">' + esc(prog.background || "") + '</span></div>'
      + '<div class="era-row"><i>发展理念</i><span style="flex:1;min-width:0">' + esc(prog.philosophy || "") + '</span></div>'
      + '<div class="era-row"><i>国家战略</i><span style="flex:1;min-width:0"><b>' + esc(prog.strategy ? prog.strategy.name : "") + '</b> —— ' + esc(prog.strategy ? prog.strategy.line : "") + '</span></div>'
      + '<div class="era-row"><i>执政特质</i><span style="flex:1;min-width:0">' + (L.traits || []).map(function (x) { return '<b>' + esc(x.n) + '</b>：' + esc(x.d); }).join("；") + '</span></div>'
      + '<div class="sec-t" style="margin-top:10px">主要历史任务</div>'
      + (prog.tasks || []).map(function (t) { return '<div class="scene-text" style="font-size:12.5px;margin:2px 0 4px 8px">• ' + esc(t) + '</div>'; }).join("")
      + '<div class="sec-t" style="margin-top:10px">阶段目标</div>'
      + (prog.stageGoals || []).map(function (s) { return '<div class="scene-text" style="font-size:12.5px;margin:2px 0 4px 8px"><b>' + esc(s.span) + '</b>：' + esc(s.text) + '</div>'; }).join("");
    return card("本届总览 · 领导集体与施政纲领", body, chip(term.idx === curTerm.idx ? "当前任期" : "档案", term.idx === curTerm.idx ? "g" : ""));
  }
  function themesCard(term) {
    var list = (term.themes || []).map(function (t, i) {
      return '<div class="era-row"><i>主线 ' + (i + 1) + '</i><b>' + esc(t.name) + '</b> ' + chip(t.type, i === 0 ? "b" : "") + ' ' + chip("必要度 " + t.score + " 分", "y") + '</div>'
        + '<div class="scene-text" style="font-size:12.5px;margin:2px 0 4px 8px"><b>为何是它：</b>' + esc(t.why) + '</div>'
        + '<div class="scene-text" style="font-size:12.5px;margin:2px 0 4px 8px"><b>历史任务：</b>' + esc(t.task) + '　<b>战略方向：</b>' + esc(t.strategy) + '</div>'
        + '<div class="scene-text" style="font-size:12px;margin:2px 0 4px 8px;color:var(--ink-2)"><b>资源需要：</b>' + esc(t.need.budget) + '；人才 ' + esc(t.need.talent) + '；周期 ' + esc(t.need.time) + '</div>'
        + '<div class="scene-text" style="font-size:12px;margin:2px 0 4px 8px;color:var(--ink-2)"><b>好处：</b>' + esc(t.benefit) + '　<b>代价：</b>' + esc(t.cost) + '</div>'
        + '<div class="scene-text" style="font-size:12px;margin:2px 0 8px 8px;color:var(--ink-2)"><b>风险：</b>' + esc(t.risk) + '　<b>适用周期：</b>' + esc(t.duration) + '　<b>退出条件：</b>' + esc(t.exit) + '</div>';
    }).join("");
    var all = (term.themeScores || []).map(function (t, i) {
      return '<div class="era-row' + (i < 3 ? "" : " cold") + '"><i>' + (i + 1) + '. ' + esc(t.name) + '</i>' + t.score + ' 分 · ' + esc(t.why) + '</div>';
    }).join("");
    return card("时代主题（由接任时的真实条件推出）", list + '<div class="sec-t" style="margin-top:10px">八类主题必要度分布</div>' + vizRankBars(term.themeScores) + all);
  }
  function snapForGoal(term, snap, curTerm) {
    if (term.summary) {
      return { y: term.summary.g, dims: term.summary.dimsAfter, gdp: term.summary.gdpAfter, debtRatio: term.summary.debtRatioAfter };
    }
    if (term.idx === curTerm.idx) return snap;
    return { y: term.entryYear, dims: term.accession.dims, gdp: term.accession.gdp, debtRatio: term.accession.debtRatio };
  }
  function goalsHtml(G, term, snap, curTerm) {
    var sn = snapForGoal(term, snap, curTerm);
    var rows = (term.program ? term.program.goals : []).map(function (g) {
      var st = goalState(g, sn);
      var w = clamp(st.progress * 100, 0, 100);
      var col = st.met ? "var(--pine)" : (st.progress >= 0.5 ? "var(--gold)" : "var(--seal)");
      var colHex = st.met ? "#3E6B5E" : (st.progress >= 0.5 ? "#A9792B" : "#B03A2E");
      return '<div class="stat" style="margin-bottom:0;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--paper-2)">'
        + '<div style="display:flex;align-items:center;gap:10px">' + vizGauge(st.progress, colHex)
        + '<div style="flex:1;min-width:0"><div class="st" style="margin-bottom:4px"><span>' + esc(g.name) + '</span>' + chip(st.met ? "达标" : (st.progress >= 0.5 ? "推进中" : "滞后"), st.met ? "g" : (st.progress >= 0.5 ? "y" : "b")) + '</div>'
        + '<div class="bar"><i style="width:' + w + '%;background:' + col + '"></i></div>'
        + '<div class="stat-help" style="margin-top:5px">任初 ' + (g.k === "gdp" ? fmtG(g.base) : (g.k === "debtRatio" ? pct(g.base) : num1(g.base))) + ' → 目标 ' + (g.k === "gdp" ? fmtG(g.target) : (g.k === "debtRatio" ? pct(g.target) : num1(g.target))) + '；' + esc(st.label) + '</div></div></div></div>';
    }).join("");
    var grid = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px">' + rows + '</div>';
    return card("施政目标与指标进度", rows ? grid : '<div class="empty">未设目标</div>');
  }
  function policyListCard(G, viewTerm, curTerm, P, snap, terms) {
    var tabs = terms.map(function (t) {
      var on = t.idx === viewTerm.idx;
      return '<button class="mini-btn' + (on ? " on" : "") + '" onclick="HX.policy.uiPickTerm(' + t.idx + ')">第' + displayTerm(G, t.idx) + '届' + (t.idx === curTerm.idx ? "（本届）" : " · 已归档") + '</button>';
    }).join(" ");
    var list = (viewTerm.policies || []).map(function (id) {
      var p = P.policies[id]; if (!p) return "";
      var archived = viewTerm.summary !== null && viewTerm.idx !== curTerm.idx;
      var ev = evalForUI(G, p, snap, archived);
      var sel = _sel === p.id;
      var inherit = p.inherit && p.inherit.toTerm === viewTerm.idx ? ' ' + chip("上届" + ({ continue: "继续", adjust: "调整", pause: "暂停", terminate: "终止", }[p.inherit.decision] || ""), "y") : "";
      return '<div class="net-row" style="' + (sel ? "border-color:var(--seal);background:var(--seal-soft)" : "") + '">'
        + '<div class="net-info"><div class="net-name">' + esc(p.name) + ' ' + chip(STAGE_N[p.stage] || p.stage, p.stage === "ended" ? "b" : (p.stage === "paused" ? "b" : (isActive(p) ? "g" : "y"))) + ' ' + chip(p.themeId ? (THEME_NAME(p.themeId)) : "政策", "") + inherit + '</div>'
        + '<div class="net-role">' + esc(p.dept) + ' · 目标进度 ' + Math.round(fin(ev.progressAvg, 0) * 100) + '%（' + esc(ev.verdict || "") + '） · 年度预算 ' + fmtWan(p.budgetAlloc || 0) + ' · 累计支出 ' + fmtWan(p.spent || 0) + ' · ' + esc(p.scope) + '</div></div>'
        + '<button class="mini-btn' + (sel ? " on" : "") + '" onclick="HX.policy.uiPick(\'' + p.id + '\')">' + (sel ? "已选" : "查看") + '</button></div>';
    }).join("");
    return card("政策清单 · 第 " + displayTerm(G, viewTerm.idx) + " 届（" + (viewTerm.idx === curTerm.idx ? "本届" : "历史档案") + "）",
      '<div class="btn-row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">' + tabs + '</div>' + (list || '<div class="empty">本届没有立项政策</div>')
      + '<div class="map-note" style="margin-top:8px">点「查看」看单项政策的生命周期、预算执行、区域落实与可参与的环节。</div>');
  }
  var _themeNameCache = null;
  function THEME_NAME(id) {
    if (!_themeNameCache) { _themeNameCache = {}; THEMES.forEach(function (t) { _themeNameCache[t.id] = t.name; }); }
    return _themeNameCache[id] || id;
  }
  function effRows(p) {
    var eff = p.effect || {}, pos = [], neg = [];
    DIMS.forEach(function (k) {
      var v = fin(eff[k], 0); if (!v) return;
      var good = isNegDim(k) ? -v : v;
      var txt = DIM_NAME[k] + " " + (good >= 0 ? "+" : "") + num1(good) + "／年（满执行）";
      if (good >= 0) pos.push(txt); else neg.push(txt);
    });
    if (eff.gdpPct) pos.push("GDP 额外增速 +" + (eff.gdpPct * 100).toFixed(1) + "%／年（满执行）");
    if (eff.popPct) pos.push("人口 +" + (eff.popPct * 100).toFixed(1) + "%／年");
    if (eff.debtReduce) pos.push("债务削减 " + (eff.debtReduce * 100).toFixed(1) + "% GDP／年");
    return { pos: pos, neg: neg };
  }
  /* 与 act() 同源的前置条件：界面按它渲染禁用态与原因，act() 仍独立复核 */
  function canOp(G, p, op, arg) {
    var lvl = playerLevel(G);
    var req = OP_REQ[op] || 1;
    if (lvl < req) return { ok: false, why: "需" + LEVEL_NAME[req] };
    var P = ensure(G), term = currentTerm(P);
    if (!term) return { ok: false, why: "当前没有在任领导集体" };
    if (op === "proposeNew") {
      var tpl = TPL[arg];
      if (!tpl) return { ok: false, why: "没有这项政策模板" };
      var dup = (term.policies || []).map(function (id) { return P.policies[id]; }).filter(function (x) { return x && x.tplId === tpl.id && (isActive(x) || x.stage === "adjusting"); })[0];
      if (dup) return { ok: false, why: "《" + tpl.name + "》已在实施，不能重复立项" };
      return { ok: true, why: "" };
    }
    if (!p) return { ok: false, why: "没有选定政策" };
    var prov = playerProv(), row = provRow(G, prov);
    var region = p.regional ? p.regional[prov] : null;
    if (op === "feedback" || op === "localPlan" || op === "adjustProv") {
      if (!row || !region) return { ok: false, why: "你所在的" + (prov || "辖区") + "没有这项政策的执行记录" };
      if (p.stage === "ended" || p.stage === "paused") {
        if (!(op === "localPlan" && p.stage === "paused")) return { ok: false, why: "当前为「" + (STAGE_N[p.stage] || p.stage) + "」，不能办理" };
      }
      if (op === "feedback" && region.lastFbYear === G.year) return { ok: false, why: "今年已报送过基层反馈" };
      if (op === "localPlan" && region.lastPlanYear === G.year) return { ok: false, why: "今年已报送过本市落实方案" };
      if (op === "adjustProv" && region.lastAdjYear === G.year) return { ok: false, why: "今年已调整过本省执行安排" };
      return { ok: true, why: "" };
    }
    if (op === "proposeAdjust") {
      if (!isActive(p)) return { ok: false, why: "不在实施阶段，无需调整" };
      var ev = p.lastEval || policyEval(G, p, snapshot(G));
      var badExec = fin(p.lastExec, 1) < 0.75;
      if (!(badExec || ev.progressAvg < 0.55)) return { ok: false, why: "执行率 " + Math.round(fin(p.lastExec, 1) * 100) + "%、目标进度 " + Math.round(ev.progressAvg * 100) + "%，运行尚可" };
      return { ok: true, why: "" };
    }
    if (op === "pause") { if (!isActive(p)) return { ok: false, why: "不在实施阶段，无法暂停" }; return { ok: true, why: "" }; }
    if (op === "resume") { if (p.stage !== "paused") return { ok: false, why: "不是暂停状态" }; return { ok: true, why: "" }; }
    if (op === "terminate") { if (p.stage === "ended") return { ok: false, why: "已经结束" }; return { ok: true, why: "" }; }
    return { ok: true, why: "" };
  }
  function actionButtons(G, p, term) {
    var lvl = playerLevel(G), out = [];
    function opBtn(op, label, arg, req) {
      req = req || OP_REQ[op];
      var lb = label || OP_LABEL[op];
      if (lvl < req) { out.push('<span class="pill" title="' + esc("需" + LEVEL_NAME[req]) + '">' + esc(lb + "（未解锁：需" + LEVEL_NAME[req] + "）") + '</span>'); return; }
      var c = canOp(G, p, op, arg);
      if (c.ok) out.push('<button class="mini-btn" onclick="HX.policy.uiAct(\'' + op + '\',\'' + esc(arg) + '\')">' + esc(lb) + '</button>');
      else out.push('<button class="mini-btn" disabled title="' + esc(c.why) + '">' + esc(lb) + '（' + esc(c.why) + '）</button>');
    }
    if (p.stage !== "ended") {
      opBtn("feedback", "报送基层执行反馈", p.id);
      opBtn("localPlan", "报送本市落实方案", p.id);
      opBtn("adjustProv", "调整本省执行安排", p.id);
      opBtn("proposeAdjust", "提出政策调整建议", p.id);
      if (p.stage === "paused") opBtn("resume", "恢复实施", p.id);
      else {
        opBtn("pause", "暂停实施", p.id);
        opBtn("terminate", "终止实施", p.id);
      }
    }
    var sug = availableTemplatesForNew(G).slice(0, 2);
    sug.forEach(function (t) { opBtn("proposeNew", "提请新增：" + t.name, t.id, 4); });
    return '<div class="btn-row" style="flex-wrap:wrap;gap:6px">' + out.join("") + '</div>'
      + '<div class="stat-help" style="margin-top:6px">你的职务：' + esc((root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].title) || "干部") +
      '（' + LEVEL_NAME[lvl] + '）。乡镇/县区可报基层反馈；地市可报落实方案；省级可调整本省执行安排；部委可提调整建议或新增议题；国家级可决定暂停、恢复、终止。每项操作每年每项政策限一次，结果立即记账。</div>';
  }
  function policyDetailCard(G, viewTerm, curTerm, p, snap, P) {
    var archived = curTerm && viewTerm.idx !== curTerm.idx && !!viewTerm.summary;
    var ev = evalForUI(G, p, snap, archived);
    var goals = (ev.goals && ev.goals.length ? ev.goals : (p.goals || []).map(function (g) { var st = goalState(g, snap); return { k: g.k, name: g.name, base: g.base, target: g.target, actual: st.cur, progress: st.progress, met: st.met, label: st.label }; }));
    var goalsHtml = goals.map(function (g) {
      var col = g.met ? "var(--pine)" : (g.progress >= 0.5 ? "var(--gold)" : "var(--seal)");
      var colHex = g.met ? "#3E6B5E" : (g.progress >= 0.5 ? "#A9792B" : "#B03A2E");
      return '<div class="stat" style="margin-bottom:6px"><div style="display:flex;align-items:center;gap:8px">' + vizGauge(g.progress, colHex)
        + '<div style="flex:1;min-width:0"><div class="st"><span>' + esc(g.name) + ' ' + chip(g.met ? "达标" : (g.progress >= 0.5 ? "推进中" : "滞后"), g.met ? "g" : (g.progress >= 0.5 ? "y" : "b")) + '</span></div>'
        + '<div class="bar"><i style="width:' + clamp(g.progress * 100, 0, 100) + '%;background:' + col + '"></i></div>'
        + '<div class="stat-help">' + esc(g.label || ("任初 " + g.base + " → 目标 " + g.target)) + '</div></div></div></div>';
    }).join("");
    var recs = (p.records || []).slice(-14).map(function (r) {
      return '<div class="log-item ' + evtClass(r.phase) + '"><span class="when">' + r.y + '年</span><span class="what"><b>' + esc(r.phase) + '</b> ' + esc(r.text) + '</span></div>';
    }).join("");
    var er = effRows(p);
    var c = countStatuses(p.regional);
    var statTxt = ["complete", "partial", "delayed", "adjusted", "paused", "pending"].filter(function (k) { return c[k]; }).map(function (k) { return STATUS_N[k] + " " + c[k] + " 省"; }).join(" · ") || "尚未开展年度执行";
    var body = '<div class="era-row"><i>状态</i>' + chip(STAGE_N[p.stage] || p.stage, p.stage === "ended" ? "b" : (isActive(p) ? "g" : "y"))
      + (p.outcome ? (" " + chip(p.outcome, "b")) : "") + ' ' + chip(ev.verdict || "", ev.verdict === "达成" ? "g" : "y")
      + (p.via === "player" ? ' ' + chip("玩家提请", "y") : "")
      + (p.inherit ? (' ' + chip("跨届：" + p.inherit.why, "y")) : "") + '</div>'
      + '<div class="era-row"><i>牵头部门</i>' + esc(p.dept) + (p.lead ? ("（" + esc(p.lead) + "）") : "") + '</div>'
      + '<div class="era-row"><i>实施范围</i>' + esc(p.scope) + '</div>'
      + '<div class="era-row"><i>政策背景</i>' + esc(p.background) + '</div>'
      + '<div class="era-row"><i>周期与滞后</i>本轮周期 ' + p.dur + ' 年 · 见效滞后期 ' + p.lag + ' 年 · 已实施 ' + fin(p.age, 0) + ' 年' + (p.age <= p.lag && isActive(p) ? '（尚未到见效期，只有投入）' : '') + '</div>'
      + '<div class="era-row"><i>目标进度</i><div style="flex:1;min-width:0">' + goalsHtml + '</div></div>'
      + '<div class="era-row"><i>预算</i>年度需求 ' + fmtWan(p.budgetNeed) + ' · 批准年度 ' + fmtWan(p.budgetAlloc) + ' · 累计支出 ' + fmtWan(p.spent) + ' · 占财政收入 ' + pct(p.costs ? p.costs.revenueShare : 0) + '</div>'
      + (p.lastTransmit ? ('<div class="era-row"><i>传导记录（' + p.lastTransmit.y + '年）</i>财政预算到位 ' + fmtWan(p.lastTransmit.budget) + ' → 推进重点工程 ' + p.lastTransmit.projects + ' 项 → 全国人口 ' + fmtPop(p.lastTransmit.pop) +
          (p.lastTransmit.popGrowth !== null && p.lastTransmit.popGrowth !== undefined ? ('（年度 ' + pct(p.lastTransmit.popGrowth) + '）') : '') +
          (p.lastTransmit.goalChg ? (' → ' + esc(p.lastTransmit.goalChg.name) + '较任初 ' + (p.lastTransmit.goalChg.delta >= 0 ? "+" : "") + num1(p.lastTransmit.goalChg.delta) + ' 分') : '') +
          (p.lastTransmit.service ? ('；民生保障 ' + num1(p.lastTransmit.service.livelihood) + '、生态环境 ' + num1(p.lastTransmit.service.environment) + '、平安建设 ' + num1(p.lastTransmit.service.safety) + ' 分') : '') +
          '（人口与七维为全国年度结果，预算经省级财政账本传导至全国）</div>') : '')
      + '<div class="era-row"><i>预期收益</i>' + esc(er.pos.join("；") || "—") + '</div>'
      + '<div class="era-row cold"><i>代价与副作用</i>' + esc((er.neg.join("；") || "—") + (p.risks && p.risks.length ? ("；风险：" + p.risks.join("；")) : "")) + '</div>'
      + '<div class="era-row"><i>调整条件</i>' + esc(p.adjustCond || "—") + '</div>'
      + '<div class="era-row"><i>退出条件</i>' + esc(p.exitCond || "—") + '</div>'
      + '<div class="era-row"><i>关联政策</i>相关：' + esc((p.related || []).join("、") || "—") + '；冲突：' + esc((p.conflicts || []).join("、") || "无") + '</div>'
      + '<div class="era-row"><i>省级执行</i>' + esc(statTxt) + '</div>'
      + '<div class="sec-t" style="margin-top:10px">生命周期记录（提出 → 论证 → 批准 → 实施 → 评估 → 调整/暂停/结束）</div>'
      + '<div class="log">' + (recs || '<div class="empty">暂无记录</div>') + '</div>'
      + ((!archived && viewTerm.idx === curTerm.idx) ? ('<div class="sec-t" style="margin-top:10px">你可以参与的环节（按职级解锁）</div>' + actionButtons(G, p, curTerm)) : '<div class="map-note" style="margin-top:8px">该届已归档：以上为任期末评估与历史记录，不能对已结束任期操作。</div>');
    return card("政策详情 · " + p.name, body, chip("第 " + displayTerm(G, viewTerm.idx) + " 届", ""));
  }
  function regionMapCard(G, viewTerm, curTerm, p, snap, archived) {
    if (!p) return "";
    var mapReg = root.MAP_REGIONS || [];
    var reg = p.regional || {};
    /* 32 省的旧布局框（m.x0..x1）只到 680×470 以内且彼此重叠；
       这里改画真实省域多边形（GEO_SHAPES，与全国地图同一份几何），viewBox 取底图 960×1034。 */
    var SH = root.GEO_SHAPES || {};
    var GW = (root.GEO_BASE && root.GEO_BASE.W) || 960, GH = (root.GEO_BASE && root.GEO_BASE.H) || 1034;
    var rects = mapReg.map(function (m) {
      var r = reg[m.n] || { status: "none", reason: "尚未安排", exec: 0, spend: 0, alloc: 0 };
      var st = r.status || "none";
      var fill = STATUS_C[st] || STATUS_C.none;
      var sel = _selRegion === m.n;
      var tip = esc(m.n + " · " + (STATUS_N[st] || "") + (r.exec !== undefined ? (" · 执行 " + Math.round(fin(r.exec, 0) * 100) + "%") : "") + "：" + (r.reason || ""));
      var sh = SH[m.k];
      if (sh && sh.d) {
        return '<g style="cursor:pointer" onclick="HX.policy.uiPickRegion(\'' + esc(m.n) + '\')">'
          + '<path d="' + sh.d + '" fill="' + fill + '" fill-opacity="' + (sel ? 0.96 : 0.84) + '" stroke="' + (sel ? "#27384B" : "#F6F1E4") + '" stroke-width="' + (sel ? 5 : 1.8) + '"/>'
          + '<title>' + tip + '</title></g>';
      }
      return '<g style="cursor:pointer" onclick="HX.policy.uiPickRegion(\'' + esc(m.n) + '\')">'
        + '<rect x="' + m.x0 + '" y="' + m.y0 + '" width="' + (m.x1 - m.x0) + '" height="' + (m.y1 - m.y0) + '" rx="6" fill="' + fill + '" fill-opacity="' + (sel ? 0.96 : 0.84) + '" stroke="' + (sel ? "#27384B" : "#F6F1E4") + '" stroke-width="' + (sel ? 3 : 1.5) + '"/>'
        + '<title>' + tip + '</title></g>';
    }).join("");
    var hits = mapReg.filter(function (m) { var sh = SH[m.k]; return !!(sh && sh.d); })
      .sort(function (a, b) { return (SH[b.k].a || 0) - (SH[a.k].a || 0); })
      .map(function (m) {
        var r = reg[m.n] || { status: "none", reason: "尚未安排", exec: 0, spend: 0, alloc: 0 };
        var st = r.status || "none";
        var tip = esc(m.n + " · " + (STATUS_N[st] || "") + (r.exec !== undefined ? (" · 执行 " + Math.round(fin(r.exec, 0) * 100) + "%") : "") + "：" + (r.reason || ""));
        return '<g onclick="HX.policy.uiPickRegion(\'' + esc(m.n) + '\')"><path class="mp-hit" style="fill:none;pointer-events:stroke;stroke-width:10" d="' + SH[m.k].d + '" aria-hidden="true"/><title>' + tip + '</title></g>';
      }).join("");
    var labels = mapReg.map(function (m) {
      var sh = SH[m.k]; if (!sh || !sh.c) return "";
      var sel = _selRegion === m.n;
      return '<text x="' + sh.c[0].toFixed(1) + '" y="' + (sh.c[1] + 8).toFixed(1) + '" text-anchor="middle" font-size="22" font-weight="' + (sel ? "700" : "600") + '" fill="#FBF7EE" stroke="#2B3542" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke" style="pointer-events:none">' + esc(m.n) + '</text>';
    }).join("");
    var legend = ["complete", "partial", "delayed", "adjusted", "paused", "pending"].map(function (k) {
      return '<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px;font-size:11.5px"><i style="display:inline-block;width:11px;height:11px;border-radius:2px;background:' + STATUS_C[k] + '"></i>' + STATUS_N[k] + '</span>';
    }).join("");
    var list = mapReg.map(function (m) {
      var r = reg[m.n] || { status: "none", reason: "尚未安排", exec: 0, spend: 0, alloc: 0, budgetFit: 0 };
      var st = r.status || "none";
      return '<div class="net-row"' + (_selRegion === m.n ? ' style="border-color:var(--seal);background:var(--seal-soft)"' : '') + '>'
        + '<div class="net-info"><div class="net-name">' + esc(m.n) + ' ' + chip(STATUS_N[st] || st, st === "complete" ? "g" : (st === "paused" ? "b" : "y")) + ' ' + chip("执行 " + Math.round(fin(r.exec, 0) * 100) + "%") + '</div>'
        + '<div class="net-role">年度计划 ' + fmtWan(r.alloc || 0) + ' · 实际到位 ' + fmtWan(r.spend || 0) + ' · 预算到位率 ' + pct(r.budgetFit || 0) + '：' + esc(r.reason || "") + '</div></div></div>';
    }).join("");
    var selTxt = "";
    if (_selRegion) {
      var sr = reg[_selRegion] || { status: "none", reason: "尚未安排" };
      var rowsTxt = (viewTerm.policies || []).map(function (id) {
        var q = G.policy.policies[id]; if (!q) return "";
        var qr = q.regional ? (q.regional[_selRegion] || { status: "none", reason: "尚未安排", exec: 0, spend: 0 }) : { status: "none", reason: "已结束", exec: 0, spend: 0 };
        return '<div class="era-row"><i>' + esc(q.name) + '</i>' + chip(STATUS_N[qr.status] || qr.status, qr.status === "complete" ? "g" : "y") + ' 执行 ' + Math.round(fin(qr.exec, 0) * 100) + '% · 到位 ' + fmtWan(qr.spend || 0) + '：' + esc(qr.reason || "") + '</div>';
      }).join("");
      selTxt = '<div class="sec-t" style="margin-top:10px">' + esc(_selRegion) + ' · 各项政策落实情况</div>' + rowsTxt;
    }
    return card("区域执行地图 · " + p.name + "（按省份着色，点击查看原因）",
      '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start">'
      + '<svg viewBox="0 0 ' + GW + ' ' + GH + '" role="img" aria-label="区域执行地图" style="width:100%;max-width:480px;height:auto;background:#E6ECE8;border:1px solid var(--line);border-radius:8px">' + rects + hits + labels + '</svg>'
      + '<div style="flex:1;min-width:260px"><div style="margin-bottom:6px">' + legend + '</div><div class="map-note">颜色 = 本省对该政策的年度执行判断；悬停看状态与执行率，下方列表逐省列出原因（由该省财政质量、经济活力、债务率与政策匹配度算出）。</div></div></div>'
      + (selTxt || '<div class="map-note" style="margin-top:8px">点击地图上任一省份，查看该省对各项政策的落实状态与原因。</div>')
      + list);
  }
  function budgetCard(G, viewTerm, curTerm, P, snap) {
    var polRows = [];
    var rowsHtml = (viewTerm.policies || []).map(function (id) {
      var p = P.policies[id]; if (!p) return "";
      var archived = viewTerm.idx !== curTerm.idx && viewTerm.summary;
      var yrPlan = 0, yrSpend = 0;
      (p.yearLog || []).forEach(function (l) { yrPlan += fin(l.planned, 0); yrSpend += fin(l.spend, 0); });
      var exec = yrPlan > 0 ? yrSpend / yrPlan : 0;
      var ev = evalForUI(G, p, snap, archived);
      polRows.push({ name: p.name, plan: yrPlan, spent: yrSpend, rate: exec });
      return '<tr><td>' + esc(p.name) + '</td><td>' + fmtWan(p.budgetAlloc || 0) + '</td><td>' + fmtWan(yrPlan) + '</td><td>' + fmtWan(yrSpend) + '</td><td>' + Math.round(Math.min(1, exec) * 100) + '%</td><td>' + fmtWan(p.spent || 0) + '</td><td>' + esc(STAGE_N[p.stage] || p.stage) + ' · ' + esc(ev.verdict || "") + '</td></tr>';
    }).join("");
    var plan = (viewTerm.program && viewTerm.program.fiscal) || { committed: 0, capacity: 0, share: 0, plan: [] };
    var acc = viewTerm.accession || snap;
    var debtNow = viewTerm.summary ? viewTerm.summary.debtRatioAfter : (viewTerm.idx === curTerm.idx ? snap.debtRatio : acc.debtRatio);
    var deptArr = viewTerm.program && viewTerm.program.depts || [];
    var depts = deptArr.map(function (d) {
      return '<div class="era-row"><i>' + esc(d.dept) + '</i><span style="flex:1;min-width:0">' + esc(d.duty) + ' ' + chip("在办 " + d.active + "／共 " + d.count + " 项", "") + ' 年度预算 ' + fmtWan(d.budget) + '（占政策预算 ' + Math.round(fin(d.share, 0) * 100) + '%）'
        + '<div class="stat-help">年度计划：' + esc(d.planTxt || "本年度无在办政策") + '</div></span></div>';
    }).join("");
    var deptItems = deptArr.map(function (d, i) {
      return { name: d.dept, value: fin(d.budget, 0), text: fmtWan(d.budget), color: VIZ_COLORS[i % VIZ_COLORS.length] };
    });
    var projects = (viewTerm.program && viewTerm.program.projects || []).map(function (pj) {
      return '<div class="era-row"><i>' + esc(pj.name) + '</i>' + chip(pj.stageLabel, pj.stage === "ended" ? "b" : "y") + ' ' + esc(pj.status) + ' · ' + esc(pj.dept) + ' · 所属政策《' + esc(pj.policyName) + '》</div>';
    }).join("");
    var body = '<div class="era-row"><i>年度政策预算</i>已批准实施 ' + fmtWan(plan.committed) + ' · 占接任年度财政收入 ' + pct(plan.share) + '（接任财政收入 ' + fmtWan(plan.capacity) + '）</div>'
      + '<div class="era-row"><i>债务反馈</i>接任债务率 ' + pct(acc.debtRatio) + ' → 当前／任末 ' + pct(debtNow) + '；政策追加支出通过省级财政账本 queueSpend 计入下一年度支出并影响债务与财政质量。</div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin:10px 0">'
      + '<div><div class="sec-t">政策预算到位对比（累计计划 vs 累计到位）</div>' + (polRows.length ? vizBudgetBars(polRows) : '<div class="empty">暂无政策</div>') + '</div>'
      + '<div><div class="sec-t">部门年度预算占比</div>' + (deptItems.length ? vizDonut(deptItems, fmtWan(plan.committed), "政策总预算") : '<div class="empty">暂无分工</div>') + '</div></div>'
      + '<div class="rank-wrap"><table class="rank"><thead><tr><th>政策</th><th>批准年度预算</th><th>累计计划</th><th>累计到位</th><th>到位率</th><th>累计支出</th><th>状态</th></tr></thead><tbody>'
      + (rowsHtml || '<tr><td colspan="7">暂无政策</td></tr>') + '</tbody></table></div>'
      + '<div class="sec-t" style="margin-top:12px">部门分工</div>' + (depts || '<div class="empty">暂无分工</div>')
      + '<div class="sec-t" style="margin-top:12px">重点工程</div>' + (projects || '<div class="empty">暂无重点工程</div>');
    return card("预算执行 · 部门分工 · 重点工程", body);
  }
  function risksCard(G, viewTerm, curTerm, P) {
    var prog = viewTerm.program || {};
    var risks = (prog.risks || []).map(function (r) { return '<div class="era-row cold"><i>风险</i>' + esc(r) + '</div>'; }).join("");
    var actives = (viewTerm.policies || []).map(function (id) { return P.policies[id]; }).filter(isActive);
    var conf = [];
    actives.forEach(function (p) {
      (p.conflicts || []).forEach(function (cid) {
        actives.forEach(function (q) { if (q.tplId === cid && q.id > p.id) conf.push("《" + p.name + "》与《" + q.name + "》目标相左，同时实施时双方效率按约八五折上下折减（当前折减系数以年度结算记录为准）。"); });
      });
    });
    var body = risks + (conf.length ? ('<div class="sec-t" style="margin-top:8px">政策组合冲突与权衡</div>' + conf.map(function (x) { return '<div class="era-row cold"><i>冲突</i>' + esc(x) + '</div>'; }).join("")) : "")
      + '<div class="map-note" style="margin-top:8px">政策不是必然成功：若连续两年平均执行率低于本届门槛，系统评估将自动压减调整或暂停；目标未达也会如实写入评估与任期总结。</div>';
    return card("实施风险与政策组合权衡", body || '<div class="empty">暂无风险提示</div>');
  }
  function midReviewCard(G, viewTerm, curTerm) {
    var mr = viewTerm.midReview;
    if (!mr) {
      var note = viewTerm.idx === curTerm.idx ? "届中评估将在第 3 年结算后自动生成（含目标进度、预算到位率、问题与调整）。" : "该届未及开展届中评估（中途接档或任期不足）。";
      return card("中期评估", '<div class="empty">' + esc(note) + '</div>');
    }
    var rowsHtml = (mr.policyRows || []).map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.stage) + '</td><td>' + Math.round(fin(r.progress, 0) * 100) + '%</td><td>' + esc(r.verdict || "") + '</td><td>' + Math.round(fin(r.exec, 0) * 100) + '%</td><td>' + fmtWan(r.spent || 0) + '</td></tr>';
    }).join("");
    var verdicts = {};
    (mr.policyRows || []).forEach(function (r) { var v = r.verdict || "未评估"; verdicts[v] = (verdicts[v] || 0) + 1; });
    var vItems = Object.keys(verdicts).map(function (k, i) {
      return { name: k + " " + verdicts[k] + " 项", value: verdicts[k], text: verdicts[k] + " 项", color: /达成/.test(k) && k.indexOf("未") < 0 ? "#3E6B5E" : (k.indexOf("部分") >= 0 ? "#A9792B" : "#B03A2E") };
    });
    var midCharts = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:10px 0">'
      + '<div><div class="sec-t">政策评估结论分布</div>' + (vItems.length ? vizDonut(vItems, String((mr.policyRows || []).length), "项政策") : '<div class="empty">暂无数据</div>') + '</div>'
      + '<div><div class="sec-t">中期关键指标</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
      + '<div style="text-align:center;padding:6px;border:1px solid var(--line);border-radius:8px;background:var(--paper-2)">' + vizGauge(mr.goalAvg, "#3E6B5E") + '<div style="font-size:11.5px;color:var(--ink-2)">平均目标进度</div></div>'
      + '<div style="text-align:center;padding:6px;border:1px solid var(--line);border-radius:8px;background:var(--paper-2)">' + vizGauge(mr.budgetExec, "#A9792B") + '<div style="font-size:11.5px;color:var(--ink-2)">预算到位率</div></div>'
      + '</div></div></div>';
    var body = '<div class="era-row"><i>结论</i><b>' + esc(mr.verdict) + '</b> · 平均目标进度 ' + Math.round(fin(mr.goalAvg, 0) * 100) + '% · 预算到位率 ' + Math.round(fin(mr.budgetExec, 0) * 100) + '%</div>'
      + (mr.issues && mr.issues.length ? ('<div class="era-row cold"><i>发现问题</i>' + mr.issues.map(esc).join("；") + '</div>') : '<div class="era-row"><i>发现问题</i>未发现重大偏离</div>')
      + (mr.adjustments && mr.adjustments.length ? ('<div class="era-row"><i>评估调整</i>' + mr.adjustments.map(esc).join("；") + '</div>') : '<div class="era-row"><i>评估调整</i>本次无需调整</div>')
      + midCharts
      + '<div class="rank-wrap"><table class="rank"><thead><tr><th>政策</th><th>阶段</th><th>目标进度</th><th>评估</th><th>执行率</th><th>累计支出</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
    return card("中期评估 · " + mr.label, body);
  }
  function archiveCard(G, terms, curTerm) {
    var past = terms.filter(function (t) { return t.idx !== curTerm.idx || t.summary; });
    var list = past.map(function (t) {
      var s = t.summary || {};
      var on = _selTerm === t.idx;
      return '<div class="net-row"' + (on ? ' style="border-color:var(--seal);background:var(--seal-soft)"' : '') + '>'
        + '<div class="net-info"><div class="net-name">第 ' + displayTerm(G, t.idx) + ' 届 · ' + esc(t.absStart) + '–' + esc(t.absEnd) + ' 年 ' + chip(t.program ? t.program.title : "", "g") + (s.verdict ? (' ' + chip(s.verdict, s.verdict === "总体达标" ? "g" : "y")) : ' ' + chip("在任", "g")) + '</div>'
        + '<div class="net-role">' + esc(t.leader ? (t.leader.name + "（" + t.leader.label + "）") : "") + ' · 主题：' + esc((t.themes || []).map(function (x) { return x.name; }).join("、"))
        + (s.verdict ? (' · GDP 累计 ' + (s.gdpChg >= 0 ? "+" : "") + s.gdpChg + '% · 债务率 ' + pct(s.debtRatioBefore) + '→' + pct(s.debtRatioAfter) + ' · 目标达成 ' + (s.policies || []).filter(function (r) { return r.verdict === "达成"; }).length + '／' + (s.policies || []).filter(function (r) { return r.verdict !== "论证未通过"; }).length) : "") + '</div></div>'
        + '<button class="mini-btn' + (on ? " on" : "") + '" onclick="HX.policy.uiPickTerm(' + t.idx + ')">' + (on ? "已选" : "查看档案") + '</button></div>';
    }).join("");
    var det = "";
    if (_selTerm !== null) {
      var ft = terms.filter(function (t) { return t.idx === _selTerm; })[0];
      if (ft && ft.summary) {
        var s = ft.summary;
        var pol = (s.policies || []).map(function (r) {
          return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.verdict || "") + '</td><td>' + Math.round(clamp(r.progress, 0, 1) * 100) + '%</td><td>' + fmtWan(r.spent || 0) + '</td><td>' + esc(r.outcome || "") + '</td></tr>';
        }).join("");
        det = '<div class="sec-t" style="margin-top:12px">第 ' + displayTerm(G, ft.idx) + ' 届任期总结（政策档案）</div>'
          + '<div class="era-row"><i>总评</i><b>' + esc(s.verdict) + '</b> · GDP ' + fmtG(s.gdpBefore) + ' → ' + fmtG(s.gdpAfter) + '（' + (s.gdpChg >= 0 ? "+" : "") + s.gdpChg + '%）· 债务率 ' + pct(s.debtRatioBefore) + ' → ' + pct(s.debtRatioAfter) + '</div>'
          + '<div class="era-row"><i>预算执行</i>累计计划 ' + fmtWan(s.budget.planned) + ' · 累计到位 ' + fmtWan(s.budget.spent) + ' · 到位率 ' + Math.round(fin(s.budget.exec, 0) * 100) + '%</div>'
          + '<div class="era-row"><i>主要成绩</i>' + esc((s.achievements || []).join("；") || "无") + '</div>'
          + '<div class="era-row cold"><i>未达预期</i>' + esc((s.shortfalls || []).join("；") || "无") + '</div>'
          + '<div class="era-row cold"><i>遗留问题</i>' + esc((s.legacy || []).join("；") || "无") + '</div>'
          + '<div class="era-row"><i>长期影响</i>' + esc(s.impact || "") + '</div>'
          + '<div class="rank-wrap"><table class="rank"><thead><tr><th>政策</th><th>评估</th><th>进度</th><th>累计支出</th><th>去向</th></tr></thead><tbody>' + pol + '</tbody></table></div>';
      } else if (ft) {
        det = '<div class="map-note" style="margin-top:10px">第 ' + displayTerm(G, ft.idx) + ' 届仍在任，任期总结将在换届时写入档案。</div>';
      }
    }
    return card("政策档案 · 历届任期总结与遗留问题", (list || '<div class="empty">尚无往届档案</div>') + det);
  }

  function screenHtml() {
    var G = root.G;
    if (!G || !G.juris || !G.juris.prov || !root.screenTop) return root.gameHtml ? root.gameHtml() : "";
    var P = ensure(G);
    var curTerm = currentTerm(P);
    if (!curTerm) return root.gameHtml ? root.gameHtml() : "";
    var terms = P.terms || [];
    var snap = snapshot(G);
    var hist = P.history || [], last = hist.length ? hist[hist.length - 1] : null;
    snap.growth = last ? last.growth : null; snap.popGrowth = last ? last.popGrowth : null;
    var viewTerm = curTerm;
    if (_selTerm !== null) {
      var ft = terms.filter(function (t) { return t.idx === _selTerm; })[0];
      if (ft) viewTerm = ft; else _selTerm = null;
    }
    var plist = (viewTerm.policies || []).map(function (id) { return P.policies[id]; }).filter(Boolean);
    if (!_sel || !P.policies[_sel] || !plist.some(function (p) { return p.id === _sel; })) {
      var first = plist.filter(isActive)[0] || plist[0];
      _sel = first ? first.id : null;
    }
    var selP = _sel ? P.policies[_sel] : null;
    if (selP && !plist.some(function (p) { return p.id === selP.id; })) { selP = plist[0] || null; _sel = selP ? selP.id : null; }
    var archived = viewTerm.idx !== curTerm.idx && !!viewTerm.summary;
    var top = root.screenTop("时代政策", absY() + "年 · 第 " + displayTerm(G, curTerm.idx) + " 届领导集体 · " + curTerm.program.title + " · 你可参与层级：" + LEVEL_NAME[playerLevel(G)],
      '<button class="icon-btn" onclick="closeScreen()">返回</button>');
    var body = ( _uiMsg ? '<div class="era-row"><i>操作回执</i>' + esc(_uiMsg) + '</div>' : "")
      + overviewCard(G, viewTerm, curTerm, snap, P)
      + themesCard(viewTerm)
      + goalsHtml(G, viewTerm, snap, curTerm)
      + policyListCard(G, viewTerm, curTerm, P, snap, terms)
      + (selP ? policyDetailCard(G, viewTerm, curTerm, selP, snap, P) : "")
      + (selP ? regionMapCard(G, viewTerm, curTerm, selP, snap, archived) : "")
      + budgetCard(G, viewTerm, curTerm, P, snap)
      + risksCard(G, viewTerm, curTerm, P)
      + midReviewCard(G, viewTerm, curTerm)
      + archiveCard(G, terms, curTerm);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body">' + body + '</div></div></div>';
  }
  function uiPick(id) { _sel = id; _uiMsg = ""; if (root.render) root.render(); }
  function uiPickTerm(i) {
    _selTerm = (i === currentTerm(ensure(root.G)).idx) ? null : i; _sel = null; _uiMsg = "";
    if (root.render) root.render();
    try { var sc = root.document ? root.document.querySelector(".screen") : null; if (sc) sc.scrollTop = 0; } catch (e) { }
  }
  function uiPickRegion(name) { _selRegion = name; if (root.render) root.render(); }
  function uiAct(op, arg) {
    var G = root.G;
    if (!G) return;
    var r = act(G, op, arg);
    _uiMsg = r.msg || "";
    if (r.ok) { if (root.save) { try { root.save(); } catch (e) {} } if (root.toast) { try { root.toast(r.msg); } catch (e) {} } }
    if (root.render) root.render();
  }
  function navHint(G) {
    try {
      var P = ensure(G), t = currentTerm(P);
      if (!t) return "历届领导集体与时代政策";
      var act = (t.policies || []).map(function (id) { return P.policies[id]; }).filter(isActive).length;
      return "第" + displayTerm(G, t.idx) + "届 · " + (t.program ? t.program.title : "") + " · 在实施 " + act + " 项";
    } catch (e) { return "历届领导集体与时代政策"; }
  }

  /* ============================================================
     十三、自检（供 HX_DEBUG.policy 调用）
     ============================================================ */
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var P = ensure(G);
      if (!P) return ["HX.policy 没挂上"];
      if (!P.terms.length) flags.push("没有领导集体任期");
      var t = currentTerm(P);
      if (t) {
        if (!t.program || !t.program.title || !t.program.background || !t.program.philosophy) flags.push("施政纲领缺项");
        if (!t.program || !t.program.strategy || !t.program.strategy.line) flags.push("国家战略缺项");
        if (!t.program || !(t.program.goals || []).length) flags.push("施政目标为空");
        if (!t.program || !(t.program.depts || []).length) flags.push("部门分工为空");
        if (!t.program || !t.program.fiscal) flags.push("财政安排缺项");
        if (!t.program || !(t.program.projects || []).length) flags.push("重点工程为空");
        if (!t.themes || t.themes.length < 2) flags.push("时代主题不足两项");
        (t.themes || []).forEach(function (th) {
          if (!th.why || !th.need || !th.benefit || !th.cost || !th.risk || !th.duration || !th.exit) flags.push("主题字段不完整：" + th.id);
        });
        if (!(t.policies || []).length) flags.push("本届没有政策");
        (t.policies || []).forEach(function (id) {
          var p = P.policies[id];
          if (!p) { flags.push("政策缺失：" + id); return; }
          ["dept", "scope", "background", "budgetNeed", "cycle", "goals", "records", "costs", "risks", "adjustCond", "exitCond", "related", "conflicts"].forEach(function (k) {
            if (p[k] === undefined) flags.push("政策 " + p.name + " 缺字段 " + k);
          });
          if (!p.records || !p.records.length || p.records[0].phase !== "提出") flags.push("政策生命周期起点缺失：" + p.name);
          if (!p.records.some(function (r) { return r.phase === "论证"; })) flags.push("政策缺论证记录：" + p.name);
          if (p.stage !== "ended" && !p.records.some(function (r) { return r.phase === "批准"; })) flags.push("政策缺批准记录：" + p.name);
          if ((p.regional && Object.keys(p.regional).length === 0) && p.stage !== "ended") flags.push("省级执行记录为空：" + p.name);
          if (p.effectFromYear && (p.effectFromYear - p.createdYear) !== (p.lag + 1)) flags.push("见效滞后期不符：" + p.name + " 创建年 " + p.createdYear + " 见效年 " + p.effectFromYear + " 滞后期 " + p.lag);
          if (p.regional) Object.keys(p.regional).forEach(function (pn) {
            var r = p.regional[pn];
            if (r.status && !STATUS_N[r.status]) flags.push("未知执行状态：" + r.status);
            if (r.status && r.status !== "pending" && !r.reason) flags.push("省级缺原因：" + p.name + "/" + pn);
          });
        });
        var s1 = snapshot(G), s2 = snapshot(G);
        if (JSON.stringify(s1) !== JSON.stringify(s2)) flags.push("全国底账快照不确定");
        var th1 = evaluateThemes(s1, t.leader), th2 = evaluateThemes(s2, t.leader);
        if (JSON.stringify(th1) !== JSON.stringify(th2)) flags.push("时代主题推导不确定");
      }
      if (typeof root.SAVE_DEFAULTS !== "undefined" && !("policy" in root.SAVE_DEFAULTS)) flags.push("G.policy 没登记进 SAVE_DEFAULTS");
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  var API = {
    boot: boot, ensure: ensure, tick: tick, termHook: termHook, act: act,
    selfTest: selfTest, screenHtml: screenHtml, navHint: navHint,
    uiPick: uiPick, uiPickTerm: uiPickTerm, uiPickRegion: uiPickRegion, uiAct: uiAct,
    snapshot: snapshot, evaluateThemes: evaluateThemes, leaderProfile: leaderProfile,
    policyEval: policyEval, activeConflictMap: activeConflictMap,
    THEMES: THEMES, TPL: TPL, STAGE_N: STAGE_N, STATUS_N: STATUS_N, DIM_NAME: DIM_NAME,
    playerLevel: playerLevel, OP_REQ: OP_REQ, OP_LABEL: OP_LABEL, LEVEL_NAME: LEVEL_NAME,
    canOp: canOp,
    currentTerm: function (G) { return currentTerm(ensure(G)); },
    _empty: emptyPolicy
  };
  HX.policy = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
