export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515125,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.policy");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].v === GAME_VERSION && PATCHNOTES[i].name === '轻策') has = true;
    return { okVer: !!m && +m[1] >= 125, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '', rl: typeof HX.policy.refreshLocal === 'function' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.125、公告「轻策」在列且 lead 句号收尾、refreshLocal 导出", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。" && A.rl, A);

  /* B1. uiPickTerm 局部刷新：0 render/save，.screen/.polx-wrap 不动，回顶、胶囊与焦点正确，与全量 render 等价 */
  const B = await page.eval(`(function(){try{
    var P0 = HX.policy.ensure(G), guard = 0;
    while (P0.terms.length < 2 && guard < 4) { G.year += 5; try { HX.policy.termHook(G, []); } catch (eT) {} guard++; }
    G.screen = 'policy'; location.hash = '#/game'; window.render();
    var sc0 = document.querySelector('.polx-wrap').closest('.screen'), wrap0 = document.querySelector('.polx-wrap');
    var tabs = document.querySelectorAll('.polx-tab');
    var btn = null;
    for (var i = 0; i < tabs.length; i++) { if (!tabs[i].classList.contains('on')) { btn = tabs[i]; break; } }
    if (!btn) return { noInactiveTab: true, tabs: tabs.length };
    var oc = btn.getAttribute('onclick'), tabN = tabs.length, oldHtml = wrap0.innerHTML;
    sc0.scrollTop = Math.min(60, Math.max(0, sc0.scrollHeight - sc0.clientHeight));
    btn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    btn.click();
    window.render = oR; window.save = oS;
    var ons = document.querySelectorAll('.polx-tab.on'), apOn = document.querySelectorAll('.polx-tab[aria-pressed="true"]');
    var newBtn = null, all = document.querySelectorAll('.polx-tab');
    for (var j = 0; j < all.length; j++) if (all[j].getAttribute('onclick') === oc) newBtn = all[j];
    var localOk = {
      r0: rCalls === 0, s0: sCalls === 0,
      sameSc: document.querySelector('.polx-wrap').closest('.screen') === sc0,
      sameWrap: document.querySelector('.polx-wrap') === wrap0,
      changed: wrap0.innerHTML !== oldHtml,
      top0: sc0.scrollTop === 0,
      tabN: document.querySelectorAll('.polx-tab').length === tabN,
      onOk: ons.length === 1 && ons[0] === newBtn && apOn.length === 1 && apOn[0] === newBtn,
      focusOk: document.activeElement === newBtn
    };
    // 等价性：与全量 render 对比 .polx-wrap 内容（剥离 hx-fx 瞬时类与标题 tabindex、渐变 id）
    var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; };
    var localHtml = norm(document.querySelector('.polx-wrap'));
    window.render();
    var fullHtml = norm(document.querySelector('.polx-wrap'));
    return { localOk: localOk, rCalls: rCalls, sCalls: sCalls, eqFull: localHtml === fullHtml, localLen: localHtml.length, fullLen: fullHtml.length };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 uiPickTerm 局部换 .polx-wrap 内容：0 render/save、外壳不动、回顶、焦点与高亮正确、与全量 render 一致", !B.err &&
    B.rCalls === 0 && B.sCalls === 0 && B.eqFull &&
    B.localOk.r0 && B.localOk.s0 && B.localOk.sameSc && B.localOk.sameWrap && B.localOk.changed && B.localOk.top0 && B.localOk.tabN && B.localOk.onOk && B.localOk.focusOk, B);

  /* C1. uiPick 点政策卡局部刷新：0 render，保留滚动位置与按钮焦点 */
  const C = await page.eval(`(function(){try{
    var sc = document.querySelector('.polx-wrap').closest('.screen');
    var pickBtn = null, bs = document.querySelectorAll('.polx-wrap button');
    for (var i = 0; i < bs.length; i++) { var oc = bs[i].getAttribute('onclick') || ''; if (oc.indexOf('HX.policy.uiPick(') >= 0 && bs[i].textContent.indexOf('查看') >= 0) { pickBtn = bs[i]; break; } }
    if (!pickBtn) return { noPickBtn: true };
    var pickOc = pickBtn.getAttribute('onclick');
    var stTarget = Math.min(90, Math.max(0, sc.scrollHeight - sc.clientHeight));
    sc.scrollTop = stTarget;
    var stBefore = sc.scrollTop;
    pickBtn.focus({ preventScroll: true });
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    pickBtn.click();
    window.render = oR;
    var ae = document.activeElement, stAfter = sc.scrollTop, maxAfter = sc.scrollHeight - sc.clientHeight;
    return { rCalls: rCalls, stBefore: stBefore, stAfter: stAfter,
      scrollOk: Math.abs(stAfter - Math.min(stBefore, maxAfter)) <= 1,
      focusOk: !!ae && ae.getAttribute && ae.getAttribute('onclick') === pickOc && ae.textContent.indexOf('已选') >= 0,
      changed: !pickBtn.isConnected };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 uiPick 点政策卡局部刷新：0 render、保留滚动、焦点归还到同 onclick 的新按钮", !C.err &&
    C.rCalls === 0 && C.scrollOk && C.focusOk && C.changed, C);

  /* D1. uiPickRegion 局部刷新 0 render；缺 .polx-wrap 时回退 render() */
  const D = await page.eval(`(function(){try{
    var wrap = document.querySelector('.polx-wrap'), oldHtml = wrap.innerHTML;
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    HX.policy.uiPickRegion('');
    window.render = oR;
    var regionOk = rCalls === 0 && document.querySelector('.polx-wrap') === wrap && wrap.innerHTML !== oldHtml;
    // 缺容器回退
    wrap.parentNode.removeChild(wrap);
    var r2 = 0, oR2 = window.render;
    window.render = function(){ r2++; return oR2.apply(this, arguments); };
    var anyPick = document.querySelector('.polx-tab');
    HX.policy.uiPickTerm(1);
    window.render = oR2;
    return { regionOk: regionOk, rCalls: rCalls, fbR: r2, restored: !!document.querySelector('.polx-wrap') };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 uiPickRegion 局部刷新 0 render；.polx-wrap 缺失时 uiPickTerm 回退 render() 并恢复容器", !D.err &&
    D.regionOk && D.rCalls === 0 && D.fbR >= 1 && D.restored, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
