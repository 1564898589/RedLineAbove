// 体验打磨第三十批：下钻图滚轮打断进场收镜动画（不再吞掉第一格滚轮）+ 市→县滚轮自动进县
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function pickLabelCenter(page) {
  return await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg'); if(!svg)return null;
    var ls=svg.querySelectorAll('.gd-lblg'),pick=null;
    for(var i=0;i<ls.length;i++){
      var b=ls[i].getBoundingClientRect();
      if(b.top>0&&b.bottom<window.innerHeight-90&&b.left>0&&b.right<window.innerWidth){pick={x:b.left+b.width/2,y:b.top+b.height/2,n:ls[i].getAttribute('data-n')};break;}
    }
    return pick;
  })()`);
}
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 700));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(80);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){try{closeScreen();G.mapSel=null;G.screen='map';render();}catch(e){}return true;})()");
  await sleep(150);

  /* A. 省→市：省内 6 格滚轮自动进市 */
  await page.eval("(function(){try{mapPick('P06');}catch(e){}return true;})()");
  await sleep(700);
  const c1 = await pickLabelCenter(page);
  if (c1) {
    for (let i = 0; i < 6; i++) {
      await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: c1.x, y: c1.y, deltaX: 0, deltaY: -150 });
      await sleep(80);
    }
  }
  await sleep(1200);
  const A = await page.eval("(function(){try{return {d:G.mapSel&&G.mapSel.d,city:G.mapSel&&G.mapSel.city,z:HX.drill.view.z};}catch(e){return {};}})()");
  chk(!!c1 && A.d === 2 && !!A.city && Math.abs(A.z - 1) < 0.05, "省内滚轮 6 格自动进市并收回 1×", { c1, A });

  /* B. 市→县：市内 6 格滚轮自动进县（修复前只到约 2.86× 进不去） */
  let c2 = await pickLabelCenter(page);
  if (!c2) {
    c2 = await page.eval(`(function(){
      var s=document.getElementById('gd-map-svg'); if(!s)return null;
      var b=s.getBoundingClientRect();
      for(var gy=0.35;gy<=0.65;gy+=0.15)for(var gx=0.35;gx<=0.65;gx+=0.15){
        var x=b.left+b.width*gx,y=b.top+b.height*gy;
        var el=document.elementFromPoint(x,y),ce=el&&el.closest?el.closest('.gd-cell,.gd-lblg'):null;
        if(ce)return {x:x,y:y,n:ce.getAttribute('data-n')};
      }
      return {x:b.left+b.width/2,y:b.top+b.height*0.5,n:''};
    })()`);
  }
  for (let i = 0; i < 6; i++) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: c2 ? c2.x : 640, y: c2 ? c2.y : 400, deltaX: 0, deltaY: -150 });
    await sleep(80);
  }
  await sleep(1200);
  const B = await page.eval("(function(){try{return {d:G.mapSel&&G.mapSel.d,city:G.mapSel&&G.mapSel.city,county:G.mapSel&&G.mapSel.county,z:HX.drill.view.z,depth:(document.getElementById('gd-depth')||{}).textContent||''};}catch(e){return {};}})()");
  chk(!!c2 && B.d === 3 && !!B.county && Math.abs(B.z - 1) < 0.06 && /县/.test(B.depth), "市内滚轮 6 格自动进县并收回 1×", { c2, B });

  /* C. 进场收镜动画进行中滚轮立即生效：不被正在回落的动画把放大值改回去，且后续不回落 */
  await page.eval("(function(){try{closeScreen();G.mapSel={k:'P06',d:1,city:null,county:null,town:null,village:null};G.screen='map';render();}catch(e){}return true;})()");
  await sleep(600);
  const z0 = await page.eval("(function(){try{return HX.drill.view.z;}catch(e){return 0;}})()");
  await page.eval("(async function(){try{var s0=HX.drill.viewScale()/HX.drill.view.z;window.__hxMapDive={s:s0*1.25,t:Date.now(),k:'P06'};mapPick('P06');}catch(e){}return true;})()");
  await sleep(130);
  const before = await page.eval("(function(){try{return {z:HX.drill.view.z,anim:true};}catch(e){return {};}})()");
  const cc = await page.eval("(function(){var s=document.getElementById('gd-map-svg');if(!s)return null;var b=s.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+Math.min(b.height/2,260)};})()");
  if (cc) await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: cc.x, y: cc.y, deltaX: 0, deltaY: -150 });
  await sleep(70);
  const mid = await page.eval("(function(){try{return HX.drill.view.z;}catch(e){return 0;}})()");
  await sleep(700);
  const end = await page.eval("(function(){try{return HX.drill.view.z;}catch(e){return 0;}})()");
  chk(before.z > 1.05 && mid > before.z * 1.12 && Math.abs(end - mid) < 0.08 && end > 1.1,
    "进场收镜动画中滚轮立即生效且不被回落覆盖", { z0, before, mid, end });

  /* D. 无脚本异常 */
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  await page.send("Emulation.clearDeviceMetricsOverride");
  console.log("SUMMARY probe-uxpolish30 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
