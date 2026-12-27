// 0.93.145「百年」（P2 余项·长篇与沙盒深化）探针：世界时钟 5/10 年快进、遇大事暂停、30 年观世存读档往返、列国多极均衡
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

  // D1 世界时钟弹层按钮：3/5/10 年
  const r1 = await page.eval(`(function(){
    startGame('county', 962001, 'P06'); G.queue = [];
    var h = HX.worldClock.bodyHtml();
    return { y3: h.indexOf('data-mo="36"') >= 0, y5: h.indexOf('data-mo="60"') >= 0, y10: h.indexOf('data-mo="120"') >= 0,
      t5: h.indexOf('快进 5 年') >= 0, t10: h.indexOf('快进 10 年') >= 0 };
  })()`);
  ok("P2-DP.1 世界时钟弹层含「快进 5 年」「快进 10 年」按钮（data-mo 60 / 120）",
    r1.y3 && r1.y5 && r1.y10 && r1.t5 && r1.t10, r1);

  // D2 快进 5 年 / 10 年真实推进 60 / 120 个月（关闭全部大事暂停）
  const r2 = await page.eval(`(function(){
    startGame('county', 962002, 'P06'); G.queue = [];
    G.observe = { on: true, ended: 'retire', endReason: '探针' }; G.ended = 'retire';
    var W = HX.worldClock.ensure(G);
    Object.keys(W.watch).forEach(function(k){ W.watch[k] = false; });
    var y0 = absYear();
    var a = HX.worldClock.ffDom({ getAttribute: function(){ return '60'; } });
    var y1 = absYear();
    var b = HX.worldClock.ffDom({ getAttribute: function(){ return '120'; } });
    var y2 = absYear();
    return { a: a, y0: y0, y1: y1, b: b, y2: y2, age: G.age, ended: G.ended };
  })()`);
  ok("P2-DP.2 快进 5 年推进 60 个月、快进 10 年推进 120 个月，观世者年龄与终局态保持不变",
    r2.a && r2.a.ok === true && r2.a.advancedMo === 60 && r2.y1 - r2.y0 === 5
    && r2.b && r2.b.ok === true && r2.b.advancedMo === 120 && r2.y2 - r2.y1 === 10
    && r2.age === 25 && r2.ended === "retire", r2);

  // D3 快进 10 年遇大事（子女成年）自动暂停
  const r3 = await page.eval(`(function(){
    startGame('county', 962003, 'P06'); G.queue = [];
    var W = HX.worldClock.ensure(G);
    G.fam.kids = [{ name: '将成年', gender: '男', birth: absYear() - 21 }];
    var y0 = absYear();
    var r = HX.worldClock.ffDom({ getAttribute: function(){ return '120'; } });
    return { paused: r.paused, cat: r.event ? r.event.cat : '', adv: r.advancedMo, y0: y0, y1: absYear() };
  })()`);
  ok("P2-DP.3 快进 10 年途中命中大事自动暂停并记录类别",
    r3.paused === true && r3.cat === "succession" && r3.adv < 120, r3);

  // D4 观世推进 30 年：列国多极均衡（无单一国家占世界 45% 以上）、本国占比在 6%–30%，随后存读档往返完整
  const r4 = await page.eval(`(function(){
    startGame('county', 962004, 'P06'); G.queue = [];
    G.observe = { on: true, ended: 'retire', endReason: '探针' }; G.ended = 'retire';
    var W = HX.worldClock.ensure(G);
    Object.keys(W.watch).forEach(function(k){ W.watch[k] = false; });
    var maxC = 0, minShare = 100, maxShare = 0, bad = 0;
    for (var i = 0; i < 30; i++) {
      var r = HX.worldClock.fastForward(G, 12, { allowEnded: true });
      if (!r.ok || r.advancedMo === 0) break;
      var I = G.intl, C = HX.intlData.COUNTRIES, world = 0, mc = 0;
      C.forEach(function(co){ var c = I.c[co.id]; if (!c) return; if (!isFinite(c.gdp) || c.gdp <= 0) bad++; world += c.gdp; if (c.gdp > mc) mc = c.gdp; });
      if (world > 0) maxC = Math.max(maxC, mc / world * 100);
      if (I.own && typeof I.own.share === 'number') { minShare = Math.min(minShare, I.own.share * 100); maxShare = Math.max(maxShare, I.own.share * 100); }
    }
    var abs0 = absYear();
    setSlot(2); save(); flushSave();
    G = null; continueGame();
    var I2 = G.intl, C2 = HX.intlData.COUNTRIES, world2 = 0, mc2 = 0;
    C2.forEach(function(co){ var c = I2.c[co.id]; if (!c) return; world2 += c.gdp; if (c.gdp > mc2) mc2 = c.gdp; });
    return { maxC: +maxC.toFixed(1), minShare: +minShare.toFixed(1), maxShare: +maxShare.toFixed(1), bad: bad,
      abs0: abs0, abs1: absYear(), startYear: G.startYear, mode: G.playMode, observe: !!(G.observe && G.observe.on),
      maxC2: +(mc2 / world2 * 100).toFixed(1), ended: G.ended, newsN: (G.news && G.news.items ? G.news.items.length : 0) };
  })()`);
  ok("P2-DP.4 观世 30 年列国保持多极（单国峰值 <45%、本国占比 6%–30%），存读档往返后年份/模式/观世态与列国格局一致",
    r4.bad === 0 && r4.maxC < 45 && r4.minShare >= 6 && r4.maxShare <= 30
    && r4.abs1 - r4.abs0 === 0 && r4.abs1 === r4.abs0 && r4.startYear === 2000 && r4.mode === "standard"
    && r4.observe === true && r4.ended === "retire" && r4.maxC2 > 0 && r4.maxC2 < 45, r4);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
