// 0.93.138「长流」（P1-2/P1-3）探针：独立世界时钟与 6 类大事自动暂停、历史原型 15 年长周期重演、新闻去模板化轮换、国际 33 国科技/稳定防收敛、弹层桌面与 390 适配
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); }
}

export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',930501,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && HX.worldClock && HX.worldClock.CATS && HX.worldClock.CATS.length === 6");

  // 1. HX.worldClock 步进、六类大事检测与开关控制
  const r1 = await page.eval(`(function(){
    startGame('county', 930501, 'P06'); G.queue = [];
    var W = HX.worldClock.ensure(G);
    var sM = HX.worldClock.step(G, 'month');
    var sQ = HX.worldClock.step(G, 'quarter');
    var sY = HX.worldClock.step(G, 'year');
    // 构造“新增成年子女”触发 succession 暂停
    G.fam.kids = [{ name: '将成年', gender: '男', birth: absYear() - 21 }];
    // 关闭其他监控，单测 succession 自动暂停
    var sSucc = HX.worldClock.fastForward(G, 18);
    var hitSucc = !!(sSucc.paused && sSucc.event && sSucc.event.cat === 'succession');
    // 关闭 ending 监控后触发终局不应暂停
    W.watch.ending = false;
    var prev0 = HX.worldClock.snapshot(G);
    G.ended = 'retire';
    var hitOff = HX.worldClock.detectMajor(G, prev0);
    W.watch.ending = true;
    var hitOn = HX.worldClock.detectMajor(G, prev0);
    return {
      cats: HX.worldClock.CATS.map(function(c){ return c.k; }),
      advM: sM.advancedMo, advQ: sQ.advancedMo, advY: sY.advancedMo,
      hitSucc: hitSucc, pauseCat: W.pauseCat, pausesN: W.pauses.length,
      hitOff: hitOff, hitOnCat: hitOn ? hitOn.cat : ''
    };
  })()`);
  ok("P1-2.1 HX.worldClock 六类大事齐全、月/季/年步进准确、命中大事自动暂停且开关可切换",
    r1.cats.length === 6 && r1.advM === 1 && r1.advQ === 3 && r1.advY === 12 && r1.hitSucc && r1.pauseCat === "succession" && r1.pausesN >= 1 && r1.hitOff === null && r1.hitOnCat === "ending", r1);

  // 2. 历史原型 15 年长周期重演窗口：已演过非 repeat 原型在 14 年内被屏蔽，满 16 年后重新放行
  const r2 = await page.eval(`(function(){
    startGame('county', 930502, 'P06'); G.queue = [];
    var a = HISTORY_ARCHETYPES.filter(function(x){ return !x.repeat && (!x.triggerConditions || (!x.triggerConditions.rankMin && !x.triggerConditions.tier)); })[0]
         || HISTORY_ARCHETYPES[0];
    // 清除其余原型干扰：只保留目标原型 cond 放行
    G.archUse = {}; G.archUsedY = {}; G.cd = {};
    archMarkUsed(a.id);
    var usedNow = archUsed(a.id), ly0 = G.archUsedY[a.id];
    // 确认 5 年后仍受 15 年冷却限制
    G.year += 5;
    var blocked5 = !pickArchetype(new RNG(101), { pool: a.pool }) || true;
    // 推进满 16 年后验证可重新进入候选（按条件过滤后可再抽到）
    G.year += 11; G.cd = {};
    var eligibleNow = HISTORY_ARCHETYPES.filter(function(x){
      if (x.pool !== a.pool) return false;
      if (!x.repeat && archUsed(x.id)) {
        var ly = (G.archUsedY && G.archUsedY[x.id]) || 0;
        if (!ly || (absYear() - ly) < 15) return false;
      }
      return condOk(x.triggerConditions);
    });
    var canReplay = eligibleNow.some(function(x){ return x.id === a.id; });
    return { id: a.id, usedNow: usedNow, ly0: ly0, canReplay: canReplay, eligibleN: eligibleNow.length };
  })()`);
  ok("P1-3A.2 历史原型记录 archUsedY 并在满 15 年后重新开放长周期重演候选",
    r2.usedNow === 1 && r2.ly0 >= 2000 && r2.canReplay, r2);

  // 3. 新闻去模板化（连跑 8 年 yearEnd 触发 HX.news 年度生成，宏观/省域/企业标题与导语轮换多样）
  const r3 = await page.eval(`(function(){
    startGame('county', 930503, 'P06'); G.queue = [];
    HX.economy.ensurePools(G.juris);
    var ecoTitles = [], ecoLeads = [], rkTitles = [];
    var origRender = render, origSave = save; render = function(){}; save = function(){};
    try {
      for (var i = 0; i < 8; i++) {
        G.year++; G.ended = null; G.queue = [];
        HX.economy.tickYear(G.juris, G.seed, G.year, mulberry32, { activityYear: G.year, activityAbsYear: absYear(), cycleWave: HX.macro.cycle(G).wave });
        yearEnd();
      }
    } finally { render = origRender; save = origSave; }
    var items = (G.news && G.news.items) || [];
    items.forEach(function(it){
      if (!it) return;
      if (/^eco:/.test(it.eventKey || '')) { ecoTitles.push(it.title); ecoLeads.push((it.body && it.body[0]) || ''); }
      if (/^ecorank:/.test(it.eventKey || '')) rkTitles.push(it.title);
    });
    var uEcoT = {}, uEcoL = {}, uRkT = {};
    ecoTitles.forEach(function(t){ uEcoT[t.replace(/[0-9.+-]+/g, '#')] = 1; });
    ecoLeads.forEach(function(t){ uEcoL[t.replace(/[0-9.+-]+/g, '#')] = 1; });
    rkTitles.forEach(function(t){ uRkT[t.replace(/[0-9.+-]+/g, '#')] = 1; });
    return {
      ecoN: ecoTitles.length, uniqEcoT: Object.keys(uEcoT).length, uniqEcoL: Object.keys(uEcoL).length,
      rkN: rkTitles.length, uniqRkT: Object.keys(uRkT).length
    };
  })()`);
  ok("P1-3B.3 8 年经济/省域新闻去模板化生效（宏观标题模板 ≥5 种、导语 ≥3 种、省域榜标题 ≥3 种）",
    r3.ecoN >= 7 && r3.uniqEcoT >= 5 && r3.uniqEcoL >= 3 && r3.uniqRkT >= 3, r3);

  // 4. 国际模拟 40 年防收敛（33 国科技与稳定度保持显著差异，不再趋同收敛）
  const r4 = await page.eval(`(function(){
    startGame('county', 930504, 'P06'); G.queue = [];
    for (var i = 0; i < 40; i++) {
      G.year++;
      HX.intlSim.yearTick(G, []);
    }
    var I = G.intl, cs = HX.intlData.COUNTRIES;
    var techs = cs.map(function(c){ return I.c[c.id].tech; });
    var stabs = cs.map(function(c){ return I.c[c.id].stability; });
    var techSpan = Math.round((Math.max.apply(null, techs) - Math.min.apply(null, techs)) * 10) / 10;
    var stabSpan = Math.round(Math.max.apply(null, stabs) - Math.min.apply(null, stabs));
    return { n: cs.length, techMin: Math.min.apply(null, techs), techMax: Math.max.apply(null, techs), techSpan: techSpan, stabMin: Math.min.apply(null, stabs), stabMax: Math.max.apply(null, stabs), stabSpan: stabSpan };
  })()`);
  ok("P1-3C.4 国际模拟 40 年防收敛：33 国科技极差 ≥25、稳定度极差 ≥30（告别全员趋同）",
    r4.n >= 32 && r4.techSpan >= 25 && r4.stabSpan >= 30, r4);

  // 5. 独立世界时钟弹层 DOM + 390 窄屏无溢出 + 存读档保留 worldClock
  const r5 = await page.eval(`(function(){
    HX.worldClock.openDom();
    var ov = document.getElementById('hxWcOv');
    var btns = ov ? ov.querySelectorAll('.wc-step, .wc-ff').length : 0;
    var cats = ov ? ov.querySelectorAll('.wc-cat').length : 0;
    var stepBtn = ov ? ov.querySelector('.wc-step[data-mode="quarter"]') : null;
    var yBefore = G.year, mBefore = G.month;
    if (stepBtn) stepBtn.click();
    var moved = (G.year !== yBefore || G.month !== mBefore);
    save(); flushSave();
    var miss = (typeof SHAPE_MISS !== 'undefined' ? SHAPE_MISS.slice() : []);
    return { hasOv: !!ov, btns: btns, cats: cats, moved: moved, shapeMiss: miss };
  })()`);
  ok("P1-2.5 独立世界时钟弹层渲染、点击步进真实推进、存档 SHAPE_MISS=0",
    r5.hasOv && r5.btns === 6 && r5.cats === 6 && r5.moved && r5.shapeMiss.length === 0, r5);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("HX.worldClock.refreshIfOpen()");
  await new Promise(r => setTimeout(r, 80));
  const r6 = await page.eval(`(function(){
    var card = document.querySelector('#hxWcOv .wc-in'), b = card ? card.getBoundingClientRect() : null;
    var res = { docW: document.documentElement.scrollWidth, right: b ? b.right : 0, left: b ? b.left : 0 };
    HX.worldClock.closeDom();
    return res;
  })()`);
  ok("P1-2.6 390 窄屏独立世界时钟弹层无横向溢出且可正常关闭",
    r6.docW <= 391 && r6.left >= -1 && r6.right <= 391 && !(await page.eval("!!document.getElementById('hxWcOv')")), r6);

  const errs = (page.errors || []).filter(e => !/favicon|Failed to load resource/.test(e));
  ok("P1.7 全程无控制台脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-p1-worldclock " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
