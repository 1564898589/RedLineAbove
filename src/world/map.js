/* ============================================================
   世界与地图（由 index.html 原样迁出，_dev/build.mjs 内联）
   ------------------------------------------------------------
   ① 地理骨架与省级数据：GEO_BASE 真实地理底图（Natural Earth 海岸线 + AWS 高程晕渲）→ GEO_SHAPES、资源禀赋、贫富带、辖区取数；
   ② 定地/下钻：砖排辖区图（自下而上按 GDP 摊块）；
   ③ 全国地图屏：真实底图渲染（省域色层/地貌/水系/湖泊/资源章）+ 缩放拖动 + 搜索定位 + 图层切换 + 逐级下钻 + 流向。
   三块原来散在 index.html 三处，按运行期调用聚成一册；函数仍挂全局，
   与旧标记同口径（_dev/build.mjs 注入在 </body> 前，boot 等 DOMContentLoaded）。
   ============================================================ */
/* 首都与家乡的键以 hx32 的 32 省世界为准（P01 首都 / P06 默认家乡） */
function capK(){ return (typeof HX!=="undefined"&&HX.hx32&&HX.hx32.CAPITAL_ID)||"P01"; }
/* ---------- 10 个省级区域（含首都特区） ----------
   x0/y0/x1/y1 是最初排布时的布局框（留作参考）；
   V8-1 起省界取自 GEO_BASE 的十省多边形（虚构行政区划），海云省独立成岛。
   rl 是资源徽标那一排的中心（缺省落在省名正下方 c[1]+52）；lc 可覆盖省名中心。
   gdp/pop 是开局基准值；地图底色与榜单一律读 regionGdp()/regionPop() 的当年值。 */
var MAP_REGIONS=[
 {k:"beiyuan",  n:"北原省", dir:"北",   x0:235,y0:14, x1:445,y1:118, rl:[298,139],
  gdp:25600,pop:3180, cap:"原州市", tone:"重工业与能源基地，转型包袱重"},
 {k:"P01",n:"中京市", dir:"中北", x0:235,y0:128,x1:445,y1:232, kind:"capital",
  gdp:42600,pop:2280, cap:"中京市", tone:"首都特区，中央机关所在地"},
 {k:"zhongzhou",n:"中州省", dir:"中",   x0:235,y0:242,x1:445,y1:346,
  gdp:34500,pop:4080, cap:"郑原市", tone:"人口大省，农业与制造并重"},
 {k:"P06", n:"江澜省", dir:"中南", x0:235,y0:356,x1:445,y1:460, rl:[288,432],
  gdp:38200,pop:4210, cap:"江阳市", tone:"山水相间、城乡并重"},
 {k:"xichuan",  n:"西川省", dir:"西北", x0:30, y0:14, x1:215,y1:146, rl:[144,134],
  gdp:22100,pop:2950, cap:"川阳市", tone:"资源型省份，转型压力大"},
 {k:"yunling",  n:"云岭省", dir:"西",   x0:30, y0:162,x1:215,y1:294, rl:[196,262],
  gdp:31400,pop:3860, cap:"岭州市", tone:"山区省份，交通是最大瓶颈"},
 {k:"nanze",    n:"南泽省", dir:"西南", x0:30, y0:310,x1:215,y1:442,
  gdp:29500,pop:3640, cap:"泽州市", tone:"水网密布，生态屏障与粮食主产区"},
 {k:"donghai",  n:"东海省", dir:"东北", x0:465,y0:14, x1:650,y1:146, rl:[506,244],
  gdp:46800,pop:4420, cap:"海陵市", tone:"沿海经济第一大省，外贸与制造双强"},
 {k:"haiyun",   n:"海云省", dir:"东",   x0:465,y0:162,x1:650,y1:294, rl:[635,314],
  gdp:18700,pop:2140, cap:"云港市", tone:"海岛省份，旅游与渔业为主"},
 {k:"lingnan",  n:"岭南省", dir:"东南", x0:465,y0:310,x1:650,y1:442,
  gdp:40300,pop:4520, cap:"梧江市", tone:"开放前沿，民营经济活跃"}
];

/* ---------- 县区 / 地市 经济人口数据 ----------
   自洽约束：12 个县区合计 = 临川市；11 个地市合计 = 江澜省。
   临川市 4180 亿 / 486 万人；江澜省 38200 亿 / 4210 万人。 */
var COUNTY_ECON={
 "青溪县":    {gdp:386,pop:47.5},
 "临江县":    {gdp:452,pop:53.2},
 "白水县":    {gdp:268,pop:38.6},
 "和顺县":    {gdp:341,pop:44.1},
 "东岭县":    {gdp:238,pop:33.8},
 "梅溪县":    {gdp:407,pop:49.9},
 "石鼓县":    {gdp:221,pop:31.4},
 "云台县":    {gdp:310,pop:40.6},
 "南屏县":    {gdp:199,pop:28.2},
 "双桥区":    {gdp:556,pop:60.3},
 "平安县":    {gdp:288,pop:37.1},
 "临川经开区":{gdp:514,pop:21.3}
};
var CITY_ECON={
 "临川市":{gdp:4180,pop:486,cap:false},
 "河阳市":{gdp:3920,pop:452,cap:false},
 "明州市":{gdp:3460,pop:398,cap:false},
 "青州市":{gdp:2980,pop:342,cap:false},
 "雁城市":{gdp:2640,pop:305,cap:false},
 "江阳市":{gdp:5240,pop:468,cap:true},   /* 江澜省省会 */
 "梧山市":{gdp:2380,pop:276,cap:false},
 "南陵市":{gdp:3120,pop:356,cap:false},
 "白沙市":{gdp:2860,pop:329,cap:false},
 "云中市":{gdp:4210,pop:438,cap:false},
 "新丰市":{gdp:3210,pop:360,cap:false}
};
/* 首都与省会名录：地图打点用 */
function provinceCapital(k){
  var p=MAP_REGIONS.filter(function(x){return x.k===k;})[0];
  return p?p.cap:"";
}
function isProvincialCapital(cityName){
  return MAP_REGIONS.some(function(p){return p.cap===cityName;});
}
/* 玩家的属地链条（用于面包屑展示），随职务层级变化 */
function geoChain(){
  if(!G)return [WORLD.town,WORLD.county,WORLD.city,WORLD.province,GEO_COUNTRY];
  var t=ROLES[G.rank].tier;
  if(t==="town")  return [WORLD.town,WORLD.county,WORLD.city,WORLD.province,GEO_COUNTRY];
  if(t==="county")return [WORLD.county,WORLD.city,WORLD.province,GEO_COUNTRY];
  if(t==="city")  return [WORLD.city,WORLD.province,GEO_COUNTRY];
  if(t==="prov")  return [WORLD.province,GEO_COUNTRY];
  return [rolePlace(G.rank),"中京市",GEO_COUNTRY];
}
/* 该省在全国人口中的名次（按当前值） */
function provPopRank(k){
  var arr=MAP_REGIONS.slice().sort(function(a,b){return regionPop(b.k)-regionPop(a.k);});
  for(var i=0;i<arr.length;i++)if(arr[i].k===k)return i+1;
  return 0;
}

/* ---------- 地图几何：真实自然地理底图 ----------
   海岸线、地形晕渲、河流、湖泊来自 GEO_BASE（data/geo_base.js，真实自然地理数据，
   来源见地图下方注记）；省界与地名仍是虚构行政设定（GEO_BASE.provs）。
   省级多边形只是行政归属的粗界，渲染时一律裁在陆地掩模里，不画到海上。 */
var GEO_SHAPES={},GEO_LAND_PATH="",GEO_COAST=[],GEO_PROVS=(typeof GEO_BASE!=="undefined"&&GEO_BASE.provs)||[];
(function(){
  function pth(pts){
    if(!pts||!pts.length)return "";
    var d="M"+pts[0][0]+","+pts[0][1];
    for(var i=1;i<pts.length;i++)d+="L"+pts[i][0]+","+pts[i][1];
    return d+"Z";
  }
  GEO_PROVS.forEach(function(pr){
    var d="",k;
    for(k=0;k<pr.polys.length;k++)d+=pth(pr.polys[k]);
    GEO_SHAPES[pr.k]={pts:pr.polys[0],d:d,c:pr.label||[480,517],a:pr.area||0};
  });
  var base=(typeof GEO_BASE!=="undefined"&&GEO_BASE)||{polys:[]};
  GEO_LAND_PATH=(base.polys||[]).map(pth).join(" ");
  GEO_COAST=(base.polys&&base.polys[0])||[];
})();

/* ---------- 富裕分档 ----------
   入局页的难度标签和地图底色必须同一个口径：不能图上看着深、字上写着穷。
   分档阈值与 startHtml 的 diffTxt 一致（1.08 / 0.97 / 0.92）。
   色阶按图册的路子压了饱和度：深的不发黑、浅的不刺眼，叠字都压得住。 */
var GEO_BANDS=[
  {min:1.08,c:"#74907E",n:"富庶地区",ink:"#F7F3E7"},
  {min:0.97,c:"#9DB29D",n:"发展平稳",ink:"#1F2F39"},
  {min:0.92,c:"#C8CBAE",n:"欠发达地区",ink:"#1F2F39"},
  {min:0,   c:"#E4DBC2",n:"贫困地区",ink:"#1F2F39"}
];
function econBand(idx){
  for(var i=0;i<GEO_BANDS.length;i++)if(idx>=GEO_BANDS[i].min)return GEO_BANDS[i];
  return GEO_BANDS[GEO_BANDS.length-1];
}
function regionBand(k){return econBand(homeEconIndex(k));}

/* ---------- 省级资源禀赋 ----------
   物产分布是这个虚构世界的一部分：每省一至四项，图上的小圆章、点开后的详情、
   经济面板与开局面板都读这一份。经济引擎按项数给各省 GDP 添一点自然增速——
   家底厚的省份跑得略快，但不至于把富省穷省的格局一年就翻过来。 */
var RES_DEFS={
  coal:{n:"煤炭",g:"煤"},iron:{n:"铁矿",g:"铁"},rare:{n:"稀土",g:"稀"},gas:{n:"天然气",g:"气"},
  salt:{n:"盐业",g:"盐"},nonfer:{n:"有色金属",g:"铜"},timber:{n:"林木",g:"林"},tour:{n:"旅游",g:"游"},
  hydro:{n:"水能",g:"电"},grain:{n:"粮食",g:"粮"},fish:{n:"渔业",g:"渔"},cotton:{n:"棉花",g:"棉"},
  port:{n:"港口",g:"港"},tea:{n:"茶叶",g:"茶"}
};
var RES_BY_PROV={
  beiyuan:["coal","iron","rare"], xichuan:["gas","coal","salt"], yunling:["nonfer","timber","tour"],
  nanze:["grain","fish","hydro"], zhongzhou:["grain","cotton","coal"], jianglan:["hydro","timber","tea","tour"],
  zhongjing:[], donghai:["port","salt","fish"], haiyun:["tour","fish"], lingnan:["port","tour","nonfer"]
};
function resListOf(k){
  return (RES_BY_PROV[k]||[]).map(function(r){return {k:r,n:RES_DEFS[r].n,g:RES_DEFS[r].g};});
}
/* 资源年自然增速：四项 0.6%，三项 0.45%，两项 0.3%，一项 0.15%，没有为 0 */
function resGrowthOf(k){
  var n=(RES_BY_PROV[k]||[]).length;
  return n>=4?0.006:n===3?0.0045:n===2?0.003:n===1?0.0015:0;
}
function resTextOf(k){
  var l=resListOf(k);
  return l.length?l.map(function(r){return r.n;}).join("、"):"无工矿资源";
}
function resGrowthPct(k){
  var g=resGrowthOf(k);
  return g>0?(Math.round(g*10000)/100)+"%":"";
}
function regionKeyByName(n){
  for(var i=0;i<MAP_REGIONS.length;i++)if(MAP_REGIONS[i].n===n)return MAP_REGIONS[i].k;
  return "";
}

/* 按 GDP 得到全国省级排名（1 = 最高，按当前值） */
function provGdpRank(k){
  var arr=MAP_REGIONS.slice().sort(function(a,b){return regionGdp(b.k)-regionGdp(a.k);});
  for(var i=0;i<arr.length;i++)if(arr[i].k===k)return i+1;
  return 0;
}
function regionByKey(k){return MAP_REGIONS.filter(function(x){return x.k===k;})[0];}
/* 玩家当前所处的区域 key：从乡镇到主政一省都还在本省那一格，
   进了中枢才挪到中京。以前省一级也算落首都，图上把"你在这里"
   钉在你并不管的那块地上。口径与图上那条履历线共用 regionKeyOfRank。 */
function playerRegionKey(){return regionKeyOfRank(G.rank);}

/* ============================================================
   十一·C、逐级下钻用的当年属地账
   ------------------------------------------------------------
   地图上从省一路点到乡镇，每一格都得有数。玩家自己那条链直接读榜单
   （一年年演进的活账）；别省、别市、别县没有榜，就按它上级当年的总数
   等比折回来。于是省 = Σ市、市 = Σ县、县 = Σ乡 在任意一局、任意一年都成立，
   点开哪一格都对得上账 —— 否则"全国地图能下钻"就只是一张画。
   ============================================================ */
/* 把一份名录等比折到给定的总数上；取整的零头补给最大那一格，合计才一分不差。 */
function scaleTo(list,tg,tp){
  var g=0,q=0,big=null;
  (list||[]).forEach(function(e){
    g+=e.gdp;q+=e.pop;
    if(e.gdp>0&&(!big||e.gdp>big.gdp))big=e;
  });
  if(!big||!(g>0)||!(q>0)||!(tg>0))return (list||[]).slice();
  var kg=tg/g,kq=(tp>0&&q>0)?tp/q:kg,dg=0,dq=0;
  var out=list.map(function(e){
    var o=deep(e);
    o.gdp=Math.round(e.gdp*kg*100)/100;o.pop=Math.round(e.pop*kq*100)/100;
    dg+=o.gdp;dq+=o.pop;return o;
  });
  var hit=out.filter(function(e){return e.n===big.n;})[0];
  if(hit){
    hit.gdp=Math.round((hit.gdp+(tg-dg))*100)/100;
    hit.pop=Math.round((hit.pop+(tp-dq))*100)/100;
  }
  return out;
}
function attachTier(list,tier){
  list.forEach(function(e){e.tier=tier;});
  return list;
}
/* 城市人口动态（31.4-4，0.93.19）：各市常住人口不再只按省总量静态切分，
   而按人均产出拉力（人随业走）与规模挤出（超大城疏解）年年算出净迁移与占比。 */
