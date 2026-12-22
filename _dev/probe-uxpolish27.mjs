// 体验打磨第二十七批：世界地图小国透明外扩命中（390 窄屏仍能点中小疆域）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function openWorld(page) {
  await page.eval("(function(){try{closeScreen();G.screen='intl';render();if(HX.intl&&HX.intl.setView)HX.intl.setView('world');}catch(e){}return true;})()");
  await sleep(80);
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

  /* A. 桌面：每个非本国 g.nd 建 .wm-hit 透明外扩层，轮廓与 wm-terr 一致且不参与可访问控件树 */
  await openWorld(page);
  const A = await page.eval(`(function(){
    var nds=document.querySelectorAll('#app .wm-svg g.nd[data-id]'),tot=0,own=0,mismatch=0,noHit=0,badAttr=0,peOk=0,sw=[];
    for(var i=0;i<nds.length;i++){
      var g=nds[i];
      if(g.getAttribute('data-id')==='own'){own++;continue;}
      tot++;
      var terr=g.querySelector('.wm-terr'),hit=g.querySelector('.wm-hit');
      if(!hit){noHit++;continue;}
      if(terr&&terr.getAttribute('d')!==hit.getAttribute('d'))mismatch++;
      var cs=getComputedStyle(hit);
      if(cs.pointerEvents!=='none')peOk++;
      sw.push(parseFloat(cs.strokeWidth)||0);
      if(hit.hasAttribute('onclick')||hit.hasAttribute('tabindex')||hit.getAttribute('role'))badAttr++;
    }
    return {tot:tot,own:own,noHit:noHit,mismatch:mismatch,badAttr:badAttr,peOk:peOk,
      swMin:Math.min.apply(null,sw),swMax:Math.max.apply(null,sw),
      docW:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk(A.tot >= 30 && A.own === 1 && A.noHit === 0 && A.mismatch === 0 && A.badAttr === 0 && A.peOk === A.tot
      && A.swMin >= 12 && A.swMax <= 20 && A.docW <= A.iw + 1,
    "桌面世界地图全部国家有透明外扩命中层，轮廓一致且不参与按钮语义", A);

  /* B. 390 窄屏：小国真边界向海侧外扩 4px 处仍命中本国节点（邻国方向被邻国覆盖属正常） */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await openWorld(page);
  await sleep(120);
  const B = await page.eval(`(function(){
    var svg=document.querySelector('#app .wm-svg'); if(!svg)return {noSvg:true};
    function inFill(terr,x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=terr.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return terr.isPointInFill(p);}catch(e){return false;}}
    var nds=svg.querySelectorAll('g.nd[data-id]'),small=0,pts=0,hit=0,neighbor=0,openMiss=0,blocked=0,miss=[],iw=window.innerWidth,ih=window.innerHeight;
    for(var i=0;i<nds.length;i++){
      var g=nds[i];
      if(g.getAttribute('data-id')==='own')continue;
      var terr=g.querySelector('.wm-terr'); if(!terr)continue;
      try{terr.scrollIntoView({block:'center'});}catch(e){}
      var r=terr.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      if(!(r.width<42||r.height<42))continue;
      small++;
      var cands=[[0.5,0.5],[0.35,0.5],[0.65,0.5],[0.5,0.35],[0.5,0.65],[0.3,0.35],[0.7,0.65]];
      var inside=[];
      for(var c=0;c<cands.length&&inside.length<2;c++){
        var px=r.left+r.width*cands[c][0],py=r.top+r.height*cands[c][1];
        if(px<2||px>iw-2||py<2||py>ih-2)continue;
        if(inFill(terr,px,py))inside.push([px,py]);
      }
      for(var q=0;q<inside.length;q++){
        var ox=inside[q][0],oy=inside[q][1];
        for(var d=0;d<8;d++){
          var a=d*Math.PI/4,ux=Math.cos(a),uy=Math.sin(a),bx=null,by=null;
          for(var s=1;s<=70;s++){
            var tx=ox+ux*s,ty=oy+uy*s;
            if(!inFill(terr,tx,ty)){bx=ox+ux*(s-1);by=oy+uy*(s-1);break;}
          }
          if(bx===null)continue;
          var qx=bx+ux*4,qy=by+uy*4;
          if(qx<0||qx>iw||qy<0||qy>ih)continue;
          var el=document.elementFromPoint(qx,qy);
          if(!el)continue;
          var inSvg=svg.contains(el);
          if(!inSvg){blocked++;continue;}
          pts++;
          var ow=el.closest?el.closest('g.nd'):null;
          if(ow===g)hit++;
          else if(ow)neighbor++;
          else{openMiss++;if(miss.length<4)miss.push({id:g.getAttribute('data-id'),x:Math.round(qx),y:Math.round(qy),el:el.tagName+'.'+String(el.getAttribute('class')||'').slice(0,16)});}
        }
      }
    }
    return {small:small,pts:pts,hit:hit,neighbor:neighbor,openMiss:openMiss,blocked:blocked,miss:miss,
      ratio:pts?hit/pts:0,docW:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk(B.small >= 5 && B.pts >= 12 && B.openMiss === 0 && B.ratio >= 0.55 && B.docW <= B.iw + 1,
    "390 窄屏小国在外扩 4px 处海侧仍命中本国节点", B);

  /* C. 390 点透明外扩区域真实选中该国：sel 写入、切列表看详情、回世界地图该国唯一高亮 */
  const prep = await page.eval(`(function(){
    var svg=document.querySelector('#app .wm-svg'); if(!svg)return {ok:false};
    function inFill(terr,x,y){try{var p=svg.createSVGPoint();p.x=x;p.y=y;var m=terr.getScreenCTM();if(!m)return false;p=p.matrixTransform(m.inverse());return terr.isPointInFill(p);}catch(e){return false;}}
    var nds=svg.querySelectorAll('g.nd[data-id]'),iw=window.innerWidth,ih=window.innerHeight;
    for(var i=0;i<nds.length;i++){
      var g=nds[i];
      if(g.getAttribute('data-id')==='own')continue;
      var terr=g.querySelector('.wm-terr'); if(!terr)continue;
      try{terr.scrollIntoView({block:'center'});}catch(e){}
      var r=terr.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      if(!(r.width<42||r.height<42))continue;
      var cx=r.left+r.width/2,cy=r.top+r.height/2;
      if(cx<2||cx>iw-2||cy<2||cy>ih-2||!inFill(terr,cx,cy))continue;
      for(var d=0;d<8;d++){
        var a=d*Math.PI/4,ux=Math.cos(a),uy=Math.sin(a),bx=null,by=null;
        for(var s=1;s<=70;s++){
          var tx=cx+ux*s,ty=cy+uy*s;
          if(!inFill(terr,tx,ty)){bx=cx+ux*(s-1);by=cy+uy*(s-1);break;}
        }
        if(bx===null)continue;
        var qx=bx+ux*4,qy=by+uy*4;
        if(qx<0||qx>iw||qy<0||qy>ih)continue;
        var el=document.elementFromPoint(qx,qy);
        if(el&&el.closest&&el.closest('g.nd')===g&&!el.classList.contains('wm-terr')){
          var tt=g.querySelector('title'),nm=tt?(tt.textContent||'').split('·')[0].trim():'';
          window.__p27={id:g.getAttribute('data-id'),el:el,name:nm};
          return {ok:true,id:g.getAttribute('data-id'),tag:el.tagName,cls:String(el.getAttribute('class')||''),name:nm};
        }
      }
    }
    return {ok:false};
  })()`);
  if (prep.ok) {
    await page.eval("(function(){window.__p27.el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return true;})()");
    await sleep(160);
  }
  const C = await page.eval(`(function(){
    if(!window.__p27)return {no:true};
    var id=window.__p27.id,nm=window.__p27.name;
    var I=(HX.intl&&HX.intl.ensure)?HX.intl.ensure(G):null;
    var appTxt=document.getElementById('app').textContent||'';
    var res={id:id,sel:I?I.sel:null,view:I&&I.ui?I.ui.view:'',detail:!!document.getElementById('itl-detail'),
      hasName:!!nm&&appTxt.indexOf(nm)>=0};
    try{if(HX.intl&&HX.intl.setView)HX.intl.setView('world');}catch(e){}
    var terr=document.querySelector('#app .wm-svg g.nd[data-id="'+id+'"] .wm-terr');
    res.terr=!!terr; res.on=terr?terr.classList.contains('on'):false;
    res.onCount=document.querySelectorAll('#app .wm-svg .wm-terr.on').length;
    return res;
  })()`);
  chk(prep.ok && !C.no && C.sel === C.id && C.view === "list" && C.hasName && C.terr && C.on && C.onCount === 1,
    "390 点透明外扩层可真实选中该国、切详情、回世界地图唯一高亮", { prep, C });

  /* D. 列表视图仍正常、无残留错误 */
  await page.send("Emulation.clearDeviceMetricsOverride");
  await openWorld(page);
  const D = await page.eval(`(function(){try{if(HX.intl&&HX.intl.setView)HX.intl.setView('list');}catch(e){}var app=document.getElementById('app');return {cards:app.querySelectorAll('.country, .cty-card, .itl-card').length,len:app.innerHTML.length,docW:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
  chk(D.len > 500 && D.docW <= D.iw + 1, "世界地图外扩层不影响其它视图且无溢出", D);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish27 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
