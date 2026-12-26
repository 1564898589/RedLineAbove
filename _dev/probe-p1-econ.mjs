// 0.93.137「景气」（P1-1）探针：宏观景气周期与通胀/失业解钉、国内企业破产 8 年出清与持续创业、股市退市释名额与单调上市序号、成熟期物价锚定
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',930401,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && HX.macro && typeof HX.macro.cycle==='function' && HX.economy && HX.stock");

  // 1. 宏观景气周期（30 年）：周期相位切换、通胀与失业率真实波动（不再钉死）、潜在增速不落入负不动点
  const r1 = await page.eval(`(function(){
    startGame('county', 930401, 'P06'); G.queue = []; G.ended = null;
    var phases = {}, infs = [], us = [], reals = [], cpiEnd = 0;
    for (var i = 0; i < 30; i++) {
      G.year++; G.age = 35; G.ended = null;
      HX.economy.tickYear(G.juris, G.seed, G.year, mulberry32, {
        activityYear: G.year, activityAbsYear: absYear(),
        cycleWave: HX.macro.cycle(G).wave
      });
      HX.macro.yearTick(G);
      var nat = HX.macro.ensure(G).nation;
      var cyc = HX.macro.cycle(G);
      phases[cyc.phase] = (phases[cyc.phase] || 0) + 1;
      infs.push(nat.inflation);
      us.push(nat.unemployment);
      reals.push(HX.macro.potential(G).real);
      cpiEnd = nat.cpi;
    }
    var infSpan = Math.round((Math.max.apply(null, infs) - Math.min.apply(null, infs)) * 100) / 100;
    var uSpan = Math.round((Math.max.apply(null, us) - Math.min.apply(null, us)) * 100) / 100;
    var realMin = Math.min.apply(null, reals), realMax = Math.max.apply(null, reals);
    return { phaseN: Object.keys(phases).length, phases: phases, infSpan: infSpan, uSpan: uSpan, realMin: realMin, realMax: realMax, cpiEnd: cpiEnd };
  })()`);
  ok("P1-1.1 30 年宏观周期：出现 ≥3 种相位、通胀跨度 ≥2.2%、失业率跨度 ≥1.8%、潜在实际增速不锁死负值",
    r1.phaseN >= 3 && r1.infSpan >= 2.2 && r1.uSpan >= 1.8 && r1.realMin > -1.0 && r1.realMax >= 3.0, r1);

  // 2. 国内企业破产满 8 年出清 + 近 7 年保留 + 持续新设
  const r2 = await page.eval(`(function(){
    startGame('county', 930402, 'P06'); G.queue = [];
    HX.economy.ensurePools(G.juris);
    var row = G.juris.prov.list.filter(function(e){ return !e.isNation && e.name === WORLD.province; })[0]
           || G.juris.prov.list.filter(function(e){ return !e.isNation && e.enterprises && e.enterprises.length; })[0];
    // 注入 12 家 10 年前破产的僵尸企业 + 2 家 2 年前破产企业
    var sample = JSON.parse(JSON.stringify(row.enterprises[0]));
    for (var k = 0; k < 12; k++) {
      var z = JSON.parse(JSON.stringify(sample));
      z.id = 'zold_' + k; z.name = '僵尸旧企' + k; z.status = 'bankrupt'; z.stage = 'bankrupt'; z.bankruptcyYear = G.year - 10;
      row.enterprises.push(z);
    }
    for (var j = 0; j < 2; j++) {
      var rz = JSON.parse(JSON.stringify(sample));
      rz.id = 'znew_' + j; rz.name = '近破企业' + j; rz.status = 'bankrupt'; rz.stage = 'bankrupt'; rz.bankruptcyYear = G.year - 2;
      row.enterprises.push(rz);
    }
    G.year += 1;
    HX.economy.tickYear(G.juris, G.seed, G.year, mulberry32, { activityYear: G.year, activityAbsYear: absYear(), cycleWave: 0.6 });
    var oldLeft = row.enterprises.filter(function(x){ return /^zold_/.test(x.id); }).length;
    var recentLeft = row.enterprises.filter(function(x){ return /^znew_/.test(x.id); }).length;
    var archived = row.ledger ? (row.ledger.archivedClosed || 0) : 0;
    var activeN = row.enterprises.filter(function(x){ return x.status === 'active'; }).length;
    return { oldLeft: oldLeft, recentLeft: recentLeft, archived: archived, activeN: activeN };
  })()`);
  ok("P1-1.2 国内企业破产满 8 年出清热池（12→0）、近期破产保留（2）且在营企业保持活跃",
    r2.oldLeft === 0 && r2.recentLeft === 2 && r2.archived === 12 && r2.activeN >= 6, r2);

  // 3. 股市退市满 4 年释放名额 + 单调上市序号无冲突 + 新股持续挂牌
  const r3 = await page.eval(`(function(){
    startGame('county', 930403, 'P06'); G.queue = [];
    // 先跑 3 年经济让省内企业进入成长/成熟盈利期，并激活股市初始 11 家标的
    for (var y0 = 0; y0 < 3; y0++) { G.year++; HX.economy.tickYear(G.juris, G.seed, G.year, mulberry32, { activityYear: G.year, activityAbsYear: absYear(), cycleWave: 0.5 }); }
    HX.stock.tick(G);
    var S = HX.stock.ensure(G);
    // 填满至 18 家，并将其中 3 家标记为 5 年前退市（无持仓）
    var baseCo = JSON.parse(JSON.stringify(S.listed[0]));
    var dupSeq = 900;
    while (S.listed.length < 18) {
      var seq = ++dupSeq;
      var dup = JSON.parse(JSON.stringify(baseCo));
      dup.id = 'IP' + seq; dup.code = '东字 ' + ('000' + seq).slice(-4); dup.name = '测试企' + seq; dup.entId = '';
      S.listed.push(dup);
      S.px[dup.id] = dup.px0; S.eps[dup.id] = dup.eps0; S.rev[dup.id] = 10000; S.hist[dup.id] = [dup.px0]; S.ohlc[dup.id] = [[dup.px0,dup.px0,dup.px0,dup.px0,0]];
    }
    for (var d = 0; d < 3; d++) {
      var cid = S.listed[d].id;
      S.status[cid] = 'delisted';
      S.delistedAbs = S.delistedAbs || {};
      S.delistedAbs[cid] = Math.max(1, S.lastAbs - 60);
    }
    // 推进 6 年（72 个月），让股市完成归档释名额 + 新股 IPO
    var idsBefore = S.listed.map(function(c){ return c.id; });
    for (var m = 0; m < 72; m++) {
      G.month++; if (G.month > 12) { G.month = 1; G.year++; }
      HX.stock.tick(G);
    }
    var idsAfter = S.listed.map(function(c){ return c.id; });
    var uniqIds = Object.create(null); idsAfter.forEach(function(id){ uniqIds[id] = 1; });
    var newIpos = idsAfter.filter(function(id){ return idsBefore.indexOf(id) < 0; });
    var actN = S.listed.filter(function(c){ return S.status[c.id] !== 'delisted'; }).length;
    return {
      arcN: (S.delistedArc || []).length,
      listedSeq: S.listedSeq,
      newIpos: newIpos,
      actN: actN,
      noDup: Object.keys(uniqIds).length === idsAfter.length
    };
  })()`);
  ok("P1-1.3 股市退市满 4 年无持仓标的归档至 delistedArc、单调上市序号递增无冲突、在市名额释放并迎来新 IPO",
    r3.arcN >= 3 && r3.listedSeq >= 29 && r3.newIpos.length >= 1 && r3.actN >= 16 && r3.noDup, r3);

  // 4. 高 CPI 成熟期物价锚定验证（CPI > 240 时通胀自动收敛抑制指数发散）
  const r4 = await page.eval(`(function(){
    startGame('county', 930404, 'P06'); G.queue = [];
    var M = HX.macro.ensure(G);
    M.prov[WORLD.province].cpi = 600;
    M.prov[WORLD.province].inflation = 3.5;
    G.year += 5;
    HX.macro.yearTick(G);
    var infAfter = HX.macro.ensure(G).prov[WORLD.province].inflation;
    return { infAfter: infAfter };
  })()`);
  ok("P1-1.4 成熟期高 CPI（600）触发通胀收敛锚定（< 2.5%），避免百年物价数百万倍爆炸",
    r4.infAfter < 2.5, r4);

  const errs = (page.errors || []).filter(e => !/favicon|Failed to load resource/.test(e));
  ok("P1-1.5 全程无控制台脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-p1-econ " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
