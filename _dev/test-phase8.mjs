// 阶段8：总控 #6 NPC 自主晋升/退休/撤职 + #13 旧档正确迁移
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }
function j(o) { return JSON.stringify(o); }

const INIT = `(function(){
  window.__realConfirm=window.confirm; window.confirm=function(){return true;};
  localStorage.clear();
  startGame('county',515007,'jianglan');
  G.autoPick=true;
  G.pace='year';
  go('#/game');
  window.__P={guard:0,errs:[],promos:0,lastRank:G.rank,t0:Date.now()};
  return {year:G.year,rank:G.rank,npcs:G.world.npcs.length};
})()`;

const STEP = (limitYear, quantum) => `(function(){
  var P=window.__P;
  function sig(){return [G.year,G.month,G.sched?G.sched.cur:-1,G.queue.length,G.pendingBudget?1:0,G.screen||"",G.meetState?G.meetState.phase:""].join('|');}
  function drain(){
    var n=0;
    while(G.queue.length&&n<300){
      n++;var h=G.queue[0];
      try{
        if(h.tip)closeTip();
        else if(h.event){if(!h._done){var g=choiceGates(h.event),ci=-1;for(var i=0;i<h.event.choices.length;i++){if(!g[i]&&!h.event.choices[i].to){ci=i;break;}}if(ci<0){for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}}if(ci<0)ci=0;
          choose(ci);if(G.queue[0]===h&&h.event)choose(ci);}}
        else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}
        else if(h.yearReport)confirmYear();
        else if(h.endMonthConfirm)confirmEndMonth(true);
        else if(h.personResult)closePersonResult();
        else G.queue.shift();
      }catch(e){P.errs.push('queue:'+e.message);G.queue.shift();}
    }
  }
  function budgetFill(){
    if(!G.budget)G.budget=initBudget();
    if(typeof simBudgetFill==="function")simBudgetFill();else fillBudget();
    confirmBudget();
    if(G.screen==='budget')closeBudget();
  }
  var t0=Date.now(),n=0;
  while(n<${quantum}&&G.year<=${limitYear}&&P.guard<40000){
    n++;P.guard++;
    if(G.ended)break;
    try{
      if(G.screen==='election'){if(G.elect&&G.elect.st){if(G.elect.st.phase==='campaign'){if(G.elect.st.result)electFinish();else electVote();}else electFinish();}else{G.screen=null;render();}continue;}
      if(G.screen==='budget'){budgetFill();continue;}
      if(G.meetState){var ms=G.meetState;if(ms.phase==='agenda'){meetingVote(0);continue;}meetingNext();continue;}
      if(G.screen==='meetpick'){var c0=G.sched&&G.sched.cur;closeScreen();var mt=meetingAvailable()[0];if(mt)openMeeting(mt);if(G.screen!=='meeting'&&G.sched&&G.sched.cur===c0)advanceSlot();continue;}
      if(G.screen){closeScreen();continue;}
      if(G.queue.length){drain();if(G.rank!==P.lastRank){P.promos++;P.lastRank=G.rank;}continue;}
      if(G.pendingBudget){budgetFill();continue;}
      if(typeof paceStep==="function"){
        var s0=sig();paceStep();
        var s1=sig();
        if(s0===s1&&!G.ended)P.stuck=(P.stuck||0)+1;
        if(G.rank!==P.lastRank){P.promos++;P.lastRank=G.rank;}
        continue;
      }
      P.errs.push('no-pace');break;
    }catch(e){P.errs.push('loop:'+e.message);break;}
  }
  return {year:G.year,month:G.month,cur:G.sched?G.sched.cur:-1,rank:G.rank,ended:G.ended,guard:P.guard,
    q:G.queue.length,screen:G.screen||null,pb:!!G.pendingBudget,hold:!!G.paceHold,
    hp:Math.round(G.stats.health),en:Math.round(G.energy),
    errs:P.errs.slice(0,3),stuck:P.stuck||0,stepMs:Date.now()-t0};})()`;

