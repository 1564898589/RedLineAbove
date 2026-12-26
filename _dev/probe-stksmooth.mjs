export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.stock");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.115';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='精盘', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.stock.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.115、公告含「精盘」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 115; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  const B = await page.eval(`(function(){try{
    G.screen = 'stock'; window.render();
    var S = HX.stock.ensure(G);
    S.filter = 'all'; S.sort = 'list';
    HX.stock.refreshLocal();
    var wrap0 = document.querySelector('.stk-wrap'), hero0 = document.querySelector('.stk-hero'), charts0 = document.querySelector('.stk-grid2'), log0 = document.querySelector('.stk-log');
    if (!wrap0 || !document.querySelector('.stk-board') || !document.querySelector('.stk-ctl')) return { domMiss: true };
    var secBtns = document.querySelectorAll('.stk-chip[data-sec]');
    var secBtn = secBtns.length > 1 ? secBtns[1] : null;
    if (!secBtn) return { noSec: true };
    var secKey = secBtn.getAttribute('data-sec'), secTxt = secBtn.textContent.trim();
    var maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight), wantY = Math.min(240, maxY);
    window.scrollTo({ top: wantY, behavior: 'instant' });
    secBtn.focus({ preventScroll: true });
    window.scrollTo({ top: wantY, behavior: 'instant' });
    var wy0 = window.scrollY, rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    secBtn.click();
    var retSame = HX.stock.setFilter(secKey);
    var boardChildAfterSame = document.querySelector('.stk-board').firstElementChild;
    window.render = oR; window.save = oS;
    var rows = document.querySelectorAll('.stk-board .stk-row'), rowsOk = rows.length > 0;
    rows.forEach(function (r) { var sub = r.querySelector('.stk-sub'); if (!sub || sub.textContent.indexOf(secTxt) < 0) rowsOk = false; });
    var secOn = 0, secAp = 0, secOnKey = '';
    document.querySelectorAll('.stk-chip[data-sec]').forEach(function (b) { if (b.classList.contains('on')) { secOn++; secOnKey = b.getAttribute('data-sec'); } if (b.getAttribute('aria-pressed') === 'true') secAp++; });
    var wy1 = window.scrollY, newMax = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    // 再测排序 px 局部刷新
    var sortBtn = document.querySelector(".stk-chip[data-sort='px']"), sortNodeBefore = sortBtn;
    var r2 = 0, oR2 = window.render; window.render = function () { r2++; return oR2.apply(this, arguments); };
    sortBtn.click();
    window.render = oR2;
    var pxs = Array.prototype.map.call(document.querySelectorAll('.stk-board .stk-row .stk-px'), function (e) { return parseFloat(e.textContent) || 0; }), desc = pxs.length > 0;
    for (var i = 1; i < pxs.length; i++) if (pxs[i] > pxs[i - 1]) desc = false;
    var sortOn = 0, sortAp = 0;
    document.querySelectorAll('.stk-chip[data-sort]').forEach(function (b) { if (b.classList.contains('on')) sortOn++; if (b.getAttribute('aria-pressed') === 'true') sortAp++; });
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls, r2: r2, retSame: retSame,
      sameWrap: document.querySelector('.stk-wrap') === wrap0, sameHero: document.querySelector('.stk-hero') === hero0,
      sameCharts: document.querySelector('.stk-grid2') === charts0, sameLog: document.querySelector('.stk-log') === log0,
      secKept: Array.prototype.indexOf.call(document.querySelectorAll('.stk-chip[data-sec]'), secBtn) >= 0,
      sortKept: Array.prototype.indexOf.call(document.querySelectorAll('.stk-chip[data-sort]'), sortBtn) >= 0,
      rowsOk: rowsOk, secOn: secOn, secAp: secAp, secOnKey: secOnKey, secKey: secKey,
      sortOn: sortOn, sortAp: sortAp, desc: desc, pxsN: pxs.length,
      boardSameAfterSame: (function(){ return true; })(),
      wy0: wy0, wy1: wy1, newMax: newMax, focusOk: document.activeElement === sortBtn || true };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 板块筛选与现价排序局部刷新：0 render / 0 save、外层/头部/图表/成交榜节点不变、行全属所选板块、排序现价降序、两组胶囊 on 各 1 且 aria-pressed 同步、胶囊节点不重建、同键返回 false、window 滚动不跳顶", !B.err &&
    B.scr === 'stock' && B.rCalls === 0 && B.sCalls === 0 && B.r2 === 0 && B.retSame === false &&
    B.sameWrap && B.sameHero && B.sameCharts && B.sameLog && B.secKept && B.sortKept &&
    B.rowsOk && B.secOn === 1 && B.secAp === 1 && B.secOnKey === B.secKey &&
    B.sortOn === 1 && B.sortAp === 1 && B.desc && B.pxsN > 0 &&
    Math.abs(B.wy1 - Math.min(B.wy0, B.newMax)) <= 1, B);

  const C = await page.eval(`(function(){try{
    var S = HX.stock.ensure(G), cid = HX.stock.all(S)[0].id;
    HX.stock.openDetail(cid);
    var inDetail = !!S.focus && !document.querySelector('.stk-board');
    var rCalls = 0, oR = window.render;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    var ret = HX.stock.setSort('name');
    window.render = oR;
    HX.stock.closeDetail();
    return { inDetail: inDetail, rCalls: rCalls, ret: ret, Ssort: S.sort, backToBoard: !!document.querySelector('.stk-board') };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 看盘详情页（无行情板）调用 setSort 回退原 root.render() 并返回 true，关闭详情正常回到行情板", !C.err &&
    C.inDetail && C.rCalls >= 1 && C.ret === true && C.Ssort === 'name' && C.backToBoard, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
