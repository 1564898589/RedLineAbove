export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',5130130,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关：按 name 查公告） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '轻筛') has = true;
    return { okVer: !!m && +m[1] >= 130, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.130、公告「轻筛」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  /* B1. 同级榜 setRankTab 局部刷新 + setRankView 局部刷新 */
  const B = await page.eval(`(function(){try{
    function norm(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; }
    closeScreen(); openScreen('rank');
    var sc0 = document.querySelector('#app .screen');
    var mtabs = document.querySelectorAll('.rank-modes button.tab');
    if (mtabs.length < 2) return { noModes: true, n: mtabs.length };
    var btnM = mtabs[1], oldOn0 = document.querySelector('.rank-modes button.tab.on');
    btnM.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; };
    btnM.click();
    window.render = oR; window.save = oS;
    var sc1 = document.querySelector('#app .screen');
    var onM = document.querySelector('.rank-modes button.tab.on');
    var sameModeNodes = document.querySelectorAll('.rank-modes button.tab')[1] === btnM;
    // same-key repeat: list innerHTML and child node identity unchanged
    var firstRow0 = document.querySelector('.rank-wrap tbody tr');
    setRankTab(G.rankTab);
    var sameKeyKept = document.querySelector('.rank-wrap tbody tr') === firstRow0;
    var localTabHtml = norm(sc1);
    window.render();
    var fullTabHtml = norm(document.querySelector('#app .screen'));

    // setRankView
    var lad = document.querySelectorAll('.tabs.ladder button.tab');
    var pickV = null, pickT = null;
    for (var i = 0; i < lad.length; i++) { if (!lad[i].classList.contains('on')) { pickV = lad[i]; pickT = (lad[i].getAttribute('onclick') || '').match(/'([^']+)'/)[1]; break; } }
    if (!pickV) return { noLad: true };
    pickV.focus({ preventScroll: true });
    var sc2 = document.querySelector('#app .screen'), title0 = document.querySelector('.screen-top .st-t').textContent;
    var r2 = 0, s2 = 0, oR2 = window.render, oS2 = window.save;
    window.render = function(){ r2++; return oR2.apply(this, arguments); };
    window.save = function(){ s2++; };
    pickV.click();
    window.render = oR2; window.save = oS2;
    var sc3 = document.querySelector('#app .screen'), title1 = document.querySelector('.screen-top .st-t').textContent;
    var onLad = document.querySelector('.tabs.ladder button.tab.on');
    var focusOc = document.activeElement ? document.activeElement.getAttribute('onclick') : null;
    var localViewHtml = norm(sc3);
    window.render();
    var fullViewHtml = norm(document.querySelector('#app .screen'));
    // back to self board for clean state
    setRankView(boardKey()); setRankTab('total');
    return {
      tabR: rCalls, tabS: sCalls, tabSameSc: sc1 === sc0, sameModeNodes: sameModeNodes,
      modeOn: onM && onM.textContent, oldOn: oldOn0 && oldOn0.textContent, modeAp: onM && onM.getAttribute('aria-pressed'),
      sameKeyKept: sameKeyKept, eqTab: localTabHtml === fullTabHtml,
      viewR: r2, viewS: s2, viewSameSc: sc3 === sc2, titleChanged: title0 !== title1, title1: title1,
      onLadOk: !!onLad && onLad.getAttribute('aria-pressed') === 'true', focusOc: focusOc, wantOc: pickV.getAttribute('onclick'),
      eqView: localViewHtml === fullViewHtml
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 同级榜切模式局部刷新：0 render/save、页签节点原位保留且焦点不动、同键不重绘、与全量一致",
    !B.err && B.tabR === 0 && B.tabS === 0 && B.tabSameSc && B.sameModeNodes && B.modeAp === 'true' && B.modeOn !== B.oldOn && B.sameKeyKept && B.eqTab, B);
  ok("B2 同级榜切职级局部刷新：0 render/save、标题与阶梯选中态同步、焦点归还、与全量 render 一致",
    !B.err && B.viewR === 0 && B.viewS === 0 && B.viewSameSc && B.titleChanged && B.onLadOk && B.focusOc === B.wantOc && B.eqView, B);

  await sleep(200);
  await page.eval("(function(){setRankTab('gdp');return true;})()");
  await sleep(200);
  const shot1 = await page.send("Page.captureScreenshot", { format: "png" });
  const fs = await import("node:fs");
  fs.writeFileSync("_dev/_shot130-rank.png", Buffer.from(shot1.data, "base64"));

  /* C1. 会议与会人员四档筛选局部刷新（0 render、页签原位、同键不动 DOM、非议程回退 render） */
  const C = await page.eval(`(function(){try{
    G.meetState = null; G.screen = null; G.queue = []; G.lastMeetMo = -999; G.energy = 100; G.rank = Math.max(G.rank || 1, 4);
    try { openMeeting('exec'); } catch (e0) {}
    if (!G.meetState || G.meetState.phase !== 'agenda') {
      G.screen = null; G.queue = [];
      try { openMeeting(); } catch (e1) {}
    }
    if (!G.meetState || G.meetState.phase !== 'agenda') return { noMeet: true, ph: G.meetState && G.meetState.phase };
    G.screen = 'meeting'; location.hash = '#/game'; window.render();
    var sc0 = document.querySelector('#app .screen');
    var tabs0 = document.querySelectorAll('.meet-att-tabs button.eco-tab');
    var list0 = document.querySelector('.meet-att-list');
    if (!tabs0.length || !list0) return { noSlots: true, screen: G.screen };
    var allN = list0.querySelectorAll('.att').length;
    var btnGood = tabs0[1];
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    btnGood.click();
    var goodOn = document.querySelector('.meet-att-tabs button.eco-tab.on');
    var goodN = document.querySelector('.meet-att-list').querySelectorAll('.att').length;
    var goodTabsSame = document.querySelectorAll('.meet-att-tabs button.eco-tab')[1] === btnGood;
    var goodAp = goodOn && goodOn.getAttribute('aria-pressed'), sameScNow = document.querySelector('#app .screen') === sc0;
    var midN = 0, badN = 0, rr = 0;
    meetAttFilter('mid'); midN = document.querySelector('.meet-att-list').querySelectorAll('.att').length;
    meetAttFilter('bad'); badN = document.querySelector('.meet-att-list').querySelectorAll('.att').length;
    meetAttFilter('all'); rr = rCalls;
    var allN2 = document.querySelector('.meet-att-list').querySelectorAll('.att').length;
    // same key no DOM touch
    var firstCard = document.querySelector('.meet-att-list > .att');
    meetAttFilter('all');
    var sameKept = document.querySelector('.meet-att-list > .att') === firstCard;
    window.render = oR;
    // fallback: G.screen !== 'meeting'
    G.screen = 'game';
    var rf = 0, oR2 = window.render;
    window.render = function(){ rf++; return oR2.apply(this, arguments); };
    meetAttFilter('good');
    window.render = oR2;
    G.meetState.attFilter = 'all';
    return { allN: allN, goodN: goodN, midN: midN, badN: badN, allN2: allN2, rCalls: rCalls, rrAfterAll: rr,
      onTxt: goodOn && goodOn.textContent, ap: goodAp,
      tabsSame: goodTabsSame, sameSc: sameScNow, sameKept: sameKept, fbRender: rf };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 会议与会人员筛选局部刷新：0 render、页签原位同步、四档人数守恒、同键不动 DOM、非会议屏回退 render",
    !C.err && !C.noMeet && !C.noSlots && C.rCalls === 0 && C.allN === C.allN2 && C.goodN + C.midN + C.badN === C.allN2
    && /^靠拢 /.test(C.onTxt || "") && C.ap === "true" && C.tabsSame && C.sameSc && C.sameKept && C.fbRender >= 1, C);

  /* D1. 人物人生时间线年代筛选局部刷新（档案页与 dz 档案页签保持、焦点与滚动、缺容器回退） */
  const D = await page.eval(`(function(){try{
    G.meetState = null; closeScreen(); G.screen = null; location.hash = '#/game'; window.render();
    var pick = null;
    for (var i = 0; i < Math.min(80, G.world.npcs.length); i++) {
      var cand = G.world.npcs[i];
      try {
        G.personView = cand.id; G.personDecade = null;
        var h = npcLifeTimelineHtml(cand);
        var tmp = document.createElement('div'); tmp.innerHTML = h;
        if (tmp.querySelectorAll('.lt-chip').length >= 2) { pick = cand; break; }
      } catch (e0) {}
    }
    if (!pick) return { noNpc: true };
    openPerson(pick.id);
    if (typeof dzTab === 'function') dzTab('life');
    else { G.personDecade = null; window.render(); }
    var modal0 = document.querySelector('.person-modal');
    var grp0 = modal0 && modal0.querySelector('.lt-grp');
    var chips = modal0 ? modal0.querySelectorAll('.lt-chip:not([data-dec="all"])') : [];
    if (!modal0 || !grp0 || !chips.length) return { noChip: true, modal: !!modal0 };
    var chip = chips[chips.length - 1], wantDec = chip.getAttribute('data-dec');
    chip.focus({ preventScroll: true });
    modal0.scrollTop = Math.min(40, modal0.scrollHeight - modal0.clientHeight);
    var pmTopBefore = modal0.scrollTop;
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; };
    chip.click();
    window.render = oR; window.save = oS;
    var modal1 = document.querySelector('.person-modal'), grp1 = modal1 && modal1.querySelector('.lt-grp');
    var onChip = modal1 && modal1.querySelector('.lt-chip.on');
    var dzOn = modal1 && modal1.querySelector('.dz-panel.on');
    var dzTabOn = modal1 && modal1.querySelector('.dz-tab.on');
    var gdecNow = G.personDecade, focusDecNow = document.activeElement && document.activeElement.getAttribute('data-dec');
    var pmTopNow = modal1 ? modal1.scrollTop : -1;
    var rowsNow = modal1 ? modal1.querySelectorAll('.lt-grp .lt-row').length : 0;
    var locGrpHtml = grp1 ? grp1.outerHTML : '';
    window.render();
    var fullGrpHtml = document.querySelector('.lt-grp') ? document.querySelector('.lt-grp').outerHTML : '';
    // fallback when no .lt-grp on screen
    closePerson();
    var rf = 0, oR2 = window.render;
    window.render = function(){ rf++; return oR2.apply(this, arguments); };
    personDecade(null);
    window.render = oR2;
    return {
      rCalls: rCalls, sCalls: sCalls, modalSame: modal1 === modal0, grpReplaced: grp1 !== grp0,
      wantDec: wantDec, gdec: gdecNow, onDec: onChip && onChip.getAttribute('data-dec'),
      onAp: onChip && onChip.getAttribute('aria-pressed'), rowsN: rowsNow,
      focusDec: focusDecNow,
      pmTopSame: modal1 ? Math.abs(pmTopNow - pmTopBefore) <= 1 : false,
      dzKept: !dzOn || (dzOn.getAttribute('data-dz-panel') === 'life' && dzTabOn && dzTabOn.getAttribute('data-dz-tab') === 'life'),
      eqGrp: locGrpHtml === fullGrpHtml, fbRender: rf
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 人物人生时间线年代筛选局部刷新：0 render/save、弹窗保留、选中与焦点同步、滚动保持、与全量一致",
    !D.err && !D.noNpc && !D.noChip && D.rCalls === 0 && D.sCalls === 0 && D.modalSame && D.grpReplaced
    && String(D.gdec) === String(D.wantDec) && D.onDec === D.wantDec && D.onAp === 'true' && D.focusDec === D.wantDec
    && D.pmTopSame && D.dzKept && D.eqGrp && D.fbRender >= 1, D);

  await page.eval(`(function(){try{
    openPerson(G.world.npcs[0].id);
    if (typeof dzTab === 'function') dzTab('life');
    var c = document.querySelector('.lt-grp .lt-chip:not([data-dec="all"])');
    if (c) personDecade(+c.getAttribute('data-dec'));
    return true;
  }catch(e){return false;}})()`);
  await sleep(220);
  const shot2 = await page.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("_dev/_shot130-person.png", Buffer.from(shot2.data, "base64"));

  /* E1. 入局页公告 pnToggle / pnShow 局部刷新（0 render、焦点归还、aria-expanded、页签同步） */
  const E = await page.eval(`(function(){try{
    closePerson();
    location.hash = '#/start';
    window.render();
    var box0 = document.querySelector('.start-card .pn');
    if (!box0) return { noPn: true };
    if (_pnOpen) { pnToggle(); }
    box0 = document.querySelector('.start-card .pn');
    var head0 = box0.querySelector('.pn-head');
    head0.focus({ preventScroll: true });
    var r1 = 0, oR = window.render;
    window.render = function(){ r1++; return oR.apply(this, arguments); };
    head0.click();
    var box1 = document.querySelector('.start-card .pn');
    var inEl = document.getElementById('pn-in');
    var head1 = box1.querySelector('.pn-head');
    var exp = head1.getAttribute('aria-expanded'), focusHead = document.activeElement === head1;
    // switch to an older version tab
    var tabs = box1.querySelectorAll('.pn-tab');
    var pickT = tabs.length > 1 ? tabs[1] : (tabs.length ? tabs[0] : null), wantV = null;
    if (pickT) { wantV = (pickT.getAttribute('onclick') || '').match(/'([^']+)'/)[1]; pickT.click(); }
    window.render = oR;
    var box2 = document.querySelector('.start-card .pn');
    var onT = box2.querySelector('.pn-tab.on');
    var onVTxt = box2.querySelector('.pn-ver b') ? box2.querySelector('.pn-ver b').textContent : '';
    var apCount = box2.querySelectorAll('.pn-tab[aria-pressed="true"]').length;
    var rTotal = r1;
    // cleanup back to collapsed latest
    if (_pnVer) pnShow(_pnVer);
    pnToggle();
    return { rTotal: rTotal, openCls: box1.classList.contains('pn-open'), hasIn: !!inEl, exp: exp, focusHead: focusHead,
      wantV: wantV, onV: onT && onT.getAttribute('onclick'), onVTxt: onVTxt, apCount: apCount, closedAfter: !document.querySelector('.start-card .pn').classList.contains('pn-open') };
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 入局页公告展开与版本切换局部刷新：0 render、aria-expanded 与页签选中态同步、焦点归还、收起复原",
    !E.err && !E.noPn && E.rTotal === 0 && E.openCls && E.hasIn && E.exp === 'true' && E.focusHead
    && E.wantV && (E.onV || '').indexOf(E.wantV) >= 0 && E.onVTxt === E.wantV && E.apCount === 1 && E.closedAfter, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
