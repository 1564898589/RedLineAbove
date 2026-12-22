// 历史世界重建专项（1940—1999 六十年模拟 / 2000 开局继承 / 历史档案中心 / 2000 后继续写账）
// 运行：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-histworld.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let fails = 0, pass = 0;
function ok(name, cond, info) {
  if (cond) { pass++; return; }
  fails++;
  console.log("FAIL " + name + (info !== undefined ? " · " + JSON.stringify(info).slice(0, 170) : ""));
}
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && G.histsim");
  await page.eval("(function(){ if(G.queue&&G.queue.length){ while(G.queue.length) G.queue.shift(); } return true; })()");

  /* 1. 模块与 8 个抽查年（1940/1950/1960/1970/1980/1990/1999/2000） */
  const base = await page.eval(`(function(){
    var H=G.histsim, out={};
    out.self=HX.histsim.selfTest(G);
    out.v=H.v; out.n=H.years.length; out.y0=H.years[0].year; out.y1=H.years[H.years.length-1].year;
    out.years=[1940,1950,1960,1970,1980,1990,1999,2000].map(function(y){
      if(y===2000){ var L=G.juris.prov.list.filter(function(x){return !x.isNation;})[0]; return {y:2000, gdp:Math.round(G.macro.nation.gdp*10)/10, pop:L?L.pop:0, rev:L&&L.ledger?L.ledger.revenue:0, debt:L&&L.ledger?L.ledger.debt:0, ledger:!!L.ledger, macroYear:G.macro.year}; }
      var r=H.years.filter(function(x){return x.year===y;})[0];
      return r?{y:y,gdp:r.gdp,pop:r.pop,rev:r.fiscal.revenue,debt:r.fiscal.debt,ratio:r.fiscal.debtRatio,ev:(r.events||[]).length,src:r.basis}:null;
    });
    out.seqOk=true; for(var i=1;i<H.years.length;i++){ if(H.years[i].year!==H.years[i-1].year+1){out.seqOk=false;break;} }
    return out;
  })()`);
  ok("H1 模块安装且自检通过", base.self.length === 0 && base.v === 1, base.self);
  ok("H2 1940—1999 连续 60 年、无断年无重复", base.n >= 60 && base.y0 === 1940 && base.y1 >= 1999 && base.seqOk, { n: base.n, y0: base.y0, y1: base.y1 });
  ok("H3 8 个抽查年均有完整数据且 1940—1999 增长合理", base.years.every(function(x) { return x && x.gdp > 0 && x.pop > 0 && x.rev > 0 && x.debt > 0; }) && base.years[0].gdp < base.years[6].gdp * 0.5 && base.years[0].pop < base.years[6].pop && base.years[3].gdp > base.years[2].gdp * 0.5, base.years);

  /* 2. 财政债务恒等式与税收结构 */
  const fin = await page.eval(`(function(){
    var H=G.histsim, bad=[], taxBad=[], n=0;
    for(var i=1;i<H.years.length;i++){
      var a=H.years[i-1], b=H.years[i];
      var expDebt=a.fiscal.debt*(1+(b.fiscal.debtRate||0.048)) - b.fiscal.balance;
      var diff=Math.abs(expDebt-b.fiscal.debt);
      if(diff>60) bad.push({y:b.year,diff:diff});
      var t=b.fiscal.taxStructure, sum=(t.agri||0)+(t.industry||0)+(t.commerce||0)+(t.stateDividend||0)+(t.other||0);
      if(Math.abs(sum-b.fiscal.revenue)>b.fiscal.revenue*0.01+1) taxBad.push({y:b.year,sum:sum,rev:b.fiscal.revenue});
      n++;
    }
    return {n:n,bad:bad.slice(0,5),taxBad:taxBad.slice(0,5),ok:bad.length===0&&taxBad.length===0};
  })()`);
  ok("H4 1941—1999 省/国家债务连续恒等式成立", fin.bad.length === 0, fin.bad);
  ok("H5 税收结构与财政收入闭合", fin.taxBad.length === 0, fin.taxBad);

  /* 3. 2000 继承：宏观、省账本、企业、派系、NPC、军事、银行、股市 */
  const inherit = await page.eval(`(function(){
    var H=G.histsim, L=H.years[H.years.length-1], out={};
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    out.rows=rows.length; out.macro={year:G.macro.year,last:G.macro.lastYear,gdp:G.macro.nation.gdp,cpi:G.macro.nation.cpi,inf:G.macro.nation.inflation,exp:G.macro.nation.exports,imp:G.macro.nation.imports,inv:G.macro.nation.inv};
    out.y99={gdp:L.gdp,cpi:L.cpi,inf:L.inflation,exp:L.world.exports,imp:L.world.imports};
    out.ledgerOk=rows.every(function(r){ return r.ledger && r.ledger.debt>0 && r.ledger.revenue>0 && r.ledger.year===1999; });
    var r0=rows[0]; out.sampleLedger={name:r0.name,debt:r0.ledger.debt,rev:r0.ledger.revenue,exp:r0.ledger.expenditure,yHist:r0.yHist.length,y0:r0.yHist[0].absY,yl:r0.yHist[r0.yHist.length-1].absY};
    var ents=[]; rows.forEach(function(r){ (r.enterprises||[]).forEach(function(e){ if(e.status!=='deleted') ents.push(e); }); });
    out.entN=ents.length;
    out.entBad=ents.filter(function(e){ return !(e.foundedYear>=1928 && e.foundedYear<=1999) || !e.hist || !e.hist.length || e.age!==(2000-e.foundedYear) || !(e.profit) || e.tax===undefined; }).slice(0,5);
    out.entOld=ents.filter(function(e){return e.foundedYear<=1978;}).length;
    out.entHistMax=Math.max.apply(null, ents.map(function(e){return e.hist?e.hist.length:0;}));
    // 派系
    var fac=H.current.factions; out.facKeys=Object.keys(fac); out.facMembers={}; var tot=0,psum=0;
    Object.keys(fac).forEach(function(k){ out.facMembers[k]=fac[k].members; tot+=fac[k].members; psum+=fac[k].powerShare; });
    out.facTot=tot; out.facPsum=Math.round(psum*1000)/1000;
    out.facErrors=Object.keys(fac).filter(function(k){ return !fac[k].members || fac[k].powerShare<=0 || !(fac[k].powerShare<1); });
    // 历史 NPC
    var histNpcs=(G.world.npcs||[]).filter(function(n){return n.hist;});
    out.histNpcs=histNpcs.length; out.histActive=histNpcs.filter(function(n){return n.status==='active';}).length;
    out.histSample=histNpcs.slice(0,2).map(function(n){return {id:n.id,name:n.name,status:n.status,bornY:n.bornY,posts:(n.posts||[]).length};});
    out.curNoBorn=(G.world.npcs||[]).filter(function(n){return !n.hist && !n.bornY;}).length;
    out.leaders=H.leaders.length; out.people=H.people.length;
    // 军事/银行/股市
    out.mil={budget:G.military&&G.military.budget,troops:G.military&&G.military.activeTroops,hist:G.histsim.military.history.length};
    out.bank={dep:G.banking&&G.banking.deposits,loans:G.banking&&G.banking.loans,mode:G.banking&&G.banking.mode,hist:G.histsim.banking.history.length};
    out.intlMil=G.intl&&G.intl.own?G.intl.own.milSpend:null;
    var S=G.stock||{}; out.stock={idx:S.idx,idxHist:(S.idxHist||[]).length,seeded:!!S.histSeeded,last:S.idxHist&&S.idxHist[S.idxHist.length-1],pxHist:(S.hist&&S.hist.DZ01)?S.hist.DZ01.length:0};
    var stH=H.stock.history; out.stockYears={pre1990:stH.filter(function(x){return x.year<1990;}).every(function(x){return x.status==='not_established';}), y1991:stH.filter(function(x){return x.year===1991;})[0], y1999:stH.filter(function(x){return x.year===1999;})[0]};
    return out;
  })()`);
  ok("H6 2000 宏观继承 1999 终值（GDP/物价/进出口/投资）", inherit.macro.year === 1999 && Math.abs(inherit.macro.gdp - inherit.y99.gdp) < 0.5 && inherit.macro.exp === inherit.y99.exp && inherit.macro.imp === inherit.y99.imp && inherit.macro.inv > 0 && inherit.macro.inf === inherit.y99.inf, inherit.macro);
  ok("H7 省级账本继承债务/收入/支出与 60 年 yHist", inherit.ledgerOk && inherit.sampleLedger.yHist >= 60 && inherit.sampleLedger.y0 <= 1940 && inherit.sampleLedger.yl >= 1999, inherit.sampleLedger);
  ok("H8 开局企业均有成立年/经营史/非零利润与税", inherit.entN > 300 && inherit.entBad.length === 0 && inherit.entOld > 60 && inherit.entHistMax >= 25, { n: inherit.entN, old: inherit.entOld, bad: inherit.entBad, histMax: inherit.entHistMax });
  ok("H9 五派 2000 开局全部在册且加权权力占比合计 100%", inherit.facKeys.length === 5 && inherit.facErrors.length === 0 && Math.abs(inherit.facPsum - 1) < 0.01, { members: inherit.facMembers, psum: inherit.facPsum });
  ok("H10 历史 NPC 留档但不现任；现任均有生年；领导人与履历齐全", inherit.histNpcs > 50 && inherit.histActive === 0 && inherit.curNoBorn === 0 && inherit.leaders >= 9 && inherit.people >= 60, { histNpcs: inherit.histNpcs, histActive: inherit.histActive, curNoBorn: inherit.curNoBorn, leaders: inherit.leaders, people: inherit.people });
  ok("H11 军事/银行 60 年历史继承进 2000 状态", inherit.mil.budget > 0 && inherit.mil.troops > 0 && inherit.mil.hist === 60 && inherit.bank.dep > 0 && inherit.bank.loans > 0 && inherit.bank.hist === 60, { mil: inherit.mil, bank: inherit.bank });
  ok("H12 股市 1990 前明确未建立、1991 起运行、1999 指数接上 1000 且序列写入 G.stock", inherit.stockYears.pre1990 && inherit.stockYears.y1991 && inherit.stockYears.y1991.status === 'operating' && inherit.stockYears.y1999.idx === 1000 && inherit.stock.idx === 1000 && inherit.stock.last === 1000 && inherit.stock.seeded && inherit.stock.pxHist >= 10, { stock: inherit.stock, y1991: inherit.stockYears.y1991 });

  /* 4. 事件因果覆盖与关键历史链条 */
  const ev = await page.eval(`(function(){
    var H=G.histsim, types={}; H.events.forEach(function(e){types[e.type]=(types[e.type]||0)+1;});
    var bad=H.events.filter(function(e){return !e.title||!e.cause||!e.process||!e.result||!e.long;});
    var impact=H.events.filter(function(e){return e.impact&&Object.keys(e.impact).length;}).length;
    function g(y){ var r=H.years.filter(function(x){return x.year===y;})[0]; return r?{gdp:r.gdp,ratio:r.fiscal.debtRatio,ev:r.events.length}:null; }
    return {n:H.events.length,types:types,bad:bad.length,impact:impact,
      y1962:g(1962),y1963:g(1963),y1999:g(1999), inf84:H.years[44].inflation, inf85:H.years[45].inflation,
      inst:H.institutions.length,facLedger:H.facLedger.length,legacy:H.legacyEnterprises.length};
  })()`);
  ok("H13 历史事件库覆盖多类型且均有前因/过程/结果/长期后果/影响参数", ev.n >= 80 && Object.keys(ev.types).length >= 8 && ev.bad === 0 && ev.impact >= 40 && ev.legacy > 20, { n: ev.n, types: ev.types, bad: ev.bad, impact: ev.impact, legacy: ev.legacy });
  ok("H14 松川春霜冲击产出，冷柜缺件推升物价，长期增长与制度沿革留档",
    ev.y1962.gdp > ev.y1963.gdp && ev.inf85 > ev.inf84 && ev.y1999.gdp > ev.y1962.gdp && ev.inst >= 8 && ev.facLedger >= 8,
    { y62: ev.y1962, y63: ev.y1963, inf84: ev.inf84, inf85: ev.inf85, y99: ev.y1999 });

  /* 5. UI：路由、导航、全部页签、数字追溯、筛选、弹层、截图 */
  const ui = await page.eval(`(function(){
    openScreen('history');
    return {screen:G.screen, has:!!document.querySelector('.hs-wrap'), tabs:document.querySelectorAll('.hs-tab').length, svgs:document.querySelectorAll('.hs-svg').length, cards:document.querySelectorAll('.hs-card').length, text:document.querySelector('.hs-wrap').innerText.slice(0,200)};
  })()`);
  ok("U1 历史档案路由可打开，总览含图表/卡片/全部页签", ui.screen === 'history' && ui.has && ui.tabs >= 11 && ui.svgs >= 3 && ui.cards >= 10, { tabs: ui.tabs, svgs: ui.svgs, cards: ui.cards });
  if (process.env.HX_HISTWORLD_SCREENSHOTS === "1") await page.shot("_dev/shot-history-overview.png");
  const tabs = ["year", "chronicle", "finance", "factions", "people", "enterprises", "regions", "military", "banking", "search"];
  let tabOk = 0, tabDetails = {};
  for (const t of tabs) {
    const r = await page.eval(`(function(){ if('${t}'==='search'){ HX.histsim.setQuery('发展派'); } HX.histsim.setTab('${t}'); var w=document.querySelector('.hs-wrap'); return {len:w?w.innerText.length:0, rows:document.querySelectorAll('.hs-row,.hs-table tr').length, svgs:document.querySelectorAll('.hs-svg').length}; })()`);
    tabDetails[t] = r; if (r.len > 300 && (r.rows > 3 || r.svgs > 0)) tabOk++;
  }
  await page.eval("(function(){ HX.histsim.setQuery(''); return true; })()");
  ok("U2 全部 10 个档案页签均有真实内容（表格/图表/列表）", tabOk === tabs.length, tabDetails);

  const drill = await page.eval(`(function(){
    var out={};
    HX.histsim.setTab('finance'); HX.histsim.setYear(1960);
    HX.histsim.trace('debt',1960);
    out.modal1=!!document.querySelector('.hs-modal');
    out.modalText=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText.slice(0,180):'';
    HX.histsim.closeModal();
    HX.histsim.setYear(1980); HX.histsim.trace('stock',1980);
    out.modal2=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText.slice(0,160):'';
    HX.histsim.closeModal();
    HX.histsim.setTab('chronicle');
    var ev98=G.histsim.events.filter(function(e){return e.y===1998;})[0]||G.histsim.events[G.histsim.events.length-1];
    HX.histsim.openEvent(ev98.id);
    out.evText=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText.slice(0,1500):'';
    HX.histsim.closeModal();
    HX.histsim.setTab('people'); HX.histsim.openPerson(G.histsim.people[0].id);
    out.person=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText.slice(0,2000):'';
    HX.histsim.closeModal();
    HX.histsim.setTab('enterprises'); HX.histsim.openEnterprise(G.histsim.enterprises[0].id);
    out.ent=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText.slice(0,2000):'';
    HX.histsim.closeModal();
    HX.histsim.setTab('search'); HX.histsim.setQuery('发展派');
    out.search=document.querySelector('.hs-wrap').innerText;
    HX.histsim.setQuery('');
    return out;
  })()`);
  ok("U3 数字可点击追溯：1960 债务弹窗/1980 股市未建立标注", drill.modal1 && /债务/.test(drill.modalText) && /数据属性/.test(drill.modalText) && /尚未建立|未建立|不适用|未知/.test(drill.modal2), { m1: drill.modalText.slice(0,80), m2: drill.modal2.slice(0,80) });
  ok("U4 事件详情含前因/过程/结果/长期后果；人物履历与企业经营史弹层可打开", /前因/.test(drill.evText) && /过程/.test(drill.evText) && /长期后果/.test(drill.evText) && /完整履历/.test(drill.person) && /营业收入历史/.test(drill.ent), { person: drill.person.slice(0,50), ent: drill.ent.slice(0,50) });
  ok("U5 档案检索能按派系/事件/人物/企业联想", /检索结果/.test(drill.search) && /发展派/.test(drill.search) && /事件/.test(drill.search), drill.search.slice(0,120));

  await page.eval("(function(){HX.histsim.setTab('year');HX.histsim.setYear(1960);return true;})()");
  if (process.env.HX_HISTWORLD_SCREENSHOTS === "1") await page.shot("_dev/shot-history-year1960.png");
  await page.eval("(function(){HX.histsim.setTab('factions');return true;})()");
  if (process.env.HX_HISTWORLD_SCREENSHOTS === "1") await page.shot("_dev/shot-history-factions.png");
  await page.eval("(function(){HX.histsim.setTab('enterprises');return true;})()");
  if (process.env.HX_HISTWORLD_SCREENSHOTS === "1") await page.shot("_dev/shot-history-enterprises.png");

  /* 6. 存读档：刷新后 histsim 历史与 2000 继承仍在，不重复注入历史 NPC */
  const before = await page.eval(`(function(){var H=G.histsim;return {seed:G.seed, y99:JSON.stringify(H.years[59].fiscal), npcN:G.world.npcs.length, histN:(G.world.npcs||[]).filter(function(n){return n.hist;}).length, evN:H.events.length, histSeeded:!!G.stock.histSeeded};})()`);
  await page.eval("(function(){closeScreen();save();G=null;continueGame();return true;})()");
  await page.waitFor("G && G.histsim && G.world && G.world.npcs");
  const after = await page.eval(`(function(){var H=G.histsim;return {seed:G.seed, y99:JSON.stringify(H.years[59].fiscal), npcN:G.world.npcs.length, histN:(G.world.npcs||[]).filter(function(n){return n.hist;}).length, evN:H.events.length, histSeeded:!!G.stock.histSeeded, macroYear:G.macro.year};})()`);
  ok("S1 存读档后 1999 财政终值/历史 NPC 不重复/股市历史标记保留", before.seed === after.seed && before.y99 === after.y99 && before.npcN === after.npcN && before.histN === after.histN && after.histSeeded && after.macroYear === 1999, { before: { npc: before.npcN, hist: before.histN, ev: before.evN }, after: { npc: after.npcN, hist: after.histN, ev: after.evN, my: after.macroYear } });

  /* 7. 继续模拟 2 年：年结写账、历史不覆盖且债务/财政连续 */
  const adv = await page.eval(`(function(){
    var out={beforeN:G.histsim.years.length, beforeY:G.histsim.years[G.histsim.years.length-1].year};
    for(var k=0;k<2;k++){
      G.month=12; G.year++; G.age++; livingTickYear(); yearEnd();
      while(G.queue&&G.queue.length) G.queue.shift();
    }
    var H=G.histsim, yrs=H.years.filter(function(y){return y.basis==='A'||y.year>=2000;});
    out.afterN=H.years.length; out.abs=absYear(); out.newYrs=yrs.map(function(y){return {y:y.year,gdp:y.gdp,rev:y.fiscal.revenue,debt:y.fiscal.debt,basis:y.basis,ev:y.events.length};});
    out.monotone=H.years.every(function(x,i){return i===0||x.year===H.years[i-1].year+1;});
    out.milN=H.military.history.length; out.bankN=H.banking.history.length; out.stockN=H.stock.history.length;
    out.ledger=G.juris.prov.list.filter(function(x){return !x.isNation;})[0].yHist.slice(-2);
    out.macro={year:G.macro.year,gdp:G.macro.nation.gdp};
    return out;
  })()`);
  ok("C1 2000 后推进 2 年：每年写入 histsim 实账（A），年号连续不覆盖历史", adv.afterN >= adv.beforeN + 2 && adv.monotone && adv.newYrs.length >= 2 && adv.newYrs.every(function(x) { return x.basis === 'A' && x.gdp > 0 && x.rev > 0 && x.debt > 0; }), { before: adv.beforeN, after: adv.afterN, yrs: adv.newYrs });
  ok("C2 继续模拟时省 yHist/军事/银行/股市历史同步延长且宏观进入 2000+", adv.milN >= 62 && adv.bankN >= 62 && adv.stockN >= 61 && adv.macro.gdp > 0 && adv.abs >= 2002 && adv.ledger.length >= 2, { mil: adv.milN, bank: adv.bankN, stock: adv.stockN, macro: adv.macro, abs: adv.abs });

  const errs = page.errors.filter(function(e) { return !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(e); });
  ok("E1 全程无未捕获脚本错误", errs.length === 0, errs.slice(0, 5));
  console.log("SUMMARY probe-histworld " + pass + "/" + (pass + fails));
  if (fails > 0) process.exitCode = 1;
}
