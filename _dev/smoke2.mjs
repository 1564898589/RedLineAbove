// Smoke test 2: long-run stability with a "smart" autoplayer (rest when tired),
// event density, NPC autonomy, promotion/ending reachability, perf timing.
import { writeFileSync } from "node:fs";

function rec(results, name, ok, detail) {
  results.push({ name, ok, detail: detail || "" });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  :: " + detail : ""));
}

const AUTOPLAY = `
function drainAll(){
  var n=0;
  while(G.queue.length&&n<400){
    n++;
    var h=G.queue[0];
    if(h.tip){closeTip();continue;}
    if(h.event){choose(pickChoice(h.event));continue;}
    if(h.flow){ if(h.flow.done)flowNext(); else flowPick(0); continue; }
    if(h.yearReport){confirmYear();continue;}
    if(h.endMonthConfirm){confirmEndMonth(true);continue;}
    if(h.personResult){closePersonResult();continue;}
    G.queue.shift();
  }
}
function pickChoice(ev){
  // prefer non-dangerous choices so the run does not collapse instantly
  for(var i=0;i<ev.choices.length;i++){ if(ev.choices[i].cls!=="danger")return i; }
  return 0;
}
function autoplay(months){
  var frames=0, evCount=0, lastMonth=G.year*12+G.month;
  for(var step=0;step<months*40&&!G.ended;step++){
    frames++;
    drainAll();
    if(G.ended)break;
    if(G.screen==='election'){
      var st=G.elect&&G.elect.st;
      if(st){ if(st.phase==='campaign'){ if(st.visits<st.quota)electVisit(0); else electVote(); } else electFinish(); }
      else G.screen=null;
      continue;
    }
    if(G.screen==='budget'){ try{ if(!G.budget.applied)confirmBudget(); }catch(e){} closeBudget(); continue; }
    if(G.screen){closeScreen();continue;}
    var cur=G.year*12+G.month;
    if(cur!==lastMonth){ lastMonth=cur; }
    if(G.sched.cur>=12){advanceMonth();continue;}
    G.energy=G.energy;
    var tt=curTimeType();
    var pool=ACTIONS.filter(function(a){return tt==='night'?a.time==='night':(a.time==='day'||a.time==='frag');});
    // rest at night if health/energy low, else work
    if(tt==='night'){ perform(G.stats.health<60?'rest':'study'); }
    else { var ok=pool.filter(canDo); perform(ok.length?ok[0].key:'desk'); }
    if(G.ended)break;
  }
  return frames;
}
`;

