// 阶段7：整体验收 —— 整局长跑（分步推进）到终局 + 中途读档 + 双路线结局分化
const BASE = "http://127.0.0.1:8766/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }
function j(o) { return JSON.stringify(o); }

const INIT = (policy) => `(function(){
  window.__realConfirm=window.confirm; window.confirm=function(){return true;};
  localStorage.clear();
  startGame('county',515007,'jianglan');
  G.autoPick=true;   /* 晋升时自动挑分管方向：游戏自带的模拟/测试开关 */
  G.pace=("${policy}"==='auto'?'year':'fine');
  go('#/game');
  var P=window.__P={policy:"${policy}",guard:0,promos:0,lastRank:G.rank,errs:[],reloaded:false,
    sig1:null,sig2:null,t0:Date.now(),yeN:0,yeMs:0};
  var _ye=yearEnd;
  window.yearEnd=yearEnd=function(){var t=Date.now();var r=_ye.apply(this,arguments);
    P.yeN++;P.yeMs+=Date.now()-t;return r;};
  return {ok:true,rank:G.rank,year:G.year};
})()`;

// 一步：推进若干动作（quantum），安全策略按 fx 评分取最稳，冒险策略取最险
const STEP = (limitYear, quantum) => `(function(){
  var P=window.__P;if(!P)return {err:'no init'};
  function fxScore(fx){
    if(!fx)return 0;var s=0;
    for(var k in fx){var v=fx[k];var mid=Array.isArray(v)?(v[0]+v[1])/2:+v;
      if(typeof isNegKey==="function"&&isNegKey(k))mid=-mid;
      if(k==="health")mid*=2;   /* 身体是本钱：和游戏授权的节奏层同一口径，先保命 */
      s+=mid;}
    return s;
  }
  function pickChoice(h){
    var g=choiceGates(h.event),best=-1,bs=null;
    for(var i=0;i<h.event.choices.length;i++){
      if(g[i])continue;
      if(h.event.choices[i].intelOnly&&!h.intel)continue;
      var sc=fxScore(h.event.choices[i].fx);
      if(best<0||(P.policy==='bold'?sc<bs:sc>bs)){best=i;bs=sc;}
    }
    return best<0?0:best;
  }
  function sig(){return {rank:G.rank,year:G.year,month:G.month,age:G.age,
    hist:G.history.length,proj:((G.projects||[]).filter(function(p){return !p.done;})).length,
    annals:(G.annals||[]).length,gz:(G.gazette||[]).length,facts:(G.facts||[]).length,
    npcs:G.world.npcs.length,seq:G.world.seq};}
  function drain(){
    var n=0;
    while(G.queue.length&&n<300){
      n++;var h=G.queue[0];
      try{
        if(h.tip)closeTip();
        else if(h.event)(function(){var h=G.queue[0];if(!h||!h.event)return;var ci=pickChoice(h);
          if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})();
        else if(h.flow){if(h.flow.done)flowNext();
          else{var fc=(h.flow.choices&&h.flow.choices.length)||1;flowPick(P.policy==='bold'?fc-1:0);}}
        else if(h.pickTrack){
          if(!G.pickState)G.queue.shift();
          else if(!G.autoPick){
            var cands=trackCandidates(G.pickState.target).filter(function(x){return x.ok||x.broken;});
            if(cands.length)applyTrackPick((P.policy==='bold'?cands[cands.length-1]:cands[0]).k);
          }
          else G.queue.shift();
        }
        else if(h.yearReport)confirmYear();
        else if(h.endMonthConfirm)confirmEndMonth(true);
        else if(h.personResult)closePersonResult();
        else G.queue.shift();
      }catch(e){P.errs.push('queue:'+e.message);G.queue.shift();}
    }
  }
  function fillBudget(){
    var b=G.budget; if(!b){openBudget();b=G.budget;}
    BUDGET_ITEMS.forEach(function(it){var cur=b.items[it.k]||0;if(cur<2){try{budAdj(it.k,2-cur);}catch(e){}}});
    if(!b.applied)confirmBudget();
    closeBudget();
  }
  var t0=Date.now(),n=0;
  while(n<${quantum}&&G.year<=${limitYear}&&P.guard<40000){
    n++;P.guard++;
    if(G.ended)break;
    try{
      if(G.screen==='election'){if(G.elect&&G.elect.st){if(G.elect.st.phase==='campaign'){if(G.elect.st.result)electFinish();else electVote();}else electFinish();}else{G.screen=null;render();}continue;}
      if(G.screen==='budget'){if(!G.budget)openBudget();fillBudget();continue;}
      /* 会议屏：按真实流程走完（表决 → 下一项 → 散会），不走 closeScreen 跳过 */
      if(G.meetState){
        var ms=G.meetState;
        if(ms.phase==='agenda'){meetingVote(0);continue;}
        meetingNext();continue;
      }
      /* 开会是两段式：先收选单再进会 —— 只 closeScreen 会原地重开选单 */
      if(G.screen==='meetpick'){
        var c0=G.sched&&G.sched.cur;
        closeScreen();
        var mt=(typeof meetingAvailable==="function")?meetingAvailable()[0]:null;
        if(mt)openMeeting(mt);
        if(G.screen!=='meeting'&&G.sched&&G.sched.cur===c0)advanceSlot();
        continue;
      }
      if(G.screen){P.screens=P.screens||{};P.screens[G.screen]=(P.screens[G.screen]||0)+1;closeScreen();continue;}
      if(G.queue.length){
        var qh=G.queue[0];
        drain();
        if(G.queue[0]===qh&&G.queue.length){P.qstuck=P.qstuck||{};var qk=qh?Object.keys(qh).join('+')||'?':'null';
          P.qstuck[qk]=(P.qstuck[qk]||0)+1;}
        if(G.rank!==P.lastRank){P.promos++;P.lastRank=G.rank;}
        continue;
      }
      /* 待编预算：不论几月都要编完 —— 只认一月会让推进层一直让路 */
      if(G.pendingBudget){
        if(!G.budget)G.budget=initBudget();
        if(typeof simBudgetFill==="function")simBudgetFill();else fillBudget();
        confirmBudget();
        if(G.pendingBudget)P.pb=(P.pb||0)+1;
        continue;
      }
      if(P.policy!=='auto')G.energy=100;
      /* 中途读档：第 3 年 6 月存一次，清空内存再续上，前后签名逐项对 */
      if(!P.reloaded&&G.year===3&&G.month===6){
        P.reloaded=true;P.sig1=sig();save();G=null;continueGame();P.sig2=sig();
        P.lastRank=G.rank;continue;
      }
      /* auto：用游戏自带的「授权」节奏层推进（它会自己休息、代答常规事） */
      if(P.policy==='auto'&&typeof paceStep==="function"){
        var sc0=G.sched&&G.sched.cur,y0=G.year,m0=G.month,q0=G.queue.length;
        paceStep();
        if(G.sched&&G.sched.cur===sc0&&G.year===y0&&G.month===m0&&G.queue.length===q0
           &&!G.screen&&!G.meetState&&!G.ended&&!G.pendingBudget){P.noop=(P.noop||0)+1;}
        if(G.rank!==P.lastRank){P.promos++;P.lastRank=G.rank;}
        continue;
      }
      var tt=curTimeType();
      var pool=ACTIONS.filter(function(a){return tt==='night'?a.time==='night':(a.time==='day'||a.time==='frag');});
      var avail=pool.filter(canDo);
      /* 与 paceSlotPick 同一条保命线：夜里精力或身体不够就休息 */
      if(typeof curPart==="function"&&curPart()===2&&(G.energy<40||G.stats.health<45)){
        var rz=avail.filter(function(x){return x.key==='rest';})[0];
        if(rz){perform('rest');if(G.rank!==P.lastRank){P.promos++;P.lastRank=G.rank;}continue;}
      }
      var a=null,bestS=null;
      avail.forEach(function(x){
        var sc=fxScore(x.fx);
        if(a===null||(P.policy==='bold'?sc<bestS:sc>bestS)){a=x;bestS=sc;}
      });
      if(!a)a=avail[0]||pool[0];
      if(!a){P.errs.push('no-action');break;}
      perform(a.key);
      if(G.rank!==P.lastRank){P.promos++;P.lastRank=G.rank;}
    }catch(e){P.errs.push('loop:'+e.message);break;}
  }
  return {year:G.year,month:G.month,rank:G.rank,age:G.age,ended:G.ended,guard:P.guard,
    errs:P.errs.slice(0,3),reloaded:P.reloaded,stepMs:Date.now()-t0,qn:G.queue.length,
    screen:G.screen,pick:!!G.pickState,meet:!!G.meetState,pace:G.pace,
    health:Math.round(G.stats.health),energy:Math.round(G.energy),
    noop:P.noop||0,qstuck:P.qstuck||null,pb:P.pb||0,screens:P.screens||null};})()`;

