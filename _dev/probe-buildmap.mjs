// probe-buildmap.mjs —— 建设可视化回归：全国图工地条（阶段色 / 进度条 / 竣工签 / 提示 / 点击回案头）、项目图层读数、下钻徽标提示、近景才显示、390px 不溢出（正式探针，随回归保留）
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("window.confirm=function(){return true;}");
  await page.eval("(function(){startGame('county',777001,'jianglan');G.rank=3;G.projects=[];ensureProjects();G.queue=[];G.screen='map';render();return true;})()");
  await page.waitFor("document.getElementById('mp-map-svg')");
  let pass = 0, fail = 0;
  const rec = (n, ok, d) => { console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? " :: " + JSON.stringify(d) : "")); ok ? pass++ : fail++; };

  // 1) 造三种工地：一条推到「建设」阶段 50%、一条停在「立项」、一条已竣工
  const setup = await page.eval(`(function(){
    var site=projGeoSite();
    var live=G.projects.filter(function(p){return !p.done;});
    if(live.length<2)return {err:"projects<2",n:G.projects.length};
    live[0].stageIdx=4;live[0].progress=50;live[0].spent=1200;
    live[1].stageIdx=1;live[1].progress=20;live[1].spent=300;
    var d={id:"pj_done_probe",name:"滨江路拓宽",type:live[0].type,source:"本地申报",done:true,doneYear:G.year,
      progress:100,spent:3000,cost:3000,risk:0,stageIdx:5,desc:"已完工"};
    G.projects.push(d);
    G.hxFac=G.hxFac||{list:[],seq:0};
    G.hxFac.list.push({id:"fac_probe",t:"school",st:"ing",u:{k:site.k,city:null,county:null,town:null},cost:500});
    return {k:site.k,n:G.projects.length,live:live.length,
      other:(MAP_REGIONS.filter(function(x){return x.k!==site.k;})[0]||{}).k,
      stageCols:MP_STAGE_COL.slice()};
  })()`);
  rec("造出工地数据（2 条在建 + 1 条竣工）且拿到任职省", setup.k && setup.live === 2, setup);
  if (!setup.k) { console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed"); return; }

  // 2) 全国图近景：工地条在任职省标注里、结构正确
  const badge = await page.eval(`(function(){
    var k=${JSON.stringify(setup.k)};
    openScreen('map');
    var gg=mpGeom(),sh=GEO_SHAPES[k];
    MP_VIEW.z=2.2;MP_VIEW.px=(gg.W/2-sh.c[0])*MP_FIT*2.2;MP_VIEW.py=(gg.H/2-sh.c[1])*MP_FIT*2.2;mpApplyView();
    var svg=document.getElementById('mp-map-svg');
    var g=svg.querySelector('.mp-lblg[data-k="'+k+'"] .mp-proj');
    var out={detail:svg.classList.contains('mp-detail'),has:!!g};
    if(!g)return out;
    out.head=(g.querySelector('.mp-proj-ht')||{}).textContent||'';
    out.doneTxt=(g.querySelector('.mp-proj-dt')||{}).textContent||'';
    var fs=g.querySelectorAll('.mp-proj-f'),tr=g.querySelectorAll('.mp-proj-tr');
    out.fills=fs.length;out.tracks=tr.length;
    out.fillW=[];out.fillCol=[];
    for(var i=0;i<fs.length;i++){out.fillW.push(+(+fs[i].getAttribute('width')).toFixed(1));out.fillCol.push(fs[i].getAttribute('fill'));}
    out.tip=(g.querySelector('title')||{}).textContent||'';
    out.otherProj=svg.querySelectorAll('.mp-lblg:not([data-k="'+k+'"]) .mp-proj').length;
    out.totalProj=svg.querySelectorAll('.mp-proj').length;
    var b=g.getBoundingClientRect(),sb=svg.getBoundingClientRect();
    out.inside=b.left>=sb.left-1&&b.right<=sb.right+1&&b.top>=sb.top-1&&b.bottom<=sb.bottom+1;
    out.box={x:Math.round(b.left-sb.left),y:Math.round(b.top-sb.top),w:Math.round(b.width),h:Math.round(b.height)};
    return out;
  })()`);
  rec("近景（2.2×）任职省标注里出现工地条，其他省没有", badge.detail && badge.has && badge.otherProj === 0 && badge.totalProj === 1, badge);
  rec("工地条抬头「工地 2」+ 竣工签「竣工 1」", badge.head === "工地 2" && badge.doneTxt === "竣工 1", { head: badge.head, done: badge.doneTxt });
  rec("每条在建工地一根进度条：轨道 2 根、填条按进度 50% / 20%、按阶段上色", badge.tracks === 2 && badge.fills === 2 && badge.fillW[0] === 46 && badge.fillW[1] === 18.4 && badge.fillCol[0] === setup.stageCols[4] && badge.fillCol[1] === setup.stageCols[1], { tracks: badge.tracks, w: badge.fillW, col: badge.fillCol });
  rec("提示写明每条工地：名称 · 阶段 · 进度 · 已投，并列出已竣工与在建设施", badge.tip.indexOf("进度 50%") >= 0 && badge.tip.indexOf("建设") >= 0 && badge.tip.indexOf("立项") >= 0 && badge.tip.indexOf("已竣工：滨江路拓宽") >= 0 && badge.tip.indexOf("在建设施 1 处") >= 0, badge.tip);
  rec("工地条落在图框内（不越出视口）", badge.inside === true, badge.box);

  // 3) 总览（1×）工地条隐藏，放大才出现
  const ov = await page.eval(`(function(){
    mpResetView();
    MP_VIEW.z=1;MP_VIEW.px=0;MP_VIEW.py=0;mpApplyView();
    var svg=document.getElementById('mp-map-svg');
    var g=svg.querySelector('.mp-proj');
    var d=g?getComputedStyle(g).display:'none';
    MP_VIEW.z=2.2;mpApplyView();
    var d2=g?getComputedStyle(g).display:'none';
    return {z1:d,z2:d2,detail1:svg.classList.contains('mp-detail')};
  })()`);
  rec("总览 1× 时工地条不显示（display:none），放大到近景才显示", ov.z1 === "none" && ov.z2 !== "none", ov);

  // 4) 项目图层读数：任职省带阶段拆分与竣工数；他省写明不在任职省；悬停读数带图层行
  const lay = await page.eval(`(function(){
    var k=${JSON.stringify(setup.k)},ok=${JSON.stringify(setup.other)};
    var a=mpLayerMetric(k,'proj'),b=mpLayerMetric(ok,'proj');
    mpSetLayer('proj');
    mpHudShow(k);
    var hud=document.getElementById('mp-hud'),hl=hud?hud.querySelector('.mp-hud-lay'):null;
    return {a:a.title,b:b.title,fill:mpLayerFill(k,'proj'),hudLay:hl?hl.textContent:'',hudOn:hud?hud.classList.contains('on'):false,
      lg:(document.getElementById('mp-layer-leg')||{}).textContent||''};
  })()`);
  rec("项目图层读数：任职省「在建项目 2 个（立项 1 · 建设 1）· 本年竣工 1 个」，他省写明不在任职省", lay.a.indexOf("在建项目 2 个") >= 0 && lay.a.indexOf("立项 1") >= 0 && lay.a.indexOf("建设 1") >= 0 && lay.a.indexOf("本年竣工 1 个") >= 0 && lay.b.indexOf("不在你当前任职省") >= 0, { a: lay.a, b: lay.b });
  rec("项目图层填色与悬停读数带图层行", /^#/.test(lay.fill) && lay.hudOn && lay.hudLay.indexOf("在建项目 2 个") >= 0, { fill: lay.fill, hud: lay.hudLay });

  // 5) 下钻格子的工地徽标提示带阶段拆分
  const drill = await page.eval(`(function(){
    var html=pdCellSvg({x:10,y:10,w:60,h:44,t:{n:"江阳市",band:{c:"#eee",ink:"#333"},gdp:100,pop:10,projN:2}}, "mapEnterCity", "", "mark");
    var i=html.indexOf("你名下的在建项目：2 条");
    return {txt:i>=0?html.slice(i,i+60):"",has:html.indexOf("你名下的在建项目：2 条（立项 1 · 建设 1）")>=0};
  })()`);
  rec("下钻图工地徽标提示带阶段拆分（在建项目：2 条（立项 1 · 建设 1））", drill.has === true, drill.txt);

  // 6) 点工地条：回到案头并定位「手头项目」卡（带闪框）
  const go = await page.eval(`(async function(){
    function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
    openScreen('map');
    MP_VIEW.z=2.2;mpApplyView();
    var g=document.querySelector('.mp-proj');
    if(!g)return {err:"no badge"};
    g.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    await sleep(260);
    var cards=document.querySelectorAll('.card'),hit=null;
    for(var i=0;i<cards.length;i++){
      var h=cards[i].querySelector('.card-h h2');
      if(h&&h.textContent==='手头项目'){hit=cards[i];break;}
    }
    return {screen:G.screen,hasCard:!!hit,flash:hit?hit.classList.contains('pj-flash'):false,
      pjName:!!document.querySelector('.pj-name'),pjProg:document.querySelectorAll('.pj-prog').length};
  })()`);
  rec("点工地条 → 回到案头并定位到「手头项目」卡（闪框、项目卡在屏）", go.screen === null && go.hasCard && go.flash && go.pjName, go);

  // 7) 没有工地就没有工地条；只剩竣工时只挂竣工签
  const none = await page.eval(`(function(){
    var keep=G.projects.slice();
    G.projects=[];openScreen('map');MP_VIEW.z=2.2;mpApplyView();
    var a=document.querySelectorAll('.mp-proj').length;
    G.projects=[keep[keep.length-1]];openScreen('map');MP_VIEW.z=2.2;mpApplyView();
    var g=document.querySelector('.mp-proj');
    var r={none:a,onlyDone:!!g,head:g?(g.querySelector('.mp-proj-ht')||{}).textContent||'':'',done:g?(g.querySelector('.mp-proj-dt')||{}).textContent||'':'',fills:g?g.querySelectorAll('.mp-proj-f').length:-1};
    G.projects=keep;return r;
  })()`);
  rec("没有工地不挂条；只剩竣工工地时只挂「竣工 1」签、无进度条", none.none === 0 && none.onlyDone && none.head === "" && none.done === "竣工 1" && none.fills === 0, none);

  // 8) 390px 手机：地图屏无横向溢出，工地条仍在图框内
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("new Promise(function(r){setTimeout(r,700)})");
  const mob = await page.eval(`(function(){
    var k=${JSON.stringify(setup.k)},gg=mpGeom(),sh=GEO_SHAPES[k];
    openScreen('map');MP_VIEW.z=2.2;MP_VIEW.px=(gg.W/2-sh.c[0])*MP_FIT*2.2;MP_VIEW.py=(gg.H/2-sh.c[1])*MP_FIT*2.2;mpApplyView();
    var svg=document.getElementById('mp-map-svg'),g=document.querySelector('.mp-proj');
    var b=g?g.getBoundingClientRect():null,sb=svg?svg.getBoundingClientRect():null;
    return {has:!!g,docOver:document.documentElement.scrollWidth-window.innerWidth,
      inside:!!(b&&sb&&b.left>=sb.left-1&&b.right<=sb.right+1&&b.top>=sb.top-1&&b.bottom<=sb.bottom+1),box:b?{w:Math.round(b.width),h:Math.round(b.height)}:null};
  })()`);
  rec("390px 下地图屏无横向溢出、工地条在图框内", mob.has && mob.docOver <= 1 && mob.inside, mob);
  await page.send("Emulation.clearDeviceMetricsOverride");

  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
