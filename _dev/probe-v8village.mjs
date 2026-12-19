// 0.18.55 全量村级（REQ-C05 / REQ-C02）探针：
// 村级数据全量确定性 + 下钻第四层（乡镇 → 村/社区）地图 / 列表 / 面板 / 选中 / 返回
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
  await page.eval("(function(){startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");

  // ---------- 1) 模块自检 ----------
  const st = await page.eval("(function(){var r=HX_DEBUG.village();return {ok:r.ok,name:r.name,flags:r.flags.slice(0,6),n:r.flags.length};})()");
  console.log("SELFTEST", JSON.stringify(st));
  chk("SELFTEST", st.ok === true && st.n === 0 && /全量村级/.test(st.name), st);

  // ---------- 2) 确定性：同一乡镇重复取一致；不同年份（改 GDP/人口）不改村数 ----------
  const det = await page.eval(`(function(){
    var C=liveCitiesOf('P06')[0].n,K=liveCountiesOf('P06',C)[0].n,T=liveTownsOf('P06',C,K)[0].n;
    var a=HX.village.forTown('P06',C,K,T);
    var s1=JSON.stringify(a.list);
    var b=HX.village.forTown('P06',C,K,T);
    var g0=a.list[0].gdp,p0=a.list[0].pop;
    var ck=G.juris.town.list[0]; var bak=ck.gdp;
    ck.gdp=bak*3; var d=HX.village.forTown('P06',C,K,T);
    var s2=JSON.stringify(d.list); ck.gdp=bak;
    return {same:a===b,eq:s1===s2,n:a.n,form:a.form,seat:a.seat,first:a.list[0].n,names:a.list.map(function(v){return v.n;}),
      pop:a.pop,sum:a.list.reduce(function(x,v){return x+v.pop;},0),hu:a.hu,inc:a.inc,demo:a.demo,ok:a.ok,weak:a.weak,
      g0:g0,p0:p0,floor:Math.min.apply(null,a.list.map(function(v){return v.pop;}))};
  })()`);
  console.log("DET", JSON.stringify({ same: det.same, eq: det.eq, n: det.n, form: det.form, seat: det.seat, first: det.first, pop: det.pop, hu: det.hu, demo: det.demo, ok: det.ok, weak: det.weak, floor: det.floor, names: det.names.join(",") }));
  chk("DET", det.same && det.eq && det.n >= 6 && det.n <= 16 && det.form === "镇" && det.seat === det.first &&
    det.pop === det.sum && det.pop > 1000 && det.demo + det.ok + det.weak === det.n && det.floor >= 260 && !/\|/.test(det.names.join("")), det);

  // ---------- 3) 全量扫描：江澜 12 市 × 12 县 × 10 镇（1440 个乡级单位）全部能摊出村（社区） ----------
  const sweep = await page.eval(`(function(){
    var out={towns:0,vills:0,minN:99,maxN:0,bad:[],forms:{镇:0,乡:0,街道:0},ids:{},dup:0,noSeat:0,sumBad:0,fieldBad:0,
      sample:{}};
    liveCitiesOf('P06').forEach(function(c){
      liveCountiesOf('P06',c.n).forEach(function(ct){
        liveTownsOf('P06',c.n,ct.n).forEach(function(t){
          out.towns++;
          var rec=HX.village.forTown('P06',c.n,ct.n,t.n);
          if(!rec||!rec.list||!rec.list.length){out.bad.push(c.n+'/'+ct.n+'/'+t.n+':empty');return;}
          out.forms[rec.form]=(out.forms[rec.form]||0)+1;
          if(rec.n<out.minN)out.minN=rec.n; if(rec.n>out.maxN)out.maxN=rec.n;
          if(rec.n<4||rec.n>16)out.bad.push(t.n+':n='+rec.n);
          if(!rec.list[0].seat||rec.seat!==rec.list[0].n)out.noSeat++;
          var sp=0,names={};
          rec.list.forEach(function(v){
            out.vills++; sp+=v.pop;
            if(names[v.n])out.bad.push(t.n+':dupname '+v.n); names[v.n]=1;
            if(out.ids[v.id])out.dup++; out.ids[v.id]=1;
            if(!(v.pop>0&&v.hu>0&&v.labor>0&&v.out>=0&&v.land>=0&&v.inc>0&&v.score>0&&v.score<=100&&v.pc>0&&v.gdp>0&&v.groups>0&&v.roads&&v.roads.km>0&&v.roads.hard>=50&&v.facs&&v.facs.length>=2&&v.projs&&v.projs.length>=1&&v.ind&&v.tier&&v.party>0&&v.team>=5))out.fieldBad++;
            if(v.form!=='村'&&v.form!=='社区')out.bad.push(t.n+':form '+v.n);
          });
          if(sp!==rec.pop)out.sumBad++;
          if(rec.demo+rec.ok+rec.weak!==rec.n)out.bad.push(t.n+':tier');
          if(out.towns<=6)out.sample[t.n]=rec.list.slice(0,3).map(function(v){return v.n+'('+v.pop+'人·'+v.tier+')';});
        });
      });
    });
    out.bad=out.bad.slice(0,8);
    return out;
  })()`);
  console.log("SWEEP", JSON.stringify(sweep));
  chk("SWEEP", sweep.towns >= 800 && sweep.vills > 8000 && sweep.bad.length === 0 && sweep.dup === 0 && sweep.noSeat === 0 &&
    sweep.sumBad === 0 && sweep.fieldBad === 0 && sweep.minN >= 4 && sweep.maxN <= 16 &&
    sweep.forms["镇"] > 0 && sweep.forms["乡"] > 0 && sweep.forms["街道"] > 0, sweep);

  // ---------- 4) UI：县层选中云栖镇 → 面板出现「进村看看」→ 点进村层（d=4） ----------
  await page.eval("(function(){G.queue=[];G.screen='map';G.mapSel={k:'P06',d:3,city:WORLD.city,county:WORLD.county,town:null,village:null};render();return true;})()");
  await page.waitFor("document.getElementById('gd-map-svg')");
  const townPanel = await page.eval(`(function(){
    var cs=[].slice.call(document.querySelectorAll('#gd-map-svg .gd-cell'));
    var tgt=null; cs.forEach(function(c){if(c.getAttribute('data-n')===WORLD.town)tgt=c;});
    if(!tgt)tgt=cs[0];
    var t=tgt.getAttribute('data-n');
    tgt.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    var info=document.querySelector('.mp-info');
    var btn=info?info.querySelector('.vil-enter button'):null;
    var rec=HX.village.forTown('P06',WORLD.city,WORLD.county,t);
    return {t:t,town:G.mapSel.town,d:G.mapSel.d,btn:btn?btn.textContent:'',fac:!!(info&&info.querySelector('.fac-box')),
      n:rec.n,inText:!!(btn&&btn.textContent.indexOf(String(rec.n))>=0),sel:document.querySelectorAll('#gd-map-svg .gd-cell.on').length};
  })()`);
  console.log("TOWN", JSON.stringify(townPanel));
  chk("TOWN", townPanel.town === townPanel.t && townPanel.d === 3 && townPanel.btn.indexOf("进村看看") >= 0 && townPanel.n >= 4 &&
    townPanel.inText && townPanel.fac && townPanel.sel === 1, townPanel);

  const enter = await page.eval(`(function(){
    var btn=document.querySelector('.mp-info .vil-enter button');
    btn.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return true;
  })()`);
  await page.waitFor("document.getElementById('gd-map-svg') && document.getElementById('gd-map-svg').getAttribute('data-d')==='4'");
  const vf = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg');
    var m=G.mapSel;
    var rec=HX.village.forTown(m.k,m.city,m.county,m.town);
    var cs=[].slice.call(svg.querySelectorAll('.gd-cell'));
    var lbls=[].slice.call(svg.querySelectorAll('.gd-lblg'));
    var names=lbls.map(function(g){return g.querySelector('.gd-name').textContent;});
    var rn=rec.list.map(function(v){return v.n;}).sort().join('|');
    var on=cs.filter(function(c){return c.classList.contains('on');}).length;
    var col=[].slice.call(document.querySelectorAll('.pd-col'));
    var lastCol=col.length?col[col.length-1]:null;
    var rivs=[].slice.call(svg.querySelectorAll('.mp-river'));
    return {d:svg.getAttribute('data-d'),sel:m.village,town:m.town,cells:cs.length,lbls:lbls.length,
      match:names.slice().sort().join('|')===rn,
      urb:svg.querySelectorAll('.gd-urbg').length,sym:svg.querySelectorAll('.gd-symg').length,
      street:svg.querySelectorAll('.gd-street').length,road:svg.querySelectorAll('.gd-road').length,roadD4:svg.querySelectorAll('.gd-road.d4').length,
      vilDot:svg.querySelectorAll('.gd-vilg').length,
      sib:svg.querySelectorAll('.gd-ctx-sib').length,ctxlbl:svg.querySelectorAll('.gd-ctx-lbl').length,furn:svg.querySelectorAll('.gd-furn').length,
      north:(svg.querySelector('.gd-north-t')||{}).textContent||'',sc:[].map.call(svg.querySelectorAll('.gd-scale-t'),function(t){return t.textContent;}),
      nan:/NaN|undefined|Infinity/.test(svg.outerHTML.replace(/href="data:[^"]*"/g,'')),
      rivNS:rivs.length>0&&rivs.every(function(p){return p.getAttribute('vector-effect')==='non-scaling-stroke';}),
      fs:lbls.length?getComputedStyle(lbls[0].querySelector('.gd-name')).fontSize:'',sub:lbls.length?(lbls[0].querySelector('.gd-sub')||{}).textContent||'':'',
      cols:col.length,lastTitle:lastCol?(lastCol.querySelector('.pd-col-h')||{}).textContent||'':'',
      lastRows:lastCol?lastCol.querySelectorAll('.pd-row').length:0,on:on,
      head:(document.querySelector('.result .scene-text')||{}).textContent||'',
      crumb:[].map.call(document.querySelectorAll('.pd-crumb button'),function(b){return b.textContent;}).join('>'),
      file:(document.querySelector('.mf-no')||{}).textContent||'',
      info:(document.querySelector('.mp-info')||{}).textContent||'',
      n:+rec.n,seat:rec.seat,
      lblsOn:svg.querySelectorAll('.gd-lblg .gd-name.on').length,
      ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  })()`);
  console.log("D4", JSON.stringify(vf));
  chk("D4", vf.d === '4' && vf.sel === null && vf.cells === vf.n && vf.lbls === vf.n && vf.match &&
    vf.urb === vf.n && vf.sym === vf.n && vf.street === 1 && vf.road >= 1 && vf.roadD4 >= 1 && vf.vilDot === 0 &&
    vf.sib >= 6 && vf.ctxlbl === vf.sib && vf.furn === 1 && vf.north === '北' && vf.sc.some(function(x){return /公里/.test(x);}) &&
    !vf.nan && vf.rivNS && vf.fs === '11.8px' && vf.sub.length >= 2 && vf.cols === 4 && vf.lastRows === vf.n &&
    /村（社区）/.test(vf.lastTitle) && vf.on === 0 && /村（社区）/.test(vf.head) && /自治组织/.test(vf.head) &&
    /全 \d+ 个/.test(vf.info) && vf.info.indexOf(vf.seat) >= 0 && /乡字第/.test(vf.file), vf);

  // ---------- 5) 点一个村 → 选中高亮 + 详情面板（人口/耕地/产业/设施/项目） ----------
  const vpick = await page.eval(`(function(){
    var cs=[].slice.call(document.querySelectorAll('#gd-map-svg .gd-cell'));
    var tgt=cs[3];
    var t=tgt.getAttribute('data-n');
    tgt.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    var svg=document.getElementById('gd-map-svg');
    var rec=HX.village.forTown(G.mapSel.k,G.mapSel.city,G.mapSel.county,G.mapSel.town);
    var v=HX.village.find(G.mapSel.k,G.mapSel.city,G.mapSel.county,G.mapSel.town,t);
    var info=document.querySelector('.mp-info');
    return {t:t,sel:G.mapSel.village,d:G.mapSel.d,on:svg.querySelectorAll('.gd-cell.on').length,lblOn:svg.querySelectorAll('.gd-lblg .gd-name.on').length,
      onName:(svg.querySelector('.gd-cell.on')||{}).getAttribute?svg.querySelector('.gd-cell.on').getAttribute('data-n'):'',
      facs:info?info.querySelectorAll('.vil-fac').length:0,projs:info?info.querySelectorAll('.vil-proj').length:0,
      nf:v?vvF(v):-1,np:v?v.projs.length:-1,
      txt:info?info.textContent:'',
      rowOn:document.querySelectorAll('.pd-col:last-child .pd-row.on').length,
      crumbLast:(document.querySelector('.pd-crumb .cur')||{}).textContent||'',
      head:(document.querySelector('.result .rt')||{}).textContent||'',
      v:v?{ind:v.ind,pop:v.pop,land:v.land,inc:v.inc,tier:v.tier,hu:v.hu,party:v.party,team:v.team,km:v.roads.km,hard:v.roads.hard}:null};
    function vvF(x){return x.facs.length;}
  })()`);
  console.log("VPICK", JSON.stringify({ t: vpick.t, sel: vpick.sel, d: vpick.d, on: vpick.on, lblOn: vpick.lblOn, facs: vpick.facs, projs: vpick.projs, rowOn: vpick.rowOn, crumbLast: vpick.crumbLast, head: vpick.head }));
  chk("VPICK", vpick.sel === vpick.t && vpick.d === 4 && vpick.on === 1 && vpick.onName === vpick.t && vpick.lblOn === 1 &&
    vpick.facs === vpick.nf && vpick.facs >= 2 && vpick.projs === vpick.np && vpick.projs >= 1 && vpick.rowOn === 1 &&
    vpick.crumbLast === vpick.t && vpick.head.indexOf(vpick.t) >= 0 &&
    vpick.txt.indexOf("常住人口") >= 0 && vpick.txt.indexOf("耕地") >= 0 && vpick.txt.indexOf("集体经济") >= 0 &&
    vpick.txt.indexOf("特色产业") >= 0 && vpick.txt.indexOf(vpick.v.ind) >= 0 && vpick.txt.indexOf(vpick.v.tier) >= 0 &&
    vpick.txt.indexOf(String(vpick.v.pop)) >= 0 && vpick.txt.indexOf("硬化") >= 0 && vpick.txt.indexOf("党员") >= 0, vpick);

  // ---------- 6) 标注避让：村层标注互不重叠、不压指北针/比例尺、不溢出图框；缩放字号不胀 ----------
  const lay = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg');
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
    function nb(sel){var e=svg.querySelector(sel);return e?e.getBoundingClientRect():null;}
    var N=nb('.gd-north-bg'),S=nb('.gd-scale-bg'),F=nb('.mp-frame');
    var ovN=0,ovS=0,outF=0;
    function hit(r,q){if(!r||!q)return 0;var ox=Math.min(r.right,q.right)-Math.max(r.left,q.left);var oy=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);return (ox>0&&oy>0)?1:0;}
    labs.forEach(function(l){var r={left:l.x,right:l.x+l.w,top:l.y,bottom:l.y+l.h};ovN+=hit(r,N);ovS+=hit(r,S);
      if(F&&(r.left<F.left-2||r.right>F.right+2||r.top<F.top-2||r.bottom>F.bottom+2))outF++;});
    var g=labs.length?svg.querySelector('.gd-lblg'):null;
    var h0=g?g.getBoundingClientRect().height:0;
    HX.drill.zoom(1.25);HX.drill.zoom(1.25);
    var h1=g?g.getBoundingClientRect().height:0; var z=Math.round(HX.drill.view.z*100)/100;
    var inner0=HX.drill.view.z;
    HX.drill.reset();
    var h2=g?g.getBoundingClientRect().height:0;
    return {n:labs.length,mx:Math.round(mx*100)/100,pair:pair,ovN:ovN,ovS:ovS,outF:outF,h0:Math.round(h0*10)/10,h1:Math.round(h1*10)/10,h2:Math.round(h2*10)/10,z:z};
  })()`);
  console.log("LAYOUT", JSON.stringify(lay));
  chk("LAYOUT", lay.n >= 6 && lay.mx < 0.4 && lay.ovN === 0 && lay.ovS === 0 && lay.h0 > 8 &&
    Math.abs(lay.h1 - lay.h0) < 2.5 && Math.abs(lay.h2 - lay.h0) < 1 && lay.z > 1.5, lay);

  // ---------- 7) 返回：面包屑「退回上一级」→ d=3 且仍选中该镇（fac 面板回来）；再退回 → 县层 ----------
  const back = await page.eval(`(function(){
    document.querySelector('.mp-up').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    var r1={d:G.mapSel.d,town:G.mapSel.town,village:G.mapSel.village,fac:!!document.querySelector('.mp-info .fac-box'),btn:!!(document.querySelector('.mp-info .vil-enter button')),sel:document.querySelectorAll('#gd-map-svg .gd-cell.on').length};
    document.querySelector('.mp-up').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    var r2={d:G.mapSel.d,town:G.mapSel.town,county:G.mapSel.county};
    return {r1:r1,r2:r2};
  })()`);
  console.log("BACK", JSON.stringify(back));
  chk("BACK", back.r1.d === 3 && back.r1.town === vf.town && back.r1.village === null && back.r1.fac && back.r1.btn && back.r1.sel === 1 &&
    back.r2.d === 2 && back.r2.town === null, back);

  // ---------- 8) 县层聚落点用真实的村名（不再是随机词根），且数量口径不变（60 点） ----------
  await page.eval("(function(){G.screen='map';G.mapSel={k:'P06',d:3,city:(liveCitiesOf('P06')[0]||{}).n,county:(liveCountiesOf('P06',(liveCitiesOf('P06')[0]||{}).n)[0]||{}).n,town:null,village:null};render();return true;})()");
  await page.waitFor("document.getElementById('gd-map-svg')");
  const d3n = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg');
    var lbls=[].map.call(svg.querySelectorAll('.gd-vil-lbl'),function(t){return t.textContent;});
    var pool={};
    var C=(liveCitiesOf('P06')[0]||{}).n,K=(liveCountiesOf('P06',C)[0]||{}).n;
    liveTownsOf('P06',C,K).forEach(function(t){
      var rec=HX.village.forTown('P06',C,K,t.n);
      rec.list.forEach(function(v){pool[v.n]=1;});
    });
    var hit=lbls.filter(function(n){return pool[n];}).length;
    var uniq={},u=0; lbls.forEach(function(n){if(!uniq[n]){uniq[n]=1;u++;}});
    HX.drill.zoom(1.25);HX.drill.zoom(1.25);
    var show=[].filter.call(svg.querySelectorAll('.gd-vil-lbl'),function(t){return t.style.display!=='none';}).length;
    HX.drill.reset();
    return {vil:lbls.length,real:hit,total:lbls.length,uniq:u,show:show,first:lbls.slice(0,6)};
  })()`);
  console.log("D3NAMES", JSON.stringify(d3n));
  chk("D3NAMES", d3n.vil >= 30 && d3n.real === d3n.vil && d3n.show === d3n.vil, d3n);

  // ---------- 9) 档案/存档形状：无新增存档字段（SHAPE_MISS 空） ----------
  const shape = await page.eval("(function(){return {miss:(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS:[]).slice(),sel:G.mapSel?Object.keys(G.mapSel).sort().join(','):''};})()");
  console.log("SHAPE", JSON.stringify(shape));
  chk("SHAPE", shape.miss.length === 0, shape);

  console.log(bad === 0 ? "V8VILLAGE ALL OK" : ("V8VILLAGE FAILS " + bad), "errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return bad === 0;
}
