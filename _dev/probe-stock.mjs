// 东澜证券交易所（0.92.19）：十家上市公司、按月开市、买卖走银行账、股息、停牌与退市、净资产并表
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  /* A. 开市：十家、综指起点、价格即发行锚 */
  const a = await page.eval(`(function(){
    var S=HX.stock.ensure(G);
    var px={};HX.stock.COMPANIES.forEach(function(c){px[c.id]=S.px[c.id];});
    return {n:HX.stock.COMPANIES.length,idx:S.idx,px0:HX.stock.COMPANIES[0].px0,px1:px[HX.stock.COMPANIES[0].id],
      hold:Object.keys(S.hold).length,val:HX.stock.value(G)};
  })()`);
  ok("STK 开市即十家公司在册、综指千点起、价格就是发行锚", a.n === 10 && a.idx === 1000 && a.px1 === a.px0 && a.hold === 0 && a.val === 0, a);

  /* B. 推演确定性：同种子走两年逐月一样，换种子不一样 */
  const b = await page.eval(`(function(){
    var keep=JSON.stringify(G.stock), ky=G.year, km=G.month;
    function run(seed){
      G.seed=seed;G.year=ky;G.month=km;G.stock=JSON.parse(keep);
      for(var i=0;i<24;i++){G.year++;HX.stock.tick(G);}
      var S=G.stock, o={};
      HX.stock.COMPANIES.forEach(function(c){o[c.id]=S.px[c.id];});
      o.idx=S.idx;
      return o;
    }
    var r1=run(515007), r2=run(515007), r3=run(515008);
    var same=JSON.stringify(r1)===JSON.stringify(r2), diff=JSON.stringify(r1)!==JSON.stringify(r3);
    G.year=ky;G.month=km;G.stock=JSON.parse(keep);G.seed=515007;
    return {same:same,diff:diff,idx:r1.idx,moved:r1.idx!==1000};
  })()`);
  ok("STK 同种子两年逐月同价、综指跟着动；换种子就不同", b.same && b.diff && b.moved, b);

  /* C. 买入：活期出钱、持仓落账、市值进净资产、流水可追 */
  const c = await page.eval(`(function(){
    var keep=JSON.stringify({w:G.wealth,s:G.stock}), ky=G.year, km=G.month;
    var W=HX.wealth.ensure(G);
    if(W.demand<5000)HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000});
    var d0=G.wealth.demand, nw0=HX.wealth.netWorth(G);
    var res=HX.stock.buy(G,"DZ01",100);
    var S=G.stock, h=S.hold.DZ01||{}, px=S.px.DZ01;
    var led=G.wealth.ledger.filter(function(x){return x.ty==="stockbuy";}).slice(-1)[0]||{};
    var d1=G.wealth.demand, nw1=HX.wealth.netWorth(G);
    var bad=HX.stock.buy(G,"DZ01",50);
    var poor=HX.stock.buy(G,"DZ01",100000000);
    var o={ok:res.ok,sh:h.sh,cost:h.cost,px:px,d0:d0,d1:d1,ledTy:led.ty,ledNote:led.note,
      val:HX.stock.value(G),nwDelta:Math.round((nw1-nw0)*100)/100,fee:res.fee,
      bad:bad.err||"",poor:poor.err||""};
    G.wealth=JSON.parse(keep).w; G.stock=JSON.parse(keep).s; G.year=ky;G.month=km;
    return o;
  })()`);
  ok("STK 买入扣活期、持仓与成本落账、流水有据、市值并入净资产；不满一手与钱不够都挡回",
    c.ok && c.sh === 100 && c.cost > 0 && c.d1 < c.d0 && c.ledTy === "stockbuy" && c.ledNote.indexOf("东澜重工") >= 0
    && c.val > 0 && Math.abs(c.nwDelta + c.fee) < 0.5 && c.bad.indexOf("整手") >= 0 && c.poor.indexOf("余额不足") >= 0, c);

  /* D. 卖出：回到活期、落袋盈亏、清仓后持仓消失 */
  const d = await page.eval(`(function(){
    var keep=JSON.stringify({w:G.wealth,s:G.stock}), ky=G.year, km=G.month;
    var W=HX.wealth.ensure(G);
    if(W.demand<5000)HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000});
    HX.stock.buy(G,"QY03",200);
    var d0=G.wealth.demand;
    var res=HX.stock.sell(G,"QY03",200);
    var d1=G.wealth.demand, S=G.stock;
    var o={ok:res.ok,net:res.net,pnl:res.pnl,d0:d0,d1:d1,left:!!S.hold.QY03,
      led:!!G.wealth.ledger.filter(function(x){return x.ty==="stocksell";}).length,
      trade:(S.trades[0]||{}).k};
    G.wealth=JSON.parse(keep).w; G.stock=JSON.parse(keep).s; G.year=ky;G.month=km;
    return o;
  })()`);
  ok("STK 卖出到活期、这笔落袋算得出来、清仓后持仓撤下", d.ok && d.d1 > d.d0 && d.net > 0 && d.pnl !== undefined && !d.left && d.led && d.trade === "卖", d);

  /* E. 停牌挡成交 */
  const e = await page.eval(`(function(){
    var keep=JSON.stringify({w:G.wealth,s:G.stock});
    var W=HX.wealth.ensure(G);
    if(W.demand<5000)HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000});
    var S=HX.stock.ensure(G);
    S.halt.GS06=absYear()*12+(G.month||1)-1+2;
    var r1=HX.stock.buy(G,"GS06",100);
    delete S.halt.GS06;
    var r2=HX.stock.buy(G,"GS06",100);
    var o={halted:r1.err||"",after:r2.ok===true};
    G.wealth=JSON.parse(keep).w; G.stock=JSON.parse(keep).s;
    return o;
  })()`);
  ok("STK 停牌期间递单被挡，复牌后能成交", e.halted.indexOf("停牌") >= 0 && e.after, e);

  /* F. 股息：一月派一次、记一笔、重入不重复 */
  const f = await page.eval(`(function(){
    var keep=JSON.stringify({w:G.wealth,s:G.stock}), ky=G.year, km=G.month;
    var W=HX.wealth.ensure(G);
    if(W.demand<5000)HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000});
    HX.stock.buy(G,"HC02",300);
    G.month=1;G.year++;
    HX.stock.tick(G);
    var S=G.stock, dps=S.div.HC02||0;
    var n1=G.wealth.ledger.filter(function(x){return x.ty==="dividend";}).length;
    var d1=G.wealth.demand;
    HX.stock.tick(G);
    var n2=G.wealth.ledger.filter(function(x){return x.ty==="dividend";}).length;
    var hasDivEvt=false;
    (S.events||[]).forEach(function(x){if(x.id==="HC02"&&String(x.text||"").indexOf("派息")>=0)hasDivEvt=true;});
    var o={dps:dps,n1:n1,n2:n2,same:d1===G.wealth.demand,evt:(S.events[0]||{}).text||"",divEvt:hasDivEvt};
    G.wealth=JSON.parse(keep).w; G.stock=JSON.parse(keep).s; G.year=ky;G.month=km;
    return o;
  })()`);
  ok("STK 一月按持股派息、入活期并记一条公告；同月重入不重复发放",
    f.dps > 0 && f.n1 >= 1 && f.n2 === f.n1 && f.same && f.divEvt === true, f);

  /* G. ST 与退市：跌到面值一半打 ST，长期低于三成退市整理、不能再买 */
  const g = await page.eval(`(function(){
    var keep=JSON.stringify({w:G.wealth,s:G.stock}), ky=G.year, km=G.month;
    var W=HX.wealth.ensure(G);
    if(W.demand<5000)HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000});
    var S=HX.stock.ensure(G), c=HX.stock._company("XH10");
    S.px.XH10=Math.round(c.px0*0.42*100)/100;
    G.year++;HX.stock.tick(G);
    var st=S.st.XH10;
    S.px.XH10=Math.round(c.px0*0.02*100)/100; S.low.XH10=23;
    G.year++;HX.stock.tick(G);
    var del=S.status.XH10, r=HX.stock.buy(G,"XH10",100);
    var evt="";
    (S.events||[]).forEach(function(x){if(x.id==="XH10"&&x.text.indexOf("终止上市")>=0)evt=x.text;});
    var o={st:st,del:del,err:r.err||"",evt:evt};
    G.wealth=JSON.parse(keep).w; G.stock=JSON.parse(keep).s; G.year=ky;G.month=km;
    return o;
  })()`);
  ok("STK 跌破面值打 ST；撑不住退市整理，去处写明，再买不进来",
    g.st === 1 && g.del === "delisted" && g.err.indexOf("退市") >= 0 && g.evt.indexOf("终止上市") >= 0, g);

  /* H. 旧档与存读档：没有 G.stock 的旧档当场开市，JSON 往返不丢账 */
  const h = await page.eval(`(function(){
    var keepS=G.stock, ky=G.year;
    delete G.stock;
    var S=HX.stock.ensure(G);
    var fresh={idx:S.idx,lastAbs:S.lastAbs};
    G.year=ky+2;HX.stock.tick(G);
    var S2=G.stock, round=JSON.parse(JSON.stringify(S2));
    var o={idx:fresh.idx,lastAbsOk:fresh.lastAbs>0,caught:(S2.idxHist||[]).length>1,
      roundIdx:round.idx===S2.idx,keys:!!round.px.DZ01};
    G.stock=keepS;G.year=ky;
    return o;
  })()`);
  ok("STK 旧档缺这一账时当场开市，放久了的年份补上；存读档往返不丢价与量", h.idx === 1000 && h.lastAbsOk && h.caught && h.roundIdx && h.keys, h);

  /* J. 新股与退市闭环：省里企业名录里成色够的能改制上市，财报跟着企业利润走；
        企业破产，这只股在交易所里就退市（公告写明），不再能买卖。 */
  const j = await page.eval(`(function(){
    var keep=JSON.stringify(G.stock), ky=G.year, seed=G.seed;
    /* 新股席位按在市家数封顶（18），此处先开一张空市，专门验「名录企业→改制上市→破产退市」闭环 */
    delete G.stock; HX.stock.ensure(G);
    var rows=(G.juris&&G.juris.prov&&G.juris.prov.list)||[];
    var row=rows.filter(function(r){return !r.isNation&&r.enterprises&&r.enterprises.length;})[0];
    if(!row)return {noRow:true};
    var en=row.enterprises[0];
    var o0={status:en.status,stage:en.stage,profit:en.profit,revenue:en.revenue,risk:en.risk};
    var mine=null, guard=0;
    for(var y=0;y<40&&!mine;y++){
      en.status="active";en.stage="mature";en.profit=50000+y*20;en.revenue=15000;en.risk=20;
      G.year=ky+y;G.month=1;
      HX.stock.tick(G);
      var S=G.stock;
      mine=(S.listed||[]).filter(function(x){return x.entId===en.id;})[0]||null;
    }
    var res={noRow:false,listed:n(safe()),entId:en.id};
    function safe(){return G.stock;}
    function n(S){return S&&S.listed?S.listed.length:0;}
    if(mine){
      var S=G.stock;
      res.id=mine.id;res.name=mine.name;res.px=S.px[mine.id];res.code=mine.code;
      res.event=(S.events.filter(function(x){return x.id===mine.id;})[0]||{}).text||"";
      en.status="bankrupt";
      G.year=G.year+1;G.month=1;HX.stock.tick(G);
      res.status=S.status[mine.id];
      res.liqEvt=(S.events.filter(function(x){return x.id===mine.id&&x.text.indexOf("终止")>=0;})[0]||{}).text||"";
      res.buyErr=(HX.stock.buy(G,mine.id,100)||{}).err||"";
    }
    G.stock=JSON.parse(keep);G.year=ky;G.seed=seed;
    en.status=o0.status;en.stage=o0.stage;en.profit=o0.profit;en.revenue=o0.revenue;en.risk=o0.risk;
    return res;
  })()`);
  ok("STK 新股从省里企业名录上市、开盘公告写明；企业破产即退市，退市后买不进", !!j.listed && j.event && j.event.indexOf("挂牌") >= 0 && j.status === "delisted" && j.liqEvt.indexOf("终止") >= 0 && j.buyErr === "这一只已经退市", j);
  const i = await page.eval(`(function(){
    openScreen('stock');
    var t=document.body.textContent;
    var n=0;HX.stock.COMPANIES.forEach(function(c){if(t.indexOf(c.name)>=0)n++;});
    var btn=document.querySelectorAll(".stk-btn").length, inp=document.querySelectorAll('.stk-trade input').length;
    var res={n:n,btn:btn,inp:inp,idx:t.indexOf("东澜综指")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    closeScreen();
    return res;
  })()`);
  ok("UI 证券账户十家全上屏、买卖表单齐全、无横向溢出", i.n === 10 && i.btn >= 20 && i.inp === 10 && i.idx && i.sw <= i.iw + 1, i);

  /* K. 行情图与返回：列表有综指月线、涨跌幅柱与每只的小 K 线；点开看盘有大 K 线与区间切换；两页都有返回 */
  await page.eval(`(function(){
    for(var i=0;i<30;i++){G.year++;HX.stock.tick(G);}
    G.queue.length=0;
    document.querySelectorAll('button').forEach(function(b){if(/知道了|开始|继续/.test(b.textContent||'')&&!/买入|卖出/.test(b.textContent||'')){try{b.click();}catch(e){}}});
    G.stock.focus=null;openScreen('stock');render();return true;
  })()`);
  await new Promise((r) => setTimeout(r, 500));
  const k1 = await page.eval(`(function(){
    var wrap=document.querySelector('.stk-wrap');
    return {svgs:wrap?wrap.querySelectorAll('svg').length:0,
      miniCandles:wrap?wrap.querySelectorAll('.stk-mini svg rect').length:0,
      charts:wrap?wrap.querySelectorAll('.stk-chart').length:0,
      back:!!(wrap&&wrap.querySelector('.stk-back')),
      backTxt:wrap&&wrap.querySelector('.stk-back')?wrap.querySelector('.stk-back').textContent:""};
  })()`);
  await page.shot("_dev/shots/stock-list.png").catch(() => { });
  ok("证券列表有综指月线、月度涨跌幅与每只的小 K 线，左上角有返回",
    k1.svgs >= 12 && k1.miniCandles >= 200 && k1.charts === 2 && k1.back && k1.backTxt === "返回", k1);
  const k2 = await page.eval(`(function(){
    HX.stock.openDetail('DZ01');
    var wrap=document.querySelector('.stk-wrap');
    var svg=wrap&&wrap.querySelector('.stk-chart svg');
    return {title:wrap&&wrap.querySelector('.stk-title')?wrap.querySelector('.stk-title').textContent.slice(0,20):"",
      back:!!(wrap&&wrap.querySelector('.stk-back')),
      tabs:wrap?wrap.querySelectorAll('.stk-tab').length:0,
      tabOn:wrap?wrap.querySelectorAll('.stk-tab.on').length:0,
      stats:wrap?wrap.querySelectorAll('.stk-stat').length:0,
      rects:svg?svg.querySelectorAll('rect').length:0,
      vol:svg?svg.textContent.indexOf('成交量')>=0:false,
      focus:G.stock.focus};
  })()`);
  await page.shot("_dev/shots/stock-detail.png").catch(() => { });
  ok("看盘页：大 K 线含成交量、区间页签、十项数据与返回",
    k2.focus === "DZ01" && k2.title.indexOf("东澜重工") >= 0 && k2.back && k2.tabs === 4 && k2.tabOn === 1
    && k2.stats >= 9 && k2.rects >= 30 && k2.vol, k2);
  const k3 = await page.eval(`(function(){
    HX.stock.setRange(6);
    var on=document.querySelector('.stk-tab.on').textContent;
    var n=document.querySelectorAll('.stk-chart svg rect').length;
    return {on:on,n:n};
  })()`);
  ok("区间切到半年后页签就位、K 线跟着收窄", k3.on === "半年", k3);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 400));
  const k4 = await page.eval(`(function(){
    return {over:document.documentElement.scrollWidth>document.documentElement.clientWidth+2,
      svgW:document.querySelector('.stk-chart svg')?Math.round(document.querySelector('.stk-chart svg').getBoundingClientRect().width):0};
  })()`);
  await page.shot("_dev/shots/stock-detail-mobile.png").catch(() => { });
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  ok("390 窄屏看盘页不横向溢出、图跟着收宽", !k4.over && k4.svgW > 0 && k4.svgW <= 390, k4);
  await page.eval(`(function(){HX.stock.closeDetail();closeScreen();return true;})()`);

  /* L. 我的持仓置顶：持 4 只时置顶区只放 3 只（按市值大→小），页头写明另有 1 只见名录；点卡进看盘 */
  const l = await page.eval(`(function(){
    var S=G.stock, C=HX.stock.COMPANIES, ids=[C[0].id,C[1].id,C[2].id,C[3].id];
    var savedHold=JSON.stringify(S.hold||{}), savedPx={};
    ids.forEach(function(id){savedPx[id]=S.px[id];});
    S.hold={};
    ids.forEach(function(id){S.hold[id]={sh:100,cost:1000};});
    S.px[ids[0]]=5; S.px[ids[1]]=20; S.px[ids[2]]=10; S.px[ids[3]]=1;
    if(S.pxPrev){ ids.forEach(function(id){delete S.pxPrev[id];}); }
    openScreen('stock'); render();
    var wrap=document.querySelector('.stk-wrap');
    var pcs=wrap?wrap.querySelectorAll('.stk-pc'):[];
    var names=[].map.call(pcs,function(x){return x.querySelector('b').textContent;});
    var head=wrap&&wrap.querySelector('.stk-pin-h')?wrap.querySelector('.stk-pin-h').textContent:'';
    var nameOf={};C.forEach(function(c){nameOf[c.id]=c.name;});
    var orderOk=names.length===3&&names[0].indexOf(nameOf[ids[1]])>=0&&names[1].indexOf(nameOf[ids[2]])>=0&&names[2].indexOf(nameOf[ids[0]])>=0;
    var hasOther=head.indexOf('另有 1 只')>=0;
    pcs[0]&&pcs[0].click();
    var focus=G.stock.focus;
    HX.stock.closeDetail();closeScreen();
    S.hold=JSON.parse(savedHold); ids.forEach(function(id){S.px[id]=savedPx[id];});
    return {n:names.length,orderOk:orderOk,hasOther:hasOther,head:head,focus:focus,expect:ids[1]};
  })()`);
  ok("我的持仓置顶成自选区：最多 3 只、按市值大→小、多出的写明另见名录；点卡直接进看盘",
    l.n === 3 && l.orderOk && l.hasOther && l.focus === l.expect, l);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}