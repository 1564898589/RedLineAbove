export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.timeline");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.113';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='顺轴', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.timeline.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.113、公告含「顺轴」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 113; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  const B = await page.eval(`(function(){try{
    HX.timeline.setFilter('all');
    G.annals = G.annals || [];
    var baseY = G.startYear || 2000;
    for (var i = 0; i < 60; i++) G.annals.unshift({ y: baseY + (i % 4), k: (i % 2 === 0 ? '政事' : '经济'), t: 'TLSMOKE 测试编年条目 ' + i });
    G.screen = 'timeline'; window.render();
    var sc = document.querySelector('.screen'), wrap0 = document.querySelector('.tl-wrap'), stats0 = document.querySelector('.tl-stats');
    var btn0 = document.querySelector(".tl-f[data-f='politics']");
    btn0.focus({ preventScroll: true });
    sc.scrollTop = 200;
    var st0 = sc.scrollTop, rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    var c0 = HX.timeline._collectCalls();
    btn0.click();
    var c1 = HX.timeline._collectCalls();
    var body1 = document.querySelector('.tl-body');
    var items1 = document.querySelectorAll('.tl-body .tl-item'), allPol = items1.length > 0;
    items1.forEach(function (it) { var tg = it.querySelector('.tl-tag'); if (!tg || tg.textContent !== '政事') allPol = false; });
    var onN = 0, apN = 0, onF = '';
    document.querySelectorAll('.tl-f[data-f]').forEach(function (b) { if (b.classList.contains('on')) { onN++; onF = b.getAttribute('data-f'); } if (b.getAttribute('aria-pressed') === 'true') apN++; });
    var st1 = sc.scrollTop, maxAfter = sc.scrollHeight - sc.clientHeight;
    var retSame = HX.timeline.setFilter('politics');
    var sameBodyAfterSame = document.querySelector('.tl-body') === body1;
    var btnNews = document.querySelector(".tl-f[data-f='news']");
    btnNews.click();
    var c2 = HX.timeline._collectCalls();
    var newsTagOk = true, newsItems = document.querySelectorAll('.tl-body .tl-item');
    newsItems.forEach(function (it) { var tg = it.querySelector('.tl-tag'); if (!tg || tg.textContent !== '重要报道' && tg.textContent !== '报道' && tg.textContent !== '新闻') { if (!tg || tg.textContent !== '新闻') newsTagOk = false; } });
    window.render = oR; window.save = oS;
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls, sameBtn: document.querySelector(".tl-f[data-f='politics']") === btn0,
      sameWrap: document.querySelector('.tl-wrap') === wrap0, sameStats: document.querySelector('.tl-stats') === stats0,
      onN: onN, apN: apN, onF: onF, allPol: allPol, n1: items1.length, st0: st0, st1: st1, maxAfter: maxAfter,
      retSame: retSame, sameBodyAfterSame: sameBodyAfterSame, dc1: c1 - c0, dc2: c2 - c1, focusF: document.activeElement ? document.activeElement.getAttribute('data-f') : null };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 点「政事」筛选：0 render / 0 save、按钮/统计/外层 .tl-wrap 节点身份不变、on 与 aria-pressed 同步指向 politics、全部为政事条目、滚动保留、同键返回 false 且不动列表、缓存命中（0 次重聚合）", !B.err &&
    B.scr === 'timeline' && B.rCalls === 0 && B.sCalls === 0 && B.sameBtn && B.sameWrap && B.sameStats &&
    B.onN === 1 && B.apN === 1 && B.onF === 'politics' && B.allPol && B.n1 > 0 &&
    Math.abs(B.st1 - Math.min(B.st0, B.maxAfter)) <= 1 &&
    B.retSame === false && B.sameBodyAfterSame === true && B.dc1 === 0 && B.dc2 === 0, B);

  const C = await page.eval(`(function(){try{
    var TL = HX.timeline;
    TL.setFilter('all');
    G.annals.unshift({ y: G.startYear || 2000, k: '政事', t: 'TLSMOKE_NEW 刚发生的大事' });
    var c0 = TL._collectCalls();
    TL.setFilter('politics');
    var c1 = TL._collectCalls();
    var hasNew = (document.querySelector('.tl-body').textContent || '').indexOf('TLSMOKE_NEW') >= 0;
    closeScreen(); window.render();
    var rCalls = 0, oR = window.render;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    var ret = TL.setFilter('news');
    window.render = oR;
    return { c1minus: c1 - c0, hasNew: hasNew, scr: G.screen, rCalls: rCalls, ret: ret };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 缓存失效正确：新增编年史条目立即出现在筛选结果中且只重算 1 次；离开 timeline 屏后回退原 root.render()", !C.err &&
    C.c1minus === 1 && C.hasNew === true && C.scr !== 'timeline' && C.rCalls >= 1 && C.ret === true, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
