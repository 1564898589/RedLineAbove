export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515123,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.romance");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].v === GAME_VERSION && PATCHNOTES[i].name === '顺缘') has = true;
    return { okVer: !!m && +m[1] >= 123, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '', rl: typeof HX.romance.refreshLocal === 'function' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.123、公告「顺缘」在列且 lead 句号收尾、refreshLocal 导出", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。" && A.rl, A);

  /* B1. uiTab 婚事↔族谱局部切换：0 render，页签栏与按钮节点不动，选中态与焦点正确 */
  const B = await page.eval(`(function(){try{
    HX.romance.uiTab('marry');
    G.screen = 'family'; location.hash = '#/game'; window.render();
    var wrap0 = document.querySelector('.rom-wrap'), tabs0 = document.querySelector('.rom-tabs'), slot0 = document.querySelector('.rom-body-slot');
    if (!wrap0 || !tabs0 || !slot0) return { noDom: true };
    var marryHtml = slot0.innerHTML, treeBtn = document.querySelector(".rom-tab[data-rt='tree']");
    var sc = wrap0.closest('.screen');
    treeBtn.focus({ preventScroll: true });
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    treeBtn.click();
    window.render = oR;
    var ons = document.querySelectorAll('.rom-tab.on'), apOn = document.querySelectorAll('.rom-tab[aria-pressed="true"]');
    return {
      rCalls: rCalls,
      sameWrap: document.querySelector('.rom-wrap') === wrap0,
      sameTabs: document.querySelector('.rom-tabs') === tabs0,
      sameSlot: document.querySelector('.rom-body-slot') === slot0,
      bodyChanged: slot0.innerHTML !== marryHtml,
      onOk: ons.length === 1 && ons[0] === treeBtn && treeBtn.getAttribute('data-rt') === 'tree' && apOn.length === 1 && apOn[0] === treeBtn,
      focusOk: document.activeElement === treeBtn,
      treeHasSvgOrBox: slot0.children.length > 0 && slot0.innerHTML.length > 100
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 uiTab 切族谱局部替换正文：0 render、wrap/tabs/slot 与按钮节点不动、高亮与焦点正确", !B.err &&
    B.rCalls === 0 && B.sameWrap && B.sameTabs && B.sameSlot && B.bodyChanged && B.onOk && B.focusOk && B.treeHasSvgOrBox, B);

  /* C1. 筛选 setF、排序 uiSort、底牌 uiPeek、resetF 局部刷新且保留滚动与控件焦点 */
  const C = await page.eval(`(function(){try{
    HX.romance.uiTab('marry');
    HX.romance.resetF();
    var sc = document.querySelector('.rom-wrap').closest('.screen'), slot = document.querySelector('.rom-body-slot');
    var sel = slot.querySelector('select.rom-sel');
    if (!sel || sel.options.length < 2) return { noSel: true, hasSlot: !!slot };
    var maxS = Math.max(0, sc.scrollHeight - sc.clientHeight);
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };

    sel.value = sel.options[1].value;
    sel.focus({ preventScroll: true });
    var fOc = sel.getAttribute('onchange');
    sel.dispatchEvent(new Event('change'));
    var ae1 = document.activeElement, st1 = sc.scrollTop;
    var setFOk = rCalls === 0 && !!ae1 && ae1.tagName === 'SELECT' && ae1.getAttribute('onchange') === fOc && ae1.value === sel.value && sel.value !== '';

    // 清空筛选恢复候选池，再测排序
    HX.romance.resetF();
    slot = document.querySelector('.rom-body-slot');
    var sortBtn = null, sb = slot.querySelectorAll('.rm-sbtn');
    for (var i=0;i<sb.length;i++) if ((sb[i].getAttribute('onclick')||'').indexOf("uiSort('compat')") >= 0) sortBtn = sb[i];
    sc.scrollTop = Math.min(40, Math.max(0, sc.scrollHeight - sc.clientHeight));
    if (sortBtn) { sortBtn.focus({ preventScroll: true }); sortBtn.click(); }
    var onS = slot.querySelector('.rm-sbtn.on');
    var sortOk = !!sortBtn && rCalls === 0 && !!onS && onS.textContent.indexOf('相性') >= 0;

    // uiPeek 展开三笔账（找未展开项）
    slot = document.querySelector('.rom-body-slot');
    var pkBtn = null, bs = slot.querySelectorAll('button');
    for (var j=0;j<bs.length;j++) { var oc = bs[j].getAttribute('onclick')||''; if (oc.indexOf('HX.romance.uiPeek(') >= 0 && bs[j].textContent.indexOf('看两家') >= 0) { pkBtn = bs[j]; break; } }
    var peekOk = false;
    if (pkBtn) {
      var pkOc = pkBtn.getAttribute('onclick');
      sc.scrollTop = Math.min(60, Math.max(0, sc.scrollHeight - sc.clientHeight));
      pkBtn.focus({ preventScroll: true });
      pkBtn.click();
      var aeP = document.activeElement;
      peekOk = rCalls === 0 && !!aeP && aeP !== pkBtn === false ? (aeP && aeP.getAttribute('onclick') === pkOc && aeP.textContent.indexOf('收起') >= 0) : (aeP && aeP.getAttribute('onclick') === pkOc && aeP.textContent.indexOf('收起') >= 0);
    }

    // resetF 清空全部下拉
    slot = document.querySelector('.rom-body-slot');
    sel = slot.querySelector('select.rom-sel');
    if (sel && sel.options.length > 1) { sel.value = sel.options[1].value; HX.romance.setF; }
    // 直接通过界面下拉触发 setF
    slot = document.querySelector('.rom-body-slot');
    var s2 = slot.querySelector('select.rom-sel');
    if (s2 && s2.options.length > 1) { s2.value = s2.options[1].value; s2.dispatchEvent(new Event('change')); }
    HX.romance.resetF();
    var allSelEmpty = true, sels = document.querySelectorAll('.rom-body-slot select.rom-sel');
    for (var k=0;k<sels.length;k++) if (sels[k].value !== '') allSelEmpty = false;
    window.render = oR;
    return { setFOk: setFOk, sortOk: sortOk, hasPeekBtn: !!pkBtn, peekOk: !!peekOk, allSelEmpty: allSelEmpty, rCalls: rCalls };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 setF/uiSort/uiPeek/resetF 局部刷新：0 render、select 与按钮焦点按 onchange/onclick 归还、下拉全部清空", !C.err &&
    C.setFOk && C.sortOk && C.hasPeekBtn && C.peekOk && C.allSelEmpty && C.rCalls === 0, C);

  /* D1. 同键 uiTab 不改 DOM；缺槽位回退全量 render() */
  const D = await page.eval(`(function(){try{
    var slot = document.querySelector('.rom-body-slot'), first = slot.firstChild;
    HX.romance.uiTab('marry');
    var sameOnSameKey = slot.firstChild === first && document.querySelector('.rom-body-slot') === slot;
    // 移除槽位模拟缺失
    slot.parentNode.removeChild(slot);
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    HX.romance.uiTab('tree');
    window.render = oR;
    var on = document.querySelector('.rom-tab.on');
    return { sameOnSameKey: sameOnSameKey, fbR: rCalls >= 1, slotRestored: !!document.querySelector('.rom-body-slot'), onRt: on ? on.getAttribute('data-rt') : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 同键 uiTab 不重建 DOM，槽位缺失时回退全量 render 并恢复", !D.err &&
    D.sameOnSameKey && D.fbR && D.slotRestored && D.onRt === 'tree', D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
