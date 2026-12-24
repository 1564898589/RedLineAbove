/* ============================================================
   HX.assets —— 场景视觉资产的唯一取用入口（V9.0）
   ------------------------------------------------------------
   · 所有界面取图都走这里：HX.assets.img/banner/forXxx，禁止散落硬编码路径。
   · 匹配一律按规则（地名/行业/阶段/关键词），禁止随机配图。
   · 素材缺失时给占位底纹，不报错、不破版。
   ============================================================ */
(function (root) {
  "use strict";
  if (!root || !root.document) return;
  var E = (typeof root.esc === "function") ? root.esc : function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var LIB = root.HX_SCENE_LIB || [];
  var BY_ID = {};
  LIB.forEach(function (it) { BY_ID[it.id] = it; });

  var PROV_SCENE = {
    zhongjing: "cap-panorama",
    jianglan: "prov-inland",
    donghai: "port-city",
    haiyun: "prov-coastal",
    xichuan: "resource-city",
    zhongzhou: "industrial-city",
    beiyuan: "industrial-city",
    lingnan: "prov-coastal",
    yunling: "resource-city",
    nanze: "prov-coastal"
  };

  function byId(id) { return BY_ID[id] || null; }
  function list(cat) { return cat ? LIB.filter(function (x) { return x.cat === cat; }) : LIB.slice(); }
  function url(id) { return "assets/scenes/" + id + ".jpg"; }
  /* 国旗：assets/flags/<国家id>.png（512×320，原创几何徽记）；取不到时由界面回退到配色条 */
  function flagUrl(id) { return "assets/flags/" + id + ".png"; }
  /* 十国首都专属实景：intl-cap-<国家id>，未登记时返回空串由调用方兜底 */
  function intlCap(id) { var k = "intl-cap-" + id; return BY_ID[k] ? k : ""; }
  /* 实景首都图加载失败时回退程序矢量图（探测已验过可加载，此处只兜异常） */
  function capErr(im, id) {
    try {
      var uri = root.HX && HX.intlArt ? HX.intlArt.capitalUri(id) : "";
      if (uri) { im.onerror = null; im.src = uri; return; }
    } catch (e) { }
    try { im.classList.add("hxa-miss"); im.removeAttribute("src"); } catch (e) { }
  }

  function img(id, o) {
    o = o || {};
    var it = byId(id);
    if (!it) { if (/^story-/.test(id)) it = { id: id, tags: ["剧情插画"] }; else return ""; }
    var X = root.HX && root.HX.extArt;
    var capM = /^intl-cap-(.+)$/.exec(id);
    /* 程序化矢量首都图（source:"svg"）：由 HX.intlArt 生成 data URI，零请求、零外链；
       外部交付实景（HX.extArt kind:"cap"）探到后自动改用 JPG，并在同屏重画一次。 */
    if (it.source === "svg" && capM) {
      var capId = capM[1];
      if (X && X.has("cap", capId)) {
        return '<img class="hxa-img' + (o.cls ? " " + o.cls : "") + '" src="' + X.url("cap", capId) + '" alt="' + E(it.tags[0] || id)
          + '" loading="lazy" decoding="async"'
          + (o.style ? ' style="' + o.style + '"' : "")
          + ' onerror="HX.assets.capErr(this,\'' + capId + '\')">';
      }
      if (X) {
        var scr = root.G && root.G.screen;
        X.probe("cap", capId, function (ok) {
          if (ok) X.rerenderIf(function () { return root.G && root.G.screen === scr; });
        });
      }
      var uri = root.HX && HX.intlArt ? HX.intlArt.capitalUri(capId) : "";
      if (uri) return '<img class="hxa-img" src="' + uri + '" alt="' + E(it.tags[0] || id) + '" decoding="async"' + (o.style ? ' style="' + o.style + '"' : "") + '>';
    }
    return '<img class="hxa-img' + (o.cls ? " " + o.cls : "") + '" src="' + url(id) + '" alt="' + E(it.tags[0] || id)
      + '" loading="lazy" decoding="async"'
      + (o.style ? ' style="' + o.style + '"' : "")
      + ' onerror="this.classList.add(\'hxa-miss\');this.removeAttribute(\'src\')">';
  }

  function banner(id, o) {
    o = o || {};
    var it = byId(id) || { id: id, tags: [""] };
    return '<figure class="hxa-banner' + (o.cls ? " " + o.cls : "") + '"' + (o.h ? ' style="--hxa-h:' + o.h + 'px"' : "") + '>'
      + img(id)
      + ((o.t || o.s) ? '<figcaption class="hxa-cap">'
        + (o.t ? '<b>' + E(o.t) + '</b>' : "")
        + (o.s ? '<span>' + E(o.s) + '</span>' : "") + '</figcaption>' : "")
      + '</figure>';
  }

  /* 各国首都图规则（国名｜简称｜首都 → intl-cap-<id>）：按国家表统一生成并插在「谈判/夜景」之前，
     保持「国事访问/协定/战争」三图优先；在 EV_RULES 定义之后调用（见下方）。 */
  function insertCountryRules() {
    var ID = root.HX && root.HX.intlData, at = -1, i;
    if (!ID || !ID.COUNTRIES || typeof EV_RULES === "undefined") return;
    for (i = 0; i < EV_RULES.length; i++) if (EV_RULES[i][1] === "biz-negotiation") { at = i; break; }
    if (at < 0) return;
    ID.COUNTRIES.forEach(function (co) {
      if (!BY_ID["intl-cap-" + co.id]) return;
      EV_RULES.splice(at++, 0, [new RegExp(co.name + "|" + co.short + "|" + co.capital), "intl-cap-" + co.id]);
    });
  }

  function kw(s, arr) {
    s = String(s || "");
    for (var i = 0; i < arr.length; i++) { if (arr[i].test(s)) return i; }
    return -1;
  }

  /* —— 省 / 市 / 县 / 乡镇 区域场景 —— */
  var TRAIT_SCENE = {
    metro: "prov-metro", coastal_mfg: "prov-coastalmfg", port_trade: "prov-porttrade",
    logi: "prov-logi", tech: "prov-tech", heavy: "prov-heavy", energy: "prov-energy",
    agri: "prov-agri", eco: "prov-eco", tourism: "prov-tourism", outflow: "prov-outflow",
    rich: "prov-rich", transfer: "prov-transfer"
  };
  function provTraitOf(k) {
    try {
      var rs = root.MAP_REGIONS || [];
      for (var i = 0; i < rs.length; i++) if (rs[i].k === k) return rs[i].trait || "";
    } catch (e) {}
    return "";
  }
  function forRegion(sel) {
    sel = sel || {};
    if (!sel.k) return "cap-panorama";
    if (sel.d >= 3) return sel.town ? "town-street" : "county-seat";
    if (sel.d === 2) return "county-seat";
    var tr = provTraitOf(sel.k);
    if (tr && TRAIT_SCENE[tr]) return TRAIT_SCENE[tr] + (hstr(sel.k) % 2 ? "-b" : "-a");
    return PROV_SCENE[sel.k] || "prov-inland";
  }
  function regionBanner(sel) {
    var id = forRegion(sel);
    var nm = (sel && (sel.village || sel.town || sel.county || sel.city)) || "";
    var unit = !sel || !sel.d ? "全国" : (sel.d >= 4 ? "村（社区）" : (sel.d >= 3 ? "乡镇（街道）" : (sel.d === 2 ? "县（区）" : "地市")));
    return banner(id, { t: nm || (byId(id) ? byId(id).tags[0] : ""), s: unit + " · 实景索引", h: 170 });
  }

  /* —— 办公环境：按职级与分管条线 —— */
  var TRACK_SCENE = [
    [/组织|人事|干部|党建/, "dept-org"],
    [/财政|审计|税务/, "dept-fiscal"],
    [/发改|规划|项目|招商/, "dept-drc"],
    [/纪检|监察|纪律/, "dept-discipline"]
  ];
  function officeTier(rank) {
    if (rank == null) return "city";
    if (rank <= 2) return "town";
    if (rank <= 5) return "county";
    if (rank <= 8) return "city";
    if (rank <= 11) return "province";
    return "nation";
  }
  function officePlace(rank) {
    try { return (typeof root.placeOf === "function") ? (root.placeOf(rank) || "") : ""; } catch (e) { return ""; }
  }
  /* 机关楼按「牌子上写的那个院子」取，而不是按职级猜：县民政局科员就是县政府院，不是镇大院 */
  function tierOfPlace(place) {
    if (!place) return null;
    if (/政务院|国务院|中央|部$|部·|委员会$/.test(place) && !/县|市|省/.test(place)) return "nation";
    if (/省|自治区/.test(place)) return "province";
    if (/县|区/.test(place)) return "county";
    if (/镇|乡|街道/.test(place)) return "town";
    if (/市|州|盟/.test(place)) return "city";
    return null;
  }
  function sceneOfTier(tier) {
    if (tier === "town") return "gov-town";
    if (tier === "county") return "gov-county";
    if (tier === "city") return "gov-city";
    if (tier === "province") return "gov-prov";
    return "gov-nation";
  }
  function forOffice(G) {
    if (!G) return "gov-city";
    var title = "";
    try { title = root.ROLES && root.ROLES[G.rank] ? root.ROLES[G.rank].title : ""; } catch (e) {}
    var duty = "";
    try { duty = (typeof root.roleDutyOf === "function") ? root.roleDutyOf(G.rank) : ""; } catch (e) {}
    /* 主持全面工作的一把手坐的是领导办公室；一级科员坐的是科员办公室 */
    if (/主持.*全面工作/.test(duty)) return "office-leader";
    if (G.rank === 0) return "office-staff";
    var track = -1;
    var i;
    for (i = 0; i < TRACK_SCENE.length; i++) { if (TRACK_SCENE[i][0].test(title + duty)) { track = i; break; } }
    /* 条线办公室优先（看得出你在哪个口办差），否则按任职单位牌子的建制给机关楼 */
    if (track >= 0 && (G.rank >= 3)) return TRACK_SCENE[track][1];
    var tier = tierOfPlace(officePlace(G.rank)) || officeTier(G.rank);
    return tier === "town" ? "township-gov" : sceneOfTier(tier);
  }
  function officeBanner(G) {
    return banner(forOffice(G), { h: 165, cls: "hxa-office" });
  }

  /* —— 会议现场 —— */
  function forMeeting(ms) {
    var key = "";
    try { key = ms && ms.def ? ms.def.key : ""; } catch (e) {}
    var name = String((ms && ms.name) || "");
    if (key === "standing") return "meet-party";
    if (key === "exec") return "meet-gov";
    if (key === "cadre") return "meet-cadre";
    if (key === "special") {
      if (kw(name + " " + ((ms && ms.agendas && ms.agendas[0] && ms.agendas[0].t) || ""), [/项目|工程|铁路|公路|桥|水利|能源/]) >= 0) return "meet-project";
      return "meet-report";
    }
    if (/经济工作/.test(name)) return "meet-econ";
    if (/组织|人事|推荐/.test(name)) return "meet-org";
    if (/任免|宣誓|任职/.test(name)) return "meet-appoint";
    if (/学习|政策/.test(name)) return "meet-policy";
    return "meet-gov";
  }
  function meetBanner(ms) {
    var id = forMeeting(ms);
    var place = "";
    try { place = ms && ms.place ? ms.place : ""; } catch (e) {}
    var n = 0;
    try { n = ms && ms.attendees ? ms.attendees.length + 1 : 0; } catch (e) {}
    return banner(id, { t: (ms && ms.name) || "会议", s: (place ? place + " · " : "") + (n ? "实到 " + n + " 人" : ""), h: 170 });
  }

  /* —— 企业：行业 + 阶段 —— */
  var ENT_SCENE = {
    manufacture: ["factory-modern", "workshop-machinery", "workshop-electric", "line-auto", "plant-steel", "plant-auto"],
    service: ["ent-hq", "warehouse", "logistics-park", "container-yard"],
    agri: ["agri-park", "farmland"],
    energy: ["plant-energy", "power-plant", "substation"],
    tech: ["lab", "plant-electronics", "line-auto"]
  };
  function hstr(s) { var h = 2166136261 >>> 0; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function forIndustry(ind, stage, name) {
    if (stage === "bankrupt") return "ent-bankrupt";
    if (stage === "new") return "ent-construction";
    var arr = ENT_SCENE[ind] || ENT_SCENE.manufacture;
    var pick = arr[hstr(name || ind) % arr.length];
    /* 电气设备企业优先给电气车间：行业细分线索在名字里 */
    if (/电气|开关|电控|成套/.test(String(name || ""))) pick = "workshop-electric";
    if (/化工|材料/.test(String(name || ""))) pick = "plant-chemical";
    return pick;
  }
  function entScene(en) {
    return en ? forIndustry(en.industry, en.stage, en.name) : "ent-hq";
  }

  /* —— 工程项目：类型 + 阶段 —— */
  var PROJ_RULES = [
    [/高铁|铁路|动车|轨道|客运专线/, "rail"],
    [/高速|公路|道路|互通/, "road"],
    [/桥|大桥|跨江/, "bridge"],
    [/隧道/, "tunnel"],
    [/水库|水利|防洪|堤|灌区/, "water"],
    [/电站|电厂|电网|输电|变电|能源/, "power"],
    [/机场|航站/, "air"],
    [/港口|码头|航道/, "port"],
    [/学校|医院|园区|新城|安置|棚改|旧改|改造/, "urban"],
    [/地铁|轻轨/, "metro"],
    [/枢纽|站前|站房/, "hub"]
  ];
  function projKind(p) {
    var s = String((p && (p.name || "") + " " + (p.desc || "")) || "");
    var i = 0;
    for (i = 0; i < PROJ_RULES.length; i++) { if (PROJ_RULES[i][0].test(s)) return PROJ_RULES[i][1]; }
    return "urban";
  }
  function forProject(p) {
    if (!p) return "ent-construction";
    if (p.ruined) return "ent-bankrupt";
    var k = projKind(p);
    var done = !!p.done;
    var early = !done && (p.progress || 0) < 35;
    if (k === "rail") {
      var nm = String((p && (p.name || "") + " " + (p.desc || "")) || "");
      if (done) return "rail-station";
      if (/桥|跨江/.test(nm)) return "rail-bridge";
      if (/高铁|客运专线|动车/.test(nm) && !early) return "rail-hsr";
      return "rail-construction";
    }
    if (done) {
      if (k === "rail" || k === "hub" || k === "metro") return "rail-station";
      if (k === "road" || k === "bridge" || k === "tunnel") return "highway";
      if (k === "water") return "reservoir";
      if (k === "power") return "power-plant";
      if (k === "air") return "airport";
      if (k === "port") return "port-dock";
      return "new-town";
    }
    if (early && (k === "urban" || k === "port" || k === "air")) return "ent-construction";
    if (k === "rail") return "rail-construction";
    if (k === "road") return "city-overpass";
    if (k === "bridge") return "river-bridge";
    if (k === "tunnel") return "rail-tunnel";
    if (k === "water") return "reservoir";
    if (k === "power") return "substation";
    if (k === "air") return "airport";
    if (k === "port") return "port-dock";
    if (k === "metro") return "metro";
    if (k === "hub") return "transit-hub";
    return "ent-construction";
  }
  function projectThumb(p) {
    var id = forProject(p);
    var phase = p && p.done ? (p.ruined ? "烂尾" : "已竣工") : "在建";
    return '<div class="pj-scene">' + img(id) + '<span class="pj-scene-tag">' + E(phase) + '</span></div>';
  }

  /* —— 新闻 / 事件 —— */
  var EV_RULES = [
    [/峰会|国际会议|国事访问|外长|建交|双边会谈|外交斡旋|元首会晤/, "intl-summit"],
    [/和平条约|经贸协定|投资协定|科技协定|条约|协定|外交签约|和约/, "intl-treaty"],
    [/宣战|战争|交战|边境冲突|停火|停战|和谈|军事对峙|军演/, "intl-war"],
    [/讣告|逝世|去世|病逝|悼念|缅怀|追悼|遗体告别/, "v9-ev-obituary"],
    [/刑满释放|出狱|获释|假释/, "v9-ev-release"],
    [/入狱|服刑|在押|看守所|监狱|收监/, "v9-ev-jail"],
    [/判刑|宣判|一审判决|判决生效|判决书|定罪|量刑|判决/, "v9-ev-verdict"],
    [/开庭|庭审|审理|法院|法庭|公诉|起诉|被告席|受审/, "v9-ev-court"],
    [/接受审查|审查调查|纪律审查|监察调查|被调查|留置|双规|停职|免职|党纪政务处分|处分决定/, "v9-ev-investigation"],
    /* 各国首都图规则（国名｜简称｜首都 → intl-cap-<id>）由 insertCountryRules 按国家表插在此处 */
    [/谈判|商务洽谈|备忘录|合资经营|并购重组|协议磋商/, "biz-negotiation"],
    [/夜景|夜市|灯光秀|不夜城|江景/, "city-night"],
    [/居民|家庭收支|家庭|物价|菜价|教育负担|医疗负担|满意度|晚饭/, "hh-life"],
    [/医保|就医|医疗|看病|健康|卫生/, "medical-care"],
    [/政务大厅|便民|窗口|办事|审批服务|放管服/, "service-hall"],
    [/发布会|记者|新闻发布|通气会/, "press-hall"],
    [/接待|来访|会见|座谈|外宾|客商/, "reception-room"],
    [/小区|住房|物业|安置房|居住|保交楼/, "residential"],
    [/旧城|老街|老城区|城中村/, "old-town"],
    [/签约|合作协议|框架协议|落地签约/, "ev-signing"],
    [/开工|奠基|动土|破土/, "ev-groundbreaking"],
    [/竣工|建成|通车|通航|启用|落成|投运|开通/, "ev-completion"],
    [/招商|引资|洽谈|投资考察/, "ev-investment"],
    [/棚改|旧改|城市更新|改造提升/, "ev-renewal"],
    [/论坛|峰会|大会开幕|博览会/, "ev-forum"],
    [/洪|汛|暴雨|台风|救灾|抢险|灾情/, "ev-flood"],
    [/事故|爆炸|坍塌|火灾|泄漏|伤亡/, "ev-accident"],
    [/环保|污染|督察|排放|生态/, "ev-pollution"],
    [/民生|群众|走访|慰问|上访|信访|救助/, "ev-livelihood"],
    [/改革|体制|机制调整|简政/, "ev-reform"],
    [/政策|文件|出台|规定|办法|试行/, "ev-policy"],
    [/调研|考察|视察/, "meet-research"],
    [/汇报|请示|批示|报告/, "meet-report"],
    [/任免|任命|调整干部|人事/, "meet-appoint"],
    [/会议|常委会|常务会|专题会|部署会/, "meet-gov"]
  ];
  insertCountryRules();
  /* 外部交付关键剧情插画（assets/scenes/story-<key>.jpg）：文件到位才启用，未交付时完全走原规则 */
  var STORY_RULES = [
    ["visit", /走访|慰问|下访|访贫|入户/],
    ["flood", /洪|汛|暴雨|台风|抢险|救灾/],
    ["vote", /表决|票决/],
    ["talk", /纪委|谈话|约谈|函询|诫勉/],
    ["nego", /招商|引资|谈判|洽谈/],
    ["road", /通车|竣工|贯通/],
    ["treaty", /签约|条约|协定|外交签约/],
    ["retire", /退休|还乡|离任/]
  ];
  function forEvent(ev) {
    if (!ev) return "city-district";
    var s = [ev.id, ev.kicker, ev.title, ev.series && (ev.series.name || ""), ev.text].join(" ");
    var X = root.HX && root.HX.extArt;
    if (X) {
      for (var j = 0; j < STORY_RULES.length; j++) {
        if (!STORY_RULES[j][1].test(s)) continue;
        var sk = STORY_RULES[j][0];
        if (X.has("story", sk)) return "story-" + sk;
        X.probe("story", sk);   /* 首次匹配时探一次；命中后即改用插画（异步命中则下次渲染生效，不强行重画，避免打断输入） */
        if (X.has("story", sk)) return "story-" + sk;
      }
    }
    var i = 0;
    for (i = 0; i < EV_RULES.length; i++) { if (EV_RULES[i][0].test(s)) return EV_RULES[i][1]; }
    if (ev.crisis) return "dept-discipline";
    var tier = String(ev.tier || "");
    if (tier.indexOf("state") >= 0) return "cap-admin";
    if (tier.indexOf("prov") >= 0) return "gov-prov";
    if (tier.indexOf("town") >= 0) return "gov-town";
    return "city-district";
  }
  function eventBanner(ev) {
    if (!ev) return "";
    var id = forEvent(ev);
    return banner(id, { t: (ev.kicker || ev.title || "现场"), s: "事件现场", h: 170, cls: "hxa-event" });
  }
  var V9_SCENE = {
    office: "v9-ev-office", meeting: "v9-ev-meeting", field: "v9-ev-field", village: "v9-ev-village",
    factory: "v9-ev-factory", disaster: "v9-ev-disaster", home: "v9-ev-home", night: "v9-ev-night",
    funeral: "v9-ev-funeral", reunion: "v9-ev-reunion", memory: "v9-ev-memory", policy: "v9-ev-policy",
    town: "v9-ev-town", street: "v9-ev-street",
    obituary: "v9-ev-obituary", court: "v9-ev-court", verdict: "v9-ev-verdict",
    jail: "v9-ev-jail", investigation: "v9-ev-investigation", release: "v9-ev-release"
  };
  function storyScene(ev) {
    var v = (ev && ev._v9) || ev || {};
    return V9_SCENE[v.theme] || "ev-policy";
  }
  function storyBanner(ev) {
    var v = (ev && ev._v9) || ev || {};
    return banner(storyScene(ev), { t: (v.cat || "叙事现场"), s: "往事现场", h: 170, cls: "hxa-story" });
  }
  function memoirImg(n) {
    var id = "mem-ch" + n;
    return BY_ID[id] ? img(id) : "";
  }
  function newsImg(g) {
    if (!g) return "";
    /* 大会 / 全会 / 换届通稿一律用新闻发布厅；其余按事件规则匹配 */
    var id = (g.type === "congress" || g.type === "plenum" || g.type === "term")
      ? "press-hall" : forEvent({ title: g.title, text: g.text, kicker: g.type });
    return '<div class="gz-img">' + img(id) + '</div>';
  }
  function economyBanner() {
    return banner("cap-cbd", { s: "全省账本 · 企业名录", h: 150 });
  }
  function archiveBanner() {
    return banner("archive-room", { s: "在册名录 · 关系与履历", h: 150 });
  }

  /* —— 民生设施 —— */
  var FAC_SCENE = [
    [/学校|小学|中学|教育|校/, "school"],
    [/大学|学院|高校/, "university"],
    [/医院|卫生院|医疗|诊所/, "hospital"],
    [/养老|敬老|老年/, "elderly"],
    [/市场|菜场|农贸/, "market"],
    [/商业|步行街|商圈/, "shopping-street"],
    [/公园|绿地|广场/, "city-park"],
    [/供水|水库|水利/, "reservoir"],
    [/道路|公路|交通/, "city-traffic"],
    [/社区|服务站|便民/, "community"],
    [/村|农|田/, "village-houses"]
  ];
  /* 设施类型键 → 场景：同一种设施在乡镇、县、市以上各有对应的实景 */
  var FAC_KEY_SCENE = {
    clinic: { town: "village-clinic", other: "hospital" },
    school: { town: "rural-school", other: "school" },
    water: { town: "reservoir", other: "reservoir" },
    market: { town: "market", other: "market" },
    road: { town: "village-road", county: "road-rural", other: "city-overpass" },
    plant: { town: "industrial-park", other: "industrial-park" },
    culture: { town: "village-service", other: "community" },
    care: { town: "elderly", other: "elderly" }
  };
  function forFacility(kind, lvl) {
    var s = String(kind || "");
    var map = FAC_KEY_SCENE[s];
    if (map) {
      lvl = +lvl || 0;
      if (lvl >= 4 && map.town) return map.town;
      if (lvl === 3 && map.county) return map.county;
      return map.other;
    }
    for (var i = 0; i < FAC_SCENE.length; i++) { if (FAC_SCENE[i][0].test(s)) return FAC_SCENE[i][1]; }
    return "community";
  }
  function facThumb(kind, lvl) {
    return '<span class="fac-thumb">' + img(forFacility(kind, lvl)) + '</span>';
  }

  /* —— 企业详情页 —— */
  function allEnterprises() {
    var out = [];
    try {
      (root.G && root.G.juris && root.G.juris.prov && root.G.juris.prov.list || []).forEach(function (pr) {
        if (pr.isNation) return;
        (pr.enterprises || []).forEach(function (en) { en._prov = pr.name; out.push(en); });
      });
    } catch (e) {}
    return out;
  }
  function findEnt(id) {
    return allEnterprises().filter(function (en) { return en.id === id; })[0] || null;
  }
  function openEnt(id) {
    if (!root.G || !id) return;
    if (!findEnt(id)) return;
    root.G.screen = "ent";
    root.G.entView = id;
    if (typeof root.save === "function") { try { root.save(); } catch (e) {} }
    if (typeof root.render === "function") root.render();
  }
  function closeEnt() {
    if (!root.G) return;
    root.G.screen = null; root.G.entView = null;
    if (typeof root.save === "function") { try { root.save(); } catch (e) {} }
    if (typeof root.render === "function") root.render();
  }
  var STAGE_CN = { new: "筹建", growing: "成长", mature: "成熟", declining: "收缩", bankrupt: "破产" };
  function entHistory(en) {
    var y = root.absYear ? root.absYear() : ((root.G && root.G.year) || 1);
    var lines = [];
    lines.push((y - (en.age || 0)) + " 年 · 注册成立，注册资本 " + (en.invest || 0) + " 万元，落户" + E(en.city || en.prov || "本地") + "。");
    if (en.age > 0 && y - en.age + 1 >= 0) lines.push("起步期以" + (en.industryName || "本业") + "为主，用工约 " + Math.round((en.employees || 0) * 0.6) + " 人。");
    if (en.age >= 3) lines.push("进入成长期，营收升至 " + Math.round(en.revenue * 0.7) + " 万元，开始进入本地税源名册。");
    if (en.stage === "mature") lines.push("经营稳定，成为" + E(en.city || en.prov || "本地") + "重点税源之一，年纳税约 " + Math.round(en.tax || 0) + " 万元。");
    if (en.stage === "declining") lines.push("近两年订单承压，利润转薄，风险升至 " + (en.risk || 0) + "。");
    if (en.stage === "bankrupt") lines.push("资金链断裂，已停产；职工安置与债权处置由属地牵头。");
    if (en.movedYear && root.G && en.movedYear === root.G.year) lines.push("本年自" + E(en.movedFrom || "外县") + "迁入，享受当地落地政策。");
    if (en.favor && root.G && en.favor.until >= root.G.year) lines.push("当前在受照顾名录中（至 " + (en.favor.until || "") + " 年）。");
    return lines;
  }
  function entScreenHtml() {
    var G = root.G;
    if (!G || !G.entView) return (typeof root.gameHtml === "function") ? root.gameHtml() : "";
    var en = findEnt(G.entView);
    if (!en) { G.screen = null; G.entView = null; return (typeof root.gameHtml === "function") ? root.gameHtml() : ""; }
    var id = entScene(en);
    var stage = STAGE_CN[en.stage] || en.stage;
    var owner = en.owner ? (en.owner.name + (en.owner.style ? "（" + en.owner.style + "）" : "")) : "—";
    var rows = [
      ["所在地", (en.city || en.prov || "—") + (en.county ? " · " + en.county : "")],
      ["行业", en.industryName || en.industry],
      ["阶段", stage],
      ["规模系数", (Math.round((en.scale || 1) * 100) / 100)],
      ["员工", en.employees || 0],
      ["营收", Math.round(en.revenue || 0) + " 万"],
      ["利润", Math.round(en.profit || 0) + " 万"],
      ["纳税", Math.round(en.tax || 0) + " 万"],
      ["负债", Math.round(en.debt || 0) + " 万"],
      ["风险", (en.risk || 0)],
      ["老板", owner],
      ["成立年数", (en.age || 0) + " 年"]
    ];
    var fSh = Math.round(en.foreignShare || 0);
    var ownTxt = en.ownership === "foreign" ? ("外资 · " + (en.foreignFrom || "境外资本") + "持股 " + fSh + "%")
      : en.ownership === "jv" ? ("合资 · 外资持股 " + fSh + "%") : "内资";
    var acts = (en.corpActions || []).slice(-4).reverse();
    var supTxt = (en.supplyCut && en.supplyCut < 0) ? ("受上游断供拖累（下年营收约 " + Math.round(en.supplyCut * 100) + "%）") : "供应链正常";
    if (en.xpCut && en.xpCut < -0.004) supTxt += "；外省原料供给冲击另拖累营收增速 " + (Math.round(en.xpCut * 1000) / 10) + "%";
    var top = (typeof root.screenTop === "function")
      ? root.screenTop(en.name, (en.industryName || "") + " · " + (en.city || en.prov || ""), '<button class="icon-btn" onclick="HX.assets.closeEnt()">返回</button>')
      : '<div class="screen-top"><h2>' + E(en.name) + '</h2></div>';
    return '<div class="screen"><div class="screen-in">' + top
      + '<div class="screen-body">'
      + banner(id, { t: en.name, s: (en.industryName || "") + " · " + stage + " · " + (en.city || en.prov || ""), h: 200 })
      + '<div class="card"><div class="card-h"><h2>经营台账</h2><span class="tagline">' + E(stage) + '</span></div><div class="card-b">'
      + '<div class="ent-grid">' + rows.map(function (r) {
        return '<div class="ent-cell"><span>' + E(r[0]) + '</span><b>' + E(r[1]) + '</b></div>';
      }).join("") + '</div></div></div>'
      + '<div class="card"><div class="card-h"><h2>资本 · 贸易 · 定位</h2><span class="tagline">' + E(ownTxt) + '</span></div><div class="card-b">'
      + '<div class="ent-grid">'
      + '<div class="ent-cell"><span>所有制</span><b>' + E(ownTxt) + '</b></div>'
      + '<div class="ent-cell"><span>外资持股</span><b>' + fSh + '%</b></div>'
      + '<div class="ent-cell"><span>本年出口</span><b>' + Math.round(en.exports || 0) + ' 万</b></div>'
      + '<div class="ent-cell"><span>出口占比</span><b>' + Math.round((en.exportShare || 0) * 100) + '%</b></div>'
      + '<div class="ent-cell"><span>供应链</span><b>' + E(supTxt) + '</b></div>'
      + '<div class="ent-cell"><span>子公司</span><b>' + ((en.subsidiaries || []).length) + ' 家</b></div>'
      + '</div>'
      + (acts.length ? '<div class="stat-help" style="margin-top:8px">' + acts.map(function (a) { return E((a.year || "") + " 年 · " + (a.note || a.type)); }).join("<br>") + '</div>' : "")
      + (function () {
        /* 四个涉外/并购动作：门槛、代价、禁用原因与确认层都在这里显式渲染，
           与 HX.macro.canCorpAct 同源；不可用时置灰并把原因写在 title/行内。 */
        var can = (root.HX && root.HX.macro && root.HX.macro.canCorpAct) ? root.HX.macro.canCorpAct : null;
        var defs = [["fdi", "引进外资"], ["jv", "推动合资"], ["mna", "实施并购"], ["divest", "有序撤资"]];
        var cf = (typeof G !== "undefined" && G && G.entConfirm && G.entConfirm.id === en.id) ? G.entConfirm : null;
        var h = '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">'
          + '<button class="btn ghost" onclick="macroLocateEnt(\'' + E(en.id || "") + '\')">在地图上定位注册地</button>';
        var whyL = [];
        defs.forEach(function (d) {
          var c = can ? can(G, d[0], en) : { ok: true, energy: 0 };
          if (c.ok) {
            h += '<button class="btn ghost" onclick="macroEntAct(\'' + d[0] + '\',\'' + E(en.id || "") + '\')">'
              + d[1] + '（' + c.energy + ' 精力）</button>';
          } else {
            whyL.push(d[1] + "：" + c.why);
            h += '<button class="btn ghost" disabled title="' + E(c.why) + '">' + d[1] + '（不可用）</button>';
          }
        });
        h += '</div>';
        if (whyL.length) h += '<div class="stat-help" style="margin-top:6px;color:#8A5A22">' + whyL.map(function (x) { return E(x); }).join("<br>") + '</div>';
        if (cf) {
          var cc = can ? can(G, cf.type, en) : { ok: true, energy: 0, target: null };
          if (cf.type === "mna") {
            var tgt = cc.target;
            h += '<div class="card" style="margin-top:10px;border-color:#B03A2E"><div class="card-b">'
              + '<div style="font-size:13px;line-height:1.75"><b>确认实施并购？</b><br>'
              + '标的：<b>' + E(tgt ? tgt.name : "（无可用标的）") + '</b>'
              + (tgt ? '（营收 ' + Math.round(tgt.revenue || 0) + ' 万、员工 ' + (tgt.employees || 0) + ' 人、风险 ' + (tgt.risk || 0) + '）' : '') + '<br>'
              + '并购后：' + E(en.name) + ' 员工 ' + (en.employees || 0) + ' → ' + Math.round((en.employees || 0) + (tgt ? (tgt.employees || 0) * 0.75 : 0))
              + '，营收 ' + Math.round(en.revenue || 0) + ' → ' + Math.round((en.revenue || 0) + (tgt ? (tgt.revenue || 0) * 0.7 : 0)) + ' 万；'
              + '标的企业法人注销、不再经营。</div>'
              + '<div style="display:flex;gap:8px;margin-top:8px">'
              + '<button class="btn seal" onclick="macroEntActConfirm()">确认执行（' + (cc.energy || 0) + ' 精力）</button>'
              + '<button class="btn ghost" onclick="macroEntActCancel()">取消</button></div></div></div>';
          } else {
            h += '<div class="card" style="margin-top:10px;border-color:#B03A2E"><div class="card-b">'
              + '<div style="font-size:13px;line-height:1.75"><b>确认有序撤资？</b><br>'
              + '外资股东（' + E(en.foreignFrom || "境外资本") + '，持股 ' + Math.round(en.foreignShare || 0) + '%）退出，' + E(en.name) + ' 转为内资；'
              + '投资额 ' + Math.round(en.invest || 0) + ' → ' + Math.round((en.invest || 0) * 0.85) + ' 万，经营风险 +10。</div>'
              + '<div style="display:flex;gap:8px;margin-top:8px">'
              + '<button class="btn seal" onclick="macroEntActConfirm()">确认执行（' + (cc.energy || 0) + ' 精力）</button>'
              + '<button class="btn ghost" onclick="macroEntActCancel()">取消</button></div></div></div>';
          }
        }
        return h;
      })()
      + '</div></div>'
      + ((root.HX && root.HX.xChain && root.HX.xChain.entCardHtml) ? root.HX.xChain.entCardHtml(en) : "")
      + ((root.HX && root.HX.labFactor && root.HX.labFactor.entCardHtml) ? root.HX.labFactor.entCardHtml(en) : "")
      + '<div class="card"><div class="card-h"><h2>沿革</h2></div><div class="card-b">'
      + entHistory(en).map(function (l) { return '<div class="ent-hist">' + l + '</div>'; }).join("")
      + '</div></div>'
      + '</div></div></div>';
  }

  /* —— 开局页—— */
  function startRibbon() {
    var ids = ["cap-panorama", "port-city", "farmland", "meet-party"];
    return '<div class="hxa-ribbon">' + ids.map(function (id) {
      var it = byId(id) || { tags: [id] };
      return '<figure class="hxa-rib">' + img(id) + '<figcaption>' + E(it.tags[0] || id) + '</figcaption></figure>';
    }).join("") + '</div>';
  }

  /* —— 统计与自检 —— */
  function stats() {
    var byCat = {};
    LIB.forEach(function (x) { byCat[x.cat] = (byCat[x.cat] || 0) + 1; });
    return { total: LIB.length, byCat: byCat, dir: "assets/scenes/" };
  }
  function selfTest() {
    var seen = {}, dup = [], bad = [];
    LIB.forEach(function (x) {
      if (seen[x.id]) dup.push(x.id); seen[x.id] = 1;
      var szOk = (x.w === 640 && x.h === 360) || (x.w === 1280 && x.h === 720);
      if (!x.id || !x.cat || !x.tags || !x.tags.length || !szOk) bad.push(x.id || "(no id)");
      if (x.use && x.use.some(function (u) { return typeof u !== "string"; })) bad.push(x.id);
    });
    return { ok: !dup.length && !bad.length, dup: dup, bad: bad, total: LIB.length };
  }

  /* —— 样式（模块加载后注入一次） —— */
  function injectCss() {
    if (document.getElementById("hxa-css")) return;
    var st = document.createElement("style");
    st.id = "hxa-css";
    st.textContent = [
      ".hxa-banner{position:relative;margin:0 0 14px;border-radius:10px;overflow:hidden;background:#E7E2D6;height:var(--hxa-h,190px)}",
      ".hxa-banner .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".hxa-cap{position:absolute;left:0;right:0;bottom:0;padding:9px 12px;background:linear-gradient(rgba(12,18,26,0),rgba(12,18,26,.72));color:#F6F2E7;font-size:12px;line-height:1.45;display:flex;gap:8px;align-items:baseline}",
      ".hxa-cap b{font-size:13px;letter-spacing:.02em}",
      ".hxa-cap span{opacity:.82}",
      ".hxa-img.hxa-miss{height:100%;background:repeating-linear-gradient(45deg,#E6E0D2,#E6E0D2 12px,#DDD6C5 12px,#DDD6C5 24px)}",
      ".pj-scene{position:relative;border-radius:8px;overflow:hidden;margin:8px 0 2px;height:104px;background:#E7E2D6}",
      ".pj-scene .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".pj-scene-tag{position:absolute;left:8px;bottom:8px;background:rgba(16,24,34,.68);color:#F6F2E7;font-size:11px;padding:2px 7px;border-radius:20px;letter-spacing:.04em}",
      ".gz-img{border-radius:9px;overflow:hidden;margin:10px 0 4px;height:190px;background:#E7E2D6}",
      ".gz-img .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".ent-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}",
      ".ent-cell{border:1px solid #DCD5C4;border-radius:8px;padding:8px 10px;background:#FBF9F3}",
      ".ent-cell span{display:block;font-size:11px;color:#7A7466}",
      ".ent-cell b{display:block;font-size:14px;margin-top:2px}",
      ".ent-hist{font-size:12.5px;line-height:1.7;color:#3F4A57;border-left:2px solid #D8CFBB;padding:2px 0 2px 10px;margin:6px 0}",
      ".ent-link{all:unset;cursor:pointer;border-bottom:1px dotted rgba(39,56,75,.45)}",
      ".ent-link:hover{border-bottom-style:solid}",
      ".hxa-ribbon{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 4px}",
      ".hxa-rib{position:relative;margin:0;border-radius:8px;overflow:hidden;height:86px;background:#E7E2D6}",
      ".hxa-rib .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".hxa-rib figcaption{position:absolute;left:0;right:0;bottom:0;padding:3px 7px;font-size:10.5px;color:#F6F2E7;background:linear-gradient(rgba(0,0,0,0),rgba(10,16,24,.6))}",
      ".fac-thumb{display:block;flex:none;width:52px;height:32px;border-radius:6px;overflow:hidden;background:#E7E2D6}",
      ".fac-thumb .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".fac-cover{height:78px;border-radius:8px;overflow:hidden;margin-bottom:8px;background:#E7E2D6}",
      ".fac-cover .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      "@media(max-width:640px){.hxa-banner{height:150px}.hxa-cap{flex-direction:column;gap:1px;align-items:flex-start;padding:8px 10px}.hxa-cap b{font-size:12.5px}.hxa-cap span{font-size:11px}.ent-grid{grid-template-columns:repeat(2,1fr)}.hxa-ribbon{grid-template-columns:repeat(2,1fr)}.gz-img{height:160px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  var ASSETS = {
    LIB: LIB, byId: byId, list: list, url: url, img: img, banner: banner,
    flagUrl: flagUrl, intlCap: intlCap, capErr: capErr,
    forRegion: forRegion, regionBanner: regionBanner,
    forOffice: forOffice, officeBanner: officeBanner,
    forMeeting: forMeeting, meetBanner: meetBanner,
    forIndustry: forIndustry, entScene: entScene,
    forProject: forProject, projectThumb: projectThumb,
    forEvent: forEvent, eventBanner: eventBanner, newsImg: newsImg,
    V9_SCENE: V9_SCENE, storyScene: storyScene, storyBanner: storyBanner, memoirImg: memoirImg,
    economyBanner: economyBanner, archiveBanner: archiveBanner,
    forFacility: forFacility, facThumb: facThumb,
    openEnt: openEnt, closeEnt: closeEnt, findEnt: findEnt, entScreenHtml: entScreenHtml,
    startRibbon: startRibbon, stats: stats, selfTest: selfTest
  };
  root.HX = root.HX || {};
  root.HX.assets = ASSETS;
  root.HX_SCENES = ASSETS;
  injectCss();
})(typeof window !== "undefined" ? window : this);