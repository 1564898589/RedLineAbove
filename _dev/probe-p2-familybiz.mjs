// 0.93.141「家业」（P2-2）探针：家族基金、私企经营、退场经营、利益冲突风评与 UI/存档形状
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1000)); }
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',940301,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && HX.familyBiz && typeof HX.familyBiz.foundFirm==='function' && typeof HX.familyBiz.monthTick==='function'");

  // 1) 基金与私企基础操作 + 净资产并表
  const r1 = await page.eval(`(function(){
    startGame('county', 940301, 'P06'); G.queue = [];
    var W = HX.wealth.ensure(G); W.init = 1; W.cash = 500000; W.demand = 100000;
    var nw0 = HX.wealth.netWorth(G);
    var low = HX.familyBiz.foundFirm(G, 'tech', 10000);
    var ff = HX.familyBiz.foundFirm(G, 'trade', 100000);
    var availFound = W.cash + W.demand;
    var nw1 = HX.wealth.netWorth(G);
    var fd1 = HX.familyBiz.fundDeposit(G, 100000);
    var st = HX.familyBiz.fundSetStyle(G, 'aggressive');
    var wd = HX.familyBiz.fundWithdraw(G, 20000);
    var bad1 = HX.familyBiz.fundDeposit(G, 500);
    var bad2 = HX.familyBiz.fundWithdraw(G, 999999);
    return { nw0: nw0, nw1: nw1, lowOk: low.ok, lowErr: low.err, ffOk: ff.ok, firmId: ff.firm && ff.firm.id,
      capital: ff.firm && ff.firm.capital, availAfterFound: availFound,
      fd1: fd1, st: st, wd: wd, bad1: bad1.ok, bad2: bad2.ok,
      fundBal: HX.familyBiz.ensure(G).fund.balance, style: HX.familyBiz.ensure(G).fund.style,
      summary: HX.familyBiz.summary(G), value: HX.familyBiz.value(G) };
  })()`);
  ok("P2-2.1 私企创办校验与出资、基金申购/风格/赎回与非法金额校验、净资产并表一致",
    r1.lowOk === false && r1.ffOk === true && r1.capital === 100000 && r1.availAfterFound === 500000
    && r1.fd1.ok && r1.st.ok && r1.wd.ok && r1.bad1 === false && r1.bad2 === false
    && r1.fundBal === 80000 && r1.style === "aggressive" && Math.abs(r1.nw1 - r1.nw0) <= 1
    && r1.summary.indexOf("私企 1 家") >= 0 && Math.abs(r1.value - 180000) <= 1,
    r1);

  // 2) 月度结算（景气/基金计息/企业利润）与同月幂等
  const r2 = await page.eval(`(function(){
    var B = HX.familyBiz.ensure(G), f = B.firms[0];
    var fund0 = B.fund.balance, cash0 = f.cash, profit0 = f.lastProfit;
    G.month = 2; HX.familyBiz.monthTick(G);
    var fund1 = B.fund.balance, cash1 = f.cash, profit1 = f.lastProfit, lastM1 = B.lastM;
    HX.familyBiz.monthTick(G);
    var fund2 = B.fund.balance, cash2 = f.cash;
    // 推进到年末（2 月已结算，继续 3..12 月）
    for (var m = 3; m <= 12; m++) { G.month = m; HX.familyBiz.monthTick(G); }
    var yr = f.hist.length ? f.hist[f.hist.length - 1] : null;
    return { fund0: fund0, fund1: fund1, fund2: fund2, cash0: cash0, cash1: cash1, cash2: cash2,
      profit1: profit1, lastM1: lastM1, idemFund: fund1 === fund2, idemCash: cash1 === cash2,
      histN: f.hist.length, yr: yr, rep: f.rep, risk: f.risk };
  })()`);
  ok("P2-2.2 家族基金按宏观景气月度计息、私企按月结算利润并记年度历史，同一月重复调用幂等",
    r2.fund1 !== r2.fund0 && r2.profit1 !== 0 && r2.cash1 !== r2.cash0 && r2.idemFund === true && r2.idemCash === true
    && r2.histN === 1 && r2.yr && r2.yr.rev > 0 && r2.yr.profit !== 0,
    r2);

  // 3) 增资 / 分红 / 经理人 / 出售
  const r3 = await page.eval(`(function(){
    var B = HX.familyBiz.ensure(G), f = B.firms[0], W = HX.wealth.ensure(G);
    G.year = 2; for (var ym = 2; ym <= 12; ym++) { G.month = ym; HX.familyBiz.monthTick(G); }
    var cashW0 = W.cash + W.demand, val0 = HX.familyBiz.value(G);
    var inj = HX.familyBiz.injectCapital(G, f.id, 20000);
    var cashW1 = W.cash + W.demand, val1 = HX.familyBiz.value(G);
    var div = HX.familyBiz.payDividend(G, f.id, 1000);
    var cashW2 = W.cash + W.demand;
    var mgr = HX.familyBiz.toggleManager(G, f.id);
    var mgr2 = HX.familyBiz.toggleManager(G, f.id);
    var fCash = f.cash, fCap = f.capital, firmValBefore = f.capital + f.cash;
    var valBeforeSell = HX.familyBiz.value(G), cashW3 = W.cash + W.demand;
    var sell = HX.familyBiz.sellFirm(G, f.id);
    var cashW4 = W.cash + W.demand;
    return { inj: inj.ok, injErr: inj.err || '', cashW0: cashW0, cashW1: cashW1, val0: val0, val1: val1,
      div: div.ok, divErr: div.err || '', cashW2: cashW2, mgr: mgr.manager, mgr2: mgr2.manager,
      sell: sell.ok, proceeds: sell.proceeds, valBeforeSell: valBeforeSell, firmValBefore: firmValBefore, cashW3: cashW3, cashW4: cashW4, fCash: fCash, fCap: fCap,
      firmsN: B.firms.length, soldN: B.soldFirms.length, status: sell.ok ? 'sold' : '' };
  })()`);
  ok("P2-2.3 增资使估值等额增加、分红从企业现金入家庭账、经理人可切换、出售按估值 92% 回款并移出在营列表",
    r3.inj && r3.cashW1 === r3.cashW0 - 20000 && Math.abs(r3.val1 - r3.val0 - 20000) <= 1
    && r3.div && r3.cashW2 === r3.cashW1 + 1000 && r3.mgr === "pro" && r3.mgr2 === "family"
    && r3.sell && r3.firmsN === 0 && r3.soldN === 1
    && Math.abs(r3.cashW4 - r3.cashW3 - r3.proceeds) <= 1 && Math.abs(r3.proceeds - Math.round(r3.firmValBefore * 0.92)) <= 2,
    r3);

  // 4) 在职利益冲突风评：年末家族产业总值 >= 50 万记 1 点纪律风险
  const r4 = await page.eval(`(function(){
    startGame('county', 940302, 'P06'); G.queue = [];
    var W = HX.wealth.ensure(G); W.init = 1; W.cash = 1200000; W.demand = 0;
    HX.familyBiz.foundFirm(G, 'trade', 500000);
    HX.familyBiz.fundDeposit(G, 100000);
    var B = HX.familyBiz.ensure(G), y = absYear();
    var disc0 = fin(G.hidden.discipline, 10);
    B.lastM = y * 12 + 11; G.month = 12;
    HX.familyBiz.monthTick(G);
    var disc1 = fin(G.hidden.discipline, 10), cy = B.lastConflictY;
    HX.familyBiz.monthTick(G);
    var disc2 = fin(G.hidden.discipline, 10);
    return { val: HX.familyBiz.value(G), disc0: disc0, disc1: disc1, disc2: disc2, cy: cy, y: y };
  })()`);
  ok("P2-2.4 在职期间家族产业与基金总值达 50 万，年末记 1 点纪律风险且同年不重复累加",
    r4.val >= 500000 && r4.disc1 === r4.disc0 + 1 && r4.disc2 === r4.disc1 && r4.cy === r4.y, r4);

  // 5) 退场经营：落幕后接手产业，世界时钟推进 1 个月并完成经营结算，终局态与年龄保持
  const r5 = await page.eval(`(function(){
    startGame('county', 940303, 'P06'); G.queue = [];
    var W = HX.wealth.ensure(G); W.init = 1; W.cash = 300000; W.demand = 0;
    var ff = HX.familyBiz.foundFirm(G, 'trade', 100000);
    endGame('sea', '下海', false);
    var e0 = HX.succession.enterObserve(G); // 记录观察接口对照（此处不启用 observe）
    if (e0.ok) G.observe = null;
    var em = HX.familyBiz.enterBizMode(G);
    var Wc = HX.worldClock.ensure(G);
    Wc.watch = { succession:false, war:false, crisis:false, politics:false, economy:false, ending:true };
    var f = HX.familyBiz.ensure(G).firms[0];
    var y0 = absYear(), mo0 = G.month, age0 = G.age, profit0 = f.lastProfit;
    var s1 = HX.familyBiz.step(G, 'month');
    return { emOk: em.ok, on: !!(G.bizMode && G.bizMode.on), s1: s1, y0: y0, mo0: mo0, mo1: G.month,
      y1: absYear(), ageSame: G.age === age0, ended: G.ended, bizEnded: G.bizMode && G.bizMode.ended,
      profit1: f.lastProfit, profitChanged: f.lastProfit !== profit0, ticked: HX.familyBiz.ensure(G).lastM > y0 * 12 + mo0 };
  })()`);
  ok("P2-2.5 退场经营：落幕后接手产业，世界时钟可推进 1 个月并结算经营，终局态与年龄保持",
    r5.emOk && r5.on && r5.s1 && r5.s1.ok && r5.s1.advancedMo === 1 && r5.mo1 !== r5.mo0 && r5.ageSame === true
    && r5.ended === "sea" && r5.bizEnded === "sea" && r5.ticked === true && r5.profitChanged === true,
    r5);

  // 6) 非家族接续不继承前尘家族产业
  const r6 = await page.eval(`(function(){
    startGame('county', 940304, 'P06'); G.queue = [];
    var W = HX.wealth.ensure(G); W.init = 1; W.cash = 200000; W.demand = 0;
    HX.familyBiz.foundFirm(G, 'trade', 50000);
    if (!G.world.bonds) G.world.bonds = [];
    var n = G.world.npcs.filter(function(x){ return x && x.alive!==false && x.status==='active' && x.age>=25 && x.age<=45 && (x.tier==='town'||x.tier==='county'); })[0];
    addBond(PC_ID, n.id, 'patron', 0.8, '亲手提拔');
    endGame('revere', '离任', true);
    var sr = HX.succession.succeedAsDisciple(G, n.id);
    return { srOk: sr.ok, familyBiz: G.familyBiz };
  })()`);
  ok("P2-2.6 门生等非家族接续不继承前尘家族基金与私企（familyBiz 清空）",
    r6.srOk && r6.familyBiz === null, r6);

  // 7) 界面与存档形状
  const r7 = await page.eval(`(function(){
    startGame('county', 940305, 'P06'); G.queue = [];
    var W = HX.wealth.ensure(G); W.init = 1; W.cash = 200000; W.demand = 0;
    HX.familyBiz.foundFirm(G, 'trade', 50000);
    var sh = HX.familyBiz.screenHtml();
    var bh = HX.familyBiz.bodyHtml(G);
    var opened = HX.familyBiz.openDom();
    var ov = !!document.getElementById('hxBizOv');
    HX.familyBiz.closeDom();
    endGame('retire', '到龄退休', true);
    var ec = HX.succession.endingCardHtml();
    var bhEnd = HX.familyBiz.bodyHtml(G);
    checkSaveShape();
    return { shTitle: sh.indexOf('家族产业') >= 0, shFund: sh.indexOf('家族基金') >= 0, bhFound: bh.indexOf('创办') >= 0,
      opened: opened, ov: ov, ecBiz: ec.indexOf('家族产业与基金') >= 0, bhBizEnter: bhEnd.indexOf('退场经营') >= 0,
      hasDefault: Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, 'familyBiz'),
      shapeMiss: SHAPE_MISS.filter(function(x){ return x === 'familyBiz' || x === 'observe'; }) };
  })()`);
  ok("P2-2.7 家族产业屏/弹层与结局卡片入口可用，存档默认表登记 familyBiz 且形状检查无漏项",
    r7.shTitle && r7.shFund && r7.bhFound && r7.opened && r7.ov && r7.ecBiz && r7.bhBizEnter && r7.hasDefault && r7.shapeMiss.length === 0,
    r7);

  console.log("SUMMARY probe-p2-familybiz " + pass + "/" + (pass + fail));
}
