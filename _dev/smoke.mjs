// Phase 0 smoke test: drive the real game in headless Chrome via CDP.
// Checks console errors, core loop, screens, save/continue, long run (10y), endings.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const OUT = join(process.cwd(), "_dev", "shots", "phase0");
mkdirSync(OUT, { recursive: true });

const results = [];
function rec(name, ok, detail) {
  results.push({ name, ok, detail: detail || "" });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  :: " + detail : ""));
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  rec("启动页渲染", await page.eval("!!document.querySelector('.start .start-card')"));
  await page.shot(join(OUT, "01-start.png"));

  // origin selection: choose county origin, fixed seed for determinism
  const origins = await page.eval("ORIGINS.map(o=>o.key)");
  rec("起点可选数", origins.length >= 5, origins.join(","));

  const perOrigin = {};
  for (const ok of origins) {
    await page.eval("localStorage.clear()");
    await page.goto(BASE);
    await page.waitFor("document.querySelector('.start')");
    await page.eval(`startGame('${ok}', 12345, 'jianglan')`);
    await page.waitFor("G && G.queue.length>0");
    perOrigin[ok] = await page.eval(`({stats:JSON.parse(JSON.stringify(G.stats)),age:G.age,conn:G.conn,growth:G.growth,skill:G.skill,projects:G.projects.length,npc:Object.keys(G.npc||{}).length})`);
    await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<60){n++;await (async()=>{ if(G.queue[0].tip)closeTip(); else if(G.queue[0].event)(function(){var h=G.queue[0];if(!h||!h.event)return;var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})(); else if(G.queue[0].yearReport){confirmYear();} else if(G.queue[0].personResult)closePersonResult(); else if(G.queue[0].flow){if(G.queue[0].flow.done)flowNext();else flowPick(0);} else G.queue.shift(); })();}return true;})()`);
  }
  const distinct = new Set(Object.values(perOrigin).map(x => JSON.stringify(x.stats))).size;
  rec("不同出身初始属性不同", distinct >= origins.length - 1, distinct + "/" + origins.length);
  const sk = Object.entries(perOrigin).map(([k, v]) => k + ":conn=" + v.conn + "/age=" + v.age).join(" ");
  rec("开局资源/年龄按出身区分", new Set(Object.values(perOrigin).map(x => x.conn + "@" + x.age)).size >= origins.length - 1, sk);

  // Normal playthrough: township origin
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`startGame('township', 12345, 'jianglan')`);
  await page.waitFor("G && G.queue.length>0");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<60){n++;await (async()=>{if(G.queue[0].tip)closeTip();else G.queue.shift();})();}return true;})()`);
  rec("主界面渲染", await page.eval("!!document.querySelector('.navbar') && !!document.querySelector('.action-grid')"));
  await page.shot(join(OUT, "02-game.png"));

  // Budget flow: must open, adjust, submit
  await page.eval("openBudget()");
  rec("财政预算页", await page.eval("!!document.querySelector('.bud-list')"));
  const beforeBudget = await page.eval("budgetUsed()");
  await page.eval(`(async()=>{try{budAdj('livelihood',1);budAdj('infra',1);}catch(e){}return true;})()`);
  await page.shot(join(OUT, "03-budget.png"));
  await page.eval(`(async()=>{confirmBudget();return true;})()`);
  const budgetInfo = await page.eval("({used:budgetUsed(),applied:!!(G.budget&&G.budget.applied),pending:G.pendingBudget})");
  rec("预算可提交并生效", budgetInfo.applied === true, JSON.stringify(budgetInfo));
  await page.eval(`(async()=>{closeBudget();return true;})()`);

  // Meeting flow
  await page.eval(`(async()=>{G.energy=100;openMeetingPicker();return true;})()`);
  rec("会议选择页", await page.eval("!!document.querySelector('.screen')"));
  await page.shot(join(OUT, "04-meetpick.png"));
  const meetKeys = await page.eval("meetingAvailable()");
  await page.eval(`(async()=>{G.energy=100;G.screen=null;openMeeting('${meetKeys[0]}');return true;})()`);
  rec("会议页渲染", await page.eval("!!G.meetState && !!document.querySelector('.attend')"));
  await page.shot(join(OUT, "05-meeting.png"));
  await page.eval(`(async()=>{lobbyBrief();return true;})()`);
  await page.eval(`(async()=>{meetingVote(0);return true;})()`);
  rec("会议表决记录", await page.eval("!!(G.meetState && G.meetState.lastVote)"));
  await page.shot(join(OUT, "06-vote.png"));
  await page.eval(`(async()=>{for(var i=0;i<6;i++){await (async()=>{meetingNext();})();}return true;})()`);

  // Screens
  for (const [screen, sel] of [["rank", ".rank-wrap"], ["map", ".map-svg"], ["dossier", ".dos-head"], ["leadership", ".net-list"], ["gazette", ".gazette"], ["charter", ".screen"]]) {
    await page.eval(`(async()=>{G.screen='${screen}';G.ended=null;render();return true;})()`);
    const ok = await page.eval(`!!document.querySelector('${sel}')`);
    rec("界面·" + screen, ok);
    await page.shot(join(OUT, "07-" + screen + ".png"));
  }
  await page.eval(`(async()=>{G.screen=null;render();return true;})()`);

  // Person menu + interact + scheme
  const wid = await page.eval("G.npc.peers[0] && G.npc.peers[0].wid");
  await page.eval(`openPerson('${wid}')`);
  rec("人物菜单", await page.eval("!!document.querySelector('.person-modal')"));
  await page.shot(join(OUT, "08-person.png"));
  const acts = await page.eval("INTERACT.map(a=>a.key)");
  await page.eval(`(async()=>{G.energy=100;G.sched.cur=0;G.hidden.discipline=0;G.hidden.audit=0;interact('${wid}','${acts[0]}');return true;})()`);
  rec("人物互动返回结果", await page.eval("!!(G.queue.length&&(G.queue[0].personResult||G.queue[0].tip||G.queue[0].event))"));
  await page.eval(`(async()=>{G.queue=[];G.screen=null;if(G.personView)openPerson('${wid}');render();return true;})()`);

  // Action + slot + month advance
  await page.eval(`(window.__fillBudget=function(){var b=G.budget;if(!b){openBudget();b=G.budget;}BUDGET_ITEMS.forEach(function(it){var cur=b.items[it.k]||0;if(cur<2){try{budAdj(it.k,2-cur);}catch(e){}}});window.confirm=function(){return true;};if(!b.applied)confirmBudget();closeBudget();},true)`);
  await page.eval(`(async()=>{G.screen=null;G.personView=null;G.queue=[];render();return true;})()`);
  const m0 = await page.eval("G.year*12+G.month");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<60){n++;await (async()=>{if(G.queue[0].tip)closeTip();else if(G.queue[0].event)(function(){var h=G.queue[0];if(!h||!h.event)return;var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})();else if(G.queue[0].flow){if(G.queue[0].flow.done)flowNext();else flowPick(0);}else if(G.queue[0].personResult)closePersonResult();else G.queue.shift();})();}return true;})()`);
  for (let i = 0; i < 40; i++) {
    const advanced = await page.eval(`(function(){
      if(G.ended)return 'ended';
      if(G.queue.length){var h=G.queue[0];
        if(h.tip){closeTip();return 'x';}
        if(h.event){(function(){var h=G.queue[0];if(!h||!h.event)return;var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})();return 'x';}
        if(h.flow){flowNext();return 'x';}
        if(h.yearReport){confirmYear();return 'x';}
        if(h.endMonthConfirm){confirmEndMonth(true);return 'x';}
        if(h.personResult){closePersonResult();return 'x';}
        G.queue.shift();return 'x';}
      if(G.pendingBudget&&G.month===1){__fillBudget();return 'x';}
      if(G.screen){closeScreen();return 'x';}
      G.energy=100;
      var pool=ACTIONS.filter(function(a){return (curTimeType()==='night'?a.time==='night':(a.time==='day'||a.time==='frag'));});
      var a=pool[0];perform(a.key);return 'x';
    })()`);
    if (advanced === "ended") break;
  }
  const m1 = await page.eval("G.year*12+G.month");
  rec("推进月份（时间流转）", m1 > m0, m0 + "->" + m1);

  // Save / continue
  const snap = await page.eval("JSON.stringify({r:G.rank,y:G.year,m:G.month,id:G.seed})");
  await page.eval(`(async()=>{manualSave();G=null;location.hash='#/start';render();return true;})()`);
  rec("存档后可回到标题", await page.eval("!!document.querySelector('.start')"));
  await page.eval("continueGame()");
  const snap2 = await page.eval("JSON.stringify({r:G.rank,y:G.year,m:G.month,id:G.seed})");
  rec("继续上局一致性", snap === snap2, snap + " vs " + snap2);

  // Long run: 10 game years headless, with auto-play policy
  const longRes = await page.eval(`(function(){
    G=null;localStorage.clear();
    window.__realConfirm=window.confirm; window.confirm=function(){return true;};
    startGame('county', 7777, 'jianglan');
    var guard=0, promos=0, lastRank=G.rank, elections=0, years=0;
    var errs=[];
    function fillAndSubmitBudget(){
      var b=G.budget; if(!b){openBudget();b=G.budget;}
      BUDGET_ITEMS.forEach(function(it){ var cur=b.items[it.k]||0; if(cur<2){try{budAdj(it.k,2-cur);}catch(e){}} });
      if(!b.applied)confirmBudget();
      closeBudget();
    }
    function drain(){
      var n=0;
      while(G.queue.length&&n<200){
        n++;
        var h=G.queue[0];
        try{
          if(h.tip)closeTip();
          else if(h.event)(function(){var h=G.queue[0];if(!h||!h.event)return;var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})();
          else if(h.flow){ if(h.flow.done)flowNext(); else flowPick(0); }
          else if(h.yearReport)confirmYear();
          else if(h.endMonthConfirm)confirmEndMonth(true);
          else if(h.personResult)closePersonResult();
          else G.queue.shift();
        }catch(e){errs.push('queue:'+e.message);G.queue.shift();}
      }
    }
    while(G.year<=11&&guard<3000){
      guard++;
      if(G.ended){years=G.year;break;}
      try{
        if(G.screen==='election'){ if(G.elect&&G.elect.st){ if(G.elect.st.phase==='campaign'){ if(G.elect.st.result)electFinish(); else electVote(); } else electFinish(); } else {G.screen=null;render();} continue; }
        if(G.screen==='budget'){ if(!G.budget)openBudget(); fillAndSubmitBudget(); continue; }
        if(G.screen){closeScreen();continue;}
        if(G.queue.length){drain();if(G.rank!==lastRank){promos++;lastRank=G.rank;} continue;}
        G.energy=100;
        if(G.pendingBudget&&G.month===1){fillAndSubmitBudget();continue;}
        var tt=curTimeType();
        var pool=ACTIONS.filter(function(a){return tt==='night'?a.time==='night':(a.time==='day'||a.time==='frag');});
        /* 自动玩家不能靠硬灌精力连刷伤身动作（如应酬）把角色喝死：健康低于 70 时跳过 hp<0 的行动，
           否则十年长跑在第二年就因“死亡结局”提前结束，等于没测到十年。 */
        var a=pool.filter(function(x){return canDo(x)&&!(x.hp<0&&G.stats.health<70);})[0]||pool.filter(canDo)[0]||pool[0];
        perform(a.key);
        if(G.rank!==lastRank){promos++;lastRank=G.rank;}
      }catch(e){errs.push('loop:'+e.message);break;}
    }
    window.confirm=window.__realConfirm;
    return {year:G.year,rank:G.rank,ended:G.ended,age:G.age,guard:guard,promos:promos,
      facts:G.facts.length,fired:G.fired.length,npcs:G.world.npcs.length,rumors:G.world.rumors.length,
      debt:Math.round(G.local.debt),finance:Math.round(G.local.finance),energy:Math.round(G.energy),
      history:G.history.length,errs:errs.slice(0,5),gazette:(G.gazette||[]).length,leadership:G.leadership.length,
      live:(G.live&&G.live.ev)?G.live.ev.length:0, liveEnded:(G.live&&G.live.ev)?G.live.ev.filter(function(x){return x.ended;}).length:0,
      news:(G.news&&G.news.items)?G.news.items.length:0, intlLog:(G.intl&&G.intl.log)?G.intl.log.length:0,
      hhProv:(G.hh&&G.hh.prov)?Object.keys(G.hh.prov).length:0};
  })()`);
  rec("十年连续运行无异常", longRes.errs.length === 0, JSON.stringify(longRes));
  rec("十年长跑后 V13 系统持续产出", longRes.live >= 5 && longRes.liveEnded >= 3 && longRes.news >= 20 && longRes.intlLog >= 10 && longRes.hhProv >= 5,
    "live=" + longRes.live + "(收官" + longRes.liveEnded + ") news=" + longRes.news + " intlLog=" + longRes.intlLog + " hhProv=" + longRes.hhProv);
  await page.eval("render()");
  await page.shot(join(OUT, "09-after-10y.png"));

  // NPC autonomous promotion check: npcs changed rank/title over 10 years
  const npcMove = await page.eval("G.world.npcs.filter(n=>n.alive&&n.status==='active').length");
  rec("NPC 世界存活运行", npcMove > 50, "active=" + npcMove);

  // Faction check
  const factionKeys = await page.eval("(function(){var out=[];for(var k in G){ if(/faction|派系/.test(k)) out.push(k);} return {keys:out, fdg:typeof FACTIONS!=='undefined'?FACTIONS.length:null};})()");
  rec("派系系统是否存在", factionKeys.fdg !== null, JSON.stringify(factionKeys));

  // Ending check: force lost power
  await page.eval("checkEnding()");
  const endingsDef = await page.eval("Object.keys(ENDINGS)");
  rec("结局定义数量", endingsDef.length >= 8, endingsDef.join(","));
  // save/load with migration: set save version absent fields stripped
  const mig = await page.eval(`(function(){
    var raw=JSON.parse(localStorage.getItem(SAVE_KEY));
    delete raw.charter; delete raw.elect; delete raw.expose; delete raw.lobby; delete raw.juris;
    localStorage.setItem(SAVE_KEY,JSON.stringify(raw));
    G=null; continueGame();
    return !!(G.charter&&G.elect&&G.expose&&G.juris&&G.local);
  })()`);
  rec("旧存档迁移补齐字段", mig === true);

  // Errors
  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 4).join(" | "));
  writeFileSync(join(OUT, "results.json"), JSON.stringify({ results, longRes }, null, 2));
  const fails = results.filter(r => !r.ok).length;
  console.log(`\nSUMMARY: ${results.length - fails}/${results.length} passed`);
}
