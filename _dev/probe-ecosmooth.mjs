export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515122,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && G.juris && G.juris.prov");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].v === GAME_VERSION && PATCHNOTES[i].name === '轻经') has = true;
    return { okVer: !!m && +m[1] >= 122, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.122、公告「轻经」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  /* B1. over→ent 局部刷新：0 render/save，顶部与概览卡节点不动，胶囊原位同步，结果与全量 render 完全一致 */
  const B = await page.eval(`(function(){try{
    G.ecoUi = { tab: 'over' }; G.screen = 'economy'; location.hash = '#/game'; window.render();
    var sc0 = document.querySelector('.eco-tabs').closest('.screen'), tabs0 = document.querySelector('.eco-tabs'), card0 = tabs0.parentElement;
    var scene0 = card0.querySelector('.scene-text'), entBtn = document.querySelector(".eco-tab[data-et='ent']");
    if (!sc0 || !entBtn) return { noDom: true };
    var headBefore = card0.innerHTML.slice(0, card0.innerHTML.indexOf(tabs0.outerHTML));
    var maxSc = sc0.scrollHeight - sc0.clientHeight;
    sc0.scrollTop = Math.min(60, Math.max(0, maxSc));
    entBtn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    window.save = function(){ sCalls++; return oS.apply(this, arguments); };
    entBtn.click();
    window.render = oR; window.save = oS;
    var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.querySelector('.screen-body').innerHTML; }; var localHtml = norm(document.querySelector('.eco-tabs').closest('.screen'));
    var ons = document.querySelectorAll('.eco-tab.on'), apOn = document.querySelectorAll('.eco-tab[aria-pressed="true"]');
    var localOk = {
      r0: rCalls === 0, s0: sCalls === 0,
      sameSc: document.querySelector('.eco-tabs').closest('.screen') === sc0,
      sameTabs: document.querySelector('.eco-tabs') === tabs0,
      sameCard: tabs0.parentElement === card0,
      sameScene: card0.querySelector('.scene-text') === scene0,
      sameBtnNode: ons.length === 1 && ons[0] === entBtn,
      apOk: apOn.length === 1 && apOn[0] === entBtn,
      focusOk: document.activeElement === entBtn,
      top0: sc0.scrollTop === 0,
      textOk: document.body.innerText.indexOf('企业名录') >= 0 && document.body.innerText.indexOf('本省走势') < 0
    };
    // 紧接着全量 render 对比 outerHTML
    window.render();
    var fullHtml = norm(document.querySelector('.eco-tabs').closest('.screen'));
    return { localOk: localOk, rCalls: rCalls, sCalls: sCalls, eqFull: localHtml === fullHtml,
      localLen: localHtml.length, fullLen: fullHtml.length };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 over→ent 局部刷新：0 render/save、容器与胶囊节点不动、焦点保留、结果与全量 render 内容一致", !B.err &&
    B.rCalls === 0 && B.sCalls === 0 && B.eqFull &&
    B.localOk.r0 && B.localOk.s0 && B.localOk.sameSc && B.localOk.sameTabs && B.localOk.sameCard && B.localOk.sameScene &&
    B.localOk.sameBtnNode && B.localOk.apOk && B.localOk.focusOk && B.localOk.top0 && B.localOk.textOk, B);

  /* C1. 其余页签 zs / xchain / over 逐一局部刷新与全量 render 等价 + 同键不刷新 */
  const C = await page.eval(`(function(){try{
    var res = {};
    ['zs', 'xchain', 'over'].forEach(function(t){
      // 先全量渲染到另一个页签，确保起点干净
      G.ecoUi.tab = t === 'over' ? 'ent' : 'over'; window.render();
      var tabsBefore = document.querySelector('.eco-tabs'), lBefore = tabsBefore.parentElement.firstElementChild;
      var btn = document.querySelector(".eco-tab[data-et='" + t + "']");
      var rCalls = 0, oR = window.render;
      window.render = function(){ rCalls++; return oR.apply(this, arguments); };
      btn.click();
      window.render = oR;
      var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.querySelector('.screen-body').innerHTML; }; var localHtml = norm(document.querySelector('.eco-tabs').closest('.screen'));
      window.render();
      var fullHtml = norm(document.querySelector('.eco-tabs').closest('.screen'));
      res[t] = { r0: rCalls === 0, eq: localHtml === fullHtml, tabState: G.ecoUi.tab === t };
    });
    // 同键不刷新
    var firstNode = document.querySelector('.eco-tab').nextSibling;
    document.querySelector('.eco-tab.on').click();
    res.sameKeyNoDomChange = document.querySelector('.eco-tab').nextSibling === firstNode;
    return res;
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 zs/xchain/over 局部刷新与全量 render 完全一致（0 render）且同键不改 DOM", !C.err &&
    C.zs && C.zs.r0 && C.zs.eq && C.zs.tabState &&
    C.xchain && C.xchain.r0 && C.xchain.eq && C.xchain.tabState &&
    C.over && C.over.r0 && C.over.eq && C.over.tabState && C.sameKeyNoDomChange, C);

  /* D1. 容器缺失回退原 render() */
  const D = await page.eval(`(function(){try{
    G.ecoUi.tab = 'over'; window.render();
    var tabs = document.querySelector('.eco-tabs');
    tabs.parentNode.removeChild(tabs);
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    var ret = ecoSetTab('zs');
    window.render = oR;
    return { rCalls: rCalls, ret: ret, tab: G.ecoUi.tab, hasTabs: !!document.querySelector('.eco-tabs'), onEt: (document.querySelector('.eco-tab.on')||{}).getAttribute ? document.querySelector('.eco-tab.on').getAttribute('data-et') : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 页签容器缺失时 ecoSetTab 回退全量 render() 并恢复正确页签", !D.err && D.rCalls >= 1 && D.ret === false && D.tab === 'zs' && D.hasTabs && D.onEt === 'zs', D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
