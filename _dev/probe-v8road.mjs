// 0.18.56 路网成图（REQ-M06）探针：
// 普通公路网（高速/国道/省道/县道/乡道/村道）逐级数据 + 地图图层 + 路号牌 + 开关 + 地图屏统计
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
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");

  // ---------- 1) 自检（含普通公路网三项） ----------
  const st = await page.eval("(function(){var r=HX_DEBUG.transport();return {ok:r.ok,name:r.name,flags:r.flags.slice(0,6)};})()");
  console.log("SELFTEST", JSON.stringify(st));
  chk("SELFTEST", st.ok === true && st.flags.length === 0 && /交通网络/.test(st.name), st);

  // ---------- 2) 基础路网扩容：每条公路边有等级 lv，省级路网成环 ----------
  const base = await page.eval(`(function(){
    var b=HX.transport.base(), lv={expr:0,nat:0,prov:0}, kinds={}, pair={}, dup=0;
    b.edges.forEach(function(e){
      kinds[e.kind]=(kinds[e.kind]||0)+1;
      if(e.lv){lv[e.lv]=(lv[e.lv]||0)+1;}
      var kk=e.kind+'|'+(e.a<e.b?(e.a+'|'+e.b):(e.b+'|'+e.a));
      if(pair[kk])dup++; pair[kk]=1;
    });
    var t=HX.transport.timeBetween(G,'zhongjing|'+MAP_REGIONS.filter(function(p){return p.k==='zhongjing';})[0].cap,'donghai|'+MAP_REGIONS.filter(function(p){return p.k==='donghai';})[0].cap);
    var jl=b.edges.filter(function(e){return e.a.indexOf('jianglan|')===0&&e.b.indexOf('jianglan|')===0&&e.lv;}).length;
    return {nodes:b.nodes.length,edges:b.edges.length,kinds:kinds,lv:lv,dup:dup,tMin:t?Math.round(t.min):0,jl:jl};
  })()`);
  console.log("BASE", JSON.stringify(base));
  chk("BASE", base.nodes >= 110 && base.edges >= 220 && base.kinds.road >= 100 && base.kinds.expr >= 20 && base.dup === 0 &&
    base.lv.nat > 0 && base.lv.expr > 0 && base.lv.prov > 40 && base.tMin > 0 && base.jl >= 12, base);

  // ---------- 3) 省层路网（d=1）：高速/国道/省道三级齐全，路号/名/里程合法且确定 ----------
  const d1 = await page.eval(`(function(){
    var cs=HX.drill.geoCells(1,'jianglan');
    var a=HX.transport.roadNet(1,'jianglan',null,null,null,cs);
    var b=HX.transport.roadNet(1,'jianglan',null,null,null,cs);
    var names=cs.map(function(c){return c.t.n;});
    var bad=[], nums={}, dup=0;
    a.edges.forEach(function(e){
      if(!(e.a>=0&&e.a<cs.length&&e.b>=0&&e.b<cs.length&&e.a!==e.b))bad.push('ends');
      if(!(e.km>0&&e.min>0))bad.push('km');
      if(!/^[GS]\\d{2,3}$/.test(e.num||''))bad.push('num:'+e.num);
      if(e.name!==HX.transport.roadCls[e.cls]+e.num)bad.push('name:'+e.name);
      if(!/公里 · 约/.test(e.tip||''))bad.push('tip');
      if(nums[e.num])dup++; nums[e.num]=1;
    });
    return {n:cs.length,edges:a.edges.length,cls:a.cls,same:JSON.stringify(a)===JSON.stringify(b),bad:bad.slice(0,5),dup:dup,
      ex:a.edges.filter(function(e){return e.cls==='expr';}).map(function(e){return e.num+':'+names[e.a]+'-'+names[e.b]+':'+e.km;}),
      nat:a.edges.filter(function(e){return e.cls==='nat';}).slice(0,3).map(function(e){return e.tip;})};
  })()`);
  console.log("D1", JSON.stringify({ n: d1.n, edges: d1.edges, cls: d1.cls, same: d1.same, bad: d1.bad, dup: d1.dup, ex: d1.ex.slice(0, 3), nat: d1.nat.slice(0, 1) }));
  chk("D1", d1.n >= 10 && d1.edges >= d1.n && d1.cls.expr > 0 && d1.cls.nat > 0 && d1.cls.prov > 0 &&
    d1.same && d1.bad.length === 0 && d1.dup === 0 && /^G\d+/.test(d1.ex[0] || ''), d1);

  // ---------- 4) 市层（d=2）：国道（连市辖区/驻地）＋省道（县区间），成网 ----------
  const d2 = await page.eval(`(function(){
    var city=WORLD.city, cs=HX.drill.geoCells(2,'jianglan',city);
    var a=HX.transport.roadNet(2,'jianglan',city,null,null,cs);
    var b=HX.transport.roadNet(2,'jianglan',city,null,null,cs);
    var bad=[], names=cs.map(function(c){return c.t.n;}), nums={}, dup=0;
    a.edges.forEach(function(e){
      if(!(e.km>=4&&e.min>0))bad.push('km');
      if(!/^[GS]\\d{2,3}$/.test(e.num||''))bad.push('num');
      if(e.name.indexOf(e.cls==='nat'?'国道':'省道')!==0)bad.push('cls');
      if(nums[e.num])dup++; nums[e.num]=1;
    });
    return {city:city,n:cs.length,edges:a.edges.length,cls:a.cls,same:JSON.stringify(a)===JSON.stringify(b),bad:bad.slice(0,5),dup:dup,
      sample:a.edges.slice(0,2).map(function(e){return names[e.a]+'-'+names[e.b]+':'+e.tip;})};
  })()`);
  console.log("D2", JSON.stringify({ city: d2.city, n: d2.n, edges: d2.edges, cls: d2.cls, same: d2.same, bad: d2.bad, dup: d2.dup, sample: d2.sample }));
  chk("D2", d2.n >= 8 && d2.edges >= d2.n - 1 + 1 && d2.cls.nat > 0 && d2.cls.prov > 0 && d2.same && d2.bad.length === 0 && d2.dup === 0, d2);

  // ---------- 5) 县层（d=3）：县道（连驻地镇）＋乡道（镇间），成网 ----------
  const d3 = await page.eval(`(function(){
    var city=WORLD.city, county=WORLD.county, cs=HX.drill.geoCells(3,'jianglan',city,county);
    var a=HX.transport.roadNet(3,'jianglan',city,county,null,cs);
    var bad=[];
    a.edges.forEach(function(e){ if(!(e.km>=3&&e.min>0&&/^[XY]\\d{3}$/.test(e.num||'')))bad.push(e.num+'/'+e.km); });
    return {n:cs.length,edges:a.edges.length,cls:a.cls,bad:bad.slice(0,5),
      sample:a.edges.slice(0,3).map(function(e){return e.tip;})};
  })()`);
  console.log("D3", JSON.stringify({ n: d3.n, edges: d3.edges, cls: d3.cls, bad: d3.bad, sample: d3.sample }));
  chk("D3", d3.n >= 8 && d3.edges >= d3.n && d3.cls.county > 0 && d3.cls.town > 0 && d3.bad.length === 0, d3);

  // ---------- 6) 村层（d=4）：村道按每村通村路里程/硬化率逐一成边（除驻地村外一个不少） ----------
  const d4 = await page.eval(`(function(){
    var city=WORLD.city, county=WORLD.county;
    var cs3=HX.drill.geoCells(3,'jianglan',city,county), town=cs3[0].t.n;
    var cs=HX.drill.geoCells(4,'jianglan',city,county,town);
    var vt=HX.village.forTown('jianglan',city,county,town);
    var a=HX.transport.roadNet(4,'jianglan',city,county,town,cs);
    var byName={}; vt.list.forEach(function(v){byName[v.n]=v;});
    var cidx={}; cs.forEach(function(c,q){cidx[c.t.n]=q;});
    var bad=[], seat=-1;
    cs.forEach(function(c,q){ if(c.t.seat&&seat<0)seat=q; });
    a.edges.forEach(function(e){
      var v=byName[cs[e.b].t.n];
      if(!v)bad.push('name:'+cs[e.b].t.n);
      else {
        if(e.km!==Math.round(v.roads.km))bad.push('km:'+e.km+'/'+v.roads.km);
        if(e.hard!==v.roads.hard)bad.push('hard');
        if(e.tip.indexOf('硬化率 '+v.roads.hard+'%')<0)bad.push('tip');
      }
      if(e.a!==seat)bad.push('seat');
      if(!/^C\\d{3}$/.test(e.num||''))bad.push('num:'+e.num);
    });
    return {town:town,n:cs.length,seat:cs[seat]&&cs[seat].t.n,edges:a.edges.length,cls:a.cls,bad:bad.slice(0,5),miss:a.miss||0,
      sample:a.edges.slice(0,2).map(function(e){return e.tip;})};
  })()`);
  console.log("D4", JSON.stringify({ town: d4.town, n: d4.n, seat: d4.seat, edges: d4.edges, cls: d4.cls, bad: d4.bad, miss: d4.miss, sample: d4.sample }));
  chk("D4", d4.n >= 5 && d4.edges === d4.n - 1 && d4.cls.vil === d4.n - 1 && d4.bad.length === 0 && d4.miss === 0 && !!d4.seat, d4);

  // ---------- 7) 界面：省/市/县/村 四层下钻都绘出 .gd-highway，路号牌省层 ≤12、市层 ≤4；切换层与开关 ----------
  const ui = await page.eval(`(function(){
    function shot(sel){
      var svg=document.getElementById('gd-map-svg');
      if(!svg)return null;
      var hw=svg.querySelectorAll('.gd-hw');
      var t0=hw[0]?hw[0].querySelector('title'):null;
      return {d:svg.getAttribute('data-d'),hw:hw.length,
        expr:svg.querySelectorAll('.gd-hw.expr').length,nat:svg.querySelectorAll('.gd-hw.nat').length,prov:svg.querySelectorAll('.gd-hw.prov').length,
        county:svg.querySelectorAll('.gd-hw.county').length,town:svg.querySelectorAll('.gd-hw.town').length,vil:svg.querySelectorAll('.gd-hw.vil').length,
        caseN:svg.querySelectorAll('.gd-hw-case').length,tag:svg.querySelectorAll('.gd-hwtag').length,
        tr:svg.querySelectorAll('.gd-transport').length,grp:svg.querySelectorAll('.gd-highway').length,
        hwOn:svg.getAttribute('data-hw'),btn:!!document.querySelector('.gd-hwbtn.on'),btnTxt:(document.querySelector('.gd-hwbtn')||{}).textContent||'',
        tip:t0?t0.textContent.slice(0,40):'',cells:svg.querySelectorAll('.gd-cell').length};
    }
    G.screen='map';
    G.mapSel={k:'jianglan',d:1,city:null,county:null,town:null,village:null};render();
    var a=shot();
    G.mapSel={k:'jianglan',d:2,city:WORLD.city,county:null,town:null,village:null};render();
    var b=shot();
    G.mapSel={k:'jianglan',d:3,city:WORLD.city,county:WORLD.county,town:null,village:null};render();
    var c=shot();
    var cs3=HX.drill.geoCells(3,'jianglan',WORLD.city,WORLD.county), tw=cs3[0].t.n;
    G.mapSel={k:'jianglan',d:4,city:WORLD.city,county:WORLD.county,town:tw,village:null};render();
    var e=shot();
    /* 开关：点「公路」按钮 → 图层隐藏；再点恢复 */
    HX.drill.toggleHighway();
    var svg=document.getElementById('gd-map-svg');
    var off={d:svg.getAttribute('data-hw'),btn:!!document.querySelector('.gd-hwbtn.on'),disp:getComputedStyle(svg.querySelector('.gd-highway')).display,
      n:svg.querySelectorAll('.gd-hw').length};
    HX.drill.toggleHighway();
    var svg2=document.getElementById('gd-map-svg');
    var on={d:svg2.getAttribute('data-hw'),btn:!!document.querySelector('.gd-hwbtn.on'),disp:getComputedStyle(svg2.querySelector('.gd-highway')).display};
    /* 省层缩放：路号牌随缩放保持屏幕大小（data-mx + inv） */
    G.mapSel={k:'jianglan',d:1,city:null,county:null,town:null,village:null};render();
    var tag=document.querySelector('#gd-map-svg .gd-hwtag');
    var h0=tag?tag.getBoundingClientRect().height:0;
    HX.drill.zoom(1.25);HX.drill.zoom(1.25);
    var h1=tag?tag.getBoundingClientRect().height:0;
    HX.drill.reset();
    var ovf=document.documentElement.scrollWidth-document.documentElement.clientWidth;
    G.screen=null;render();
    return {a:a,b:b,c:c,e:e,off:off,on:on,h0:Math.round(h0*10)/10,h1:Math.round(h1*10)/10,ovf:ovf};
  })()`);
  console.log("UI", JSON.stringify(ui));
  const u = ui;
  chk("UI 省层 d=1", u.a && u.a.d === '1' && u.a.grp === 1 && u.a.tr >= 1 && u.a.hw >= 12 && u.a.expr > 0 && u.a.nat > 0 && u.a.prov > 0 && u.a.caseN === u.a.hw && u.a.tag > 0 && u.a.tag <= 12 && u.a.hwOn === 'on' && u.a.btn && u.a.btnTxt === '公路' && /公里 · 约/.test(u.a.tip), u.a);
  chk("UI 市层 d=2", u.b && u.b.d === '2' && u.b.hw === u.b.nat + u.b.prov && u.b.nat > 0 && u.b.prov > 0 && u.b.tag > 0 && u.b.tag <= 4 && u.b.cells === d2.n, u.b);
  chk("UI 县层 d=3", u.c && u.c.d === '3' && u.c.hw === u.c.county + u.c.town && u.c.county > 0 && u.c.town > 0 && u.c.county + u.c.town >= u.c.cells, u.c);
  chk("UI 村层 d=4", u.e && u.e.d === '4' && u.e.hw === u.e.vil && u.e.vil === u.e.cells - 1 && u.e.tag === 0, u.e);
  chk("UI 公路开关", u.off.d === 'off' && !u.off.btn && u.off.disp === 'none' && u.off.n > 0 && u.on.d === 'on' && u.on.btn && u.on.disp !== 'none', { off: u.off, on: u.on });
  chk("UI 路号牌随缩放", u.h0 > 6 && Math.abs(u.h1 - u.h0) < 1.6, { h0: u.h0, h1: u.h1 });
  chk("UI 无横向溢出", u.ovf <= 0, { ovf: u.ovf });

  // ---------- 8) 地图屏「交通网络」面板补普通公路网统计 ----------
  const scr = await page.eval(`(function(){
    var h=HX.transport.screenHtml({k:'jianglan'});
    var t=h.replace(/<[^>]+>/g,''), i=t.indexOf('普通公路网');
    return {has:h.indexOf('普通公路网')>=0,txt:i>=0?t.slice(i,i+170):'',hasToggle:h.indexOf('「公路」')>=0};
  })()`);
  console.log("SCREEN", JSON.stringify(scr));
  chk("SCREEN 公路网统计", scr.has && /本省高速 \d+ 条 · 国道 \d+ 条 · 省道 \d+ 条/.test(scr.txt) && /市域 国道 \d+ · 省道 \d+/.test(scr.txt) && /县 县道 \d+ · 乡道 \d+/.test(scr.txt) && /村道 \d+/.test(scr.txt) && scr.hasToggle, scr);

  console.log("errors", page.errors.length, page.errors.slice(0, 3).join(" | "));
  console.log(bad === 0 ? "V8ROAD ALL OK" : ("V8ROAD FAILED " + bad));
  return bad === 0;
}