(function (root) {
  var HX = root.HX = root.HX || {};
  function cpEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cpFin(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }
  function cpCl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  function regOf(k) {
    var rs = root.MAP_REGIONS || [];
    for (var i = 0; i < rs.length; i++) if (rs[i].k === k) return rs[i];
    return null;
  }
  function ensure(G) {
    if (!G) return null;
    var P = G.cityPopDyn;
    if (!P || typeof P !== "object" || Array.isArray(P)) P = G.cityPopDyn = { y: 0, prov: {} };
    if (!P.prov || typeof P.prov !== "object") P.prov = {};
    return P;
  }
  /* 静态基准占比：按开局地市人口占比归一 */
  function baseShares(k) {
    var cs = root.citiesOfProvince ? (root.citiesOfProvince(k) || []) : [], sum = 0, sh = {};
    cs.forEach(function (c) { sum += Math.max(0, cpFin(c.pop, 0)); });
    cs.forEach(function (c) { sh[c.n] = sum > 0 ? Math.max(0, cpFin(c.pop, 0)) / sum : (cs.length ? 1 / cs.length : 0); });
    return sh;
  }
  function curShares(G, k) {
    var P = ensure(G), rg = P ? P.prov[k] : null, sh = {};
    if (rg && rg.sh) {
      var s = 0;
      Object.keys(rg.sh).forEach(function (n) { s += cpFin(rg.sh[n], 0); });
      if (s > 0) { Object.keys(rg.sh).forEach(function (n) { sh[n] = rg.sh[n] / s; }); return sh; }
    }
    /* 未结过账：本省列表（如 G.juris.city.list）若有现成人口则按现成人口，否则按静态基准 */
    var rows = null;
    if (G && G.juris && G.juris.city && k === (root.WORLD && root.WORLD.home) && G.juris.city.list) rows = G.juris.city.list;
    if (rows && rows.length) {
      var t = 0; rows.forEach(function (r) { t += Math.max(0, cpFin(r.pop, 0)); });
      if (t > 0) { rows.forEach(function (r) { sh[r.name] = Math.max(0, cpFin(r.pop, 0)) / t; }); return sh; }
    }
    return baseShares(k);
  }
  /* 把动态人口占比套进按静态口径缩放的名单（只重分人口，GDP 不动） */
  function applyList(k, list) {
    var G = root.G; if (!G || !list || !list.length) return list;
    var sh = curShares(G, k), T = 0;
    list.forEach(function (e) { T += cpFin(e.pop, 0); });
    if (!(T > 0)) T = root.regionPop ? cpFin(root.regionPop(k), 0) : 0;
    var given = 0, best = 0;
    list.forEach(function (e, i) {
      var w = sh[e.n]; if (w === undefined) w = 0;
      e.pop = r2(T * w);
      given += e.pop;
      if (e.pop > list[best].pop) best = i;
    });
    list[best].pop = r2(Math.max(0, list[best].pop + (r2(T) - r2(given))));
    return list;
  }
  function flowOf(k, cityName) {
    var P = root.G && ensure(root.G), rg = P ? P.prov[k] : null;
    if (!rg || !rg.flow) return null;
    return { pop: rg.pop ? rg.pop[cityName] : undefined, flow: rg.flow[cityName] || 0, chg: rg.chg ? (rg.chg[cityName] || 0) : 0, nat: rg.nat ? (rg.nat[cityName] || 0) : 0 };
  }
  function yearTick(G) {
    var P = ensure(G); if (!P) return null;
    var year = cpFin(G.year, 0);
    if (P.y === year) return P.last || { y: year, skip: true };
    var provSumAbs = 0, bestIn = null, bestOut = null;
    (root.MAP_REGIONS || []).forEach(function (p) {
      var k = p.k;
      var base = root.scaleTo(root.citiesOfProvince(k), root.regionGdp(k), root.regionPop(k));
      if (!base || !base.length) return;
      var sh = curShares(G, k);
      var T = root.regionPop(k);
      var Tg = root.regionGdp(k), pcProv = Tg / Math.max(1, T);
      var w = {}, wsum = 0;
      var meta = {};
      base.forEach(function (c) {
        var s0 = cpFin(sh[c.n], 0);
        var curPop = T * s0;
        var pc = c.gdp / Math.max(1, curPop);
        var rel = pcProv > 0 ? pc / pcProv - 1 : 0;
        rel = cpCl(rel, -0.6, 1.6);
        var m = cpCl(0.018 * rel - 0.35 * Math.max(0, s0 - 0.30), -0.018, 0.028);
        var nat = cpCl(0.0035 - 0.006 * Math.max(0, s0 - 0.15), 0.001, 0.004);
        w[c.n] = s0 * (1 + m + nat); wsum += w[c.n];
        meta[c.n] = { m: m, nat: nat, curPop: curPop };
      });
      var newSh = {}, pop = {}, flow = {}, chg = {}, nat = {}, outG = {};
      base.forEach(function (c) {
        newSh[c.n] = w[c.n] / Math.max(1e-9, wsum);
        var np = T * newSh[c.n], mt = meta[c.n];
        pop[c.n] = r2(np);
        flow[c.n] = r2(mt.curPop * mt.m);
        chg[c.n] = r2(np - mt.curPop);
        nat[c.n] = r2(mt.curPop * mt.nat);
        outG[c.n] = r2(c.gdp);
        var f = flow[c.n];
        provSumAbs += Math.abs(f);
        if (!bestIn || f > bestIn.v) bestIn = { n: c.n, prov: p.n, v: f };
        if (!bestOut || f < bestOut.v) bestOut = { n: c.n, prov: p.n, v: f };
      });
      P.prov[k] = { y: year, sh: newSh, pop: pop, flow: flow, chg: chg, nat: nat, gdp: outG };
      /* 本省（玩家所在省）有真实榜单行：同步写回 G.juris.city.list 的常住人口 */
      if (G.juris && G.juris.city && k === (root.WORLD && root.WORLD.home) && G.juris.city.list) {
        G.juris.city.list.forEach(function (r) { if (pop[r.name] !== undefined) r.pop = pop[r.name]; });
      }
    });
    P.y = year;
    var sum = { y: year, moveTotal: r2(provSumAbs), inflow: bestIn, outflow: bestOut };
    P.last = sum;
    return sum;
  }
  function panelHtml(s) {
    var G = root.G;
    if (!G || !s || !s.k || !(s.d >= 1)) return "";
    var P = ensure(G), rg = P && P.prov[s.k];
    var list = root.liveCitiesOf ? root.liveCitiesOf(s.k) : [];
    if (!list.length) return "";
    var provName = (regOf(s.k) || {}).n || "";
    var h = '<div class="sec-t" style="margin-top:14px">城市人口流向 <span class="pill">人随业走 · 按人均产出与规模年年重分</span>'
      + '<span class="pill">' + cpEsc(provName) + '</span></div>'
      + '<div class="result"><table class="cp-tb"><thead><tr><th>地市</th><th>常住人口（万人）</th><th>今年净迁移</th><th>较上年增减</th></tr></thead><tbody>';
    list.forEach(function (c) {
      var f = flowOf(s.k, c.n);
      var fv = f ? f.flow : 0, cv = f ? f.chg : 0;
      var cls = fv > 0.005 ? "cp-in" : (fv < -0.005 ? "cp-out" : "");
      h += '<tr><td>' + cpEsc(c.n) + '</td><td>' + (cpFin(c.pop, 0)).toFixed(1) + '</td>'
        + '<td class="' + cls + '">' + (f ? ((fv > 0 ? "+" : "") + fv.toFixed(2)) : "未结算") + '</td>'
        + '<td>' + (f ? ((cv >= 0 ? "+" : "") + cv.toFixed(2)) : "—") + '</td></tr>';
    });
    h += '</tbody></table><div class="stat-help" style="margin-top:6px">人口往人均产出高的城市聚，占比过高的大城市有人口疏解；各市净迁移加总受人口自然增长抵消，全省常住人口总量不变。</div></div>';
    return h;
  }
  HX.cityPop = { ensure: ensure, yearTick: yearTick, applyList: applyList, flowOf: flowOf, panelHtml: panelHtml, baseShares: baseShares };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

/* 一个省当年的地市名录。entry 存在 = 这一行就在榜单上（有主官、有综合分）。 */
function liveCitiesOf(k){
  if(G&&G.juris&&G.juris.city&&k===WORLD.home)
    return attachTier(G.juris.city.list.map(function(e){
      return {n:e.name,gdp:e.gdp,pop:e.pop,entry:e};
    }),"city");
  var list=scaleTo(citiesOfProvince(k),regionGdp(k),regionPop(k));
  if(typeof HX!=="undefined"&&HX.cityPop)list=HX.cityPop.applyList(k,list);
  return attachTier(list,"city");
}
function cityEconLive(k,cityName){
  var cs=liveCitiesOf(k),i;
  for(i=0;i<cs.length;i++)if(cs[i].n===cityName)return cs[i];
  return {n:cityName,gdp:0,pop:0};
}
function liveCountiesOf(k,cityName){
  if(G&&G.juris&&G.juris.county&&k===WORLD.home&&cityName===WORLD.city)
    return attachTier(G.juris.county.list.map(function(e){
      return {n:e.name,gdp:e.gdp,pop:e.pop,entry:e};
    }),"county");
  var c=cityEconLive(k,cityName);
  return attachTier(scaleTo(countiesOfCity(k,cityName),c.gdp,c.pop),"county");
}
function countyEconLive(k,cityName,countyName){
  var cs=liveCountiesOf(k,cityName),i;
  for(i=0;i<cs.length;i++)if(cs[i].n===countyName)return cs[i];
  return {n:countyName,gdp:0,pop:0};
}
function liveTownsOf(k,cityName,countyName){
  var ts=townsOfCounty(k,cityName,countyName);
  if(G&&G.juris&&G.juris.town&&k===WORLD.home&&cityName===WORLD.city&&countyName===WORLD.county)
    return attachTier(G.juris.town.list.map(function(e){
      var t=null;ts.forEach(function(x){if(x.n===e.name)t=x;});
      return {n:e.name,gdp:e.gdp,pop:e.pop,form:t?t.form:townFormOf(e.name),
        seat:t?!!t.seat:false,entry:e};
    }),"town");
  var cty=countyEconLive(k,cityName,countyName);
  return attachTier(scaleTo(ts,cty.gdp,cty.pop),"town");
}
function townEconLive(k,cityName,countyName,townName){
  var ts=liveTownsOf(k,cityName,countyName),i;
  for(i=0;i<ts.length;i++)if(ts[i].n===townName)return ts[i];
  return {n:townName,gdp:0,pop:0};
}
/* 下钻的下一级：给出这一格的孩子（带 GDP / 人口 / 建制 / 是否在榜上）。 */
function mapChildren(sel){
  var k=sel.k;
  if(!sel.city)return liveCitiesOf(k);
  if(!sel.county)return liveCountiesOf(k,sel.city);
  if(!sel.town)return liveTownsOf(k,sel.city,sel.county);
  return [];
}
/* 本级在上级里的位次（按 GDP） */
function siblingRank(list,name){
  var arr=(list||[]).slice().sort(function(a,b){return b.gdp-a.gdp;});
  for(var i=0;i<arr.length;i++)if(arr[i].n===name)return i+1;
  return 0;
}


/* ============================================================
   二十五·C、定地：省 › 市 › 县 › 乡镇，一级一级点下去
   ------------------------------------------------------------
   CK3 那套选点好在哪：地图能点，点下去就换一层，且每一层都当场告诉你
   "这块地值多少、你排第几"。我们没有真实经纬度，也就不假装有 ——
   按行政区划图的规矩，把上一级那块地按钱切成方块：
     方块面积 = 本市/本县/本乡的 GDP
     方块底色 = 人均相对本父级均值（沿用地图那四档色）
   左边一列市、中一列县区、右一列乡镇，点到哪一格，上面的方块就切成那一级的孩子。
   起点只允许落在县区与乡镇两层 —— 这与层级图上"市省中央是封住的台座"同一口径。
   ============================================================ */
var _placeSel={city:null,county:null,town:null};
function resetPlaceSel(){_placeSel={city:null,county:null,town:null};}
function drillCityOf(k){
  var cs=citiesOfProvince(k),hit=null;
  cs.forEach(function(c){if(_placeSel.city===c.n)hit=c.n;});
  return hit||defaultCityOf(k);
}
function drillCountyOf(k,city){
  var cts=countiesOfCity(k,city),hit=null;
  cts.forEach(function(e){if(_placeSel.county===e.n)hit=e.n;});
  if(hit)return hit;
  return (city===defaultCityOf(k))?genLocalNames(k).county:cts[0].n;
}
function drillTownOf(k,city,county){
  var ts=townsOfCounty(k,city,county),hit=null;
  ts.forEach(function(t){if(_placeSel.town===t.n)hit=t.n;});
  if(hit)return hit;
  if(city===defaultCityOf(k)&&county===genLocalNames(k).county)return genLocalNames(k).town;
  return ts[0].n;
}
/* 入局选点只有一张图：全国 → 省内地市 → 市内县区 → 县内乡镇，原地换层 */
var _homeDrillLv=0;
function homeDrillLv(){
  var d=drillDepth();
  if(_homeDrillLv<1)return 0;
  return _homeDrillLv>d?d:_homeDrillLv;
}
function homeDrillGo(lv){
  lv=clamp(lv,0,drillDepth());
  var cur=homeDrillLv();
  if(lv!==cur&&!window.__hxMapDive){
    try{
      var s=(cur>0&&window.HX&&HX.drill&&HX.drill.viewScale)?HX.drill.viewScale():((typeof mpViewS==="function")?mpViewS():0);
      if(s>0)window.__hxMapDive={s:s,t:Date.now(),k:_homePick};
    }catch(e){}
  }
  _homeDrillLv=lv;render();
}
function pickDrillCity(nm){
  _placeSel={city:nm,county:null,town:null};
  _homeDrillLv=Math.min(2,drillDepth());render();
}
function pickDrillCounty(nm){
  _placeSel={city:drillCityOf(_homePick),county:nm,town:null};
  _homeDrillLv=Math.min(3,drillDepth());render();
}
function pickDrillTown(nm){
  _placeSel={city:drillCityOf(_homePick),county:drillCountyOf(_homePick,drillCityOf(_homePick)),town:nm};
  _homeDrillLv=Math.min(3,drillDepth());render();
}
/* 入局选点与全国地图共用手势：每次换层先记下当前视觉尺度，下一层按同一尺度起镜再收回适配 */
(function(){
  function wrapDive(n){
    var f=window[n];if(typeof f!=="function"||f._hxDive)return;
    var w=function(){
      try{
        if(!window.__hxMapDive){
          var s=(window.HX&&HX.drill&&HX.drill.viewScale)?HX.drill.viewScale():((typeof mpViewS==="function")?mpViewS():0);
          if(s>0)window.__hxMapDive={s:s,t:Date.now(),k:_homePick};
        }
      }catch(e){}
      return f.apply(this,arguments);
    };
    w._hxDive=1;window[n]=w;
  }
  ["pickDrillCity","pickDrillCounty","pickDrillTown"].forEach(wrapDive);
})();
/* 起点落在哪一层，取决于选的那条履历：乡镇基层要钻到乡，县机关到县就停 */
function drillDepth(){
  var n=originNode(_originPick);
  return (n&&n.band==="county")?2:3;
}
/* 交给 applyHome 的那份选择：多出来的一律砍掉，免得县级的履历带着一个乡镇走 */
function placeSelFor(k){
  var d=drillDepth();
  var city=drillCityOf(k),county=drillCountyOf(k,city);
  if(d<=2)return {city:city,county:county,town:null};
  return {city:city,county:county,town:drillTownOf(k,city,county)};
}
/* ---------- 下钻图：砖排辖区图 ----------
   真辖区图靠三条：一块挨一块、界是两家共用的，行与行错缝砌，界线带手抖的折角。
   做法与全国图同一套——先钉横埂（每行一道，行行错缝），再钉竖缝（缝在上下两头
   各钉一点，中间抖两下），格子取围合的折线。相邻两块引用同一条缝，
   拼起来不漏缝，三岔口自然对齐。块面宽度随经济量走（GDP 开三次方压差距），
   穷县富县在图上是一眼能看出来的大小差，而不是一模一样的小方块。 */
function pdEdgeY(seed,x0,x1,y,amp){
  var n=Math.max(2,Math.round(Math.abs(x1-x0)/70)),r=new RNG(seed),pts=[];
  for(var i=0;i<=n;i++){
    var t=i/n;
    pts.push([x0+(x1-x0)*t,(i===0||i===n)?y:y+r.range(-amp,amp)]);
  }
  return pts;
}
function pdEdgeX(seed,y0,y1,xa,xb,amp){
  var n=3,r=new RNG(seed),pts=[];
  for(var i=0;i<=n;i++){
    var t=i/n,x=(i===0)?xa:((i===n)?xb:xa+(xb-xa)*t+r.range(-amp,amp));
    pts.push([x,y0+(y1-y0)*t]);
  }
  return pts;
}
function pdAtX(pts,x){
  for(var i=1;i<pts.length;i++){
    var a=pts[i-1],b=pts[i];
    if(x<=b[0]){var t=(x-a[0])/((b[0]-a[0])||1);return a[1]+(b[1]-a[1])*t;}
  }
  return pts[pts.length-1][1];
}
function pdAtY(pts,y){
  for(var i=1;i<pts.length;i++){
    var a=pts[i-1],b=pts[i];
    if(y<=b[1]){var t=(y-a[1])/((b[1]-a[1])||1);return a[0]+(b[0]-a[0])*t;}
  }
  return pts[pts.length-1][0];
}
function pdSampX(pts,xa,xb,n){
  var o=[];
  for(var i=0;i<=n;i++){var x=xa+(xb-xa)*i/n;o.push([x,pdAtX(pts,x)]);}
  return o;
}
function pdSampY(pts,ya,yb,n){
  var o=[];
  for(var i=0;i<=n;i++){var y=ya+(yb-ya)*i/n;o.push([pdAtY(pts,y),y]);}
  return o;
}
function pdPolyStr(pts){
  var d="";
  for(var i=0;i<pts.length;i++)
    d+=(i?"L":"M")+pts[i][0].toFixed(1)+","+pts[i][1].toFixed(1);
  return d+"Z";
}
function pdBrickCells(tl){
  var n=tl.length,out=[];
  if(!n)return out;
  var m=5,x0=m,x1=PD_W-m,y0=m,y1=PD_H-m;
  var seed=strHash("brick|"+tl.map(function(e){return e.t.n;}).join("|"));
  var rows=Math.max(1,Math.min(3,Math.round(Math.sqrt(n*(PD_H/PD_W))*1.3)));
  if(rows>n)rows=n;
  var base=Math.floor(n/rows),rem=n%rows,off=seed%rows,counts=[];
  for(var r=0;r<rows;r++)
    counts.push(base+((((r-off+rows)%rows)<rem)?1:0));
  /* 横埂：上下两条贴着图框，中间几道抖着走 */
  var ybs=[pdEdgeY(seed+1,x0,x1,y0,0)];
  for(var r=1;r<rows;r++)
    ybs.push(pdEdgeY(seed+3+r*7,x0,x1,y0+(y1-y0)*r/rows,6));
  ybs.push(pdEdgeY(seed+2,x0,x1,y1,0));
  var idx=0;
  for(var r=0;r<rows;r++){
    var cnt=counts[r],items=tl.slice(idx,idx+cnt);idx+=cnt;
    var top=ybs[r],bot=ybs[r+1];
    var ws=items.map(function(e){return Math.pow(Math.max(e.t.gdp||0,1),0.33);});
    var sum=ws.reduce(function(a,b){return a+b;},0)||1;
    var xt=[x0],acc=x0;
    for(var j=0;j<cnt-1;j++){acc+=(x1-x0)*ws[j]/sum;xt.push(acc);}
    xt.push(x1);
    var rr=new RNG(seed+101+r*17);
    var xb=xt.map(function(x,j){return (j===0||j===cnt)?x:x+rr.range(-9,9);});
    var bounds=[];
    for(var j=0;j<=cnt;j++){
      var xa=xt[j],xbj=xb[j],ya=pdAtX(top,xa),yb=pdAtX(bot,xbj);
      if(j===0)bounds.push([[x0,ya],[x0,yb]]);
      else if(j===cnt)bounds.push([[x1,ya],[x1,yb]]);
      else bounds.push(pdEdgeX(seed+211+r*37+j,ya,yb,xa,xbj,6));
    }
    for(var j=0;j<cnt;j++){
      var L=bounds[j],R=bounds[j+1],Lp=L.length,Rp=R.length;
      var nT=Math.max(1,Math.round((R[0][0]-L[0][0])/85));
      var topPts=pdSampX(top,L[0][0],R[0][0],nT);
      var botPts=pdSampX(bot,R[Rp-1][0],L[Lp-1][0],nT);
      var rightPts=pdSampY(R,R[0][1],R[Rp-1][1],2);
      var leftPts=pdSampY(L,L[Lp-1][1],L[0][1],2);
      var poly=topPts.concat(rightPts.slice(1)).concat(botPts.slice(1))
        .concat(leftPts.slice(1,-1));
      var bx0=1e9,by0=1e9,bx1=-1e9,by1=-1e9;
      poly.forEach(function(p){
        if(p[0]<bx0)bx0=p[0];if(p[0]>bx1)bx1=p[0];
        if(p[1]<by0)by0=p[1];if(p[1]>by1)by1=p[1];
      });
      out.push({t:items[j].t,x:bx0,y:by0,w:bx1-bx0,h:by1-by0,pts:poly,d:pdPolyStr(poly)});
    }
  }
  return out;
}
function pcOf(e){return (e.pop>0)?e.gdp/e.pop:0;}
function pdCellFill(e,mean){
  return econBand(mean>0&&pcOf(e)>0?pcOf(e)/mean:1);
}
var PD_W=680,PD_H=178;
/* 一格辖区：够宽就横排写名字，太窄就竖排一个字一个字码下去；
   实在码不下就留白——名字在下面名单里，写个序号反倒被当成地名。
   part：下钻图上分两遍画 —— 先铺底（plate），地貌与线走完，再压字（mark）。
   一条弧线从格心穿过去时，名字永远在它上头，读得清才谈得上比较大小。 */
function pdCellSvg(c,fn,selName,part){
  var cx=(c.x+c.w/2).toFixed(1);
  var on=(c.t.n===selName),bd=c.t.band,nm=c.t.n||"";
  var mk="";
  if(c.w>=52&&c.h>=26)
    mk+='<text class="pd-t" x="'+cx+'" y="'+(c.y+c.h/2+(c.t.seat?-1:3.5)).toFixed(1)
      +'" fill="'+bd.ink+'" stroke="'+bd.c+'" text-anchor="middle">'+esc(nm)+'</text>';
  else if(c.w>=17&&nm&&c.h>=nm.length*12+6){
    var vs="";
    for(var i=0;i<nm.length;i++)
      vs+='<tspan x="'+cx+'" dy="'+(i?12:0)+'">'+esc(nm.charAt(i))+'</tspan>';
    mk+='<text class="pd-tv" x="'+cx+'" y="'+(c.y+(c.h-nm.length*12)/2+9).toFixed(1)
      +'" fill="'+bd.ink+'" stroke="'+bd.c+'" text-anchor="middle">'+vs+'</text>';
  }
  if(c.w>=52&&c.h>=40&&(c.t.seat||c.t.tag))
    mk+='<rect class="pd-seat" x="'+(c.x+c.w/2-3).toFixed(1)+'" y="'+(c.y+c.h/2+5).toFixed(1)
      +'" width="6" height="6" rx="1"/>';
  if(c.t.projN&&c.w>=24&&c.h>=18){
    var pw=Math.min(36,10+String(c.t.projN).length*7);
    var ptip="你名下的在建项目："+c.t.projN+" 条";
    try{var pseg=mpProjStageTxt(mpProjSummary());if(pseg)ptip+="（"+pseg+"）";}catch(eP){}
    mk+='<g class="pd-proj" pointer-events="none"><title>'+esc(ptip)+'</title>'
      +'<rect x="'+(c.x+c.w-pw-3).toFixed(1)+'" y="'+(c.y+3).toFixed(1)+'" width="'+pw.toFixed(1)+'" height="13" rx="3"/>'
      +'<text x="'+(c.x+c.w-pw/2-3).toFixed(1)+'" y="'+(c.y+12.4).toFixed(1)+'" text-anchor="middle">工 '+c.t.projN+'</text></g>';
  }
  if(c.t.facN&&c.w>=30&&c.h>=20){
    var fl="设 "+c.t.facN+(c.t.facB?(" · 建 "+c.t.facB):"");
    var fw=Math.min(58,8+fl.length*7.2);
    mk+='<g class="pd-fac'+(c.t.facB?" on":"")+'" pointer-events="none">'
      +'<title>'+esc(nm+'：公共设施 '+c.t.facN+' 处'+(c.t.facB?('，在建 '+c.t.facB+' 处'):''))+'</title>'
      +'<rect x="'+(c.x+3).toFixed(1)+'" y="'+(c.y+c.h-16).toFixed(1)+'" width="'+fw.toFixed(1)+'" height="13" rx="3"/>'
      +'<text x="'+(c.x+3+fw/2).toFixed(1)+'" y="'+(c.y+c.h-6.6).toFixed(1)+'" text-anchor="middle">'+esc(fl)+'</text></g>';
  }
  /* 字那一层也带一份 title：徽标（工地/设施）压在字上，
     找"哪一格挂着工地"的探针得从同一处读得到地名。 */
  var ttl='<title>'+esc(nm+' · GDP '+fmtGdp(c.t.gdp)+' · 人均 '+Math.round(pcOf(c.t)*10)/10)
    +(c.t.tag?(' · '+c.t.tag):(c.t.seat?' · 城关所在':''))+(on?' · 已选':'')+'</title>';
  if(part==="mark")
    return '<g class="pd-cell'+(on?" on":"")+'" pointer-events="none">'+ttl+mk+'</g>';
  return '<g class="pd-cell'+(on?" on":"")+'" onclick="'+fn+'(\''+esc(nm)+'\')">'
    +ttl+'<path class="pd-plate" d="'+c.d+'" fill="'+bd.c+'"/>'+(part==="plate"?"":mk)+'</g>';
}
/* 下钻图的地貌：按这一层的地名定下一条河、一丛山、一汪水。
   压得很淡——要的是"这是块地方"，不是风景画；名字与线都压在它上面。 */
function pdTerrainSvg(cells){
  if(!cells.length)return "";
  var seed=strHash("terr|"+cells.map(function(c){return c.t.n;}).join("|"));
  var r=new RNG(seed),g=[],W=PD_W,H=PD_H;
  var y0=r.range(54,92),y1=r.range(96,136);
  var xm=r.range(260,420);
  g.push('<path class="pd-river" d="M-4,'+y0+'C'+r.range(100,180)+','+(y0+r.range(-24,24))
    +' '+r.range(240,330)+','+(y1+r.range(-20,30))+' '+xm+','+y1
    +'C'+r.range(500,560)+','+(y1+r.range(-18,26))+' 620,'+(y0+r.range(-10,20))+' 684,'+r.range(70,120)+'"/>');
  g.push('<path class="pd-river tb" d="M'+r.range(150,240)+',-4C'+r.range(170,280)+','+r.range(30,60)
    +' '+r.range(200,280)+','+r.range(60,90)+' '+xm+','+y1+'"/>');
  var lx=r.range(0,1)?r.range(46,120):r.range(560,620);
  g.push('<ellipse class="pd-lake" cx="'+lx+'" cy="'+(r.range(146,160))+
    '" rx="'+r.range(16,26)+'" ry="'+r.range(8,12)+'"/>');
  var hx=r.range(0,1)?r.range(40,110):r.range(570,640);
  g.push('<path class="pd-hill" d="'+mpRidge(hx,r.range(30,60),r.range(34,52),r.range(10,14),2)
    +mpRidge(hx+r.range(-30,30),r.range(120,150),r.range(30,46),r.range(9,13),2)+'"/>');
  return '<g class="pd-terr" pointer-events="none">'+g.join("")+'</g>';
}
/* 摊派图的一层：块面 ≈ 本级 GDP，底色 = 人均相对本级均值。
   入局选点与全国地图下钻共用，两边同一口径。 */
function pdCells(items){
  var mean=0,nn=0;
  items.forEach(function(e){if(pcOf(e)>0){mean+=pcOf(e);nn++;}});
  mean=nn?mean/nn:0;
  return pdBrickCells(items.map(function(e){return {t:{n:e.n,gdp:e.gdp,pop:e.pop,pc:pcOf(e),
    seat:!!e.seat,form:e.form,tag:e.tag,band:pdCellFill(e,mean)}};}));
}
/* ---------- 摊派图上的线：你这一格 + 上级那一格到你这一格 ----------
   只在源头找得到的那两层画：省内那一层有省会，乡里那一层有城关；
   市与县之间那一层，市委大院落在哪一个县，名录里没有 ——
   没有名录就不拿猜的画一条实线。 */
function pdSelfName(d){return d===1?WORLD.city:(d===2?WORLD.county:((d>=3&&d<4)?WORLD.town:""));}
function pdCellPt(c){return [c.x+c.w/2,c.y+c.h/2];}
/* 流向线的锚点：抬到格名上方。两条线各走一道：公文高、资源低一点，
   同一条弦上画两笔会叠成一条，分层各有各的箭头才读得出谁进谁出。 */
function pdFlowPt(c,k){return [c.x+c.w/2,c.y+c.h*(k||0.30)];}
function pdSeatPair(cells,d){
  var sn=pdSelfName(d),self=null,src=null;
  cells.forEach(function(c){
    if(c.t.n===sn)self=c;
    if(d===1&&c.t.tag==="省会")src=c;
    if(d===3&&c.t.seat)src=c;
  });
  return {self:self,src:src};
}
/* 四角压一道墨：档案里"就看这一页"的那副角标 */
function pdCornerTicks(c){
  var m=2.6,x=c.x+m,y=c.y+m,w=Math.max(c.w-m*2,4),h=Math.max(c.h-m*2,4);
  if(w<14||h<12)return "";
  var t=Math.max(3.4,Math.min(7.5,w/3,h/3)),g=[];
  [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]].forEach(function(p){
    g.push('<path d="M'+(p[0]+p[2]*t).toFixed(1)+','+p[1].toFixed(1)+'H'+p[0].toFixed(1)
      +'V'+(p[1]+p[3]*t).toFixed(1)+'"/>');
  });
  return '<g class="pd-tick" pointer-events="none">'+g.join("")+'</g>';
}
function pdFlowPlan(cells,d){
  var p={self:null,src:null,fund:0};
  if(!d||!G||!G.juris)return p;
  var o=pdSeatPair(cells,d);
  if(!o.self)return p;
  p.self=o.self;
  if(o.src&&o.src!==o.self)p.src=o.src;
  if(!p.src)return p;
  var mean=0,n=0;
  cells.forEach(function(c){if(c.t.pc>0){mean+=c.t.pc;n++;}});
  mean=n?mean/n:0;
  var me=(o.self.t.pc||0),ratio=mean>0&&me>0?me/mean:1;
  if(Math.abs(ratio-1)>=0.06)p.fund=ratio>1?ratio:-ratio;
  return p;
}
/* 公文压在弧线上的那几个字：国名去掉，剩下的才是这份文件叫什么。
   整份标题往图上写会横穿两格，头六个字又会把国名加任命截成半句话。 */
function docShort(f){
  var s=String(f||"");
  if(typeof GEO_COUNTRY!=="undefined"&&s.indexOf(GEO_COUNTRY)===0)s=s.slice(GEO_COUNTRY.length);
  return s.slice(0,6)||"公文";
}
var PD_CAP="块面 ≈ 本级 GDP · 底色 = 人均相对同级均值";
/* 读法那一句挪到图例行末尾：写在图里会压住最右下那一格的名字 */
function pdCapSpan(cap){return cap?'<span class="pd-cap">'+esc(cap)+'</span>':'';}
function pdFlowHtml(cells,d){
  var p=pdFlowPlan(cells,d);
  if(!p.self)return "";
  var g=[pdCornerTicks(p.self)];
  if(!p.src)return g.join("");
  var A=pdFlowPt(p.src,0.22),S=pdFlowPt(p.self,0.22);
  /* 一、公文：上级机关那一格 → 你这一格（虚朱，与全国图同一支笔）。
     字压在这条线靠发文的这一头（t=0.3），让开格名与另一条标签。 */
  g.push('<path class="mp-case" d="'+mpArc(A,S,14)+'"/><path class="mp-doc" d="'+mpArc(A,S,14)+'"/>');
  g.push(mpArrowHead(A,S,14,"mp-doc-head"));
  var ap=(G.appointments||[]),rec=ap.length?ap[ap.length-1]:null;
  /* 两个标签各靠各的格：公文压发文那一头，资源压收付那一头。
     两条弧几乎同宽，字要是一起落在中间就会叠成一团。 */
  var close=Math.abs(S[0]-A[0])<90&&Math.abs(S[1]-A[1])<40;
  var q=close?mpArcPt(A,S,14,0.5):mpArcPt(A,S,14,0.14);
  g.push('<text class="mp-flow-lbl doc" x="'+mpN(q[0])+'" y="'+mpN(q[1]-(close?9:4))+'">'
    +esc(rec?docShort(rec.file):"公文")+'</text>');
  /* 二、资源：这一格人均高于本级均值就往上进，低于就往下拨。
     字压在靠收钱的那一头（t=0.7），与公文一字一头，互不叠。 */
  if(p.fund){
    var Fa=pdFlowPt(p.src,0.40),Fs=pdFlowPt(p.self,0.40);
    var from=p.fund>0?Fs:Fa,to=p.fund>0?Fa:Fs;
    var dd=mpArc(from,to,-14);
    g.push('<path class="mp-case" d="'+dd+'"/>');
    g.push('<path class="mp-fund" stroke-width="'
      +(1.6+Math.min(2.2,(Math.abs(p.fund)-1)*3)).toFixed(2)+'" d="'+dd+'"/>');
    g.push(mpArrowHead(from,to,-14,"mp-fund-head"));
    var m=close?mpArcPt(from,to,-14,0.5):mpArcPt(from,to,-14,(p.fund>0?0.12:0.88));
    g.push('<text class="mp-flow-lbl fund" x="'+mpN(m[0])+'" y="'+mpN(m[1]-8)+'">'
      +(p.fund>0?"净上解":"净补助")+'</text>');
  }
  return '<g class="mp-flow" pointer-events="none">'+g.join("")+'</g>';
}
/* 摊派图下面的图例：画了几条说几条，没画的不占一行 */
function pdFlowLegend(cells,d){
  var p=pdFlowPlan(cells,d);
  if(!p.self)return "";
  var out=['<span><i class="lg-tick"></i>你任职的那一格</span>'];
  if(p.src){
    out.push('<span><i class="lg-doc"></i>公文 · 从'+(d===1?"省委":"县委")+'那一格过来</span>');
    if(p.fund)out.push('<span><i class="lg-fund"></i>资源 · '+(p.fund>0?"往上进":"往下拨")+'</span>');
  }
  return out.join("");
}
/* ctx 只带一件事：现在摊开的是第几层（1=地市 2=县区 3=乡镇）。
   入局那两屏没有它 —— 那时还没有履历，图上不该有你的线。 */
function placeMapSvg(cells,fn,selName,ctx){
  var W=PD_W,H=PD_H,dd=(ctx&&ctx.d)||0;
  var g=['<rect class="pd-bed" x="0" y="0" width="'+W+'" height="'+H+'" rx="10"/>'];
  /* 三层画法：铺底 → 地貌与线 → 字。弧线、河道穿过哪一格都不要紧，格名压在最上头。 */
  cells.forEach(function(c){g.push(pdCellSvg(c,fn,selName,"plate"));});
  if(cells.length>1)g.push(pdTerrainSvg(cells));
  if(dd){
    g.push(pdFlowHtml(cells,dd));
    cells.forEach(function(c){g.push(pdCellSvg(c,fn,selName,"mark"));});
  }else{
    cells.forEach(function(c){g.push(pdCellSvg(c,fn,selName,"mark"));});
    /* 入局那一屏没有「上级那一格 → 你这一格」两条线可画，压角就交给选中那一格：
       全国图、下钻图、选点页从此同一副角标，都指着你要去报到的地方。 */
    cells.forEach(function(c){if(c.t.n===selName)g.push(pdCornerTicks(c));});
  }
  return '<div class="map-wrap"><svg class="map-svg place-drill" viewBox="0 0 '+W+' '+H+'"'
    +' preserveAspectRatio="xMidYMid meet" role="img" aria-label="属地辖区图：块面按本级 GDP 摊开，'
    +'底色是人均相对本父级均值">'+g.join("")+'</svg></div>';
}
/* 一列候选：名字 + 人均条 + 位次，选中的一行高亮 */
function pdColHtml(title,items,selName,fn,rankNote){
  var mean=0,n=0;
  items.forEach(function(e){if(pcOf(e)>0){mean+=pcOf(e);n++;}});
  mean=n?mean/n:0;
  var byPc=items.slice().sort(function(a,b){return pcOf(b)-pcOf(a);});
  var rows=items.map(function(e,i){
    var rank=1;for(var j=0;j<byPc.length;j++){if(byPc[j].n===e.n)rank=j+1;}
    var bd=econBand(mean>0&&pcOf(e)>0?pcOf(e)/mean:1);
    var pct=mean>0?clamp(pcOf(e)/mean,0,1.9)/1.9*100:50;
    var tip=e.n+' · GDP '+fmtGdp(e.gdp)+' · 人均 '+Math.round(pcOf(e)*10)/10
      +(e.seat?' · 城关所在':'')+(e.n===selName?' · 已选':'');
    return '<button class="pd-row'+(e.n===selName?" on":"")+'" title="'+esc(tip)+'"'
      +' onclick="'+fn+'(\''+esc(e.n)+'\')">'
      +'<span class="pd-name"><b>'+esc(e.n)+'</b>'+(e.tag?'<em class="pd-seat-t">'+esc(e.tag)+'</em>':(e.seat?'<em class="pd-seat-t">城关</em>':""))+'</span>'
      +'<span class="pd-meter"><b style="width:'+pct.toFixed(1)+'%;background:'+bd.c+'"></b></span>'
      +'<span class="pd-rank">'+rank+'<small>/'+items.length+'</small></span>'
      +'</button>';
  }).join("");
  return '<div class="pd-col"><div class="pd-col-h">'+esc(title)
    +'<span>'+esc(rankNote||"")+'</span></div>'
    +(items.length?'<div class="pd-rows">'+rows+'</div>'
      :'<div class="pd-rows pd-empty">这一级还没有可点的地方。</div>')
    +'</div>';
}
function placeDrillHtml(k){
  var d=drillDepth();
  var city=drillCityOf(k),county=drillCountyOf(k,city),town=drillTownOf(k,city,county);
  var cs=citiesOfProvince(k),cts=countiesOfCity(k,city),ts=townsOfCounty(k,city,county);
  /* 上面的真地图切的是"你现在要点的那一层"（V8-1b：真底图 + 幂图剖分，不再是砖排方块） */
  var target=(d<=2)?{items:cts,fn:"pickDrillCounty",sel:county}
                  :{items:ts,fn:"pickDrillTown",sel:town};
  var gr=(window.HX&&HX.drill)?HX.drill.render({k:k,city:city,county:county,d:d,items:target.items,fn:target.fn,sel:target.sel,pick:true}):null;
  var mapHtml=gr?gr.html:placeMapSvg(pdCells(target.items),target.fn,target.sel);
  var crumbs=[esc((regionByKey(k)||{n:"本省"}).n)];
  crumbs.push('<button class="'+(city?"on":"")+'" onclick="pickDrillCity(\''+esc(city)+'\')">'+esc(city)+'</button>');
  /* 面包屑上已选的一律走"定下来了"的样式，只有最深处那一格是朱线：那才是你要去报到的地方 */
  if(d>=2)crumbs.push('<button class="on" onclick="pickDrillCounty(\''+esc(county)+'\')">'+esc(county)+'</button>');
  if(d>=3)crumbs.push('<button class="cur" onclick="pickDrillTown(\''+esc(town)+'\')">'+esc(town)+'</button>');
  return '<div class="pd">'
    +'<div class="pd-crumb"><span class="pd-cv">'+crumbs.join('<i>›</i>')+'</span>'
      +'<span class="pd-tip">'+(d<=2?'县级起点：点到县（区）为止，报到那天你在县直机关。'
        :'乡级起点：一路点到乡镇（街道），报到那天你就要去那个院子上班。')+'</span></div>'
    +mapHtml
    +'<div class="map-legend"><span><i class="lg-tick"></i>压角的这一格 · 报到去处</span>'+pdCapSpan(PD_CAP)+'</div>'
    +mapFileBar((regionByKey(k)||{n:""}).n,"")
    +'<div class="pd-cols">'
      +pdColHtml("地市",cs,city,"pickDrillCity","按人均排序")
      +(d>=2?pdColHtml(city+" · 县区",cts,county,"pickDrillCounty","县区综合排名"):"")
      +(d>=3?pdColHtml(county+" · 乡镇街道",ts,town,"pickDrillTown","乡级位次"):"")
    +'</div>'
    +'<div class="map-note">城关那一格人多钱密，出了城关就是另一副样子。</div>'
    +'</div>';
}
/* 入局选点那一步的图：先摊全国，点省就在原地切成省内地市，再点市出县区、点县出乡镇。
   同一块图位、同一套真底图与图例，不再把全国图与下钻图并排成两副相貌。 */
function homePickMapHtml(k){
  var lv=homeDrillLv();
  if(lv<=0){
    return mapSvgHtml(k,k,"pickHome","报到省份")
      +'<div class="map-legend geo-legend">'+mapBandLegend()
      +'<span><i class="lg-res">煤</i>圆章 · 主要资源</span>'
      +'<span style="margin-left:auto">底色越深越富庶</span></div>';
  }
  var city=drillCityOf(k),county=drillCountyOf(k,city),town=drillTownOf(k,city,county);
  var target;
  if(lv===1)target={items:citiesOfProvince(k),fn:"pickDrillCity",sel:city};
  else if(lv===2)target={items:countiesOfCity(k,city),fn:"pickDrillCounty",sel:county};
  else target={items:townsOfCounty(k,city,county),fn:"pickDrillTown",sel:town};
  var gr=(window.HX&&HX.drill)?HX.drill.render({
    k:k,city:lv>=2?city:null,county:lv>=3?county:null,town:lv>=3?town:null,
    d:lv,items:target.items,fn:target.fn,sel:target.sel,pick:true}):null;
  if(!gr||!gr.cells.length)return placeDrillHtml(k);
  var pn=(regionByKey(k)||{n:"本省"}).n;
  var crumbs=['<button class="on" onclick="homeDrillGo(0)">全国</button>',
    '<button class="'+(lv===1?"cur":"on")+'" onclick="homeDrillGo(1)">'+esc(pn)+'</button>'];
  if(lv>=2)crumbs.push('<button class="'+(lv===2?"cur":"on")+'" onclick="homeDrillGo(2)">'+esc(city)+'</button>');
  if(lv>=3){
    crumbs.push('<button class="on" onclick="homeDrillGo(3)">'+esc(county)+'</button>');
    crumbs.push('<button class="cur" onclick="homeDrillGo(3)">'+esc(town)+'</button>');
  }
  return '<div class="pd pd-pickmap">'
    +'<div class="pd-crumb"><span class="pd-cv">'+crumbs.join('<i>›</i>')+'</span>'
      +'<span class="pd-tip">'+(drillDepth()<=2?'县级起点：点到县（区）为止，报到那天你在县直机关。'
        :'乡级起点：一路点到乡镇（街道），报到那天你就要去那个院子上班。')+'</span></div>'
    +gr.html
    +'<div class="map-legend"><span><i class="lg-tick"></i>压角的这一格 · 报到去处</span>'+pdCapSpan(PD_CAP)+'</div>'
    +mapFileBar(pn,"")
    +'</div>';
}
function homePlaceColsHtml(k){
  var d=drillDepth();
  var city=drillCityOf(k),county=drillCountyOf(k,city),town=drillTownOf(k,city,county);
  return '<div class="pd">'
    +'<div class="pd-cols">'
      +pdColHtml("地市",citiesOfProvince(k),city,"pickDrillCity","按人均排序")
      +(d>=2?pdColHtml(city+" · 县区",countiesOfCity(k,city),county,"pickDrillCounty","县区综合排名"):"")
      +(d>=3?pdColHtml(county+" · 乡镇街道",townsOfCounty(k,city,county),town,"pickDrillTown","乡级位次"):"")
    +'</div>'
    +'<div class="map-note">城关那一格人多钱密，出了城关就是另一副样子。</div>'
    +'</div>';
}


/* ============================================================
   二十八·B、渲染 · 全国地图（一路往里点）
   ------------------------------------------------------------
   与入局那张图共用一套部件：同一份地名、同一套摊派方块、同一条人均底色口径。
   入局是"挑一处落下去"，这一屏是"一处一处看进去"——
   同一格点下去，两边看到的是同一个地方、同一本账。
   ============================================================ */
function mpStar(x,y,s){
  var p=[];
  for(var i=0;i<10;i++){
    var a=-Math.PI/2+i*Math.PI/5,rr=(i%2===0)?s:s*0.44;
    p.push((x+Math.cos(a)*rr).toFixed(1)+","+(y+Math.sin(a)*rr).toFixed(1));
  }
  return "M"+p.join("L")+"Z";
}
/* 山：一排人字脊线，用来标西部的高地 */
function mpRidge(cx,cy,w,h,n){
  var d="",step=w/n;
  for(var i=0;i<n;i++){
    var x=cx-w/2+i*step+step/2, top=cy-h*(i%2?0.34:0.5);
    d+="M"+(x-step*0.5).toFixed(1)+","+(cy+h*0.3).toFixed(1)
      +"L"+x.toFixed(1)+","+top.toFixed(1)
      +"L"+(x+step*0.5).toFixed(1)+","+(cy+h*0.3).toFixed(1);
  }
  return d;
}
/* ---------- 图上的三条线：干部流动 · 公文往来 · 资源进出 ----------
   三条线全部从已有的账里推，一个新字段都不加：
   履历表给出省的那几站，任命文件上那一行发文机关给出这纸文从哪儿寄出，
   本省人均与全国均值的差给出钱往哪个方向走。
   推不出来的就不画 —— 一条没有来由的线，比图上一片空白更糟。 */
function mpN(v){return (Math.round(fin(v,0)*10)/10).toFixed(1);}
function mpArcCtrl(p0,p1,bow){
  var dx=p1[0]-p0[0],dy=p1[1]-p0[1],L=Math.sqrt(dx*dx+dy*dy)||1;
  return [(p0[0]+p1[0])/2-dy/L*bow,(p0[1]+p1[1])/2+dx/L*bow];
}
function mpArc(p0,p1,bow){
  var c=mpArcCtrl(p0,p1,bow);
  return "M"+mpN(p0[0])+","+mpN(p0[1])+"Q"+mpN(c[0])+","+mpN(c[1])+" "+mpN(p1[0])+","+mpN(p1[1]);
}
function mpArcMid(p0,p1,bow){
  var c=mpArcCtrl(p0,p1,bow);
  return [0.25*p0[0]+0.5*c[0]+0.25*p1[0],0.25*p0[1]+0.5*c[1]+0.25*p1[1]];
}
/* 弧线上任意一点（二次贝塞尔）：标签不再一律钉在正中 ——
   正中恰好压在某一格的名字上，公文与资源两条又常常同处一格。 */
function mpArcPt(p0,p1,bow,t){
  var c=mpArcCtrl(p0,p1,bow),u=1-t;
  return [u*u*p0[0]+2*u*t*c[0]+t*t*p1[0],u*u*p0[1]+2*u*t*c[1]+t*t*p1[1]];
}
/* 箭头压在终点：沿曲线在终点那一段的切线摆一个小三角，不另外算方向 */
function mpArrowHead(p0,p1,bow,cls,sz){
  var c=mpArcCtrl(p0,p1,bow),dx=p1[0]-c[0],dy=p1[1]-c[1],L=Math.sqrt(dx*dx+dy*dy)||1;
  dx=dx/L;dy=dy/L;
  var s=sz||7.2,wx=-dy*s*0.62,wy=dx*s*0.62,bx=p1[0]-dx*s*0.3,by=p1[1]-dy*s*0.3;
  return '<path class="'+cls+'" d="M'+mpN(p1[0]+dx*s)+','+mpN(p1[1]+dy*s)
    +'L'+mpN(bx+wx)+','+mpN(by+wy)+'L'+mpN(bx-wx)+','+mpN(by-wy)+'Z"/>';
}
/* 履历落在哪一省：从乡镇到主政一省都在本省这一格，进了部委才挪到中枢 */
function regionKeyOfRank(rank){
  var t=(ROLES[rank]||ROLES[0]).tier;
  return (t==="nation"||t==="state")?capK():(WORLD.home||"P06");
}
/* 一个区域的落笔点：首都落在那颗星上，其余落在省名上方那一片空地 ——
   线与名字都压在格子里，错开三十来像素才两样都读得清。 */
function mpAnchor(k){
  var sh=GEO_SHAPES[k];if(!sh)return null;
  return [sh.c[0],sh.c[1]];
}
/* 履历上的跨省站点：同省之内的连升不算一站，只留下换省那一次 */
function careerStops(){
  var out=[];
  ((G&&G.history)||[]).forEach(function(h){
    var k=regionKeyOfRank(fin(h.rank,0));
    if(out.length&&out[out.length-1].k===k)return;
    out.push({k:k,y:absYearOf(h.year)});
  });
  return out;
}
function mapFlowPlan(here){
  var p={career:[],doc:null,fund:null};
  if(!G||!G.juris||!here||!GEO_SHAPES[here])return p;
  var ap=(G.appointments||[]),rec=ap.length?ap[ap.length-1]:null;
  var stops=careerStops();
  if(stops.length>1)p.career=stops;
  if(here===capK())return p;   /* 人已在中枢：公文与属地资金都不再是两头 */
  /* 公文线只有中枢发文的那一纸才从中京起笔；省委市委发的那些走下面那一层的图 */
  if(rec&&/中央|全国/.test(String(rec.src||"")))p.doc={file:String(rec.file||"公文"),y:absYearOf(rec.year)};
  var po=regionPop(here),NP=nationalPopLive();
  var me=po>0?regionGdp(here)/po:0,np=NP>0?nationalGdpLive()/NP:0;
  var ratio=np>0&&me>0?me/np:1;
  if(Math.abs(ratio-1)>=0.06)p.fund={up:ratio>1,ratio:ratio};
  return p;
}
function mapFlowSvg(here){
  var p=mapFlowPlan(here),cen=mpAnchor(capK()),loc=mpAnchor(here);
  if(!cen||!loc)return "";
  var invS=(1/mpViewS()).toFixed(4);
  function flbl(cls,x,y,dxp,dyp,txt){
    return '<g class="mp-lblg mp-flowg" data-mx="'+mpN(x)+'" data-my="'+mpN(y)+'" transform="translate('+mpN(x)+','+mpN(y)+') scale('+invS+')">'
      +'<text class="mp-flow-lbl '+cls+'" x="'+dxp+'" y="'+dyp+'">'+esc(txt)+'</text></g>';
  }
  var g=[];
  if(p.fund){
    var from=p.fund.up?loc:cen,to=p.fund.up?cen:loc;
    var w=(1.6+Math.min(2.2,Math.abs(p.fund.ratio-1)*3)).toFixed(2),d=mpArc(from,to,106);
    g.push('<path class="mp-case" d="'+d+'"/><path class="mp-fund" stroke-width="'+w+'" d="'+d+'"/>');
    g.push(mpArrowHead(from,to,106,"mp-fund-head",16));
    var mf=mpArcMid(from,to,106);
    g.push(flbl("fund",mf[0],mf[1],0,-2,p.fund.up?"净上解":"净补助"));
  }
  if(p.doc){
    var dd=mpArc(cen,loc,-106);
    g.push('<path class="mp-case" d="'+dd+'"/><path class="mp-doc" d="'+dd+'"/>');
    g.push(mpArrowHead(cen,loc,-106,"mp-doc-head",16));
    var md=mpArcMid(cen,loc,-106);
    g.push(flbl("doc",md[0],md[1],0,-2,docShort(p.doc.file)));
  }
  if(p.career.length>1){
    var pts=p.career.map(function(s){return mpAnchor(s.k)||loc;});
    var cd="M"+mpN(pts[0][0])+","+mpN(pts[0][1]);
    for(var i=1;i<pts.length;i++)cd+="L"+mpN(pts[i][0])+","+mpN(pts[i][1]);
    g.push('<path class="mp-case wide" d="'+cd+'"/><path class="mp-career" d="'+cd+'"/>');
    g.push(mpArrowHead(pts[pts.length-2],pts[pts.length-1],0,"mp-career-head",16));
    p.career.forEach(function(s,i){
      g.push('<circle class="mp-career-dot" cx="'+mpN(pts[i][0])+'" cy="'+mpN(pts[i][1])+'" r="6"/>');
      g.push(flbl("",pts[i][0],pts[i][1],8,-4,String(s.y)));
    });
  }
  /* 没线可画就交白卷：吐一个空的 <g> 出去，自检台会当"这屏跑出了线"来读。 */
  if(!g.length)return "";
  return '<g class="mp-flow" pointer-events="none">'+g.join("")+'</g>';
}
/* 图下面那一行图例：画了几条线就说几条，没画的不占格子 */
function mapFlowLegend(here){
  var p=mapFlowPlan(here),out=[];
  if(p.career.length>1)out.push('<span><i class="lg-career"></i>干部流动 · 边上是用到哪一年</span>');
  if(p.doc)out.push('<span><i class="lg-doc"></i>公文 · 中枢发到你这一省的那一纸</span>');
  if(p.fund)out.push('<span><i class="lg-fund"></i>资源 · 本省与中枢之间的钱往'+(p.fund.up?"上":"下")+'</span>');
  if(!out.length&&here!==capK())out.push('<span>这一层眼下没有干部流动、公文或资金往来要画</span>');
  return out.join("");
}
/* 右下角压一枚印：图也是档案的一页，画完了要落印。
   海面那一角本来空着，线与字都不过那里。 */
function mpSealSvg(){
  return '<g class="mp-seal" transform="translate(651,431) rotate(-7) scale(1.55) translate(-12,-12)"'
    +' pointer-events="none">'+MARK_SHAPES+'</g>';
}
/* 底色深浅 = 富裕分档（与入局页的难度标签同一口径） */
/* ---------- 工地落图：只挂玩家实际辖区，不猜乡镇 ----------
   项目本身没有经纬度，但它归谁管是明确的：干部在省里，工地就记在省这一格；
   在地市/县/乡镇，记在对应的那一级。图上只报"在建几条"，不虚构地点。 */
function projGeoSite(){
  if(!G||!G.juris||typeof WORLD==="undefined")return null;
  var t=(ROLES[G.rank]||ROLES[0]).tier;
  var site={k:playerRegionKey(),city:null,county:null,town:null};
  if(t==="prov"||t==="state"||t==="nation")return site;
  site.city=WORLD.city;
  if(t==="city")return site;
  site.county=WORLD.county;
  if(t==="county")return site;
  site.town=WORLD.town;
  return site;
}
function projActiveCount(){
  var n=0;
  ((G&&G.projects)||[]).forEach(function(p){if(p&&!p.done)n++;});
  return n;
}
/* ---------- 建设可视化：工地条（项目从立项到竣工在图上可见） ----------
   读 G.projects 与 G.hxFac：在建的按阶段上色、按进度填条；本年竣工的单独挂「竣工」签；
   只在近景（z≥1.6）出现在你任职省的标注旁，点一下回到案头「手头项目」那张卡。
   阶段色与 PROJ_STAGES（谋划／立项／筹资／招标／建设）一一对应，竣工用绿签。 */
var MP_STAGE_COL=["#8d9aa6","#b9974a","#c98a3e","#c1703a","#B03A2E"];
function mpProjStage(p){
  var si=(p&&p.stageIdx!==undefined&&p.stageIdx!==null)?Math.round(p.stageIdx):Math.floor((Number(p&&p.progress)||0)/100*PROJ_STAGES.length);
  return clamp(si,0,4);
}
function mpProjSummary(){
  var live=[],done=[],byStage=[0,0,0,0,0];
  ((G&&G.projects)||[]).forEach(function(p){
    if(!p)return;
    if(p.done){
      if(!p.ruined&&!p.stopped)done.push(p);
      return;
    }
    live.push(p);
    byStage[mpProjStage(p)]++;
  });
  return {live:live,done:done,byStage:byStage,n:live.length};
}
function mpProjStageTxt(st){
  var seg=[];
  ["谋划","立项","筹资","招标","建设"].forEach(function(nm,i){if(st.byStage[i])seg.push(nm+" "+st.byStage[i]);});
  return seg.join(" · ");
}
function mpProjTip(st,k){
  var out=["你名下在建项目 "+st.n+" 条，挂在"+((regionByKey(k)||{}).n||"")];
  st.live.slice(0,6).forEach(function(p){
    out.push("· "+p.name+" · "+PROJ_STAGES[mpProjStage(p)]+" · 进度 "+Math.round(Number(p.progress)||0)+"% · 已投 "+Math.round(Number(p.spent)||0)+" 万");
  });
  if(st.n>6)out.push("… 另有 "+(st.n-6)+" 条");
  st.done.forEach(function(p){
    var yy=(typeof absYearOf==="function")?absYearOf(p.doneYear):((G.startYear||2000)+(p.doneYear||G.year)-1);
    out.push("· 已竣工："+p.name+"（"+yy+"年）");
  });
  var ing=0;
  try{((G&&G.hxFac&&G.hxFac.list)||[]).forEach(function(f){if(f&&f.st==="ing"&&f.u&&f.u.k===k)ing++;});}catch(e){}
  if(ing)out.push("在建设施 "+ing+" 处");
  return out.join("\n");
}
/* 窄屏（≤640px）地图整幅缩到约一半宽，标注单位跟着变小：工地条按 1.7 倍画，
   字用内联 style 覆盖 CSS（表现属性压不过样式表），放大后仍与 10px 字号等大。 */
function mpProjSc(){
  try{return (typeof window!=="undefined"&&window.innerWidth&&window.innerWidth<=640)?1.7:1;}catch(e){return 1;}
}
function projBadgeSvg(k){
  var site=projGeoSite(),st=mpProjSummary();
  if(!site||site.k!==k||(!st.n&&!st.done.length))return "";
  var sc=mpProjSc(),fs=(10*sc).toFixed(1),fsm=(9*sc).toFixed(1);
  var fh=17*sc,x=24,y=-64*sc,g=[],tip=mpProjTip(st,k),cur=0;
  g.push('<g class="mp-proj" onclick="mapGoProj(event)"><title>'+esc(tip)+'</title>');
  if(st.n){
    var lab="工地 "+st.n,dw=(lab.length*10+14)*sc;
    g.push('<rect class="mp-proj-h" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+dw.toFixed(1)+'" height="'+fh.toFixed(1)+'" rx="'+(4*sc).toFixed(1)+'"/>');
    g.push('<text class="mp-proj-ht" x="'+(x+dw/2).toFixed(1)+'" y="'+(y+fh*12/17).toFixed(1)+'" text-anchor="middle" style="font-size:'+fs+'px">'+lab+'</text>');
    cur=dw;
  }
  if(st.done.length){
    var dl="竣工 "+st.done.length,ddw=(dl.length*10+14)*sc,dx=x+(cur?cur+4*sc:0);
    g.push('<rect class="mp-proj-d" x="'+dx.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+ddw.toFixed(1)+'" height="'+fh.toFixed(1)+'" rx="'+(4*sc).toFixed(1)+'"/>');
    g.push('<text class="mp-proj-dt" x="'+(dx+ddw/2).toFixed(1)+'" y="'+(y+fh*12/17).toFixed(1)+'" text-anchor="middle" style="font-size:'+fs+'px">'+dl+'</text>');
  }
  if(st.n){
    var bw=92*sc,rowH=6*sc,barH=4*sc,by=y+fh+4*sc,show=st.live.slice(0,6);
    show.forEach(function(p,i){
      var pr=clamp(Number(p.progress)||0,4,100),yy=by+i*rowH;
      g.push('<rect class="mp-proj-tr" x="'+x.toFixed(1)+'" y="'+yy.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+barH.toFixed(1)+'" rx="'+(barH/2).toFixed(1)+'"/>');
      g.push('<rect class="mp-proj-f" x="'+x.toFixed(1)+'" y="'+yy.toFixed(1)+'" width="'+(bw*pr/100).toFixed(1)+'" height="'+barH.toFixed(1)+'" rx="'+(barH/2).toFixed(1)+'" fill="'+MP_STAGE_COL[mpProjStage(p)]+'"/>');
    });
    if(st.n>6)g.push('<text class="mp-proj-more" x="'+(x+bw).toFixed(1)+'" y="'+(by+show.length*rowH+9*sc).toFixed(1)+'" text-anchor="end" style="font-size:'+fsm+'px">+'+(st.n-6)+'</text>');
  }
  g.push('</g>');
  return g.join("");
}
/* 图上点工地：回案头并滚到「手头项目」卡，闪一下边框告诉你落在哪儿 */
function mapGoProj(ev){
  try{if(ev&&ev.stopPropagation)ev.stopPropagation();}catch(e){}
  try{if(ev&&ev.preventDefault)ev.preventDefault();}catch(e){}
  if(typeof G==="undefined"||!G)return;
  G.screen=null;G.flow=null;
  try{save();}catch(e){}
  render();
  setTimeout(function(){
    try{
      var cs=document.querySelectorAll(".card");
      for(var i=0;i<cs.length;i++){
        var h=cs[i].querySelector(".card-h h2");
        if(h&&h.textContent==="手头项目"){
          if(cs[i].scrollIntoView)cs[i].scrollIntoView({behavior:"smooth",block:"center"});
          cs[i].classList.add("pj-flash");
          setTimeout(function(){try{cs[i].classList.remove("pj-flash");}catch(e){}},1400);
          break;
        }
      }
    }catch(e){}
  },80);
}
/* 下钻图上把同一个数压在对应那一格：省层压地市、市层压县区、县层压乡镇 */
function pdMarkProjects(cells,d){
  var site=projGeoSite(),n=projActiveCount();
  if(!site||!n)return 0;
  var target=d===1?site.city:(d===2?site.county:(d===3?site.town:null));
  if(!target)return 0;
  var hit=0;
  cells.forEach(function(c){if(c.t&&c.t.n===target){c.t.projN=n;hit=n;}});
  return hit;
}
/* ---------- 海面底纹与刻度网（画框坐标系，不随缩放动） ---------- */
function mpGraticule(){
  var d="";
  for(var x=20;x<676;x+=44)d+="M"+x+",0V480";
  for(var y=20;y<480;y+=44)d+="M0,"+y+"H680";
  return d;
}
/* 地貌用的 <defs>：陆地裁切 + 海面渐变 */
function mpDefsSvg(){
  return '<defs>'
    +'<clipPath id="mp-land-clip"><path d="'+GEO_LAND_PATH+'"/></clipPath>'
    +'<linearGradient id="mp-sea-grad" x1="0" y1="0" x2="0" y2="1">'
    +'<stop offset="0" stop-color="#d3dfda"/><stop offset=".55" stop-color="#c7d8d4"/><stop offset="1" stop-color="#b9cecc"/></linearGradient>'
    +'<radialGradient id="mp-vig" cx=".5" cy=".46" r=".72">'
    +'<stop offset=".62" stop-color="#2b3c48" stop-opacity="0"/><stop offset="1" stop-color="#2b3c48" stop-opacity=".16"/></radialGradient>'
    +'<linearGradient id="mpBcnBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#C9502E" stop-opacity=".88"/><stop offset=".55" stop-color="#E0A248" stop-opacity=".55"/><stop offset="1" stop-color="#F5D78E" stop-opacity="0"/></linearGradient>'
    +'<radialGradient id="mpBcnGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#D45832" stop-opacity=".65"/><stop offset=".6" stop-color="#E6A852" stop-opacity=".28"/><stop offset="1" stop-color="#E6A852" stop-opacity="0"/></radialGradient>'
    +'</defs>';
}

/* ---------- V8 地图引擎：缩放 · 平移 · 图层 · 搜索 ----------
   整幅地图按真实比例（960×1034）放进 680×480 的横向画框，居中、四面留海。
   缩放和平移只动 #mp-view 这一条 transform；所有标注组在 mp-view 里反向缩放，
   屏幕上字号恒定，放大以后仍是同一副字。 */
var MP_VW=680,MP_VH=480,MP_FIT=480/((typeof GEO_BASE!=="undefined"&&GEO_BASE.H)||1034);
var MP_VIEW={z:1,px:0,py:0};
var MP_TGT=null,MP_ANIM=null,_mpHoverK=null,_mpLastPt=null,_mpDiveLock=0,_mpWheelTimer=0,_mpHudLock=0;
var MP_LAYERS=[
  {k:"econ",n:"经济"},{k:"pop",n:"人口"},{k:"terrain",n:"地形"},{k:"res",n:"资源"},{k:"fac",n:"设施"},
  {k:"fiscal",n:"财政"},{k:"ent",n:"企业"},{k:"proj",n:"项目"},{k:"road",n:"公路"},
  {k:"rail",n:"铁路"},{k:"policy",n:"政策"},{k:"eco",n:"生态"},{k:"live",n:"民生"},{k:"safe",n:"平安"},{k:"watch",n:"督查"}
];
var _mpLayer="econ",_mpDrag=null,_mpNoClick=0,MP_ENTRY=false,_mpPtrs={},_mpPinch=null;
function mpGeom(){return (typeof GEO_BASE!=="undefined"&&GEO_BASE)||{W:960,H:1034,polys:[],provs:[],rivers:[],lakes:[]};}
function mpPathOf(pts){
  var d="M"+pts[0][0]+","+pts[0][1];
  for(var i=1;i<pts.length;i++)d+="L"+pts[i][0]+","+pts[i][1];
  return d+"Z";
}
function mpViewS(){return MP_FIT*MP_VIEW.z;}
function mpViewToMap(vx,vy){
  var s=mpViewS(),G=mpGeom();
  return [(vx-(MP_VW/2+MP_VIEW.px))/s+G.W/2,(vy-(MP_VH/2+MP_VIEW.py))/s+G.H/2];
}
function mpClampView(){
  var G=mpGeom();MP_VIEW.z=clamp(MP_VIEW.z,1,6);
  var s=mpViewS();
  var mx=Math.max(70,(G.W*s-MP_VW)/2+130),my=Math.max(40,(G.H*s-MP_VH)/2+110);
  MP_VIEW.px=clamp(MP_VIEW.px,-mx,mx);MP_VIEW.py=clamp(MP_VIEW.py,-my,my);
}
function mpApplyView(){
  var svg=document.getElementById("mp-map-svg");if(!svg)return;
  var G=mpGeom(),v=MP_VIEW,s=mpViewS();
  var g=document.getElementById("mp-view");
  if(g)g.setAttribute("transform","translate("+(MP_VW/2+v.px-G.W/2*s).toFixed(2)+","+(MP_VH/2+v.py-G.H/2*s).toFixed(2)+") scale("+s.toFixed(4)+")");
  var inv=(1/s).toFixed(4),lbls=svg.querySelectorAll(".mp-lblg");
  var detail=v.z>=1.6,deep=v.z>=2.35;
  if(svg.classList){svg.classList.toggle("mp-detail",detail);svg.classList.toggle("mp-deep",deep);}
  var lay=(detail||MP_ANIM)?null:mpOverviewLayout(svg.getAttribute("data-pick")||"",svg.getAttribute("data-here")||"",false);
  for(var i=0;i<lbls.length;i++){
    var e=lbls[i],k=e.getAttribute("data-k"),off=(lay&&lay[k])||{dx:+e.getAttribute("data-ox")||0,dy:+e.getAttribute("data-oy")||0};
    var mx=+e.getAttribute("data-mx"),my=+e.getAttribute("data-my");
    if(!MP_ANIM){e.setAttribute("data-ox",off.dx);e.setAttribute("data-oy",off.dy);}
    e.setAttribute("transform","translate("+(mx+off.dx*inv).toFixed(2)+","+(my+off.dy*inv).toFixed(2)+") scale("+inv+")");
    var ln=e.querySelector(".mp-lead");
    if(ln){ln.setAttribute("x1",-off.dx);ln.setAttribute("y1",-off.dy);ln.style.display=(off.dx||off.dy)?"":"none";}
  }
  var zv=document.getElementById("mp-zoom-val");if(zv)zv.textContent=v.z.toFixed(1)+"×";
  var dep=document.getElementById("mp-depth");
  if(dep){
    var md=svg.getAttribute("data-mode");
    dep.textContent=v.z<1.8?"全国总览":(v.z<2.6?"近景 · 省界":(md==="pick"?"再放大一点进省":"放大 · 滚轮进省"));
  }
  mpHudTip();
}
function mpReduced(){try{return window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){return false;}}
function mpEaseOut(t){return 1-Math.pow(1-t,3);}
function mpStopAnim(){if(MP_ANIM){cancelAnimationFrame(MP_ANIM);MP_ANIM=null;}}
function mpAnimTo(z,px,py,ms,cb){
  mpStopAnim();
  if(mpReduced()||!ms){MP_VIEW.z=z;MP_VIEW.px=px;MP_VIEW.py=py;mpClampView();mpApplyView();if(cb)cb();return;}
  var z0=MP_VIEW.z,x0=MP_VIEW.px,y0=MP_VIEW.py,t0=0;
  function step(t){
    if(!t0)t0=t;
    var k=Math.min(1,(t-t0)/ms),e=mpEaseOut(k);
    MP_VIEW.z=z0+(z-z0)*e;MP_VIEW.px=x0+(px-x0)*e;MP_VIEW.py=y0+(py-y0)*e;
    mpApplyView();
    if(k<1)MP_ANIM=requestAnimationFrame(step);else{MP_ANIM=null;MP_TGT=null;mpClampView();mpApplyView();if(cb)cb();}
  }
  MP_ANIM=requestAnimationFrame(step);
}
function mpPointIn(pts,x,y){
  var ins=false;
  for(var i=0,j=pts.length-1;i<pts.length;j=i++){
    var xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/((yj-yi)||1e-9)+xi))ins=!ins;
  }
  return ins;
}
function mpProvAt(vx,vy){
  var m=mpViewToMap(vx,vy);
  for(var i=0;i<MAP_REGIONS.length;i++){
    var p=MAP_REGIONS[i],sh=GEO_SHAPES[p.k];
    if(sh&&mpPointIn(sh.pts,m[0],m[1]))return p;
  }
  return null;
}
function mpZoomAt(f,vx,vy,ms){
  var cur=MP_TGT||MP_VIEW,z0=cur.z,z1=clamp(z0*f,1,6);
  if(Math.abs(z1-z0)<0.001)return;
  if(vx===undefined||vx===null){vx=MP_VW/2;vy=MP_VH/2;}
  var s0=MP_FIT*z0,G=mpGeom();
  var mx=(vx-(MP_VW/2+cur.px))/s0+G.W/2,my=(vy-(MP_VH/2+cur.py))/s0+G.H/2;
  var s=MP_FIT*z1;
  MP_TGT={z:z1,px:Math.max(-1600,Math.min(1600,vx-MP_VW/2-(mx-G.W/2)*s)),py:Math.max(-1200,Math.min(1200,vy-MP_VH/2-(my-G.H/2)*s))};
  var tgt=MP_TGT;
  mpAnimTo(tgt.z,tgt.px,tgt.py,ms||150);
}
function mpZoom(f){mpZoomAt(f);}
function mpResetView(){mpStopAnim();MP_TGT=null;mpAnimTo(1,0,0,260);}
/* ---------- 悬停读数：指到哪一省，就把这一省的家底亮在图上 ---------- */
function mpGdpRank(k){
  var a=MAP_REGIONS.slice().sort(function(x,y){return regionGdp(y.k)-regionGdp(x.k);});
  for(var i=0;i<a.length;i++)if(a[i].k===k)return i+1;
  return 0;
}
function mpPopRank(k){
  var a=MAP_REGIONS.slice().sort(function(x,y){return regionPop(y.k)-regionPop(x.k);});
  for(var i=0;i<a.length;i++)if(a[i].k===k)return i+1;
  return 0;
}
/* 省级评估行：与「辖区排名」屏、全国排行表「位次」列同源（jurisRowOf("prov",省名)） */
function mpProvEval(p){
  try{
    if(typeof jurisRowOf!=="function")return null;
    var be=jurisRowOf("prov",p.n);
    return (be&&be.rank)?be:null;
  }catch(eB){ return null; }
}
function mpHudShow(k){
  var hud=document.getElementById("mp-hud");if(!hud)return;
  if(!k){hud.classList.remove("on");return;}
  var p=regionByKey(k);if(!p)return;
  var row=mpProvRow(k),ents=0,fdi=0;
  if(row&&row.enterprises)row.enterprises.forEach(function(e){if(e&&e.status==="active"){ents++;if(Number(e.foreignShare)>0)fdi++;}});
  var bd=regionBand(k);
  var grk=mpGdpRank(k),prk=mpPopRank(k);
  var gg;
  if(row){
    gg='<span><i>GDP</i><b>'+esc(fmtGdp(regionGdp(k)))+'</b></span>'
      +'<span><i>GDP 位次</i><b>第 '+grk+'</b></span>'
      +'<span><i>常住</i><b>'+esc(fmtPop(regionPop(k)))+'</b></span>'
      +'<span><i>人口位次</i><b>第 '+prk+'</b></span>'
      +'<span><i>在营企业</i><b>'+ents+'</b></span>'
      +'<span><i>外资</i><b>'+fdi+'</b></span>';
  }else{
    var pc=(regionPop(k)>0)?regionGdp(k)/regionPop(k):0;
    gg='<span><i>GDP</i><b>'+esc(fmtGdp(regionGdp(k)))+'</b></span>'
      +'<span><i>常住</i><b>'+esc(fmtPop(regionPop(k)))+'</b></span>'
      +'<span><i>人均</i><b>'+(pc?pc.toFixed(1):"—")+'</b></span>'
      +'<span><i>档位</i><b>'+esc(bd.n)+'</b></span>';
  }
  var be=mpProvEval(p);
  var rkHtml;
  if(be){
    var d=(be.prevRank>0&&be.rank)?(be.prevRank-be.rank):0;
    var ar=d>0?('<i class="up">↑'+d+'</i>'):(d<0?('<i class="down">↓'+(-d)+'</i>'):'');
    var tt='省级综合评估第 '+be.rank+' 位（综合分 '+be.total+'）'
      +(d>0?('，较上年上升 '+d+' 位'):(d<0?('，较上年下降 '+(-d)+' 位'):'，与上年持平'))
      +' · GDP 全国第 '+grk+' · 人口全国第 '+prk;
    rkHtml='<span class="mp-hud-rk" title="'+esc(tt)+'">位次 第 '+be.rank+ar+'</span>';
  }else{
    rkHtml='<span class="mp-hud-rk">全国第 '+grk+'</span>';
  }
  var lt="";
  try{ lt=mpLayerTitle(k,_mpLayer)||""; }catch(eLm){ lt=""; }
  if(p.n&&lt.indexOf(p.n+" · ")===0)lt=lt.slice((p.n+" · ").length);
  var layN="";
  for(var li=0;li<MP_LAYERS.length;li++)if(MP_LAYERS[li].k===_mpLayer)layN=MP_LAYERS[li].n;
  var lh=lt?'<div class="mp-hud-lay"><i>'+esc(layN||"图层")+'</i>'+esc(lt)+'</div>':'';
  hud.innerHTML='<div class="mp-hud-h"><b>'+esc(p.n)+'</b><em>'+esc(bd.n)+'</em>'
    +rkHtml+'</div>'
    +'<div class="mp-hud-g">'+gg+'</div>'
    +lh
    +'<div class="mp-hud-tip" id="mp-hud-tip"></div>';
  hud.classList.add("on");
  mpHudTip(true);
}
function mpHudTip(force){
  var tip=document.getElementById("mp-hud-tip");if(!tip)return;
  var k=_mpHoverK;if(!k)return;
  var p=regionByKey(k);if(!p)return;
  var txt;
  if(MP_VIEW.z>=3.05)txt='即将进入 <b>'+esc(p.n)+'</b>';
  else if(MP_VIEW.z>=2.1)txt='继续放大进入 <b>'+esc(p.n)+'</b> · 或点一下';
  else txt='点一下进入 <b>'+esc(p.n)+'</b> · 或滚轮放大';
  if(tip.getAttribute("data-t")!==txt){tip.innerHTML=txt;tip.setAttribute("data-t",txt);}
}
function mpSetHover(k){
  if(k===_mpHoverK){if(k)mpHudTip();return;}
  _mpHoverK=k||null;
  var svg=document.getElementById("mp-map-svg");
  if(svg){
    var regs=svg.querySelectorAll(".mp-reg");
    for(var i=0;i<regs.length;i++)regs[i].classList.toggle("hov",regs[i].getAttribute("data-k")===k);
    var lbs=svg.querySelectorAll(".mp-lblg[data-k]");
    for(var j=0;j<lbs.length;j++)lbs[j].classList.toggle("hov",lbs[j].getAttribute("data-k")===k);
  }
  mpHudShow(k);
}
function mpHover(ev){
  if(_mpDrag||mpPtrCnt()>1)return;
  var svg=document.getElementById("mp-map-svg");if(!svg)return;
  var p=mpSvgPt(svg,ev);_mpLastPt=p;
  var prov=mpProvAt(p[0],p[1]);
  mpSetHover(prov?prov.k:null);
}
function mpHoverOut(){if(!_mpDrag)mpSetHover(null);}
/* 悬停/放大到阈值，一路放大就自然进省；不必先松手再点一下。
   入局选省那张全国图也走同一套：放大到 3× 自动进省，回缩到边界自动退回全国。 */
