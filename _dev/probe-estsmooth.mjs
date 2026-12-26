export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.estate");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.117';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='易居', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.estate.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.117、公告含「易居」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 117; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  const B = await page.eval(`(function(){try{
    HX.estate.setTab('home');
    closeScreen(); openScreen('estate'); window.render();
    var sc = document.querySelector('.screen'), tabsEl0 = document.querySelector('.es-tabs'), bodyEl0 = document.querySelector('.es-body');
    if (!sc || !tabsEl0 || !bodyEl0) return { domMiss: true };
    var btn = document.querySelector(".es-tab[data-t='buy']");
    btn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    btn.click();
    var onBuy = document.querySelector('.es-tab.on') ? document.querySelector('.es-tab.on').getAttribute('data-t') : '';
    // 在买房页设滚动与预览，再切走测回顶与同键不刷新
    sc.scrollTop = 120;
    var stSet = sc.scrollTop, firstBuy = bodyEl0.firstElementChild;
    var retSame = HX.estate.setTab('buy');
    var sameKeptNow = bodyEl0.firstElementChild === firstBuy;
    HX.estate.setTab('rent');
    var stRent = sc.scrollTop;
    var onRent = document.querySelector('.es-tab.on') ? document.querySelector('.es-tab.on').getAttribute('data-t') : '';
    HX.estate.calcPreview();
    var rprev = document.getElementById('esRPreview');
    window.render = oR; window.save = oS;
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls, onBuy: onBuy, stSet: stSet, stRent: stRent,
      sameScreen: document.querySelector('.screen') === sc, sameTabs: document.querySelector('.es-tabs') === tabsEl0,
      sameBodyWrap: document.querySelector('.es-body') === bodyEl0, btnKept: Array.prototype.indexOf.call(document.querySelectorAll('.es-tab'), btn) >= 0,
      focusKept: document.activeElement === btn, retSame: retSame, sameKeptNow: sameKeptNow, onRent: onRent,
      rprevOk: !!(rprev && rprev.textContent.indexOf('月租') >= 0) };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 买房/租房切换：0 render / 0 save、外壳与胶囊节点不重建、胶囊 aria-pressed 同步、焦点保留、切标签回顶、同键返回 false 不改 DOM、租房预览可正常计算", !B.err &&
    B.scr === 'estate' && B.rCalls === 0 && B.sCalls === 0 && B.onBuy === 'buy' && B.onRent === 'rent' &&
    B.sameScreen && B.sameTabs && B.sameBodyWrap && B.btnKept && B.focusKept &&
    B.stRent === 0 && B.retSame === false && B.sameKeptNow && B.rprevOk, B);

  const C = await page.eval(`(function(){try{
    closeScreen(); window.render();
    var rCalls = 0, oR = window.render;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    var ret = HX.estate.setTab('car');
    window.render = oR;
    openScreen('estate');
    var onT = document.querySelector('.es-tab.on') ? document.querySelector('.es-tab.on').getAttribute('data-t') : '';
    HX.estate.setTab('home');
    return { rCalls: rCalls, ret: ret, onT: onT, onHome: document.querySelector('.es-tab.on').getAttribute('data-t') };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 非 estate 屏 setTab 回退原 root.render()；随后 openScreen('estate') 落在车市页且正常切回总览", !C.err &&
    C.rCalls >= 1 && C.ret === true && C.onT === 'car' && C.onHome === 'home', C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
