// 0.19.0 时代政策探针：开届纲领 · 主题推导与确定性 · 完整界面 · 生命周期/滞后期 · 省级差异 · 预算入账 · 幂等 · 届中评估 · 换届交接与归档 · 玩家职级 · 自检 · 迁移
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
  await page.eval("(function(){startGame('county',515007,'jianglan');G.queue=[];render();return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");

  // 1) 开届与纲领
  const boot = await page.eval(`(function(){
    var P=G.policy, t=HX.policy.currentTerm(G);
    var act=t.policies.map(function(id){return P.policies[id];}).filter(function(p){return p&&/implementing|adjusting/.test(p.stage);});
    var pols=t.policies.map(function(id){return P.policies[id];});
    var nav=[].map.call(document.querySelectorAll('.navbar .nb'),function(b){return (b.querySelector('.nbt')||{}).textContent||'';});
    return {ver:GAME_VERSION,hx:!!(window.HX&&HX.policy),navHas:nav.some(function(x){return x.indexOf('时代政策')>=0;}),
      terms:P.terms.length,idx:t.idx,title:t.program.title,bg:t.program.background,
      legacy:t.program.legacyRead,
      tasks:t.program.tasks,
      deptPlans:t.program.depts.every(function(d){return d.planTxt&&d.planTxt.length>4;}),
      hasStrat:!!(t.program.strategy&&t.program.strategy.line),goals:t.program.goals.length,depts:t.program.depts.length,
      projects:t.program.projects.length,stageGoals:t.program.stageGoals.length,risks:t.program.risks.length,
      themes:t.themes.length,themeWhy:(t.themes||[]).every(function(x){return x.why&&x.need&&x.benefit&&x.cost&&x.risk&&x.duration&&x.exit;}),
      themeScores:t.themeScores.length,polN:pols.length,actN:act.length,
      recs:pols.map(function(p){return p.records[0]?p.records[0].phase:'';}),
      argued:pols.every(function(p){return p.records.some(function(r){return r.phase==='论证';});}),
      approved:pols.every(function(p){return p.stage==='ended'||p.records.some(function(r){return r.phase==='批准';});}),
      budgets:act.map(function(p){return p.budgetAlloc;}),
      regionalN:act.length?Object.keys(act[0].regional).length:0,
      provN:G.juris.prov.list.filter(function(x){return !x.isNation;}).length,
      leader:t.leader.name+'|'+t.leader.label+'|'+t.leader.traits.length,
      miss:SHAPE_MISS.slice(),st:HX_DEBUG.policy(),
      qs:G.juris.prov.list.filter(function(x){return !x.isNation;}).reduce(function(a,x){return a+((x.ledger&&x.ledger.queueSpend)||0);},0)};
  })()`);
  console.log("BOOT", JSON.stringify(boot));
  /* TD-21-4：版本断言改为「形如 x.y.z」，不再钉死 0.19.0 */
  chk("BOOT", /^0\.\d+\.\d+$/.test(String(boot.ver)) && boot.hx && boot.navHas && boot.terms === 1 && boot.idx === 0 &&
    !!boot.title && boot.bg.indexOf("GDP") >= 0 && boot.hasStrat && boot.goals >= 3 && boot.depts >= 1 &&
    boot.projects >= 2 && boot.stageGoals === 3 && boot.risks >= 2 && boot.themes === 3 && boot.themeWhy &&
    boot.themeScores === 8 && boot.polN >= 3 && boot.actN >= 1 && boot.recs.every(function (x) { return x === "提出"; }) &&
    boot.argued && boot.approved && boot.budgets.every(function (b) { return b > 0; }) &&
    boot.regionalN === boot.provN && boot.regionalN >= 8 && boot.miss.length === 0 &&
    boot.legacy && boot.legacy.lowDims && boot.legacy.lowDims.length === 2 &&
    boot.bg.indexOf("上届移交存量") >= 0 && boot.tasks.some(function (x) { return x.indexOf("交接任务") >= 0; }) &&
    boot.deptPlans &&
    boot.st.ok === true && boot.qs === 0, boot);

  // 2) 确定性：同一种子重新开局，主题/纲领/政策完全一致
  const det = await page.eval(`(function(){
    function sig(){
      var P=G.policy,t=P.terms[0];
      return JSON.stringify({idx:t.idx,title:t.program.title,
        themes:t.themes.map(function(x){return [x.id,x.score,x.why];}),
        scores:t.themeScores.map(function(x){return [x.id,x.score];}),
        pols:t.policies.map(function(id){var p=P.policies[id];return [p.tplId,p.budgetAlloc,p.goals.map(function(g){return [g.k,g.base,g.target];})];}),
        goals:t.program.goals.map(function(g){return [g.k,g.base,g.target];}),
        leader:[t.leader.name,t.leader.label,t.leader.budgetCapShare]});
    }
    var s1=sig();
    startGame('county',515007,'jianglan'); G.queue=[];
    var s2=sig();
    return {same:s1===s2,s1:s1.slice(0,160)};
  })()`);
  console.log("DET", JSON.stringify(det));
  chk("DET", det.same, det);

  // 3) 界面：十块内容、地图、无占位文本、不横向溢出
  const scr = await page.eval(`(function(){
    openScreen('policy');
    var sc=document.querySelector('.screen'), body=document.querySelector('.screen-body');
    var txt=body?body.innerText:'';
    var r={screen:!!sc,title:(document.querySelector('.st-t')||{}).textContent||'',
      cards:document.querySelectorAll('.card').length,
      svg:document.querySelectorAll('.card svg rect').length,
      has:['本届总览','时代主题','施政目标','政策清单','政策详情','区域执行地图','预算执行','风险','中期评估','政策档案'].map(function(k){return txt.indexOf(k)>=0;}),
      hasLife:txt.indexOf('生命周期记录')>=0,hasLock:txt.indexOf('未解锁')>=0,hasFb:txt.indexOf('报送基层执行反馈')>=0,
      bad:/undefined|NaN|\\[object Object\\]/.test(txt),
      ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      miniBtns:document.querySelectorAll('.screen-body .mini-btn').length};
    HX.policy.uiPickRegion('江澜省');
    var t2=document.querySelector('.screen-body').innerText;
    r.sel=t2.indexOf('江澜省 · 各项政策落实情况')>=0;
    return r;
  })()`);
  console.log("SCREEN", JSON.stringify(scr));
  chk("SCREEN", scr.screen && scr.title === "时代政策" && scr.cards >= 10 && scr.svg >= 10 &&
    scr.has.every(Boolean) && scr.hasLife && scr.hasLock && scr.hasFb && !scr.bad && scr.ovf <= 0 && scr.sel, scr);

  // 4) 玩家按职级参与：县区只能反馈；省级方案/本省调整；部委建议与新增；国家级暂停/恢复/终止
  const ops = await page.eval(`(function(){
    var P=G.policy,t=HX.policy.currentTerm(G),r={};
    function active(){return t.policies.map(function(id){return P.policies[id];}).filter(function(p){return p&&/implementing|adjusting/.test(p.stage);});}
    var p=active()[0]; r.pid=p.id;
    var prov=WORLD.province;
    r.a1=HX.policy.act(G,'localPlan',p.id);
    r.a2=HX.policy.act(G,'feedback',p.id);
    r.reg=p.regional[prov];
    r.a2dup=HX.policy.act(G,'feedback',p.id);
    G.rank=8;
    r.a3=HX.policy.act(G,'localPlan',p.id);
    r.a4=HX.policy.act(G,'adjustProv',p.id);
    r.a5=HX.policy.act(G,'proposeAdjust',p.id);
    G.rank=10;
    r.adjBefore={exec:p.lastExec,alloc:p.budgetAlloc,stage:p.stage,targets:p.goals.map(function(g){return g.target;})};
    r.a6=HX.policy.act(G,'proposeAdjust',p.id);
    r.adjAfter={exec:p.lastExec,alloc:p.budgetAlloc,stage:p.stage,targets:p.goals.map(function(g){return g.target;})};
    r.adjRec=p.records.some(function(x){return x.phase==='调整'&&x.text.indexOf('建议')>=0;});
    var used={};t.policies.forEach(function(id){var q=P.policies[id];if(q&&/implementing|adjusting/.test(q.stage))used[q.tplId]=1;});
    var pick=Object.keys(HX.policy.TPL).filter(function(k){return !used[k];})[0];
    r.newId=pick; var n0=t.policies.length;
    r.a7=HX.policy.act(G,'proposeNew',pick);
    r.newN=t.policies.length-n0;
    var np=t.policies.filter(function(id){return P.policies[id].via==='player';}).map(function(id){var q=P.policies[id];return {stage:q.stage,recs:q.records.map(function(x){return x.phase;}),alloc:q.budgetAlloc};})[0];
    r.newP=np;
    G.rank=13;
    r.a8=HX.policy.act(G,'pause',p.id);
    r.st8=p.stage;
    r.a9=HX.policy.act(G,'resume',p.id);
    r.st9=p.stage;
    var p2=active().filter(function(q){return q.id!==p.id;})[0];
    if(p2){r.tid=p2.id; r.a10=HX.policy.act(G,'terminate',p2.id); r.st10=p2.stage; r.out10=p2.outcome;}
    r.ops=P.ops.length;r.okN=P.ops.filter(function(x){return x.ok;}).length;
    r.fbRec=p.records.some(function(x){return x.phase==='反馈';});
    return r;
  })()`);
  console.log("OPS", JSON.stringify(ops));
  chk("OPS", ops.a1 && !ops.a1.ok && ops.a1.msg.indexOf("权限不足") >= 0 &&
    ops.a2 && ops.a2.ok && ops.reg && ops.reg.lastFbYear === 1 && ops.reg.execBonus >= 0.04 && ops.reg.feedback === 1 &&
    ops.a2dup && !ops.a2dup.ok && ops.a2dup.msg.indexOf("今年已") >= 0 &&
    ops.a3 && ops.a3.ok && ops.a4 && ops.a4.ok && ops.a5 && !ops.a5.ok &&
    ops.a6 && ops.a6.ok && ops.adjAfter.stage === "adjusting" && ops.adjAfter.alloc < ops.adjBefore.alloc &&
    ops.adjAfter.targets.join() !== ops.adjBefore.targets.join() && ops.adjRec &&
    ops.a7 && ops.a7.msg.indexOf("权限不足") < 0 && ops.newN === 1 && ops.newP &&
    ops.newP.recs.indexOf("提出") >= 0 && ops.newP.recs.indexOf("论证") >= 0 &&
    ops.a8 && ops.a8.ok && ops.st8 === "paused" && ops.a9 && ops.a9.ok && ops.st9 === "implementing" &&
    (!ops.tid || (ops.a10 && ops.a10.ok && ops.st10 === "ended" && ops.out10)) &&
    ops.ops >= 8 && ops.okN >= 6 && ops.fbRec, ops);

  // 5) 第一年结算：真实支出入账、省级状态与原因、滞后期、幂等
  const y1 = await page.eval(`(function(){
    var P=G.policy,t=HX.policy.currentTerm(G);
    G.queue=[]; G.year++; G.month=1; yearEnd();
    /* TD-21-4：年结后队列首项不再固定是年报（0.20.x 起会先压入别的条目），汇总全部带 reports 的队头 */
    var rep=G.queue.filter(function(x){return x&&x.reports;}).map(function(x){return x.reports.join(' ');}).join(' '); G.queue=[];
    var pols=t.policies.map(function(id){return P.policies[id];});
    var act=pols.filter(function(p){return p&&/implementing|adjusting/.test(p.stage);});
    var sumSpend=act.reduce(function(a,p){return a+(p.yearSpend||0);},0);
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var sumQueue=rows.reduce(function(a,x){return a+((x.ledger&&x.ledger.queueSpend)||0);},0);
    var allStatus={},badReason=[],varied=0;
    var reasons={};
    pols.forEach(function(p){
      if(!p.regional)return;
      var ur={};
      Object.keys(p.regional).forEach(function(pn){
        var r=p.regional[pn];
        allStatus[r.status]=(allStatus[r.status]||0)+1;
        if(pn!=='__'){ur[r.reason]=1;reasons[r.reason]=1;}
        if(r.status&&r.status!=='pending'&&(!r.reason||!/[0-9]/.test(r.reason)))badReason.push(p.name+'/'+pn);
      });
      if(Object.keys(ur).length>1)varied++;
    });
    var rowsDiff=false;
    var p0=act[0];
    if(p0&&p0.regional){var st={};Object.keys(p0.regional).forEach(function(pn){st[p0.regional[pn].status]=1;});rowsDiff=Object.keys(st).length;}
    var lagOK=true,lagBad=[],effNow=0,premature=[];
    pols.forEach(function(p){
      if(p.effectFromYear){effNow++;if(p.effectFromYear-p.createdYear!==p.lag+1)lagBad.push(p.name);}
      if(p.age<=p.lag&&p.effectFromYear)premature.push(p.name);
    });
    var sig=function(){
      var s=act.map(function(p){return p.id+':'+p.spent+':'+p.age;}).join('|');
      return {s:s,qs:sumQueue,ly:P.lastYear,yl:act.map(function(p){return p.yearLog.length;}).join(',')};
    };
    var before=sig();
    HX.policy.tick(G,[]);
    var after=sig();
    HX.policy.tick(G,[]);
    var after2=sig();
    var r={year:G.year,actN:act.length,sumSpend:sumSpend,sumQueue:sumQueue,
      sumsMatch:Math.abs(sumSpend-sumQueue)<1,statuses:allStatus,varied:varied,reasonsN:Object.keys(reasons).length,
      badReason:badReason.slice(0,3),rowsDiff:rowsDiff,
      ages:act.map(function(p){return p.age;}).join(','),
      execs:act.map(function(p){return p.lastExec;}).join(','),
      effNow:effNow,lagBad:lagBad,premature:premature,
      idem:JSON.stringify(before)===JSON.stringify(after)&&JSON.stringify(after)===JSON.stringify(after2),
      repHas:rep.indexOf('时代政策')>=0,rep:rep.slice(0,220),
      hist:P.history.length,lastYear:P.lastYear,
      transmitOK:act.every(function(p){return p.lastTransmit&&p.lastTransmit.budget>0&&p.lastTransmit.projects>=1&&typeof p.lastTransmit.pop==='number'&&p.lastTransmit.goalChg&&p.lastTransmit.service&&p.lastTransmit.goalChg.name;}),
      recImplemented:act.every(function(p){return p.records.some(function(x){return x.phase==='实施'&&x.y===G.startYear+G.year-1;});})};
    return r;
  })()`);
  console.log("Y1", JSON.stringify(y1));
  chk("Y1", y1.year === 2 && y1.actN >= 1 && y1.sumSpend > 0 && y1.sumsMatch &&
    Object.keys(y1.statuses).every(function (k) { return ["complete", "partial", "delayed", "adjusted", "paused", "pending"].indexOf(k) >= 0; }) &&
    y1.badReason.length === 0 && y1.varied >= 1 && y1.reasonsN >= 3 &&
    y1.ages === y1.ages.split(",").map(function () { return "1"; }).join(",") &&
    y1.lagBad.length === 0 && y1.premature.length === 0 && y1.effNow >= 0 &&
    y1.idem && y1.repHas && y1.hist === 1 && y1.lastYear === 2 && y1.transmitOK && y1.recImplemented, y1);

  // 6) 推到第 6 年：第 4 年届中评估、第 6 年任期总结+新届+跨届接续
  const long = await page.eval(`(function(){
    var P=G.policy, reps={}, rounds=[];
    for(var i=0;i<4;i++){
      G.queue=[]; G.year++; G.month=1; yearEnd();
      var q=G.queue.filter(function(x){return x&&x.reports;})[0];
      var rp=q?q.reports.join(' '):'';
      reps[G.year]=rp; G.queue=[];
    }
    var t0=P.terms[0],t1=P.terms[1];
    var carried=[];
    if(t0&&t0.policies){t0.policies.forEach(function(id){var p=P.policies[id];if(p&&p.inherit){carried.push({name:p.name,id:p.id,dec:p.inherit.decision,from:p.inherit.fromTerm,to:p.inherit.toTerm,stage:p.stage,outcome:p.outcome||'',hasRec:p.records.some(function(x){return x.phase==='交接';}),result:!!p.result,inTerm1:t1&&t1.policies.indexOf(p.id)>=0});}});}
    var effBad=[];P.order.forEach(function(id){var p=P.policies[id];if(p&&p.effectFromYear&&p.effectFromYear-p.createdYear!==p.lag+1)effBad.push(p.name);});
    return {year:G.year,terms:P.terms.length,
      t0:{idx:t0.idx,summary:!!t0.summary,verdict:t0.summary?t0.summary.verdict:'',ach:(t0.summary?t0.summary.achievements.length:0),
        short:(t0.summary?t0.summary.shortfalls.length:0),legacy:(t0.summary?t0.summary.legacy.length:0),impact:t0.summary?t0.summary.impact.slice(0,40):'',
        gdpChg:t0.summary?t0.summary.gdpChg:0,polRes:t0.summary?t0.summary.policies.length:0,polN:t0.policies.length,
        mr:t0.midReview?{v:t0.midReview.verdict,goal:t0.midReview.goalAvg,bud:t0.midReview.budgetExec,iss:t0.midReview.issues.length,adj:t0.midReview.adjustments.length,rows:t0.midReview.policyRows.length}:null},
      t1:t1?{idx:t1.idx,polN:t1.policies.length,inh:t1.inherit.length,entry:t1.entryYear,title:t1.program.title,deps:t1.program.depts.length,
        newPols:t1.policies.map(function(id){var p=P.policies[id];return {name:p.name,y:p.createdYear,via:p.via,stage:p.stage};}),
        themes:t1.themes.length}:null,
      carried:carried,effBad:effBad,
      r4:reps[4]||'',r5:reps[5]||'',r6:reps[6]||'',
      hist:P.history.length,debt:Math.round(P.history[P.history.length-1].debt),
      logN:P.log.length,annals:(G.annals||[]).filter(function(a){return a.k==='政事';}).length,
      st:HX_DEBUG.policy()};
  })()`);
  console.log("LONG", JSON.stringify(long));
  const kept = long.carried.filter(function (c) { return c.dec === "continue" || c.dec === "adjust"; });
  chk("LONG", long.year === 6 && long.terms === 2 && long.t0.summary && long.t0.verdict &&
    long.t0.ach + long.t0.short > 0 && long.t0.impact.length > 0 && long.t0.polRes === long.t0.polN &&
    long.t0.mr && long.t0.mr.v && long.t0.mr.rows >= 1 &&
    long.t1 && long.t1.idx === 1 && long.t1.polN >= 1 && long.t1.inh >= 1 && long.t1.deps >= 1 && long.t1.themes === 3 &&
    long.t1.newPols.every(function (p) { return (p.via === "program" || p.via === "player") && (p.y === 6 || p.y < 6); }) &&
    long.t1.newPols.some(function (p) { return p.y === 6; }) &&
    long.carried.length >= 1 && long.carried.every(function (c) { return c.from === 0 && c.to === 1 && c.hasRec && c.result; }) &&
    kept.every(function (c) { return /implementing|adjusting/.test(c.stage) && c.inTerm1; }) &&
    long.carried.filter(function (c) { return c.dec === "terminate"; }).every(function (c) { return c.stage === "ended" && c.outcome === "交接终止"; }) &&
    long.carried.filter(function (c) { return c.dec === "pause"; }).every(function (c) { return c.stage === "paused"; }) &&
    long.r4.indexOf("届中评估") >= 0 && long.r6.indexOf("任期总结") >= 0 && long.r6.indexOf("施政纲领") >= 0 &&
    long.effBad.length === 0 && long.hist >= 5 && long.debt > 0 && long.logN >= 4 && long.annals >= 2 && long.st.ok === true, long);

  // 7) 归档界面：切到第 1 届看任期总结、切回本届；无占位文本
  const arch = await page.eval(`(function(){
    openScreen('policy');
    HX.policy.uiPickTerm(0);
    var body=document.querySelector('.screen-body'), txt=body.innerText;
    var r={hasSum:txt.indexOf('任期总结（政策档案）')>=0,hasImpact:txt.indexOf('长期影响')>=0,
      hasInherit:txt.indexOf('进入第 2 届')>=0||txt.indexOf('接续')>=0,
      hasArchNote:txt.indexOf('该届已归档')>=0||txt.indexOf('已归档')>=0,
      bad:/undefined|NaN|\\[object Object\\]/.test(txt),
      ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,txt:txt.slice(0,0)};
    HX.policy.uiPickTerm(1);
    var txt2=document.querySelector('.screen-body').innerText;
    r.backCur=txt2.indexOf('当前任期')>=0;
    r.bad2=/undefined|NaN|\\[object Object\\]/.test(txt2);
    return r;
  })()`);
  console.log("ARCH", JSON.stringify(arch));
  chk("ARCH", arch.hasSum && arch.hasImpact && arch.hasInherit && arch.hasArchNote && !arch.bad && arch.ovf <= 0 && arch.backCur && !arch.bad2, arch);

  // 8) 场景：换届后新届第一年（第 7 年）新政策与接续政策都能执行并记账
  const y7 = await page.eval(`(function(){
    G.queue=[]; G.year++; G.month=1; yearEnd();
    /* TD-21-4：年结后队列首项不再固定是年报（0.20.x 起会先压入别的条目），汇总全部带 reports 的队头 */
    var rep=G.queue.filter(function(x){return x&&x.reports;}).map(function(x){return x.reports.join(' ');}).join(' '); G.queue=[];
    var P=G.policy,t=P.terms[1];
    var pols=t.policies.map(function(id){return P.policies[id];});
    var act=pols.filter(function(p){return p&&/implementing|adjusting/.test(p.stage);});
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var qs=rows.reduce(function(a,x){return a+((x.ledger&&x.ledger.queueSpend)||0);},0);
    var sp=act.reduce(function(a,p){return a+(p.yearSpend||0);},0);
    return {repHas:rep.indexOf('时代政策')>=0,actN:act.length,sp:sp,qs:qs,
      ok:Math.abs(sp-qs)<1&&sp>0,
      ages:act.map(function(p){return p.age+(p.createdYear===6?':new':':carry');}).join(','),
      st:HX_DEBUG.policy()};
  })()`);
  console.log("Y7", JSON.stringify(y7));
  chk("Y7", y7.repHas && y7.actN >= 1 && y7.sp > 0 && y7.ok && y7.st.ok === true, y7);

  // 9) 旧档迁移（SAVE_DEFAULTS 全删重跑，含 G.policy 登记检查）
  const mig = await page.eval(`(function(){ try{ var m=HX_DEBUG.migration(); return {ok:!!m.ok,badType:m.badType||[],miss:m.miss||[],gained:m.gainedByLoad,year:m.yearAfter}; }catch(e){ return {err:''+e}; } })()`);
  console.log("MIG", JSON.stringify(mig));
  chk("MIG", mig.ok === true && (mig.badType || []).length === 0 && (mig.miss || []).length === 0, mig);

  // 10) 跨届交接四分支：继续 / 调整 / 暂停 / 终止（在真实换届钩子上用受控目标进度触发）
  const inh = await page.eval(`(function(){
    function ev(p,prog){return {verdict:prog>=0.95?'达成':(prog>=0.5?'部分达成':'未达成'),progressAvg:prog,goals:[],achieved:0,total:(p.goals||[]).length};}
    function mk(p,prog,overlap,bogus){
      p.lastEval=ev(p,prog);
      p.themeId=bogus?'__none__':(p.themeId||'reform');
      p.related=overlap?Object.keys(HX.policy.TPL):[];
      p.stage='implementing';
    }
    startGame('county',515007,'jianglan');G.queue=[];
    var P=G.policy, t0=P.terms[0];
    var ps=t0.policies.map(function(id){return P.policies[id];});
    // 财力正常：p0 调整、p1 继续、p2 终止
    mk(ps[0],0.30,false,true);
    mk(ps[1],0.75,true,false);
    mk(ps[2],0.10,false,true);
    ps[3].stage='ended'; ps[3].outcome='目标达成，如期收官';
    ps[4].stage='ended'; ps[4].outcome='目标达成，如期收官';
    G.year=6; G.queue=[];
    HX.policy.termHook(G,[]);
    var t1=P.terms[1];
    var r1={t1:!!t1,stage0:ps[0].stage,dec0:ps[0].inherit&&ps[0].inherit.decision,
      stage1:ps[1].stage,dec1:ps[1].inherit&&ps[1].inherit.decision,in1:t1&&t1.policies.indexOf(ps[1].id)>=0,
      stage2:ps[2].stage,dec2:ps[2].inherit&&ps[2].inherit.decision,out2:ps[2].outcome,
      inhN:t1&&t1.inherit.length};
    // 财力紧张：新开一局，把各省债务率抬到 0.8，再触发换届
    startGame('county',515007,'jianglan');G.queue=[];
    P=G.policy; t0=P.terms[0];
    ps=t0.policies.map(function(id){return P.policies[id];});
    G.juris.prov.list.forEach(function(r){ if(r&&!r.isNation&&r.ledger){ r.ledger.debt=(r.gdp||1)*10000*0.8; }});
    mk(ps[0],0.50,false,true);   // 无重叠、进度尚可、财力紧 → 暂停
    mk(ps[1],0.15,false,true);   // 无重叠、进度过低 → 终止
    mk(ps[2],0.30,true,false);   // 有重叠、财力紧 → 调整
    mk(ps[3],0.60,true,false);   // 有重叠、财力紧 → 调整
    ps[4].stage='ended'; ps[4].outcome='目标达成，如期收官';
    G.year=6; G.queue=[];
    HX.policy.termHook(G,[]);
    t1=P.terms[1];
    var r2={t1:!!t1,stage0:ps[0].stage,dec0:ps[0].inherit&&ps[0].inherit.decision,
      stage1:ps[1].stage,dec1:ps[1].inherit&&ps[1].inherit.decision,
      stage2:ps[2].stage,dec2:ps[2].inherit&&ps[2].inherit.decision,
      stage3:ps[3].stage,dec3:ps[3].inherit&&ps[3].inherit.decision,
      debt:Math.round(HX.policy.snapshot(G).debtRatio*100)/100};
    return {r1:r1,r2:r2};
  })()`);
  console.log("INHERIT", JSON.stringify(inh));
  chk("INHERIT", inh.r1.t1 && inh.r1.stage0 === "adjusting" && inh.r1.dec0 === "adjust" &&
    inh.r1.stage1 === "implementing" && inh.r1.dec1 === "continue" && inh.r1.in1 &&
    inh.r1.stage2 === "ended" && inh.r1.dec2 === "terminate" && inh.r1.out2 === "交接终止" && inh.r1.inhN === 3 &&
    inh.r2.t1 && inh.r2.stage0 === "paused" && inh.r2.dec0 === "pause" &&
    inh.r2.stage1 === "ended" && inh.r2.dec1 === "terminate" &&
    inh.r2.stage2 === "adjusting" && inh.r2.dec2 === "adjust" &&
    inh.r2.stage3 === "adjusting" && inh.r2.dec3 === "adjust" && inh.r2.debt > 0.5, inh);

  console.log(bad === 0 ? "ALL OK" : ("FAILED " + bad));
  if (bad > 0) throw new Error("probe failed: " + bad);
}
