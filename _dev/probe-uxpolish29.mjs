// 体验打磨第二十九批：指针捕获后桌面鼠标点击补发（全国地图省域 + 下钻格），拖动不误触
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function resetMap(page) {
  await page.eval("(function(){try{closeScreen();}catch(e){}try{G.mapSel=null;G.screen='map';window.__hxMapDive=null;MP_VIEW.z=1;MP_VIEW.px=0;MP_VIEW.py=0;MP_TGT=null;if(MP_ANIM){cancelAnimationFrame(MP_ANIM);MP_ANIM=null;}render();}catch(e){}return true;})()");
  await sleep(110);
}
async function realClick(page, x, y) {
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
}
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 800));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(80);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await resetMap(page);

  /* A. 桌面：全国地图各省深内部点真实鼠标点击 → 选中该省（不再被指针捕获吞掉） */
  const pts = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return [];
    var regs=svg.querySelectorAll('path.mp-reg'),iw=window.innerWidth,ih=window.innerHeight,out=[];
    for(var i=0;i<regs.length;i++){
      var r=regs[i],b=r.getBoundingClientRect();
      if(!b.width||!b.height)continue;
      function inFill(x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=r.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return r.isPointInFill(p);}catch(e){return false;}}
      var best=null;
      for(var gy=0.12;gy<=0.88;gy+=0.06)for(var gx=0.12;gx<=0.88;gx+=0.06){
        var x=b.left+b.width*gx,y=b.top+b.height*gy;
        if(x<4||x>iw-4||y<4||y>ih-4||!inFill(x,y))continue;
        var el=document.elementFromPoint(x,y);
        if(!(el&&el.classList&&el.classList.contains('mp-hit')))continue;
        var md=999;
        for(var d=0;d<8;d++){
          var a=d*Math.PI/4,ux=Math.cos(a),uy=Math.sin(a),dist=0;
          for(var s=1;s<=45;s++){if(!inFill(x+ux*s,y+uy*s)){dist=s-1;break;}dist=s;}
          if(dist<md)md=dist;
        }
        if(!best||md>best.md)best={x:Math.round(x*10)/10,y:Math.round(y*10)/10,md:md};
      }
      if(best&&best.md>=4)out.push({k:r.getAttribute('data-k'),x:best.x,y:best.y,md:best.md});
    }
    return out;
  })()`);
  let okCnt = 0, wrong = [];
  for (const it of pts) {
    await realClick(page, it.x, it.y);
    await sleep(130);
    const got = await page.eval("(function(){try{return {k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d};}catch(e){return {};}})()");
    await resetMap(page);
    if (got.k === it.k && got.d === 1) okCnt++;
    else wrong.push({ want: it.k, got: got, md: it.md });
  }
  chk(pts.length >= 28 && okCnt >= pts.length - 1,
    "桌面全国地图逐省深内部点真实鼠标点击均选中该省", { total: pts.length, ok: okCnt, wrong: wrong.slice(0, 6) });

  /* A2. 点省后进入该省视图（正文含省名），再退回全国 */
  const a2pt = pts.find(p => p.k === "P03") || pts[0];
  await realClick(page, a2pt.x, a2pt.y);
  await sleep(160);
  const A2 = await page.eval(`(function(){
    var k='${a2pt && a2pt.k}';
    var rg=(typeof regionByKey==='function')?regionByKey(k):null;
    var app=document.getElementById('app').textContent||'';
    var res={k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d,hasName:!!(rg&&rg.n)&&app.indexOf(rg.n)>=0};
    return res;
  })()`);
  await resetMap(page);
  chk(a2pt && A2.k === a2pt.k && A2.d === 1 && A2.hasName, "点击省域后进入该省并显示省名", A2);

  /* B. 桌面：按住在省上拖动平移后松手，不误触进入省 */
  const bpt = pts.find(p => p.md >= 8) || pts[0];
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: bpt.x, y: bpt.y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: bpt.x, y: bpt.y, button: "left", buttons: 1, clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: bpt.x + 40, y: bpt.y + 14, buttons: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: bpt.x + 40, y: bpt.y + 14, button: "left", buttons: 0, clickCount: 1 });
  await sleep(150);
  const B = await page.eval("(function(){try{return {sel:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d,px:MP_VIEW.px,py:MP_VIEW.py,svg:!!document.getElementById('mp-map-svg')};}catch(e){return {};}})()");
  await resetMap(page);
  chk(B.svg && (!B.sel || B.d === 0) && (Math.abs(B.px) > 1 || Math.abs(B.py) > 1), "拖动平移后松手不误触进入省且视图已平移", { bpt, B });

  /* C. 390 窄屏：小省外扩命中区真实鼠标点击进入该省 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await resetMap(page);
  await sleep(110);
  const C0 = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return {noSvg:true};
    function inFill(el,x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=el.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return el.isPointInFill(p);}catch(e){return false;}}
    var regs=svg.querySelectorAll('path.mp-reg'),iw=window.innerWidth,ih=window.innerHeight;
    for(var i=0;i<regs.length;i++){
      var r=regs[i],r0=r.getBoundingClientRect();
      if(!r0.width||!r0.height)continue;
      if(!(r0.width<42||r0.height<42))continue;
      var k=r.getAttribute('data-k'),cx=r0.left+r0.width/2,cy=r0.top+r0.height/2;
      if(cx<2||cx>iw-2||cy<2||cy>ih-2||!inFill(r,cx,cy))continue;
      for(var d=0;d<8;d++){
        var a=d*Math.PI/4,ux=Math.cos(a),uy=Math.sin(a),bx=null,by=null;
        for(var s=1;s<=60;s++){
          var tx=cx+ux*s,ty=cy+uy*s;
          if(!inFill(r,tx,ty)){bx=cx+ux*(s-1);by=cy+uy*(s-1);break;}
        }
        if(bx===null)continue;
        var qx=bx+ux*6,qy=by+uy*6;
        if(qx<2||qx>iw-2||qy<2||qy>ih-2)continue;
        var el=document.elementFromPoint(qx,qy);
        if(el&&el.classList&&el.classList.contains('mp-hit')&&el.getAttribute('data-k')===k){
          return {k:k,x:Math.round(qx),y:Math.round(qy)};
        }
      }
    }
    return {none:true};
  })()`);
  if (!C0.none && !C0.noSvg) {
    await realClick(page, C0.x, C0.y);
    await sleep(160);
  }
  const C = await page.eval("(function(){try{return {k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d};}catch(e){return {};}})()");
  await resetMap(page);
  chk(!C0.none && !C0.noSvg && C.k === C0.k && C.d === 1, "390 小省外扩命中区真实鼠标点击进入该省", { C0, C });

  /* D. 390 触摸轻点省域仍进入该省（修复不破坏触摸） */
  const dpt = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return {none:1};
    var regs=svg.querySelectorAll('path.mp-reg'); if(!regs.length)return {none:2};
    var r=regs[Math.floor(regs.length/2)],b=r.getBoundingClientRect();
    function inFill(x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=r.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return r.isPointInFill(p);}catch(e){return false;}}
    var kk=r.getAttribute('data-k');
    for(var gy=0.2;gy<0.85;gy+=0.06)for(var gx=0.2;gx<0.85;gx+=0.06){
      var x=b.left+b.width*gx,y=b.top+b.height*gy;
      if(x<2||x>window.innerWidth-2||y<2||y>window.innerHeight-90||!inFill(x,y))continue;
      var el=document.elementFromPoint(x,y),h=el&&el.closest?el.closest('path.mp-hit,path.mp-reg'):null;
      if(h&&h.getAttribute('data-k')===kk)return {k:kk,x:x,y:y};
    }
    return {none:3};
  })()`);
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  if (!dpt.none) {
    await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: dpt.x, y: dpt.y, id: 1 }] });
    await sleep(40);
    await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(260);
  }
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  const D = await page.eval("(function(){try{return {k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d};}catch(e){return {};}})()");
  await resetMap(page);
  chk(!dpt.none && D.k === dpt.k && D.d === 1, "390 触摸轻点省域仍进入该省", { dpt, D });

  /* E. 桌面下钻图：真实鼠标点击地市格进入市（不再被指针捕获吞掉） */
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){try{closeScreen();G.mapSel={k:'P06',d:1,city:null,county:null,town:null,village:null};G.screen='map';render();}catch(e){}return true;})()");
  await sleep(260);
  const E0 = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg'); if(!svg)return {noSvg:true};
    var cs=svg.querySelectorAll('.gd-cell[onclick]'),dbg={tot:cs.length,size:0,inview:0};
    for(var i=0;i<cs.length;i++){
      var b=cs[i].getBoundingClientRect();
      if(b.width<10||b.height<10)continue;
      dbg.size++;
      for(var gy=0.2;gy<=0.8;gy+=0.3)for(var gx=0.2;gx<=0.8;gx+=0.3){
        var x=b.left+b.width*gx,y=b.top+b.height*gy;
        if(x<4||y<4||x>window.innerWidth-4||y>window.innerHeight-90)continue;
        dbg.inview++;
        var el=document.elementFromPoint(x,y);
        if(el&&el.closest&&el.closest('.gd-cell[onclick]')===cs[i])return {x:x,y:y,n:cs[i].getAttribute('data-n')};
      }
    }
    return {none:true,dbg:dbg};
  })()`);
  if (!E0.noSvg && !E0.none) {
    await realClick(page, E0.x, E0.y);
    await sleep(200);
  }
  const E = await page.eval("(function(){try{return {city:G.mapSel&&G.mapSel.city,d:G.mapSel&&G.mapSel.d};}catch(e){return {};}})()");
  chk(!E0.noSvg && !E0.none && !!E.city && E.d >= 2, "桌面下钻图真实鼠标点击地市格进入市内", { E0, E });

  /* E2. 下钻图拖动不误触进市 */
  await page.eval("(function(){try{closeScreen();G.mapSel={k:'P06',d:1,city:null,county:null,town:null,village:null};G.screen='map';render();}catch(e){}return true;})()");
  await sleep(240);
  const E2a = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg'); if(!svg)return {noSvg:true};
    var cs=svg.querySelectorAll('.gd-cell[onclick]');
    for(var i=0;i<cs.length;i++){
      var b=cs[i].getBoundingClientRect();
      if(b.width<10||b.height<10)continue;
      for(var gy=0.2;gy<=0.8;gy+=0.3)for(var gx=0.2;gx<=0.8;gx+=0.3){
        var x=b.left+b.width*gx,y=b.top+b.height*gy;
        if(x<4||y<4||x>window.innerWidth-4||y>window.innerHeight-90)continue;
        var el=document.elementFromPoint(x,y);
        if(el&&el.closest&&el.closest('.gd-cell[onclick]')===cs[i])return {x:x,y:y};
      }
    }
    return {none:true};
  })()`);
  let E2 = null;
  if (!E2a.noSvg && !E2a.none) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: E2a.x, y: E2a.y });
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: E2a.x, y: E2a.y, button: "left", buttons: 1, clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: E2a.x + 36, y: E2a.y + 10, buttons: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: E2a.x + 36, y: E2a.y + 10, button: "left", buttons: 0, clickCount: 1 });
    await sleep(180);
    E2 = await page.eval("(function(){try{return {city:G.mapSel&&G.mapSel.city,d:G.mapSel&&G.mapSel.d};}catch(e){return {};}})()");
  }
  chk(!E2a.noSvg && !E2a.none && E2 && !E2.city && E2.d === 1, "下钻图拖动后松手不误触进入市内", { E2a, E2 });

  await page.send("Emulation.clearDeviceMetricsOverride");
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish29 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
