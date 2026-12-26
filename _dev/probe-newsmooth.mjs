export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515128,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.news");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '轻闻') has = true;
    return { okVer: !!m && +m[1] >= 128, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '', rl: typeof HX.news.refreshLocal === 'function' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.128、公告「轻闻」在列且 lead 句号收尾、refreshLocal 导出", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。" && A.rl, A);

  /* B1. setTab 局部刷新：0 render/save，外壳与页签按钮不动，回顶，正文替换且与全量 render 一致 */
  const B = await page.eval(`(function(){try{
    G.screen = 'news'; location.hash = '#/game'; window.render();
    var wrap0 = document.querySelector('.nws-wrap'), tabs0 = document.querySelector('.nws-tabs'), body0 = document.querySelector('.nws-body-slot');
    var btn = null, tabs = document.querySelectorAll('.nws-tab');
    for (var i = 0; i < tabs.length; i++) if (!tabs[i].classList.contains('on')) { btn = tabs[i]; break; }
    if (!btn || !body0) return { noDom: true };
    var oc = btn.getAttribute('onclick'), tabN = tabs.length, oldBodyHtml = body0.innerHTML;
    var sc = wrap0.closest('.screen');
    sc.scrollTop = Math.min(80, Math.max(0, sc.scrollHeight - sc.clientHeight));
    btn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    btn.click();
    window.render = oR; window.save = oS;
    var newBody = document.querySelector('.nws-body-slot');
    var ons = document.querySelectorAll('.nws-tab.on'), apOn = document.querySelectorAll('.nws-tab[aria-pressed="true"]');
    var localOk = {
      r0: rCalls === 0, s0: sCalls === 0,
      sameWrap: document.querySelector('.nws-wrap') === wrap0,
      sameTabs: document.querySelector('.nws-tabs') === tabs0,
      bodyReplaced: newBody === body0 && newBody.innerHTML !== oldBodyHtml,
      tabN: document.querySelectorAll('.nws-tab').length === tabN,
      onOk: ons.length === 1 && ons[0] === btn && apOn.length === 1 && apOn[0] === btn && btn.getAttribute('aria-pressed') === 'true',
      focusOk: document.activeElement === btn,
      top0: sc.scrollTop === 0,
      qCleared: (document.getElementById('nws-q') || {}).value === ''
    };
    var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; };
    var localHtml = norm(document.querySelector('.nws-wrap'));
    window.render();
    var fullHtml = norm(document.querySelector('.nws-wrap'));
    return { localOk: localOk, rCalls: rCalls, sCalls: sCalls, eqFull: localHtml === fullHtml, localLen: localHtml.length, fullLen: fullHtml.length };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 setTab 局部刷新：0 render/save、外壳与页签节点不动、回顶、高亮与焦点正确、与全量 render 一致", !B.err &&
    B.rCalls === 0 && B.sCalls === 0 && B.eqFull &&
    B.localOk.r0 && B.localOk.s0 && B.localOk.sameWrap && B.localOk.sameTabs && B.localOk.bodyReplaced && B.localOk.tabN && B.localOk.onOk && B.localOk.focusOk && B.localOk.top0 && B.localOk.qCleared, B);

  /* C1. setQuery 搜索局部刷新：0 render/save，搜索栏与正文替换，出现清除按钮，页签取消高亮，焦点回搜索框，与全量 render 一致 */
  const C = await page.eval(`(function(){try{
    var N = HX.news.ensure(G), item = (N.items || [])[0];
    var qv = item ? String(item.title || '').slice(0, 2) : '经济';
    var sc = document.querySelector('.nws-wrap').closest('.screen');
    var sSlot0 = document.querySelector('.nws-search-slot'), bSlot0 = document.querySelector('.nws-body-slot');
    var sHtml0 = sSlot0.innerHTML, bHtml0 = bSlot0.innerHTML;
    var qel = document.getElementById('nws-q');
    qel.value = qv;
    sc.scrollTop = Math.min(60, Math.max(0, sc.scrollHeight - sc.clientHeight));
    var stBefore = sc.scrollTop;
    qel.focus({ preventScroll: true });
    var sbtn = null, bs = document.querySelectorAll('.nws-search button');
    for (var i = 0; i < bs.length; i++) if ((bs[i].getAttribute('onclick') || '').indexOf('setQuery(document') >= 0) sbtn = bs[i];
    if (!sbtn) return { noSearchBtn: true };
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    sbtn.click();
    window.render = oR; window.save = oS;
    var stAfter = sc.scrollTop, maxAfter = sc.scrollHeight - sc.clientHeight;
    var qel2 = document.getElementById('nws-q');
    var clearBtn = null, b2 = document.querySelectorAll('.nws-search button');
    for (var j = 0; j < b2.length; j++) if ((b2[j].getAttribute('onclick') || '').indexOf("setQuery('')") >= 0) clearBtn = b2[j];
    var sNow = document.querySelector('.nws-search-slot'), bNow = document.querySelector('.nws-body-slot');
    var pre = {
      searchReplaced: sNow === sSlot0 && sNow.innerHTML !== sHtml0,
      bodyReplaced: bNow === bSlot0 && bNow.innerHTML !== bHtml0,
      hasClear: !!clearBtn,
      qVal: qel2 ? qel2.value : null,
      qFocus: document.activeElement === qel2,
      tabsOff: document.querySelectorAll('.nws-tab.on').length === 0 && document.querySelectorAll('.nws-tab[aria-pressed="true"]').length === 0,
      hasSearchTitle: bNow.textContent.indexOf('搜索「' + qv + '」') >= 0
    };
    var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; };
    var localHtml = norm(document.querySelector('.nws-wrap'));
    window.render();
    var fullHtml = norm(document.querySelector('.nws-wrap'));
    return {
      rCalls: rCalls, sCalls: sCalls, pre: pre,
      eqFull: localHtml === fullHtml, localLen: localHtml.length, fullLen: fullHtml.length,
      stBefore: stBefore, stAfter: stAfter, maxAfter: maxAfter
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 setQuery 搜索局部刷新：0 render/save、搜索栏与正文替换、清除按钮出现、页签取消高亮、焦点回 #nws-q、与全量 render 一致", !C.err &&
    C.rCalls === 0 && C.sCalls === 0 && C.eqFull && C.stAfter <= Math.max(C.stBefore, C.maxAfter) + 1 &&
    C.pre.searchReplaced && C.pre.bodyReplaced && C.pre.hasClear && C.pre.qFocus && C.pre.tabsOff && C.pre.hasSearchTitle, C);

  /* C2. 清除搜索恢复栏目高亮与输入框 */
  const C2 = await page.eval(`(function(){try{
    var clearBtn = null, b2 = document.querySelectorAll('.nws-search button');
    for (var j = 0; j < b2.length; j++) if ((b2[j].getAttribute('onclick') || '').indexOf("setQuery('')") >= 0) clearBtn = b2[j];
    if (!clearBtn) return { noClear: true };
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    clearBtn.click();
    window.render = oR;
    var ons = document.querySelectorAll('.nws-tab.on');
    return { rCalls: rCalls, qVal: (document.getElementById('nws-q') || {}).value, onN: ons.length, onAp: ons.length === 1 ? ons[0].getAttribute('aria-pressed') : null,
      clearGone: document.querySelectorAll('.nws-search button').length === 1, focusQ: document.activeElement && document.activeElement.id === 'nws-q' };
  }catch(e){return {err:String(e)};}})()`);
  ok("C2 清除搜索：0 render、输入框清空且焦点保留、栏目页签恢复高亮、清除按钮消失", !C2.err && C2.rCalls === 0 && C2.qVal === '' && C2.onN === 1 && C2.onAp === 'true' && C2.clearGone && C2.focusQ, C2);

  /* D1. 同键 setTab 不改 DOM；槽位缺失回退 save()+render() */
  const D = await page.eval(`(function(){try{
    var slot = document.querySelector('.nws-body-slot'), html0 = slot.innerHTML;
    var active = document.querySelector('.nws-tab.on');
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    active.click();
    window.render = oR;
    var sameKeyOk = rCalls === 0 && document.querySelector('.nws-body-slot') === slot && slot.innerHTML === html0;
    // 移除槽位模拟缺失
    slot.parentNode.removeChild(slot);
    var r2 = 0, s2 = 0, oR2 = window.render, oS2 = window.save;
    window.render = function(){ r2++; return oR2.apply(this, arguments); };
    window.save = function(){ s2++; return oS2.apply(this, arguments); };
    HX.news.setTab('archive');
    window.render = oR2; window.save = oS2;
    var on = document.querySelector('.nws-tab.on');
    return { sameKeyOk: sameKeyOk, fbR: r2, fbS: s2, restored: !!document.querySelector('.nws-body-slot'), onNt: on ? on.getAttribute('data-nt') : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 同键 setTab 不改 DOM；槽位缺失时回退 save()+render() 并恢复正确栏目", !D.err &&
    D.sameKeyOk && D.fbR >= 1 && D.fbS >= 1 && D.restored && D.onNt === 'archive', D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