function mpScheduleDive(){
  if(_mpWheelTimer)clearTimeout(_mpWheelTimer);
  _mpWheelTimer=setTimeout(function(){
    _mpWheelTimer=0;
    if(Date.now()<_mpDiveLock)return;
    if(MP_VIEW.z<3.05||_mpDrag||mpPtrCnt()>1)return;
    var pt=_mpLastPt||[MP_VW/2,MP_VH/2];
    var prov=mpProvAt(pt[0],pt[1])||mpProvAt(MP_VW/2,MP_VH/2);
    if(!prov)return;
    var svg=document.getElementById("mp-map-svg");
    var mode=svg&&svg.getAttribute("data-mode");
    _mpDiveLock=Date.now()+1300;
    try{window.__hxMapDive={s:mpViewS(),t:Date.now(),k:prov.k};}catch(e){}
    if(mode==="pick"){ if(typeof pickHome==="function")pickHome(prov.k); }
    else if(typeof mapPick==="function")mapPick(prov.k);
  },190);
}
function mpSvgPt(svg,ev){
  var r=svg.getBoundingClientRect();
  return [(ev.clientX-r.left)/(r.width||1)*MP_VW,(ev.clientY-r.top)/(r.height||1)*MP_VH];
}
function mpPtrCnt(){var n=0;for(var k in _mpPtrs)if(_mpPtrs.hasOwnProperty(k))n++;return n;}
function mpPinchPair(){var ks=[];for(var k in _mpPtrs)if(_mpPtrs.hasOwnProperty(k))ks.push(_mpPtrs[k]);return ks.length>=2?[ks[0],ks[1]]:null;}
function mpStartPinch(svg){
  var pr=mpPinchPair();if(!pr||!svg)return;
  mpStopAnim();MP_TGT=null;
  var r=svg.getBoundingClientRect();
  var cx=(pr[0][0]+pr[1][0])/2-r.left,cy=(pr[0][1]+pr[1][1])/2-r.top;
  var vx=cx/(r.width||1)*MP_VW,vy=cy/(r.height||1)*MP_VH;
  var dx=pr[0][0]-pr[1][0],dy=pr[0][1]-pr[1][1];
  var dist=Math.sqrt(dx*dx+dy*dy)||1;
  var G=mpGeom(),s=mpViewS();
  var mx=(vx-(MP_VW/2+MP_VIEW.px))/s+G.W/2,my=(vy-(MP_VH/2+MP_VIEW.py))/s+G.H/2;
  _mpPinch={d0:dist,z0:MP_VIEW.z,mx:mx,my:my,svg:svg};
  _mpNoClick=Date.now()+400;
}
function mpDown(ev){
  var svg=ev.currentTarget;
  if(!svg||!svg.getBoundingClientRect)return;
  if(ev.button!==undefined&&ev.button!==0)return;
  if(ev.pointerId!==undefined)_mpPtrs[ev.pointerId]=[ev.clientX,ev.clientY];
  try{svg.setPointerCapture(ev.pointerId);}catch(e){}
  if(mpPtrCnt()>=2){_mpDrag=null;mpStartPinch(svg);return;}
  var p=mpSvgPt(svg,ev);
  mpStopAnim();MP_TGT=null;mpHudShow(null);
  _mpDrag={svg:svg,x:p[0],y:p[1],px:MP_VIEW.px,py:MP_VIEW.py,moved:false};
}
function mpMove(ev){
  if(ev.pointerId!==undefined&&_mpPtrs[ev.pointerId])_mpPtrs[ev.pointerId]=[ev.clientX,ev.clientY];
  if(mpPtrCnt()>=2){
    var svgP=(_mpPinch&&_mpPinch.svg)||document.getElementById("mp-map-svg");if(!svgP)return;
    if(!_mpPinch)mpStartPinch(svgP);
    if(!_mpPinch)return;
    var pr=mpPinchPair();if(!pr)return;
    var r=svgP.getBoundingClientRect();
    var pdx=pr[0][0]-pr[1][0],pdy=pr[0][1]-pr[1][1];
    var dist=Math.sqrt(pdx*pdx+pdy*pdy)||1;
    var z1=clamp(_mpPinch.z0*dist/_mpPinch.d0,1,6);
    var cx=(pr[0][0]+pr[1][0])/2-r.left,cy=(pr[0][1]+pr[1][1])/2-r.top;
    var vx=cx/(r.width||1)*MP_VW,vy=cy/(r.height||1)*MP_VH;
    var G=mpGeom(),s=MP_FIT*z1;
    MP_VIEW.z=z1;
    MP_VIEW.px=vx-MP_VW/2-(_mpPinch.mx-G.W/2)*s;
    MP_VIEW.py=vy-MP_VH/2-(_mpPinch.my-G.H/2)*s;
    mpClampView();mpApplyView();_mpLastPt=[vx,vy];mpScheduleDive();
    if(ev.cancelable)ev.preventDefault();
    return;
  }
  var d=_mpDrag;if(!d)return;
  var p=mpSvgPt(d.svg,ev),dx=p[0]-d.x,dy=p[1]-d.y;
  if(!d.moved){
    if(Math.sqrt(dx*dx+dy*dy)<4)return;
    d.moved=true;
  }
  MP_VIEW.px=d.px+dx;MP_VIEW.py=d.py+dy;
  mpClampView();mpApplyView();
  if(ev.cancelable)ev.preventDefault();
}
function mpUp(ev){
  if(ev&&ev.pointerId!==undefined)delete _mpPtrs[ev.pointerId];
  if(mpPtrCnt()<2)_mpPinch=null;
  var d=_mpDrag;if(!d){if(ev&&ev.pointerType&&ev.pointerType!=="mouse")_mpNoClick=Date.now();return;}
  _mpDrag=null;
  try{d.svg.releasePointerCapture(ev.pointerId);}catch(e){}
  if(d.moved){_mpNoClick=Date.now();if(ev.cancelable)ev.preventDefault();ev.stopPropagation();}
}
function mpWheel(ev){
  var t=ev.target;
  if(!t||!t.closest||!t.closest("#mp-map-svg"))return;
  ev.preventDefault();
  var svg=document.getElementById("mp-map-svg"),p=mpSvgPt(svg,ev);
  _mpLastPt=p;
  var prov=mpProvAt(p[0],p[1]);
  if(prov)mpSetHover(prov.k);
  mpZoomAt(Math.exp(-ev.deltaY*0.0014),p[0],p[1],130);
  mpScheduleDive();
}
function mpDblZoom(ev){
  var svg=document.getElementById("mp-map-svg");if(!svg)return;
  var r=svg.getBoundingClientRect();
  var vx=(ev.clientX-r.left)/(r.width||1)*MP_VW,vy=(ev.clientY-r.top)/(r.height||1)*MP_VH;
  _mpLastPt=[vx,vy];
  mpZoomAt(1.7,vx,vy,220);
  var prov=mpProvAt(vx,vy);if(prov)mpSetHover(prov.k);
  mpScheduleDive();
}
function mpLocate(q){
  q=String(q||"").trim();if(!q)return;
  var hit=null;
  MAP_REGIONS.forEach(function(p){
    if(hit)return;
    if(p.n===q||p.cap===q)hit=p;
  });
  if(!hit)MAP_REGIONS.forEach(function(p){
    if(hit)return;
    if(p.n.indexOf(q)>=0||(p.cap&&p.cap.indexOf(q)>=0))hit=p;
  });
  var svg=document.getElementById("mp-map-svg"),note=document.getElementById("mp-layer-note");
  if(!hit){if(note)note.textContent="没找到「"+q+"」：可搜省名或省会名。";return;}
  var sh=GEO_SHAPES[hit.k]||{c:[480,517]},G=mpGeom();
  MP_VIEW.z=2.0;
  var s=MP_FIT*MP_VIEW.z;
  MP_VIEW.px=-(sh.c[0]-G.W/2)*s;MP_VIEW.py=-(sh.c[1]-G.H/2)*s;
  mpClampView();
  if(svg){
    var regs=svg.querySelectorAll(".mp-reg");
    for(var i=0;i<regs.length;i++){
      if(regs[i].getAttribute("data-k")===hit.k)regs[i].classList.add("sel");else regs[i].classList.remove("sel");
    }
    mpApplyView();
  }
  if(note)note.textContent="已定位："+hit.n+" · "+hit.cap;
}
function mpProvRow(k){
  try{
    var p=regionByKey(k);
    if(!p||typeof G==="undefined"||!G||!G.juris||!G.juris.prov||!G.juris.prov.list)return null;
    return G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===p.n;})[0]||null;
  }catch(e){return null;}
}
function mpLayerMetric(k,layer){
  var p=regionByKey(k)||{n:k,cap:""},row=mpProvRow(k),m=row||{};
  if(layer==="fiscal"){
    var led=m.ledger||{},rev=Number(led.revenue)||0,exp=Number(led.expenditure)||0;
    var ratio=exp>0?rev/exp:1;
    return {n:ratio,title:"财政自给率 "+Math.round(ratio*100)+"% · 收入 "+mpWan(rev)+" · 支出 "+mpWan(exp),
      note:"底色越深 · 财政收入对支出的覆盖越稳"};
  }
  if(layer==="ent"){
    var n=((m.enterprises||[]).filter(function(e){return e&&e.status==="active";})).length;
    return {n:n,title:"在营企业 "+n+" 家 · 其中外资 "+((m.enterprises||[]).filter(function(e){return e&&e.status==="active"&&Number(e.foreignShare)>0;})).length+" 家",
      note:"底色越深 · 在营企业越多"};
  }
  if(layer==="proj"){
    var here=(typeof WORLD!=="undefined"&&WORLD&&WORLD.province===p.n);
    if(here){
      var pst=mpProjSummary(),pseg=mpProjStageTxt(pst);
      return {n:pst.n,title:"在建项目 "+pst.n+" 个"+(pseg?("（"+pseg+"）"):"")+(pst.done.length?(" · 本年竣工 "+pst.done.length+" 个"):""),
        note:"底色越深 · 你这一省在手在建项目越多"};
    }
    return {n:0,title:"在建项目 0 个 · 不在你当前任职省（工地只挂在你任职的省）",note:"底色越深 · 你这一省在手在建项目越多"};
  }
  if(layer==="road"||layer==="rail"){
    var n=0,km=0;
    try{
      var tr=(typeof window!=="undefined"&&window.HX&&HX.transport);
      if(tr&&tr.graphOf){
        var g=tr.graphOf((typeof G!=="undefined")?G:null);
        (g.edges||[]).forEach(function(e){
          var A=g.byId&&g.byId[e.a],B=g.byId&&g.byId[e.b];
          var touch=(A&&A.k===k)||(B&&B.k===k);
          if(!touch)return;
          var kd=String(e.kind||"");
          if(layer==="road"&&(kd==="road"||kd==="expr")){n++;km+=Number(e.km)||0;}
          if(layer==="rail"&&(kd==="rail"||kd==="hsr")){n++;km+=Number(e.km)||0;}
        });
      }
    }catch(e){}
    return layer==="road"
      ?{n:n,title:"普通公路 "+n+" 条 · 约 "+Math.round(km)+" 公里（含过境）",note:"底色越深 · 境内及过境公路越密"}
      :{n:n,title:"铁路 "+n+" 条 · 约 "+Math.round(km)+" 公里（含过境）",note:"底色越深 · 铁路线路越多"};
  }
  if(layer==="policy"){
    var ex=0,cnt=0,done=0,adj=0,pause=0;
    try{
      var P=(typeof G!=="undefined"&&G&&G.policy)||null;
      var terms=(P&&P.terms)||[];
      var last=terms[terms.length-1];
      ((last&&last.policies)||[]).forEach(function(id){
        var pol=P.policies&&P.policies[id];
        var r=pol&&pol.regional&&pol.regional[p.n];
        if(!r)return;
        cnt++;
        var v=Number(r.exec)||0;if(v>1.2)v=v/100;
        ex+=v;
        if(r.status==="complete")done++;else if(r.status==="adjusted")adj++;else if(r.status==="paused"||r.status==="pending")pause++;
      });
    }catch(e){}
    var avg=cnt?ex/cnt:0;
    return {n:avg,title:cnt?("本届政策执行均分 "+Math.round(avg*100)+" · 完整 "+done+" 项 · 调整 "+adj+" 项 · 未完成 "+pause+" 项"):"本届尚无已落地的政策执行记录",
      note:"底色越深 · 本届政策在本省执行进度越高"};
  }
  if(layer==="watch"){
    /* 专项督查落图：读新闻督办台账里已转督查的事项，按 inspectRegion 归省 */
    var ins=0, done=0;
    try{
      var gg=(typeof G!=="undefined"&&G)||null;
      var ws=(gg&&gg.news&&gg.news.watch)||[];
      ws.forEach(function(w){
        if(!w||!w.inspected)return;
        var regs=String(w.inspectRegion||"").split("、");
        if(regs.indexOf(p.n)<0)return;
        if(w.status==="inspected")ins++;else done++;
      });
    }catch(e){}
    return {n:ins*2+done,title:"专项督查 在查 "+ins+" 项 · 已通报 "+done+" 项",
      note:"底色越深 · 专项督查事项越多"};
  }
  if(layer==="eco"||layer==="live"||layer==="safe"){
    var key=layer==="eco"?"environment":(layer==="live"?"livelihood":"safety");
    var v=(row&&row.dims&&row.dims[key]!==undefined)?Number(row.dims[key]):null;
    if(v===null||isNaN(v))v=null;
    var lnm=layer==="eco"?"生态环境":(layer==="live"?"民生保障":"平安建设");
    return {n:v===null?0:v,title:(v===null?"暂无年度评估数据":lnm+" "+Math.round(v)+" 分"),
      note:"底色越深 · "+lnm+"评分越高"};
  }
  return {n:0,title:"",note:""};
}
function mpWan(v){
  v=Number(v)||0;
  return Math.abs(v)>=10000?((v/10000).toFixed(1)+" 亿元"):(Math.round(v)+" 万元");
}
function mpLayScale(v,mode){
  v=Number(v)||0;
  if(mode==="fiscal")return v>=1?"#7f9a7e":(v>=0.85?"#9bb091":(v>=0.72?"#bcc7a4":(v>=0.6?"#d3d4b3":"#e3dcc5")));
  if(mode==="ent")return v>=220?"#7f98ab":(v>=160?"#9fb4bf":(v>=100?"#c2c9bf":(v>=40?"#d9d5bc":"#e7e1cd")));
  if(mode==="proj")return v>=6?"#a77f62":(v>=4?"#c19c78":(v>=2?"#d6bd96":(v>=1?"#e5d7b9":"#ebe5d4")));
  if(mode==="road"||mode==="rail")return v>=10?"#8e7c9e":(v>=6?"#ad9bb8":(v>=3?"#c9bdd0":(v>=1?"#dfd7e3":"#eae5d8")));
  if(mode==="policy")return v>=0.8?"#7e9a8a":(v>=0.6?"#9ab5a2":(v>=0.4?"#bfcdb2":(v>=0.2?"#d8d6b9":"#e7dfcc")));
  if(mode==="eco")return v>=68?"#79957a":(v>=58?"#9db090":(v>=48?"#c0c7a4":(v>=38?"#d9d5b8":"#e5dfcc")));
  if(mode==="live")return v>=68?"#8a9a7e":(v>=58?"#aab59b":(v>=48?"#c8c9ae":(v>=38?"#ddd6bd":"#e6dfcd")));
  if(mode==="safe")return v>=68?"#7b8a97":(v>=58?"#98a7b3":(v>=48?"#bac4cc":(v>=38?"#d5d8d9":"#e5e3da")));
  if(mode==="watch")return v>=4?"#b58a6a":(v>=2?"#cfa98a":(v>=1?"#e0c6ac":"#ece3d4"));
  return "#e4dfca";
}
/* 地图经济连续五锚点色阶（仅控制地图填色，不改 GEO_BANDS 入局难度分档口径）：
   陶土暖赭（低）→ 暖沙 → 艾绿 → 青碧 → 深黛绿（富），避免半数省份挤在同一浅米色块。 */
