// 经济屏图表化 + 选举页返回（0.92.33）：
// 本省走势（GDP/财政收入/债务率/人口）与宏观账本走势（CPI/通胀/失业/进出口/投资消费）都来自年度账本快照；
// 七维态势雷达复用 HX.viz.radar；选举页右上角返回先确认再放弃提名，不把玩家留在半场。
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(300);

  /* A. 年度账本真的在记账：省快照与宏观历史逐年落一条，不重复 */
  const a = await page.eval(`(function(){
    G.queue=[];
    var errs=[];
    for(var i=0;i<6;i++){
      G.year++;
      try{economyYearTick();}catch(e){errs.push("econ:"+e.message);}
      try{HX.policy.tick(G,[]);}catch(e){errs.push("pol:"+e.message);}
    }
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var mv=HX.macro.provView(G,WORLD.province);
    var ys=(row.yHist||[]).map(function(x){return x.y;});
    var my=(mv.hist||[]).map(function(x){return x.y;});
    var uniq=function(a){return a.every(function(v,i){return i===0||v!==a[i-1];});};
    G.queue=[];
    return {errs:errs,hLen:(row.yHist||[]).length,mLen:(mv.hist||[]).length,
      yUniq:uniq(ys),mUniq:uniq(my),lastRaw:(mv.hist||[]).slice(-1)[0]||null,gdp:(row.yHist||[]).slice(-1)[0].gdp};
  })()`);
  ok("ECO 省快照与宏观账本逐年落账、年份不重、字段齐全",
    a.errs.length === 0 && a.hLen >= 6 && a.mLen >= 6 && a.yUniq && a.mUniq && a.lastRaw && typeof a.lastRaw.cpi === "number"
    && typeof a.lastRaw.exp === "number" && typeof a.lastRaw.u === "number" && typeof a.lastRaw.invR === "number", a);

  /* B. 经济屏：走势卡与七维雷达上屏，数字和账本一致 */
  await page.eval(`(function(){G.queue.length=0;G.screen="economy";render();return true;})()`);
  await sleep(450);
  const b = await page.eval(`(function(){
    var app=document.getElementById('app')||document.body;
    var t=app.innerText||'';
    var cards=app.querySelectorAll('.eco-card').length;
    var svgs=app.querySelectorAll('.eco-svg').length;
    var paths=app.querySelectorAll('.eco-svg path').length;
    var radar=app.querySelectorAll('.eco-radar svg').length;
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var mv=HX.macro.provView(G,WORLD.province);
    var last=row.yHist[row.yHist.length-1];
    var first=row.yHist[0];
    var labels=Array.from(app.querySelectorAll('.eco-card h4 span')).map(function(x){return x.textContent;});
    return {cards:cards,svgs:svgs,paths:paths,radar:radar,
      hasTrend:t.indexOf('本省走势')>=0,hasMacro:t.indexOf('宏观账本')>=0,
      labels:labels,years:(function(){var w=row.yHist.slice(-12),w0=w[0],w1=w[w.length-1];return t.indexOf((w0.absY||w0.y)+'年')>=0&&t.indexOf((w1.absY||w1.y)+'年')>=0;})(),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      cpiShow:(Math.round(mv.cpi*10)/10),
      cpiTxt:t.indexOf(String(Math.round(mv.cpi*10)/10))>=0};
  })()`);
  await page.shot("_dev/shots/eco-charts.png").catch(() => { });
  ok("ECO 本省四张走势 + 宏观七张走势 + 七维雷达都上图，数值与账本同口径，无横向溢出",
    b.cards >= 11 && b.svgs >= 11 && b.paths >= 22 && b.radar === 1 && b.hasTrend && b.hasMacro
    && b.labels.indexOf('地区生产总值') >= 0 && b.labels.indexOf('失业率') >= 0 && b.labels.indexOf('出口') >= 0
    && b.years && b.cpiTxt && b.sw <= b.iw + 1, b);

  /* C. 390 窄屏：单列排布、不横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const c = await page.eval(`(function(){
    var g=document.querySelector('.eco-grid');
    return {over:document.documentElement.scrollWidth>document.documentElement.clientWidth+2,
      cols:g?getComputedStyle(g).gridTemplateColumns.split(' ').length:0};
  })()`);
  await page.shot("_dev/shots/eco-charts-mobile.png").catch(() => { });
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);
  ok("ECO 390 窄屏走势卡单列、不横向溢出", !c.over && c.cols === 1, c);

  /* D. 存读档：宏观历史随档走，读回来照常画 */
  const d = await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var m0=(HX.macro.provView(G,WORLD.province).hist||[]).length;
    var raw=JSON.stringify({macro:G.macro,hist:row.yHist});
    var back=JSON.parse(raw);
    var m1=(back.macro.prov[WORLD.province].hist||[]).length;
    return {m0:m0,m1:m1,same:m0===m1,hLen:(back.hist||[]).length};
  })()`);
  ok("ECO 读档往返后宏观历史与省快照都在", d.m0 >= 6 && d.m0 === d.m1 && d.hLen >= 6, d);

  /* E. 选举页：右上角返回按钮存在；点了先确认，不直接丢状态；可取消；确认后才放弃 */
  await page.eval(`(function(){
    G.queue.length=0;G.elect=G.elect||{wins:0,fails:0,st:null};
    startElection(11);
    return true;
  })()`);
  await sleep(400);
  const e1 = await page.eval(`(function(){
    var top=document.querySelector('.screen-top');
    var btns=Array.prototype.map.call(document.querySelectorAll('.screen-top button'),function(b){return b.textContent;});
    var hasBack=btns.indexOf('返回')>=0;
    var t0=G.stats.trust;
    electBackAsk();
    var t=document.body.innerText||'';
    return {hasBack:hasBack,btns:btns,askShown:t.indexOf('要退出这场选举')>=0,
      hasWithdraw:Array.prototype.some.call(document.querySelectorAll('.btn-row button'),function(b){return /放弃本次提名/.test(b.textContent);}),
      hasCancel:Array.prototype.some.call(document.querySelectorAll('.btn-row button'),function(b){return /不退了/.test(b.textContent);}),
      stillHasSt:!!(G.elect&&G.elect.st),trustSame:G.stats.trust===t0};
  })()`);
  await page.shot("_dev/shots/election-back.png").catch(() => { });
  ok("ELECT 选举页右上角有返回；点了先出确认条，不直接丢状态",
    e1.hasBack && e1.askShown && e1.hasWithdraw && e1.hasCancel && e1.stillHasSt && e1.trustSame, e1);

  const e2 = await page.eval(`(function(){
    electBackCancel();
    var gone=document.body.innerText.indexOf('要退出这场选举')<0;
    var still=!!(G.elect&&G.elect.st);
    electBackAsk();
    var t0=G.stats.trust;
    G.queue.length=0;
    electWithdraw();
    return {gone:gone,still:still,cleared:!(G.elect&&G.elect.st),screen:G.screen,
      trustUp:G.stats.trust>=t0,flag:!!G.electBack};
  })()`);
  await page.eval(`(function(){G.queue.length=0;for(var i=0;i<G.queue.length;i++){}return true;})()`);
  ok("ELECT 取消返回后流程照旧；确认放弃才清状态回到主屏并记一笔识大体",
    e2.gone && e2.still && e2.cleared && e2.screen === null && e2.trustUp, e2);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}
