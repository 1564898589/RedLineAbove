const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startStepGo(4)");
  await sleep(400);
  await page.waitFor("document.getElementById('mp-map-svg')");
  const init = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg');
    return {mode:svg&&svg.getAttribute('data-mode'),z:MP_VIEW.z,zoomTxt:(document.getElementById('mp-zoom-val')||{}).textContent,
      bar:!!document.querySelector('.mp-bar-entry'),hud:!!document.getElementById('mp-hud')};
  })()`);
  ok("entry map is interactive pick-mode engine with controls", init.mode === "pick" && init.z === 1 && init.bar && init.hud, init);
  await page.eval(`(function(){
    window.__diveLog=[];
    var ph=window.pickHome;window.pickHome=function(k){window.__diveLog.push("pickHome:"+k+":"+((new Error()).stack||"").split("\\n").slice(2,6).join("|"));return ph.apply(this,arguments);};
    var hg=window.homeDrillGo;window.homeDrillGo=function(lv){window.__diveLog.push("hDG:"+lv+":"+((new Error()).stack||"").split("\\n").slice(2,6).join("|"));return hg.apply(this,arguments);};
  })()`);

  // compute client point for P06 centroid
  async function pt() {
    return page.eval(`(function(){
      var svg=document.getElementById('mp-map-svg');var r=svg.getBoundingClientRect();
      var G=HX.mapGeom?HX.mapGeom():(window.mpGeom?mpGeom():null);
      var c=(window.GEO_SHAPES&&GEO_SHAPES.P06&&GEO_SHAPES.P06.c)||[480,500];
      var s=MP_FIT*MP_VIEW.z;
      var x=MP_VW/2+MP_VIEW.px+(c[0]-G.W/2)*s, y=MP_VH/2+MP_VIEW.py+(c[1]-G.H/2)*s;
      return {x:r.left+x/MP_VW*r.width,y:r.top+y/MP_VH*r.height};
    })()`);
  }
  async function wheel(dy, n) {
    for (let i = 0; i < n; i++) {
      const has = await page.eval("!!document.getElementById('mp-map-svg')");
      if (!has) break;
      const p = await pt();
      await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: p.x, y: p.y, deltaX: 0, deltaY: dy });
      await sleep(45);
    }
  }
  // zoom in a little, verify zoom text grows & no dive yet
  await wheel(-260, 1);
  await sleep(350);
  const z1 = await page.eval(`({z:MP_VIEW.z,txt:(document.getElementById('mp-zoom-val')||{}).textContent,drill:!!document.getElementById('gd-map-svg'),lv:typeof _homeDrillLv!=='undefined'?_homeDrillLv:-1})`);
  ok("wheel zooms entry map in", z1.z > 1.2 && !z1.drill, z1);

  // keep zooming to cross 3.05 -> auto dive into province drill
  await wheel(-300, 4);
  await sleep(800);
  const d1 = await page.eval(`({drill:!!document.getElementById('gd-map-svg'),nap:!!document.getElementById('mp-map-svg'),lv:typeof _homeDrillLv!=='undefined'?_homeDrillLv:-1,k:typeof _homePick!=='undefined'?_homePick:'',dz:window.HX&&HX.drill&&HX.drill.viewScale?HX.drill.viewScale():0})`);
  ok("zooming past threshold auto-dives into province drill", d1.drill && !d1.nap && d1.lv === 1 && d1.k === "P06", d1);

  // inside drill: zoom in at center until auto-dive to lv2 then lv3
  async function drillPt() {
    return page.eval(`(function(){
      var svg=document.getElementById('gd-map-svg');if(!svg)return {x:0,y:0,n:null};
      var r=svg.getBoundingClientRect();
      var lbs=svg.querySelectorAll('.gd-lblg');var el=null;
      for(var i=0;i<lbs.length;i++){var b=lbs[i].getBoundingClientRect();if(b.width>4&&b.height>4&&b.left>r.left&&b.right<r.right&&b.top>r.top&&b.bottom<r.bottom){el=lbs[i];break;}}
      if(el){var q=el.getBoundingClientRect();return {x:q.left+q.width/2,y:q.top+q.height/2,n:el.getAttribute('data-n')};}
      return {x:r.left+r.width/2,y:r.top+r.height/2,n:null};
    })()`);
  }
  async function dwheel(dy, n) {
    for (let i = 0; i < n; i++) {
      const has = await page.eval("!!document.getElementById('gd-map-svg')");
      if (!has) break;
      const p = await drillPt();
      await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: p.x, y: p.y, deltaX: 0, deltaY: dy });
      await sleep(60);
    }
  }
  await dwheel(-280, 5);
  await sleep(900);
  const d2 = await page.eval(`({drill:!!document.getElementById('gd-map-svg'),lv:_homeDrillLv,z:HX.drill.viewScale()})`);
  ok("drill wheel zoom auto-dives to city level", d2.drill && d2.lv >= 2, d2);
  const lv2 = d2.lv;
  if (lv2 < 3) {
    await dwheel(-280, 5);
    await sleep(900);
  }
  const d3 = await page.eval(`({drill:!!document.getElementById('gd-map-svg'),lv:_homeDrillLv,z:HX.drill.viewScale()})`);
  ok("drill wheel zoom reaches county level", d3.drill && d3.lv === 3, d3);

  // reverse zoom back out
  await sleep(1200);
  await dwheel(300, 1); // exit lv3 -> lv2
  await sleep(1100);
  const r1 = await page.eval(`({drill:!!document.getElementById('gd-map-svg'),lv:_homeDrillLv,nap:!!document.getElementById('mp-map-svg')})`);
  ok("zooming out exits one level back", r1.drill && r1.lv === 2, r1);
  await dwheel(300, 1);
  await sleep(1100);
  const r2 = await page.eval(`({drill:!!document.getElementById('gd-map-svg'),lv:_homeDrillLv,nap:!!document.getElementById('mp-map-svg')})`);
  ok("zooming out exits to province level", (r2.drill && r2.lv === 1), r2);
  await dwheel(300, 1);
  await sleep(1100);
  const r3 = await page.eval(`({drill:!!document.getElementById('gd-map-svg'),nap:!!document.getElementById('mp-map-svg'),lv:_homeDrillLv,z:MP_VIEW.z,mode:document.getElementById('mp-map-svg')?document.getElementById('mp-map-svg').getAttribute('data-mode'):''})`);
  ok("zooming out from province returns to national interactive map", r3.nap && !r3.drill && r3.mode === "pick", r3);
  const st = () => page.eval("({svg:!!document.getElementById('mp-map-svg'),gd:!!document.getElementById('gd-map-svg'),lv:_homeDrillLv,z:MP_VIEW.z})");
  console.error(out.join("\n"));
  console.error("AFTER-R3", JSON.stringify(await st()), JSON.stringify(await page.eval("window.__diveLog.slice(-8)")));

  // zoom buttons
  await page.eval("mpResetView()");
  await sleep(600);
  console.error("AFTER-RESET1", JSON.stringify(await st()));
  await page.eval("(document.querySelectorAll('.mp-bar-entry .mp-zooms button')[1]||{click:function(){}}).click()");
  await sleep(450);
  console.error("AFTER-PLUS", JSON.stringify(await st()));
  const zb = await page.eval(`({z:MP_VIEW.z,txt:(document.getElementById('mp-zoom-val')||{}).textContent})`);
  ok("entry zoom-in button works", zb.z > 1.25, zb);
  await page.eval("mpResetView()");
  await sleep(600);
  console.error("AFTER-RESET2", JSON.stringify(await st()));
  const zr = await page.eval(`MP_VIEW.z`);
  ok("reset returns to 1x", zr === 1, zr);

  // direct click on region still selects province
  const pre = await page.eval("({svg:!!document.getElementById('mp-map-svg'),gd:!!document.getElementById('gd-map-svg'),step:_startStep,lv:_homeDrillLv})");
  console.error("PRE-CLICK", JSON.stringify(pre));
  const clicked = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg');
    var p=svg.querySelector('.mp-reg[data-k="P08"]');if(!p)return false;
    p.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    return true;
  })()`);
  await sleep(250);
  const k2 = await page.eval(`({k:_homePick,lv:_homeDrillLv,drill:!!document.getElementById('gd-map-svg')})`);
  ok("clicking a province label/region still selects and drills", clicked && k2.k === "P08" && k2.drill, k2);

  // errors
  const errs = page.errors||[];
  ok("no page errors", !errs || errs.length === 0, errs);
  console.log(out.join("\n"));
  console.log("SUMMARY", out.every((x) => x.startsWith("OK")) ? "ALL OK" : "FAILED");
}
