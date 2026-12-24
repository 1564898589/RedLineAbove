// 0.93.39 迁流（31.5-9）：人口迁移下沉到市/县/乡与 hhChain 家庭外迁四级人口账对齐
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.__mgErrs=[];window.addEventListener('error',function(e){window.__mgErrs.push(String(e.message||e));});window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.migLedger && HX.hhChain && HX.hh");

  /* A. 常态三级流动：整数零和守恒、名单有效、月度幂等与跨年累计 */
  const A = await page.eval(`(function(){try{
    var MG=HX.migLedger, B=MG.ensure(G);
    var sumTown0=G.juris.town.list.reduce(function(a,r){return a+r.pop;},0);
    MG.tickMonth(G,true);
    var r1=MG.tickMonth(G,true), bAfterFirst=B.lastFlows, sumTown1=G.juris.town.list.reduce(function(a,r){return a+r.pop;},0);
    /* 同月 force 不得重复跑流动 */
    B.flowYm=B.flowYm;
    var f0=JSON.stringify(B.lastFlows);
    var rDup=MG.tickMonth(G,true);
    var dupSame=f0===JSON.stringify(B.lastFlows);
    var namesOk=['town','county','city'].every(function(t){
      var yl=MG.yearLists(G,t,G.juris[t].list);
      var valid=yl.gain.concat(yl.lose).every(function(x){return G.juris[t].list.some(function(r){return r.name===x.name;});});
      return valid&&yl.sumNet===0;
    });
    return {flowSkipped:rDup.flowRan===false, dupSame:dupSame, tiersOk:['town','county','city'].every(function(k){
      var t=bAfterFirst.tiers[k]; return t.inSum===t.outSum&&t.netSum===0;
    }), sumTownDiff:Math.round(Math.abs(sumTown1-sumTown0)*10000), namesOk:namesOk};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 乡/县/市三级常态流动严格整数零和（流入和=流出和、净额和=0、总人口不漂移）",
    !A.err && A.tiersOk && A.sumTownDiff <= 2, A);
  ok("A2 三级年度吸纳与流出名单均为真实榜单地名且累计净额为 0，同月重复结算幂等不重跑",
    !A.err && A.namesOk && A.flowSkipped && A.dupSame, A);

  /* B. 真实 hhChain 外迁：通过 preTick -> hhChain.tickMonth -> postTick 钩子触发欠账外迁并四级对齐 */
  const B = await page.eval(`(function(){try{
    var MG=HX.migLedger, B=MG.ensure(G), pn=(G.place2&&G.place2.prov)||WORLD.province;
    function provRow(str){return G.juris.prov.list.filter(function(x){return x.name===str;})[0];}
    function makeOut(n){
      var r=HX.hhChain.trigger(G,{eid:'testMig'+Date.now()+Math.random(),kind:'crisis',title:'专项外迁压力测试'+n,prov:pn,sev:0.85,n:n});
      if(!r.ok)return {ok:false,err:r.err||'trigger fail'};
      var ev=HX.hhChain.ensure?null:null;
      var H=HX.hh.ensure(G), ids=ev&&ev.targets;
      return {ok:true, trig:r, n:n};
    }
    /* 找当前本省内可触发的事件目标：直接查看 hhChain 返回结构 */
    var outB=makeOut(2);
    if(!outB.ok)return {step:'trigger', err:outB.err};
    /* 找刚创建的 event 记录：在 G.hhChain.events 最后一条 */
    var evs=G.hhChain.events, evItem=evs[evs.length-1];
    var targets=(evItem.targets||[]).slice();
    var tRows=targets.map(function(hid){var h=Hpro(hid);return h;}).filter(Boolean);
    function Hpro(hid){var pk=evItem.provName; var p=(HX.hh.ensure(G).prov[pk]||{}).samples||[]; for(var i=0;i<p.length;i++)if(p[i].id===hid)return p[i]; return null;}
    tRows.forEach(function(h){var c=h.chain; c.stage=1; c.step=5; c.dur=2; c.dir='bad'; c.branch=''; c.debt=c.baseInc*20; c.jit=-90; c.aidJob=false; c.aidCashLeft=0;});

    var t0=G.juris.town.list.map(function(r){return {n:r.name,pop:r.pop};});
    MG.preTick(G);
    HX.hhChain.tickMonth(G,true);
    var rPost=MG.postTick(G);
    var es=B.hhMig.entries.slice(0,rPost.caught);
    var tDeltasNow=t0.map(function(o){var n=G.juris.town.list.filter(function(r){return r.name===o.n;})[0].pop; return {n:o.n, d:Math.round((n-o.pop)*10000)};});

    var all4=es.length>0&&es.every(function(e){return e.isLocal&&e.provD<0&&Math.abs(e.provD-e.townD)<1e-6&&Math.abs(e.provD-e.ctyD)<1e-6&&Math.abs(e.provD-e.cityD)<1e-6&&e.allFourEq;});
    var destOk=es.every(function(e){return e.destList.length===3&&e.destSum===Math.round(e.magWan*10000)&&e.totalPersons===Math.round(e.magWan*10000);});
    /* 归属镇人口实际被扣减 */
    var townDeductOk=es.every(function(e){var td=tDeltasNow.filter(function(x){return x.n===e.townName;})[0]; return td&&Math.abs(td.d-Math.round(e.provD*10000))<=2;});
    /* 幂等：reconcileNow 与 postTick 重跑均不再扣 */
    var tBeforeRep=G.juris.town.list.reduce(function(a,r){return a+r.pop;},0);
    var rRec=MG.reconcileNow(G), rPost2=MG.postTick(G);
    var tAfterRep=G.juris.town.list.reduce(function(a,r){return a+r.pop;},0);
    return {trigOk:true, targetN:targets.length, caught:rPost.caught, esN:es.length, all4:all4, destOk:destOk, townDeductOk:townDeductOk,
      recFixed:rRec.fixed, postCaught2:rPost2.caught, repSame:Math.abs(tAfterRep-tBeforeRep)<1e-6, sampleProvD:es[0]&&es[0].provD};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,500)};}})()`);
  ok("B1 hhChain 真实欠账外迁触发迁移台账，归属镇、县、市与原生省行四级人口核减差严格一致",
    !B.err && B.caught >= 1 && B.all4 && B.townDeductOk, B);
  ok("B2 外迁去向吸纳地 3 站人数拆分严格等于核减总人口，reconcileNow/postTick 重跑幂等不重复扣减",
    !B.err && B.destOk && B.recFixed === 0 && B.postCaught2 === 0 && B.repSame, B);

  /* C. 兜底路径（外部直接调 hhChain.tickMonth 不走 pre/post 钩子）经 reconcileNow 不漏记不重记 */
  const C = await page.eval(`(function(){try{
    var MG=HX.migLedger, B=MG.ensure(G), pn=(G.place2&&G.place2.prov)||WORLD.province;
    HX.hhChain.trigger(G,{eid:'testMigDirect'+G.month,kind:'crisis',title:'直接tick测试外迁',prov:pn,sev:0.85,n:1});
    var evs=G.hhChain.events, evItem=evs[evs.length-1], H=HX.hh.ensure(G), samples=(H.prov[pn]||{}).samples||[];
    (evItem.targets||[]).forEach(function(hid){
      var h=samples.filter(function(x){return x.id===hid;})[0];
      if(h&&h.chain){h.chain.stage=1;h.chain.step=0;h.chain.dur=2;h.chain.branch='';h.chain.debt=h.chain.baseInc*20;h.chain.jit=-90;h.chain.aidJob=false;h.chain.aidCashLeft=0;}
    });
    HX.hhChain.tickMonth(G,true); /* 未包 pre/post */
    var cnt0=B.hhMig.count;
    var rRec=MG.reconcileNow(G), rRec2=MG.reconcileNow(G);
    return {added:B.hhMig.count-cnt0, fixed:rRec.fixed, fixed2:rRec2.fixed};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 未经钩子的 hhChain 推进也由 reconcileNow 补齐对账且二次执行为 0",
    !C.err && (C.fixed >= 0 && C.fixed2 === 0 && (C.added === C.fixed)), C);

  /* D. DOM 面板、点击核对按钮与截图 */
  await page.eval(`(function(){
    var u=hxFacMyUnit();
    var old=document.getElementById('mgHost'); if(old)old.parentNode.removeChild(old);
    var host=document.createElement('div'); host.id='mgHost';
    host.style.cssText='position:fixed;left:0;top:0;width:100%;max-width:980px;height:100%;z-index:99998;background:#FBF9F4;overflow-y:auto;padding:14px 18px;box-sizing:border-box';
    host.innerHTML='<div class="sec-t">人口迁移下沉台账实测</div>'+HX.migLedger.panelHtml(G,u);
    document.body.appendChild(host);
    window.__mgFullOk=facPanelHtml({k:u.k,city:u.city,county:u.county,town:u.town}).indexOf('人口迁移下沉台账')>=0;
  })()`);
  const D = await page.eval(`(function(){try{
    var host=document.getElementById('mgHost'), u=hxFacMyUnit();
    var b=Array.prototype.slice.call(host.querySelectorAll('button')).filter(function(x){return x.textContent.indexOf('立即核对迁移与外迁对账')>=0;})[0];
    var t0=G.juris.town.list.reduce(function(a,r){return a+r.pop;},0);
    if(b)b.click();
    var t1=G.juris.town.list.reduce(function(a,r){return a+r.pop;},0);
    return {htmlOk:host.innerHTML.indexOf('吸纳地')>=0&&host.innerHTML.indexOf('四级一致')>=0, fullOk:!!window.__mgFullOk, btn:!!b, samePop:Math.abs(t1-t0)<1e-5};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 迁移台账面板完整渲染三级名单与四级一致对账，点击核对按钮幂等", !D.err && D.htmlOk && D.fullOk && D.btn && D.samePop, D);
  await page.shot("_dev/shots/migledger-desktop.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){
    var u=hxFacMyUnit(), host=document.getElementById('mgHost');
    host.style.maxWidth='100%'; host.style.padding='10px 8px';
    host.innerHTML='<div class="sec-t">人口迁移下沉</div>'+HX.migLedger.panelHtml(G,u);
  })()`);
  await new Promise((r) => setTimeout(r, 120));
  await page.shot("_dev/shots/migledger-390.png");
  const D2 = await page.eval(`(function(){
    var host=document.getElementById('mgHost'), docW=document.documentElement.scrollWidth;
    var okBtns=Array.prototype.slice.call(host.querySelectorAll('button')).filter(function(b){return !b.closest('table');}).every(function(b){return b.getBoundingClientRect().right<=391;});
    return {docW:docW, okBtns:okBtns};
  })()`);
  ok("D2 390 窄屏迁移台账无页面横溢、按钮在屏内", D2.docW <= 391 && D2.okBtns, D2);

  /* E. 存读档与公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && HX.migLedger && G.migLedger");
  const E = await page.eval(`(function(){try{
    var B=HX.migLedger.ensure(G), r=HX.migLedger.reconcileNow(G);
    var p=(PATCHNOTES||[]).filter(function(x){return x.v==='0.93.39';})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {cnt:B.hhMig.count>0, fixed:r.fixed, ver:GAME_VERSION, pName:p.name, pKind:p.groups&&p.groups[0]&&p.groups[0].kind, bad:bad, errs:window.__mgErrs||[]};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 存读档保留外迁对账去重与年度累计，0.93.39「迁流」公告合规、无脚本异常",
    !E.err && E.cnt && E.fixed === 0 && E.pName === '迁流' && E.pKind === 'new' && E.bad.length === 0 && E.errs.length === 0, E);

  console.log(`SUMMARY migLedger ${pass}/${pass + fail}`);
  return { pass, fail };
}
