// 画像标签区分度探针：同种子两条路线各跑 15 年，读政治轴与最终标签
const BASE = "http://127.0.0.1:8766/index.html";
function j(o) { return JSON.stringify(o); }

const INIT = (policy) => `(function(){
  window.__realConfirm=window.confirm;window.confirm=function(){return true;};
  localStorage.clear();
  startGame('county',515007,'jianglan');
  G.autoPick=true;
  G.pace=("${policy}"==='auto'?'year':'fine');
  go('#/game');
  var P=window.__P={policy:"${policy}",guard:0,lastRank:G.rank,errs:[]};
  return 1;})()`;

const STEP = (limitYear, quantum) => `(function(){
  var P=window.__P;
  function fxScore(fx){
    if(!fx)return 0;var s=0;
    for(var k in fx){var v=fx[k];var mid=Array.isArray(v)?(v[0]+v[1])/2:+v;
      if(typeof isNegKey==="function"&&isNegKey(k))mid=-mid;
      if(k==="health")mid*=2;
      s+=mid;}
    return s;
  }
  function pickChoice(h){
    var g=choiceGates(h.event),best=-1,bs=null;
    for(var i=0;i<h.event.choices.length;i++){
      if(g[i])continue;
      var sc=fxScore(h.event.choices[i].fx);
      if(best<0||(P.policy==='bold'?sc<bs:sc>bs)){best=i;bs=sc;}
    }
    return best<0?0:best;
  }
  function drain(){
    var n=0;
    while(G.queue.length&&n<300){
      n++;var h=G.queue[0];
      try{
        if(h.tip)closeTip();
        else if(h.event)(function(){var hh=G.queue[0];if(!hh||!hh.event)return;var ci=pickChoice(hh);
          if(hh._done){choose(ci);return;}choose(ci);if(G.queue[0]===hh&&hh.event&&hh._done)choose(ci);})();
        else if(h.flow){if(h.flow.done)flowNext();else{var fc=(h.flow.choices&&h.flow.choices.length)||1;flowPick(P.policy==='bold'?fc-1:0);}}
        else if(h.pickTrack){if(!G.pickState)G.queue.shift();else G.queue.shift();}
        else if(h.yearReport)confirmYear();
        else if(h.endMonthConfirm)confirmEndMonth(true);
        else if(h.personResult)closePersonResult();
        else G.queue.shift();
      }catch(e){P.errs.push('queue:'+e.message);G.queue.shift();}
    }
  }
  function budgetFill(){
    if(!G.budget)G.budget=initBudget();
    if(typeof simBudgetFill==="function")simBudgetFill();
    confirmBudget();if(G.screen==='budget')closeBudget();
  }
  var n=0;
  while(n<${quantum}&&G.year<=${limitYear}&&P.guard<40000){
    n++;P.guard++;
    if(G.ended)break;
    try{
      if(G.screen==='election'){if(G.elect&&G.elect.st){if(G.elect.st.phase==='campaign'){if(G.elect.st.result)electFinish();else electVote();}else electFinish();}else{G.screen=null;render();}continue;}
      if(G.screen==='budget'){budgetFill();continue;}
      if(G.meetState){var ms=G.meetState;if(ms.phase==='agenda'){meetingVote(0);continue;}meetingNext();continue;}
      if(G.screen==='meetpick'){var c0=G.sched&&G.sched.cur;closeScreen();var mt=meetingAvailable()[0];if(mt)openMeeting(mt);if(G.screen!=='meeting'&&G.sched&&G.sched.cur===c0)advanceSlot();continue;}
      if(G.screen){closeScreen();continue;}
      if(G.queue.length){drain();continue;}
      if(G.pendingBudget){budgetFill();continue;}
      if(P.policy==='auto'){paceStep();continue;}
      G.energy=100;
      var tt=curTimeType();
      var pool=ACTIONS.filter(function(a){return tt==='night'?a.time==='night':(a.time==='day'||a.time==='frag');});
      var avail=pool.filter(canDo);
      var a=null,bestS=null;
      avail.forEach(function(x){var sc=fxScore(x.fx);
        if(a===null||(P.policy==='bold'?sc<bestS:sc>bestS)){a=x;bestS=sc;}});
      if(!a)a=avail[0]||pool[0];
      if(!a){P.errs.push('no-action');break;}
      perform(a.key);
    }catch(e){P.errs.push('loop:'+e.message);break;}
  }
  return {year:G.year,month:G.month,ended:G.ended,rank:G.rank,errs:P.errs.slice(0,3)};})()`;

const LAB = `(function(){
  var p=buildProfile();
  var A=hxAxisEnsure();
  var lab=politicalLabelOf(A.politicalAxis,0);
  var top=PLY_FACTIONS.map(function(f){var s=0;for(var k in f.w)s+=f.w[k]*(p[k]||50);return {n:f.n,s:+s.toFixed(0)};})
    .sort(function(a,b){return b.s-a.s;});
  var idl=factionIdentity(factionStandings(p));
  return {label:lab.full,ident:idl.label,top:(idl.top||{}).n,second:(idl.second||{}).n,tag:p.politicalStyle,axis:A.politicalAxis,axes:{reform:p.reformIndex,stable:p.stabilityIndex,central:p.centralizationIndex,
    market:p.marketIndex,state:p.stateInterventionIndex,welfare:p.socialWelfareIndex,discipline:p.disciplineIndex,
    proced:p.proceduralIndex,prag:p.pragmatismIndex,ideo:p.ideologyIndex,open:p.opennessIndex,sec:p.securityIndex,
    tech:p.technocracyIndex,mass:p.massLineIndex,fac:p.factionLoyaltyIndex,corr:p.corruptionRisk,legacy:p.historicalLegacy},
    style:p.politicalStyle,factions:top.slice(0,3),
    stats:{trust:Math.round(G.stats.trust),comp:Math.round(G.stats.competence),ach:Math.round(G.stats.achievement),
      integ:Math.round(G.stats.integrity),pop:Math.round(G.stats.popularity)}};})()`;

async function runCareer(page, policy, limitYear) {
  await page.eval(INIT(policy));
  for (let i = 0; i < 400; i++) {
    const st = await page.eval(STEP(limitYear, 60));
    if (st.ended || st.year >= limitYear) break;
  }
  return page.eval(LAB);
}

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const A = await runCareer(page, "auto", 15);
  console.log("AUTO :: " + j(A));
  const B = await runCareer(page, "bold", 45);
  console.log("BOLD :: " + j(B));
  console.log("ERRORS :: " + j(page.errors.slice(0, 3)));
  return true;
}
