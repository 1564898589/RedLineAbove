// probe-p1-popstruct.mjs —— 0.93.159 第二阶段 P1：人口长期结构（18 个五岁组队列 + 城镇化/人力资本 + 省账联动）
// 用法：node _dev/cdp.mjs _dev/probe-p1-popstruct.mjs
let bad = 0, pass = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
}

export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov && window.HX && HX.popStruct");
  await page.waitFor("typeof rankUpdate==='function' && typeof manualSave==='function'");

  // 先推进一年，让 popStruct 完成首年生成（走正式年结链路或手动年推）
  const S = await page.eval(`(async function(){
    try {
      var G0 = window.G || G;
      HX.popStruct.yearTick(G);
      var P = G.popStruct;
      return { y: P.y, gy: G.year, nProv: Object.keys(P.prov).length, nat: P.nat, histLen: P.hist.length,
        natKeys: Object.keys(P.nat || {}) };
    } catch (e) { return { err: String(e), st: String(e && e.stack || "").slice(0, 300) }; }
  })()`);
  ok("P1S-1 首年推进生成各省与全国人口结构台账（全国年龄占比合计≈100、65+在合理区间）",
    !S.err && S.y === S.gy && S.nProv >= 10 && S.nat && S.histLen === 1
      && Math.abs(S.nat.c.reduce(function(a,b){return a+b;},0) - 100) < 0.05
      && S.nat.old65 > 5 && S.nat.old65 < 12 && S.nat.young14 > 15 && S.nat.young14 < 30, S);

  // 1) 纯函数守恒与确定性
  const F = await page.eval(`(function(){
    try {
      var c0 = [8,8,8,7,7,7,6,6,6,5,5,5,4,3,3,2,1,1];
      var a = HX.popStruct.stepCohort(c0, 2.1, 0.1), b = HX.popStruct.stepCohort(c0, 2.1, 0.1);
      var s = a.c.reduce(function(x,y){return x+y;}, 0);
      var errNat = Math.abs(a.natPct - (a.b - a.d)/10);
      var cInChanged = JSON.stringify(c0) !== JSON.stringify([8,8,8,7,7,7,6,6,6,5,5,5,4,3,3,2,1,1]);
      var same = JSON.stringify(a) === JSON.stringify(b);
      return { sum: s, errNat: errNat, same: same, cInChanged: cInChanged, b: a.b, d: a.d };
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("P1S-2 stepCohort 纯函数确定、不改入参、占比和≈100 且 b-d 与 natPct 恒等",
    !F.err && F.same && !F.cInChanged && Math.abs(F.sum - 100) < 0.01 && F.errNat < 1e-6, F);

  // 2) 生育分岔：30 年高 TFR vs 低 TFR
  const D = await page.eval(`(function(){
    try {
      var cH = HX.popStruct.INIT_C.slice(), cL = HX.popStruct.INIT_C.slice();
      var pH = 1, pL = 1;
      for (var y = 0; y < 30; y++) {
        var rH = HX.popStruct.stepCohort(cH, 2.4, 0.05*y), rL = HX.popStruct.stepCohort(cL, 1.3, 0.05*y);
        cH = rH.c; cL = rL.c; pH *= (1 + rH.natPct/100); pL *= (1 + rL.natPct/100);
      }
      var oH = HX.popStruct.stepCohort(cH, 2.4, 1.5).old65, oL = HX.popStruct.stepCohort(cL, 1.3, 1.5).old65;
      return { pH: pH, pL: pL, oH: oH, oL: oL };
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("P1S-3 30 年高生育累计人口高于低生育且老龄化占比更低", !D.err && D.pH > D.pL * 1.2 && D.oH < D.oL, D);

  // 3) 幂等与长期离线曲线（200 年）
  const L = await page.eval(`(function(){
    try {
      var P = HX.popStruct.ensure(G);
      HX.popStruct.yearTick(G);
      var snap1 = JSON.stringify(P);
      HX.popStruct.yearTick(G);
      var idem = JSON.stringify(P) === snap1;
      var gs = [];
      G.juris.prov.list.forEach(function(e){ if (!e.isNation) gs.push(HX.popStruct.growthOf(e.name)); });
      var allG = gs.every(function(v){ return typeof v === "number" && isFinite(v); });
      // 离线 200 年固定回落 TFR 轨迹
      var c = HX.popStruct.INIT_C.slice(), pop = 1, minO = 100, maxO = 0, prevO = 0, monoBad = 0, nan = 0;
      for (var y = 0; y < 200; y++) {
        var tfr = Math.max(1.94, 2.15 - 0.1142*Math.log(1 + y*0.15) - 0.008*(36.5 + 45.5*(1-Math.exp(-0.032*y)) - 36.5));
        var r = HX.popStruct.stepCohort(c, tfr, Math.min(0.45, 0.0045*y));
        c = r.c; pop *= (1 + r.natPct/100);
        if (!isFinite(pop) || c.some(function(v){return !isFinite(v);})) nan++;
        minO = Math.min(minO, r.old65); maxO = Math.max(maxO, r.old65);
        if (y > 15 && r.old65 < prevO - 1.5) monoBad++;
        prevO = r.old65;
      }
      return { idem: idem, allG: allG, pop200: pop, minO: minO, maxO: maxO, monoBad: monoBad, nan: nan };
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("P1S-4 yearTick 同年幂等、growthOf 全省有限数、200 年离线曲线无 NaN 且老龄化合理不爆",
    !L.err && L.idem && L.allG && L.nan === 0 && L.pop200 > 0.4 && L.pop200 < 3.0 && L.maxO > 17 && L.maxO < 40 && L.monoBad === 0, L);

  // 4) 省账 e.pop 与 popStruct natPct 联动（直接调 rankUpdate 验证，测后恢复现场）
  const R = await page.eval(`(function(){
    var origYear = G.year, origPS = JSON.stringify(G.popStruct);
    var origList = JSON.stringify(G.juris.prov.list);
    try {
      var beforePop = {};
      G.juris.prov.list.forEach(function(e){ beforePop[e.name] = e.pop; });
      G.year = origYear + 5;
      rankUpdate([]);
      var maxDiff = 0, nChecked = 0, py = G.popStruct.y;
      G.juris.prov.list.forEach(function(e){
        if (e.isNation) return;
        var g = HX.popStruct.growthOf(e.name);
        var exp = Math.round(Math.max(0, Math.min(1e9, beforePop[e.name] * (1 + g/100))) * 10) / 10;
        maxDiff = Math.max(maxDiff, Math.abs(e.pop - exp));
        nChecked++;
      });
      var natRow = G.juris.prov.list.filter(function(e){return e.isNation;})[0];
      var sumProv = 0; G.juris.prov.list.forEach(function(e){ if(!e.isNation) sumProv += e.pop; });
      var natDiff = natRow ? Math.abs(natRow.pop - Math.round(sumProv*10)/10) : 0;
      return { maxDiff: maxDiff, nChecked: nChecked, py: py, wantY: origYear + 5, natDiff: natDiff };
    } catch(e) { return { err: String(e), st: String(e && e.stack || "").slice(0, 250) }; }
    finally {
      G.year = origYear;
      G.juris.prov.list = JSON.parse(origList);
      G.popStruct = JSON.parse(origPS);
    }
  })()`);
  ok("P1S-5 rankUpdate 省级常住人口按队列自然增速更新且全国=Σ省，测后现场已恢复",
    !R.err && R.nChecked >= 10 && R.maxDiff <= 0.05 && R.py === R.wantY && R.natDiff < 0.2, R);

  // 5) 政策联动：在办 p_population + p_edu 提升生育率与人力资本
  const PL = await page.eval(`(function(){
    var origPS = JSON.parse(JSON.stringify(G.popStruct)), origYear = G.year;
    var origPol = G.policy ? G.policy.policies : null;
    try {
      if (!G.policy) G.policy = { policies: {} };
      var P0 = G.policy.policies || (G.policy.policies = {});
      // 基线（无测试政策）：先去掉在办生育/教育政策影响对比同一起点
      G.popStruct = JSON.parse(JSON.stringify(origPS)); G.year = origYear;
      for (var k = 1; k <= 3; k++) { G.year = origYear + k; HX.popStruct.yearTick(G); }
      var baseTfr = G.popStruct.nat.tfr, baseEdu = G.popStruct.nat.edu;

      G.popStruct = JSON.parse(JSON.stringify(origPS)); G.year = origYear;
      P0.__t_pop = { id: "p_population", name: "生育支持与青年就业", stage: "implementing" };
      P0.__t_edu = { id: "p_edu", name: "教育强国", stage: "implementing" };
      for (var j = 1; j <= 3; j++) { G.year = origYear + j; HX.popStruct.yearTick(G); }
      var polTfr = G.popStruct.nat.tfr, polEdu = G.popStruct.nat.edu;
      return { baseTfr: baseTfr, polTfr: polTfr, baseEdu: baseEdu, polEdu: polEdu };
    } catch(e){ return { err: String(e) }; }
    finally {
      G.year = origYear; G.popStruct = origPS;
      if (G.policy) G.policy.policies = origPol;
    }
  })()`);
  ok("P1S-6 在办生育/托育政策抬升 TFR、教育政策抬升人力资本",
    !PL.err && PL.polTfr > PL.baseTfr + 0.05 && PL.polEdu > PL.baseEdu + 0.3, PL);

  // 6) 地图面板渲染 + 不干扰城市人口表
  const U = await page.eval(`(function(){
    try {
      HX.popStruct.yearTick(G);
      var k = MAP_REGIONS.filter(function(p){ return (citiesOfProvince(p.k)||[]).length > 5; })[3].k;
      var prevScreen = G.screen;
      G.screen = 'map'; render(); mapPick(k); render();
      var t = document.body.innerText;
      var trs = document.querySelectorAll('.popst-tb:not(.ps-rank-tb) tbody tr').length;
      var rankTrs = document.querySelectorAll('.popst-tb.ps-rank-tb tbody tr').length;
      var cpTrs = document.querySelectorAll('.cp-tb tbody tr').length;
      var wantCp = liveCitiesOf(k).length;
      G.screen = prevScreen || 'main'; render();
      return { trs: trs, rankTrs: rankTrs, hasT: t.indexOf('人口结构与城镇化') >= 0 && t.indexOf('人力资本指数') >= 0 && t.indexOf('总和生育率') >= 0,
        cpTrs: cpTrs, wantCp: wantCp, d: mapSelGet ? mapSelGet().d : -1 };
    } catch(e){ return { err: String(e), st: String(e && e.stack || "").slice(0, 250) }; }
  })()`);
  ok("P1S-7 地图省层渲染人口结构面板（7 行指标 + 分榜表 ≥1 行）且城市人口流向表行数不变",
    !U.err && U.trs === 7 && U.rankTrs >= 1 && U.hasT && U.cpTrs === U.wantCp, U);

  // 7) 存档往返一致 + SAVE_DEFAULTS/SHAPE 覆盖
  const SV = await page.eval(`(function(){
    try {
      var beforeY = G.popStruct.y, beforeProv = JSON.stringify(G.popStruct.prov), beforeHist = G.popStruct.hist.length;
      manualSave(); G = null; location.hash = '#/start'; continueGame();
      var P2 = G && G.popStruct;
      return { okLoad: !!P2, sameY: P2 && P2.y === beforeY, sameProv: P2 && JSON.stringify(P2.prov) === beforeProv,
        sameHist: P2 && P2.hist.length === beforeHist,
        defOk: !!(typeof SAVE_DEFAULTS !== "undefined" && SAVE_DEFAULTS.popStruct),
        miss: (typeof SHAPE_MISS !== "undefined" ? SHAPE_MISS.indexOf("popStruct") : -1) };
    } catch(e){ return { err: String(e) }; }
  })()`);
  ok("P1S-8 存档读回后队列结构与历史页一致，登记进 SAVE_DEFAULTS 且无 SHAPE_MISS",
    !SV.err && SV.okLoad && SV.sameY && SV.sameProv && SV.sameHist && SV.defOk && SV.miss < 0, SV);

  console.log("SUMMARY " + pass + "/" + (pass + bad));
  if (bad > 0) process.exitCode = 1;
}
