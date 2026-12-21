// V10.1 W+B 个人资金与银行：开账、工资入账户、存取、定期（到期/提前支取）、
// 理财到期兑付、基金申赎、债券付息还本、贷款月供/逾期/补缴/提前结清、
// 流水与余额逐笔对得上、幂等（同一月不重复发放/扣款）、存档往返、界面截图。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-bank.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.wealth");
  await sleep(300);

  /* 页内助手：绝对月坐标、按月推进并结账、每组用例独立开账、现金/活期流水审计 */
  await page.eval(`(function(){
    window._bkNow=function(){return absYear()*12+G.month-1;};
    window._bkSim=function(n){
      for(var i=0;i<n;i++){
        G.month++;if(G.month>12){G.month=1;G.year++;G.age++;}
        HX.wealth.monthTick(G);
      }
    };
    window._bkNew=function(demand,cash){
      G.wealth=null;
      var W=HX.wealth.ensure(G);
      W.demand=demand||0;W.cash=cash||0;
      W.ledger.length=0;W.hist.length=0;W.salary.last="";
      return W;
    };
    window._bkAudit=function(){
      var W=G.wealth,c=0,d=0;
      W.ledger.forEach(function(e){
        if(e.to==="cash")c+=e.amt;if(e.from==="cash")c-=e.amt;
        if(e.to==="demand")d+=e.amt;if(e.from==="demand")d-=e.amt;
      });
      return {lc:Math.round(c*100)/100,ld:Math.round(d*100)/100,Wc:W.cash,Wd:W.demand,
        net:HX.wealth.netWorth(G),keys:W.ledger.length};
    };
    return true;
  })()`);

  /* 1) 开账：缺 G.wealth 时 ensure 就地开账，第一笔「结转」有单号有说明 */
  const open = await page.eval(`(function(){
    try{
      G.wealth=null;
      var W=HX.wealth.ensure(G);
      var first=W.ledger[0];
      return {init:W.init,cash:W.cash,demand:W.demand,k:first&&first.k,note:first&&first.note,
        ty:first&&first.ty,hasDep:Array.isArray(W.deposits),hasLoans:Array.isArray(W.loans)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("OPEN 开账：ensure 建账、第一笔结转写明来源（报到积蓄/工作积攒），各账户与表结构齐备",
    !!open && !open.err && open.init === 1 && open.cash > 0 && open.demand === 0 &&
    open.ty === "init" && String(open.k).indexOf("init|") === 0 && !!open.note &&
    open.hasDep && open.hasLoans, open);

  /* 2) 工资进账户：月结把当月工资打进活期；同一月再结两次不重复发放 */
  const sal = await page.eval(`(function(){
    try{
      var W=_bkNew(0,0);
      _bkSim(1);
      var d1=W.demand, n1=W.ledger.filter(function(e){return e.ty==="salary";}).length;
      HX.wealth.monthTick(G);HX.wealth.monthTick(G);
      var d2=W.demand, n2=W.ledger.filter(function(e){return e.ty==="salary";}).length;
      return {salary:HX.wealth.salaryOf(G),d1:d1,d2:d2,n1:n1,n2:n2,key:W.salary.last,
        cash:W.cash};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SALARY 工资按月入活期（一级科员 4200），同月重复月结不重复发放（幂等 key），现金不动",
    !!sal && !sal.err && sal.salary === 4200 && sal.d1 >= 4200 && Math.abs(sal.d2 - sal.d1) < 0.01 &&
    sal.n1 === 1 && sal.n2 === 1 && sal.cash === 0 && /^salary\|/.test(sal.key || ""), sal);

  /* 3) 存取款：现金⇄活期，来去总额不变；余额不足被拒 */
  const tfr = await page.eval(`(function(){
    try{
      var W=_bkNew(0,20000);
      var before=W.cash+W.demand;
      var r1=HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000,note:"存现"});
      var mid=W.cash+W.demand;
      var r2=HX.wealth.post(G,{t:"txn",from:"demand",to:"cash",amt:2000,note:"取现"});
      var r3=HX.wealth.post(G,{t:"txn",from:"demand",to:"cash",amt:99999999,note:"超额取"});
      return {ok1:r1.ok,ok2:r2.ok,rej:r3.ok===false&&r3.err==="余额不足",
        same:Math.abs(before-(W.cash+W.demand))<0.01,sameMid:Math.abs(before-mid)<0.01};
    }catch(e){return {err:e.message};}
  })()`);
  chk("TFR 存取款：现金⇄活期不动总额，超额取款被拒（余额不足）",
    !!tfr && !tfr.err && tfr.ok1 && tfr.ok2 && tfr.rej && tfr.same && tfr.sameMid, tfr);

  /* 4) 定期：到期本息自动回活期（按 depmat 单核实），定期销账 */
  const dep = await page.eval(`(function(){
    try{
      var W=_bkNew(50000,0);
      var r=HX.wealth.openDeposit(G,10000,12);
      var id=r.d&&r.d.id;
      _bkSim(12);
      var mat=W.ledger.filter(function(e){return e.k==="depmat|"+id;})[0];
      return {ok:r.ok,id:id,left:W.deposits.filter(function(x){return x.id===id;}).length,
        rate:r.d&&r.d.rate,matAmt:mat&&mat.amt,note:mat&&mat.note};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DEP 定期到期：一年期 10000 到期本息 10155 回活期，定期销账，depmat 单号在流水里",
    !!dep && !dep.err && dep.ok && dep.rate === 0.0155 && dep.left === 0 &&
    dep.matAmt === 10155, dep);

  /* 5) 提前支取：按活期 0.3% 计息，本金+微利回活期 */
  const early = await page.eval(`(function(){
    try{
      var W=_bkNew(50000,0);
      var r=HX.wealth.openDeposit(G,10000,36);
      _bkSim(6);
      var d0=W.demand;
      var w=HX.wealth.withdrawDeposit(G,r.d.id);
      var got=W.demand-d0;
      return {ok:r.ok,wok:w.ok,interest:w.interest,got:Math.round(got*100)/100,left:W.deposits.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("EARLY 提前支取：36 月定期存 6 月取出，按活期计息（10000×0.3%×6/12=15）",
    !!early && !early.err && early.ok && early.wok && early.interest > 0 && early.interest < 100 &&
    Math.abs(early.got - (10000 + early.interest)) < 0.5, early);

  /* 6) 理财：买入 → 净值月走 → 到期兑付回活期，盈亏记账 */
  const plan = await page.eval(`(function(){
    try{
      var W=_bkNew(50000,0);
      var r=HX.wealth.buyPlan(G,"pl2a",10000);
      var ix=W.plans[0];
      var nav0=HX.wealth.navOf(W.market,"plan","pl2a").nav;
      _bkSim(Math.max(1,ix.endAbs-_bkNow()));
      var mat=W.ledger.filter(function(e){return String(e.k).indexOf("planmat")===0;})[0];
      var nav1=HX.wealth.navOf(W.market,"plan","pl2a").nav;
      return {ok:r.ok,left:W.plans.length,pnl:W.stat.pnl,matAmt:mat&&mat.amt,navMoved:nav0!==nav1,
        endOk:ix.endAbs-_bkNow()<=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PLAN 理财：买入后净值随月变动，到期自动兑付回活期（金额=本金×净值），盈亏记入生涯账",
    !!plan && !plan.err && plan.ok && plan.left === 0 && plan.navMoved && plan.matAmt > 9000 &&
    plan.matAmt < 11500 && Math.abs(plan.matAmt - (10000 + plan.pnl)) < 5, plan);

  /* 7) 基金：申购按净值折份额，净值月走，卖出落袋盈亏并减少份额 */
  const fund = await page.eval(`(function(){
    try{
      var W=_bkNew(50000,0);
      var nav0=HX.wealth.navOf(W.market,"fund","f300").nav;
      var b=HX.wealth.buyFund(G,"f300",10000);
      var u0=W.funds[0]&&W.funds[0].units;
      _bkSim(8);
      var nav1=HX.wealth.navOf(W.market,"fund","f300").nav;
      var s=HX.wealth.sellFund(G,"f300",4000);
      var u1=W.funds[0]&&W.funds[0].units;
      return {ok:b.ok,u0:u0,u1:u1,nav0:Math.round(nav0*1e4)/1e4,nav1:Math.round(nav1*1e4)/1e4,
        moved:nav0!==nav1,sok:s.ok,pnl:s.pnl,left:W.funds.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FUND 基金：申购折份额、净值随月变动（不是定存）、卖出部分份额回活期并记实现盈亏",
    !!fund && !fund.err && fund.ok && fund.moved && fund.u0 > 0 && fund.u1 > 0 && fund.u1 < fund.u0 &&
    fund.sok && fund.left === 1, fund);

  /* 8) 债券：按年付息、到期还本 */
  const bond = await page.eval(`(function(){
    try{
      var W=_bkNew(50000,0);
      var b=HX.wealth.buyBond(G,"gb3",6000);
      var id=W.bonds[0].id;
      _bkSim(12);
      var cup=W.ledger.filter(function(e){return String(e.k)===("bdc|"+id+"|1");})[0];
      _bkSim(24);
      var back=W.ledger.filter(function(e){return String(e.k)==="bdm|"+id;})[0];
      return {ok:b.ok,cup:cup&&cup.amt,exp:Math.round(6000*0.0242*100)/100,
        back:back&&back.amt,left:W.bonds.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BOND 国债：三年期 6000 元每年付息 145.2，满三年还本并销账",
    !!bond && !bond.err && bond.ok && Math.abs(bond.cup - bond.exp) < 0.01 &&
    bond.back === 6000 && bond.left === 0, bond);

  /* 9) 贷款：申请即到账、月供自动扣、本金按实扣下降；提前结清销账 */
  const loan = await page.eval(`(function(){
    try{
      var W=_bkNew(0,10000);W.credit.score=720;
      var r=HX.wealth.applyLoan(G,"consumer",48000,36);
      var L=W.loans[W.loans.length-1];
      var rem0=L.remain,mo=L.monthly;
      _bkSim(3);
      var paid3=L.paidMo,rem1=L.remain;
      var back=L.status==="active"?HX.wealth.prepayLoan(G,L.id):{ok:false};
      return {ok:r.ok,monthly:mo,rate:r.rate,rem0:rem0,paid3:paid3,rem1:rem1,
        st:L.status,pp:back.ok,after:W.loans.filter(function(x){return x.status==="active";}).length,
        cash:W.cash};
    }catch(e){return {err:e.message};}
  })()`);
  chk("LOAN 贷款：48000/36 期放款入活期，月供自动扣三个月、剩余本金逐月下降，提前结清后无在贷",
    !!loan && !loan.err && loan.ok && loan.monthly > 1000 && loan.monthly < 2600 &&
    loan.paid3 === 3 && loan.rem1 < loan.rem0 - loan.monthly * 2.5 && loan.st === "paid" &&
    loan.pp && loan.after === 0 && loan.cash === 10000, loan);

  /* 10) 逾期：活期现金都不够，月供记欠款、征信降分、留风闻；补缴（含罚息）后清欠 */
  const od = await page.eval(`(function(){
    try{
      var W=_bkNew(0,0);W.credit.score=720;
      var r=HX.wealth.applyLoan(G,"consumer",24000,24);
      var L=W.loans[W.loans.length-1];
      W.demand=0;W.cash=0;
      var c0=W.credit.score;
      _bkSim(1);
      var miss=L.missed,c1=W.credit.score,ar=L.arrears;
      W.demand=8000;
      var pr=HX.wealth.payArrears(G,L.id);
      var rumorHit=(G.world.rumors||[]).some(function(x){return String(x.text||"").indexOf("逾期")>=0;});
      return {ok:r.ok,miss:miss,drop:c1<c0,ar:ar,pr:pr.ok,arAfter:L.arrears,rumorHas:rumorHit};
    }catch(e){return {err:e.message};}
  })()`);
  chk("OVERDUE 逾期：扣不到月供记欠款、征信降分、留风闻；补缴（含罚息）后清欠",
    !!od && !od.err && od.ok && od.miss === 1 && od.drop && od.ar > 0 && od.pr &&
    od.arAfter === 0 && od.rumorHas, od);

  /* 11) 流水与余额逐笔对得上：只走 API 的干净账上，现金/活期余额 = 流水净额 */
  const audit = await page.eval(`(function(){
    try{
      var W=G.wealth;G.wealth=null;W=HX.wealth.ensure(G);
      HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:10000,note:"存现"});
      HX.wealth.openDeposit(G,3000,6);
      HX.wealth.buyPlan(G,"pl1a",2000);
      HX.wealth.buyFund(G,"fdv",1500);
      HX.wealth.buyBond(G,"gb3",1000);
      HX.wealth.applyLoan(G,"consumer",12000,12);
      _bkSim(2);
      return _bkAudit();
    }catch(e){return {err:e.message};}
  })()`);
  chk("CONSIST 现金与活期余额和全部流水逐笔对得上（差额 < 0.05），净资产可算出",
    !!audit && !audit.err && Math.abs(audit.lc - audit.Wc) < 0.05 && Math.abs(audit.ld - audit.Wd) < 0.05 &&
    isFinite(audit.net) && audit.keys > 10, audit);

  /* 12) 存档往返：账户原样回来；同月重入不再发一次工资 */
  const trip = await page.eval(`(function(){
    try{
      var W=G.wealth;
      var snapshot={demand:W.demand,dep:W.deposits.length,loans:W.loans.length,plans:W.plans.length,
        funds:W.funds.length,bonds:W.bonds.length,salaryKey:W.salary.last,ui:W.ui&&W.ui.t};
      save();flushSave();G=null;continueGame();
      var W2=G.wealth;
      var same=Math.abs(W2.demand-snapshot.demand)<0.01&&W2.deposits.length===snapshot.dep&&
        W2.loans.length===snapshot.loans&&W2.plans.length===snapshot.plans&&
        W2.funds.length===snapshot.funds&&W2.bonds.length===snapshot.bonds&&W2.salary.last===snapshot.salaryKey;
      var before=W2.ledger.filter(function(e){return e.ty==="salary";}).length;
      HX.wealth.monthTick(G);
      var after=W2.ledger.filter(function(e){return e.ty==="salary";}).length;
      return {same:same,before:before,after:after};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 读档往返后现金/存款/理财/基金/债券/贷款原样回来；当月重入月结不再发一次工资",
    !!trip && !trip.err && trip.same && trip.after === trip.before, trip);

  /* 13) 长线防重复结算：连续 120 个月、每月结两次，工资单号逐月唯一、不重不漏 */
  const longrun = await page.eval(`(function(){
    try{
      var W=_bkNew(0,50000);
      for(var i=0;i<120;i++){_bkSim(1);HX.wealth.monthTick(G);}
      var keys={},dup=0,cnt=0;
      W.ledger.forEach(function(e){if(e.ty==="salary"){cnt++;if(keys[e.k])dup++;keys[e.k]=1;}});
      var total=0;for(var k in keys)total++;
      return {cnt:cnt,total:total,dup:dup,cash:W.cash};
    }catch(e){return {err:e.message};}
  })()`);
  chk("LONGRUN 十年×月结双次：工资单号逐月唯一，无重复发放",
    !!longrun && !longrun.err && longrun.dup === 0 && longrun.cnt === 120 && longrun.total === 120, longrun);

  /* 14) 界面：银行七页签可切、总览有资产环与走势线、存款与贷款表单、流水分行、页首回执 */
  const ui = await page.eval(`(function(){
    try{
      G.wealth.ui=null;
      openScreen("bank");
      var hasTabs=!!document.querySelector(".bk-tabs"),tabs=document.querySelectorAll(".bk-tab").length;
      var kpis=document.querySelectorAll(".bk-kpi").length;
      var svg0=document.querySelectorAll(".bk-chart svg").length;
      HX.bank.setTab("dep");
      var depForm=!!document.getElementById("bkDepAmt");
      HX.bank.setTab("loan");
      var loanForm=!!document.getElementById("bkLoanKind")&&!!document.getElementById("bkLoanAmt");
      HX.bank.setTab("flow");
      var rows=document.querySelectorAll(".bk-flow .bk-row").length;
      HX.bank.setTab("home");
      return {hasTabs:hasTabs,tabs:tabs,kpis:kpis,svg0:svg0,depForm:depForm,loanForm:loanForm,
        rows:rows,receipt:!!document.querySelector(".bk-receipt")};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 银行界面：七页签、总览 KPI 与资产环/走势图、存款与贷款表单、流水分行、页首回执",
    !!ui && !ui.err && ui.hasTabs && ui.tabs === 7 && ui.kpis >= 6 && ui.svg0 >= 1 &&
    ui.depForm && ui.loanForm && ui.rows > 5 && ui.receipt, ui);

  await sleep(400);
  await page.shot("_dev/shots/v101-bank-home.png");
  await page.eval("HX.bank.setTab('loan')");
  await sleep(250);
  await page.shot("_dev/shots/v101-bank-loan.png");
  await page.eval("HX.bank.setTab('home')");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  await page.shot("_dev/shots/v101-bank-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);
  await page.eval("(function(){G.screen=null;render();return true;})()");
  await sleep(250);
  await page.shot("_dev/shots/v101-bank-nav.png");

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (14 - bad) + "/14 passed");
}