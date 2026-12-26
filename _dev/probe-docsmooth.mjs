import fs from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',5130133,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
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

  /* A1. 版本与公告 */
  const A1 = await page.eval(`(function(){
    var pn = PATCHNOTES[0], found = null;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '轻牍') { found = PATCHNOTES[i]; break; }
    return { okVer: /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || "") && +RegExp.$1 >= 133, pnSame: pn && pn.v === GAME_VERSION,
      has: !!found, leadEnd: found ? found.lead.slice(-1) : '', tuneN: found ? found.groups[0].items.length : 0,
      fn: typeof docModalLocal === 'function' };
  })()`);
  ok("A1 版本 ≥0.93.133、公告「轻牍」在列（lead 句号收尾）且 docModalLocal 就位", A1.okVer && A1.pnSame && A1.has && A1.leadEnd === "。" && A1.tuneN === 2 && A1.fn, A1);

  /* B1. 工作汇报：打开/上下份翻页/边界提示不刷新/关闭全局部，DOM 与全量一致 */
  const B1 = await page.eval(`(function(){try{
    ${normFn}
    if (!(window.HX && HX.repdoc && HX.repdoc.docFor)) return { noApi: true };
    G.queue = []; G.screen = null; G.personView = null; G.sowPick = null; _repDoc = null;
    G.repDocs = [];
    var m0 = G.month;
    var d1 = HX.repdoc.docFor({}); G.repDocs.push(d1);
    G.month = (m0 % 12) + 1; var d2 = HX.repdoc.docFor({}); G.repDocs.push(d2); G.month = m0;
    location.hash = '#/game'; render();
    var lay0 = document.querySelector('#app .layout') || document.querySelector('#app .screen');
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    var ok1 = openRepDoc(d1.id);
    var ov1 = document.querySelector('#app .overlay');
    var openOk = ok1 === true && !!(ov1 && ov1.querySelector('.lvd-modal')) && document.body.classList.contains('modal-lock');
    var layKept = (document.querySelector('#app .layout') || document.querySelector('#app .screen')) === lay0;
    var localOpenHtml = norm(ov1);
    window.render();
    var fullOpenHtml = norm(document.querySelector('#app .overlay'));
    var eqOpen = localOpenHtml === fullOpenHtml;
    lay0 = document.querySelector('#app .layout') || document.querySelector('#app .screen');
    rCalls = 0;
    repDocStep(1);
    var step1Ok = _repDoc && _repDoc.id === d2.id;
    var stepTxt2 = ov1.textContent.slice(0, 40);
    var ovAfterStep = document.querySelector('#app .overlay');
    var ovReplaced = ovAfterStep !== ov1;
    var rBeforeBound = rCalls;
    repDocStep(1); // 已是最后一一份 -> toast 提示，不动 DOM
    var boundKept = (document.querySelector('#app .overlay') === ovAfterStep) && rCalls === rBeforeBound;
    repDocStep(-1);
    var backOk = _repDoc && _repDoc.id === d1.id;
    var localStepHtml = norm(document.querySelector('#app .overlay'));
    window.render();
    var fullStepHtml = norm(document.querySelector('#app .overlay'));
    var eqStep = localStepHtml === fullStepHtml;
    lay0 = document.querySelector('#app .layout') || document.querySelector('#app .screen');
    rCalls = 0;
    closeRepDoc();
    var closeOk = !_repDoc && !document.querySelector('#app .overlay') && !document.body.classList.contains('modal-lock');
    closeRepDoc(); // 重复关闭也已干净 -> 局部路径仍免 render
    window.render = oR;
    var layKeptClose = (document.querySelector('#app .layout') || document.querySelector('#app .screen')) === lay0;
    var focusBack = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#app'));
    return { rCalls: rCalls, ok1: ok1, openOk: openOk, layKept: layKept, eqOpen: eqOpen,
      step1Ok: step1Ok, ovReplaced: ovReplaced, boundKept: boundKept, backOk: backOk, eqStep: eqStep,
      closeOk: closeOk, layKeptClose: layKeptClose, focusBack: focusBack };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 工作汇报开/翻上份/边界提示/关局部刷新：0 render、弹层与全量等价、主界面不重建、重复关闭免 render",
    !B1.err && !B1.noApi && B1.rCalls === 0 && B1.openOk && B1.layKept && B1.eqOpen && B1.step1Ok && B1.ovReplaced && B1.boundKept && B1.backOk && B1.eqStep && B1.closeOk && B1.layKeptClose && B1.focusBack, B1);

  /* B2. 多类文书通用性（凡 G 内已有或能构造的文书）与两类回退（人物面板在场 / 非主屏） */
  const B2 = await page.eval(`(function(){try{
    ${normFn}
    G.queue = []; G.screen = null; G.personView = null; location.hash = '#/game'; render();
    var tried = 0, okFamilies = 0, errs = [];
    var list = [
      { n: 'notice', open: function(){ return openNoticeDoc('__last'); }, step: function(){ noticeDocStep(1); }, close: function(){ closeNoticeDoc(); }, arr: 'noticeDocs', mk: function(){ return (window.HX && HX.noticedoc && HX.noticedoc.docFor) ? HX.noticedoc.docFor({}) : null; } },
      { n: 'ask', open: function(){ return openAskDoc('__last'); }, step: function(){ askDocStep(1); }, close: function(){ closeAskDoc(); }, arr: 'askDocs', mk: function(){ return (window.HX && HX.askdoc && HX.askdoc.docFor) ? HX.askdoc.docFor({}) : null; } },
      { n: 'letter', open: function(){ return openLetterDoc('__last'); }, step: function(){ letterDocStep(1); }, close: function(){ closeLetterDoc(); }, arr: 'letterDocs', mk: function(){ return (window.HX && HX.letterdoc && HX.letterdoc.docFor) ? HX.letterdoc.docFor({}) : null; } },
      { n: 'duty', open: function(){ return openDutyDoc('__last'); }, step: function(){ dutyDocStep(1); }, close: function(){ closeDutyDoc(); }, arr: 'dutyDocs', mk: function(){ return (window.HX && HX.dutydoc && HX.dutydoc.docFor) ? HX.dutydoc.docFor({}) : null; } }
    ];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var arr = Array.isArray(G[it.arr]) ? G[it.arr] : [];
      if (arr.length < 1 && it.mk) { try { var d = it.mk(); if (d) { arr = [d]; G[it.arr] = arr; } } catch (eM) {} }
      if (!arr.length) continue;
      tried++;
      try {
        var r0 = 0, oR = window.render;
        window.render = function(){ r0++; return oR.apply(this, arguments); };
        it.open();
        var hasM = !!document.querySelector('#app .overlay .modal');
        it.step();
        it.close();
        window.render = oR;
        var closed = !document.querySelector('#app .overlay');
        if (r0 === 0 && hasM && closed) okFamilies++;
        else errs.push(it.n + ':r=' + r0 + ',m=' + hasM + ',c=' + closed);
      } catch (eF) { window.render = window.render; errs.push(it.n + ':' + String(eF)); }
    }
    // 回退 1：人物面板在场 -> 回退 render()
    var repD = G.repDocs && G.repDocs[0];
    if (!repD) return { noRep: true, tried: tried, okFamilies: okFamilies, errs: errs };
    openRepDoc(repD.id);
    G.personView = G.world.npcs[0].id;
    var rf1 = 0, oR1 = window.render;
    window.render = function(){ rf1++; return oR1.apply(this, arguments); };
    closeRepDoc();
    window.render = oR1;
    var fb1 = rf1 >= 1;
    if (G.personView) { G.personView = null; G.sowPick = null; }
    location.hash = '#/game'; G.screen = null; render();
    // 回退 2：非主屏 -> 回退 render()
    openRepDoc(repD.id);
    G.screen = 'map';
    var rf2 = 0, oR2 = window.render;
    window.render = function(){ rf2++; return oR2.apply(this, arguments); };
    closeRepDoc();
    window.render = oR2;
    var fb2 = rf2 >= 1;
    G.screen = null; _repDoc = null; location.hash = '#/game'; render();
    return { tried: tried, okFamilies: okFamilies, errs: errs, fb1: fb1, fb2: fb2 };
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 通报/请示/函件/述职等多类文书（凡本局可构造者）局部开关免 render，人物面板在场与非主屏正确回退全量",
    !B2.err && !B2.noRep && B2.okFamilies === B2.tried && B2.tried >= 1 && B2.errs.length === 0 && B2.fb1 && B2.fb2, B2);

  /* B3. 全程无脚本异常 */
  const errs0 = (page.errors || []).filter(e => !/favicon|Failed to load resource/.test(e));
  ok("B3 全程无脚本异常", errs0.length === 0, errs0.slice(0, 2));

  /* 截图：汇报文书弹层打开态 */
  await page.eval(`(function(){ G.queue=[]; G.screen=null; location.hash='#/game'; render(); openRepDoc(G.repDocs[G.repDocs.length-1].id); })()`);
  await sleep(800);
  const shot1 = await page.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("_dev/_shot133-doc.png", Buffer.from(shot1.data, "base64"));
  await page.eval("closeRepDoc()");

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
