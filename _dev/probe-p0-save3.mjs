// probe-p0-save3.mjs —— 0.93.171 第二阶段 P0：存档瘦身第三批（旧闻分块并入整包压缩 z:3）
// 用法：node _dev/cdp.mjs _dev/probe-p0-save3.mjs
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
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county', 777001, 'P06');
    G.queue = [];
    G.observe = { on: true, ended: 'retire', endReason: '瘦档测试' };
    G.ended = 'retire';
    var W = HX.worldClock.ensure(G);
    Object.keys(W.watch).forEach(function(k){ W.watch[k] = false; });
    return 1;
  })()`);
  await page.waitFor("window.HX && HX.worldArc && HX.worldArc.newsAll && HX.histsim && HX.histsim.compressSaveText");

  // S1 推进 20 年产生折叠块，记录存前新闻全量指纹
  const S1 = await page.eval(`(function(){try{
    for (var i = 0; i < 20; i++) { var rr = HX.worldClock.fastForward(G, 12, { allowEnded: true }); if (!rr.ok || rr.advancedMo === 0) break; }
    var A = HX.worldArc.ensure(G);
    var all = HX.worldArc.newsAll(G);
    var nh = all.filter(function(x){ return x && !x.hist && String(x.id).indexOf('ah:') !== 0; });
    var ids = nh.map(function(x){ return x.id; }).join(',');
    var h = 2166136261; for (var k = 0; k < ids.length; k++) { h ^= ids.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
    var first = nh[0] || {}, last = nh[nh.length - 1] || {};
    return { year: G.year, chunks: A.newsArc.chunks.length, chunkTypes: A.newsArc.chunks.map(function(c){ return typeof c; }),
      allN: all.length, nhN: nh.length, histN: all.length - nh.length, hash: h, liveN: A.news.length,
      first: [first.id, first.title, first.year, first.outlet], last: [last.id, last.title, last.year, (last.body || [])[0]] };
  }catch(e){return {err:String(e)};}})()`);
  ok("S1 推进 20 年后旧闻已分块归档，newsAll 可读全量（块数 ≥1、全量 > 在册）",
    !S1.err && S1.year >= 21 && S1.chunks >= 1 && S1.allN > S1.liveN && S1.allN > 900 && S1.hash !== undefined, S1);

  // S2 落盘形态：z=3、na 为合并行（无字符串块、无 naX）、去重表只留在册、较旧格式更小
  const S2 = await page.eval(`(function(){try{
    var A = HX.worldArc.ensure(G);
    var P = A.toJSON();
    var rawNew = JSON.stringify(P);
    var zNew = HX.histsim.compressSaveText(rawNew);
    var legacy = { v: P.v, z: 2, s: P.s, p: P.p, n: P.n,
      na: [HX.histsim.compressSaveText(JSON.stringify({ s: P.s, n: P.na }))],
      w: P.w, f: P.f, e: P.e, m: P.m, q: P.q };
    var zOld = HX.histsim.compressSaveText(JSON.stringify(legacy));
    var live = {}; (A.news || []).forEach(function(x){ if (x && x.id) live[x.id] = 1; });
    var wKeys = Object.keys(P.w || {});
    var wAllLive = wKeys.every(function(k){ return live[k] || String(k).indexOf('ah:') === 0; });
    var naArr = Array.isArray(P.na) && P.na.every(function(r){ return Array.isArray(r); });
    var rows = Array.isArray(P.na) ? P.na.length : 0;
    return { z: P.z, naArr: naArr, naX: !!P.naX, rows: rows, wN: wKeys.length, liveN: A.news.length, wAllLive: wAllLive,
      newLen: zNew.length, oldLen: zOld.length, cut: +(1 - zNew.length / zOld.length).toFixed(3) };
  }catch(e){return {err:String(e)};}})()`);
  ok("S2 存档形态 z=3：旧闻块解为合并行并入同一池、无残余压缩块、去重表全在册，整包压后比旧分块格式更小",
    !S2.err && S2.z === 3 && S2.naArr && !S2.naX && S2.rows === (S1.allN - S1.liveN) && S2.rows >= 400 && S2.wAllLive && S2.wN <= S2.liveN + 5
      && S2.newLen < S2.oldLen * 0.95, S2);

  // S3 存档写回读一致：newsAll 全量指纹与首尾条目逐字一致，读回后仍是一块可读档案
  const S3 = await page.eval(`(function(){try{
    setSlot(1); save(); flushSave();
    G = null; continueGame();
    var A = HX.worldArc.ensure(G);
    var all = HX.worldArc.newsAll(G);
    var nh = all.filter(function(x){ return x && !x.hist && String(x.id).indexOf('ah:') !== 0; });
    var ids = nh.map(function(x){ return x.id; }).join(',');
    var h = 2166136261; for (var k = 0; k < ids.length; k++) { h ^= ids.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
    var first = nh[0] || {}, last = nh[nh.length - 1] || {};
    var c0 = A.newsArc.chunks[0];
    return { allN: all.length, nhN: nh.length, hash: h, chunks: A.newsArc.chunks.length,
      c0Obj: !!(c0 && !Array.isArray(c0) && typeof c0 === 'object' && Array.isArray(c0.n) && Array.isArray(c0.s)),
      first: [first.id, first.title, first.year, first.outlet], last: [last.id, last.title, last.year, (last.body || [])[0]] };
  }catch(e){return {err:String(e)};}})()`);
  ok("S3 存档写回读一致：newsAll 全量条数/指纹/首尾条目逐字相同，读回后归档以单块对象挂载",
    !S3.err && S3.allN === S1.allN && S3.nhN === S1.nhN && S3.hash === S1.hash && S3.chunks >= 1 && S3.c0Obj
      && JSON.stringify(S3.first) === JSON.stringify(S1.first) && JSON.stringify(S3.last) === JSON.stringify(S1.last), S3);

  // S4 旧格式兼容：z=2 分块压缩字符串仍可读回同样条数的旧闻
  const S4 = await page.eval(`(function(){try{
    var A = HX.worldArc.ensure(G);
    var P = A.toJSON();
    var legacy = { v: P.v, z: 2, s: P.s, p: P.p, n: P.n,
      na: [HX.histsim.compressSaveText(JSON.stringify({ s: P.s, n: P.na }))],
      w: P.w, f: P.f, e: P.e, m: P.m, q: P.q };
    var G2 = { year: G.year, month: G.month, seed: G.seed, startYear: G.startYear, juris: G.juris, popStruct: G.popStruct, worldArc: JSON.parse(JSON.stringify(legacy)) };
    var A2 = HX.worldArc.ensure(G2);
    var all2 = HX.worldArc.newsAll(G2);
    var nh2 = all2.filter(function(x){ return x && !x.hist && String(x.id).indexOf('ah:') !== 0; });
    return { chunks: A2.newsArc.chunks.length, t0: typeof A2.newsArc.chunks[0], nhN: nh2.length,
      firstId: (nh2[0] || {}).id, wantN: S1_WANT };
  }catch(e){return {err:String(e)};}})()`.replace('S1_WANT', String(S1.nhN)));
  ok("S4 旧档兼容：z=2 分块压缩字符串读入照旧，newsAll 条数与首条编号一致",
    !S4.err && S4.chunks === 1 && S4.t0 === 'string' && S4.nhN === S1.nhN && S4.firstId === S1.first[0], S4);

  // S5 读档后再推进并再次折叠：新旧两种块混合（对象块+压缩字符串块）仍可写回再读，全量只增不减
  const S5 = await page.eval(`(function(){try{
    for (var i = 0; i < 12; i++) { var rr = HX.worldClock.fastForward(G, 12, { allowEnded: true }); if (!rr.ok || rr.advancedMo === 0) break; }
    var A = HX.worldArc.ensure(G);
    var all0 = HX.worldArc.newsAll(G);
    var mixed = A.newsArc.chunks.map(function(c){ return (typeof c === 'string') ? 's' : 'o'; });
    setSlot(1); save(); flushSave();
    var raw = (typeof grabSaveText === 'function') ? grabSaveText(G) : null;
    G = null; continueGame();
    var A1 = HX.worldArc.ensure(G);
    var all1 = HX.worldArc.newsAll(G);
    var ids = all1.map(function(x){ return x.id; }).join(',');
    var h = 2166136261; for (var k = 0; k < ids.length; k++) { h ^= ids.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
    var P1 = A1.toJSON();
    return { mixed: mixed, all0: all0.length, all1: all1.length, hash: h, hasS: mixed.indexOf('s') >= 0,
      chunks: A1.newsArc.chunks.length, c0Obj: !!(A1.newsArc.chunks[0] && !Array.isArray(A1.newsArc.chunks[0]) && A1.newsArc.chunks[0].n),
      y: G.year, zAfter: P1.z, naArrAfter: Array.isArray(P1.na) && P1.na.every(function(r){ return Array.isArray(r); }), naX: !!P1.naX,
      naRows: (P1.na || []).length, liveN: A1.news.length };
  }catch(e){return {err:String(e)};}})()`);
  ok("S5 读档后再推进 12 年：折叠产生新字符串块与旧对象块混合，写回再读后全量新闻只增不减且指纹自洽",
    !S5.err && S5.hasS && S5.all0 > S1.allN && S5.all1 === S5.all0 && S5.chunks >= 1 && S5.c0Obj
      && S5.zAfter === 3 && S5.naArrAfter && !S5.naX && S5.naRows >= 1200, S5);

  ok("S6 全程无脚本异常", page.errors.length === 0, page.errors.slice(0, 2));
  console.log("SUMMARY " + pass + "/" + (pass + bad));
}
