
/* 地区动态事件（0.32.0）：十一类省域事件由真实省情数据每年触发，区分短期增速扰动与长期禀赋变化；
   与玩家职务挂钩：省级事权需到省部级（本省）或国家级（全国）才能统筹应对，其余只在年报与面板里见闻。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var EV_V = 1, MAX_ACTIVE = 2, MAX_HIST = 40, COOL = 3;

  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function absYear(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function curG() { return root.G; }
  function h32(s) {
    var h = 2166136261 >>> 0; s = String(s || "");
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rndOf(seed, i) { return (h32(seed + "#" + i) % 10000) / 10000; }
  function pick(seed, arr, i) { return arr[h32(seed + "#" + i) % arr.length]; }
  function R() { return root.HX && HX.region ? HX.region : null; }

  function provName(k) { var pf = R() && R().profile(k); return pf ? pf.n : k; }
  function regionKeyByName(nm) { return (typeof root.regionKeyByName === "function") ? root.regionKeyByName(nm) : ""; }

  function ensure(G) {
    G = G || curG();
    if (!G) return null;
    if (!G.regEv || typeof G.regEv !== "object") G.regEv = { v: EV_V, byProv: {} };
    if (!G.regEv.byProv) G.regEv.byProv = {};
    return G.regEv;
  }
  function stateOf(G, k, make) {
    var R0 = ensure(G); if (!R0) return null;
    var s = R0.byProv[k];
    if (!s) {
      if (!make) return null;
      s = R0.byProv[k] = { active: [], hist: [] };
    }
    if (!s.active) s.active = [];
    if (!s.hist) s.hist = [];
    return s;
  }
  function activeOf(k, G) {
    var s = stateOf(G || curG(), k, false);
    if (!s) return [];
    var ay = absYear(G || curG());
    return s.active.filter(function (e) { return e && e.until >= ay; });
  }
  function modOf(k, G) {
    var arr = activeOf(k, G), m = 0;
    arr.forEach(function (e) { m += (+e.mod || 0); });
    return m;
  }

  /* 事件目录：cond 只读真实省情（trait/资源/降水/财政/企业），文本里填真实省名、省会、资源 */
  var TYPES = {
    res_discover: { n: "发现资源", scope: "good", p: 0.05, mod: 0.003, dur: 4, perm: { nat: 3 },
      title: function (c) { return c.name + "探明一处新矿藏"; },
      text: function (c) { return "地质勘查队在" + c.name + "境内" + pick(c.seed, ["北岭", "西麓", "南部丘陵", "老矿区外围"], 1) + "探明一处" + pick(c.seed, ["有色金属", "石灰岩", "优质陶土", "地热资源"], 2) + "矿段，初步估算可供开采二十年上下。省里原有资源以" + (c.res[0] || "传统物产") + "为主，这一发现让资源家底又厚了一层。"; },
      short: "资源家底变厚，开采、加工与配套投资有望跟进。",
      long: "自然禀赋永久 +3；四年内年均增速约 +0.3 个百分点。",
      opts: [{ t: "统筹勘查与配套，尽快形成产能", d: "财政与精力往前压一压", fx: { energy: [-6, -4], achievement: [1, 2], popularity: [1, 2] } },
        { t: "按出让程序公开挂牌", d: "让市场定价，省里收好规则", fx: { integrity: [1, 2], competence: [1, 2] } }] },
    port_expand: { n: "港口扩容", scope: "good", p: 0.06, mod: 0.004, dur: 5, perm: { biz: 2, loc: 1 },
      title: function (c) { return c.name + c.cap + "港区扩容获批"; },
      text: function (c) { return c.name + "沿海岸线长、腹地货源足，" + c.cap + "港区二期泊位与疏港铁路扩能方案获准立项。新的集装箱泊位投用后，全省外贸与航运服务有望再上一个台阶。"; },
      short: "港口吞吐能力提升，外贸与航运服务明显受益。",
      long: "商贸金融 +2、区位交通 +1；五年内年均增速约 +0.4 个百分点。",
      opts: [{ t: "省市合力推进，限期开工", d: "把工期压到最短", fx: { energy: [-6, -4], achievement: [2, 3], popularity: [1, 2] } },
        { t: "按基建程序稳步实施", d: "资金与风险都按规矩来", fx: { integrity: [1, 2], trust: [1, 2] } }] },
    ind_decline: { n: "产业衰退", scope: "bad", p: 0.05, mod: -0.005, dur: 3, perm: { ind: -2 },
      title: function (c) { return c.name + "传统工业产值连续下滑"; },
      text: function (c) { return c.name + "几家" + pick(c.seed, ["老纺织", "传统建材", "初加工冶炼", "农机配件"], 1) + "企业订单连年萎缩，开工不足的车间比去年多出两成。省统计局的分析写着：老路子还能走，但走不快了。"; },
      short: "传统工业收缩，就业与税收承压。",
      long: "工业基础永久 -2；三年内年均增速约 -0.5 个百分点。",
      opts: [{ t: "拿出专项资金贴息纾困", d: "先稳住就业和流水", fx: { energy: [-6, -4], popularity: [2, 3], achievement: [1, 2] } },
        { t: "不兜底，推动兼并重组", d: "让该出清的出清", fx: { integrity: [1, 2], competence: [1, 2], popularity: [-1, 0] } }] },
    res_deplete: { n: "资源枯竭", scope: "bad", p: 0.05, mod: -0.004, dur: 4, perm: { nat: -4 },
      cons: { k: "deplete", n: "资源枯竭", d: "主力矿区可采储量见底，接续产业尚未顶上，转型压力实打实。" },
      title: function (c) { return c.name + "主力矿区可采储量见底"; },
      text: function (c) { return "以" + (c.res[0] || "矿产") + "吃饭的" + c.name + "，几座主力矿井报到「可采储量不到五年」。矿上的工人一半在等安置，另一半在问：矿关了以后，这里靠什么？"; },
      short: "资源型支柱后退，亟需接续产业。",
      long: "自然禀赋永久 -4 并带上「资源枯竭」短板；四年内年均增速约 -0.4 个百分点。",
      opts: [{ t: "安排接续产业项目与转岗培训", d: "花精力换转型时间", fx: { energy: [-7, -5], achievement: [2, 3], popularity: [2, 3] } },
        { t: "移交企业按市场办法退出", d: "政府不背无限责任", fx: { integrity: [1, 2], popularity: [-2, -1] } }] },
    water_short: { n: "缺水", scope: "bad", p: 0.06, mod: -0.003, dur: 2, perm: { agri: -2 },
      cons: { k: "dry", n: "持续缺水", d: "降雨偏少叠加用水结构偏重，农业与城市供水同时吃紧。" },
      title: function (c) { return c.name + "遭遇持续缺水"; },
      text: function (c) { return "今年" + c.name + "年降水只有 " + c.rain + " 毫米，几座水库已在死水位附近运行。高耗水企业被迫错峰限产，灌区开始按亩配水，城乡供水只能先保生活。"; },
      short: "农业与高耗水产业受限，城市供水吃紧。",
      long: "农业基础永久 -2 并带上「持续缺水」短板；两年内年均增速约 -0.3 个百分点。",
      opts: [{ t: "紧急调水并压减高耗水项目", d: "先保人饮与口粮田", fx: { energy: [-6, -4], popularity: [2, 3], petition: [-2, 0] } },
        { t: "按预案分级限水", d: "照水账办，不开口子", fx: { integrity: [1, 2], competence: [1, 2], popularity: [-1, 0] } }] },
    agri_disaster: { n: "农业灾害", scope: "bad", p: 0.06, mod: -0.004, dur: 2, perm: { agri: -1 },
      title: function (c) { return c.name + "农业遭遇" + c.disName; },
      text: function (c) { return "今夏" + c.name + "出现" + c.disName + "，受灾农田占全省播种面积近三成，几个产粮大县减产已成定局。农资价格跟着抬头，不少农户盘算着要不要外出打工。"; },
      short: "当季减产，农户收入与粮食产量受挫。",
      long: "农业基础永久 -1；两年内年均增速约 -0.4 个百分点。",
      opts: [{ t: "下拨救灾款并组织生产自救", d: "把种子化肥补到户", fx: { energy: [-6, -4], popularity: [2, 3], petition: [-2, 0] } },
        { t: "按农业保险与政策理赔", d: "按合同办事，不额外开口子", fx: { integrity: [1, 2], competence: [1, 2] } }] },
    talent_flow: { n: "人才流动", scope: "mixed", p: 0.06, mod: 0, dur: 3, perm: {},
      title: function (c) { return c.name + (c.talentIn ? "迎来高校与研发机构落户潮" : "青壮年与技术人员持续外流"); },
      text: function (c) {
        return c.talentIn
          ? c.name + "两所高校近年科研成果转化提速，" + c.cap + "高新区今年新设研发中心十余家，硕士以上人才净流入创下新高。用人单位开始在招聘会上提高起薪抢人。"
          : c.name + "城关与县城的人才市场冷清，学工科、学医的毕业生大多去了外省。全省规模以上企业技术岗位缺员明显，留下来的人说，不是不想干，是干了没奔头。";
      },
      short: function (c) { return c.talentIn ? "人才与研发平台加速集聚。" : "人才净流出，企业技术岗位缺员。"; },
      long: function (c) { return c.talentIn ? "科技人才 +2；三年内年均增速约 +0.2 个百分点。" : "科技人才 -2；三年内年均增速约 -0.2 个百分点。"; },
      opts: [{ t: "拿出人才公寓与项目资助", d: "真金白银留人", fx: { energy: [-6, -4], achievement: [2, 3], popularity: [1, 2] } },
        { t: "不搞运动式引才，改善营商环境", d: "人随产业走", fx: { integrity: [1, 2], competence: [1, 2] } }] },
    hub: { n: "交通枢纽", scope: "good", p: 0.05, mod: 0.003, dur: 5, perm: { loc: 2 },
      title: function (c) { return c.name + "列入国家综合交通枢纽布局"; },
      text: function (c) { return "一条新的干线高铁与货运编组站在" + c.cap + "交汇，" + c.name + "被列入国家综合交通枢纽布局。省发改委的测算很直白：货走得快，人来得顺，产业就愿意把仓建在这里。"; },
      short: "枢纽地位抬升，物流、仓储与制造配套受益。",
      long: "区位交通永久 +2；五年内年均增速约 +0.3 个百分点。",
      opts: [{ t: "提前谋划物流与产业园区", d: "把通道红利吃干榨净", fx: { energy: [-6, -4], achievement: [2, 3], popularity: [1, 2] } },
        { t: "按规划做好配套与征地", d: "不贪快，不留后遗症", fx: { integrity: [1, 2], trust: [1, 2] } }] },
    ind_transform: { n: "产业转型", scope: "good", p: 0.05, mod: 0.002, dur: 3, perm: { ind: 2, sci: 1 },
      title: function (c) { return c.name + pick(c.seed, ["装备制造升级示范区", "新材料产业化基地", "智能制造试点省"], 4) + "获批"; },
      text: function (c) { return c.name + "以现有工业基础对接高校与科研院所，一批" + pick(c.seed, ["数控机床", "特种合金", "动力电池材料", "高端零部件"], 3) + "项目签约落地。老厂区里竖起新牌子：从卖初级产品，到卖整机和标准。"; },
      short: "传统产业向中高端跃升，政绩与就业预期改善。",
      long: "工业基础 +2、科技人才 +1；三年内年均增速约 +0.2 个百分点。",
      opts: [{ t: "加大技改资金与要素保障", d: "扶上马再送一程", fx: { energy: [-6, -4], achievement: [2, 3], popularity: [1, 2] } },
        { t: "由企业主导，政府做好服务", d: "不替市场做决定", fx: { integrity: [1, 2], competence: [1, 2] } }] },
    reg_compete: { n: "区域竞争", scope: "bad", p: 0.06, mod: -0.002, dur: 2, perm: {},
      title: function (c) { return c.name + "与" + c.rival + "争抢同类产业项目"; },
      text: function (c) { return c.name + "与" + c.rival + "禀赋相近，今年围绕同一类龙头项目在招商会上轮番加码。人家开出的土地、电价条件更宽，几个原本意向落在" + c.name + "的投资方，开始把签字的事往后拖。"; },
      short: "区域同类竞争加剧，招商与项目落地被分流。",
      long: "两年内年均增速约 -0.2 个百分点；如何错位发展，考验主政者的定力。",
      opts: [{ t: "停止拼优惠，改打配套与服务牌", d: "不比谁更便宜，比谁更省心", fx: { energy: [-5, -3], achievement: [1, 2], competence: [1, 2] } },
        { t: "加码跟进优惠政策", d: "先把项目抢下来", fx: { energy: [-5, -3], popularity: [1, 2], integrity: [-1, 0] } }] },
    debt_risk: { n: "地方债务风险", scope: "bad", p: 0.06, mod: -0.004, dur: 3, perm: {},
      cons: { k: "debt", n: "债务风险偏高", d: "隐性债务与刚性兑付压顶，新增投资与民生支出腾挪空间很小。" },
      title: function (c) { return c.name + "债务率越过风险预警线"; },
      text: function (c) { return "审计部门在" + c.name + "查出几笔期限错配的隐性债务，到期时点集中在后年。" + c.cap + "几家城投平台的融资成本抬升，部分在建项目的工程款只能往后排。"; },
      short: "财政腾挪空间收窄，在建项目与民生支出承压。",
      long: "三年内年均增速约 -0.4 个百分点，并带上「债务风险偏高」短板。",
      opts: [{ t: "盘活存量资产、拉长债务期限", d: "发展中去化债", fx: { energy: [-7, -5], trust: [1, 2], achievement: [1, 2] } },
        { t: "压减一般性支出，过紧日子", d: "先把自己的开支砍下来", fx: { integrity: [2, 3], popularity: [-2, -1] } }] }
  };
  var TYPE_KEYS = Object.keys(TYPES);

  function condOf(type, pf, row, G) {
    var t = String(pf.trait || ""), res = (pf.res || []).join("|");
    var rain = (pf.climate && pf.climate.rain) || 650;
    var ent = (row && row.enterprises) || [];
    switch (type) {
      case "res_discover": return pf.endow.nat >= 50;
      case "port_expand": return !!pf.coastal && pf.endow.loc >= 68;
      case "ind_decline": return /heavy|energy|agri/.test(t) || ent.filter(function (e) { return e && e.industry === "manufacture"; }).length >= 4;
      case "res_deplete": return /heavy|energy/.test(t) || /煤|铁|矿|石油|天然气/.test(res);
      case "water_short": return rain < 570 || pf.constraints.some(function (c) { return c.k === "water"; });
      case "agri_disaster": return pf.endow.agri >= 56;
      case "talent_flow": return pf.endow.sci >= 68 || pf.endow.sci < 52 || pf.constraints.some(function (c) { return c.k === "talent"; });
      case "hub": return !pf.coastal && pf.endow.loc >= 66;
      case "ind_transform": return pf.endow.ind >= 56 && pf.endow.sci >= 46;
      case "reg_compete": return !!rivalOf(pf);
      case "debt_risk": return pf.constraints.some(function (c) { return c.k === "fiscal"; }) || (row && row.ledger && (+row.ledger.balance < 0));
    }
    return false;
  }
  function rivalOf(pf) {
    var all = R() && R().all ? R().all() : [];
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      if (p.k === pf.k) continue;
      if (p.trait === pf.trait && p.potential >= pf.potential && p.coastal === pf.coastal) return p;
    }
    return null;
  }
  function canDecide(k, G) {
    G = G || curG();
    if (!G || !k) return false;
    try {
      var role = (typeof root.ROLES !== "undefined" && root.ROLES && root.ROLES[G.rank]) || null;
      var tier = role ? role.tier : "";
      if (tier === "nation" || tier === "state") return true;
      if (tier === "prov") {
        var r = (typeof root.selfJurisRow === "function") ? root.selfJurisRow() : null;
        var kk = r && r.name ? regionKeyByName(r.name) : "";
        if (!kk) { var wp = root.WORLD && root.WORLD.province; kk = wp ? regionKeyByName(wp) : ""; }
        return kk === k;
      }
    } catch (e) {}
    return false;
  }
  function ownProvinceKey(G) {
    G = G || curG();
    try {
      var wp = root.WORLD && root.WORLD.province;
      if (wp) { var k = regionKeyByName(wp); if (k) return k; }
    } catch (e) {}
    return "";
  }

  function buildEvent(type, pf, row, G, ay) {
    var T = TYPES[type], seed = String((G.seed || "s") + "|" + ay + "|" + pf.k + "|" + type);
    var c = {
      k: pf.k, name: pf.n, cap: pf.capName || pf.n + "省会", trait: pf.trait, traitLabel: pf.traitLabel,
      res: pf.res || [], rain: (pf.climate && pf.climate.rain) || 650, seed: seed
    };
    c.talentIn = pf.endow.sci >= 62 && rndOf(seed, 7) > 0.35;
    c.disName = (pf.climate && pf.climate.rain > 760) ? "洪涝" : (rndOf(seed, 8) > 0.5 ? "旱灾" : "病虫害");
    var rv = rivalOf(pf); c.rival = rv ? rv.n : "邻省";
    var mod = +T.mod || 0;
    if (type === "talent_flow") mod = c.talentIn ? 0.002 : -0.002;
    var perm = {};
    Object.keys(T.perm || {}).forEach(function (q) { perm[q] = T.perm[q]; });
    if (type === "talent_flow") { var q = c.talentIn ? 2 : -2; perm = { sci: q }; }
    var shortTxt = (typeof T.short === "function") ? T.short(c) : T.short;
    var longTxt = (typeof T.long === "function") ? T.long(c) : T.long;
    return {
      type: type, k: pf.k, y: ay, start: ay, until: ay + (T.dur || 3) - 1,
      mod: mod, perm: perm, cons: T.cons || null,
      title: T.title(c), text: T.text(c), short: shortTxt, long: longTxt,
      resp: null
    };
  }
  function addPerm(G, k, perm) {
    if (!perm) return;
    var s = stateOf(G, k, true);
    if (!s.perm) s.perm = { nat: 0, loc: 0, agri: 0, ind: 0, sci: 0, biz: 0, cult: 0 };
    Object.keys(perm).forEach(function (q) { if (q in s.perm || R() && R().ORDER.indexOf(q) >= 0) s.perm[q] = (s.perm[q] || 0) + perm[q]; });
    var rg = R(); if (rg && rg.invalidate) rg.invalidate();
  }

  /* 年度：按确定性哈希在真实条件命中的省份里抽事件（每年全国至多 2 起，本省优先保底） */
  function yearTick(G, reports) {
    G = G || curG();
    var rg = R(); if (!G || !G.juris || !G.juris.prov || !rg) return [];
    ensure(G);
    var ay = absYear(G);
    var rows = {};
    G.juris.prov.list.forEach(function (e) { if (!e.isNation && e.name) rows[regionKeyByName(e.name)] = e; });
    var fired = [];
    var own = ownProvinceKey(G);
    var order = rg.all().map(function (p) { return p.k; });
    order.sort(function (a, b) { return (h32((G.seed || "s") + "|" + ay + "|" + a) % 9973) - (h32((G.seed || "s") + "|" + ay + "|" + b) % 9973); });
    if (own) { var oi = order.indexOf(own); if (oi > 0) { order.splice(oi, 1); order.unshift(own); } }
    for (var i = 0; i < order.length && fired.length < MAX_ACTIVE; i++) {
      var k = order[i], pf = rg.profile(k), row = rows[k];
      if (!pf || !row) continue;
      var s = stateOf(G, k, true);
      s.active = s.active.filter(function (e) { return e && e.until >= ay; });
      if (s.active.length >= 2) continue;
      var seed = String((G.seed || "s") + "|" + ay + "|" + k);
      var types = TYPE_KEYS.slice().sort(function (a, b) { return (h32(seed + a) % 9973) - (h32(seed + b) % 9973); });
      for (var j = 0; j < types.length && fired.length < MAX_ACTIVE; j++) {
        var ty = types[j], T = TYPES[ty];
        if (!condOf(ty, pf, row, G)) continue;
        /* 同省已有同类未结束 / 冷却期内不重演 */
        var busy = s.hist.some(function (h) { return h && h.type === ty && ay - h.start < COOL; });
        if (busy) continue;
        var chance = T.p;
        if (k === own) chance = Math.min(0.28, chance * 1.7);
        if (rndOf(seed, "c" + ty) > chance) continue;
        var ev = buildEvent(ty, pf, row, G, ay);
        s.active.push(ev);
        var rec = { type: ev.type, start: ev.start, until: ev.until, title: ev.title, mod: ev.mod };
        s.hist.push(rec);
        if (s.hist.length > MAX_HIST) s.hist.splice(0, s.hist.length - MAX_HIST);
        addPerm(G, k, ev.perm);
        fired.push(ev);
        try {
          var line = "【" + pf.n + "】" + ev.title + "。" + ev.short;
          if (canDecide(k, G)) line += "（在你主政范围内，可到省地图面板统筹应对）";
          if (reports) reports.push(line);
        } catch (eR) {}
        break;
      }
    }
    if (fired.length && rg.invalidate) rg.invalidate();
    return fired;
  }

  function applyFx(fx) {
    try {
      if (typeof root.applyFx === "function" && fx) root.applyFx(fx, { range: function (lo, hi) { return Math.round(((lo || 0) + (hi || 0)) / 2); } });
    } catch (e) {}
  }

  function respond(k, evType, oi, G) {
    G = G || curG();
    if (!canDecide(k, G)) return { ok: false, err: "noauth" };
    var s = stateOf(G, k, false); if (!s) return { ok: false, err: "noev" };
    var ay = absYear(G);
    var ev = s.active.filter(function (e) { return e && e.type === evType && e.until >= ay; })[0];
    if (!ev) return { ok: false, err: "gone" };
    if (ev.resp) return { ok: false, err: "done" };
    var T = TYPES[ev.type]; if (!T) return { ok: false, err: "type" };
    var opt = (T.opts || [])[oi || 0]; if (!opt) return { ok: false, err: "opt" };
    if (oi === 0) {
      ev.mod = Math.round(ev.mod * 1.5 * 1e5) / 1e5;
      ev.until = ev.until + 1;
      var comp = {};
      Object.keys(ev.perm || {}).forEach(function (q) {
        var v = ev.perm[q];
        comp[q] = v > 0 ? Math.ceil(v * 0.5) : Math.round(v * 0.5);
      });
      if (Object.keys(comp).length) addPerm(G, k, comp);
      if (T.cons) ev.cons = null;
    } else {
      ev.mod = Math.round(ev.mod * 0.9 * 1e5) / 1e5;
    }
    ev.resp = { oi: oi || 0, y: ay, t: opt.t };
    applyFx(opt.fx);
    try { var h = s.hist[s.hist.length - 1]; if (h && h.type === ev.type) h.resp = ev.resp.t; } catch (e) {}
    var rg = R(); if (rg && rg.invalidate) rg.invalidate();
    try { if (typeof root.pushLog === "function") root.pushLog("【" + provName(k) + "】" + ev.title + "：" + opt.t, "info"); } catch (e2) {}
    return { ok: true, ev: ev, opt: opt };
  }

  function panelHtml(k, G) {
    G = G || curG();
    var s = stateOf(G, k, false);
    var act = activeOf(k, G);
    if (!s || (!act.length && !s.hist.length)) return "";
    var ay = absYear(G);
    var auth = canDecide(k, G);
    var cards = act.map(function (ev) {
      var T = TYPES[ev.type] || {}, opts = T.opts || [];
      var btns = "";
      if (ev.resp) btns = '<div class="rg-ev-done">已应对：' + esc(ev.resp.t) + '（' + esc(ev.resp.y) + ' 年）</div>';
      else if (auth) btns = '<div class="rg-ev-opts">' + opts.map(function (o, i) {
        return '<button class="rg-ev-btn" onclick="HX.regEv.respond(\'' + esc(k) + '\',\'' + esc(ev.type) + '\',' + i + ')"><b>' + esc(o.t) + '</b><em>' + esc(o.d) + '</em></button>';
      }).join("") + '</div>';
      else btns = '<div class="rg-ev-lock">属省级事权' + (T.scope === "bad" ? "，省级层面正在处置" : "，由省里统筹推进") + '；到省部级主政本省，或进入国家级岗位后方可协调。</div>';
      return '<div class="rg-ev" data-type="' + esc(ev.type) + '"><div class="rg-ev-h"><b>' + esc(ev.title) + '</b><span class="pill ' + (T.scope === "bad" ? "b" : "g") + '">' + esc(ev.type === "talent_flow" ? (ev.mod >= 0 ? "人才流入" : "人才外流") : (T.n || ev.type)) + '</span><em>' + esc(ev.start) + '–' + esc(ev.until) + ' 年</em></div>'
        + '<p class="rg-ev-t">' + esc(ev.text) + '</p>'
        + '<p class="rg-ev-fx"><span>短期</span>' + esc(ev.short) + '</p>'
        + '<p class="rg-ev-fx"><span>长期</span>' + esc(ev.long) + '</p>' + btns + '</div>';
    }).join("");
    var hist = s.hist.filter(function (h) { return h && h.until < ay; }).slice(-3).reverse().map(function (h) {
      return '<li>' + esc(h.start) + ' 年 · ' + esc(h.title) + '</li>';
    }).join("");
    return '<div class="rg-h sec-t rg-ev-h2">地区动态 <span class="pill">' + act.length + ' 项进行中</span></div>'
      + (cards || '<p class="rg-ev-none">当前没有正在发酵的地区事件。</p>')
      + (hist ? '<ul class="rg-ev-hist">' + hist + '</ul>' : '');
  }

  function selfTest(G) {
    G = G || curG();
    var bad = [];
    if (TYPE_KEYS.length !== 11) bad.push("types:" + TYPE_KEYS.length);
    TYPE_KEYS.forEach(function (t) { if (!TYPES[t].title || !TYPES[t].text || !(TYPES[t].opts || []).length) bad.push("def:" + t); });
    var rg = R(); if (!rg) return { ok: false, bad: ["no region"] };
    var pf = rg.profile("P06"), row = { enterprises: [], ledger: {} };
    if (!pf) bad.push("no profile");
    try { var ev = buildEvent("port_expand", pf, row, G, 2000); if (!ev.title || !ev.text || !ev.short || !ev.long) bad.push("build"); } catch (e) { bad.push("build throw"); }
    return { ok: bad.length === 0, types: TYPE_KEYS.length, bad: bad.slice(0, 5) };
  }

  HX.regEv = {
    v: EV_V, TYPES: TYPES, TYPE_KEYS: TYPE_KEYS, ensure: ensure, yearTick: yearTick, respond: respond,
    canDecide: canDecide, activeOf: activeOf, modOf: modOf, panelHtml: panelHtml, selfTest: selfTest,
    _buildEvent: buildEvent, _stateOf: stateOf
  };
})(typeof window !== "undefined" ? window : this);
