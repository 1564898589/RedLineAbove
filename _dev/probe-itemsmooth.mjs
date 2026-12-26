import { writeFileSync } from "node:fs";
// 0.93.110 轻页：物件屏切页签/点选/送礼面板/寄卖局部刷新——不整页 render、保留滚动与焦点
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515110,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.items");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.110';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='轻页', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.items.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.110、公告含「轻页」且版本无关、refreshLocal 已导出",
    !A.err && (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 110; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  /* B. 切页签原位刷新 */
  const B = await page.eval(`(function(){try{
    HX.items._setTab('bag'); HX.items._setSel('');
    openScreen('items');
    var sc = document.querySelector('.screen');
    var chipShop = document.querySelector('.iy-chip[data-t="shop"]');
    chipShop.focus({ preventScroll: true });
    sc.scrollTop = 80;
    var st0 = sc.scrollTop, scTagBefore = sc.textContent.length;
    var calls = 0, origR = window.render;
    window.render = function () { calls++; return origR.apply(this, arguments); };
    chipShop.click();
    window.render = origR;
    var scAfter = document.querySelector('.screen'), ae = document.activeElement;
    return { calls: calls, sameSc: scAfter === sc, tab: HX.items._tab(), scTagSameNode: scAfter === sc,
      chipOn: (document.querySelector('.iy-chip.on') || {}).getAttribute ? document.querySelector('.iy-chip.on').getAttribute('data-t') : null,
      focusT: ae && ae.getAttribute ? ae.getAttribute('data-t') : null,
      st0: st0, st1: scAfter ? scAfter.scrollTop : -1, hasBody: !!(document.querySelector('.screen-in')) };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 点击「商城」页签：全局 render 调用 0 次、.screen 节点身份不变、商城页签高亮、键盘焦点留在「商城」胶囊、滚动位置保留",
    !B.err && B.calls === 0 && B.sameSc === true && B.tab === 'shop' && B.chipOn === 'shop' && B.focusT === 'shop' &&
    B.hasBody && Math.abs(B.st1 - B.st0) <= 1, B);

  /* C. 点选物品 / 送礼面板 / 寄卖动作局部刷新 */
  const C = await page.eval(`(function(){try{
    var S = HX.items.ensure(G), skus = Object.keys(HX.items.sku || {}), sku = skus[0];
    var bkp = S.bag.slice();
    window.__bagBkp = bkp;
    for (var i = 0; i < 3; i++) S.bag.push({ iid: 'ITEST' + i, sku: sku, qty: 3, buyP: 50, buyY: G.year, buyM: G.month, uses: 0, cond: 100, disp: 0, worn: 0, src: '测试店' });
    HX.items._setTab('bag');
    HX.items.tab('bag');
    openScreen('items');
    var sc = document.querySelector('.screen');
    var card = document.querySelector("[onclick*='ITEST1']");
    var hasCards = document.querySelectorAll('.iy-card').length >= 3;
    if (!card) return { noCard: true, hasCards: hasCards, cards: document.querySelectorAll('.iy-card').length };
    card.focus && card.focus({ preventScroll: true });
    sc.scrollTop = 150;
    var st0 = sc.scrollTop;
    var calls = 0, origR = window.render, toasts = [], origT = window.toast;
    window.render = function () { calls++; return origR.apply(this, arguments); };
    window.toast = function (m) { toasts.push(String(m)); };
    HX.items.pick('ITEST1');
    var onAfterPick = !!document.querySelector('.iy-card.on');
    HX.items.giftOpen('ITEST1');
    var giftPanel = Array.prototype.some.call(document.querySelectorAll('.iy-btn'), function (b) { return b.textContent.indexOf('递过去') >= 0; });
    HX.items.giftCancel();
    var giftClosed = !Array.prototype.some.call(document.querySelectorAll('.iy-btn'), function (b) { return b.textContent.indexOf('递过去') >= 0; });
    HX.items.actSell('ITEST0');
    window.render = origR;
    window.toast = origT;
    var it0 = HX.items.bag(G).filter(function (x) { return x.iid === 'ITEST0'; })[0];
    var headerTxt = (document.querySelector('.screen-in') || {}).textContent || '';
    return { hasCards: hasCards, calls: calls, onAfterPick: onAfterPick, giftPanel: giftPanel, giftClosed: giftClosed,
      soldQty: it0 ? it0.qty : 0, toastOk: toasts.length >= 1 && toasts[toasts.length - 1].indexOf('寄卖') >= 0,
      st0: st0, st1: sc.scrollTop, headerHasCount: headerTxt.indexOf('背包 ' + HX.items.bag(G).length + ' 件') >= 0 };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 背包页：点选高亮、展开/收起送礼面板、执行寄卖全程全局 render 0 次，背包数量与顶部标题实时更新、结果 toast 正常、滚动不跳",
    !C.err && !C.noCard && C.hasCards && C.calls === 0 && C.onAfterPick === true && C.giftPanel === true && C.giftClosed === true &&
    C.soldQty === 2 && C.toastOk === true && C.headerHasCount === true && Math.abs(C.st1 - C.st0) <= 1, C);

  /* D. 耗时中位数对比 + 非物件屏回退 */
  const D = await page.eval(`(function(){try{
    function med(a) { a.sort(function(x,y){return x-y;}); return a[Math.floor(a.length/2)]; }
    var tr = [];
    for (var i = 0; i < 5; i++) { var t0 = performance.now(); window.render(); tr.push(performance.now() - t0); }
    openScreen('items');
    var tl = [];
    for (var j = 0; j < 6; j++) { var t1 = performance.now(); HX.items.tab(j % 2 === 0 ? 'shop' : 'bag'); tl.push(performance.now() - t1); }
    openScreen('overview');
    HX.items.tab('bag');
    var fallbackOk = G.screen === 'overview' && HX.items._tab() === 'bag';
    // 恢复背包
    HX.items.ensure(G).bag = window.__bagBkp || [];
    return { renderMed: Math.round(med(tr)*10)/10, localMed: Math.round(med(tl)*10)/10, fallbackOk: fallbackOk };
  }catch(e){return {err:String(e)};}})()`);
  console.log("METRIC " + JSON.stringify(D));
  ok("D1 离开物件屏调用 tab 走回退不报错且页签变量更新", !D.err && D.fallbackOk === true, D);

  /* E. 手机 390px 实点页签不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const E = await page.eval(`(function(){try{
    HX.items._setTab('bag'); openScreen('items');
    var chip = document.querySelector('.iy-chip[data-t="log"]');
    if (chip) chip.click();
    var sc = document.querySelector('.screen');
    return { w: window.innerWidth, sw: document.documentElement.scrollWidth, scSW: sc ? sc.scrollWidth : 0,
      tab: HX.items._tab(), logTxt: document.body.textContent.indexOf('人情往来') >= 0 };
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 120));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_itemsmooth_m.png", Buffer.from(s.data, "base64"));
  ok("E1 手机 390px 点「流水与往来」页签局部刷新生效且不横向溢出",
    !E.err && E.tab === 'log' && E.logTxt === true && E.sw <= E.w + 1 && E.scSW <= E.w + 2, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
