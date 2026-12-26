export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.travel");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.114';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='即览', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.travel.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.114、公告含「即览」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 114; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  const B = await page.eval(`(function(){try{
    openScreen('travel'); window.render();
    var sc = document.querySelector('.screen'), chips = document.querySelectorAll('.tr-chip[data-did]');
    if (chips.length < 5 || !document.querySelector('.tr-pick-box') || !document.querySelector('.tr-map-slot')) return { domMiss: true, n: chips.length };
    chips[0].click();
    var did0 = chips[0].getAttribute('data-did'), target = null, idx2 = -1;
    var arr = Array.prototype.slice.call(chips);
    for (var i = 1; i < arr.length; i++) if (arr[i].getAttribute('data-did') !== did0) { target = arr[i]; idx2 = i; break; }
    var did2 = target.getAttribute('data-did');
    var fq0 = document.querySelector('.tr-fq'), hist0 = document.querySelector('.tr-hist'), now0 = document.querySelector('.tr-now');
    var mapBefore = document.querySelector('.tr-map-slot .lm-card');
    var boxFirstBefore = document.querySelector('.tr-pick-box').firstElementChild;
    target.focus({ preventScroll: true });
    if (sc) sc.scrollTop = 160;
    var st0 = sc ? sc.scrollTop : 0, rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    target.click();
    var retSame = HX.travel.setDest(did2);
    window.render = oR; window.save = oS;
    var mapAfter = document.querySelector('.tr-map-slot .lm-card'), boxFirstAfter = document.querySelector('.tr-pick-box').firstElementChild;
    var onN = 0, apN = 0, onDid = '';
    document.querySelectorAll('.tr-chip').forEach(function (c) {
      if (c.classList.contains('on')) { onN++; onDid = c.getAttribute('data-did'); }
      if (c.getAttribute('aria-pressed') === 'true') apN++;
    });
    var parts = did2.split('|'), city = parts[1] || '';
    if (!city && window.MAP_REGIONS) { var rg = MAP_REGIONS.filter(function (r) { return r.k === parts[0]; })[0]; city = rg ? rg.cap : ''; }
    var boxTxt = document.querySelector('.tr-pick-box').textContent || '';
    var st1 = sc ? sc.scrollTop : 0, maxAfter = sc ? sc.scrollHeight - sc.clientHeight : 0;
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls, retSame: retSame, did0: did0, did2: did2,
      chipKept: Array.prototype.indexOf.call(document.querySelectorAll('.tr-chip'), target) >= 0,
      mapReplaced: !!mapBefore && !!mapAfter && mapAfter !== mapBefore,
      boxReplaced: boxFirstBefore !== boxFirstAfter,
      sameFq: document.querySelector('.tr-fq') === fq0, sameHist: document.querySelector('.tr-hist') === hist0, sameNow: document.querySelector('.tr-now') === now0,
      onN: onN, apN: apN, onDid: onDid,
      boxHasCity: city ? boxTxt.indexOf(city) >= 0 : boxTxt.length > 0,
      focusIsTarget: document.activeElement === target, st0: st0, st1: st1, maxAfter: maxAfter,
      goBtnCount: document.querySelectorAll(".tr-pick-box button[onclick*='HX.travel.act(']").length };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 点未选中目的地胶囊：0 render / 0 save、胶囊/常去速达/行程记录/当前状态节点不重建、小地图与预览区确实换新且显示目标城市与出发按钮、on/aria-pressed 唯一同步、焦点与滚动保留、同键返回 false", !B.err &&
    B.scr === 'travel' && B.rCalls === 0 && B.sCalls === 0 && B.retSame === false && B.did0 !== B.did2 &&
    B.chipKept && B.mapReplaced && B.boxReplaced && B.sameFq && B.sameHist && B.sameNow &&
    B.onN === 1 && B.apN === 1 && B.onDid === B.did2 && B.boxHasCity && B.focusIsTarget &&
    Math.abs(B.st1 - Math.min(B.st0, B.maxAfter)) <= 1 && B.goBtnCount >= 1, B);

  const C = await page.eval(`(function(){try{
    closeScreen(); window.render();
    var rCalls = 0, oR = window.render;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    var ret = HX.travel.setDest('P01');
    window.render = oR;
    return { scr: G.screen, rCalls: rCalls, ret: ret };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 非 travel 屏调用 setDest 回退原 root.render() 并返回 true 不抛错", !C.err && C.scr !== 'travel' && C.rCalls >= 1 && C.ret === true, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
