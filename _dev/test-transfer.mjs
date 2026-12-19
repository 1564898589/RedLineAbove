// 阶段15：同级转移支付（人均财力统筹 · 两头清账 · 并入收支 · 确定性 · UI 口径）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};for(var y=0;y<3;y++){rankUpdate([]);economyYearTick();}return true;})()");

  const A = await page.eval(`(function(){
    var tiers=["prov","city","county","town"], out={};
    tiers.forEach(function(t){
      var L=(G.juris[t]&&G.juris[t].list||[]).filter(function(x){return !x.isNation;});
      var tin=0,tout=0,recv=0,pay=0;
      L.forEach(function(x){var g=(x.ledger&&x.ledger.transferIn)||0,u=(x.ledger&&x.ledger.transferOut)||0;
        tin+=g;tout+=u;if(g>0)recv++;if(u>0)pay++;});
      out[t]={n:L.length,in:tin,out:tout,recv:recv,pay:pay};
    });
    /* 确定性与口径：同一份账本两次规划必须一字不差 */
    var p1=HX.economy.transferPlan(G.juris.prov.list,G.year),p2=HX.economy.transferPlan(G.juris.prov.list,G.year);
    var same=JSON.stringify(p1)===JSON.stringify(p2);
    var self=selfJurisLedger();
    return {tiers:out,same:same,self:self?{in:self.transferIn,out:self.transferOut}:null,
      year:G.year,name:selfJurisRow()&&selfJurisRow().name};})()`);

  const P = A.tiers.prov, C = A.tiers.city, K = A.tiers.county, T = A.tiers.town;
  rec("省级出钱与受助两头都有", P.pay > 0 && P.recv > 0 && P.in > 0 && P.out > 0, JSON.stringify(P));
  rec("地市/县区/乡镇三层同规则运转", [C, K, T].every(function(x){return x.in > 0 && x.out > 0 && x.pay > 0 && x.recv > 0;}), JSON.stringify({city:C,county:K,town:T}));
  rec("每一层两头清账（补=解，误差≤1万）", [P, C, K, T].every(function(x){return Math.abs(x.in - x.out) <= 1;}), [P, C, K, T].map(function(x){return x.in + "/" + x.out;}).join(" "));
  rec("本年账本记下补助与上解两栏", A.self && typeof A.self.in === "number" && typeof A.self.out === "number", JSON.stringify(A.self));
  rec("规划确定性（同账本两次一字不差）", A.same === true, String(A.same));

  // 并入收支而不是另立账：fiscalOf 显式带上补助/上解时，收入与支出各加各的数
  const inc = await page.eval(`(function(){
    var L=G.juris.county.list.filter(function(x){return !x.isNation;});
    var r=L.filter(function(x){return (x.ledger&&x.ledger.transferIn)>0;})[0];
    if(!r)return {ok:false};
    var f0=HX.economy.fiscalOf(r,{preview:true,year:G.year});
    var f1=HX.economy.fiscalOf(r,{preview:true,year:G.year,transferIn:12345,transferOut:5000});
    return {ok:true,name:r.name,dRev:f1.revenue-f0.revenue,dExp:f1.expenditure-f0.expenditure,
      in:r.ledger.transferIn};})()`);
  rec("受助县收入口径 = 税基派生 + 补助", inc.ok && inc.dRev === 12345 && inc.dExp === 5000, JSON.stringify(inc));

  // 读档后两栏保留
  const sav = await page.eval(`(function(){
    var r=G.juris.county.list.filter(function(x){return (x.ledger&&x.ledger.transferIn)>0;})[0];
    manualSave();G=null;location.hash='#/start';render();continueGame();
    var r2=G.juris.county.list.filter(function(x){return x.name===${JSON.stringify(inc.ok ? inc.name : "")};})[0];
    return {in:(r2&&r2.ledger&&r2.ledger.transferIn)||0,was:(r&&r.ledger&&r.ledger.transferIn)||0};})()`);
  rec("存读档保留转移支付两栏", inc.ok && sav.in === sav.was && sav.in > 0, JSON.stringify(sav));

  // UI：预算页与本级财政屏都要说这一笔
  await page.eval("(function(){window.confirm=function(){return true;};openBudget();return true;})()");
  await page.waitFor("document.querySelector('.bud-list')");
  const budTxt = await page.eval("document.querySelector('.screen').innerText");
  rec("预算页写明转移支付口径", budTxt.indexOf("转移支付") >= 0 || budTxt.indexOf("上级补助") >= 0, budTxt.indexOf("上级补助") >= 0 ? "上级补助" : (budTxt.indexOf("转移支付") >= 0 ? "转移支付" : "缺失"));
  await page.eval("(function(){closeBudget();G.screen='economy';render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('本级财政账')>=0");
  const ecoTxt = await page.eval("document.querySelector('.screen').innerText");
  rec("经济屏本级财政账含补助/上解", ecoTxt.indexOf("上级补助") >= 0 && ecoTxt.indexOf("上解") >= 0, "");

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));
  console.log("SUMMARY: " + results.filter(r => r.ok).length + "/" + results.length);
  return results.every(r => r.ok);
}
