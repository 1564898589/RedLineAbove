// 体验打磨第四十批：区域执行地图小省热区扩边 + 家庭走势单点标签居中与12年窗口说明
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
  await page.waitFor("G && G.world && window.HX && HX.policy && HX.hh");

  for (const [w, h, tag] of [[1280, 900, "桌面"], [390, 844, "窄屏"]]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(140);
    const R = await page.eval(`(async function(){
      var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
      try{closeScreen();}catch(e){}
      openScreen('policy'); await wait(240);
      var svg=document.querySelector('svg[aria-label="区域执行地图"]');
      if(!svg) return {err:'no svg'};
      svg.scrollIntoView({block:'center'}); await wait(170);
      var vor=function(e){var oc=e.getAttribute('onclick')||'';var q=oc.indexOf('uiPickRegion');return q<0?'':oc.slice(oc.indexOf("'",q)+1,oc.indexOf("'",oc.indexOf("'",q)+1));};
      var hits=svg.querySelectorAll('.mp-hit');
      var arr=[], mismatch=0, minSw=999, orderAreas=[], visByName={}, strokeOnly=true;
      var vg=svg.querySelectorAll('g[onclick*="uiPickRegion"]');
      for(var i=0;i<vg.length;i++){
        var p=vg[i].querySelector('path:not(.mp-hit),rect');
        if(p){var nm=vor(vg[i]); if(nm) visByName[nm]={d:p.getAttribute('d')||'',r:vg[i].getBoundingClientRect()};}
      }
      for(var i=0;i<hits.length;i++){
        var hp=hits[i], hg=hp.closest('g[onclick]'), nm=hg?vor(hg):'';
        var vp=visByName[nm];
        if(!vp||vp.d!==hp.getAttribute('d')) mismatch++;
        var cs=getComputedStyle(hp); var sw=parseFloat(cs.strokeWidth)||0; if(sw<minSw) minSw=sw;
        if(cs.pointerEvents!=='stroke'||cs.fill!=='none') strokeOnly=false;
        arr.push({n:nm,sw:sw,w:Math.round(vp?vp.r.width:0),h:Math.round(vp?vp.r.height:0)});
      }
      if(window.MAP_REGIONS&&window.GEO_SHAPES){
        for(var i=0;i<hits.length;i++){var hg=hits[i].closest('g[onclick]'),nm=vor(hg),m=(window.MAP_REGIONS||[]).filter(function(x){return x.n===nm;})[0];orderAreas.push(m&&GEO_SHAPES[m.k]?(GEO_SHAPES[m.k].a||0):0);}
      }
      var sorted=true; for(var i=1;i<orderAreas.length;i++) if(orderAreas[i]>orderAreas[i-1]+1) sorted=false;
      var bySize=arr.slice().sort(function(a,b){return Math.min(a.w,a.h)-Math.min(b.w,b.h)||(a.w*a.h-b.w*b.h);});
      var small=bySize[0]||{};
      // 统计真实元素命中：每个省轮廓外 4px 的点是否仍命中该省热区
      function inFill(p,x,y){try{var pt=svg.createSVGPoint();pt.x=x;pt.y=y;var m=p.getScreenCTM();if(!m)return false;pt=pt.matrixTransform(m.inverse());return p.isPointInFill(pt);}catch(e){return false;}}
      var iw=innerWidth, ih=innerHeight, pts=0, ownHit=0, tested=0, outsideHitSample=null;
      var smallN=0, smallOk=0, smallList=[];
      var names=Object.keys(visByName);
      for(var ni=0;ni<names.length;ni++){
        var nm=names[ni], vp=visByName[nm], vis=null;
        var gs=svg.querySelectorAll('g[onclick*="uiPickRegion"]');
        for(var gi=0;gi<gs.length;gi++){if(vor(gs[gi])===nm){vis=gs[gi].querySelector('path:not(.mp-hit)');break;}}
        if(!vis)continue;
        var vr=vis.getBoundingClientRect(); if(vr.width<1||vr.height<1)continue;
        var cx=vr.left+vr.width/2, cy=vr.top+vr.height/2;
        if(cx<2||cx>iw-2||cy<2||cy>ih-2||!inFill(vis,cx,cy))continue;
        tested++;
        var any=false;
        for(var d=0;d<8;d++){
          var a=d*Math.PI/4, ux=Math.cos(a), uy=Math.sin(a), bx=null, by=null;
          for(var s=1;s<=70;s++){var tx=cx+ux*s,ty=cy+uy*s;if(!inFill(vis,tx,ty)){bx=cx+ux*(s-1);by=cy+uy*(s-1);break;}}
          if(bx===null)continue;
          var qx=bx+ux*4, qy=by+uy*4;
          if(qx<2||qx>iw-2||qy<2||qy>ih-2)continue;
          var el=document.elementFromPoint(qx,qy); if(!el||!svg.contains(el))continue;
          var gy=el.closest?el.closest('g[onclick]'):null; var gn=gy?vor(gy):'';
          pts++; if(gn===nm){ownHit++; any=true; if(!outsideHitSample) outsideHitSample={n:nm,x:Math.round(qx),y:Math.round(qy)};}
        }
        if(nm===small.n) small.expanded=any;
        if(Math.min(vr.width,vr.height) < 32){
          smallN++; if(any) smallOk++; smallList.push({n:nm,w:Math.round(vr.width),h:Math.round(vr.height),ok:any});
        }
      }
      var innerTested=0, innerOwn=0, innerMiss=[], innerMinDepth=999, innerSample=null;
      var gs2=svg.querySelectorAll('g[onclick*="uiPickRegion"]');
      for(var ni2=0; ni2<names.length; ni2++){
        var nm2=names[ni2], vis2=null;
        for(var gi2=0; gi2<gs2.length; gi2++){ if(vor(gs2[gi2])===nm2){ vis2=gs2[gi2].querySelector('path:not(.mp-hit),rect'); break; } }
        if(!vis2) continue;
        var vr2=vis2.getBoundingClientRect();
        if(vr2.width<1||vr2.height<1) continue;
        var m2=vis2.getScreenCTM(); if(!m2) continue;
        var inv2=m2.inverse(), pt2=svg.createSVGPoint();
        var inF2=function(x,y){ pt2.x=x; pt2.y=y; return vis2.isPointInFill(pt2.matrixTransform(inv2)); };
        var best=-1, bx2=null, by2=null;
        var gx=Math.max(1,Math.floor(vr2.left)), gx1=Math.min(iw-2,Math.ceil(vr2.right));
        var gy=Math.max(1,Math.floor(vr2.top)), gy1=Math.min(ih-2,Math.ceil(vr2.bottom));
        for(var sx=gx+2; sx<=gx1; sx+=4){
          for(var sy=gy+2; sy<=gy1; sy+=4){
            if(!inF2(sx,sy)) continue;
            var md=999;
            for(var d2=0; d2<8; d2++){
              var a2=d2*Math.PI/4, ux2=Math.cos(a2), uy2=Math.sin(a2);
              for(var s2=1; s2<=60; s2++){ if(!inF2(sx+ux2*s2,sy+uy2*s2)){ if(s2-1<md)md=s2-1; break; } }
            }
            if(md>best){ best=md; bx2=sx; by2=sy; }
          }
        }
        if(bx2===null){ innerMiss.push({n:nm2,why:'no inner sample'}); continue; }
        innerTested++; if(best<innerMinDepth) innerMinDepth=best;
        var el2=document.elementFromPoint(bx2,by2), gy2=el2&&el2.closest?el2.closest('g[onclick]'):null, gn2=gy2?vor(gy2):'';
        if(gn2===nm2) innerOwn++; else innerMiss.push({n:nm2,depth:best,got:gn2,x:Math.round(bx2),y:Math.round(by2)});
        if(!innerSample || nm2==='东澜省') innerSample={n:nm2,x:Math.round(bx2),y:Math.round(by2)};
      }
      return {n:hits.length,mismatch:mismatch,minSw:minSw,strokeOnly:strokeOnly,sorted:sorted,small:small,tested:tested,pts:pts,ownHit:ownHit,
        innerTested:innerTested,innerOwn:innerOwn,innerMiss:innerMiss,innerMinDepth:innerMinDepth,innerSample:innerSample,
        smallN:smallN,smallOk:smallOk,smallList:smallList,
        ratio:pts?Math.round(ownHit/pts*1000)/1000:0,sample:outsideHitSample,
        svg:{w:Math.round(svg.getBoundingClientRect().width),h:Math.round(svg.getBoundingClientRect().height)},
        labels:svg.querySelectorAll('text').length};
    })()`);
    chk(!R.err && R.n === 32 && R.mismatch === 0 && R.minSw >= 10 && R.strokeOnly && R.sorted && R.labels >= 32,
      tag + "区域执行地图 32 省均有同轮廓描边热区，热区按省域面积从大到小叠放", R);
    chk(!R.err && R.small && R.small.n && R.small.expanded && R.tested >= 28 && R.pts >= 80 && R.ratio >= 0.45
      && R.smallN >= 6 && R.smallOk >= Math.ceil(R.smallN * 0.85),
      tag + "区域执行地图轮廓外 4px 多数命中本省热区（小省可点范围扩大）", R);
    chk(!R.err && R.innerTested === 32 && R.innerOwn === 32 && R.innerMiss.length === 0,
      tag + "区域执行地图 32 省内部最深处点击仍命中本省（热区不抢邻省内部点击）", R);
    if (!R.err && R.small && R.small.n && R.sample) {
      await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: R.sample.x, y: R.sample.y, button: "left", clickCount: 1 });
      await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: R.sample.x, y: R.sample.y, button: "left", clickCount: 1 });
      await sleep(180);
      const S = await page.eval(`(function(){var sc=document.querySelector('.screen');var t=sc?sc.innerText:'';var on=document.querySelector('.polx-maprow.on');return {ok:t.indexOf(${JSON.stringify(R.sample.n)} + ' · 各项政策落实情况')>=0,row:on?on.textContent.slice(0,20):''};})()`);
      chk(S.ok && S.row.indexOf(R.sample.n) >= 0,
        tag + "真实点击小省轮廓外热区选中该省并显示落实原因", { name: R.sample.n, S });
    }
    if (!R.err && R.innerSample) {
      await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: R.innerSample.x, y: R.innerSample.y, button: "left", clickCount: 1 });
      await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: R.innerSample.x, y: R.innerSample.y, button: "left", clickCount: 1 });
      await sleep(180);
      const I = await page.eval(`(function(){var sc=document.querySelector('.screen');var t=sc?sc.innerText:'';var on=document.querySelector('.polx-maprow.on');return {ok:t.indexOf(${JSON.stringify(R.innerSample.n)} + ' · 各项政策落实情况')>=0,row:on?on.textContent.slice(0,20):''};})()`);
      chk(I.ok && I.row.indexOf(R.innerSample.n) >= 0,
        tag + "真实点击大省内部最深处选中本省（不误选邻省）", { name: R.innerSample.n, I });
    }
  }

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(120);
  const A = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    try{closeScreen();}catch(e){}
    openScreen('hh'); await wait(220);
    var svg=document.querySelector('.hh-trend svg'); if(!svg) return {err:'no svg'};
    var dot=svg.querySelector('circle'), texts=svg.querySelectorAll('text'), lab=null;
    for(var i=0;i<texts.length;i++){if(/年/.test(texts[i].textContent))lab=texts[i];}
    return {n:svg.getAttribute('data-n'),dotX:dot?parseFloat(dot.getAttribute('cx')):null,
      labX:lab?parseFloat(lab.getAttribute('x')):null,labA:lab?lab.getAttribute('text-anchor'):'',labT:lab?lab.textContent:''};
  }catch(e){return {err:String(e)};}})()`);
  chk(!A.err && A.n === "1" && A.dotX !== null && Math.abs(A.dotX - A.labX) <= 1.5 && A.labA === "middle" && /年/.test(A.labT),
    "首年单点基线图年份标签与数据点居中对齐", A);

  const B = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    G.year=24;
    var H=HX.hh.ensure(G), sel=H.sel, pack=H.prov[sel], arr=[];
    for(var y=1;y<=24;y++) arr.push({y:y,inc:6000+y*120,sat:58+Math.min(20,y/2)});
    pack.hist=arr;
    try{closeScreen();}catch(e){}
    openScreen('hh'); await wait(180);
    var svgs=document.querySelectorAll('.hh-trend svg'), s0=svgs[0];
    if(!s0) return {err:'no chart'};
    var head=document.querySelector('.hh-trend-h')?document.querySelector('.hh-trend-h').textContent:'';
    var txt=s0.textContent||'';
    return {head:head,n:s0.getAttribute('data-n'),first:s0.getAttribute('data-first'),last:s0.getAttribute('data-last'),
      dots:s0.querySelectorAll('circle').length,texts:txt.slice(0,120)};
  }catch(e){return {err:String(e)};}})()`);
  chk(!B.err && B.n === "12" && B.first === "2012" && B.last === "2023" && B.dots === 12
    && /最近 12 年/.test(B.head) && /共保留 24 年/.test(B.head) && /2012 年/.test(B.texts) && /2023 年/.test(B.texts),
    "家庭走势保留24年历史时明确说明仅展示最近12年并画出最近12年点", B);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish40 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