var MP_ECON_RAMP=[
  {v:0.55,c:"#C98A63"},{v:0.85,c:"#E2CBA4"},{v:1.08,c:"#A4C3A6"},{v:1.35,c:"#5E9B82"},{v:1.75,c:"#2C6E5B"}
];
function mpHexRgb(h){
  h=String(h||"").replace("#","");
  if(h.length===3)h=h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
  var n=parseInt(h,16)||0;
  return [(n>>16)&255,(n>>8)&255,n&255];
}
function mpRampAt(stops,v){
  v=Number(v);
  if(!isFinite(v))v=stops[0].v;
  if(v<=stops[0].v)return stops[0].c;
  if(v>=stops[stops.length-1].v)return stops[stops.length-1].c;
  for(var i=0;i<stops.length-1;i++){
    var a=stops[i],b=stops[i+1];
    if(v<=b.v){
      var t=(v-a.v)/(b.v-a.v||1),ca=mpHexRgb(a.c),cb=mpHexRgb(b.c),out=[];
      for(var k=0;k<3;k++)out.push(Math.round(ca[k]+(cb[k]-ca[k])*t));
      return "rgb("+out[0]+","+out[1]+","+out[2]+")";
    }
  }
  return stops[stops.length-1].c;
}
/* 非经济/地形图层：按 32 省实测 min–max 归一的五锚点连续色阶（图例与填色同一套 ramp） */
var MP_CONT_HEX={"pop":["#F0ECE2","#CBD8DF","#9BB4C4","#6489A1","#3D647E"],"res":["#F2EFE4","#D8E2C8","#B3C89B","#84A46B","#587E4B"],"fac":["#F4EEE2","#E8D6BE","#D5B48B","#B8885A","#8F5E38"],"fiscal":["#EEF0E6","#CFDEC9","#9FC0A6","#659B7B","#397355"],"ent":["#ECEFF0","#C7D6E0","#94B2C6","#5D87A4","#355D7C"],"proj":["#F3ECE4","#E8CFC0","#D6A88C","#BC7958","#94492F"],"road":["#F0EDF1","#DCD3E3","#BFAECB","#9680A8","#6A527F"],"rail":["#EEEDF3","#D3D3E6","#ABAED2","#7D82B0","#525888"],"traffic":["#ECF0F0","#CCDDDC","#9BBFBC","#679E9B","#3B7272"],"policy":["#EDF1EC","#CFE0D5","#9EC4B2","#649E86","#3A735C"],"eco":["#F0F2E6","#D6E2BE","#ABC98D","#7BA65E","#4E7A38"],"live":["#F3EFE3","#E5DCBC","#CEBC8A","#AE9854","#806E32"],"safe":["#EDF0F2","#D1DAE1","#A6B8C6","#748FA4","#4A687E"],"watch":["#F5EEE6","#EDD3B9","#DDAE84","#C27F4E","#94552C"],"ind":["#ECEEF0","#CBD3DC","#9BAAB9","#6B8094","#42596E"],"talent":["#F0EEF3","#D9D2E6","#B3A4CD","#8371AC","#56427F"],"potential":["#EDF1EE","#CBDDD5","#95BCAC","#5E987F","#346B55"]};
var MP_CONT_RAMPS={},_mpLS={layer:"",min:0,max:1,t:0};
(function(){
  for(var k in MP_CONT_HEX){
    if(!MP_CONT_HEX.hasOwnProperty(k))continue;
    var arr=MP_CONT_HEX[k],st=[];
    for(var i=0;i<arr.length;i++)st.push({v:i/(arr.length-1),c:arr[i]});
    MP_CONT_RAMPS[k]=st;
  }
})();
function mpLayerVal(k,layer){
  if(layer==="pop"){var avg=nationalPopLive()/MAP_REGIONS.length;return avg>0?regionPop(k)/avg:1;}
  if(layer==="res")return (RES_BY_PROV[k]||[]).length;
  if(layer==="fac")return (typeof hxProvFacCount==="function")?hxProvFacCount(k):0;
  var m=mpLayerMetric(k,layer);
  return (m&&isFinite(Number(m.n)))?Number(m.n):0;
}
function mpLayerProvKeys(){
  if(typeof GEO_SHAPES!=="undefined"&&GEO_SHAPES)return Object.keys(GEO_SHAPES);
  return MAP_REGIONS.map(function(r){return r.k;});
}
function mpLayerStats(layer){
  var now=(typeof performance!=="undefined"?performance.now():Date.now());
  if(_mpLS.layer===layer&&(now-_mpLS.t)<1200)return _mpLS;
  var ks=mpLayerProvKeys(),min=Infinity,max=-Infinity;
  for(var i=0;i<ks.length;i++){
    var v=mpLayerVal(ks[i],layer);
    if(!isFinite(v))v=0;
    if(v<min)min=v;if(v>max)max=v;
  }
  if(!isFinite(min)){min=0;max=1;}
  _mpLS={layer:layer,min:min,max:max,t:now};
  return _mpLS;
}
function mpLayerFmtVal(layer,v){
  if(layer==="fiscal"||layer==="policy"||layer==="pop")return Math.round(v*100)+"%";
  var u={res:"种",fac:"处",ent:"家",proj:"个",road:"条",rail:"条",traffic:"条",watch:"项"}[layer];
  if(u)return (Math.round(v*10)/10)+" "+u;
  return Math.round(v)+" 分";
}
function mpLayerFill(k,layer){
  layer=layer||_mpLayer;
  if(layer==="econ")return mpRampAt(MP_ECON_RAMP,homeEconIndex(k));
  if(layer==="terrain")return "rgba(0,0,0,0)";
  var ramp=MP_CONT_RAMPS[layer]||MP_CONT_RAMPS.fiscal,st=mpLayerStats(layer),v=mpLayerVal(k,layer);
  if(!isFinite(v))v=0;
  var t=st.max>st.min?(v-st.min)/(st.max-st.min):0.5;
  if(t<0)t=0;if(t>1)t=1;
  return mpRampAt(ramp,t);
}
function mpLayerTitle(k,layer){
  layer=layer||_mpLayer;
  var p=regionByKey(k)||{n:k,cap:""},sh=GEO_SHAPES[k]||{};
  if(layer==="econ")return p.n+" · "+regionBand(k).n+" · GDP "+fmtGdp(regionGdp(k));
  if(layer==="pop")return p.n+" · 常住人口 "+fmtPop(regionPop(k));
  if(layer==="terrain")return p.n+" · 陆域约 "+Math.round(sh.a||0)+" 平方公里";
  if(layer==="res")return p.n+" · "+resTextOf(k);
  if(layer==="fac")return p.n+" · 公共设施 "+((typeof hxProvFacCount==="function")?hxProvFacCount(k):0)+" 处";
  return p.n+" · "+mpLayerMetric(k,layer).title;
}
function mpLayerNote(layer){
  if(layer==="econ")return "底色 = 经济指数连续色阶（陶土低 → 黛绿高，标签为指数锚点）· 全国 GDP "+fmtGdp(nationalGdpLive());
  if(layer==="pop")return "底色越深 · 常住人口越多";
  if(layer==="terrain")return "地貌晕渲 · 真实地形";
  if(layer==="res")return "底色越深 · 资源禀赋越多";
  if(layer==="fac")return "底色越深 · 公共设施越多";
  return mpLayerMetric("P06",layer).note||"底色越深 · 指标越高";
}
/* 图层图例：与 mpLayerFill / mpLayScale 同一套色阶，浅→深逐档标出来 */
/* 图层图例：econ 保留五锚点芯片，其余数值图层给连续渐变条 + 实测最低/中位/最高值 */
function mpLayLegend(layer){
  layer=layer||_mpLayer;
  if(layer==="terrain")return "";
  if(layer==="econ"){
    var arr=[],econLbl=["0.55 低","0.85","1.08 均","1.35","1.75 高"];
    for(var ei=0;ei<MP_ECON_RAMP.length;ei++)arr.push({c:MP_ECON_RAMP[ei].c,t:econLbl[ei]||String(MP_ECON_RAMP[ei].v)});
    return arr.map(function(x){return '<span class="mp-lg"><i style="background:'+x.c+'"></i>'+esc(x.t)+'</span>';}).join("");
  }
  var ramp=MP_CONT_RAMPS[layer]||MP_CONT_RAMPS.fiscal,st=mpLayerStats(layer);
  var cs=ramp.map(function(s){return s.c;}),mid=(st.min+st.max)/2;
  var title="实测区间 "+mpLayerFmtVal(layer,st.min)+" 至 "+mpLayerFmtVal(layer,st.max)+"，按全国 32 省最低到最高连续着色";
  return '<span class="mp-cont-legend" title="'+esc(title)+'">'
    +'<span class="mp-cl-bar" style="background:linear-gradient(90deg,'+cs.join(',')+')"></span>'
    +'<span class="mp-cl-vals"><i>'+esc(mpLayerFmtVal(layer,st.min))+'</i><i>'+esc(mpLayerFmtVal(layer,mid))+'</i><i>'+esc(mpLayerFmtVal(layer,st.max))+'</i></span>'
    +'<span class="mp-cl-qs" role="group" aria-label="按色阶区间高亮省份">'+['低','次低','次高','高'].map(function(t,bi){var on=(typeof window!=='undefined'&&window._mpLegBand===bi);return '<button type="button" class="mp-cl-q'+(on?' on':'')+'" data-bi="'+bi+'" aria-pressed="'+(on?'true':'false')+'" onclick="mpSetLegendBand('+bi+')" title="只高亮'+t+'区间省份（再点一次恢复全部）">'+t+'</button>';}).join('')+'</span>'
    +'</span>';
}
/* 连续图例四分位区间筛选：不触发整屏 render，原地调整 .mp-reg 不透明度与按钮态；切图层自动复位 */
/* 连续色阶区间高亮纱罩：位于陆域裁切内、晕渲/柔光浮雕与省界之上、标注与星标之下，pointer-events:none。
   未命中省份覆 72% 暖纸薄纱退成底纸，命中省份勾朱砂细边；随初始 SVG 一并输出，整屏 render 后仍保持筛选视觉。 */
