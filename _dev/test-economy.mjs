const BASE="http://127.0.0.1:8766/index.html";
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
  // 5) 无控制台异常
  rec("运行时无控制台异常", page.errors.length===0, page.errors.slice(0,3).join(" | "));
  const f=results.filter(r=>!r.ok).length; console.log(`\nSUMMARY: ${results.length-f}/${results.length}`); if(f)process.exitCode=1;
}
