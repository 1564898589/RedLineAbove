// probe-worldmap.mjs —— 世界地图 0.26.0 验收探针（可复跑）
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-worldmap.mjs
import { join } from "node:path";
export default async function (page) {
  const results = [];
  const rec = (name, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + name + (detail !== undefined ? "  :: " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "")); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'P06')");
  await sleep(300);
  await page.eval("(function(){openScreen('intl');HX.intl.ensure(G);HX.intl.setView('world');})()");
  await sleep(500);

  /* 1) 渲染：34 个国家节点 + 本国实形 + 首都点 + 标签 */
  const r1 = await page.eval(`(function(){var q=function(s){return document.querySelectorAll(s).length;};var svg=document.querySelector('.wm-svg');var ot=document.querySelector('.wm-ownterr');var o1=document.querySelector('.wm-terr');return {ownterr:q('.wm-ownterr'),ownSpecial:q('.wm-ownfill')+q('.wm-ownhatch')+q('.wm-ownline'),sameFill:!!(ot&&o1&&/^#(6FB592|5CA886|7DC09E|4F9C7C|EDC26A|E5B65C|F2CC7C|DDAE52|E38973|D97A64|E89783|CE6E59)$/.test(ot.getAttribute('fill')||'')&&/^#(6FB592|5CA886|7DC09E|4F9C7C|EDC26A|E5B65C|F2CC7C|DDAE52|E38973|D97A64|E89783|CE6E59)$/.test(o1.getAttribute('fill')||'')),map:q('.wm-svg'),nd:q('.itl-map .nd'),own:q('.wm-own'),terr:q('.wm-terr'),cap:q('.wm-cap'),star:q('.wm-star'),cg:q('.wm-cg'),prov:q('.wm-prov'),lb:q('.wm-labels text'),base:q('.wm-base'),vb:svg?svg.getAttribute('viewBox'):'',cls:svg?svg.getAttribute('class'):''};})()`);
  rec("世界地图渲染：1 张图、34 国疆域（33 国 + 东澜实形，同一套配色与国界线）、33 个首都点、星标与 32 省界就位、桌面写实底图已接入", r1.map === 1 && r1.nd === 34 && r1.own === 1 && r1.terr === 34 && r1.ownterr === 1 && r1.ownSpecial === 0 && r1.sameFill === true && r1.cap === 33 && r1.star === 1 && r1.prov === 32 && r1.cg === 5 && r1.base === 1 && /wm-based/.test(r1.cls), r1);
  rec("默认总览：桌面 1000×562，国名与大洲/海域标签齐全（≥ 28 条）", r1.vb === "0 0 1000 562" && r1.lb >= 28, { vb: r1.vb, labels: r1.lb });

  /* 2) 东澜实形 = 全国地图同一份几何 */
  const r2 = await page.eval(`(function(){
    var g=HX.worldMap._build(),o=g.own;
    function npts(d){return (String(d).match(/-?\\d+(?:\\.\\d+)?,-?\\d+(?:\\.\\d+)?/g)||[]).length;}
    var nat=npts(window.GEO_LAND_PATH), own=npts(o.landWorld);
    var nbb=(function(){var xs=[],ys=[],re=/(-?\\d+(?:\\.\\d+)?),(-?\\d+(?:\\.\\d+)?)/g,m;while((m=re.exec(window.GEO_LAND_PATH))){xs.push(+m[1]);ys.push(+m[2]);}return [Math.min.apply(null,xs),Math.min.apply(null,ys),Math.max.apply(null,xs),Math.max.apply(null,ys)];})();
    var nAspect=(nbb[2]-nbb[0])/(nbb[3]-nbb[1]), oAspect=(o.bb[2]-o.bb[0])/(o.bb[3]-o.bb[1]);
    var provOk=o.provs.length===32 && o.provs.every(function(p){return p.d&&p.name&&isFinite(p.lx)&&isFinite(p.ly);});
    var names=o.provs.map(function(p){return p.name;});
    var same=Object.keys(window.GEO_SHAPES||{}).length===32 && window.GEO_PROVS.length===32;
    return {nat:nat,own:own,ratio:own/nat,nAspect:+nAspect.toFixed(3),oAspect:+oAspect.toFixed(3),provOk:provOk,same:same,names:names.slice(0,4),bb:o.bb.map(function(v){return +v.toFixed(1);})};
  })()`);
  rec("东澜海岸线与全国地图同源：路径点数一致、宽高比一致（误差 < 1%）、32 省路径齐全", r2.ratio === 1 && Math.abs(r2.nAspect - r2.oAspect) / r2.nAspect < 0.01 && r2.provOk && r2.same, { nat: r2.nat, own: r2.own, nAspect: r2.nAspect, oAspect: r2.oAspect, names: r2.names });

  /* 3) 疆域几何：34 块都有面积、覆盖整块大陆、体量分层、东澜占比合理 */
  const r3 = await page.eval(`(function(){
    var g=HX.worldMap._build();function area(p){var s=0;for(var i=0;i<p.length;i++){var a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2;}
    var contA=0;Object.keys(g.conts).forEach(function(k){contA+=area(g.conts[k].poly);});
    var ids=Object.keys(g.terr),zero=ids.filter(function(k){return !(g.terr[k].area>0);});
    var tier={},cnt={};ids.forEach(function(k){var t=g.terr[k];if(!t.co)return;var tr=t.co.tier;tier[tr]=(tier[tr]||0)+t.area;cnt[tr]=(cnt[tr]||0)+1;});
    var avg=function(tr){return (tier[tr]||0)/(cnt[tr]||1);};
    var sum=ids.reduce(function(a,k){return a+g.terr[k].area;},0),sumC=ids.reduce(function(a,k){return a+(g.terr[k].own?0:g.terr[k].area);},0);
    return {n:ids.length,zero:zero,cover:+(sumC/contA).toFixed(4),contA:Math.round(contA),ownShare:+(g.ownArea/sum*100).toFixed(2),avg:{super:Math.round(avg('super')),great:Math.round(avg('great')),mid:Math.round(avg('mid')),small:Math.round(avg('small')),city:Math.round(avg('city'))}};
  })()`);
  rec("疆域几何：34 块全部有面积、合计覆盖大陆面积 100%（≥ 99.5%）", r3.n === 34 && r3.zero.length === 0 && r3.cover >= 0.995 && r3.cover <= 1.005, { n: r3.n, zero: r3.zero, cover: r3.cover, contA: r3.contA });
  rec("体量分层：超级大国 > 大国 > 中等 > 小国 / 城邦；东澜占世界陆地 < 3%（不再显得全是本国）", r3.avg.super > r3.avg.great && r3.avg.great > r3.avg.mid && r3.avg.mid > r3.avg.small && r3.avg.small > r3.avg.city && r3.ownShare < 3 && r3.ownShare > 0.2, { avg: r3.avg, ownSharePct: r3.ownShare });

  /* 4) 标签避让：任意两条文字不相交，且都在画幅内 */
  const r4 = await page.eval(`(function(){
    var ts=[].slice.call(document.querySelectorAll('.wm-labels text')),bs=ts.map(function(t){var b=t.getBBox();return {t:t.textContent,x0:b.x,y0:b.y,x1:b.x+b.width,y1:b.y+b.height};});
    var ov=[],out=[];
    for(var i=0;i<bs.length;i++){var a=bs[i];if(a.x0<0||a.x1>1000||a.y0<0||a.y1>562)out.push(a.t);
      for(var j=i+1;j<bs.length;j++){var b=bs[j];var ox=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),oy=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);if(ox>0.8&&oy>0.8)ov.push(a.t+'×'+b.t);}}
    return {n:bs.length,ov:ov.slice(0,6),ovN:ov.length,out:out.slice(0,6)};
  })()`);
  rec("标签避让：桌面总览任意两条标签不相交、不出画幅", r4.ovN === 0 && r4.out.length === 0 && r4.n >= 26, { labels: r4.n, ov: r4.ov, out: r4.out });

  /* 5) 点选国家：高亮 + 标签变色；点空白取消 */
  const r5 = await page.eval(`(function(){
    var g=document.querySelector('.itl-map .nd[data-id="weilan"]');g.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    var I=HX.intl.ensure(G),sel=I.sel;
    HX.intl.setView('world');
    var on=document.querySelectorAll('.wm-terr.on').length, onId=(document.querySelector('.wm-terr.on')||{}).getAttribute&&document.querySelector('.wm-terr.on').getAttribute('data-id');
    var slb=document.querySelector('.wm-lb.sel');var selTxt=slb?slb.textContent:'';
    var sea=document.querySelector('.wm-sea');sea.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    var after=HX.intl.ensure(G).sel;
    return {sel:sel,on:on,onId:onId,selTxt:selTxt,after:after};
  })()`);
  rec("点选维朗：选中态唯一高亮、国名标签变色；点空白取消选择", r5.sel === "weilan" && r5.on === 1 && r5.onId === "weilan" && r5.selTxt === "维朗" && r5.after === null, r5);

  /* 6) 点东澜：第一次放大（省界显现、省名出现），第二次进入全国地图；返回仍停在世界地图东澜放大处 */
  const r6 = await page.eval(`(function(){
    var own=document.querySelector('.wm-own');own.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    var v=HX.worldMap._view(),svg=document.querySelector('.wm-svg');
    var provOp=getComputedStyle(document.querySelector('.wm-prov')).opacity;
    var plb=document.querySelectorAll('.wm-provlb').length,olb=document.querySelectorAll('.wm-ownlb').length;
    var zoomCls=svg.classList.contains('wm-zoom');
    var own2=document.querySelector('.wm-own');own2.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    return {k:+v.k.toFixed(2),zoomCls:zoomCls,provOp:provOp,plb:plb,olb:olb,screen:G.screen,mapSvg:document.querySelectorAll('.map-svg').length,reg:document.querySelectorAll('.map-svg .mp-reg').length,names:document.querySelectorAll('.map-svg .mp-name').length};
  })()`);
  rec("点东澜：先放大到本国（k ≥ 2.3）、32 省界显现、省名露出 ≥ 8 个", r6.k >= 2.3 && r6.zoomCls === true && parseFloat(r6.provOp) > 0.9 && r6.plb >= 8 && r6.olb === 0, { k: r6.k, provOpacity: r6.provOp, provLabels: r6.plb, ownLabel: r6.olb });
  rec("再点东澜：进入全国地图屏，同一份 32 省几何（32 省域 + 32 省名）", r6.screen === "map" && r6.mapSvg === 1 && r6.reg === 32 && r6.names === 32, { screen: r6.screen, reg: r6.reg, names: r6.names });
  const r6b = await page.eval(`(function(){
    var km=HX.worldMap._view().k;
    mapBack();
    return {screen:G.screen,k:+HX.worldMap._view().k.toFixed(2),svg:document.querySelectorAll('.wm-svg').length,plb:document.querySelectorAll('.wm-provlb').length};
  })()`);
  rec("全国地图「返回」回到国际世界：世界地图仍停在东澜放大处（视图不丢）", r6b.screen === "intl" && r6b.svg === 1 && r6b.k >= 2.3 && r6b.plb >= 8, r6b);

  /* 7) 缩放 / 复位 / 滚轮 / 拖动 */
  const r7 = await page.eval(`(function(){
    HX.worldMap.reset();var k0=HX.worldMap._view().k;
    HX.worldMap.zoom(1.3);var k1=+HX.worldMap._view().k.toFixed(3);
    var svg=document.querySelector('.wm-svg');var r=svg.getBoundingClientRect();
    svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true,cancelable:true}));
    var k2=+HX.worldMap._view().k.toFixed(3);
    var v=HX.worldMap._view(),x0=v.x,y0=v.y;
    svg.dispatchEvent(new PointerEvent('pointerdown',{button:0,clientX:r.left+300,clientY:r.top+200,bubbles:true}));
    window.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+340,clientY:r.top+230,bubbles:true}));
    window.dispatchEvent(new PointerEvent('pointerup',{clientX:r.left+340,clientY:r.top+230,bubbles:true}));
    var moved=svg.dataset.wmMoved==='1',dx=Math.round(v.x-x0),dy=Math.round(v.y-y0);
    var zoomed=svg.classList.contains('wm-zoom');
    HX.worldMap.reset();var k3=HX.worldMap._view().k,cls3=svg.classList.contains('wm-zoom');
    return {k0:k0,k1:k1,k2:k2,dx:dx,dy:dy,moved:moved,zoomed:zoomed,k3:k3,cls3:cls3};
  })()`);
  rec("缩放 / 复位 / 滚轮 / 拖动：按钮与滚轮生效、拖动平移生效、复位回 1×", r7.k0 === 1 && Math.abs(r7.k1 - 1.3) < 0.01 && r7.k2 > r7.k1 && r7.moved && (r7.dx !== 0 || r7.dy !== 0) && r7.zoomed === true && r7.k3 === 1 && r7.cls3 === false, r7);

  /* 8) 东澜放大后标签仍不重叠（省名 + 邻国名） */
  const r8 = await page.eval(`(function(){
    HX.worldMap.zoomOwn();
    var ts=[].slice.call(document.querySelectorAll('.wm-labels text')),bs=ts.map(function(t){var b=t.getBBox();return {t:t.textContent,x0:b.x,y0:b.y,x1:b.x+b.width,y1:b.y+b.height};});
    var ov=0,prov=0;for(var i=0;i<bs.length;i++){if(/省|市/.test(bs[i].t))prov++;for(var j=i+1;j<bs.length;j++){var a=bs[i],b=bs[j];var ox=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),oy=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);if(ox>0.8&&oy>0.8)ov++;}}
    var k=HX.worldMap._view().k;
    return {k:+k.toFixed(2),n:bs.length,prov:prov,ov:ov};
  })()`);
  rec("东澜放大后：省名 ≥ 12 个、标签仍零重叠", r8.k >= 2.3 && r8.prov >= 12 && r8.ov === 0, r8);

  /* 9) 窄屏 390px：纵版 640×940、不横向溢出、可放大进省、可进全国地图 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){window.dispatchEvent(new Event('resize'));HX.worldMap._resetView();HX.intl.setView('world');render();})()");
  await sleep(400);
  const r9 = await page.eval(`(function(){
    var svg=document.querySelector('.wm-svg');var b=svg.getBoundingClientRect();
    var ts=[].slice.call(document.querySelectorAll('.wm-labels text')),bs=ts.map(function(t){var q=t.getBBox();return {x0:q.x,y0:q.y,x1:q.x+q.width,y1:q.y+q.height};});
    var ov=0;for(var i=0;i<bs.length;i++)for(var j=i+1;j<bs.length;j++){var a=bs[i],b2=bs[j];var ox=Math.min(a.x1,b2.x1)-Math.max(a.x0,b2.x0),oy=Math.min(a.y1,b2.y1)-Math.max(a.y0,b2.y0);if(ox>0.8&&oy>0.8)ov++;}
    return {vb:svg.getAttribute('viewBox'),w:Math.round(b.width),right:Math.round(b.right),over:document.documentElement.scrollWidth-window.innerWidth,nd:document.querySelectorAll('.itl-map .nd').length,own:document.querySelectorAll('.wm-own').length,lb:ts.length,ov:ov,cp:svg.classList.contains('cp')};
  })()`);
  rec("窄屏 390px：纵版 640×940、无横向溢出、34 国节点齐全、标签零重叠", r9.vb === "0 0 640 940" && r9.cp === true && r9.w <= 390 && r9.right <= 391 && r9.over <= 1 && r9.nd === 34 && r9.own === 1 && r9.lb >= 20 && r9.ov === 0, r9);
  const r10 = await page.eval(`(function(){
    var own=document.querySelector('.wm-own');own.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    var k1=+HX.worldMap._view().k.toFixed(2),plb=document.querySelectorAll('.wm-provlb').length;
    document.querySelector('.wm-own').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    var scr=G.screen,reg=document.querySelectorAll('.map-svg .mp-reg').length;
    mapBack();
    return {k1:k1,plb:plb,scr:scr,reg:reg,back:G.screen,k2:+HX.worldMap._view().k.toFixed(2)};
  })()`);
  rec("窄屏点东澜：放大（省名露出）→ 进全国地图 → 返回仍停在世界地图放大处", r10.k1 >= 2.3 && r10.plb >= 5 && r10.scr === "map" && r10.reg === 32 && r10.back === "intl" && r10.k2 >= 2.3, r10);

  /* 10) 截图 + 无异常 */
  await page.eval("(function(){HX.worldMap.reset();HX.intl.setView('world');render();})()");
  await sleep(300);
  await page.shot(join(process.cwd(), "_dev", "shots", "worldmap-compact.png"));
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.eval("(function(){window.dispatchEvent(new Event('resize'));HX.worldMap._resetView();HX.intl.setView('world');render();})()");
  await sleep(300);
  await page.shot(join(process.cwd(), "_dev", "shots", "worldmap-desktop.png"));
  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 5));
  const pass = results.filter(Boolean).length;
  console.log(`SUMMARY: ${pass}/${results.length} passed`);
  if (pass !== results.length) process.exitCode = 1;
}