const FINISH = `(function(){
  var P=window.__P;
  window.confirm=window.__realConfirm;
  var verdict=null;
  try{var vv=endingVerdict();verdict=(vv&&vv.lines?vv.lines:[]).map(function(x){return x.n+'：'+x.t;}).join("\\n");}catch(e){verdict="ERR:"+e.message;}
  var prof=null;
  try{
    var p=buildProfile();
    var ax=hxAxisEnsure().politicalAxis;   /* 标签轴：函数吃的是六轴坐标，不是 19 维画像 */
    var pl=politicalLabelOf(ax,0);
    var idl=factionIdentity(factionStandings(p));
    prof={label:pl,img:(p&&p.image)||null,ident:idl.label,top:(idl.top||{}).n};
  }catch(e){prof={err:e.message};}
  return {wall:Date.now()-P.t0,yeN:P.yeN,yeMs:P.yeMs,guard:P.guard,year:G.year,month:G.month,age:G.age,
    rank:G.rank,ended:G.ended,reason:G.endReason,promos:P.promos,reloaded:P.reloaded,P1:P.sig1,P2:P.sig2,
    sig1:P.sig1,sig2:P.sig2,hist:G.history.length,annals:(G.annals||[]).length,gz:(G.gazette||[]).length,
    facts:(G.facts||[]).length,fired:(G.fired||[]).length,log:(G.log||[]).length,
    npcs:G.world.npcs.length,active:G.world.npcs.filter(function(n){return n.alive&&n.status==='active';}).length,
    debt:Math.round(G.local.debt),finance:Math.round(G.local.finance),
    stats:{trust:Math.round(G.stats.trust),pop:Math.round(G.stats.popularity),peers:Math.round(G.stats.peers)},
    verdictLen:(verdict||"").length,verdict:verdict,prof:prof,errs:P.errs.slice(0,5),
    noop:P.noop||0,qstuck:P.qstuck||null,pb:P.pb||0,screens:P.screens||null};})()`;

