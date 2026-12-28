/* ============================================================
   政务运行 · 批办闭环 + 本职要务（admin.js）
   ------------------------------------------------------------
   V8-3「党政运行与差异化职位」：
   ① 统一任务链：问题 → 请示 → 批示 → 承办 → 督办 → 反馈
      - G.admin.issues 一件一条，六节点状态逐格落档；
      - 请示三口径（实情直报 / 带方案请示 / 口头汇报转书面）决定批示类型与支持力度；
      - 承办三方式（亲自盯办 / 交办分管部门 / 抽调专班）给出期限与承办力度；
      - 督办三方式（实地督查 / 书面调度 / 约谈提醒）再加力度；
      - 反馈（据实反馈 / 报喜不报忧 / 申请延期）按综合力度定「实 / 半 / 空」，
        报喜兜不住的当场翻车；
      - 逾期每月通报扣分，逾期两月自动按「空」销号。
   ② 路线 × 岗位专属面板：本职要务
      - 按当前路线（curTrackKey）给三项月度要务，正职 / 副职口径不同；
      - 每月每项可办一次，扣精力、走 applyFx 统一结算；
      - 主界面卡片 + 政务运行全屏 + 导航按钮（带待办角标）。

   挂载：window.HX.admin；行内点击入口挂在 window.hxAdmAct / hxAdmTask / hxAdmMeet。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clampv(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function esc0(s) {
    return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  function rngFrom(seed) {
    var f = null;
    if (typeof root.RNG === "function") { f = new root.RNG(seed); return f; }
    /* 兜底：线性同余，仅自检环境（RNG 不在）时用 */
    var s = (seed | 0) || 1;
    return {
      next: function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; },
      range: function (a, b) { return a + Math.floor(this.next() * (b - a + 1)); },
      pick: function (arr) { return arr[Math.floor(this.next() * arr.length) % arr.length]; },
      chance: function (p) { return this.next() < p; }
    };
  }
  function absM() { return (typeof root.monthSeq === "function") ? root.monthSeq() : (root.G.year * 12 + root.G.month); }
  function curTrack() {
    var k = (typeof root.curTrackKey === "function") ? root.curTrackKey() : "party";
    return (root.TRACK_MAP && root.TRACK_MAP[k]) ? k : "party";
  }
  function curDeptK() {
    return (typeof root.curDeptKey === "function") ? (root.curDeptKey() || "") : "";
  }
  function fmtAm(am) {
    var y = Math.floor((am - 1) / 12), m = ((am - 1) % 12) + 1;
    return "第" + y + "年" + m + "月";
  }
  function placeNow() {
    try { return (typeof root.placeOf === "function") ? root.placeOf(root.G.rank) : ""; } catch (e) { return ""; }
  }
  function isChief() {
    try {
      var r = root.ROLES[root.G.rank];
      return !!(r && String(r.duty || "").indexOf("主持") >= 0);
    } catch (e) { return false; }
  }

  /* ============================================================
     一、数据 · 各路线的问题池（问题 → 请示 → 批示 … 的起点）
     ============================================================ */
  var ADMIN_CHAIN = {
    party: [
      { t: "跨部门事项久拖不决", src: "部门反映", dim: "economy",
        d: "{place}一件涉及多个站所的审批事项在几个部门之间转了三个月，企业来回跑了七趟，最后又转回了第一站。" },
      { t: "重点任务落实进度滞后", src: "督查通报", dim: "achievement",
        d: "上级部署的年度重点任务，截至本月中旬开工率不到一半，督查通报已经点了名。" },
      { t: "基层反映迎检负担不减反增", src: "基层反映", dim: "sentiment",
        d: "村（社区）干部反映，这个月迎检材料比上月多了三成，白天迎检、晚上补台账。" }
    ],
    drc: [
      { t: "重点项目用地卡壳", src: "项目单位反映", dim: "economy",
        d: "{place}一个列入年度计划的重点项目，用地手续卡在环节上已逾两月，设备已进场却开不了工。" },
      { t: "招商承诺兑现不到位", src: "企业来信", dim: "economy",
        d: "两家签约企业反映，当初承诺的配套道路和要素保障迟迟没有落地，已有撤资念头。" },
      { t: "专项债项目支出缓慢", src: "财政通报", dim: "finance",
        d: "上级通报显示，本地专项债资金支出进度排在后列，项目前期工作拖了后腿。" }
    ],
    fiscal: [
      { t: "平台公司债务临近到期", src: "审计提示", dim: "debt",
        d: "审计提示：本地一家平台公司下季度有较大规模债务到期，偿债来源尚未落实。" },
      { t: "重点税源外迁苗头", src: "税务通报", dim: "finance",
        d: "税务部门通报，两家纳税大户正在外地选址，理由是本地要素成本偏高、服务跟不上。" },
      { t: "国有资产闲置低效", src: "巡视反馈", dim: "finance",
        d: "巡视反馈指出，几处国有资产长期闲置，有的被无偿占用，收益账上几乎为零。" }
    ],
    social: [
      { t: "老旧小区改造停滞", src: "群众来信", dim: "livelihood",
        d: "居民来信反映，小区改造拆了半截停了工，雨天积水、夜里没灯，已经拖了快半年。" },
      { t: "医保报销窗口排长队", src: "网络反映", dim: "livelihood",
        d: "网上反映医保报销窗口只开两个，群众清早来排队，中午还办不上，怨气不小。" },
      { t: "学校学位紧张引发家长聚集", src: "舆情快报", dim: "sentiment",
        d: "新学期学位缺口传闻发酵，几十名家长聚集在校门口讨说法，短视频已经开始传播。" }
    ],
    law: [
      { t: "一起工伤纠纷反复上访", src: "信访转办", dim: "petition",
        d: "一起工伤赔偿纠纷历经多次调解未果，当事人已多次越级上访，情绪激动。" },
      { t: "汛期前隐患点整改未到位", src: "应急通报", dim: "safety",
        d: "汛期将至，检查发现两处地质灾害隐患点治理工程尚未完工，警示牌也缺了一块。" },
      { t: "人员密集场所消防通道被占", src: "群众举报", dim: "safety",
        d: "群众举报：一处商场消防通道长期被商户占用，此前整改过一次又反弹。" }
    ],
    prop: [
      { t: "一条短视频把本地推上热搜", src: "舆情快报", dim: "sentiment",
        d: "一条抱怨本地窗口服务的短视频播放量迅速攀升，评论区出现大量跟帖，官方账号尚未回应。" },
      { t: "景区宰客投诉集中冒头", src: "游客投诉", dim: "popularity",
        d: "假期刚过，关于本地景区周边餐饮宰客的投诉集中出现，旅游平台评分下滑。" },
      { t: "基层宣讲照本宣科", src: "调研发现", dim: "sentiment",
        d: "调研发现，部分基层宣讲照稿念完就散，群众坐不住、听不懂，效果打了折扣。" }
    ],
    agri: [
      { t: "河道断面水质连续超标", src: "环保通报", dim: "environment",
        d: "环保通报显示，本地一处河道断面水质连续两个月超标，上游有养殖场和排污口嫌疑。" },
      { t: "高标准农田建设进度慢", src: "农业部门反映", dim: "livelihood",
        d: "农业部门反映，今年高标准农田建设任务开工率偏低，部分地块仍在等设计方案。" },
      { t: "秸秆焚烧火点被遥感拍到", src: "上级通报", dim: "environment",
        d: "上级通报：卫星遥感在本地拍到多处秸秆焚烧火点，要求限期核查处理并上报结果。" }
    ],
    org: [
      { t: "乡镇干部借调长期不归", src: "基层反映", dim: "competence",
        d: "基层反映：几名乡镇骨干被上级部门长期借调，原单位人少事多，怨言不小。" },
      { t: "年度考核结果群众有议论", src: "干部来信", dim: "integrity",
        d: "干部来信反映，年度考核优秀名额的评定过程不透明，踏实干事的人反而不占优。" },
      { t: "巡视整改台账报喜不报忧", src: "巡视反馈", dim: "integrity",
        d: "巡视组反馈：部分整改台账只写成绩不写问题，有的以«已研究»代替«已整改»。" }
    ],
    disc: [
      { t: "一封反映某站所负责人问题的实名举报", src: "实名举报", dim: "integrity",
        d: "一封实名举报信转到案头，反映某站所负责人长期吃拿卡要、违规报销，线索较为具体。" },
      { t: "巡察反馈整改走过场", src: "巡察反馈", dim: "integrity",
        d: "巡察反馈指出，被巡察单位对上次巡察发现的问题整改浮于表面，同类问题反复出现。" }
    ],
    rnd: [
      { t: "代表议案办理超期", src: "议案督办", dim: "popularity",
        d: "今年人代会交办的部分代表议案已超过法定办理期限，代表对此有意见。" },
      { t: "预算执行审查发现问题", src: "预算审查", dim: "finance",
        d: "预算执行审查发现，个别部门预算调整频繁、资金拨付与项目进度不匹配。" }
    ],
    cppcc: [
      { t: "委员提案涉及民生堵点", src: "委员提案", dim: "livelihood",
        d: "多名委员联名提案，反映本地一处交通堵点多年未解，群众出行不便。" },
      { t: "界别群众反映营商环境问题", src: "界别座谈", dim: "economy",
        d: "界别座谈中，多位企业界委员反映审批环节多、检查频次高，希望有实质性改善。" }
    ],
    cab: [
      { t: "多部委政策口径打架", src: "部委函件", dim: "economy",
        d: "两个部委出台的配套文件口径不一致，地方和企业无所适从，反映强烈。" },
      { t: "国务院督查发现问题整改", src: "督查通报", dim: "achievement",
        d: "国务院督查通报点名本地一项政策落实不到位，要求限期整改并报送情况。" }
    ],
    cpc: [
      { t: "下一级班子配备出现空缺", src: "组织部门报告", dim: "competence",
        d: "下一级班子有两个重要岗位空缺已逾数月，工作运转受到影响，亟需研究配备。" },
      { t: "基层党建述职流于形式", src: "调研发现", dim: "integrity",
        d: "调研发现，部分基层党组织书记述职年年一个样，问题年年不改。" }
    ],
    head: [
      { t: "重大外事活动筹备出现疏漏", src: "礼宾部门报告", dim: "popularity",
        d: "一场重大外事活动的礼宾安排出现疏漏，外方提出关切，需要尽快处置。" },
      { t: "对外经贸摩擦波及本地企业", src: "企业来信", dim: "economy",
        d: "对外经贸摩擦升级，本地几家出口企业订单骤减，企业主联名来信求援。" }
    ]
  };
  var ADMIN_CHAIN_KEYS = Object.keys(ADMIN_CHAIN);
  var FALLBACK_POOL = [
    { t: "群众反映办事难", src: "群众来信", dim: "sentiment",
      d: "群众来信反映，到窗口办事材料反复要、部门来回跑，一件小事拖了很久。" },
    { t: "上级交办件临近期限", src: "上级交办", dim: "achievement",
      d: "一件上级交办的事项已临近报送期限，承办单位报来的材料还很单薄。" },
    { t: "一条舆情线索待核实", src: "舆情快报", dim: "sentiment",
      d: "监测到一条涉及本地的负面线索正在扩散，事实尚未核实，需要尽快回应。" }
  ];

  /* ============================================================
     二、数据 · 路线 × 岗位「本职要务」（每月每项一次）
     ============================================================ */
  var ADMIN_TRACKS = {
    party: { n: "统筹调度", tasks: [
      { k: "party_meet", n: "召开碰头会", d: "把班子成员和相关站所叫到一起，当面把疙瘩解开", cost: 5, fx: { peers: [1, 2], trust: [0, 1] } },
      { k: "party_visit", n: "不打招呼下基层", d: "一竿子插到底，看真实情况", cost: 4, fx: { popularity: [1, 2], livelihood: [0, 1] } },
      { k: "party_coord", n: "协调跨部门难题", d: "把卡在几个部门之间的事揽过来拍板", cost: 6, fx: { achievement: [1, 2], competence: [0, 1] } }
    ] },
    drc: { n: "项目投资", tasks: [
      { k: "drc_site", n: "项目现场办公", d: "到重点项目工地看进度、解难题", cost: 6, fx: { achievement: [1, 2], economy: [0, 1] } },
      { k: "drc_fund", n: "向上争资争项", d: "带着方案跑部进厅，争资金、争试点", cost: 5, fx: { finance: [1, 2], achievement: [0, 1] } },
      { k: "drc_run", n: "投资运行研判", d: "盯住固投和工业增速，提前纠偏", cost: 4, fx: { competence: [1, 2], economy: [0, 1] } }
    ] },
    fiscal: { n: "财税盘库", tasks: [
      { k: "fisc_tax", n: "税源摸排挖潜", d: "把重点税源一户一户过一遍", cost: 5, fx: { finance: [1, 2], economy: [0, 1] } },
      { k: "fisc_asset", n: "盘活闲置资产", d: "把躺在账上的国有资产变成活钱", cost: 6, fx: { finance: [1, 2], debt: [-1, 0] } },
      { k: "fisc_debt", n: "债务风险排查", d: "逐笔核对到期债务，提前做预案", cost: 5, fx: { debt: [-2, -1], competence: [0, 1] } }
    ] },
    social: { n: "民生实事", tasks: [
      { k: "soc_visit", n: "走访困难群众", d: "到户里坐一坐，把急难愁盼记下来", cost: 4, fx: { popularity: [1, 2], petition: [-1, 0] } },
      { k: "soc_proj", n: "督办民生项目", d: "学校、医院、养老院，一个一个看进度", cost: 6, fx: { livelihood: [1, 2], achievement: [0, 1] } },
      { k: "soc_receive", n: "接访下访", d: "把来访群众请到同一张桌子前", cost: 5, fx: { petition: [-2, -1], popularity: [0, 1] } }
    ] },
    law: { n: "平安会商", tasks: [
      { k: "law_check", n: "隐患排查整治", d: "对重点场所、重点行业过筛子", cost: 5, fx: { safety: [1, 2], petition: [-1, 0] } },
      { k: "law_case", n: "接访包案化解", d: "包一件信访积案，盯到化解为止", cost: 6, fx: { petition: [-2, -1], popularity: [0, 1] } },
      { k: "law_drill", n: "应急演练总结", d: "把预案拿出来真演一遍", cost: 4, fx: { safety: [1, 2], competence: [0, 1] } }
    ] },
    prop: { n: "舆情研判", tasks: [
      { k: "prop_judge", n: "舆情日研判", d: "把苗头性话题圈出来，提前定口径", cost: 4, fx: { sentiment: [-2, -1], competence: [0, 1] } },
      { k: "prop_topic", n: "正面主题宣传", d: "把本地的好故事讲出去", cost: 5, fx: { popularity: [1, 2], sentiment: [-1, 0] } },
      { k: "prop_reply", n: "回应群众关切", d: "对集中反映的问题公开回应", cost: 5, fx: { sentiment: [-2, -1], popularity: [0, 1] } }
    ] },
    agri: { n: "一线巡查", tasks: [
      { k: "agri_patrol", n: "巡河巡田", d: "沿河沿田走一遍，问题当场交办", cost: 5, fx: { environment: [1, 2], safety: [0, 1] } },
      { k: "agri_fix", n: "生态问题整改", d: "对着清单逐项销号", cost: 6, fx: { environment: [1, 2], achievement: [0, 1] } },
      { k: "agri_policy", n: "惠农政策落地", d: "把补贴和技术送到田间地头", cost: 4, fx: { livelihood: [1, 2], popularity: [0, 1] } }
    ] },
    org: { n: "干部调研", tasks: [
      { k: "org_talk", n: "谈心谈话", d: "和班子成员、年轻干部逐个谈", cost: 4, fx: { peers: [1, 2], trust: [0, 1] } },
      { k: "org_assess", n: "考核研判", d: "把平时考核的账拿出来对一对", cost: 5, fx: { competence: [1, 2], integrity: [0, 1] } },
      { k: "org_rectify", n: "巡视整改回头看", d: "对着整改台账一件一件核", cost: 6, fx: { integrity: [1, 2], trust: [0, 1] } }
    ] },
    disc: { n: "线索处置", tasks: [
      { k: "disc_judge", n: "线索分析研判", d: "把手上几条线索放在一起比对", cost: 5, fx: { integrity: [1, 2], competence: [0, 1] } },
      { k: "disc_talk", n: "谈话函询", d: "对苗头性问题早提醒、早纠正", cost: 4, fx: { integrity: [1, 2], peers: [-1, 0] } },
      { k: "disc_push", n: "整改督查", d: "对着巡察反馈的问题督促整改", cost: 5, fx: { integrity: [1, 2], trust: [0, 1] } }
    ] },
    rnd: { n: "监督履职", tasks: [
      { k: "rnd_bill", n: "议案督办", d: "盯着代表议案一件一件办", cost: 5, fx: { popularity: [1, 2], livelihood: [0, 1] } },
      { k: "rnd_budget", n: "预算审查", d: "把预算执行一笔一笔审", cost: 5, fx: { finance: [1, 2], integrity: [0, 1] } },
      { k: "rnd_law", n: "执法检查", d: "带着代表到一线查法规落没落实", cost: 5, fx: { competence: [1, 2], safety: [0, 1] } }
    ] },
    cppcc: { n: "协商座谈", tasks: [
      { k: "cpp_meet", n: "界别协商会", d: "把各界代表请到一起议一议", cost: 5, fx: { peers: [1, 2], popularity: [0, 1] } },
      { k: "cpp_prop", n: "提案跟踪办理", d: "对重点提案办理情况回头看", cost: 4, fx: { competence: [1, 2], livelihood: [0, 1] } },
      { k: "cpp_voice", n: "社情民意征集", d: "把基层的声音收上来报上去", cost: 4, fx: { popularity: [1, 2], petition: [-1, 0] } }
    ] },
    cab: { n: "政务调度", tasks: [
      { k: "cab_coord", n: "部委协调会", d: "把几个部委拉到一张桌子上", cost: 6, fx: { economy: [1, 2], trust: [0, 1] } },
      { k: "cab_push", n: "政策落实调度", d: "盯住重点政策落地最后一公里", cost: 5, fx: { achievement: [1, 2], competence: [0, 1] } },
      { k: "cab_run", n: "经济运行分析", d: "对着月度数据找问题", cost: 5, fx: { economy: [1, 2], finance: [0, 1] } }
    ] },
    cpc: { n: "党务议程", tasks: [
      { k: "cpc_line", n: "干部路线调研", d: "把下一级班子情况摸清楚", cost: 5, fx: { peers: [1, 2], trust: [0, 1] } },
      { k: "cpc_build", n: "组织建设部署", d: "把基层党组织建设抓在手上", cost: 5, fx: { integrity: [1, 2], achievement: [0, 1] } },
      { k: "cpc_agenda", n: "政治议程统筹", d: "把重大议题摆上议事日程", cost: 6, fx: { trust: [1, 2], competence: [0, 1] } }
    ] },
    head: { n: "元首日程", tasks: [
      { k: "head_diplo", n: "外事会见", d: "会见来访代表团，签下合作文件", cost: 5, fx: { popularity: [1, 2], economy: [0, 1] } },
      { k: "head_def", n: "国防动员检查", d: "到部队和民兵一线看望", cost: 5, fx: { safety: [1, 2], trust: [0, 1] } },
      { k: "head_say", n: "国家形象宣介", d: "在国际场合讲好本国故事", cost: 5, fx: { popularity: [1, 2], competence: [0, 1] } }
    ] }
  };
  var TASK_BY_KEY = {};
  ADMIN_TRACKS && Object.keys(ADMIN_TRACKS).forEach(function (tk) {
    ADMIN_TRACKS[tk].tasks.forEach(function (t) { TASK_BY_KEY[t.k] = { tk: tk, t: t }; });
  });
  function trackPack(tk) { return ADMIN_TRACKS[tk] || ADMIN_TRACKS.party; }

  /* ============================================================
     三、选项表 · 请示 / 承办 / 督办 / 反馈
     ============================================================ */
  var OPTS = {
    pet: [
      { k: "truth", n: "实情直报", d: "问题、风险、责任原原本本写进去", cost: 4, fx: { integrity: [0, 1] } },
      { k: "plan", n: "带方案请示", d: "附两套处置方案，请领导定夺", cost: 6, fx: { competence: [0, 1] } },
      { k: "oral", n: "口头汇报转书面", d: "先当面汇报，事后补书面请示", cost: 3, fx: { peers: [0, 1] } }
    ],
    run: [
      { k: "self", n: "亲自盯办", d: "自己跑现场、盯节点，期限 2 个月", cost: 8, lead: 2, months: 2 },
      { k: "assign", n: "交办分管部门", d: "批给分管部门办理，期限 3 个月", cost: 4, lead: 1, months: 3 },
      { k: "team", n: "抽调专班攻坚", d: "从各单位抽人组专班，期限 2 个月，抽人伤和气", cost: 10, lead: 2, months: 2, fx: { peers: [-1, 0] } }
    ],
    sup: [
      { k: "field", n: "实地督查", d: "到现场看进度、查台账", cost: 6, sup: 2 },
      { k: "doc", n: "书面调度", d: "发督办函，要进度表", cost: 3, sup: 1 },
      { k: "sat", n: "约谈提醒", d: "约谈承办单位负责人", cost: 5, sup: 2, fx: { peers: [-1, 0] } }
    ],
    fb: [
      { k: "truth", n: "据实反馈", d: "按实际办理情况上报，申请销号", cost: 3 },
      { k: "brag", n: "报喜不报忧", d: "写成圆满办结；事没办实，迟早翻车", cost: 2 },
      { k: "defer", n: "申请延期", d: "期限顺延 1 个月，再督办一轮（限一次）", cost: 1 }
    ]
  };
  var STAGE_BY = {
    "new": { n: "待请示", cls: "" },
    "inst": { n: "批示已下 · 待承办", cls: "" },
    "run": { n: "承办中 · 待督办", cls: "" },
    "fb": { n: "已督办 · 待反馈", cls: "" },
    "closed": { n: "已办结", cls: "closed" }
  };
  var NODES = ["问题", "请示", "批示", "承办", "督办", "反馈"];
  var STEP_STATE = {
    "new": ["done", "cur", "todo", "todo", "todo", "todo"],
    "inst": ["done", "done", "done", "cur", "todo", "todo"],
    "run": ["done", "done", "done", "done", "cur", "todo"],
    "fb": ["done", "done", "done", "done", "done", "cur"],
    "closed": ["done", "done", "done", "done", "done", "done"]
  };
  var STAGE_KEYS = ["new", "inst", "run", "fb", "closed"];

  /* ============================================================
     四、状态层
     ============================================================ */
  function defaultAdmin() {
    return { issues: [], seq: 0, tasks: {}, tally: { opened: 0, closed: 0, real: 0, half: 0, empty: 0, overdue: 0, tasks: 0 } };
  }
  function ensure(G) {
    if (!G) return null;
    if (!G.admin || typeof G.admin !== "object" || Array.isArray(G.admin)) G.admin = defaultAdmin();
    var A = G.admin;
    if (!Array.isArray(A.issues)) A.issues = [];
    if (typeof A.seq !== "number" || isNaN(A.seq)) A.seq = A.issues.length;
    if (!A.tasks || typeof A.tasks !== "object" || Array.isArray(A.tasks)) A.tasks = {};
    if (!A.tally || typeof A.tally !== "object" || Array.isArray(A.tally)) A.tally = {};
    ["opened", "closed", "real", "half", "empty", "overdue", "tasks"].forEach(function (k) {
      if (typeof A.tally[k] !== "number" || isNaN(A.tally[k])) A.tally[k] = 0;
    });
    return A;
  }
  function byNo(A, no) {
    for (var i = 0; i < A.issues.length; i++) if (A.issues[i] && A.issues[i].no === no) return A.issues[i];
    return null;
  }
  function liveIssues(A) { return A.issues.filter(function (it) { return it && it.stage !== "closed"; }); }
  function closedIssues(A) { return A.issues.filter(function (it) { return it && it.stage === "closed"; }); }
  function rngFor(it, salt) {
    return rngFrom((root.G.seed | 0) + (it.no + 1) * 977 + (salt || 0) * 13 + (absM() * 7));
  }
  function applyFx0(fx, r) {
    if (!fx) return [];
    if (typeof root.applyFx === "function") return root.applyFx(fx, r) || [];
    /* 自检 / 无界面兜底：直接落盘 */
    var got = [];
    Object.keys(fx).forEach(function (k) {
      var v = fx[k], d = Array.isArray(v) ? r.range(v[0], v[1]) : v;
      if (!d) return;
      if (k === "energy") { root.G.energy = clampv(fin(root.G.energy, 0) + d, 0, 100); return; }
      if (root.G.stats && (k in root.G.stats)) { root.G.stats[k] = clampv(fin(root.G.stats[k], 0) + d, 0, 100); got.push({ k: k, d: d }); return; }
      if (root.G.local && (k in root.G.local)) { root.G.local[k] = clampv(fin(root.G.local[k], 0) + d, 0, 100); got.push({ k: k, d: d }); return; }
      if (root.G.hidden && (k in root.G.hidden)) { root.G.hidden[k] = clampv(fin(root.G.hidden[k], 0) + d, 0, 100); got.push({ k: k, d: d }); return; }
    });
    return got;
  }
  function log0(txt, cls) {
    if (typeof root.pushLog === "function") { try { root.pushLog(txt, cls || ""); } catch (e) { } }
  }
  function toast0(msg) {
    if (typeof root.toast === "function") { try { root.toast(msg); return; } catch (e) { } }
  }
  function persist() {
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }

  /* ============================================================
     五、生成 · 批示 · 推进
     ============================================================ */
  function spawn(G, A, r) {
    var am = absM();
    var ck = curTrack();
    var tk = r.chance(0.62) ? ck : r.pick(ADMIN_CHAIN_KEYS);
    var pool = ADMIN_CHAIN[tk] || FALLBACK_POOL;
    /* 同一标题的在办件不重复堆上来 */
    var live = liveIssues(A);
    var fresh = pool.filter(function (tpl) {
      return !live.some(function (it) { return it.t === tpl.t; });
    });
    var tpl = r.pick(fresh.length ? fresh : pool);
    var desc = String(tpl.d || "").replace(/\{place\}/g, placeNow());
    var no = A.seq + 1;
    var it = {
      no: no, id: "ad" + no,
      t: tpl.t, src: tpl.src, d: desc, dim: tpl.dim || "",
      track: tk, dept: curDeptK(),
      y: G.year, m: G.month, am: am,
      due: am + 2 + (r.chance(0.25) ? 1 : 0),
      stage: "new", support: 0, lead: 0, sup: 0,
      deferred: false, meet: false, overdue: 0,
      pet: null, inst: null, run: null, supAct: null, fb: null,
      closedAm: 0,
      log: [{ am: am, t: "问题登记（" + tpl.src + "）" }]
    };
    A.seq = no;
    A.issues.push(it);
    A.tally.opened++;
    log0("新到批办件 · 第 " + no + " 号「" + it.t + "」（" + tpl.src + "）", "");
    return it;
  }
  function trim(A) {
    var cl = closedIssues(A);
    while (cl.length > 12) {
      var old = cl.shift();
      var i = A.issues.indexOf(old);
      if (i >= 0) A.issues.splice(i, 1);
    }
  }
  function boot(G) {
    if (!G) return null;
    var A = ensure(G);
    if (A.seq === 0 && A.issues.length === 0) {
      var r = rngFrom((G.seed | 0) + absM() * 131 + 7);
      spawn(G, A, r);
    }
    return A;
  }
  function tick(G) {
    if (!G || G.ended) return null;
    var A = ensure(G);
    var am = absM();
    Object.keys(A.tasks).forEach(function (k) { if (+k !== am && +k !== am - 1) delete A.tasks[k]; });
    var spawned = null;
    for (var i = 0; i < A.issues.length; i++) {
      var it = A.issues[i];
      if (!it || it.stage === "closed") continue;
      if (am > (it.due || 0)) {
        it.overdue = (it.overdue || 0) + 1;
        var r = rngFor(it, 3);
        if (it.overdue === 1) {
          A.tally.overdue++;
          it.log.push({ am: am, t: "逾期未办结，被通报提醒" });
          applyFx0({ trust: [-2, -1], achievement: [-1, 0] }, r);
          log0("批办件逾期未结：第 " + it.no + " 号「" + it.t + "」", "warn");
        } else {
          it.fb = { k: "overdue", n: "逾期销号", grade: "空", am: am, effort: (it.lead || 0) + (it.sup || 0) + (it.support || 0), txt: "久拖不决，被上级点名通报，办件按「空」销号。" };
          it.stage = "closed"; it.closedAm = am;
          it.log.push({ am: am, t: "逾期销号（空）" });
          A.tally.closed++; A.tally.empty++;
          applyFx0({ trust: [-3, -2], achievement: [-2, -1] }, r);
          log0("批办件逾期销号：第 " + it.no + " 号「" + it.t + "」", "warn");
        }
      }
    }
    if (liveIssues(A).length < 5) {
      var r2 = rngFrom((G.seed | 0) + am * 131 + A.seq * 17 + 7);
      if (r2.chance(0.72)) spawned = spawn(G, A, r2);
    }
    trim(A);
    return spawned;
  }

  function makeInst(it, petK) {
    var rk = root.G.rank || 0;
    var supRole = root.ROLES[Math.min(root.ROLES.length - 1, rk + 1)] || root.ROLES[rk];
    var who = supRole ? supRole.title : "分管领导";
    var tr = fin(root.G.stats.trust, 0), pe = fin(root.G.stats.peers, 0);
    var sup = 0, kind = "", txt = "";
    if (petK === "truth") {
      if (tr >= 45) { sup = 1; kind = "明确支持"; txt = "情况已悉。不回避、不遮掩，态度是好的。请即拿出处置方案，限期办结，不得层层转圈、久拖不决。"; }
      else { sup = 0; kind = "原则同意"; txt = "情况知道了。先把底数核准，不要急着下结论，更不要引发新的矛盾。办理情况及时报告。"; }
    } else if (petK === "plan") {
      if (tr >= 42) { sup = 2; kind = "同意方案"; txt = "所提方案总体可行，原则同意。按方案一组织实施，重要节点及时报告，需要协调的事项随时提出。"; }
      else { sup = 1; kind = "请再研究"; txt = "方案先放一放。请再听取分管部门意见，把资金和风险评估透，统筹考虑后再报。"; }
    } else {
      if (pe >= 45) { sup = 1; kind = "口头议定"; txt = "口头已议，按议定事项抓紧办理。书面材料补齐归档，办理结果报我。"; }
      else { sup = 0; kind = "要求补报"; txt = "先补一份书面请示，把依据写清楚，再按程序办。"; }
    }
    if (it.meet) sup += 1;
    return { who: who, kind: kind, txt: txt, sup: sup, am: absM(), petK: petK };
  }
  function petText(it, k) {
    if (k === "truth") return "《关于" + it.t + "有关情况的请示》：现将有关情况如实报告如下——问题客观存在、成因复杂，我办将不回避、不遮掩，恳请批示。";
    if (k === "plan") return "《关于" + it.t + "处置方案的请示》：拟订两套方案——方案一，由牵头单位限期整改、销号管理；方案二，提级统筹、专班推进。请审定。";
    return "已当面向领导口头汇报，事后补报《关于" + it.t + "的书面请示》一份，附基本情况一页。";
  }
  function effortOf(it) { return fin(it.lead, 0) + fin(it.sup, 0) + fin(it.support, 0); }

  function act(no, step, ch) {
    var G = root.G;
    if (!G || G.ended) return false;
    var A = ensure(G);
    var it = byNo(A, no);
    if (!it) return false;
    var am = absM();
    ch = ch || 0;

    if (step === "meet") {
      if (it.meet) { toast0("这件已经提请过上会研究了"); return false; }
      if (it.stage === "closed") { toast0("这件已经办结"); return false; }
      if (fin(G.energy, 0) < 2) { toast0("精力不足（要 2，现在 " + Math.round(fin(G.energy, 0)) + "）"); return false; }
      G.energy = clampv(fin(G.energy, 0) - 2, 0, 100);
      it.meet = true;
      if (it.stage === "run" || it.stage === "fb") it.support = fin(it.support, 0) + 1;
      it.log.push({ am: am, t: "提请上会研究，批示支持 +1" });
      log0("第 " + it.no + " 号批办件提请上会研究", "");
      persist();
      return true;
    }

    var opts = OPTS[step];
    var o = opts ? opts[ch] : null;
    if (!o) return false;
    if (step === "pet" && it.stage !== "new") { toast0("这件已经请示过了"); return false; }
    if (step === "run" && it.stage !== "inst") { toast0("要等批示下来才能承办"); return false; }
    if (step === "sup" && it.stage !== "run") { toast0("先定承办方案，再督办"); return false; }
    if (step === "fb" && it.stage !== "fb") { toast0("先督办，再反馈"); return false; }
    if (step === "fb" && o.k === "defer" && it.deferred) { toast0("这件已经申请过一次延期"); return false; }
    if (fin(G.energy, 0) < o.cost) { toast0("精力不足（要 " + o.cost + "，现在 " + Math.round(fin(G.energy, 0)) + "）"); return false; }

    var r = rngFrom((G.seed | 0) + (it.no + 1) * 977 + am * 13 + (ch + 1) * 7 + String(step).length);
    G.energy = clampv(fin(G.energy, 0) - o.cost, 0, 100);

    if (step === "pet") {
      it.pet = { k: o.k, n: o.n, am: am, txt: petText(it, o.k) };
      it.inst = makeInst(it, o.k);
      it.support = it.inst.sup;
      it.stage = "inst";
      it.log.push({ am: am, t: "呈报请示（" + o.n + "）" });
      it.log.push({ am: am, t: "批示下达：" + it.inst.kind + "（" + it.inst.who + "）" });
      if (o.fx) applyFx0(o.fx, r);
      log0("第 " + it.no + " 号批办件：批示已下（" + it.inst.kind + "）", "");
    } else if (step === "run") {
      it.run = { k: o.k, n: o.n, am: am, lead: o.lead, note: "批给" + (curDeptK() && root.DEPT_MAP && root.DEPT_MAP[curDeptK()] ? root.DEPT_MAP[curDeptK()].n : "承办单位") + "办理，期限 " + o.months + " 个月" };
      if (o.k === "self") it.run.note = "自己跑现场、盯节点，期限 " + o.months + " 个月";
      if (o.k === "team") it.run.note = "从各单位抽调人员组成专班，期限 " + o.months + " 个月";
      it.lead = o.lead;
      it.due = am + o.months;
      it.overdue = 0;
      it.stage = "run";
      it.log.push({ am: am, t: "确定承办方式：" + o.n + "（期限 " + fmtAm(it.due) + "）" });
      if (o.fx) applyFx0(o.fx, r);
      log0("第 " + it.no + " 号批办件交办：" + o.n, "");
    } else if (step === "sup") {
      it.sup = fin(it.sup, 0) + o.sup;
      it.supAct = { k: o.k, n: o.n, am: am, sup: o.sup };
      it.stage = "fb";
      it.log.push({ am: am, t: "督办：" + o.n + "（督办力度 +" + o.sup + "）" });
      if (o.fx) applyFx0(o.fx, r);
      log0("第 " + it.no + " 号批办件督办：" + o.n, "");
    } else if (step === "fb") {
      if (o.k === "defer") {
        it.deferred = true;
        it.due = fin(it.due, am) + 1;
        it.stage = "run";
        it.supAct = null;
        it.overdue = 0;
        it.log.push({ am: am, t: "申请延期 1 个月，期限顺延至 " + fmtAm(it.due) });
        log0("第 " + it.no + " 号批办件申请延期 1 个月", "warn");
      } else {
        var e = effortOf(it);
        var grade = "", fx = {}, txt = "", n = "";
        if (o.k === "truth") {
          if (e >= 4) {
            grade = "实"; n = "据实反馈 · 办实";
            txt = "办理结果经核实：问题已实质解决，台账、现场与群众反馈一致，予以销号。";
            fx = { achievement: [2, 3], trust: [1, 2], popularity: [0, 1] };
            if (it.dim) { fx[it.dim] = [1, 2]; }
          } else if (e >= 2) {
            grade = "半"; n = "据实反馈 · 办了半截";
            txt = "办理结果经核实：有进展但未彻底解决，按「半」销号，后续纳入跟踪。";
            fx = { achievement: [0, 1], competence: [0, 1] };
            if (it.dim) { fx[it.dim] = [0, 1]; }
          } else {
            grade = "空"; n = "据实反馈 · 走了过场";
            txt = "办理结果经核实：问题基本原地踏步，按「空」销号，须向领导说明原因。";
            fx = { trust: [-1, 0], achievement: [-1, 0] };
          }
        } else {
          if (e >= 3) {
            grade = "实"; n = "报喜 · 材料圆满";
            txt = "反馈材料写得圆满，事情也确有进展，上级未再追问——批示支持与承办力度够，兜住了。";
            fx = { achievement: [2, 3], trust: [1, 2], audit: [0, 1] };
            if (it.dim) { fx[it.dim] = [1, 1]; }
          } else {
            grade = "空"; n = "报喜被戳破";
            txt = "上级抽查发现反馈与事实不符：问题没解决、材料却写成圆满办结，被点名通报。";
            fx = { discipline: [2, 4], audit: [1, 3], trust: [-3, -2], popularity: [-2, -1] };
          }
        }
        applyFx0(fx, r);
        it.fb = { k: o.k, n: n, grade: grade, am: am, txt: txt, effort: e };
        it.stage = "closed"; it.closedAm = am;
        it.log.push({ am: am, t: "反馈销号：" + n + "（" + grade + "）" });
        A.tally.closed++;
        if (grade === "实") A.tally.real++; else if (grade === "半") A.tally.half++; else A.tally.empty++;
        log0("第 " + it.no + " 号批办件办结（" + grade + "）：" + it.t, grade === "实" ? "up" : (grade === "空" ? "warn" : ""));
      }
    }
    trim(A);
    persist();
    return true;
  }

  /* ---------- 本职要务 ---------- */
  function taskFx(t) {
    var fx = {};
    Object.keys(t.fx).forEach(function (k) { fx[k] = Array.isArray(t.fx[k]) ? t.fx[k].slice() : t.fx[k]; });
    if (isChief()) { if (!(("trust") in fx)) fx.trust = 1; }
    else { if (!(("competence") in fx)) fx.competence = 1; }
    return fx;
  }
  function taskDone(G, A, k, am) {
    am = am || absM();
    var m = A.tasks[String(am)];
    return !!(m && m[k]);
  }
  function doTask(k) {
    var G = root.G;
    if (!G || G.ended) return false;
    var A = ensure(G);
    var rec = TASK_BY_KEY[k];
    if (!rec) return false;
    var am = absM();
    var mon = A.tasks[String(am)] || (A.tasks[String(am)] = {});
    if (mon[k]) { toast0("这项要务本月已经办过了"); return false; }
    var t = rec.t;
    if (fin(G.energy, 0) < t.cost) { toast0("精力不足（要 " + t.cost + "，现在 " + Math.round(fin(G.energy, 0)) + "）"); return false; }
    G.energy = clampv(fin(G.energy, 0) - t.cost, 0, 100);
    var r = rngFrom((G.seed | 0) + am * 37 + strHash0(k));
    applyFx0(taskFx(t), r);
    mon[k] = 1;
    A.tally.tasks++;
    log0("本职要务：" + trackPack(curTrack()).n + " · " + t.n, "up");
    persist();
    return true;
  }
  function strHash0(s) {
    s = s + ""; var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* ============================================================
     六、界面
     ============================================================ */
  function statName0(k) {
    var m = { health: "健康", integrity: "廉洁", competence: "能力", achievement: "政绩", trust: "上级信任", popularity: "民望", peers: "同僚关系", family: "家庭", economy: "经济活力", finance: "财政健康", debt: "债务压力", livelihood: "民生福祉", environment: "生态环境", safety: "平安建设", petition: "信访压力", sentiment: "舆情温度", discipline: "纪委关注", audit: "审计关注", energy: "精力" };
    return m[k] || k;
  }
  function fxChips(fx) {
    if (!fx) return "";
    return Object.keys(fx).map(function (k) {
      var v = fx[k], mid = Array.isArray(v) ? (v[0] + v[1]) / 2 : v;
      var d = Math.abs(mid) < 0.5 ? 0 : Math.round(mid);
      if (!d) return "";
      var neg = (k === "debt" || k === "petition" || k === "sentiment" || k === "discipline" || k === "audit");
      var good = neg ? d < 0 : d > 0;
      return '<span class="cp ' + (good ? "up" : "dn") + '">' + esc0(statName0(k)) + " " + (d > 0 ? "+" : "") + d + "</span>";
    }).join("");
  }
  function taskButtonsHtml(A, am) {
    var tk = curTrack();
    var pack = trackPack(tk);
    return '<div class="adm-tasks">' + pack.tasks.map(function (t) {
      var done = taskDone(root.G, A, t.k, am);
      var noE = fin(root.G.energy, 0) < t.cost;
      var dis = done || noE;
      return '<button class="adm-task' + (done ? " is-done" : "") + '" onclick="hxAdmTask(\'' + t.k + '\')"'
        + (dis ? " disabled" : "") + ' title="' + (done ? "本月已办" : (noE ? "精力不足" : "点一下即办理")) + '">'
        + '<div class="at"><span>' + esc0(t.n) + '</span><span class="adm-cost">'
        + (done ? '<span class="adm-done">本月已办</span>' : ("费精力 " + t.cost)) + "</span></div>"
        + '<div class="ad">' + esc0(t.d) + "</div>"
        + '<div class="adm-fx">' + fxChips(taskFx(t)) + "</div>"
        + "</button>";
    }).join("") + "</div>";
  }
  function trackMeta(G) {
    var tk = curTrack();
    var tr = (root.TRACK_MAP && root.TRACK_MAP[tk]) || { n: "行政治理线", tone: "" };
    var pack = trackPack(tk);
    var dk = curDeptK();
    var deptName = (dk && root.DEPT_MAP && root.DEPT_MAP[dk]) ? root.DEPT_MAP[dk].n : "";
    return { tk: tk, trackName: tr.n, tone: tr.tone || "", packName: pack.n, deptName: deptName, chief: isChief() };
  }
  function panelHtml() {
    var G = root.G;
    if (!G || G.ended) return "";
    var A = ensure(G);
    var am = absM();
    var m = trackMeta(G);
    var mon = A.tasks[String(am)] || {};
    var pack = trackPack(m.tk);
    var doneN = pack.tasks.filter(function (t) { return !!mon[t.k]; }).length;
    var live = liveIssues(A);
    var nNew = live.filter(function (it) { return it.stage === "new"; }).length;
    var od = live.filter(function (it) { return (it.overdue || 0) > 0; }).length;
    return '<div class="card adm-panel"><div class="card-h"><h2>本职要务 · ' + esc0(m.trackName) + ' · ' + esc0(pack.n)
      + '</h2><span class="tagline">' + (m.chief ? "正职 · 主持全面工作" : "副职 · 分管领域")
      + " · 本月已办 " + doneN + "/" + pack.tasks.length + "</span></div>"
      + '<div class="card-b">'
      + '<div class="adm-tone">' + esc0(m.tone) + (m.deptName ? (" · 所在部门：" + esc0(m.deptName)) : "") + "</div>"
      + taskButtonsHtml(A, am)
      + '<div class="btn-row" style="margin-top:10px">'
      + '<button class="btn ghost" onclick="openScreen(\'admin\')">政务运行 · 批办事项（在办 ' + live.length + " 件"
      + (nNew ? (" · 待批示 " + nNew + " 件") : "") + (od ? (" · 逾期 " + od + " 件") : "") + "）</button>"
      + "</div></div></div>";
  }

  function stepperHtml(stage) {
    var st = STEP_STATE[stage] || STEP_STATE["new"];
    var h = '<div class="ad-steps">';
    for (var i = 0; i < NODES.length; i++) {
      h += '<span class="ad-step ' + st[i] + '"><i></i>' + NODES[i] + "</span>";
      if (i < NODES.length - 1) h += '<span class="ad-arrow' + (st[i] === "done" ? " on" : "") + '"></span>';
    }
    return h + "</div>";
  }
  function dueHtml(it, am) {
    if (it.stage === "closed") return '<span>办结于 ' + fmtAm(it.closedAm || it.am) + "</span>";
    var left = fin(it.due, am) - am;
    if (left > 0) return "<span>期限 " + fmtAm(it.due) + "（还剩 " + left + " 个月）</span>";
    if (left === 0) return '<span class="od">本月到期（' + fmtAm(it.due) + "）</span>";
    return '<span class="od">已逾期 ' + (-left) + " 个月（期限 " + fmtAm(it.due) + "）</span>";
  }
  function optBtnsHtml(it, step, am) {
    var opts = OPTS[step] || [];
    return '<div class="ad-opts">' + opts.map(function (o, idx) {
      var dis = fin(root.G.energy, 0) < o.cost;
      if (step === "fb" && o.k === "defer" && it.deferred) dis = true;
      return '<button class="ad-opt' + (o.k === "defer" ? " fb-defer" : "") + '" onclick="hxAdmAct(' + it.no + ",'" + step + "'," + idx + ')"'
        + (dis ? " disabled" : "") + ' title="' + (dis ? "精力不足或已用过" : "点一下即办理") + '">'
        + "<b>" + esc0(o.n) + "</b><span>" + esc0(o.d) + "</span>"
        + "<em>费精力 " + o.cost + "</em>" + fxChips(o.fx)
        + "</button>";
    }).join("") + "</div>";
  }
  function issueHtml(it, am) {
    var stg = STAGE_BY[it.stage] || STAGE_BY["new"];
    var cls = stg.cls || "";
    if (it.stage !== "closed" && (it.overdue || 0) > 0) cls = "warn";
    var tkName = (root.TRACK_MAP && root.TRACK_MAP[it.track]) ? root.TRACK_MAP[it.track].n : it.track;
    var h = '<div class="ad-issue' + (((it.overdue || 0) > 0 && it.stage !== "closed") ? " od" : "") + '" data-ad="' + it.no + '">';
    h += '<div class="ad-head"><span class="ad-id">第 ' + it.no + " 号</span>"
      + '<b class="ad-title">' + esc0(it.t) + "</b>"
      + '<span class="ad-tag">' + esc0(tkName) + "</span>"
      + '<span class="ad-tag">' + esc0(it.src) + "</span>"
      + '<span class="ad-stage ' + cls + '">' + esc0(stg.n) + "</span></div>";
    h += stepperHtml(it.stage);
    h += '<div class="ad-desc">' + esc0(it.d) + "</div>";
    if (it.pet) h += '<div class="ad-memo"><span class="ad-memo-k">请示 · ' + esc0(it.pet.n) + "（" + fmtAm(it.pet.am) + "）</span>" + esc0(it.pet.txt) + "</div>";
    if (it.inst) h += '<div class="ad-memo inst"><span class="ad-memo-k">批示 · ' + esc0(it.inst.who) + "（" + esc0(it.inst.kind) + "，" + fmtAm(it.inst.am) + "）</span>" + esc0(it.inst.txt) + "</div>";
    if (it.run) h += '<div class="ad-memo run"><span class="ad-memo-k">承办 · ' + esc0(it.run.n) + "（" + fmtAm(it.run.am) + "）</span>" + esc0(it.run.note) + "</div>";
    if (it.supAct) h += '<div class="ad-memo"><span class="ad-memo-k">督办 · ' + esc0(it.supAct.n) + "（" + fmtAm(it.supAct.am) + "）</span>督办力度 +" + it.supAct.sup + "</div>";
    if (it.fb) h += '<div class="ad-memo fb"><span class="ad-memo-k">反馈 · ' + esc0(it.fb.n) + " · 办结等次「" + esc0(it.fb.grade) + '」</span>' + esc0(it.fb.txt) + "</div>";
    h += '<div class="ad-meta">' + dueHtml(it, am)
      + "<span>批示支持 " + fin(it.support, 0) + "</span>"
      + "<span>承办力度 " + fin(it.lead, 0) + "</span>"
      + "<span>督办力度 " + fin(it.sup, 0) + "</span>"
      + "<span>综合力度 " + effortOf(it) + "（实≥4 · 半≥2）</span>"
      + (it.meet ? "<span>已提请上会</span>" : "")
      + (it.deferred ? "<span>已延期一次</span>" : "")
      + "</div>";
    if (it.stage === "new") h += optBtnsHtml(it, "pet", am);
    else if (it.stage === "inst") h += optBtnsHtml(it, "run", am);
    else if (it.stage === "run") h += optBtnsHtml(it, "sup", am);
    else if (it.stage === "fb") h += optBtnsHtml(it, "fb", am);
    if (it.stage !== "closed" && !it.meet) {
      h += '<div class="ad-meet"><button class="btn ghost" onclick="hxAdmMeet(' + it.no + ')">提请上会研究（费精力 2，批示支持 +1，并打开会议选择）</button></div>';
    }
    return h + "</div>";
  }

  function screenHtml() {
    var G = root.G;
    if (!G) return "";
    var A = ensure(G);
    var am = absM();
    var live = liveIssues(A).slice().sort(function (a, b) {
      var ao = (a.overdue || 0) > 0 ? 0 : 1, bo = (b.overdue || 0) > 0 ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return (a.due || 0) - (b.due || 0) || a.no - b.no;
    });
    var closed = closedIssues(A).slice().sort(function (a, b) { return (b.closedAm || 0) - (a.closedAm || 0) || b.no - a.no; });
    var od = live.filter(function (it) { return (it.overdue || 0) > 0; }).length;
    var nNew = live.filter(function (it) { return it.stage === "new"; }).length;
    var m = trackMeta(G);
    var pack = trackPack(m.tk);
    var mon = A.tasks[String(am)] || {};
    var doneN = pack.tasks.filter(function (t) { return !!mon[t.k]; }).length;

    var body = "";
    body += '<div class="adm-sum">'
      + '<div class="adm-tile"><b>' + live.length + '</b><span>在办批件</span></div>'
      + '<div class="adm-tile"><b>' + nNew + '</b><span>待拟请示</span></div>'
      + '<div class="adm-tile"><b>' + od + '</b><span>逾期未结</span></div>'
      + '<div class="adm-tile"><b>' + A.tally.closed + '</b><span>累计办结（实 ' + A.tally.real + " · 半 " + A.tally.half + " · 空 " + A.tally.empty + "）</span></div>"
      + "</div>";

    body += '<div class="adm-sec">本职要务 · ' + esc0(m.trackName) + "（" + esc0(pack.n) + "）</div>";
    body += '<div class="card" style="margin-bottom:6px"><div class="card-b">'
      + '<div class="adm-tone">' + esc0(m.tone) + (m.deptName ? (" · 所在部门：" + esc0(m.deptName)) : "")
      + " · " + (m.chief ? "正职（主持全面工作）" : "副职（分管领域）")
      + " · 本月已办 " + doneN + "/" + pack.tasks.length + " · 累计办理 " + A.tally.tasks + " 项</div>"
      + taskButtonsHtml(A, am) + "</div></div>";

    body += '<div class="adm-sec">在办批件（' + live.length + "）</div>";
    body += live.length ? live.map(function (it) { return issueHtml(it, am); }).join("")
      : '<div class="ad-empty">本月没有在办批件。新问题会在月初登记上门；没有消息，就是最好的消息。</div>';

    body += '<div class="adm-sec">已办结（' + closed.length + "）</div>";
    if (closed.length) {
      body += closed.slice(0, 8).map(function (it) { return issueHtml(it, am); }).join("");
    } else {
      body += '<div class="ad-empty">还没有办结的批件。走完 请示 → 批示 → 承办 → 督办 → 反馈，这里会记下办结等次。</div>';
    }

    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function"
        ? root.screenTop("政务运行", "问题 → 请示 → 批示 → 承办 → 督办 → 反馈 · 在办 " + live.length + " 件 · 逾期 " + od + " 件 · 累计办结 " + A.tally.closed + " 件",
          '<button class="icon-btn" onclick="hxAdmMeetOpen()">上会议事</button><button class="icon-btn" onclick="closeScreen()">返回</button>')
        : "")
      + '<div class="screen-body">' + body + "</div></div></div>";
  }

  /* ============================================================
     七、自检
     ============================================================ */
  function selfTest(G) {
    var flags = [];
    if (!G) return flags;
    var A = ensure(G);
    if (!Array.isArray(A.issues)) flags.push("G.admin.issues 不是数组");
    if (typeof SAVE_DEFAULTS !== "undefined" && !("admin" in SAVE_DEFAULTS)) flags.push("G.admin 没登记进 SAVE_DEFAULTS");
    var seen = {};
    (A.issues || []).forEach(function (it) {
      if (!it || typeof it !== "object") { flags.push("admin.issues 有空条目"); return; }
      if (STAGE_KEYS.indexOf(it.stage) < 0) flags.push("第 " + it.no + " 号 stage 非法：" + it.stage);
      if (typeof it.no !== "number" || isNaN(it.no)) flags.push("admin.issues 有一条 no 非法");
      if (seen[it.no]) flags.push("admin.issues 编号重复：" + it.no);
      seen[it.no] = 1;
      if (typeof it.due !== "number" || isNaN(it.due)) flags.push("第 " + it.no + " 号 due 非法");
      if (!it.t) flags.push("第 " + it.no + " 号缺标题");
    });
    if (A.seq < (A.issues || []).length) flags.push("admin.seq 小于在册条数");
    Object.keys(ADMIN_TRACKS).forEach(function (tk) {
      if (!ADMIN_TRACKS[tk].tasks || ADMIN_TRACKS[tk].tasks.length !== 3) flags.push("路线要务不是三项：" + tk);
    });
    Object.keys(ADMIN_CHAIN).forEach(function (tk) {
      if (!ADMIN_CHAIN[tk].length) flags.push("问题池为空：" + tk);
    });
    ["opened", "closed", "real", "half", "empty", "overdue", "tasks"].forEach(function (k) {
      if (typeof A.tally[k] !== "number" || isNaN(A.tally[k])) flags.push("admin.tally." + k + " 非法");
    });
    return flags;
  }

  /* ---------- 行内入口 ---------- */
  root.hxAdmAct = function (no, step, ch) { return act(+no, step, +ch); };
  root.hxAdmTask = function (k) { return doTask(k); };
  root.hxAdmMeet = function (no) {
    var ok = act(+no, "meet", 0);
    if (ok && typeof root.closeScreen === "function" && typeof root.openMeetingPicker === "function") {
      try { root.G.screen = null; root.openMeetingPicker(); } catch (e) { }
    }
    return ok;
  };
  root.hxAdmMeetOpen = function () {
    try { if (typeof root.closeScreen === "function") root.closeScreen(); if (typeof root.openMeetingPicker === "function") root.openMeetingPicker(); } catch (e) { }
  };

  HX.admin = {
    ensure: ensure, boot: boot, tick: tick, act: act, doTask: doTask,
    panelHtml: panelHtml, screenHtml: screenHtml, selfTest: selfTest,
    chainData: ADMIN_CHAIN, trackData: ADMIN_TRACKS, opts: OPTS
  };
})(typeof window !== "undefined" ? window : this);
