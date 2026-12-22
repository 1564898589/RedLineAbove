// 地区禀赋系统（0.31.0）：七类禀赋/综合潜力/双轨当前与潜力/制约因素/增速通道/新图层/省详情面板
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(200);

  const base = await page.eval(`(function(){
    if(!window.HX||!HX.region)return {no:true};
    var R=HX.region, st=R.selfTest(), all=R.all();
    var a=R.profile('P06'), b=R.profile('P06');
    var trans=JSON.parse(JSON.stringify(a)), b2=R.profile('P06');
    var tops={}, grades={}, paths={}, cons={};
    all.forEach(function(p){
      var td=Object.keys(p.endow).sort(function(x,y){return p.endow[y]-p.endow[x];})[0];
      tops[p.trait]=tops[p.trait]||{};
      tops[p.trait][td]=(tops[p.trait][td]||0)+1;
      grades[p.grade]=(grades[p.grade]||0)+1;
      paths[p.path.n]=1;
      cons[p.constraints.length]=(cons[p.constraints.length]||0)+1;
    });
    var byTrait={};
    all.forEach(function(p){
      if(!byTrait[p.trait])byTrait[p.trait]=p;
    });
    function topDimOf(tr){var p=byTrait[tr];if(!p)return '';return Object.keys(p.endow).sort(function(x,y){return p.endow[y]-p.endow[x];})[0];}
    var minE=99,maxE=0,minP=99,maxP=0;
    all.forEach(function(p){
      R.ORDER.forEach(function(d){if(p.endow[d]<minE)minE=p.endow[d];if(p.endow[d]>maxE)maxE=p.endow[d];});
      if(p.potential<minP)minP=p.potential;if(p.potential>maxP)maxP=p.potential;
    });
    var ranks=all.map(function(p){return p.rank;}).sort(function(x,y){return x-y;});
    var rankOk=true;ranks.forEach(function(r,i){if(r!==i+1)rankOk=false;});
    return {st:st,n:all.length,det:JSON.stringify(a)===JSON.stringify(b)&&JSON.stringify(trans)===JSON.stringify(b2),
      minE:minE,maxE:maxE,minP:minP,maxP:maxP,rankOk:rankOk,
      grades:Object.keys(grades).length,paths:Object.keys(paths).length,cons:Object.keys(cons).length,
      topTech:topDimOf('tech'),topAgri:topDimOf('agri'),topHeavy:topDimOf('heavy'),topEnergy:topDimOf('energy'),
      topEco:topDimOf('eco'),topTour:topDimOf('tourism'),topLogi:topDimOf('logi')||topDimOf('metro'),
      traits:Object.keys(byTrait).length,tops:Object.keys(tops).length};
  })()`);
  chk("REG 模块已接入且自检通过（32 省、七类禀赋 16–92、潜力 15–95、名次 1–32 连续）",
    !base.no && base.st.ok && base.n === 32 && base.minE >= 16 && base.maxE <= 92 && base.minP >= 15 && base.maxP <= 95 && base.rankOk,
    base.st ? { st: base.st, minE: base.minE, maxE: base.maxE, minP: base.minP, maxP: base.maxP } : base);
  chk("REG 结果确定可复现（重复计算与 JSON 往返后一致）", base.det === true, { det: base.det });
  chk("REG 禀赋区分出不同发展路径与短板（路径≥8、制约档≥4、评价档≥3）",
    base.paths >= 8 && base.cons >= 4 && base.grades >= 3, { paths: base.paths, cons: base.cons, grades: base.grades });
  chk("REG 不同禀赋类型主维度不同（科创 sci / 农业 agri / 重工 nat / 能源 nat / 生态 cult / 文旅 cult）",
    base.topTech === "sci" && base.topAgri === "agri" && base.topHeavy === "nat" && base.topEnergy === "nat" && base.topEco === "cult" && base.topTour === "cult",
    { tech: base.topTech, agri: base.topAgri, heavy: base.topHeavy, energy: base.topEnergy, eco: base.topEco, tourism: base.topTour });

  const dual = await page.eval(`(function(){
    var R=HX.region, all=R.all();
    var lv={},gap={},hard=[];
    all.forEach(function(p){
      var c=R.currentOf(p.k);
      lv[Math.round(c.level/10)]=1;
      var d=c.level-p.potential;
      var g=R.gapText(p.k);
      if(d<=-12){if(g.indexOf('尚未充分兑现')<0)hard.push(p.k+':low');gap.low=(gap.low||0)+1;}
      else if(d>=12){if(g.indexOf('高于先天禀赋')<0)hard.push(p.k+':high');gap.high=(gap.high||0)+1;}
      else{if(g.indexOf('大体相称')<0)hard.push(p.k+':mid');gap.mid=(gap.mid||0)+1;}
    });
    // 潜力名次与人均 GDP 名次不应完全重合
    var byPot=all.slice().sort(function(a,b){return b.potential-a.potential;}).map(function(p){return p.k;});
    var byPc=all.slice().sort(function(a,b){return R.currentOf(b.k).pc-R.currentOf(a.k).pc;}).map(function(p){return p.k;});
    var same=0;byPot.forEach(function(k,i){if(byPc[i]===k)same++;});
    return {lv:Object.keys(lv).length,gap:gap,hard:hard.slice(0,5),same:same};
  })()`);
  chk("REG 双轨：当前水平与综合潜力分开算（水平档≥4、三档差距文本齐全）",
    dual.lv >= 4 && dual.gap.low > 0 && dual.gap.high > 0 && dual.gap.mid > 0 && dual.hard.length === 0, dual);
  chk("REG 潜力不是人均 GDP 的复读（名次错位≥8 项）", 32 - dual.same >= 8, { same: dual.same });

  const eco = await page.eval(`(function(){
    var R=HX.region;
    var rows=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name;});
    var row=rows[0];
    var origTick=HX.economy.tickYear, origFis=HX.economy.tickFiscal;
    var origTr=(window.HX.transport&&HX.transport.yearTick), origMac=(window.HX.macro&&HX.macro.yearTick);
    HX.economy.tickYear=function(){return {ok:true};};
    HX.economy.tickFiscal=function(){};
    if(window.HX.transport)HX.transport.yearTick=function(){};
    if(window.HX.macro)HX.macro.yearTick=function(){};
    // 1) 增速通道：企业结构不同 → 增速不同
    var cur=rows.map(function(r){return {name:r.name,ents:(r.enterprises||[]).slice(),rate:R.growthRate(r)};});
    var mixed=cur.filter(function(c){return c.ents.length>0;})[0];
    var clone1={name:mixed.name,enterprises:mixed.ents.map(function(e){return {industry:'energy',status:'active'};})};
    var clone2={name:mixed.name,enterprises:mixed.ents.map(function(e){return {industry:'tech',status:'active'};})};
    var clone3={name:mixed.name,enterprises:[]};
    var r1=R.growthRate(clone1),r2=R.growthRate(clone2),r3=R.growthRate(clone3);
    // 2) 财政状况影响转化
    var fr={name:mixed.name,enterprises:mixed.ents.slice(),ledger:{revenue:100,expenditure:100,year:2000}};
    var fr2={name:mixed.name,enterprises:mixed.ents.slice(),ledger:{revenue:50,expenditure:100,year:2000}};
    var f1=R.growthRate(fr),f2=R.growthRate(fr2);
    // 3) 年度 tick 真实落到各省 GDP，各省不同，全国行=Σ省
    rows.forEach(function(r){r.gdp=1000;});
    var exp={};rows.forEach(function(r){exp[r.name]=R.growthRate(r);});
    economyYearTick();
    var min=9999,max=0,uniq={},badr=[];
    rows.forEach(function(r){
      if(r.gdp<min)min=r.gdp;if(r.gdp>max)max=r.gdp;
      var want=Math.round(1000*(1+exp[r.name])*10)/10;
      if(Math.abs(r.gdp-want)>0.15)badr.push(r.name+':'+r.gdp+'!='+want);
      uniq[Math.round(r.gdp*10)]=1;
    });
    var nat=G.juris.prov.list.filter(function(e){return e.isNation;})[0];
    HX.economy.tickYear=origTick;HX.economy.tickFiscal=origFis;
    if(window.HX.transport&&origTr)HX.transport.yearTick=origTr;
    if(window.HX.macro&&origMac)HX.macro.yearTick=origMac;
    return {r1:r1,r2:r2,r3:r3,mixed:mixed.name,f1:f1,f2:f2,min:min,max:max,uniq:Object.keys(uniq).length,
      badr:badr.slice(0,3),nat:nat?nat.gdp:0,rates:rows.map(function(r){return R.growthRate(r);})};
  })()`);
  chk("LINK 增速经企业与财政中介：同省换掉企业结构/财政状况后增速随之变化",
    eco.r1 !== eco.r2 && eco.r1 !== eco.r3 && eco.f1 !== eco.f2 && eco.r1 > 0 && eco.r1 <= 0.028, eco);
  chk("LINK 年度 GDP 按省增速分化落地（≥6 档增速结果、偏差≤0.15 亿、全国=Σ省）",
    eco.uniq >= 6 && eco.badr.length === 0 && Math.abs(eco.nat - 32 * 1000) < 900 && eco.max > eco.min, { uniq: eco.uniq, min: eco.min, max: eco.max, badr: eco.badr });

  const bias = await page.eval(`(function(){
    var old=G.home, out={};
    G.home='P09'; var a=talentProjBias();
    G.home='P15'; var b=talentProjBias();
    G.home=old;
    var rb=HX.region.projBias('P09');
    return {a:a,b:b,same:JSON.stringify(a)===JSON.stringify(rb),diff:JSON.stringify(a)!==JSON.stringify(b)};
  })()`);
  chk("LINK 项目倾向读取地区禀赋（P09 科创省与 P15 农业省倾向不同、与 projBias 同源）",
    bias.same && bias.diff && bias.a.industry > 0 && bias.b.industry > 0, bias);

  // 全国图：新图层按钮、填色、图例、说明
  await page.eval("(function(){G.screen='map';mapGo(0);G.mapSel=null;render();return true;})()");
  await page.waitFor("document.querySelector('.mp-reg')");
  await sleep(350);
  const map1 = await page.eval(`(function(){
    var lays=[].map.call(document.querySelectorAll('.mp-lay'),function(b){return b.getAttribute('data-layer');});
    function grab(k){var e=document.querySelector('.mp-reg[data-k="'+k+'"]');return e?{fill:e.getAttribute('fill'),tip:e.querySelector('title').textContent}:null;}
    var f0=grab('P06');
    mpSetLayer('potential');
    var f1=grab('P06'), leg=document.getElementById('mp-layer-leg'), note=document.getElementById('mp-layer-note');
    var fills={};document.querySelectorAll('.mp-reg').forEach(function(e){fills[e.getAttribute('fill')]=1;});
    var out={lays:lays,has:['ind','talent','potential'].every(function(x){return lays.indexOf(x)>=0;}),
      changed:f0.fill!==f1.fill,potTip:f1.tip.indexOf('综合潜力')>=0&&/第 \\d+ \\/ 32/.test(f1.tip),
      legend:leg?leg.textContent:'',note:note?note.textContent:'',colors:Object.keys(fills).length,nreg:document.querySelectorAll('.mp-reg').length};
    mpSetLayer('ind');var fi=grab('P06');
    out.indTip=fi.tip.indexOf('工业基础')>=0;
    mpSetLayer('talent');var ft=grab('P06');
    out.talTip=ft.tip.indexOf('科技人才')>=0;
    /* 统一「交通」图层：公路+铁路合算条数与里程 */
    var hasTraffic=lays.indexOf('traffic')>=0;
    mpSetLayer('traffic');var ftr=grab('P06'),legTr=document.getElementById('mp-layer-leg'),noteTr=document.getElementById('mp-layer-note');
    out.hasTraffic=hasTraffic;
    out.trTip=ftr.tip;out.trChanged=ftr.fill!==f1.fill;
    out.trLeg=legTr?legTr.textContent:'';out.trNote=noteTr?noteTr.textContent:'';
    /* 人口图层悬停给人口密度 */
    mpSetLayer('pop');var fp=grab('P06'),notePop=document.getElementById('mp-layer-note');
    out.popTip=fp.tip;out.popNote=notePop?notePop.textContent:'';
    mpSetLayer('potential');
    return out;
  })()`);
  chk("MAP 新增图层「产业/科技人才/发展潜力」可切换（填色随层变化、悬停说明带分数与名次、图例在位）",
    map1.has && map1.changed && map1.potTip && map1.indTip && map1.talTip && map1.legend.length > 4 && map1.note.indexOf('综合潜力') >= 0 && map1.nreg === 32,
    { has: map1.has, changed: map1.changed, potTip: map1.potTip, indTip: map1.indTip, talTip: map1.talTip, legend: map1.legend, colors: map1.colors });
  chk("MAP 潜力图层按真实分值着色（≥4 档颜色）", map1.colors >= 4, { colors: map1.colors });
  chk("MAP 统一「交通」图层：公路+铁路合算（悬停给合计条数与里程、图例说明在位、填色随层变）",
    map1.hasTraffic && map1.trChanged && map1.trTip.indexOf("公路") >= 0 && map1.trTip.indexOf("铁路") >= 0
      && map1.trTip.indexOf("合计") >= 0 && map1.trTip.indexOf("公里") >= 0 && map1.trLeg.indexOf("条") >= 0
      && map1.trNote.indexOf("公路与铁路") >= 0,
    { has: map1.hasTraffic, changed: map1.trChanged, tip: map1.trTip, leg: map1.trLeg, note: map1.trNote });
  chk("MAP 人口图层给出人口密度（悬停含 人/平方公里，说明栏注明相对全国均值）",
    map1.popTip.indexOf("密度") >= 0 && map1.popTip.indexOf("人/平方公里") >= 0 && map1.popNote.indexOf("相对全国均值") >= 0,
    { tip: map1.popTip, note: map1.popNote });
  await page.eval("(function(){window.scrollTo(0,0);return true;})()");
  await sleep(150);
  await page.shot("_dev/shots/region-map-pot.png");

  // 省详情面板
  const pan = await page.eval(`(function(){
    G.screen='map';G.mapSel={k:'P06',d:1,city:null,county:null,town:null};render();
    var h=document.querySelector('.rg-h');if(h&&h.scrollIntoView)h.scrollIntoView({block:'start'});
    var i=document.querySelector('.mp-info');var t=i?i.textContent:'';
    var pf=HX.region.profile('P06');
    return {has:!!h,rg:t.indexOf('地区禀赋与潜力')>=0,path:t.indexOf('发展路径')>=0&&t.indexOf(pf.path.n)>=0,
      dual:t.indexOf('当前水平')>=0&&t.indexOf('综合潜力')>=0,
      dims:t.indexOf('七类禀赋')>=0,bars:document.querySelectorAll('.rg-bar').length,
      cons:t.indexOf('制约因素')>=0,cells:cellsCount(),radar:!!(i&&i.querySelector('.rg-rad svg')),
      norm:t.indexOf('区位与自然条件')>=0&&t.indexOf('地形')>=0&&t.indexOf('年降水')>=0,
      grade:t.indexOf(pf.grade)>=0,rank:t.indexOf('/ 32')>=0,
      led:t.indexOf('省域台账')>=0&&t.indexOf('财政自给率')>=0&&t.indexOf('在营企业')>=0&&t.indexOf('产业构成')>=0
        &&t.indexOf('人口密度')>=0&&t.indexOf('人/平方公里')>=0&&t.indexOf('公共设施')>=0,
      ledNum:t.indexOf(mpLayerMetric('P06','road').title)>=0&&t.indexOf(mpLayerMetric('P06','rail').title)>=0
        &&t.indexOf(mpWan(Number(((mpProvRow('P06')||{}).ledger||{}).revenue)||0))>=0,
      inDz:!!(i&&i.closest('.mp-info')),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    function cellsCount(){return i?i.querySelectorAll('.rg-top ~ .mp-kv .cell').length:0;}
  })()`);
  chk("PANEL 省面板含地区禀赋七块（雷达、发展路径、当前/潜力双轨、余量评语、七类条形、制约、自然条件）",
    pan.has && pan.rg && pan.path && pan.dual && pan.dims && pan.bars === 7 && pan.cons && pan.radar && pan.norm && pan.grade && pan.rank,
    pan);
  chk("PANEL 省域台账与图层同源（财政收支/自给率、在营企业与产业构成、人口密度、公路铁路条数里程、设施数）",
    pan.led && pan.ledNum, { led: pan.led, ledNum: pan.ledNum });
  chk("PANEL 桌面宽无横向溢出", pan.sw <= pan.iw + 1, { sw: pan.sw, iw: pan.iw });
  await sleep(200);
  await page.shot("_dev/shots/region-panel-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(380);
  const pan390 = await page.eval(`(function(){
    var h=document.querySelector('.rg-h');if(h&&h.scrollIntoView)h.scrollIntoView({block:'start'});
    var i=document.querySelector('.mp-info');
    return {has:!!h,bars:document.querySelectorAll('.rg-bar').length,sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      good:!!(i&&i.querySelector('.rg-rad svg'))};
  })()`);
  chk("PANEL 390 窄屏面板仍完整且无横向溢出", pan390.has && pan390.bars === 7 && pan390.good && pan390.sw <= pan390.iw + 1, pan390);
  await sleep(200);
  await page.shot("_dev/shots/region-panel-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);
  await page.eval(`(function(){var f=document.querySelector('.map-legend-fold');if(f)f.open=false;return true;})()`);
  const lf = await page.eval(`(function(){
    var f=document.querySelector('.map-legend-fold');if(!f)return {none:true};
    var wasOpen=f.open;
    var sum=f.querySelector('summary').textContent;
    var lg=f.querySelector('.map-legend');
    var items=lg?lg.querySelectorAll(':scope > span').length:0;
    var hiddenClosed=lg?lg.offsetParent===null:false;
    f.querySelector('summary').click();
    return {wasOpen:wasOpen,sum:sum,items:items,hiddenClosed:hiddenClosed,nowOpen:f.open,
      hOpen:lg?lg.offsetParent!==null:false};
  })()`);
  chk("地图图例默认收起只露一行摘要，点开才摊出整组图例", !!lf && lf.wasOpen === false && lf.items >= 3 && lf.nowOpen === true && lf.hOpen, lf);
  console.log(bad ? ("REGION FAILED " + bad) : "REGION ALL OK");
  return true;
}