async function runCareer(page, policy, limitYear) {
  await page.eval(INIT(policy));
  const marks = [];
  let calls = 0;
  while (calls < 500) {
    calls++;
    const st = await page.eval(STEP(limitYear, 60));
    if (st.err) throw new Error(st.err);
    marks.push({ c: calls, y: st.year, m: st.month, ms: st.stepMs, guard: st.guard,
      scr: st.screen, q: st.qn, pick: st.pick, meet: st.meet, hp: st.health, en: st.energy });
    if (st.ended || st.year >= limitYear || st.guard >= 40000) break;
    if (st.errs && st.errs.some((e) => e.indexOf("loop:") === 0)) break;
  }
  const sum = await page.eval(FINISH);
  sum.calls = calls;
  sum.slowest = marks.slice().sort((a, b) => b.ms - a.ms).slice(0, 3);
  sum.marks = marks.length;
  return sum;
}

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // ---------- 1. 第一局：稳健路线，整局跑到终局 ----------
  const A = await runCareer(page, "auto", 45);
  rec("整局长跑到终局（不中止、无异常）", !!A.ended && A.errs.length === 0,
    j({ ended: A.ended, reason: A.reason, year: A.year, age: A.age, guard: A.guard, wallMs: A.wall, errs: A.errs,
        noop: A.noop, pb: A.pb, qstuck: A.qstuck, screens: A.screens }));
  rec("长跑跨过多年（年度结算≥10 次）", A.yeN >= 10 && A.year >= 10,
    j({ years: A.year, yearEnds: A.yeN, yearEndMs: A.yeMs, steps: A.calls, slowest: A.slowest }));
  rec("履历真实晋升（换过位子）", A.promos >= 1 || A.rank >= 2, j({ promos: A.promos, hist: A.hist, rank: A.rank }));
  rec("中途读档前后逐项一致", A.reloaded === true && j(A.sig1) === j(A.sig2),
    j({ before: A.sig1, after: A.sig2 }));

  // ---------- 2. 第二局：同种子、冒险路线 ----------
  const B = await runCareer(page, "bold", 45);
  rec("第二局同样能走到终局", !!B.ended && B.errs.length === 0,
    j({ ended: B.ended, reason: B.reason, year: B.year, month: B.month, guard: B.guard, rank: B.rank, errs: B.errs,
        noop: B.noop, pb: B.pb, qstuck: B.qstuck, screens: B.screens }));

  // ---------- 3. 路线分化：同种子、不同选择 → 不同结局 ----------
  rec("不同路线结局评价不同", !!A.verdict && !!B.verdict && A.verdict !== B.verdict,
    j({ aEnded: A.ended, bEnded: B.ended, aLen: A.verdictLen, bLen: B.verdictLen,
        aHead: (A.verdict||'').slice(0,160), bHead: (B.verdict||'').slice(0,160),
        aProf: A.prof && A.prof.label && A.prof.label.full, bProf: B.prof && B.prof.label && B.prof.label.full }));
  rec("不同路线画像/结局至少一项分化", j(A.prof) !== j(B.prof) || A.ended !== B.ended,
    j({ a: { p: A.prof && A.prof.label && A.prof.label.full, e: A.ended },
        b: { p: B.prof && B.prof.label && B.prof.label.full, e: B.ended } }));

  // ---------- 4. 世界与账户健康 ----------
  const healthy = [A, B].every(function (R) {
    return R.active > 40 && isFinite(R.debt) && isFinite(R.finance) &&
      R.stats.trust >= 0 && R.stats.trust <= 100 && R.stats.pop <= 100;
  });
  rec("长跑多年世界与账户仍健康", healthy,
    j({ aActive: A.active, bActive: B.active, aDebt: A.debt, bDebt: B.debt, aStats: A.stats, bStats: B.stats }));
  rec("编年史随年份持续落页", A.annals >= Math.min(8, Math.max(1, A.year - 1)) && A.gz > 0,
    j({ annals: A.annals, years: A.year, gz: A.gz, fired: A.fired }));

  // ---------- 5. 终局屏真实渲染（补演散场一幕 → 结局页） ----------
  const endUi = await page.eval(`(function(){
    var err=null;
    try{
      if(typeof G.endPick!=="number"){var sc=finaleScene();if(sc)finaleSceneChoose(0);}
      go('#/ending');
      render();   /* go() 是 setTimeout 渲染；这里同步落到 DOM 再取证 */
    }catch(e){err=e.message;}
    var t='';try{t=document.body.innerText;}catch(e){}
    return {err:err,hash:location.hash,ended:G.ended,htmlLen:(document.body.innerHTML||'').length,
      hasTitle:t.indexOf('终　局')>=0,title:(ENDINGS[G.ended]||{}).t||'',
      hasHist:t.indexOf('任职履历')>=0,htmlHist:(document.body.innerHTML||'').indexOf('任职履历')>=0,
      cards:document.querySelectorAll('.card').length,
      hasVerdict:/档案中的一句话|公开评价/.test(t),
      chiefMisuse:(!/主持/.test(String((ROLES[G.rank]||{}).duty||''))&&t.indexOf('你主政的')>=0),
      pick:(typeof G.endPick==="number"?G.endPick:null),
      tHead:t.slice(0,200)};})()`);
  rec("终局屏真实渲染（且非主官职级不写成“主政”）", endUi.hasTitle === true && endUi.hasHist === true
    && endUi.hasVerdict === true && endUi.chiefMisuse !== true, j(endUi));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter(function (r) { return r.ok; }).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
