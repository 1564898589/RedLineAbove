// 地图无缝缩放链：全国悬停读数 → 滚轮放大自动进省 → 省内滚轮自动进市/进县 → 反向缩回逐级退回全国
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];G.screen='map';render();return true;})()");
  await page.waitFor("document.getElementById('mp-map-svg')");
  const pt = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'),sh=GEO_SHAPES['P06'],q=svg.createSVGPoint();q.x=sh.c[0];q.y=sh.c[1];
    var p=q.matrixTransform(document.getElementById('mp-view').getScreenCTM());
    return {x:p.x,y:p.y};
  })()`);
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pt.x, y: pt.y });
  await sleep(180);
  const hud = await page.eval(`(function(){var h=document.getElementById('mp-hud');var lb=document.querySelector('.mp-lblg[data-k="P06"]');
    return {on:h.classList.contains('on'),txt:(h.textContent||'').replace(/\s+/g,' '),hov:!!document.querySelector('.mp-reg.hov'),lhov:!!(lb&&lb.classList.contains('hov'))};})()`);
  chk("HOVER 悬停读数与省界聚焦", hud.on && /东澜省/.test(hud.txt) && /滚轮/.test(hud.txt) && hud.hov && hud.lhov, { on: hud.on, hov: hud.hov, lhov: hud.lhov, txt: hud.txt.slice(0, 40) });

  for (let i = 0; i < 7; i++) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: pt.x, y: pt.y, deltaX: 0, deltaY: -140 });
    await sleep(90);
  }
  await sleep(1000);
  const prov0 = await page.eval(`(function(){return {k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d,drill:!!document.getElementById('gd-map-svg')};})()`);
  chk("DIVE 全国滚轮放大自动进省", prov0.k === 'P06' && prov0.d === 1 && prov0.drill, prov0);
  await sleep(500);
  const prov = await page.eval(`(function(){
    var z=HX.drill.view.z,svg=document.getElementById('gd-map-svg'),ls=[].slice.call(svg.querySelectorAll('.gd-lblg')),pick=null,r=null;
    ls.forEach(function(l){var b=l.getBoundingClientRect();if(!pick&&b.top>0&&b.bottom<window.innerHeight-90&&b.left>0&&b.right<window.innerWidth){pick=l;r=b;}});
    return {z:z,d:G.mapSel.d,cx:r?r.left+r.width/2:0,cy:r?r.top+r.height/2:0};
  })()`);
  chk("PROV 省级适配缩放 1×", Math.abs(prov.z - 1) < 0.03 && prov.d === 1, { z: prov.z });
  for (let i = 0; i < 6; i++) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: prov.cx, y: prov.cy, deltaX: 0, deltaY: -150 });
    await sleep(80);
  }
  await sleep(1300);
  const city = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg'),ls=[].slice.call(svg.querySelectorAll('.gd-lblg')),pick=null,r=null;
    ls.forEach(function(l){var b=l.getBoundingClientRect();if(!pick&&b.top>0&&b.bottom<window.innerHeight-90&&b.left>0&&b.right<window.innerWidth){pick=l;r=b;}});
    return {d:G.mapSel.d,city:G.mapSel.city,z:HX.drill.view.z,cx:r?r.left+r.width/2:0,cy:r?r.top+r.height/2:0};
  })()`);
  chk("CITY 省内滚轮放大自动进市", city.d === 2 && !!city.city && Math.abs(city.z - 1) < 0.05, { d: city.d, city: city.city, z: city.z });
  for (let i = 0; i < 6; i++) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: city.cx, y: city.cy, deltaX: 0, deltaY: -150 });
    await sleep(80);
  }
  await sleep(1300);
  const county = await page.eval(`(function(){return {d:G.mapSel.d,city:G.mapSel.city,county:G.mapSel.county,z:HX.drill.view.z,depth:(document.getElementById('gd-depth')||{}).textContent||''};})()`);
  chk("COUNTY 市内滚轮放大自动进县", county.d === 3 && !!county.county && Math.abs(county.z - 1) < 0.05, { d: county.d, county: county.county, z: county.z, depth: county.depth });

  const center = async () => page.eval(`(function(){var s=document.getElementById('gd-map-svg')||document.getElementById('mp-map-svg');var b=s.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+Math.min(b.height/2,260)};})()`);
  let cur = await center(), nat = null;
  for (let k = 0; k < 5; k++) {
    for (let i = 0; i < 5; i++) {
      await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: cur.x, y: cur.y, deltaX: 0, deltaY: 170 });
      await sleep(90);
    }
    await sleep(760);
    const st = await page.eval(`(function(){return {nat:!!document.getElementById('mp-map-svg'),d:G.mapSel.d,z:MP_VIEW.z};})()`);
    if (st.nat) { nat = st; break; }
    cur = await center();
  }
  await sleep(700); // 回到全国后镜头 50ms 后才启动 460ms 收镜，420ms 会读到动画中途的 1.05×
  const backN = await page.eval(`(function(){return {nat:!!document.getElementById('mp-map-svg'),z:MP_VIEW.z,hasHud:!!document.getElementById('mp-hud')};})()`);
  chk("BACK 连续缩回逐级退到全国", !!nat && backN.nat && Math.abs(backN.z - 1) < 0.03 && backN.hasHud, { d: nat && nat.d, z: backN.z });

  const cont = await page.eval(`(async function(){
    window.__hxMapDive={s:2.2,t:Date.now()};
    mapPick('P06');
    var z0=HX.drill.view.z;
    await new Promise(r=>setTimeout(r,680));
    return {z0:z0,z1:HX.drill.view.z,drill:!!document.getElementById('gd-map-svg')};
  })()`);
  chk("CONT 进入下一级先接住原尺度再收回适配", cont.drill && cont.z0 < 0.99 && Math.abs(cont.z1 - 1) < 0.03, cont);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("SEAMLESS FAILED " + bad) : "SEAMLESS ALL OK");
  return true;
}
