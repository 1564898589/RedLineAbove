// 0.93.8 清爽与充实：开局页瘦身 + 出行屏目的地名片/临行账/那边认得的人
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("new Promise(r=>setTimeout(r,300))");

  /* A. 开局页清爽 */
  const a = await page.eval(`(function(){
    var hero=document.querySelector('.start-wiz .hero');
    var pane=document.querySelector('.pane');
    var steps=document.querySelector('.wiz-steps');
    var em=document.querySelector('.wstep em');
    var pills=document.querySelectorAll('.brief-row .pill');
    var trait=document.querySelector('.brief-trait');
    var lede=document.querySelector('.hero-lede');
    return {
      wiz:!!document.querySelector('.start.start-wiz'),
      heroH:hero?Math.round(hero.getBoundingClientRect().height):-1,
      paneTop:pane?Math.round(pane.getBoundingClientRect().top):-1,
      stepsH:steps?Math.round(steps.getBoundingClientRect().height):-1,
      emDisp:em?getComputedStyle(em).display:'',
      ledeDisp:lede?getComputedStyle(lede).display:'',
      pills:pills.length, trait:!!trait&&/来路/.test(trait.textContent),
      steps:document.querySelectorAll('.wstep').length
    };
  })()`);
  ok("开局页进入向导态：标题台压到 170px 以内，首屏能看见正文（正文顶在 370px 以上）",
    a.wiz && a.heroH > 0 && a.heroH <= 170 && a.paneTop > 0 && a.paneTop <= 370, a);
  ok("1.0.5 左栏竖向七步牌：序号步名副标题齐备；草稿标签 5 枚以内并单列来路",
    a.steps === 7 && a.stepsH > 100 && a.emDisp !== "none" && a.pills <= 5 && a.trait, a);

  /* A2. 预览步收起重复侧栏 */
  const a2 = await page.eval(`(function(){
    startStepGo(5);
    var grid=document.querySelector('.wiz-grid'), side=document.querySelector('.wiz-side');
    var pv=document.querySelector('.pv-wrap');
    var por=document.querySelector('.porpick');
    var cols=pv?getComputedStyle(pv).gridTemplateColumns:'';
    var r={prev:grid.classList.contains('wiz-preview'), sideDisp:side?getComputedStyle(side).display:'',
      pvCols:cols.split(' ').length, porMax:por?getComputedStyle(por).maxWidth:''};
    startStepGo(1);
    r.after=document.querySelector('.wiz-grid').classList.contains('wiz-preview');
    r.sideBack=getComputedStyle(document.querySelector('.wiz-side')).display;
    return r;
  })()`);
  ok("1.0.5 人物预览步右侧档案常驻、正文单列铺开；切回别步侧栏仍在",
    a2.prev && a2.sideDisp !== "none" && a2.pvCols === 1 && a2.after === false && a2.sideBack !== "none", a2);

  /* A3. 七步仍可点、下一步/上一步可用 */
  const a3 = await page.eval(`(function(){
    var ws=document.querySelectorAll('.wstep');
    ws[3].click();
    var s1=_startStep;
    startNext(); var s2=_startStep;
    startBack(); var s3=_startStep;
    startStepGo(0);
    return {s1:s1,s2:s2,s3:s3,pane:!!document.querySelector('.wiz-main .pane')};
  })()`);
  ok("步骤牌点击与上一步/下一步照旧工作", a3.s1 === 3 && a3.s2 === 4 && a3.s3 === 3 && a3.pane, a3);

  /* A4. 390 窄屏：标题台 ≤ 150px、实景条收起、进度点条在 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){startStepGo(0);return true;})()");
  await page.eval("new Promise(r=>setTimeout(r,250))");
  const a4 = await page.eval(`(function(){
    var hero=document.querySelector('.start-wiz .hero');
    var rib=document.querySelector('.hxa-ribbon');
    var mini=document.querySelector('.wiz-mini');
    var pane=document.querySelector('.pane');
    return {heroH:Math.round(hero.getBoundingClientRect().height), ribDisp:rib?getComputedStyle(rib).display:'',
      miniDisp:mini?getComputedStyle(mini).display:'', paneTop:Math.round(pane.getBoundingClientRect().top)};
  })()`);
  ok("390 窄屏：标题台压到 150px 以内、实景条收起、进度点条仍在，正文首屏可见",
    a4.heroH <= 150 && a4.ribDisp === "none" && a4.miniDisp !== "none" && a4.paneTop <= 330, a4);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  /* B. 进游戏看出行屏 */
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){if(G.queue)G.queue.length=0;return true;})()");

  const b = await page.eval(`(function(){
    var T=HX.travel.ensure(G), best=null, bd=1e9;
    (window.MAP_REGIONS||[]).forEach(function(r){
      if(r.k===T.loc.k&&r.cap===T.loc.city)return;
      var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
      if(d&&d<bd&&d>150){bd=d;best=r;}
    });
    HX.travel.setDest(best.k);
    G.screen='travel';
    var di=HX.travel.destInfo(G,{k:best.k,n:best.n,city:best.cap,km:bd});
    var h=HX.travel.screenHtml();
    G.screen=null;
    var txt=h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ');
    return {k:best.k, n:best.n, city:best.cap,
      di:{band:di.band&&di.band.n, rank:di.rank, gdp:di.gdpTxt, pop:di.popTxt, res:!!di.res, ppl:di.ppl.length, known:di.known, been:di.been},
      hasDest:h.indexOf('tr-dest')>=0, hasPlan:h.indexOf('tr-plan')>=0, hasPpl:h.indexOf('tr-ppl')>=0,
      hasBand:di.band?txt.indexOf(di.band.n)>=0:false, hasTone:txt.indexOf((di.reg.tone||'').slice(0,6))>=0,
      hasGdp:txt.indexOf(di.gdpTxt)>=0, hasRank:txt.indexOf('全国第')>=0, hasPop:txt.indexOf(di.popTxt)>=0,
      hasRes:txt.indexOf(di.res.slice(0,4))>=0, hasPlanTxt:txt.indexOf('临行账')>=0&&txt.indexOf('精力')>=0&&txt.indexOf('盘缠')>=0&&txt.indexOf('时段')>=0,
      hasHow:txt.indexOf('怎么走')>=0, hasHist:txt.indexOf('行程记录')>=0, hasBeen:txt.indexOf('踏进过这一省')>=0,
      pplN:di.ppl.length, hasPplCard:txt.indexOf('那边认得的人')>=0&&txt.indexOf('到了就去拜访')>=0,
      len:h.length
    };
  })()`);
  ok("目的地名片：富裕分档、全国名次、经济总量、常住人口、主要物产、那边在册人数都上了屏",
    b.hasDest && b.di.band && b.di.rank > 0 && b.di.gdp && b.di.pop && b.di.res && b.di.ppl > 0 &&
    b.hasBand && b.hasTone && b.hasGdp && b.hasRank && b.hasPop && b.hasRes, b);
  ok("临行账：时辰、精力、盘缠三条写清；「怎么走」「行程记录」有标题，去过与否有交代",
    b.hasPlan && b.hasPlanTxt && b.hasHow && b.hasHist && b.hasBeen, b);
  ok("那边认得的人：列出当地干部与拜访入口", b.hasPpl && b.hasPplCard && b.pplN >= 1, { ppl: b.pplN, has: b.hasPpl });

  /* B2. 捎话：手上有人托话到那边，临行账里写明谁托给谁 */
  const b2 = await page.eval(`(function(){
    var T=HX.travel.ensure(G), best=null, bd=1e9;
    (window.MAP_REGIONS||[]).forEach(function(r){
      if(r.k===T.loc.k&&r.cap===T.loc.city)return;
      var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
      if(d&&d<bd&&d>150){bd=d;best=r;}
    });
    var ns=(G.world.npcs||[]).filter(function(x){return x.alive!==false;});
    var S=HX.visit.ensure(G);
    S.errands=[{id:'E9',from:ns[0].id,to:ns[1].id,k:best.k,city:best.cap,ym:G.year*12+G.month,text:'就说老地方那件事，我记着。',y:G.year,m:G.month}];
    HX.travel.setDest(best.k);
    G.screen='travel';
    var h=HX.travel.screenHtml();
    G.screen=null;
    var txt=h.replace(/<[^>]+>/g,' ');
    return {has:txt.indexOf('顺路捎话')>=0, from:txt.indexOf(ns[0].name)>=0, to:txt.indexOf(ns[1].name)>=0, line:txt.indexOf('老地方那件事')>=0};
  })()`);
  ok("临行账认出捎往那边的口信：写明谁托你带给谁、带什么话", b2.has && b2.from && b2.to && b2.line, b2);

  /* B3. 到了就去拜访：坐高铁到站、落到拜访页、扣精力 6、行程加一段 */
  const b3 = await page.eval(`(function(){
    var T=HX.travel.ensure(G), best=null, bd=1e9;
    (window.MAP_REGIONS||[]).forEach(function(r){
      if(r.k===T.loc.k&&r.cap===T.loc.city)return;
      var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
      if(d&&d<bd&&d>150){bd=d;best=r;}
    });
    HX.travel.setDest(best.k);
    G.screen='travel';
    var e0=G.energy, n0=T.trips.length, cur0=G.sched.cur, mo0=G.month;
    HX.travel.goVisit(best.k, best.cap);
    var scr=G.screen, sc=document.querySelector('.screen');
    return {ok:T.loc.k===best.k&&T.loc.city===best.cap, screen:scr, trips:T.trips.length-n0,
      en:e0-G.energy, adv:(G.sched.cur>cur0||G.month>mo0), visitDom:!!sc&&/拜访/.test(sc.innerText.slice(0,40))};
  })()`);
  ok("「到了就去拜访」：人到了那一省、行程加一段、扣 6 点精力、时间前进、屏面直接落到拜访",
    b3.ok && b3.screen === "visit" && b3.trips === 1 && b3.en === 6 && b3.adv && b3.visitDom, b3);

  /* B4. 换一个目的地，名片跟着换 */
  const b4 = await page.eval(`(function(){
    G.screen='travel';
    var T=HX.travel.ensure(G), ds=[];
    (window.MAP_REGIONS||[]).forEach(function(r){
      if(r.k===T.loc.k&&r.cap===T.loc.city)return;
      var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
      if(d)ds.push({k:r.k,n:r.n,d:d});
    });
    ds.sort(function(a,b){return b.d-a.d;});
    var far=ds[0];
    HX.travel.setDest(far.k);
    var h=HX.travel.screenHtml();
    G.screen=null;
    var txt=h.replace(/<[^>]+>/g,' ');
    return {n:far.n, has:txt.indexOf(far.n)>=0, been:txt.indexOf('去过这里')>=0||txt.indexOf('踏进过')>=0};
  })()`);
  ok("换一个目的地，名片跟着换到那一省", b4.has && b4.been, b4);

  /* C. 版本与公告 */
  const c = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.8";})[0]||{};
    return {ver:GAME_VERSION, pv:p.v, name:p.name, items:(p.groups||[]).reduce(function(a,g){return a+g.items.length;},0), build:GAME_BUILD};
  })()`);
  ok("版本不低于 0.93.8，公告里「清爽与充实」在册且有条目", (function(){var m=String(c.ver||"").split(".").map(Number);return (m[0]>0)||(m[0]===0&&m[1]===93&&(m[2]||0)>=8);})() && c.pv === "0.93.8" && c.name === "清爽与充实" && c.items >= 5, c);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("无控制台/运行时错误", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
  if (bad.length) process.exitCode = 1;
}
