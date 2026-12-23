// 居民家庭屏：样本走势图与真实年度数据、旧档回填、切省和 390 窄屏
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 1000));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.hh && HX.live");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(120);

  const A = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), sel=H.sel, pack=H.prov[sel];
    closeScreen(); openScreen('hh');
    var charts=document.querySelectorAll('.hh-trend .hh-chart');
    var s0=charts[0]&&charts[0].querySelector('svg'), s1=charts[1]&&charts[1].querySelector('svg');
    var avgInc=Math.round(pack.samples.reduce(function(a,h){return a+h.income;},0)/pack.samples.length);
    var avgSat=Math.round(pack.samples.reduce(function(a,h){return a+h.sat;},0)/pack.samples.length);
    var last=pack.hist[pack.hist.length-1]||{};
    return {sel:sel,histLen:pack.hist.length,last:last,avgInc:avgInc,avgSat:avgSat,charts:charts.length,
      val0:charts[0]?charts[0].querySelector('.hh-chart-val').textContent:'',
      val1:charts[1]?charts[1].querySelector('.hh-chart-val').textContent:'',
      aria0:s0?s0.getAttribute('aria-label'):'',aria1:s1?s1.getAttribute('aria-label'):'',
      n0:s0?s0.getAttribute('data-n'):'',dots0:s0?s0.querySelectorAll('circle').length:0,
      head:document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'',
      delta0:charts[0]?charts[0].querySelector('.hh-chart-delta').textContent:'',
      screen:!!document.querySelector('.screen'),wrap:!!document.querySelector('.hh-wrap')};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  chk(!A.err && A.screen && A.wrap && A.charts === 2 && A.histLen === 1 && A.last.y === 1
    && A.last.inc === A.avgInc && A.last.sat === A.avgSat && A.val0.indexOf(String(A.avgInc)) >= 0 && A.val0.indexOf("元") >= 0
    && A.val1.indexOf(String(A.avgSat)) >= 0 && A.n0 === "1" && A.dots0 === 1 && A.delta0 === "首年基线"
    && /首年基线/.test(A.head) && /月收入均值走势/.test(A.aria0) && /满意度均值走势/.test(A.aria1)
    && A.aria0.indexOf(A.sel) >= 0 && A.val0.indexOf(String(A.avgInc)) >= 0,
    "新局家庭屏立即显示本省样本首年基线卡，数值与三户均值一致", A);

  const B = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var H=HX.hh.ensure(G), sel=H.sel, pack=H.prov[sel], base=G.year;
    for(var i=1;i<=3;i++){ G.year=base+i; H.lastYear=base+i-1; HX.hh.yearTick(G,[]); }
    closeScreen(); openScreen('hh'); await wait(140);
    var charts=document.querySelectorAll('.hh-trend .hh-chart');
    var s0=charts[0]&&charts[0].querySelector('svg'), s1=charts[1]&&charts[1].querySelector('svg');
    var avgInc=Math.round(pack.samples.reduce(function(a,h){return a+h.income;},0)/pack.samples.length);
    var avgSat=Math.round(pack.samples.reduce(function(a,h){return a+h.sat;},0)/pack.samples.length);
    var last=pack.hist[pack.hist.length-1]||{}, prev=pack.hist[pack.hist.length-2]||{};
    var txt0=charts[0]?charts[0].textContent:'';
    return {years:pack.hist.map(function(x){return x.y;}),histLen:pack.hist.length,last:last,prev:prev,
      avgInc:avgInc,avgSat:avgSat,n0:s0?s0.getAttribute('data-n'):'',n1:s1?s1.getAttribute('data-n'):'',
      paths0:s0?s0.querySelectorAll('path').length:0,dots0:s0?s0.querySelectorAll('circle').length:0,
      first0:s0?s0.getAttribute('data-first'):'',last0:s0?s0.getAttribute('data-last'):'',
      head:document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'',
      val0:charts[0]?charts[0].querySelector('.hh-chart-val').textContent:'',
      val1:charts[1]?charts[1].querySelector('.hh-chart-val').textContent:'',
      delta0:charts[0]?charts[0].querySelector('.hh-chart-delta').textContent:'',
      delta1:charts[1]?charts[1].querySelector('.hh-chart-delta').textContent:'',
      up0:charts[0]&&charts[0].querySelector('.hh-chart-delta').className,
      txt0:txt0.slice(0,200),aria0:s0?s0.getAttribute('aria-label'):'',aria1:s1?s1.getAttribute('aria-label'):''};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  const dInc = B.prev && B.prev.inc ? Math.round((B.last.inc - B.prev.inc) / B.prev.inc * 1000) / 10 : 0;
  const dSat = B.prev ? B.last.sat - B.prev.sat : 0;
  chk(!B.err && B.histLen === 4 && JSON.stringify(B.years) === JSON.stringify([1,2,3,4])
    && B.last.inc === B.avgInc && B.last.sat === B.avgSat
    && B.n0 === "4" && B.n1 === "4" && B.paths0 >= 2 && B.dots0 === 4
    && B.first0 === "2000" && B.last0 === "2003" && /2000—2003 年/.test(B.head)
    && B.val0.indexOf(String(B.avgInc)) >= 0 && B.val1.indexOf(String(B.avgSat)) >= 0
    && B.delta0.indexOf("较上年") >= 0 && B.delta0.indexOf((dInc > 0 ? "+" : "") + dInc + "%") >= 0
    && B.delta1.indexOf("较上年") >= 0 && B.delta1.indexOf((dSat > 0 ? "+" : "") + Math.round(dSat) + " 点") >= 0
    && B.aria0.indexOf("2000年") >= 0 && B.aria0.indexOf("最新" + Math.round(B.last.inc) + "元") >= 0
    && B.aria1.indexOf("最新" + Math.round(B.last.sat) + "分") >= 0
    && B.up0.indexOf(dInc > 0 ? "up" : (dInc < 0 ? "down" : "")) >= 0,
    "年度结算后走势累计 4 个年度点，均值、同比和年份轴与样本实值一致", B);

  const C = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var H=HX.hh.ensure(G), rs=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var others=rs.map(function(x){return x.name;}).filter(function(n){return n!==H.sel;});
    var other=others[0];
    HX.hh.select(other); await wait(120);
    var pack=H.prov[other];
    var before=pack.hist.length;
    var headBefore=document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'';
    delete pack.hist; HX.hh.ensure(G);
    var back=pack.hist.length, last=pack.hist[0]||{};
    var avgInc=Math.round(pack.samples.reduce(function(a,h){return a+h.income;},0)/pack.samples.length);
    closeScreen(); openScreen('hh'); await wait(120);
    return {other:other,before:before,headBefore:headBefore,
      head:document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'',
      back:back,year:last.y,inc:last.inc,avgInc:avgInc,charts:document.querySelectorAll('.hh-trend .hh-chart').length,
      aria0:document.querySelector('.hh-trend svg')?document.querySelector('.hh-trend svg').getAttribute('aria-label'):''};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  chk(!C.err && C.before === 4 && C.headBefore.indexOf(C.other) >= 0 && C.headBefore.indexOf("2000—2003 年") >= 0
    && C.back === 1 && C.year === 4 && C.inc === C.avgInc && C.head.indexOf("首年基线") >= 0
    && C.charts === 2 && C.aria0.indexOf(C.other) >= 0 && C.aria0.indexOf("2003年") >= 0,
    "切换省份同步切到该省走势；旧档缺 hist 时按当前样本回填单年基线", C);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  const D = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    closeScreen(); openScreen('hh'); await wait(160);
    var wrap=document.querySelector('.hh-wrap'), grid=document.querySelector('.hh-charts');
    var cs=grid?getComputedStyle(grid).gridTemplateColumns:'';
    var rect=grid?grid.getBoundingClientRect():null;
    return {cols:cs,parts:cs.trim()?cs.trim().split(/\\s+/).length:0,w:rect?Math.round(rect.width):0,
      wrapSW:wrap?wrap.scrollWidth:0,wrapCW:wrap?wrap.clientWidth:0,
      docSW:document.documentElement.scrollWidth,iw:innerWidth,
      svgW:document.querySelector('.hh-trend svg')?Math.round(document.querySelector('.hh-trend svg').getBoundingClientRect().width):0,
      charts:document.querySelectorAll('.hh-trend .hh-chart').length};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  chk(!D.err && D.charts === 2 && D.parts === 1 && D.w > 280 && D.w <= 390
    && D.wrapSW <= D.wrapCW + 1 && D.docSW <= D.iw + 1 && D.svgW > 240 && D.svgW <= D.w,
    "390 窄屏两张走势图改为单列、图表铺满卡片且无横向溢出", D);

  const E = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var seqR=function(){var a=[0.11,0.73,0.31,0.58,0.22,0.47],i=0;return function(){return a[(i++)%a.length];};};
    var L=HX.live.ensure(G), y0=G.year;
    var o=HX.live._gen.disaster(G,seqR(),y0); o.kind='disaster'; o.year=y0; o.month=G.month; HX.live.start(G,o);
    var ev=L.ev.filter(function(x){return x.kind==='disaster';}).slice(-1)[0];
    var H=HX.hh.ensure(G), prov=ev.place, pack=H.prov[prov]||H.prov[H.sel];
    HX.hh.select(pack===H.prov[H.sel]?H.sel:prov); await wait(120);
    var before=pack.hist.length, beforeLast=JSON.parse(JSON.stringify(pack.hist[pack.hist.length-1]||{}));
    var r=HX.live.respond(ev.id,'full'); await wait(160);
    var avgInc=Math.round(pack.samples.reduce(function(a,h){return a+h.income;},0)/pack.samples.length);
    var avgSat=Math.round(pack.samples.reduce(function(a,h){return a+h.sat;},0)/pack.samples.length);
    var last=pack.hist[pack.hist.length-1]||{}, histLen=pack.hist.length;
    var chart=document.querySelector('.hh-trend .hh-chart'), val=chart?chart.querySelector('.hh-chart-val').textContent:'';
    var aria=document.querySelector('.hh-trend svg')?document.querySelector('.hh-trend svg').getAttribute('aria-label'):'';
    var oldInc=avgInc, oldSat=avgSat;
    G.year=y0+1; H.lastYear=y0; HX.hh.yearTick(G,[]);
    var after=pack.hist[pack.hist.length-2]||{}, newLast=pack.hist[pack.hist.length-1]||{};
    return {prov:prov,sel:H.sel,y0:y0,before:before,beforeLast:beforeLast,histLen:histLen,last:last,
      avgInc:avgInc,avgSat:avgSat,r:r?r.key:'',val:val,aria:aria,oldInc:oldInc,oldSat:oldSat,
      after:after,newLast:newLast,newLen:pack.hist.length,
      postBand:r&&r.household?{before:r.household.incomeBefore,after:r.household.incomeAfter}:null};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  chk(!E.err && E.r === "full" && E.histLen === E.before && E.last.y === E.y0
    && E.last.inc === E.avgInc && E.last.sat === E.avgSat
    && E.postBand && E.last.inc < E.beforeLast.inc
    && E.val.indexOf(String(E.avgInc)) >= 0 && E.val.indexOf("元") >= 0
    && E.aria.indexOf("最新" + E.avgInc + "元") >= 0
    && E.after.y === E.y0 && E.after.inc === E.avgInc && E.after.sat === E.avgSat
    && E.newLast.y === E.y0 + 1 && E.newLen === E.before + 1,
    "灾害处置后当年走势立即刷新为最新样本均值且不重复，次年结算保留已修正的受灾年", E);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-household-charts " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
