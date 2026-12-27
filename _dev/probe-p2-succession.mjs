// 0.93.140「薪传」（P2-1）探针：门生接续、自由附身、退场观世与 UI/存档形状
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); }
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',940201,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && HX.succession && typeof HX.succession.discipleQuote==='function' && typeof HX.succession.possessQuote==='function'");

  // 1) 门生接续（在世交班）：建门生边 + 门生自身人脉边 + 旧主旧部边，验证身份/关系/家产/家庭
  const r1 = await page.eval(`(function(){
    startGame('county', 940201, 'P06'); G.queue = []; G.conn = 60; G.age = 55;
    if (!G.world.bonds) G.world.bonds = [];
    var ns = G.world.npcs.filter(function(n){ return n && n.alive!==false && n.status==='active' && n.age>=26 && n.age<=46 && (n.tier==='town'||n.tier==='county'||n.tier==='city') && !n.close && !n.fixed && !n.villain && !n.hist; });
    var n = ns[0];
    var ownAlly = ns.filter(function(x){ return x.id!==n.id && x.id!==n.jur; })[1] || ns[1];
    var oldAlly = ns.filter(function(x){ return x.id!==n.id && x.id!==ownAlly.id; })[2] || ns[2];
    addBond(PC_ID, n.id, 'patron', 0.85, '亲手提拔');
    addBond(n.id, ownAlly.id, 'ally', 0.8, '同窗');
    addBond(PC_ID, oldAlly.id, 'ally', 0.8, '旧部');
    G.wealth = { v:1, init:1, cash: 999999, demand: 0, deposits: [], plans: [], funds: [], bonds: [], loans: [], ledger: [], hist: [], market:{funds:{},plans:{}}, credit:{score:720}, salary:{last:''}, stat:{}, ui:null };
    G.estate = { houses: [{ id: 'h1' }], cars: [] };
    if (G.stock) G.stock.hold = { x: { sh: 100, cost: 1000 } };
    var q30 = null; G.age = 30; q30 = HX.succession.discipleQuote(G, n.id);
    G.age = 55;
    var q = HX.succession.discipleQuote(G, n.id);
    var before = { name: n.name, gender: n.gender, age: n.age, npcId: n.id, ownAlly: ownAlly.id, oldAlly: oldAlly.id };
    var sr = HX.succession.succeedAsDisciple(G, n.id);
    var D = HX.succession.ensure(G);
    var bondOwn = (G.world.bonds || []).filter(function(b){ return (b.a===PC_ID && b.b===before.ownAlly) || (b.b===PC_ID && b.a===before.ownAlly); })[0];
    var bondOld = (G.world.bonds || []).filter(function(b){ return (b.a===PC_ID && b.b===before.oldAlly) || (b.b===PC_ID && b.a===before.oldAlly); })[0];
    return {
      q30ok: q30.ok, q30err: q30.err, qok: q.ok, qerr: q.err || '', q: q, sr: sr,
      name: G.pcName, gender: G.gender, age: G.age, rank: G.rank, ended: G.ended, gen: D.gen,
      ancMode: D.ancestors.length ? D.ancestors[D.ancestors.length-1].mode : '', ancNpc: D.ancestors.length ? D.ancestors[D.ancestors.length-1].npcId : '',
      npcStillThere: (G.world.npcs || []).some(function(x){ return x && x.id === before.npcId; }),
      bondNpcLeft: (G.world.bonds || []).some(function(b){ return b.a === before.npcId || b.b === before.npcId; }),
      relNpcLeft: !!(G.rel && G.rel[before.npcId]),
      ownRel: G.rel && G.rel[before.ownAlly] ? G.rel[before.ownAlly].trust : null,
      oldRel: G.rel && G.rel[before.oldAlly] ? G.rel[before.oldAlly].trust : null,
      bondOwnW: bondOwn ? bondOwn.w : null, bondOldW: bondOld ? bondOld.w : null,
      wealth: G.wealth, estate: G.estate, hold: G.stock && G.stock.hold ? Object.keys(G.stock.hold).length : -1,
      parentRel: G.fam && G.fam.parents && G.fam.parents[0] ? G.fam.parents[0].rel : '',
      histN: (G.history || []).length, histLast: (G.history || [])[G.history.length-1]
    };
  })()`);
  ok("P2-1.1 在世交班须年满 50 岁；门生报价/接续成功且身份为门生本人、世界时间不回退、门生从名册移出",
    r1.q30ok === false && r1.qok === true && r1.sr && r1.sr.ok && r1.name === r1.q.name && r1.gender === r1.q.gender
    && r1.age === r1.q.age && r1.rank === r1.q.startRank && r1.ended === null && r1.gen === 2
    && r1.ancMode === "disciple" && r1.ancNpc === r1.q.npcId && r1.npcStillThere === false && r1.bondNpcLeft === false && r1.relNpcLeft === false,
    { q30: r1.q30err, qerr: r1.qerr, q: r1.q, sr: r1.sr, name: r1.name, age: r1.age, rank: r1.rank, gen: r1.gen, ancMode: r1.ancMode });
  ok("P2-1.2 门生自身人脉转为玩家边、旧部按 50% 折算、家产/房产/股票清空、家庭以恩师为长辈且保留本人履历",
    r1.bondOwnW >= 0.7 && r1.bondOldW >= 0.35 && r1.bondOldW <= 0.45 && r1.ownRel >= 50 && r1.oldRel >= 25
    && r1.wealth === null && r1.estate === null && r1.hold === 0 && r1.parentRel === "恩师" && r1.histN >= 1 && r1.histLast && r1.histLast.title === r1.q.startTitle,
    { bondOwnW: r1.bondOwnW, bondOldW: r1.bondOldW, ownRel: r1.ownRel, oldRel: r1.oldRel, wealth: r1.wealth, estate: r1.estate, hold: r1.hold, parentRel: r1.parentRel, histN: r1.histN });

  // 2) 退休后被倒查：门生接续走问责受限档（起点降一级且封顶 4、人脉系数 22%）
  const r2 = await page.eval(`(function(){
    startGame('county', 940202, 'P06'); G.queue = []; G.conn = 60; G.age = 55;
    if (!G.world.bonds) G.world.bonds = [];
    var ns = G.world.npcs.filter(function(n){ return n && n.alive!==false && n.status==='active' && n.age>=28 && n.age<=46 && (n.tier==='county'||n.tier==='city'); });
    var n = ns[0]; if (!n) return { noNpc: true };
    addBond(PC_ID, n.id, 'patron', 0.85, '亲手提拔');
    var qLive = HX.succession.discipleQuote(G, n.id);
    endGame('retire_invest', '退休后被倒查', false);
    var qRev = HX.succession.discipleQuote(G, n.id);
    return { okLive: qLive.ok, liveRank: qLive.startRank, okRev: qRev.ok, revRank: qRev.startRank, tier: qRev.disgraceTier, relScale: qRev.relScale };
  })()`);
  ok("P2-1.3 退休后被倒查（review）门生接续：人脉系数 22%、起点较原职降一级且封顶 4",
    r2.okRev === true && r2.tier === "review" && r2.relScale === 0.22 && r2.revRank <= Math.max(0, r2.liveRank - 1) && r2.revRank <= 4,
    r2);

  // 3) 自由附身：落幕后从世界人物选一人，保留其自身身份/职级/履历，不承前尘家产
  const r3 = await page.eval(`(function(){
    startGame('county', 940203, 'P06'); G.queue = [];
    G.wealth = { v:1, init:1, cash: 888888, demand: 0, deposits: [], plans: [], funds: [], bonds: [], loans: [], ledger: [], hist: [], market:{funds:{},plans:{}}, credit:{score:720}, salary:{last:''}, stat:{}, ui:null };
    G.estate = { houses: [{ id: 'h1' }], cars: [] };
    if (G.stock) G.stock.hold = { x: { sh: 50, cost: 500 } };
    if (!G.world.bonds) G.world.bonds = [];
    endGame('revere', '离任', true);
    var cands = HX.succession.possessCandidates(G);
    var n = cands[0];
    if (!n) return { noCand: true, cands: 0 };
    addBond(PC_ID, n.id, 'kin', 0.9, '亲属');
    var q = HX.succession.possessQuote(G, n.id);
    var before = { id: n.id, name: n.name, gender: n.gender, age: n.age, title: n.title, place: n.place };
    var sr = HX.succession.succeedAsNpc(G, n.id);
    var D = HX.succession.ensure(G);
    return { cands: cands.length, qok: q.ok, qerr: q.err || '', q: q, sr: sr, before: before, name: G.pcName, gender: G.gender, age: G.age, rank: G.rank,
      ended: G.ended, gen: D.gen, ancMode: D.ancestors.length ? D.ancestors[D.ancestors.length-1].mode : '',
      npcStill: (G.world.npcs || []).some(function(x){ return x && x.id === before.id; }),
      wealth: G.wealth, estate: G.estate, hold: G.stock && G.stock.hold ? Object.keys(G.stock.hold).length : -1,
      parentRel: G.fam && G.fam.parents && G.fam.parents[0] ? G.fam.parents[0].rel : '',
      histLast: (G.history || [])[G.history.length-1] };
  })()`);
  ok("P2-1.4 自由附身：落幕后候选非空、身份/职级/履历取自被附身人物、从名册移出、不承家产、家庭记为前任",
    r3.qok === true && r3.sr && r3.sr.ok && r3.name === r3.before.name && r3.gender === r3.before.gender
    && r3.age === r3.before.age && r3.rank === r3.q.startRank && r3.ended === null && r3.gen === 2 && r3.ancMode === "possess"
    && r3.npcStill === false && r3.wealth === null && r3.estate === null && r3.hold === 0 && r3.parentRel === "前任"
    && r3.histLast && r3.histLast.title === r3.q.startTitle,
    { cands: r3.cands, qerr: r3.qerr, sr: r3.sr, name: r3.name, age: r3.age, rank: r3.rank, gen: r3.gen, ancMode: r3.ancMode, wealth: r3.wealth, parentRel: r3.parentRel });

  // 4) 退场观世：世界时钟在终局状态下仍可推进，观世者年龄/健康与终局态不被改写
  const r4 = await page.eval(`(function(){
    startGame('county', 940204, 'P06'); G.queue = [];
    endGame('revere', '离任', true);
    var q0 = HX.succession.observeQuote(G);
    var e0 = HX.succession.enterObserve(G);
    var W = HX.worldClock.ensure(G);
    W.watch = { succession:false, war:false, crisis:false, politics:false, economy:false, ending:true };
    var y0 = absYear(), mo0 = G.month, age0 = G.age, hp0 = G.stats.health, ended0 = G.ended;
    var s1 = HX.worldClock.step(G, 'month');
    var mo1 = G.month, y1 = absYear();
    var s12 = HX.worldClock.step(G, 'year');
    return { q0ok: q0.ok, eok: e0.ok, on: !!(G.observe && G.observe.on), y0: y0, mo0: mo0, mo1: mo1, y1: y1,
      y2: absYear(), s1: s1, s12: s12, ageSame: G.age === age0, hpSame: G.stats.health === hp0, endedSame: G.ended === ended0,
      observeEnded: G.observe && G.observe.ended };
  })()`);
  ok("P2-1.5 退场观世：观世状态可被世界时钟推进 1 月/1 年，终局态与观世者年龄健康保持不变",
    r4.q0ok === true && r4.eok === true && r4.on === true && r4.s1 && r4.s1.ok && r4.s1.advancedMo === 1 && r4.mo1 !== r4.mo0
    && r4.s12 && r4.s12.ok && r4.s12.advancedMo >= 12 && r4.y2 === r4.y1 + 1 && r4.ageSame === true && r4.hpSame === true && r4.endedSame === true,
    { q0: r4.q0ok, eok: r4.eok, on: r4.on, s1: r4.s1, s12: r4.s12, y0: r4.y0, y1: r4.y1, y2: r4.y2, ageSame: r4.ageSame, hpSame: r4.hpSame, endedSame: r4.endedSame });

  // 5) 观世后再附身/门生接续：清掉 observe，回到正常游戏态
  const r5 = await page.eval(`(function(){
    var cands = HX.succession.possessCandidates(G);
    var n = cands[0];
    var sr = n ? HX.succession.succeedAsNpc(G, n.id) : { ok:false, err:'no cand' };
    return { sr: sr, observe: G.observe, ended: G.ended, name: G.pcName };
  })()`);
  ok("P2-1.6 观世后仍可选择自由附身续行，接续后清空观世标记并回到在任态",
    r5.sr && r5.sr.ok && r5.observe === null && r5.ended === null && r5.name === r5.sr.name, r5);

  // 6) UI 与存档形状
  const r6 = await page.eval(`(function(){
    startGame('county', 940205, 'P06'); G.queue = [];
    if (!G.world.bonds) G.world.bonds = [];
    var n = G.world.npcs.filter(function(x){ return x && x.alive!==false && x.status==='active' && x.age>=25 && x.age<=45 && (x.tier==='town'||x.tier==='county'); })[0];
    addBond(PC_ID, n.id, 'patron', 0.8, '亲手提拔');
    endGame('revere', '离任', true);
    var ec = HX.succession.endingCardHtml();
    var bh = HX.succession.bodyHtml();
    var opened = HX.succession.openDom();
    var ov = !!document.getElementById('hxSuccOv');
    HX.succession.closeDom();
    HX.succession.enterObserve(G);
    checkSaveShape();
    return { ecObserve: ec.indexOf('退场观世') >= 0, bhDisc: bh.indexOf('门生接续') >= 0, bhPoss: bh.indexOf('自由附身') >= 0,
      bhDiscBtn: bh.indexOf('succ-disciple') >= 0, bhPossBtn: bh.indexOf('succ-possess') >= 0, bhObsBtn: bh.indexOf('succ-observe') >= 0,
      opened: opened, ov: ov, shapeMiss: SHAPE_MISS.slice(), hasObsDefault: Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, 'observe') };
  })()`);
  ok("P2-1.7 结局卡片/接续弹层含门生、附身、退场观世入口，存档形状检查无漏登记字段",
    r6.ecObserve && r6.bhDisc && r6.bhPoss && r6.bhDiscBtn && r6.bhPossBtn && r6.bhObsBtn && r6.opened && r6.ov && r6.hasObsDefault && r6.shapeMiss.indexOf('observe') < 0,
    r6);

  console.log("SUMMARY probe-p2-succession " + pass + "/" + (pass + fail));
}
