// 0.93.143「答卷」（P2 余项）探针：任期剧本「一任主政 · 十年答卷」模式、责任状、逐年进度、届末考评与留任/退场
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1000)); }
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // 0) 入局模式块含第四种模式，pickMode 可切换并落进存档
  const r0 = await page.eval(`(function(){
    var html = modeBlockHtml();
    pickMode('term'); var t = _modePick, save = modePickForSave();
    pickMode('standard'); var back = _modePick, save2 = modePickForSave();
    return { html: html, t: t, save: save, back: back, save2: save2 };
  })()`);
  ok("P2-TQ.1 入局模式块含「任期剧本」，pickMode('term') 可选中并写入存档、可切回标准",
    r0.html.indexOf("任期剧本") >= 0 && r0.t === "term" && r0.save === "term" && r0.back === "standard" && r0.save2 === "standard", r0);

  // 1) 任期剧本开局：playMode=term、责任状基线四项齐备、标准模式不受影响
  const r1 = await page.eval(`(function(){
    startGame('county', 960101, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    var Q = G.termQuest;
    var base = Q ? Q.base : null;
    var mode0 = G.playMode, log0 = (G.log || []).some(function(x){ return String(x && (x.text || x.t || x.txt || x.m || "")).indexOf("任期剧本") >= 0; });
    startGame('county', 960102, 'P06'); G.queue = [];
    var std = { mode: G.playMode, tq: G.termQuest };
    return { mode: mode0, years: Q && Q.years, base: base, done: Q && Q.done, hist: Q && Q.hist.length,
      log: log0, std: std };
  })()`);
  ok("P2-TQ.2 任期剧本开局：playMode=term、十年责任状基线取自开局辖区账、日志留痕；标准模式无责任状",
    r1.mode === "term" && r1.years === 10 && r1.done === false && r1.hist === 0
    && r1.base && typeof r1.base.economy === "number" && typeof r1.base.livelihood === "number" && typeof r1.base.safety === "number" && typeof r1.base.finance === "number" && typeof r1.base.debt === "number"
    && r1.std.mode === "standard" && r1.std.tq === null, r1);

  // 2) 逐年进度与达标判定：把辖区账抬到达标线，逐年 tickYear，满 10 年自动考评
  const r2 = await page.eval(`(function(){
    startGame('county', 960103, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    var Q = G.termQuest, b = Q.base;
    var reps = [];
    for (var i = 0; i < 8; i++) {
      G.year = i + 2;
      G.local.economy = Math.min(95, b.economy + 5 * (i + 1) / 8);
      G.local.livelihood = Math.min(95, b.livelihood + 12 * (i + 1) / 8);
      G.local.safety = Math.min(95, b.safety + 10 * (i + 1) / 8);
      G.local.finance = Math.min(95, b.finance + 3 * (i + 1) / 8);
      G.local.debt = b.debt;
      HX.termQuest.tickYear(G, reps);
    }
    var mid = { done: Q.done, hist: Q.hist.length, lastScore: Q.hist[Q.hist.length - 1].score, rep: reps[reps.length - 1] };
    G.local.economy = Math.min(95, b.economy + 6);
    G.local.livelihood = Math.min(95, b.livelihood + 14);
    G.local.safety = Math.min(95, b.safety + 12);
    G.local.finance = Math.min(95, b.finance + 4);
    G.local.debt = b.debt;
    G.year = 10;
    var st0 = JSON.parse(JSON.stringify(G.stats));
    HX.termQuest.tickYear(G, reps);
    var res = Q.result;
    return { mid: mid, done: Q.done, res: res, rep2: reps[reps.length - 1], hist: Q.hist.length,
      st0: st0, st1: G.stats, log: (G.log || []).map(function(x){ return String(x && (x.text || x.t || x.txt || x.m || "")); }).join("|"),
      ann: (G.annals || []).map(function(x){ return String(x && (x.text || x.t || x.txt || x.m || "")); }).join("|") };
  })()`);
  ok("P2-TQ.3 逐年记账：9 年末未考评、进度与年报文案逐年入账，第 10 年自动考评「优秀」并加属性、留日志与编年",
    r2.mid.done === false && r2.mid.hist === 8 && r2.mid.lastScore >= 90 && /任期责任状：第 9 年 \/ 10 年/.test(r2.mid.rep || "")
    && r2.done === true && r2.res && r2.res.grade === "优秀" && r2.res.score >= 90 && r2.res.okN === 4
    && r2.st1.achievement >= r2.st0.achievement && r2.st1.trust >= r2.st0.trust
    && r2.log.indexOf("任期届满考评：优秀") >= 0 && r2.ann.indexOf("任期考评") >= 0
    && /任期届满考评：优秀/.test(r2.rep2 || ""), { mid: r2.mid, res: r2.res, rep2: r2.rep2 });

  // 3) 未达标与底线：账面不动 -> 不称职档位；触底线（落马/纪律关注过重）-> 直接不称职
  const r3 = await page.eval(`(function(){
    startGame('county', 960104, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    var Q = G.termQuest;
    G.year = 11; HX.termQuest.tickYear(G, []);
    var low = Q.result;
    startGame('county', 960105, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    var Q2 = G.termQuest, b = Q2.base;
    G.local.economy = b.economy + 8; G.local.livelihood = b.livelihood + 16; G.local.safety = b.safety + 14; G.local.finance = b.finance + 6;
    G.hidden.discipline = 85;
    G.year = 11; HX.termQuest.tickYear(G, []);
    var bad = Q2.result;
    return { low: low, bad: bad };
  })()`);
  ok("P2-TQ.4 未达标按分档考评、触底线（纪律关注过重）直接判不称职",
    r3.low && r3.low.grade === "不称职" && r3.low.score < 55 && r3.low.okN === 0 && r3.low.items.length === 4
    && r3.bad && r3.bad.grade === "不称职" && r3.bad.score >= 90, { low: r3.low, bad: r3.bad });

  // 4) 提前考评：任内满两年才可申请；考评后可继续留任 / 就此退场
  const r4 = await page.eval(`(function(){
    startGame('county', 960106, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    G.year = 1; var q1 = HX.termQuest.earlyQuote(G);
    G.year = 3; var q3 = HX.termQuest.earlyQuote(G);
    var r = HX.termQuest.settleDom();
    var htmlDone = HX.termQuest.bodyHtml(G);
    var navDone = HX.termQuest.navDesc(G);
    var cont = HX.termQuest.continueDom();
    var Q = G.termQuest;
    var htmlCont = HX.termQuest.bodyHtml(G);
    return { q1: q1, q3: q3, r: r, htmlDone: htmlDone, navDone: navDone, cont: cont, continued: Q.continued,
      htmlCont: htmlCont, navHot: HX.termQuest.navHot(G), badge: HX.termQuest.navBadge(G) };
  })()`);
  ok("P2-TQ.5 提前考评仅任内满两年开放；考评后答卷可查、可继续留任且保留记录",
    r4.q1.ok === false && /满两年/.test(r4.q1.err || "") && r4.q3.ok === true
    && r4.r && r4.r.grade && r4.htmlDone.indexOf("届末考评") >= 0 && r4.htmlDone.indexOf("继续留任") >= 0
    && r4.navDone.indexOf("届末考评") >= 0 && r4.cont.ok === true && r4.continued === true
    && r4.htmlCont.indexOf("已选择继续留任") >= 0 && r4.navHot === false, r4);

  // 5) 就此退场：按平稳退休落幕
  const r5 = await page.eval(`(function(){
    startGame('county', 960107, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    G.year = 11; HX.termQuest.tickYear(G, []);
    var ret = HX.termQuest.retireDom();
    return { ret: ret, ended: G.ended, reason: G.endReason };
  })()`);
  ok("P2-TQ.6 考评后选择「就此退场」按退休落幕并写明任期届满",
    r5.ret.ok === true && r5.ended === "retire" && /十年任期届满/.test(r5.reason || ""), r5);

  // 6) 真跑十年：任期剧本模式走完整模拟十年，yearEnd 自动记账并在第 10 年考评
  const r6 = await page.eval(`(function(){
    var out = simSandbox(function(){
      startGame('county', 777001, 'P06', null, null, null, null, null, 'term');
      simDrainUi();
      var rep = simRunYears(10, { persona: 'balanced' });
      return { ended: rep.ended, rank: rep.rankEnd, Q: G.termQuest ? { done: G.termQuest.done, hist: G.termQuest.hist.length, res: G.termQuest.result } : null };
    });
    return out;
  })()`);
  ok("P2-TQ.7 任期剧本真跑十年：模拟走完不崩、第 10 年自动生成考评结果",
    r6 && r6.Q && r6.Q.done === true && r6.Q.hist >= 9 && r6.Q.res && !!r6.Q.res.grade, r6);

  // 7) 存档形状与旧档迁移：SAVE_DEFAULTS 登记 termQuest，旧档缺栏补 null；读档保留责任状
  const r7 = await page.eval(`(function(){
    checkSaveShape();
    var miss = SHAPE_MISS.filter(function(x){ return x === 'termQuest'; });
    var hasDef = Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, 'termQuest');
    startGame('county', 960108, 'P06', null, null, null, null, null, 'term'); G.queue = [];
    G.year = 4; HX.termQuest.tickYear(G, []);
    var snap = JSON.parse(JSON.stringify({ base: G.termQuest.base, hist: G.termQuest.hist.length }));
    delete G.termQuest;
    migrateSaveData();
    var after = G.termQuest;
    G.playMode = 'standard';
    return { miss: miss, hasDef: hasDef, snap: snap, after: after };
  })()`);
  ok("P2-TQ.8 SAVE_DEFAULTS 登记 termQuest 且无漏项；旧档缺栏补 null，不破坏标准模式",
    r7.miss.length === 0 && r7.hasDef === true && r7.after === null && r7.snap && r7.snap.hist === 1, r7);

  // 8) 入局向导端到端：选任期剧本按印入局
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r8 = await page.eval(`(function(){
    _startStep = 0;
    var html = startStepBodyHtml('P06');
    pickMode('term');
    enterGameWithPlace('P06', 'county');
    return { hasMode: html.indexOf("任期剧本") >= 0, mode: G && G.playMode, hasQ: !!(G && G.termQuest && G.termQuest.base) };
  })()`);
  ok("P2-TQ.9 入局向导端到端：第一屏可选任期剧本，按印入局后生效并带责任状",
    r8.hasMode && r8.mode === "term" && r8.hasQ, r8);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
