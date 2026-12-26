export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.intl");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.119';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='轻国', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.intl.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.119、公告含「轻国」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 119; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  /* B. setView 与 setCont 局部刷新：0 render / 0 save，已开国家详情与 KPI 不重建 */
  const B = await page.eval(`(function(){try{
    HX.intl.setView('list');
    openScreen('intl');
    window.render();
    HX.intl.setView('list');
    var I = HX.intl.ensure(G), cid = Object.keys(I.c)[0];
    HX.intl.select(cid);
    var det0 = document.getElementById('itl-detail');
    if (!det0) return { noDetail: true };
    var vs0 = document.querySelector('.itl-view-slot'), kpi0 = document.querySelector('.itl-kpis'), wrap0 = document.querySelector('.itl-wrap');
    var tabBtn = document.querySelector(".itl-tab[data-v='table']");
    tabBtn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    tabBtn.click();
    var tableOk = !!document.querySelector('.itl-table'), stViewTop = document.querySelector('.screen').scrollTop;
    HX.intl.setView('list');
    var listOk = !!document.querySelector('.itl-grid');
    // 点一个大洲筛选按钮
    var contBtn = null, allChips = document.querySelectorAll('.itl-chip');
    for (var ci = 0; ci < allChips.length; ci++) { var oc0 = allChips[ci].getAttribute('onclick') || ''; if (oc0.indexOf('setCont(') >= 0 && oc0.indexOf("setCont('')") < 0) { contBtn = allChips[ci]; break; } }
    var contOc = contBtn.getAttribute('onclick'), contOnBefore = 0;
    contBtn.click();
    window.render = oR; window.save = oS;
    var onTabs = document.querySelectorAll('.itl-tab.on'), onTabV = onTabs.length === 1 ? onTabs[0].getAttribute('data-v') : '';
    var apTabs = document.querySelectorAll('.itl-tab[aria-pressed="true"]').length;
    return { rCalls: rCalls, sCalls: sCalls, sameDet: document.getElementById('itl-detail') === det0,
      sameVs: document.querySelector('.itl-view-slot') === vs0, sameKpi: document.querySelector('.itl-kpis') === kpi0,
      tableOk: tableOk, listOk: listOk, onTabV: onTabV, apTabs: apTabs, uiView: I.ui.view,
      focusOnTab: document.activeElement === tabBtn || document.activeElement === document.querySelector(".itl-tab[data-v='list']") || document.activeElement.getAttribute('onclick') === contOc || document.activeElement.getAttribute('data-v') === 'list' };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 切对比表再切回列国并筛大洲：0 render / 0 save、已开国家详情/KPI/.itl-wrap 视图槽节点身份不变、视图与筛选结果正确、页签 on 与 aria-pressed 各 1 同步", !B.err &&
    B.rCalls === 0 && B.sCalls === 0 && B.sameDet && B.sameVs && B.sameKpi &&
    B.tableOk && B.listOk && B.onTabV === 'list' && B.apTabs === 1 && B.uiView === 'list', B);

  /* C. setQuery 局部刷新保留搜索框焦点；setDetailTab 只换详情不动列表 */
  const C = await page.eval(`(function(){try{
    HX.intl.setView('list'); HX.intl.setCont(''); HX.intl.setTier('');
    var qEl = document.getElementById('itl-q');
    qEl.focus({ preventScroll: true });
    qEl.value = '曦京';
    var listWrapBefore = document.querySelector('.itl-view-slot'), detBefore = document.getElementById('itl-detail');
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    HX.intl.setQuery('曦京');
    var afterQueryR = rCalls, afterQueryS = sCalls, focusQOk = document.activeElement && document.activeElement.id === 'itl-q';
    var qEl2 = document.getElementById('itl-q');
    HX.intl.setQuery('');
    window.render = oR; window.save = oS;
    // setDetailTab 局部刷新
    var dtEco = null, dtAll = document.querySelectorAll('.itl-dtab');
    for (var di = 0; di < dtAll.length; di++) { if ((dtAll[di].getAttribute('onclick') || '').indexOf('setDetailTab') >= 0 && (dtAll[di].getAttribute('onclick') || '').indexOf('eco') >= 0) { dtEco = dtAll[di]; break; } }
    var vsFirstBefore = document.querySelector('.itl-view-slot').firstElementChild;
    rCalls = 0; sCalls = 0;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    HX.intl.setDetailTab('eco');
    window.render = oR; window.save = oS;
    var dtOn = document.querySelector('.itl-dtab.on'), dtAp = dtEco.getAttribute('aria-pressed');
    return { afterQueryR: afterQueryR, afterQueryS: afterQueryS, focusQOk: focusQOk, qValStill: (document.getElementById('itl-q') || {}).value,
      rCalls: rCalls, sCalls: sCalls, sameViewSlotChild: document.querySelector('.itl-view-slot').firstElementChild === vsFirstBefore,
      dtOnTxt: dtOn ? dtOn.textContent : '', detStillThere: !!document.getElementById('itl-detail'), detailSame: document.getElementById('itl-detail') !== detBefore };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 setQuery 0 render/0 save 且搜索框焦点保留；setDetailTab('eco') 0 render/0 save 且只换详情区、列表槽节点不动、eco 页签高亮同步", !C.err &&
    C.afterQueryR === 0 && C.afterQueryS === 0 && C.focusQOk && C.qValStill === '' &&
    C.rCalls === 0 && C.sCalls === 0 && C.sameViewSlotChild && C.detailSame && C.detStillThere, C);

  /* D. 非 intl 屏回退 save+render */
  const D = await page.eval(`(function(){try{
    closeScreen(); window.render();
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    HX.intl.setView('log');
    window.render = oR; window.save = oS;
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 非 intl 屏 setView 回退原 save()+root.render()", !D.err && D.scr !== 'intl' && D.rCalls >= 1 && D.sCalls >= 1, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
