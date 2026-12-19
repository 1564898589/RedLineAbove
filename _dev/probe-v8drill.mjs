// V8-1b 全层真地图下钻探针：省 / 市 / 区县 / 乡镇 每一层都是真底图裁剪 + 幂图剖分
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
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
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.screen='map';G.mapSel={k:'P06',d:1,city:null,county:null,town:null};render();return true;})()");
  await page.waitFor("document.getElementById('gd-map-svg')");

  async function facts(d) {
    return await page.eval(`(function(){
      var svg=document.getElementById('gd-map-svg');
      if(!svg)return {svg:false};
      var cs=[].slice.call(svg.querySelectorAll('.gd-cell'));
      var lbls=[].slice.call(svg.querySelectorAll('.gd-lblg'));
      var par=svg.querySelector('#gd-parent-clip path');
      var out={svg:true,cls:svg.getAttribute('class'),vb:svg.getAttribute('viewBox'),
        cells:cs.length,lbls:lbls.length,
        names:lbls.map(function(g){return g.querySelector('.gd-name').textContent;}),
        here:svg.querySelectorAll('.gd-lblg .here').length,
        seatT:lbls.filter(function(g){return /省会|城关/.test(g.textContent);}).length,
        land:svg.querySelectorAll('.mp-land').length,river:svg.querySelectorAll('.mp-river').length,
        lake:svg.querySelectorAll('.mp-lake').length,hill:svg.querySelectorAll('.mp-hill').length,
        parLen:par?par.getAttribute('d').length:0,parHead:par?par.getAttribute('d').slice(0,1):'',
        nan:/NaN|undefined|Infinity/.test(svg.outerHTML.replace(/href="data:[^"]*"/g,"")),
        on:svg.querySelectorAll('.gd-cell.on').length,
        bar:!!document.querySelector('.gd-bar'),
        lays:[].map.call(document.querySelectorAll('.gd-lay'),function(b){return b.textContent+(b.classList.contains('on')?'*':'');}),
        note:(document.querySelector('.gd-lay-note')||{}).textContent||'',
        legend:(document.querySelector('.map-legend')||{}).textContent||'',
        sel:G.mapSel?{k:G.mapSel.k,d:G.mapSel.d,city:G.mapSel.city,county:G.mapSel.county,town:G.mapSel.town}:null,
        fs:lbls.length?getComputedStyle(lbls[0].querySelector('.gd-name')).fontSize:'',
        lt:lbls.length?lbls[0].getAttribute('transform'):''};
      var m=G.mapSel;
      var pc=HX.drill.parentOf(${d},m.k,m.city,m.county);
      function A(p){var a=0;for(var i=0;i<p.length;i++){var q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}return Math.abs(a/2);}
      var live=HX.drill.cells(${d},m.k,m.city,m.county,[]);
      var sum=0,mn=1e9,mx=0;
      live.forEach(function(c){var a=A(c.pts);sum+=a;if(a<mn)mn=a;if(a>mx)mx=a;});
      out.areaRatio=pc&&A(pc)>0?Math.round(sum/A(pc)*1000)/1000:-1;
      out.minArea=Math.round(mn);out.maxArea=Math.round(mx);
      return out;
    })()`);
  }

  // ---------- 1) 省层（d=1：摊开地市） ----------
  const f1 = await facts(1);
  const nCity = await page.eval("liveCitiesOf('P06').length");
  console.log("L1", JSON.stringify({ cells: f1.cells, lbls: f1.lbls, land: f1.land, river: f1.river, lake: f1.lake, hill: f1.hill, here: f1.here, seatT: f1.seatT, areaRatio: f1.areaRatio, fs: f1.fs, lt: f1.lt, lays: f1.lays, parLen: f1.parLen }));
  chk("L1", f1.svg && /place-drill/.test(f1.cls) && f1.vb === '0 0 680 480' && f1.cells === nCity && f1.lbls === nCity &&
    f1.land === 2 && f1.river === 72 && f1.lake === 10 && f1.hill === 2 && f1.parLen > 20 && f1.parHead === 'M' &&
    !f1.nan && f1.fs === '13.5px' && /scale\(/.test(f1.lt) && f1.areaRatio > 0.94 && f1.areaRatio < 1.06 && f1.minArea > 0 &&
    f1.here >= 1 && f1.seatT >= 1 && f1.bar && f1.lays.length === 3 && f1.lays[0].indexOf('*') > 0 &&
    /真底图/.test(f1.note) && /任职的那一格/.test(f1.legend), f1);

  // ---------- 2) 点地市 → 市层（d=2：摊开县区） ----------
  const c1 = await page.eval(`(function(){
    var cs=[].slice.call(document.querySelectorAll('#gd-map-svg .gd-cell'));
    var t=cs[3].getAttribute('data-n');
    cs[3].dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return {t:t,d:G.mapSel.d,city:G.mapSel.city,svg:!!document.getElementById('gd-map-svg')};
  })()`);
  console.log("CLICK1", JSON.stringify(c1));
  chk("CLICK1", c1.d === 2 && c1.city === c1.t && c1.svg, c1);
  const f2 = await facts(2);
  const nCty = await page.eval("liveCountiesOf('P06',G.mapSel.city).length");
  console.log("L2", JSON.stringify({ cells: f2.cells, lbls: f2.lbls, land: f2.land, river: f2.river, lake: f2.lake, hill: f2.hill, here: f2.here, areaRatio: f2.areaRatio, minArea: f2.minArea, maxArea: f2.maxArea }));
  chk("L2", f2.svg && f2.cells === nCty && f2.lbls === nCty && f2.cells > 0 && f2.land === 2 && f2.river === 72 && f2.lake === 10 && f2.hill === 2 &&
    f2.parLen > 12 && f2.parHead === 'M' && !f2.nan && f2.fs === '13.5px' && f2.areaRatio > 0.94 && f2.areaRatio < 1.06 && f2.minArea > 0, f2);

  // ---------- 3) 点县区 → 县层（d=3：摊开乡镇街道） ----------
  const c2 = await page.eval(`(function(){
    var cs=[].slice.call(document.querySelectorAll('#gd-map-svg .gd-cell'));
    var t=cs[2].getAttribute('data-n');
    cs[2].dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return {t:t,d:G.mapSel.d,county:G.mapSel.county,svg:!!document.getElementById('gd-map-svg')};
  })()`);
  console.log("CLICK2", JSON.stringify(c2));
  chk("CLICK2", c2.d === 3 && c2.county === c2.t && c2.svg, c2);
  const f3 = await facts(3);
  const nTown = await page.eval("liveTownsOf('P06',G.mapSel.city,G.mapSel.county).length");
  console.log("L3", JSON.stringify({ cells: f3.cells, lbls: f3.lbls, land: f3.land, river: f3.river, lake: f3.lake, hill: f3.hill, here: f3.here, seatT: f3.seatT, areaRatio: f3.areaRatio, minArea: f3.minArea, maxArea: f3.maxArea }));
  chk("L3", f3.svg && f3.cells === nTown && f3.lbls === nTown && f3.cells > 0 && f3.land === 2 && f3.river === 72 && f3.lake === 10 && f3.hill === 2 &&
    f3.parHead === 'M' && !f3.nan && f3.fs === '11.8px' && f3.areaRatio > 0.94 && f3.areaRatio < 1.06 && f3.minArea > 0 && f3.seatT >= 1, f3);

  // ---------- 4) 你所在的那一格：跳回自己县 → 有「你在这里」/角标/公文；点乡镇 → 选中高亮 ----------
  const selfF = await page.eval(`(function(){
    G.screen='map';
    G.mapSel={k:'P06',d:3,city:WORLD.city,county:WORLD.county,town:null};
    render();
    var svg=document.getElementById('gd-map-svg');
    var r={here:svg.querySelectorAll('.gd-lblg .here').length,
      legend:(document.querySelector('.map-legend')||{}).textContent||'',
      ticks:svg.querySelectorAll('#gd-view > .mp-flow .gd-tick-p').length,
      seat:(function(){var g=[].filter.call(svg.querySelectorAll('.gd-lblg'),function(x){return /城关/.test(x.textContent);});return g.length;})(),
      own:(svg.querySelector('.gd-lblg .j')||{}).textContent||''};
    var cs=[].slice.call(svg.querySelectorAll('.gd-cell'));
    var t=cs[1].getAttribute('data-n');
    cs[1].dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    r.town=G.mapSel.town;r.t=t;r.d=G.mapSel.d;
    r.on=document.querySelectorAll('#gd-map-svg .gd-cell.on').length;
    r.onName=(document.querySelector('#gd-map-svg .gd-cell.on')||{}).getAttribute?document.querySelector('#gd-map-svg .gd-cell.on').getAttribute('data-n'):'';
    r.lblOn=document.querySelectorAll('#gd-map-svg .gd-lblg .gd-name.on').length;
    r.legend2=(document.querySelector('.map-legend')||{}).textContent||'';
    return r;
  })()`);
  console.log("SELF", JSON.stringify(selfF));
  chk("SELF", selfF.here === 1 && selfF.ticks === 1 && selfF.seat >= 1 && /任职的那一格/.test(selfF.legend) &&
    selfF.town === selfF.t && selfF.d === 3 && selfF.on === 1 && selfF.onName === selfF.t && selfF.lblOn === 1, selfF);

  // ---------- 5) 缩放 / 滚轮 / 拖动 / 复位（下钻图自己的视图） ----------
  await new Promise(r => setTimeout(r, 600));
  const zm = await page.eval(`(function(){
    var t0=document.getElementById('gd-view').getAttribute('transform');
    var l0=document.querySelector('.gd-lblg').getAttribute('transform');
    HX.drill.zoom(1.25);HX.drill.zoom(1.25);
    var z1=HX.drill.view.z,t1=document.getElementById('gd-view').getAttribute('transform'),l1=document.querySelector('.gd-lblg').getAttribute('transform');
    var zv=document.getElementById('gd-zoom-val').textContent;
    var svg=document.getElementById('gd-map-svg'),r=svg.getBoundingClientRect();
    svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-240,clientX:r.left+r.width*0.45,clientY:r.top+r.height*0.5,bubbles:true,cancelable:true}));
    var z2=HX.drill.view.z;
    var px0=HX.drill.view.px,py0=HX.drill.view.py;
    var cx=r.left+r.width/2,cy=r.top+r.height/2;
    function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,cancelable:true,pointerId:2,button:0,buttons:t==='pointerup'?0:1});}
    svg.dispatchEvent(pe('pointerdown',cx,cy));
    svg.dispatchEvent(pe('pointermove',cx+50,cy+40));
    svg.dispatchEvent(pe('pointermove',cx+90,cy+70));
    var px1=HX.drill.view.px,py1=HX.drill.view.py;
    svg.dispatchEvent(pe('pointerup',cx+90,cy+70));
    HX.drill.reset();
    var z3=HX.drill.view.z,t3=document.getElementById('gd-view').getAttribute('transform');
    return {z1:Math.round(z1*100)/100,t1:t1!==t0,l1:l1!==l0,zv:zv,z2:Math.round(z2*100)/100,dx:+(px1-px0).toFixed(1),dy:+(py1-py0).toFixed(1),z3:z3,back:t3===t0};
  })()`);
  console.log("ZOOM", JSON.stringify(zm));
  chk("ZOOM", zm.z1 > 1.5 && zm.t1 && zm.l1 && /×/.test(zm.zv) && zm.z2 > zm.z1 && zm.dx > 10 && zm.dy > 10 && zm.z3 === 1 && zm.back, zm);

  // ---------- 6) 图层：地形透明显山影 / 人口换底色 / 回经济 ----------
  const lay = await page.eval(`(function(){
    var n0=document.querySelectorAll('#gd-map-svg .gd-cell').length;
    HX.drill.setLayer('terrain');
    var svg=document.getElementById('gd-map-svg');
    var e=svg.querySelector('.gd-cell');
    var a={layer:svg.getAttribute('data-layer'),fill:e.getAttribute('fill'),hill:getComputedStyle(svg.querySelector('.mp-hill')).opacity,on:(document.querySelector('.gd-lay.on')||{}).textContent||'',note:(document.querySelector('.gd-lay-note')||{}).textContent||''};
    HX.drill.setLayer('pop');
    var svg2=document.getElementById('gd-map-svg');
    var b={layer:svg2.getAttribute('data-layer'),fill:svg2.querySelector('.gd-cell').getAttribute('fill'),on:(document.querySelector('.gd-lay.on')||{}).textContent||''};
    HX.drill.setLayer('econ');
    var svg3=document.getElementById('gd-map-svg');
    return {a:a,b:b,c:{layer:svg3.getAttribute('data-layer'),fill:svg3.querySelector('.gd-cell').getAttribute('fill')},same:svg3.querySelectorAll('.gd-cell').length===n0};
  })()`);
  console.log("LAYER", JSON.stringify(lay));
  chk("LAYER", lay.a.layer === 'terrain' && lay.a.fill === 'rgba(0,0,0,0)' && lay.a.hill === '1' && lay.a.on === '地形' && /真底图/.test(lay.a.note) &&
    lay.b.layer === 'pop' && /^#/.test(lay.b.fill) && lay.b.on === '人口' && lay.c.layer === 'econ' && /^#/.test(lay.c.fill) && lay.same, lay);

  // ---------- 6b) 舆图要素（0.18.54）：地形栅格 · 城廓街巷 · 路网 · 符号 · 聚落 · 邻域 · 图饰 · 标注避让 ----------
  await page.eval("(function(){G.screen='map';G.mapSel={k:'P06',d:3,city:(liveCitiesOf('P06')[0]||{}).n,county:(liveCountiesOf('P06',(liveCitiesOf('P06')[0]||{}).n)[0]||{}).n,town:null};render();return true;})()");
  await page.waitFor("document.getElementById('gd-map-svg')");
  const el = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg');
    var n=svg.querySelectorAll('.gd-cell').length;
    var hill=svg.querySelector('.mp-hill');
    var rvs=[].slice.call(svg.querySelectorAll('.mp-river'));
    var sc=[].map.call(svg.querySelectorAll('.gd-scale-t'),function(t){return t.textContent;});
    var labs=[].map.call(svg.querySelectorAll('.gd-lblg'),function(g){
      var r=g.querySelector('g').getBoundingClientRect();
      return {n:g.getAttribute('data-n'),x:r.left,y:r.top,w:r.width,h:r.height};
    });
    var mx=0,pair='',i,j;
    for(i=0;i<labs.length;i++)for(j=i+1;j<labs.length;j++){
      var a=labs[i],b=labs[j];
      var ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
      var oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
      if(ox>0&&oy>0){var rt=ox*oy/Math.min(a.w*a.h,b.w*b.h);if(rt>mx){mx=rt;pair=a.n+'|'+b.n;}}
    }
    var nb=(svg.querySelector('.gd-north-bg')||{}).getBoundingClientRect?svg.querySelector('.gd-north-bg').getBoundingClientRect():null;
    var sb=(svg.querySelector('.gd-scale-bg')||{}).getBoundingClientRect?svg.querySelector('.gd-scale-bg').getBoundingClientRect():null;
    var ovN=0,ovS=0;
    function hit(r,q){if(!r||!q)return 0;var ox=Math.min(r.right,q.right)-Math.max(r.left,q.left);var oy=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);return (ox>0&&oy>0)?1:0;}
    labs.forEach(function(l){ovN+=hit({left:l.x,right:l.x+l.w,top:l.y,bottom:l.y+l.h},nb);ovS+=hit({left:l.x,right:l.x+l.w,top:l.y,bottom:l.y+l.h},sb);});
    var cl=svg.querySelector('.gd-ctx-lbl');var ch0=cl?cl.getBoundingClientRect().height:0;
    HX.drill.zoom(1.25);HX.drill.zoom(1.25);
    var ch1=cl?cl.getBoundingClientRect().height:0;
    var vshow=[].filter.call(svg.querySelectorAll('.gd-vil-lbl'),function(t){return t.style.display!=='none';}).length;
    var vtot=svg.querySelectorAll('.gd-vilg').length;
    HX.drill.reset();
    var vback=[].filter.call(svg.querySelectorAll('.gd-vil-lbl'),function(t){return t.style.display!=='none';}).length;
    return {d:svg.getAttribute('data-d'),cells:n,
      urb:svg.querySelectorAll('.gd-urbg').length,sym:svg.querySelectorAll('.gd-symg').length,
      street:svg.querySelectorAll('.gd-street').length,road:svg.querySelectorAll('.gd-road').length,roadCase:svg.querySelectorAll('.gd-road-case').length,
      vil:vtot,furn:svg.querySelectorAll('.gd-furn').length,sc:sc,north:(svg.querySelector('.gd-north-t')||{}).textContent||'',
      sib:svg.querySelectorAll('.gd-ctx-sib').length,lbl:svg.querySelectorAll('.gd-ctx-lbl').length,
      hillJpg:/^data:image\\/jpeg/.test((hill&&hill.getAttribute('href'))||''),
      rivNS:rvs.length>0&&rvs.every(function(p){return p.getAttribute('vector-effect')==='non-scaling-stroke';}),
      mx:Math.round(mx*100)/100,pair:pair,ovN:ovN,ovS:ovS,
      ch0:Math.round(ch0*10)/10,ch1:Math.round(ch1*10)/10,vshow:vshow,vback:vback};
  })()`);
  console.log("ELEM", JSON.stringify(el));
  chk("ELEM", el.d === '3' && el.cells > 0 && el.urb === el.cells && el.sym === el.cells && el.street === el.cells &&
    el.road === 1 && el.roadCase === 1 && el.vil >= 20 && el.furn === 1 &&
    el.sc.some(function(x){return /公里/.test(x);}) && el.north === '北' &&
    el.sib >= 3 && el.lbl === el.sib && el.hillJpg && el.rivNS &&
    el.ovN === 0 && el.ovS === 0 && el.mx < 0.35 && el.ch0 > 8 && Math.abs(el.ch1 - el.ch0) < 2.5 &&
    el.vshow === el.vil && el.vshow > 0 && el.vback === 0, el);
  await page.eval("(function(){G.mapSel={k:'P06',d:3,city:WORLD.city,county:WORLD.county,town:null};render();return true;})()");

  // ---------- 7) 全量覆盖：10 省 × 11 市 全剖；江澜 12 市 × 12 县 × 10 镇 全剖，面积守恒、无空块、无 NaN ----------
  const cover = await page.eval(`(function(){
    function A(p){var a=0;for(var i=0;i<p.length;i++){var q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}return Math.abs(a/2);}
    var out={prov:0,city:0,county:0,bad:[],worst:0,n:0};
    function ck(d,k,city,county,label,expectN){
      var list=HX.drill.geoCells(d,k,city,county);
      var par=HX.drill.parentOf(d,k,city,county);
      if(!par||!par.length){out.bad.push(label+':noparent');return;}
      if(list.length!==expectN){out.bad.push(label+':n='+list.length+'/'+expectN);return;}
      var pa=A(par),sum=0;
      list.forEach(function(c){
        if(!c.pts||c.pts.length<3||!/^M[-0-9.]+,[-0-9.]+L/.test(c.d)||/NaN|undefined|Infinity/.test(c.d))out.bad.push(label+':'+c.t.n);
        sum+=A(c.pts);
      });
      var rr=pa>0?sum/pa:0;
      if(Math.abs(rr-1)>out.worst)out.worst=Math.abs(rr-1);
      if(pa>0&&Math.abs(rr-1)>0.06)out.bad.push(label+':area '+rr.toFixed(3));
      out.n++;
    }
    MAP_REGIONS.forEach(function(p){
      out.prov++;
      ck(1,p.k,null,null,'p:'+p.k,citiesOfProvince(p.k).length);
      citiesOfProvince(p.k).forEach(function(c){
        out.city++;
        ck(2,p.k,c.n,null,'c:'+c.n,countiesOfCity(p.k,c.n).length);
        if(p.k==='P06'){
          countiesOfCity(p.k,c.n).forEach(function(ct){
            out.county++;
            ck(3,p.k,c.n,ct.n,'t:'+ct.n,townsOfCounty(p.k,c.n,ct.n).length);
          });
        }
      });
    });
    out.worst=Math.round(out.worst*1000)/1000;
    out.bad=out.bad.slice(0,10);
    return out;
  })()`);
  console.log("COVER", JSON.stringify(cover));
  chk("COVER", cover.bad.length === 0 && cover.prov === 32 && cover.city === 277 && cover.county >= 50 &&
    cover.n === cover.prov + cover.city + cover.county && cover.worst < 0.06, cover);

  // ---------- 8) 自检台 debugCheckMapFlow（含下钻三层） ----------
  const chk2 = await page.eval(`(function(){var r=debugCheckMapFlow();return {ok:r.ok,flags:r.flags.slice(0,6),cases:r.cases,lines:r.lines};})()`);
  console.log("SELFCHECK", JSON.stringify(chk2));
  chk("SELFCHECK", chk2.ok, chk2);

  // ---------- 9) 入局「定地」选点图：一张图原地逐级下钻（全国→省→市→县→镇） ----------
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.eval("localStorage.clear()");
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){startStepGo(4);return true;})()");
  await page.waitFor("document.querySelector('.geo-map .map-svg')");
  const pick = await page.eval(`(function(){
    var r={};
    var n0=document.querySelector('.geo-map .map-svg');
    r.nat=!!(n0&&n0.querySelectorAll('.mp-reg').length===32&&!document.querySelector('.geo-map #gd-map-svg')&&!document.querySelector('.pd-crumb'));
    n0.querySelector('.mp-reg[data-k="P10"]').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    function snap(){
      var svg=document.querySelector('.geo-map #gd-map-svg');
      return svg?{d:svg.getAttribute('data-d'),id:svg.id,cells:svg.querySelectorAll('.gd-cell').length,
        lbls:svg.querySelectorAll('.gd-lblg').length,land:svg.querySelectorAll('.mp-land').length,
        ticks:svg.querySelectorAll('.gd-tick-p').length,bar:!!document.querySelector('.geo-map .gd-bar'),
        crumb:[].map.call(document.querySelectorAll('.pd-crumb button'),function(b){return b.textContent+(b.classList.contains('cur')?'*':'');}).join('>')}:null;
    }
    r.s1=snap(); r.k=_homePick;
    r.exp1=citiesOfProvince('P10').length;
    var c1=document.querySelectorAll('.geo-map #gd-map-svg .gd-cell');
    var nm1=c1[c1.length-1].getAttribute('data-n');
    c1[c1.length-1].dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    r.s2=snap(); r.c1=nm1; r.city=_placeSel.city; r.exp2=countiesOfCity('P10',nm1).length;
    var c2=document.querySelectorAll('.geo-map #gd-map-svg .gd-cell');
    var nm2=c2[c2.length-1].getAttribute('data-n');
    c2[c2.length-1].dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    r.s3=snap(); r.c2=nm2; r.county=_placeSel.county; r.depth=drillDepth();
    r.exp3=townsOfCounty('P10',nm1,nm2).length;
    if(r.depth>=3){
      var c3=document.querySelectorAll('.geo-map #gd-map-svg .gd-cell');
      var nm3=c3[c3.length-1].getAttribute('data-n');
      c3[c3.length-1].dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
      r.s4=snap(); r.town=_placeSel.town; r.c3=nm3; r.sel=placeSelFor('P10');
    }
    var b0=document.querySelectorAll('.pd-crumb button')[0];
    b0.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    var n1=document.querySelector('.geo-map .map-svg');
    r.back=!!(n1&&n1.querySelectorAll('.mp-reg').length===32&&!document.querySelector('.geo-map #gd-map-svg'));
    return r;
  })()`);
  console.log("PICK", JSON.stringify(pick));
  const pickOk = pick.nat && pick.k === 'P10' && pick.s1 && pick.s1.id === 'gd-map-svg' && pick.s1.d === '1' &&
    pick.s1.cells === pick.exp1 && pick.s1.lbls === pick.s1.cells && pick.s1.land === 2 && pick.s1.bar && pick.s1.ticks === 1 &&
    pick.s2.d === '2' && pick.city === pick.c1 && pick.s2.cells === pick.exp2 && pick.s2.ticks === 1 &&
    pick.s3.d === '3' && pick.county === pick.c2 && pick.s3.cells === pick.exp3 &&
    (pick.depth <= 2 || (pick.s4 && pick.s4.d === '3' && pick.town === pick.c3 && pick.sel.town === pick.c3)) &&
    pick.back;
  chk("PICK", pickOk, pick);

  console.log("V8DRILL " + (bad === 0 ? "ALL OK" : ("FAILED " + bad)) + " errors:", page.errors.length, page.errors.slice(0, 5).join(" | "));
  return bad === 0;
}
