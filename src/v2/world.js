/* world/world —— 全国世界底盘：东澜共和国 32 省 → 市 → 县 → 按需乡镇 → 按需村庄；交通网络与基线数据 */
(function () {
  var HX = window.HX = window.HX || {};
  var U = HX.util, geo = HX.geo;

  var COUNTRY = { name: "东澜共和国", short: "东澜", code: "DL", AREA_KM2: 4250000 };
  var SECT = ["agr", "energy", "mfg", "constr", "logi", "trade", "svc", "tech", "tour", "pub"];
  var SECT_CN = { agr: "农业", energy: "能源矿业", mfg: "制造业", constr: "建筑业", logi: "物流交通", trade: "商贸", svc: "生活服务", tech: "科技研发", tour: "文旅", pub: "公共服务" };

  var TRAITS = {
    metro: { label: "大都市", pc: 132000, coastal: true, sectors: [0.01, 0.02, 0.19, 0.08, 0.08, 0.19, 0.18, 0.12, 0.04, 0.09] },
    coastal_mfg: { label: "沿海制造业地区", pc: 110000, coastal: true, sectors: [0.04, 0.04, 0.40, 0.08, 0.07, 0.11, 0.09, 0.07, 0.02, 0.08] },
    port_trade: { label: "港口贸易地区", pc: 114000, coastal: true, sectors: [0.03, 0.04, 0.22, 0.07, 0.15, 0.24, 0.09, 0.05, 0.03, 0.08] },
    logi: { label: "内陆物流枢纽", pc: 88000, coastal: false, sectors: [0.06, 0.06, 0.20, 0.08, 0.24, 0.14, 0.08, 0.03, 0.02, 0.09] },
    tech: { label: "科技创新城市", pc: 145000, coastal: false, sectors: [0.02, 0.03, 0.24, 0.06, 0.05, 0.09, 0.11, 0.24, 0.03, 0.13] },
    heavy: { label: "重工业基地", pc: 78000, coastal: false, sectors: [0.04, 0.14, 0.38, 0.09, 0.09, 0.07, 0.06, 0.04, 0.01, 0.08] },
    energy: { label: "能源资源型地区", pc: 88000, coastal: false, sectors: [0.03, 0.42, 0.18, 0.08, 0.09, 0.06, 0.05, 0.02, 0.01, 0.06] },
    agri: { label: "农业主产区", pc: 58000, coastal: false, sectors: [0.24, 0.03, 0.16, 0.07, 0.06, 0.10, 0.08, 0.02, 0.03, 0.21] },
    eco: { label: "山区生态保护区", pc: 55000, coastal: false, sectors: [0.10, 0.05, 0.09, 0.06, 0.04, 0.07, 0.08, 0.03, 0.20, 0.28] },
    tourism: { label: "旅游城市", pc: 82000, coastal: true, sectors: [0.05, 0.03, 0.10, 0.07, 0.07, 0.15, 0.17, 0.03, 0.25, 0.08] },
    outflow: { label: "人口外流老龄化地区", pc: 52000, coastal: false, sectors: [0.12, 0.06, 0.14, 0.07, 0.06, 0.10, 0.10, 0.02, 0.04, 0.29] },
    rich: { label: "财政富裕地区", pc: 150000, coastal: false, sectors: [0.02, 0.03, 0.25, 0.06, 0.08, 0.14, 0.13, 0.13, 0.05, 0.11] },
    transfer: { label: "转移支付依赖地区", pc: 48000, coastal: false, sectors: [0.16, 0.05, 0.13, 0.07, 0.05, 0.09, 0.08, 0.02, 0.06, 0.29] }
  };
  var PROV_TRAITS = ["metro", "metro", "metro", "metro", "metro", "coastal_mfg", "coastal_mfg", "coastal_mfg", "coastal_mfg", "coastal_mfg", "port_trade", "port_trade", "port_trade", "logi", "logi", "tech", "tech", "heavy", "heavy", "heavy", "energy", "energy", "agri", "agri", "agri", "eco", "eco", "tourism", "outflow", "outflow", "rich", "transfer"];
  /* 省级区域的体貌用词：城市的「旅游城市」「科技创新城市」放到省名后面不通，省级单用一套 */
  var PROV_LABELS = {
    metro: "都市核心区", coastal_mfg: "沿海工业省份", port_trade: "港口贸易省份", logi: "内陆枢纽省份",
    tech: "科教资源省份", heavy: "老工业省份", energy: "能源资源省份", agri: "农业主产省份",
    eco: "生态涵养省份", tourism: "文旅省份", outflow: "劳务输出省份", rich: "财政殷实省份", transfer: "转移支付省份"
  };
  var TERRAIN_CN = { plain: "平原", hill: "丘陵", mountain: "山地", coast: "沿海平原" };
  var RES_BY_TRAIT = {
    agri: ["农业耕地", "水资源", "林地"], energy: ["煤炭", "水能", "风能", "矿产"], heavy: ["铁矿", "石灰石", "煤炭"],
    coastal_mfg: ["港口岸线", "劳动力", "制造业配套"], port_trade: ["港口岸线", "渔业", "航运"], tech: ["高校人才", "研发平台"],
    logi: ["交通枢纽", "仓储用地"], metro: ["人才", "金融资本", "港口岸线"], tourism: ["自然景观", "人文景观"],
    eco: ["森林", "水源涵养", "生态景观"], outflow: ["劳动力输出", "农业耕地"], rich: ["财政积累", "产业配套"], transfer: ["旅游资源", "农业耕地"]
  };

  function normArr(a) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i]; var o = []; for (i = 0; i < a.length; i++) o.push(a[i] / s); return o; }
  function allocInt(total, weights) {
    var s = 0, i; for (i = 0; i < weights.length; i++) s += weights[i];
    var out = [], acc = 0, sum = 0;
    for (i = 0; i < weights.length; i++) { var v = Math.floor(total * weights[i] / s); out.push(v); sum += v; }
    var rem = total - sum, idx = 0; while (rem > 0) { out[idx % out.length] += 1; rem--; idx++; }
    return out;
  }
  function terrainOf(g, poly, pole) {
    var e = g.elevAt(pole[0], pole[1]);
    var coast = g.nearCoast(pole[0], pole[1], 13);
    var t = e > 0.56 ? "mountain" : e > 0.34 ? "hill" : "plain";
    if (coast && t === "plain") t = "coast";
    return t;
  }
  function blendSectors(traitKey, urban, r, sectorShift) {
    var tpl = TRAITS[traitKey].sectors, urbanTpl = TRAITS.metro.sectors, out = [];
    for (var i = 0; i < SECT.length; i++) {
      var v = tpl[i] * 0.72 + urbanTpl[i] * urban * 0.28;
      v *= Math.exp(r.range(-0.22, 0.22));
      out.push(Math.max(0.004, v));
    }
    return normArr(out);
  }

  function generate(seed) {
    seed = String(seed || "hx2027");
    var r = HX.seedRng("world|" + seed);
    var g = geo.build(seed);
    var landAreaPx = Math.abs(geo.polyArea(g.land));
    var km2PerPx = COUNTRY.AREA_KM2 / landAreaPx;
    var kmPerPx = Math.sqrt(km2PerPx);
    var W = { seed: seed, country: COUNTRY, geo: g, KM_PER_PX: Math.round(kmPerPx * 1000) / 1000, SECT: SECT, SECT_CN: SECT_CN, TRAITS: TRAITS, TERRAIN_CN: TERRAIN_CN };
    var byId = W.byId = {};
    var usedNames = {};
    HX.names.PROVINCE_CAPS.forEach(function (n) { usedNames[n] = 1; });

    /* ---------- 1. 32 省：切分国土，按地理次序分配省名，4 个最小地块作直辖市 ---------- */
    var cells = geo.partition(g.land, geo.genWeights(32, r, -0.45, 0.45), r);
    var info = cells.map(function (poly, i) {
      var pl = geo.pole(poly), bb = geo.bbox(poly);
      return { poly: poly, pole: pl, bbox: bb, areaPx: Math.abs(geo.polyArea(poly)), cx: geo.polyCentroid(poly)[0], cy: geo.polyCentroid(poly)[1] };
    });
    var byAreaAsc = info.slice().sort(function (a, b) { return a.areaPx - b.areaPx; });
    var muniSet = [byAreaAsc[0], byAreaAsc[1], byAreaAsc[2], byAreaAsc[3]];
    var rest = info.filter(function (c) { return muniSet.indexOf(c) < 0; });
    /* 非直辖市地块按自西北向东南的次序排，对应固定的 28 个省名 */
    rest.sort(function (a, b) { return (a.cy * 0.55 + a.cx * 0.45) - (b.cy * 0.55 + b.cx * 0.45); });
    muniSet.sort(function (a, b) { return a.cx - b.cx; });

    var popTarget = Math.round((5.85 + r.int(0, 40) / 100) * 1e8);
    var provinces = [];
    var provDefs = [];
    HX.names.MUNIS.forEach(function (d, i) { provDefs.push({ def: d, cell: muniSet[i], kind: "直辖市" }); });
    HX.names.PROVINCES.forEach(function (d, i) { provDefs.push({ def: d, cell: rest[i], kind: "省" }); });

    var coastalFlags = provDefs.map(function (pd) { return g.nearCoast(pd.cell.pole[0], pd.cell.pole[1], 20); });
    /* 特征池：直辖市固定 metro；其余按沿海/内陆分配 */
    var coastalTraits = ["coastal_mfg", "coastal_mfg", "coastal_mfg", "coastal_mfg", "port_trade", "port_trade", "port_trade", "tourism", "metro", "logi", "tech"];
    var inlandTraits = ["logi", "logi", "tech", "tech", "heavy", "heavy", "heavy", "energy", "energy", "agri", "agri", "agri", "eco", "eco", "tourism", "outflow", "outflow", "rich", "transfer", "agri", "heavy", "energy", "eco", "tech"];
    var cCoastal = [], cInland = [];
    for (var pi = 4; pi < provDefs.length; pi++) (coastalFlags[pi] ? cCoastal : cInland).push(pi);
    var traitOfProv = {};
    for (var mi = 0; mi < 4; mi++) traitOfProv[mi] = "metro";
    cCoastal.forEach(function (idx, i) { traitOfProv[idx] = coastalTraits[i % coastalTraits.length]; });
    cInland.forEach(function (idx, i) { traitOfProv[idx] = inlandTraits[i % inlandTraits.length]; });

    var pWeights = provDefs.map(function (pd, i) {
      var tr = TRAITS[traitOfProv[i]];
      return Math.pow(pd.cell.areaPx, 0.28) * (0.7 + tr.pc / 200000) * Math.exp(r.range(-0.22, 0.22)) * (i < 4 ? 1.35 : 1);
    });
    var pPops = allocInt(popTarget, pWeights);

    provDefs.forEach(function (pd, i) {
      var id = "P" + String(i + 1).padStart(2, "0");
      var trKey = traitOfProv[i], tr = TRAITS[trKey];
      var pole = pd.cell.pole;
      var terrain = terrainOf(g, pd.cell.poly, pole);
      var coastal = coastalFlags[i];
      var temp = U.round(19.5 - 0.028 * (pole[1] - 120) + r.range(-1.2, 1.2), 1);
      var rain = Math.round(520 + 760 * (pole[0] - 160) / 740 + 420 * (pole[1] - 110) / 520 + r.range(-90, 90));
      var rec = {
        id: id, seq: i + 1, name: pd.def.name, short: pd.def.short, kind: pd.kind, capName: pd.def.cap,
        trait: trKey, traitLabel: pd.kind === "直辖市" ? "直辖市" : (PROV_LABELS[trKey] || tr.label), poly: pd.cell.poly, pole: pole, bbox: pd.cell.bbox,
        areaKm2: Math.round(pd.cell.areaPx * km2PerPx), terrain: terrain, terrainLabel: TERRAIN_CN[terrain], coastal: coastal,
        climate: { temp: temp, rain: rain }, resources: (RES_BY_TRAIT[trKey] || []).concat(coastal ? ["渔业"] : []),
        cities: [], capitalCityId: null
      };
      provinces.push(rec); byId[id] = rec;
    });

    /* ---------- 2. 市（直辖市为单一市，其余每省 8–13 个地级市） ---------- */
    var cities = [], cityNames = {};
    var citySeq = 0;
    provinces.forEach(function (pv) {
      var rc = HX.seedRng("cities|" + seed + "|" + pv.id);
      var n = pv.kind === "直辖市" ? 1 : (pv.trait === "metro" ? 9 + rc.int(0, 2) : 8 + rc.int(0, 4));
      var parts = n === 1 ? [pv.poly] : geo.partition(pv.poly, geo.genWeights(n, rc, -0.4, 0.4), rc);
      /* 省会：取面积最大的那块（城市规模更像中心） */
      var idxCap = 0, maxA = -1;
      for (var i = 0; i < parts.length; i++) { var a = Math.abs(geo.polyArea(parts[i])); if (a > maxA) { maxA = a; idxCap = i; } }
      for (var k = 0; k < parts.length; k++) {
        citySeq++;
        var poly = parts[k];
        var pl = geo.pole(poly), bb = geo.bbox(poly);
        var name = k === idxCap ? pv.capName : HX.names.city(rc, usedNames);
        var isCap = k === idxCap;
        var cityTrait = pv.trait;
        if (n > 1 && !isCap && rc.chance(0.55)) {
          var terrC = terrainOf(g, poly, pl);
          var pool = terrC === "mountain" ? ["eco", "tourism", "energy", "agri"] : terrC === "hill" ? ["energy", "heavy", "logi", "agri", "outflow"] : ["agri", "logi", "heavy", "coastal_mfg", "outflow", "transfer", "metro"];
          if (g.nearCoast(pl[0], pl[1], 16)) pool = ["coastal_mfg", "port_trade", "tourism", "metro", "logi"];
          cityTrait = rc.pick(pool);
        }
        var terr = terrainOf(g, poly, pl);
        var rec = {
          id: pv.id + "C" + String(k + 1).padStart(2, "0"), pid: pv.id, seq: k + 1, name: name,
          kind: pv.kind === "直辖市" ? "市辖区" : (rc.chance(0.1) ? "自治州" : "地级市"),
          isCapital: isCap, trait: cityTrait, traitLabel: TRAITS[cityTrait].label,
          poly: poly, pole: pl, bbox: bb, areaKm2: Math.round(Math.abs(geo.polyArea(poly)) * km2PerPx),
          terrain: terr, terrainLabel: TERRAIN_CN[terr], coastal: g.nearCoast(pl[0], pl[1], 16),
          counties: []
        };
        if (pv.kind === "直辖市") pv.capitalCityId = rec.id;
        if (isCap) pv.capitalCityId = rec.id;
        pv.cities.push(rec.id);
        cities.push(rec); byId[rec.id] = rec;
      }
    });

    /* ---------- 3. 县 / 区 / 县级市 ---------- */
    var counties = [], countyNames = {}, countySeq = 0;
    cities.forEach(function (ct) {
      var pv = byId[ct.pid];
      var rc = HX.seedRng("counties|" + seed + "|" + ct.id);
      var n = pv.kind === "直辖市" ? 9 + rc.int(0, 3) : (ct.isCapital ? 7 + rc.int(0, 2) : 6 + rc.int(0, 4));
      var parts = geo.partition(ct.poly, geo.genWeights(n, rc, -0.38, 0.38), rc);
      for (var k = 0; k < parts.length; k++) {
        countySeq++;
        var poly = parts[k];
        var pl = geo.pole(poly), bb = geo.bbox(poly);
        var ctype;
        /* 每个市留一个经开区：县级建制不只有县、区、县级市，
           开发区的牌子与主官称呼在落点时是另一套，地图上也得真找得到。 */
        if (k === parts.length - 1) ctype = "经开区";
        else if (pv.kind === "直辖市") ctype = "区";
        else if (k === 0 && ct.isCapital) ctype = "区";
        else if (k <= 1 && rc.chance(0.6)) ctype = "区";
        else if (rc.chance(0.25)) ctype = "县级市";
        else ctype = "县";
        var cname = HX.names.county(rc, countyNames, ctype);
        var cTrait = ct.trait;
        if (rc.chance(0.5)) {
          var tt = terrainOf(g, poly, pl);
          var pool = tt === "mountain" ? ["eco", "tourism", "agri", "energy"] : tt === "hill" ? ["agri", "energy", "outflow", "tourism", "logi"] : ["agri", "agri", "logi", "heavy", "outflow", "transfer", "coastal_mfg", "port_trade"];
          cTrait = rc.pick(pool);
        }
        var terr = terrainOf(g, poly, pl);
        var rec = {
          id: ct.id + "K" + String(k + 1).padStart(2, "0"), cid: ct.id, pid: ct.pid, seq: k + 1, name: cname, kind: ctype,
          trait: cTrait, traitLabel: TRAITS[cTrait].label, poly: poly, pole: pl, bbox: bb,
          areaKm2: Math.max(120, Math.round(Math.abs(geo.polyArea(poly)) * km2PerPx)),
          terrain: terr, terrainLabel: TERRAIN_CN[terr], coastal: g.nearCoast(pl[0], pl[1], 13)
        };
        ct.counties.push(rec.id);
        counties.push(rec); byId[rec.id] = rec;
      }
    });

    /* ---------- 4. 人口分配（省→市→县），逐级守恒 ---------- */
    cities.forEach(function (ct) {
      var rc = HX.seedRng("popc|" + seed + "|" + ct.id);
      var ws = ct.counties.map(function (kid, i) {
        var k = byId[kid];
        var urbanBias = k.kind === "区" ? 1.9 : k.kind === "县级市" ? 1.35 : 1.0;
        return urbanBias * Math.exp(rc.range(-0.32, 0.32)) * (i === 0 ? 1.25 : 1);
      });
      var pops = allocInt(1e6, ws);
      ct._share = pops;
    });
    /* province pop → cities by council of county shares (deterministic via city's counties count/weights) */
    provinces.forEach(function (pv) {
      var rp = HX.seedRng("popp|" + seed + "|" + pv.id);
      var ws = pv.cities.map(function (cid) {
        var ct = byId[cid];
        var s = 0; for (var i = 0; i < ct._share.length; i++) s += ct._share[i];
        return (ct.isCapital ? 1.5 : 1) * (0.45 + s / 1e6) * Math.exp(rp.range(-0.2, 0.2));
      });
      var tot = 0; pv.cities.forEach(function (cid, i) { tot += ws[i]; });
      var cPops = allocInt(pv._pop, ws);
      pv.cities.forEach(function (cid, i) {
        var ct = byId[cid], rc = HX.seedRng("popcc|" + seed + "|" + cid);
        var ws2 = ct.counties.map(function (kid, k) {
          var rec = byId[kid]; return rec._w;
        });
        var tot2 = 0; ws2.forEach(function (w) { tot2 += w; });
        var kPops = allocInt(cPops[i], ws2);
        ct.counties.forEach(function (kid, k) { byId[kid]._pop = kPops[k]; });
        ct._pop = cPops[i];
      });
    });
    /* 省人口里先要权：用「面积 × 特征」 */
    var pw2 = provinces.map(function (pv) {
      var tr = TRAITS[pv.trait];
      return Math.pow(pv.areaKm2, 0.24) * (0.55 + tr.pc / 190000) * Math.exp(r.fork("pwp" + pv.id).range(-0.25, 0.25));
    });
    var pPops2 = allocInt(popTarget, pw2);
    provinces.forEach(function (pv, i) { pv._pop = pPops2[i]; });
    provinces.forEach(function (pv) {
      var rp = HX.seedRng("popp|" + seed + "|" + pv.id);
      var ws = pv.cities.map(function (cid) {
        var ct = byId[cid];
        var s = 0; for (var i = 0; i < ct._share.length; i++) s += ct._share[i];
        return (ct.isCapital ? 1.5 : 1) * (0.45 + s / 1e6) * Math.exp(rp.range(-0.2, 0.2));
      });
      var cPops = allocInt(pv._pop, ws);
      pv.cities.forEach(function (cid, i) {
        var ct = byId[cid];
        var ws2 = ct.counties.map(function (kid) { return byId[kid]._w || 1; });
        var kPops = allocInt(cPops[i], ws2);
        ct.counties.forEach(function (kid, k) { byId[kid]._pop = kPops[k]; });
        ct._pop = cPops[i];
      });
    });

    /* ---------- 5. 基线数据（人口/经济/设施/财政）---------- */
    W.base = {};
    var nat = { pop: 0, grp: 0, beds: 0, doctors: 0, seats: 0, roads: 0 };

    counties.forEach(function (k) {
      var rc = HX.seedRng("base|" + seed + "|" + k.id);
      var pv = byId[k.pid], ct = byId[k.cid];
      var tr = TRAITS[k.trait];
      var urban;
      if (k.kind === "区") urban = pv.kind === "直辖市" ? rc.range(0.82, 0.96) : (ct.isCapital ? rc.range(0.62, 0.86) : rc.range(0.46, 0.68));
      else if (k.kind === "县级市") urban = rc.range(0.34, 0.55);
      else urban = rc.range(0.18, 0.38);
      if (k.terrain === "mountain") urban *= 0.85;
      var pc = tr.pc * (0.66 + 0.62 * urban) * Math.exp(rc.range(-0.2, 0.2)) * (k.terrain === "mountain" ? 0.86 : 1);
      var pop = k._pop, grp = pop * pc / 1e4; /* 万元 */
      var sectors = blendSectors(k.trait, urban, rc);
      var inc = Math.round(pc * rc.range(0.36, 0.46));
      var cost = U.round(0.78 + urban * 0.42 + (k.trait === "metro" ? 0.2 : 0) + rc.range(-0.08, 0.08), 2);
      var unemp = U.clamp(0.034 + (1 - urban) * 0.022 + rc.range(-0.01, 0.022) + (k.trait === "outflow" ? 0.016 : 0), 0.018, 0.12);
      var bedsP = U.clamp(1.7 + urban * 2.5 + (k.trait === "metro" || k.trait === "tech" ? 0.7 : 0) + (k.trait === "transfer" || k.trait === "outflow" ? -0.4 : 0) + rc.range(-0.45, 0.45), 1.0, 7.2);
      var beds = Math.round(pop / 1000 * bedsP);
      var doctors = Math.round(beds / 1000 * (0.95 + rc.range(-0.12, 0.15)) + pop / 1000 * 0.6);
      var seats = Math.round(pop * 0.155 * U.clamp(0.9 + urban * 0.12 + rc.range(-0.08, 0.08), 0.78, 1.1));
      var teachers = Math.round(seats / 15.5);
      var buses = Math.round(pop * urban / 1000 * rc.range(0.8, 1.5));
      var roadDens = k.terrain === "mountain" ? 0.62 : k.terrain === "hill" ? 0.95 : 1.42;
      var roads = Math.round(k.areaKm2 * roadDens * rc.range(0.82, 1.18) * (0.75 + urban * 0.5));
      var water = U.clamp(0.72 + urban * 0.22 + rc.range(-0.07, 0.06), 0.5, 0.995);
      var sewage = U.clamp(0.34 + urban * 0.56 + (k.trait === "tech" || k.trait === "rich" ? 0.06 : 0) + rc.range(-0.08, 0.08), 0.2, 0.985);
      var parks = Math.round(pop / 1000 * (2.2 + urban * 4.5) * rc.range(0.7, 1.3)) / 1000;
      var elder = Math.round(pop * 0.17 * rc.range(0.020, 0.035));
      var power = Math.round(grp / 1000 * rc.range(0.055, 0.075));
      var house = U.round(5.0 + urban * 6.5 + (k.trait === "metro" ? 4.5 : k.trait === "tech" || k.trait === "rich" ? 1.8 : 0) + rc.range(-0.9, 0.9), 2);
      var taxRate = rc.range(0.105, 0.145);
      var revTax = grp * taxRate, revNon = grp * rc.range(0.025, 0.042) + pop * 0.008;
      var expAdmin = pop * 0.00028, expPublic = pop * 0.00052 + grp * 0.012, expInvest = revTax * rc.range(0.55, 0.85), expMaint = (roads * 0.004 + beds * 0.006 + seats * 0.0012);
      var gap = Math.max(0, expAdmin + expPublic + expInvest + expMaint - revTax - revNon);
      var transfer = gap * rc.range(0.82, 1.12);
      var debt = grp * rc.range(0.22, 0.62) * (k.trait === "transfer" ? 1.45 : k.trait === "rich" ? 0.6 : 1);
      var base = {
        pop: pop, urban: urban, pc: pc, grp: grp, sectors: sectors, inc: inc, cost: cost, unemp: unemp, house: house,
        fac: { beds: beds, doctors: doctors, seats: seats, teachers: teachers, buses: buses, roads: roads, water: water, sewage: sewage, parks: parks, elder: elder, power: power },
        rev: { tax: revTax, nontax: revNon, transfer: transfer, special: expInvest * 0.12, other: 0 },
        exp: { admin: expAdmin, public: expPublic, invest: expInvest, maint: expMaint, debt: 0 },
        debt: debt, taxRate: taxRate,
        risk: U.clamp(0.18 + (gap / Math.max(1, revTax + revNon + transfer)) * 0.25 + rc.range(-0.05, 0.1), 0, 1)
      };
      base.ind = calcInd(base, k);
      W.base[k.id] = base;
      nat.pop += pop; nat.grp += grp; nat.beds += beds; nat.doctors += doctors; nat.seats += seats; nat.roads += roads;
    });

    /* 市、省的基线=县汇总 */
    function rollup(list, idKey) {
      var agg = { pop: 0, grp: 0, urbanW: 0, incW: 0, costW: 0, unempW: 0, debt: 0, rev: { tax: 0, nontax: 0, transfer: 0, special: 0, other: 0 }, exp: { admin: 0, public: 0, invest: 0, maint: 0, debt: 0 }, fac: { beds: 0, doctors: 0, seats: 0, teachers: 0, buses: 0, roads: 0, parks: 0, elder: 0, power: 0 }, waterW: 0, sewageW: 0, sectors: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], houseW: 0 };
      list.forEach(function (kid) {
        var b = W.base[kid], pop = b.pop;
        agg.pop += pop; agg.grp += b.grp; agg.urbanW += b.urban * pop; agg.incW += b.inc * pop; agg.costW += b.cost * pop; agg.unempW += b.unemp * pop; agg.debt += b.debt;
        agg.waterW += b.fac.water * pop; agg.sewageW += b.fac.sewage * pop; agg.houseW += b.house * pop;
        for (var i = 0; i < SECT.length; i++) agg.sectors[i] += b.sectors[i] * b.grp;
        ["admin", "public", "invest", "maint", "debt"].forEach(function (k2) { agg.exp[k2] += b.exp[k2]; });
        ["tax", "nontax", "transfer", "special", "other"].forEach(function (k2) { agg.rev[k2] += b.rev[k2]; });
        ["beds", "doctors", "seats", "teachers", "buses", "roads", "parks", "elder", "power"].forEach(function (k2) { agg.fac[k2] += b.fac[k2]; });
      });
      var pop = Math.max(1, agg.pop);
      return {
        pop: agg.pop, urban: agg.urbanW / pop, grp: agg.grp, inc: agg.incW / pop, cost: agg.costW / pop, unemp: agg.unempW / pop,
        house: agg.houseW / pop, debt: agg.debt, rev: agg.rev, exp: agg.exp, fac: agg.fac,
        sectors: normArr(agg.sectors.map(function (v) { return v / Math.max(1, agg.grp); })),
        water: agg.waterW / pop, sewage: agg.sewageW / pop
      };
    }
    W.base = W.base || {};
    function baseOf(id) { return W.base[id]; }
    counties.forEach(function (k) {
      var b = W.base[k.id];
      b.fac.water = b.fac.water; /* 保留比例在 fac */
    });
    cities.forEach(function (ct) {
      var rl = rollup(ct.counties);
      rl.fac.water = rl.water; rl.fac.sewage = rl.sewage;
      rl.ind = calcInd(rl, ct);
      W.base[ct.id] = rl;
    });
    provinces.forEach(function (pv) {
      var rl = rollup(pv.cities);
      rl.fac.water = rl.water; rl.fac.sewage = rl.sewage;
      rl.ind = calcInd(rl, pv);
      W.base[pv.id] = rl;
    });

    /* ---------- 6. 交通网络：城市为节点，近邻成边，省会间通铁路 ---------- */
    var nodes = cities.map(function (ct) { return { id: ct.id, x: ct.pole[0], y: ct.pole[1], pop: ct._pop }; });
    var edgeMap = {}, edges = [];
    function addEdge(a, b, kind) {
      var key = a < b ? a + "|" + b : b + "|" + a;
      if (edgeMap[key]) { if (kind === "express") edgeMap[key].kind = "express"; return; }
      var A = byId[a], B = byId[b];
      var dist = Math.hypot(A.pole[0] - B.pole[0], A.pole[1] - B.pole[1]);
      var km = Math.max(8, Math.round(dist * kmPerPx * 1.22));
      var speed = kind === "express" ? 95 : kind === "rail" ? 90 : 58;
      var e = { id: "E" + (edges.length + 1), a: a, b: b, kind: kind, km: km, time: Math.round(km / speed * 60), cap: Math.round((A._pop + B._pop) / 1e4 * (kind === "rail" ? 1.2 : 0.8)), flow: 0, maint: Math.round(km * (kind === "express" ? 95 : kind === "rail" ? 80 : 28)) };
      edgeMap[key] = e; edges.push(e);
    }
    cities.forEach(function (ct) {
      var rc = HX.seedRng("net|" + seed + "|" + ct.id);
      var cand = cities.filter(function (o) { return o.id !== ct.id; }).map(function (o) {
        return { id: o.id, d: Math.hypot(o.pole[0] - ct.pole[0], o.pole[1] - ct.pole[1]) };
      }).sort(function (a, b) { return a.d - b.d; });
      for (var i = 0; i < 3 && i < cand.length; i++) {
        var d = cand[i].d;
        var kind = (d < 46 && (ct.isCapital || byId[cand[i].id].isCapital) && rc.chance(0.65)) ? "express" : (rc.chance(0.16) ? "rail" : "nat");
        addEdge(ct.id, cand[i].id, kind);
      }
    });
    var caps = cities.filter(function (c) { return c.isCapital; });
    caps.forEach(function (c1) {
      var near = caps.filter(function (c2) { return c2.id !== c1.id; }).map(function (c2) {
        return { id: c2.id, d: Math.hypot(c2.pole[0] - c1.pole[0], c2.pole[1] - c1.pole[1]) };
      }).sort(function (a, b) { return a.d - b.d; });
      for (var i = 0; i < 2 && i < near.length; i++) addEdge(c1.id, near[i].id, "rail");
    });
    W.transport = { nodes: nodes, edges: edges };
    W.adj = {};
    edges.forEach(function (e) { (W.adj[e.a] = W.adj[e.a] || []).push({ to: e.b, km: e.km, time: e.time, kind: e.kind, id: e.id }); (W.adj[e.b] = W.adj[e.b] || []).push({ to: e.a, km: e.km, time: e.time, kind: e.kind, id: e.id }); });

    /* ---------- 7. 懒生成的乡镇/村庄计数（稳定、可离线校验） ---------- */
    W.nTown = function (countyId) { return 10 + (HX.hash(seed + "|T|" + countyId) % 7); };
    W.nVillage = function (townId) { return 9 + (HX.hash(seed + "|V|" + townId) % 8); };

    var nTownTotal = 0, nVilTotal = 0, norths = {};
    counties.forEach(function (k) { var n = W.nTown(k.id); k.nTowns = n; nTownTotal += n; });
    /* 村总数按 nVillage(townId) 求和：逐个构造 townId，约 3.4 万次，耗时很小 */
    counties.forEach(function (k) {
      for (var t = 1; t <= k.nTowns; t++) { var tid = k.id + "T" + String(t).padStart(2, "0"); nVilTotal += W.nVillage(tid); }
    });
    W.counts = { prov: provinces.length, city: cities.length, county: counties.length, town: nTownTotal, village: nVilTotal };

    W.provinces = provinces; W.cities = cities; W.counties = counties;
    W.popTotal = popTarget; W.grpTotal = nat.grp;
    W.cityOf = function (id) { return byId[id]; };
    provinces.forEach(function (pv) { delete pv._pop; });
    cities.forEach(function (ct) { delete ct._pop; delete ct._share; });
    counties.forEach(function (k) { delete k._pop; delete k._w; });
    return W;
  }

  /* 生活指标公式：由县/市/省的动态记录与静态属性算出（初始与每年更新共用） */
  function calcInd(reg, st) {
    var pop = Math.max(1, reg.pop), f = reg.fac;
    var bedsP = (f.beds || 0) / pop * 1000, docsP = (f.doctors || 0) / pop * 1000;
    var seatsRatio = (f.seats || 0) / Math.max(1, pop * 0.155);
    var urban = reg.urban == null ? 0.5 : reg.urban;
    var rural = 1 - urban;
    var terrP = st.terrain === "mountain" ? 1 : st.terrain === "hill" ? 0.45 : 0;
    var roadIdx = U.clamp((f.roads || 0) / Math.max(1, st.areaKm2 * (st.terrain === "mountain" ? 0.62 : st.terrain === "hill" ? 0.95 : 1.42)), 0.2, 1.4);
    var busCov = U.clamp((f.buses || 0) / Math.max(1, pop * urban / 1000 * 1.1), 0, 1.2);
    var hospTime = U.clamp(12 + 34 / (0.5 + bedsP * 0.35) * (1.12 - 0.12 * Math.min(1.4, docsP / 2.6)) + rural * 16 + terrP * 10, 10, 160);
    var schoolTime = U.clamp(8 + 26 / (0.45 + seatsRatio * 0.55) + rural * 14 + terrP * 8, 6, 140);
    var commute = U.clamp(14 + urban * 11 + (1 - Math.min(1, busCov)) * 22 + (1 - Math.min(1.2, roadIdx)) * 20 + (st.trait === "metro" ? 9 : 0), 8, 150);
    var eldCov = U.clamp((f.elder || 0) / Math.max(1, pop * 0.17 * 0.04), 0, 1.6);
    var env = U.clamp(((f.water || 0.8) * 0.4 + (f.sewage || 0.6) * 0.35 + Math.min(1.2, (f.parks || 0) / Math.max(0.01, pop / 1000 * 4)) * 0.25 + (f.envBonus || 0) * 0.5), 0, 1);
    var house = reg.house || 6;
    return {
      hospTime: U.round(hospTime, 1), schoolTime: U.round(schoolTime, 1), commute: U.round(commute, 1), housing: U.round(house, 1),
      eldercare: U.round(eldCov, 2), waterQ: U.round(f.water || 0.8, 3), sewageR: U.round(f.sewage || 0.6, 3),
      busCov: U.round(busCov, 2), jobStab: U.round(U.clamp(1 - (reg.unemp || 0.04) * 1.9, 0, 1), 3), env: U.round(env, 3),
      income: Math.round(reg.inc || 0), cost: U.round(reg.cost || 1, 2)
    };
  }

  /* ---------- 懒生成：乡镇 / 村庄 ---------- */
  function townsOf(W, countyId) {
    var cache = W._towns || (W._towns = {});
    if (cache[countyId]) return cache[countyId];
    var k = W.byId[countyId];
    if (!k) return [];
    var n = W.nTown(countyId);
    var r = HX.seedRng("towns|" + W.seed + "|" + countyId);
    var weights = [];
    for (var i = 0; i < n; i++) weights.push(Math.exp(r.range(-0.35, 0.35)));
    var parts = n === 1 ? [k.poly] : geo.partition(k.poly, weights, r);
    var used = {}, pops = allocInt(W.base[countyId].pop, weights);
    var list = [];
    for (var j = 0; j < n; j++) {
      var tn = HX.names.town(r, used);
      var pl = geo.pole(parts[j]);
      var kind = tn.kind;
      var urban = kind === "街道" ? r.range(0.62, 0.86) : kind === "镇" ? r.range(0.34, 0.58) : r.range(0.16, 0.34);
      var roadHard = U.clamp(0.9 + r.range(-0.07, 0.07) - (k.trait === "outflow" || k.trait === "transfer" ? 0.08 : 0), 0.6, 0.99);
      var id = countyId + "T" + String(j + 1).padStart(2, "0");
      list.push({
        id: id, countyId: countyId, cid: k.cid, pid: k.pid, seq: j + 1, name: tn.name, kind: kind,
        poly: parts[j], pole: pl, bbox: geo.bbox(parts[j]), pop: pops[j],
        areaKm2: Math.max(12, Math.round(Math.abs(geo.polyArea(parts[j])) * (W.country.AREA_KM2 / Math.abs(geo.polyArea(W.geo.land))))),
        urban: U.round(urban, 2), terrain: k.terrain, terrainLabel: k.terrainLabel, roadHard: U.round(roadHard, 2),
        trait: k.trait, nVil: W.nVillage(id)
      });
    }
    cache[countyId] = list;
    return list;
  }
  function villagesOf(W, townId) {
    var cache = W._v || (W._v = {});
    if (cache[townId]) return cache[townId];
    var ti = townId.lastIndexOf("T");
    var countyId = townId.slice(0, ti);
    var towns = townsOf(W, countyId);
    var tw = towns.filter(function (t) { return t.id === townId; })[0];
    if (!tw) return [];
    var n = W.nVillage(townId);
    var r = HX.seedRng("vil|" + W.seed + "|" + townId);
    var used = {}, list = [];
    var ws = []; for (var i = 0; i < n; i++) ws.push(Math.exp(r.range(-0.3, 0.3)) * (i === 0 ? 1.3 : 1));
    var pops = allocInt(tw.pop, ws);
    var bb = geo.bbox(tw.poly);
    var bw = Math.max(0.6, bb.x1 - bb.x0), bh = Math.max(0.6, bb.y1 - bb.y0);
    var minDist = Math.max(0.35, Math.min(bw, bh) * 0.2);
    var placed = [], ctr = geo.polyCentroid(tw.poly);
    for (var j = 0; j < n; j++) {
      var vn = HX.names.village(r, used);
      var at = null;
      for (var tries = 0; tries < 220; tries++) {
        var x = r.range(bb.x0, bb.x1), y = r.range(bb.y0, bb.y1);
        if (!geo.pointInPoly(x, y, tw.poly)) continue;
        var ok = true;
        for (var q = 0; q < placed.length; q++) if (Math.hypot(placed[q][0] - x, placed[q][1] - y) < minDist) { ok = false; break; }
        if (ok) { at = [U.round(x, 1), U.round(y, 1)]; break; }
      }
      if (!at) {
        /* 兜底：在乡镇多边形内按螺旋找空位，不越出本乡镇 */
        for (var k2 = 0; k2 < 40 && !at; k2++) {
          var a = k2 * 2.39996, rad = minDist * (0.5 + k2 * 0.28);
          var fx = ctr[0] + Math.cos(a) * rad * Math.min(1, bw / Math.max(0.6, bh)), fy = ctr[1] + Math.sin(a) * rad;
          if (geo.pointInPoly(fx, fy, tw.poly)) at = [U.round(fx, 1), U.round(fy, 1)];
        }
      }
      if (!at) at = [U.round(tw.pole[0], 1), U.round(tw.pole[1], 1)];
      placed.push(at);
      var hard = U.clamp(tw.roadHard + r.range(-0.2, 0.08), 0.25, 0.99);
      var roadKm = U.round(0.8 + r.range(0, 1) * 6.5, 1);
      var id = townId + "V" + String(j + 1).padStart(2, "0");
      var clinic = r.chance(tw.urban > 0.4 ? 0.75 : 0.45);
      var school = r.chance(tw.urban > 0.4 ? 0.7 : 0.5);
      var dims = HX.hash("vilfac|" + W.seed + "|" + id);
      list.push({
        id: id, townId: townId, countyId: countyId, seq: j + 1, name: vn.name, kind: vn.kind, at: at,
        pop: pops[j], households: Math.max(20, Math.round(pops[j] / r.range(2.6, 3.8))),
        terrain: tw.terrain, terrainLabel: tw.terrainLabel,
        distTownKm: U.round(Math.hypot(at[0] - tw.pole[0], at[1] - tw.pole[1]) * (W.KM_PER_PX || 3.8), 1),
        roads: { km: roadKm, hard: Math.round(hard * 100) },
        industry: (dims & 1) ? "种植业" : (dims & 2) ? "养殖业" : (dims & 4) ? "林果业" : "务工为主",
        fac: { clinic: !!clinic, school: !!school, water: !!(dims & 8), broadband: !!(dims & 16), streetlights: !!(dims & 32) }
      });
    }
    cache[townId] = list;
    return list;
  }

  /* 按 ID 定位行政区划 */
  function locate(W, id) {
    if (!id) return null;
    if (/^P\d{2}$/.test(id)) return { level: "prov", rec: W.byId[id] };
    if (/^P\d{2}C\d{2}$/.test(id)) return { level: "city", rec: W.byId[id] };
    if (/^P\d{2}C\d{2}K\d{2}$/.test(id)) return { level: "county", rec: W.byId[id] };
    var ti = id.lastIndexOf("T");
    if (ti > 0) {
      var countyId = id.slice(0, ti);
      var towns = townsOf(W, countyId);
      for (var i = 0; i < towns.length; i++) if (towns[i].id === id) return { level: "town", rec: towns[i] };
      var vi = id.indexOf("V", ti);
      if (vi > ti) {
        var tid = id.slice(0, vi);
        var vs = villagesOf(W, tid);
        for (var j = 0; j < vs.length; j++) if (vs[j].id === id) return { level: "village", rec: vs[j] };
      }
    }
    return null;
  }
  function parentOf(W, id) {
    var loc = locate(W, id);
    if (!loc) return null;
    var rec = loc.rec;
    if (loc.level === "prov") return null;
    if (loc.level === "city") return W.byId[rec.pid];
    if (loc.level === "county") return W.byId[rec.cid];
    if (loc.level === "town") return W.byId[rec.countyId];
    if (loc.level === "village") return locate(W, rec.townId).rec;
    return null;
  }
  function chainOf(W, id) {
    /* 返回 [省,市,县,镇,村] 中存在的祖先链（含自身） */
    var out = [], loc = locate(W, id);
    if (!loc) return out;
    if (loc.level === "prov") return [loc.rec];
    if (loc.level === "city") return [W.byId[loc.rec.pid], loc.rec];
    if (loc.level === "county") return [W.byId[loc.rec.pid], W.byId[loc.rec.cid], loc.rec];
    if (loc.level === "town") return [W.byId[loc.rec.pid], W.byId[loc.rec.cid], W.byId[loc.rec.countyId], loc.rec];
    if (loc.level === "village") { var tid = loc.rec.townId, tl = locate(W, tid).rec; return [W.byId[loc.rec.pid], W.byId[loc.rec.cid], W.byId[loc.rec.countyId], tl, loc.rec]; }
    return out;
  }

  var cache = {};
  HX.world = {
    COUNTRY: COUNTRY, SECT: SECT, SECT_CN: SECT_CN, TRAITS: TRAITS, TERRAIN_CN: TERRAIN_CN,
    generate: generate,
    get: function (seed) { seed = String(seed || "hx2027"); if (!cache[seed]) cache[seed] = generate(seed); return cache[seed]; },
    calcInd: calcInd, townsOf: townsOf, villagesOf: villagesOf, locate: locate, parentOf: parentOf, chainOf: chainOf
  };
})();
