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
      var arr=[], mismatch=0, minSw=999, orderAreas=[], visByName={};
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
        var mr=(GEO_SHAPES&&MAP_REGIONS)?0:0;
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
      return {n:hits.length,mismatch:mismatch,minSw:minSw,sorted:sorted,small:small,tested:tested,pts:pts,ownHit:ownHit,
        smallN:smallN,smallOk:smallOk,smallList:smallList,
        ratio:pts?Math.round(ownHit/pts*1000)/1000:0,sample:outsideHitSample,
        svg:{w:Math.round(svg.getBoundingClientRect().width),h:Math.round(svg.getBoundingClientRect().height)},
        labels:svg.querySelectorAll('text').length};
    })()`);
    chk(!R.err && R.n === 32 && R.mismatch === 0 && R.minSw >= 24 && R.sorted && R.labels >= 32,
      tag + "区域执行地图 32 省均有同轮廓透明热区，热区按省域面积从大到小叠放", R);
    chk(!R.err && R.small && R.small.n && R.small.expanded && R.tested >= 28 && R.pts >= 80 && R.ratio >= 0.45
      && R.smallN >= 6 && R.smallOk >= Math.ceil(R.smallN * 0.85),
      tag + "区域执行地图轮廓外 4px 多数命中本省热区（小省可点范围扩大）", R);
    if (!R.err && R.small && R.small.n && R.sample) {
      await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: R.sample.x, y: R.sample.y, button: "left", clickCount: 1 });
      await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: R.sample.x, y: R.sample.y, button: "left", clickCount: 1 });
      await sleep(180);
      const S = await page.eval(`(function(){var sc=document.querySelector('.screen');var t=sc?sc.innerText:'';var on=document.querySelector('.polx-maprow.on');return {ok:t.indexOf(${JSON.stringify(R.sample.n)} + ' · 各项政策落实情况')>=0,row:on?on.textContent.slice(0,20):''};})()`);
      chk(S.ok && S.row.indexOf(R.sample.n) >= 0,
        tag + "真实点击小省轮廓外热区选中该省并显示落实原因", { name: R.sample.n, S });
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
