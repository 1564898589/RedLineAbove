// 0.93.38 兴业（31.4-10）：建设直接拉动岗位与人口迁入闭环
// 覆盖：planPull 纯预估与三段整数守恒、厂房落格竣工触发真实拉动（岗位/失业转岗/外地迁入）、
// 镇行人口账前后差 == 净迁入 X 人、县内兄弟镇与跨县兄弟行严格等额扣减、县/市/省聚合账逻辑守恒、
// 失业率与失业人数下降、抽样户真实迁入且字段完备、二次结算严格幂等；
// 扩建升级追加岗位、新通车线路（本省连接才落地）触发拉动、迁入人口抬升分级定额人口需求（跨批联动）、
// DOM 面板渲染与核对按钮点击幂等、桌面/390 截图、存读档幂等与版本公告。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1600)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.__bpErrs=[];window.addEventListener('error',function(e){window.__bpErrs.push(String(e.message||e));});window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.buildPull && HX.hh && HX.transport");
  await page.eval(`(function(){
    while(G.queue&&G.queue.length)G.queue.shift();
    G.energy=100; HX.buildPull.ensure(G); HX.hh.ensure(G); HX.transport.ensure(G);
    var u=hxFacMyUnit();
    G.hxFac.list=G.hxFac.list.filter(function(f){return !hxFacSame(f.u,u);});
    var row=selfJurisRow(); if(row&&row.ledger){row.ledger.revenue=900000;row.ledger.queueSpend=0;}
    return true;
  })()`);

  /* A. 纯预估与守恒 */
  const A = await page.eval(`(function(){try{
    var BP=HX.buildPull, u=hxFacMyUnit();
    HX.pubQuota.ensure(G); HX.budgetMix.ensure(G);
    var s0=JSON.stringify(G);
    var keys=Object.keys(BP.FAC_PULL), plans=keys.map(function(k){return BP.planPull(G,u,k,{mul:1});});
    var s1=JSON.stringify(G);
    var mono=plans.every(function(p){return p && p.jobs===p.directJobs+p.linkedJobs && p.netIn===p.inCountyN+p.outCountyN+p.outProvN && p.jobsFilled===p.fromLocal+p.settledWorkers;});
    var plantP=BP.planPull(G,u,'plant',{mul:1}), culP=BP.planPull(G,u,'culture',{mul:1}), schP=BP.planPull(G,u,'school',{mul:1});
    return {pure:s0===s1, mono:mono, plantJobs:plantP.jobs, culJobs:culP.jobs, plantIn:plantP.netIn, schIn:schP.netIn, schFam:schP.famRatio, plantFam:plantP.famRatio, at:BP.attractOf(G,u).attract};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 八类工程岗位与迁入纯预估无副作用，岗位=直接+带动、净迁入=县内+跨区+省外整数严格守恒",
    !A.err && A.pure && A.mono && A.plantJobs > A.culJobs && A.schFam > A.plantFam && A.at >= 0.55 && A.at <= 1.35, A);

  /* B. 厂房新建落成 → 原生竣工 → 人口三级守恒与抽样户迁入 + 幂等 */
  const B = await page.eval(`(function(){try{
    var BP=HX.buildPull, FG=HX.facGrid, u=hxFacMyUnit(), mU=BP.planPull(G,u,'plant',{mul:1});
    function rowOf(list,name,selfOnly){return list.filter(function(e){return e.name===name||(!selfOnly&&e.self);})[0];}
    var tR=rowOf(G.juris.town.list,u.town,false), cR=rowOf(G.juris.county.list,u.county,true), ciR=rowOf(G.juris.city.list,u.city,true);
    var pn=(G.place2&&G.place2.prov)||WORLD.province;
    var pR=G.juris.prov.list.filter(function(e){return e.name===pn;})[0];
    var M=G.macro&&G.macro.prov?G.macro.prov[pn]:null;
    var H=HX.hh.ensure(G), samples=H.prov[pn].samples;

    function sums(){
      var sibT=0, sibC=0;
      G.juris.town.list.forEach(function(e){if(e.name!==tR.name)sibT+=e.pop;});
      G.juris.county.list.forEach(function(e){if(e.name!==cR.name)sibC+=e.pop;});
      return {sibT:sibT, sibC:sibC, t:tR.pop, c:cR.pop, ci:ciR.pop, p:pR?pR.pop:0, n:samples.length,
        migN:samples.filter(function(h){return h.migIn;}).length, u:M?M.unemployment:null, unemp:M?M.unemployed:null};
    }
    var b0=sums();
    var pv0=HX.pubQuota.compute(G,u), eduNeed0=pv0.items.filter(function(x){return x.key==='edu';})[0].need[0];

    var plantCell=-1, bestM=-1, plan=hxCityPlan(u);
    plan.cells.forEach(function(c){if(c.z==='水')return; var ev=FG.evalAt(u,'plant',c.i,null); if(ev.mul>bestM){bestM=ev.mul;plantCell=c.i;}});
    var rb=FG.buildAt('plant',plantCell);
    if(!rb.ok)return {err:'build:'+rb.err};
    var f=G.hxFac.list.filter(function(x){return x.id===rb.id;})[0];
    f.left=1; hxFacTick();
    var rT=BP.tickMonth(G,true);
    var b1=sums();
    var e=B_entry();
    function B_entry(){return BP.ensure(G).ledger.filter(function(x){return x.t==='plant'&&x.srcType==='fac';})[0];}

    var sibTD=Math.round((b0.sibT-b1.sibT)*10000), sibCD=Math.round((b0.sibC-b1.sibC)*10000);
    var ctyD=Math.round((b1.c-b0.c)*10000), cityD=Math.round((b1.ci-b0.ci)*10000), provD=Math.round((b1.p-b0.p)*10000);
    var pv1=HX.pubQuota.compute(G,u), eduNeed1=pv1.items.filter(function(x){return x.key==='edu';})[0].need[0];

    /* 幂等重测 */
    var rT2=BP.tickMonth(G,true), b2=sums();

    var newHh=samples.filter(function(h){return h.migIn;});
    var hhFieldsOk=newHh.length>0&&newHh.every(function(h){
      return h.members&&h.members.length>=3&&isFinite(h.income)&&isFinite(h.eduBurden)&&isFinite(h.medBurden)&&isFinite(h.zoneSat)&&isFinite(h.zoneGapVal)&&['工薪','个体','事业','退休','灵活'].indexOf(h.tier)>=0;
    });

    /* 存起来给 C 用 */
    window.__bpFid=f.id; window.__bpE1=e;
    return {rbOk:true, rT:rT, e:e, b0:b0, b1:b1, b2:b2, rT2:rT2,
      sibTD:sibTD, sibCD:sibCD, ctyD:ctyD, cityD:cityD, provD:provD, hhFieldsOk:hhFieldsOk, samplesTotal:samples.length,
      eduNeed0:eduNeed0, eduNeed1:eduNeed1, liveTownPop:townEconLive(u.k,u.city,u.county,u.town).pop};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("B1 厂房原生竣工后月结带来岗位名额与净迁入，镇人口台账前后差精确等于净迁入人数且三段来源拆分之和相等",
    !B.err && B.rT.settledN >= 1 && B.e && B.e.jobs > 0 && B.e.popDeltaPersons === B.e.netIn && B.e.popDeltaPersons > 50 && (B.e.inCounty + B.e.outCounty + B.e.outProv) === B.e.popDeltaPersons, B);
  ok("B2 人口地理守恒：同县兄弟镇等额扣减内部集聚人数，县/市聚合行只增跨区与省外净流入，省人口只增省外部分",
    !B.err && Math.abs(B.sibTD - B.e.inCounty) <= 6 && Math.abs(B.ctyD - (B.e.popDeltaPersons - B.e.inCounty)) <= 6 && Math.abs(B.cityD - B.ctyD) <= 6 && Math.abs(B.provD - B.e.outProv) <= 6, B);
  ok("B3 岗位带动本地失业劳力原地转岗并压降省失业率与失业人数，抽样户真实新增迁入家庭且字段完备",
    !B.err && B.e.fromLocal > 0 && B.b1.u <= B.b0.u && B.b1.unemp < B.b0.unemp && B.e.hhAdded >= 1 && B.hhFieldsOk && B.b1.migN - B.b0.migN === B.e.hhAdded, B);
  ok("B4 同月重复结算幂等（不重复迁人、不重复加户）",
    !B.err && B.rT2.settledN === 0 && B.b2.t === B.b1.t && B.b2.n === B.b1.n, B);
  ok("B5 迁入人口真实进入 townEconLive 台账并抬升六类分级定额需求（建设→人口→服务压力跨批闭环）",
    !B.err && Math.round(B.liveTownPop * 10000) === Math.round(B.b1.t * 10000) && B.eduNeed1 > B.eduNeed0, { eN0: B.eduNeed0, eN1: B.eduNeed1, ltp: B.liveTownPop });

  /* C. 扩建升格追加岗位 + 新通车线路（仅连接本省落地） */
  const C = await page.eval(`(function(){try{
    var BP=HX.buildPull, u=hxFacMyUnit(), B=BP.ensure(G), fid=window.__bpFid;
    var f=G.hxFac.list.filter(function(x){return x.id===fid;})[0];
    var tBefore=B.totalJobs, lBefore=B.ledger.length, popB=tEconPop();
    function tEconPop(){return townEconLive(u.k,u.city,u.county,u.town).pop;}
    facUpgrade(f.id);
    if(!f.up)return {err:'no-up'};
    f.up.left=1; hxFacTick();
    var rU=BP.tickMonth(G,true), lAfterUp=B.ledger.length, eUp=B.ledger[0], popAfterUp=tEconPop();
    var rU2=BP.tickMonth(G,true);

    var T=HX.transport.ensure(G);
    T.lines.push({id:'lnBPTest1',pid:'pBP1',kind:'hsr',name:'临港—北港城际铁路',from:'临港',to:'北港',a:u.k,b:'P07',km:140,year:absYear(),status:'built'});
    T.lines.push({id:'lnBPTest2',pid:'pBP2',kind:'expr',name:'外省联络高速',from:'甲市',to:'乙市',a:'P01',b:'P02',km:90,year:absYear(),status:'built'});
    var popPreL=tEconPop(), lPreL=B.ledger.length;
    var rL=BP.tickMonth(G,true), eL=B.ledger[0], popPostL=tEconPop();
    var rL2=BP.tickMonth(G,true);
    return {upSettled:rU.settledN, lAfterUp:lAfterUp, lBefore:lBefore, eUpLabel:eUp&&eUp.label, eUpJobs:eUp&&eUp.jobs, lvNow:f.lv,
      popGainUp:Math.round((popAfterUp-popB)*10000), rU2:rU2, rL:rL, eLSrc:eL&&eL.srcType, eLName:eL&&eL.kindName, lGain:B.ledger.length-lPreL,
      popLGain:Math.round((popPostL-popPreL)*10000), rL2:rL2};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 厂房扩建升二级触发扩建增岗与第二轮迁入，且只记一次",
    !C.err && C.upSettled >= 1 && C.lvNow === 2 && C.eUpLabel.indexOf('扩建增岗') >= 0 && C.eUpJobs > 0 && C.eUpJobs < B.e.directJobs && C.popGainUp > 0 && C.rU2.settledN === 0, C);
  ok("C2 连接本省的新通车线路带来枢纽岗位与迁入，不连本省的线路不产生本片区迁入且同月幂等",
    !C.err && C.rL.settledN === 1 && C.eLSrc === 'transport' && C.lGain === 1 && C.popLGain > 0 && C.rL2.settledN === 0, C);

  /* D. DOM 面板与核对按钮点击幂等 + 截图 */
  await page.eval(`(function(){
    var u=hxFacMyUnit();
    var old=document.getElementById('bpHost'); if(old)old.parentNode.removeChild(old);
    var host=document.createElement('div'); host.id='bpHost';
    host.style.cssText='position:fixed;left:0;top:0;width:100%;max-width:960px;height:100%;z-index:99998;background:#FBF9F4;overflow-y:auto;padding:14px 18px;box-sizing:border-box';
    host.innerHTML='<div class="sec-t">地图 · 建设拉动台账实测</div>'+HX.buildPull.panelHtml(G,u); window.__bpFullPanelOk=facPanelHtml({k:u.k,city:u.city,county:u.county,town:u.town}).indexOf('建设拉动台账 · 岗位与人口迁入')>=0;
    document.body.appendChild(host);
    window.__bpBeforePop=hxFacMyUnit().town?townEconLive(u.k,u.city,u.county,u.town).pop:countyEconLive(u.k,u.city,u.county).pop;
  })()`);
  const D = await page.eval(`(function(){try{
    var host=document.getElementById('bpHost');
    var htmlOk=host.innerHTML.indexOf('建设拉动台账 · 岗位与人口迁入')>=0&&host.innerHTML.indexOf('竣工投产拉动明细')>=0;
    var btns=Array.prototype.slice.call(host.querySelectorAll('button'));
    var b=btns.filter(function(x){return x.textContent.indexOf('立即核对当月竣工与通车账')>=0;})[0];
    if(b)b.click();
    var u=hxFacMyUnit(), popNow=townEconLive(u.k,u.city,u.county,u.town).pop;
    return {htmlOk:htmlOk&&!!window.__bpFullPanelOk, btnFound:!!b, unchanged:Math.abs(popNow-window.__bpBeforePop)<1e-6};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 地图设施面板渲染建设拉动台账与前后差明细，点击核对按钮幂等不重复迁人",
    !D.err && D.htmlOk && D.btnFound && D.unchanged, D);
  await page.shot("_dev/shots/buildpull-desktop.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){
    var u=hxFacMyUnit(), host=document.getElementById('bpHost');
    host.style.maxWidth='100%'; host.style.padding='10px 8px';
    host.innerHTML='<div class="sec-t">建设拉动台账</div>'+HX.buildPull.panelHtml(G,u);
  })()`);
  await new Promise((r) => setTimeout(r, 120));
  await page.shot("_dev/shots/buildpull-390.png");
  const D2 = await page.eval(`(function(){
    var host=document.getElementById('bpHost'), docW=document.documentElement.scrollWidth;
    var okBtns=Array.prototype.slice.call(host.querySelectorAll('button')).filter(function(b){return !b.closest('table');}).every(function(b){return b.getBoundingClientRect().right<=391;});
    return {docW:docW, okBtns:okBtns};
  })()`);
  ok("D2 390 窄屏建设拉动面板无页面横向溢出、按钮在屏内", D2.docW <= 391 && D2.okBtns, D2);

  /* E. 存读档幂等与公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && HX.buildPull && G.buildPull && G.buildPull.ledger.length>=2");
  const E = await page.eval(`(function(){try{
    var B=HX.buildPull.ensure(G), u=hxFacMyUnit();
    var pop0=townEconLive(u.k,u.city,u.county,u.town).pop;
    var r=HX.buildPull.tickMonth(G,true);
    var pop1=townEconLive(u.k,u.city,u.county,u.town).pop;
    var p=(PATCHNOTES||[]).filter(function(x){return x.v==='0.93.38';})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {ledgerN:B.ledger.length, rN:r.settledN, popSame:Math.abs(pop1-pop0)<1e-6,
      ver:GAME_VERSION, pName:p.name, pKind:p.groups&&p.groups[0]&&p.groups[0].kind, bad:bad, errs:window.__bpErrs||[]};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 存读档保留 seen 去重账与拉动流水，读档后重跑绝不重复迁人；0.93.38「兴业」公告合规且无脚本异常",
    !E.err && E.ledgerN >= 2 && E.rN === 0 && E.popSame && E.ver && E.pName === '兴业' && E.pKind === 'new' && E.bad.length === 0 && E.errs.length === 0, E);

  console.log(`SUMMARY buildPull ${pass}/${pass + fail}`);
  return { pass, fail };
}
