const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results=[]; function rec(n,ok,d){results.push({n,ok}); console.log((ok?"PASS ":"FAIL ")+n+(d?"  :: "+d:""));}
export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',12345,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  // 1) 开局后每省有企业实体
  const ent0=await page.eval("(function(){var b=G.juris.prov.list.filter(e=>!e.isNation);return {prov:b.length, total:b.reduce((a,e)=>a+(e.enterprises||[]).length,0), sample:b[0]&&b[0].enterprises[0]&&{name:b[0].enterprises[0].name,ind:b[0].enterprises[0].industry,emp:b[0].enterprises[0].employees}};})()");
  rec("开局各省建企业池并播种实体", ent0.total>=20 && ent0.prov===10, JSON.stringify(ent0));
  // 2) 推进 3 年：企业成长、账本有税
  const before=await page.eval("JSON.stringify(G.juris.prov.list.filter(e=>!e.isNation).map(e=>({n:e.name,ents:(e.enterprises||[]).length,emp:(e.enterprises||[]).reduce((a,x)=>a+x.employees,0)})))");
  await page.eval(`(function(){window.confirm=function(){return true;};for(var y=0;y<3;y++){rankUpdate([]);economyYearTick();}return true;})()`);
  const after=await page.eval("JSON.stringify(G.juris.prov.list.filter(e=>!e.isNation).map(e=>({n:e.name,ents:(e.enterprises||[]).filter(x=>x.status!=='bankrupt').length,emp:(e.enterprises||[]).reduce((a,x)=>a+x.employees,0),tax:e.ledger&&e.ledger.taxIncome,age:(e.enterprises[0]||{}).age})))");
  const B=JSON.parse(before),A=JSON.parse(after);
  const aged=A.some(x=>x.age>=3); rec("企业随时间成长(age>=3)",aged,A.map(x=>x.n+":age"+x.age).join(" "));
  const taxed=A.filter(x=>x.tax>0).length; rec("企业产生税收进入省账本",taxed>=6,taxed+"/10 省有税");
  // 3) 招商落地真实企业（在 WORLD.province 那个省）
  const n0=await page.eval("G.juris.prov.list.filter(e=>e.name===WORLD.province)[0].enterprises.length");
  await page.eval("(function(){var n=economyFoundOnNego(WORLD.province,'manufacture',1.3);window.__ne=!!n;return true;})()");
  const n1=await page.eval("G.juris.prov.list.filter(e=>e.name===WORLD.province)[0].enterprises.length");
  rec("招商落地在本地企业池新增实体", n1===n0+1, n0+"→"+n1);
  // 4) 存档往返保留企业
  const snap=await page.eval("G.juris.prov.list.filter(e=>!e.isNation).reduce((a,e)=>a+(e.enterprises||[]).length,0)");
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';render();return true;})()");
  await page.eval("continueGame()");
  const snap2=await page.eval("G.juris.prov ? G.juris.prov.list.filter(e=>!e.isNation).reduce((a,e)=>a+(e.enterprises||[]).length,0) : -1");
  rec("存档往返企业池保留", snap===snap2, snap+" vs "+snap2);
  // 5) 省账本九项 + 企业产出→GDP 联动（推进 2 年，账本与 gdp 都要动）
  await page.eval("(function(){for(var y=0;y<2;y++){rankUpdate([]);economyYearTick();}return true;})()");
  const led=await page.eval("(function(){var e=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];return {led:e.ledger,gdp:e.gdp,eco:e.dims.economy,fin:e.dims.finance};})()");
  const needKeys=["revenue","expenditure","balance","debt","debtInterest","residentIncome","consumption","investment","enterpriseOutput"];
  rec("省账本九项齐全", needKeys.every(function(k){return typeof led.led[k]==="number";}), JSON.stringify({rev:led.led.revenue,exp:led.led.expenditure,debt:led.led.debt,out:led.led.enterpriseOutput}));
  rec("企业产出增长已算进 GDP", led.led.enterpriseOutput>0 && led.led.outputGrowth!==0 && led.gdp>0, "out="+led.led.enterpriseOutput+" g="+led.led.outputGrowth+" gdp="+led.gdp);
  // 6) 经济企业界面真实渲染（非占位）
  await page.eval("(function(){G.screen='economy';render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('企业名录')>=0");
  const uiRows=await page.eval("document.querySelectorAll('.screen table tbody tr').length");
  rec("经济企业界面渲染企业名录", uiRows>=5, "rows="+uiRows);
  // 7) 市/县本级账本 + 企业市归属 + 市级财政表
  const cityLed=await page.eval("G.juris.city.list.filter(function(e){return !e.isNation;}).map(function(c){return {n:c.name,rev:(c.ledger&&c.ledger.revenue)||0,debt:(c.ledger&&c.ledger.debt)||0};})");
  rec("各地市有本级财政账本", cityLed.length>=5 && cityLed.every(function(c){return c.rev>0&&c.debt>0;}), "cities="+cityLed.length+" first="+JSON.stringify(cityLed[0]));
  const cityTag=await page.eval("G.juris.prov.list.filter(function(e){return e.name===WORLD.province;})[0].enterprises.filter(function(en){return !!en.city;}).length");
  rec("本省企业带市归属", cityTag>0, "tagged="+cityTag);
  await page.waitFor("document.body.innerText.indexOf('市级财政')>=0");
  const cityTbl=await page.eval("document.body.innerText.indexOf('重点企业')>=0");
  rec("经济屏含市级财政与本市重点企业", cityTbl===true, "cityTbl="+cityTbl);
  try{ await page.shot("_dev/shots/phase3/economy-screen.png"); }catch(e){}
  await page.eval("(function(){closeScreen();return true;})()");
  // 8) 预算页接本级账本：显示收支，提交后追加支出记进账
  await page.eval("(function(){window.confirm=function(){return true;};openBudget();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('本级财政账')>=0");
  rec("预算页显示本级财政账", true, "");
  try{ await page.shot("_dev/shots/phase3/budget-screen.png"); }catch(e){}
  await page.eval("(function(){var b=G.budget;BUDGET_ITEMS.forEach(function(it){b.items[it.k]=4;});b.total=999;confirmBudget();return true;})()");
  const spend=await page.eval("(function(){var r=selfJurisLedger();return {applied:!!(G.budget&&G.budget.applied),q:(r&&r.queueSpend)||0,rev:(r&&r.revenue)||0};})()");
  rec("预算档数折算成追加支出记入本级账", spend.applied===true&&spend.q>0, JSON.stringify(spend));
  // 9) 企业池是动态的：多年推进有新设（不只开局那几十家）
  const dyn1=await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',777,'jianglan');
    var tot0=G.juris.prov.list.filter(function(e){return !e.isNation;})
      .reduce(function(a,e){return a+e.enterprises.length;},0);
    for(var y=0;y<8;y++){rankUpdate([]);economyYearTick();}
    var rows=G.juris.prov.list.filter(function(e){return !e.isNation;});
    return {tot0:tot0,
      tot:rows.reduce(function(a,e){return a+e.enterprises.length;},0),
      founded:rows.reduce(function(a,e){return a+((e.ledger&&e.ledger.founded)||0);},0),
      snap:rows.map(function(e){return (e.ledger&&e.ledger.founded)+"/"+((e.ledger&&e.ledger.closed)||0)+"/"+e.enterprises.length;}).join(",")};
  })()`);
  rec("企业池多年有新设（动态世界）", dyn1.founded>0 && dyn1.tot>dyn1.tot0, "开局"+dyn1.tot0+"家 → 8年后"+dyn1.tot+"家，8年新设"+dyn1.founded+"家");
  const dyn2=await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',777,'jianglan');
    for(var y=0;y<8;y++){rankUpdate([]);economyYearTick();}
    var rows=G.juris.prov.list.filter(function(e){return !e.isNation;});
    return rows.map(function(e){return (e.ledger&&e.ledger.founded)+"/"+((e.ledger&&e.ledger.closed)||0)+"/"+e.enterprises.length;}).join(",");
  })()`);
  rec("新设/注销同种子逐字节复现", dyn1.snap===dyn2, dyn1.snap===dyn2?"同串":"不同");
  // 10) 无控制台异常
  rec("运行时无控制台异常", page.errors.length===0, page.errors.slice(0,3).join(" | "));
  const f=results.filter(r=>!r.ok).length; console.log(`\nSUMMARY: ${results.length-f}/${results.length}`); if(f)process.exitCode=1;
}
