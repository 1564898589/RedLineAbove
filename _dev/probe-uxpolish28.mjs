// 体验打磨第二十八批：全国地图省域透明外扩命中（390 窄屏仍能点中小省）+ 悬停目标一致
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function openMap(page) {
  await page.eval("(function(){try{closeScreen();G.mapSel=null;G.screen='map';render();}catch(e){}return true;})()");
  await sleep(120);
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

  /* A. 桌面：每个省 .mp-reg 前有同轮廓的透明 .mp-hit 命中层，无按钮语义、不参与 tab */
  await openMap(page);
  const A = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return {noSvg:true};
    var regs=svg.querySelectorAll('path.mp-reg'),hits=svg.querySelectorAll('path.mp-hit'),tot=regs.length;
    var noHit=0,mismatch=0,badAttr=0,peOk=0,sw=[],byK={};
    for(var h=0;h<hits.length;h++)byK[hits[h].getAttribute('data-k')]=hits[h];
    for(var i=0;i<regs.length;i++){
      var r=regs[i],k=r.getAttribute('data-k'),hit=byK[k];
      if(!hit){noHit++;continue;}
      if(hit.getAttribute('d')!==r.getAttribute('d'))mismatch++;
      var cs=getComputedStyle(hit);
      if(cs.pointerEvents!=='none')peOk++;
      sw.push(parseFloat(cs.strokeWidth)||0);
      if(hit.hasAttribute('tabindex')||hit.getAttribute('role')||hit.hasAttribute('aria-label')||hit.getAttribute('aria-hidden')!=='true')badAttr++;
    }
    return {tot:tot,hits:hits.length,noHit:noHit,mismatch:mismatch,badAttr:badAttr,peOk:peOk,
      swMin:Math.min.apply(null,sw),swMax:Math.max.apply(null,sw),
      docW:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk(!A.noSvg && A.tot >= 30 && A.hits === A.tot && A.noHit === 0 && A.mismatch === 0 && A.badAttr === 0 && A.peOk === A.tot
      && A.swMin >= 16 && A.swMax <= 24 && A.docW <= A.iw + 1,
    "桌面全国地图全部省有透明外扩命中层，轮廓一致且不参与按钮语义", A);

  /* B. 390：小省真边界外扩 6px 处仍命中本国（开放方向 0 漏点，邻省覆盖正常） */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await openMap(page);
  await sleep(120);
  const B = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return {noSvg:true};
    function inFill(el,x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=el.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return el.isPointInFill(p);}catch(e){return false;}}
    var regs=svg.querySelectorAll('path.mp-reg'),small=0,pts=0,hit=0,neighbor=0,openMiss=0,blocked=0,miss=[],iw=window.innerWidth,ih=window.innerHeight;
    for(var i=0;i<regs.length;i++){
      var r=regs[i],r0=r.getBoundingClientRect();
      if(!r0.width||!r0.height)continue;
      if(!(r0.width<42||r0.height<42))continue;
      small++;
      var k=r.getAttribute('data-k'),cands=[[0.5,0.5],[0.35,0.5],[0.65,0.5],[0.5,0.35],[0.5,0.65],[0.3,0.35],[0.7,0.65]],inside=[];
      for(var c=0;c<cands.length&&inside.length<2;c++){
        var px=r0.left+r0.width*cands[c][0],py=r0.top+r0.height*cands[c][1];
        if(px<2||px>iw-2||py<2||py>ih-2)continue;
        if(inFill(r,px,py))inside.push([px,py]);
      }
      for(var q=0;q<inside.length;q++){
        var ox=inside[q][0],oy=inside[q][1];
        for(var d=0;d<8;d++){
          var a=d*Math.PI/4,ux=Math.cos(a),uy=Math.sin(a),bx=null,by=null;
          for(var s=1;s<=60;s++){
            var tx=ox+ux*s,ty=oy+uy*s;
            if(!inFill(r,tx,ty)){bx=ox+ux*(s-1);by=oy+uy*(s-1);break;}
          }
          if(bx===null)continue;
          var qx=bx+ux*6,qy=by+uy*6;
          if(qx<0||qx>iw||qy<0||qy>ih)continue;
          var el=document.elementFromPoint(qx,qy);
          if(!el)continue;
          if(!svg.contains(el)){blocked++;continue;}
          pts++;
          var own=el.closest?el.closest('path.mp-hit, path.mp-reg'):null;
          var ok=own&&own.getAttribute('data-k')===k;
          if(ok)hit++;
          else if(own)neighbor++;
          else{openMiss++;if(miss.length<4)miss.push({k:k,x:Math.round(qx),y:Math.round(qy),el:el.tagName+'.'+String(el.getAttribute('class')||'').slice(0,18)});}
        }
      }
    }
    return {small:small,pts:pts,hit:hit,neighbor:neighbor,openMiss:openMiss,blocked:blocked,miss:miss,
      ratio:pts?hit/pts:0,docW:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk(B.small >= 5 && B.pts >= 12 && B.openMiss === 0 && B.hit >= 80 && B.ratio >= 0.45 && B.docW <= B.iw + 1,
    "390 窄屏小省在外扩 6px 处开放方向仍命中该省或无漏点", B);

  /* C. 390 点外扩命中层真实进入该省，可退回全国 */
  const prep = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return {ok:false};
    function inFill(el,x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=el.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return el.isPointInFill(p);}catch(e){return false;}}
    var regs=svg.querySelectorAll('path.mp-reg'),iw=window.innerWidth,ih=window.innerHeight;
    for(var i=0;i<regs.length;i++){
      var r=regs[i],r0=r.getBoundingClientRect();
      if(!r0.width||!r0.height)continue;
      if(!(r0.width<42||r0.height<42))continue;
      var k=r.getAttribute('data-k');
      var cx=r0.left+r0.width/2,cy=r0.top+r0.height/2;
      if(cx<2||cx>iw-2||cy<2||cy>ih-2||!inFill(r,cx,cy))continue;
      for(var d=0;d<8;d++){
        var a=d*Math.PI/4,ux=Math.cos(a),uy=Math.sin(a),bx=null,by=null;
        for(var s=1;s<=60;s++){
          var tx=cx+ux*s,ty=cy+uy*s;
          if(!inFill(r,tx,ty)){bx=cx+ux*(s-1);by=cy+uy*(s-1);break;}
        }
        if(bx===null)continue;
        var qx=bx+ux*6,qy=by+uy*6;
        if(qx<0||qx>iw||qy<0||qy>ih)continue;
        var el=document.elementFromPoint(qx,qy);
        if(el&&el.classList&&el.classList.contains('mp-hit')&&el.getAttribute('data-k')===k){
          var rg=(typeof regionByKey==='function')?regionByKey(k):null;
          window.__p28={k:k,el:el,qx:qx,qy:qy,name:rg&&rg.n?rg.n:''};
          return {ok:true,k:k,x:Math.round(qx),y:Math.round(qy)};
        }
      }
    }
    return {ok:false};
  })()`);
  if (prep.ok) {
    await page.eval(`(function(){window.__p28.el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return true;})()`);
    await sleep(180);
  }
  const C = await page.eval(`(function(){
    if(!window.__p28)return {no:true};
    var k=window.__p28.k,nm=window.__p28.name;
    var msel=G.mapSel&&G.mapSel.k;
    var appTxt=document.getElementById('app').textContent||'';
    var res={k:k,mapSelK:msel,hasName:!!nm&&appTxt.indexOf(nm)>=0};
    try{mapGo(0);}catch(e){}
    return res;
  })()`);
  await sleep(160);
  const C2 = await page.eval(`(function(){var svg=document.getElementById('mp-map-svg');return {svg:!!svg,regs:svg?svg.querySelectorAll('path.mp-reg').length:0};})()`);
  chk(prep.ok && !C.no && C.mapSelK === C.k && C.hasName && C2.svg && C2.regs >= 30,
    "390 点省域外扩层真实进入该省详情，可退回全国", { prep, C, C2 });

  /* D. 390 悬停在外扩命中层时，该省 .mp-reg 同步高亮（目标优先于坐标） */
  const D = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg'); if(!svg)return {noSvg:true};
    var hit=svg.querySelector('path.mp-hit'); if(!hit)return {noHit:true};
    var k=hit.getAttribute('data-k');
    var r=hit.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
    hit.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y,pointerId:21,pointerType:'mouse'}));
    var hov=null;
    var regs=svg.querySelectorAll('path.mp-reg');
    for(var i=0;i<regs.length;i++)if(regs[i].classList.contains('hov'))hov=regs[i].getAttribute('data-k');
    svg.dispatchEvent(new PointerEvent('pointerleave',{bubbles:false,pointerId:21,pointerType:'mouse'}));
    var after=svg.querySelectorAll('path.mp-reg.hov').length;
    return {k:k,hov:hov,after:after};
  })()`);
  chk(!D.noSvg && !D.noHit && D.hov === D.k && D.after === 0,
    "悬停外扩命中层时对应省高亮，移出后清除", D);

  /* E. 390 全国地图无横向溢出，列表/其它状态无残留 */
  const E = await page.eval(`(function(){return {docW:document.documentElement.scrollWidth,iw:window.innerWidth,regs:document.querySelectorAll('#mp-map-svg path.mp-reg').length};})()`);
  chk(E.docW <= E.iw + 1 && E.regs >= 30, "390 全国地图无横向溢出且省域齐全", E);

  await page.send("Emulation.clearDeviceMetricsOverride");
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish28 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
