import { writeFileSync } from "node:fs";
// 0.93.109 随点：warHome 筛选原位更新——不整页 render、保留 .screen 滚动位置与胶囊焦点、DOM 其余节点不动
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515109,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.warHome");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.109';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='随点', lead:pn.lead.slice(-1), tn:k.tune||0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.109、公告含「随点」且版本无关、lead 中文句号",
    !A.err && (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 109; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1, A);

  /* B. 原位筛选：零整页 render、滚动保留、焦点保留、背景/自家孩子节点不动、同键不刷新 */
  const B = await page.eval(`(function(){try{
    var WH = HX.warHome, W = WH.ensure(G), stY = G.startYear || 2000, kinds = ['levy','loss','move','back','far','kin'];
    window.__bkpLog = W.log.slice(); window.__bkpYM = [G.year, G.month];
    W.log = [];
    for (var i = 0; i < 96; i++) {
      var k = (i % 8 < 5) ? 'loss' : kinds[(i % 5) + 1];
      W.log.push({ y: (i % 3) + 1, kind: k, prov: k === 'kin' ? '' : ('岭区' + (i % 4)), text: '测试条' + i + '_' + k });
    }
    WH.uiFilter('all');
    openScreen('warhome');
    var sc = document.querySelector('.screen');
    var lossBtn = document.querySelector('.wh-fbtn[data-f="loss"]');
    lossBtn.focus({ preventScroll: true });
    sc.scrollTop = 420; window.scrollTo(0, 120);
    var sy0 = window.scrollY, st0 = sc.scrollTop;
    var bg0 = document.querySelectorAll('.wh-bg')[0], bgLast0 = Array.prototype.slice.call(document.querySelectorAll('.wh-bg')).pop();
    var fb0 = document.querySelector('.wh-fbar'), rows0 = document.querySelectorAll('.wh-row').length;
    var renderCalls = 0, origRender = window.render;
    window.render = function () { renderCalls++; return origRender.apply(this, arguments); };
    lossBtn.click();
    window.render = origRender;
    var rowsAfter = document.querySelectorAll('.wh-row').length;
    var allLoss = Array.prototype.every.call(document.querySelectorAll('.wh-row .wh-tag'), function (t) { return t.classList.contains('loss'); });
    var ae = document.activeElement;
    var focusOk = !!(ae && (' ' + ae.className + ' ').indexOf(' wh-fbtn ') >= 0 && ae.getAttribute('data-f') === 'loss');
    var fbMid = document.querySelector('.wh-fbar');
    var sameRet = WH.uiFilter('loss');
    var fbSameAfter = document.querySelector('.wh-fbar') === fbMid;
    return { rows0: rows0, renderCalls: renderCalls, flt: WH.filter(), rowsAfter: rowsAfter,
      expectedLoss: W.log.filter(function(x){return x.kind==='loss';}).length,
      allLoss: allLoss, bgSame: document.querySelectorAll('.wh-bg')[0] === bg0,
      bgLastSame: Array.prototype.slice.call(document.querySelectorAll('.wh-bg')).pop() === bgLast0,
      fbReplaced: fb0 !== document.querySelector('.wh-fbar'),
      sy0: sy0, sy1: window.scrollY, st0: st0, st1: sc.scrollTop, focusOk: focusOk, sameRet: sameRet, fbSameAfter: fbSameAfter };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 点筛选胶囊：window.render 调用 0 次、列表只剩伤亡类、背景卡/战事卡/自家孩子卡节点身份不变；.screen 与 window 滚动位置均保留；键盘焦点留在当前胶囊；重复点同键不刷新",
    !B.err && B.renderCalls === 0 && B.flt === 'loss' && B.rowsAfter === B.expectedLoss && B.rowsAfter < B.rows0 && B.allLoss === true &&
    B.bgSame === true && B.bgLastSame === true && B.fbReplaced === true &&
    Math.abs(B.st1 - B.st0) <= 1 && Math.abs(B.sy1 - B.sy0) <= 1 && B.focusOk === true && B.sameRet === false && B.fbSameAfter === true, B);

  /* C. 耗时对比（同机 5 次中位数：原位筛选 vs 整页 render） */
  const C = await page.eval(`(function(){try{
    var WH = HX.warHome;
    WH.uiFilter('all'); openScreen('warhome');
    function med(arr) { arr.sort(function(a,b){return a-b;}); return arr[Math.floor(arr.length/2)]; }
    var tr = [];
    for (var i = 0; i < 5; i++) { var t0 = performance.now(); window.render(); tr.push(performance.now() - t0); }
    openScreen('warhome');
    var tf = [], k = 'all';
    for (var j = 0; j < 6; j++) { k = (j % 2 === 0) ? 'loss' : 'all'; var t1 = performance.now(); WH.uiFilter(k); tf.push(performance.now() - t1); }
    WH.uiFilter('all');
    return { renderMed: Math.round(med(tr) * 10) / 10, uiFilterMed: Math.round(med(tf) * 10) / 10, screen: G.screen, rows: document.querySelectorAll('.wh-row').length };
  }catch(e){return {err:String(e)};}})()`);
  console.log("METRIC " + JSON.stringify(C));

  /* D. 非 warhome 屏回退 render 不报错 + 恢复布景 */
  const D = await page.eval(`(function(){try{
    var WH = HX.warHome;
    openScreen('overview');
    var r = WH.uiFilter('levy');
    var okScr = G.screen === 'overview' && r === true && WH.filter() === 'levy';
    W = WH.ensure(G);
    W.log = window.__bkpLog || []; G.year = window.__bkpYM[0]; G.month = window.__bkpYM[1];
    WH.uiFilter('all');
    openScreen('warhome');
    return { okScr: okScr, fltBack: WH.filter() };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 非 warhome 屏调用 uiFilter 走原 render 回退不报错，回 warhome 后状态正常",
    !D.err && D.okScr === true && D.fltBack === 'all', D);

  /* E. 手机 390px 实点胶囊不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const E = await page.eval(`(function(){try{
    var WH = HX.warHome, W = WH.ensure(G);
    W.log = []; var ks = ['levy','loss','far','kin'];
    for (var i = 0; i < 24; i++) W.log.push({ y:(i%2)+1, kind:ks[i%4], prov: ks[i%4]==='kin'?'':'岭区', text:'手机测试'+i });
    openScreen('warhome');
    WH.uiFilter('all');
    var b = document.querySelector('.wh-fbtn[data-f="far"]') || document.querySelector('.wh-fbtn[data-f="levy"]');
    var target = b ? (b.getAttribute('data-f')) : null;
    if (b) b.click();
    var sc = document.querySelector('.screen'), fb = document.querySelector('.wh-fbar');
    return { w: window.innerWidth, sw: document.documentElement.scrollWidth, scSW: sc ? sc.scrollWidth : 0,
      target: target, flt: WH.filter(), fbRight: fb ? fb.getBoundingClientRect().right : 9999, hasFb: !!fb };
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 150));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_warsmooth_m.png", Buffer.from(s.data, "base64"));
  ok("E1 手机 390px 实点筛选胶囊原位生效且无横向溢出",
    !E.err && E.sw <= E.w + 1 && E.scSW <= E.w + 2 && E.hasFb && E.flt === E.target && E.fbRight <= E.w + 1, E);

  await page.eval(`(function(){try{
    var WH = HX.warHome, W = WH.ensure(G);
    if (window.__bkpLog) { W.log = window.__bkpLog; G.year = window.__bkpYM[0]; G.month = window.__bkpYM[1]; }
    WH.uiFilter('all'); return true;
  }catch(e){return false;} })()`);
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
