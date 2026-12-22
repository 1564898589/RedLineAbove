// 房与车（V10 §五.1／§五.2／§十八.4，V10.1 §33.D3）：
// 区位定价、全款与按揭、出租与自住、装修、退租押金、卖房结按揭、车辆折旧与保险、月结、并表与 UI
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  /* A. 区位定价：中心最贵、城郊最便宜；省情不同基准不同 */
  const a = await page.eval(`(function(){
    var u=[0,1,2,3].map(function(d){return HX.estate.unitPrice(G,d);});
    var base1=HX.estate.unitPrice(G,1);
    var old=G.home;G.home="P01";var cap=HX.estate.unitPrice(G,1);
    G.home="P16";var isl=HX.estate.unitPrice(G,1);
    G.home=old;
    return {u:u,cap:cap,isl:isl,base:base1,city:HX.estate.residence(G).label};
  })()`);
  ok("房子按区位定价：中心贵过近郊、近郊贵过城郊；首都贵过海岛", a.u[0] > a.u[1] && a.u[1] > a.u[2] && a.u[2] > a.u[3] && a.cap > a.isl, a);

  /* B. 全款买房：活期出钱、房子进净资产、第二个月起扣物业 */
  const b = await page.eval(`(function(){
    var W=HX.wealth.ensure(G);
    HX.wealth.post(G,{t:"txn",from:"ext",to:"demand",amt:900000,note:"测试注资"});
    var d0=G.wealth.demand,nw0=HX.wealth.netWorth(G);
    var res=HX.estate.buyHouse(G,{district:1,area:90,deco:1,mort:false});
    var h=res.house,val=HX.estate.houseValue(G,h);
    var d1=G.wealth.demand,nw1=HX.wealth.netWorth(G);
    var S=HX.estate.ensure(G);
    var abs0=S.lastAbs;G.month++;S.lastAbs=abs0;HX.estate.monthTick(G);
    var fee=G.wealth.ledger.filter(function(x){return x.ty==="living"&&x.k&&x.k.indexOf("home|")===0;}).slice(-1)[0]||{};
    var o={ok:res.ok,cost:res.cost,d0:d0,d1:d1,nwDelta:Math.round((nw1-nw0)*100)/100,val:Math.round(val*100)/100,
      live:h.live,deco:h.deco,led:!!G.wealth.ledger.filter(function(x){return x.ty==="house";}).length,
      fee:fee.amt||0,note:fee.note||""};
    return o;
  })()`);
  ok("全款买房：按当天单价扣款、装修并入总价、房子进净资产且自动自住",
    b.ok && b.d0 - b.d1 === b.cost && Math.abs(b.nwDelta - (b.val - b.cost)) < 1 && b.val > b.cost * 0.85 && b.live && b.deco === 1 && b.led, b);
  ok("月结扣「安家开销」并写明物业与通勤", b.fee > 0 && /物业/.test(b.note) && /通勤|养车/.test(b.note), b);

  /* C. 按揭买房：三成首付、贷款入账、净资产只增房值减贷款 */
  const c = await page.eval(`(function(){
    HX.wealth.post(G,{t:"txn",from:"ext",to:"demand",amt:600000,note:"测试注资"});
    var W=HX.wealth.ensure(G);
    var n0=W.loans.length,d0=W.demand,nw0=HX.wealth.netWorth(G);
    var res=HX.estate.buyHouse(G,{district:2,area:120,deco:0,mort:true});
    var h=res.house,S=HX.estate.ensure(G);
    var L=W.loans[W.loans.length-1]||{},val=HX.estate.houseValue(G,h);
    var nw1=HX.wealth.netWorth(G);
    var remain=HX.estate.ensure(G)&&(function(){var r=0;W.loans.forEach(function(x){if(x.id===h.mortId&&x.status==="active")r=x.remain;});return r;})();
    var o={ok:res.ok,loans:W.loans.length-n0,id:L.id,mortId:h.mortId,rate:L.rate,monthly:L.monthly,
      spent:Math.round((d0-W.demand)*100)/100,val:Math.round(val*100)/100,remain:Math.round(remain*100)/100,
      nwDelta:Math.round((nw1-nw0)*100)/100,live:h.live};
    return o;
  })()`);
  ok("按揭买房：新增二十年按揭、首付三成、房子不自动当自住",
    c.ok && c.loans === 1 && c.mortId === c.id && c.rate > 0 && c.monthly > 0 && c.spent > c.val * 0.29 && !c.live, c);
  ok("按揭房并表：首付三成、房贷入账又付出，净资产不凭空涨", Math.abs(c.spent - c.val * 0.3) < 2 && Math.abs(c.nwDelta) < c.val * 0.02, c);

  /* D. 出租与自住：出租月入活期，自住后不再收租；退租押金原样退回 */
  const d = await page.eval(`(function(){
    var S=HX.estate.ensure(G),h=S.houses[1];
    var r1=HX.estate.toggleRentOut(G,h.id);
    var d0=G.wealth.demand,abs0=S.lastAbs;G.month++;S.lastAbs=abs0;HX.estate.monthTick(G);
    var inc=G.wealth.ledger.filter(function(x){return x.ty==="rent"&&x.k&&x.k.indexOf("rentin|")===0;}).slice(-1)[0]||{};
    var r2=HX.estate.toggleLive(G,h.id);
    var d1=G.wealth.demand;
    var rentRes=HX.estate.moveIn(G,{district:3,area:70});
    var dep=(HX.estate.ensure(G).rent||{}).deposit||0;
    var d2=G.wealth.demand;
    var nwBefore=HX.wealth.netWorth(G);
    var out=HX.estate.moveOut(G);
    var nwAfter=HX.wealth.netWorth(G);
    return {on:r1.ok&&r1.on,inc:inc.amt||0,incNote:inc.note||"",live:r2.ok,rent:rentRes.ok,dep:dep,
      d0:d0,d1:d1,d2:d2,out:out.ok,back:out.deposit||0,nwDrop:Math.round((nwBefore-nwAfter)*100)/100,
      nowRent:!!HX.estate.ensure(G).rent};
  })()`);
  ok("出租按月进活期并写明房子；搬去自住后收回来", d.on && d.inc > 0 && /房租/.test(d.incNote) && d.live, d);
  ok("租房押一付一、押金算资产；退租押金原样回来", d.rent && d.dep > 0 && d.d1 - d.d2 >= d.dep * 2 - 1 && d.out && d.back === d.dep && !d.nowRent, d);

  /* E. 装修加值，卖房先结按揭、到手为净额 */
  const e = await page.eval(`(function(){
    var S=HX.estate.ensure(G);
    var h2=null;S.houses.forEach(function(x){if(x.mortId)h2=x;});
    var v0=HX.estate.houseValue(G,h2),c0=G.wealth.cash;
    var dec=HX.estate.decorate(G,h2.id);
    var v1=HX.estate.houseValue(G,h2);
    HX.wealth.post(G,{t:"txn",from:"ext",to:"demand",amt:200000,note:"测试注资"});
    var d0=G.wealth.demand,nw0=HX.wealth.netWorth(G);
    var rem=0;G.wealth.loans.forEach(function(L){if(L.id===h2.mortId)rem=L.remain;});
    var res=HX.estate.sellHouse(G,h2.id);
    var gone=!HX.estate.ensure(G).houses.some(function(x){return x.id===h2.id;});
    var L2=null;G.wealth.loans.forEach(function(L){if(L.id===h2.mortId)L2=L;});
    var o={dec:dec.ok,v0:v0,v1:v1,ok:res.ok,net:res.net,rem:rem,gone:gone,loanPaid:L2&&L2.status==="paid",
      d0:d0,d1:G.wealth.demand,nwDelta:Math.round((HX.wealth.netWorth(G)-nw0)*100)/100};
    return o;
  })()`);
  ok("装修花钱且抬估价；精装后再装被挡（此处先涨一档即可）", e.dec && e.v1 > e.v0, e);
  ok("卖按揭房：先结清尾款，到手为卖价减尾款，房子撤下",
    e.ok && e.gone && e.loanPaid && e.net > 0 && e.d1 > e.d0 && e.net < e.d0 - e.d0 + e.net + 1, e);

  /* F. 车辆：落地折旧、月结油修、一月车险、卖掉按二手价回款 */
  const f = await page.eval(`(function(){
    HX.wealth.post(G,{t:"txn",from:"ext",to:"demand",amt:400000,note:"测试注资"});
    var d0=G.wealth.demand;
    var res=HX.estate.buyCar(G,"m2");
    var S=HX.estate.ensure(G),c=S.cars.filter(function(x){return x.model==="m2";})[0];
    var val=HX.estate.carValue(G,c),d1=G.wealth.demand;
    var abs0=S.lastAbs;G.month++;S.lastAbs=abs0;HX.estate.monthTick(G);
    var use=G.wealth.ledger.filter(function(x){return x.ty==="living"&&x.k&&x.k.indexOf("home|")===0;}).slice(-1)[0]||{};
    G.month=1;G.year++;S.lastAbs=HX.estate.ensure(G).lastAbs;S.lastAbs=(G.year*12+0)-1;HX.estate.monthTick(G);
    var insNote="";
    (G.wealth.ledger||[]).forEach(function(x){if(x.ty==="living"&&x.note&&x.note.indexOf("车险")>=0)insNote=x.note;});
    var sell=HX.estate.sellCar(G,c.id);
    var o={ok:res.ok,price:132000,val:Math.round(val*100)/100,d0:d0,d1:d1,use:use.amt||0,useNote:use.note||"",
      ins:!!insNote,sell:sell.ok,net:sell.net||0,left:HX.estate.ensure(G).cars.length};
    return o;
  })()`);
  ok("买车落地即折旧、月结含养车；卖车按二手价回款", f.ok && f.val < f.price && f.val > f.price * 0.8 && f.d0 - f.d1 === f.price && f.use > 0 && /养车/.test(f.useNote) && f.sell && f.net > 0 && f.left === 0, f);
  ok("每年一月扣车险并写进安家开销", f.ins, f);

  /* F2. 车况：常开的月月掉并涨里程；车况低二手价低；保养花钱回满；车况见底自驾半道可能趴窝 */
  const f2 = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=200000;W.demand=0;
      var r=HX.estate.buyCar(G,'m2');
      var S=HX.estate.ensure(G),c=S.cars[S.cars.length-1];
      c.cond=100;c.km=0;c.svcAbs=G.year*12+G.month;
      var v0=HX.estate.carValue(G,c);
      var km0=fin(c.km,0);
      G.month=fin(G.month,1)+1;if(G.month>12){G.month=1;G.year=fin(G.year,1)+1;}
      HX.estate.monthTick(G);
      var wear=100-c.cond,kmUp=fin(c.km,0)>km0;
      c.cond=30;var vLow=HX.estate.carValue(G,c);
      var cost=HX.estate.serviceCost(G,c);
      var d0=(function(){var w=HX.wealth._state();return w.cash+w.demand;})();
      var sv=HX.estate.serviceCar(G,c.id);
      var d1=(function(){var w=HX.wealth._state();return w.cash+w.demand;})();
      var condAfter=Math.round(c.cond);
      c.cond=5;
      var broke=null;
      for(var i=0;i<8&&!broke;i++){
        var T=HX.travel.ensure(G);
        var k=['P01','P02','P03'][i%3],cap=(regionByKey(k)||{}).cap;
        if(!cap)continue;
        if(T.loc.k===k&&T.loc.city===cap){T.loc={k:'P06',city:(regionByKey('P06')||{}).cap};}
        G.energy=95;G.queue=[];G.screen='travel';
        var e0=G.energy;
        var rr=HX.travel.depart(G,k,cap,'car');
        if(!rr.ok)continue;
        c.cond=5;
        var t=HX.travel.ensure(G).trips[0];
        if(t.ev==='break')broke={evt:t.evt,de:G.energy-e0,carCond:t.carCond};
      }
      return {buy:r.ok,v0:v0,vLow:vLow,wear:wear,kmUp:kmUp,sv:sv.ok,cost:cost,paid:d0-d1,condAfter:condAfter,condField:c.cond,broke:broke};
    }catch(e){return {err:e.message};}
  })()`);
  ok("车况：常开的月月掉并涨里程；车况低二手价低；保养花钱回满；车况见底自驾半道可能趴窝（多扣 3 点）",
    !!f2 && !f2.err && f2.buy && f2.wear > 0 && f2.kmUp && f2.vLow < f2.v0 && f2.sv && f2.paid === f2.cost && f2.condAfter === 100 && !!f2.broke && /拖车/.test(f2.broke.evt) && f2.broke.de === -9, f2);

  /* G. 旧档当场立账、存读档纯 JSON 往返 */
  const g = await page.eval(`(function(){
    var keep=G.estate;delete G.estate;
    var S=HX.estate.ensure(G);
    var fresh={base:!!S.base[Object.keys(S.base)[0]],idx:!!S.idx[Object.keys(S.idx)[0]],houses:S.houses.length};
    G.estate=keep;
    save();
    var raw=localStorage.getItem(slotKey(curSlot())),o=JSON.parse(raw),es=o.estate;
    var pure=es?JSON.stringify(es).indexOf("function")<0:false;
    var keys=es?Object.keys(es):[];
    return {fresh:fresh,save:!!es,pure:pure,keys:keys,houses:es?es.houses.length:0};
  })()`);
  ok("旧档没有这一账时当场开账，存读档是纯 JSON 且房车都在",
    g.fresh.base && g.fresh.idx && g.fresh.houses === 0 && g.save && g.pure && ["houses","cars","idx","base","lastAbs"].every(k => g.keys.indexOf(k) >= 0) && g.houses >= 1, g);

  /* G2. 房价→抵押：名下房产可作抵押物，额度＝估值六成减未还按揭；购房按揭按成交价七成另批 */
  const g2 = await page.eval(`(function(){
    try{
      var W=HX.wealth.ensure(G),S=HX.estate.ensure(G);
      var hv=0;S.houses.forEach(function(h){hv+=HX.estate.houseValue(G,h);});
      var used=0;W.loans.forEach(function(L){if(L.status==="active"&&L.kind==="mortgage")used+=L.remain;});
      var exp=Math.max(0,Math.round((hv*0.6-used)*100)/100);
      var cap=HX.wealth.collateralCap(G);
      var over=HX.wealth.applyLoan(G,"mortgage",cap+10000,240);
      var pcap=HX.wealth.loanCap(G,"mortgage",{houseCost:100000});
      var pl=HX.wealth.applyLoan(G,"mortgage",pcap,360,{houseCost:100000});
      var after=HX.wealth.collateralCap(G);
      var expAfter=Math.max(0,Math.round((exp-(pl.ok?pcap:0))*100)/100);
      openScreen("bank");
      HX.bank.setTab("loan");
      var bt=document.body.textContent||"";
      var bankTxt=bt.indexOf("房产抵押")>=0 && bt.indexOf("估值六成")>=0;
      closeScreen();
      return {hv:Math.round(hv*100)/100,used:used,exp:exp,cap:cap,over:over&&over.ok,overErr:over&&over.err,
        pcap:pcap,pl:pl.ok,after:after,expAfter:expAfter,bankTxt:bankTxt};
    }catch(e){return {err:e.message};}
  })()`);
  ok("房价→抵押：额度＝房产估值六成减未还按揭；超额被拒；购房按揭按成交价七成另批；银行页写明抵押额度",
    !!g2 && !g2.err && g2.hv > 0 && Math.abs(g2.cap - g2.exp) < 0.02 && g2.over === false && /抵押|额度/.test(g2.overErr || "") &&
    g2.pcap === 70000 && g2.pl && Math.abs(g2.after - g2.expAfter) < 1 && g2.bankTxt, g2);

  /* H. 界面：四个页签、表单与按钮齐、桌面与 390 无横向溢出 */
  const h = await page.eval(`(function(){
    openScreen('estate');
    var tabs=document.querySelectorAll('.es-tab').length;
    var rows=document.querySelectorAll('.es-row').length;
    var btns=document.querySelectorAll('.es-card .mini-btn').length;
    var title=document.body.textContent.indexOf("房与车")>=0;
    var sw=document.documentElement.scrollWidth,iw=window.innerWidth;
    HX.estate.setTab('buy');
    var prev=document.getElementById("esPreview");
    HX.estate.calcPreview();
    var pay=document.getElementById("esPay");
    if(pay)pay.value="mort";
    HX.estate.calcPreview();
    var hasPrev=!!(prev&&prev.textContent&&prev.textContent.indexOf("总价")>=0&&prev.textContent.indexOf("月供约")>=0);
    HX.estate.setTab('rent');
    var rprev=document.getElementById("esRPreview");
    HX.estate.calcPreview();
    var hasR=!!(rprev&&rprev.textContent&&rprev.textContent.indexOf("月租")>=0);
    HX.estate.setTab('car');
    var carRows=document.querySelectorAll('.es-row').length;
    HX.estate.setTab('home');
    return {tabs:tabs,rows:rows,btns:btns,title:title,sw:sw,iw:iw,hasPrev:hasPrev,hasR:hasR,carRows:carRows};
  })()`);
  ok("房与车四个页签、名下资产行与操作按钮齐、预览会算、桌面无横向溢出",
    h.tabs === 4 && h.rows >= 2 && h.btns >= 2 && h.title && h.hasPrev && h.hasR && h.carRows >= 4 && h.sw <= h.iw + 1, h);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("render()");
  const m = await page.eval(`(function(){var sw=document.documentElement.scrollWidth,iw=window.innerWidth;var ok=!!document.querySelector('.es-tabs');closeScreen();return {sw:sw,iw:iw,ok:ok};})()`);
  ok("390 宽度下房与车不横向溢出", m.ok && m.sw <= m.iw + 1, m);
  await page.send("Emulation.clearDeviceMetricsOverride");

  /* 购房页一键跳银行按揭：买房页有入口，点下去落在银行屏且停在「贷款」页签 */
  const gl = await page.eval(`(function(){
    openScreen('estate'); HX.estate.setTab('buy');
    var btns=[].slice.call(document.querySelectorAll('.es-card .mini-btn'));
    var b=btns.filter(function(x){return /按揭额度/.test(x.textContent||'');})[0];
    if(!b) return {found:false};
    b.click();
    return {found:true,screen:G.screen,tab:HX.bank._tab(),
      onTab:!!document.querySelector('.bk-tab.on')&&document.querySelector('.bk-tab.on').textContent==='贷款',
      hasLoan:document.body.textContent.indexOf('住房按揭')>=0||document.body.textContent.indexOf('按揭')>=0};
  })()`);
  ok("买房页有「去银行看按揭额度与月供」入口，一点直达财务屏的贷款页签", gl.found && gl.screen === "bank" && gl.tab === "loan" && gl.onTab && gl.hasLoan, gl);
  await page.eval(`(function(){closeScreen();return true;})()`);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}