/* ============================================================
   HX.histsim —— 国家历史模拟与历史档案中心（1940—1999 / 2000 继承）
   ------------------------------------------------------------
   · 开局按种子确定性运行 60 年：宏观、财政债务、派系权力、官员履历、
     企业兴衰、地区发展、军事国防、银行金融、股市、国际关系与历史事件。
   · 2000 年开局继承 1999 年末状态：宏观账本、省/市/县财政账本、企业
     founded/age/hist、官员 born/career、派系权力占比、军事与银行状态、
     股市历史序列；2000 年后每年由 yearEnd 继续写账，不覆盖历史。
   · 历史数据属性：A=游戏内实账，B=规则推算，C=虚构世界观模拟。
     未建立/不适用/未知以 status 标出，界面不得一律显示 0。
   · 挂载 window.HX.histsim；界面 G.screen='history'。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var V = 1, REV = 2, Y0 = 1940, Y1 = 1999, NY = 60;   /* REV：叙事/口径修订号；旧版历史（去现实化前）读档时按同一种子重建 */

  function fin(v, d) { v = +v; return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  function r2(v) { return Math.round(fin(v, 0) * 100) / 100; }
  function r3(v) { return Math.round(fin(v, 0) * 1000) / 1000; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function hashStr(s) { s = String(s); var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rngFrom(s) { var a = hashStr(String(s)); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function absYear(G) { try { if (typeof root.absYear === "function") return root.absYear(); } catch (e) { } return (fin(G && G.year, 1) - 1) + fin(G && G.startYear, 2000); }
  function relY(G, abs) { return abs - fin(G && G.startYear, 2000) + 1; }

  /* 存档压缩：histsim 60 年明细约占 200 万字符，直接进 localStorage 会挤爆约 500 万字符配额。
     用 LZW 把 JSON 字节压成非代理区 BMP 字符串，toJSON 只落压缩串，migrate 时还原。 */
  var LZW_SAFE1 = 55040, LZW_CLEAR = 63229;   /* 0x100+0..55039 → U+0100..U+D7FF（避开代理区）；55040..63229 → U+E000..U+FFFD */
  function lzwCh(id) { return String.fromCharCode(id < LZW_SAFE1 ? 0x100 + id : 0xE000 + (id - LZW_SAFE1)); }
  function lzwId(c) { return c >= 0x100 && c < 0xD800 ? c - 0x100 : (c >= 0xE000 && c <= 0xFFFD ? LZW_SAFE1 + c - 0xE000 : -1); }
  /* LZW：清码 LZW_CLEAR 自身必须落在可表示的 BMP 区（0xFFFD）；清码后下一个短语以当前字符重新起头，不能丢字 */
  function lzwEnc(str) {
    var dict = Object.create(null), next = 256, w = null, codes = [];
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (w === null) { w = ch; continue; }
      var key = w + ch;
      if (dict[key] !== undefined) { w = key; continue; }
      codes.push(w.length === 1 ? w.charCodeAt(0) : dict[w]);
      dict[key] = next++;
      if (next >= LZW_CLEAR) { codes.push(LZW_CLEAR); dict = Object.create(null); next = 256; w = ch; continue; }
      w = ch;
    }
    if (w !== null) codes.push(w.length === 1 ? w.charCodeAt(0) : dict[w]);
    var out = new Array(codes.length);
    for (var k = 0; k < codes.length; k++) out[k] = lzwCh(codes[k]);
    return out.join("");
  }
  function lzwDec(str) {
    var dict = [], next = 256, prev = null, out = [];
    for (var i = 0; i < str.length; i++) {
      var id = lzwId(str.charCodeAt(i));
      if (id < 0) continue;
      if (id === LZW_CLEAR) { dict = []; next = 256; prev = null; continue; }
      var entry;
      if (id < 256) entry = String.fromCharCode(id);
      else if (dict[id] !== undefined) entry = dict[id];
      else if (prev !== null && id === next) entry = prev + prev.charAt(0);
      else return "";
      out.push(entry);
      if (prev !== null && next < LZW_CLEAR) { dict[next] = prev + entry.charAt(0); next++; }
      prev = entry;
    }
    return out.join("");
  }
  function packH(H) {
    var copy = {}; for (var k in H) { if (k === "toJSON") continue; if (Object.prototype.hasOwnProperty.call(H, k)) copy[k] = H[k]; }
    var json = JSON.stringify(copy);
    var bytes = unescape(encodeURIComponent(json));
    return { v: V, rev: copy.rev || REV, seed: copy.seed, q: 1, z: lzwEnc(bytes) };
  }
  function unpackH(o) {
    try {
      if (!o || !o.q || !o.z) return null;
      var bytes = lzwDec(String(o.z));
      var json = decodeURIComponent(escape(bytes));
      var raw = JSON.parse(json);
      if (!raw || !raw.years || !raw.years.length) return null;
      raw.v = V; raw.rev = fin(o.rev, 0);
      return raw;
    } catch (e) { return null; }
  }
  function attachJson(H) {
    if (!H || H.toJSON) return H;
    try { Object.defineProperty(H, "toJSON", { value: function () { return packH(H); }, enumerable: false, configurable: true, writable: true }); } catch (e) { }
    return H;
  }
  function wan(v) { v = fin(v, 0); var a = Math.abs(v); if (a >= 100000000) return r2(v / 100000000) + " 万亿元"; if (a >= 10000) return r2(v / 10000) + " 亿元"; return String(Math.round(v)) + " 万元"; }
  function yi(v) { v = fin(v, 0); var a = Math.abs(v); if (a >= 10000) return r2(v / 10000) + " 万亿元"; if (a >= 1) return r1(v) + " 亿元"; return String(Math.round(v * 10000)) + " 万元"; }
  function pct(v, d) { return r1(fin(v, 0) * 100) + "%"; }
  function provRows(G) { try { return (G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; } }
  function natRow(G) { try { return (G.juris.prov.list || []).filter(function (x) { return x && x.isNation; })[0] || null; } catch (e) { return null; } }

  var FAC_META = {
    dev: { id: "dev", k: "dev", n: "发展派", founded: 1949, color: "#2F6B4F", ideology: "发展主义 · 集中动员", interests: "工业投资、基建项目、地方发展权", origin: "建国初期工业化与计划建设路线中形成，主张集中资源办大事。", core: "增长优先、项目带动、工业化与基础设施先行。", base: "国家计划部门、工业与建设系统、地方发展型干部。", local: "工业省份与资源型地区基础较深。", leader: "建国初建设委员会主任（首任）" },
    stab: { id: "stab", k: "stab", n: "稳定派", founded: 1949, color: "#5B6B7A", ideology: "秩序优先 · 权威主义", interests: "政法编制、安全预算、程序与纪律", origin: "战后秩序重建与治安整肃中形成，强调权威与程序。", core: "秩序优先、稳定压倒一切、财政纪律与风险控制。", base: "政法、纪检、组织与安全系统。", local: "边境省份与治安压力较大的地区。", leader: "首任内务与公安主官" },
    live: { id: "live", k: "live", n: "民生派", founded: 1956, color: "#B07A2E", ideology: "民生主义 · 分配优先", interests: "教育医疗投入、就业与社保、基层服务", origin: "集体经营与公共服务扩张时期形成，关注分配与民生保障。", core: "民生投入、就业、教育医疗与基层服务。", base: "民政、教育、卫生与工会系统。", local: "人口大省与老工业基地。", leader: "首任民生事务部负责人" },
    eco: { id: "eco", k: "eco", n: "环保派", founded: 1978, color: "#3E7C59", ideology: "生态主义 · 可持续发展", interests: "环境监管、生态补偿、绿色产业", origin: "工业化污染与生态退化倒逼形成，随体制转轨后环境立法壮大。", core: "生态红线、污染治理、可持续发展。", base: "环境、林业、水利与科研机构。", local: "生态脆弱与重污染地区。", leader: "首任环境保护委员会主任" },
    prag: { id: "prag", k: "prag", n: "务实派", founded: 1962, color: "#7A5B8E", ideology: "技术理性 · 财政纪律", interests: "收支平衡、金融稳定、绩效与统计", origin: "经济困难时期调整中从技术官僚与财金系统形成，重实效轻口号。", core: "方案可行、收支平衡、技术理性与绩效。", base: "财政、金融、统计与技术官僚系统。", local: "财经重镇与沿海开放地区。", leader: "首任经济调整办公室负责人" }
  };
  var FAC_KEYS = ["dev", "stab", "live", "eco", "prag"];
  var IND_CN = { manufacture: "制造业", service: "服务业", agri: "农业", energy: "能源", tech: "科技" };
  var SURNAMES = ["岑", "郭", "姚", "佟", "冯", "牟", "路", "应", "沈", "秦", "许", "韩", "梁", "顾", "陆", "宋", "何", "陈", "范", "江", "岳", "苏", "程", "魏", "薛", "谭", "廖", "白", "石", "孟"];
  var GIVEN = ["怀安", "国华", "振邦", "守成", "文澜", "启明", "仲平", "伯谦", "季川", "子衡", "元直", "世清", "秉文", "敬之", "景行", "明远", "德昭", "绍庭", "瑞林", "云卿", "浩然", "书田", "树声", "承志", "景山", "慕青", "致和", "安民", "立本", "新吾"];

  /* ---------------- 历史事件库（全部为架空东澜国，C 级虚构模拟） ----------------
     每条事件有前因、过程、结果、长期后果与影响参数。 */
  function eventLibrary() {
    return [
      { y: 1940, type: "军事", title: "北境边防冲突与战时动员启动", cause: "北境划界争议久拖未决，边防兵力单薄，境外武装越界袭扰增多。", process: "政府宣布进入战时状态，征用铁路运力向北境集结；物资开始限量供应，物价抬头。", result: "军费占财政比重升至高位，沿海工厂分批内迁。", long: "战时统制机构成为战后国家治理的雏形，军官群体进入中枢。", impact: { growth: -0.035, inflation: 0.04, mil: 0.08, fac: { stab: 0.05 } }, tags: ["战争", "政治"], rel: "北境冲突" },
      { y: 1941, type: "经济", title: "物资统制局成立与配给制推行", cause: "战时物资缺口扩大，物价失去约束。", process: "设立物资统制局，对粮食、煤炭、钢材实行配给与统购，民间交易转入黑市。", result: "工业产出短暂回升，城市配给趋紧。", long: "计划配给与国营商业网络在战后被保留并扩展。", impact: { growth: -0.01, inflation: 0.03, fac: { stab: 0.03, dev: 0.02 }, inst: "物资统制局" }, tags: ["经济体制", "政策"], rel: "战时统制" },
      { y: 1942, type: "灾害", title: "中北部大旱与粮荒", cause: "连续少雨叠加征粮过度、水利失修。", process: "粮价成倍上涨，出现大批流民；政府开仓平粜但运力不足。", result: "人口减损，农业产值下滑，城市粮食配给收紧。", long: "推动战后水利与粮食储备体系建设；乡村对政府信任下降。", impact: { growth: -0.025, inflation: 0.06, fac: { live: 0.04 }, disaster: true }, tags: ["灾害", "民生"], region: "中北" },
      { y: 1943, type: "财政", title: "战时建设公债发行与货币扩张", cause: "军费与内迁工厂补贴形成巨额赤字。", process: "分三期发行建国公债，并由国家银行增发货币。", result: "短期弥补军费，但货币贬值压力积累。", long: "国债市场与中央银行公开市场操作雏形出现，也埋下战后通胀隐患。", impact: { inflation: 0.05, fac: { prag: 0.02 }, debt: 0.04 }, tags: ["财政", "债务"], rel: "战时公债" },
      { y: 1944, type: "军事", title: "北境反攻与工业内迁完成", cause: "内迁工厂形成后方产能，战线出现转机。", process: "军队发动反攻，后方军工体系满负荷生产。", result: "战线稳定，军费压力开始缓解。", long: "内地工业基础形成，区域经济格局改变。", impact: { growth: 0.015, mil: -0.03, fac: { stab: 0.03 } }, tags: ["战争", "地区"], rel: "战后重建" },
      { y: 1945, type: "政治", title: "停战与战时体制转轨", cause: "外部战事结束，民生凋敝，社会要求恢复秩序。", process: "宣布复员，裁撤部分战时机构，筹备制宪会议。", result: "军队复员，文官体系扩编；政治派别开始公开活动。", long: "战后制宪与建国路线成为各派争论焦点。", impact: { growth: 0.03, inflation: -0.05, mil: -0.07, fac: { dev: 0.04, stab: 0.03 } }, tags: ["政治", "战争"], rel: "停战" },
      { y: 1946, type: "金融", title: "币制整顿与物价回落", cause: "战后货币超发、物资短缺。", process: "以新币兑换旧币，冻结部分存款，设定官定汇率。", result: "物价短时回落，但交易萎缩、失业上升。", long: "金融体系信用受损，黑市汇率长期存在。", impact: { growth: -0.02, inflation: -0.12, fac: { prag: 0.04 }, bank: 0.04 }, tags: ["金融", "通胀"], rel: "币制整顿" },
      { y: 1947, type: "政治", title: "制宪会议召开与地方权限之争", cause: "战后各方要求确定国家制度。", process: "召开制宪会议，围绕中央与地方权限、土地制度激烈争论。", result: "通过过渡时期约法，地方保留较大自治权。", long: "地方分权传统与中央集权派系的矛盾延续至建国后。", impact: { growth: 0.01, fac: { dev: 0.02, stab: 0.02, live: 0.03 }, inst: "过渡时期约法" }, tags: ["政治体制", "宪制"], rel: "制宪" },
      { y: 1948, type: "经济", title: "物价失控与城市罢工潮", cause: "内战消耗、物资囤积、财政赤字货币化。", process: "城市爆发罢工与抢购，政府实施价格管制和军管配给。", result: "工业产出下降，中产阶层普遍不满。", long: "社会矛盾推动政治重组，稳定派与民生派支持上升。", impact: { growth: -0.045, inflation: 0.18, fac: { stab: 0.05, live: 0.04 } }, tags: ["经济危机", "民生"], rel: "通胀危机" },
      { y: 1949, type: "政治", title: "共和建国与临时宪章颁布", cause: "旧政权失去城市与军队支持，各派达成权力重组协议。", process: "召开全国各界代表会议，通过临时宪章，成立中央人民政府。", result: "新政权建立，确立中央集权与多派协商并存的制度。", long: "建国体制成为此后三十年政治结构的基础；发展派与稳定派在政府中占据主导。", impact: { growth: 0.06, inflation: -0.10, fac: { dev: 0.08, stab: 0.06 }, inst: "临时宪章", pol: "建国" }, tags: ["建国", "政治体制"], rel: "建国" },
      { y: 1950, type: "经济", title: "统一财经与国营经济奠基", cause: "长期通胀与财政分散。", process: "统一税收、现金管理与物资调拨；将部分旧官僚资本改组为国营企业。", result: "通胀迅速回落，财政收入集中到中央。", long: "国营经济成为工业化和财政的主要支柱，计划体系开始成型。", impact: { growth: 0.05, inflation: -0.08, fac: { dev: 0.05, prag: 0.03 }, inst: "国家计划署" }, tags: ["经济体制", "财政"], rel: "统一财经" },
      { y: 1951, type: "外交", title: "关税自主与外贸统制", cause: "旧有协定关税与外资特权限制国家财政。", process: "收回关税自主权，设立国营外贸公司，统一结汇。", result: "关税收入上升，私人外贸萎缩。", long: "形成国家主导的外贸体制，为工业化设备进口提供集中渠道。", impact: { growth: 0.01, fac: { dev: 0.02, stab: 0.02 }, intl: "外贸统制" }, tags: ["外交", "贸易"], rel: "关税自主" },
      { y: 1952, type: "经济", title: "土地整理与农业互助试点", cause: "地权集中、农业生产力低下。", process: "在部分省份试点减租与互助组，推广良种与水利。", result: "农业产量恢复，乡村行政网络下沉。", long: "互助组成为后来集体经营的组织基础；民生派在基层获得支持。", impact: { growth: 0.025, fac: { live: 0.04, dev: 0.02 } }, tags: ["农业", "政策"], region: "全国乡村" },
      { y: 1953, type: "经济", title: "第一轮建设纲要启动", cause: "工业底子薄，重工业产能不足。", process: "集中财政投资建设钢铁、机械、能源与交通项目，并引进境外成套设备与技术。", result: "重工业产值快速增长，城市就业扩张。", long: "奠定了工业体系骨架，也形成投资驱动与高积累的路径依赖。", impact: { growth: 0.05, fac: { dev: 0.07, prag: 0.02 } }, tags: ["工业化", "计划"], rel: "第一轮建设纲要" },
      { y: 1954, type: "政治", title: "第一部宪法与全国议会成立", cause: "制度需要从临时宪章走向正式宪制。", process: "全国普选产生议会，通过第一部宪法，确立政府与议会权限。", result: "政治制度正式化，政务院部委体系定型。", long: "议会与协商机构成为派系博弈平台，宪制框架沿用至2000年。", impact: { growth: 0.01, fac: { stab: 0.04, dev: 0.03 }, inst: "第一部宪法", pol: "宪制" }, tags: ["政治体制", "宪制"], rel: "立宪" },
      { y: 1955, type: "经济", title: "农业集体经营推广", cause: "粮食统购统销与工业化积累需要。", process: "互助组整并为高级合作社，粮食实行计划收购。", result: "国家掌握粮食盈余，但农民生产积极性受影响。", long: "城乡二元户籍与统购统销体制逐步固化。", impact: { growth: 0.015, fac: { dev: 0.03, live: 0.02 } }, tags: ["农业", "经济体制"], rel: "集体经营" },
      { y: 1956, type: "政治", title: "工商业改造完成与民生派形成", cause: "工商改造与公共服务需求上升。", process: "私营工商业基本完成合作化改组；教育、卫生、工会系统干部联合提出民生纲领。", result: "国营与集体企业占绝对主导，民生议题进入决策核心。", long: "民生派正式成为派系格局一极；企业所有制结构高度单一。", impact: { growth: 0.03, fac: { live: 0.06, dev: 0.02 } }, tags: ["政治", "派系"], rel: "工商业改造" },
      { y: 1957, type: "经济", title: "第一轮建设纲要超额完成", cause: "高投资率与集中动员。", process: "一百多个重点项目中大部分投产，工业产值翻番。", result: "工业自给率提高，财政积累充足。", long: "发展派声望达到高点，但农业与轻工业短板未解。", impact: { growth: 0.04, fac: { dev: 0.05 }, mil: 0.01 }, tags: ["工业化", "计划"], rel: "纲要完成" },
      { y: 1958, type: "政治", title: "工业跃进与集体农场合并", cause: "赶超情绪与地方层层加码。", process: "各地大办小高炉、全民炼钢，农村合并为大型集体农场，统计浮夸蔓延。", result: "工业指标虚高，农业劳动力被抽离，经济结构失衡。", long: "资源错配与统计失真成为体制顽疾，务实派开始批评冒进。", impact: { growth: -0.01, inflation: 0.03, fac: { dev: -0.03, prag: 0.05, live: -0.02 }, debt: 0.03 }, tags: ["经济", "政治运动"], rel: "工业跃进" },
      { y: 1959, type: "经济", title: "农业减产与困难时期开始", cause: "劳力流失、自然灾害与征购过度叠加。", process: "粮食产量连续下降，城市口粮供应紧张，政府压缩基建。", result: "经济增速转负，农村出现粮荒与人口外流。", long: "民生派与务实派要求调整政策，发展派内部出现分歧。", impact: { growth: -0.09, inflation: 0.10, fac: { prag: 0.05, live: 0.04, dev: -0.05 } }, tags: ["经济困难", "民生"], region: "农业省份" },
      { y: 1960, type: "经济", title: "困难加剧与紧急调整", cause: "连续减产、工业原料短缺、财政赤字扩大。", process: "大规模压缩基建规模，下放城镇人口，恢复自留地。", result: "城市就业下降，但农业压力开始缓解。", long: "务实派技术官僚主导经济调整，计划指标回归理性。", impact: { growth: -0.07, inflation: 0.06, fac: { prag: 0.06, stab: 0.02 } }, tags: ["经济困难", "调整"], rel: "紧急调整" },
      { y: 1961, type: "政策", title: "调整、巩固、充实、提高方针出台", cause: "连年困难与结构失衡。", process: "发布经济调整纲要，压缩重工业、恢复轻工与农业。", result: "财政赤字收窄，农业连续恢复。", long: "务实派在计划部门站稳脚跟，形成技术官僚传统。", impact: { growth: 0.02, inflation: -0.04, fac: { prag: 0.05, live: 0.03 } }, tags: ["政策", "调整"], rel: "调整方针" },
      { y: 1962, type: "政治", title: "全国经济调整会议与务实派成立", cause: "调整需要跨部门技术协调与财政纪律。", process: "财金、统计、技术部门干部召开经济调整会议，形成务实派纲领。", result: "务实派成为独立派系，主张收支平衡与可行性论证。", long: "务实派成为财政与金融系统的重要力量，常为发展派与稳定派之间的关键少数。", impact: { growth: 0.04, inflation: -0.03, fac: { prag: 0.07, live: 0.02 } }, tags: ["派系", "财政"], rel: "调整会议" },
      { y: 1963, type: "经济", title: "经济恢复与轻工业扩张", cause: "调整政策见效、农业恢复。", process: "轻纺与食品工业投资增加，城市副食品供应改善。", result: "城镇居民收入回升。", long: "民生派在轻工业与教育卫生系统扩大影响。", impact: { growth: 0.06, fac: { live: 0.04, dev: 0.02 } }, tags: ["经济", "民生"], rel: "恢复" },
      { y: 1964, type: "地区", title: "内地工业基地建设启动", cause: "国防安全与工业布局过度集中于沿海。", process: "在中西部山区新建军工、机械与能源企业，配套铁路建设。", result: "内地工业产值上升，沿海资本与技术人员西迁。", long: "区域工业差距缩小，但也形成一批效率偏低的内地企业。", impact: { growth: 0.02, mil: 0.02, fac: { dev: 0.04, stab: 0.02 } }, tags: ["地区", "工业化"], region: "中西部" },
      { y: 1965, type: "经济", title: "国民经济恢复任务完成", cause: "调整与内地建设共同发力。", process: "主要农产品产量回到战前水平，工业结构趋于协调。", result: "财政收支平衡，物价稳定。", long: "发展派重新占据经济话语权，但政治路线分歧加剧。", impact: { growth: 0.05, inflation: -0.02, fac: { dev: 0.04 } }, tags: ["经济", "计划"], rel: "恢复完成" },
      { y: 1966, type: "政治", title: "政治运动爆发与机构瘫痪", cause: "路线分歧激化，中枢发动大规模群众运动。", process: "中央部委与地方机构受到冲击，青年群众组织扩散，工厂停产。", result: "行政体系失序，经济增速骤降，干部大批被停职。", long: "政治运动打乱官僚体系，为1976年后的体制恢复留下深刻创伤。", impact: { growth: -0.05, inflation: 0.03, fac: { stab: 0.06, dev: -0.04, prag: -0.02 } }, tags: ["政治运动", "动荡"], rel: "政治运动" },
      { y: 1967, type: "政治", title: "派性冲突与地方权力重组", cause: "运动扩大化，地方行政机关被冲击。", process: "各地出现群众组织对立，部分企业停产，军队介入维持秩序。", result: "工农业产出下降，铁路运输受阻。", long: "稳定派与军队势力上升，地方临时管委会取代原行政机关。", impact: { growth: -0.06, inflation: 0.04, fac: { stab: 0.08, dev: -0.04 } }, tags: ["动荡", "政治"], rel: "权力重组" },
      { y: 1968, type: "政治", title: "地方临时管委会建立与干部下放", cause: "旧行政体系瘫痪，需要新的权力机构。", process: "各省成立临时管委会，机关精简，大批干部下放农场劳动。", result: "秩序部分恢复，但行政效率与专业能力下降。", long: "干部履历出现断层，1978年后大批干部复出。", impact: { growth: 0.01, fac: { stab: 0.05 } }, tags: ["机构改革", "政治"], rel: "临时管委会" },
      { y: 1969, type: "军事", title: "东部边境武装冲突", cause: "边境岛礁与巡逻线争端升级。", process: "边防部队发生武装交火，全国进入战备，军费激增。", result: "边境稳定但军费与国防工业投入上升。", long: "军事系统影响力达到高点，军工企业快速扩张。", impact: { growth: -0.02, mil: 0.07, fac: { stab: 0.04 } }, tags: ["军事", "外交"], rel: "边境冲突" },
      { y: 1970, type: "经济", title: "第四轮建设纲要与地方工业扩张", cause: "战备与地方自给需求。", process: "各省大量兴办小钢铁、小化肥、小机械厂。", result: "地方工业产值增长，但效率与质量低下。", long: "形成地方工业基础，也造成低端产能过剩。", impact: { growth: 0.03, fac: { dev: 0.03, stab: 0.02 } }, tags: ["计划", "工业化"], rel: "第四轮纲要" },
      { y: 1971, type: "政治", title: "军内整顿与政治局势反复", cause: "军队介入地方权力过深，派系冲突持续。", process: "中枢调整军队高层，部分地方管委会干部被撤换。", result: "军队秩序恢复，但政治气氛依然紧张。", long: "干部队伍出现新一轮更替，派系忠诚成为晋升重要标准。", impact: { growth: -0.01, fac: { stab: 0.03, dev: -0.01 } }, tags: ["政治", "军队"], rel: "军内整顿" },
      { y: 1972, type: "外交", title: "对外关系解冻与贸易扩大", cause: "外部封锁松动，需要技术与设备。", process: "与多个远洋国家建立经贸关系，恢复大使级外交。", result: "成套设备进口增加，外贸额回升。", long: "为后来大规模对外开放奠定外交基础。", impact: { growth: 0.015, fac: { dev: 0.03, prag: 0.02 } }, tags: ["外交", "贸易"], rel: "外交解冻" },
      { y: 1973, type: "经济", title: "引进成套设备与石化项目", cause: "农业化肥与化纤需求迫切。", process: "从境外引进大型化肥、化纤、钢铁设备，在沿海布局。", result: "工业和农业投入品供给增加。", long: "技术引进成为后来对外开放的先声。", impact: { growth: 0.025, fac: { dev: 0.03, prag: 0.02 } }, tags: ["经济", "贸易"], rel: "设备引进" },
      { y: 1974, type: "政治", title: "政治运动反复与经济停滞", cause: "路线分歧再次升温。", process: "新一轮政治批判冲击工厂与学校，生产秩序受影响。", result: "经济增速下降，干部再次观望。", long: "社会对政治运动产生疲倦，为1976年转折积蓄情绪。", impact: { growth: -0.04, fac: { stab: 0.03, live: -0.02 } }, tags: ["政治运动", "经济"], rel: "政治反复" },
      { y: 1975, type: "政策", title: "全面整顿与秩序恢复", cause: "铁路堵塞、工厂停工、财政困难。", process: "中枢派工作组整顿铁路与重点企业，恢复规章制度。", result: "工业与运输明显回升。", long: "整顿派干部成为后来体制转轨的骨干力量。", impact: { growth: 0.04, fac: { dev: 0.04, prag: 0.04, stab: 0.02 } }, tags: ["整顿", "经济"], rel: "全面整顿" },
      { y: 1976, type: "政治", title: "政治转折与老一代领导人逝世", cause: "长期政治运动造成经济与社会创伤，最高层更替。", process: "最高领导人逝世，政治格局重组，群众自发悼念。", result: "政治运动结束，体制内改革力量上升。", long: "国家进入新的发展时期，历史评价开始转变。", impact: { growth: 0.01, fac: { dev: 0.05, prag: 0.03, stab: -0.02 } }, tags: ["政治", "转折"], rel: "政治转折" },
      { y: 1977, type: "政策", title: "统一考试制度恢复与干部政策调整", cause: "人才断层与干部队伍老化。", process: "恢复全国统一升学考试，重新启用大批下放干部与专业人才。", result: "教育与科技系统恢复，干部结构年轻化。", long: "为体制转轨提供人才与组织基础。", impact: { growth: 0.02, fac: { live: 0.03, prag: 0.03 }, inst: "统一考试制度" }, tags: ["教育", "政治"], rel: "考试恢复" },
      { y: 1978, type: "政治", title: "经济建设转向与环保派萌芽", cause: "国民经济濒临崩溃，人民生活水平低，需要转向经济建设。", process: "全国经济工作会议决定以经济建设为中心，启动体制转轨与对外开放；环境学者与林业干部提出生态保护纲领。", result: "经济建设成为基本国策；环保派开始组织化。", long: "发展派与务实派主导改革，环保派逐步进入政策议程。", impact: { growth: 0.045, fac: { dev: 0.06, prag: 0.05, eco: 0.06, stab: -0.02 } }, tags: ["体制转轨", "政治"], rel: "体制转轨" },
      { y: 1979, type: "外交", title: "对外建交扩大与经贸合作", cause: "体制转轨需要和平国际环境与外部资本技术。", process: "与多个远洋国家建立或恢复外交关系，扩大经贸合作。", result: "外资开始进入，出口订单增加。", long: "沿海开放格局起步，外贸成为增长引擎。", impact: { growth: 0.02, fac: { dev: 0.04, prag: 0.02 }, intl: "建交潮" }, tags: ["外交", "开放"], rel: "建交" },
      { y: 1980, type: "地区", title: "沿海开放试验区设立", cause: "利用沿海区位与侨资优势。", process: "设立四个沿海开放试验区，给予外资税收与土地优惠。", result: "沿海出口加工区迅速扩张。", long: "地区差距开始扩大，沿海省份成为经济增长极。", impact: { growth: 0.025, fac: { dev: 0.04, prag: 0.02 } }, tags: ["地区", "开放"], region: "沿海" },
      { y: 1981, type: "政策", title: "农业承包经营全国推广", cause: "农村集体经济效率低下，粮食供给不足。", process: "将土地承包到户，允许农民自主经营。", result: "农业产量大幅上升，乡镇工业萌芽。", long: "农村劳动力释放，为城镇化与民营经济提供人力。", impact: { growth: 0.04, fac: { live: 0.05, dev: 0.03 } }, tags: ["农业", "改革"], rel: "承包经营" },
      { y: 1982, type: "政治", title: "新宪法与干部年轻化", cause: "法制重建与干部队伍老化。", process: "通过新宪法，设立老干部顾问制度，推进干部队伍年轻化、专业化。", result: "制度化与专业化回升，政治生活趋于稳定。", long: "为技术官僚与务实派晋升创造通道。", impact: { growth: 0.015, fac: { prag: 0.04, stab: 0.03 }, inst: "新宪法" }, tags: ["宪制", "机构改革"], rel: "新宪法" },
      { y: 1983, type: "政策", title: "社会治安整顿与基层政权恢复", cause: "转型期治安恶化与基层组织涣散。", process: "开展社会治安集中整顿与乡村政权重建。", result: "社会治安改善，但司法程序受到批评。", long: "稳定派力量得到加强。", impact: { growth: 0.01, fac: { stab: 0.05 } }, tags: ["治理", "安全"], rel: "治安整顿" },
      { y: 1984, type: "经济", title: "城市经济体制改革与企业放权", cause: "农村改革成功，城市经济活力不足。", process: "扩大企业自主权，实行利改税，鼓励个体经营。", result: "轻工业与服务业增长，财政收入结构变化。", long: "民营经济起步，国营企业开始面对市场竞争。", impact: { growth: 0.03, fac: { dev: 0.04, live: 0.02 } }, tags: ["改革", "企业"], rel: "城市改革" },
      { y: 1985, type: "经济", title: "价格并轨探索与通胀抬头", cause: "计划价格与市场价格并存，供需失衡。", process: "逐步放开部分商品价格，出现倒卖批文的寻租现象。", result: "物价上涨，居民抢购，社会不满增加。", long: "改革进入深水区，稳定派与民生派要求控制通胀。", impact: { growth: 0.02, inflation: 0.06, fac: { stab: 0.04, live: 0.03, prag: 0.02 } }, tags: ["经济", "通胀"], rel: "价格并轨" },
      { y: 1986, type: "金融", title: "银行体系重建与金融市场起步", cause: "单一银行体制无法满足多样化融资需求。", process: "恢复商业银行体系，建立同业拆借市场与外汇调剂中心。", result: "存贷款规模快速扩张，信贷对经济影响增强。", long: "现代银行与金融市场成为宏观调控核心工具。", impact: { growth: 0.02, fac: { prag: 0.05 }, bank: 0.08 }, tags: ["金融", "银行"], rel: "金融改革" },
      { y: 1987, type: "政治", title: "行政体制改革讨论与基层选举试点", cause: "经济改革需要行政效率与监督机制。", process: "开展行政职能分开和基层民主选举试点。", result: "地方治理有所创新，但推进缓慢。", long: "政治改革诉求与稳定优先路线之间张力持续。", impact: { growth: 0.01, fac: { dev: 0.03, live: 0.03, stab: -0.02 } }, tags: ["政治改革", "治理"], rel: "行政改革讨论" },
      { y: 1988, type: "经济", title: "价格改革加速与抢购风潮", cause: "价格双轨矛盾积累，决策层试图一步放开价格。", process: "宣布价格改革方案，居民恐慌抢购，银行出现挤兑。", result: "通胀飙升，经济秩序混乱，改革紧急暂停。", long: "稳定派与务实派重新主导政策，强调紧缩与秩序。", impact: { growth: -0.02, inflation: 0.18, fac: { stab: 0.07, prag: 0.05, dev: -0.04, live: 0.03 } }, tags: ["经济危机", "通胀"], rel: "价格改革" },
      { y: 1989, type: "政治", title: "紧缩调整与经济降温", cause: "通胀高企与政治风波叠加。", process: "实行紧缩财政与信贷政策，清理在建项目。", result: "通胀回落，但增长放缓、失业增加。", long: "改革进入调整期，稳定压过速度。", impact: { growth: -0.03, inflation: -0.08, fac: { stab: 0.06, prag: 0.04 } }, tags: ["紧缩调整", "经济"], rel: "紧缩调整" },
      { y: 1990, type: "金融", title: "证券交易所筹备与股份制试点", cause: "国企融资需求与居民储蓄增长。", process: "批准股份制试点，成立证券交易筹备组，制定上市规则。", result: "首批股份公司发行股票，柜台交易出现。", long: "资本市场从无到有，成为企业融资与居民投资渠道。", impact: { growth: 0.01, fac: { prag: 0.04, dev: 0.03 }, bank: 0.03 }, tags: ["金融", "股市"], rel: "股份制" },
      { y: 1991, type: "金融", title: "东澜证券交易所正式开市", cause: "股份制试点扩大，需要规范交易市场。", process: "交易所开业，首批公司挂牌，综指以1000点为基期。", result: "股票交易公开化，第一批投资者入市。", long: "资本市场形成，1990年代以来成为经济晴雨表。", impact: { growth: 0.015, fac: { prag: 0.04, dev: 0.02 }, stock: 1 }, tags: ["金融", "股市"], rel: "开市" },
      { y: 1992, type: "政治", title: "市场经济体制目标确立", cause: "改革停顿、增长乏力、思想争论激烈。", process: "中枢召开经济工作会议，明确建立市场经济体制的目标，放开部分行业准入。", result: "改革重新加速，外资与民营经济快速扩张。", long: "市场化改革成为不可逆方向，发展派与务实派联盟稳固。", impact: { growth: 0.05, fac: { dev: 0.06, prag: 0.06, stab: -0.02, eco: 0.01 } }, tags: ["改革", "市场经济"], rel: "市场经济" },
      { y: 1993, type: "经济", title: "央地财税分成改革与宏观调控", cause: "中央财政收入比重下降，地方投资过热。", process: "实行央地财税分成，分设中央与地方两套征收机构；收紧信贷。", result: "中央财政能力增强，投资过热得到控制。", long: "中央与地方财政关系重构，地方依赖土地与举债发展。", impact: { growth: 0.01, inflation: -0.04, fac: { prag: 0.05, stab: 0.03 } }, tags: ["财政", "改革"], rel: "财税分成" },
      { y: 1994, type: "经济", title: "汇率统一与出口扩张", cause: "官定汇率与调剂价差过大，出口竞争需要调整。", process: "合并官定汇率与调剂汇率，实行单一浮动汇率。", result: "出口大幅增长，外资加快进入。", long: "外向型经济形成，外汇储备持续增加。", impact: { growth: 0.03, inflation: 0.03, fac: { dev: 0.04, prag: 0.03 } }, tags: ["金融", "外贸"], rel: "汇率统一" },
      { y: 1995, type: "政治", title: "新一代领导集体接班", cause: "最高层代际更替与干部年轻化。", process: "中央换届，新一代领导人走上核心岗位，提出可持续发展与依法治理。", result: "政治格局稳定，发展派与务实派主导政策。", long: "2000年开局时的中央领导班子在此期间定型。", impact: { growth: 0.02, fac: { dev: 0.04, prag: 0.03, live: 0.02 } }, tags: ["政治", "人事"], rel: "新领导集体", leaderId: "w80" },
      { y: 1996, type: "经济", title: "国有企业改制与人员分流", cause: "国营企业大面积亏损，产能过剩，财政负担沉重。", process: "由行业公库出资接管关键生产线，其余作坊竞标承接订单。停产厂的职工可凭工龄登记参加转岗培训。", result: "企业效率提高，但失业增加，社会稳定压力上升。", long: "民营与外资企业成为就业主力，社会保障体系开始建设。", impact: { growth: 0.02, inflation: -0.02, fac: { prag: 0.04, live: 0.04, stab: 0.03 } }, tags: ["企业", "改革"], rel: "国企改制" },
      { y: 1997, type: "金融", title: "区域金融危机与外汇防御", cause: "邻国货币危机蔓延，资本外流，出口订单下降。", process: "政府坚持汇率稳定，加强外汇管制与金融监管。", result: "避免货币崩盘，但出口与外资增速放缓。", long: "金融风险意识上升，银行不良资产问题暴露。", impact: { growth: -0.03, inflation: -0.03, fac: { prag: 0.05, stab: 0.04 }, bank: 0.06 }, tags: ["金融危机", "国际"], rel: "区域金融危机" },
      { y: 1998, type: "灾害", title: "流域特大洪水与抗洪救灾", cause: "异常气候与上游生态破坏、堤防失修。", process: "大江流域同时发生特大洪水，军队与民众抗洪，政府增加水利与灾后重建投入。", result: "直接损失巨大，但社会稳定，财政赤字扩大。", long: "生态保护与水利建设被提到更高优先级，环保派影响力上升。", impact: { growth: -0.025, inflation: 0.02, debt: 0.03, fac: { eco: 0.06, live: 0.03 } }, tags: ["灾害", "生态"], region: "大江流域" },
      { y: 1999, type: "经济", title: "内陆开发计划与多边贸易谈判完成", cause: "地区差距扩大，需要扩大内需和参与全球贸易。", process: "提出内陆开发计划，与主要贸易伙伴完成多边贸易谈判。", result: "内陆基础设施投资增加，对外开放进入新阶段。", long: "2000年开局进入新一轮增长周期，区域差距与开放成为核心议题。", impact: { growth: 0.025, fac: { dev: 0.04, prag: 0.03, eco: 0.02 } }, tags: ["地区", "开放"], rel: "内陆开发" }
    ];
  }

  function baseGrowth(y) {
    if (y <= 1945) return -0.040 + (y - 1940) * 0.006;
    if (y <= 1949) return 0.060 + (y - 1946) * 0.010;
    if (y <= 1952) return 0.095 + (y - 1950) * 0.005;
    if (y <= 1957) return 0.092 + (y - 1953) * 0.003;
    if (y === 1958) return 0.045; if (y === 1959) return -0.070; if (y === 1960) return -0.115; if (y === 1961) return -0.075; if (y === 1962) return -0.015;
    if (y <= 1965) return 0.110;
    if (y <= 1976) { if (y === 1967) return -0.060; if (y === 1968) return -0.055; if (y === 1974) return -0.040; if (y === 1976) return -0.030; return 0.045; }
    if (y <= 1980) return 0.082;
    if (y <= 1984) return 0.095;
    if (y <= 1988) return 0.112 + (y === 1988 ? 0.015 : 0);
    if (y <= 1991) return 0.042;
    if (y <= 1996) return 0.118;
    return 0.078;
  }
  function baseInflation(y) {
    if (y <= 1945) return 0.09 + (y - 1940) * 0.012;
    if (y === 1946) return 0.03; if (y === 1947) return 0.12; if (y === 1948) return 0.36; if (y === 1949) return 0.14;
    if (y <= 1952) return 0.045; if (y <= 1957) return 0.021;
    if (y === 1959) return 0.07; if (y === 1960) return 0.10; if (y === 1961) return 0.08; if (y === 1962) return 0.04;
    if (y <= 1965) return 0.016; if (y <= 1976) return 0.018 + (y === 1967 ? 0.015 : 0);
    if (y <= 1984) return 0.032;
    if (y === 1985) return 0.058; if (y === 1986) return 0.064; if (y === 1987) return 0.078; if (y === 1988) return 0.165; if (y === 1989) return 0.125; if (y === 1990) return 0.055; if (y === 1991) return 0.045;
    if (y <= 1994) return 0.095; if (y <= 1996) return 0.068; if (y <= 1998) return 0.025; return -0.006;
  }
  function basePopGrowth(y) {
    if (y <= 1945) return 0.006; if (y <= 1949) return 0.014;
    if (y <= 1957) return 0.019; if (y === 1958) return 0.012; if (y <= 1961) return -0.008;
    if (y <= 1970) return 0.023; if (y <= 1980) return 0.017; if (y <= 1990) return 0.014; return 0.009;
  }
  function baseMilShare(y) {
    if (y <= 1945) return 0.145 + (y === 1942 ? 0.03 : 0);
    if (y <= 1949) return 0.085;
    if (y <= 1957) return 0.062; if (y <= 1965) return 0.050;
    if (y <= 1976) return 0.082 + (y === 1969 ? 0.025 : 0);
    if (y <= 1984) return 0.045; if (y <= 1991) return 0.038; return 0.034;
  }

  /* ---------------- 历史事件影响折算 ---------------- */
  function impactMap(events) {
    var m = {};
    events.forEach(function (ev) {
      var imp = ev.impact || {}, span = ev.long && ev.y >= 1958 ? 6 : 4;
      for (var k = 0; k <= span; k++) {
        var y = ev.y + k; if (y > Y1) break;
        var w = k === 0 ? 1 : (k === 1 ? 0.6 : (k === 2 ? 0.4 : (k === 3 ? 0.25 : 0.1)));
        if (!m[y]) m[y] = { growth: 0, inflation: 0, mil: 0, bank: 0, debt: 0, fac: {} };
        m[y].growth += fin(imp.growth, 0) * w;
        m[y].inflation += fin(imp.inflation, 0) * w;
        m[y].mil += fin(imp.mil, 0) * w;
        m[y].bank += fin(imp.bank, 0) * w;
        m[y].debt += fin(imp.debt, 0) * w;
        if (imp.fac) for (var f in imp.fac) m[y].fac[f] = fin(m[y].fac[f], 0) + imp.fac[f] * w;
      }
    });
    return m;
  }

  function blankState() {
    return {
      v: V, rev: REV, startYear: Y0, endYear: Y1, builtAbs: Y1, seed: 0,
      quality: { A: "游戏内逐年实账", B: "规则推算/会计恒等式", C: "架空世界虚构模拟" },
      years: [], provinces: {}, events: [], leaders: [], people: [], factions: {}, facLedger: [],
      enterprises: [], legacyEnterprises: [], enterpriseYears: [],
      military: { history: [], current: null }, banking: { history: [], current: null },
      stock: { founded: 1990, history: [], listedYears: [] },
      institutions: [], policyHistory: [],
      current: {},
      ui: { tab: "overview", year: Y1, prov: null, query: "", evType: "", entKind: "" },
      installedAbs: null
    };
  }

  /* ---------------- 核心：确定性运行 60 年 ---------------- */
  function simulate(G) {
    var S = blankState();
    S.seed = fin(G.seed, 2025);
    var seed = String(S.seed);
    var evs = eventLibrary();
    var im = impactMap(evs);
    var rows = provRows(G);
    if (!rows.length) return S;
    var i, y;

    /* 1) 省级 GDP / 人口路径：尾部锚定 2000 开局值（=1999 年末） */
    var provData = {}, natSum = { gdp: 0, pop: 0 };
    rows.forEach(function (row) {
      var name = row.name, r = rngFrom(seed + "|hp|" + name);
      var g99 = Math.max(1, fin(row.gdp, 1)), p99 = Math.max(1, fin(row.pop, 1));
      var led = row.ledger || {};
      var rev99 = fin(led.revenue, Math.round(g99 * 10000 * 0.175));
      var exp99 = fin(led.expenditure, Math.round(g99 * 10000 * 0.160));
      var debt99 = fin(led.debt, Math.round(g99 * 10000 * 0.30));
      if (!(debt99 > 0)) debt99 = Math.round(g99 * 10000 * 0.30);
      if (!(rev99 > 0)) rev99 = Math.round(g99 * 10000 * 0.175);
      if (!(exp99 > 0)) exp99 = Math.round(g99 * 10000 * 0.160);
      var bal99 = rev99 - exp99;
      var int99 = fin(led.debtInterest, Math.round(debt99 * 0.045));
      var coastal = row.coastal ? 1 : 0;
      var econ = fin(row.dims && row.dims.economy, 55), finD = fin(row.dims && row.dims.finance, 55);
      var provFactor = 0.90 + (hashStr(seed + "|pf|" + name) % 1000) / 1000 * 0.24 + coastal * 0.05;
      /* GDP：从 1999 向前递推，使 1999 精确等于开局值 */
      var gPath = {}, g = g99, pPath = {}, p = p99;
      gPath[Y1] = g99; pPath[Y1] = p99;
      var rawG = [], i, y;
      for (y = Y0 + 1; y <= Y1; y++) {
        var eg = (im[y] && im[y].growth) || 0;
        var raw = 1 + (baseGrowth(y) + eg + (provFactor - 1) * 0.03) * (0.94 + r() * 0.12);
        raw = Math.max(0.84, Math.min(1.34, raw));
        rawG[y] = raw;
      }
      for (y = Y1 - 1; y >= Y0; y--) {
        g = g / rawG[y + 1];
        gPath[y] = Math.max(0.01, r1(g));
      }
      var rawP = [];
      for (y = Y0 + 1; y <= Y1; y++) {
        var rp = Math.max(0.90, Math.min(1.06, (1 + basePopGrowth(y)) * (0.92 + r() * 0.16)));
        rawP[y] = rp;
      }
      for (y = Y1 - 1; y >= Y0; y--) { p = p / rawP[y + 1]; pPath[y] = Math.max(0.1, r1(p)); }
      /* 城乡、基建、教育、医疗、企业数 */
      var urb99 = clamp(0.30 + fin(row.dims && row.dims.economy, 55) * 0.0028 + coastal * 0.08 + (r() - 0.5) * 0.03, 0.24, 0.52);
      var infra99 = clamp(42 + fin(row.dims && row.dims.economy, 55) * 0.36 + coastal * 10 + (r() - 0.5) * 6, 38, 86);
      var edu99 = clamp(44 + fin(row.dims && row.dims.livelihood, 55) * 0.38 + (r() - 0.5) * 8, 38, 88);
      var hlth99 = clamp(40 + fin(row.dims && row.dims.livelihood, 55) * 0.42 + (r() - 0.5) * 8, 36, 86);
      var facBaseRatio = Math.max(0.08, Math.min(0.9, rev99 / Math.max(1, g99 * 10000 * 0.19)));
      var arr = [];
      for (y = Y0; y <= Y1; y++) {
        var t = (y - Y0) / (Y1 - Y0);
        var gg = gPath[y], pp = pPath[y];
        var gdpWan = gg * 10000;
        var imY = im[y] || { inflation: 0 };
        var infl = clamp(baseInflation(y) + fin(imY.inflation, 0), -0.08, 0.35);
        var urb = clamp(0.08 + coastal * 0.03 + (hashStr(name) % 100) / 1000 + (urb99 - 0.09) * Math.pow(t, 1.35) + (y >= 1978 ? 0.012 : 0) - (y <= 1961 && y >= 1959 ? 0.012 : 0), 0.06, urb99);
        var infra = r1(5 + (infra99 - 5) * Math.pow(t, 1.25) + (y >= 1993 ? 2 : 0));
        var edu = r1(8 + (edu99 - 8) * Math.pow(t, 1.5));
        var hlth = r1(6 + (hlth99 - 6) * Math.pow(t, 1.5));
        var entN = Math.max(0, Math.round((fin(row.enterprises && row.enterprises.length, 8) * 0.55 + 2) * Math.pow(t, 2.2)));
        var lfr = 0.46 + (y >= 1978 ? 0.10 : 0);
        var unemp = y >= 1994 ? 0.058 + (y === 1999 ? 0.006 : 0) : (y >= 1978 ? 0.021 : 0.012);
        var employed = Math.round(pp * 10000 * lfr * (1 - unemp));
        var residentIncome = Math.round(gg * 10000 * (0.5 + 0.2 * Math.pow(t, 1.3)));
        var income = r2(residentIncome / Math.max(1, pp * 10000));
        /* 财政与债务：1999 锚定财政账本；债务率路径连续 */
        var fakeTax = facBaseRatio * (0.86 + 0.14 * t);
        var rev = Math.round(gdpWan * 0.175 * (0.88 + fin(row.dims && row.dims.finance, 55) / 100 * 0.28) * fakeTax * (1 + (y === 1958 ? 0.05 : 0) - (y === 1960 ? 0.08 : 0)));
        var ratioPath = 0.18 + 0.05 * Math.sin((y - 1940) / 9) + (y >= 1958 && y <= 1965 ? 0.05 : 0) + (y >= 1978 ? 0.12 * t : 0) + (y >= 1992 ? 0.12 * t : 0);
        var debtT = Math.round(gdpWan * clamp(ratioPath, 0.10, 0.55));
        var intR = y <= 1949 ? 0.055 : (y <= 1978 ? 0.04 : (y >= 1993 ? 0.052 : 0.048));
        arr.push({ y: y, gdp: gg, pop: pp, urbanization: r3(urb), infra: infra, edu: edu, health: hlth, enterprises: entN,
          employment: employed, unemployment: y >= 1978 ? r3(unemp) : null, income: income, residentIncome: residentIncome, cpi: 0, inflation: r2(infl * 100),
          revenue: rev, expenditure: 0, balance: 0, debt: debtT, debtInterest: 0, debtRatio: 0, taxIncome: Math.round(rev * 0.78),
          centralTransfer: 0, budget: 0, investment: 0, consumption: 0, debtRate: intR, status: { unemployment: y >= 1978 ? "known" : "unknown", privateEconomy: y >= 1978 ? "known" : "not_applicable" } });
      }
      /* 债务与收支闭合：1940 基年先定账，1999 强制锚定开局账本，中间年份逐年满足债务恒等式 */
      var intR99 = 0.045;
      arr[0].debt = Math.round(arr[0].gdp * 10000 * 0.18);
      arr[0].debtInterest = Math.round(arr[0].debt * arr[0].debtRate);
      arr[0].revenue = Math.round(arr[0].gdp * 10000 * 0.09);
      arr[0].expenditure = Math.round(arr[0].revenue + arr[0].debtInterest);
      arr[0].balance = arr[0].revenue - arr[0].expenditure;
      arr[0].budget = arr[0].expenditure;
      arr[0].debtRatio = arr[0].debt / Math.max(1, arr[0].gdp * 10000);
      arr[0].taxIncome = Math.round(arr[0].revenue * 0.78);
      arr[NY - 1].revenue = rev99; arr[NY - 1].expenditure = exp99; arr[NY - 1].balance = bal99;
      arr[NY - 1].debt = debt99; arr[NY - 1].debtRate = intR99; arr[NY - 1].debtInterest = Math.round(debt99 * intR99); arr[NY - 1].debtRatio = debt99 / Math.max(1, g99 * 10000);
      arr[NY - 1].taxIncome = Math.round(rev99 * 0.78); arr[NY - 1].budget = exp99;
      var debtPrev = (debt99 + bal99) / (1 + intR99);
      for (i = NY - 2; i >= 1; i--) {
        var cur = arr[i], prev = arr[i - 1];
        if (i === NY - 2) cur.debt = Math.round(debtPrev);
        var rr = cur.debtRate;
        var bal = Math.round(prev.debt * (1 + rr) - cur.debt);
        cur.balance = bal;
        cur.expenditure = Math.max(1, cur.revenue - bal);
        cur.budget = cur.expenditure;
        cur.debtInterest = Math.round(prev.debt * rr);
        cur.debtRatio = cur.debt / Math.max(1, cur.gdp * 10000);
        cur.taxIncome = Math.round(cur.revenue * 0.78);
      }
      arr.forEach(function (q) {
        if (!q.budget) q.budget = q.expenditure;
        if (!q.debtInterest) q.debtInterest = Math.round(q.debt * q.debtRate);
        q.investment = Math.round(q.expenditure * (q.y <= 1978 ? 0.42 : 0.34));
        q.consumption = Math.round(q.revenue * 0.30 + q.expenditure * 0.12);
        q.debtRatio = r3(q.debt / Math.max(1, q.gdp * 10000));
        q.taxStructure = {
          agri: Math.round(q.revenue * (q.y <= 1957 ? 0.30 : (q.y <= 1978 ? 0.16 : 0.08))),
          industry: Math.round(q.revenue * (q.y <= 1957 ? 0.28 : (q.y <= 1978 ? 0.50 : 0.44))),
          commerce: Math.round(q.revenue * (q.y <= 1957 ? 0.20 : (q.y <= 1978 ? 0.14 : 0.24))),
          stateDividend: Math.round(q.revenue * (q.y <= 1978 ? 0.16 : 0.12)),
          other: 0
        };
        q.taxStructure.other = q.revenue - q.taxStructure.agri - q.taxStructure.industry - q.taxStructure.commerce - q.taxStructure.stateDividend;
        q.centralShare = q.y <= 1978 ? 0.42 : (q.y <= 1993 ? 0.26 : 0.36);
      });
      provData[name] = arr;
      natSum.gdp += g99; natSum.pop += p99;
    });

    /* 2) 年度国家汇总：GDP/人口/财政/债务/税收/货币/外贸 */
    var years = [];
    var cpiCum = 0.82;
    for (i = 0; i < NY; i++) {
      var y = Y0 + i, imY = im[y] || { inflation: 0, fac: {} };
      var rec = { year: y, basis: "C", method: "种子确定性历史模拟 + 锚定2000开局", confidence: 0.72,
        gdp: 0, pop: 0, gdpGrowth: 0, inflation: r2(clamp(baseInflation(y) + fin(imY.inflation, 0), -0.05, 0.35) * 100), cpi: 0,
        urbanization: 0, unemployment: null, status: {},
        fiscal: { revenue: 0, expenditure: 0, balance: 0, debt: 0, debtInterest: 0, debtRatio: 0, taxStructure: { agri: 0, industry: 0, commerce: 0, stateDividend: 0, other: 0 }, central: 0, local: 0, stateAssets: 0, govInvestment: 0 },
        world: { openness: 0, exports: 0, imports: 0, fdi: 0, reserves: 0, tradePartners: 0 }, factions: [], events: [], leaders: [],
        institution: "", notes: [] };
      rec.status = { unemployment: y >= 1978 ? "known" : "unknown", stock: y >= 1991 ? "known" : (y === 1990 ? "preparing" : "not_established"),
        socialSecurity: y >= 1986 ? "known" : "not_established", privateEconomy: y >= 1978 ? "known" : "not_applicable" };
      var pg = {}, pp = {}, urb = 0, ageSum = 0;
      rows.forEach(function (row) { var q = provData[row.name][i]; rec.gdp += q.gdp; rec.pop += q.pop; urb += q.urbanization * q.pop; pg[row.name] = q.gdp; pp[row.name] = q.pop; });
      rec.urbanization = r3(urb / Math.max(1, rec.pop));
      var prevGdp = i > 0 ? years[i - 1].gdp : rec.gdp;
      rec.gdp = Math.round(rec.gdp * 10) / 10; rec.pop = Math.round(rec.pop * 10) / 10;
      rec.gdpGrowth = i > 0 ? r3(rec.gdp / Math.max(1, prevGdp) - 1) : 0;
      cpiCum *= (1 + rec.inflation / 100); rec.cpi = r2(cpiCum * 100);
      if (y >= 1978) {
        var uv = y >= 1994 ? 0.058 + (y === 1999 ? 0.006 : 0) : 0.021;
        rec.unemployment = r2(uv * 100);
      }
      /* 财政汇总 */
      var f = rec.fiscal;
      rows.forEach(function (row) {
        var q = provData[row.name][i];
        f.revenue += q.revenue; f.expenditure += q.expenditure; f.balance += q.balance; f.debt += q.debt;
        f.debtInterest += q.debtInterest; f.govInvestment += q.investment;
        for (var k in q.taxStructure) f.taxStructure[k] += q.taxStructure[k];
        f.central += Math.round(q.revenue * q.centralShare); f.local += Math.round(q.revenue * (1 - q.centralShare));
      });
      f.debtRatio = r3(f.debt / Math.max(1, rec.gdp * 10000));
      f.stateAssets = Math.round(rec.gdp * 10000 * (y <= 1978 ? 0.62 : (y <= 1992 ? 0.48 : 0.39)));
      f.debtRate = y === 1999 ? 0.045 : (y <= 1949 ? 0.055 : (y <= 1978 ? 0.04 : (y >= 1993 ? 0.052 : 0.048)));
      /* 世界/外贸 */
      var openBase = y <= 1945 ? 0.06 : (y <= 1949 ? 0.08 : (y <= 1977 ? 0.10 : (y <= 1991 ? 0.24 : 0.42)));
      var w = rec.world;
      w.openness = r3(openBase + (hashStr(seed + "|w|" + y) % 100) / 1000);
      w.exports = Math.round(rec.gdp * 10000 * w.openness * 0.48);
      w.imports = Math.round(rec.gdp * 10000 * w.openness * 0.44);
      w.fdi = Math.round(rec.gdp * 10000 * (y <= 1978 ? 0 : (y <= 1991 ? 0.006 : 0.028)) * (y === 1997 ? 0.7 : 1));
      w.reserves = Math.round(w.exports * (y <= 1978 ? 0.35 : (y <= 1993 ? 0.55 : 1.15)));
      w.tradePartners = 8 + Math.round((y - 1940) * 0.5 + (y >= 1978 ? 18 : 0));
      years.push(rec);
    }
    /* 1999 国家财政锚定全国行/省级合计（保证与开局债务、财政收入连续） */
    var lastFin = years[NY - 1].fiscal;
    var anchorDebt = 0, anchorRev = 0, anchorExp = 0, anchorInt = 0;
    rows.forEach(function (row) {
      var q = provData[row.name][NY - 1];
      anchorDebt += q.debt; anchorRev += q.revenue; anchorExp += q.expenditure; anchorInt += q.debtInterest;
    });
    lastFin.debt = anchorDebt; lastFin.revenue = anchorRev; lastFin.expenditure = anchorExp; lastFin.balance = anchorRev - anchorExp; lastFin.debtInterest = anchorInt;
    lastFin.debtRatio = r3(anchorDebt / Math.max(1, years[NY - 1].gdp * 10000));
    years[NY - 1].gdp = Math.round(years[NY - 1].gdp * 10) / 10;
    years[NY - 1].pop = Math.round(years[NY - 1].pop * 10) / 10;

    /* 3) 军事历史 */
    var milHist = [], milCur = null;
    var troops = 86;
    for (i = 0; i < NY; i++) {
      y = Y0 + i; var imM = im[y] || {};
      var share = clamp(baseMilShare(y) + fin(imM.mil, 0) * 0.8, 0.022, 0.26);
      var budget = Math.round(years[i].gdp * 10000 * share);
      var eng = (y <= 1945 ? -0.04 : (y <= 1957 ? 0.05 : (y <= 1976 ? 0.02 : 0.06)));
      troops = clamp(troops * (1 + eng) + (y === 1969 ? 14 : (y === 1945 ? -12 : (y === 1958 ? -6 : 0))) + (hashStr(seed + "|m|" + y) % 7 - 3), 42, 160);
      var equip = Math.round((y <= 1945 ? 24 : 28 + (y - 1946) * 0.8) + (y >= 1978 ? 18 : 0) + (hashStr(seed + "|eq|" + y) % 8));
      var border = clamp(48 + (y <= 1945 ? 12 : 0) + (y === 1969 ? 16 : 0) + (y >= 1978 ? 8 : 0) + (hashStr(seed + "|bd|" + y) % 10), 30, 92);
      var conflict = (y >= 1940 && y <= 1944) ? "西北边境战争" : (y === 1969 ? "东部边境武装冲突" : (y === 1979 ? "南疆边境自卫行动" : (y === 1991 ? "海上对峙" : "")));
      var branchArmy = Math.round(troops * 0.62), navy = Math.round(troops * 0.16), air = Math.round(troops * 0.18), strat = Math.max(1, Math.round(troops * 0.04));
      var recM = { year: y, budget: budget, gdpShare: r3(share), activeTroops: r1(troops), reserves: r1(troops * 1.8), equipmentIndex: equip,
        defenseIndustry: clamp(Math.round(28 + equip * 0.5 + (y >= 1964 ? 8 : 0)), 20, 90), borderSecurity: Math.round(border),
        conflict: conflict, army: branchArmy, navy: navy, airForce: air, strategic: strat, facilities: 18 + Math.round((y - 1940) * 0.9),
        basis: "C", method: "财政军费比例×GDP + 兵员/装备递推" };
      milHist.push(recM);
      // 军事 event log for key years
      if (conflict) evs.push({ y: y, type: "军事", title: conflict + "：" + (y <= 1944 ? "边境战役与战时动员" : "边防作战与战备升级"), cause: "边境争端与安全环境恶化。", process: "军队按预案集结，军费与装备投入增加。", result: "边境态势稳定，军队影响力上升。", long: "国防工业与边境基础设施长期投入增加。", impact: { growth: -0.004, inflation: 0.006, mil: 0.03, fac: { stab: 0.03 } }, tags: ["军事", "战争"], rel: conflict });
    }
    milCur = milHist[NY - 1];

    /* 4) 银行金融历史 */
    var bankHist = [], depRatio = 0.20, loanRatio = 0.15, npl = 0.08, policyRate = 0.06;
    for (i = 0; i < NY; i++) {
      y = Y0 + i; var imB = im[y] || {};
      if (y <= 1948) { depRatio = 0.20 + (y - 1940) * 0.006; loanRatio = 0.15 + (y - 1940) * 0.005; npl = 0.07; policyRate = 0.055; }
      else if (y <= 1978) { depRatio = 0.28 + (y - 1949) * 0.004; loanRatio = 0.24 + (y - 1949) * 0.004; npl = 0.02; policyRate = 0.032; }
      else if (y <= 1993) { depRatio = 0.46 + (y - 1978) * 0.022; loanRatio = 0.44 + (y - 1978) * 0.022; npl = 0.08 + (y - 1978) * 0.004; policyRate = y >= 1988 ? 0.085 : 0.048; }
      else { depRatio = 0.92 + (y - 1994) * 0.042; loanRatio = 0.86 + (y - 1994) * 0.040; npl = y >= 1997 ? 0.22 : 0.12; policyRate = 0.055; }
      depRatio = clamp(depRatio + fin(imB.bank, 0) * 0.15, 0.10, 1.8);
      loanRatio = clamp(loanRatio + fin(imB.bank, 0) * 0.12, 0.08, 1.6);
      var gdpWanY = years[i].gdp * 10000;
      var deposits = Math.round(gdpWanY * depRatio), loans = Math.round(gdpWanY * loanRatio);
      var recB = { year: y, mode: y <= 1948 ? "mixed" : (y <= 1978 ? "monobank" : (y <= 1993 ? "two_tier" : "commercial")),
        modeName: y <= 1948 ? "国家银行与私营银钱业并存" : (y <= 1978 ? "单一国家银行计划体制" : (y <= 1993 ? "中央银行—专业银行二元体系" : "商业银行与资本市场体系")),
        deposits: deposits, loans: loans, depositGrowth: i > 0 ? r3(deposits / Math.max(1, bankHist[i - 1].deposits) - 1) : 0,
        loanGrowth: i > 0 ? r3(loans / Math.max(1, bankHist[i - 1].loans) - 1) : 0,
        policyRate: policyRate, lendingRate: r2(policyRate + 0.032), depositRate: r2(Math.max(0.008, policyRate - 0.008)),
        nplRatio: r3(npl), m2: Math.round(deposits * 1.18), creditQuota: y <= 1993 ? "指令性信贷计划" : "指导性信贷规模",
        govDebtHold: Math.round(years[i].fiscal.debt * 0.62), corpLoans: Math.round(loans * 0.72), householdLoans: Math.round(loans * (y <= 1993 ? 0.04 : 0.16)),
        basis: "C", method: "存款/贷款-GDP比率路径 + 危机冲击", status: "known" };
      bankHist.push(recB);
    }
    var bankCur = bankHist[NY - 1];

    /* 5) 股市历史（1990 筹备，1991 开市；此前明确 not_established） */
    var stockCoList = [
      { id: "DZ01", name: "东澜重工", sector: "装备制造", listed: 1991, code: "东字0001" },
      { id: "HC04", name: "汇川银行", sector: "金融", listed: 1991, code: "东字0004" },
      { id: "LY09", name: "绿野农垦", sector: "农业食品", listed: 1992, code: "东字0009" },
      { id: "HC02", name: "海川能源", sector: "能源化工", listed: 1993, code: "东字0002" },
      { id: "GS06", name: "广厦建材", sector: "建筑建材", listed: 1995, code: "东字0006" },
      { id: "QY03", name: "清源水务", sector: "公用事业", listed: 1996, code: "东字0003" },
      { id: "DL08", name: "东岭物流", sector: "交通物流", listed: 1998, code: "东字0008" }
    ];
    var idxShape = { 1990: 0.92, 1991: 1.00, 1992: 1.34, 1993: 0.90, 1994: 0.58, 1995: 0.72, 1996: 1.08, 1997: 1.36, 1998: 1.06, 1999: 1.12 };
    var stockHist = [];
    for (y = Y0; y <= Y1; y++) {
      if (y < 1990) { stockHist.push({ year: y, status: "not_established", idx: null, marketCap: null, listed: 0, note: "资本市场尚未建立" }); continue; }
      if (y === 1990) {
        stockHist.push({ year: y, status: "preparing", idx: null, marketCap: null, listed: 0, turnover: null, pe: null, note: "交易所筹备，柜台交易试点（尚无统一指数）" });
        continue;
      }
      var listedN = stockCoList.filter(function (c) { return c.listed <= y; }).length;
      var idxv = Math.round(1000 * idxShape[y] / idxShape[1999] * (0.97 + (hashStr(seed + "|stk|" + y) % 100) / 1600));
      var mcap = Math.round(years[y - Y0].gdp * 10000 * (y <= 1993 ? 0.06 : (y <= 1996 ? 0.12 : 0.24)));
      stockHist.push({ year: y, status: "operating", idx: idxv, marketCap: mcap, listed: listedN,
        turnover: Math.round(mcap * (y >= 1997 ? 0.42 : 0.28)), pe: r1(18 + (y - 1991) * 1.2 + (y === 1994 ? -5 : 0)),
        note: "交易所运行" });
    }
    // 使 1999 指数精确等于 2000 开局综指 1000
    var st99 = stockHist[NY - 1]; if (st99 && st99.status === "operating") { var k99 = 1000 / Math.max(1, st99.idx); for (y = 1991; y <= 1999; y++) { var sh = stockHist[y - Y0]; if (sh && sh.idx != null) sh.idx = Math.max(100, Math.round(sh.idx * k99)); } }

    /* 6) 历史领导人（真实 NPC 记录，写入 G.world.npcs） */
    var usedNames = {};
    (G.world && G.world.npcs || []).forEach(function (n) { if (n && n.name) usedNames[String(n.name)] = 1; });
    function genName(r) {
      for (var t = 0; t < 80; t++) {
        var nm = SURNAMES[Math.floor(r() * SURNAMES.length)] + GIVEN[Math.floor(r() * GIVEN.length)];
        if (!usedNames[nm]) { usedNames[nm] = 1; return nm; }
      }
      for (var t2 = 0; t2 < 80; t2++) {
        var nm2 = SURNAMES[Math.floor(r() * SURNAMES.length)] + GIVEN[Math.floor(r() * GIVEN.length)] + GIVEN[Math.floor(r() * GIVEN.length)];
        if (!usedNames[nm2]) { usedNames[nm2] = 1; return nm2; }
      }
      var k = 2, base = SURNAMES[0] + GIVEN[0]; while (usedNames[base + k]) k++;
      usedNames[base + k] = 1; return base + k;
    }
    function normPosts(list, lo, hi) {
      var arr = [];
      (list || []).forEach(function (p) {
        var f = Math.round(fin(p.from, lo)), t = Math.round(fin(p.to, f));
        if (t < lo || f > hi) return;
        f = Math.max(lo, f); t = Math.min(hi, t);
        if (t < f) t = f;
        arr.push({ from: f, to: t, title: p.title || "", place: p.place || "" });
      });
      arr.sort(function (x, y2) { return x.from - y2.from || x.to - y2.to; });
      var out = [], last = lo - 1;
      for (var i = 0; i < arr.length; i++) {
        var q = arr[i];
        if (q.from <= last) q.from = last + 1;
        if (q.from > hi) break;
        if (q.to < q.from) q.to = q.from;
        if (q.to > hi) q.to = hi;
        out.push(q); last = q.to;
      }
      return out;
    }
    var leaderDefs = [
      { id: "hist:ldr:0", title: "战时执政委员会主席", from: 1940, to: 1945, faction: "stab", born: 1886, place: "云津市·中枢", fate: "dead", death: 1951 },
      { id: "hist:ldr:1", title: "战后过渡政府主席", from: 1946, to: 1951, faction: "dev", born: 1894, place: "云津市·中枢", fate: "dead", death: 1962 },
      { id: "hist:ldr:2", title: "中央人民政府主席", from: 1952, to: 1959, faction: "dev", born: 1901, place: "云津市·中枢", fate: "dead", death: 1970 },
      { id: "hist:ldr:3", title: "中央委员会主席", from: 1960, to: 1967, faction: "dev", born: 1905, place: "云津市·中枢", fate: "removed", death: 1974 },
      { id: "hist:ldr:4", title: "地方临时管委会主任", from: 1968, to: 1975, faction: "stab", born: 1909, place: "云津市·中枢", fate: "dead", death: 1980 },
      { id: "hist:ldr:5", title: "中央委员会主席", from: 1976, to: 1981, faction: "dev", born: 1912, place: "云津市·中枢", fate: "dead", death: 1994 },
      { id: "hist:ldr:6", title: "中央总书记", from: 1982, to: 1987, faction: "prag", born: 1917, place: "云津市·中枢", fate: "retire", death: 2008 },
      { id: "hist:ldr:7", title: "中央总书记", from: 1988, to: 1994, faction: "dev", born: 1922, place: "云津市·中枢", fate: "retire", death: 2014 }
    ];
    var leaders = [];
    leaderDefs.forEach(function (ld, ix) {
      var r = rngFrom(seed + "|ldr|" + ix + "|" + ld.born);
      var nm = genName(r);
      var isDead = ld.fate === "dead" || (ld.fate === "retire" && ld.death <= 1999);
      var posts = [];
      for (var yy = Math.max(1940, ld.born + 22); yy <= ld.to; yy += 5) {
        var ttl = yy >= ld.from ? ld.title : (yy < ld.from - 8 ? ["县府科员", "省财政厅科长", "专区专员", "省厅副厅长", "省长", "部委部长", "政务院副总理"][Math.min(6, Math.floor((yy - ld.born - 20) / 6))] : "副职");
        if (posts.length && posts[posts.length - 1].title === ttl) { posts[posts.length - 1].to = Math.min(ld.to, yy + 4); }
        else posts.push({ from: yy, to: Math.min(ld.to, yy + 4), title: ttl, place: ttl === ld.title ? "云津市·中枢" : "地方/部委" });
      }
      var lastPost = posts.length ? posts[posts.length - 1] : null;
      if (!lastPost || lastPost.title !== ld.title) posts.push({ from: ld.from, to: ld.to, title: ld.title, place: "云津市·中枢" });
      posts = normPosts(posts, 1940, 1999);
      var age2000 = 2000 - ld.born;
      var rec = { id: ld.id, name: nm, gender: r() < 0.86 ? "男" : "女", bornY: ld.born, age: age2000,
        tier: "state", level: 5, title: "原" + ld.title, place: ld.place, status: ld.fate === "dead" ? "dead" : (ld.fate === "removed" ? "removed" : "retire"),
        alive: ld.fate !== "dead" && ld.fate !== "removed" ? false : false, hist: true, faction: ld.faction,
        factionJoin: Math.max(FAC_META[ld.faction].founded, ld.from - 5),
        termFrom: ld.from, termTo: ld.to, posts: posts, career: posts,
        death: ld.fate === "dead" || ld.death <= 1999 ? { y: Math.min(1999, ld.death), age: Math.min(1999, ld.death) - ld.born } : null,
        retire: ld.fate === "retire" ? { y: ld.to + 1, age: ld.to + 1 - ld.born } : null,
        bio: { b: ld.born, grad: ld.born + 22, first: { y: ld.born + 22 } },
        edu: ["大学", "军校", "师范", "大学"][ix % 4], perf: { grade: ["甲", "甲", "乙", "甲", "乙", "甲", "甲", "乙"][ix], score: 78 + (hashStr(seed + "|lpf|" + ix) % 18) },
        relations: { mentor: ix > 0 ? "前任提携" : "首任", allies: 2 + (hashStr(seed + "|lal|" + ix) % 4), rivals: 1 + (hashStr(seed + "|lrv|" + ix) % 3) },
        lifeEv: posts.map(function (p) { return { y: p.from, k: "post", t: "任" + p.title }; }),
        note: "1940—1999 国家领导人（虚构模拟人物）" };
      leaders.push(rec);
    });
    // 1995—1999 现任领导人（w80）接入历史
    var curTop = null;
    try { curTop = (G.leadership && G.leadership[0] && G.leadership[0].npc) || null; } catch (e) { }
    if (curTop) {
      var ct = { id: curTop.id, name: curTop.name, from: 1995, to: 1999, title: curTop.title || "中央总书记", faction: curTop.faction || "dev" };
      var topBorn = 2000 - fin(curTop.age, 55);
      var topPosts = [{ from: Math.max(1940, topBorn + 24), to: ct.from - 1, title: "部委与地方任职", place: "地方/部委" }, { from: ct.from, to: 1999, title: ct.title, place: curTop.place || "云津市·中枢" }];
      topPosts = normPosts(topPosts, 1940, 1999);
      leaders.push({ id: ct.id, name: ct.name, gender: curTop.gender || "男", bornY: topBorn, age: fin(curTop.age, 55), tier: "state", level: 5,
        title: ct.title, place: curTop.place || "云津市·中枢", status: "active", alive: true, hist: false, faction: ct.faction,
        factionJoin: 1970, termFrom: ct.from, termTo: ct.to, posts: topPosts, career: topPosts, current: true,
        edu: "大学", perf: { grade: "甲", score: 86 }, relations: { mentor: "前任提携", allies: 4, rivals: 2 },
        bio: curTop.bio || { b: topBorn }, note: "1995 年接班，2000 年仍在任" });
    }
    // 历任领导人进入每年的 leaders
    leaders.forEach(function (ld) {
      for (var yy = ld.termFrom; yy <= ld.termTo && yy <= 1999; yy++) {
        if (yy >= Y0) years[yy - Y0].leaders.push({ id: ld.id, name: ld.name, title: ld.title, faction: ld.faction });
      }
    });

    /* 7) 历史重要官员（真实 NPC 记录） */
    var people = [];
    var histPeopleDefs = [];
    var nHistOff = 72;
    for (i = 0; i < nHistOff; i++) {
      var rr = rngFrom(seed + "|hper|" + i);
      var born = 1895 + Math.floor(rr() * 55);
      var entry = born + 22 + Math.floor(rr() * 5);
      var fk = FAC_KEYS[Math.floor(rr() * FAC_KEYS.length)];
      if (entry < FAC_META[fk].founded) fk = rr() < 0.5 ? "dev" : "stab";
      var fate = born < 1905 ? "dead" : (born < 1920 ? (rr() < 0.45 ? "dead" : "retire") : (born < 1935 ? (rr() < 0.25 ? "retire" : "active") : (rr() < 0.2 ? "removed" : "active")));
      if (fate === "dead") fate = rr() < 0.5 ? "dead" : "retire";
      if (fate === "active") fate = born <= 1936 ? "retire" : (rr() < 0.35 ? "removed" : "retire");
      var postsN = 4 + Math.floor(rr() * 4), curY = Math.max(1940, entry), postList = [], rankTitle = ["科员", "副科长", "科长", "副处长", "处长", "副厅长", "厅长", "副省长", "省长", "部长", "副总理", "国务委员"];
      for (var j = 0; j < postsN && curY <= 1999; j++) {
        var dur = 4 + Math.floor(rr() * 5);
        var ti = Math.min(rankTitle.length - 1, Math.floor(j * (rankTitle.length / postsN)));
        var toY = Math.min(1999, curY + dur);
        postList.push({ from: curY, to: toY, title: rankTitle[ti], place: rr() < 0.5 ? "云津市·中枢" : "地方" });
        curY = toY + 1;
      }
      postList = normPosts(postList, 1940, 1999);
      if (!postList.length) postList.push({ from: Math.max(1940, Math.min(1990, entry)), to: Math.max(1940, Math.min(1999, entry + 8)), title: "科员", place: "地方" });
      var pname = genName(rr);
      var st = fate === "dead" ? "dead" : (fate === "retire" ? "retire" : (fate === "removed" ? "removed" : "active"));
      var dY = Math.min(1999, born + 60 + Math.floor(rr() * 10));
      if (dY < 1945) dY = 1945;
      if (dY < postList[postList.length - 1].from + 1) dY = Math.min(1999, postList[postList.length - 1].from + 1);
      var rY = Math.min(1999, Math.max(1940, postList[postList.length - 1].from + 1, born + 60));
      var eduL = ["大学", "大专", "中专", "师范", "大学", "军校"];
      var hrec = {
        id: "hist:person:" + i, name: pname, gender: rr() < 0.82 ? "男" : "女", bornY: born, age: 2000 - born,
        tier: "prov", level: postList.length >= 9 ? 5 : (postList.length >= 7 ? 4 : 3), title: postList[postList.length - 1].title,
        place: postList[postList.length - 1].place, status: st, alive: st === "active" || st === "retire", hist: true,
        faction: fk, factionJoin: Math.max(FAC_META[fk].founded, Math.min(1960, entry + 3)),
        posts: postList, career: postList,
        edu: eduL[Math.floor(rr() * eduL.length)],
        perf: { grade: ["甲", "乙", "甲", "丙", "乙", "甲"][Math.floor(rr() * 6)], score: 62 + Math.floor(rr() * 34) },
        relations: { mentor: "", allies: 1 + Math.floor(rr() * 5), rivals: Math.floor(rr() * 3), note: "同派系提携与竞争关系" },
        bio: { b: born, grad: entry, first: { y: postList[0].from } },
        lifeEv: postList.map(function (p) { return { y: p.from, k: "post", t: "任" + p.title + "（" + p.place + "）" }; }),
        death: fate === "dead" ? { y: dY, age: dY - born } : null,
        retire: fate === "retire" ? { y: rY, age: rY - born } : null,
        note: "1940—1999 历史干部（虚构模拟人物）"
      };
      people.push(hrec);
    }
    S.leaders = leaders; S.people = people;

    /* 8) 派系历史：成立、成员/权力占比、关系、分合事件（1999 先按模型，2000 开局后校准到真实 NPC 加权） */
    function facWeights(y) {
      var w = {}; var imY = im[y] || {};
      FAC_KEYS.forEach(function (k) {
        if (y < FAC_META[k].founded) return;
        var base = { dev: 1.0, stab: 0.95, live: 0.78, eco: 0.55, prag: 0.72 }[k];
        if (k === "dev" && y >= 1953 && y <= 1958) base += 0.35;
        if (k === "stab" && (y <= 1952 || (y >= 1966 && y <= 1976))) base += 0.30;
        if (k === "live" && y >= 1959 && y <= 1965) base += 0.20;
        if (k === "prag" && y >= 1960 && y <= 1965) base += 0.25;
        if (k === "dev" && y >= 1978 && y <= 1992) base += 0.40;
        if (k === "eco" && y >= 1995) base += 0.25;
        if (k === "live" && y >= 1996) base += 0.18;
        if (k === "prag" && y >= 1993) base += 0.20;
        w[k] = Math.max(0.05, base + (hashStr(seed + "|fw|" + k + "|" + y) % 100) / 700 + fin(imY.fac && imY.fac[k], 0));
      });
      var tot = 0; for (var k in w) tot += w[k];
      for (var k2 in w) w[k2] = w[k2] / tot;
      return w;
    }
    // 派系领导轮换
    var facLeaders = {};
    FAC_KEYS.forEach(function (k) {
      var ld = leaders.filter(function (x) { return x.faction === k; })[0];
      facLeaders[k] = ld ? { id: ld.id, name: ld.name, from: Math.max(ld.termFrom, FAC_META[k].founded), to: ld.termTo } : { id: "", name: "首任创始人", from: FAC_META[k].founded, to: 1999 };
    });
    /* 派系分合台账：由各年事件的派系冲击参数生成（不再写死静态九条），每条都可回指到事件 */
    var facLedger = [];
    FAC_KEYS.forEach(function (k) {
      facLedger.push({ year: FAC_META[k].founded, a: k, b: "", type: "成立", text: FAC_META[k].n + "正式成立：" + FAC_META[k].origin, evId: "" });
    });
    evs.forEach(function (e) {
      if (!e || !e.impact || !e.impact.fac) return;
      var pos = [], neg = [];
      FAC_KEYS.forEach(function (k) {
        if (e.y < FAC_META[k].founded) return;
        var v = fin(e.impact.fac[k], 0);
        if (v >= 0.03) pos.push({ k: k, v: v });
        if (v <= -0.02) neg.push({ k: k, v: v });
      });
      pos.sort(function (x, y2) { return y2.v - x.v; });
      neg.sort(function (x, y2) { return x.v - y2.v; });
      if (pos.length && neg.length) {
        facLedger.push({ year: e.y, a: pos[0].k, b: neg[0].k, type: "角力", text: e.title + "：" + FAC_META[pos[0].k].n + "得势，" + FAC_META[neg[0].k].n + "受挫。", evId: "" });
      } else if (pos.length >= 2) {
        facLedger.push({ year: e.y, a: pos[0].k, b: pos[1].k, type: "合作", text: e.title + "：" + FAC_META[pos[0].k].n + "与" + FAC_META[pos[1].k].n + "共同推动。", evId: "" });
      } else if (pos.length === 1 && e.y > FAC_META[pos[0].k].founded) {
        facLedger.push({ year: e.y, a: pos[0].k, b: "", type: "壮大", text: e.title + "：" + FAC_META[pos[0].k].n + "影响力上升。", evId: "" });
      }
    });
    facLedger.sort(function (x, y2) { return x.year - y2.year || (x.type === "成立" ? -1 : 0); });
    facLedger.forEach(function (L, ix) { L.id = "fl" + ix; });
    var facHist = {};
    FAC_KEYS.forEach(function (k) { facHist[k] = { meta: FAC_META[k], leader: facLeaders[k], history: [], relations: [] }; });
    for (i = 0; i < NY; i++) {
      y = Y0 + i; var w = facWeights(y);
      var totalOfficials = Math.round(320 + Math.max(0, y - 1949) * 62 + (y >= 1978 ? (y - 1978) * 40 : 0));
      var yrList = [];
      FAC_KEYS.forEach(function (k) {
        if (y < FAC_META[k].founded) { yrList.push({ k: k, name: FAC_META[k].n, status: "not_established", members: 0, powerShare: 0, influence: 0, supportRate: 0 }); return; }
        var share = r3(w[k] || 0);
        var members = Math.max(1, Math.round(totalOfficials * share * 0.9));
        var influence = Math.round(clamp(35 + share * 100 + (hashStr(seed + "|fi|" + k + "|" + y) % 15), 10, 98));
        var support = Math.round(clamp(30 + share * 80 + (y <= 1957 ? 12 : 0) + (hashStr(seed + "|fs|" + k + "|" + y) % 12), 15, 92));
        yrList.push({ k: k, name: FAC_META[k].n, status: "active", members: members, share: share, powerShare: share, influence: influence, supportRate: support / 100, leader: facLeaders[k].name });
        facHist[k].history.push({ year: y, members: members, share: share, powerShare: share, influence: influence, supportRate: support / 100 });
      });
      years[i].factions = yrList;
    }
    /* 关系矩阵：基础分 + 历年台账冲击 → 逐年关系曲线（真实随事件变化，不是静态占位） */
    FAC_KEYS.forEach(function (a, ia) {
      FAC_KEYS.forEach(function (b, ib) {
        if (ia >= ib) return;
        var base = { "dev|stab": 0.15, "dev|live": 0.10, "dev|eco": -0.10, "dev|prag": 0.25, "stab|live": 0.05, "stab|eco": 0.00, "stab|prag": 0.10, "live|eco": 0.20, "live|prag": 0.15, "eco|prag": 0.05 }[a + "|" + b] || 0;
        var rel = { a: a, b: b, score: r2(base), label: "观望", log: [], history: [] };
        var cur = base, started = Math.max(FAC_META[a].founded, FAC_META[b].founded);
        for (i = 0; i < NY; i++) {
          y = Y0 + i;
          if (y < started) continue;
          facLedger.forEach(function (L) {
            if (L.year !== y) return;
            var hit = (L.a === a && (L.b === b || L.b === "")) || (L.a === b && (L.b === a || L.b === "")) || (L.b === a && L.a === b) || (L.b === b && L.a === a);
            if (!hit) return;
            var s = L.type === "角力" || L.type === "冲突" ? -0.16 : (L.type === "成立" ? 0.04 : 0.10);
            cur = clamp(cur + s, -1, 1);
            rel.log.push({ year: L.year, type: L.type, text: L.text });
          });
          rel.history.push({ year: y, score: r2(cur) });
        }
        rel.score = r2(cur);
        rel.label = rel.score >= 0.25 ? "合作" : (rel.score >= 0.05 ? "默契" : (rel.score > -0.15 ? "观望" : "竞争"));
        facHist[a].relations.push(rel);
        facHist[b].relations.push({ a: b, b: a, score: rel.score, label: rel.label, log: rel.log, history: rel.history });
      });
    });
    S.factions = facHist; S.facLedger = facLedger;

    /* 9) 企业历史：现有企业回溯经营年表 + 已关停历史企业 */
    var entYears = {};
    for (y = Y0; y <= Y1; y++) entYears[y] = { year: y, active: 0, state: 0, collective: 0, private: 0, foreign: 0, founded: 0, closed: 0, merged: 0,
      revenue: 0, profit: 0, tax: 0, debt: 0, employees: 0, assets: 0 };
    var entSummary = [];
    rows.forEach(function (row) {
      var gHist = provData[row.name];
      (row.enterprises || []).forEach(function (en) {
        var r = rngFrom(seed + "|ent|" + en.id + "|" + row.name);
        var hh = hashStr(seed + "|fnd|" + en.id) % 1000 / 1000;
        var founded = hh < 0.10 ? 1928 + Math.floor(r() * 14) : (hh < 0.36 ? 1949 + Math.floor(r() * 22) : (hh < 0.64 ? 1971 + Math.floor(r() * 15) : (hh < 0.88 ? 1986 + Math.floor(r() * 10) : 1996 + Math.floor(r() * 4))));
        if (founded < 1928) founded = 1928;
        var ownType = "private";
        if (founded <= 1955) ownType = r() < 0.62 ? "state" : "private";
        else if (founded <= 1978) ownType = r() < 0.52 ? "state" : "collective";
        else if (founded <= 1991) ownType = r() < 0.34 ? "state" : (r() < 0.84 ? "collective" : "private");
        else ownType = r() < 0.22 ? "state" : (r() < 0.82 ? "private" : "foreign");
        if (en.ownership === "foreign") ownType = "foreign"; else if (en.ownership === "jv") ownType = "jv";
        var rev99 = Math.max(1, fin(en.revenue, 0)), emp99 = Math.max(1, fin(en.employees, 0)), inv99 = Math.max(1, fin(en.invest, 0));
        var debt99 = fin(en.debt, Math.round(rev99 * 0.42)), risk = fin(en.risk, 30);
        var margin99 = clamp((14 - risk * 0.12) / 100 + (r() - 0.5) * 0.03, -0.08, 0.20);
        var prof99 = Math.round(rev99 * margin99);
        // 存续中的现有企业：若 1996-1999 成立则按新企业处理
        var hist = [], eLast = 1999;
        var firstI = Math.max(0, founded - Y0);
        for (var ii = firstI; ii < NY; ii++) {
          var yy = Y0 + ii;
          var t = (yy - founded) / Math.max(1, 1999 - founded);
          if (yy < 1940) continue;
          var baseScale = yy >= 1949 ? Math.pow(1 + 0.072, yy - 1949) : Math.pow(1.025, yy - 1940);
          var gScale = gHist[ii].gdp / Math.max(1, gHist[NY - 1].gdp);
          var sh = t < 1 ? Math.pow(t, 0.72) : 1;
          var rev = Math.max(1, Math.round(rev99 * sh * (yy < 1958 ? 0.92 : 1) * (0.92 + (hashStr(seed + "|rv|" + en.id + "|" + yy) % 100) / 600)));
          if (yy === Y1) rev = rev99;
          var margin = margin99 - (1 - t) * 0.025 + (yy >= 1959 && yy <= 1961 ? -0.035 : 0);
          var prof = yy === Y1 ? Math.round(rev99 * margin99) : Math.round(rev * margin);
          var emp = yy === Y1 ? emp99 : Math.max(1, Math.round(emp99 * Math.pow(sh, 0.9) * (0.95 + r() * 0.1)));
          var debt = yy === Y1 ? debt99 : Math.round(rev99 * 0.36 * sh * (0.8 + r() * 0.4));
          var assets = Math.round(inv99 * Math.max(0.15, sh) * 1.6 + debt);
          hist.push([yy, rev, prof, emp, debt, assets]);
          var ey = entYears[yy]; ey.active++; ey[ownType] = (ey[ownType] || 0) + 1;
          ey.revenue += rev; ey.profit += prof; ey.tax += Math.max(0, Math.round(prof * 0.25)); ey.debt += debt; ey.employees += emp; ey.assets += assets;
          if (yy === founded) ey.founded++;
        }
        en.foundedYear = founded; en.founded = founded; en.age = Math.max(0, 2000 - founded);
        en.ownershipType = ownType; en.ownershipTypeName = { state: "国有企业", collective: "集体企业", private: "民营企业", foreign: "外资企业", jv: "合资企业" }[ownType] || "企业";
        en.profit = prof99; en.tax = Math.max(0, Math.round(prof99 * 0.25)); en.debt = debt99;
        if (en.stage === "new" && en.age >= 8) en.stage = risk >= 60 ? "declining" : "mature";
        else if (en.stage === "new" && en.age >= 3) en.stage = "growing";
        en.hist = hist;
        en.basis = "C";
        en.founder = en.owner && en.owner.name ? en.owner.name : "创始人";
        en.founderAge = en.owner && en.owner.age ? en.owner.age : null;
        if (!en.owner) en.owner = { name: "创始人", gender: "男", age: 58, style: "稳健", like: 0 };
        var net99 = Math.max(0, Math.round(inv99 * 1.6 + debt99) - debt99), regCap = Math.max(50, Math.round(rev99 * (ownType === "state" ? 0.42 : 0.28)));
        var scale99 = emp99 >= 2000 ? "大型" : (emp99 >= 300 ? "中型" : "小型");
        var holders = [];
        if (ownType === "state") holders = [{ name: "东澜国有资本经营公司", pct: 100 }];
        else if (ownType === "collective") holders = [{ name: "职工集体持股会", pct: 70 }, { name: "地方国资平台", pct: 30 }];
        else if (ownType === "foreign") holders = [{ name: "境外母公司", pct: 100 }];
        else if (ownType === "jv") holders = [{ name: "境外合作方", pct: 55 }, { name: "东澜地方国资", pct: 45 }];
        else holders = [{ name: en.founder || "创始人", pct: 60 }, { name: "管理层与员工持股", pct: 40 }];
        entSummary.push({ id: en.id, name: en.name, prov: row.name, city: en.city || null, industry: en.industry, industryName: IND_CN[en.industry] || en.industry, ownershipType: ownType, founded: founded, founder: en.founder, age: en.age, status: en.status || "active", rev99: rev99, prof99: prof99, emp99: emp99, debt99: debt99, net99: net99, regCap: regCap, scale: scale99, holders: holders, hist: hist });
        // 代表性企业事件
        if (founded >= 1940 && founded <= 1999 && (hashStr(seed + "|ee|" + en.id) % 100 < 14)) {
          var owN = en.ownershipTypeName || "企业";
          var tmpl = [
            { c: "地方产业政策与市场需求推动，创办人筹组" + owN + "。", p: "完成注册设厂并招收首批职工，当年投产。", r: "进入本地产业链，成为地方税收与就业来源。" },
            { c: "承接周边大厂配套订单，几位合伙人合办" + owN + "。", p: "租下旧厂房改造设备，边生产边扩线。", r: "在本地市场站住脚，用工逐年增加。" },
            { c: "交通与资源条件改善，地方招商引入" + owN + "。", p: "完成征地与设备安装，首批产品下线。", r: "带动上下游配套企业落户。" }
          ][hashStr(seed + "|et|" + en.id) % 3];
          evs.push({ y: founded, type: "企业", title: en.name + "成立（" + owN + "）", cause: tmpl.c, process: tmpl.p, result: tmpl.r, long: "企业发展轨迹进入1999年末存量企业账本，历年营收与用工留档。", impact: { growth: 0.002 + (hashStr(seed + "|eg|" + en.id) % 5) * 0.0008, fac: { dev: 0.01, prag: 0.01 }, ent: en.id }, tags: ["企业", "成立"], rel: en.name, entId: en.id });
        }
      });
    });
    // 历史已关停/合并企业（每省 2—3 家）
    var legacy = [];
    rows.forEach(function (row) {
      var r = rngFrom(seed + "|leg|" + row.name);
      var cnt = 2 + Math.floor(r() * 2);
      for (var j = 0; j < cnt; j++) {
        var founded = 1930 + Math.floor(r() * 45), end = 1958 + Math.floor(r() * 42);
        if (end <= founded + 4) end = founded + 6; if (end > 1999) end = 1999;
        var kind = r() < 0.5 ? "bankrupt" : "merged";
        var nm = ["东华", "兴源", "宏达", "同兴", "新丰", "永泰", "振华"][Math.floor(r() * 7)] + ["纺织厂", "机械厂", "化肥厂", "煤矿", "食品厂", "建材厂"][Math.floor(r() * 6)];
        var revPk = Math.round(300 + r() * 4200);
        var hist = [];
        for (var yy = Math.max(1940, founded); yy <= end; yy++) {
          var t = (yy - founded) / Math.max(1, end - founded);
          var rev = Math.round(revPk * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85))));
          var prof = Math.round(rev * (0.04 + r() * 0.07 - (yy === end ? 0.09 : 0)));
          hist.push([yy, rev, prof, Math.round(rev / 2.2), Math.round(rev * 0.5), Math.round(rev * 0.9)]);
          entYears[yy].revenue += rev; entYears[yy].profit += prof; entYears[yy].employees += Math.round(rev / 2.2); if (yy === end) { entYears[yy].closed++; if (kind === "merged") entYears[yy].merged++; }
        }
        var legInd = ["manufacture", "energy", "agri"][Math.floor(r() * 3)];
        var leg = { id: "hist:legacy:" + row.name + ":" + j, name: nm, prov: row.name, industry: legInd, industryName: IND_CN[legInd] || legInd, ownershipType: "state", founded: founded, ended: end, endType: kind, status: kind, founder: genName(r), regCap: Math.round(revPk * 0.4), scale: revPk >= 2000 ? "中型" : "小型", holders: [{ name: "东澜国有资本经营公司", pct: 100 }], hist: hist, basis: "C" };
        legacy.push(leg);
        evs.push({ y: end, type: "企业", title: nm + (kind === "bankrupt" ? "破产清算" : "被兼并重组"), cause: "设备老化、产品滞销与债务累积。", process: kind === "bankrupt" ? "法院受理破产，资产拍卖清偿职工工资与银行债务。" : "由同行业优势企业兼并，职工分流安置。", result: "企业退出原有经营序列，地方税收与就业受到影响。", long: "成为1990年代企业改制与产业整合的前期案例。", impact: { growth: -0.0015, fac: { prag: 0.01, live: 0.01 }, ent: nm }, tags: ["企业", "兴衰"], rel: nm });
      }
    });
    S.legacyEnterprises = legacy;
    S.enterprises = entSummary;
    S.enterpriseYears = []; for (y = Y0; y <= Y1; y++) { var ey = entYears[y]; ey.revenue = Math.round(ey.revenue); ey.profit = Math.round(ey.profit); ey.tax = Math.round(ey.tax); ey.debt = Math.round(ey.debt); ey.assets = Math.round(ey.assets); S.enterpriseYears.push(ey); }

    /* 10) 省级序列落 S.provinces（含事件/企业数/建设） */
    rows.forEach(function (row) {
      var arr = provData[row.name]; var out = [];
      arr.forEach(function (q) {
        out.push({ year: q.y, gdp: q.gdp, pop: q.pop, urbanization: q.urbanization, infrastructure: q.infra, education: q.edu, health: q.health,
          enterprises: q.enterprises, employment: q.employment, unemployment: q.unemployment, income: q.income, residentIncome: q.residentIncome, inflation: q.inflation,
          revenue: q.revenue, expenditure: q.expenditure, balance: q.balance, debt: q.debt, debtInterest: q.debtInterest, debtRatio: q.debtRatio,
          taxIncome: q.taxIncome, taxStructure: q.taxStructure, centralShare: q.centralShare, budget: q.budget, investment: q.investment, consumption: q.consumption,
          status: q.status, basis: "C", method: "锚定1999账本 + 事件/增长路径递推" });
      });
      S.provinces[row.name] = out;
    });

    /* 11) 事件写入年度 + 历年机构/政策 */
    evs.sort(function (a, b) { return a.y - b.y; });
    S.events = evs.map(function (e, ix) { return { id: "hev" + ix, y: e.y, type: e.type, title: e.title, cause: e.cause, process: e.process, result: e.result, long: e.long, impact: e.impact || null, tags: e.tags || [], region: e.region || "", rel: e.rel || "", leaderId: e.leaderId || null, entId: e.entId || null, basis: "C", confidence: 0.78 }; });
    S.events.forEach(function (e) { years[e.y - Y0].events.push(e.id); });
    var insts = [
      { year: 1940, name: "战时统制委员会", type: "机构改革", text: "战争动员需要，设立跨部门统制委员会。" },
      { year: 1949, name: "临时宪章与全国各界代表会议", type: "政治制度", text: "建国临时宪制确立中央集权与多派协商并存的体制。" },
      { year: 1950, name: "国家计划署", type: "机构改革", text: "统一财经后设立计划署，开始编制建设纲要。" },
      { year: 1954, name: "第一部宪法与全国议会", type: "政治制度", text: "正式宪制建立，政务院部委体系定型。" },
      { year: 1968, name: "地方临时管委会", type: "机构改革", text: "地方行政机关被临时管委会取代，干部下放农场。" },
      { year: 1978, name: "经济体制改革机构", type: "政治制度", text: "确立以经济建设为中心，设立体制改革机构。" },
      { year: 1982, name: "新宪法与干部顾问制度", type: "机构改革", text: "法制重建、干部年轻化与退休制度逐步确立。" },
      { year: 1993, name: "央地财税分成体制", type: "财政制度", text: "中央与地方分税分成、分设征收机构，中央财力增强。" },
      { year: 1998, name: "政务院机构精简与公共服务改革", type: "机构改革", text: "撤并专业经济部门，强化监管与公共服务职能。" }
    ];
    var nCity = 0, nCounty = 0, nTown = 0;
    try { nCity = (G.juris.city.list || []).length; nCounty = (G.juris.county.list || []).length; nTown = (G.juris.town.list || []).length; } catch (eJ) { }
    S.adminHistory = [
      { year: 1940, text: "战时体制下实行省—专区—县三级，专区设行政督察专员。" },
      { year: 1949, text: "建国后保留省—专区—县体制，全国设 " + rows.length + " 个省级单位。" },
      { year: 1958, text: "专区撤并调整，部分县划归邻近专区代管。" },
      { year: 1968, text: "地方临时管委会取代专区与县级行政机关，区划建制一度停摆。" },
      { year: 1978, text: "恢复地区行政公署，重建省—地区—县三级管理。" },
      { year: 1983, text: "推行地市合并与市管县体制，地区逐步改设为地级市。" },
      { year: 1992, text: "扩大撤县设市试点，县级市数量增加。" },
      { year: 1999, text: "现行区划：省 " + rows.length + " 个；2000 开局在册地级市 " + nCity + " 个、县（区）" + nCounty + " 个、乡镇（街道）" + nTown + " 个。" }
    ];
    S.institutions = insts;
    S.policyHistory = years.map(function (yr) {
      var pol = ["战时统制", "币制整顿", "统一财经", "第一轮建设纲要", "集体经营改造", "工业跃进与调整", "政治动荡与军管", "整顿恢复", "体制转轨", "承包经营与开放试验区", "价格改革与紧缩调整", "市场经济体制", "财税分成与汇率统一", "国企改制与开放深化"][Math.min(13, Math.floor((yr.year - 1940) / 4.3))] || "经济社会发展";
      return { year: yr.year, main: pol, institutions: S.institutions.filter(function (x) { return x.year === yr.year; }).map(function (x) { return x.name; }) };
    });

    /* 12) 汇总年度其他系统 */
    for (i = 0; i < NY; i++) {
      var yr = years[i];
      yr.enterprises = S.enterpriseYears[i];
      yr.military = milHist[i];
      yr.banking = bankHist[i];
      yr.stock = stockHist[i];
      yr.institution = S.institutions.filter(function (x) { return x.year === yr.year; }).map(function (x) { return x.name; }).join("、");
      yr.policyMain = S.policyHistory[i].main;
    }
    S.years = years;
    S.military.history = milHist; S.military.current = milCur;
    S.banking.history = bankHist; S.banking.current = bankCur;
    S.stock.history = stockHist; S.stock.coList = stockCoList; S.stock.listedYears = stockHist.map(function (x) { return { year: x.year, status: x.status, listed: x.listed, idx: x.idx }; });
    S.current = { year: Y1, gdp: years[NY - 1].gdp, pop: years[NY - 1].pop, fiscal: years[NY - 1].fiscal, world: years[NY - 1].world, military: milCur, banking: bankCur, stock: stockHist[NY - 1] };
    return attachJson(S);
  }

  /* ---------------- 2000 开局继承：写入现有系统 ---------------- */
  function ensureHistNpc(G, rec, push) {
    if (!G.world) G.world = {};
    if (!Array.isArray(G.world.npcs)) G.world.npcs = [];
    var have = null;
    for (var i = 0; i < G.world.npcs.length; i++) { var n = G.world.npcs[i]; if (n && n.id === rec.id) { have = n; break; } }
    if (have) {
      ["bornY", "posts", "career", "factionJoin", "termFrom", "termTo", "death", "retire", "hist", "note", "posts"] .forEach(function (k) { if (have[k] === undefined && rec[k] !== undefined) have[k] = rec[k]; });
      return have;
    }
    var npc = {
      id: rec.id, name: rec.name, gender: rec.gender || "男", age: rec.age, tier: rec.tier || "prov", level: rec.level || 4,
      title: rec.title, place: rec.place, trait: "沉稳", persona: { amb: 0.5, guile: 0.5, warm: 0.5, risk: 0.4 },
      probity: 0.65, risk: 25, health: rec.status === "dead" ? 0 : 40, bg: "历史干部", home: "原籍东澜", edu: "大学",
      goal: "尽职", status: rec.status, alive: rec.alive, close: false, terms: rec.posts ? rec.posts.map(function (p) { return { y: relY(G, p.from), title: p.title }; }) : [],
      mem: [], note: rec.note || "", toneBias: 0, follow: false, lobbied: false, faction: rec.faction || "dev", focus: ["economy"],
      bottom: "keep_job", bio: rec.bio || { b: rec.bornY || 0 }, lifeEv: rec.lifeEv || [], hist: true,
      bornY: rec.bornY, factionJoin: rec.factionJoin, posts: rec.posts || rec.career || [], career: rec.career || rec.posts || [],
      death: rec.death || null, retire: rec.retire || null, statusHistory: [{ status: rec.status, y: relY(G, rec.death ? (rec.death.y || 1990) : 1999), m: 1, reason: rec.hist ? "历史模拟" : "" }]
    };
    if (push) G.world.npcs.push(npc);
    return npc;
  }

  function balanceFactions(G) {
    var npcs = (G.world && G.world.npcs) || [];
    var active = npcs.filter(function (n) { return n && n.faction && n.status === "active" && !n.hist; });
    var cnt = {}; active.forEach(function (n) { cnt[n.faction] = (cnt[n.faction] || 0) + 1; });
    if ((cnt.prag || 0) < 6) {
      var pool = active.filter(function (n) { return (n.faction === "stab" || n.faction === "dev") && n.tier !== "state" && n.level <= 4; });
      pool.sort(function (a, b) { return hashStr(String(G.seed) + "|prag|" + a.id) - hashStr(String(G.seed) + "|prag|" + b.id); });
      for (var i = 0; i < pool.length && (cnt.prag || 0) < 10; i += 2) {
        var n = pool[i]; if (n.faction === "prag") continue;
        cnt[n.faction]--; n.faction = "prag"; n.focus = ["competence", "finance"]; n.bottom = n.bottom || "keep_job";
        if (!n.factionHistory) n.factionHistory = [];
        n.factionHistory.push({ y: 0, from: n.faction, to: "prag", reason: "历史派系结构补全" });
        cnt.prag = (cnt.prag || 0) + 1;
      }
    }
    FAC_KEYS.forEach(function (k) { if ((cnt[k] || 0) === 0 && active.length) { var pick = active[Math.floor(hashStr(String(G.seed) + "|pf|" + k) % active.length)]; if (pick) { pick.faction = k; cnt[k] = 1; } } });
  }

  function currentFactionStats(G) {
    var npcs = (G.world && G.world.npcs) || [];
    var st = {};
    FAC_KEYS.forEach(function (k) { st[k] = { k: k, name: FAC_META[k].n, members: 0, weight: 0, share: 0, powerShare: 0, influence: 0, supportRate: 0, heads: 0, provHeads: 0, posts: {} }; });
    npcs.forEach(function (n) {
      if (!n || !n.faction || !st[n.faction]) return;
      if (n.status !== "active" || n.alive === false) return;
      var r = st[n.faction], lvl = fin(n.level, 1), w = 1 + lvl * 0.65;
      if (n.tier === "state") w += 8; else if (n.tier === "nation") w += 4; else if (n.tier === "prov") w += 2.2;
      if (n.terms && n.terms.length) w += Math.min(3, n.terms.length * 0.5);
      r.members++; r.weight += w; if (lvl >= 5) r.heads++; if (n.tier === "prov" || n.tier === "nation") r.provHeads++;
      var p = String(n.title || "其他"); r.posts[p] = (r.posts[p] || 0) + 1;
    });
    var tot = 0; FAC_KEYS.forEach(function (k) { tot += st[k].weight; });
    FAC_KEYS.forEach(function (k) {
      var r = st[k]; r.powerShare = tot > 0 ? r.weight / tot : 0;
      r.share = r.powerShare;
      r.influence = Math.round(clamp(20 + r.powerShare * 110 + Math.min(20, r.heads * 3), 0, 100));
      r.supportRate = r3(clamp(0.26 + r.powerShare * 0.42 + (hashStr(String(G.seed) + "|fsup|" + k) % 10) / 100, 0.15, 0.78));
    });
    return st;
  }

  function apply(G) {
    if (!G) return null;
    var H = G.histsim;
    if (!H || H.v !== V || H.rev !== REV || !H.years || !H.years.length) {
      H = G.histsim = simulate(G);
    }
    var years = H.years, last = years[years.length - 1];
    var seed = String(fin(G.seed, 2025));

    /* 1) 历史 NPC 注入（只补缺，不重复） */
    var existed = {}; (G.world.npcs || []).forEach(function (n) { existed[n.id] = 1; });
    // 先对齐现有 NPC 的 bornY、faction 历史与履历
    (G.world.npcs || []).forEach(function (n) {
      if (!n || n.hist) return;
      if (!n.bornY) n.bornY = (n.bio && fin(n.bio.b, 0)) || Math.max(1900, 2000 - fin(n.age, 50));
      if (!n.factionJoin) n.factionJoin = Math.max(FAC_META[n.faction] ? FAC_META[n.faction].founded : 1949, Math.min(1990, n.bornY + 24 + (hashStr(seed + "|fj|" + n.id) % 12)));
      if (!n.posts) n.posts = careerFromNpc(n, G);
      if (!n.factionHistory) n.factionHistory = [{ y: 0, from: "", to: n.faction || "dev", reason: n.hist ? "历史归属" : "入仕分配" }];
    });
    balanceFactions(G);
    // 注入历史领导人/官员
    H.leaders.forEach(function (rec) { ensureHistNpc(G, rec, true); });
    H.people.forEach(function (rec) { ensureHistNpc(G, rec, true); });
    H.current.factions = currentFactionStats(G);
    // 2000 开局派系权力占比校准历史末端（保留历年趋势，1999=2000 开局格局）
    FAC_KEYS.forEach(function (k) {
      var cur = H.current.factions[k]; if (!cur) return;
      var fh = H.factions[k] && H.factions[k].history; if (!fh || !fh.length) return;
      var lastS = fh[fh.length - 1].powerShare || 0.01;
      var target = cur.powerShare;
      var kk = target / lastS;
      fh.forEach(function (row, ix) {
        var t = ix / (fh.length - 1 || 1);
        row.powerShare = r3(Math.max(0.01, (row.powerShare || 0.01) * (1 + (kk - 1) * Math.pow(t, 2.2))));
      });
    });
    for (var yy = 1940; yy <= 1999; yy++) {
      var yr = H.years[yy - Y0]; if (!yr || !yr.factions) continue;
      FAC_KEYS.forEach(function (k) {
        var row = ((H.factions[k] && H.factions[k].history) || []).filter(function (x) { return x.year === yy; })[0];
        var it = yr.factions.filter(function (x) { return x.k === k; })[0];
        if (row && it && it.status === "active") { it.powerShare = row.powerShare; it.share = row.powerShare; }
      });
      var act = yr.factions.filter(function (x) { return x.status === "active"; });
      var s = 0; act.forEach(function (x) { s += x.powerShare || 0; });
      if (s > 0) act.forEach(function (x) { x.powerShare = r3(x.powerShare / s); x.share = x.powerShare; });
    }
    FAC_KEYS.forEach(function (k) {
      var cur = H.current.factions[k]; if (!cur) return;
      var fh = H.factions[k] && H.factions[k].history; if (!fh) return;
      fh.forEach(function (row) {
        var yr = H.years[row.year - Y0];
        var it = yr && yr.factions ? yr.factions.filter(function (x) { return x.k === k; })[0] : null;
        if (it && it.status === "active") { row.powerShare = it.powerShare; row.share = it.powerShare; }
      });
      var lastRow = fh[fh.length - 1];
      if (lastRow) { lastRow.powerShare = r3(cur.powerShare); lastRow.share = r3(cur.powerShare); lastRow.members = cur.members; lastRow.influence = cur.influence; lastRow.supportRate = cur.supportRate; }
      var it99 = H.years[NY - 1] && H.years[NY - 1].factions ? H.years[NY - 1].factions.filter(function (x) { return x.k === k; })[0] : null;
      if (it99) { it99.powerShare = r3(cur.powerShare); it99.share = r3(cur.powerShare); it99.members = cur.members; it99.influence = cur.influence; it99.supportRate = cur.supportRate; }
      H.factions[k].current = cur;
    });
    H.current.factions = currentFactionStats(G);
    H.current.factionTotal = ((G.world && G.world.npcs) || []).filter(function (n) { return n && n.faction && n.status === "active" && n.alive !== false; }).length;

    /* 2) 宏观账本：1999 年末继承（CPI 以 2000 开局=100 为基期；收入口径为全省居民总收入万元） */
    try {
      var M = G.macro;
      if (!M || typeof M !== "object") M = G.macro = {};
      if (!M.prov) M.prov = {};
      if (!M.nation) M.nation = {};
      var nat = M.nation;
      nat.year = last.year; nat.provCount = provRows(G).length;
      nat.cpi = 100; nat.inflation = last.inflation;
      nat.unemployment = last.unemployment != null ? last.unemployment : 3.2;
      nat.exports = last.world.exports; nat.imports = last.world.imports; nat.tradeBalance = last.world.exports - last.world.imports;
      nat.inv = Math.round(last.gdp * 10000 * 0.38); nat.cons = Math.round(last.gdp * 10000 * 0.56);
      nat.investmentRate = 0.38; nat.consumptionRate = 0.56; nat.gdp = last.gdp;
      M.year = last.year; M.lastYear = last.year;
      if (!M.supply) M.supply = { seq: 0, links: [] };
      if (!M.promote) M.promote = { seq: 0, items: [] };
      if (!M.corp) M.corp = { fdi: 0, jv: 0, mna: 0, divest: 0 };
      if (!Array.isArray(M.actions)) M.actions = [];
      var sumGdp99 = 0; rowsFromProv(G).forEach(function (row) { var s0 = (H.provinces[row.name] || []).filter(function (x) { return x.year === 1999; })[0]; if (s0) sumGdp99 += fin(s0.gdp, 0); });
      rowsFromProv(G).forEach(function (row) {
        var src = (H.provinces[row.name] || []).filter(function (x) { return x.year === 1999; })[0];
        if (!src) return;
        var prev = M.prov[row.name] || {};
        var gWan = fin(src.gdp, 0) * 10000;
        var payroll = src.residentIncome;
        var share99 = sumGdp99 > 0 ? fin(src.gdp, 0) / sumGdp99 : 1 / rowsCount(G);
        var uPct = src.unemployment != null ? src.unemployment * 100 : 3.2;
        var lfr = 58, laborW = Math.round(fin(src.pop, 0) * lfr / 100);
        var unempW = Math.round(laborW * uPct / 100);
        var seg = (H.provinces[row.name] || []).filter(function (q) { return q.year >= 1980; });
        var cpiArr = [];
        for (var ii = seg.length - 1; ii >= 0; ii--) {
          cpiArr[ii] = ii === seg.length - 1 ? 100 : r2(cpiArr[ii + 1] / (1 + fin(seg[ii + 1].inflation, 0) / 100));
        }
        var hist = seg.map(function (q, ix) {
          var wy = H.years[q.year - Y0] || {}, w = wy.world || {};
          var wg = fin(wy.gdp, 0) || last.gdp;
          var sh = wg > 0 ? fin(q.gdp, 0) / wg : share99;
          var invR = fin(q.gdp, 0) > 0 ? fin(q.investment, 0) / (q.gdp * 10000) : 0.38;
          var consR = fin(q.gdp, 0) > 0 ? fin(q.consumption, 0) / (q.gdp * 10000) : 0.56;
          return { y: relY(G, q.year), absY: q.year, cpi: cpiArr[ix], inf: r2(q.inflation),
            u: q.unemployment != null ? r2(q.unemployment * 100) : null,
            exp: Math.round(fin(w.exports, 0) * sh), imp: Math.round(fin(w.imports, 0) * sh),
            invR: r3(invR), consR: r3(consR),
            inc: q.residentIncome };
        });
        M.prov[row.name] = { name: row.name, year: 1999, cpi: 100, inflation: last.inflation, realIncome: payroll, realIncomeYoY: r3(payroll / Math.max(1, hist.length > 1 ? hist[hist.length - 2].inc : payroll) - 1),
          nominalResident: payroll, unemployment: r2(uPct), laborForceRate: lfr, employed: laborW - unempW, unemployed: unempW,
          exports: Math.round(last.world.exports * share99), imports: Math.round(last.world.imports * share99),
          tradeBalance: Math.round(last.world.exports * share99) - Math.round(last.world.imports * share99), tradeOpen: last.world.openness,
          investmentRate: 0.38, consumptionRate: 0.56, inv: Math.round(gWan * 0.38), cons: Math.round(payroll * 0.74),
          port: row.coastal ? 1 : 0, logiCost: 40, supplyLinks: 0, supplyDisrupted: 0, hist: hist, inherited: true };
      });
    } catch (eM) { }

    /* 3) 省级账本/yHist 历史继承（1999=开局账本） */
    rowsFromProv(G).forEach(function (row) {
      var hist = H.provinces[row.name] || [], q99 = hist[hist.length - 1];
      if (!q99) return;
      row.yHist = hist.map(function (q) {
        return { y: relY(G, q.year), absY: q.year, gdp: q.gdp, pop: q.pop, rev: q.revenue, debt: q.debt, debtRatio: q.debt / Math.max(1, q.gdp * 10000),
          urbanization: q.urbanization, infrastructure: q.infrastructure, enterprises: q.enterprises, employment: q.employment, income: q.income,
          dims: { economy: 50, finance: 50, livelihood: 50, environment: 50, safety: 50, petition: 50, sentiment: 50 }, basis: "C" };
      });
      var L = row.ledger || (row.ledger = {});
      var payroll99 = q99.residentIncome;
      L.revenue = q99.revenue; L.expenditure = q99.expenditure; L.balance = q99.balance;
      L.debt = q99.debt; L.debtInterest = q99.debtInterest; L.taxIncome = 0; L.budget = q99.budget;
      L.investment = q99.investment; L.consumption = q99.consumption; L.year = 1999; L.inheritedFrom = 1999; L.basis = "C";
      L.payroll = L.payroll || Math.round(q99.revenue * 0.45);
      L.residentIncome = payroll99;
      L.debtRatio = q99.debtRatio;
    });

    /* 4) 企业继承：foundedYear/age/owner/profit/tax/debt/hist；企业所得税口径与在营企业实缴合计对齐 */
    var natEntTax = 0;
    rowsFromProv(G).forEach(function (row) {
      var taxSum = 0;
      (row.enterprises || []).forEach(function (en) {
        var es = H.enterprises.filter(function (x) { return x.id === en.id; })[0];
        if (en.foundedYear == null && es) {
          en.foundedYear = es.founded; en.founded = es.founded; en.age = es.age; en.founder = es.founder;
          en.ownershipType = es.ownershipType; en.ownershipTypeName = { state: "国有企业", collective: "集体企业", private: "民营企业", foreign: "外资企业", jv: "合资企业" }[es.ownershipType] || "企业";
          en.profit = es.prof99; en.tax = Math.max(0, Math.round(es.prof99 * 0.25)); en.debt = es.debt99; en.hist = es.hist; en.basis = "C";
        }
        if (en.status === "active") taxSum += fin(en.tax, 0);
      });
      if (row.ledger) row.ledger.taxIncome = Math.round(taxSum);
      natEntTax += taxSum;
    });
    var nrow = natRow(G);
    if (nrow) {
      var nl = nrow.ledger || (nrow.ledger = {});
      nl.revenue = last.fiscal.revenue; nl.expenditure = last.fiscal.expenditure; nl.balance = last.fiscal.balance;
      nl.debt = last.fiscal.debt; nl.debtInterest = last.fiscal.debtInterest; nl.year = 1999; nl.inheritedFrom = 1999;
      nl.taxIncome = Math.round(natEntTax); nl.budget = last.fiscal.expenditure;
      nl.residentIncome = rowsFromProv(G).reduce(function (a, r) { return a + fin(r.ledger && r.ledger.residentIncome, 0); }, 0);
    }

    /* 5) 军事/银行/股市/国际 */
    G.military = { year: 1999, inheritedFrom: 1999, budget: milCurSafe(H).budget, activeTroops: milCurSafe(H).activeTroops, reserves: milCurSafe(H).reserves,
      army: milCurSafe(H).army, navy: milCurSafe(H).navy, airForce: milCurSafe(H).airForce, strategic: milCurSafe(H).strategic,
      defenseIndustry: milCurSafe(H).defenseIndustry, borderSecurity: milCurSafe(H).borderSecurity, facilities: milCurSafe(H).facilities,
      equipmentIndex: milCurSafe(H).equipmentIndex, doctrine: "积极防御", history: H.military.history, basis: "C" };
    G.banking = { year: 1999, inheritedFrom: 1999, mode: H.banking.current.mode, modeName: H.banking.current.modeName,
      deposits: H.banking.current.deposits, loans: H.banking.current.loans, nplRatio: H.banking.current.nplRatio,
      policyRate: H.banking.current.policyRate, lendingRate: H.banking.current.lendingRate, depositRate: H.banking.current.depositRate,
      m2: H.banking.current.m2, creditQuota: H.banking.current.creditQuota, history: H.banking.history, basis: "C" };
    H.military.current = milCurSafe(H);
    try { if (G.intl && G.intl.own) { G.intl.own.milSpend = H.military.current.budget; G.intl.own.mil = clamp(50 + H.military.current.equipmentIndex * 0.3, 40, 92); } } catch (eI) { }
    // 股市历史序列写入 G.stock（只在尚未有历史时写）
    if (root.HX && HX.stock && HX.stock.ensure) {
      try {
        var st = HX.stock.ensure(G);
        if (st && !st.histSeeded) {
          var sh = H.stock.history, monthly = [], idxs = [];
          for (var yy = 1991; yy <= 1999; yy++) {
            var rowS = sh[yy - Y0]; if (!rowS || rowS.idx == null) continue;
            for (var mm = 0; mm < 12; mm++) {
              var t = mm / 11, next = yy < 1999 ? (sh[yy + 1 - Y0] && sh[yy + 1 - Y0].idx) : 1000;
              var v = rowS.idx + (next - rowS.idx) * t + Math.sin(mm * 1.7 + yy) * (rowS.idx * 0.018);
              idxs.push(Math.round(v * 10) / 10);
            }
          }
          // 末尾强制 1000（1999-12/2000-01 衔接）；1990 筹备期无统一指数，序列自 1991 开市起
          if (idxs.length) idxs[idxs.length - 1] = 1000;
          st.idxHist = idxs.slice(); st.idx = 1000;
          H.stock.monthlyIndex = idxs.slice();
          st.histSeeded = true; st.histStart = 1991; st.basis = "C";
          // 个股历史：从上市年到 1999 末，末尾回到当前开局价 px0
          (st.px ? Object.keys(st.px) : []).forEach(function (id) {
            var co = (H.stock.coList || []).filter(function (c) { return c.id === id; })[0]; if (!co) return;
            var endPx = fin(st.px[id], 10), hist = [], r = rngFrom(seed + "|px|" + id), n0 = Math.max(0, (co.listed - 1991) * 12);
            var n1 = 108 - n0; if (n1 <= 1) return;
            var raw = []; for (var k = 0; k < n1; k++) raw.push(1 + (r() - 0.5) * 0.10 + Math.sin(k / 9) * 0.025);
            var prod = 1; raw.forEach(function (x) { prod *= x; });
            var cur = endPx / Math.pow(prod, 1 / Math.max(1, n1)) * 0.82;
            for (var k2 = 0; k2 < n1; k2++) { cur *= raw[k2]; hist.push(r2(cur)); }
            if (hist.length) hist[hist.length - 1] = r2(endPx);
            st.hist[id] = hist; st.ohlc[id] = [];
          });
          st.listedYears = (H.stock.coList || []).map(function (c) { return { id: c.id, name: c.name, listed: c.listed, code: c.code }; });
          st.lastAbs = Math.round(absYear(G) * 12 + fin(G.month, 1) - 1);
        }
      } catch (eSt) { }
    }
    G.stock = G.stock || {};
    G.stock.historyMeta = { founded: 1990, basis: "C", source: "HX.histsim" };
    // 国际关系基线挂接
    if (!H.intlTimeline) {
      H.intlTimeline = H.events.filter(function (e) { return e.type === "外交" || e.type === "军事"; }).map(function (e) { return { year: e.y, title: e.title, text: e.long, type: e.type }; });
    }
    H.installedAbs = 1999;
    G.histsim = H;
    attachJson(H);
    return H;
  }
  function milCurSafe(H) { return (H.military && H.military.current) || { budget: 0, activeTroops: 0, reserves: 0, army: 0, navy: 0, airForce: 0, strategic: 0, defenseIndustry: 0, borderSecurity: 0, facilities: 0, equipmentIndex: 0 }; }
  function rowsFromProv(G) { return provRows(G); }
  function rowsCount(G) { return provRows(G).length || 1; }
  function careerFromNpc(n, G) {
    var out = [], seed = String(fin(G.seed, 2025));
    try {
      if (n.life && Array.isArray(n.life.s)) {
        n.life.s.forEach(function (s) { if (s && s[1] === "post") out.push({ from: fin(s[0], 1950), to: 2000, title: String(s[2] || ""), place: "历任" }); });
      }
    } catch (e) { }
    if (!out.length) {
      var born = n.bornY || (n.bio && n.bio.b) || 1950, entry = born + 23, cur = entry, titles = ["科员", "副科长", "科长", "副处长", "处长", "副厅长", "厅长", "副市长", "市长", "副省长", "省长", "部长", "中央总书记"];
      for (var i = 0; i < 6 && cur < 2000; i++) { var to = Math.min(2000, cur + 3 + (hashStr(seed + n.id + i) % 3)); out.push({ from: cur, to: to, title: titles[Math.min(titles.length - 1, Math.floor((n.level || 2) * 2 + i))], place: n.place || "地方" }); cur = to + 1; }
    }
    // 合并相邻重复/重叠
    out.forEach(function (p, i) { if (i < out.length - 1 && p.to >= out[i + 1].from) p.to = out[i + 1].from - 1; });
    return out.filter(function (p) { return p.from <= p.to; });
  }

  /* ---------------- 2000 后继续模拟：年结追账 ---------------- */
  function tick(G, reports) {
    if (!G || G.ended) return;
    var H = G.histsim; if (!H || H.v !== V || !H.years) { H = apply(G); if (!H) return; }
    var abs = absYear(G) - 1;
    if (abs <= Y1) return;
    if (H.years.some(function (y) { return y.year === abs; })) return;
    var rows = provRows(G);
    var prev = H.years[H.years.length - 1] || {};
    var natG = 0, natPop = 0, rev = 0, exp = 0, debt = 0, intP = 0, natResInc = 0, natTax = 0;
    var fRev = {}, fExp = {}, fDebt = {}, fTax = {}, fDebtRatio = {};
    rows.forEach(function (row) {
      var L = row.ledger || {}, g = fin(row.gdp, 0), p = fin(row.pop, 0), gWan = g * 10000;
      var rv = fin(L.revenue, gWan * 0.18), ex = fin(L.expenditure, gWan * 0.16), db = fin(L.debt, gWan * 0.30), it = fin(L.debtInterest, db * 0.045);
      natG += g; natPop += p; rev += rv; exp += ex; debt += db; intP += it; natResInc += fin(L.residentIncome, 0);
      fRev[row.name] = Math.round(rv); fExp[row.name] = Math.round(ex); fDebt[row.name] = Math.round(db); fDebtRatio[row.name] = r3(db / Math.max(1, gWan));
      var entTaxSum = 0;
      (row.enterprises || []).forEach(function (en) { if (en.status === "active") entTaxSum += fin(en.tax, 0); });
      if (entTaxSum > 0) { L.taxIncome = Math.round(entTaxSum); fTax[row.name] = Math.round(entTaxSum); }
      else fTax[row.name] = Math.round(fin(L.taxIncome, 0) || 0);
      natTax += fTax[row.name];
      // 省级历史补本年（与 2000 继承口径一致：居民总收入按万元记，人均收入单列）
      var hist = H.provinces[row.name] || (H.provinces[row.name] = []);
      if (!hist.some(function (q) { return q.year === abs; })) {
        var lead = hist[hist.length - 1] || {};
        var popW = p * 10000;
        var payroll = Math.round(Math.max(fin(L.residentIncome, 0), gWan * 0.70));
        hist.push({ year: abs, gdp: g, pop: p, urbanization: r3(clamp(fin(lead.urbanization, 0.4) + 0.006, 0.1, 0.85)),
          infrastructure: r1(clamp(fin(lead.infrastructure, 55) + (rv > ex ? 1.4 : 0.6), 0, 100)), education: r1(clamp(fin(lead.education, 65) + 0.5, 0, 100)),
          health: r1(clamp(fin(lead.health, 65) + 0.5, 0, 100)), enterprises: (row.enterprises || []).filter(function (e) { return e.status === "active"; }).length,
          employment: fin(lead.employment, Math.round(p * 10000 * 0.55)), unemployment: fin(L.unemployment, null) != null ? L.unemployment : lead.unemployment,
          income: r2(payroll / Math.max(1, popW)), inflation: fin(L.inflation, 2), revenue: Math.round(rv), expenditure: Math.round(ex),
          balance: Math.round(rv - ex), debt: Math.round(db), debtInterest: Math.round(it), debtRatio: fDebtRatio[row.name], taxIncome: Math.round(fTax[row.name]),
          residentIncome: payroll, taxStructure: lead.taxStructure || { agri: Math.round(rv * 0.05), industry: Math.round(rv * 0.44), commerce: Math.round(rv * 0.24), stateDividend: Math.round(rv * 0.12), other: Math.round(rv * 0.15) },
          centralShare: 0.36, budget: Math.round(ex), investment: Math.round(ex * 0.32), consumption: Math.round(rv * 0.34),
          status: { unemployment: "known", privateEconomy: "known" }, basis: "A", method: "当年游戏内实账" });
      }
    });
    if (natG <= 0) natG = rows.reduce(function (a, r) { return a + fin(r.gdp, 0); }, 0);
    if (natPop <= 0) natPop = rows.reduce(function (a, r) { return a + fin(r.pop, 0); }, 0);
    var gdpWan = natG * 10000;
    var prevGdpWan = prev.gdp > 0 ? prev.gdp * 10000 : gdpWan;
    var activeEnts = []; rows.forEach(function (r) { (r.enterprises || []).forEach(function (e) { if (e.status === "active") activeEnts.push(e); }); });

    /* 1) 派系：按当年在册 NPC 加权 + 上一年玩家决策的传导 */
    var carry = (H.pevCarry && H.pevCarry.from === abs - 1) ? H.pevCarry : null;
    var facNow = currentFactionStats(G);
    var fList = [];
    FAC_KEYS.forEach(function (k) {
      var c = facNow[k]; if (!c || !c.members) { fList.push({ k: k, name: FAC_META[k].n, status: "not_established", members: 0, share: 0, powerShare: 0 }); return; }
      var sup = c.supportRate;
      if (carry && carry.fac && carry.fac[k]) sup = clamp(sup + carry.fac[k], 0.05, 0.95);
      fList.push({ k: k, name: FAC_META[k].n, status: "active", members: c.members, share: c.powerShare, powerShare: c.powerShare, influence: c.influence, supportRate: r3(sup) });
    });

    /* 2) 企业部门：按在营企业实账汇总 */
    var eRev = 0, eProf = 0, eTax = 0, eDebt = 0, eEmp = 0, eAssets = 0;
    activeEnts.forEach(function (e) { eRev += fin(e.revenue, 0); eProf += fin(e.profit, 0); eTax += fin(e.tax, 0); eDebt += fin(e.debt, 0); eEmp += fin(e.employees, 0); eAssets += Math.max(0, fin(e.debt, 0) + fin(e.revenue, 0) * 1.1); });
    var entRec = { year: abs, active: activeEnts.length, state: activeEnts.filter(function (e) { return e.ownershipType === "state"; }).length, private: activeEnts.filter(function (e) { return e.ownershipType === "private"; }).length,
      foreign: activeEnts.filter(function (e) { return e.ownershipType === "foreign" || e.ownershipType === "jv"; }).length, collective: activeEnts.filter(function (e) { return e.ownershipType === "collective"; }).length,
      revenue: Math.round(eRev), profit: Math.round(eProf), tax: Math.round(eTax), debt: Math.round(eDebt), employees: Math.round(eEmp), assets: Math.round(eAssets), founded: 0, closed: 0, merged: 0 };

    /* 3) 军事：军费占 GDP 比例延续上年实账、随 GDP 增长；兵员随人口与军费份额调整 */
    var milPrev = milCurSafe(H);
    var shareMil = clamp(fin(milPrev.budget, 0) / Math.max(1, prevGdpWan), 0.012, 0.07);
    var bud = Math.round(gdpWan * shareMil);
    var popRatio = prev.pop > 0 ? Math.pow(Math.max(0.5, natPop / prev.pop), 0.35) : 1;
    var troop = Math.round(clamp(fin(milPrev.activeTroops, 100) * popRatio * (1 + (shareMil - 0.033) * 1.5), 40, 400) * 10) / 10;
    var milRec = { year: abs, budget: bud, gdpShare: r3(shareMil), activeTroops: troop, reserves: r1(troop * 1.8),
      equipmentIndex: Math.min(99, Math.round(fin(milPrev.equipmentIndex, 60) + 0.5 + (shareMil > 0.04 ? 0.6 : 0))),
      defenseIndustry: Math.min(99, Math.round(fin(milPrev.defenseIndustry, 60) + 0.4)),
      borderSecurity: Math.round(clamp(fin(milPrev.borderSecurity, 55) + (fin(prev.inflation, 0) > 6 ? -1 : 0), 20, 95)), conflict: "",
      army: Math.round(troop * 0.62), navy: Math.round(troop * 0.16), airForce: Math.round(troop * 0.18), strategic: Math.max(1, Math.round(troop * 0.04)),
      facilities: Math.round(fin(milPrev.facilities, 60) + 1), basis: "A", method: "当年财政与人口实账推导（军费占 GDP 比例延续上年、兵员随人口与份额调整）" };

    /* 4) 银行：存贷款按在营企业负债、政府债务与居民收入实账推导；利率随通胀调整；不良率随亏损企业占比 */
    var bankPrev = H.banking.current || {};
    var corpLoans = 0; activeEnts.forEach(function (e) { corpLoans += Math.max(0, fin(e.debt, 0)); });
    var govHold = Math.round(debt * 0.62);
    var hhLoans = Math.round(natResInc * 0.12);
    var loans = Math.round(corpLoans + govHold + hhLoans);
    var depRatio = clamp((fin(bankPrev.deposits, 0) / Math.max(1, prevGdpWan)) * (1 + clamp(natG / Math.max(1, prev.gdp) - 1, -0.2, 0.2) * 0.25 + fin(prev.inflation, 2) * 0.01), 0.2, 2.6);
    var deposits = Math.round(Math.max(loans * 0.95, gdpWan * depRatio));
    var badN = 0; activeEnts.forEach(function (e) { if (fin(e.profit, 0) < 0) badN++; });
    var badRatio = activeEnts.length ? badN / activeEnts.length : 0;
    var inflRaw = (G.macro && G.macro.nation && typeof G.macro.nation.inflation === "number") ? G.macro.nation.inflation : 2;
    var carryInf = carry ? fin(carry.inflation, 0) * 100 * 0.25 : 0;
    var infl = r2(clamp(inflRaw + carryInf, -5, 15));
    var polRate = clamp(fin(bankPrev.policyRate, 0.055) + (infl - 2.5) * 0.003, 0.02, 0.12);
    var npl = r3(clamp(0.03 + badRatio * 0.35 + (fin(bankPrev.nplRatio, 0.08) - 0.08) * 0.5, 0.01, 0.35));
    var bankRec = { year: abs, mode: bankPrev.mode || "commercial", modeName: bankPrev.modeName || "商业银行与资本市场体系", deposits: deposits, loans: loans,
      depositGrowth: r3(fin(bankPrev.deposits, 0) > 0 ? deposits / bankPrev.deposits - 1 : 0), loanGrowth: r3(fin(bankPrev.loans, 0) > 0 ? loans / bankPrev.loans - 1 : 0),
      policyRate: r2(polRate), lendingRate: r2(polRate + 0.032), depositRate: r2(Math.max(0.008, polRate - 0.008)), nplRatio: npl, m2: Math.round(deposits * 1.18),
      creditQuota: bankPrev.creditQuota || "指导性信贷规模", govDebtHold: govHold, corpLoans: Math.round(corpLoans), householdLoans: hhLoans, basis: "A", status: "known", method: "当年企业负债/居民收入/政府债务实账汇总" };

    /* 5) 股市：综指取交易所实盘，市值按上市个股股本×现价汇总 */
    var stRow = null;
    try {
      var S = G.stock || {};
      var cos = (root.HX && HX.stock && HX.stock.all) ? HX.stock.all(S) : [];
      var mcapYi = 0, listedN = 0;
      cos.forEach(function (c) {
        if (c.listed > abs || (S.status && S.status[c.id] === "delisted")) return;
        mcapYi += fin(c.sh, 0) * fin(S.px && S.px[c.id], c.px0); listedN++;
      });
      var idxv = (S.idx != null) ? r1(S.idx) : (H.stock.history.length ? H.stock.history[H.stock.history.length - 1].idx : 1000);
      stRow = { year: abs, status: "operating", idx: idxv, marketCap: Math.round(mcapYi * 10000), listed: listedN,
        turnover: Math.round(mcapYi * 10000 * 0.35), pe: 22, note: "当年市场收盘（综指与市值取自交易所实盘）", basis: "A" };
      H.stock.history.push(stRow); H.current.stock = stRow;
    } catch (eS) { stRow = { year: abs, status: "operating", idx: 1000, marketCap: 0, listed: 0, turnover: 0, pe: 22, note: "交易所数据暂缺" }; H.stock.history.push(stRow); }

    /* 6) 世界/外贸：取当年宏观外贸实账（HX.macro），不再沿用上年对象 */
    var MN = (G.macro && G.macro.nation) || {};
    var expW = fin(MN.exports, 0), impW = fin(MN.imports, 0);
    if (!(expW > 0)) expW = Math.round(gdpWan * 0.2);
    if (!(impW > 0)) impW = Math.round(gdpWan * 0.18);
    var pw = prev.world || {};
    var openW = r3(clamp((expW + impW) / Math.max(1, gdpWan), 0.05, 1.2));
    var resRatio = pw.exports > 0 ? fin(pw.reserves, 0) / pw.exports : 1.1;
    var fdiFac = clamp(1 + Math.min(2, fin(G.macro && G.macro.corp && G.macro.corp.fdi, 0) * 0.15) + (openW - 0.42), 0.5, 2.2);
    var worldRec = { openness: openW, exports: Math.round(expW), imports: Math.round(impW), fdi: Math.round(gdpWan * 0.02 * fdiFac),
      reserves: Math.round(expW * resRatio), tradePartners: Math.round(clamp(fin(pw.tradePartners, 40) + (openW > fin(pw.openness, 0.42) ? 1 : 0), 8, 200)), basis: "A", method: "当年宏观外贸实账（HX.macro）" };

    var cpiPrev = prev.cpi || 100;
    var taxSt = { agri: Math.round(rev * 0.05), industry: Math.round(rev * 0.42), commerce: Math.round(rev * 0.26), stateDividend: Math.round(rev * 0.12), other: 0 };
    taxSt.other = Math.round(rev) - taxSt.agri - taxSt.industry - taxSt.commerce - taxSt.stateDividend;
    var rec = { year: abs, basis: "A", method: "游戏内年度结算实账（继承历史口径）", confidence: 0.95,
      gdp: Math.round(natG * 10) / 10, pop: Math.round(natPop * 10) / 10, gdpGrowth: prev.gdp > 0 ? r3(natG / prev.gdp - 1) : 0,
      inflation: r2(infl), cpi: r2(cpiPrev * (1 + infl / 100)), urbanization: r3(prev.urbanization || 0.38), unemployment: (G.macro && G.macro.nation) ? fin(G.macro.nation.unemployment, null) : null,
      status: { unemployment: "known", stock: "known", socialSecurity: "known", privateEconomy: "known" },
      fiscal: { revenue: Math.round(rev), expenditure: Math.round(exp), balance: Math.round(rev - exp), debt: Math.round(debt), debtInterest: Math.round(intP), debtRatio: r3(debt / Math.max(1, gdpWan)),
        taxStructure: taxSt, central: Math.round(rev * 0.36), local: Math.round(rev * 0.64), stateAssets: Math.round(gdpWan * 0.38), govInvestment: Math.round(exp * 0.32), taxIncome: Math.round(natTax) },
      world: worldRec, factions: fList, events: [], leaders: [], institution: "", policyMain: "玩家执政时期", enterprises: entRec, military: milRec, banking: bankRec,
      stock: stRow || (H.current && H.current.stock) || { year: abs, status: "operating", idx: 1000 },
      pev: { decisions: 0, carryFrom: carry ? carry.from : null } };

    /* 7) 玩家决策归档：P.log（kind:"player"，y 为绝对年）与 P.history（y 相对 / absY 绝对）都读；
          G.policy.history 是空数组时照读 P.log，不再被 truthy 挡路 */
    var pevImp = { growth: 0, inflation: 0, fac: {} };
    try {
      var P = G.policy || {}, sy = fin(G.startYear, 2000);
      var rowsP = [];
      (Array.isArray(P.log) ? P.log : []).forEach(function (p) { if (p && p.kind === "player") rowsP.push({ abs: fin(p.y, NaN), text: p.text || "" }); });
      (Array.isArray(P.history) ? P.history : []).forEach(function (p) {
        if (!p || p.kind !== "player") return;
        var a = p.absY !== undefined ? fin(p.absY, NaN) : (fin(p.y, NaN) + sy - 1);
        rowsP.push({ abs: a, text: p.text || p.title || "" });
      });
      var seenP = {};
      rowsP.forEach(function (r, ix) {
        if (!(r.abs === abs)) return;
        var tx = String(r.text || "").replace(/\s+/g, " ").trim();
        if (!tx) return;
        var key = abs + "|" + tx; if (seenP[key]) return; seenP[key] = 1;
        var imp = { growth: 0.004, inflation: 0.004, fac: {} };
        if (/暂停|终止|未通过/.test(tx)) imp = { growth: -0.002, inflation: -0.004, fac: { prag: 0.01 } };
        else if (/预算|拨款|立项|新增|调整|恢复/.test(tx)) imp = { growth: 0.005, inflation: 0.006, fac: { dev: 0.015, prag: 0.01 } };
        if (/民生|教育|医疗|社保|就业|养老|住房/.test(tx)) imp.fac.live = (imp.fac.live || 0) + 0.015;
        if (/环境|生态|污染|水利|绿/.test(tx)) imp.fac.eco = (imp.fac.eco || 0) + 0.012;
        if (/稳定|治安|安全|秩序/.test(tx)) imp.fac.stab = (imp.fac.stab || 0) + 0.012;
        var id = "pev" + abs + "_" + ix;
        if (H.events.some(function (e) { return e.id === id; })) return;
        var ev = { id: id, y: abs, type: "政策", title: tx.slice(0, 34) + (tx.length > 34 ? "…" : ""), cause: "玩家在" + abs + "年作出的执政决策。", process: tx, result: "进入国家年度账本，并计入后续年度的派系支持与政策评估。", long: "记入国家历史档案，作为2000年后历史的一部分，影响后续财政、经济与民生。", impact: imp, tags: ["玩家决策", "政策"], basis: "A", confidence: 1, pev: 1 };
        H.events.push(ev); rec.events.push(id);
        pevImp.growth += imp.growth; pevImp.inflation += imp.inflation;
        for (var fk in imp.fac) pevImp.fac[fk] = (pevImp.fac[fk] || 0) + imp.fac[fk];
        rec.pev.decisions++;
      });
      if (rec.pev.decisions) {
        if (!Array.isArray(H.pevLedger)) H.pevLedger = [];
        H.pevLedger.push({ year: abs, n: rec.pev.decisions, impact: pevImp });
        H.pevCarry = { from: abs, growth: pevImp.growth, inflation: pevImp.inflation, fac: pevImp.fac };
        rec.pev.impact = pevImp;
      }
      if (carry) rec.pev.carryApplied = { from: carry.from, inflation: r2(carryInf), fac: carry.fac };
    } catch (eP) { }

    H.years.push(rec);
    H.events.push({ id: "hev" + H.events.length, y: abs, type: "年度", title: abs + "年度国家账本落档", cause: "年度结算完成。", process: "汇总全国与各省财政、企业、派系、银行与军事数据。", result: "GDP " + yi(rec.gdp) + "，财政收入 " + wan(rec.fiscal.revenue) + "，债务率 " + pct(rec.fiscal.debtRatio) + "。", long: "继续作为后续年度历史基线。", impact: { growth: 0, fac: {} }, tags: ["年度"], basis: "A", confidence: 1 });
    H.events.forEach(function (e) { if (e.y === abs && rec.events.indexOf(e.id) < 0) rec.events.push(e.id); });
    // 更新当前状态
    H.military.history.push(milRec); H.military.current = milRec;
    H.banking.history.push(bankRec); H.banking.current = bankRec;
    H.current.year = abs; H.current.gdp = rec.gdp; H.current.pop = rec.pop; H.current.fiscal = rec.fiscal; H.current.factions = facNow; H.current.world = worldRec;
    H.current.factionTotal = ((G.world && G.world.npcs) || []).filter(function (n) { return n && n.faction && n.status === "active" && n.alive !== false; }).length;
    if (G.military) { G.military.year = abs; G.military.budget = milRec.budget; G.military.activeTroops = milRec.activeTroops; G.military.reserves = milRec.reserves; G.military.equipmentIndex = milRec.equipmentIndex; }
    if (G.intl && G.intl.own) {
      G.intl.own.milSpend = milRec.budget;
      G.intl.own.mil = clamp(50 + milRec.equipmentIndex * 0.3, 40, 92);
    }
    if (G.banking) { G.banking.year = abs; G.banking.deposits = bankRec.deposits; G.banking.loans = bankRec.loans; G.banking.policyRate = bankRec.policyRate; G.banking.lendingRate = bankRec.lendingRate; G.banking.depositRate = bankRec.depositRate; G.banking.nplRatio = bankRec.nplRatio; G.banking.m2 = bankRec.m2; }
    if (reports) reports.push("历史档案：第 " + abs + " 年国家账本已落档。");
  }

  /* ---------------- 旧档补档 ---------------- */
  function migrate(G) {
    if (!G) return null;
    if (G.histsim && G.histsim.z != null) {
      var un = unpackH(G.histsim);
      if (un && un.rev === REV) { G.histsim = un; attachJson(G.histsim); }
      else if (un) { G.histsim = null; }   /* 旧版叙事（REV 不同）：按同一种子重建 */
      else { G.histsim = blankState(); G.histsim.initError = "histsim 压缩存档解包失败"; }
    }
    if (!G.histsim || G.histsim.v !== V || G.histsim.rev !== REV) {
      try { return apply(G); } catch (e) { G.histsim = blankState(); G.histsim.initError = String(e && e.message || e); return G.histsim; }
    }
    var H = G.histsim;
    var oldRows = Object.keys(H.provinces || {}).some(function (key) {
      return (H.provinces[key] || []).some(function (q) { return q.year <= Y1 && q.residentIncome == null; });
    });
    if (oldRows) {
      Object.keys(H.provinces).forEach(function (key) {
        H.provinces[key].forEach(function (q) {
          if (q.year > Y1 || q.residentIncome != null) return;
          q.residentIncome = Math.round(Math.max(fin(q.income, 0) * fin(q.pop, 0), fin(q.gdp, 0) * 7000));
          q.income = r2(q.residentIncome / Math.max(1, q.pop * 10000));
        });
      });
      H.events.forEach(function (ev) {
        if (ev.y === 1996 && ev.title === "国有企业改制与人员分流") {
          ev.process = "由行业公库出资接管关键生产线，其余作坊竞标承接订单。停产厂的职工可凭工龄登记参加转岗培训。";
        }
      });
    }
    attachJson(H);
    return H;
  }
  function install(G) {
    return apply(G);
  }

  /* ============================================================
     历史档案中心 UI（G.screen='history'）
     ============================================================ */
  var CSS_ADDED = false;
  function ensureCss() {
    if (CSS_ADDED || typeof document === "undefined") return;
    CSS_ADDED = true;
    var st = document.createElement("style"); st.id = "histsim-css";
    st.textContent =
      ".hs-wrap{max-width:1120px;margin:0 auto;padding:14px 14px 40px;color:var(--ink,#2b2620)}"
      + ".hs-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}"
      + ".hs-top h2{margin:0;font-size:20px;letter-spacing:.02em}"
      + ".hs-sub{color:var(--ink-3,#7a7466);font-size:12px}"
      + ".hs-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px}"
      + ".hs-tab{border:1px solid rgba(120,100,70,.28);background:#fbf7ef;color:#3b3328;padding:6px 12px;border-radius:999px;font-size:13px;cursor:pointer}"
      + ".hs-tab.on{background:#b05a2a;color:#fff;border-color:#b05a2a}"
      + ".hs-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:10px 0}"
      + ".hs-card{background:#fbf7ef;border:1px solid rgba(120,100,70,.22);border-radius:10px;padding:10px 12px;box-shadow:0 1px 2px rgba(60,40,10,.05)}"
      + ".hs-card b{display:block;font-size:19px;font-variant-numeric:tabular-nums;color:#2f2519}"
      + ".hs-card span{font-size:12px;color:#7a7466}"
      + ".hs-card em{display:block;font-style:normal;font-size:11px;color:#a56a35;margin-top:3px}"
      + ".hs-box{background:#fbf7ef;border:1px solid rgba(120,100,70,.22);border-radius:12px;padding:12px 14px;margin:10px 0}"
      + ".hs-box h3{margin:0 0 8px;font-size:15px}"
      + ".hs-grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}"
      + "@media(max-width:760px){.hs-grid2{grid-template-columns:1fr}.hs-wrap{padding:10px 8px 30px}.hs-cards{grid-template-columns:repeat(2,1fr)}}"
      + ".hs-svg{width:100%;height:auto;display:block}"
      + ".hs-row{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px dashed rgba(120,100,70,.18);font-size:13px}"
      + ".hs-row:last-child{border-bottom:0}"
      + ".hs-yr{flex:0 0 52px;font-weight:600;color:#b05a2a;font-variant-numeric:tabular-nums}"
      + ".hs-tag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:999px;background:rgba(176,90,42,.12);color:#9d4d22;margin-right:5px}"
      + ".hs-tag.g{background:rgba(47,107,79,.12);color:#2f6b4f}.hs-tag.b{background:rgba(60,90,140,.12);color:#3c5a8c}"
      + ".hs-btn{font:inherit;cursor:pointer;border:1px solid rgba(120,100,70,.3);background:#fffdf7;border-radius:8px;padding:3px 9px;font-size:12px;color:#3b3328}"
      + ".hs-btn:hover{background:#f3ead9}"
      + ".hs-link{color:#9d4d22;cursor:pointer;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px}"
      + ".hs-table{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}"
      + ".hs-table th{position:sticky;top:0;background:#f3ead9;text-align:right;padding:6px 8px;border-bottom:1px solid rgba(120,100,70,.3);white-space:nowrap}"
      + ".hs-table th:first-child,.hs-table td:first-child{text-align:left}"
      + ".hs-table td{padding:5px 8px;border-bottom:1px dashed rgba(120,100,70,.15);text-align:right;white-space:nowrap}"
      + ".hs-table tr:hover td{background:rgba(176,90,42,.05)}"
      + ".hs-scroll{max-height:420px;overflow:auto;border:1px solid rgba(120,100,70,.16);border-radius:8px}"
      + ".hs-chips{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}"
      + ".hs-chip{font-size:12px;border:1px solid rgba(120,100,70,.25);background:#fffdf7;padding:3px 9px;border-radius:999px;cursor:pointer}"
      + ".hs-chip.on{background:#2f6b4f;color:#fff;border-color:#2f6b4f}"
      + ".hs-modal{position:fixed;inset:0;background:rgba(30,20,10,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}"
      + ".hs-modal-in{background:#fbf7ef;max-width:760px;width:100%;max-height:82vh;overflow:auto;border-radius:14px;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.25)}"
      + ".hs-kv{display:grid;grid-template-columns:110px 1fr;gap:5px 10px;font-size:13px;margin:8px 0}"
      + ".hs-kv i{font-style:normal;color:#7a7466}.hs-kv b{font-weight:600;word-break:break-word}"
      + ".hs-status{font-size:11px;border-radius:4px;padding:1px 6px;background:#eee5d3;color:#6f624d;margin-left:5px}"
      + ".hs-fbar{height:8px;border-radius:4px;background:#e9dfcc;overflow:hidden;margin:4px 0 2px}.hs-fbar i{display:block;height:100%;border-radius:4px}";
    try { document.head.appendChild(st); } catch (e) { }
  }

  function uiOf(H) { if (!H.ui) H.ui = { tab: "overview", year: Y1, prov: null, query: "", evType: "", entKind: "" }; return H.ui; }
  function setTab(t) { var G = root.G, H = G && G.histsim; if (!H) return; uiOf(H).tab = t; if (typeof root.render === "function") root.render(); }
  function setYear(y) {
    var G = root.G, H = G && G.histsim; if (!H) return;
    var maxY = Math.max(Y1, H.years[H.years.length - 1].year, 2000);
    uiOf(H).year = clamp(fin(y, Y1), Y0, maxY);
    if (uiOf(H).tab === "overview") uiOf(H).tab = "year";
    if (typeof root.render === "function") root.render();
  }
  function setProv(p) { var G = root.G, H = G && G.histsim; if (!H) return; uiOf(H).prov = p; if (typeof root.render === "function") root.render(); }
  function setQuery(q) { var G = root.G, H = G && G.histsim; if (!H) return; uiOf(H).query = String(q || ""); if (typeof root.render === "function") root.render(); }
  function setEvType(t) { var G = root.G, H = G && G.histsim; if (!H) return; var u = uiOf(H); u.evType = (u.evType === t ? "" : t); if (typeof root.render === "function") root.render(); }
  function setEntKind(k) { var G = root.G, H = G && G.histsim; if (!H) return; var u = uiOf(H); u.entKind = (u.entKind === k ? "" : k); if (typeof root.render === "function") root.render(); }
  var MODAL = "";
  function openModal(html) { MODAL = html; if (typeof root.render === "function") root.render(); }
  function closeModal() { MODAL = ""; if (typeof root.render === "function") root.render(); }
  function modalHtml() { return MODAL ? '<div class="hs-modal" onclick="if(event.target===this)HX.histsim.closeModal()"><div class="hs-modal-in">' + MODAL + '</div></div>' : ""; }

  function lineSvg(points, opts) {
    opts = opts || {};
    var w = 520, h = opts.h || 128, pad = { l: 44, r: 12, t: 12, b: 22 };
    var vals = points.map(function (p) { return fin(p.v, 0); });
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mn === mx) { mn -= 1; mx += 1; }
    var span = mx - mn, lo = mn - span * 0.12, hi = mx + span * 0.12;
    if (mn >= 0 && lo < 0) lo = 0;
    if (mx <= 0 && hi > 0) hi = 0;
    var iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    var xy = points.map(function (p, i) { return [pad.l + (points.length <= 1 ? iw / 2 : i * iw / (points.length - 1)), pad.t + ih - (fin(p.v, 0) - lo) / (hi - lo) * ih]; });
    var poly = xy.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    var area = "M" + pad.l + "," + (pad.t + ih) + " L" + xy.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" L") + " L" + (pad.l + iw) + "," + (pad.t + ih) + " Z";
    var color = opts.color || "#b05a2a";
    var fmt = opts.fmt || function (v) { return String(Math.round(v * 10) / 10); };
    var grid = ""; for (var g = 0; g < 3; g++) { var gy = pad.t + ih * g / 2; grid += '<line x1="' + pad.l + '" y1="' + gy + '" x2="' + (w - pad.r) + '" y2="' + gy + '" stroke="rgba(120,100,70,.15)"/>'; }
    var ticks = "";
    if (points.length) {
      var step = Math.max(1, Math.floor(points.length / 5));
      for (var i = 0; i < points.length; i += step) ticks += '<text x="' + xy[i][0].toFixed(0) + '" y="' + (h - 6) + '" font-size="10" fill="#7a7466" text-anchor="middle">' + esc(points[i].t) + '</text>';
      if ((points.length - 1) % step !== 0) { var li = points.length - 1; ticks += '<text x="' + xy[li][0].toFixed(0) + '" y="' + (h - 6) + '" font-size="10" fill="#7a7466" text-anchor="end">' + esc(points[li].t) + '</text>'; }
    }
    var dots = "";
    if (opts.hover) xy.forEach(function (p, i) { dots += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === xy.length - 1 ? 3 : 1.6) + '" fill="' + color + '" opacity="' + (i === xy.length - 1 ? 1 : 0) + '"><title>' + esc(points[i].t) + '：' + esc(fmt(points[i].v)) + '</title></circle>'; });
    return '<svg class="hs-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(opts.aria || "历史走势") + '">'
      + grid + '<path d="' + area + '" fill="' + color + '" opacity=".10"/>'
      + '<polyline points="' + poly + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
      + dots + ticks
      + '<text x="4" y="' + (pad.t + 8) + '" font-size="10" fill="#7a7466">' + esc(fmt(hi)) + '</text>'
      + '<text x="4" y="' + (pad.t + ih) + '" font-size="10" fill="#7a7466">' + esc(fmt(lo)) + '</text></svg>';
  }
  function barSvg(items, opts) {
    opts = opts || {};
    var w = 520, h = opts.h || 110, pad = { l: 8, r: 8, t: 10, b: 24 };
    var mx = 1; items.forEach(function (x) { if (fin(x.v, 0) > mx) mx = fin(x.v, 0); });
    var iw = w - pad.l - pad.r, gap = Math.max(2, iw / items.length * 0.16), bw = (iw - gap * (items.length - 1)) / Math.max(1, items.length);
    var bars = items.map(function (x, i) {
      var bh = Math.max(1, fin(x.v, 0) / mx * (h - pad.t - pad.b));
      var bx = pad.l + i * (bw + gap);
      return '<rect x="' + bx.toFixed(1) + '" y="' + (h - pad.b - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2" fill="' + (x.color || opts.color || "#b05a2a") + '"><title>' + esc(x.t + "：" + (x.tip || x.v)) + '</title></rect>'
        + (i % Math.max(1, Math.ceil(items.length / 6)) === 0 ? '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (h - 8) + '" font-size="9.5" fill="#7a7466" text-anchor="middle">' + esc(x.t) + '</text>' : '');
    }).join("");
    return '<svg class="hs-svg" viewBox="0 0 ' + w + ' ' + h + '">' + bars + '</svg>';
  }
  function statusText(st) { return { known: "已记录", unknown: "未知", not_established: "尚未建立", not_applicable: "不适用", preparing: "筹备中（尚无统一指数）", missing: "数据缺失", init_failed: "初始化失败" }[st] || "已记录"; }
  function badge(src) { return '<span class="hs-tag ' + (src === "A" ? "g" : (src === "B" ? "b" : "")) + '">' + (src === "A" ? "A 实账" : (src === "B" ? "B 推算" : "C 虚构")) + '</span>'; }
  function yearRec(H, y) { for (var i = 0; i < H.years.length; i++) if (H.years[i].year === y) return H.years[i]; return null; }

  function trace(metric, y, prov) {
    var G = root.G, H = G && G.histsim; if (!H) return;
    if (prov) { traceProv(metric, y, prov); return; }
    var yr = yearRec(H, y); if (!yr) return;
    var labels = { gdp: "地区生产总值", pop: "人口", inflation: "通胀率", cpi: "物价指数", urbanization: "城镇化率", unemployment: "失业率",
      revenue: "财政收入", expenditure: "财政支出", balance: "财政收支差额", debt: "政府债务余额", debtInterest: "债务利息", debtRatio: "债务率",
      military: "国防预算", banking: "银行存款", stock: "股票指数", index: "股票指数" };
    var val = null, status = "known";
    if (metric === "gdp") val = yr.gdp; else if (metric === "pop") val = yr.pop; else if (metric === "inflation") val = yr.inflation;
    else if (metric === "cpi") val = yr.cpi; else if (metric === "urbanization") val = yr.urbanization; else if (metric === "unemployment") { val = yr.unemployment; status = yr.status.unemployment; }
    else if (metric === "revenue") val = yr.fiscal.revenue; else if (metric === "expenditure") val = yr.fiscal.expenditure; else if (metric === "balance") val = yr.fiscal.balance;
    else if (metric === "debt") val = yr.fiscal.debt; else if (metric === "debtInterest") val = yr.fiscal.debtInterest; else if (metric === "debtRatio") val = yr.fiscal.debtRatio;
    else if (metric === "military") val = yr.military.budget; else if (metric === "banking") val = yr.banking.deposits; else if (metric === "stock" || metric === "index") { val = yr.stock && yr.stock.idx; status = yr.stock ? yr.stock.status : "missing"; }
    if (status !== "known" || val == null) {
      openModal('<div class="hs-top"><h2>' + y + " 年 · " + esc(labels[metric] || metric) + ' · 全国</h2><button class="hs-btn" onclick="HX.histsim.closeModal()">关闭</button></div>'
        + '<div class="hs-kv"><i>数值状态</i><b>' + statusText(status) + '</b><i>统计层级</i><b>全国合计</b><i>说明</i><b>' + (status === "not_established" ? "该制度/市场在当年尚未建立，因此不显示为 0。" : (status === "preparing" ? "交易所处于筹备阶段，尚无统一指数。" : (status === "not_applicable" ? "该指标在当年制度环境下不适用。" : "当年没有可核实记录，标为未知。"))) + '</b><i>数据属性</i><b>C 虚构模拟</b></div>');
      return;
    }
    var basis = yr.basis || "C";
    openModal('<div class="hs-top"><h2>' + y + " 年 · " + esc(labels[metric] || metric) + ' · 全国</h2><button class="hs-btn" onclick="HX.histsim.closeModal()">关闭</button></div>'
      + '<div class="hs-kv"><i>记录值</i><b>' + esc(fmtMetric(metric, val)) + '</b><i>数值状态</i><b>' + statusText(status) + '</b><i>统计层级</i><b>全国合计（省级分项见地区页）</b>'
      + '<i>数据属性</i><b>' + badge(basis) + ' ' + esc(H.quality[basis] || "") + '</b>'
      + '<i>估算方法</i><b>' + esc(yr.method || "历史模拟") + '</b><i>置信度</i><b>' + Math.round(fin(yr.confidence, 0.72) * 100) + '%</b>'
      + '<i>年度事件</i><b>' + esc((yr.events || []).map(function (id) { var e = H.events.filter(function (x) { return x.id === id; })[0]; return e ? e.title : ""; }).filter(Boolean).join("；") || "无") + '</b>'
      + '<i>关联入口</i><b><button class="hs-btn" onclick="HX.histsim.setYear(' + y + ');HX.histsim.closeModal()">查看 ' + y + ' 年全貌</button></b></div>');
  }
  function traceProv(metric, y, prov) {
    var G = root.G, H = G && G.histsim; if (!H) return;
    var hist = H.provinces[prov] || [];
    var q = hist.filter(function (x) { return x.year === y; })[0];
    var labels = { gdp: "地区生产总值", pop: "常住人口", urbanization: "城镇化率", revenue: "财政收入", expenditure: "财政支出", balance: "收支差额", debt: "政府债务余额", debtRatio: "债务率",
      infrastructure: "基建指数", enterprises: "企业数量", employment: "就业人数", income: "人均收入（万元）", residentIncome: "全省居民总收入", unemployment: "失业率", taxIncome: "企业所得税", cpi: "物价指数" };
    var head = '<div class="hs-top"><h2>' + esc(prov) + ' · ' + y + ' 年 · ' + esc(labels[metric] || metric) + '</h2><button class="hs-btn" onclick="HX.histsim.closeModal()">关闭</button></div>';
    if (!q) { openModal(head + '<div class="hs-kv"><i>数值状态</i><b>无记录</b><i>统计层级</i><b>' + esc(prov) + '（省级）</b><i>说明</i><b>本省该年没有历史行。</b></div>'); return; }
    var val = null, st = "known", extra = "";
    if (metric === "gdp") val = q.gdp; else if (metric === "pop") val = q.pop; else if (metric === "urbanization") val = q.urbanization;
    else if (metric === "revenue") val = q.revenue; else if (metric === "expenditure") val = q.expenditure; else if (metric === "balance") val = q.balance;
    else if (metric === "debt") val = q.debt; else if (metric === "debtRatio") val = q.debtRatio; else if (metric === "infrastructure") val = q.infrastructure;
    else if (metric === "enterprises") val = q.enterprises; else if (metric === "employment") val = q.employment; else if (metric === "income") val = q.income;
    else if (metric === "cpi") val = q.cpi;
    else if (metric === "residentIncome") { val = q.residentIncome != null ? q.residentIncome : Math.round(fin(q.income, 0) * fin(q.pop, 0) * 10000); extra = "全省居民总收入原始账以万元计，人均收入按常住人口折算。"; }
    else if (metric === "taxIncome") { val = q.taxIncome; extra = "与当年本省在营企业实缴税合计同口径。"; }
    else if (metric === "unemployment") { val = q.unemployment; st = (q.status && q.status.unemployment) || (val != null ? "known" : "unknown"); }
    var fmt;
    if (val == null) fmt = "—";
    else if (metric === "gdp") fmt = r1(val) + " 亿元";
    else if (metric === "pop") fmt = r1(val) + " 万人";
    else if (metric === "urbanization" || metric === "debtRatio") fmt = pct(val);
    else if (metric === "unemployment") fmt = r2(val * 100) + "%";
    else if (metric === "income") fmt = r2(val) + " 万元/人";
    else if (metric === "infrastructure" || metric === "enterprises" || metric === "employment" || metric === "income" || metric === "cpi") fmt = r1(val);
    else fmt = wan(val);
    if (val == null || st !== "known") {
      openModal(head + '<div class="hs-kv"><i>数值状态</i><b>' + statusText(st) + '</b><i>统计层级</i><b>' + esc(prov) + '（省级）</b><i>说明</i><b>' + (st === "unknown" ? "该指标在当年没有可核实记录，标为未知。" : "该指标在当年制度环境下不适用。") + '</b><i>数据属性</i><b>' + badge(q.basis || "C") + '</b></div>');
      return;
    }
    openModal(head + '<div class="hs-kv"><i>记录值</i><b>' + esc(fmt) + '</b><i>数值状态</i><b>' + statusText(st) + '</b><i>统计层级</i><b>' + esc(prov) + '（省级，非全国值）</b>'
      + '<i>数据属性</i><b>' + badge(q.basis || "C") + ' ' + esc(H.quality[q.basis || "C"] || "") + '</b><i>估算方法</i><b>' + esc(q.method || "锚定1999账本 + 事件/增长路径递推") + '</b>'
      + '<i>说明</i><b>' + (extra || "本省当年历史行，与全国合计分开记录。") + '</b>'
      + '<i>关联入口</i><b><button class="hs-btn" onclick="HX.histsim.setTab(\'regions\');HX.histsim.setProv(\'' + esc(prov) + '\');HX.histsim.closeModal()">查看 ' + esc(prov) + ' 档案</button></b></div>');
  }
  function fmtMetric(metric, v) {
    if (v == null) return "—";
    if (metric === "gdp") return yi(v);
    if (metric === "pop") return r1(v) + " 万人";
    if (metric === "inflation" || metric === "unemployment") return r2(v) + "%";
    if (metric === "debtRatio") return pct(v);
    if (metric === "cpi") return r1(v);
    if (metric === "urbanization") return pct(v);
    if (metric === "revenue" || metric === "expenditure" || metric === "balance" || metric === "debt" || metric === "debtInterest" || metric === "military") return wan(v);
    if (metric === "banking") return wan(v);
    if (metric === "residentIncome" || metric === "taxIncome") return wan(v);
    if (metric === "income") return "¥" + r1(v) + " 万";
    if (metric === "infrastructure" || metric === "enterprises" || metric === "employment") return r1(v);
    if (metric === "stock" || metric === "index") return r1(v) + " 点";
    return String(v);
  }

  function openEvent(id) {
    var G = root.G, H = G && G.histsim; if (!H) return;
    var e = H.events.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var relPeople = [];
    if (e.leaderId) H.leaders.forEach(function (l) { if (l.id === e.leaderId) relPeople.push(l); });
    var impTxt = "无";
    if (e.impact && Object.keys(e.impact).length) {
      var parts = [];
      if (e.impact.growth != null) parts.push("增长 " + (e.impact.growth >= 0 ? "+" : "") + r3(e.impact.growth * 100) + "%");
      if (e.impact.inflation != null) parts.push("通胀 " + (e.impact.inflation >= 0 ? "+" : "") + r3(e.impact.inflation * 100) + " 个百分点");
      if (e.impact.mil != null) parts.push("军费 " + (e.impact.mil >= 0 ? "+" : "") + r2(e.impact.mil * 100) + "%");
      if (e.impact.bank != null) parts.push("信贷 " + r2(e.impact.bank * 100) + "%");
      if (e.impact.debt != null) parts.push("债务率 " + r2(e.impact.debt * 100) + "%");
      if (e.impact.stock) parts.push("股市开市");
      if (e.impact.fac) { var fp = []; for (var k in e.impact.fac) if (FAC_META[k]) fp.push(FAC_META[k].n + (e.impact.fac[k] >= 0 ? "+" : "") + r2(e.impact.fac[k] * 100)); if (fp.length) parts.push("派系 " + fp.join("、")); }
      if (e.impact.ent) parts.push("企业：" + String(e.impact.ent).slice(0, 20));
      impTxt = parts.join("；") || "参数已登记";
    }
    var whoTxt = relPeople.length ? relPeople.map(function (p) { return esc(p.name + "（" + p.title + "）"); }).join("、") : (e.leaderId ? "见当年在任领导人" : "见年度领导人");
    openModal('<div class="hs-top"><h2>' + e.y + " · " + esc(e.title) + '</h2><button class="hs-btn" onclick="HX.histsim.closeModal()">关闭</button></div>'
      + '<div class="hs-kv"><i>类型</i><b>' + esc(e.type) + ' ' + badge(e.basis || "C") + '</b>'
      + '<i>前因</i><b>' + esc(e.cause || "") + '</b><i>过程</i><b>' + esc(e.process || "") + '</b>'
      + '<i>结果</i><b>' + esc(e.result || "") + '</b><i>长期后果</i><b>' + esc(e.long || "") + '</b>'
      + '<i>影响参数</i><b>' + esc(impTxt) + '</b>'
      + '<i>涉及地区</i><b>' + esc(e.region || "全国") + '</b><i>涉及人物</i><b>' + whoTxt + '</b>'
      + (e.entId ? '<i>涉及企业</i><b><button class="hs-btn" onclick="HX.histsim.openEnterprise(\'' + esc(e.entId) + '\')">查看企业档案</button></b>' : '')
      + '</div>');
  }
  function openPerson(id) {
    var G = root.G, H = G && G.histsim; if (!H) return;
    var p = null;
    H.leaders.forEach(function (x) { if (x.id === id) p = x; });
    if (!p) H.people.forEach(function (x) { if (x.id === id) p = x; });
    if (!p) { try { p = (G.world.npcs || []).filter(function (x) { return x.id === id; })[0]; } catch (e) { } }
    if (!p) return;
    var postList = p.posts || p.career || [];
    if (!postList.length && p.life && p.life.s) postList = p.life.s.filter(function (x) { return x[1] === "post"; }).map(function (x) { return { from: x[0], to: null, title: x[2], place: "" }; });
    var postHtml = postList.length ? postList.map(function (q) { return '<div>' + (q.from || q.y0 || "—") + "—" + (q.to || "今") + " · " + esc(q.title || "") + (q.place ? "（" + esc(q.place) + "）" : "") + '</div>'; }).join("") : '<div>暂无明细履历</div>';
    var stTxt = { active: "在职", retire: "退休", dead: "已故", removed: "被处理/免职" }[p.status] || p.status || "未知";
    var facTxt = (FAC_META[p.faction] && FAC_META[p.faction].n) || p.faction || "—";
    var eduTxt = p.edu || (p.bio && p.bio.edu) || "大学";
    var perf = p.perf || { grade: "乙", score: 75 };
    var relTxt = p.relations ? ((p.relations.mentor ? "引路人：" + p.relations.mentor + "；" : "") + "同派系盟友 " + fin(p.relations.allies, 0) + " 人 · 主要竞争者 " + fin(p.relations.rivals, 0) + " 人" + (p.relations.note ? "（" + p.relations.note + "）" : "")) : ("同派系：" + facTxt);
    var born = fin(p.bornY || (p.bio && p.bio.b), 0);
    openModal('<div class="hs-top"><h2>' + esc(p.name) + ' <span class="hs-sub">' + (p.current || p.status === "active" ? "现任官员档案" : "历史人物档案") + '</span></h2><button class="hs-btn" onclick="HX.histsim.closeModal()">关闭</button></div>'
      + '<div class="hs-kv"><i>生年/年龄</i><b>' + (born ? born + " 年出生 · 2000 年 " + (2000 - born) + " 岁" : "—") + '</b>'
      + '<i>状态</i><b>' + esc(stTxt) + '</b>'
      + '<i>学历</i><b>' + esc(eduTxt) + '</b>'
      + '<i>绩效考核</i><b>' + esc(perf.grade) + ' 等 · ' + fin(perf.score, 0) + ' 分（历次考核综合）</b>'
      + '<i>派系</i><b>' + esc(facTxt) + (p.factionJoin ? " · " + p.factionJoin + " 年加入" : "") + '</b>'
      + '<i>人物关系</i><b>' + esc(relTxt) + '</b>'
      + '<i>最高职务</i><b>' + esc(p.title || "—") + '</b>'
      + '<i>出生地/原籍</i><b>' + esc(p.place || p.home || "—") + '</b>'
      + (p.death ? '<i>去世</i><b>' + p.death.y + " 年（" + (p.death.age != null ? p.death.age : (p.death.y - born)) + " 岁）</b>" : "")
      + (p.retire ? '<i>退休</i><b>' + p.retire.y + " 年（" + (p.retire.age != null ? p.retire.age : (p.retire.y - born)) + " 岁）</b>" : "")
      + '</div><div class="hs-box"><h3>完整履历时间线 ' + badge(p.hist ? "C" : (p.bornY ? "C" : "B")) + '</h3>' + postHtml + '</div>');
  }
  function openEnterprise(id) {
    var G = root.G, H = G && G.histsim; if (!H) return;
    var e = H.enterprises.filter(function (x) { return x.id === id; })[0] || H.legacyEnterprises.filter(function (x) { return x.id === id; })[0];
    if (!e) { openModal('<div class="hs-kv"><b>未找到企业档案（可能为历史已退出企业）</b></div>'); return; }
    var hist = e.hist || [], pts = hist.map(function (x) { return { t: String(x[0]), v: x[1] }; });
    var indTxt = e.industryName || IND_CN[e.industry] || e.industry || "—";
    var ownTxt = { state: "国有企业", collective: "集体企业", private: "民营企业", foreign: "外资企业", jv: "合资企业" }[e.ownershipType] || e.ownershipType || "—";
    var holdTxt = (e.holders || []).map(function (x) { return esc(x.name) + " " + x.pct + "%"; }).join("；") || "—";
    var ended = !!e.ended;
    var head = '<div class="hs-top"><h2>' + esc(e.name) + ' <span class="hs-sub">' + (ended ? "历史企业 · " + e.ended + " 年" + (e.endType === "bankrupt" ? "破产清算" : "被兼并") + "（已退出）" : "在营企业档案") + '</span></h2><button class="hs-btn" onclick="HX.histsim.closeModal()">关闭</button></div>';
    var kv = '<div class="hs-kv"><i>成立年份</i><b>' + e.founded + ' 年' + (ended ? " · " + e.ended + " 年退出" : " · 2000 年经营 " + e.age + " 年") + '</b>'
      + '<i>创始人</i><b>' + esc(e.founder || "—") + '</b><i>所在地</i><b>' + esc(e.prov || "—") + '</b><i>行业</i><b>' + esc(indTxt) + '</b>'
      + '<i>所有制</i><b>' + esc(ownTxt) + '</b>'
      + '<i>企业规模</i><b>' + esc(e.scale || "—") + '</b>'
      + '<i>注册资本</i><b>' + (e.regCap != null ? wan(e.regCap) : "不适用") + '</b>'
      + '<i>主要股东</i><b>' + holdTxt + '</b>';
    if (ended) {
      kv += '<i>1999 年经营数据</i><b>不适用（企业已于 ' + e.ended + ' 年退出，无 1999 年在营数据）</b>'
        + '<i>退出方式</i><b>' + (e.endType === "bankrupt" ? "破产清算" : "被兼并重组") + '</b><i>数据属性</i><b>' + badge("C") + '</b></div>';
    } else {
      kv += '<i>1999 营收</i><b>' + wan(e.rev99) + '</b><i>1999 利润</i><b>' + wan(e.prof99) + '</b><i>1999 员工</i><b>' + (e.emp99 || "—") + ' 人</b>'
        + '<i>1999 负债</i><b>' + wan(e.debt99) + '</b><i>1999 净资产</i><b>' + (e.net99 != null ? wan(e.net99) : "—") + '</b><i>数据属性</i><b>' + badge("C") + '</b></div>';
    }
    openModal(head + kv
      + '<div class="hs-box"><h3>营业收入历史</h3>' + lineSvg(pts, { color: "#2F6B4F", hover: true, fmt: function (v) { return wan(v); } }) + '</div>'
      + '<div class="hs-box"><h3>历年经营明细</h3><div class="hs-scroll"><table class="hs-table"><thead><tr><th>年份</th><th>营收(万)</th><th>利润(万)</th><th>员工</th><th>负债(万)</th><th>资产(万)</th></tr></thead><tbody>'
      + hist.slice(-30).reverse().map(function (x) { return "<tr><td>" + x[0] + "</td><td>" + x[1] + "</td><td>" + x[2] + "</td><td>" + x[3] + "</td><td>" + x[4] + "</td><td>" + x[5] + "</td></tr>"; }).join("")
      + '</tbody></table></div></div>');
  }
  function openYear(y) { setYear(y); }

  function topBar() {
    return '<div class="hs-top"><button class="hs-btn" onclick="closeScreen()">返回</button><h2>国家历史档案中心</h2>'
      + '<span class="hs-sub">1940—1999 六十年历史模拟 · 2000 年继承 · 数据属性 A/B/C</span></div>';
  }
  function tabsHtml(u) {
    var tabs = [["overview", "总览"], ["year", "年度全貌"], ["chronicle", "大事记"], ["finance", "财政债务"], ["factions", "派系权力"], ["people", "人物履历"], ["enterprises", "企业与股市"], ["regions", "地区发展"], ["military", "军事国防"], ["banking", "银行金融"], ["search", "档案检索"]];
    return '<div class="hs-tabs">' + tabs.map(function (t) { return '<button class="hs-tab' + (u.tab === t[0] ? " on" : "") + '" onclick="HX.histsim.setTab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join("") + '</div>';
  }
  function yearChips(u, H, minY) {
    var ys = [1940, 1945, 1949, 1953, 1958, 1960, 1962, 1966, 1970, 1976, 1978, 1982, 1988, 1992, 1995, 1997, 1999, 2000];
    H.years.forEach(function (yr) { if (yr.basis === "A" && ys.indexOf(yr.year) < 0) ys.push(yr.year); });
    return '<div class="hs-chips">' + ys.map(function (y) { return '<button class="hs-chip' + (u.year === y ? " on" : "") + '" onclick="HX.histsim.setYear(' + y + ')">' + y + '</button>'; }).join("") + '</div>';
  }
  function kpi(label, value, sub, metric, y, status, prov) {
    var clk = "";
    if (metric) clk = "HX.histsim.trace('" + metric + "'," + y + (prov ? ",'" + String(prov).replace(/\\/g, "").replace(/'/g, "") + "'" : "") + ")";
    return '<div class="hs-card" title="点击追溯数据来源"><span>' + label + '</span><b>' + (metric ? '<span class="hs-link" onclick="' + clk + '">' + value + '</span>' : value) + '</b>'
      + (sub ? '<em>' + sub + '</em>' : '') + (status ? '<span class="hs-status">' + statusText(status) + '</span>' : '') + '</div>';
  }

  function viewOverview(G, H, u) {
    var last = H.years[H.years.length - 1], first = H.years[0];
    var gdpPts = H.years.map(function (x) { return { t: String(x.year), v: x.gdp }; });
    var debtPts = H.years.map(function (x) { return { t: String(x.year), v: x.fiscal.debtRatio * 100 }; });
    var popPts = H.years.map(function (x) { return { t: String(x.year), v: x.pop }; });
    var facNow = currentFactionStats(G);
    var activeEnts = 0, stateEnts = 0, privEnts = 0, foreignEnts = 0, eRev = 0, eEmp = 0;
    provRows(G).forEach(function (r) { (r.enterprises || []).forEach(function (e) { if (e.status !== "active") return; activeEnts++; if (e.ownershipType === "state") stateEnts++; else if (e.ownershipType === "foreign" || e.ownershipType === "jv") foreignEnts++; else privEnts++; eRev += fin(e.revenue, 0); eEmp += fin(e.employees, 0); }); });
    var h = '<div class="hs-cards">'
      + kpi("1940 年 GDP", yi(first.gdp), "起点：战时经济", "gdp", 1940)
      + kpi("1999 年 GDP", yi(last.gdp), "较 1940 增长 " + r1(last.gdp / Math.max(1, first.gdp)) + " 倍", "gdp", 1999)
      + kpi("1940 年人口", r1(first.pop) + " 万人", "战后恢复前", "pop", 1940)
      + kpi("1999 年人口", r1(last.pop) + " 万人", "城镇化 " + pct(last.urbanization), "pop", 1999)
      + kpi("1999 财政收入", wan(last.fiscal.revenue), "年度收入", "revenue", 1999)
      + kpi("1999 政府债务", wan(last.fiscal.debt), "债务率 " + pct(last.fiscal.debtRatio), "debt", 1999)
      + kpi("1999 国防预算", wan(last.military.budget), "占 GDP " + pct(last.military.gdpShare), "military", 1999)
      + kpi("1999 银行存款", wan(last.banking.deposits), "贷款 " + wan(last.banking.loans), "banking", 1999)
      + kpi("1999 综指", last.stock && last.stock.idx != null ? r1(last.stock.idx) + " 点" : "—", last.stock && last.stock.status !== "operating" ? statusText(last.stock.status) : "上市 " + last.stock.listed + " 家", "stock", 1999, last.stock ? last.stock.status : "missing")
      + kpi("2000 开局在营企业", String(activeEnts) + " 家", "国企 " + stateEnts + " · 民营 " + privEnts + " · 外资/合资 " + foreignEnts, null, 1999)
      + kpi("派系格局", FAC_KEYS.filter(function (k) { return facNow[k].members > 0; }).length + " 派", "发展 " + pct(facNow.dev.powerShare) + " · 稳定 " + pct(facNow.stab.powerShare) + " · 民生 " + pct(facNow.live.powerShare), null, 1999)
      + kpi("历史事件", H.events.length + " 件", H.leaders.length + " 位领导人 · " + H.people.length + " 位干部", null, 1999)
      + '</div>';
    h += '<div class="hs-box"><h3>历史时间线（点年份看当年全貌）</h3>' + yearChips(u, H) + '</div>';
    h += '<div class="hs-grid2">'
      + '<div class="hs-box"><h3>全国 GDP · 1940—1999</h3>' + lineSvg(gdpPts, { color: "#b05a2a", hover: true, aria: "GDP 走势", fmt: function (v) { return yi(v); } }) + '<div class="hs-sub">锚定 2000 开局 GDP ' + yi(last.gdp) + '；' + badge("C") + '</div></div>'
      + '<div class="hs-box"><h3>政府债务率（%）· 1940—1999</h3>' + lineSvg(debtPts, { color: "#3c5a8c", hover: true, aria: "债务率走势", fmt: function (v) { return r1(v) + "%"; } }) + '<div class="hs-sub">1999 年末 ' + pct(last.fiscal.debtRatio) + '，2000 年开局继承；' + badge("C") + '</div></div>'
      + '<div class="hs-box"><h3>人口 · 1940—1999</h3>' + lineSvg(popPts, { color: "#2f6b4f", hover: true, aria: "人口走势", fmt: function (v) { return r1(v) + " 万"; } }) + '<div class="hs-sub">期末人口 ' + r1(last.pop) + ' 万；' + badge("C") + '</div></div>'
      + '<div class="hs-box"><h3>企业部门总营收 · 按年</h3>' + lineSvg(H.enterpriseYears.map(function (x) { return { t: String(x.year), v: x.revenue }; }), { color: "#7a5b8e", hover: true, aria: "企业营收走势", fmt: function (v) { return wan(v); } }) + '<div class="hs-sub">1999 年在营企业 ' + activeEnts + ' 家；' + badge("C") + '</div></div>'
      + '</div>';
    var keyEv = H.events.filter(function (e) { return e.type !== "企业" && e.type !== "年度"; }).slice(-14);
    h += '<div class="hs-box"><h3>历史大事记（关键节点）</h3>' + keyEv.map(function (e) { return '<div class="hs-row"><div class="hs-yr">' + e.y + '</div><div><span class="hs-tag">' + esc(e.type) + '</span><b class="hs-link" onclick="HX.histsim.openEvent(\'' + e.id + '\')">' + esc(e.title) + '</b><div class="hs-sub">' + esc(e.long || e.result || "") + '</div></div></div>'; }).join("") + '</div>';
    h += '<div class="hs-box"><h3>2000 年开局继承证明</h3><div class="hs-sub">1999 年末 GDP ' + yi(last.gdp) + '、人口 ' + r1(last.pop) + ' 万、财政债务 ' + wan(last.fiscal.debt) + '（债务率 ' + pct(last.fiscal.debtRatio) + '）、银行存贷款 ' + wan(last.banking.deposits) + ' / ' + wan(last.banking.loans) + '、国防预算 ' + wan(last.military.budget) + '、综指 ' + (last.stock.idx || "—") + ' 点——全部写入 2000 年开局系统，玩家进入时不是空壳。</div></div>';
    return h;
  }

  function viewYear(G, H, u) {
    var y = u.year, yr = yearRec(H, y);
    if (!yr) {
      var lastY = H.years[H.years.length - 1].year;
      return '<div class="hs-box"><h3>' + y + ' 年</h3><div class="hs-sub">' + (y > lastY ? "该年度尚未落档：2000 年及以后为玩家执政时期，每过完一年由年度结算写入实账（A 级）。" : "该年份不在历史记录范围内。") + '</div>' + yearChips(u, H) + '</div>';
    }
    var h = '<div class="hs-box"><h3>' + y + ' 年 · 国家全貌 ' + badge(yr.basis) + '<span class="hs-sub"> ' + esc(yr.policyMain || "") + '</span></h3>' + yearChips(u, H);
    var lds = yr.leaders && yr.leaders.length ? yr.leaders.map(function (l) { return esc(l.name + "（" + l.title + "）"); }).join("、") : (y >= 1995 ? "现任领导集体" : "—");
    h += '<div class="hs-kv"><i>国家领导人</i><b>' + lds + '</b><i>制度/机构</i><b>' + esc(yr.institution || "战时统制/过渡体制") + '</b><i>主要政策</i><b>' + esc(yr.policyMain || "—") + '</b>'
      + (yr.pev && yr.pev.decisions ? '<i>玩家决策</i><b>本年归档 ' + yr.pev.decisions + ' 项（影响参数已写入事件，并传导至次年派系支持与物价）</b>' : '')
      + (yr.pev && yr.pev.carryApplied ? '<i>上年决策传导</i><b>来自 ' + yr.pev.carryApplied.from + ' 年：通胀 ' + (yr.pev.carryApplied.inflation >= 0 ? "+" : "") + yr.pev.carryApplied.inflation + ' 个百分点' + (yr.pev.carryApplied.fac && Object.keys(yr.pev.carryApplied.fac).length ? '，派系支持调整' : '') + '</b>' : '')
      + '</div>';
    var stk = yr.stock || {}, stkTxt = stk.idx != null ? r1(stk.idx) + " 点" : (stk.status === "preparing" ? "筹备中" : "尚未建立");
    h += '<div class="hs-cards">'
      + kpi("GDP", yi(yr.gdp), "同比 " + (yr.gdpGrowth * 100).toFixed(1) + "%", "gdp", y)
      + kpi("人口", r1(yr.pop) + " 万人", "城镇化 " + pct(yr.urbanization), "pop", y)
      + kpi("通胀率", r2(yr.inflation) + "%", "CPI " + r1(yr.cpi), "inflation", y)
      + kpi("失业率", yr.unemployment != null ? r2(yr.unemployment) + "%" : "—", yr.status.unemployment === "known" ? "" : statusText(yr.status.unemployment), "unemployment", y, yr.status.unemployment)
      + kpi("财政收入", wan(yr.fiscal.revenue), "中央 " + pct(yr.fiscal.revenue ? yr.fiscal.central / yr.fiscal.revenue : 0), "revenue", y)
      + kpi("财政支出", wan(yr.fiscal.expenditure), "差额 " + wan(yr.fiscal.balance), "expenditure", y)
      + kpi("政府债务", wan(yr.fiscal.debt), "债务率 " + pct(yr.fiscal.debtRatio), "debt", y)
      + kpi("国防预算", wan(yr.military.budget), "现役 " + r1(yr.military.activeTroops) + " 万", "military", y)
      + kpi("银行存款", wan(yr.banking.deposits), "贷款 " + wan(yr.banking.loans), "banking", y)
      + kpi("股票指数", stkTxt, stk.status === "operating" ? "上市 " + stk.listed + " 家" : statusText(stk.status || "missing"), "stock", y, stk.status || "missing")
      + '</div>';
    // 本年事件（按 id 与标题去重，避免年度账本与事件重复列出）
    var seenEv = {}, evs = [];
    H.events.filter(function (e) { return e.y === y; }).forEach(function (e) { if (seenEv[e.id] || seenEv[e.title]) return; seenEv[e.id] = 1; seenEv[e.title] = 1; evs.push(e); });
    h += '<div class="hs-box"><h3>本年事件（' + evs.length + ' 件）</h3>' + (evs.length ? evs.map(function (e) { return '<div class="hs-row"><div class="hs-yr">' + e.y + '</div><div><span class="hs-tag">' + esc(e.type) + '</span><b class="hs-link" onclick="HX.histsim.openEvent(\'' + e.id + '\')">' + esc(e.title) + '</b><div class="hs-sub">' + esc(e.result || "") + '</div></div></div>'; }).join("") : '<div class="hs-sub">本年无收录大事。</div>') + '</div>';
    // prov snapshot
    var prows = provRows(G).map(function (row) {
      var q = (H.provinces[row.name] || []).filter(function (x) { return x.year === y; })[0]; if (!q) return "";
      var my = row.name === (u.prov || "");
      return '<tr' + (my ? ' style="background:rgba(176,90,42,.10)"' : '') + '><td><span class="hs-link" onclick="HX.histsim.setTab(\'regions\');HX.histsim.setProv(\'' + esc(row.name) + '\')">' + esc(row.name) + '</span></td><td>' + r1(q.gdp) + '</td><td>' + r1(q.pop) + '</td><td>' + pct(q.urbanization) + '</td><td>' + wan(q.revenue) + '</td><td>' + wan(q.debt) + '</td><td>' + pct(q.debtRatio) + '</td><td>' + r1(q.infrastructure) + '</td><td>' + q.enterprises + '</td></tr>';
    }).join("");
    h += '<div class="hs-box"><h3>省级分项 · ' + y + ' 年</h3><div class="hs-scroll"><table class="hs-table"><thead><tr><th>省份</th><th>GDP(亿元)</th><th>人口(万人)</th><th>城镇化</th><th>财政收入</th><th>债务</th><th>债务率</th><th>基建</th><th>企业数</th></tr></thead><tbody>' + prows + '</tbody></table></div></div>';
    return h;
  }

  function viewChronicle(G, H, u) {
    var types = {}; H.events.forEach(function (e) { types[e.type] = (types[e.type] || 0) + 1; });
    var h = '<div class="hs-box"><h3>大事记（' + H.events.length + ' 件）</h3><div class="hs-chips">'
      + '<button class="hs-chip' + (!u.evType ? " on" : "") + '" onclick="HX.histsim.setEvType(\'\')">全部</button>'
      + Object.keys(types).map(function (t) { return '<button class="hs-chip' + (u.evType === t ? " on" : "") + '" onclick="HX.histsim.setEvType(\'' + esc(t) + '\')">' + esc(t) + ' ' + types[t] + '</button>'; }).join("") + '</div>';
    var list = H.events.filter(function (e) { return !u.evType || e.type === u.evType; });
    h += '<div class="hs-scroll" style="max-height:560px">' + list.slice().reverse().map(function (e) {
      return '<div class="hs-row"><div class="hs-yr"><span class="hs-link" onclick="HX.histsim.setYear(' + e.y + ')">' + e.y + '</span></div><div style="flex:1"><span class="hs-tag">' + esc(e.type) + '</span><b class="hs-link" onclick="HX.histsim.openEvent(\'' + e.id + '\')">' + esc(e.title) + '</b>' + badge(e.basis || "C")
        + '<div class="hs-sub">' + esc(e.cause || "") + ' → ' + esc(e.result || "") + '</div></div></div>';
    }).join("") + '</div></div>';
    return h;
  }

  function viewFinance(G, H, u) {
    var sel = yearRec(H, u.year) || H.years[H.years.length - 1];
    var h = '<div class="hs-box"><h3>历年财政与债务 · 点年份追溯</h3>' + yearChips(u, H);
    h += '<div class="hs-grid2"><div><h4 style="font-size:13px;margin:4px 0">财政收入</h4>' + lineSvg(H.years.map(function (x) { return { t: String(x.year), v: x.fiscal.revenue }; }), { color: "#2f6b4f", hover: true, fmt: function (v) { return wan(v); } }) + '</div>'
      + '<div><h4 style="font-size:13px;margin:4px 0">债务率（%）</h4>' + lineSvg(H.years.map(function (x) { return { t: String(x.year), v: x.fiscal.debtRatio * 100 }; }), { color: "#3c5a8c", hover: true, fmt: function (v) { return r1(v) + "%"; } }) + '</div></div>';
    h += '<div class="hs-scroll" style="max-height:430px"><table class="hs-table"><thead><tr><th>年份</th><th>财政收入</th><th>财政支出</th><th>收支差额</th><th>债务余额</th><th>债务率</th><th>利息</th><th>中央占比</th><th>农业税</th><th>工商业税</th><th>国企上缴</th></tr></thead><tbody>'
      + H.years.slice().reverse().map(function (x) {
        var f = x.fiscal, t = f.taxStructure || {};
        return '<tr><td><span class="hs-link" onclick="HX.histsim.setYear(' + x.year + ');HX.histsim.setTab(\'year\')">' + x.year + '</span></td>'
          + '<td><span class="hs-link" onclick="HX.histsim.trace(\'revenue\',' + x.year + ')">' + wan(f.revenue) + '</span></td>'
          + '<td><span class="hs-link" onclick="HX.histsim.trace(\'expenditure\',' + x.year + ')">' + wan(f.expenditure) + '</span></td>'
          + '<td><span class="hs-link" onclick="HX.histsim.trace(\'balance\',' + x.year + ')">' + wan(f.balance) + '</span></td>'
          + '<td><span class="hs-link" onclick="HX.histsim.trace(\'debt\',' + x.year + ')">' + wan(f.debt) + '</span></td>'
          + '<td><span class="hs-link" onclick="HX.histsim.trace(\'debtRatio\',' + x.year + ')">' + pct(f.debtRatio) + '</span></td>'
          + '<td>' + wan(f.debtInterest) + '</td><td>' + pct(f.revenue ? f.central / f.revenue : 0) + '</td><td>' + wan(t.agri) + '</td><td>' + wan(t.industry) + '</td><td>' + wan(t.stateDividend) + '</td></tr>';
      }).join("") + '</tbody></table></div></div>';
    h += '<div class="hs-box"><h3>' + sel.year + ' 年财政结构</h3><div class="hs-cards">'
      + kpi("收入", wan(sel.fiscal.revenue), "税收结构见下", "revenue", sel.year)
      + kpi("支出", wan(sel.fiscal.expenditure), "含利息 " + wan(sel.fiscal.debtInterest), "expenditure", sel.year)
      + kpi("债务余额", wan(sel.fiscal.debt), "债务率 " + pct(sel.fiscal.debtRatio), "debt", sel.year)
      + kpi("国有资产", wan(sel.fiscal.stateAssets), "政府投资 " + wan(sel.fiscal.govInvestment), null, sel.year)
      + '</div><div class="hs-grid2"><div>' + barSvg([
        { t: "农业税", v: sel.fiscal.taxStructure.agri, tip: wan(sel.fiscal.taxStructure.agri) },
        { t: "工商业税", v: sel.fiscal.taxStructure.industry, tip: wan(sel.fiscal.taxStructure.industry) },
        { t: "商业税", v: sel.fiscal.taxStructure.commerce, tip: wan(sel.fiscal.taxStructure.commerce) },
        { t: "国企上缴", v: sel.fiscal.taxStructure.stateDividend, tip: wan(sel.fiscal.taxStructure.stateDividend) },
        { t: "其他", v: sel.fiscal.taxStructure.other, tip: wan(sel.fiscal.taxStructure.other) }
      ], { color: "#b05a2a" }) + '<div class="hs-sub">税收结构（悬停柱看数额）</div></div><div class="hs-sub">中央与地方：中央 ' + wan(sel.fiscal.central) + ' · 地方 ' + wan(sel.fiscal.local) + '；债务余额与财政收支满足：本年债务 = 上年债务×(1+利率)−本年结余，1999 年末余额精确继承为 2000 年开局债务底账。</div></div></div>';
    return h;
  }

  function viewFactions(G, H, u) {
    var facNow = currentFactionStats(G);
    var h = '<div class="hs-box"><h3>当前派系格局（按中央职位与在册干部加权计算）</h3><div class="hs-cards">'
      + FAC_KEYS.map(function (k) { var c = facNow[k], m = FAC_META[k]; return '<div class="hs-card" style="border-top:3px solid ' + m.color + '"><span>' + m.n + ' <code style="font-size:10px;color:#8a7f6c">' + esc(m.id) + '</code></span><b>' + (c ? pct(c.powerShare) : "0%") + '</b><em>成员 ' + (c ? c.members : 0) + ' · 影响力 ' + (c ? c.influence : 0) + ' · 支持率 ' + (c ? pct(c.supportRate) : "0%") + '</em></div>'; }).join("") + '</div>';
    h += '<div class="hs-grid2">' + FAC_KEYS.map(function (k) {
      var m = FAC_META[k], c = facNow[k], opening = H.factions[k].current, fh = (H.factions[k] && H.factions[k].history) || [];
      var pts = fh.map(function (x) { return { t: String(x.year), v: (x.powerShare != null ? x.powerShare : x.share) * 100 }; });
      var y99 = fh.length ? fh[fh.length - 1] : null;
      return '<div class="hs-box" style="border-top:3px solid ' + m.color + '"><h3>' + m.n + ' <span class="hs-sub">编号 ' + esc(m.id) + '</span> ' + badge("C") + '</h3>'
        + '<div class="hs-kv"><i>派系编号</i><b>' + esc(m.id) + '</b><i>成立时间</i><b>' + m.founded + ' 年</b>'
        + '<i>意识形态</i><b>' + esc(m.ideology || "") + '</b><i>核心利益</i><b>' + esc(m.interests || "") + '</b>'
        + '<i>核心理念</i><b>' + esc(m.core) + '</b>'
        + '<i>组织基础</i><b>' + esc(m.base) + '</b><i>地方基础</i><b>' + esc(m.local) + '</b>'
        + '<i>历史背景</i><b>' + esc(m.origin) + '</b><i>现任/历史领导</i><b>' + esc((fh[fh.length - 1] && fh[fh.length - 1].leader) || m.leader) + '</b>'
        + '<i>1999→2000 成员衔接</i><b>1999 年末在册 ' + (y99 ? y99.members : "—") + ' 人 → 2000 开局 ' + (opening ? opening.members + " 人" : "—") + '</b>'
        + '<i>实际权力占比</i><b>' + pct(c ? c.powerShare : 0) + '（按职级与中枢职位加权）</b></div>'
        + lineSvg(pts, { color: m.color, h: 88, hover: true, fmt: function (v) { return r1(v) + "%"; } }) + '</div>';
    }).join("") + '</div>';
    h += '<div class="hs-box"><h3>派系关系与竞争合作记录 <span class="hs-sub">按历年事件冲击逐年生变，不是静态占位</span></h3>' + Object.keys(H.factions).map(function (k) {
      var rels = H.factions[k].relations.filter(function (r) { return k < r.b; });
      return rels.map(function (r) {
        var hp = (r.history || []).map(function (x) { return { t: String(x.year), v: x.score }; });
        return '<div class="hs-row"><div class="hs-yr">' + FAC_META[r.a].n.slice(0, 2) + '×' + FAC_META[r.b].n.slice(0, 2) + '</div><div style="flex:1"><span class="hs-tag ' + (r.score > 0.05 ? "g" : (r.score < -0.05 ? "b" : "")) + '">' + r.label + '</span>当前指数 <b>' + r.score.toFixed(2) + '</b>'
          + (hp.length > 1 ? lineSvg(hp, { color: r.score >= 0 ? "#2F6B4F" : "#B03A2E", h: 64, hover: true, fmt: function (v) { return r2(v); } }) : '')
          + (r.log.length ? '<div class="hs-sub">' + r.log.map(function (l) { return l.year + " " + l.type + "：" + esc(l.text); }).join("；") + '</div>' : '<div class="hs-sub">暂无台账冲击</div>') + '</div></div>';
      }).join("");
    }).join("") + '</div>';
    h += '<div class="hs-box"><h3>派系分合与角力台账（由历年事件派系冲击生成，共 ' + H.facLedger.length + ' 条）</h3>' + H.facLedger.map(function (l) { return '<div class="hs-row"><div class="hs-yr">' + l.year + '</div><div><span class="hs-tag">' + esc(l.type) + '</span>' + esc(l.text) + '</div></div>'; }).join("") + '</div>';
    return h;
  }

  function viewPeople(G, H, u) {
    var h = '<div class="hs-box"><h3>历任国家领导人（1940—1999 及 2000 现任）</h3><div class="hs-scroll" style="max-height:300px"><table class="hs-table"><thead><tr><th>姓名</th><th>生年</th><th>任期</th><th>最高职务</th><th>派系</th><th>学历</th><th>2000 状态</th></tr></thead><tbody>'
      + H.leaders.map(function (p) { return '<tr><td><span class="hs-link" onclick="HX.histsim.openPerson(\'' + esc(p.id) + '\')">' + esc(p.name) + '</span></td><td>' + (p.bornY || "—") + '</td><td>' + p.termFrom + '—' + p.termTo + '</td><td>' + esc(p.title) + '</td><td>' + esc((FAC_META[p.faction] && FAC_META[p.faction].n) || p.faction) + '</td><td>' + esc(p.edu || "大学") + '</td><td>' + esc({ active: "在职", retire: "退休", dead: "已故", removed: "被处理" }[p.status] || p.status) + '</td></tr>'; }).join("")
      + '</tbody></table></div></div>';
    var cur = (G.world.npcs || []).filter(function (n) { return n && !n.hist && n.status === "active" && (n.tier === "state" || n.tier === "nation") && n.level >= 4; }).slice(0, 30);
    h += '<div class="hs-box"><h3>2000 年开局重要官员（' + cur.length + ' 位可查）</h3><div class="hs-scroll" style="max-height:280px"><table class="hs-table"><thead><tr><th>姓名</th><th>生年/年龄</th><th>职务</th><th>派系</th><th>任职起始</th></tr></thead><tbody>'
      + cur.map(function (n) { var born = n.bornY || (n.bio && n.bio.b) || "—"; return '<tr><td><span class="hs-link" onclick="HX.histsim.openPerson(\'' + esc(n.id) + '\')">' + esc(n.name) + '</span></td><td>' + born + ' / ' + n.age + '</td><td>' + esc(n.title) + '</td><td>' + esc((FAC_META[n.faction] && FAC_META[n.faction].n) || n.faction) + '</td><td>' + (n.factionJoin || "—") + '</td></tr>'; }).join("")
      + '</tbody></table></div></div>';
    var hp = H.people.slice(0, 72);
    h += '<div class="hs-box"><h3>历史干部名册（' + H.people.length + ' 位，完整履历可点开）</h3><div class="hs-scroll" style="max-height:380px"><table class="hs-table"><thead><tr><th>姓名</th><th>生年</th><th>入仕</th><th>最高职务</th><th>派系</th><th>学历</th><th>绩效</th><th>状态</th></tr></thead><tbody>'
      + hp.map(function (p) { var first = p.posts && p.posts[0]; return '<tr><td><span class="hs-link" onclick="HX.histsim.openPerson(\'' + esc(p.id) + '\')">' + esc(p.name) + '</span></td><td>' + p.bornY + '</td><td>' + (first ? first.from : "—") + '</td><td>' + esc(p.title) + '</td><td>' + esc((FAC_META[p.faction] && FAC_META[p.faction].n) || p.faction) + '</td><td>' + esc(p.edu || "—") + '</td><td>' + esc((p.perf && p.perf.grade) || "—") + '</td><td>' + esc({ active: "在职", retire: "退休", dead: "已故", removed: "被处理" }[p.status] || p.status) + '</td></tr>'; }).join("")
      + '</tbody></table></div></div>';
    return h;
  }

  function viewEnterprises(G, H, u) {
    var active = H.enterprises || [], legacy = H.legacyEnterprises || [];
    var list = active.filter(function (e) { return !u.entKind || e.ownershipType === u.entKind; });
    var totalEmp = 0, totalRev = 0, totalProf = 0; active.forEach(function (e) { totalEmp += e.emp99; totalRev += e.rev99; totalProf += e.prof99; });
    var oldest = active.slice().sort(function (a, b) { return a.founded - b.founded; })[0];
    var h = '<div class="hs-cards">'
      + kpi("2000 在营企业", active.length + " 家", "国企 " + active.filter(function (e) { return e.ownershipType === "state"; }).length + " · 民营 " + active.filter(function (e) { return e.ownershipType === "private"; }).length, null, 1999)
      + kpi("1999 总营收", wan(totalRev), "利润 " + wan(totalProf), null, 1999)
      + kpi("1999 职工", totalEmp + " 人", "企业均 " + Math.round(totalEmp / Math.max(1, active.length)) + " 人", null, 1999)
      + kpi("历史已退出企业", legacy.length + " 家", "破产/兼并留档", null, 1999)
      + kpi("最早成立在营企业", oldest ? oldest.founded + " 年" : "—", oldest ? oldest.name : "", null, 1999)
      + '</div>';
    h += '<div class="hs-box"><h3>企业部门年度汇总（点年份看全貌）</h3>' + lineSvg(H.enterpriseYears.map(function (x) { return { t: String(x.year), v: x.revenue }; }), { color: "#7a5b8e", hover: true, fmt: function (v) { return wan(v); } })
      + '<div class="hs-sub">1999 年：在营 ' + H.enterpriseYears[NY - 1].active + ' 家 · 营收 ' + wan(H.enterpriseYears[NY - 1].revenue) + ' · 利润 ' + wan(H.enterpriseYears[NY - 1].profit) + ' · 职工 ' + H.enterpriseYears[NY - 1].employees + ' 人；' + badge("C") + '</div></div>';
    var st = H.stock.history || [];
    var stPts = st.filter(function (x) { return x.idx != null; }).map(function (x) { return { t: String(x.year), v: x.idx }; });
    h += '<div class="hs-box"><h3>股票市场历史（1990 筹备 / 1991 开市）</h3>';
    h += '<div class="hs-grid2"><div>' + lineSvg(stPts, { color: "#b05a2a", hover: true, fmt: function (v) { return r1(v) + " 点"; } }) + '<div class="hs-sub">1990 年前：' + statusText("not_established") + '；1990 年筹备（尚无统一指数）；1991—1999 年指数、市值、上市家数如下；2000 开局综指 1000 点。</div></div>'
      + '<div class="hs-scroll" style="max-height:180px"><table class="hs-table"><thead><tr><th>年份</th><th>状态</th><th>指数</th><th>市值</th><th>上市</th></tr></thead><tbody>'
      + st.filter(function (x) { return x.year >= 1988; }).map(function (x) { return '<tr><td>' + x.year + '</td><td>' + (x.status === "operating" ? "运行" : (x.status === "preparing" ? "筹备（尚无统一指数）" : "尚未建立")) + '</td><td>' + (x.idx != null ? x.idx : "不适用") + '</td><td>' + (x.marketCap != null ? wan(x.marketCap) : "不适用") + '</td><td>' + (x.listed || (x.status === "operating" ? "—" : "不适用")) + '</td></tr>'; }).join("") + '</tbody></table></div></div></div>';
    var kinds = [["", "全部"], ["state", "国有"], ["collective", "集体"], ["private", "民营"], ["foreign", "外资"], ["jv", "合资"]];
    h += '<div class="hs-box"><h3>在营企业名册（按成立年份）<span class="hs-sub"> 点击看完整经营年表（含股东、注册资本、规模、净资产）</span></h3><div class="hs-chips">' + kinds.map(function (k) { return '<button class="hs-chip' + (u.entKind === k[0] ? " on" : "") + '" onclick="HX.histsim.setEntKind(\'' + k[0] + '\')">' + k[1] + '</button>'; }).join("") + '</div>';
    h += '<div class="hs-scroll" style="max-height:420px"><table class="hs-table"><thead><tr><th>企业</th><th>成立</th><th>行业</th><th>规模</th><th>所有制</th><th>营收(万)</th><th>利润(万)</th><th>员工</th><th>净资产(万)</th></tr></thead><tbody>'
      + list.slice().sort(function (a, b) { return a.founded - b.founded; }).slice(0, 160).map(function (e) { return '<tr><td><span class="hs-link" onclick="HX.histsim.openEnterprise(\'' + esc(e.id.replace(/'/g, "\\'")) + '\')">' + esc(e.name) + '</span></td><td>' + e.founded + '</td><td>' + esc(e.industryName || IND_CN[e.industry] || e.industry) + '</td><td>' + esc(e.scale || "—") + '</td><td>' + esc({ state: "国有", collective: "集体", private: "民营", foreign: "外资", jv: "合资" }[e.ownershipType] || e.ownershipType) + '</td><td>' + e.rev99 + '</td><td>' + e.prof99 + '</td><td>' + e.emp99 + '</td><td>' + (e.net99 != null ? e.net99 : "—") + '</td></tr>'; }).join("")
      + '</tbody></table></div></div>';
    if (legacy.length) h += '<div class="hs-box"><h3>历史已退出企业（破产 / 兼并）</h3><div class="hs-scroll" style="max-height:220px"><table class="hs-table"><thead><tr><th>企业</th><th>成立</th><th>退出</th><th>方式</th><th>行业</th><th>所在地</th><th>创始人</th></tr></thead><tbody>'
      + legacy.map(function (e) { return '<tr><td><span class="hs-link" onclick="HX.histsim.openEnterprise(\'' + esc(e.id.replace(/'/g, "\\'")) + '\')">' + esc(e.name) + '</span></td><td>' + e.founded + '</td><td>' + e.ended + '</td><td>' + (e.endType === "bankrupt" ? "破产清算" : "被兼并") + '</td><td>' + esc(e.industryName || IND_CN[e.industry] || e.industry) + '</td><td>' + esc(e.prov) + '</td><td>' + esc(e.founder) + '</td></tr>'; }).join("") + '</tbody></table></div></div>';
    return h;
  }

  function viewRegions(G, H, u) {
    var rows = provRows(G);
    var prov = u.prov || (rows[0] && rows[0].name) || "";
    var hist = H.provinces[prov] || [];
    var h = '<div class="hs-box"><h3>省级历史档案（1940—1999，共 ' + rows.length + ' 个省级区域）</h3><div class="hs-chips">'
      + rows.map(function (r) { return '<button class="hs-chip' + (r.name === prov ? " on" : "") + '" onclick="HX.histsim.setProv(\'' + esc(r.name) + '\')">' + esc(r.name) + '</button>'; }).join("") + '</div>';
    if (hist.length) {
      var q99 = hist[hist.length - 1], q40 = hist[0];
      var resInc = q99.residentIncome != null ? q99.residentIncome : Math.round(fin(q99.income, 0) * fin(q99.pop, 0) * 10000);
      h += '<div class="hs-cards">'
        + kpi(prov + " · 1999 GDP", r1(q99.gdp) + " 亿", "1940 为 " + r1(q40.gdp) + " 亿", "gdp", 1999, null, prov)
        + kpi("人口", r1(q99.pop) + " 万", "1940 为 " + r1(q40.pop) + " 万", "pop", 1999, null, prov)
        + kpi("城镇化", pct(q99.urbanization), "1940 为 " + pct(q40.urbanization), "urbanization", 1999, null, prov)
        + kpi("财政收入", wan(q99.revenue), "1940 为 " + wan(q40.revenue), "revenue", 1999, null, prov)
        + kpi("政府债务", wan(q99.debt), "债务率 " + pct(q99.debtRatio), "debt", 1999, null, prov)
        + kpi("企业所得税", wan(q99.taxIncome), "在营企业实缴合计", "taxIncome", 1999, null, prov)
        + kpi("居民总收入", wan(resInc), "全省口径（万元）", "residentIncome", 1999, null, prov)
        + kpi("人均收入", r2(q99.income) + " 万元/人", "1940 年 " + r2(q40.income) + " 万元/人", "income", 1999, null, prov)
        + kpi("失业率", q99.unemployment != null ? r3(q99.unemployment * 100) + "%" : "—", q99.status && q99.status.unemployment === "known" ? "已记录" : statusText((q99.status && q99.status.unemployment) || "unknown"), "unemployment", 1999, (q99.status && q99.status.unemployment) || "unknown", prov)
        + kpi("基建指数", r1(q99.infrastructure), "教育 " + r1(q99.education) + " · 医疗 " + r1(q99.health), "infrastructure", 1999, null, prov)
        + kpi("企业数量", q99.enterprises + " 家", "就业 " + q99.employment + " 人", "enterprises", 1999, null, prov)
        + '</div>';
      h += '<div class="hs-grid2">'
        + '<div class="hs-box"><h3>' + esc(prov) + ' GDP</h3>' + lineSvg(hist.map(function (q) { return { t: String(q.year), v: q.gdp }; }), { color: "#b05a2a", hover: true, fmt: function (v) { return yi(v); } }) + '</div>'
        + '<div class="hs-box"><h3>' + esc(prov) + ' 人口（万人）与城镇化</h3>' + lineSvg(hist.map(function (q) { return { t: String(q.year), v: q.pop }; }), { color: "#2f6b4f", hover: true, fmt: function (v) { return r1(v) + " 万"; } }) + '<div class="hs-sub">1999 城镇化 ' + pct(q99.urbanization) + '，较 1940 '+pct(q40.urbanization)+' 提升 ' + r1((q99.urbanization - q40.urbanization) * 100) + ' 个百分点</div></div>'
        + '<div class="hs-box"><h3>' + esc(prov) + ' 财政收支与债务率</h3>' + lineSvg(hist.map(function (q) { return { t: String(q.year), v: q.debtRatio * 100 }; }), { color: "#3c5a8c", hover: true, fmt: function (v) { return r1(v) + "%"; } }) + '</div>'
        + '<div class="hs-box"><h3>' + esc(prov) + ' 基础设施建设指数</h3>' + lineSvg(hist.map(function (q) { return { t: String(q.year), v: q.infrastructure }; }), { color: "#7a5b8e", hover: true, fmt: function (v) { return r1(v); } }) + '</div>'
        + '</div>';
      h += '<div class="hs-box"><h3>' + esc(prov) + ' 历年发展明细</h3><div class="hs-scroll" style="max-height:360px"><table class="hs-table"><thead><tr><th>年份</th><th>GDP(亿元)</th><th>人口(万人)</th><th>城镇化</th><th>基建</th><th>企业</th><th>就业</th><th>人均收入(万)</th><th>财政收入</th><th>支出</th><th>债务</th><th>债务率</th></tr></thead><tbody>'
        + hist.slice().reverse().map(function (q) { return '<tr><td><span class="hs-link" onclick="HX.histsim.setYear(' + q.year + ');HX.histsim.setTab(\'year\')">' + q.year + '</span></td><td>' + r1(q.gdp) + '</td><td>' + r1(q.pop) + '</td><td>' + pct(q.urbanization) + '</td><td>' + r1(q.infrastructure) + '</td><td>' + q.enterprises + '</td><td>' + q.employment + '</td><td>' + r1(q.income) + '</td><td>' + wan(q.revenue) + '</td><td>' + wan(q.expenditure) + '</td><td>' + wan(q.debt) + '</td><td>' + pct(q.debtRatio) + '</td></tr>'; }).join("") + '</tbody></table></div></div>';
    }
    // 行政区划层级（省—市—县—乡镇）
    var J = G.juris || {};
    function tierRows(k) { var g = J[k]; return (g && g.list) || []; }
    var cityL = tierRows("city"), countyL = tierRows("county"), townL = tierRows("town");
    h += '<div class="hs-box"><h3>行政区划层级（2000 开局在册）</h3>'
      + '<div class="hs-cards">'
      + kpi("省级单位", rows.length + " 个", "省 / 自治区 / 直辖市", null, 1999)
      + kpi("地级市（在册）", cityL.length + " 个", "市管县体制", null, 1999)
      + kpi("县（区）", countyL.length + " 个", "含县级市", null, 1999)
      + kpi("乡镇（街道）", townL.length + " 个", "基层行政区", null, 1999)
      + '</div>'
      + '<div class="hs-scroll" style="max-height:240px"><table class="hs-table"><thead><tr><th>名称</th><th>层级</th><th>GDP(亿元)</th><th>人口(万人)</th><th>综合指数</th></tr></thead><tbody>'
      + cityL.concat(countyL).concat(townL).map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td>' + ({ city: "地级市", county: "县（区）", town: "乡镇（街道）" }[x.tier] || esc(x.tier || "")) + '</td><td>' + r1(x.gdp) + '</td><td>' + r1(x.pop) + '</td><td>' + r1(x.total) + '</td></tr>'; }).join("")
      + '</tbody></table></div><div class="hs-sub">层级：省 → 地级市 → 县（区）→ 乡镇（街道）。上表为 2000 开局在册地方单位的当年实账；省级 60 年序列见上。</div></div>';
    if (H.adminHistory && H.adminHistory.length) {
      h += '<div class="hs-box"><h3>行政区划变迁 ' + badge("C") + '</h3>' + H.adminHistory.map(function (a) { return '<div class="hs-row"><div class="hs-yr">' + a.year + '</div><div>' + esc(a.text) + '</div></div>'; }).join("") + '</div>';
    }
    return h;
  }

  function viewMilitary(G, H, u) {
    var mh = H.military.history || [], m = H.military.current || mh[mh.length - 1];
    var h = '<div class="hs-box"><h3>' + m.year + ' 年国防与军事档案 ' + badge(m.basis || "C") + '</h3><div class="hs-cards">'
      + kpi("国防预算", wan(m.budget), "占 GDP " + pct(m.gdpShare), "military", m.year)
      + kpi("现役兵力", r1(m.activeTroops) + " 万", "预备役 " + r1(m.reserves) + " 万", null, 1999)
      + kpi("装备指数", String(m.equipmentIndex), "国防工业 " + m.defenseIndustry, null, 1999)
      + kpi("边境安全", String(m.borderSecurity), "设施 " + m.facilities + " 处", null, 1999)
      + '</div>';
    h += '<div class="hs-grid2"><div class="hs-box"><h3>国防预算</h3>' + lineSvg(mh.map(function (x) { return { t: String(x.year), v: x.budget }; }), { color: "#3c5a8c", hover: true, fmt: function (v) { return wan(v); } }) + '</div>'
      + '<div class="hs-box"><h3>现役兵力（万人）</h3>' + lineSvg(mh.map(function (x) { return { t: String(x.year), v: x.activeTroops }; }), { color: "#2f6b4f", hover: true, fmt: function (v) { return r1(v) + " 万"; } }) + '</div></div>';
    h += '<div class="hs-box"><h3>当年军种结构</h3><div class="hs-cards">'
      + kpi("陆军", m.army + " 万", "", null, 1999) + kpi("海军", m.navy + " 万", "", null, 1999) + kpi("空军", m.airForce + " 万", "", null, 1999) + kpi("战略力量", m.strategic + " 万", "", null, 1999) + '</div></div>';
    h += '<div class="hs-box"><h3>历年军事明细</h3><div class="hs-scroll" style="max-height:330px"><table class="hs-table"><thead><tr><th>年份</th><th>预算</th><th>占GDP</th><th>现役(万人)</th><th>预备役(万人)</th><th>装备</th><th>国防工业</th><th>边境安全</th><th>冲突/战事</th></tr></thead><tbody>'
      + mh.slice().reverse().map(function (x) { return '<tr><td>' + x.year + '</td><td>' + wan(x.budget) + '</td><td>' + pct(x.gdpShare) + '</td><td>' + r1(x.activeTroops) + '</td><td>' + r1(x.reserves) + '</td><td>' + x.equipmentIndex + '</td><td>' + x.defenseIndustry + '</td><td>' + x.borderSecurity + '</td><td>' + esc(x.conflict || "—") + '</td></tr>'; }).join("") + '</tbody></table></div></div>';
    var wars = H.events.filter(function (e) { return e.type === "军事" || (e.tags && e.tags.indexOf("战争") >= 0); });
    h += '<div class="hs-box"><h3>历史战争与边境冲突</h3>' + wars.map(function (e) { return '<div class="hs-row"><div class="hs-yr">' + e.y + '</div><div><span class="hs-tag b">' + esc(e.type) + '</span><b class="hs-link" onclick="HX.histsim.openEvent(\'' + e.id + '\')">' + esc(e.title) + '</b><div class="hs-sub">' + esc(e.result || "") + '</div></div></div>'; }).join("") + '</div>';
    return h;
  }

  function viewBanking(G, H, u) {
    var bh = H.banking.history || [], b = H.banking.current || bh[bh.length - 1], st = H.stock.history || [];
    var h = '<div class="hs-box"><h3>' + b.year + ' 年银行与金融档案 ' + badge(b.basis || "C") + '</h3><div class="hs-cards">'
      + kpi("银行存款", wan(b.deposits), "同比 " + pct(b.depositGrowth), "banking", b.year)
      + kpi("银行贷款", wan(b.loans), "同比 " + pct(b.loanGrowth) + " · 不良率 " + pct(b.nplRatio), null, b.year)
      + kpi("政策利率", r2(b.policyRate * 100) + "%", "贷款利率 " + r2(b.lendingRate * 100) + "%", null, 1999)
      + kpi("广义货币 M2", wan(b.m2), b.creditQuota || "", null, b.year)
      + '</div><p class="hs-sub">全国金融档案为只读统计，个人存贷条件以银行页面为准。</p></div>';
    h += '<div class="hs-grid2"><div class="hs-box"><h3>存款与贷款余额</h3>' + lineSvg(bh.map(function (x) { return { t: String(x.year), v: x.deposits }; }), { color: "#2f6b4f", hover: true, fmt: function (v) { return wan(v); } }) + '<div class="hs-sub">存款余额 · 最新落档 ' + wan(b.deposits) + '</div></div>'
      + '<div class="hs-box"><h3>不良贷款率（%）</h3>' + lineSvg(bh.map(function (x) { return { t: String(x.year), v: x.nplRatio * 100 }; }), { color: "#b03a2e", hover: true, fmt: function (v) { return r1(v) + "%"; } }) + '<div class="hs-sub">最新落档不良率 ' + pct(b.nplRatio) + '</div></div></div>';
    h += '<div class="hs-box"><h3>股票市场（1990 筹备 / 1991 开市）</h3><div class="hs-grid2"><div>' + lineSvg(st.filter(function (x) { return x.idx != null; }).map(function (x) { return { t: String(x.year), v: x.idx }; }), { color: "#b05a2a", hover: true, fmt: function (v) { return r1(v) + " 点"; } }) + '</div>'
      + '<div class="hs-scroll" style="max-height:200px"><table class="hs-table"><thead><tr><th>年份</th><th>指数</th><th>市值</th><th>上市</th><th>换手</th></tr></thead><tbody>'
      + st.filter(function (x) { return x.year >= 1990; }).map(function (x) { return '<tr><td>' + x.year + '</td><td>' + (x.idx != null ? x.idx : (x.status === "preparing" ? "筹备中（尚无统一指数）" : "尚未建立")) + '</td><td>' + (x.marketCap != null ? wan(x.marketCap) : "不适用") + '</td><td>' + (x.status === "operating" ? (x.listed || "—") : "不适用") + '</td><td>' + (x.turnover ? wan(x.turnover) : "不适用") + '</td></tr>'; }).join("") + '</tbody></table></div></div></div>';
    h += '<div class="hs-box"><h3>银行体制沿革</h3>' + bh.filter(function (x) { return x.year % 5 === 0 || x.year === 1949 || x.year === 1978 || x.year === 1986 || x.year === 1994 || x.year === 1997 || x.year === 1999; }).map(function (x) {
      return '<div class="hs-row"><div class="hs-yr">' + x.year + '</div><div><b>' + esc(x.modeName) + '</b> · 存款 ' + wan(x.deposits) + ' · 贷款 ' + wan(x.loans) + ' · 不良 ' + pct(x.nplRatio) + '</div></div>';
    }).join("") + '</div>';
    h += '<div class="hs-box"><h3>历年金融明细</h3><div class="hs-scroll" style="max-height:330px"><table class="hs-table"><thead><tr><th>年份</th><th>体制</th><th>存款</th><th>贷款</th><th>存款增速</th><th>政策利率</th><th>贷款利率</th><th>不良率</th><th>M2</th></tr></thead><tbody>'
      + bh.slice().reverse().map(function (x) { return '<tr><td>' + x.year + '</td><td>' + esc(x.modeName) + '</td><td>' + wan(x.deposits) + '</td><td>' + wan(x.loans) + '</td><td>' + pct(x.depositGrowth) + '</td><td>' + r2(x.policyRate * 100) + '%</td><td>' + r2(x.lendingRate * 100) + '%</td><td>' + pct(x.nplRatio) + '</td><td>' + wan(x.m2) + '</td></tr>'; }).join("") + '</tbody></table></div></div>';
    return h;
  }

  function viewSearch(G, H, u) {
    var q = String(u.query || "").trim().toLowerCase();
    var out = "";
    if (q) {
      var isYear = /^(19|20)\d{2}$/.test(q);
      var evs = H.events.filter(function (e) { return (isYear && String(e.y) === q) || (e.title + e.cause + e.process + e.result + e.long + e.type).toLowerCase().indexOf(q) >= 0; });
      var pps = H.people.concat(H.leaders).filter(function (p) { return (isYear && String(p.bornY) === q) || (p.name + p.title + (FAC_META[p.faction] && FAC_META[p.faction].n || "")).toLowerCase().indexOf(q) >= 0; });
      var ents = H.enterprises.concat(H.legacyEnterprises).filter(function (e) { return (isYear && (String(e.founded) === q || String(e.ended) === q)) || (e.name + (e.founder || "") + (e.prov || "") + (e.industryName || IND_CN[e.industry] || "")).toLowerCase().indexOf(q) >= 0; });
      var provs = Object.keys(H.provinces).filter(function (n) { return n.toLowerCase().indexOf(q) >= 0; });
      var facs = FAC_KEYS.filter(function (k) { return (FAC_META[k].n + FAC_META[k].core + FAC_META[k].origin).toLowerCase().indexOf(q) >= 0; });
      out += '<div class="hs-box"><h3>检索结果：' + esc(q) + '</h3>';
      out += '<div class="hs-sub">事件 ' + evs.length + ' · 人物 ' + pps.length + ' · 企业 ' + ents.length + ' · 地区 ' + provs.length + ' · 派系 ' + facs.length + '</div></div>';
      if (facs.length) out += '<div class="hs-box"><h3>派系</h3>' + facs.map(function (k) { return '<div class="hs-row"><div class="hs-yr">' + FAC_META[k].n + '</div><div>' + esc(FAC_META[k].core) + '（' + FAC_META[k].founded + ' 年成立）</div></div>'; }).join("") + '</div>';
      if (provs.length) out += '<div class="hs-box"><h3>地区</h3><div class="hs-chips">' + provs.map(function (n) { return '<button class="hs-chip" onclick="HX.histsim.setTab(\'regions\');HX.histsim.setProv(\'' + esc(n) + '\')">' + esc(n) + '</button>'; }).join("") + '</div></div>';
      if (pps.length) out += '<div class="hs-box"><h3>人物（' + pps.length + '）</h3>' + pps.slice(0, 20).map(function (p) { return '<div class="hs-row"><div class="hs-yr">' + esc(p.name) + '</div><div><button class="hs-btn" onclick="HX.histsim.openPerson(\'' + esc(p.id) + '\')">看履历</button> ' + esc(p.title || "") + '（' + esc((FAC_META[p.faction] && FAC_META[p.faction].n) || "") + '，' + (p.bornY || "—") + ' 年生）</div></div>'; }).join("") + '</div>';
      if (ents.length) out += '<div class="hs-box"><h3>企业（' + ents.length + '）</h3>' + ents.slice(0, 20).map(function (e) { return '<div class="hs-row"><div class="hs-yr">' + (e.founded || "—") + '</div><div><button class="hs-btn" onclick="HX.histsim.openEnterprise(\'' + esc(String(e.id).replace(/'/g, "\\'")) + '\')">看经营史</button> ' + esc(e.name) + ' · ' + esc(e.prov || "") + '</div></div>'; }).join("") + '</div>';
      if (evs.length) out += '<div class="hs-box"><h3>事件（' + evs.length + '）</h3>' + evs.slice(0, 30).map(function (e) { return '<div class="hs-row"><div class="hs-yr">' + e.y + '</div><div><span class="hs-tag">' + esc(e.type) + '</span><b class="hs-link" onclick="HX.histsim.openEvent(\'' + e.id + '\')">' + esc(e.title) + '</b></div></div>'; }).join("") + '</div>';
    }
    return '<div class="hs-box"><h3>国家历史档案检索</h3><div class="hs-sub">按年份、类型、人物、派系、企业、地区检索 1940—1999 历史与 2000 年后实账。</div>'
      + '<div class="hs-cards" style="grid-template-columns:1fr;margin-top:8px"><div class="hs-card" style="display:flex;gap:8px;align-items:center">'
      + '<input id="hsSearchInput" value="' + esc(u.query || "") + '" placeholder="输入关键词：如 1960、发展派、东华、松川省、通胀" style="flex:1;padding:8px 10px;border:1px solid rgba(120,100,70,.3);border-radius:8px;background:#fffdf7;font-size:14px" onkeydown="if(event.key===\'Enter\')HX.histsim.setQuery(this.value)">'
      + '<button class="hs-btn" onclick="HX.histsim.setQuery(document.getElementById(\'hsSearchInput\').value)">搜索</button></div></div></div>' + out;
  }

  function screenHtml() {
    ensureCss();
    var G = root.G, H = G && G.histsim;
    if (!H || !H.years || !H.years.length) { H = apply(G); }
    if (!H) return '<div class="screen"><div class="screen-in"><div class="hs-wrap">' + topBar() + '<div class="hs-box">历史模拟未初始化。</div></div></div></div>';
    var u = uiOf(H);
    if (u.tab === "chronicle" && u.evType === "") u.evType = "";
    var body = "";
    if (u.tab === "overview") body = viewOverview(G, H, u);
    else if (u.tab === "year") body = viewYear(G, H, u);
    else if (u.tab === "chronicle") body = viewChronicle(G, H, u);
    else if (u.tab === "finance") body = viewFinance(G, H, u);
    else if (u.tab === "factions") body = viewFactions(G, H, u);
    else if (u.tab === "people") body = viewPeople(G, H, u);
    else if (u.tab === "enterprises") body = viewEnterprises(G, H, u);
    else if (u.tab === "regions") body = viewRegions(G, H, u);
    else if (u.tab === "military") body = viewMilitary(G, H, u);
    else if (u.tab === "banking") body = viewBanking(G, H, u);
    else if (u.tab === "search") body = viewSearch(G, H, u);
    else body = viewOverview(G, H, u);
    return '<div class="screen"><div class="screen-in"><div class="hs-wrap">' + topBar() + tabsHtml(u) + body + modalHtml() + '</div></div></div>';
  }

  var API = { V: V, Y0: Y0, Y1: Y1, ensure: function (G) { return G && G.histsim ? G.histsim : null; }, simulate: simulate, apply: apply, install: install, migrate: migrate, tick: tick,
    screenHtml: screenHtml, setTab: setTab, setYear: setYear, setProv: setProv, setQuery: setQuery, setEvType: setEvType, setEntKind: setEntKind,
    openModal: openModal, closeModal: closeModal, trace: trace, openEvent: openEvent, openPerson: openPerson, openEnterprise: openEnterprise,
    FAC_META: FAC_META, FAC_KEYS: FAC_KEYS, currentFactionStats: currentFactionStats, eventLibrary: eventLibrary,
    selfTest: function (G) {
      var f = []; var H = G && G.histsim;
      if (!H) return ["G.histsim 未建立"];
      if (!H.years || H.years.length < 60) f.push("历史年份不足60年");
      if (H.years && H.years[0] && H.years[0].year !== 1940) f.push("起始年不是1940");
      if (H.years && H.years.length && H.years[H.years.length - 1].year < 1999) f.push("未到1999");
      if (G.macro && G.macro.nation && !(fin(G.macro.nation.gdp, 0) > 0)) f.push("2000 宏观 GDP 为0");
      if (G.macro && G.macro.nation && !(fin(G.macro.nation.exports, 0) > 0)) f.push("2000 宏观出口为0");
      var r0 = provRows(G)[0];
      if (r0 && r0.ledger && !(fin(r0.ledger.debt, 0) > 0)) f.push("省级债务为0");
      if (!(G.military && fin(G.military.budget, 0) > 0)) f.push("2000 军费为0");
      if (!(G.banking && fin(G.banking.deposits, 0) > 0)) f.push("2000 银行存款为0");
      if (!(G.histsim.years[59] && G.histsim.years[59].fiscal.debt > 0)) f.push("1999 债务为0");
      return f;
    }
  };
  root.HX.histsim = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
