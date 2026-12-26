export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '轻启') has = true;
    return { okVer: !!m && +m[1] >= 131, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.131、公告「轻启」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  const normFn = `function norm(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('[tabindex="0"][onclick]'), function(el){ if(el.tagName!=='BUTTON'&&el.tagName!=='A'){} }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; }`;

  /* B1. 七步切换 startStepGo / startNext / startBack：0 render、外层与公告展开态保留、与全量一致 */
  const B1 = await page.eval(`(function(){try{
    ${normFn}
    location.hash = '#/start'; window.render();
    pnToggle();
    var pnOpen0 = document.querySelector('.pn').classList.contains('pn-open');
    var card0 = document.querySelector('.start-card'), start0 = document.querySelector('.start-wiz');
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    var stepsOk = true;
    for (var i = 0; i < START_STEPS.length; i++) {
      startStepGo(i);
      if (document.querySelectorAll('.wstep.on').length !== 1 || document.querySelectorAll('.wiz-main .pane').length !== 1 || _startStep !== i) stepsOk = false;
    }
    startNext(); startBack();
    var afterBack = _startStep;
    window.render = oR;
    var pnOpen1 = document.querySelector('.pn').classList.contains('pn-open');
    var sameOuter = document.querySelector('.start-wiz') === start0 && document.querySelector('.start-card') === card0;
    startStepGo(3);
    var localHtml = norm(document.querySelector('.start-card'));
    window.render();
    var fullHtml = norm(document.querySelector('.start-card'));
    pnToggle(); // restore collapsed
    return { rCalls: rCalls, stepsOk: stepsOk, afterBack: afterBack, pnOpen0: pnOpen0, pnOpen1: pnOpen1, sameOuter: sameOuter, eq: localHtml === fullHtml };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 七步切换局部刷新：0 render、外层与公告展开态保留、步数导航正确、与全量 render 一致",
    !B1.err && B1.rCalls === 0 && B1.stepsOk && B1.afterBack === 5 && B1.pnOpen0 && B1.pnOpen1 && B1.sameOuter && B1.eq, B1);

  /* B2. 第 5/6 步：pickGender / pickSlot / setImpSlot，姓名、种子与粘贴文本保留 */
  const B2 = await page.eval(`(function(){try{
    ${normFn}
    startStepGo(5);
    var inp = document.getElementById('pcNameInput');
    if (!inp) return { noInp: true, step: _startStep };
    inp.value = '林知远'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    var gBtn = null, gbs = document.querySelectorAll('button[onclick]');
    for (var i = 0; i < gbs.length; i++) { var o = gbs[i].getAttribute('onclick'); if (o.indexOf('pickGender(') >= 0 && !gbs[i].classList.contains('on')) { gBtn = gbs[i]; break; } }
    if (!gBtn) return { noGBtn: true };
    var gOc = gBtn.getAttribute('onclick');
    gBtn.focus({ preventScroll: true });
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    gBtn.click();
    var nameKept = document.getElementById('pcNameInput') && document.getElementById('pcNameInput').value === '林知远';
    var focusG = document.activeElement && document.activeElement.getAttribute('onclick') === gOc;

    startStepGo(6);
    var sIn = document.getElementById('seedInput');
    if (sIn) { sIn.value = '778899'; sIn.dispatchEvent(new Event('input', { bubbles: true })); }
    var imp = document.getElementById('impBox');
    if (imp) imp.value = '{"test":"keep-me"}';
    pickSlot(2); setImpSlot(3);
    window.render = oR;
    var seedKept = document.getElementById('seedInput') && document.getElementById('seedInput').value === '778899';
    var impKept = !imp || (document.getElementById('impBox') && document.getElementById('impBox').value === '{"test":"keep-me"}');
    var slotOk = _slotPick === 2 && _impSlot === 3 && curSlotPick() === 2;
    var impChips = document.querySelectorAll('button[onclick^="setImpSlot("]');
    var apOk = true, trueN = 0;
    for (var j = 0; j < impChips.length; j++) { if (impChips[j].getAttribute('aria-pressed') === 'true') trueN++; }
    if (impChips.length) apOk = (trueN === 1);
    var localHtml = norm(document.querySelector('.start-card'));
    window.render();
    var fullHtml = norm(document.querySelector('.start-card'));
    return { rCalls: rCalls, nameKept: nameKept, focusG: focusG, seedKept: seedKept, impKept: impKept, slotOk: slotOk, apOk: apOk, impN: impChips.length, eq: localHtml === fullHtml };
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 预览/确认步性别与存档位选择局部刷新：0 render、姓名种子与导入文本保留、焦点与 aria 同步、与全量一致",
    !B2.err && !B2.noInp && !B2.noGBtn && B2.rCalls === 0 && B2.nameKept && B2.focusG && B2.seedKept && B2.impKept && B2.slotOk && B2.apOk && B2.eq, B2);

  /* B3. 第 1 步 pickBg 点击选项卡局部刷新，焦点归还 */
  const B3 = await page.eval(`(function(){try{
    ${normFn}
    startStepGo(1);
    var btns = Array.prototype.slice.call(document.querySelectorAll('button.bg-card')).filter(function(b){ return (b.getAttribute('onclick')||'').indexOf('pickBg(') >= 0 && !b.classList.contains('on'); });
    if (!btns.length) return { noBtn: true };
    var pickB = btns[0], oc = pickB.getAttribute('onclick');
    pickB.focus({ preventScroll: true });
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    pickB.click();
    window.render = oR;
    var still = null, allB = document.querySelectorAll('button[onclick]');
    for (var i = 0; i < allB.length; i++) if (allB[i].getAttribute('onclick') === oc) { still = allB[i]; break; }
    var focusOk = document.activeElement === still;
    var localHtml = norm(document.querySelector('.start-card'));
    window.render();
    var fullHtml = norm(document.querySelector('.start-card'));
    return { rCalls: rCalls, btnFound: !!still, onNow: still && still.classList.contains('on'), focusOk: focusOk, eq: localHtml === fullHtml };
  }catch(e){return {err:String(e)};}})()`);
  ok("B3 家庭/背景选项卡点击局部刷新：0 render、选中按钮更新、焦点归还、与全量 render 一致",
    !B3.err && !B3.noBtn && B3.rCalls === 0 && B3.btnFound && B3.onNow && B3.focusOk && B3.eq, B3);

  /* B4. 起点 pickOrigin（第3步）/ 岗位 pickSec（第4步）/ 来路 pickTrait（第2步）局部刷新与全量等价 */
  const B4 = await page.eval(`(function(){try{
    ${normFn}
    var rCalls = 0, oR = window.render;
    startStepGo(3);
    var targetO = null;
    for (var i = 0; i < ORIGIN_NODES.length; i++) {
      var k = ORIGIN_NODES[i].key;
      if (k !== _originPick && !isLockedOrigin(ORIGIN_NODES[i]) && !bgRouteBlock(k, _bgPick)) { targetO = k; break; }
    }
    if (!targetO) return { noO: true };
    var oCard = document.querySelector('button.og-card[onclick*="' + targetO + '"]');
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    if (oCard) { oCard.focus({ preventScroll: true }); oCard.click(); } else pickOrigin(targetO);
    var oOk = _originPick === targetO, ogOn = document.querySelector('.og-card.on') && document.querySelector('.og-card.on').getAttribute('onclick').indexOf("'" + targetO + "'") >= 0;

    startStepGo(4);
    var sBtns = document.querySelectorAll('.sec-pick button[onclick]'), sB = null;
    for (var s = 0; s < sBtns.length; s++) if (!sBtns[s].classList.contains('on')) { sB = sBtns[s]; break; }
    var secOk = true;
    if (sB) {
      var sOc = sB.getAttribute('onclick');
      sB.focus({ preventScroll: true }); sB.click();
      var sAll = document.querySelectorAll('.sec-pick button[onclick]');
      secOk = false;
      for (var s2 = 0; s2 < sAll.length; s2++) if (sAll[s2].getAttribute('onclick') === sOc && sAll[s2].classList.contains('on')) secOk = true;
    }

    startStepGo(2);
    var tBtn = null, tBtns = document.querySelectorAll('button[onclick]');
    for (var t = 0; t < tBtns.length; t++) { var toc = tBtns[t].getAttribute('onclick') || ''; if (toc.indexOf('pickTrait(') === 0 && !tBtns[t].classList.contains('on')) { tBtn = tBtns[t]; break; } }
    var trOn = false, trOff = false, trk = null;
    if (tBtn) {
      tBtn.focus({ preventScroll: true }); tBtn.click();
      trOn = (_traitPick !== '' && _traitPick !== undefined && _traitPick !== null);
      trk = _traitPick;
      if (trk) { pickTrait(trk); trOff = (_traitPick === ''); }
    }
    window.render = oR;
    var localHtml = norm(document.querySelector('.start-card'));
    window.render();
    var fullHtml = norm(document.querySelector('.start-card'));
    return { rCalls: rCalls, targetO: targetO, oOk: oOk, ogOn: ogOn, secOk: secOk, trOn: trOn, trOff: trOff, trk: trk, eq: localHtml === fullHtml };
  }catch(e){return {err:String(e)};}})()`);
  ok("B4 起点/岗位/来路选择与再点取消局部刷新：0 render、卡片选中态同步、与全量 render 一致",
    !B4.err && !B4.noO && B4.rCalls === 0 && B4.oOk && B4.ogOn && B4.secOk && B4.trOn && B4.trOff && B4.eq, B4);

  /* B5. 第 5 步肖像 HX.portraits.pickPor 局部刷新，包装后的 pickGender 重置肖像也局部刷新 */
  const B5 = await page.eval(`(function(){try{
    ${normFn}
    startStepGo(5);
    var pp = document.querySelectorAll('.porpick .ppick');
    if (pp.length < 2) return { fewPor: pp.length };
    var btn = null;
    for (var i = 0; i < pp.length; i++) if (!pp[i].classList.contains('on')) { btn = pp[i]; break; }
    var oc = btn.getAttribute('onclick');
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    btn.click();
    var porSet = !!_porPick, onCount = document.querySelectorAll('.porpick .ppick[aria-pressed="true"]').length;
    var nb = null, all = document.querySelectorAll('.porpick .ppick');
    for (var j = 0; j < all.length; j++) if (all[j].getAttribute('onclick') === oc) { nb = all[j]; break; }
    // same por repeat no DOM change
    var firstPor = document.querySelector('.porpick');
    var m = oc.match(/pickPor\('([^']+)'\)/);
    if (m) HX.portraits.pickPor(m[1]);
    var sameKept = document.querySelector('.porpick') === firstPor;
    // gender via wrapper
    var gNext = _genderPick === '男' ? '女' : '男';
    pickGender(gNext);
    window.render = oR;
    var gOk = _genderPick === gNext && _porPick === null && document.querySelectorAll('.porpick .ppick').length >= 2;
    var localHtml = norm(document.querySelector('.start-card'));
    window.render();
    var fullHtml = norm(document.querySelector('.start-card'));
    return { rCalls: rCalls, porSet: porSet, onCount: onCount, nbOn: nb && nb.classList.contains('on'), sameKept: sameKept, gOk: gOk, eq: localHtml === fullHtml };
  }catch(e){return {err:String(e)};}})()`);
  ok("B5 预览肖像挑选与性别切换局部刷新：0 render、aria-pressed 单选、重复点不动 DOM、与全量一致",
    !B5.err && !B5.fewPor && B5.rCalls === 0 && B5.porSet && B5.onCount === 1 && B5.nbOn && B5.sameKept && B5.gOk && B5.eq, B5);

  await sleep(220);
  const shot1 = await page.send("Page.captureScreenshot", { format: "png" });
  const fs = await import("node:fs");
  fs.writeFileSync("_dev/_shot131-pv.png", Buffer.from(shot1.data, "base64"));

  /* B6. 回退：非入局页 setImpSlot / startLocal 缺失容器回退 render() */
  const B6 = await page.eval(`(function(){try{
    var okLocalOff = (function(){ location.hash = '#/game'; return startLocal(); })();
    location.hash = '#/start'; window.render();
    var card = document.querySelector('.start-card');
    card.parentNode.removeChild(card);
    var rf = 0, oR = window.render;
    window.render = function(){ rf++; return oR.apply(this, arguments); };
    startStepGo(1);
    window.render = oR;
    startStepGo(0);
    return { offGameStartLocal: okLocalOff, fallbackRender: rf, backStep: _startStep };
  }catch(e){return {err:String(e)};}})()`);
  ok("B6 非入局页与缺容器回退原 render()，复原后步进正常", !B6.err && B6.offGameStartLocal === false && B6.fallbackRender >= 1 && B6.backStep === 0, B6);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