function mpBandIdxOfVal(v,st){
  if(!st||!(st.max>st.min))return -1;
  var t=(v-st.min)/(st.max-st.min);if(!isFinite(t))t=0.5;
  return (t<=0.25)?0:((t<=0.5)?1:((t<=0.75)?2:3));
}
function mpBandVeilInner(){
  var band=(typeof window!=="undefined"&&(window._mpLegBand===0||window._mpLegBand===1||window._mpLegBand===2||window._mpLegBand===3))?window._mpLegBand:null;
  var lay=(typeof _mpLayer!=="undefined")?_mpLayer:"";
  if(band===null||!lay||lay==="econ"||lay==="terrain"||typeof GEO_SHAPES==="undefined")return "";
  var st=mpLayerStats(lay);if(!st)return "";
  var ks=Object.keys(GEO_SHAPES),dim=[],hit=[],i,k,v,bi;
  for(i=0;i<ks.length;i++){
    k=ks[i];v=mpLayerVal(k,lay);if(!isFinite(v))v=0;
    bi=mpBandIdxOfVal(v,st);
    if(bi===band)hit.push(k);else dim.push(k);
  }
  var out=[];
  for(i=0;i<dim.length;i++){k=dim[i];out.push('<path class="mp-bv-dim" d="'+GEO_SHAPES[k].d+'" fill="#F4F0E6" fill-opacity="0.72"/>');}
  for(i=0;i<hit.length;i++){k=hit[i];out.push('<path class="mp-bv-hit" d="'+GEO_SHAPES[k].d+'" fill="none" stroke="#B53828" stroke-width="1.8" stroke-opacity="0.95"/>');}
  return out.join("");
}
function mpApplyLegendBand(){
  var band=(window._mpLegBand===0||window._mpLegBand===1||window._mpLegBand===2||window._mpLegBand===3)?window._mpLegBand:null;
  var svg=document.getElementById("mp-map-svg");
  var total=0,matched=0;
  if(svg){
    var regs=svg.querySelectorAll(".mp-reg");
    var lay=(typeof _mpLayer!=="undefined")?_mpLayer:"";
    var st=(lay&&lay!=="econ"&&lay!=="terrain")?mpLayerStats(lay):null;
    for(var i=0;i<regs.length;i++){
      var el=regs[i];total++;
      if(band===null||!st){el.style.opacity="";el.classList.remove("mp-band-dim");el.classList.remove("mp-band-hit");matched++;continue;}
      var k=el.getAttribute("data-k"),v=mpLayerVal(k,lay);
      if(!isFinite(v))v=0;
      var t=st.max>st.min?(v-st.min)/(st.max-st.min):0.5;
      var bi=(t<=0.25)?0:((t<=0.5)?1:((t<=0.75)?2:3));
      var hit=(bi===band);
      el.style.opacity=hit?"1":"0.2";
      if(hit){el.classList.remove("mp-band-dim");el.classList.add("mp-band-hit");}else{el.classList.add("mp-band-dim");el.classList.remove("mp-band-hit");}
      if(hit)matched++;
    }
  }
  if(typeof document!=="undefined"){
    var bs=document.querySelectorAll("#mp-layer-leg .mp-cl-q");
    for(var j=0;j<bs.length;j++){
      var bj=parseInt(bs[j].getAttribute("data-bi"),10),on=(bj===band);
      if(on)bs[j].classList.add("on");else bs[j].classList.remove("on");
      bs[j].setAttribute("aria-pressed",on?"true":"false");
    }
  }
  var bv=document.getElementById("mp-band-veil");if(bv)bv.innerHTML=mpBandVeilInner();
  return {band:band,matched:matched,total:total};
}
function mpSetLegendBand(bi){
  if(bi!==0&&bi!==1&&bi!==2&&bi!==3){window._mpLegBand=null;}
  else window._mpLegBand=(window._mpLegBand===bi)?null:bi;
  return mpApplyLegendBand();
}

/* ---------- 省域督查提示栏：下钻到省域时，把本省在查/已通报的专项督查事项亮出来 ----------
   读 G.news.watch 的 inspectRegion，与地图「督查」图层同一口径；点条目回原文，点按钮进新闻中心。 */
function mpWatchBarHtml(k){
  try{
    var p=regionByKey(k); if(!p) return "";
    var gg=(typeof G!=="undefined")?G:null;
    var ws=((gg&&gg.news&&gg.news.watch)||[]).filter(function(w){
      if(!w||!w.inspected)return false;
      return String(w.inspectRegion||"").split("、").indexOf(p.n)>=0;
    });
    if(!ws.length)return "";
    var ins=[],done=[];
    ws.forEach(function(w){ if(w.status==="inspected")ins.push(w);else done.push(w); });
    var rows=ins.slice(0,3).map(function(w){
      var nid=w.inspectNewsId||w.newsId||"";
      return '<span class="mp-wb-it" onclick="mpOpenWatchArticle(\''+esc(nid)+'\')">'+esc(w.inspectDimName||"专项督查")+' · '+esc(w.title||"")+'</span>';
    }).join("");
    return '<div class="mp-wbar"><b>专项督查</b><span class="mp-wb-n">在查 '+ins.length+' 项 · 已通报 '+done.length+' 项</span>'
      +(rows?'<span class="mp-wb-ls">'+rows+'</span>':'')
      +'<button class="mp-wb-go" onclick="mpOpenWatch()">查看督办台账</button></div>';
  }catch(e){return "";}
}
function mpOpenWatchArticle(id){
  try{
    if(typeof G==="undefined"||!G||!id)return;
    G.screen="news";
    if(window.HX&&HX.news&&HX.news.openArticle){HX.news.openArticle(id);return;}
    if(typeof render==="function")render();
  }catch(e){}
}
function mpOpenWatch(){
  try{
    if(typeof G==="undefined"||!G)return;
    G.screen="news";
    if(typeof render==="function")render();
  }catch(e){}
}
/* ---------- 派系动向提示条（全国地图页） ----------
   派系是主张之争，不按省界分地盘，所以不往省标上硬压角标；
   读 G.factionLedger 里近一年的「合流 / 跨派 / 剧情收尾」条目，
   配五派两两合流/角力对数；点条目进对应新闻稿，没有稿时进派系格局。 */
function mpFacKindOf(L){
  if(!L)return "";
  var act=String(L.act||"");
  if(act==="合流")return "merge";
  if(act==="跨派")return "cross";
  if(act==="回响")return "echo";
  if(act==="剧情"&&String(L.res||"")==="st3")return "story";
  return "";
}
function mpFacSeriesName(k){
  try{
    var arr=(typeof HX!=="undefined"&&HX.factions&&HX.factions.STORY)||[];
    for(var i=0;i<arr.length;i++)if(arr[i]&&arr[i].id==="fac_st_"+k+"_3"&&arr[i].series&&arr[i].series.name)return arr[i].series.name;
  }catch(e){}
  return "剧情线";
}
function mpFacArticleId(L){
  try{
    var gg=(typeof G!=="undefined")?G:null;
    var items=(gg&&gg.news&&gg.news.items)||[];
    var kind=mpFacKindOf(L);
    if(!kind)return "";
    var y=Number(L.y)||0,a=String(L.a||""),b=String(L.b||"");
    var want=kind==="story"?("fac:story:"+a+":"+y):(kind==="merge"?("fac:merge:"+a+":"+b+":"+y):(kind==="echo"?("fac:echo:"+a+":"+b+":"+y):("fac:cross:"+a+":"+b+":"+y)));
    for(var i=items.length-1;i>=0;i--){var it=items[i];if(it&&it.eventKey===want)return it.id;}
  }catch(e){}
  return "";
}
function mpOpenFac(id){
  try{
    if(typeof G==="undefined"||!G)return;
    if(id&&window.HX&&HX.news&&HX.news.openArticle){G.screen="news";HX.news.openArticle(id);return;}
    if(window.HX&&HX.factions&&HX.factions.open){HX.factions.open();return;}
    G.screen="factions";if(typeof render==="function")render();
  }catch(e){}
}
function mpFactionBarHtml(){
  try{
    var gg=(typeof G!=="undefined")?G:null;
    if(!gg)return "";
    var facs=(typeof HX!=="undefined"&&HX.factions)||null;
    if(!facs||!facs.alliances||typeof FACTIONS==="undefined")return "";
    var F=FACTIONS;
    function fn(k){return (F[k]&&F[k].n)||k||"某派";}
    var al=[];try{al=facs.alliances(gg)||[];}catch(eA){al=[];}
    var m=0,rv=0;
    al.forEach(function(p){if(!p)return;if(p.label==="合流")m++;else if(p.label==="角力")rv++;});
    var ledger=gg.factionLedger||[],cy=Number(gg.year)||0;
    var rows=[],seen={};
    for(var i=ledger.length-1;i>=0&&rows.length<3;i--){
      var L=ledger[i],kind=mpFacKindOf(L);
      if(!kind)continue;
      if((Number(L.y)||0)<cy-1)continue;
      var a=String(L.a||""),b=String(L.b||"");
      var key=kind+"|"+a+"|"+b+"|"+String(L.text||"").slice(0,24);
      if(seen[key])continue;seen[key]=1;
      var txt;
      if(kind==="merge")txt="合流 · "+fn(a)+"×"+fn(b);
      else if(kind==="cross"){var res=String(L.res||"");txt="跨派 · "+fn(a)+"→"+fn(b)+" · "+(res==="split"?"划清界限":(res==="ally"?"靠拢":"留有余地"));}
      else if(kind==="echo"){var resE=String(L.res||"");txt="回响 · "+fn(a)+"↔"+fn(b)+" · "+(resE==="split"?"写进流程":(resE==="ally"?"越走越近":"各留余地"));}
      else txt="剧情 · "+fn(a)+"「"+mpFacSeriesName(a)+"」收尾";
      var aid=mpFacArticleId(L);
      var ay=(typeof absYearOf==="function")?absYearOf(L.y):(Number(L.y)||0);
      var tip=ay+" 年 "+(Number(L.m)||1)+" 月 · "+String(L.text||"")+(aid?"（点击看报道）":"（点击看派系格局）");
      rows.push('<span class="mp-fb-it '+kind+'" title="'+esc(tip)+'" onclick="mpOpenFac(\''+esc(aid)+'\')">'+esc(txt)+'</span>');
    }
    var sum='<span class="mp-fb-n">合流 '+m+' 对 · 角力 '+rv+' 对</span>';
    var ls=rows.length?('<span class="mp-fb-ls">'+rows.join("")+'</span>'):'<span class="mp-fb-none">近一年没有新的派系动向</span>';
    return '<div class="mp-fbar"><b>派系动向</b>'+sum+ls
      +'<button class="mp-fb-go" onclick="mpOpenFac(\'\')">查看派系格局</button></div>';
  }catch(e){return "";}
}
function mpSetLayer(layer){
  _mpLayer=layer;
  var svg=document.getElementById("mp-map-svg");if(!svg)return;
  svg.setAttribute("data-layer",layer);
  var regs=svg.querySelectorAll(".mp-reg");
  for(var i=0;i<regs.length;i++){
    var e=regs[i],k=e.getAttribute("data-k");
    e.setAttribute("fill",mpLayerFill(k,layer));
    e.style.opacity="";
    e.classList.remove("mp-band-dim","mp-band-hit");
    var t=e.querySelector("title");if(t)t.textContent=mpLayerTitle(k,layer);
  }
  var btns=svg.parentNode?svg.parentNode.querySelectorAll(".mp-lay"):[];
  for(var j=0;j<btns.length;j++){
    if(btns[j].getAttribute("data-layer")===layer)btns[j].classList.add("on");else btns[j].classList.remove("on");
  }
  var note=document.getElementById("mp-layer-note");if(note)note.textContent=mpLayerNote(layer);
  var leg=document.getElementById("mp-layer-leg");
  window._mpLegBand=null;
  var bv=document.getElementById("mp-band-veil");if(bv)bv.innerHTML="";
  if(leg){var lh=mpLayLegend(layer);leg.innerHTML=lh;leg.style.display=lh?"":"none";}
  if(_mpHoverK)mpHudShow(_mpHoverK);
}
/* 全国图也该有图上该有的两件东西：比例尺与指北针。比例按当前缩放现算。 */
function mpFurnSvg(s){
  var pxPerKm=s/4.4,nice=[20,50,100,150,200,300,500,1000,2000],km=0,i,best=1e9;
  for(i=0;i<nice.length;i++){
    var w=nice[i]*pxPerKm;
    if(w>=54&&w<=124){km=nice[i];break;}
    if(Math.abs(w-86)<best){best=Math.abs(w-86);km=nice[i];}
  }
  var L=km*pxPerKm,x0=24,y0=452,sh=5;
  var out=['<g class="gd-furn mp-furn" pointer-events="none">'];
  out.push('<g class="gd-scale" transform="translate('+x0+','+(y0-20)+')">');
  out.push('<rect class="gd-scale-bg" x="-8" y="-18" width="'+(L+40).toFixed(1)+'" height="38" rx="6"/>');
  for(i=0;i<4;i++)out.push('<rect class="gd-scale-seg'+(i%2?' alt':'')+'" x="'+(i*L/4).toFixed(1)+'" y="0" width="'+(L/4).toFixed(1)+'" height="'+sh+'"/>');
  out.push('<rect class="gd-scale-box" x="0" y="0" width="'+L.toFixed(1)+'" height="'+sh+'"/>');
  out.push('<text class="gd-scale-t" x="0" y="-6">0</text>');
  out.push('<text class="gd-scale-t" x="'+L.toFixed(1)+'" y="-6" text-anchor="end">'+km+' 公里</text>');
  out.push('</g>');
  out.push('<g class="gd-north" transform="translate(650,40)">');
  out.push('<circle class="gd-north-bg" r="15"/>');
  out.push('<path class="gd-north-n" d="M0,-9 L-4,7 L0,3 Z"/><path class="gd-north-s" d="M0,-9 L4,7 L0,3 Z"/>');
  out.push('<text class="gd-north-t" x="0" y="-18" text-anchor="middle">北</text>');
  out.push('</g></g>');
  return out.join("");
}
function mpHudBox(){
  return '<div class="mp-hud" id="mp-hud" aria-live="polite"></div>'
    +'<div class="mp-depth-chip"><span id="mp-depth">全国总览</span><em>滚轮缩放 · 拖动平移 · 点省进入</em></div>';
}
function mpEntryBarHtml(){
  return '<div class="mp-bar mp-bar-entry">'
    +'<span class="mp-entry-hint">滚轮或双指放大 · 拖动平移 · 放大到 3× 自动进省，也可直接点省份</span>'
    +'<span class="mp-zooms"><button onclick="mpZoom(0.74)" title="缩小">－</button><button onclick="mpZoom(1.35)" title="放大">＋</button><button onclick="mpResetView()" title="复位视图">复位</button><span id="mp-zoom-val">'+MP_VIEW.z.toFixed(1)+'×</span></span>'
    +'</div>';
}
function mpBarHtml(){
  var btns=MP_LAYERS.map(function(l){
    return '<button class="mp-lay'+(_mpLayer===l.k?' on':'')+'" data-layer="'+l.k+'" onclick="mpSetLayer(\''+l.k+'\')">'+l.n+'</button>';
  }).join("");
  var opts="";
  MAP_REGIONS.forEach(function(p){opts+='<option value="'+esc(p.n)+'"></option><option value="'+esc(p.cap)+'"></option>';});
  var leg0=mpLayLegend(_mpLayer);
  return '<div class="mp-bar">'
    +'<span class="mp-lays">'+btns+'</span>'
    +'<span class="mp-searchwrap"><input id="mp-loc-in" class="mp-search" list="mp-loc-list" placeholder="搜省 / 省会" autocomplete="off" onkeydown="if(event.key===\'Enter\'){mpLocate(this.value);}"><datalist id="mp-loc-list">'+opts+'</datalist>'
    +'<button class="mp-go" onclick="mpLocate(document.getElementById(\'mp-loc-in\').value)">定位</button></span>'
    +'<span class="mp-zooms"><button onclick="mpZoom(0.74)" title="缩小">－</button><button onclick="mpZoom(1.35)" title="放大">＋</button><button onclick="mpResetView()" title="复位视图">复位</button><span id="mp-zoom-val">'+MP_VIEW.z.toFixed(1)+'×</span></span>'
    +'<span class="mp-lay-note" id="mp-layer-note">'+esc(mpLayerNote(_mpLayer))+'</span>'
    +'<div class="mp-lay-leg" id="mp-layer-leg"'+(leg0?'':' style="display:none"')+'>'+leg0+'</div>'
    +'</div>';
}
/* 资源徽标：省名底下排一行纸底圆章，一个字一门资源；悬停看全名，点一下等同点省。
   坐标是标注组内的屏幕像素，不随缩放放大。 */
function resBadgesSvg(p,fn){
  var list=resListOf(p.k);if(!list.length)return "";
  var n=list.length,step=17,x0=-(n-1)*step/2,y=46,g=[];
  list.forEach(function(r,i){
    var x=x0+i*step;
    g.push('<g class="mp-res" onclick="'+fn+'(\''+p.k+'\')"><title>'+esc(p.n)+' · '+esc(r.n)+'</title>'
      +'<circle cx="'+x.toFixed(1)+'" cy="'+y+'" r="8"/>'
      +'<text x="'+x.toFixed(1)+'" y="'+(y+3.1).toFixed(1)+'" text-anchor="middle">'+r.g+'</text></g>');
  });
  return '<g class="mp-res-row">'+g.join("")+'</g>';
}
/* 全国总览 32 省名字挤成一团：总览只留省名，按面积优先贪心避让，
   真挪了位置的拉一根细引线回到省中点；省名框用固定字宽估算。 */
function mpNameBoxW(n){return n.length*11.2+8;}
function mpOverviewLayout(pick,here,compact){
  var G=mpGeom(),W=G.W||960,H=G.H||1034;
  var s=compact?MP_FIT:mpViewS();
  var tx=compact?(MP_VW/2-W/2*s):(MP_VW/2+MP_VIEW.px-W/2*s);
  var ty=compact?(MP_VH/2-H/2*s):(MP_VH/2+MP_VIEW.py-H/2*s);
  var vw=compact?680:MP_VW,vh=compact?480:MP_VH;
  var items=[];
  MAP_REGIONS.forEach(function(p,i){
    var sh=GEO_SHAPES[p.k];if(!sh)return;
    var ax=tx+sh.c[0]*s,ay=ty+sh.c[1]*s;
    if(ax<-50||ax>vw+50||ay<-50||ay>vh+50)return;
    var pr=(p.k===pick)?3:((p.k===here)?2:(p.kind==="capital"?1:0));
    items.push({p:p,ax:ax,ay:ay,pr:pr,a:sh.a||0,i:i});
  });
  items.sort(function(x,y){return (y.pr-x.pr)||(y.a-x.a)||(x.i-y.i);});
  var ring=[[0,0]],radii=[26,44,64,86,110];
  var els=[[1,0],[0,1],[-1,0],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707],[1,.45],[-1,.45],[1,-.45],[-1,-.45],[.45,1],[-.45,1],[.45,-1],[-.45,-1]];
  radii.forEach(function(r){els.forEach(function(e){ring.push([e[0]*r,e[1]*r*0.78]);});});
  var placed=[],out={};
  items.forEach(function(it){
    var w=mpNameBoxW(it.p.n),isHere=(it.p.k===here),isPick=(it.p.k===pick);
    if(isPick)w=Math.max(w,it.p.n.length*13+14);
    var top=(isHere?-24:(isPick?-4:-6)),bot=(isPick?30:23);
    var best=null,bestOv=1e9;
    for(var c=0;c<ring.length;c++){
      var dx=ring[c][0],dy=ring[c][1];
      var x0=it.ax+dx-w/2,x1=it.ax+dx+w/2,y0=it.ay+dy+top,y1=it.ay+dy+bot;
      if(isHere){x0-=12;x1+=12;y0-=6;}
      if(x0<2||x1>vw-2||y0<2||y1>vh-2)continue;
      var ov=0;
      for(var j=0;j<placed.length;j++){
        var b=placed[j];
        var ox=Math.min(x1,b.x1)-Math.max(x0,b.x0),oy=Math.min(y1,b.y1)-Math.max(y0,b.y0);
        if(ox>0&&oy>0)ov+=ox*oy;
      }
      if(ov<bestOv){bestOv=ov;best={dx:dx,dy:dy,x0:x0,x1:x1,y0:y0,y1:y1};}
      if(ov===0)break;
    }
    if(!best)best={dx:0,dy:0,x0:it.ax-w/2,x1:it.ax+w/2,y0:it.ay+top,y1:it.ay+bot};
    placed.push(best);
    out[it.p.k]={dx:Math.round(best.dx),dy:Math.round(best.dy)};
  });
  return out;
}
/* 民航小飞机（指向东北，机场符号） */
var MP_PLANE="M0,-5.2 L1.2,-1.2 L5.4,1 L5.4,2.2 L1.2,1.1 L.8,3.9 L2.5,5.1 L2.5,5.9 L0,5.3 L-2.5,5.9 L-2.5,5.1 L-.8,3.9 L-1.2,1.1 L-5.4,2.2 L-5.4,1 L-1.2,-1.2 Z";
/* 全国干线交通：铁路（普速虚线 / 高铁朱红）、省际高速、民航大弧、沿海水运。
   取数就是 HX.transport 的那张基础图（通行的同一张网），图上不加新口径；
   高速另补每省到最近两省的通道，让路网在图上真正成网而不是几根飞线。 */
function mpTransCurve(p0,p1,bow){
  var dx=p1[0]-p0[0],dy=p1[1]-p0[1],L=Math.sqrt(dx*dx+dy*dy)||1;
  var c=mpArcCtrl(p0,p1,Math.max(-L*0.3,Math.min(L*0.3,bow)));
  return "M"+mpN(p0[0])+","+mpN(p0[1])+"Q"+mpN(c[0])+","+mpN(c[1])+" "+mpN(p1[0])+","+mpN(p1[1]);
}
function mpTransportSvg(){
  if(typeof HX==="undefined"||!HX.transport||!HX.transport.base)return "";
  var b;try{b=HX.transport.base();}catch(e){return "";}
  if(!b||!b.nodes||!b.byId)return "";
  var caps=[];
  b.nodes.forEach(function(n){
    if(n.cap&&isFinite(n.x)&&isFinite(n.y))caps.push({k:n.k,x:n.x,y:n.y,city:n.city||n.name||n.k});
  });
  if(caps.length<2)return "";
  var out=[],drawn={};
  function once(kind,a,b){
    var key=kind+"|"+(a<b?a+"-"+b:b+"-"+a);
    if(drawn[key])return false;drawn[key]=1;return true;
  }
  /* 一、民航：虚线大弧压底 */
  (b.edges||[]).forEach(function(e){
    if(e.kind!=="air")return;
    var A=b.byId[e.a],B=b.byId[e.b];
    if(!A||!B||!A.cap||!B.cap||A.k===B.k||!once("air",A.k,B.k))return;
    var bow=(A.k<B.k?1:-1)*Math.min(52,24+Math.abs(A.x-B.x)*0.06);
    out.push('<path class="mp-air" d="'+mpTransCurve([A.x,A.y],[B.x,B.y],bow)+'"><title>'+esc(A.city+" — "+B.city+" · 民航航线")+'</title></path>');
  });
  /* 二、沿海水运 */
  (b.edges||[]).forEach(function(e){
    if(e.kind!=="water")return;
    var A=b.byId[e.a],B=b.byId[e.b];
    if(!A||!B||!A.cap||!B.cap||A.k===B.k||!once("water",A.k,B.k))return;
    out.push('<path class="mp-water" d="'+mpTransCurve([A.x,A.y],[B.x,B.y],(A.k<B.k?-1:1)*20)+'"><title>'+esc(A.city+" — "+B.city+" · 沿海航线")+'</title></path>');
  });
  /* 三、省际高速：基础图里的省际高速 + 每省连最近两省 */
  var gap={};
  function express(A,B,bow){
    var key=A.k<B.k?A.k+"-"+B.k:B.k+"-"+A.k;
    if(gap[key]||drawn["expr|"+key])return;gap[key]=1;drawn["expr|"+key]=1;
    var d=mpTransCurve([A.x,A.y],[B.x,B.y],bow);
    out.push('<path class="mp-tr-case" d="'+d+'"/><path class="mp-express" d="'+d+'"><title>'+esc((A.city||A.k)+" — "+(B.city||B.k)+" · 高速公路")+'</title></path>');
  }
  (b.edges||[]).forEach(function(e){
    if(e.kind!=="expr")return;
    var A=b.byId[e.a],B=b.byId[e.b];
    if(!A||!B||!A.cap||!B.cap||A.k===B.k)return;
    express(A,B,(A.k<B.k?1:-1)*10);
  });
  caps.forEach(function(A){
    var near=caps.filter(function(B){return B.k!==A.k;}).sort(function(p,q){
      return (p.x-A.x)*(p.x-A.x)+(p.y-A.y)*(p.y-A.y)-((q.x-A.x)*(q.x-A.x)+(q.y-A.y)*(q.y-A.y));
    });
    near.slice(0,2).forEach(function(B){express(A,B,(A.k<B.k?1:-1)*12);});
  });
  /* 四、铁路：普速虚线，高铁朱红实线 */
  (b.edges||[]).forEach(function(e){
    if(e.kind!=="rail"&&e.kind!=="hsr")return;
    var A=b.byId[e.a],B=b.byId[e.b];
    if(!A||!B||!A.cap||!B.cap||A.k===B.k||!once(e.kind,A.k,B.k))return;
    var d=mpTransCurve([A.x,A.y],[B.x,B.y],(A.k<B.k?1:-1)*(e.kind==="hsr"?28:20));
    var nm=(e.kind==="hsr"?"高速铁路":"普速铁路");
    if(e.kind==="hsr")out.push('<path class="mp-tr-case" d="'+d+'"/>');
    out.push('<path class="'+(e.kind==="hsr"?"mp-hsr":"mp-rail")+'" d="'+d+'"><title>'+esc(A.city+" — "+B.city+" · "+nm)+'</title></path>');
  });
  if(!out.length)return "";
  return '<g class="mp-transport" pointer-events="auto">'+out.join("")+'</g>';
}
/* 一个省的标注组：省标（星/圆点）落在省域中心上，省名与省会名在下方排开，
   民航小飞机贴在省标旁，你在这里另起一行，资源章压在最下面。
   整组随缩放反向缩放，屏幕上字号恒定。 */
/* 地图事件脉冲：只绑定真实「在查督办」台账（G.news.watch 中 inspected 且 status==="inspected"），无在查事项不渲染 */
function mpEvWatchCount(k){
  try{
    if(typeof G==="undefined"||!G||!G.news||!Array.isArray(G.news.watch))return 0;
    var p=regionByKey(k);if(!p||!p.n)return 0;
    var ws=G.news.watch,cnt=0;
    for(var i=0;i<ws.length;i++){
      var w=ws[i];if(!w||!w.inspected||w.status!=="inspected")continue;
      var regs=String(w.inspectRegion||"").split("、");
      if(regs.indexOf(p.n)>=0)cnt++;
    }
    return cnt;
  }catch(e){return 0;}
}
function mpEvPulseSvg(k){
  var n=mpEvWatchCount(k);if(!n)return "";
  return '<g class="mp-ev-mark" data-ev="'+n+'" pointer-events="none" transform="translate(-15,-9)"><circle class="mp-ev-ring" cx="0" cy="0" r="8"></circle><circle class="mp-ev-core" cx="0" cy="0" r="4.3"></circle><title>在查督办事项 '+n+' 项</title></g>';
}

