/* ============================================================
   全量村级（village.js）—— 0.18.55「全量村级」
   ------------------------------------------------------------
   REQ-C05 / REQ-C02：把乡镇（街道）再往下一级的村（社区）补齐——
   · 全量：每一省 / 市 / 县 / 乡（街道）都能摊出本乡镇的村（社区），
     10 省 × 11 市 × 12 县 × 10 镇 = 13,200 个乡级单位，不留空白。
   · 确定性：只由 (省, 市, 县, 镇) 名字与乡镇名录里的静态人口决定，
     不落存档、不抽随机种；哪一年点进来都是同一批村、同一组数字。
   · 每个村（社区）：名字 / 所属 / 驻地 / 人口、户数、劳动力、外出务工、
     耕地、集体经济收入、特色产业、发展档次与综合指数、村民（网格）小组、
     通村道路（里程与硬化率）、公共设施、在建 / 已立项 / 已完工项目、
     党员与两委人数、稳定的村 ID。
   · 数量随乡镇体量：街道 4–10 个社区；镇 6–16 个村；乡 4–12 个村；
     第一个是镇政府（街道办事处）驻地所在的村（社区）。
   · 挂载：window.HX.village = { forTown, itemsFor, find, selfTest }
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var CACHE = {}, ORDER = [], CAP = 240;
  var POPC = {};

  var V_HEAD = ["上", "下", "东", "西", "南", "北", "新", "老", "大", "小", "青", "白", "石", "柳", "杨", "枫", "桃", "松", "柏", "梅", "竹", "河", "溪", "岭", "桥", "湾", "坪", "塘", "坳", "滩", "岗", "坡", "林", "泉", "源", "渡", "双", "三", "五", "七", "九", "长", "高", "金", "银", "龙", "凤", "兴", "福", "永", "安", "和", "平", "丰", "盛", "富", "民", "乐", "康", "宁", "顺", "通", "旺", "清", "明", "春", "秋", "红", "黄"];
  var V_MID = ["河", "溪", "岭", "桥", "湾", "坪", "塘", "坳", "滩", "岗", "坡", "林", "泉", "源", "渡", "树", "山", "水", "田", "家", "口", "头", "背", "底", "边", "里", "前", "后"];
  var V_TAIL = ["", "", "", "村", "村", "村", "村", "庄", "湾", "坳", "坪", "寨", "铺", "坊", "沟"];
  var C_HEAD = ["朝阳", "康乐", "兴华", "滨河", "祥和", "枫林", "新城", "东城", "西城", "南城", "北城", "河湾", "柳岸", "文苑", "育才", "安居", "幸福", "团结", "和平", "前进", "光明", "振兴", "永安", "长乐", "民心", "清风", "翠竹", "金桂", "银杏", "明珠"];
  var V_IND = ["优质稻米", "高山茶叶", "设施蔬菜", "生态养殖", "林下经济", "乡村旅游", "农产品加工", "苗木花卉", "淡水养殖", "中药材种植", "竹木加工", "光伏发电", "农机服务", "果树种植", "劳务输出", "电商流通", "蚕桑养殖", "油菜制种"];
  var C_IND = ["社区商业", "物业服务", "来料加工", "便民服务", "电商物流", "家政服务", "餐饮民宿", "养老服务"];
  var FAC_POOL = [
    { k: "clinic", n: "村卫生室", sn: "社区卫生服务站", sym: "卫", p: 1.0 },
    { k: "serve", n: "便民服务点", sn: "社区服务站", sym: "便", p: 1.0 },
    { k: "water", n: "集中供水", sn: "集中供水", sym: "水", p: 0.86 },
    { k: "light", n: "路灯亮化", sn: "路灯亮化", sym: "灯", p: 0.78 },
    { k: "garden", n: "垃圾收运点", sn: "垃圾分类亭", sym: "垃", p: 0.72 },
    { k: "plaza", n: "文化广场", sn: "文体广场", sym: "文", p: 0.62 },
    { k: "book", n: "农家书屋", sn: "社区书屋", sym: "书", p: 0.6 },
    { k: "courier", n: "快递物流点", sn: "快递驿站", sym: "递", p: 0.56 },
    { k: "care", n: "养老服务点", sn: "日间照料中心", sym: "养", p: 0.52 },
    { k: "toilet", n: "公共厕所", sn: "公共厕所", sym: "厕", p: 0.44 },
    { k: "school", n: "村小学（教学点）", sn: "社区幼儿园", sym: "学", p: 0.42 },
    { k: "sewage", n: "污水处理设施", sn: "污水处理设施", sym: "污", p: 0.3 }
  ];
  var PROJ_POOL = [
    { n: "高标准农田建设", note: "田块归并、沟渠配套" },
    { n: "村内道路硬化", note: "通组入户路硬化" },
    { n: "饮水安全巩固提升", note: "管网改造、消毒设施" },
    { n: "分布式光伏", note: "屋顶光伏、收益归集体" },
    { n: "设施大棚（冷库）", note: "设施农业配套" },
    { n: "卫生室（服务站）改造", note: "诊室与药房达标" },
    { n: "文化广场建设", note: "舞台、健身器材" },
    { n: "生活污水治理", note: "管网与小微湿地" },
    { n: "村庄亮化工程", note: "主干道太阳能路灯" },
    { n: "电商服务站", note: "直播与代购代销" },
    { n: "山塘清淤整治", note: "蓄水灌溉保供" },
    { n: "危房改造与风貌整治", note: "住房安全与立面" }
  ];

  function hash(s) { return (typeof strHash === "function") ? strHash(s) : 0; }
  function clp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function formOf(town) {
    if (typeof townFormOf === "function") return townFormOf(town);
    var s = String(town || "");
    if (/乡$/.test(s)) return "乡";
    if (/街道$/.test(s)) return "街道";
    return "镇";
  }
  /* 乡镇静态人口（万人）：只认名录里的底数，不跟当年经济数走 —— 村数不随年份变 */
  function townStaticPop(k, city, county, town) {
    var ck = k + "|" + city + "|" + county;
    var m = POPC[ck];
    if (!m) {
      m = {};
      try {
        var ts = (typeof townsOfCounty === "function") ? (townsOfCounty(k, city, county) || []) : [];
        for (var i = 0; i < ts.length; i++) m[ts[i].n] = ts[i].pop > 0 ? ts[i].pop : 3;
      } catch (e) { }
      POPC[ck] = m;
      var ks = Object.keys(POPC);
      if (ks.length > 48) delete POPC[ks[0]];
    }
    return m[town] > 0 ? m[town] : 3;
  }

  function makeName(rng, used, kind, townBase) {
    for (var t = 0; t < 150; t++) {
      var nm;
      if (kind === "社区") nm = rng.pick(C_HEAD) + "社区";
      else {
        var h = rng.pick(V_HEAD);
        var m2 = rng.chance(0.42) ? rng.pick(V_MID) : "";
        if (m2 && m2 === h) m2 = "";
        var tl = rng.pick(V_TAIL);
        if (tl && tl === m2) tl = "";
        nm = h + m2 + tl;
        if (nm.length < 2) nm += "村";
        if (!/(村|庄|湾|坳|坪|寨|铺|坊|沟)$/.test(nm)) nm += "村";
      }
      if (used[nm]) continue;
      if (townBase && townBase.length >= 2 && nm.indexOf(townBase) >= 0) continue;
      used[nm] = 1;
      return nm;
    }
    var fb = (kind === "社区" ? "新苑" : "新桥") + (Object.keys(used).length + 1) + (kind === "社区" ? "社区" : "村");
    used[fb] = 1;
    return fb;
  }

  function build(k, city, county, town) {
    var form = formOf(town);
    var comm = (form === "街道");
    var basePop = townStaticPop(k, city, county, town);
    var rng = new RNG(hash("vil|" + k + "|" + city + "|" + county + "|" + town));
    var n;
    if (form === "街道") n = clp(Math.round(4 + basePop * 0.9), 4, 10);
    else if (form === "乡") n = clp(Math.round(5 + basePop * 0.9), 4, 12);
    else n = clp(Math.round(7 + basePop * 1.1), 6, 16);
    var totalPop = Math.max(1200, Math.round(basePop * 10000));
    var townBase = String(town || "").replace(/(镇|乡|街道)$/, "");
    var used = {}, ws = [], i;
    var wSeat = 1.9 + rng.next() * 0.6;
    for (i = 0; i < n; i++) ws.push(i === 0 ? wSeat : 0.55 + rng.next() * 0.95);
    var wsum = 0;
    for (i = 0; i < n; i++) wsum += ws[i];
    var list = [], acc = 0;
    for (i = 0; i < n; i++) {
      var last = (i === n - 1);
      var pop = last ? (totalPop - acc) : Math.round(totalPop * ws[i] / wsum);
      if (pop < 260) pop = 260;
      acc += pop;
      var nm = makeName(rng, used, form, townBase);
      var isSeat = (i === 0);
      var score = Math.round(clp(34 + rng.next() * 34 + (isSeat ? 8 : 0) + (comm ? 6 : 0) + (rng.chance(0.18) ? 10 : 0), 12, 96));
      var tier = score >= 72 ? (comm ? "示范社区" : "示范村")
        : (score >= 50 ? (comm ? "达标社区" : "达标村") : (comm ? "薄弱社区" : "薄弱村"));
      var hu = Math.max(40, Math.round(pop / (2.6 + rng.next() * 0.7)));
      var labor = Math.round(pop * (0.52 + rng.next() * 0.12));
      var outRate = clp(0.36 - score * 0.0024 + (form === "乡" ? 0.05 : 0) + (rng.next() - 0.5) * 0.12, 0.06, 0.5);
      var out = Math.round(labor * outRate);
      var land = comm ? Math.round(pop * (0.04 + rng.next() * 0.08)) : Math.round(pop * (0.7 + rng.next() * 1.25));
      var inc = Math.round((comm ? 16 : 6) + score * 0.55 + rng.next() * 24 + (isSeat ? 10 : 0));
      var ind = comm ? rng.pick(C_IND) : rng.pick(V_IND);
      var groups = comm ? clp(Math.round(pop / 700), 3, 12) : clp(Math.round(pop / 420), 2, 14);
      var km = Math.round((1.2 + rng.next() * 4.4) * 10) / 10;
      var hard = clp(Math.round(58 + score * 0.38 + rng.next() * 8), 52, 100);
      var pc = Math.round((1.5 + score / 46 + (isSeat ? 0.25 : 0) + rng.next() * 0.35) * 10) / 10;
      var gdp = Math.round(pop * pc / 100) / 100;
      var facs = [];
      for (var f = 0; f < FAC_POOL.length; f++) {
        var F = FAC_POOL[f];
        if (F.p >= 1 || rng.chance(clp(F.p * (0.5 + score / 110), 0, 0.96))) {
          facs.push({ k: F.k, n: comm ? F.sn : F.n, sym: F.sym });
        }
      }
      var pn = clp(1 + Math.round(rng.next() * 1.4 + (score >= 72 ? 0.6 : 0)), 1, 3);
      var projs = [], usedP = {};
      for (var q = 0; q < pn; q++) {
        var P = rng.pick(PROJ_POOL), tries = 0;
        while (usedP[P.n] && tries++ < 14) P = rng.pick(PROJ_POOL);
        usedP[P.n] = 1;
        var sr = rng.next();
        var st = sr < 0.4 ? "已完工" : (sr < 0.75 ? "在建" : "已立项");
        var yr = st === "已完工" ? -1 : (st === "在建" ? 0 : 1);
        projs.push({ n: P.n, note: P.note, st: st, yr: yr });
      }
      var party = Math.max(5, Math.round(pop * 0.028 + 6 + rng.next() * 10));
      var team = clp(Math.round(5 + rng.next() * 4), 5, 9);
      list.push({
        id: "v|" + k + "|" + city + "|" + county + "|" + town + "|" + nm,
        n: nm, k: k, city: city, county: county, town: town, form: comm ? "社区" : "村", seat: isSeat,
        pop: pop, popW: pop / 10000, hu: hu, labor: labor, out: out, land: land,
        inc: inc, ind: ind, score: score, tier: tier, tk: tier.slice(0, 2),
        pc: pc, gdp: gdp, groups: groups, roads: { km: km, hard: hard },
        facs: facs, projs: projs, party: party, team: team
      });
    }
    var tot = { pop: 0, hu: 0, land: 0, inc: 0, demo: 0, ok: 0, weak: 0 };
    for (i = 0; i < list.length; i++) {
      var v = list[i];
      tot.pop += v.pop; tot.hu += v.hu; tot.land += v.land; tot.inc += v.inc;
      if (v.tk === "示范") tot.demo++; else if (v.tk === "达标") tot.ok++; else tot.weak++;
    }
    return {
      k: k, city: city, county: county, town: town, form: form, list: list, n: list.length,
      pop: tot.pop, hu: tot.hu, land: tot.land, inc: tot.inc,
      demo: tot.demo, ok: tot.ok, weak: tot.weak, seat: list.length ? list[0].n : ""
    };
  }

  function forTown(k, city, county, town) {
    if (!town) return null;
    var key = k + "|" + (city || "") + "|" + (county || "") + "|" + town;
    if (CACHE[key]) return CACHE[key];
    var rec = build(k, city, county, town);
    CACHE[key] = rec;
    ORDER.push(key);
    if (ORDER.length > CAP) { var old = ORDER.shift(); delete CACHE[old]; }
    return rec;
  }

  /* 给下钻地图 / 列表用的一行：与乡镇条目的字段同口径（gdp 亿元、pop 万人、pc 万元） */
  function itemsFor(k, city, county, town) {
    var rec = forTown(k, city, county, town);
    if (!rec) return [];
    return rec.list.map(function (v) {
      return {
        n: v.n, gdp: v.gdp, pop: v.popW, pc: v.pc, seat: v.seat, form: v.form,
        tag: v.seat ? "驻地" : v.tier, tier: v.tier, hu: v.hu, inc: v.inc, land: v.land
      };
    });
  }

  function find(k, city, county, town, vName) {
    var rec = forTown(k, city, county, town);
    if (!rec) return null;
    for (var i = 0; i < rec.list.length; i++) if (rec.list[i].n === vName) return rec.list[i];
    return null;
  }

  function selfTest() {
    var flags = [];
    function need(o, ks, tag) {
      for (var i = 0; i < ks.length; i++) {
        if (o[ks[i]] === undefined || o[ks[i]] === null) flags.push(tag + " 缺 " + ks[i]);
      }
    }
    var towns = [];
    try {
      var provs = (typeof MAP_REGIONS !== "undefined") ? MAP_REGIONS : [];
      provs.forEach(function (p) {
        var cs = citiesOfProvince(p.k) || [];
        cs.slice(0, 1).forEach(function (c) {
          var cts = countiesOfCity(p.k, c.n) || [];
          cts.slice(0, 1).forEach(function (ct) {
            (townsOfCounty(p.k, c.n, ct.n) || []).forEach(function (t) { towns.push([p.k, c.n, ct.n, t.n]); });
          });
        });
      });
      /* 本省全部县×镇也过一遍（玩家实际会点到的地方） */
      var hk = (typeof playerRegionKey === "function") ? playerRegionKey() : "jianglan";
      citiesOfProvince(hk).slice(0, 2).forEach(function (c) {
        countiesOfCity(hk, c.n).forEach(function (ct) {
          (townsOfCounty(hk, c.n, ct.n) || []).forEach(function (t) { towns.push([hk, c.n, ct.n, t.n]); });
        });
      });
    } catch (e) { flags.push("乡镇名录读取失败: " + e.message); }
    if (!towns.length) flags.push("乡镇名录为空");
    var seenT = {}, uniqT = [];
    towns.forEach(function (a) { var q = a.join("|"); if (!seenT[q]) { seenT[q] = 1; uniqT.push(a); } });
    towns = uniqT;
    var ids = {}, forms = { "镇": 0, "乡": 0, "街道": 0 };
    towns.forEach(function (a) {
      var rec = forTown(a[0], a[1], a[2], a[3]);
      if (!rec || !rec.list.length) { flags.push(a[3] + " 无村"); return; }
      forms[rec.form] = (forms[rec.form] || 0) + 1;
      var tag = a[3], sumP = 0, names = {};
      rec.list.forEach(function (v) {
        need(v, ["id", "n", "pop", "hu", "labor", "out", "land", "inc", "ind", "score", "tier", "pc", "gdp", "groups", "roads", "facs", "projs", "party", "team"], tag + "/" + v.n);
        if (!v.pop || v.pop <= 0 || !isFinite(v.pop)) flags.push(tag + "/" + v.n + " 人口非法");
        if (isNaN(v.gdp) || v.gdp <= 0) flags.push(tag + "/" + v.n + " GDP 非法");
        if (!(v.pc > 0)) flags.push(tag + "/" + v.n + " 人均非法");
        if (names[v.n]) flags.push(tag + " 村名重复 " + v.n);
        names[v.n] = 1; sumP += v.pop;
        if (ids[v.id]) flags.push("村 ID 重复 " + v.id);
        ids[v.id] = 1;
        if (v.facs.length < 2) flags.push(tag + "/" + v.n + " 设施不足");
        if (!v.projs.length) flags.push(tag + "/" + v.n + " 无项目");
        if (rec.form === "街道" && v.form !== "社区") flags.push(tag + "/" + v.n + " 街道下应为社区");
        if (rec.form !== "街道" && v.form !== "村") flags.push(tag + "/" + v.n + " 镇乡下应为村");
      });
      if (!rec.list[0].seat) flags.push(tag + " 驻地不在首位");
      if (sumP !== rec.pop) flags.push(tag + " 人口合计不符");
      if (rec.n < 4 || rec.n > 16) flags.push(tag + " 村数越界 " + rec.n);
      if (rec.demo + rec.ok + rec.weak !== rec.n) flags.push(tag + " 档次合计不符");
      var again = build(a[0], a[1], a[2], a[3]);
      if (JSON.stringify(again.list) !== JSON.stringify(rec.list)) flags.push(tag + " 非确定性");
      if (forTown(a[0], a[1], a[2], a[3]) !== rec) flags.push(tag + " 缓存失效");
    });
    if (!forms["镇"] || !forms["乡"] || !forms["街道"]) flags.push("样本未覆盖 镇/乡/街道 三种建制");
    return flags;
  }

  HX.village = {
    forTown: forTown,
    itemsFor: itemsFor,
    find: find,
    selfTest: selfTest
  };
})(typeof window !== "undefined" ? window : this);
