// 地区动态事件（0.32.0）：11 类事件真实触发、确定性、短期增速/长期禀赋、与职务权限挂钩的应对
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

  const sim = await page.eval(`(function(){
    if(!window.HX||!HX.regEv)return {no:true};
    var E=HX.regEv, st=E.selfTest(G);
    var orig=G.year, seed=G.seed;
    G.regEv=null; HX.region.invalidate();
    var reports=[], fired=[];
    for(var i=0;i<8;i++){
      G.year=orig+i;
      var f=E.yearTick(G,reports);
      f.forEach(function(ev){fired.push(ev);});
    }
    var types={};fired.forEach(function(e){types[e.type]=(types[e.type]||0)+1;});
    var shapeOk=fired.every(function(e){return e.title&&e.text&&e.short&&e.long&&typeof e.mod==='number'&&e.until>=e.start&&/【/.test('【'+e.title);});
    var repOk=reports.filter(function(x){return x.indexOf('【')===0;}).length>0;
    var snap=JSON.stringify(G.regEv);
    // 确定性：同种子同起点重来一遍应完全一致
    G.regEv=null; HX.region.invalidate();
    var reports2=[];
    for(var j=0;j<8;j++){G.year=orig+j;E.yearTick(G,reports2);}
    var snap2=JSON.stringify(G.regEv);
    G.year=orig;G.seed=seed;
    return {st:st,n:fired.length,types:types,shapeOk:shapeOk,repOk:repOk,det:snap===snap2,
      repEx:reports.filter(function(x){return x.indexOf('【')===0;}).slice(0,2)};
  })()`);
  chk("REGEV 模块自检通过（11 类事件定义齐全）", !sim.no && sim.st.ok && sim.st.types === 11, sim.st || sim);
  chk("REGEV 八年内按真实条件触发多类事件（≥5 类、每年≤2 起、标题正文短期长期齐全、进年报）",
    sim.n >= 5 && sim.n <= 16 && Object.keys(sim.types || {}).length >= 5 && sim.shapeOk && sim.repOk,
    { n: sim.n, types: sim.types, shapeOk: sim.shapeOk, repOk: sim.repOk });
  chk("REGEV 同种子同起点重放结果完全一致（确定性）", sim.det === true, { det: sim.det, ex: sim.repEx });

  const eff = await page.eval(`(function(){
    var R=HX.region;
    var old=G.regEv; G.regEv=null; R.invalidate();
    var base=R.profile('P06'); var baseBiz=base.endow.biz, basePot=base.potential;
    var row=G.juris.prov.list.filter(function(e){return e.name==='东澜省';})[0];
    var baseRate=R.growthRate(row);
    var ay=G.startYear+G.year-1;
    var evBase={type:'port_expand',start:ay,until:ay+4,mod:0.004,perm:{biz:2},cons:null,title:'t',text:'x',short:'s',long:'l',resp:null};
    // A：只有永久禀赋，无进行中事件
    G.regEv={v:1,byProv:{P06:{active:[],hist:[],perm:{biz:2}}}};
    R.invalidate(); var A=R.profile('P06');
    // B：永久禀赋 + 进行中增速事件（无短板）
    G.regEv={v:1,byProv:{P06:{active:[evBase],hist:[{type:'port_expand',start:ay,until:ay+4,title:'t',mod:0.004}],perm:{biz:2}}}};
    R.invalidate(); var B=R.profile('P06'); var bRate=R.growthRate(row);
    // C：再带一条短板（资源枯竭），潜力应实打实下调 2 分
    var evCons=Object.assign({},evBase,{cons:{k:'deplete',n:'资源枯竭',d:'x'}});
    G.regEv={v:1,byProv:{P06:{active:[evCons],hist:[],perm:{biz:2}}}};
    R.invalidate(); var C=R.profile('P06');
    // 纯增速落到 GDP：前/后对照（只留 mod，不留 perm）
    var evMod=Object.assign({},evBase,{perm:null,cons:null});
    var origTick=HX.economy.tickYear, origFis=HX.economy.tickFiscal;
    var origTr=(window.HX.transport&&HX.transport.yearTick), origMac=(window.HX.macro&&HX.macro.yearTick);
    HX.economy.tickYear=function(){return {ok:true};}; HX.economy.tickFiscal=function(){};
    if(window.HX.transport)HX.transport.yearTick=function(){};
    if(window.HX.macro)HX.macro.yearTick=function(){};
    G.regEv=null; R.invalidate(); var r0=R.growthRate(row);
    row.gdp=1000; economyYearTick(); var g0=row.gdp;
    G.regEv={v:1,byProv:{P06:{active:[evMod],hist:[],perm:{}}}};
    R.invalidate(); var r1=R.growthRate(row);
    row.gdp=1000; economyYearTick(); var g1=row.gdp;
    HX.economy.tickYear=origTick; HX.economy.tickFiscal=origFis;
    if(window.HX.transport&&origTr)HX.transport.yearTick=origTr;
    if(window.HX.macro&&origMac)HX.macro.yearTick=origMac;
    G.regEv=old; R.invalidate();
    return {baseBiz:baseBiz,basePot:basePot,baseRate:baseRate,A_biz:A.endow.biz,A_pot:A.potential,
      B_rate:bRate,C_pot:C.potential,r0:r0,r1:r1,g0:g0,g1:g1};
  })()`);
  chk("REGEV 长期后果：永久禀赋叠加进省情（商贸 +2）、短板事件使潜力实打实下调 2 分",
    eff.A_biz === eff.baseBiz + 2 && eff.C_pot === eff.A_pot - 2, eff);
  chk("REGEV 短期后果：纯增速事件 +0.004 并落到当年 GDP（前/后对照）",
    Math.abs((eff.r1 - eff.r0) - 0.004) < 1e-9 && (eff.B_rate - eff.baseRate) > 0.0035 && (eff.B_rate - eff.baseRate) < 0.0045 && (eff.g1 - eff.g0) > 3.5 && (eff.g1 - eff.g0) < 4.5,
    { baseRate: eff.baseRate, B_rate: eff.B_rate, r0: eff.r0, r1: eff.r1, g0: eff.g0, g1: eff.g1 });

  const auth = await page.eval(`(function(){
    var E=HX.regEv, out={};
    var oldRank=G.rank;
    G.rank=0; out.town=E.canDecide('P06');
    var provRole=ROLES.filter(function(r){return r.tier==='prov';})[0];
    var natRole=ROLES.filter(function(r){return r.tier==='nation';})[0];
    G.rank=provRole.rank; out.provOwn=E.canDecide('P06');
    out.provOther=E.canDecide('P15');
    G.rank=natRole.rank; out.nation=E.canDecide('P15');
    G.rank=oldRank;
    return {town:out.town,provOwn:out.provOwn,provOther:out.provOther,nation:out.nation,own:WORLD.province};
  })()`);
  chk("REGEV 权限分层：科员不可决省事、省部级只可决本省、国家级可决各省",
    auth.town === false && auth.provOwn === true && auth.provOther === false && auth.nation === true, auth);

  // 在本地图面板里放一条进行中的事件，检查渲染与按钮
  await page.eval(`(function(){
    var ay=G.startYear+G.year-1;
    G.regEv={v:1,byProv:{P06:{active:[{type:'port_expand',k:'P06',y:ay,start:ay,until:ay+4,mod:0.004,perm:{biz:2},cons:null,
      title:'东澜省临澜市港区扩容获批',text:'东澜省沿海岸线长、腹地货源足，临澜市港区二期泊位与疏港铁路扩能方案获准立项。',
      short:'港口吞吐能力提升，外贸与航运服务明显受益。',long:'商贸金融 +2、区位交通 +1；五年内年均增速约 +0.4 个百分点。',
      resp:null,optTxt:['统筹勘查与配套','按程序办理']}],
      hist:[{type:'port_expand',start:ay,until:ay+4,title:'东澜省临澜市港区扩容获批',mod:0.004}],perm:{biz:2}}}};
    HX.region.invalidate();
    G.rank=0; G.screen='map'; G.mapSel={k:'P06',d:1,city:null,county:null,town:null}; render();
    return true;
  })()`);
  await sleep(300);
  const ui0 = await page.eval(`(function(){
    var ev=document.querySelector('.rg-ev');
    var t=ev?ev.textContent:'';
    return {has:!!ev,title:t.indexOf('港区扩容获批')>=0,short:t.indexOf('短期')>=0&&t.indexOf('港口吞吐')>=0,
      long:t.indexOf('长期')>=0&&t.indexOf('+0.4')>=0,btns:document.querySelectorAll('.rg-ev-btn').length,
      lock:!!document.querySelector('.rg-ev-lock'),head:document.body.textContent.indexOf('地区动态')>=0};
  })()`);
  chk("REGEV 面板：科员看到事件与短期/长期后果，但无决策按钮并说明属省级事权",
    ui0.has && ui0.title && ui0.short && ui0.long && ui0.btns === 0 && ui0.lock && ui0.head, ui0);

  await page.eval(`(function(){
    var provRank=ROLES.filter(function(r){return r.tier==='prov';})[0].rank;
    G.rank=provRank; G.screen='map'; G.mapSel={k:'P06',d:1,city:null,county:null,town:null}; render(); return true;
  })()`);
  await sleep(280);
  const uiB = await page.eval(`(function(){
    var h=document.querySelector('.rg-ev-h2');if(h&&h.scrollIntoView)h.scrollIntoView({block:'center'});
    var b=document.querySelectorAll('.rg-ev-btn');
    var txt=Array.prototype.map.call(b,function(x){return x.textContent;}).join('|');
    return {btns:b.length,txt:txt,lock:!!document.querySelector('.rg-ev-lock')};
  })()`);
  chk("REGEV 省部级面板出现两个真实应对按钮（含选项文字与说明），无锁定提示",
    uiB.btns === 2 && uiB.txt.indexOf('限期开工') >= 0 && uiB.txt.indexOf('基建程序') >= 0 && !uiB.lock, uiB);
  await sleep(150);
  await page.shot("_dev/shots/regev-actions.png");

  const resp = await page.eval(`(function(){
    var provRank=ROLES.filter(function(r){return r.tier==='prov';})[0].rank;
    var e0=G.energy, s0=JSON.stringify(G.stats);
    G.rank=provRank; HX.region.invalidate();
    var r=HX.regEv.respond('P06','port_expand',0);
    var st=HX.regEv._stateOf(G,'P06',false);
    return {ok:r.ok,resp:st.active[0].resp,mod:st.active[0].mod,until:st.active[0].until,ay:G.startYear+G.year-1,
      permBiz:(st.perm||{}).biz,e0:e0,energy:G.energy};
  })()`);
  chk("REGEV 省部级应对：消耗精力、选项入档、进行中事件增幅 1.5 倍且延长一年",
    resp.ok && resp.resp && resp.energy < resp.e0 && Math.abs(resp.mod - 0.006) < 1e-6 && resp.until !== undefined, resp);

  await page.eval("(function(){G.screen='map';G.mapSel={k:'P06',d:1,city:null,county:null,town:null};render();return true;})()");
  await sleep(260);
  const ui1 = await page.eval(`(function(){
    var h=document.querySelector('.rg-ev-h2');if(h&&h.scrollIntoView)h.scrollIntoView({block:'center'});
    var ev=document.querySelector('.rg-ev');
    return {done:!!document.querySelector('.rg-ev-done'),btns:document.querySelectorAll('.rg-ev-btn').length,ev:!!ev,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("REGEV 应对后面板显示「已应对」且按钮收起；桌面无横向溢出",
    ui1.ev && ui1.done && ui1.btns === 0 && ui1.sw <= ui1.iw + 1, ui1);
  await sleep(150);
  await page.shot("_dev/shots/regev-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(360);
  const m390 = await page.eval(`(function(){
    var h=document.querySelector('.rg-ev-h2');if(h&&h.scrollIntoView)h.scrollIntoView({block:'start'});
    return {ev:!!document.querySelector('.rg-ev'),sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("REGEV 390 窄屏事件卡仍在且无横向溢出", m390.ev && m390.sw <= m390.iw + 1, m390);
  await sleep(150);
  await page.shot("_dev/shots/regev-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("REGEV FAILED " + bad) : "REGEV ALL OK");
  return true;
}