/* ---------- 工程光柱（真实数据源：G.projects 在建项目 + G.hxFac.list 在施公共设施 st==='ing'） ----------
   无真实在建工程时返回空串，不画假光柱；挂在 .mp-lblg 内部左上角外空档 (-44,14)，位于文字与星标下层、pointer-events:none。 */
function mpBcnData(k){
  var out={proj:0,fac:0,progSum:0,spent:0,tip:""};
  try{
    var gg=(typeof G!=="undefined")?G:null;
    if(!gg)return out;
    if(typeof projGeoSite==="function"){
      var site=projGeoSite();
      if(site&&site.k===k){
        var lines=[],typeN=0;
        (gg.projects||[]).forEach(function(p){
          if(!p||p.done||p.stopped)return;
          out.proj++;
          var pr=Number(p.progress)||0;if(pr<0)pr=0;if(pr>100)pr=100;
          out.progSum+=pr;out.spent+=Number(p.spent)||0;
          if(lines.length<5){var stN=(typeof PROJ_STAGES!=="undefined"&&PROJ_STAGES[mpProjStage(p)])?PROJ_STAGES[mpProjStage(p)]:"在建";lines.push("· "+(p.name||"项目")+" · "+stN+" · 进度 "+Math.round(pr)+"%");}
        });
      }
    }
    var fl=(gg.hxFac&&gg.hxFac.list)||[];
    var tmap={school:"学校",hosp:"医院",hospital:"医院",road:"道路",bridge:"桥梁",park:"公园",grid:"电网",water:"水利",clinic:"卫生院",station:"车站"};
    var tseen={};
    fl.forEach(function(f){
      if(!f||f.st!=="ing"||!f.u||f.u.k!==k)return;
      out.fac++;
      var tn=tmap[f.t]||"公共设施";
      tseen[tn]=(tseen[tn]||0)+1;
    });
    if(out.proj||out.fac){
      var tip=[((regionByKey(k)||{}).n)||k+" 在建工程光柱"];
      if(out.proj)tip.push("你名下在建项目 "+out.proj+" 个（已投约 "+Math.round(out.spent)+" 万）");
      tip=tip.concat(lines);
      if(out.fac){
        var tparts=[];for(var tk in tseen)tparts.push(tk+" "+tseen[tk]);
        tip.push("在施公共设施 "+out.fac+" 处（"+tparts.slice(0,3).join("、")+"）");
      }
      out.tip=tip.join("\n");
    }
  }catch(e){}
  return out;
}
function mpBcnSvg(k){
  var d=mpBcnData(k),tot=d.proj+d.fac;
  if(tot<=0)return "";
  var avg=d.proj>0?(d.progSum/d.proj):50;
  var bh=Math.round(Math.min(44,18+Math.min(12,tot)*1.6+avg*0.12));
  var op=(0.8+Math.min(0.2,(d.spent||0)/5000000)).toFixed(2);
  var tip=d.tip||"在建工程";
  return '<g class="mp-bcn-mark" data-k="'+esc(k)+'" data-proj="'+d.proj+'" data-fac="'+d.fac+'" transform="translate(-44,14)" pointer-events="none" style="--bh:-'+bh+'px;opacity:'+op+'">'
    +'<title>'+esc(tip)+'</title>'
    +'<ellipse class="mp-bcn-glow" cx="0" cy="0" rx="9.5" ry="3.6" fill="url(#mpBcnGlow)"/>'
    +'<path class="mp-bcn-col" d="M-3.4,0 L-1.1,-'+bh+' L1.1,-'+bh+' L3.4,0 Z" fill="url(#mpBcnBeam)"/>'
    +'<line class="mp-bcn-line" x1="0" y1="0" x2="0" y2="-'+(bh-3)+'"/>'
    +'<circle class="mp-bcn-tip" cx="0" cy="-'+bh+'" r="2"/>'
    +'<circle class="mp-bcn-m m1" cx="0" cy="0" r="1.5"/><circle class="mp-bcn-m m2" cx="0" cy="0" r="1.2"/>'
    +'</g>';
}

function mpLabelSvg(p,here,pick,fn,lbl,inv,off){
  var sh=GEO_SHAPES[p.k];if(!sh)return "";
  var c=sh.c,bd=regionBand(p.k),isPick=(p.k===pick),isHere=(p.k===here),ink=bd.ink;
  var ox=(off&&off.dx)||0,oy=(off&&off.dy)||0;
  var g=['<g class="mp-lblg" data-k="'+p.k+'" data-mx="'+c[0]+'" data-my="'+c[1]+'" data-ox="'+ox+'" data-oy="'+oy+'" transform="translate('+(c[0]+ox*inv).toFixed(2)+','+(c[1]+oy*inv).toFixed(2)+') scale('+inv+')">'];
  if(ox||oy)g.push('<line class="mp-lead" x1="'+(-ox)+'" y1="'+(-oy)+'" x2="0" y2="0"/>');
  g.push(mpBcnSvg(p.k));
  g.push(mpEvPulseSvg(p.k));
  if(p.kind==="capital"){
    g.push('<circle class="mp-star-bg" cx="0" cy="0" r="7.2" pointer-events="none"/>');
    g.push('<path class="mp-star" d="'+mpStar(0,0,5.4)+'" pointer-events="none"/>');
  }else{
    g.push('<circle class="mp-capdot" cx="0" cy="0" r="3.4" pointer-events="none"/>');
    g.push('<circle class="mp-capdot-in" cx="0" cy="0" r="1.3" pointer-events="none"/>');
  }
  /* 省会机场：小飞机符号 */
  g.push('<path class="mp-airport-p" d="'+MP_PLANE+'" transform="translate(10.5,-5) rotate(38) scale(.66)" pointer-events="none"><title>'+esc(p.cap)+'机场</title></path>');
  if(isPick){
    var w=p.n.length*15+24;
    g.push('<rect class="mp-plate" x="'+(-w/2).toFixed(1)+'" y="6" width="'+w+'" height="23" rx="5" pointer-events="none"/>');
    g.push('<text class="mp-name pick" x="0" y="23.5" text-anchor="middle">'+esc(p.n)+'</text>');
  }else{
    g.push('<text class="mp-name" x="0" y="20" text-anchor="middle" fill="'+ink+'" stroke="'+bd.c+'">'+esc(p.n)+'</text>');
  }
  g.push('<text class="mp-cap" x="0" y="33" text-anchor="middle" fill="'+ink+'" stroke="'+bd.c+'">'+esc(p.kind==="capital"?"中枢":p.cap)+'</text>');
  if(isHere){
    g.push('<circle class="mp-here-dot" cx="0" cy="-12" r="3.6" pointer-events="none"/>');
    g.push('<text class="mp-here-lbl" x="0" y="-20" text-anchor="middle">'+esc(lbl)+'</text>');
  }
  g.push(resBadgesSvg(p,fn));
  g.push(projBadgeSvg(p.k));
  g.push('</g>');
  return g.join("");
}
function mapSvgHtml(hereKey,pickKey,clickFn,hereLabel){
  var here=hereKey||playerRegionKey();
  var pick=pickKey||"";
  var fn=clickFn||"mapPick";
  var lbl=hereLabel||"你在这里";
  var compact=(fn==="pickHome");
  MP_ENTRY=compact;
  if(compact)_mpLayer="econ";
  var G=mpGeom(),W=G.W||960,H=G.H||1034;
  /* 从省/市退回全国时，先把镜头架在原来的视觉尺度上，再缓缓收回到全国总览：
     进出两级之间比例不断档，看起来像同一张图在缩放。入局选省那张全国图也走同一套。 */
  var hyd=false;
  if(typeof window!=="undefined"&&window.__hxMapDive){
    var dv=window.__hxMapDive;
    if(dv&&dv.s>0&&Date.now()-dv.t<2600){
      hyd=true;
      var hz=clamp(dv.s/MP_FIT,1,3.4);MP_VIEW.z=hz;
      var hsh=dv.k&&GEO_SHAPES&&GEO_SHAPES[dv.k];
      var hs=MP_FIT*hz;
      if(hsh&&hsh.c){MP_VIEW.px=clamp((MP_VW/2-hsh.c[0])*hs,-1600,1600);MP_VIEW.py=clamp((MP_VH/2-hsh.c[1])*hs,-1200,1200);}
      else{MP_VIEW.px=0;MP_VIEW.py=0;}
    }
    try{window.__hxMapDive=null;}catch(e){}
  }
  if(compact&&!hyd){mpStopAnim();MP_TGT=null;MP_VIEW.z=1;MP_VIEW.px=0;MP_VIEW.py=0;_mpHoverK=null;}
  var s=mpViewS();
  var tx=MP_VW/2+MP_VIEW.px-W/2*s;
  var ty=MP_VH/2+MP_VIEW.py-H/2*s;
  var inv=(1/s).toFixed(4);
  var overview=MP_VIEW.z<1.6;
  var lay=overview?mpOverviewLayout(pick,here,false):null;
  var g=[];
  g.push(mpDefsSvg());
  g.push('<rect class="mp-sea-bg" x="0" y="0" width="'+MP_VW+'" height="'+MP_VH+'"/>');
  /* 外部交付底图（assets/world/world-bg.jpg）：探到就垫在海洋底色之上、经纬网与陆地之下；
     未交付时保持程序化海面，不影响任何图层与交互 */
  var EX=(typeof window!=="undefined"&&window.HX&&window.HX.extArt)||null;
  if(EX){
    if(!EX.has("world","bg"))EX.probe("world","bg",function(ok){ if(ok)EX.rerenderIf(function(){ return window.G&&window.G.screen==="map"; }); });
    var wbg=EX.has("world","bg")?EX.url("world","bg"):"";
    if(wbg)g.push('<image class="mp-world-bg" href="'+esc(wbg)+'" x="0" y="0" width="'+MP_VW+'" height="'+MP_VH+'" preserveAspectRatio="xMidYMid slice"/>');
  }
  g.push('<path class="mp-grat" d="'+mpGraticule()+'"/>');
  g.push('<g id="mp-view" transform="translate('+tx.toFixed(2)+','+ty.toFixed(2)+') scale('+s.toFixed(4)+')">');
  g.push('<path class="mp-shelf" d="'+GEO_LAND_PATH+'" stroke-width="64"/>');
  g.push('<path class="mp-halo" d="'+GEO_LAND_PATH+'" stroke-width="20"/>');
  g.push('<path class="mp-halo in" d="'+GEO_LAND_PATH+'" stroke-width="7"/>');
  g.push('<path class="mp-land" d="'+GEO_LAND_PATH+'"/>');
  g.push('<g clip-path="url(#mp-land-clip)">');
  g.push('<image class="mp-hill" href="'+G.hill.png+'" x="0" y="0" width="'+W+'" height="'+H+'" preserveAspectRatio="none"/>');
  MAP_REGIONS.forEach(function(p){
    var sh=GEO_SHAPES[p.k];if(!sh)return;
    g.push('<path class="mp-reg" data-k="'+p.k+'" d="'+sh.d+'" fill="'+mpLayerFill(p.k,_mpLayer)+'" onclick="'+fn+'(&#39;'+p.k+'&#39;)"><title>'+esc(mpLayerTitle(p.k,_mpLayer))+'</title></path>');
  });
  /* 设色层之上再压一层晕渲（multiply）：省色变淡彩，山川起伏透出来 */
  g.push('<image class="mp-shade" href="'+G.hill.png+'" x="0" y="0" width="'+W+'" height="'+H+'" preserveAspectRatio="none"/>');
  g.push('<image class="mp-relief-sl" href="assets/map/relief_softlight.jpg" x="0" y="0" width="'+W+'" height="'+H+'" preserveAspectRatio="none"/>');
  MAP_REGIONS.forEach(function(p){
    var sh=GEO_SHAPES[p.k];if(!sh)return;
    g.push('<path class="mp-bord" d="'+sh.d+'"/>');
  });
  (G.lakes||[]).forEach(function(l){
    g.push('<path class="mp-lake" d="'+mpPathOf(l.pts)+'"><title>'+esc(l.n||"湖泊")+'</title></path>');
  });
  (G.rivers||[]).forEach(function(r){
    g.push('<path class="mp-river" style="stroke-width:'+(r.w*2.3).toFixed(2)+'" d="M'+r.pts.map(function(q){return q[0]+","+q[1];}).join("L")+'"/>');
  });
  g.push('</g>');
  g.push('<g id="mp-band-veil" clip-path="url(#mp-land-clip)" pointer-events="none">'+mpBandVeilInner()+'</g>');
  g.push(mpTransportSvg());
  var ps=GEO_SHAPES[pick];
  if(ps)g.push('<path class="mp-pick-line" d="'+ps.d+'" clip-path="url(#mp-land-clip)" pointer-events="none"/>');
  g.push(mapFlowSvg(here));
  MAP_REGIONS.forEach(function(p){g.push(mpLabelSvg(p,here,pick,fn,lbl,inv,lay?lay[p.k]:null));});
  g.push('</g>');
  g.push(mpSealSvg());
  g.push(mpFurnSvg(s));
  g.push('<path class="mp-vignette" d="M0,0H680V480H0Z"/>');
  g.push('<rect class="mp-frame" x="4" y="4" width="672" height="472" rx="8"/>');
  var aria=(typeof GEO_COUNTRY!=="undefined"?GEO_COUNTRY:"东澜共和国")+"地图：海岸线与地形为真实自然地理数据，省界、地名与区划为虚构模拟";
  if(hyd)setTimeout(function(){mpAnimTo(1,0,0,460);},50);
  if(compact)setTimeout(function(){
    var svg=document.getElementById("mp-map-svg");
    if(svg&&svg.getAttribute("data-mode")==="pick")mpApplyView();
  },0);
  var attrs=' id="mp-map-svg" class="map-svg'+(MP_VIEW.z>=1.6?' mp-detail':'')+(MP_VIEW.z>=2.35?' mp-deep':'')+'" data-here="'+esc(here)+'" data-pick="'+esc(pick)+'" data-layer="'+_mpLayer+'" data-mode="'+(compact?'pick':'map')+'" viewBox="0 0 680 480" preserveAspectRatio="xMidYMid meet" role="img" aria-label="'+aria+'"'
    +' onpointerdown="mpDown(event)" onpointermove="mpMove(event);mpHover(event)" onpointerup="mpUp(event)" onpointercancel="mpUp(event)" onpointerleave="mpHoverOut()" ondblclick="mpDblZoom(event)"';
  return '<div class="map-wrap"><svg'+attrs+'>'+g.join("")+'</svg>'+mpHudBox()+(compact?mpEntryBarHtml():mpBarHtml())+'</div>';
}
document.addEventListener("wheel",mpWheel,{passive:false});
document.addEventListener("click",function(ev){
  if(Date.now()-_mpNoClick<240&&ev.target&&ev.target.closest&&ev.target.closest(".map-svg")){
    ev.stopPropagation();ev.preventDefault();
  }
},true);
/* 每一次换层（点省/点市/面包屑/退回上一级）都记下当时的视觉尺度，
   下一层按这个尺度起镜，再收进本层视野。 */
function hxWrapMapNavigation(){
  var dsc=function(){try{return (window.HX&&HX.drill&&HX.drill.viewScale)?HX.drill.viewScale():0;}catch(e){return 0;}};
  function wrap(n,scale){
    var f=window[n];
    if(typeof f!=="function"||f._hxNav)return;
    var w=function(){
      try{if(!window.__hxMapDive){var s=scale();if(s>0)window.__hxMapDive={s:s,t:Date.now()};}}catch(e){}
      return f.apply(this,arguments);
    };
    w._hxNav=1;window[n]=w;
  }
  wrap("mapPick",function(){return mpViewS();});
  ["mapGo","mapEnterCity","mapEnterCounty","mapEnterTown","mapEnterVillage"].forEach(function(n){wrap(n,dsc);});
}
setTimeout(hxWrapMapNavigation,0);

/* 分档图例：色块 + 档位，入局页和全国地图共用 */
function mapBandLegend(){
  return GEO_BANDS.slice().reverse().map(function(b){
    return '<span><i style="background:'+b.c+'"></i>'+esc(b.n)+'</span>';
  }).join("");
}

/* ---------- 走到哪一层：视图状态 ----------
   d=0 整幅全国 · d=1 省内看地市 · d=2 市内看县区 · d=3 县内看乡镇（街道）。
   只存"看到了哪一格"，不存任何事实，读老档没有它就从全国那层重新点开。 */
function mapSelGet(){
  if(!G.mapSel||!G.mapSel.k||!regionByKey(G.mapSel.k))
    G.mapSel={k:playerRegionKey(),d:0,city:null,county:null,town:null,village:null};
  var s=G.mapSel;
  if(typeof s.d!=="number")s.d=0;
  if(s.village===undefined)s.village=null;
  return s;
}
function mapPick(k){
  if(!G)return;
  G.mapSel={k:k,d:1,city:null,county:null,town:null,village:null};
  save();render();
}
function mapGo(d){
  var s=mapSelGet();
  s.d=clamp(d,0,4);s.town=null;s.village=null;
  if(s.d<2)s.county=null;
  if(s.d<1)s.city=null;
  if(s.d===0){G.mapSel=null;save();render();return;}
  save();render();
}
function mapUp(){
  var s=mapSelGet();
  if(s.village){mapEnterTown(s.town);return;}
  mapGo(s.town?2:s.d-1);
}
function mapEnterCity(n){var s=mapSelGet();s.city=n;s.county=null;s.town=null;s.village=null;s.d=2;save();render();}
function mapEnterCounty(n){var s=mapSelGet();s.county=n;s.town=null;s.village=null;s.d=3;save();render();}
function mapEnterTown(n){var s=mapSelGet();s.town=n;s.village=null;s.d=3;save();render();}
function mapGoVillage(){var s=mapSelGet();if(!s.town)return;s.d=4;s.village=null;save();render();}
function mapEnterVillage(n){var s=mapSelGet();if(!s.town)return;s.d=4;s.village=n||null;save();render();}
function regionName(k){var p=regionByKey(k);return p?p.n:"";}
/* 摊派图要的那一层：当前这一格的孩子；乡级再往下一级是本乡镇的村（社区）。 */
function mapLayer(s){
  if(s.d>=4)return {items:mapAnnotate(liveVillagesOf(s.k,s.city,s.county,s.town),4),
    fn:"mapEnterVillage",cur:s.village||"",title:s.town+" · 村（社区）",up:"mapEnterTown"};
  if(s.d>=3)return {items:mapAnnotate(liveTownsOf(s.k,s.city,s.county),3),
    fn:"mapEnterTown",cur:s.town||"",title:s.county+" · 乡镇（街道）",up:"mapEnterCounty"};
  if(s.d===2)return {items:mapAnnotate(liveCountiesOf(s.k,s.city),2),
    fn:"mapEnterCounty",cur:"",title:s.city+" · 县（区）",up:"mapEnterCity"};
  if(s.d===1)return {items:mapAnnotate(liveCitiesOf(s.k),1),
    fn:"mapEnterCity",cur:"",title:regionName(s.k)+" · 地市",up:"mapPick"};
  return null;
}
function liveVillagesOf(k,cityName,countyName,townName){
  return (window.HX&&HX.village&&HX.village.itemsFor)?HX.village.itemsFor(k,cityName,countyName,townName):[];
}
/* 省会、乡级建制：名录只有名字与数字，图上的标记要当场补。 */
function mapAnnotate(list,d){
  list.forEach(function(e){
    e.tag="";
    if(d===1&&isProvincialCapital(e.n))e.tag="省会";
    if(d===3){if(!e.form)e.form=townFormOf(e.n);if(e.seat&&!e.tag)e.tag="城关";}
    if(d===4){if(!e.tag)e.tag=e.seat?"驻地":(e.tier||"");}
  });
  return list;
}
/* 档号翻到眼前这一页：省卷按省的次序、市卷按这省的地市次序、县卷按这市的县区次序。
   层级用一个字（国/省/市/县），落在图签上——你看到的是哪一页，号就对得上哪一页。 */
function mapFileIdx(s){
  function pos(list,v){
    for(var i=0;i<list.length;i++){
      var e=list[i];
      if(e===v||(e&&(e.n===v||e.k===v)))return i+1;
    }
    return 1;
  }
  if(!s.d)return {w:GEO_COUNTRY,lv:"国",i:1};
  if(s.d===1)return {w:regionName(s.k),lv:"省",i:pos(MAP_REGIONS,s.k)};
  if(s.d===2)return {w:s.city,lv:"市",i:pos(liveCitiesOf(s.k),s.city)};
  if(s.d>=4&&s.town)return {w:s.town,lv:"乡",i:pos(liveTownsOf(s.k,s.city,s.county),s.town)};
  return {w:s.county,lv:"县",i:pos(liveCountiesOf(s.k,s.city),s.county)};
}
function mapCrumb(s){
  var items=['<button class="'+(s.d===0?"cur":"")+'" onclick="mapGo(0)">全国</button>'];
  if(s.d>=1)items.push('<button class="'+(s.d===1?"cur":"")+'" onclick="mapPick(\''+s.k+'\')">'+esc(regionName(s.k))+'</button>');
  if(s.d>=2)items.push('<button class="'+(s.d===2&&!s.town?"cur":"")+'" onclick="mapEnterCity(\''+esc(s.city)+'\')">'+esc(s.city)+'</button>');
  if(s.d>=3)items.push('<button class="'+(s.d===3&&!s.town?"cur":"")+'" onclick="mapEnterCounty(\''+esc(s.county)+'\')">'+esc(s.county)+'</button>');
  if(s.town)items.push('<button class="'+((s.d>=3&&!s.village)?"cur":"")+'" onclick="mapEnterTown(\''+esc(s.town)+'\')">'+esc(s.town)+'</button>');
  if(s.village)items.push('<button class="cur" onclick="mapEnterVillage(\''+esc(s.village)+'\')">'+esc(s.village)+'</button>');
  return '<div class="pd-crumb"><span class="pd-cv">'+items.join('<i>›</i>')+'</span>'
    +'<button class="btn ghost mp-up" onclick="mapUp()">退回上一级</button></div>';
}
function mpCell(k,v){
  return '<div class="cell"><div class="k">'+esc(k)+'</div><div class="v">'+v+'</div></div>';
}
function pcTxt(e){return e.pop>0?((e.gdp/e.pop).toFixed(1)+"万"):"—";}
/* 榜上那一行能给的信息：综合分、位次、主官。不在榜上的地方只有公报数字。 */
function entryRows(entry){
  if(!entry)return "";
  var out="";
  if(typeof entry.total==="number"&&entry.total>0)
    out+=mpCell("综合分",esc(String(entry.total))+' <small>第 '+(entry.rank||"—")+'</small>');
  var ch=entry.chiefId?findNpc(entry.chiefId):null;
  if(ch)out+=mpCell("主官",esc(ch.name)+' <small>'+esc(ch.trait||"")+'</small>');
  return out;
}
function herePill(entry,s){
  if(!entry||!entry.self)return "";
  if(entry.isNation)return '<span class="pill">你分管</span>';
  if(entry.tier===boardKey())
    return '<span class="pill b">'+(leadsLocalBoard()?"你主政":"你在这里")+'</span>';
  return '<span class="pill">你的属地</span>';
}
/* 你现在站的这一格：说明 + 数字 + 往里走的入口 */
function mapNodeHtml(s){
  var bk=boardKey(),kv="",title="",pill="",note="",vbtn="";
  if(s.d===0||!s.k)return "";
  if(!s.city){
    var p=regionByKey(s.k),pe=jurisRowOf("prov",p.n);
    var rel=(s.k===G.home?"你的家乡省份":(p.kind==="capital"?"首都特区":"其他省份"));
    pill='<span class="pill">'+esc(rel)+'</span>'+(pe&&pe.self?' <span class="pill b">你主政的省</span>':"");
    title=esc(p.n);
    kv=mpCell("GDP",esc(fmtGdp(regionGdp(s.k))))
      +mpCell("全国名次",esc("第 "+provGdpRank(s.k)+" / "+MAP_REGIONS.length))
      +mpCell("常住人口",esc(fmtPop(regionPop(s.k))))
      +mpCell("人均 GDP",esc(regionPop(s.k)>0?((regionGdp(s.k)/regionPop(s.k)).toFixed(1)+"万"):"—"))
      +mpCell("主要资源",'<span style="font-size:12.5px">'+esc(resTextOf(s.k))+'</span>')
      +entryRows(pe);
    note=esc(p.tone)+'。省会 <b>'+esc(p.cap)+'</b>。'
      +(resGrowthOf(s.k)>0?('资源禀赋每年给全省 GDP 添 <b>'+resGrowthPct(s.k)+'</b> 自然增速。'):'');
  }else if(!s.county){
    var cs=mapAnnotate(liveCitiesOf(s.k),1),ci=null;
    cs.forEach(function(e){if(e.n===s.city)ci=e;});
    if(!ci)return "";
    title=esc(ci.n);
    pill=(isProvincialCapital(ci.n)?'<span class="pill">省会</span> ':'')
      +(ci.entry&&ci.entry.self?'<span class="pill b">你在这里</span>':'');
    kv=mpCell("GDP",esc(fmtGdp(ci.gdp)))
      +mpCell("全省位次",esc("第 "+siblingRank(cs,ci.n)+" / "+cs.length))
      +mpCell("常住人口",esc(fmtPop(ci.pop)))
      +mpCell("人均 GDP",esc(pcTxt(ci)))
      +entryRows(ci.entry);
    note="往下点，看本市下辖的县区。";
  }else if(!s.town){
    var ct=mapAnnotate(liveCountiesOf(s.k,s.city),2),cn=null;
    ct.forEach(function(e){if(e.n===s.county)cn=e;});
    if(!cn)return "";
    title=esc(cn.n);
    pill=(cn.entry&&cn.entry.self)?'<span class="pill b">你在这里</span>':'';
    kv=mpCell("GDP",esc(fmtGdp(cn.gdp)))
      +mpCell("全市位次",esc("第 "+siblingRank(ct,cn.n)+" / "+ct.length))
      +mpCell("常住人口",esc(fmtPop(cn.pop)))
      +mpCell("人均 GDP",esc(pcTxt(cn)))
      +entryRows(cn.entry);
    note="往下点，看本县的乡镇（街道）。";
  }else if(s.d>=4){
    var V=(window.HX&&HX.village)?HX.village:null;
    var vr=V?V.forTown(s.k,s.city,s.county,s.town):null;
    if(!vr||!vr.list||!vr.list.length)return "";
    var vsel=(s.village&&V.find)?V.find(s.k,s.city,s.county,s.town,s.village):null;
    if(vsel){
      title=esc(vsel.n);
      pill='<span class="pill">'+(vsel.form==="社区"?"社区":"村")+'</span>'
        +(vsel.seat?' <span class="pill y">驻地所在</span>':'')
        +' <span class="pill '+(vsel.tk==="示范"?"g":(vsel.tk==="薄弱"?"b":""))+'">'+esc(vsel.tier)+'</span>';
      kv=mpCell("常住人口",esc(vsel.pop+" 人"))
        +mpCell("户数",esc(vsel.hu+" 户"))
        +mpCell("劳动力",esc(vsel.labor+" 人"))
        +mpCell("外出务工",esc(vsel.out+" 人"))
        +mpCell("耕地",esc(vsel.land+" 亩"))
        +mpCell("集体经济",esc(vsel.inc+" 万元"))
        +mpCell("人均产值",esc(vsel.pc.toFixed(1)+" 万"))
        +mpCell("发展指数",esc(vsel.score+" 分"))
        +mpCell("特色产业",'<span style="font-size:12.5px">'+esc(vsel.ind)+'</span>')
        +mpCell(vsel.form==="社区"?"网格数":"村民小组",esc(vsel.groups+" 个"))
        +mpCell("通村道路",esc(vsel.roads.km+" 公里 · 硬化 "+vsel.roads.hard+"%"))
        +mpCell("党员 / 两委",esc(vsel.party+" 人 / "+vsel.team+" 人"));
      note=(vsel.seat?("这里是 "+esc(s.town)+" 政府驻地所在的"+(vsel.form==="社区"?"社区":"村")+"。"):"")
        +(vsel.tk==="示范"?"发展在全镇靠前":(vsel.tk==="薄弱"?"发展在全镇靠后，是重点帮扶对象":"发展在全镇居中游"))
        +"，主导产业是"+esc(vsel.ind)+"，集体经济年收入 "+vsel.inc+" 万元。";
      var vfh='<div class="sec-t" style="margin-top:12px">公共设施 · '+vsel.facs.length+' 处</div><div class="vil-facs">'
        +vsel.facs.map(function(f){return '<span class="vil-fac"><i>'+esc(f.sym)+'</i>'+esc(f.n)+'</span>';}).join("")+'</div>';
      var vph='<div class="sec-t" style="margin-top:12px">建设项目 · '+vsel.projs.length+' 个</div>'
        +vsel.projs.map(function(p){
          var yrTxt=p.yr<0?"去年：":(p.yr===0?"今年：":"明年：");
          var cls=p.st==="已完工"?"g":(p.st==="在建"?"y":"");
          return '<div class="vil-proj"><span class="pill '+cls+'">'+esc(p.st)+'</span><b>'+esc(p.n)+'</b><em>'+yrTxt+esc(p.note)+'</em></div>';
        }).join("");
      vbtn='<div class="vil-enter"><button class="btn ghost" onclick="mapGoVillage()">‹ 返回 '+esc(s.town)+' 全部村（社区）</button></div>';
      return '<div class="mp-info"><div class="sec-t">'+title+' '+pill+'</div>'
        +'<div class="scene-text" style="font-size:13px">'+note+'</div>'
        +'<div class="mp-kv">'+kv+'</div>'+vfh+vph+vbtn+'</div>';
    }
    title=esc(s.town)+' · 村（社区）';
    pill='<span class="pill">'+esc(vr.form==="街道"?"街道下辖社区":(vr.form==="乡"?"乡下辖村":"镇下辖村"))+'</span>';
    kv=mpCell("村（社区）",esc("共 "+vr.n+" 个"))
      +mpCell("驻地",esc(vr.seat))
      +mpCell("常住人口",esc(vr.pop+" 人"))
      +mpCell("户数",esc(vr.hu+" 户"))
      +mpCell("耕地合计",esc(vr.land+" 亩"))
      +mpCell("集体经济",esc("合计 "+vr.inc+" 万元"))
      +mpCell("发展档次","示范 "+vr.demo+" · 达标 "+vr.ok+" · 薄弱 "+vr.weak);
    note="全 "+vr.n+" 个"+(vr.form==="街道"?"社区":"村（社区）")+"，"+esc(s.town)+"政府驻地落在 "+esc(vr.seat)+"。点图上一格或右边榜单，看单个村（社区）的账。";
    vbtn='<div class="vil-enter"><button class="btn ghost" onclick="mapEnterVillage(\''+esc(vr.seat)+'\')">先看驻地 '+esc(vr.seat)+' ›</button></div>';
    return '<div class="mp-info"><div class="sec-t">'+title+' '+pill+'</div>'
      +'<div class="scene-text" style="font-size:13px">'+note+'</div>'
      +'<div class="mp-kv">'+kv+'</div>'+vbtn+'</div>';
  }else{
    var ts=mapAnnotate(liveTownsOf(s.k,s.city,s.county),3),tn=null;
    ts.forEach(function(e){if(e.n===s.town)tn=e;});
    if(!tn)return "";
    title=esc(tn.n);
    pill='<span class="pill">'+esc(tn.form||"镇")+'</span>'
      +(tn.seat?' <span class="pill y">城关所在</span>':'')
      +(tn.entry&&tn.entry.self?'<span class="pill b">你在这里</span>':'');
    kv=mpCell("GDP",esc(fmtGdp(tn.gdp)))
      +mpCell("全县位次",esc("第 "+siblingRank(ts,tn.n)+" / "+ts.length))
      +mpCell("常住人口",esc(fmtPop(tn.pop)))
      +mpCell("人均 GDP",esc(pcTxt(tn)))
      +entryRows(tn.entry);
    var vn=liveVillagesOf(s.k,s.city,s.county,s.town).length;
    note=(vn?"乡级是最后一级政府。再往下是本镇（街道）的村（社区），共 "+vn+" 个 —— 村（社区）是群众自治组织，不是一级政府。":"乡级是最小的一格。");
    if(vn)vbtn='<div class="vil-enter"><button class="btn ghost" onclick="mapGoVillage()">进村看看 · '+vn+' 个村（社区） ›</button></div>';
  }
  var mine=(s.town&&s.town!==""&&s.town===WORLD.town&&bk==="town")
        ||(!s.town&&s.county&&s.county===WORLD.county&&bk==="county")
        ||(!s.county&&s.city&&s.city===WORLD.city&&bk==="city")
        ||(!s.city&&regionName(s.k)===WORLD.province&&bk==="prov"&&!isNational());
  var dims=(mine&&s.town&&bk==="town")?snapLocalDims():null;
  var bar=dims?('<div class="sec-t" style="margin-top:12px">你这一级的考核态势</div>'
    +RANK_DIM.map(function(d){
      var v=dims[d.k];if(v===undefined)v=50;
      var eff=d.neg?100-v:v,cls=eff>=60?"g":(eff>=42?"m":"b");
      return '<div class="ps-row"><span class="ps-k">'+esc(d.n)+'</span>'
        +'<div class="ps-bar"><i class="'+cls+'" style="width:'+Math.round(eff)+'%"></i></div>'
        +'<span class="ps-v">'+Math.round(v)+'</span></div>';
    }).join("")):"";
  return '<div class="mp-info"><div class="sec-t">'+title+' '+pill+'</div>'
    +'<div class="scene-text" style="font-size:13px">'+note+'</div>'
    +'<div class="mp-kv">'+kv+'</div>'+bar+vbtn+facPanelHtml(s)+'</div>';
}
/* ============================================================
   HX.zoneNeed —— 分区级环境与居民需求（31.4-9，0.93.22「宜居」）
   ------------------------------------------------------------
   空间承载与需求：接着 hxCityPlan 的六类用地逐格算——邻近工业格（曼哈顿距离 ≤3 格衰减）
   拉低环境健康，水农格抬环境，公服格与本级设施（含等级倍率）抬公共服务，建成密度压居住、
   商工岗位抬居住，全省道路拥堵指数与已通车通道进通勤。六个片区各出四项需求分（5~98）
   与加权满意度，并点出每个片区的最短板。
   治理闭环：「退工还绿」（把建成工业格复为生态农地，当年每辖区最多 2 格，本级财政列支，
   工业短期阵痛）与「疏堵微循环」（5 个月工期，完工抬本片区通勤、其余片区小幅沾光）。
   月度反馈以「到任基准」为准：首次月结记下这一格的片区得分与本级维度，此后片区比基准好，
   本级生态环境、民生福祉才慢慢往上走、信访往下落；比基准差就反过来；没有变化就不推。
   年末经 localBookWriteback 折进省账本；HX.hh 让家庭样本按阶层住进片区，
   片区满意度并入家庭满意度与省级迁移吸引力。
   ============================================================ */
