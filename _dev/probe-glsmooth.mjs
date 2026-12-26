export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515121,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.globe");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].v === GAME_VERSION && PATCHNOTES[i].name === '轻球') has = true;
    return { okVer: !!m && +m[1] >= 121, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '', rl: typeof HX.globe.refreshLocal === 'function' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.121、公告「轻球」在列且 lead 句号收尾、refreshLocal 已导出", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。" && A.rl, A);

  /* B1. 切页签局部刷新：0 render / 0 save，标题页签栏节点不动，选中态与焦点正确 */
  const B = await page.eval(`(function(){try{
    HX.globe.act('tab', 'home');
    G.screen = 'globe'; location.hash = '#/game'; window.render();
    var sc0 = document.querySelector('.scr-globe'), head0 = document.querySelector('.gl-head'), slot0 = document.querySelector('.gl-body-slot');
    if (!sc0 || !head0 || !slot0) return { noDom: true };
    var homeInner = slot0.innerHTML;
    var btn = document.querySelector(".gl-tab[data-gt='firms']");
    btn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    btn.click();
    window.render = oR; window.save = oS;
    var ons = document.querySelectorAll('.gl-tab.on'), apOn = document.querySelectorAll('.gl-tab[aria-pressed="true"]');
    return {
      rCalls: rCalls, sCalls: sCalls,
      sameSc: document.querySelector('.scr-globe') === sc0,
      sameHead: document.querySelector('.gl-head') === head0,
      sameSlotWrap: document.querySelector('.gl-body-slot') === slot0,
      bodyChanged: slot0.innerHTML !== homeInner,
      hasFilter: !!slot0.querySelector('.gl-filter') && !!document.getElementById('gl-q'),
      onOk: ons.length === 1 && ons[0].getAttribute('data-gt') === 'firms' && apOn.length === 1 && apOn[0] === ons[0],
      focusOk: document.activeElement === btn,
      top: sc0.scrollTop
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 切「全球个股」局部换正文：0 render/save、head 不动、选中态与焦点正确", !B.err &&
    B.rCalls === 0 && B.sCalls === 0 && B.sameSc && B.sameHead && B.sameSlotWrap && B.bodyChanged && B.hasFilter && B.onOk && B.focusOk && B.top === 0, B);

  /* C1. 交易所 select 筛选（onchange 委托）+ 排序保留滚动与 select 焦点 + 搜索后焦点回 #gl-q */
  const C = await page.eval(`(function(){try{
    var out = {};
    var sels = document.querySelectorAll('.gl-filter select.gl-sel'), exSel = null, sortSel = null;
    for (var i=0;i<sels.length;i++){
      var oc = sels[i].getAttribute('onchange') || '';
      if (oc.indexOf("act('ex'") >= 0) exSel = sels[i];
      if (oc.indexOf("act('sort'") >= 0) sortSel = sels[i];
    }
    if (!exSel || !sortSel || exSel.options.length < 2) return { noSel: true };
    var exVal = exSel.options[1].value;
    exSel.value = exVal;
    exSel.focus({ preventScroll: true });
    var f0 = document.querySelector('.gl-filter'), rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    exSel.dispatchEvent(new Event('change'));
    out.ex0Render = rCalls === 0 && sCalls === 0;
    out.exState = HX.globe._ui().ex === exVal && HX.globe._ui().tab === 'firms';
    out.exFilterReplaced = document.querySelector('.gl-filter') !== f0;
    var ae = document.activeElement;
    out.exFocusKept = !!ae && ae.tagName === 'SELECT' && (ae.getAttribute('onchange')||'').indexOf("act('ex'") >= 0 && ae.value === exVal;

    // 排序保留滚动（尽量滚到非零）
    var sc = document.querySelector('.scr-globe');
    var stTarget = Math.min(80, Math.max(0, sc.scrollHeight - sc.clientHeight));
    sc.scrollTop = stTarget;
    var stBefore = sc.scrollTop;
    sortSel = null; sels = document.querySelectorAll('.gl-filter select.gl-sel');
    for (var j=0;j<sels.length;j++) if ((sels[j].getAttribute('onchange')||'').indexOf("act('sort'") >= 0) sortSel = sels[j];
    sortSel.focus({ preventScroll: true });
    sortSel.value = 'chg';
    sortSel.dispatchEvent(new Event('change'));
    var stAfter = sc.scrollTop, maxAfter = sc.scrollHeight - sc.clientHeight;
    out.sortState = HX.globe._ui().sort === 'chg';
    out.sortScrollKept = Math.abs(stAfter - Math.min(stBefore, maxAfter)) <= 1;
    out.sortFocusKept = !!document.activeElement && document.activeElement.tagName === 'SELECT' && document.activeElement.value === 'chg';
    out.sort0SaveRender = rCalls === 0 && sCalls === 0;

    // 搜索后焦点与光标回 #gl-q
    var firm0 = HX.globe.instruments(G).filter(function(f){return f.listed && f.name;})[0];
    var qv = firm0.name.slice(0, 2);
    document.getElementById('gl-q').value = qv;
    var sbtn = null, bs = document.querySelectorAll('.gl-filter button');
    for (var k=0;k<bs.length;k++) if ((bs[k].getAttribute('onclick')||'').indexOf("act('q'") >= 0) sbtn = bs[k];
    sbtn.click();
    window.render = oR; window.save = oS;
    out.qState = HX.globe._ui().q === qv;
    out.qFocus = !!document.activeElement && document.activeElement.id === 'gl-q' && document.getElementById('gl-q').value === qv;
    out.qTop = sc.scrollTop === 0;
    out.all0 = rCalls === 0 && sCalls === 0;
    out.rCalls = rCalls; out.sCalls = sCalls;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 ex/sort/q 局部刷新：0 save/render、select 焦点与滚动保留、搜索焦点回 #gl-q", !C.err &&
    C.ex0Render && C.exState && C.exFilterReplaced && C.exFocusKept && C.sortState && C.sortScrollKept && C.sortFocusKept && C.sort0SaveRender && C.qState && C.qFocus && C.qTop && C.all0, C);

  /* D1. open/back 个股详情局部切换 + 缺槽位回退 save+render */
  const D = await page.eval(`(function(){try{
    HX.globe.act('ex', 'all');
    document.getElementById('gl-q').value = '';
    HX.globe.act('q');
    HX.globe.act('tab', 'firms');
    var f = HX.globe.instruments(G).filter(function(x){return x.listed && x.status === 'active';})[0];
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    HX.globe.act('open', f.id);
    var openOk = HX.globe._ui().tab === 'detail' && HX.globe._ui().firm === f.id;
    var onD = document.querySelector('.gl-tab.on');
    var openTabOk = onD && onD.getAttribute('data-gt') === 'detail' && onD.getAttribute('aria-pressed') === 'true';
    var openTop = document.querySelector('.scr-globe').scrollTop === 0;
    HX.globe.act('back');
    window.render = oR; window.save = oS;
    var backOk = HX.globe._ui().tab === 'firms' && HX.globe._ui().firm === null;
    var onB = document.querySelector('.gl-tab.on');
    var backTabOk = onB && onB.getAttribute('data-gt') === 'firms';
    var local0 = (rCalls === 0 && sCalls === 0) || (rCalls === 0 && sCalls === 0);

    // 缺 .gl-body-slot 时回退原 save+render
    HX.globe.act('open', f.id);
    var slot = document.querySelector('.gl-body-slot');
    slot.parentNode.removeChild(slot);
    var r2 = 0, s2 = 0, oR2 = window.render, oS2 = window.save;
    window.render = function(){ r2++; return oR2.apply(this, arguments); };
    window.save = function(){ s2++; return oS2.apply(this, arguments); };
    HX.globe.act('back');
    window.render = oR2; window.save = oS2;
    return { openOk: openOk, openTabOk: openTabOk, openTop: openTop, backOk: backOk, backTabOk: backTabOk,
      localR: rCalls, localS: sCalls, fbR: r2, fbS: s2, slotRestored: !!document.querySelector('.gl-body-slot') };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 open/back 局部切换（0 save/render）且槽位缺失时回退 save+render 并恢复槽位", !D.err &&
    D.openOk && D.openTabOk && D.openTop && D.backOk && D.backTabOk && D.localR === 0 && D.localS === 0 && D.fbR >= 1 && D.fbS >= 1 && D.slotRestored, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