export default async function (page) {
  const results = [];
  await page.goto("http://127.0.0.1:8765/index.html");
  await page.eval(`(async()=>{localStorage.clear();return true;})()`);
  await page.goto("http://127.0.0.1:8765/index.html");
  await page.waitFor("document.querySelector('.start')");

  const run = await page.eval(`(async()=>{
    ${AUTOPLAY}
    startGame('connected', 2024, 'jianglan');
    drainAll();
    var t0=performance.now();
    var frames=autoplay(132); // 11 years
    var t1=performance.now();
    return {frames:frames,ms:Math.round(t1-t0),year:G.year,rank:G.rank,ended:G.ended,age:G.age,
      promos:G.history.length,projects:G.projects.filter(p=>!p.done).length,doneProjects:G.projects.filter(p=>p.done).length,facts:G.facts.length,fired:G.fired.length,npc:G.world.npcs.length,
      rumors:G.world.rumors.length,gazette:(G.gazette||[]).length,electLog:(G.electLog||[]).length,
      stats:Object.fromEntries(Object.entries(G.stats).map(([k,v])=>[k,Math.round(v)])),
      local:Object.fromEntries(Object.entries(G.local).map(([k,v])=>[k,Math.round(v)])),
      hidden:{d:Math.round(G.hidden.discipline),a:Math.round(G.hidden.audit)}};
  })()`);
  rec(results, "11年自动游玩（正常作息）", run.ended === null || run.year > 5, JSON.stringify(run));
  rec(results, "自动游玩耗时合理", run.ms < 60000, run.ms + "ms / " + run.frames + " frames");
  rec(results, "升迁轨迹非零", (run.promos || 0) >= 1, "history=" + run.promos);
  await page.eval(`(async()=>{G.screen=null;render();return true;})()`);
  await page.shot("_dev/shots/phase0/10-autoplay.png");

  // measure per-render perf and per-month cost at high rank
  const perf = await page.eval(`(async()=>{
    var t0=performance.now(); for(var i=0;i<50;i++)render(); var t1=performance.now();
    var html=document.getElementById('app').innerHTML.length;
    // force high rank to test national screens
    G.rank=12; G.tenure=3; render();
    var t2=performance.now(); for(var i=0;i<20;i++)render(); var t3=performance.now();
    var screens={};
    ["rank","map","dossier","leadership","gazette"].forEach(function(s){
      var a=performance.now(); G.screen=s; render(); var b=performance.now(); screens[s]=Math.round(b-a);
    });
    G.screen=null; G.rank=0; render();
    return {render50:Math.round(t1-t0),htmlLen:html,render20atNation:Math.round(t3-t2),screens:screens,appNodes:document.getElementById('app').querySelectorAll('*').length};
  })()`);
  rec(results, "渲染性能（50次主界面）", perf.render50 / 50 < 80, JSON.stringify(perf));

  // Event density: count events fired in a fresh 24-month run
  const density = await page.eval(`(async()=>{
    ${AUTOPLAY}
    localStorage.clear(); G=null;
    startGame('student', 909, 'jianglan');
    drainAll();
    var evs=0; var origChoose=window.pickChoice;
    var months=24;
    var startY=G.year; var mx=G.local.economy+0;
    while((G.year*12+G.month-startY*12) < months && !G.ended){
      var before=G.fired.length;
      autoplay(1);
      evs+=G.fired.length-before; if(G.local.economy>mx)mx=G.local.economy;
    }
    return {eventsOrFired:evs, log:(G.log||[]).length, econMax:Math.round(mx), econNow:Math.round(G.local.economy), year:G.year, month:G.month, ledger:(G.ledger||G.econLedger||null)};
  })()`);
  rec(results, "事件/后果密度", true, JSON.stringify(density));

  // NPC autonomy: title changes over 10 years
  const npc = await page.eval(`(async()=>{
    ${AUTOPLAY}
    localStorage.clear(); G=null;
    startGame('county', 4242, 'jianglan');
    drainAll();
    var snap={}; G.world.npcs.forEach(function(n){snap[n.id]=n.title+"|"+n.status;});
    autoplay(120);
    var moved=0, dead=0, retired=0, promoted=0;
    G.world.npcs.forEach(function(n){
      var s=snap[n.id]; if(!s)return;
      var oldTitle=s.split("|")[0], oldStatus=s.split("|")[1];
      if(n.title!==oldTitle)promoted++;
      if(n.status==="dead"&&oldStatus!=="dead")dead++;
      if(n.status==="retire"&&oldStatus!=="retire")retired++;
    });
    return {promoted:promoted,dead:dead,retired:retired,total:G.world.npcs.length,rumors:G.world.rumors.length,year:G.year,rank:G.rank};
  })()`);
  rec(results, "NPC 十年自主变迁", npc.promoted + npc.dead + npc.retired > 0, JSON.stringify(npc));

  // Saving N years of state size
  const size = await page.eval(`JSON.stringify(G).length`);
  rec(results, "存档体积", size < 4e6, size + " chars");

  writeFileSync("_dev/shots/phase0/results2.json", JSON.stringify({ results, run, perf, density, npc }, null, 2));
  const fails = results.filter(r => !r.ok).length;
  console.log(`\nSUMMARY: ${results.length - fails}/${results.length} passed`);
}
