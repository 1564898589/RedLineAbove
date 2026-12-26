// 0.93.136「代谢」（P0-3）探针：解除 G.year 999 硬顶、退休 NPC 自然衰老离世、热名册冷归档 + findNpc 回查、年轻干部梯队补给、retireLife 收敛
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); }
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',930301,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && typeof archiveDeadNpcs==='function' && HX.intlSim");

  // 1. 解除 G.year 999 硬顶：跨过 999 -> 1000 -> 1002，absYear 与 HX.intlSim.yearTick 同步推进无回弹
  const r1 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame('township', 99123, 'P06'); G.queue = [];
      G.year = 999; G.month = 12; G.age = 40; G.sched.cur = 4;
      advanceMonth();
      var y1000 = G.year, abs1000 = absYear();
      G.ended = null; G.queue = [];
      startOfMonth();
      var y1000Gate = G.year, intl1000 = G.intl ? G.intl.lastYear : -1;
      G.year = 1001; G.month = 12; G.sched.cur = 4; G.ended = null;
      advanceMonth(); G.ended = null; startOfMonth();
      var y1002 = G.year, abs1002 = absYear(), intl1002 = G.intl ? G.intl.lastYear : -1;
      var cs = clampStats();
      var yearClamps = cs.filter(function(x){ return /^year\./.test(x); }).length;
      return { y1000: y1000, abs1000: abs1000, y1000Gate: y1000Gate, intl1000: intl1000, y1002: y1002, abs1002: abs1002, intl1002: intl1002, yearClamps: yearClamps };
    });
  })()`);
  ok("P0-3.1 相对年 G.year 越过 999 推进至 1002，absYear=3001，HX.intlSim.lastYear=1002 且 0 次 year 回夹",
    r1.y1000 === 1000 && r1.y1000Gate === 1000 && r1.intl1000 === 1000 && r1.y1002 === 1002 && r1.abs1002 === 3001 && r1.intl1002 === 1002 && r1.yearClamps === 0, r1);

  // 2. 百年世界代谢实测（退休/退场 NPC 离世 + 热名册归档 + findNpc 透明回查 + 年轻梯队充沛）
  const r2 = await page.eval(`(function(){
    var origRender = render, origSave = save; render = function(){}; save = function(){};
    try {
      startGame('county', 930302, 'P06'); G.queue = [];
      var histIds0 = (G.world.npcs || []).filter(function(p){ return p && p.hist; }).map(function(p){ return p.id; });
      var retireSamples = (G.world.npcs || []).filter(function(p){ return p && !p.close && !p.hist && p.alive !== false && p.status === 'active'; }).slice(0, 30);
      retireSamples.forEach(function(p){ p.age = 59; });
      var npcAgeClampTotal = 0;
      var y0 = absYear();
      for (var i = 0; i < 110; i++) {
        G.year++; G.age = 35; G.ended = null; G.queue = []; G.stats.health = 75; G.stats.integrity = 75; G.hidden.discipline = 10;
        livingTickYear();
        if (i % 5 === 0 && HX.worldArc && HX.worldArc.annual) HX.worldArc.annual(G);
        var vr = validateWorldState();
        npcAgeClampTotal += (vr.repairs || []).filter(function(x){ return /npc\.age/.test(x); }).length;
      }
      var npcs = G.world.npcs || [];
      var retAlive = npcs.filter(function(p){ return p && p.alive !== false && p.status === 'retire'; });
      var ret90 = retAlive.filter(function(p){ return fin(p.age, 0) >= 90; }).length;
      var youngAct = npcs.filter(function(p){ return p && p.alive !== false && p.status === 'active' && fin(p.age, 99) <= 38; }).length;
      var arc = G.world.deadArchive || {};
      var arcIds = Object.keys(arc);
      var sampleArcHit = arcIds.length ? findNpc(arcIds[0]) : null;
      var npcIdSet = Object.create(null);
      npcs.forEach(function(p){ if (p && p.id) npcIdSet[p.id] = 1; });
      var histKept = histIds0.every(function(id){ return !!npcIdSet[id]; });
      return {
        span: absYear() - y0, totalNpcs: npcs.length, retAliveN: retAlive.length, ret90: ret90,
        youngAct: youngAct, npcAgeClampTotal: npcAgeClampTotal,
        arcN: arcIds.length, findNpcOk: !!(sampleArcHit && sampleArcHit.id === arcIds[0] && sampleArcHit.status === 'dead'),
        histKept: histKept, histTotal: histIds0.length
      };
    } finally { render = origRender; save = origSave; }
  })()`);
  ok("P0-3.2 百年世界代谢：退休 90+ 岁滞留为 0、热名册 ≤550、冷归档 ≥200 且 findNpc 透明回查、史料全保、年轻在任 ≥20、age 越界修复 = 0",
    r2.span === 110 && r2.ret90 === 0 && r2.totalNpcs <= 550 && r2.arcN >= 200 && r2.findNpcOk && r2.histKept && r2.youngAct >= 20 && r2.npcAgeClampTotal === 0, r2);

  // 3. worldArc.annualArchive retireLife 仅在退休后第 1 年与第 5 年留痕，不再每 3 年无限刷屏
  const r3 = await page.eval(`(function(){
    startGame('county', 930303, 'P06'); G.queue = [];
    var p = (G.world.npcs || []).filter(function(x){ return x && !x.hist && !x.close && x.alive !== false && x.status === 'active'; })[0];
    p.age = 61;
    var y0 = absYear();
    p.status = 'retire'; p.retire = { y: y0, title: p.title || '' };
    var A = HX.worldArc.syncAll(G);
    var rec = A.people[p.id];
    rec.retire = { y: y0, title: p.title || '' };
    rec.events = (rec.events || []).filter(function(e){ return e.type !== 'retireLife'; });
    var counts = [];
    for (var dy = 1; dy <= 9; dy++) {
      G.year++;
      HX.worldArc.annual(G);
      counts.push((rec.events || []).filter(function(e){ return e.type === 'retireLife'; }).length);
    }
    // dy=1 -> 1, dy=2 -> 1, dy=3 -> 1, dy=4 -> 1, dy=5 -> 2, dy=6..9 -> 2
    return { counts: counts };
  })()`);
  ok("P0-3.3 retireLife 仅在退休后第 1 年与第 5 年记事（9 年累计 2 条而非 3 条）",
    r3.counts.join(",") === "1,1,1,1,2,2,2,2,2", r3);

  const errs = (page.errors || []).filter(e => !/favicon|Failed to load resource/.test(e));
  ok("P0-3.4 全程无控制台脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-p0-worldnpc " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
