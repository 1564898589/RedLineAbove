import fs from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',5130132,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const normFn = `
    function norm(el){
      if(!el)return "";
      var c=el.cloneNode(true);
      var all=[c].concat(Array.prototype.slice.call(c.querySelectorAll("*")));
      all.forEach(function(n){
        if(n.classList&&n.classList.length){
          Array.prototype.slice.call(n.classList).forEach(function(k){ if(k.indexOf("hx-fx-")===0)n.classList.remove(k); });
        }
        if(n.getAttribute&&n.getAttribute("role")==="heading")n.removeAttribute("tabindex");
      });
      return c.outerHTML;
    }
  `;

  /* A1. 公告与全局局部刷新函数（版本无关按 name 查公告） */
  const A1 = await page.eval(`(function(){
    var pn = PATCHNOTES[0], has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '轻看') { has = true; break; }
    return { okVer: /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || "") && +RegExp.$1 >= 132, pnSame: pn && pn.v === GAME_VERSION,
      has: has, leadEnd: pn && pn.name === '轻看' ? pn.lead.slice(-1) : '', tuneN: pn && pn.name === '轻看' ? pn.groups[0].items.length : 0,
      fns: typeof briefLocal === 'function' && typeof hbLocal === 'function' && typeof sowLocal === 'function' && !!(window.HX && HX.facGrid && HX.facGrid.panelHtml) };
  })()`);
  ok("A1 版本 ≥0.93.132、公告「轻看」在列（lead 句号收尾）且四处局部刷新函数就位", A1.okVer && A1.pnSame && A1.has && A1.leadEnd === "。" && A1.tuneN === 4 && A1.fns, A1);

  /* B1. 行动预览卡：打开/关闭免 render 免 save、遮罩与滚动锁同步、与全量一致、关闭归还焦点 */
  const B1 = await page.eval(`(function(){try{
    ${normFn}
    G.queue = []; G.ended = false; G.screen = null; G.sowPick = null; G.personView = null;
    if (document.querySelector('.person-modal')) closePerson();
    G.screen = null;
    location.hash = '#/game';
    render();
    var q = document.querySelector('#app .action-grid .act-q');
    if (!q) return { noQ: true };
    var sc0 = document.querySelector('#app .screen') || document.querySelector('#app .layout');
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    q.click();
    var ov0 = document.querySelector('#app .overlay');
    var openOk = !!(ov0 && ov0.querySelector('.act-brief')) && document.body.classList.contains('modal-lock');
    var scKeptOpen = (document.querySelector('#app .screen') || document.querySelector('#app .layout')) === sc0;
    var rowsN = ov0 ? ov0.querySelectorAll('.act-brief .ab-row').length : 0;
    var localOv = norm(ov0);
    window.render();
    var fullOv = norm(document.querySelector('#app .overlay'));
    var eqOpen = localOv === fullOv;
    sc0 = document.querySelector('#app .screen') || document.querySelector('#app .layout');
    rCalls = 0;
    var closeBtn = ov0 ? ov0.querySelector('button[onclick*="closeActionBrief"]') : null;
    if (closeBtn) closeBtn.click(); else closeActionBrief();
    window.render = oR; window.save = oS;
    var closedOk = !document.querySelector('#app .overlay') && !document.body.classList.contains('modal-lock');
    var scKeptClose = (document.querySelector('#app .screen') || document.querySelector('#app .layout')) === sc0;
    var focusBack = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#app'));
    G.screen = 'map'; var rf = 0, oR2 = window.render;
    window.render = function(){ rf++; return oR2.apply(this, arguments); };
    closeActionBrief();
    window.render = oR2;
    G.screen = null; location.hash = '#/game'; render();
    return { rCalls: rCalls, sCalls: sCalls, openOk: openOk, scKeptOpen: scKeptOpen,
      rowsN: rowsN, eqOpen: eqOpen, closedOk: closedOk, scKeptClose: scKeptClose, focusBack: focusBack, fbRender: rf };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 行动预览卡打开/关闭局部插拔：0 render 0 save、滚动锁正常、与全量一致、关闭归还焦点、非主屏回退",
    !B1.err && !B1.noQ && B1.rCalls === 0 && B1.sCalls === 0 && B1.openOk && B1.scKeptOpen && B1.rowsN >= 4 && B1.eqOpen && B1.closedOk && B1.scKeptClose && B1.focusBack && B1.fbRender >= 1, B1);

  /* B2. 应知应会：检索后点词条 / 上下格 / 目录开合局部刷新，搜索框节点与值保留，与全量等价 */
  const B2 = await page.eval(`(function(){try{
    ${normFn}
    G.queue = []; G.screen = 'handbook'; _hbQ = ''; _hbNav = false;
    location.hash = '#/game'; render();
    var sc0 = document.querySelector('#app .screen');
    var qIn = document.getElementById('hb-q');
    qIn.value = '晋升';
    hbSearch('晋升');
    var qValAfterSearch = document.getElementById('hb-q').value;
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    var items = document.querySelectorAll('#hb-list .hb-it:not(.op)');
    if (!items.length) items = document.querySelectorAll('#hb-list .hb-it');
    if (!items.length) { window.render = oR; return { noIt: true }; }
    items[0].click();
    var cur1 = _hbCur, i1 = hbSecOf(cur1).i;
    hbStep(1);
    var cur2 = _hbCur, i2 = hbSecOf(cur2).i;
    hbStep(-1);
    var cur3 = _hbCur;
    hbNav(true);
    var foldOn = document.querySelector('.hb-fold') && document.querySelector('.hb-fold').textContent.indexOf('收起') >= 0;
    var railOp = document.querySelector('.hb-rail') && document.querySelector('.hb-rail').classList.contains('op');
    hbNav(false);
    var foldOff = document.querySelector('.hb-fold') && document.querySelector('.hb-fold').textContent.trim() === '目录';
    window.render = oR;
    var sameScreen = document.querySelector('#app .screen') === sc0;
    var sameQIn = document.getElementById('hb-q') === qIn && qIn.value === qValAfterSearch;
    var stepOk = i2 === Math.min(i1 + 1, HB_TOC.length - 1) && cur3 === cur1;
    hbClearQ();
    var localHb = norm(document.querySelector('#app .hb'));
    window.render();
    var fullHb = norm(document.querySelector('#app .hb'));
    G.screen = null; var rf = 0, oR2 = window.render;
    window.render = function(){ rf++; return oR2.apply(this, arguments); };
    hbPick(HB_TOC[0][0]);
    window.render = oR2;
    return { rCalls: rCalls, sameScreen: sameScreen, sameQIn: sameQIn, qValAfterSearch: qValAfterSearch,
      stepOk: stepOk, foldOn: foldOn, railOp: railOp, foldOff: foldOff, eqHb: localHb === fullHb, fbRender: rf };
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 应知应会选词条/翻格/开合目录局部刷新：0 render、搜索框与检索值保留、折叠态同步、与全量等价、离屏回退",
    !B2.err && !B2.noIt && B2.rCalls === 0 && B2.sameScreen && B2.sameQIn && B2.qValAfterSearch === '晋升' && B2.stepOk && B2.foldOn && B2.railOp && B2.foldOff && B2.eqHb && B2.fbRender >= 1, B2);

  /* B3. 设施落格：选类型/点格子/进入与取消迁建局部刷新 .fg-panel-slot，保留节点，缺槽回退 */
  const B3 = await page.eval(`(function(){try{
    ${normFn}
    if (typeof facPanelHtml !== 'function' || typeof hxFacMyUnit !== 'function') return { skipApi: true };
    var u = hxFacMyUnit();
    if (!u) return { noU: true };
    G.screen = null; G.queue = [];
    var old = document.getElementById('__fgTest132'); if (old) old.parentNode.removeChild(old);
    var host = document.createElement('div'); host.id = '__fgTest132';
    host.style.cssText = 'position:fixed;left:-9999px;top:0;width:800px;';
    var sObj = { k: u.k, city: u.city, county: u.county, town: u.town };
    host.innerHTML = facPanelHtml(sObj);
    document.body.appendChild(host);
    var slot0 = host.querySelector('.fg-panel-slot');
    if (!slot0) { host.parentNode.removeChild(host); return { noSlot: true }; }
    var plan = hxCityPlan(u), cell = -1;
    for (var i = 0; i < plan.cells.length; i++) {
      var c = plan.cells[i]; if (c.z === '水') continue;
      var occ = G.hxFac.list.some(function(o){ return hxFacSame(o.u, u) && o.cell === i; });
      if (!occ) { cell = i; break; }
    }
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    HX.facGrid.pickType('market');
    HX.facGrid.pickCell(cell);
    var gs = slot0.querySelectorAll('svg[aria-label="设施落格图"] g[onclick]');
    var clickedG = false;
    for (var k = 0; k < gs.length; k++) {
      var oc = gs[k].getAttribute('onclick') || '';
      if (oc.indexOf('pickCell(') >= 0 && oc.indexOf('(' + cell + ')') >= 0) { gs[k].dispatchEvent(new MouseEvent('click', { bubbles: true })); clickedG = true; break; }
    }
    HX.facGrid.reloMode('__probe_none__');
    HX.facGrid.cancelRelo();
    var st = G.facGridUi;
    var stOk = st.type === 'market' && st.reloId === '';
    var localSlot = norm(slot0);
    var slotSame = host.querySelector('.fg-panel-slot') === slot0;
    window.render = oR;
    var fresh = document.createElement('div');
    fresh.innerHTML = facPanelHtml(sObj);
    var freshSlot = fresh.querySelector('.fg-panel-slot');
    if (freshSlot && window.armClickables) window.armClickables(freshSlot);
    if (freshSlot && window.armLandmarks) window.armLandmarks(freshSlot);
    var eqSlot = freshSlot ? (localSlot === norm(freshSlot)) : false;
    var removedSlot = host.querySelector('.fg-panel-slot');
    removedSlot.parentNode.removeChild(removedSlot);
    var rf = 0, oR2 = window.render;
    window.render = function(){ rf++; return oR2.apply(this, arguments); };
    HX.facGrid.pickType('school');
    window.render = oR2;
    host.parentNode.removeChild(host);
    var df = freshSlot ? norm(freshSlot) : '', di = -1;
    for (var q = 0; q < Math.max(localSlot.length, df.length); q++) if (localSlot[q] !== df[q]) { di = q; break; }
    return { rCalls: rCalls, slotSame: slotSame, stOk: stOk, clickedG: clickedG, eqSlot: eqSlot, fbRender: rf, di: di, a: di >= 0 ? localSlot.slice(Math.max(0, di - 50), di + 100) : '', b: di >= 0 ? df.slice(Math.max(0, di - 50), di + 100) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("B3 设施落格类型/格子/迁建态局部刷新：0 render、槽位节点保留、状态同步、与全量 panelHtml 等价、缺槽回退",
    B3.skipApi || (!B3.err && !B3.noU && !B3.noSlot && B3.rCalls === 0 && B3.slotSame && B3.stOk && B3.clickedG && B3.eqSlot && B3.fbRender >= 1), B3);

  /* B4. 人物档案「离间·拆哪一环」展开/收起局部刷新：弹窗不重建、免 render、与全量一致 */
  const B4 = await page.eval(`(function(){try{
    ${normFn}
    var cand = null, npcs = G.world.npcs || [];
    for (var i = 0; i < npcs.length && i < 150; i++) {
      var n = npcs[i];
      if (!n || n.alive === false || n.id === G.id) continue;
      try {
        var h = schemeLaunchBlock(n);
        if (h.indexOf('openSowPick(') >= 0) { cand = n; break; }
      } catch (e0) {}
    }
    if (!cand) return { noCand: true };
    G.queue = []; G.sowPick = null; G.screen = null;
    location.hash = '#/game'; render();
    openPerson(cand.id);
    var modal0 = document.querySelector('.person-modal');
    var box0 = modal0 && modal0.querySelector('.sch-launch');
    if (!modal0 || !box0) { closePerson(); return { noBox: true, hasModal: !!modal0 }; }
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    var openBtn = box0.querySelector('button[onclick*="openSowPick"]');
    openBtn.click();
    var box1 = document.querySelector('.person-modal .sch-launch');
    var modalSame = document.querySelector('.person-modal') === modal0;
    var boxReplaced = box1 !== box0;
    var opened = G.sowPick === cand.id && box1.querySelectorAll('button[onclick*="cancelSow"]').length === 1;
    var cancelBtn = box1.querySelector('button[onclick*="cancelSow"]');
    cancelBtn.click();
    window.render = oR;
    var box2 = document.querySelector('.person-modal .sch-launch');
    var closed = G.sowPick === null && !!box2.querySelector('button[onclick*="openSowPick"]');
    var localHtml = norm(box2);
    window.render();
    var fullHtml = norm(document.querySelector('.person-modal .sch-launch'));
    closePerson();
    G.personView = cand.id;
    var rf = 0, oR2 = window.render;
    window.render = function(){ rf++; return oR2.apply(this, arguments); };
    openSowPick(cand.id); cancelSow();
    window.render = oR2;
    if (document.querySelector('.person-modal')) closePerson();
    G.personView = null;
    return { rCalls: rCalls, modalSame: modalSame, boxReplaced: boxReplaced, opened: opened, closed: closed, eq: localHtml === fullHtml, fbRender: rf };
  }catch(e){return {err:String(e)};}})()`);
  ok("B4 人物档案离间选线展开/收起局部刷新：0 render、弹窗保留、关系线与按钮切换、与全量一致、无弹窗回退",
    !B4.err && !B4.noCand && !B4.noBox && B4.rCalls === 0 && B4.modalSame && B4.boxReplaced && B4.opened && B4.closed && B4.eq && B4.fbRender >= 1, B4);

  await page.eval(`(function(){ G.queue=[]; G.screen=null; if(G.personView)G.personView=null; location.hash='#/game'; render(); var q=document.querySelector('#app .action-grid .act-q'); if(q)q.click(); return true; })()`);
  await sleep(800);
  const shot1 = await page.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("_dev/_shot132-brief.png", Buffer.from(shot1.data, "base64"));

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
