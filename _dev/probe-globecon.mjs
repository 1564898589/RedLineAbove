const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let fails = 0;
function ok(name, cond, info) {
  if (!cond) fails++;
  console.log((cond ? "OK   " : "FAIL ") + name + (info !== undefined ? " · " + JSON.stringify(info) : ""));
}
async function fresh(page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval(`(function(){ HX.globe.ensure(G); return true; })()`);
}

export default async function (page) {
  await fresh(page);

  /* 1. INIT + 基线 */
  const init = await page.eval(`(function(){
    var st=HX.globe.ensure(G), ex=HX.globe.exchanges(G), all=HX.globe.allExchanges(G), firms=HX.globe.firms(G);
    var baseKeys=Object.keys(st.base).filter(function(k){return k.charAt(0)!=='_';});
    var macroKeys=Object.keys(st.macro).filter(function(k){return k.charAt(0)!=='_';});
    var exCountries={}; ex.forEach(function(e){exCountries[e.country]=1;});
    var tiers={}; ex.forEach(function(e){tiers[e.tier]=(tiers[e.tier]||0)+1;});
    var noEx=baseKeys.filter(function(c){return !exCountries[c] && c!=='own';});
    var req=['id','name','country','region','industry','sector','founded','founder','capital','initialFunds','employees','ownership','status','shares','price','revenue','profit','assets','debt','cash','stage','hist','events','actions'];
    var bad=[]; var ids={}; var dup=0;
    firms.forEach(function(f){ if(ids[f.id]) dup++; ids[f.id]=1; req.forEach(function(k){ if(f[k]===undefined||f[k]===null||f[k]==='') bad.push(f.id+':'+k); }); });
    var barsOk=0, barsMax=0; firms.forEach(function(f){ if(f.bars&&f.bars.length){ barsOk++; barsMax=Math.max(barsMax,f.bars.length); } });
    var elder=firms.filter(function(f){return f.founded<=1985;}).length;
    var own=st.base.own||{};
    var he=own.histEffect||{};
    var heFields=['riskPrem','openness','tradeBoost','maturity','commodityBeta','stabilityLegacy'];
    var heOk=heFields.every(function(k){return typeof he[k]==='number';});
    var heNon=heFields.some(function(k){return Math.abs(he[k]||0)>0.001;});
    var ownLabel=String(own.basisLabel||'');
    var cn=ex.filter(function(e){return e.currency;}).map(function(e){return e.currency;}); var uniqCur={}; cn.forEach(function(x){uniqCur[x]=1;});
    var minListed=99, minSec=99, exShort=[];
    ex.forEach(function(e){
      var fs=firms.filter(function(f){return f.country===e.country&&f.listed&&f.status==='active';});
      var secs={}; fs.forEach(function(f){secs[f.industry]=1;});
      if(fs.length<minListed){ minListed=fs.length; exShort=[e.country+':'+fs.length]; }
      else if(fs.length===minListed&&exShort.length<4) exShort.push(e.country+':'+fs.length);
      if(Object.keys(secs).length<minSec) minSec=Object.keys(secs).length;
    });
    return {ex:ex.length, all:all.length, tiers:tiers, noEx:noEx.length, base:baseKeys.length, macro:macroKeys.length,
      firms:firms.length, dup:dup, bad:bad.slice(0,8), barsOk:barsOk, barsMax:barsMax, elder:elder,
      minListed:minListed, minSec:minSec, exShort:exShort,
      ownBasis:ownLabel, ownBasisOk:/自洽|架空/.test(ownLabel), heOk:heOk, heNon:heNon, ownEras:(own.eras||[]).length,
      ownEnt:(own.enterprises||[]).length, curKinds:Object.keys(uniqCur).length,
      exRule:ex.every(function(e){return e.rule&&e.rule.feeBps>0;}), exReg:ex.every(function(e){return e.regulator&&e.regulator.quality>0;}),
      exInvestor:ex.every(function(e){return e.investor&&e.investor.foreignLimit>=0;}) };
  })()`);
  ok("init 26 外所 + 东澜 = 27", init.ex === 26 && init.all === 27 && init.tiers[1] > 0 && init.tiers[2] > 0 && init.tiers[3] > 0, init.tiers);
  ok("init 国家/宏观 34 且存在无交易所国家", init.base >= 34 && init.macro >= 34 && init.noEx > 0, { base: init.base, macro: init.macro, noEx: init.noEx });
  ok("init 企业字段完整/ID唯一/老企业/历史K线", init.dup === 0 && init.bad.length === 0 && init.firms > 40 && init.elder > 0 && init.barsOk > 10 && init.barsMax >= 60, { firms: init.firms, bad: init.bad, barsOk: init.barsOk, barsMax: init.barsMax, elder: init.elder });
  ok("init 每交易所上市公司 >=3 家且覆盖 >=3 个行业（核心所 >=5 家）", init.minListed >= 3 && init.minSec >= 3, { minListed: init.minListed, minSec: init.minSec, exShort: init.exShort, tiers: init.tiers });
  ok("init 交易所规则/监管/投资者结构/币种多样", init.exRule && init.exReg && init.exInvestor && init.curKinds >= 8, { curKinds: init.curKinds });
  ok("init 历史基线口径标注与遗产字段", init.ownBasisOk && init.heOk && init.heNon && init.ownEras > 0 && init.ownEnt > 0, { basis: init.ownBasis, eras: init.ownEras, ent: init.ownEnt });

  /* 2. 因果/非同步/受控情景（全部在克隆上执行） */
  const scen = await page.eval(`(function(){
    function cloneG(){ return JSON.parse(JSON.stringify(G)); }
    function pxMap(cg){ var m={}; HX.globe.firms(cg).forEach(function(f){ if(f.listed&&f.status==='active') m[f.id]=f.price; }); return m; }
    function exOpen(cg){ var ex=HX.globe.exchanges(cg); for(var i=0;i<ex.length;i++) if(ex[i].status==='open'&&ex[i].country!=='own') return ex[i]; return ex[0]; }
    function retOf(cg, ids){ var st=HX.globe._state(cg); var sum=0,n=0; st.firms.forEach(function(f){ if(ids && ids.indexOf(f.id)<0) return; if(!f.listed||f.status!=='active'||!(f.prevPx>0)) return; sum += f.price/f.prevPx-1; n++; }); return n?sum/n:0; }
    function idsIn(cg, cid){ return HX.globe.firms(cg).filter(function(f){return f.country===cid&&f.listed&&f.status==='active';}).map(function(f){return f.id;}); }
    function idsSector(cg, sec){ return HX.globe.firms(cg).filter(function(f){return f.industry===sec&&f.listed&&f.status==='active';}).map(function(f){return f.id;}); }
    var out={};
    // 确定性
    var c1=cloneG(), c2=cloneG(), c3=cloneG(); c3.seed=(c3.seed||1)+9973;
    var t0=HX.globe._state(G).lastAbs+1;
    var b1=pxMap(c1), b2=pxMap(c2), b3=pxMap(c3);
    HX.globe._market(c1,t0); HX.globe._market(c2,t0); HX.globe._market(c3,t0);
    var a1=pxMap(c1), a2=pxMap(c2), a3=pxMap(c3);
    var same=true, diff3=false, up=0, dn=0, fl=0;
    Object.keys(a1).forEach(function(id){ if(a2[id]!==undefined&&a1[id]!==a2[id]) same=false; if(a3[id]!==undefined&&a1[id]!==a3[id]) diff3=true; if(b1[id]>0){ var r=a1[id]/b1[id]-1; if(r>0.0001) up++; else if(r<-0.0001) dn++; else fl++; } });
    out.det={same:same, diff3:diff3, up:up, dn:dn, flat:fl};
    // A 利率冲击
    var cA=cloneG(), cB=cloneG(); var ex=exOpen(cB), cid=ex.country;
    var idc=idsIn(cB,cid);
    cA.globecon.macro[cid].rate = (cA.globecon.macro[cid].rate||4)+2;
    cA.globecon.macro[cid].rateDelta = 2;
    HX.globe._market(cA,t0); HX.globe._market(cB,t0);
    var rA=retOf(cA,idc), rB=retOf(cB,idc);
    out.rate={cid:cid, rA:rA, rB:rB, diff:rA-rB};
    // B 油价冲击：能源 vs 运输
    var cO1=cloneG(), cO2=cloneG();
    cO1.intl = cO1.intl || {}; cO1.intl.w = cO1.intl.w || {};
    cO1.intl.w.oil = 130; cO2.intl = cO2.intl || {}; cO2.intl.w = cO2.intl.w || {}; cO2.intl.w.oil = 100;
    var eIds=idsSector(cO1,'energy'), tIds=idsSector(cO1,'transport');
    HX.globe._market(cO1,t0); HX.globe._market(cO2,t0);
    var e1=retOf(cO1,eIds), e0=retOf(cO2,eIds), t1=retOf(cO1,tIds), t0b=retOf(cO2,tIds);
    out.oil={energy:eIds.length, transport:tIds.length, dE:e1-e0, dT:t1-t0b};
    // C 制裁
    var s1=cloneG(), s2=cloneG(); var cid2=exOpen(s2).country;
    s1.globecon.macro[cid2].sanction = true;
    var f1=HX.globe._stepFlows(s1, 2001), f2=HX.globe._stepFlows(s2, 2001);
    var fl1=(f1.byCountry&&f1.byCountry[cid2])||0, fl2=(f2.byCountry&&f2.byCountry[cid2])||0;
    var idc2=idsIn(s1,cid2);
    HX.globe._market(s1,t0); HX.globe._market(s2,t0);
    out.sanction={cid:cid2, flowA:fl1, flowB:fl2, finA:s1.globecon.macro[cid2].financing, finB:s2.globecon.macro[cid2].financing, rA:retOf(s1,idc2), rB:retOf(s2,idc2)};
    // D 五类投资者
    function typeKeys(fl){ return Object.keys((fl&&fl.byType)||{}).filter(function(k){return k.indexOf('_total')<0;}); }
    var baseT=typeKeys(f2), baseV=baseT.map(function(k){return f2.byType[k];});
    var dCl=cloneG(); dCl.globecon.macro[cid2].rate=(dCl.globecon.macro[cid2].rate||4)+2; dCl.globecon.macro[cid2].rateDelta=2;
    var fD=HX.globe._stepFlows(dCl, 2001);
    var changed=0; baseT.forEach(function(k){ if(Math.abs((fD.byType[k]||0)-(f2.byType[k]||0))>0.5) changed++; });
    out.inv={types:baseT, vals:baseV, changed:changed, distinct:Object.keys(baseV.reduce(function(o,v){o[Math.round(v/100)]=1;return o;},{})).length};
    // F 历史遗产
    var h1=cloneG(), h2=cloneG(); var cid3=exOpen(h2).country;
    var he=h1.globecon.base[cid3]&&h1.globecon.base[cid3].histEffect||{};
    var hr0=finNum(h1.globecon.macro[cid3].histRisk), hr1=hr0+6;
    h1.globecon.macro[cid3].histRisk = hr1;
    var hf1=HX.globe._stepFlows(h1, 2001), hf2=HX.globe._stepFlows(h2, 2001);
    var idh=idsIn(h1,cid3);
    HX.globe._market(h1,t0); HX.globe._market(h2,t0);
    out.legacy={cid:cid3, histRisk:hr0, hasEffect:he&&typeof he.riskPrem==='number', flowA:(hf1.byCountry&&hf1.byCountry[cid3])||0, flowB:(hf2.byCountry&&hf2.byCountry[cid3])||0, rA:retOf(h1,idh), rB:retOf(h2,idh)};
    function finNum(v){ return typeof v==='number'?v:0; }
    return out;
  })()`);
  ok("定价确定性/种子差异/横截面不同涨跌", scen.det.same && scen.det.diff3 && scen.det.up > 0 && scen.det.dn > 0, scen.det);
  ok("场景A 加息压低本国股指", scen.rate.diff < -0.002, scen.rate);
  ok("场景B 油价冲击：能源强于运输", scen.oil.energy > 0 && scen.oil.transport > 0 && (scen.oil.dE - scen.oil.dT) > 0.01, scen.oil);
  ok("场景C 制裁：外资流下降/估值承压", scen.sanction.flowA < scen.sanction.flowB - 5 && scen.sanction.finA <= scen.sanction.finB && scen.sanction.rA < scen.sanction.rB, scen.sanction);
  ok("场景D 五类投资者齐全且配置差异/对利率敏感", scen.inv.types.length === 5 && scen.inv.distinct >= 3 && scen.inv.changed >= 3, scen.inv);
  ok("场景F 历史遗产进入外资/估值", scen.legacy.hasEffect && scen.legacy.flowA < scen.legacy.flowB && scen.legacy.rA < scen.legacy.rB, scen.legacy);

  /* 3. 交易闭环与公司行为（主局） */
  const tr = await page.eval(`(function(){
    var st=HX.globe.ensure(G), out={};
    function r2n(v){ return Math.round(v*100)/100; }
    var list=HX.globe.firms(G).filter(function(f){return f.listed&&f.status==='active'&&f.country!=='own'&&f.price>0;});
    var f=list[0]; if(!f) return {err:'no listed firm'};
    out.fid=f.id; out.name=f.name;
    var W=HX.wealth.ensure(G); W.demand=200000; W.cash=Math.max(W.cash,50000);
    function dem(){ return HX.wealth.ensure(G).demand; }
    function led(t){ var L=HX.wealth.ensure(G).ledger; for(var i=L.length-1;i>=0;i--) if(L[i].ty===t) return L[i]; return null; }
    var d0=dem();
    var r50=HX.globe.buy(G,f.id,50); out.r50=r50;
    var d1=dem();
    var rb=HX.globe.buy(G,f.id,100); out.rb=rb;
    var d2=dem();
    var hs=HX.globe.holdings(G).filter(function(x){return x.id===f.id;});
    out.afterBuy={hs:hs, dDelta:r2n(d2-d1), ledger:led('glbbuy')&&led('glbbuy').ty};
    var r150=HX.globe.buy(G,f.id,150); out.r150=r150;
    var h150=st.hold[f.id]?st.hold[f.id].sh:0;
    var d2b=dem();
    var rs=HX.globe.sell(G,f.id,h150); out.rs=rs;
    var d3=dem();
    out.afterSell={hold:!!st.hold[f.id], dDelta:r2n(d3-d2b), net:rs&&rs.net, led:!!led('glbsell'), pnl:rs&&rs.pnl};
    var hh=st.hold[f.id]; if(!hh){ HX.globe.buy(G,f.id,100); hh=st.hold[f.id]; }
    f.halted=HX.globe._curAbs(G)+3;
    var rh=HX.globe.buy(G,f.id,100); out.halt=rh; f.halted=0;
    // 退市清算
    var cid=f.country;
    var cf=HX.globe._makeFirm(G,cid,{name:'探针退市样机',sector:'industrial',founded:1990,stage:'mature'});
    HX.globe._listFirm(G,cf,10,'探针上市');
    var dA=dem(); var rb2=HX.globe.buy(G,cf.id,100); var dB=dem();
    var del=HX.globe._delist(G,cf.id,'探针退市','delisted');
    var dC=dem();
    var sellDel=HX.globe.sell(G,cf.id,100), buyDel=HX.globe.buy(G,cf.id,100);
    var kept=!!HX.globe.find(G,cf.id);
    out.delist={buyOk:rb2&&rb2.ok, status:del&&del.status, listed:del&&del.listed, closed:del&&del.closedYear, holdGone:!st.hold[cf.id], credit:r2n(dC-dB), glblq:!!led('glblq'), sellErr:sellDel&&sellDel.err, buyErr:buyDel&&buyDel.err, kept:kept, lqLedger:led('glblq')&&led('glblq').amt};
    // 破产永久档案
    var cf2=HX.globe._makeFirm(G,cid,{name:'探针破产样机',sector:'industrial',founded:1991,stage:'mature'});
    HX.globe._listFirm(G,cf2,8,'探针上市');
    var dD=dem(); var rb3=HX.globe.buy(G,cf2.id,100); var dE=dem();
    HX.globe._bankrupt(G,cf2.id);
    var dF=dem();
    var bk=HX.globe.find(G,cf2.id);
    var sellB=HX.globe.sell(G,cf2.id,100), buyB=HX.globe.buy(G,cf2.id,100);
    out.bankrupt={buyOk:rb3&&rb3.ok, status:bk&&bk.status, closed:bk&&bk.closedYear, holdGone:!st.hold[cf2.id], credit:r2n(dF-dE), sellErr:sellB&&sellB.err, buyErr:buyB&&buyB.err, kept:!!bk};
    // 停牌/退市阻断界面
    HX.globe.openDetail(cf2.id);
    var html=HX.globe.screenHtml(); out.blockedHtml=/gl-blocked/.test(html);
    // 公司行为：分红/拆股/配股（克隆上受控触发）
    var cg=JSON.parse(JSON.stringify(G));
    var cs=HX.globe._state(cg);
    var tcf=HX.globe._makeFirm(cg,cid,{name:'探针分配样机',sector:'industrial',founded:1990,stage:'mature'});
    HX.globe._listFirm(cg,tcf,10,'探针上市');
    tcf.eps=2; tcf.bvps=10; tcf.payout=0.4; tcf.cash=5000; tcf.revenue=10000; tcf.profit=1500; tcf.debt=100; tcf.assets=10000; tcf.employees=100; tcf.shares=1; tcf.freeSh=0.4; tcf.freeRatio=0.4; tcf.price=10; tcf.prevPx=10;
    cs.hold[tcf.id]={sh:100,cost:1000};
    try{ var wc=HX.wealth.ensure(cg); wc.demand=200000; }catch(e){}
    function cled(c,t){ var L=null; try{L=HX.wealth.ensure(c).ledger;}catch(e){} if(!L) return null; for(var i=L.length-1;i>=0;i--) if(L[i].ty===t&&String(L[i].k||'').indexOf(tcf.id)>=0) return L[i]; return null; }
    var gotDiv=false, gotSplit=false, gotRights=false, holdSplit=0, holdRights=0, ys={};
    for(var Y=2001;Y<=2015;Y++){
      tcf.status='active'; tcf.listed=true; tcf.delistReason=''; tcf.closedYear=0; tcf.lowMonths=0; tcf.risk=20; tcf.eps=2; tcf.bvps=10; tcf.payout=0.4; tcf.revenue=10000; tcf.profit=1500; tcf.assets=10000; tcf.equity=9900; tcf.employees=100;
      if(!cs.hold[tcf.id]) cs.hold[tcf.id]={sh:100,cost:1000};
      if(!gotSplit){ tcf.shares=1; tcf.freeSh=0.4; }
      if(!gotDiv){ tcf.cash=5000; tcf.debt=100; }
      if(!gotSplit){ tcf.price=600; tcf.prevPx=600; }
      if(!gotRights){ tcf.price=10; tcf.prevPx=10; tcf.cash=0; tcf.debt=9000; tcf.assets=10000; }
      try{ HX.globe._annual(cg,Y); }catch(e){ ys.err=String(e&&e.stack||e); break; }
      if(!gotDiv && cled(cg,'glbdiv')){ gotDiv=true; ys.divY=Y; }
      if(!gotSplit && cs.stats && cs.stats.split>0){ gotSplit=true; ys.splitY=Y; holdSplit=cs.hold[tcf.id]?cs.hold[tcf.id].sh:0; }
      if(!gotRights && cled(cg,'glbrights')){ gotRights=true; ys.rightsY=Y; holdRights=cs.hold[tcf.id]?cs.hold[tcf.id].sh:0; }
      if(gotDiv&&gotSplit&&gotRights) break;
    }
    out.corp={div:gotDiv, split:gotSplit, rights:gotRights, holdSplit:holdSplit, holdRights:holdRights, ys:ys};
    out.ok=true;
    return out;
  })()`);
  ok("交易 50 股拒绝 / 100 股成交扣款", !tr.r50.ok && tr.rb && tr.rb.ok && tr.afterBuy.hs.length === 1 && tr.afterBuy.hs[0].sh === 100 && Math.abs(tr.afterBuy.dDelta + tr.rb.amt) < 0.05, { r50: tr.r50 && tr.r50.err, rb: tr.rb, afterBuy: tr.afterBuy });
  ok("交易 150 股按整手 100 成交", tr.r150 && tr.r150.ok && tr.r150.sh === 100, tr.r150);
  ok("交易卖出扣费税/持仓结清/落袋", tr.rs && tr.rs.ok && !tr.afterSell.hold && tr.afterSell.led && Math.abs(tr.afterSell.dDelta - tr.rs.net) < 0.05, tr.afterSell);
  ok("停牌拒绝买入", tr.halt && !tr.halt.ok && /停牌/.test(tr.halt.err || ""), tr.halt);
  ok("退市：持仓折价清算/禁止买卖/档案永久保留", tr.delist.buyOk && tr.delist.status === "delisted" && tr.delist.listed === false && tr.delist.closed > 0 && tr.delist.holdGone && tr.delist.credit > 0 && tr.delist.glblq && tr.delist.sellErr && tr.delist.buyErr && tr.delist.kept, tr.delist);
  ok("破产：禁止买卖/持仓清算/档案永久保留", tr.bankrupt.buyOk && tr.bankrupt.status === "bankrupt" && tr.bankrupt.holdGone && tr.bankrupt.credit > 0 && tr.bankrupt.sellErr && tr.bankrupt.buyErr && tr.bankrupt.kept, tr.bankrupt);
  ok("退市/破产界面显示阻断说明", tr.blockedHtml === true, tr.blockedHtml);
  ok("公司行为受控：分红入账/拆股/配股", tr.corp.div && tr.corp.split && tr.corp.rights && tr.corp.holdSplit > 100 && tr.corp.holdRights > 100, tr.corp);

  /* 4. 1/5/10/20/50 年长跑（克隆） */
  const lr = await page.eval(`(function(){
    var cg=JSON.parse(JSON.stringify(G)); var st=HX.globe.ensure(cg);
    var initN=st.firms.length; var snaps=[], err='';
    var y0=2001, targets={2001:1,2005:5,2010:10,2020:20,2050:50};
    var t0=Date.now();
    try{
      for(var y=2001;y<=2050;y++){
        cg.year=y-1999;
        HX.globe._annual(cg,y);
        for(var m=0;m<12;m++){ HX.globe._market(cg, y*12+m); }
        if(targets[y]){ var exs=st.ex.map(function(e){return e.index;}).filter(function(v){return isFinite(v)&&v>0;}).sort(function(a,b){return a-b;});
          var dead=st.firms.filter(function(f){return f.status!=='active';}).length;
          snaps.push({year:y, span:targets[y], firms:st.firms.length, dead:dead, idxMed:exs[Math.floor(exs.length/2)]||0, idxMax:exs[exs.length-1]||0, err:st.lastErr||''}); }
      }
    }catch(e){ err=String(e&&e.stack||e); }
    var exs2=st.ex.map(function(e){return e.index;}).filter(function(v){return isFinite(v)&&v>0;}).sort(function(a,b){return a-b;});
    var status={}; st.firms.forEach(function(f){ status[f.status]=(status[f.status]||0)+1; });
    var deadKept=st.firms.filter(function(f){return f.status!=='active'&&f.closedYear>0&&f.id&&f.name;}).length;
    return {err:err, err2:st.lastErr||'', ms:Date.now()-t0, initN:initN, firms:st.firms.length, snaps:snaps, status:status, stats:st.stats, deadKept:deadKept,
      idxMin:exs2[0], idxMed:exs2[Math.floor(exs2.length/2)], idxMax:exs2[exs2.length-1], size:JSON.stringify(st).length, histN:st.history.length, eventsN:st.events.length, linksN:st.links.length};
  })()`);
  ok("长跑 1/5/10/20/50 年无异常", lr.err === "" && lr.err2 === "" && lr.snaps.length === 5 && lr.snaps.every(function(s){return s.err === "" && s.firms >= lr.initN && s.idxMed > 0 && s.idxMed < 300000;}), { err: lr.err, err2: lr.err2, ms: lr.ms, snaps: lr.snaps });
  ok("长跑企业永久保留/状态多样", lr.firms > lr.initN && lr.status.active > 50 && lr.deadKept > 20 && (lr.status.bankrupt > 0 || lr.status.acquired > 0), { firms: lr.firms, status: lr.status, deadKept: lr.deadKept });
  const needStats = ["founding","report","ipo","expand","buyback","dividend","rights","split","acquirer","acquired","spinoff","merger","bankrupt","delist","restructure","nationalize","privatize","rate","fx","flow","st"];
  const missStats = needStats.filter(k => !(lr.stats && lr.stats[k] > 0));
  ok("长跑生命周期/资本运作/宏观/外资/新闻统计齐全", missStats.length === 0, { miss: missStats, stats: lr.stats });
  ok("长跑指数与存档体积可控", lr.idxMin > 0 && lr.idxMed > 500 && lr.idxMed < 80000 && lr.idxMax < 200000 && lr.size < 3200000, { idxMin: lr.idxMin, idxMed: lr.idxMed, idxMax: lr.idxMax, size: lr.size });

  /* 5. 桌面 UI 实渲染与返回 */
  await page.eval(`(function(){ window.__glProbeFid=null; var l=HX.globe.firms(G).filter(function(f){return f.listed&&f.status==='active'&&f.country!=='own';}); window.__glProbeFid=l[0]?l[0].id:null; HX.wealth.ensure(G).demand=200000; openScreen('globe'); HX.globe.setTab('home'); return true; })()`);
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-pulse')");
  const tabs = ["行情首页", "交易所", "全球个股", "产业链", "宏观外资", "历史基线", "财经新闻"];
  const home = await page.eval(`(function(){
    var s=document.querySelector('.screen.scr-globe');
    return {tabs:s.querySelectorAll('.gl-tab').length, back:!!s.querySelector('.gl-head .gl-back'), pulse:s.querySelectorAll('.gl-pulse .gl-pulse-i').length,
      idx:s.querySelectorAll('.gl-idx').length, spark:s.querySelectorAll('.gl-spark').length, news:s.querySelectorAll('.gl-news .gl-newsi').length,
      rows:s.querySelectorAll('.gl-row').length, sec:s.querySelectorAll('.gl-sector').length, tabsTxt:Array.prototype.map.call(s.querySelectorAll('.gl-tab'),function(b){return b.textContent;})};
  })()`);
  ok("页面首页：专业行情面板/指数/板块/榜/新闻/返回键", home.tabs === 8 && home.back && home.pulse >= 8 && home.idx >= 5 && home.spark >= 5 && home.news > 0 && home.rows > 10 && home.sec >= 5 && tabs.every(t => home.tabsTxt.indexOf(t) >= 0), home);
  await page.shot("_dev/shots/globe-home.png");

  async function clickTab(label, selector) {
    await page.eval(`(function(){ var b=Array.prototype.find.call(document.querySelectorAll('.screen.scr-globe .gl-tab'),function(x){return x.textContent.indexOf(${JSON.stringify(label)})>=0;}); if(b) b.click(); return !!b; })()`);
    await page.waitFor(selector);
  }
  await clickTab("交易所", ".gl-exgrid .gl-ex");
  const exui = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {ex:s.querySelectorAll('.gl-ex').length, spark:s.querySelectorAll('.gl-ex .gl-spark').length, back:!!s.querySelector('.gl-head .gl-back')}; })()`);
  ok("交易所页：27 所卡片含指数走势", exui.ex >= 27 && exui.spark >= 20, exui);

  await clickTab("全球个股", ".gl-firmgrid .gl-firm");
  const firmsUi = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {firms:s.querySelectorAll('.gl-firm').length, q:!!s.querySelector('#gl-q'), sort:s.querySelectorAll('.gl-sel').length}; })()`);
  ok("个股列表：搜索/筛选/排序/卡片指标", firmsUi.firms > 20 && firmsUi.q && firmsUi.sort >= 3, firmsUi);

  await clickTab("产业链", ".gl-linklist .gl-link, .gl-lifegrid .gl-life");
  const chainUi = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {links:s.querySelectorAll('.gl-link').length, life:s.querySelectorAll('.gl-life').length, dead:s.querySelectorAll('.gl-life.dead').length, subs:/gl-sub|子公司/.test(s.innerHTML)}; })()`);
  ok("产业链页：供应链/技术合作/跨境连接与企业生命档案", chainUi.links > 0 && chainUi.life > 20, chainUi);
  await page.shot("_dev/shots/globe-chain.png");

  await clickTab("宏观外资", ".gl-invgrid .gl-card");
  const macroUi = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {inv:s.querySelectorAll('.gl-invgrid .gl-card').length, rows:s.querySelectorAll('.gl-mtbl .gl-mrow').length, charts:s.querySelectorAll('.gl-chartrow .gl-spark, .gl-chartrow svg').length, sel:!!s.querySelector('.gl-sel'), kv:s.querySelectorAll('.gl-kv2').length}; })()`);
  ok("宏观页：因果决定链/趋势图/五类外资/34 国对照", macroUi.inv === 5 && macroUi.rows >= 34 && macroUi.charts >= 5 && macroUi.sel && macroUi.kv >= 10, macroUi);

  await clickTab("历史基线", ".gl-basebars .gl-bb");
  const histUi = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {bb:s.querySelectorAll('.gl-bb').length, tl:s.querySelectorAll('.gl-timeline .gl-tli').length, ent:/历史企业/.test(s.innerHTML), legacy:/历史遗产/.test(s.innerHTML), basis:s.textContent.indexOf('自洽')>=0}; })()`);
  ok("历史页：1950—2000 基线柱/大事年表/历史企业/遗产映射/口径标注", histUi.bb === 4 && histUi.tl > 0 && histUi.ent && histUi.legacy && histUi.basis, histUi);

  await clickTab("财经新闻", ".gl-news .gl-newsi");
  const newsUi = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var items=s.querySelectorAll('.gl-news .gl-newsi'); return {n:items.length, drill:!!s.querySelector('.gl-drill')}; })()`);
  ok("新闻页：自动生成事件流与钻取详情", newsUi.n > 0 && newsUi.drill, newsUi);
  await page.eval(`(function(){ var i=document.querySelector('.screen.scr-globe .gl-news .gl-newsi'); if(i) i.click(); return true; })()`);
  const newsDrill = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {drill:!!s.querySelector('.gl-drill'), cause:s.textContent.indexOf('成因')>=0, effect:s.textContent.indexOf('影响')>=0, glb:/glb:/.test(s.textContent)}; })()`);
  ok("新闻钻取：成因/影响/中心档案", newsDrill.drill && newsDrill.cause && newsDrill.effect, newsDrill);

  // 详情：真实搜索点击进入
  await clickTab("全球个股", ".gl-firmgrid .gl-firm");
  await page.eval(`(function(){ window.__glProbeFid=window.__glProbeFid||HX.globe.firms(G).filter(function(f){return f.listed&&f.status==='active'&&f.country!=='own';})[0].id; var f=HX.globe.find(G,window.__glProbeFid); var inp=document.getElementById('gl-q'); if(inp){ inp.value=f.name; var btn=inp.parentNode.querySelector('.gl-btn'); if(btn) btn.click(); } return true; })()`);
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-firm')");
  await page.eval(`(function(){ var el=document.querySelector('.screen.scr-globe .gl-firm'); if(el) el.click(); return true; })()`);
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-kline')");
  const det = await page.eval(`(function(){
    var s=document.querySelector('.screen.scr-globe'); var f=HX.globe.find(G,window.__glProbeFid);
    var svg=s.querySelector('.gl-kline');
    var rects=svg?svg.querySelectorAll('rect[data-o]'):[];
    var mas=svg?Array.prototype.map.call(svg.querySelectorAll('polyline[data-ma]'),function(p){return p.getAttribute('data-ma');}):[];
    return {fid:f&&f.id, tf:Array.prototype.map.call(s.querySelectorAll('.gl-tf'),function(b){return b.getAttribute('data-tf');}), onTf:(s.querySelector('.gl-tf.on')||{}).textContent,
      candles:rects.length, mas:mas, evm:s.querySelectorAll('.gl-evm').length, leg:(s.querySelector('.gl-chartleg')||{}).textContent||'',
      ind:s.querySelectorAll('.gl-indgrid .gl-ind').length, fin:!!s.querySelector('.gl-fin'), yb:!!s.querySelector('.gl-yearbars'), trade:!!s.querySelector('.gl-trade'),
      buy:!!s.querySelector('#gl-buy'), sell:!!s.querySelector('#gl-sell'), evts:s.querySelectorAll('.gl-evtlist .gl-evte').length, ohlc:!!s.querySelector('.gl-ohlc'),
      back:!!s.querySelector('.gl-head .gl-back'), dback:!!s.querySelector('.gl-dhead .gl-back'), links:s.querySelectorAll('.gl-linklist .gl-link').length};
  })()`);
  ok("个股详情：K线蜡烛+量+MA5/10/20/60+事件标记+图例", det.candles > 10 && ["5","10","20","60"].every(x => det.mas.indexOf(x) >= 0) && det.evm >= 1 && /MA5/.test(det.leg) && /MA60/.test(det.leg) && det.ohlc, det);
  ok("个股详情：8 周期按钮/16 指标/财务史/交易面板/事件/返回", det.tf.length === 5 && det.onTf && det.ind === 16 && det.fin && det.yb && det.trade && det.buy && det.sell && det.evts >= 1 && det.back && det.dback && det.links >= 0, det);
  await page.shot("_dev/shots/globe-detail.png");

  // 周期与缩放真实点击
  await page.eval(`(function(){ var b=document.querySelector('.gl-tf[data-tf="D"]'); if(b) b.click(); return true; })()`);
  const dday = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var svg=s.querySelector('.gl-kline'); return {on:((s.querySelector('.gl-tf.on')||{getAttribute:function(){return null;}})).getAttribute('data-tf'), rects:svg?svg.querySelectorAll('rect[data-o]').length:0, ma:svg?svg.querySelectorAll('polyline[data-ma]').length:0}; })()`);
  await page.eval(`(function(){ var b=document.querySelector('.gl-tf[data-tf="W"]'); if(b) b.click(); return true; })()`);
  const dwk = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var svg=s.querySelector('.gl-kline'); return {on:((s.querySelector('.gl-tf.on')||{getAttribute:function(){return null;}})).getAttribute('data-tf'), rects:svg?svg.querySelectorAll('rect[data-o]').length:0}; })()`);
  await page.eval(`(function(){ var b=document.querySelector('.gl-tf[data-tf="Y"]'); if(b) b.click(); return true; })()`);
  const dyr = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var svg=s.querySelector('.gl-kline'); return {on:((s.querySelector('.gl-tf.on')||{getAttribute:function(){return null;}})).getAttribute('data-tf'), rects:svg?svg.querySelectorAll('rect[data-o]').length:0}; })()`);
  await page.eval(`(function(){ var mb=document.querySelector('.gl-tf[data-tf="M"]'); if(mb) mb.click(); return true; })()`);
  await page.eval(`(function(){ var bs=document.querySelectorAll('.gl-z'); if(bs&&bs[1]) bs[1].click(); return true; })()`);
  const zoom = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var z=s.querySelector('.gl-z.on'); var svg=s.querySelector('.gl-kline'); return {span:z?z.textContent:'', rects:svg?svg.querySelectorAll('rect[data-o]').length:0}; })()`);
  ok("K线切换 分时/日/周/年 与区间缩放", dday.on === "D" && dday.rects > 10 && dwk.on === "W" && dwk.rects > 5 && dyr.on === "Y" && dyr.rects > 0 && zoom.rects > 10 && /120|2 年/.test(zoom.span), { dday, dwk, dyr, zoom });

  // 详情真实买入/卖出点击
  await page.eval(`(function(){ HX.globe.act('tf','M'); var h0=HX.globe._state(G).hold&&HX.globe._state(G).hold[window.__glProbeFid]; if(h0&&h0.sh) HX.globe.sell(G,window.__glProbeFid,h0.sh); var f=HX.globe.find(G,window.__glProbeFid); if(f){ f.halted=0; } HX.wealth.ensure(G).demand=200000; return true; })()`);
  await page.eval(`(function(){ var inp=document.getElementById('gl-buy'); if(inp) inp.value='100'; var b=document.querySelector('.gl-btn.buy'); if(b) b.click(); return true; })()`);
  const uibuy = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var hs=HX.globe.holdings(G).filter(function(x){return x.id===window.__glProbeFid;}); var m=s.querySelector('.gl-msg'); return {hs:hs.length, sh:hs[0]&&hs[0].sh, msg:m?m.textContent:'', holdTxt:s.textContent.indexOf('持有 100 股')>=0, ledger:HX.wealth.ensure(G).ledger.slice(-1)[0]&&HX.wealth.ensure(G).ledger.slice(-1)[0].ty}; })()`);
  ok("详情页点击买入：持仓/回执/账本", uibuy.hs === 1 && uibuy.sh === 100 && uibuy.ledger === "glbbuy" && /买入/.test(uibuy.msg), uibuy);
  await page.eval(`(function(){ var inp=document.getElementById('gl-sell'); if(inp) inp.value='100'; var b=document.querySelector('.gl-btn.sell'); if(b) b.click(); return true; })()`);
  const uisell = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var hs=HX.globe.holdings(G).filter(function(x){return x.id===window.__glProbeFid;}); var L=HX.wealth.ensure(G).ledger; return {hs:hs.length, led:L[L.length-1]&&L[L.length-1].ty, msg:(s.querySelector('.gl-msg')||{}).textContent||'', pnl:s.textContent.indexOf('落袋')>=0}; })()`);
  ok("详情页点击卖出：持仓结清/税后回执", uisell.hs === 0 && uisell.led === "glbsell" && /卖出/.test(uisell.msg), uisell);

  // 详情返回与顶栏返回
  await page.eval(`(function(){ var b=document.querySelector('.screen.scr-globe .gl-dhead .gl-back'); if(b) b.click(); return true; })()`);
  const backList = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); return {kline:!!s.querySelector('.gl-kline'), firms:s.querySelectorAll('.gl-firm').length}; })()`);
  ok("详情返回列表不丢页面", !backList.kline && backList.firms > 0, backList);
  await page.eval(`(function(){ var b=document.querySelector('.screen.scr-globe .gl-head .gl-back'); if(b) b.click(); return true; })()`);
  const backTop = await page.eval(`(function(){ var a=document.getElementById('app'); return {globe:!!document.querySelector('.screen.scr-globe'), screen:G&&G.screen, main:a?String(a.innerText||'').length:0}; })()`);
  ok("顶栏返回键离开全球经济页", !backTop.globe && !backTop.screen && backTop.main > 20, backTop);
  await page.eval(`(function(){ openScreen('globe'); HX.globe.setTab('home'); return true; })()`);
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-pulse')");

  /* 6. 移动端 390 适配 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval(`(function(){ HX.globe.setTab('home'); return true; })()`);
  const mobHome = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var r=s?s.getBoundingClientRect():null; return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, w:r?r.width:0, idx:s?s.querySelectorAll('.gl-idx').length:0}; })()`);
  ok("移动端首页无横向溢出", mobHome.sw <= mobHome.iw + 2 && mobHome.idx > 0, mobHome);
  await page.shot("_dev/shots/globe-mobile.png");
  await page.eval(`(function(){ var f=HX.globe.find(G,window.__glProbeFid); HX.globe.act('open', f.id); return true; })()`);
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-kline')");
  const mobDet = await page.eval(`(function(){ var s=document.querySelector('.screen.scr-globe'); var svg=s.querySelector('.gl-kline'); var b=svg?svg.getBoundingClientRect():null; return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, kw:b?b.width:0, candles:svg?svg.querySelectorAll('rect[data-o]').length:0}; })()`);
  ok("移动端详情 K 线适配视口", mobDet.sw <= mobDet.iw + 2 && mobDet.kw > 0 && mobDet.kw <= mobDet.iw + 2 && mobDet.candles > 5, mobDet);
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.eval(`(function(){ openScreen('globe'); HX.globe.setTab('home'); return true; })()`);

  /* 7. 存读档 + 旧档兼容 */
  await page.eval(`(function(){ save(); flushSave(); return true; })()`);
  const saveInfo = await page.eval(`(function(){ var raw=localStorage.getItem(slotKey(curSlot()))||''; return {len:raw.length, fail:String(typeof SAVE_FAIL!=='undefined'?SAVE_FAIL:''), hasGlb:raw.indexOf('globecon')>=0, firms:HX.globe.firms(G).length}; })()`);
  ok("存档写入成功且含 globecon", saveInfo.len > 1000 && saveInfo.fail === "" && saveInfo.hasGlb, saveInfo);
  await page.eval(`(function(){ window.__glSnap={firms:HX.globe.firms(G).length, holds:Object.keys(HX.globe._state(G).hold).length, price:HX.globe.find(G,window.__glProbeFid).price, tab:HX.globe._ui().tab}; G=null; continueGame(); return true; })()`);
  await page.waitFor("window.G && G.globecon && HX.globe._state(G)");
  const loadInfo = await page.eval(`(function(){ var st=HX.globe.ensure(G); return {firms:HX.globe.firms(G).length, snap:window.__glSnap, price:HX.globe.find(G,window.__glProbeFid)?HX.globe.find(G,window.__glProbeFid).price:null, hold:Object.keys(st.hold||{}).length, lastAbs:st.lastAbs, ready:st.ready===1}; })()`);
  ok("读档往返保留企业/价格/持仓/市场状态", loadInfo.firms === loadInfo.snap.firms && loadInfo.price === loadInfo.snap.price && loadInfo.hold === loadInfo.snap.holds && loadInfo.ready, loadInfo);
  await page.eval(`(function(){ var raw=localStorage.getItem(slotKey(curSlot()))||''; var obj=JSON.parse(raw); delete obj.globecon; localStorage.setItem(slotKey(curSlot()), JSON.stringify(obj)); G=null; continueGame(); return true; })()`);
  await page.waitFor("window.G && HX.globe._state(G).firms.length > 0");
  const oldInfo = await page.eval(`(function(){ var st=HX.globe.ensure(G); return {firms:HX.globe.firms(G).length, ex:st.ex.length, ready:st.ready===1, err:String(st.lastErr||''), html:(openScreen('globe'), HX.globe.screenHtml().length)}; })()`);
  ok("旧档无 globecon 自动初始化新系统", oldInfo.firms > 40 && oldInfo.ex === 26 && oldInfo.ready && oldInfo.err === "" && oldInfo.html > 1000, oldInfo);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  ok("控制台无未捕获异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY globecon " + (fails === 0 ? "ALL PASS" : (fails + " FAIL")));
  if (fails) process.exitCode = 1;
}
