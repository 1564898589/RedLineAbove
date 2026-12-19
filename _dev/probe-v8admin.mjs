// V8-3 政务运行探针：批办闭环六节点 · 批示/承办/督办/反馈等次 · 报喜翻车 · 延期 · 逾期 · 本职要务 · 路线/正副职差异 · 自检
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];render();return true;})()");

  // 1) 版本 · 挂载 · 开局登记首件
  const boot = await page.eval(`(function(){
    var nav=[].map.call(document.querySelectorAll('.navbar .nb'),function(b){return (b.querySelector('.nbt')||{}).textContent||'';});
    var panel=document.querySelector('.adm-panel');
    return {ver:GAME_VERSION,hx:!!(window.HX&&HX.admin),issues:(G.admin?G.admin.issues.length:0),
      stage:G.admin&&G.admin.issues[0]?G.admin.issues[0].stage:'',seq:G.admin?G.admin.seq:0,
      navHas:nav.some(function(x){return x.indexOf('政务运行')>=0;}),navN:nav.length,
      badge:(function(){var b=[].filter.call(document.querySelectorAll('.navbar .nb'),function(x){return x.textContent.indexOf('政务运行')>=0;})[0];return b&&b.querySelector('.badge')?b.querySelector('.badge').textContent:'';})(),
      panel:!!panel,tasks:document.querySelectorAll('.adm-panel .adm-task').length,
      panelH:(document.querySelector('.adm-panel h2')||{}).textContent||'',
      miss:(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS.slice():['no']),
      selftest:HX_DEBUG.admin()};
  })()`);
  console.log("BOOT", JSON.stringify(boot));
  const gv = await page.eval("GAME_VERSION");
  chk("BOOT", boot.ver === gv && boot.hx && boot.issues === 1 && boot.stage === "new" && boot.seq === 1 &&
    boot.navHas && boot.panel && boot.tasks === 3 && boot.badge === "1" &&
    boot.panelH.indexOf("本职要务") >= 0 && boot.miss.length === 0 && boot.selftest.ok === true, boot);

  // 2) 政务运行全屏页结构
  const scr = await page.eval(`(function(){
    openScreen('admin');
    var sc=document.querySelector('.screen');
    var it=document.querySelector('.ad-issue[data-ad="1"]');
    return {screen:!!sc,title:(document.querySelector('.st-t')||{}).textContent||'',
      tiles:document.querySelectorAll('.adm-tile').length,
      issue:!!it,steps:it?it.querySelectorAll('.ad-step').length:0,
      done:it?it.querySelectorAll('.ad-step.done').length:0,cur:it?it.querySelectorAll('.ad-step.cur').length:0,
      opts:it?it.querySelectorAll('.ad-opt').length:0,
      optTxt:it?it.querySelector('.ad-opts').textContent:'',
      stage:(it?it.querySelector('.ad-stage').textContent:''),
      topTaskButtons:document.querySelectorAll('.adm-tasks .adm-task').length,
      ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  })()`);
  console.log("SCREEN", JSON.stringify({ screen: scr.screen, title: scr.title, tiles: scr.tiles, steps: scr.steps, done: scr.done, cur: scr.cur, opts: scr.opts, stage: scr.stage, top: scr.topTaskButtons, ovf: scr.ovf }));
  chk("SCREEN", scr.screen && scr.title === "政务运行" && scr.tiles === 4 && scr.issue && scr.steps === 6 &&
    scr.done === 1 && scr.cur === 1 && scr.opts === 3 && scr.stage.indexOf("待请示") >= 0 &&
    scr.optTxt.indexOf("实情直报") >= 0 && scr.optTxt.indexOf("带方案请示") >= 0 && scr.optTxt.indexOf("口头汇报转书面") >= 0 &&
    scr.topTaskButtons === 3 && scr.ovf <= 0, scr);

  // 3) 完整闭环：真报 → 批示 → 亲自盯办 → 实地督查 → 据实反馈（实）
  const chain = await page.eval(`(function(){
    G.energy=80;G.stats.trust=60;G.stats.peers=60;
    var r={};
    r.e0=G.energy;
    r.a1=hxAdmAct(1,'pet',0);
    var it=G.admin.issues[0];
    r.stage1=it.stage;r.kind=it.inst?it.inst.kind:'';r.sup=it.support;r.who=it.inst?it.inst.who:'';
    r.domDone=document.querySelectorAll('.ad-issue[data-ad="1"] .ad-step.done').length;
    r.domStage=(document.querySelector('.ad-issue[data-ad="1"] .ad-stage')||{}).textContent||'';
    r.domMemoInst=!!document.querySelector('.ad-issue[data-ad="1"] .ad-memo.inst');
    r.optsRun=document.querySelector('.ad-issue[data-ad="1"] .ad-opts').textContent;
    r.gate=hxAdmAct(1,'pet',0); // 重复请示应被拒
    r.a2=hxAdmAct(1,'run',0);
    r.stage2=it.stage;r.lead=it.lead;r.dueMinus=it.due-(G.year*12+G.month);
    r.a3=hxAdmAct(1,'sup',0);
    r.stage3=it.stage;r.supD=it.sup;
    r.a4=hxAdmAct(1,'fb',0);
    r.stage4=it.stage;r.grade=it.fb?it.fb.grade:'';r.tally=JSON.parse(JSON.stringify(G.admin.tally));
    r.e1=G.energy;
    r.domClosed=document.querySelectorAll('.ad-issue[data-ad="1"] .ad-step.done').length;
    r.domFb=!!document.querySelector('.ad-issue[data-ad="1"] .ad-memo.fb');
    r.miss=SHAPE_MISS.slice();
    return r;
  })()`);
  const expectedE = 80 - 4 - 8 - 6 - 3;
  chk("CHAIN", chain.a1 === true && chain.stage1 === "inst" && chain.kind === "明确支持" && chain.sup === 1 &&
    chain.domDone === 3 && chain.domStage.indexOf("批示已下") >= 0 && chain.domMemoInst &&
    chain.optsRun.indexOf("亲自盯办") >= 0 && chain.optsRun.indexOf("抽调专班攻坚") >= 0 && chain.gate === false &&
    chain.a2 === true && chain.stage2 === "run" && chain.lead === 2 && chain.dueMinus === 2 &&
    chain.a3 === true && chain.stage3 === "fb" && chain.supD === 2 &&
    chain.a4 === true && chain.stage4 === "closed" && chain.grade === "实" &&
    chain.tally.closed === 1 && chain.tally.real === 1 && chain.e1 === expectedE &&
    chain.domClosed === 6 && chain.domFb && chain.miss.length === 0, chain);

  // 4) 本领要务：办一次、重复被拒
  const task = await page.eval(`(function(){
    G.energy=60;openScreen('admin');
    var tk=curTrackKey();var pack=HX.admin.trackData[tk];var k=pack.tasks[0].k;var cost=pack.tasks[0].cost;
    var am=G.year*12+G.month;var e0=G.energy;
    var r=hxAdmTask(k);var e1=G.energy;var done=!!(G.admin.tasks[String(am)]&&G.admin.tasks[String(am)][k]);
    var r2=hxAdmTask(k);var e2=G.energy;
    var btnTxt=document.querySelector('.adm-tasks .adm-task').textContent;
    return {tk:tk,k:k,cost:cost,r:r,r2:r2,e0:e0,e1:e1,e2:e2,done:done,tasks:G.admin.tally.tasks,btnDone:(document.querySelector('.adm-tasks .adm-task.is-done')||{}).textContent||'',btnTxt:btnTxt.slice(0,30)};
  })()`);
  chk("TASK", task.r === true && task.r2 === false && task.done && task.e1 === task.e0 - task.cost &&
    task.e2 === task.e1 && task.tasks === 1 && task.btnDone.indexOf("本月已办") >= 0, task);

  // 5) 路线 × 正副职差异：切换路线看面板标题与要务键；切换职级看正/副职口径
  const diff = await page.eval(`(function(){
    var out={};
    G.track='fiscal';G.rank=4;G.screen=null;render();
    out.fiscalH=(document.querySelector('.adm-panel h2')||{}).textContent||'';
    out.fiscalTag=(document.querySelector('.adm-panel .tagline')||{}).textContent||'';
    out.fiscalK=[].map.call(document.querySelectorAll('.adm-panel .adm-task'),function(b){return (b.getAttribute('onclick')||'');}).join('|');
    G.track='law';G.rank=3;G.screen=null;render();
    out.lawH=(document.querySelector('.adm-panel h2')||{}).textContent||'';
    out.lawTag=(document.querySelector('.adm-panel .tagline')||{}).textContent||'';
    out.lawK=[].map.call(document.querySelectorAll('.adm-panel .adm-task'),function(b){return (b.getAttribute('onclick')||'');}).join('|');
    out.tracks=Object.keys(HX.admin.trackData).length;
    return out;
  })()`);
  chk("DIFF", diff.fiscalH.indexOf("财经发展线") >= 0 && diff.fiscalH.indexOf("财税盘库") >= 0 &&
    diff.fiscalTag.indexOf("正职") >= 0 && diff.fiscalK.indexOf("fisc_tax") >= 0 &&
    diff.lawH.indexOf("政法安全线") >= 0 && diff.lawH.indexOf("平安会商") >= 0 &&
    diff.lawTag.indexOf("副职") >= 0 && diff.lawK.indexOf("law_check") >= 0 && diff.tracks === 14, diff);

  // 6) 第二局：低力度报喜被戳破（空）→ 检查纪律/审计上升
  await page.eval("(function(){startGame('county',880013,'jianglan');G.queue=[];G.stats.trust=30;G.stats.peers=30;G.energy=80;render();return true;})()");
  await page.waitFor("G && G.admin && G.admin.issues.length===1");
  const brag = await page.eval(`(function(){
    var it=G.admin.issues[0];var r={};
    r.pet=hxAdmAct(1,'pet',2);r.kind=it.inst.kind;r.supp0=it.support; // 口头：同僚不足 → 要求补报，support 0
    r.run=hxAdmAct(1,'run',1);r.lead=it.lead; // 交办：1
    r.supA=hxAdmAct(1,'sup',1);r.sup1=it.sup; // 书面调度：1
    r.eff=(it.lead+it.sup+it.support);
    var d0=G.hidden.discipline,a0=G.hidden.audit,t0=G.stats.trust;
    r.fb=hxAdmAct(1,'fb',1); // 报喜
    r.grade=it.fb.grade;r.n=it.fb.n;r.stage=it.stage;
    r.d0=d0;r.a0=a0;r.d1=G.hidden.discipline;r.a1=G.hidden.audit;r.t0=t0;r.t1=G.stats.trust;
    r.tally=JSON.parse(JSON.stringify(G.admin.tally));
    return r;
  })()`);
  chk("BRAG_FAIL", brag.pet === true && brag.kind === "要求补报" && brag.supp0 === 0 && brag.run === true && brag.lead === 1 &&
    brag.supA === true && brag.sup1 === 1 && brag.eff === 2 && brag.fb === true && brag.grade === "空" &&
    brag.n.indexOf("戳破") >= 0 && brag.stage === "closed" && brag.d1 > brag.d0 && brag.a1 > brag.a0 && brag.t1 < brag.t0 &&
    brag.tally.empty === 1, brag);

  // 7) 第三局：申请延期一次 → 二次被拒 → 再督办 → 据实反馈得「半」
  await page.eval("(function(){startGame('county',770021,'jianglan');G.queue=[];G.stats.trust=50;G.stats.peers=50;G.energy=90;render();return true;})()");
  await page.waitFor("G && G.admin && G.admin.issues.length===1");
  const def = await page.eval(`(function(){
    var it=G.admin.issues[0];var am=G.year*12+G.month;var r={};
    r.pet=hxAdmAct(1,'pet',0);r.kind=it.inst.kind;r.sup=it.support; // 明确支持 1
    r.run=hxAdmAct(1,'run',1);r.due0=it.due-am; // 交办：1，期限 3
    r.supA=hxAdmAct(1,'sup',1);r.sup1=it.sup; // 书面：1
    r.def1=hxAdmAct(1,'fb',2);r.stageAfterDef=it.stage;r.due1=it.due-am;r.deferred=it.deferred; // 延期 → sup
    r.supB=hxAdmAct(1,'sup',1);r.sup2=it.sup;r.stageAfterSup=it.stage; // 再书面：+1 → 2
    r.def2=hxAdmAct(1,'sup',1); // 此时 stage 已 fb，sup 应被拒
    r.defAgain=hxAdmAct(1,'fb',2); // 二次延期应被拒
    r.deferredStill=it.deferred;r.stageStill=it.stage;
    r.fb=hxAdmAct(1,'fb',0);r.grade=it.fb.grade;r.eff=it.fb.effort; // effort=1+2+1=4? → 见下
    r.stage=it.stage;r.tally=JSON.parse(JSON.stringify(G.admin.tally));
    return r;
  })()`);
  // effort = lead 1 + sup 2 + support 1 = 4 → 实；为覆盖「半」，另起一件单独测（见 8）
  chk("DEFER", def.pet === true && def.kind === "明确支持" && def.sup === 1 && def.due0 === 3 &&
    def.supA === true && def.sup1 === 1 && def.def1 === true && def.stageAfterDef === "run" &&
    def.due1 === 4 && def.deferred === true && def.supB === true && def.sup2 === 2 &&
    def.stageAfterSup === "fb" && def.def2 === false && def.defAgain === false && def.deferredStill === true &&
    def.stageStill === "fb" && def.fb === true && def.stage === "closed" && def.eff === 4 && def.grade === "实", def);

  // 8) 逾期：把一件在办件期限拨到上个月，连续两次月初结算 → 首次通报扣分，二次按空销号
  const od = await page.eval(`(function(){
    // 手工登记一件在办件（走公开 act 之前先造出来：直接调用内部生成不可用，改为断言现有册后借 tick）
    // 用上一局已办结的件改回在办会破坏语义，这里另起一局
    startGame('county',660055,'jianglan');G.queue=[];G.energy=80;render();
    var it=G.admin.issues[0];var r={};
    it.stage='run';it.lead=1;it.sup=0;it.support=1;it.due=(G.year*12+G.month)-1; // 已逾期 1 月且未督办
    var t0=G.stats.trust,c0=G.admin.tally.overdue;
    HX.admin.tick(G);
    r.od1=it.overdue;r.stage1=it.stage;r.odTally=G.admin.tally.overdue-c0;r.trust0=t0;r.trust1=G.stats.trust;
    HX.admin.tick(G);
    r.od2=it.overdue;r.stage2=it.stage;r.grade=it.fb?it.fb.grade:'';r.tally=JSON.parse(JSON.stringify(G.admin.tally));
    r.issues=G.admin.issues.length;
    return r;
  })()`);
  chk("OVERDUE", od.od1 === 1 && od.stage1 === "run" && od.odTally === 1 && od.trust1 < od.trust0 &&
    od.od2 === 2 && od.stage2 === "closed" && od.grade === "空" && od.tally.empty === 1 && od.tally.closed === 1 &&
    od.tally.overdue === 1, od);

  // 9) 「半」等次：交办(1)+书面(1)+无支持(0)=2 → 据实反馈得「半」
  const half = await page.eval(`(function(){
    startGame('county',660055,'jianglan');G.queue=[];G.stats.trust=30;G.stats.peers=30;G.energy=90;render();
    var it=G.admin.issues[0];var r={};
    r.pet=hxAdmAct(1,'pet',2);r.sup=it.support; // 0
    r.run=hxAdmAct(1,'run',1);r.lead=it.lead; // 1
    r.supA=hxAdmAct(1,'sup',1); // 1
    r.fb=hxAdmAct(1,'fb',0);r.grade=it.fb.grade;r.eff=it.fb.effort;
    r.tally=JSON.parse(JSON.stringify(G.admin.tally));
    return r;
  })()`);
  chk("HALF", half.pet === true && half.sup === 0 && half.run === true && half.lead === 1 && half.supA === true &&
    half.fb === true && half.eff === 2 && half.grade === "半" && half.tally.half === 1, half);

  // 10) 自检 · 旧档兼容（缺 G.admin 走补字段）
  const mig = await page.eval(`(function(){
    var st1=HX_DEBUG.admin();
    var keep=G.admin;delete G.admin;
    var A=HX.admin.ensure(G);
    var st2=HX_DEBUG.admin();
    var ok=!!(A&&Array.isArray(A.issues)&&A.tally&&typeof A.tally.closed==='number');
    var miss=SHAPE_MISS.slice();
    G.admin=keep;
    return {st1:st1.ok,st2:st2.ok,ok:ok,miss:miss,back:G.admin===keep};
  })()`);
  chk("MIGRATE", mig.st1 === true && mig.st2 === true && mig.ok === true && mig.miss.length === 0 && mig.back === true, mig);

  // 11) 存读档往返：G.admin 原样回来；删掉 admin 模拟旧档再读 → 由补字段表补空册
  const rt = await page.eval(`(function(){
    save();G=null;continueGame();
    var A=G.admin?G.admin:null;
    var r1={has:!!A,issues:A?A.issues.length:-1,half:A?A.tally.half:-1,closed:A?A.tally.closed:-1,
      stage:A&&A.issues[0]?A.issues[0].stage:'',fb:A&&A.issues[0]&&A.issues[0].fb?A.issues[0].fb.grade:'',
      st:HX_DEBUG.admin().ok};
    delete G.admin;save();G=null;continueGame();
    var B=G.admin?G.admin:null;
    var r2={has:!!B,issues:B?B.issues.length:-1,tally:B?B.tally.closed:-1,st:HX_DEBUG.admin().ok,miss:SHAPE_MISS.slice()};
    return {r1:r1,r2:r2};
  })()`);
  chk("ROUNDTRIP", rt.r1.has && rt.r1.issues === 1 && rt.r1.half === 1 && rt.r1.closed === 1 && rt.r1.stage === "closed" &&
    rt.r1.fb === "半" && rt.r1.st === true && rt.r2.has && rt.r2.issues === 0 && rt.r2.tally === 0 && rt.r2.st === true && rt.r2.miss.length === 0, rt);

  console.log("V8ADMIN " + (bad === 0 ? "ALL OK" : ("FAILED " + bad)) + " errors:", page.errors.length, page.errors.slice(0, 5).join(" | "));
  return bad === 0;
}
