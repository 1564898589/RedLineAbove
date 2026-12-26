export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515129,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.items && HX.visit");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '轻礼') has = true;
    return { okVer: !!m && +m[1] >= 129, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.129、公告「轻礼」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  /* B1. 物件屏 actVis：0 render，.screen 节点与滚动保留，按钮文案切换且焦点归还，与全量 render 内容一致 */
  const B = await page.eval(`(function(){try{
    var S = HX.items.ensure(G);
    if (!HX.items.find(G, 'VG1')) S.bag.unshift({ iid: 'VG1', sku: 'hz-qc', qty: 1, buyP: 268, buyY: +G.year, buyM: +G.month, uses: 0, cond: 100 });
    G.screen = 'items'; location.hash = '#/game'; window.render();
    HX.items._setTab('bag'); HX.items._setSel('VG1'); window.render();
    var btn = document.querySelector("button[onclick*=\\"actVis('VG1')\\"]");
    if (!btn) return { noBtn: true, bag: (S.bag || []).length };
    var sc0 = btn.closest('.screen'), oldTxt = btn.textContent, oldOc = btn.getAttribute('onclick');
    var maxS = Math.max(0, sc0.scrollHeight - sc0.clientHeight);
    sc0.scrollTop = Math.min(60, maxS);
    var stBefore = sc0.scrollTop;
    btn.focus({ preventScroll: true });
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    btn.click();
    window.render = oR;
    var sc1 = document.querySelector('.screen'), nb = null, all = document.querySelectorAll('button');
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute('onclick') === oldOc) { nb = all[i]; break; }
    var stAfter = sc1.scrollTop, maxAfter = Math.max(0, sc1.scrollHeight - sc1.clientHeight);
    var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; };
    var localHtml = norm(sc1);
    var res = {
      rCalls: rCalls, visIid: HX.items.ensure(G).visIid,
      sameSc: sc1 === sc0, scrollOk: Math.abs(stAfter - Math.min(stBefore, maxAfter)) <= 1,
      btnReplaced: !!nb && nb !== btn, textChanged: !!nb && nb.textContent.indexOf('不带着登门') >= 0 && oldTxt.indexOf('留着登门带') >= 0,
      focusOk: document.activeElement === nb
    };
    window.render();
    var fullHtml = norm(document.querySelector('.screen'));
    res.eqFull = localHtml === fullHtml;
    // toggle off again
    var btn2 = null, all2 = document.querySelectorAll('button');
    for (var j = 0; j < all2.length; j++) if ((all2[j].getAttribute('onclick') || '').indexOf("actVis('VG1')") >= 0) btn2 = all2[j];
    var r2 = 0, oR2 = window.render;
    window.render = function(){ r2++; return oR2.apply(this, arguments); };
    if (btn2) btn2.click();
    window.render = oR2;
    res.toggleOffOk = r2 === 0 && HX.items.ensure(G).visIid === '' && document.body.textContent.indexOf('留着登门带') >= 0;
    res.r2 = r2;
    return res;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 物件屏 actVis 局部刷新：0 render、.screen 与滚动保留、按钮文案切换且焦点归还、与全量 render 一致", !B.err && !B.noBtn &&
    B.rCalls === 0 && B.visIid === 'VG1' && B.sameSc && B.scrollOk && B.btnReplaced && B.textChanged && B.focusOk && B.eqFull && B.toggleOffOk && B.r2 === 0, B);

  /* C1. 登门屏 visClear：0 render 直接收起 .iy-vis 条；缺条时回退 render */
  const C = await page.eval(`(function(){try{
    HX.items.ensure(G).visIid = 'VG1';
    G.screen = 'visit'; location.hash = '#/game'; window.render();
    var bar = document.querySelector('.iy-vis');
    if (!bar) return { noBar: true, screen: G.screen };
    var sc0 = bar.closest('.screen'), btn = bar.querySelector('button');
    var bodyTxtLen = sc0.textContent.length;
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    if (btn) btn.click(); else HX.items.visClear();
    window.render = oR;
    var localOk = {
      r0: rCalls === 0,
      visCleared: HX.items.ensure(G).visIid === '',
      barGone: document.querySelector('.iy-vis') === null,
      sameSc: document.querySelector('.screen') === sc0,
      contentKept: sc0.textContent.length > bodyTxtLen * 0.5
    };
    // 回退：在 items 屏调用 visClear（无 .iy-vis）
    G.screen = 'items'; location.hash = '#/game'; window.render();
    var r2 = 0, oR2 = window.render;
    window.render = function(){ r2++; return oR2.apply(this, arguments); };
    HX.items.visClear();
    window.render = oR2;
    return { localOk: localOk, rCalls: rCalls, fbR: r2 };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 登门屏点「不带」：0 render 移除 .iy-vis 并清空 visIid；无携礼条时回退 render()", !C.err && !C.noBar &&
    C.rCalls === 0 && C.localOk.r0 && C.localOk.visCleared && C.localOk.barGone && C.localOk.sameSc && C.localOk.contentKept && C.fbR >= 1, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
