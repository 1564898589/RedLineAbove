// Smoke test 2: long-run stability with a "smart" autoplayer (rest when tired),
// event density, NPC autonomy, promotion/ending reachability, perf timing.
import { writeFileSync } from "node:fs";
import { AUTOPLAY_PICKER } from "./lib/autoplayer.mjs";

function rec(results, name, ok, detail) {
  results.push({ name, ok, detail: detail || "" });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  :: " + detail : ""));
}

const AUTOPLAY = `
${AUTOPLAY_PICKER}
function drainAll(){
  var n=0;
  while(G.queue.length&&n<400){
    n++;
    var h=G.queue[0];
    if(h.tip){closeTip();continue;}
    if(h.event){choose(hxPick(h,'plain'));hxStuckGuard(h);continue;}
    if(h.flow){ if(h.flow.done)flowNext(); else flowPick(0); continue; }
    if(h.yearReport){confirmYear();continue;}
    if(h.endMonthConfirm){confirmEndMonth(true);continue;}
    if(h.personResult){closePersonResult();continue;}
    G.queue.shift();
  }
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

const BASE = process.env.HX_BASE || "http://127.0.0.1:8765/index.html";
export default async function (page) {
  const results = [];
  await page.goto(BASE);
  await page.eval(`(async()=>{localStorage.clear();return true;})()`);
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* 11 年拆成 12 段、每段 11 个月：单次超长同步求值在无头 Chrome 里会久到被外部超时杀掉，
     分段后语义不变（同一局、同一自动机），还能看出卡在哪一年。 */
  await page.eval(`(async()=>{
    ${AUTOPLAY}
    window.__hxStuck=0;window.__hxStuckIds=[];
    startGame('connected', 2024, 'jianglan');
    drainAll();
    window.__apPerf={frames:0,ms:0};
    window.__apChunk=function(n){
      var t0=performance.now();
      var f=autoplay(n);
      var t1=performance.now();
      window.__apPerf.frames+=f; window.__apPerf.ms+=Math.round(t1-t0);
      return {f:f,y:G.year,m:G.month,ended:!!G.ended};
    };
    return true;
  })()`);
  for (let ci = 0; ci < 12; ci++) {
    const r = await page.eval("window.__apChunk(11)");
    if (r.ended) break;
  }
  const run = await page.eval(`(async()=>{
    var frames=window.__apPerf.frames, ms=window.__apPerf.ms;
    return {frames:frames,ms:ms,year:G.year,month:G.month,rank:G.rank,ended:!!G.ended,endReason:G.endReason||null,age:G.age,
      stuck:window.__hxStuck,stuckIds:(window.__hxStuckIds||[]).slice(0,6),
      promos:G.history.length,projects:G.projects.filter(p=>!p.done).length,doneProjects:G.projects.filter(p=>p.done).length,facts:G.facts.length,fired:G.fired.length,npc:G.world.npcs.length,
      rumors:G.world.rumors.length,gazette:(G.gazette||[]).length,electLog:(G.electLog||[]).length,
      stats:Object.fromEntries(Object.entries(G.stats).map(([k,v])=>[k,Math.round(v)])),
      local:Object.fromEntries(Object.entries(G.local).map(([k,v])=>[k,Math.round(v)])),
      hidden:{d:Math.round(G.hidden.discipline),a:Math.round(G.hidden.audit)}};
  })()`);
  /* 年数必须真的往前走：这一项以前写成 `ended===null || year>5`，
     于是"月份根本没推进、卡在同一张事件上"的局也算过——队头死锁就是这么被盖住的。 */
  rec(results, "11年自动游玩（正常作息）", run.year > 5,
    "year=" + run.year + " rank=" + run.rank + " ended=" + run.ended + (run.endReason ? "(" + run.endReason + ")" : ""));
  rec(results, "自动局没有解不开的卡", (run.stuck || 0) === 0, "stuck=" + run.stuck + " " + JSON.stringify(run.stuckIds));
  rec(results, "自动游玩耗时合理", run.ms < 60000, run.ms + "ms / " + run.frames + " frames");
  rec(results, "升迁轨迹非零", (run.promos || 0) >= 1, "history=" + run.promos);
  await page.eval(`(async()=>{G.screen=null;render();return true;})()`);
  await page.shot("_dev/shots/phase0/10-autoplay.png");

  /* 性能必须在活局上量：11年长跑打到终局后 G.ended 为真，render() 走的是终局屏
     （约 2k 字符、53 个节点），拿它量渲染等于什么都没量。这里重新开一局活档。 */
  const perf = await page.eval(`(async()=>{
    ${AUTOPLAY}
    localStorage.clear(); G=null;
    startGame('county', 4242, 'jianglan');
    drainAll();
    G.screen=null; render();
    var live=!(G.ended);
    var t0=performance.now(); for(var i=0;i<50;i++)render(); var t1=performance.now();
    var html=document.getElementById('app').innerHTML.length;
    var nodes=document.getElementById('app').querySelectorAll('*').length;
    // force high rank to test national screens
    G.rank=12; G.tenure=3; render();
    var t2=performance.now(); for(var i=0;i<20;i++)render(); var t3=performance.now();
    var nationHtml=document.getElementById('app').innerHTML.length;
    var screens={};
    ["rank","map","dossier","leadership","gazette"].forEach(function(s){
      var a=performance.now(); G.screen=s; render(); var b=performance.now(); screens[s]=Math.round(b-a);
    });
    G.screen=null; G.rank=0; render();
    return {live:live,render50:Math.round(t1-t0),htmlLen:html,appNodes:nodes,
      render20atNation:Math.round(t3-t2),nationHtml:nationHtml,screens:screens};
  })()`);
  rec(results, "渲染性能（活局 50 次主界面）", perf.live && perf.htmlLen > 20000 && perf.render50 / 50 < 80,
    JSON.stringify(perf));

  // Event density: count events fired in a fresh 24-month run
  const density = await page.eval(`(async()=>{
    ${AUTOPLAY}
    localStorage.clear(); G=null;
    window.__hxStuck=0;window.__hxStuckIds=[];
    startGame('student', 909, 'jianglan');
    drainAll();
    var evs=0;
    var months=24;
    var startY=G.year; var mx=G.local.economy+0;
    /* 步数上限：月份万一不往前走（队头解不开），这一句以前会把整个套件挂死等人来杀进程。
       现在它到点就退，把 stuck 计数交出去，让 SUMMARY 报红。 */
    var guard=0;
    while((G.year*12+G.month-startY*12) < months && !G.ended && guard++ < 200){
      var before=G.fired.length;
      autoplay(1);
      evs+=G.fired.length-before; if(G.local.economy>mx)mx=G.local.economy;
    }
    return {eventsOrFired:evs, guard:guard, stuck:window.__hxStuck, stuckIds:(window.__hxStuckIds||[]).slice(0,6),
      log:(G.log||[]).length, econMax:Math.round(mx), econNow:Math.round(G.local.economy), year:G.year, month:G.month,
      ended:G.ended, elapsed:(G.year*12+G.month-startY*12)};
  })()`);
  rec(results, "事件/后果密度", (density.elapsed >= 24 || density.ended) && (density.stuck || 0) === 0, JSON.stringify(density));

  // NPC autonomy: title changes over 10 years (chunked to isolate hangs)
  await page.eval(`(async()=>{
    ${AUTOPLAY}
    localStorage.clear(); G=null;
    startGame('county', 4242, 'jianglan');
    drainAll();
    var snap={}; G.world.npcs.forEach(function(n){snap[n.id]=n.title+"|"+n.status;});
    window.__snap=snap;
    return {year:G.year, npcs:G.world.npcs.length};
  })()`);
  var npcYear=0,npcStuck=0;
  for(var ci=0;ci<12;ci++){
    var chunk = await page.eval(`(async()=>{
      ${AUTOPLAY}
      autoplay(10);
      var m=0,d=0,r=0,p=0;
      var snap=window.__snap;
      G.world.npcs.forEach(function(n){
        var s=snap[n.id]; if(!s)return;
        var oldTitle=s.split("|")[0], oldStatus=s.split("|")[1];
        if(n.title!==oldTitle)p++;
        if(n.status==="dead"&&oldStatus!=="dead")d++;
        if(n.status==="retire"&&oldStatus!=="retire")r++;
      });
      return {chunk:${ci},year:G.year,month:G.month,rank:G.rank,ended:!!G.ended,
        npcs:G.world.npcs.length,promoted:p,dead:d,retired:r,
        stuck:window.__hxStuck,stuckIds:(window.__hxStuckIds||[]).slice(0,3)};
    })()`);
    npcYear=chunk.year; npcStuck=chunk.stuck||0;
    console.log("  npc[" + ci + "]: y=" + chunk.year + " m=" + chunk.month + " rank=" + chunk.rank + " ended=" + chunk.ended + " npcs=" + chunk.npcs + " promoted=" + chunk.promoted + " stuck=" + chunk.stuck);
    if(chunk.ended)break;
  }
  const npcFinal = await page.eval(`(async()=>{
    var snap=window.__snap;
    var moved=0, dead=0, retired=0, promoted=0;
    G.world.npcs.forEach(function(n){
      var s=snap[n.id]; if(!s)return;
      var oldTitle=s.split("|")[0], oldStatus=s.split("|")[1];
      if(n.title!==oldTitle)promoted++;
      if(n.status==="dead"&&oldStatus!=="dead")dead++;
      if(n.status==="retire"&&oldStatus!=="retire")retired++;
    });
    return {promoted:promoted,dead:dead,retired:retired,total:G.world.npcs.length,
      rumors:G.world.rumors.length,year:G.year,rank:G.rank};
  })()`);
  rec(results, "NPC 十年自主变迁", npcFinal.promoted + npcFinal.dead + npcFinal.retired > 0,
    JSON.stringify({final:npcFinal,pYear:npcYear,pStuck:npcStuck}));

  // Saving N years of state size
  const size = await page.eval(`JSON.stringify(G).length`);
  rec(results, "存档体积", size < 4e6, size + " chars");

  writeFileSync("_dev/shots/phase0/results2.json", JSON.stringify({ results, run, perf, density, npc: npcFinal }, null, 2));
  const fails = results.filter(r => !r.ok).length;
  console.log(`\nSUMMARY: ${results.length - fails}/${results.length} passed`);
}
