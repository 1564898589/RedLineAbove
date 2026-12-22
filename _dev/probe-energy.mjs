// 100 精力重设计（0.92.26）：一格一价、歇一格回一格、白天有退路、页面数字与结算同源
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0 && window.HX");
  await page.eval(`(function(){var n=0;while(G.queue.length&&n<120){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event)(function(){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);})();else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else if(h.endMonthConfirm)confirmEndMonth(true);else G.queue.shift();}G.queue=[];return true;})()`);

  /* A. 同一本账：行动格的价与系数一起动，负数是回能格 */
  const a = await page.eval(`(function(){
    function k(key){return ACTIONS.filter(function(x){return x.key===key;})[0];}
    var ta=(typeof TIER_ACTIONS!=="undefined")?TIER_ACTIONS.filter(function(x){return x.key==='ta_draft';})[0]:null;
    return {mul:BAL.energyActMul,desk:actCostOf(k('desk')),study:actCostOf(k('study')),family:actCostOf(k('family')),
      inspect:actCostOf(k('inspect')),invest:actCostOf(k('invest')),overtime:actCostOf(k('overtime')),
      banquet:actCostOf(k('banquet')),convene:actCostOf(k('convene')),rest:actCostOf(k('rest')),nap:actCostOf(k('nap')),
      ta:ta?actCostOf(ta):null,hasNap:!!k('nap'),napTime:k('nap')&&k('nap').time};
  })()`);
  ok("行动格按 100 点预算重新定价：日常 5、审查 10、加班 13、应酬 8、召集 10，休息回 10、歇一歇回 8，职级专属也走同一系数",
    a.mul === 1.6 && a.desk === 5 && a.study === 5 && a.family === 5 && a.inspect === 10 && a.invest === 13 &&
    a.overtime === 13 && a.banquet === 8 && a.convene === 10 && a.rest === -10 && a.nap === -8 && a.ta === 6 &&
    a.hasNap && a.napTime === "day", a);

  /* B. 设计算账：日常月花得少、重活月一定超支；混着排刚好贴着 100 */
  const b = await page.eval(`(function(){
    var cheap=8*actCostOf(ACTIONS.filter(function(x){return x.key==='desk';})[0])+4*actCostOf(ACTIONS.filter(function(x){return x.key==='study';})[0]);
    var heavy=8*actCostOf(ACTIONS.filter(function(x){return x.key==='invest';})[0])+4*actCostOf(ACTIONS.filter(function(x){return x.key==='overtime';})[0]);
    var mixed=8*actCostOf(ACTIONS.filter(function(x){return x.key==='reportup';})[0])+4*actCostOf(ACTIONS.filter(function(x){return x.key==='family';})[0]);
    return {cheap:cheap,heavy:heavy,mixed:mixed,healthStart:Math.round(BAL.energyBase+G.stats.health*BAL.energyPerHealth+(G.energyBonus||0))};
  })()`);
  ok("十二格排一整套：全日常 60 点有余，混着排 100 上下，全排重活 156 点必然超支 —— 一百点真成了月预算",
    b.cheap <= 70 && b.mixed >= 90 && b.mixed <= 105 && b.heavy >= 140 && b.healthStart >= 70 && b.healthStart <= 100, b);

  /* C. 夜里歇一觉：回十点、占一格、照旧养身体 */
  const c = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.personView=null;G.ended=null;G.sched.cur=2;
    for(var i=0;i<12;i++)G.sched.cells[i]=null;
    G.energy=20;G.stats.health=60;
    var h0=G.stats.health;
    perform('rest');
    return {e:G.energy,cur:G.sched.cur,h:G.stats.health-h0,key:G.sched.cells[2]&&G.sched.cells[2].key};
  })()`);
  ok("夜里歇一觉：精力 20→30，占掉这一格，身体照旧慢慢养",
    c.e === 30 && c.cur === 3 && c.key === "rest" && c.h >= 3 && c.h <= 6, c);

  /* D. 白天见底：日常点不动，歇一歇点得动，歇完这一格换回力气 */
  const d = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.ended=null;G.sched.cur=0;
    for(var i=0;i<12;i++)G.sched.cells[i]=null;
    G.energy=4;
    var desk=ACTIONS.filter(function(x){return x.key==='desk';})[0];
    var nap=ACTIONS.filter(function(x){return x.key==='nap';})[0];
    var before={desk:canDo(desk),nap:canDo(nap)};
    perform('nap');
    return {before:before,e:G.energy,cur:G.sched.cur,key:G.sched.cells[0]&&G.sched.cells[0].key,q:G.queue.length};
  })()`);
  ok("白天精力见底：日常灰掉、「歇一歇」还点得动，歇完这一格回 8 点并照常往下走",
    d.before.desk === false && d.before.nap === true && d.e === 12 && d.key === "nap" && d.cur >= 1, d);

  /* E. 交给节奏层：白天不够就排歇一歇，不再空着这一格去撞晚上 */
  const e = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.ended=null;G.autoResting=false;G.sched.cur=0;
    for(var i=0;i<12;i++)G.sched.cells[i]=null;
    G.energy=3;
    var before=G.sched.cur;
    autoFillRest();
    return {cur:G.sched.cur,key:G.sched.cells[0]&&G.sched.cells[0].key,advanced:G.sched.cur>before,e:G.energy};
  })()`);
  ok("「提前结束本月」的自动排满：白天没力气先排「歇一歇」，不空转也不硬上",
    e.key === "nap" && e.advanced, e);

  /* F. 页面上看见的是同一本账：行动格标 5、休息标养回 10，侧栏写明这是月预算 */
  await page.eval(`(function(){G.queue=[];G.screen=null;G.personView=null;G.ended=null;G.sched.cur=0;G.energy=60;render();return true;})()`);
  await sleep(300);
  const f = await page.eval(`(function(){
    var btns=[].slice.call(document.querySelectorAll('button.act'));
    var txt=btns.map(function(b){return b.textContent;}).join('|');
    var notes=[].slice.call(document.querySelectorAll('.delta-note')).map(function(x){return x.textContent;});
    return {n:btns.length,desk:/处理日常[\\s\\S]*?费精力 5/.test(txt),nap:/歇一歇[\\s\\S]*?养回精力 8/.test(txt),
      noteBudget:notes.some(function(t){return t.indexOf('总预算')>=0;}),bodyHasSide:!!document.querySelector('.energy-top')};
  })()`);
  ok("主界面行动格与侧栏同一本账：日常标「费精力 5」、歇一歇标「养回精力 8」、侧栏说明这是月预算",
    f.n > 0 && f.desk && f.nap && f.noteBudget && f.bodyHasSide, f);

  const errs = page.errors.filter((x) => String(x).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}