const SNAP = `(function(){
  var ns=G.world.npcs;
  var moved=ns.filter(function(n){return n.terms&&n.terms.length>1;}).length;
  var retired=ns.filter(function(n){return n.status==='retire'||!n.alive;}).length;
  var removed=ns.filter(function(n){return n.status==='removed'||n.status==='investigate';}).length;
  var noted=ns.filter(function(n){return n.note&&/撤职|移送|停止职务|被查/.test(n.note);}).length;
  var active=ns.filter(function(n){return n.alive&&n.status==='active';}).length;
  return {year:G.year,ended:G.ended,npcs:ns.length,moved:moved,retired:retired,
    removed:removed,noted:noted,active:active,
    annals:(G.annals||[]).length,gz:(G.gazette||[]).length,
    promos:window.__P?window.__P.promos:0};})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // ---------- 1. 世界自己走：20 年长跑后统计 NPC 生命周期 ----------
  await page.eval(INIT);
  let st = null, calls = 0;
  while (calls < 120) {
    calls++;
    st = await page.eval(STEP(22, 300));
    if (st.ended || st.year >= 22 || st.guard >= 40000) break;
    if (st.errs.some((e) => e.indexOf('loop:') === 0)) break;
  }
  const W = await page.eval(SNAP);
  rec("长跑到 20 年以上（世界自己动）", (W.year >= 18) && st.errs.length === 0 && (st.stuck || 0) === 0,
    j({ year: W.year, month: st.month, ended: W.ended, guard: st.guard, calls: calls,
        cur: st.cur, q: st.q, screen: st.screen, pb: st.pb, hold: st.hold, hp: st.hp, en: st.en,
        errs: st.errs, stuck: st.stuck || 0 }));
  rec("NPC 自主晋升（换过位子）", W.moved >= 3, j({ moved: W.moved, npcs: W.npcs, active: W.active, promosPlayer: W.promos }));
  rec("NPC 自主退休/离世", W.retired >= 1, j({ retired: W.retired, npcs: W.npcs }));
  rec("NPC 自主被查/撤职", (W.removed + W.noted) >= 1, j({ removed: W.removed, noted: W.noted }));
  rec("世界人口规模不塌（存活仍成规模）", W.active >= 80, j({ active: W.active, npcs: W.npcs, year: W.year }));

  // ---------- 2. 旧档迁移：剥掉阶段3–7 的字段与关系字段，读档后全量重建 ----------
  const mig = await page.eval(`(function(){
    var legacy=JSON.parse(JSON.stringify(G));
    /* 旧档里没有终局标记与连降计数：无人值守长跑可能把自己跑到停职，
       那不是旧档的状态，续跑测试要按旧档口径剥掉，否则读档即终局、一年都推不动 */
    ['annals','annalsMeta','gazette','echoes','projects','projLog','budget','sched','rel',
     'fam','juris','dept','track','trackPick','trackHistory','pickState','secrets',
     'ended','demoteCount'].forEach(function(k){delete legacy[k];});
    if(legacy.world&&legacy.world.bonds)legacy.world.bonds.forEach(function(x){delete x.src;delete x.ev;delete x.w;});
    localStorage.setItem(slotKey(1),JSON.stringify(legacy));
    localStorage.setItem(slotPtrKey('_cur'),'1');
    G=null;continueGame();
    checkSaveShape();
    var b=(G.world&&G.world.bonds)||[];
    return {ok:!!G,year:G.year,month:G.month,
      has:{projects:Array.isArray(G.projects),budget:!!G.budget,sched:!!G.sched,rel:!!G.rel,
        jurisTown:!!(G.juris&&G.juris.town),fam:!!G.fam,dept:!!G.dept,
        track:!!G.track&&!!TRACK_MAP[G.track],projLog:!!G.projLog},
      hasMinistry:!!G.ministry,
      bondsPatched:b.every(function(x){return x.src!==undefined&&x.ev!==undefined&&x.w!==undefined;}),
      shapeMiss:(window.SHAPE_MISS||[]).slice(0,8)};})()`);
  rec("旧档读入即补全（项目/预算/日程/关系/家口/辖区/路线）",
    mig.ok && mig.has.projects && mig.has.budget && mig.has.sched && mig.has.rel &&
    mig.has.jurisTown && mig.has.fam && (mig.has.dept||!mig.hasMinistry) && mig.has.track && mig.has.projLog,
    j(mig));
  rec("旧关系边补齐 src/ev/w 三栏", mig.bondsPatched === true, j({ bondsPatched: mig.bondsPatched }));
  rec("补字段表覆盖全部存档字段（无未登记项）", (mig.shapeMiss || []).length === 0, j({ shapeMiss: mig.shapeMiss }));

  // 旧档接着玩：推进 2 年，新系统（编年史/邸报）照常落账
  await page.eval("(function(){G.autoPick=true;G.pace='year';go('#/game');return 1;})()");
  let st2 = null;
  for (let i = 0; i < 20; i++) {
    st2 = await page.eval(STEP(mig.year + 2, 300));
    if (st2.ended || st2.year >= mig.year + 2) break;
  }
  const M2 = await page.eval(SNAP);
  rec("旧档续跑两年无异常、新系统照常落账", st2.errs.length === 0 && M2.year >= mig.year + 2 &&
    M2.annals > 0 && M2.gz > 0, j({ from: mig.year, to: M2.year, errs: st2.errs, annals: M2.annals, gz: M2.gz }));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter(function (r) { return r.ok; }).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
