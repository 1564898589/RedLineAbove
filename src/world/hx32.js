/* ============================================================
   hx32 —— 32 省「东澜共和国」世界接入层（阶段2）
   ------------------------------------------------------------
   数据/生成口径全部来自 v2：
     HX.names  32 省 / 市 / 县 / 镇 / 村名池
     HX.geo    真实自然地理底图 + 多边形剖分
     HX.world  hx2027：32 省 → 277 市 → 2,244 县 → 29,226 乡镇 → 365,508 村
   旧版《红线之上》的界面、地图详绘、存档结构与子系统保留；
   本层把旧版逐级取数接口（省/市/县/乡/村、资源、排名、属地）统一接到 32 省数据。
   不引入 v2 的壳 / ui/style.css / 平面色块地图。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var W = HX.world.get("hx2027");
  var DEFAULT_HOME = "P06"; /* 东澜省（国名同源，开局默认） */
  var CAPITAL_ID = "P01";   /* 云津市：首都/直辖市 */

  function num(v, d) { return (typeof v === "number" && isFinite(v)) ? v : (d || 0); }
  function gdpOf(id) { var b = W.base[id]; return b ? b.grp / 10000 : 0; }   /* 亿元 */
  function popOf(id) { var b = W.base[id]; return b ? b.pop / 10000 : 0; }   /* 万人 */
  function provinceRec(k) { return W.byId[k] || null; }
  function provCities(k) {
    var p = provinceRec(k);
    return p ? p.cities.map(function (id) { return W.byId[id]; }) : [];
  }
  function cityRec(k, cityName) {
    var cs = provCities(k), i;
    for (i = 0; i < cs.length; i++) if (cs[i].name === cityName) return cs[i];
    return cs[0] || null;
  }
  function cityCounties(ct) {
    return ct ? ct.counties.map(function (id) { return W.byId[id]; }) : [];
  }
  function countyRec(k, cityName, countyName) {
    var cs = cityCounties(cityRec(k, cityName)), i;
    for (i = 0; i < cs.length; i++) if (cs[i].name === countyName) return cs[i];
    return cs[0] || null;
  }
  function townRecsOf(k, cityName, countyName) {
    var cty = countyRec(k, cityName, countyName);
    return cty ? HX.world.townsOf(W, cty.id) : [];
  }
  function townRec(k, cityName, countyName, townName) {
    var ts = townRecsOf(k, cityName, countyName), i, s = String(townName || "");
    for (i = 0; i < ts.length; i++) if (ts[i].name === s) return ts[i];
    var base = s.replace(/(街道|镇|乡)$/, "");
    if (base && base !== s) {
      for (i = 0; i < ts.length; i++) if (String(ts[i].name).replace(/(街道|镇|乡)$/, "") === base) return ts[i];
    }
    return ts[0] || null;
  }

  /* ---------- 1. 32 省地图区划（保持旧版 MAP_REGIONS 形状） ---------- */
  var compDir = function (pt) {
    var dx = pt[0] - 480, dy = pt[1] - 517;
    var a = Math.atan2(-dy, dx) * 180 / Math.PI;
    var names = ["东", "东北", "北", "西北", "西", "西南", "南", "东南"];
    var i = Math.round(((a + 360) % 360) / 45) % 8;
    return names[i];
  };
  var terrTxt = function (pv) {
    return { plain: "地处平原", hill: "丘陵起伏", mountain: "山多地少", coast: "地处沿海平原" }[pv.terrain] || (pv.terrainLabel ? "地势" + pv.terrainLabel : "");
  };
  var MAP_REGIONS32 = W.provinces.map(function (pv) {
    var tr = pv.traitLabel || pv.trait || "";
    var res = (pv.resources || []).join("、");
    return {
      k: pv.id, n: pv.name, cap: pv.capName, kind: pv.id === CAPITAL_ID ? "capital" : (pv.kind === "直辖市" ? "muni" : ""),
      dir: compDir(pv.pole), x0: pv.bbox.x0, y0: pv.bbox.y0, x1: pv.bbox.x1, y1: pv.bbox.y1,
      gdp: gdpOf(pv.id), pop: popOf(pv.id),
      tone: tr + (terrTxt(pv) ? ("，" + terrTxt(pv)) : "") + (res ? ("；资源：" + res) : ""),
      trait: pv.trait, terrain: pv.terrain, coastal: !!pv.coastal, areaKm2: pv.areaKm2
    };
  });
  root.MAP_REGIONS = MAP_REGIONS32;
  if (typeof window !== "undefined") window.MAP_REGIONS = MAP_REGIONS32;

  /* ---------- 2. 真实地理底图 + 32 省轮廓 ---------- */
  if (typeof root.GEO_BASE !== "undefined" && root.GEO_BASE) {
    var GB = root.GEO_BASE;
    var provs32 = W.provinces.map(function (pv) {
      return {
        k: pv.id, name: pv.name, cap: pv.capName, label: [pv.pole[0], pv.pole[1]], dot: [pv.pole[0], pv.pole[1]],
        area: pv.areaKm2, polys: [pv.poly], bbox: pv.bbox
      };
    });
    GB.provs = provs32;
    root.GEO_PROVS = provs32;
    var pth = function (pts) {
      if (!pts || !pts.length) return "";
      var d = "M" + pts[0][0] + "," + pts[0][1];
      for (var i = 1; i < pts.length; i++) d += "L" + pts[i][0] + "," + pts[i][1];
      return d + "Z";
    };
    var shapes = {};
    provs32.forEach(function (pr) {
      var d = "";
      for (var j = 0; j < pr.polys.length; j++) d += pth(pr.polys[j]);
      shapes[pr.k] = { pts: pr.polys[0], d: d, c: pr.label || [480, 517], a: pr.area || 0 };
    });
    root.GEO_SHAPES = shapes;
    if (typeof GEO_PROVS !== "undefined") {
      try { GEO_PROVS = provs32; GEO_SHAPES = shapes; } catch (e) { }
    }
  }

  /* ---------- 3. 资源禀赋：由 v2 省份资源表生成（沿用旧版 RES_DEFS/RES_BY_PROV 形状） ---------- */
  var RES_GLYPH = {
    "煤炭": "煤", "铁矿": "铁", "石灰石": "石", "矿产": "矿", "水能": "电", "风能": "风",
    "农业耕地": "粮", "水资源": "水", "林地": "林", "森林": "林", "水源涵养": "涵", "生态景观": "生",
    "港口岸线": "港", "劳动力": "劳", "制造业配套": "制", "渔业": "渔", "航运": "航",
    "高校人才": "才", "研发平台": "研", "交通枢纽": "枢", "仓储用地": "仓", "人才": "才", "金融资本": "金",
    "自然景观": "景", "人文景观": "文", "劳动力输出": "劳", "财政积累": "财", "产业配套": "产", "旅游资源": "游"
  };
  if (typeof root.RES_DEFS !== "undefined") {
    var resDefs = root.RES_DEFS, resByProv = {};
    W.provinces.forEach(function (pv) {
      resByProv[pv.id] = (pv.resources || []).map(function (nm, i) {
        var key = "v32_" + i + "_" + nm;
        if (!resDefs[key]) resDefs[key] = { n: nm, g: RES_GLYPH[nm] || String(nm).slice(0, 1) };
        return key;
      });
    });
    root.RES_BY_PROV = resByProv;
  }

  /* ---------- 4. 出生地 32 省：沿用旧版 HOME_REGIONS 字段与天赋 ---------- */
  if (typeof root.TALENTS !== "undefined") {
    var TL = root.TALENTS;
    if (!TL.tech) TL.tech = { n: "科创", d: "高校与研发平台是你的家底：人才政策、成果转化和产业升级会反复摆到你面前，投入周期长但后劲足。" };
    if (!TL.tour) TL.tour = { n: "文旅", d: "山水人文是这里的本钱：文旅项目见效快，也最怕秩序、安全与环境上的疏漏。" };
    if (!TL.outflow) TL.outflow = { n: "劳务", d: "劳务输出与耕地是这里的基本盘：留住人、引回人，把外出务工的收入变成本地消费与投资，是这条路的主课题。" };
    if (!TL.rich) TL.rich = { n: "殷实", d: "财政积累与产业配套厚实：起点高、要求也高，守成不难，做出增量才见本事。" };
    if (!TL.transfer) TL.transfer = { n: "转移", d: "资源与农业底子厚，但区位偏：争取上级转移支付与帮扶项目，把资源变成产业，是这里的打法。" };
    if (!TL.agri) TL.agri = { n: "农业", d: "耕地与水资源是这里的基本盘：粮食安全、农民增收和县域经济，每一项都要算细账。" };
  }
  var TRAIT_HOME = {
    metro: { talent: "capital", base: { economy: 18, finance: 20, livelihood: 12, sentiment: 8 } },
    coastal_mfg: { talent: "trade", base: { economy: 14, finance: 16, livelihood: 10, environment: -4, debt: 6 } },
    port_trade: { talent: "trade", base: { economy: 14, finance: 14, livelihood: 8, environment: -3, debt: 4 } },
    logi: { talent: "market", base: { economy: 8, finance: 8, livelihood: 5, debt: 4 } },
    tech: { talent: "tech", base: { economy: 10, finance: 8, livelihood: 6, environment: 4 } },
    heavy: { talent: "industry", base: { economy: 2, finance: -6, environment: -12, debt: 14, livelihood: -2 } },
    energy: { talent: "resource", base: { economy: -4, finance: -6, environment: -14, debt: 10 } },
    agri: { talent: "agri", base: { economy: -4, finance: -6, livelihood: 2, environment: 8 } },
    eco: { talent: "eco", base: { economy: -6, finance: -8, environment: 14, livelihood: 2 } },
    tourism: { talent: "tour", base: { economy: 2, finance: 4, environment: 8, livelihood: 6 } },
    outflow: { talent: "outflow", base: { economy: -8, finance: -10, environment: 10, livelihood: -8, safety: -4 } },
    rich: { talent: "rich", base: { economy: 12, finance: 14, livelihood: 8 } },
    transfer: { talent: "transfer", base: { economy: -2, finance: -4, environment: 6, livelihood: 2 } }
  };
  var natGdpAll = 0, natPopAll = 0;
  W.provinces.forEach(function (pv) { natGdpAll += gdpOf(pv.id); natPopAll += popOf(pv.id); });
  var natPcAvg = natPopAll > 0 ? natGdpAll / natPopAll : 1;
  var HOME32 = W.provinces.map(function (pv) {
    var th = TRAIT_HOME[pv.trait] || TRAIT_HOME.logi;
    var pc = popOf(pv.id) > 0 ? gdpOf(pv.id) / popOf(pv.id) : natPcAvg;
    var ratio = natPcAvg > 0 ? pc / natPcAvg : 1;
    var achMul = Math.round(Math.max(0.78, Math.min(1.28, 1 + (1 - ratio) * 0.42)) * 100) / 100;
    var expect = Math.round(Math.max(0.84, Math.min(1.24, 1 + (ratio - 1) * 0.42)) * 100) / 100;
    var res = (pv.resources || []).join("、");
    return {
      k: pv.id, tag: pv.traitLabel || pv.kind, talent: th.talent,
      note: (terrTxt(pv) ? (terrTxt(pv) + "，") : "") + (pv.traitLabel || pv.kind) + (res ? ("；家底有" + res) : "") + "。",
      base: th.base, achMul: achMul, expect: expect, watched: pv.id === CAPITAL_ID,
      name: pv.name, kind: pv.kind, cap: pv.capName, gdp: gdpOf(pv.id), pop: popOf(pv.id)
    };
  });
  root.HOME_REGIONS = HOME32;
  root.homeRegion = function (k) {
    for (var i = 0; i < HOME32.length; i++) if (HOME32[i].k === k) return HOME32[i];
    for (var j = 0; j < HOME32.length; j++) if (HOME32[j].k === DEFAULT_HOME) return HOME32[j];
    return HOME32[0];
  };
  if (typeof root.TALENTS !== "undefined") {
    root.homeTalent = function (k) {
      var h = root.homeRegion(k);
      return (h && h.talent && root.TALENTS[h.talent]) ? root.TALENTS[h.talent] : null;
    };
  }
  root.homeEconIndex = function (k) {
    var gdp = (typeof root.regionGdp === "function") ? root.regionGdp(k) : 0;
    if (!(gdp > 0)) { var p0 = (typeof root.regionByKey === "function") ? root.regionByKey(k) : null; gdp = p0 ? p0.gdp : 0; }
    if (!gdp) return 1;
    var n = (typeof root.MAP_REGIONS !== "undefined" && root.MAP_REGIONS.length) ? root.MAP_REGIONS.length : 32;
    var avg = natGdpAll / Math.max(1, W.provinces.length);
    var base = avg > 0 ? avg : 1;
    return Math.round(gdp / base * 100) / 100;
  };

  /* ---------- 5. 逐级取数：省 → 市 → 县 → 乡镇 → 村（全部读 v2 世界） ---------- */
  var cacheCities = {}, cacheCounties = {}, cacheTowns = {};
  function cityEntries(k) {
    if (cacheCities[k]) return cacheCities[k];
    var arr = provCities(k).map(function (c) {
      return { n: c.name, id: c.id, gdp: gdpOf(c.id), pop: popOf(c.id), isCapital: !!c.isCapital, kind: c.kind, _ct: c };
    });
    cacheCities[k] = arr;
    return arr;
  }
  function countyEntries(k, cityName) {
    var ct = cityRec(k, cityName);
    if (!ct) return [];
    var key = k + "|" + ct.id;
    if (cacheCounties[key]) return cacheCounties[key];
    var arr = cityCounties(ct).map(function (q) {
      return { n: q.name, id: q.id, gdp: gdpOf(q.id), pop: popOf(q.id), kind: q.kind, _cty: q };
    });
    cacheCounties[key] = arr;
    return arr;
  }
  function townEntries(k, cityName, countyName) {
    var cty = countyRec(k, cityName, countyName);
    if (!cty) return [];
    var key = k + "|" + cty.id;
    if (cacheTowns[key]) return cacheTowns[key];
    var cb = W.base[cty.id] || { grp: 0, pop: 1 };
    var cGdp = cb.grp / 10000, cPop = cb.pop;
    var ts = HX.world.townsOf(W, cty.id);
    var arr = ts.map(function (t, idx) {
      var popW = t.pop / 10000;
      var gdp = cPop > 0 ? cGdp * (t.pop / cPop) : 0;
      return {
        n: t.name, id: t.id, gdp: gdp, pop: popW, pc: popW > 0 ? gdp / popW : 0,
        form: t.kind, kind: t.kind, seat: idx === 0, _tw: t, urban: t.urban, roads: t.roadHard
      };
    });
    /* 按人口平摊会让同县各镇人均财力一模一样，转移支付成了摆设；给每个镇一个确定性经济强度，按原总量归一，全县 GDP 不变 */
    if (arr.length > 1 && cGdp > 0) {
      var facs = arr.map(function (a) {
        var h = 0, str = String(a.n || a.id || "");
        for (var i = 0; i < str.length; i++) h = (h * 131 + str.charCodeAt(i)) & 0x7fffffff;
        return 0.72 + (h % 1000) / 1000 * 0.62;
      });
      var wSum = 0;
      arr.forEach(function (a, i) { wSum += facs[i] * a._tw.pop; });
      if (wSum > 0) arr.forEach(function (a, i) {
        a.gdp = cGdp * (a._tw.pop * facs[i]) / wSum;
        a.pc = a.pop > 0 ? a.gdp / a.pop : 0;
      });
    }
    cacheTowns[key] = arr;
    return arr;
  }
  function defaultCityName(k) {
    var p = provinceRec(k);
    if (!p) return "";
    var cap = p.capitalCityId ? W.byId[p.capitalCityId] : null;
    return cap ? cap.name : (provCities(k)[0] ? provCities(k)[0].name : "");
  }
  function defaultCountyName(k) {
    var cts = countyEntries(k, defaultCityName(k));
    return cts.length ? cts[0].n : "";
  }
  function defaultTownName(k) {
    var city = defaultCityName(k), county = defaultCountyName(k);
    var ts = townEntries(k, city, county);
    return ts.length ? ts[0].n : "";
  }

  root.citiesOfProvince = function (k) { return cityEntries(k); };
  root.cityEntry = function (k, cityName) {
    var cs = cityEntries(k);
    for (var i = 0; i < cs.length; i++) if (cs[i].n === cityName) return cs[i];
    return cs[0] || { n: "", id: "", gdp: 0, pop: 0 };
  };
  root.defaultCityOf = function (k) { return defaultCityName(k); };
  root.countiesOfCity = function (k, cityName) { return countyEntries(k, cityName); };
  root.townsOfCounty = function (k, cityName, countyName) { return townEntries(k, cityName, countyName); };
  root.townEntry = function (k, cityName, countyName, townName) {
    var ts = townEntries(k, cityName, countyName), i;
    for (i = 0; i < ts.length; i++) if (ts[i].n === townName) return ts[i];
    return ts[0] || { n: "", gdp: 0, pop: 0, pc: 0, form: "镇", seat: false };
  };
  root.townFind = function (ts, nm) {
    var i, s = String(nm || "");
    for (i = 0; i < ts.length; i++) if (ts[i].n === s) return ts[i];
    var base = s.replace(/(街道|镇|乡)$/, "");
    if (!base || base === s) return null;
    for (i = 0; i < ts.length; i++) if (String(ts[i].n).replace(/(街道|镇|乡)$/, "") === base) return ts[i];
    return null;
  };

  root.genLocalNames = function (k) {
    var city = defaultCityName(k);
    var counties = countyEntries(k, city).map(function (e) { return e.n; });
    var cityList = cityEntries(k).map(function (e) { return e.n; });
    var county = counties[0] || "";
    var ts = townEntries(k, city, county);
    return {
      city: city, county: county, town: ts.length ? ts[0].n : "",
      cities: cityList, counties: counties
    };
  };
  root.genLocalEcon = function (k) {
    var city = defaultCityName(k);
    return {
      cities: cityEntries(k).map(function (e) { return { n: e.n, gdp: e.gdp, pop: e.pop }; }),
      counties: countyEntries(k, city).map(function (e) { return { n: e.n, gdp: e.gdp, pop: e.pop }; })
    };
  };

  /* 保证 placeChain / placeProfile 一类旧函数拿到的是 32 省世界真实地名 */
  root.placeChain = function (k, sel) {
    var names = root.genLocalNames(k);
    var city = names.city, county = null, town = null;
    if (sel && sel.city) {
      var cs = cityEntries(k), hit = null;
      for (var i = 0; i < cs.length; i++) if (cs[i].n === sel.city) hit = cs[i].n;
      if (hit) city = hit;
    }
    var cts = countyEntries(k, city);
    if (sel && sel.county) {
      for (var j = 0; j < cts.length; j++) if (cts[j].n === sel.county) county = cts[j].n;
    }
    if (!county) county = (city === names.city) ? names.county : (cts[0] ? cts[0].n : "");
    var ts = townEntries(k, city, county);
    if (sel && sel.town) { var hitT = root.townFind(ts, sel.town); if (hitT) town = hitT.n; }
    if (!town) {
      for (var m = 0; m < ts.length; m++) if (ts[m].n === names.town) town = names.town;
      if (!town) town = ts[0] ? ts[0].n : "";
    }
    var picked = null;
    for (var t2 = 0; t2 < ts.length; t2++) if (ts[t2].n === town) picked = ts[t2];
    return { prov: k, city: city, county: county, town: town, form: picked ? picked.form : "镇" };
  };

  /* ---------- 6. 村级：把旧版 HX.village 接口接到 v2 villagesOf ---------- */
  function villageObjects(k, cityName, countyName, townName) {
    var tw = townRec(k, cityName, countyName, townName);
    if (!tw) return null;
    var cty = W.byId[tw.countyId];
    var tb = W.base[cty.id] || { grp: 0, pop: 1 };
    var townGdp = (tb.grp / 10000) * (tw.pop / Math.max(1, tb.pop)); /* 亿元 */
    var city = cityName, county = countyName, town = tw.name;
    var vs = HX.world.villagesOf(W, tw.id);
    var list = vs.map(function (v, idx) {
      var pop = v.pop; /* 人 */
      var gdp = tw.pop > 0 ? townGdp * pop / tw.pop : 0;
      var pcV = pop > 0 ? (gdp * 10000 / pop) : 0;
      var h = HX.hash(W.seed + "|vscore|" + v.id);
      var bad = (tw.trait === "outflow" || tw.trait === "transfer") ? 4 : 0;
      var score = Math.max(15, Math.min(96, 36 + (h % 38) + (idx === 0 ? 9 : 0) - bad));
      var form = (/社区$/.test(v.name) || v.kind === "社区") ? "社区" : "村";
      var tier = score >= 72 ? (form === "社区" ? "示范社区" : "示范村")
        : (score >= 50 ? (form === "社区" ? "达标社区" : "达标村") : (form === "社区" ? "薄弱社区" : "薄弱村"));
      var hu = v.households || Math.max(30, Math.round(pop / 3.2));
      var labor = Math.max(10, Math.round(pop * (0.54 + (h % 9) / 100)));
      var outRate = Math.max(0.06, Math.min(0.5, 0.34 - score * 0.002 + (tw.trait === "outflow" ? 0.06 : 0)));
      var out = Math.round(labor * outRate);
      var land = form === "社区" ? Math.round(pop * (0.04 + (h % 5) / 100)) : Math.round(pop * (0.7 + (h % 90) / 100));
      var inc = Math.round((form === "社区" ? 16 : 6) + score * 0.55 + (h % 17) + (idx === 0 ? 10 : 0));
      var ind = v.industry || "种植业";
      var groups = form === "社区" ? Math.max(3, Math.min(12, Math.round(pop / 700))) : Math.max(2, Math.min(14, Math.round(pop / 420)));
      var km = v.roads && v.roads.km ? v.roads.km : Math.round((1.2 + (h % 40) / 10) * 10) / 10;
      var hard = v.roads && v.roads.hard != null ? v.roads.hard : Math.max(52, Math.min(100, Math.round(58 + score * 0.38)));
      var facs = [];
      var fm = v.fac || {};
      var FACN = {
        clinic: ["卫生室", "卫"], school: ["文化广场", "文"], water: ["安全饮水", "水"],
        broadband: ["宽带网络", "网"], streetlights: ["路灯", "灯"]
      };
      Object.keys(fm).forEach(function (fk) {
        if (fm[fk]) facs.push({ k: fk, n: (FACN[fk] && FACN[fk][0]) || fk, sym: (FACN[fk] && FACN[fk][1]) || "设" });
      });
      if (facs.length < 2) {
        facs.push({ k: "road", n: "通村公路", sym: "路" });
        facs.push({ k: "hall", n: "党群服务中心", sym: "党" });
      }
      var h2 = HX.hash(W.seed + "|vproj|" + v.id);
      var PN = ["通组道路硬化", "安全饮水提升", "高标准农田建设", "人居环境整治", "村集体经济项目", "文化广场修缮"];
      var pn = 1 + (h2 % 3), projs = [];
      for (var q = 0; q < pn; q++) {
        var stR = (h2 >>> (q * 3)) % 10;
        var st = stR < 4 ? "已完工" : (stR < 8 ? "在建" : "已立项");
        projs.push({
          n: PN[(h2 + q * 7) % PN.length],
          note: st === "已完工" ? "已完成验收并投入使用" : (st === "在建" ? "已开工，按节点推进" : "已完成前期论证，待资金下达"),
          st: st, yr: st === "已完工" ? -1 : (st === "在建" ? 0 : 1)
        });
      }
      var party = Math.max(5, Math.round(pop * 0.028 + 6 + (h % 9)));
      var team = 5 + (h % 5);
      return {
        id: v.id, n: v.name, k: k, city: city, county: county, town: town, form: form, seat: idx === 0,
        pop: pop, popW: pop / 10000, hu: hu, labor: labor, out: out, land: land,
        inc: inc, ind: ind, score: score, tier: tier, tk: tier.slice(0, 2), pc: pcV, gdp: gdp,
        groups: groups, roads: { km: km, hard: hard }, facs: facs, projs: projs,
        party: party, team: team, _v2: v
      };
    });
    var tot = { pop: 0, hu: 0, land: 0, inc: 0, demo: 0, ok: 0, weak: 0 };
    for (var i = 0; i < list.length; i++) {
      var vv = list[i];
      tot.pop += vv.pop; tot.hu += vv.hu; tot.land += vv.land; tot.inc += vv.inc;
      if (vv.tk === "示范") tot.demo++; else if (vv.tk === "达标") tot.ok++; else tot.weak++;
    }
    return {
      k: k, city: city, county: county, town: town, form: tw.kind, list: list, n: list.length,
      pop: tot.pop, hu: tot.hu, land: tot.land, inc: tot.inc,
      demo: tot.demo, ok: tot.ok, weak: tot.weak, seat: list.length ? list[0].n : ""
    };
  }
  if (HX.village) {
    var vcache = {}, vorder = [], vcap = 400;
    var vFor = function (k, city, county, town) {
      if (!town) return null;
      var key = k + "|" + (city || "") + "|" + (county || "") + "|" + town;
      if (vcache[key]) return vcache[key];
      var rec = villageObjects(k, city, county, town);
      vcache[key] = rec; vorder.push(key);
      if (vorder.length > vcap) { var old = vorder.shift(); delete vcache[old]; }
      return rec;
    };
    HX.village.forTown = vFor;
    HX.village.itemsFor = function (k, city, county, town) {
      var rec = vFor(k, city, county, town);
      if (!rec) return [];
      return rec.list.map(function (v) {
        return {
          n: v.n, gdp: v.gdp, pop: v.popW, pc: v.pc, seat: v.seat, form: v.form,
          tag: v.seat ? "驻地" : v.tier, tier: v.tier, hu: v.hu, inc: v.inc, land: v.land
        };
      });
    };
    HX.village.find = function (k, city, county, town, vName) {
      var rec = vFor(k, city, county, town);
      if (!rec) return null;
      for (var i = 0; i < rec.list.length; i++) if (rec.list[i].n === vName) return rec.list[i];
      return null;
    };
    HX.village.selfTest = function () {
      var flags = [];
      try {
        var ps = root.MAP_REGIONS || [];
        var checked = 0;
        ps.slice(0, 4).forEach(function (p) {
          var c = root.citiesOfProvince(p.k)[0];
          if (!c) return;
          var cts = root.countiesOfCity(p.k, c.n);
          if (!cts.length) return;
          var ts = root.townsOfCounty(p.k, c.n, cts[0].n);
          ts.slice(0, 2).forEach(function (t) {
            var rec = vFor(p.k, c.n, cts[0].n, t.n);
            checked++;
            if (!rec || !rec.list.length) { flags.push(t.n + " 无村"); return; }
            var sum = 0, seen = {};
            rec.list.forEach(function (v) {
              sum += v.pop;
              if (!v.pop || v.pop <= 0) flags.push(t.n + "/" + v.n + " 人口非法");
              if (!(v.gdp > 0)) flags.push(t.n + "/" + v.n + " GDP 非法");
              if (seen[v.n]) flags.push(t.n + " 村名重复 " + v.n);
              seen[v.n] = 1;
              if (!v.facs.length) flags.push(t.n + "/" + v.n + " 设施为空");
              if (!v.projs.length) flags.push(t.n + "/" + v.n + " 无项目");
            });
            if (sum !== rec.pop) flags.push(t.n + " 人口合计不符");
            if (!rec.list[0].seat) flags.push(t.n + " 驻地不在首位");
          });
        });
        if (!checked) flags.push("村级样本为空");
      } catch (e) { flags.push("村级自检异常: " + (e && e.message)); }
      return flags;
    };
  }

  /* ---------- 7. 旧存档 10 省 → 32 省迁移 ---------- */
  var LEGACY_MAP = {
    beiyuan: "P05", zhongjing: "P01", zhongzhou: "P24", jianglan: "P06", xichuan: "P17",
    yunling: "P07", nanze: "P20", donghai: "P10", haiyun: "P16", lingnan: "P19"
  };
  function migrateHomeKey(hk) {
    if (hk && provinceRec(hk)) return { k: hk, migrated: false };
    if (hk && LEGACY_MAP[hk]) return { k: LEGACY_MAP[hk], migrated: true };
    return { k: DEFAULT_HOME, migrated: true };
  }
  root.hx32 = {
    W: W, DEFAULT_HOME: DEFAULT_HOME, CAPITAL_ID: CAPITAL_ID,
    provinceRec: provinceRec, migrateHomeKey: migrateHomeKey,
    counts: W.counts, country: W.country,
    legacyMap: LEGACY_MAP
  };

  /* ---------- 8. 启动时世界观默认值 ---------- */
  if (typeof root.WORLD !== "undefined" && root.WORLD) {
    var w0 = root.WORLD;
    w0.country = W.country.name;
    w0.home = DEFAULT_HOME;
    w0.province = provinceRec(DEFAULT_HOME).name;
    w0.provCap = defaultCityName(DEFAULT_HOME);
    w0.city = defaultCityName(DEFAULT_HOME);
    w0.county = defaultCountyName(DEFAULT_HOME);
    w0.town = defaultTownName(DEFAULT_HOME);
    if (typeof root.rebuildPlaces === "function") {
      try { root.rebuildPlaces(); } catch (e) { }
    }
  }
  root.GEO_COUNTRY = W.country.name;
})(typeof window !== "undefined" ? window : this);
