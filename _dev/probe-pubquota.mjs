// 0.93.37 定额（31.4-6）：公共设施分级配置定额、达标率与缺口压力闭环
// 覆盖：三级定额随人口与行政层级缩放、need 与 qs 严格一致、纯函数无副作用；
// 初始缺口带来月度民生负向压力与信访正压、同月严格防重幂等、intGroups 群体负脉冲（pqKey）；
// 自建落成、原生升格升级、工况磨损/隐患折损、五本账运转经费系数、落格可及性对有效供给的真实驱动；
// 六类过线后压力消除与正向激励、建设优先级排序与 build/upgrade/wait 三种建议动作及一键带入落格；
// 面板与真实 DOM 点击、桌面/390 截图、存读档与 0.93.37 公告。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.__pqErrs=[];window.addEventListener('error',function(e){window.__pqErrs.push(String(e.message||e));});window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.pubQuota && HX.facGrid && HX.budgetMix");
  await page.eval(`(function(){
    while(G.queue&&G.queue.length)G.queue.shift();
    G.energy=100; HX.budgetMix.ensure(G);
    var u=hxFacMyUnit();
    G.hxFac.list=G.hxFac.list.filter(function(f){return !hxFacSame(f.u,u);});
    var row=selfJurisRow(); if(row&&row.ledger){row.ledger.revenue=900000;row.ledger.queueSpend=0;}
    return true;
  })()`);

  /* A. 三级定额口径与纯函数 */
  const A = await page.eval(`(function(){try{
    var PQ=HX.pubQuota, u=hxFacMyUnit();
    PQ.ensure(G); HX.budgetMix.ensure(G);
    var s0=JSON.stringify(G);
    var m=PQ.compute(G,u), mCity=PQ.compute(G,{k:u.k,city:u.city,county:null,town:null});
    var s1=JSON.stringify(G);
    var mono=m.items.every(function(it){
      var baseK=it.key==='care'?m.elderK:(m.popWan*10);
      return it.qs[0]<it.qs[1]&&it.qs[1]<it.qs[2]&&it.need[0]<it.need[1]&&it.need[2]>it.need[1]&&Math.abs(it.need[0]-it.qs[0]*baseK)<0.05;
    });
    var eduT=m.items.filter(function(x){return x.key==='edu';})[0];
    var eduC=mCity.items.filter(function(x){return x.key==='edu';})[0];
    return {lvl:m.lvl, myLvl:hxFacLvl(u), popPersons:m.popPersons, expectPop:Math.round(townEconLive(u.k,u.city,u.county,u.town).pop*10000),
      n:m.items.length, pure:s0===s1, mono:mono, qTown:eduT.qs[0], qCity:eduC.qs[0], pCity:eduC.qs[0]>eduT.qs[0],
      nonMyHtml:PQ.panelHtml(G,{k:u.k,city:u.city,county:u.county,town:(liveTownsOf(u.k,u.city,u.county)[1]||{}).n||u.town}).length>=0};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 六类三级定额严格递增且与人口/老人基数精确对账，计算为纯函数不改 G", !A.err && A.pure && A.mono && A.n === 6, A);
  ok("A2 人口与行政层级口径真实：辖区人口台账一致、市级千人定额高于乡镇级", !A.err && A.lvl === A.myLvl && A.popPersons === A.expectPop && A.pCity, A);

  /* B. 初始底线缺口 → 月度民生/信访压力与同月防重 → intGroups 群体脉冲 */
  const B = await page.eval(`(function(){try{
    var PQ=HX.pubQuota, u=hxFacMyUnit(), S=PQ.ensure(G);
    var m0=PQ.compute(G,u);
    G.local.livelihood=60; G.local.petition=30;
    S.dragYm=0; S.ym=0;
    var r1=PQ.tickMonth(G,true), liv1=G.local.livelihood, pet1=G.local.petition;
    var r2=PQ.tickMonth(G,true), liv2=G.local.livelihood, pet2=G.local.petition;
    var pqImp=HX.intGroups.ensure(G).impulses.filter(function(x){return x.pqKey;});
    var negPq=pqImp.filter(function(x){return x.amt<0;}).length;
    var compOk=HX.intGroups.compute(G).length===6;
    return {m0Liv:m0.mLiv, m0Pet:m0.mPet, m0Def:m0.deficitIdx, pass1:m0.pass1N,
      dLiv:Math.round((liv1-60)*1000)/1000, dPet:Math.round((pet1-30)*1000)/1000,
      r2:r2, sameLiv:liv1===liv2, samePet:pet1===pet2, pqN:pqImp.length, negPq:negPq, compOk:compOk};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 底线配置缺口形成真实月度民生负向压力与信访正压，同月二次结算严格不重复扣",
    !B.err && B.m0Def > 0.1 && B.m0Liv < 0 && B.dLiv < 0 && B.dPet > 0 && B.r2.dragApplied === false && B.sameLiv && B.samePet, B);
  ok("B2 未达标类别写入六群体负脉冲（pqKey 独立命名空间）且群体满意度可正常重算",
    !B.err && B.pqN > 0 && B.negPq > 0 && B.compOk, B);

  /* C. 供给驱动逐项验证：自建落成 → 原生升格 → 工况折损 → 预算拨付 → 落格可及性 */
  const C = await page.eval(`(function(){try{
    var PQ=HX.pubQuota, FG=HX.facGrid, u=hxFacMyUnit(), row=selfJurisRow();
    row.ledger.revenue=900000; row.ledger.queueSpend=0;
    function getIt(k){return PQ.compute(G,u).items.filter(function(x){return x.key===k;})[0];}
    var edu0=getIt('edu'), sup0=edu0.supply, rate0=edu0.rate1;
    var b=FG.buildAt('school',edu0.bestCell);
    if(!b.ok)return {step:'build', err:b.err};
    var f=G.hxFac.list.filter(function(x){return x.id===b.id;})[0];
    f.left=1; hxFacTick(); FG.tickMonth(G,true);
    var edu1=getIt('edu'), added1=edu1.supply-sup0;
    /* 原生升格：facUpgrade -> up.left=1 -> hxFacTick */
    facUpgrade(f.id);
    var hadUp=!!f.up, upLeft0=f.up?f.up.left:0;
    if(f.up){f.up.left=1; hxFacTick();}
    var lvAfter=f.lv, edu2=getIt('edu');
    var ratioUp=added1>0?(edu2.supply-sup0)/added1:0;
    /* 工况与隐患折损 */
    f.cond=20; f.hz={k:'school',title:'测试隐患',mo:3,sev:1,st:'strained',coverMo:0};
    var eduSick=getIt('edu');
    f.cond=97; f.hz=null;
    var eduHeal=getIt('edu');
    /* 预算拨付影响运转保障系数 */
    var Bm=HX.budgetMix.ensure(G), apBak=Bm.applied.edu;
    Bm.applied.edu=12;
    var eduLowB=getIt('edu');
    Bm.applied.edu=34;
    var eduHighB=getIt('edu');
    Bm.applied.edu=apBak;
    /* 落格可及性系数 */
    f.fgPlaced=true; f.fgMul=1.35;
    var eduSiteHi=getIt('edu');
    f.fgMul=0.65;
    var eduSiteLo=getIt('edu');
    return {sup0:sup0, supAfterBuild:edu1.supply, added1:added1, hadUp:hadUp, upLeft0:upLeft0, lvAfter:lvAfter,
      ratioUp:ratioUp, eduSick:eduSick.supply, eduHeal:eduHeal.supply, bfLow:eduLowB.bf, bfHigh:eduHighB.bf,
      lowBSup:eduLowB.supply, highBSup:eduHighB.supply, siteHi:eduSiteHi.supply, siteLo:eduSiteLo.supply,
      fid:f.id, rateUpAfter:eduHeal.rate1};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("C1 落格自建学校原生竣工后有效学位供给增加；原生升格二级使供给按 1.6 倍等级倍率放大",
    !C.err && C.added1 > 100 && C.hadUp && C.lvAfter === 2 && C.ratioUp > 1.5 && C.ratioUp < 1.75, C);
  ok("C2 工况磨损与限负荷隐患直接折损有效学位供给（联动设施运维），恢复后回升",
    !C.err && C.eduSick < C.eduHeal * 0.5, C);
  ok("C3 五本账教育拨付比例改变运转保障系数并传导有效供给；落格位置可及性系数生效",
    !C.err && C.bfLow < 1 && C.bfHigh > 1 && C.lowBSup < C.highBSup && C.siteHi > C.siteLo, C);

  /* D. 优先级三种建议与一键落地（build 带入落格 / upgrade 触发原生升格 / wait 在建足够） */
  const D = await page.eval(`(function(){try{
    var PQ=HX.pubQuota, FG=HX.facGrid, u=hxFacMyUnit(), row=selfJurisRow();
    row.ledger.revenue=900000; row.ledger.queueSpend=0; G.energy=95;
    var m0=PQ.compute(G,u);
    var sorted=m0.priorities.every(function(p,i,arr){return i===0||arr[i-1].prioScore>=p.prioScore-0.0001;});
    /* 找一个还能 build 的类 */
    var bItem=m0.priorities.filter(function(x){return x.action==='build'&&x.bestCell>=0;})[0] || m0.items.filter(function(x){return x.bestCell>=0&&x.grade<3;})[0];
    var rGo=PQ.prioGo('build',bItem.key);
    var uiOk=G.facGridUi.type===bItem.t&&G.facGridUi.cell===bItem.bestCell&&G.facGridUi.reloId==='';
    /* upgrade 建议入口：用已有 done 且 lv<3 的设施测试 */
    var upItem=m0.items.filter(function(x){return x.upFid;})[0];
    var rUp=null, upOk=false;
    if(upItem){
      var fUp=G.hxFac.list.filter(function(f){return f.id===upItem.upFid;})[0];
      if(fUp.up){fUp.up=null;} fUp.lv=1;
      rUp=PQ.prioGo('upgrade',upItem.key);
      upOk=rUp.ok&&!!fUp.up;
      if(fUp.up)fUp.up=null; /* 只验证触发原生升格，清掉临时 up */
    }
    /* wait 建议：找当前未满三级的项，塞 2 处在建同类工程使其在建量能补过一级线 */
    var wCand=m0.items.filter(function(x){return x.grade<3;}).sort(function(a,b){return a.need[0]-b.need[0];})[0];
    var addedIng=[];
    for(var k=0;k<3;k++){
      var freeC=-1, plan=hxCityPlan(u);
      for(var i=0;i<plan.cells.length;i++){
        var c=plan.cells[i]; if(c.z==='水')continue;
        var occ=G.hxFac.list.some(function(o){return hxFacSame(o.u,u)&&o.cell===i;});
        if(!occ){freeC=i;break;}
      }
      if(freeC<0)break;
      var wB=FG.buildAt(wCand.t,freeC);
      if(wB.ok)addedIng.push(wB.id);
    }
    var mAfterIng=PQ.compute(G,u), wNow=mAfterIng.items.filter(function(x){return x.key===wCand.key;})[0];
    /* 清理用于构造 wait 的在建项，避免干扰后续六类全达标测试 */
    G.hxFac.list=G.hxFac.list.filter(function(f){return addedIng.indexOf(f.id)<0;});
    return {sorted:sorted, bKey:bItem.key, rGo:rGo, uiOk:uiOk, hasUpItem:!!upItem, upOk:upOk,
      wAction:wNow.action, wReason:wNow.reason.slice(0,60), m0Pass1:m0.pass1N};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("D1 建设优先级按紧迫分排序，build 建议一键带入落格类型与最优格，upgrade 建议真实触发原生升格",
    !D.err && D.sorted && D.rGo.ok && D.uiOk && D.hasUpItem && D.upOk, D);
  ok("D2 在建量足以补齐缺口时给出「先催工不重复铺摊子」建议（action=wait）",
    !D.err && D.wAction === 'wait' && D.wReason.indexOf('在建') >= 0, D);

  /* E. 六类全部过一级线后月度压力消除，跨月验证不再扣民生，年度基准快照正常 */
  const E = await page.eval(`(function(){try{
    var PQ=HX.pubQuota, u=hxFacMyUnit(), S=PQ.ensure(G);
    /* 用真实容量参数补齐：给每个未满一级类别的现有自建提级或补建到位 */
    var m=PQ.compute(G,u), row=selfJurisRow();
    row.ledger.revenue=2000000; row.ledger.queueSpend=0;
    m.items.forEach(function(it){
      if(it.pct1>=100)return;
      var ownDone=G.hxFac.list.filter(function(f){return f.t===it.t&&f.st==='done'&&hxFacSame(f.u,u);});
      if(ownDone.length){ownDone[0].lv=3; ownDone[0].cond=98; ownDone[0].hz=null; ownDone[0].fgMul=1.2;}
    });
    var mMid=PQ.compute(G,u), guard=0;
    while(mMid.pass1N<6&&guard++<20){
      var lack=mMid.items.filter(function(it){return it.pct1<100;})[0];
      /* 直接按缺口折算追加本级已建成工程（模拟多轮建设后的台账结果） */
      var uCopy=JSON.parse(JSON.stringify(u));
      G.hxFac.seq=(G.hxFac.seq||0)+1;
      G.hxFac.list.push({id:'pqSim'+G.hxFac.seq,t:lack.t,u:uCopy,cost:100,mo:6,left:0,st:'done',y0:absYear(),m0:G.month,doneY:absYear(),lv:2,cond:98,hz:null,fgPlaced:false,fgSettled:true,fgMul:1});
      mMid=PQ.compute(G,u);
    }
    S.ym=0; S.dragYm=0;
    G.month=(G.month%12)+1;
    var liv0=G.local.livelihood=55, pet0=G.local.petition=25;
    var rT=PQ.tickMonth(G,true), mEnd=PQ.compute(G,u);
    var liv1=G.local.livelihood, pet1=G.local.petition;
    var pHtml=PQ.panelHtml(G,u);
    return {pass1:mEnd.pass1N, mLiv:mEnd.mLiv, mPet:mEnd.mPet, dLiv:Math.round((liv1-liv0)*1000)/1000, dPet:Math.round((pet1-pet0)*1000)/1000,
      hasBase:S.baseAvg!==null, inHtml:pHtml.indexOf('较本年初')>=0, grade3Hidden:mEnd.priorities.every(function(p){return p.grade<3;})};
  }catch(e){return {err:String(e),st:String(e&&e.stack||'').slice(0,400)};}})()`);
  ok("E1 六类全部达到一级底线后配置缺口压力归零（跨月民生不再被扣、信访不再被推升），优先级不再推已达三级项，面板显示较本年初变化",
    !E.err && E.pass1 === 6 && E.mLiv >= 0 && E.mPet === 0 && E.dLiv >= 0 && E.dPet <= 0.001 && E.hasBase && E.inHtml && E.grade3Hidden, E);

  /* F. DOM 端到端：覆盖层渲染面板并点击「按建议去落格」或优先级按钮 + 截图 */
  await page.eval(`(function(){
    var u=hxFacMyUnit();
    /* 造一个仍有缺口的参照视图：清空模拟补的 pqSim 工程让面板出现优先级按钮 */
    G.hxFac.list=G.hxFac.list.filter(function(f){return f.id.indexOf('pqSim')!==0;});
    var old=document.getElementById('pqHost'); if(old)old.parentNode.removeChild(old);
    var host=document.createElement('div'); host.id='pqHost';
    host.style.cssText='position:fixed;left:0;top:0;width:100%;max-width:960px;height:100%;z-index:99998;background:#FBF9F4;overflow-y:auto;padding:14px 18px;box-sizing:border-box';
    host.innerHTML='<div class="sec-t">地图 · 公共设施分级配置实测</div>'+HX.pubQuota.panelHtml(G,u);
    document.body.appendChild(host);
  })()`);
  const F1 = await page.eval(`(function(){try{
    var host=document.getElementById('pqHost');
    var b=host.querySelector('button[onclick^="HX.pubQuota.prioGo"]');
    var hasTable=host.querySelectorAll('table.rank-tbl tbody tr').length===12;
    G.facGridUi.type='road'; G.facGridUi.cell=-1;
    var clicked=false, beforeType=G.facGridUi.type, beforeCell=G.facGridUi.cell;
    if(b){b.click(); clicked=true;}
    var changed=(G.facGridUi.type!==beforeType||G.facGridUi.cell!==beforeCell)||(b&&b.getAttribute('onclick').indexOf('upgrade')>=0);
    return {hasTable:hasTable, btnTxt:b?b.textContent:'', clicked:clicked, changed:changed, priorityCards:host.querySelectorAll('button[onclick^="HX.pubQuota.prioGo"]').length};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 分级配置面板完整渲染六类定额明细表，真实点击优先级按钮触发交互",
    !F1.err && F1.hasTable && F1.clicked && F1.changed, F1);
  await page.shot("_dev/shots/pubquota-desktop.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){
    var u=hxFacMyUnit(), host=document.getElementById('pqHost');
    host.style.maxWidth='100%'; host.style.padding='10px 8px';
    host.innerHTML='<div class="sec-t">公共设施分级配置</div>'+HX.pubQuota.panelHtml(G,u);
  })()`);
  await new Promise((r) => setTimeout(r, 120));
  await page.shot("_dev/shots/pubquota-390.png");
  const F2 = await page.eval(`(function(){
    var host=document.getElementById('pqHost'), docW=document.documentElement.scrollWidth;
    var okBtns=Array.prototype.slice.call(host.querySelectorAll('button')).filter(function(b){return !b.closest('table');}).every(function(b){return b.getBoundingClientRect().right<=391;});
    return {docW:docW, okBtns:okBtns};
  })()`);
  ok("F2 390 窄屏分级配置面板页面无横向溢出、操作按钮在屏内", F2.docW <= 391 && F2.okBtns, F2);

  /* G. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && HX.pubQuota && G.pubQuota && HX.budgetMix");
  const G1 = await page.eval(`(function(){try{
    var S=G.pubQuota, m=HX.pubQuota.compute(G,hxFacMyUnit());
    var p=(PATCHNOTES||[]).filter(function(x){return x.v==='0.93.37';})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {ym:S.ym>0, items:m.items.length, ver:GAME_VERSION, pName:p.name, pKind:p.groups&&p.groups[0]&&p.groups[0].kind, bad:bad, errs:window.__pqErrs||[]};
  }catch(e){return {err:String(e)};}})()`);
  ok("G1 存读档保留分级配置月度状态且重算正常，0.93.37「定额」公告合规、无脚本异常",
    !G1.err && G1.ym && G1.items === 6 && /^\d+\.\d+\.\d+$/.test(G1.ver) && G1.pName === '定额' && G1.pKind === 'new' && G1.bad.length === 0 && G1.errs.length === 0, G1);

  console.log(`SUMMARY pubQuota ${pass}/${pass + fail}`);
  return { pass, fail };
}
