// 0.93.144「年代」（P2 余项）探针：家族长篇/自由沙盒可选开局年代（2000/2010/2025），世界先推演再入行
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1100)); }
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // 0) 年代选择块只在家族长篇/自由沙盒出现；pickAltEra 切换并落进保存值
  const r0 = await page.eval(`(function(){
    pickMode('standard'); var hStd = eraAltBlockHtml();
    pickMode('term'); var hTerm = eraAltBlockHtml();
    pickMode('dynasty'); var hDyn = eraAltBlockHtml();
    pickAltEra(2010); var y1 = altStartYearForPick(), sv1 = eraAltForSave();
    pickMode('sandbox'); var y2 = altStartYearForPick();
    pickAltEra(2025); var y3 = altStartYearForPick();
    pickMode('standard'); var y4 = altStartYearForPick();
    pickMode('dynasty'); var y5 = altStartYearForPick();
    pickAltEra(2000); var y6 = altStartYearForPick();
    return { hStd: hStd, hTerm: hTerm, hDyn: hDyn, y1: y1, sv1: sv1, y2: y2, y3: y3, y4: y4, y5: y5, y6: y6 };
  })()`);
  ok("P2-AE.1 开局年代块只在家族长篇/自由沙盒出现，pickAltEra 三档切换且标准/任期剧本恒为 2000",
    r0.hStd === "" && r0.hTerm === "" && r0.hDyn.indexOf("开局年代") >= 0 && r0.hDyn.indexOf("2010") >= 0 && r0.hDyn.indexOf("2025") >= 0
    && r0.y1 === 2010 && r0.sv1 === 2010 && r0.y2 === 2010 && r0.y3 === 2025 && r0.y4 === 2000 && r0.y5 === 2025 && r0.y6 === 2000, r0);

  // 1) 标准/任期剧本忽略年代参数；家族长篇 2010 开局：startYear=2010、year=1、玩家属性与年龄仍是刚报到
  const r1 = await page.eval(`(function(){
    startGame('county', 961001, 'P06', null, null, null, null, null, 'standard', 2025); G.queue = [];
    var std = { sy: G.startYear, absY: absYear(), yr: G.year };
    startGame('county', 961001, 'P06', null, null, null, null, null, 'term', 2025); G.queue = [];
    var tm = { sy: G.startYear, absY: absYear() };
    startGame('county', 961001, 'P06', null, null, null, null, null, 'dynasty', 2010); G.queue = [];
    var A = { sy: G.startYear, absY: absYear(), yr: G.year, mo: G.month, age: G.age, mode: G.playMode,
      stats: JSON.parse(JSON.stringify(G.stats)), local: JSON.parse(JSON.stringify(G.local)),
      bossAlive: !!(G.npc && G.npc.boss && G.npc.boss.alive !== false), npcN: (G.world.npcs || []).length,
      eraLineN: (G.eraLine || []).length, q: G.queue.length, histN: (G.history || []).length };
    return { std: std, tm: tm, A: A };
  })()`);
  ok("P2-AE.2 标准/任期剧本固定 2000；家族长篇 2010 开局落在 2010 年 1 月、玩家仍为刚报到状态（属性/辖区账/年龄还原）",
    r1.std.sy === 2000 && r1.std.absY === 2000 && r1.tm.sy === 2000 && r1.tm.absY === 2000
    && r1.A.sy === 2010 && r1.A.absY === 2010 && r1.A.yr === 1 && r1.A.mo === 1 && r1.A.age === 25 && r1.A.mode === "dynasty"
    && r1.A.stats.achievement === 35 && r1.A.local.economy === 64 && r1.A.bossAlive && r1.A.eraLineN >= 3, r1);

  // 2) 世界确实推演过：2010/2025 开局的省账、人物年龄、历届政策与 2000 开局不同；2025 比 2010 走得更远
  const r2 = await page.eval(`(function(){
    function snap(mode, era, seed){
      startGame('county', seed, 'P06', null, null, null, null, null, mode, era); G.queue = [];
      var gdp = 0, pop = 0;
      G.juris.prov.list.forEach(function(e){ if(e.isNation) return; gdp += fin(e.gdp, 0); pop += fin(e.pop, 0); });
      var ages = 0, alive = 0;
      (G.world.npcs || []).forEach(function(n){ if(n.alive !== false){ ages += (+n.age || 0); alive++; } });
      var W = G.worldClock ? HX.worldClock.ensure(G) : null;
      return { sy: G.startYear, gdp: Math.round(gdp), pop: Math.round(pop), alive: alive, avgAge: alive ? +(ages / alive).toFixed(1) : 0,
        policyTerms: (G.policy && G.policy.terms) ? G.policy.terms.length : 0,
        eraLineN: (G.eraLine || []).length, lead: (G.leadership || []).map(function(x){ return x && x.npc ? x.npc.id : ""; }).join(","),
        npcN: (G.world.npcs || []).length };
    }
    var a = snap('dynasty', 2000, 961002), b = snap('dynasty', 2010, 961002), c = snap('sandbox', 2025, 961002);
    return { a: a, b: b, c: c };
  })()`);
  ok("P2-AE.3 世界真实推演：2010/2025 开局省账增长、班子换届换人、届次线与政策档案更长，2025 比 2010 更远",
    r2.a.sy === 2000 && r2.b.sy === 2010 && r2.c.sy === 2025
    && r2.b.gdp > r2.a.gdp && r2.c.gdp > r2.b.gdp
    && r2.b.lead !== r2.a.lead && r2.c.lead !== r2.b.lead && r2.c.lead !== r2.a.lead
    && r2.b.eraLineN > r2.a.eraLineN && r2.c.eraLineN > r2.b.eraLineN
    && r2.c.policyTerms > r2.b.policyTerms && r2.b.policyTerms > r2.a.policyTerms
    && r2.b.npcN !== r2.a.npcN && r2.c.npcN !== r2.b.npcN, r2);

  // 3) 2025 开局：身边人活着、玩家仍是 25 岁、无残留终局态、日志与履历干净
  const r3 = await page.eval(`(function(){
    startGame('county', 961003, 'P06', null, null, null, null, null, 'sandbox', 2025); G.queue = [];
    var npc = G.npc || {};
    var allAlive = ['boss','disc','rival'].every(function(k){ return npc[k] && npc[k].alive !== false; })
      && (npc.peers || []).every(function(p){ return p && p.alive !== false; })
      && (npc.staff || []).every(function(p){ return p && p.alive !== false; });
    return { sy: G.startYear, absY: absYear(), age: G.age, ended: G.ended, allAlive: allAlive,
      relN: Object.keys(G.rel || {}).length, histN: (G.history || []).length, logN: (G.log || []).length,
      logHead: (G.log && G.log[G.log.length - 1] && (G.log[G.log.length - 1].text || "")) || "",
      fam: !!G.fam, qLen: (G.queue || []).length, term: G.termQuest };
  })()`);
  ok("P2-AE.4 2025 开局：身边人全部在世、关系与履历重建、无终局残留、家口已生成且非任期剧本无责任状",
    r3.sy === 2025 && r3.absY === 2025 && r3.age === 25 && r3.ended === null && r3.allAlive && r3.relN > 0 && r3.histN === 1 && r3.fam === true && r3.term === null
    && /入职/.test(r3.logHead), r3);

  // 4) 存读档：开局年代随入行年份落档，读档后仍是 2025 年 1 月；旧档缺省仍落回 2000
  const r4 = await page.eval(`(function(){
    startGame('dynasty', 961004, 'P06', null, null, null, null, null, 'dynasty', 2025); G.queue = [];
    G.month = 3; setSlot(1); save(); flushSave();
    G = null; continueGame();
    var sy1 = G.startYear, abs1 = absYear(), mode1 = G.playMode;
    var bak = G.startYear;
    G.startYear = undefined; delete G.eraLine; delete G.eraSheets; delete G.eraVar;
    migrateSaveData();
    var sy2 = G.startYear;
    G.startYear = 1988; migrateSaveData();
    var sy3 = G.startYear;
    G.startYear = bak;
    return { sy1: sy1, abs1: abs1, mode1: mode1, sy2: sy2, sy3: sy3 };
  })()`);
  ok("P2-AE.5 开局年代随存档落盘并可读回；旧档缺省落回 2000、原有入行年份不被抹平",
    r4.sy1 === 2025 && r4.abs1 === 2025 && r4.mode1 === "dynasty" && r4.sy2 === 2000 && r4.sy3 === 1988, r4);

  // 5) 入局向导：第一屏出现开局年代块，摘要行写所选年份；自检函数无新增全局冲突
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r5 = await page.eval(`(function(){
    pickMode('dynasty'); pickAltEra(2010);
    _startStep = 0;
    var html = startStepBodyHtml('P06');
    var note = startYearNoteHtml();
    var row = enterRowHtml('P06');
    var forbidden = (typeof eraPickInnerHtml !== 'undefined') || (typeof pickStartYear !== 'undefined') || (typeof ERA_STARTS !== 'undefined') || (typeof eraLineForSeed !== 'undefined');
    return { hasEra: html.indexOf("开局年代") >= 0 && html.indexOf("2010") >= 0, note: note.indexOf("公元 2010 年") >= 0,
      row: row.indexOf("2010年入行") >= 0, forbidden: forbidden };
  })()`);
  ok("P2-AE.6 入局向导第一屏与摘要行按所选年代显示；未引入被自检禁止的旧全局",
    r5.hasEra && r5.note && r5.row && r5.forbidden === false, r5);

  // 6) 入局向导端到端：选家族长篇 + 2010 按印入局
  const r6 = await page.eval(`(function(){
    enterGameWithPlace('P06', 'county');
    return { mode: G && G.playMode, sy: G && G.startYear, absY: absYear() };
  })()`);
  ok("P2-AE.7 入局向导端到端：家族长篇 + 2010 按印入局后为 2010 年 1 月",
    r6.mode === "dynasty" && r6.sy === 2010 && r6.absY === 2010, r6);

  // 7) 时代层自检：只记录既有 flags（"2025 年以后只走过 2 格调子" 为本批之前既有的平衡项，另案处理）
  const r7 = await page.eval(`(function(){ var r = debugCheckEraLayer(); return { ok: r.ok, flags: (r.flags || []).slice(0, 6) }; })()`);
  console.log("INFO 时代层自检 flags: " + JSON.stringify(r7.flags));
  ok("P2-AE.8 时代层自检与开局年代无冲突（flags 不含开局年代/入行年份相关项）",
    r7.flags.every(function(f){ return !/开局年代|入行年份|startYear|eraAlt|开局年/.test(String(f)); }), r7);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
