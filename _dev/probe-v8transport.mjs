// V8-4 交通网络探针：路网（110 节点 / 五类边 / 通行时间 / 物流成本）·
// 跨省高速铁路立项→投资→施工→竣工→线路/车站接入→通行时间下降→物流成本下降→沿线 GDP→考核与财政记账→
// 存档往返→地图叠加/地图屏面板/下钻渲染·自检
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('connected',2024,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];render();return true;})()");

  // 1) 版本 · 路网基础
  const boot = await page.eval(`(function(){
    var T=HX.transport, b=T.base();
    var kinds={}; b.edges.forEach(function(e){kinds[e.kind]=1;});
    var t=T.timeBetween(G,'zhongjing|中京市','zhongzhou|郑原市');
    return {ver:GAME_VERSION,hx:!!T,nodes:b.nodes.length,edges:b.edges.length,kinds:Object.keys(kinds).sort(),
      caps:b.nodes.filter(function(n){return n.cap;}).length,
      time0:t?t.min:0,legs:t?t.legs.map(function(l){return l.kind;}):[],
      logi:T.recomputeLogi(G).prov, selftest:T.selfTest(G),
      miss:(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS.slice():['no']),
      saved:!!(typeof SAVE_DEFAULTS!=='undefined'&&SAVE_DEFAULTS.transport), hasT:!!G.transport};
  })()`);
  console.log("BOOT", JSON.stringify({ ver: boot.ver, nodes: boot.nodes, edges: boot.edges, kinds: boot.kinds, caps: boot.caps, time0: boot.time0, legs: boot.legs, miss: boot.miss, selftest: boot.selftest }));
  const gv = await page.eval("GAME_VERSION");
  chk("BOOT 路网", boot.ver === gv && boot.hx && boot.nodes >= 110 && boot.caps >= 10 && boot.edges >= 150 &&
    boot.kinds.join(",") === "air,expr,hsr,rail,road,water" && boot.time0 > 0 && boot.legs.length >= 1 &&
    boot.miss.length === 0 && boot.selftest.length === 0 && boot.saved, boot);

  // 2) 立项：跨省高速铁路自动挂一条线路（两端省会 / 里程 / 车站）
  const mk = await page.eval(`(function(){
    var T=HX.transport;
    var tpl=PROJ_TEMPLATES.filter(function(t){return t.key==='rail';})[0];
    var rng=new RNG((G.seed+101)>>>0);
    var p=projNew(tpl,'探针立项',rng,5);
    G.projects.push(p);
    var ln=p.line;
    var A=ln.a+'|'+ln.from, B=ln.b+'|'+ln.to;
    var pre=T.timeBetween(G,A,B);
    var lg=T.recomputeLogi(G).prov;
    function pg(k){var rg=MAP_REGIONS.filter(function(x){return x.k===k;})[0];var row=null;G.juris.prov.list.forEach(function(e){if(!e.isNation&&e.name===rg.n)row=e;});return row?row.gdp:0;}
    return {pid:p.id,tpl:p.tpl,line:ln,name:p.lineName,km:ln?ln.km:0,stations:ln?ln.stations:[],
      A:A,B:B,timePre:pre?pre.min:0,legs:pre?pre.legs.map(function(l){return l.kind;}):[],
      logiA:lg[ln.a],logiB:lg[ln.b],gdpA:pg(ln.a),gdpB:pg(ln.b),
      ach:Math.round(G.stats.achievement),fin:Math.round(G.local.finance),
      ov:T.mapOverlaySvg(1,ln.a,'',[]),
      lines:T.lines(G).map(function(l){return {status:l.status,name:l.name};})};
  })()`);
  const mkOk = mk.line && mk.km > 40 && mk.stations.length === 2 && /—/.test(mk.name || "") &&
    mk.timePre > 0 && mk.ov.indexOf("gd-transport") >= 0 && mk.ov.indexOf("building") >= 0 &&
    mk.lines.some(function (l) { return l.status === "building"; });
  console.log("MAKE", JSON.stringify({ line: mk.line, name: mk.name, timePre: mk.timePre, legs: mk.legs, logiA: mk.logiA, logiB: mk.logiB }));
  chk("LINE 立项挂线", mkOk, mk.line);

  // 3) 投资·施工进度 → 竣工 → 通车
  const chain = await page.eval(`(function(){
    var T=HX.transport, p=G.projects.filter(function(x){return x.id===${JSON.stringify(mk.pid)};})[0];
    var A=${JSON.stringify(mk.A)}, B=${JSON.stringify(mk.B)};
    var out={};
    G.screen=null; G.sched.cur=0; G.energy=Math.max(G.energy,60);
    var ach0=G.stats.achievement;
    p.progress=88;
    projAct(p.id,'steady');
    out.afterAct={prog:Math.round(p.progress),spent:p.spent,done:!!p.done,slot:(G.sched.cells[0]&&G.sched.cells[0].key)||''};
    if(!p.done){ G.screen=null; p.progress=100; p.touched=G.year*12+G.month; projectsTick(); }
    out.done=!!p.done; out.achDelta=Math.round((G.stats.achievement-ach0)*10)/10;
    out.spent=p.spent; out.funded=p.funded||0; out.cost=p.cost;
    var all=T.lines(G);
    var l=all.filter(function(x){return x.projectId===p.id;})[0];
    out.line=l?{id:l.id,status:l.status,kind:l.kind,name:l.name,from:l.from,to:l.to,km:l.km,stations:l.stations,year:l.year}:null;
    out.hasEdge=!!l&&T.graphOf(G).edges.some(function(e){return e.id===l.id;});
    var post=T.timeBetween(G,A,B);
    out.timePost=post?post.min:0; out.legsPost=post?post.legs.map(function(x){return x.kind;}):[];
    var lg=T.recomputeLogi(G).prov;
    out.logiPost={a:lg[${JSON.stringify(mk.line.a)}],b:lg[${JSON.stringify(mk.line.b)}]};
    var ov=T.mapOverlaySvg(1,${JSON.stringify(mk.line.a)},'',[]);
    out.ovBuilt=ov.indexOf('gd-tline built')>=0; out.ovStation=ov.indexOf('gd-station')>=0;
    G.queue=[];
    return out;
  })()`);
  console.log("CHAIN", JSON.stringify({ afterAct: chain.afterAct, done: chain.done, achDelta: chain.achDelta, spent: chain.spent, timePre: mk.timePre, timePost: chain.timePost, legsPost: chain.legsPost, logiPost: chain.logiPost }));
  const timeDrop = mk.timePre > 0 && chain.timePost > 0 && chain.timePost < mk.timePre * 0.7;
  const logiDrop = (chain.logiPost.a && chain.logiPost.a.delta < 0) || (chain.logiPost.b && chain.logiPost.b.delta < 0);
  chk("CHAIN 投资与进度", chain.afterAct.spent > 0 && chain.afterAct.prog >= 95 && chain.afterAct.slot === "project", chain.afterAct);
  chk("CHAIN 竣工通车", chain.done && chain.line && chain.line.status === "built" && chain.line.stations.length === 2 && chain.hasEdge && chain.ovBuilt && chain.ovStation, chain.line);
  chk("CHAIN 通行时间下降", timeDrop, { pre: mk.timePre, post: chain.timePost });
  chk("CHAIN 物流成本下降", logiDrop, chain.logiPost);
  chk("CHAIN 考核与财政记账", chain.achDelta > 0 && chain.spent > 0 && chain.cost > 0, { achDelta: chain.achDelta, spent: chain.spent, cost: chain.cost });

  // 4) 沿线经济（连续 4 年 +0.5%）· 企业物流成本 · 存档往返
  const yr = await page.eval(`(function(){
    var T=HX.transport, kA=${JSON.stringify(mk.line.a)}, kB=${JSON.stringify(mk.line.b)};
    function pg(k){var rg=MAP_REGIONS.filter(function(x){return x.k===k;})[0];var row=null;G.juris.prov.list.forEach(function(e){if(!e.isNation&&e.name===rg.n)row=e;});return row?row.gdp:0;}
    var g0A=pg(kA), g0B=pg(kB), y0=G.year, out={g0A:g0A,g0B:g0B};
    var res=[];
    for(var i=0;i<5;i++){ G.year=y0+i+1; res.push(T.yearTick(G)); }
    out.res=res; out.g5A=pg(kA); out.g5B=pg(kB);
    var l=G.transport.lines[T.lines(G).length-1];
    l=G.transport.lines.filter(function(x){return x.pid===${JSON.stringify(mk.pid)};})[0];
    out.effectN=l?l.effectN:0;
    var rg=MAP_REGIONS.filter(function(x){return x.k===kB;})[0];
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===rg.n;})[0];
    out.ent=(row&&row.enterprises&&row.enterprises[0])?{n:row.enterprises[0].name,logiCost:row.enterprises[0].logiCost,logiSaved:row.enterprises[0].logiSaved}:null;
    var savedMin=T.timeBetween(G,${JSON.stringify(mk.A)},${JSON.stringify(mk.B)}).min;
    var clone=JSON.parse(JSON.stringify(G.transport)); G.transport=clone; T.ensure(G);
    out.savedMin=savedMin; out.reloadMin=T.timeBetween(G,${JSON.stringify(mk.A)},${JSON.stringify(mk.B)}).min;
    out.transJson=JSON.stringify(G.transport).length;
    G.year=y0;
    return out;
  })()`);
  const ratioA = yr.g0A > 0 ? yr.g5A / yr.g0A : 0, ratioB = yr.g0B > 0 ? yr.g5B / yr.g0B : 0;
  console.log("YEAR", JSON.stringify({ g0A: yr.g0A, g5A: yr.g5A, g0B: yr.g0B, g5B: yr.g5B, res: yr.res, effectN: yr.effectN, ent: yr.ent, reloadMin: yr.reloadMin, transJson: yr.transJson }));
  chk("YEAR 沿线经济 4 年", yr.res.filter(function (r) { return r.applied === 2; }).length === 4 && yr.res[4].applied === 0 &&
    ratioA > 1.019 && ratioB > 1.019 && yr.effectN === 4, { ratioA, ratioB });
  chk("YEAR 企业物流成本", !!yr.ent && typeof yr.ent.logiCost === "number" && yr.ent.logiSaved > 0, yr.ent);
  chk("YEAR 存档往返", yr.savedMin === yr.reloadMin && yr.reloadMin > 0 && yr.transJson < 20000, { savedMin: yr.savedMin, reloadMin: yr.reloadMin, json: yr.transJson });

  // 5) 界面：地图屏面板 · 下钻叠加 · 自检 · 无溢出
  const ui = await page.eval(`(function(){
    var T=HX.transport;
    var html=T.screenHtml({k:${JSON.stringify(mk.line.a)}});
    var dr=HX.drill.render({k:${JSON.stringify(mk.line.a)},city:null,county:null,d:1,items:citiesOfProvince(${JSON.stringify(mk.line.a)}),fn:'',sel:'',pick:false});
    var mapOk=false, mapTxt='';
    try{ G.screen=null; openScreen('map'); mapTxt=document.getElementById('app').innerHTML; mapOk=mapTxt.indexOf('交通网络')>=0; closeScreen(); }catch(e){ mapTxt='ERR '+e.message; }
    G.screen=null; render();
    var dbg=(typeof HX_DEBUG!=='undefined'&&HX_DEBUG.transport)?HX_DEBUG.transport():null;
    return {hasTitle:html.indexOf('交通网络')>=0,hasLine:html.indexOf(${JSON.stringify(mk.name)})>=0,hasLogi:html.indexOf('物流成本')>=0,
      drillOv:(dr&&dr.html||'').indexOf('gd-transport')>=0, drLen:(dr&&dr.html||'').length,
      mapOk:mapOk, dbg:dbg, ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  })()`);
  console.log("UI", JSON.stringify(ui));
  chk("UI 面板与叠加", ui.hasTitle && ui.hasLine && ui.hasLogi && ui.drillOv && ui.mapOk && ui.dbg && ui.dbg.ok === true && ui.ovf <= 0, { hasTitle: ui.hasTitle, hasLine: ui.hasLine, hasLogi: ui.hasLogi, drillOv: ui.drillOv, mapOk: ui.mapOk, dbg: ui.dbg });
  console.log("errors", page.errors.length, page.errors.slice(0, 3).join(" | "));
  console.log(bad === 0 ? "ALL OK" : ("FAILED " + bad));
  return bad === 0;
}