(function (root) {
  var HX = root.HX = root.HX || {};
  var Z_ORDER = ["居", "商", "工", "公", "农", "水"];
  var Z_W = {
    "居": { air: 0.30, commute: 0.25, service: 0.30, house: 0.15 },
    "商": { air: 0.10, commute: 0.35, service: 0.20, house: 0.35 },
    "工": { air: 0.35, commute: 0.25, service: 0.20, house: 0.20 },
    "公": { air: 0.15, commute: 0.25, service: 0.50, house: 0.10 },
    "农": { air: 0.40, commute: 0.20, service: 0.25, house: 0.15 },
    "水": { air: 0.45, commute: 0.10, service: 0.25, house: 0.20 }
  };
  var GAP_N = { air: "环境健康", commute: "通勤通达", service: "公共服务", house: "居住就业" };
  var GREEN_COST = { town: 900, county: 2600, city: 4200, prov: 7000 };
  var ROAD_COST = { town: 700, county: 1800, city: 3200, prov: 5500 };
  var GREEN_PER_YEAR = 2;      /* 每辖区每年最多退工还绿格数 */
  var ROAD_MO = 5;             /* 微循环工期（月） */
  var ROAD_PARALLEL = 2;       /* 每辖区同时在建上限 */
  var WARN_EVERY_MO = 6;       /* 同一短板的民生诉求日志最短间隔（月） */
  var WARN_SAT = 40;           /* 最薄弱建成片区综合分低于此值出民生诉求 */
  var PUSH_RATE = 0.04;        /* 片区相对到任基准每差 1 分，本级维度每月向目标走 4% */
  var PUSH_MAX = 0.5;          /* 单月最多推多少 */
  var SAT_BASE = 60;           /* 省级迁移吸引力用的常态综合分（四级 220 个辖区采样的中位数附近） */

  function fin(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function escH(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function zName(z) { return typeof root.hxCityZoneName === "function" ? root.hxCityZoneName(z) : z; }
  function unitName(u) { return typeof root.hxFacUnitName === "function" ? root.hxFacUnitName(u) : (u && u.k) || ""; }
  function tierOf(G) {
    try { return (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "county"; } catch (e) { return "county"; }
  }
  function absY(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function ymOf(G) { return ((G && G.year) || 1) * 12 + ((G && G.month) || 1); }

  function znEnsure(G) {
    G = G || root.G;
    if (!G) return null;
    if (!G.hxZone || typeof G.hxZone !== "object" || Array.isArray(G.hxZone)) G.hxZone = { lastYm: 0, hist: {}, anchor: {} };
    var Z = G.hxZone;
    if (!Z.hist || typeof Z.hist !== "object") Z.hist = {};
    if (!Z.anchor || typeof Z.anchor !== "object") Z.anchor = {};
    if (typeof Z.lastYm !== "number") Z.lastYm = 0;
    if (typeof Z.warnYm !== "number") Z.warnYm = -99;
    return Z;
  }
  /* 你任职的这一格：县区/乡镇按属地；市级只看市域；省级看本省（没有属地就不可治理） */
  function znPlayerUnit(G) {
    G = G || root.G;
    if (!G) return null;
    var u = null;
    try { if (typeof root.hxFacMyUnit === "function") u = root.hxFacMyUnit(); } catch (e) { }
    if (u) return u;
    if (tierOf(G) !== "prov") return null;
    var k = "";
    try { if (typeof root.playerRegionKey === "function") k = root.playerRegionKey(); } catch (e1) { }
    if (!k) k = (root.WORLD && root.WORLD.home) || G.home || "";
    return k ? { k: k, city: null, county: null, town: null } : null;
  }
  function sameUnit(a, b) {
    if (typeof root.hxFacSame === "function") return !!root.hxFacSame(a, b);
    return !!a && !!b && a.k === b.k && (a.city || "") === (b.city || "") && (a.county || "") === (b.county || "") && (a.town || "") === (b.town || "");
  }
  function znMine(u) {
    var G = root.G; if (!G || !u) return false;
    return sameUnit(znPlayerUnit(G), u);
  }
  /* 本级账本那一行：与修路、设施同一本 queueSpend 账；中央岗位用全国行兜底 */
  function znSelfRow(G) {
    var t = tierOf(G), J = (G && G.juris) || {}, b = J[t], row = null;
    if (b && b.list) b.list.forEach(function (e) { if (!row && e && e.self) row = e; });
    var p = J.prov && J.prov.list;
    if (!row && p) p.forEach(function (e) { if (!row && e && !e.isNation && e.self) row = e; });
    if (!row && p) p.forEach(function (e) { if (!row && e && e.isNation) row = e; });
    return row;
  }
  function znSpend(G, cost) {
    var row = znSelfRow(G), beforeQ = 0;
    if (row) { if (!row.ledger) row.ledger = {}; beforeQ = row.ledger.queueSpend || 0; }
    try { if (HX.economy && HX.economy.addBudgetSpend) HX.economy.addBudgetSpend(G.juris, tierOf(G), cost); } catch (eS) { }
    if (row) {
      if (typeof row.ledger.queueSpend !== "number" || row.ledger.queueSpend < beforeQ + cost) row.ledger.queueSpend = beforeQ + cost;
      return row.ledger.queueSpend;
    }
    return null;
  }
  function fiscalWhy(G, cost) {
    var row = znSelfRow(G), led = row && row.ledger;
    if (led && led.revenue > 0) {
      var room = Math.floor(led.revenue * 0.35 - (led.queueSpend || 0));
      if (cost > room) return "本级年度追加支出上限为本级收入 35%，本年额度余 " + Math.max(0, Math.round(room)) + " 万元，不够这一项";
    } else if (G.local && G.local.finance !== undefined && G.local.finance < 25) {
      return "本级财力吃紧（财政低于 25），先恢复财政再治理";
    }
    return "";
  }
  function provRowOf(u) {
    var G = root.G, nm = "";
    try { nm = root.regionName(u.k); } catch (e) { }
    var list = (G.juris && G.juris.prov && G.juris.prov.list) || [], row = null;
    list.forEach(function (r) { if (!row && r && !r.isNation && r.name === nm) row = r; });
    return row;
  }
  function kernelSum(cells, c0, pred, weightFn, maxD) {
    var s = 0;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i]; if (!pred(c)) continue;
      var md = Math.abs(c.x - c0.x) + Math.abs(c.y - c0.y);
      if (md > maxD) continue;
      s += weightFn(c) / (1 + md);
    }
    return s;
  }
  function compute(u) {
    var G = root.G;
    if (!G || !u || !u.k || typeof root.hxCityPlan !== "function") return null;
    var plan = root.hxCityPlan(u);
    if (!plan || !plan.cells || !plan.cells.length) return null;
    var cells = plan.cells, loadN = plan.total ? plan.built / plan.total : 0.3;
    var prow = provRowOf(u), dims = (prow && prow.dims) || {}, loc = G.local || {};
    var provEnv = fin(dims.environment, fin(loc.environment, 50));
    var provLiv = fin(dims.livelihood, fin(loc.livelihood, 50));
    var provEcon = fin(dims.economy, fin(loc.economy, 50));
    var congIdx = 1;
    try {
      if (HX.transport && HX.transport.congestionOf) { var cg = HX.transport.congestionOf(G, u.k); if (cg) congIdx = fin(cg.index, 1); }
    } catch (eC) { }
    var lines = (G.transport && G.transport.lines) || [], linesTouch = 0;
    lines.forEach(function (l) { if (l && l.status === "built" && (l.a === u.k || l.b === u.k)) linesTouch++; });
    /* 本级设施：原有家底与玩家建成/升级后的等级倍率都算 */
    var fac = { med: 0, edu: 0, care: 0, cul: 0, mkt: 0, water: 0, svcWater: 0, road: 0, plant: 0 };
    try {
      var done = root.hxFacDoneAt ? root.hxFacDoneAt(u) : [];
      done.forEach(function (f) {
        if (!f) return;
        var m = f.own && root.hxFacLvMul ? root.hxFacLvMul(f.lv || 1) : 1;
        if (f.t === "clinic") fac.med += 9 * m;
        else if (f.t === "school") fac.edu += 9 * m;
        else if (f.t === "care") fac.care += 8 * m;
        else if (f.t === "culture") fac.cul += 6 * m;
        else if (f.t === "market") fac.mkt += 6 * m;
        else if (f.t === "water") { fac.water += 7 * m; fac.svcWater += 4 * m; }
        else if (f.t === "road") fac.road += 8 * m;
        else if (f.t === "plant") fac.plant += 1 * m;
      });
    } catch (eF) { }
    var C = root.hxCityEnsure ? root.hxCityEnsure() : (G.hxCity || {});
    var rfAll = (C.roadFix && C.roadFix[plan.key]) || null, rfTotal = 0;
    if (rfAll) Z_ORDER.forEach(function (z) { rfTotal += (rfAll[z] || 0); });
    var facCredit = fac.med * 0.55 + fac.edu * 0.5 + fac.care * 0.4 + fac.cul * 0.3 + fac.mkt * 0.35 + fac.svcWater * 0.25;

    /* 逐格算四项需求，再按片区汇总（建成格权重 1、未建格 0.35） */
    var zs = {}, i;
    Z_ORDER.forEach(function (z) { zs[z] = { z: z, wsum: 0, n: 0, builtN: 0, a: 0, c: 0, s: 0, h: 0, ind: 0, eco: 0, w: Z_W[z] }; });
    for (i = 0; i < cells.length; i++) {
      var cell = cells[i], acc = zs[cell.z]; if (!acc) continue;
      acc.n++; if (cell.built) acc.builtN++;
      var wc = cell.built ? 1 : 0.35; acc.wsum += wc;
      var indNear = kernelSum(cells, cell, function (q) { return q.z === "工"; }, function (q) { return q.built ? (q.den || 1) : 0.3; }, 3);
      var ecoNear = kernelSum(cells, cell, function (q) { return q.z === "水"; }, function () { return 1.2; }, 3)
        + kernelSum(cells, cell, function (q) { return q.z === "农"; }, function () { return 0.55; }, 3);
      var pubNear = kernelSum(cells, cell, function (q) { return q.z === "公" && q.built; }, function (q) { return q.den || 1; }, 3);
      var crowdNear = kernelSum(cells, cell, function (q) { return q.built && q.i !== cell.i; }, function (q) { return (q.den || 1) * (Math.abs(q.x - cell.x) + Math.abs(q.y - cell.y) <= 1 ? 1 : 0.5); }, 2);
      var jobNear = kernelSum(cells, cell, function (q) { return q.built && (q.z === "商" || q.z === "工"); }, function (q) { return q.den || 1; }, 3);
      var airC = cl(provEnv * 0.72 + 28 - indNear * 5.5 - fac.plant * 1.2 - Math.max(0, congIdx - 1) * 14 + ecoNear * 5.0 + fac.water * 0.45 / (0.8 + loadN) - (cell.z === "工" ? 6 : 0), 5, 98);
      var rfZ = rfAll ? (rfAll[cell.z] || 0) : 0, rfO = rfTotal - rfZ;
      var commuteC = cl(84 - (congIdx - 0.8) * 95 + fac.road * 0.5 / (0.8 + loadN) + rfZ * 3.5 + rfO * 0.8 + Math.min(8, linesTouch * 1.2) - (cell.z === "商" || cell.z === "工" ? 3 : 0), 5, 98);
      var serviceC = cl(provLiv * 0.55 + 22 + facCredit / (0.6 + loadN * 1.2) + pubNear * 3.2, 5, 98);
      var houseC = cl(provLiv * 0.45 + provEcon * 0.2 + 14 - crowdNear * 9 + jobNear * 2.4 + fac.mkt * 0.45 / (0.7 + loadN), 5, 98);
      acc.a += airC * wc; acc.c += commuteC * wc; acc.s += serviceC * wc; acc.h += houseC * wc;
      acc.ind += indNear * wc; acc.eco += ecoNear * wc;
    }
    var out = [], weightTotal = 0;
    Z_ORDER.forEach(function (z) {
      var a = zs[z], ws = a.wsum || 1, w = a.w;
      var air = r2(a.n ? a.a / ws : 50), commute = r2(a.n ? a.c / ws : 50), service = r2(a.n ? a.s / ws : 50), house = r2(a.n ? a.h / ws : 50);
      var sat = r2(air * w.air + commute * w.commute + service * w.service + house * w.house);
      var gapKey = "air", gapVal = air;
      if (commute < gapVal) { gapKey = "commute"; gapVal = commute; }
      if (service < gapVal) { gapKey = "service"; gapVal = service; }
      if (house < gapVal) { gapKey = "house"; gapVal = house; }
      /* 片区权重：有格子的片区才进总评；建成格占比越高权重越大 */
      var wg = a.n > 0 ? (0.05 + a.builtN / (plan.built || 1)) : 0;
      weightTotal += wg;
      out.push({ z: z, name: zName(z), n: a.n, builtN: a.builtN, active: a.n > 0, w: w, wgt: wg,
        air: air, commute: commute, service: service, house: house, sat: sat,
        gapKey: gapKey, gapName: GAP_N[gapKey], gapVal: r2(gapVal),
        indNear: r2(a.n ? a.ind / ws : 0), ecoNear: r2(a.n ? a.eco / ws : 0) });
    });
    var totalSat = 0, airAvg = 0, commuteAvg = 0, svcAvg = 0, houseAvg = 0;
    var minBuiltSat = 999, worstZone = null;
    out.forEach(function (z) {
      z.wgt = weightTotal ? z.wgt / weightTotal : 0;
      totalSat += z.sat * z.wgt; airAvg += z.air * z.wgt; commuteAvg += z.commute * z.wgt;
      svcAvg += z.service * z.wgt; houseAvg += z.house * z.wgt;
      if (z.builtN > 0 && z.sat < minBuiltSat) { minBuiltSat = z.sat; worstZone = z; }
    });
    if (!worstZone) { worstZone = out[0]; minBuiltSat = worstZone.sat; }
    totalSat = r2(totalSat); airAvg = r2(airAvg); commuteAvg = r2(commuteAvg); svcAvg = r2(svcAvg); houseAvg = r2(houseAvg);
    return { key: plan.key, name: unitName(u), u: { k: u.k, city: u.city || null, county: u.county || null, town: u.town || null },
      lvl: plan.lvl, totalCells: plan.total, builtCells: plan.built, loadN: r2(loadN),
      ctx: { provEnv: r2(provEnv), provLiv: r2(provLiv), provEcon: r2(provEcon), congIdx: r2(congIdx), linesTouch: linesTouch, plant: r2(fac.plant), fac: fac, roadFix: rfAll },
      zones: out, totalSat: totalSat, airAvg: airAvg, commuteAvg: commuteAvg, svcAvg: svcAvg, houseAvg: houseAvg,
      livMix: r2(svcAvg * 0.45 + houseAvg * 0.30 + commuteAvg * 0.25),
      minBuiltSat: minBuiltSat, worstZone: worstZone.z, worstGapName: worstZone.gapName };
  }
  function computeForProvName(name) {
    var p = null, rs = root.MAP_REGIONS || [];
    for (var i = 0; i < rs.length; i++) if (rs[i].n === name) { p = rs[i]; break; }
    return p ? compute({ k: p.k, city: null, county: null, town: null }) : null;
  }
  function znGreenCand(plan) {
    return plan.cells.filter(function (c) { return c.z === "工" && c.built; }).sort(function (a, b) { return (b.den - a.den) || (a.i - b.i); });
  }
  function greenLeft(G, plan) {
    var C = root.hxCityEnsure(), yk = plan.key + "|" + absY(G);
    return Math.max(0, GREEN_PER_YEAR - ((C.landY && C.landY[yk]) || 0));
  }
  function greenWhy(G, u, z) {
    if (!G || G.ended) return "当前不在任职状态";
    if (!znMine(u)) return "只能治理你任职辖区的片区";
    if (z !== "工") return "退工还绿只针对工业片区";
    var plan = root.hxCityPlan(u); if (!plan) return "片区数据不可用";
    if (!znGreenCand(plan).length) return "本片区没有已建成的工业地块可退";
    if (greenLeft(G, plan) <= 0) return "本辖区今年退工还绿已达 " + GREEN_PER_YEAR + " 格上限，明年再排";
    return fiscalWhy(G, GREEN_COST[tierOf(G)] || GREEN_COST.county);
  }
  function greenWith(G, u, z) {
    G = G || root.G;
    z = z || "工";
    var why = greenWhy(G, u, z);
    if (why) return { ok: false, err: why };
    var plan = root.hxCityPlan(u), C = root.hxCityEnsure();
    var cell = znGreenCand(plan)[0], cost = GREEN_COST[tierOf(G)] || GREEN_COST.county, yAbs = absY(G);
    if (!C.land[plan.key]) C.land[plan.key] = {};
    C.land[plan.key][cell.i] = "农";
    if (!C.landY) C.landY = {};
    var yk = plan.key + "|" + yAbs;
    C.landY[yk] = (C.landY[yk] || 0) + 1;
    if (!C.landLog) C.landLog = {};
    if (!C.landLog[plan.key]) C.landLog[plan.key] = [];
    C.landLog[plan.key].push({ i: cell.i, cost: cost, y: yAbs, from: "工", to: "农" });
    var qAfter = znSpend(G, cost);
    var fxGot = [];
    try {
      var rng = (typeof root.RNG === "function") ? new root.RNG((G.seed || 1) + ((typeof root.strHash === "function") ? root.strHash("green|" + plan.key + "|" + cell.i + "|" + yAbs) : cell.i)) : { range: function (lo) { return lo; } };
      if (typeof root.applyFx === "function") fxGot = root.applyFx({ economy: -0.5 }, rng) || [];
    } catch (eFx) { }
    try { if (typeof root.pushLog === "function") root.pushLog("退工还绿·" + unitName(u) + "：工业片区第 " + (cell.i + 1) + " 号格厂房用地复为生态农地（概算 " + cost + " 万元，本级财政列支），邻近片区的环境承载改善，工业产出短期让位。", "good"); } catch (eL) { }
    try { if (typeof root.hxAnnalsLine === "function") root.hxAnnalsLine("政事", unitName(u) + "退工还绿一处，工业片区第 " + (cell.i + 1) + " 号格复为生态农地，投入 " + cost + " 万元。"); } catch (eAn) { }
    return { ok: true, cell: cell.i, cost: cost, qAfter: qAfter, fx: fxGot, left: greenLeft(G, plan) };
  }
  function roadWhy(G, u, z) {
    if (!G || G.ended) return "当前不在任职状态";
    if (!znMine(u)) return "只能治理你任职辖区的片区";
    if (Z_ORDER.indexOf(z) < 0) return "未知片区";
    var plan = root.hxCityPlan(u);
    if (!plan || !plan.cells.some(function (c) { return c.z === z; })) return "本辖区没有这一片区";
    var C = root.hxCityEnsure(), works = Array.isArray(C.works) ? C.works : [];
    var mineIng = works.filter(function (w) { return w && w.st === "ing" && w.key === plan.key; });
    if (mineIng.some(function (w) { return w.zone === z; })) return zName(z) + "片区已有微循环工程在施工";
    if (mineIng.length >= ROAD_PARALLEL) return "本辖区同时在建微循环最多 " + ROAD_PARALLEL + " 处，先把在建的干完";
    return fiscalWhy(G, ROAD_COST[tierOf(G)] || ROAD_COST.county);
  }
  function roadWith(G, u, z) {
    G = G || root.G;
    var why = roadWhy(G, u, z);
    if (why) return { ok: false, err: why };
    var C = root.hxCityEnsure(), plan = root.hxCityPlan(u), cost = ROAD_COST[tierOf(G)] || ROAD_COST.county;
    var w = { id: "rw" + (++C.seq), kind: "road", key: plan.key, u: { k: u.k, city: u.city || null, county: u.county || null, town: u.town || null },
      zone: z, name: zName(z) + "片区微循环疏堵", cost: cost, mo: ROAD_MO, left: ROAD_MO, pct: 0, st: "ing",
      y0: G.year, m0: G.month, y0Abs: absY(G) };
    C.works.push(w);
    var qAfter = znSpend(G, cost);
    try { if (typeof root.pushLog === "function") root.pushLog("开工·" + unitName(u) + w.name + "（概算 " + cost + " 万元，工期 " + ROAD_MO + " 个月，本级财政列支）", "up"); } catch (eL) { }
    return { ok: true, id: w.id, item: w, qAfter: qAfter };
  }
  /* 本级维度朝目标缓推：每月走差距的 rate，单月不超过 maxStep */
  function applyDrift(G, k, target, rate, maxStep) {
    if (!G.local || typeof G.local[k] !== "number") return 0;
    var b = G.local[k], d = cl(Math.round((target - b) * rate * 100) / 100, -maxStep, maxStep);
    var a = Math.round(cl(b + d, 0, 100) * 100) / 100;
    G.local[k] = a;
    return Math.round((a - b) * 100) / 100;
  }
  function tickMonth(G) {
    G = G || root.G;
    var out = { skipped: false, doneWorks: 0, drift: null };
    if (!G || G.ended) return { skipped: true, reason: "ended" };
    var Z = znEnsure(G), ym = ymOf(G);
    if (Z.lastYm === ym) return { skipped: true, reason: "same-month" };
    Z.lastYm = ym;
    var C = root.hxCityEnsure();
    (Array.isArray(C.works) ? C.works : []).forEach(function (w) {
      if (!w || w.st !== "ing") return;
      w.left = Math.max(0, (w.left || 0) - 1);
      w.pct = Math.round((1 - w.left / (w.mo || 1)) * 100);
      if (w.left > 0) return;
      w.st = "done"; w.doneY = G.year; w.doneAbsY = absY(G); w.pct = 100;
      if (!C.roadFix) C.roadFix = {};
      if (!C.roadFix[w.key]) C.roadFix[w.key] = {};
      C.roadFix[w.key][w.zone] = (C.roadFix[w.key][w.zone] || 0) + 1;
      out.doneWorks++;
      try { if (typeof root.pushLog === "function") root.pushLog("完工·" + w.name + "：片区内部道路微循环打通，居民通勤改善", "good"); } catch (eL) { }
      try { if (typeof root.hxAnnalsLine === "function") root.hxAnnalsLine("政事", unitName(w.u) + w.name + "完工，投入 " + w.cost + " 万元。"); } catch (eAn) { }
    });
    var pu = znPlayerUnit(G);
    if (!pu) return out;
    var res = compute(pu);
    if (!res) return out;
    var snap = { y: G.year, m: G.month, key: res.key, name: res.name, totalSat: res.totalSat, air: res.airAvg, commute: res.commuteAvg,
      service: res.svcAvg, house: res.houseAvg, minBuiltSat: res.minBuiltSat, worstZone: res.worstZone, worstGapName: res.worstGapName };
    Z.last = snap;
    if (!Z.hist[res.key]) Z.hist[res.key] = [];
    Z.hist[res.key].push(snap);
    if (Z.hist[res.key].length > 24) Z.hist[res.key].splice(0, Z.hist[res.key].length - 24);
    /* 到任基准：这一格第一次月结时记下片区得分与本级维度；此后只按「相对基准的变化」推 */
    var lEnv = G.local.environment, lLiv = G.local.livelihood, lPet = G.local.petition;
    var A = Z.anchor[res.key];
    var ready = typeof lEnv === "number" && typeof lLiv === "number" && typeof lPet === "number";
    if (ready && (!A || typeof A.env !== "number" || typeof A.lEnv !== "number")) {
      A = Z.anchor[res.key] = { ym: ym, y: absY(G), env: res.airAvg, liv: res.livMix, sat: res.totalSat, lEnv: lEnv, lLiv: lLiv, lPet: lPet };
    }
    var dEnv = 0, dLiv = 0, dPet = 0, tg = null;
    if (A && ready) {
      tg = { environment: A.lEnv + (res.airAvg - A.env), livelihood: A.lLiv + (res.livMix - A.liv), petition: A.lPet - (res.totalSat - A.sat) };
      dEnv = applyDrift(G, "environment", tg.environment, PUSH_RATE, PUSH_MAX);
      dLiv = applyDrift(G, "livelihood", tg.livelihood, PUSH_RATE, PUSH_MAX);
      dPet = applyDrift(G, "petition", tg.petition, PUSH_RATE, PUSH_MAX);
    }
    Z.lastDrift = { environment: dEnv, livelihood: dLiv, petition: dPet };
    Z.lastTarget = tg;
    out.drift = Z.lastDrift; out.anchor = A || null;
    if (res.minBuiltSat < WARN_SAT && ym - Z.warnYm >= WARN_EVERY_MO) {
      Z.warnYm = ym;
      try {
        if (typeof root.pushLog === "function") root.pushLog("民生诉求·" + res.name + "：「" + zName(res.worstZone) + "」的" + res.worstGapName + "明显跟不上（片区综合 " + res.minBuiltSat + " 分），居民意见在积累，宜尽早治理。", "warn");
      } catch (eW) { }
    }
    return out;
  }

  function scoreCol(v) { return v >= 68 ? "#2F6B52" : (v >= 45 ? "#A9792B" : "#B03A2E"); }
  function sgn(v) { return (v > 0 ? "+" : "") + v; }
  function panelHtml(s) {
    var G = root.G; if (!G || !s || !s.k) return "";
    var u = root.hxFacUnitOfSel ? root.hxFacUnitOfSel(s) : null;
    if (!u) return "";
    var res = compute(u); if (!res) return "";
    var Z = znEnsure(G), C = root.hxCityEnsure(), mine = znMine(u), tier = tierOf(G), canGov = !!znPlayerUnit(G);
    var greenCost = GREEN_COST[tier] || GREEN_COST.county, roadCost = ROAD_COST[tier] || ROAD_COST.county;
    var A = Z.anchor[res.key] || null;
    var h = '<div class="sec-t" style="margin-top:14px">分区环境与居民需求 <span class="pill">片区综合 ' + res.totalSat + ' 分</span></div>';
    h += '<div class="kp-row" style="font-size:12.5px;color:var(--ink-2)">住在哪一格，过的就是那一格的日子：工业邻近度、水农绿地、公服设施与建成密度按格计算，六类用地各有各的盼头。片区比你到任时好，本级生态环境、民生福祉就慢慢往上走、信访往下落；比到任时差就反过来；没有变化就不推。年末随辖区账回写省账本。</div>';
    h += '<div class="kp-row" style="font-size:12.5px;color:var(--ink-2)">本级片区均值：环境健康 ' + res.airAvg + ' · 通勤通达 ' + res.commuteAvg + '（省道路拥堵指数 ' + res.ctx.congIdx + '） · 公共服务 ' + res.svcAvg + ' · 居住就业 ' + res.houseAvg
      + '；最薄弱的建成片区：<b>' + escH(zName(res.worstZone)) + '</b>（最缺' + escH(res.worstGapName) + '）。'
      + (A ? '到任基准：环境 ' + A.env + ' · 综合 ' + A.sat + '，现比基准 ' + sgn(r2(res.totalSat - A.sat)) + ' 分。' : '')
      + (Z.last && Z.lastDrift && Z.last.key === res.key ? '本月片区修正：生态环境 ' + sgn(Z.lastDrift.environment) + '、民生福祉 ' + sgn(Z.lastDrift.livelihood) + '、信访压力 ' + sgn(Z.lastDrift.petition) + '（信访降了是好事）。' : '')
      + '</div>';
    h += '<div style="overflow-x:auto"><table class="rank" style="min-width:640px"><thead><tr>'
      + '<th style="text-align:left">片区</th><th>格数(建成)</th><th>环境健康</th><th>通勤通达</th><th>公共服务</th><th>居住就业</th><th>综合</th><th style="text-align:left">最短板</th></tr></thead><tbody>';
    res.zones.forEach(function (z) {
      /* 没有这种用地的片区四项都画「—」，别拿默认的 50 冒充分数 */
      function sc(k) { return z.active ? '<b style="color:' + scoreCol(z[k]) + '">' + z[k] + '</b>' : '—'; }
      h += '<tr class="zn-row" data-z="' + z.z + '"><td style="text-align:left">' + escH(z.name) + '</td>'
        + '<td>' + z.n + '(' + z.builtN + ')</td>'
        + '<td>' + sc("air") + '</td>'
        + '<td>' + sc("commute") + '</td>'
        + '<td>' + sc("service") + '</td>'
        + '<td>' + sc("house") + '</td>'
        + '<td><b>' + (z.active ? z.sat : "—") + '</b></td>'
        + '<td style="text-align:left;font-size:12px">' + (z.active ? '<span style="color:' + scoreCol(z.gapVal) + '">缺' + escH(z.gapName) + '(' + z.gapVal + ')</span>' : '<span style="color:var(--ink-3)">本辖区无此用地</span>') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    /* 治理钥匙单独一行，窄屏不用横向滚表也能点到 */
    var acts = [];
    res.zones.forEach(function (z) {
      if (!z.active) return;
      if (z.z === "工" && z.builtN > 0) acts.push('<button type="button" class="fac-go zn-act" data-act="green" data-z="工" onclick="HX.zoneNeed.greenDom(this)" style="margin:4px 6px 4px 0">退工还绿 · ' + escH(z.name) + ' ' + greenCost + '万</button>');
      acts.push('<button type="button" class="fac-go zn-act" data-act="road" data-z="' + z.z + '" onclick="HX.zoneNeed.roadDom(this)" style="margin:4px 6px 4px 0">疏堵微循环 · ' + escH(z.name) + ' ' + roadCost + '万/' + ROAD_MO + '月</button>');
    });
    var hint = !canGov ? '<span style="color:var(--ink-3);font-size:12px">中央岗位不直接经办片区治理</span>'
      : '<span style="color:var(--ink-3);font-size:12px">非你任职辖区，只能看不能动</span>';
    h += '<div class="kp-row" style="display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:8px"><b style="font-size:13px">治理：</b>' + (mine ? acts.join("") : hint) + '</div>';
    var ing = (Array.isArray(C.works) ? C.works : []).filter(function (w) { return w && w.st === "ing" && w.key === res.key; });
    if (ing.length) {
      h += '<div class="kp-row" style="margin-top:4px"><b>在建微循环（' + ing.length + '/' + ROAD_PARALLEL + '）</b>：' + ing.map(function (w) {
        return escH(w.name) + '（已 ' + w.pct + '%，剩 ' + w.left + '/' + w.mo + ' 个月）';
      }).join('；') + '</div>';
    }
    if (mine) {
      var hasInd = res.zones.some(function (z) { return z.z === "工" && z.builtN > 0; });
      h += '<div class="kp-row" style="font-size:12px;color:var(--ink-2)">' + (hasInd ? '本年退工还绿余量 ' + greenLeft(G, root.hxCityPlan(u)) + '/' + GREEN_PER_YEAR + ' 格；' : '本辖区暂无已建成的工业地块，退工还绿无处可退；')
        + '同时在建微循环最多 ' + ROAD_PARALLEL + ' 处；所有治理支出与其他工程共用本级年收入 35% 的年度追加支出上限。</div>';
    }
    h += '<div class="kp-row" style="font-size:12px;color:var(--ink-2)">补短板路径：环境健康差 → 退工还绿、少建帮扶车间，建/升水厂也有帮助；通勤通达差 → 疏堵微循环、建/升道路设施，或修对外通道压低全省拥堵；公共服务差 → 建/升卫生院、学校、敬老院、文化馆（设施等级 ×1.6 / ×2.4 计入）；居住就业差 → 建农贸市场，或退掉拥挤地段的工业地块。</div>';
    return h;
  }
  function panelUnit() {
    var G = root.G, s = (typeof root.mapSelGet === "function") ? root.mapSelGet() : null;
    var u = (s && s.k) ? root.hxFacUnitOfSel(s) : null;
    return u || znPlayerUnit(G);
  }
  function greenDom(btn) {
    var G = root.G, u = panelUnit();
    var z = (btn && btn.getAttribute) ? (btn.getAttribute("data-z") || "工") : "工";
    var why = greenWhy(G, u, z);
    if (why) { if (typeof root.toast === "function") root.toast(why); return { ok: false, err: why }; }
    if (typeof root.confirm2 === "function" && !root.confirm2("退工还绿？\n把" + unitName(u) + "工业片区负荷最高的一格厂房用地复为生态农地，概算 " + (GREEN_COST[tierOf(G)] || GREEN_COST.county) + " 万元从本级财政列支，工业短期受点影响。")) return { ok: false, cancel: true };
    var r = greenWith(G, u, z);
    if (typeof root.toast === "function") root.toast(r.ok ? ("已退工还绿 1 格（概算 " + r.cost + " 万元），今年还可退 " + r.left + " 格") : r.err);
    try { if (typeof root.save === "function") root.save(); if (typeof root.render === "function") root.render(); } catch (e) { }
    return r;
  }
  function roadDom(btn) {
    var G = root.G, u = panelUnit();
    var z = (btn && btn.getAttribute) ? (btn.getAttribute("data-z") || "居") : "居";
    var why = roadWhy(G, u, z);
    if (why) { if (typeof root.toast === "function") root.toast(why); return { ok: false, err: why }; }
    if (typeof root.confirm2 === "function" && !root.confirm2("开工「' + zName(z) + '片区微循环疏堵」？\n概算 " + (ROAD_COST[tierOf(G)] || ROAD_COST.county) + " 万元从本级财政列支，工期 " + ROAD_MO + " 个月，完工后这一片的通勤会松快些。")) return { ok: false, cancel: true };
    var r = roadWith(G, u, z);
    if (typeof root.toast === "function") root.toast(r.ok ? ("微循环已开工：" + ROAD_MO + " 个月后完工") : r.err);
    try { if (typeof root.save === "function") root.save(); if (typeof root.render === "function") root.render(); } catch (e) { }
    return r;
  }
  HX.zoneNeed = { ensure: znEnsure, compute: compute, computeForProvName: computeForProvName, tickMonth: tickMonth,
    greenWith: greenWith, greenWhy: greenWhy, roadWith: roadWith, roadWhy: roadWhy, greenLeft: greenLeft,
    panelHtml: panelHtml, greenDom: greenDom, roadDom: roadDom, WEIGHTS: Z_W, COST: { green: GREEN_COST, road: ROAD_COST },
    LIMIT: { greenPerYear: GREEN_PER_YEAR, roadMo: ROAD_MO, roadParallel: ROAD_PARALLEL }, SAT_BASE: SAT_BASE };
})(typeof window !== "undefined" ? window : this);
function mapNationalTable(){
  var gdpSorted=MAP_REGIONS.slice().sort(function(a,b){return regionGdp(b.k)-regionGdp(a.k);});
  return gdpSorted.map(function(x,i){
    var be=jurisRowOf("prov",x.n);
    var tag=x.k===G.home?' <span class="pill b">你的省</span>':'';
    /* 企业 / 自给率读省域行同一套数据（与「企业」「财政」图层同源），没有行时留白不编数 */
    var row=mpProvRow(x.k),m=row||{};
    var ents=row?((m.enterprises||[]).filter(function(e){return e&&e.status==="active";})).length:null;
    var led=m.ledger||{},rev=Number(led.revenue)||0,exp=Number(led.expenditure)||0;
    var self=(row&&exp>0)?Math.round(rev/exp*100):null;
    var rkTxt=(be&&be.rank)?("第 "+be.rank+" 名"):"—";
    var d=(be&&be.prevRank>0&&be.rank)?(be.prevRank-be.rank):0;
    var chg=d>0?('<span class="rk-chg up">↑'+d+'</span>'):(d<0?('<span class="rk-chg down">↓'+(-d)+'</span>'):'<span class="rk-chg flat">—</span>');
    return '<tr class="'+(G.mapSel&&G.mapSel.k===x.k?"me":"")+'">'
      +'<td class="rk-no'+(i<3?" top":"")+'">'+(i+1)+'</td>'
      +'<td><div class="rk-name">'+esc(x.n)+tag
        +(x.kind==="capital"?' <span class="pill">首都</span>':"")+'</div>'
      +'<div class="rk-chief">省会 '+esc(x.cap)+' · '+esc(x.dir)+'部</div></td>'
      +'<td class="rk-gdp">'+esc(fmtGdp(regionGdp(x.k)))+'</td>'
      +'<td class="rk-pop">'+esc(fmtPop(regionPop(x.k)))+'</td>'
      +'<td class="rk-ent">'+(ents===null?'—':(ents+' 家'))+'</td>'
      +'<td class="rk-fac">'+hxProvFacCount(x.k)+' 处</td>'
      +'<td class="rk-fisc">'+(self===null?'—':(self+'%'))+'</td>'
      +'<td class="rk-score">'+(be?be.total:"—")+'</td>'
      +'<td class="rk-rk">'+rkTxt+' '+chg+'</td>'
      +'<td><button class="btn ghost" onclick="mapPick(\''+x.k+'\')">进去看</button></td>'
      +'</tr>';
  }).join("");
}



/* 世界地图点「东澜」进来时：地图屏「返回」回到国际世界（世界地图仍停在东澜放大处）；
   其他入口进来的照旧回主界面。 */
function mapBack(){
  if(typeof window!=="undefined"&&window.__hxMapFromIntl){
    window.__hxMapFromIntl=0;
    if(typeof openScreen==="function"){openScreen("intl");return;}
  }
  closeScreen();
}

/* 人口长期结构（第二阶段 P1，0.93.159）：
   18 个五岁年龄组的队列留存模型：每年先按年龄别存活率存续，再 4/5 留本组、1/5 升入下一组，85 岁及以上为开放组；
   年度出生由 15–49 岁育龄女性与总和生育率决定，人口自然增速直接由当年出生减死亡算出，不再另套脱节斜率。
   城镇化率与人力资本随实际人均收入（不变价）收敛并反向作用于生育意愿，在办生育/托育与教育政策给定向加成。 */
(function (root) {
  var HX = root.HX = root.HX || {};
  var INIT_C = [6.4, 7.5, 9.0, 8.4, 8.0, 8.8, 9.6, 8.4, 6.6, 6.1, 6.6, 4.7, 5.0, 2.8, 1.95, 1.2, 0.66, 0.37];
  var MORT = [0.0055, 0.0004, 0.0004, 0.00065, 0.0009, 0.0011, 0.0014, 0.0021, 0.0032, 0.0050, 0.0082, 0.0135, 0.0205, 0.0310, 0.0480, 0.0760, 0.1150];
  var M85 = 0.155, TFR_FLOOR = 1.94, TFR_CAP = 2.65;

  function psFin(v, d) { return (typeof v === "number" && isFinite(v)) ? v : d; }
  function psCl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  function psEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function psHash(s) {
    s = String(s == null ? "" : s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }
  function normC(arr) {
    var s = 0, i, out = [];
    for (i = 0; i < 18; i++) { var v = Math.max(0, psFin(arr && arr[i], 0)); out.push(v); s += v; }
    if (!(s > 0)) { s = 0; for (i = 0; i < 18; i++) { out[i] = INIT_C[i]; s += out[i]; } }
    for (i = 0; i < 18; i++) out[i] = out[i] / s * 100;
    return out;
  }
  function pcRatioOf(G) {
    try {
      var pt = (HX.macro && HX.macro.potential) ? HX.macro.potential(G) : null;
      if (pt && pt.pc > 0) return pt.pc / 32;
    } catch (e) { }
    return 0.236;
  }
  function policyInfo(G) {
    var popB = 0, eduB = 0;
    var pol = G && G.policy && G.policy.policies;
    if (pol) {
      Object.keys(pol).forEach(function (k) {
        var p = pol[k]; if (!p) return;
        if (p.stage !== "implementing" && p.stage !== "adjusting") return;
        var id = String(p.id || k), nm = String(p.name || "");
        if (id === "p_population") popB += 0.16;
        else if (/生育/.test(nm)) popB += 0.12;
        if (id === "p_childcare") popB += 0.08;
        else if (/托育/.test(nm)) popB += 0.06;
        if (id === "p_edu" || /教育/.test(nm)) eduB += 1;
      });
    }
    return { popB: Math.min(0.22, popB), eduN: Math.min(3, eduB) };
  }
  function initProvRow(name, row, provNat, year) {
    var dev0 = (row && provNat && provNat.pop > 0) ? (psFin(row.gdp, 0) / Math.max(1, psFin(row.pop, 0))) / (psFin(provNat.gdp, 0) / Math.max(1, psFin(provNat.pop, 1))) : 1;
    dev0 = psCl(dev0, 0.3, 3);
    var urb0 = psCl(36.5 + 11 * (dev0 - 1) + ((psHash(name + "|urb") % 1000) / 1000 - 0.5) * 8, 24, 56);
    var edu0 = psCl(50 + 10 * (dev0 - 1) + ((psHash(name + "|edu") % 100) / 100 - 0.5) * 6, 38, 66);
    var c0 = INIT_C.map(function (v, i) { return v * (1 + ((psHash(name + "#" + i) % 11) - 5) / 100); });
    c0 = normC(c0);
    return {
      c: c0.map(r4), urb: r2(urb0), urbOff: r2(urb0 - 36.5), edu: r2(edu0),
      tfr: r3(2.12 + (psHash(name + "|tfr") % 13 - 6) / 100),
      fertOff: r3((psHash(name + "|fo") % 13 - 6) / 100),
      b: 0, d: 0, natPct: 0, old65: r2(sumN(c0, 13, 18)), young14: r2(sumN(c0, 0, 3))
    };
  }
  function sumN(c, a, b) { var s = 0; for (var i = a; i < b && i < c.length; i++) s += psFin(c[i], 0); return s; }

  /* 单年队列推进（纯函数）：输入占比合计 100 的 18 组数组、tfr 与医疗存活改善 med(0–0.45)，返回新占比与自然变动指标 */
  function stepCohort(cIn, tfr, med) {
    var c = normC(cIn);
    tfr = psCl(psFin(tfr, 1.94), 0.5, 3.5);
    med = psCl(psFin(med, 0), 0, 0.5);
    var B = sumN(c, 3, 10) * 0.49 * (tfr / 35.0);
    var n = [], i;
    for (i = 0; i < 18; i++) n.push(0);
    for (i = 0; i < 17; i++) {
      var sv = 1 - MORT[i] * (1 - med);
      n[i] += c[i] * sv * 0.8;
      n[i + 1] += c[i] * sv * 0.2;
    }
    n[17] += c[17] * (1 - M85 * (1 - med * 0.8));
    n[0] += B;
    var S0 = sumN(c, 0, 18), S = sumN(n, 0, 18);
    var nc = n.map(function (x) { return x / S * 100; });
    return {
      c: nc, tfr: tfr, med: med,
      b: B / S0 * 1000, d: (S0 - (S - B)) / S0 * 1000,
      natPct: (S / S0 - 1) * 100,
      old65: sumN(nc, 13, 18), young14: sumN(nc, 0, 3)
    };
  }

  function ensure(G) {
    if (!G) return null;
    var P = G.popStruct;
    if (!P || typeof P !== "object" || Array.isArray(P)) P = G.popStruct = { v: 1, y: 0, startY: 0, prov: {}, nat: null, hist: [] };
    P.v = 1;
    if (typeof P.y !== "number") P.y = 0;
    if (typeof P.startY !== "number" || P.startY <= 0) P.startY = Math.max(1, Math.floor(psFin(G.year, 1)));
    if (!P.prov || typeof P.prov !== "object") P.prov = {};
    if (!Array.isArray(P.hist)) P.hist = [];
    return P;
  }

  function yearTick(G) {
    var P = ensure(G); if (!P) return null;
    var year = Math.floor(psFin(G.year, 1));
    if (P.y === year && P.nat) return P.last || { y: year, skip: true };
    var pb = G.juris && G.juris.prov && G.juris.prov.list ? G.juris.prov.list.filter(function (e) { return e && !e.isNation && e.name; }) : [];
    if (!pb.length) return null;
    var provNat = (G.juris && G.juris.prov && G.juris.prov.list ? G.juris.prov.list : []).filter(function (e) { return e && e.isNation; })[0] || null;
    var pcRatio = pcRatioOf(G), rel = Math.max(1, pcRatio / 0.236);
    var devY = Math.max(0, year - P.startY);
    var med = Math.min(0.45, 0.0045 * devY);
    var urbNatT = 36.5 + 45.5 * (1 - Math.exp(-0.032 * devY));
    var pol = policyInfo(G);

    var natC = [], i, k;
    for (i = 0; i < 18; i++) natC.push(0);
    var sumUrb = 0, sumEdu = 0, sumTfr = 0, sumWPop = 0;

    pb.forEach(function (e) {
      var st = P.prov[e.name];
      if (!st || !Array.isArray(st.c) || st.c.length !== 18) st = P.prov[e.name] = initProvRow(e.name, e, provNat, year);
      var urbT = psCl(urbNatT + psFin(st.urbOff, 0), 22, 85);
      st.urbOff = r3(psFin(st.urbOff, 0) * 0.985);
      st.urb = psCl(psFin(st.urb, urbT) + (urbT - psFin(st.urb, urbT)) * 0.35, 20, 86);
      var eduT = psCl(52 + 36 * (1 - Math.exp(-0.028 * devY)) + pol.eduN * 4 + 3 * Math.log(rel), 40, 94);
      st.edu = psCl(psFin(st.edu, eduT) + (eduT - psFin(st.edu, eduT)) * 0.10, 30, 96);
      var tt = psCl(2.15 - 0.1142 * Math.log(rel) - 0.008 * (st.urb - 36.5) + pol.popB + psFin(st.fertOff, 0), TFR_FLOOR, TFR_CAP);
      st.tfr = psCl(psFin(st.tfr, tt) + (tt - psFin(st.tfr, tt)) * 0.35, TFR_FLOOR - 0.05, TFR_CAP);

      var res = stepCohort(st.c, st.tfr, med);
      st.c = res.c.map(r4);
      st.b = r2(res.b); st.d = r2(res.d); st.natPct = r3(res.natPct);
      st.old65 = r2(res.old65); st.young14 = r2(res.young14);

      var w = Math.max(1, psFin(e.pop, 1));
      for (k = 0; k < 18; k++) natC[k] += res.c[k] * w;
      sumUrb += st.urb * w; sumEdu += st.edu * w; sumTfr += st.tfr * w; sumWPop += w;
    });

    /* 全国汇总：各省人口加权年龄结构、城镇化与人力资本；全国自然增速取各省加权自然增速 */
    var natC0 = natC.map(function (x) { return x / sumWPop; });
    var natUrb = r2(sumUrb / sumWPop), natEdu = r2(sumEdu / sumWPop);
    /* 全国总量增速：由各省自然增速的人口加权均值给出（与 rankUpdate 省账更新口径一致） */
    var wNat = 0, wOld = 0;
    pb.forEach(function (e) {
      var st = P.prov[e.name], w = Math.max(1, psFin(e.pop, 1));
      wNat += w * (1 + st.natPct / 100); wOld += w;
    });
    var natPctAll = (wNat / wOld - 1) * 100;
    P.natCum = psFin(P.natCum, 1) * (wNat / wOld);
    P.nat = {
      c: natC0.map(r4), urb: natUrb, edu: natEdu, tfr: r3(sumTfr / sumWPop),
      old65: r2(sumN(natC0, 13, 18)), young14: r2(sumN(natC0, 0, 3)),
      natPct: r3(natPctAll), popRatio: r4(P.natCum), pop: Math.round(wNat * 10) / 10
    };
    /* 全国出生率/死亡率按各省人口加权 */
    var wb = 0, wd = 0;
    pb.forEach(function (e) { var st = P.prov[e.name], w = Math.max(1, psFin(e.pop, 1)); wb += st.b * w; wd += st.d * w; });
    P.nat.b = r2(wb / sumWPop); P.nat.d = r2(wd / sumWPop);

    P.y = year;
    P.hist.push({ y: year, absY: (typeof root.absYearOf === "function") ? root.absYearOf(year) : (2000 + year - 1), pop: P.nat.pop, old65: P.nat.old65, urb: natUrb, edu: natEdu, tfr: P.nat.tfr, b: P.nat.b, d: P.nat.d, natPct: P.nat.natPct });
    if (P.hist.length > 320) P.hist.splice(0, P.hist.length - 320);
    P.last = { y: year, natPct: P.nat.natPct, old65: P.nat.old65, urb: P.nat.urb, edu: P.nat.edu, tfr: P.nat.tfr };
    return P.last;
  }

  function growthOf(name) {
    var P = root.G && root.G.popStruct;
    var st = P && P.prov ? P.prov[name] : null;
    return st && typeof st.natPct === "number" && isFinite(st.natPct) ? st.natPct : null;
  }
  function provOf(name) {
    var P = root.G && root.G.popStruct;
    return P && P.prov ? (P.prov[name] || null) : null;
  }
  function fmtPct(v, d) { return psFin(v, 0).toFixed(d == null ? 2 : d) + "%"; }
  function panelHtml(s) {
    var G = root.G;
    if (!G || !s || !s.k || !(s.d >= 1)) return "";
    var P = G.popStruct;
    if (!P || !P.prov || !P.nat) return "";
    var rs = root.MAP_REGIONS || [], reg = null;
    for (var i = 0; i < rs.length; i++) if (rs[i].k === s.k) reg = rs[i];
    var nm = reg ? reg.n : s.k;
    var st = P.prov[nm] || P.prov[G.WORLD && G.WORLD.province];
    if (!st) {
      var ks = Object.keys(P.prov);
      if (ks.length === 1) st = P.prov[ks[0]]; else return "";
    }
    var N = P.nat;
    var h = '<div class="sec-t" style="margin-top:14px">人口结构与城镇化 <span class="pill">五岁队列推演 · 出生减死亡</span><span class="pill">' + psEsc(nm) + '</span></div>'
      + '<div class="result"><table class="popst-tb"><thead><tr><th>指标</th><th>本省</th><th>全国</th></tr></thead><tbody>'
      + '<tr><td>65 岁及以上占比</td><td>' + fmtPct(st.old65) + '</td><td>' + fmtPct(N.old65) + '</td></tr>'
      + '<tr><td>0–14 岁占比</td><td>' + fmtPct(st.young14) + '</td><td>' + fmtPct(N.young14) + '</td></tr>'
      + '<tr><td>城镇化率</td><td>' + fmtPct(st.urb, 1) + '</td><td>' + fmtPct(N.urb, 1) + '</td></tr>'
      + '<tr><td>人力资本指数</td><td>' + st.edu.toFixed(1) + '</td><td>' + N.edu.toFixed(1) + '</td></tr>'
      + '<tr><td>总和生育率</td><td>' + st.tfr.toFixed(2) + '</td><td>' + N.tfr.toFixed(2) + '</td></tr>'
      + '<tr><td>出生率 / 死亡率</td><td>' + st.b.toFixed(2) + '‰ / ' + st.d.toFixed(2) + '‰</td><td>' + N.b.toFixed(2) + '‰ / ' + N.d.toFixed(2) + '‰</td></tr>'
      + '<tr><td>人口自然增速</td><td>' + (st.natPct >= 0 ? "+" : "") + st.natPct.toFixed(3) + '%</td><td>' + (N.natPct >= 0 ? "+" : "") + N.natPct.toFixed(3) + '%</td></tr>'
      + '</tbody></table>';
    var segs = [['0–14 岁', st.young14, '#6aa6d8'], ['15–49 岁', sumN(st.c, 3, 10), '#4f9a74'], ['50–64 岁', sumN(st.c, 10, 13), '#d9a44e'], ['65+ 岁', st.old65, '#c56b5d']];
    h += '<div style="display:flex;height:14px;border-radius:3px;overflow:hidden;margin-top:8px">';
    segs.forEach(function (g) { h += '<div style="width:' + Math.max(0.2, g[1]).toFixed(2) + '%;background:' + g[2] + '" title="' + g[0] + ' ' + g[1].toFixed(1) + '%"></div>'; });
    h += '</div><div class="stat-help" style="margin-top:4px">';
    h += segs.map(function (g) { return g[0] + ' ' + g[1].toFixed(1) + '%'; }).join(' · ');
    h += '<br>生育率随人均收入与城镇化上升回落，在办生育/托育政策托底；城镇化与人力资本随发展水平推进，人口按本省队列出生减死亡演进。</div></div>';
    return h;
  }

  HX.popStruct = { ensure: ensure, yearTick: yearTick, growthOf: growthOf, provOf: provOf, panelHtml: panelHtml, stepCohort: stepCohort, MORT: MORT, M85: M85, INIT_C: INIT_C };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
