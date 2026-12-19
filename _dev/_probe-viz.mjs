const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await sleep(200);
  const s0 = await page.eval(`(function(){
    var bars=document.querySelectorAll('.viz-bars .viz-brow');
    return {rows:bars.length,on:document.querySelectorAll('.viz-bars .viz-brow.on').length,radar:!!document.querySelector('.brief-radar .viz-radar'),rings:!!document.querySelector('.brief-chips')};
  })()`);
  ok("step1 world province GDP rank bars render (32 rows, selected highlighted)", s0.rows === 32 && s0.on === 1, s0);
  ok("step1 brief shows starting radar", s0.radar, s0);
  await page.shot("_dev/shots/viz-step1.png");
  await page.eval("startStepGo(4)"); await sleep(350);
  const s4 = await page.eval(`(function(){
    var ds=document.querySelectorAll('.viz-dialog .viz-dial');
    return {dials:ds.length,svgs:document.querySelectorAll('.viz-dialog .viz-dial svg').length,
      radar:!!document.querySelector('.brief-radar .viz-radar'),svg:!!document.getElementById('mp-map-svg')};
  })()`);
  ok("step5 province card shows three dial gauges", s4.dials === 3 && s4.svgs === 3 && s4.radar && s4.svg, s4);
  await page.eval("startStepGo(5)"); await sleep(300);
  const s5 = await page.eval(`(function(){
    return {radar:!!document.querySelector('.pv-radar .viz-radar'),shape:document.querySelectorAll('.pv-radar .viz-rshape').length};
  })()`);
  ok("step6 preview shows radar", s5.radar && s5.shape === 1, s5);
  await page.shot("_dev/shots/viz-step6.png");

  // start game
  await page.eval("(function(){window.confirm=function(){return true;};pickBg('urban','rural');pickBg('econ','poor');pickBg('res','none');pickBg('env','plain');pickBg('edu','zhongzhuan');pickBg('major','human');_originPick='township';_traitPick='';_secPick='';startGame('township',777001,'P06');G.queue=[];G.energy=80;render();return 1})()");
  await page.waitFor("G && G.juris");
  await sleep(400);
  const g0 = await page.eval(`(function(){
    var side=document.getElementById('side-stat');
    return {side:!!side,radar:!!(side&&side.querySelector('.viz-radar')),rshape:side?side.querySelectorAll('.viz-rshape').length:0,
      rings:document.querySelectorAll('.viz-rings .viz-ring').length,ringTiles:document.querySelectorAll('.viz-rings .viz-rt').length,
      trends:(side&&side.querySelector('.viz-trends'))?1:0};
  })()`);
  ok("in-game side card shows personal radar and 8 local ring gauges", g0.radar && g0.rshape === 1 && g0.rings === 8 && g0.ringTiles === 8, g0);
  // advance 4 months to build trend
  await page.eval("(function(){for(var i=0;i<4;i++){advanceMonth();}G.queue=[];render();return G.statTrend.length})()");
  await sleep(400);
  const g1 = await page.eval(`(function(){
    var side=document.getElementById('side-stat');
    return {trendLen:(G.statTrend||[]).length,trends:!!(side&&side.querySelector('.viz-trends')),
      sparks:side?side.querySelectorAll('.viz-trends .viz-spark').length:0,
      sparkPaths:side?side.querySelectorAll('.viz-spark-l').length:0,
      trendSave:JSON.stringify(G.statTrend||[]).length};
  })()`);
  ok("monthly trend recorded and rendered as sparklines", g1.trendLen >= 4 && g1.trends && g1.sparks === 4 && g1.sparkPaths >= 4, g1);
  await page.shot("_dev/shots/viz-ingame.png");
  // narrow
  await page.send("Emulation.setDeviceMetricsOverride", { width: 430, height: 900, deviceScaleFactor: 1, mobile: true });
  await sleep(500);
  const mob = await page.eval(`(function(){return {ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,rings:document.querySelectorAll('.viz-rings .viz-ring').length,sparks:document.querySelectorAll('.viz-spark').length};})()`);
  ok("narrow viewport has no horizontal overflow with charts", mob.ovf <= 1, mob);
  await page.shot("_dev/shots/viz-ingame-mobile.png");
  const errs = page.errors || [];
  ok("no page errors", errs.length === 0, errs);
  console.log(out.join("\n"));
  console.log("SUMMARY", out.every((x) => x.startsWith("OK")) ? "ALL OK" : "FAILED");
}
