/* V9 政策深度评估：对 HX.policy 全部政策模板逐项给出背景、分歧、执行差异、真实数据影响、群体反应、短期与长期后果、后世评价。
   只读取 HX.policy 的真实政策档案（G.policy.policies / regional / yearLog / summary）与全国底账，不编造未发生的执行数据；
   深度评估结果以纯 JSON 落在 G.policy.depth，随存档往返。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  /* 每项政策模板的固定分析底稿（分歧/受损与受益群体/短期与长期后果/后世评价口径）；真实执行数据另由 run() 计算拼接。 */
  var DOC = {
    p_industry: {
      debate: "主张者认为设备更新与产业链延伸是财政增收的根；质疑者担心专项补贴变成低水平重复建设，且挤占环境容量。",
      win: "规模以上制造企业、县域配套小厂、产业园区就业的年轻人",
      lose: "高耗能高排放企业的周边居民、被压缩的生态治理预算",
      short: "技改项目集中上马，工业用电与投资先热，财政支出同步走高。",
      long: "若形成真实工艺升级，三五年后税基变厚；若只换了设备，产能过剩与债务会留给下任。",
      legacy: "后世看这项政策，先看产业园区夜里亮不亮灯，再看河里的水有没有再浑。"
    },
    p_tax_cut: {
      debate: "减税降费松了企业现金流，但财政缺口靠什么补，会上始终没有一致答案：一派主张压支出，一派主张扩债。",
      win: "中小微企业、制造业、刚起步的个体工商户",
      lose: "依赖财政转移支付的乡镇、基层单位人头经费",
      short: "企业账上现金变宽，财政收入增速当期就往下掉。",
      long: "若企业把省下的钱拿去扩产，多年后税基回流；若只是保命钱，减税就变成持续减收。",
      legacy: "后人算这笔账，常说减税那几年是最松快的年份，也是基层最难发工资的年份。"
    },
    p_consumption: {
      debate: "一派认为消费是信心的结果而不是原因，补贴只能让本来要花的钱提前花；另一派认为县域商业设施不补，钱也没有地方花。",
      win: "县城与乡镇商户、服务业从业者、有消费能力的城镇居民",
      lose: "配套出钱的县级财政、被挪用的其他民生项目",
      short: "商圈与生活圈项目开工，社零数字短期抬头。",
      long: "商业基础设施留下来，但若居民收入没跟上，建成后容易空置。",
      legacy: "后世评价这项政策，看的是县城夜市还热不热闹，而不是当年发了多少消费券。"
    },
    p_edu: {
      debate: "教育投入是共识，争的是钱先给城区名校还是先补乡村薄弱校，以及职教与普高如何分岔。",
      win: "乡村学龄儿童、基层教师、职教学生与用工企业",
      lose: "短期内看不到政绩反馈的任期、被调剂走资金的短期项目",
      short: "校舍与实训基地开工，财政只见投入不见产出。",
      long: "一届任期内难见回报，但十数年后人手素质与产业适配会替这届说话。",
      legacy: "后世提起时，往往不记得当年的剪彩，只记得哪一届把村小漏雨的屋顶修好了。"
    },
    p_health: {
      debate: "县域医共体方向无争议，分歧在编制与薪酬谁出：地方担心增编包袱，卫生系统担心只建楼不派人。",
      win: "乡镇居民、慢性病患者、基层医护人员",
      lose: "把病人虹吸到省城的城市三甲医院、配套紧张的县财政",
      short: "卫生院设备到位，群众看病先少跑一段路。",
      long: "基层首诊真正立起来后，医保支出与因病致贫会慢慢下降；若人才不留下，设备会吃灰。",
      legacy: "后人看的是乡镇卫生院夜里还有没有值班医生，不是墙上有没有新牌子。"
    },
    p_housing: {
      debate: "建保障房还是发现金补贴，会上争得很凶：前者见效慢占地，后者快但容易推高租金。",
      win: "新市民、青年职工、棚户区居民",
      lose: "土地财政依赖度高的市县、被压缩的经营性用地指标",
      short: "保障房与旧改项目开工，房地产开发投资得到托底。",
      long: "居住成本下去，城市才留得住年轻人；若选址偏远、配套不足，空置房源会成为新包袱。",
      legacy: "后世评说住房政策，常看刚毕业的年轻人租不租得起，而不是卖了多少地。"
    },
    p_infra: {
      debate: "基建拉增长最快，也最容易被质疑铺摊子、增隐性债务；争的是先修桥还是先补管网。",
      win: "建筑与建材行业、被带动的沿线县市、通勤群众",
      lose: "背债的县级财政、被挤占的民生支出",
      short: "投资与用工立竿见影，GDP 当期就好看。",
      long: "路通桥通若引来产业，就是厚家底；若车流稀少，养护费和利息将成为多年负担。",
      legacy: "后世走过那座桥的人，很少知道是谁拍的板；账本上却记得这笔钱是谁借的。"
    },
    p_rail: {
      debate: "铁路是百年工程，争论在干线优先还是支线普惠，以及地方配套出资比例。",
      win: "沿线节点城市、铁路与物流从业者、外出务工人员",
      lose: "非沿线县市、出资压力大的地方财政",
      short: "征地拆迁与路基施工率先启动，投资额巨大而通车尚远。",
      long: "通车后时空距离压缩，节点城市与物流产业受益；选线失误则留下亏损支线与高额维护费。",
      legacy: "后世评价铁路，看的是小县城站台上有没有人等车，而不是通车仪式摆了多少桌。"
    },
    p_green: {
      debate: "环保指标与增长目标常打架：一派要关停限期整改，一派主张给企业过渡期与技术资金。",
      win: "沿河沿湖居民、呼吸道疾病患者、生态旅游与绿色产业",
      lose: "被限产整改的纳税大户、依赖高污染企业的乡镇就业",
      short: "关停与整改令下，局部税收与就业承压，水质空气数据先改善。",
      long: "生态底线守住了，绿色产业才有可能进来；若一刀切断了生计，反弹与信访也会积压。",
      legacy: "后世看这条河清不清，就能大致猜出那一届环保是真干还是走过场。"
    },
    p_energy: {
      debate: "能源保供与转型节奏之争：先上新能源还是先保煤电兜底，补贴退坡时点也是焦点。",
      win: "新能源设备企业、电网改造地区、用能成本敏感的新兴产业",
      lose: "传统能源产区就业、承担转型成本的用电企业",
      short: "新能源项目与电网改造开工，装机数字快速上升。",
      long: "能源结构一旦调过来，长期成本与污染都会下降；但储能与调峰若不配套，供电不稳会反噬工业。",
      legacy: "后世看山脊上的风机转不转、冬天会不会限电，给这项政策打分。"
    },
    p_safety: {
      debate: "安全生产绝不能松是共识，争的是关停整顿的力度与补偿，基层监管人手从哪来。",
      win: "一线工人、矿区周边居民、守法经营的企业",
      lose: "被停产整顿的小矿小厂、短期税收与就业",
      short: "隐患排查与停产整顿密集，事故数字先压下去，部分产能停摆。",
      long: "监管规程固化后，事故与赔偿长期减少；若只是运动式检查，风头一过又回老路。",
      legacy: "后世记这项政策，往往是因为某一年没有发生本可能发生的事故。"
    },
    p_food: {
      debate: "耕地红线与种粮收益如何兼顾：一派主张提高直补，一派主张靠规模经营与高标准农田。",
      win: "种粮大户、粮食主产区县、承担保供任务的供销与仓储体系",
      lose: "被划入红线而无法开发的城郊村镇、财政配套压力",
      short: "高标准农田与水利项目开工，播种面积先稳住。",
      long: "粮仓稳则物价稳，是慢变量里的压舱石；若只保面积不提收益，撂荒与种树会暗中发生。",
      legacy: "后世不常提起这项政策，直到某一年的粮价替它说话。"
    },
    p_admin: {
      debate: "放权便民方向一致，分歧在于部门数据肯不肯放、编制与审批权怎么重新分。",
      win: "办事企业与群众、外来投资者、创业青年",
      lose: "被削权的审批部门、被压缩的基层临时聘用岗位",
      short: "窗口合并、材料精简，办事时长先缩短，也有部门消极应付的阵痛。",
      long: "制度成本降下来会成为长期竞争力；若只改牌子不改流程，群众仍要多跑一趟。",
      legacy: "后世评价这项改革，看老百姓办一件事跑几个门，而不是墙上挂了几块牌子。"
    },
    p_soe: {
      debate: "国企改革触及利益最深：一派主张重组减亏，一派担心失业与国有资产流失。",
      win: "有竞争力的国资业务板块、债权人、地方整体财政",
      lose: "被重组企业的冗员、依赖补贴与垄断资源的旧业务",
      short: "重组与清退启动，职工安置与债务处置压力集中显现。",
      long: "机制理顺后国资收益会反哺财政；若重组只是换牌子，亏损与补贴会照旧。",
      legacy: "后世翻国资账，看的是那些企业自己能不能活，不是换过几任董事长。"
    },
    p_finance_risk: {
      debate: "化债力度之争：一派要趁早挤脓包，一派担心抽走项目资金导致增长失速。",
      win: "长期财政健康、后任主政者、持有地方债的金融机构",
      lose: "在建项目承包商、依赖项目补贴的县市、短期增长与就业",
      short: "新增项目压减、资金腾挪还债，投资与增速短期承压。",
      long: "债务率降下来，未来才能腾出钱办民生；若只展期不追责，风险只是往后挪。",
      legacy: "后世看这笔账，会记得谁在任上把利息压住了，也会记得谁把雷留到了下一届。"
    },
    p_trade: {
      debate: "开放是方向，争的是资金先补沿海口岸还是内陆通道，以及外部风险下如何分散市场。",
      win: "外贸企业、口岸与物流城市、相关就业群体",
      lose: "内陆起点弱的小省、对外部环境高度敏感的配套小厂",
      short: "口岸通关与展会支持到位，外贸订单与货运量先回升。",
      long: "通道与客户关系沉淀下来，抗外部波动能力增强；若只补沿海，区域差距会继续拉大。",
      legacy: "后世看港口集装箱与内陆班列，评这项政策是不是只肥了本来就富的地方。"
    },
    p_tech: {
      debate: "科技投入回报慢、风险高，争的是集中攻关几个卡点还是撒胡椒面，引才给钱还是给平台。",
      win: "科研人员、高新技术企业、年轻人创业团队",
      lose: "短期看不到成果的换届政绩、被挤占的普惠民生经费",
      short: "实验室、人才公寓与攻关项目启动，只见投入不见产出。",
      long: "关键领域突破后收益巨大且长期；若只重申报不重转化，经费会沉淀成空楼与报表。",
      legacy: "后世评科技投入，看的是十年后有没有一项技术当初只有这里肯投钱。"
    },
    p_childcare: {
      debate: "托育与养老都是刚需，争的是政府直接办还是补贴社会力量，以及运营亏损由谁兜底。",
      win: "双职工家庭、年轻父母、社区老年居民、照护从业者",
      lose: "承担长期运营补贴的县区财政、被挤占的其他社区经费",
      short: "社区托育点与养老设施开工，预约排队现象先缓解一部分。",
      long: "服务网络成形后，家庭照护负担与生育顾虑下降；若只建不管，空置与高收费会同时出现。",
      legacy: "后世看年轻父母下班能不能按时接孩子，看独居老人有没有人上门。"
    },
    p_pension: {
      debate: "养老服务责任边界之争：家庭、社会、政府各出多少，护理人员待遇提到什么水平。",
      win: "高龄与失能老人家庭、社区养老从业者",
      lose: "刚性支出压力大的地方财政、被压缩的其他项目",
      short: "照护名单与社区站点铺开，刚性支出当年即增加。",
      long: "老龄化持续加深，今天铺的服务网决定十年后的照护底线；投入不足则缺口越滚越大。",
      legacy: "后世自己老了的时候，才会真正评价这一届在养老上舍不舍得花钱。"
    },
    p_population: {
      debate: "生育与青年就业投入见效极慢，争的是发现金补贴还是补托育、住房、就业岗位。",
      win: "育龄家庭、高校毕业生、初入职场青年",
      lose: "短期财政、期待立刻看到人口数字回升的政绩考核",
      short: "补贴与见习岗位落地，申领与登记数字先动，出生率短期难改。",
      long: "若能降低婚育与就业成本，人口与人才曲线或在多年后放缓下滑；单靠补贴往往效果有限。",
      legacy: "后世评价人口政策，很少看当年发布会，只看校园和产房里还有没有人。"
    }
  };

  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function fin(v, d) { v = +v; return isFinite(v) ? v : (d || 0); }
  function absY(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmtWan(v) { v = fin(v, 0); return Math.abs(v) >= 10000 ? (v / 10000).toFixed(2) + " 亿" : Math.round(v) + " 万"; }

  function templates() {
    var P = HX.policy;
    if (!P || !P.TPL) return [];
    return Object.keys(P.TPL).map(function (k) { return P.TPL[k]; });
  }

  function policyList(G) {
    var P = G && G.policy;
    if (!P || !P.policies) return [];
    return Object.keys(P.policies).map(function (k) { return P.policies[k]; }).filter(Boolean);
  }

  function latestFor(G, tplId) {
    var list = policyList(G).filter(function (p) { return p.tplId === tplId; });
    if (!list.length) return null;
    list.sort(function (a, b) { return (fin(b.createdYear, 0) - fin(a.createdYear, 0)) || (fin(b.termIdx, 0) - fin(a.termIdx, 0)); });
    return list[0];
  }

  function regionalStats(p) {
    var reg = (p && p.regional) || {}, count = { complete: 0, partial: 0, delayed: 0, adjusted: 0, paused: 0, pending: 0, none: 0 };
    var names = { complete: [], partial: [], delayed: [], paused: [], adjusted: [] };
    Object.keys(reg).forEach(function (k) {
      var r = reg[k] || {}, st = r.status || "none";
      if (count[st] === undefined) count[st] = 0;
      count[st]++;
      if (names[st]) names[st].push(k);
    });
    return { count: count, names: names };
  }

  function evalPolicy(G, p, tpl) {
    var P = HX.policy;
    var ev = null;
    try { if (P && typeof P.policyEval === "function") ev = P.policyEval(G, p, P.snapshot ? P.snapshot(G) : null); } catch (e) { ev = null; }
    if (!ev && p && p.result) ev = p.result;
    ev = ev || {};
    var rs = regionalStats(p);
    var prog = clamp(fin(ev.progressAvg, 0), 0, 1);
    var spent = fin(p.spent, 0), alloc = fin(p.budgetAlloc, 0), need = fin(p.budgetNeed, 0);
    var exec = alloc > 0 ? clamp(spent / alloc, 0, 1.5) : 0;
    var stTxt = ["complete", "partial", "delayed", "adjusted", "paused", "pending"].filter(function (k) { return rs.count[k]; }).map(function (k) { return ({ complete: "完成", partial: "部分落实", delayed: "滞后", adjusted: "调整", paused: "暂停", pending: "待启动" })[k] + " " + rs.count[k] + " 省"; }).join("、") || "尚未开展年度执行";
    var diff = stTxt;
    if (rs.names.delayed.length) diff += "；滞后省份：" + rs.names.delayed.slice(0, 5).join("、") + (rs.names.delayed.length > 5 ? " 等" : "");
    if (rs.names.paused.length) diff += "；暂停：" + rs.names.paused.slice(0, 5).join("、");
    if (rs.names.adjusted.length) diff += "；调整安排：" + rs.names.adjusted.slice(0, 5).join("、");
    if (rs.names.complete.length) diff += "；完成较好：" + rs.names.complete.slice(0, 5).join("、");
    var goals = (ev.goals && ev.goals.length ? ev.goals : []).slice(0, 3).map(function (g) {
      return (g.name || g.k || "目标") + " " + (g.met ? "达标" : ("进度 " + Math.round(clamp(fin(g.progress, 0), 0, 1) * 100) + "%"));
    }).join("；");
    var data = "实施 " + fin(p.age, 0) + " 年（周期 " + (p.dur || tpl.dur) + " 年，滞后 " + (p.lag != null ? p.lag : tpl.lag) + " 年）；年度预算 " + fmtWan(alloc) + "、累计支出 " + fmtWan(spent)
      + (alloc > 0 ? "（执行率 " + Math.round(exec * 100) + "%）" : "") + "；目标进度 " + Math.round(prog * 100) + "%（" + (ev.verdict || (p.stage === "ended" ? (p.outcome || "已结束") : "在办")) + "）"
      + (goals ? "；" + goals : "");
    var statTxt = p.stage === "ended" ? (p.outcome || "已结束") : (p.stage === "paused" ? "暂停实施" : "在实施");
    return { tplId: tpl.id, name: p.name || tpl.name, status: statTxt, stage: p.stage || "", outcome: p.outcome || "", verdict: ev.verdict || "", progress: prog, exec: exec, spent: spent, alloc: alloc, regional: rs.count, execDiff: diff, dataImpact: data, years: fin(p.age, 0) };
  }

  function reactionOf(r) {
    var d = DOC[r.tplId] || {};
    if (r.status === "未立项") return "尚未进入公众视野；相关群体只在讨论中提及。";
    if (r.progress >= 0.65 && r.exec >= 0.6) return "受益群体评价偏正面：" + (d.win || "群众") + "先感到便利；承担成本的一方仍有怨言，但声势较弱。";
    if (r.progress < 0.35 || (r.regional && r.regional.delayed > 0)) return "受益群体觉得雷声大雨点小；" + (d.lose || "成本承担者") + "的不满更直接，基层有“文件下来、钱没下来”的反映。";
    return "受益群体与承担成本者各有说法：" + (d.win || "受益者") + "认为方向对，进度慢；" + (d.lose || "承担者") + "担心代价被低估。";
  }

  function legacyOf(r, tpl) {
    var d = DOC[r.tplId] || {};
    if (r.status === "未立项") return "未及实施，史志只留下议题名称。";
    var tail;
    if (r.outcome && /终止|未通过/.test(r.outcome)) tail = "半途而止，后任提起时多带几分惋惜或庆幸。";
    else if (r.verdict === "达成") tail = "任期评估记为达成，后来者多半沿用其框架。";
    else if (r.stage && r.stage !== "ended") tail = "至本届结束尚未收官，真正的评价要等下一届把账接过去。";
    else if (r.progress < 0.4) tail = "评估未达预期，后世多把它当作“文件热、落地冷”的例证。";
    else tail = "目标部分兑现，功过相抵，留给后世的是半成品与未竟之问。";
    return (d.legacy || "后世自有公论。") + tail;
  }

  function buildOne(G, tpl, snap) {
    var d = DOC[tpl.id] || {};
    var p = latestFor(G, tpl.id);
    var base = {
      tplId: tpl.id, name: tpl.name, theme: tpl.theme || "", dept: tpl.dept || "", y: absY(G),
      background: tpl.background || (p && p.background) || "",
      debate: d.debate || "文件内外对节奏与代价有不同看法。",
      win: d.win || "", lose: d.lose || ""
    };
    if (!p) {
      base.status = "未立项";
      base.execDiff = "尚无省级执行记录。";
      base.dataImpact = "尚未立项，无预算与目标数据。";
      base.groupReaction = "尚未进入公众视野；相关群体只在讨论中提及。";
      base.shortTerm = "未启动，无当期影响。";
      base.longTerm = "未实施，无长期后果。";
      base.legacy = legacyOf(base, tpl);
      base.implemented = false;
      return base;
    }
    var r = evalPolicy(G, p, tpl);
    var out = {};
    Object.keys(base).forEach(function (k) { out[k] = base[k]; });
    Object.keys(r).forEach(function (k) { out[k] = r[k]; });
    out.implemented = true;
    out.groupReaction = reactionOf(r);
    out.shortTerm = (d.short || "项目启动，投入先行。") + " 实际：" + (r.alloc > 0 ? ("预算到位 " + fmtWan(r.alloc) + "，累计已支 " + fmtWan(r.spent) + "。") : "尚无年度预算到位记录。");
    out.longTerm = (d.long || "效果需数年方显。") + " 现状：" + (r.stage === "ended" ? ("已" + (r.outcome || "结束") + "（" + (r.verdict || "无评估") + "，进度 " + Math.round(r.progress * 100) + "%）。") : ("仍在推进，进度 " + Math.round(r.progress * 100) + "%，须留待后任评估。"));
    out.legacy = legacyOf(r, tpl);
    return out;
  }

  function ensureStore(G) {
    if (!G) return null;
    if (!G.policy) G.policy = { v: 1, terms: [], policies: {}, order: [], log: [], ops: [], history: [], lastYear: 0, seq: 0 };
    return G.policy;
  }

  function refresh(G) {
    G = G || root.G;
    if (!G) return null;
    try {
      var P = ensureStore(G);
      var snap = (HX.policy && typeof HX.policy.snapshot === "function") ? HX.policy.snapshot(G) : null;
      var items = {}, done = 0;
      templates().forEach(function (tpl) {
        var it = buildOne(G, tpl, snap);
        items[tpl.id] = it;
        if (it.implemented) done++;
      });
      P.depth = { v: 1, y: absY(G), total: templates().length, implemented: done, items: items };
      return P.depth;
    } catch (e) { return null; }
  }

  function ensureDepth(G) {
    G = G || root.G;
    if (!G) return null;
    if (!G.policy || !G.policy.depth || !G.policy.depth.items || G.policy.depth.v !== 1) return refresh(G);
    return G.policy.depth;
  }

  function items(G) {
    var d = ensureDepth(G);
    if (!d) return [];
    return templates().map(function (t) { return d.items[t.id]; }).filter(Boolean);
  }

  function get(G, tplId) {
    var d = ensureDepth(G);
    return (d && d.items && d.items[tplId]) || null;
  }

  function selfTest(G) {
    G = G || root.G;
    var tpls = templates(), its = items(G), bad = [];
    if (tpls.length < 17) bad.push("政策模板不足 17 项：" + tpls.length);
    if (its.length !== tpls.length) bad.push("深度评估条目与模板不一致：" + its.length + "/" + tpls.length);
    its.forEach(function (it) {
      ["background", "debate", "execDiff", "dataImpact", "groupReaction", "shortTerm", "longTerm", "legacy"].forEach(function (k) {
        if (!it[k] || String(it[k]).length < 6) bad.push(it.name + " 缺 " + k);
      });
    });
    return { ok: bad.length === 0, total: tpls.length, implemented: its.filter(function (x) { return x.implemented; }).length, bad: bad };
  }

  function itemsHtml(G, onlyImplemented) {
    var list = items(G).filter(function (x) { return !onlyImplemented || x.implemented; });
    if (!list.length) return '<p class="v9-mem-empty">尚无立项政策可供深度评估。</p>';
    return list.map(function (it) {
      return '<details class="v9-depth-item"><summary><b>' + esc(it.name) + '</b><span class="v9-depth-status">' + esc(it.status) + (it.implemented ? (' · 进度 ' + Math.round(it.progress * 100) + '%') : '') + '</span></summary>'
        + '<div class="v9-depth-body">'
        + '<p><label>背景</label>' + esc(it.background) + '</p>'
        + '<p><label>争论与分歧</label>' + esc(it.debate) + '</p>'
        + '<p><label>执行差异</label>' + esc(it.execDiff) + '</p>'
        + '<p><label>真实数据</label>' + esc(it.dataImpact) + '</p>'
        + '<p><label>群体反应</label>' + esc(it.groupReaction) + '</p>'
        + '<p><label>短期后果</label>' + esc(it.shortTerm) + '</p>'
        + '<p><label>长期后果</label>' + esc(it.longTerm) + '</p>'
        + '<p><label>后世评价</label>' + esc(it.legacy) + '</p>'
        + '</div></details>';
    }).join("");
  }

  var API = {
    v: 1, refresh: refresh, ensure: ensureDepth, items: items, get: get,
    selfTest: selfTest, itemsHtml: itemsHtml, DOC: DOC, templates: templates
  };
  HX.polDepth = API;
  HX.policyDepth = API;

  /* 每年随故事层年度结算刷新一次，并挂到 story 的 policyEval 结果上供回忆录/结局使用 */
  function install() {
    if (API._installed) return;
    API._installed = true;
    var S = HX.story;
    if (S && typeof S.polDepthRefresh === "function") { try { S.polDepthRefresh(); } catch (e) {} }
  }
  API.install = install;
  try { install(); } catch (e) {}
})(typeof window !== "undefined" ? window : this);
