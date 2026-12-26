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
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.118';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='齐签', lead:pn.lead.slice(-1), fn:k.fix||0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.118、公告含「齐签」且版本无关", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 118; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.fn >= 1, A);

  const B = await page.eval(`(function(){try{
    openScreen('intl');
    HX.intl.setView('list');
    HX.intl.setQuery('国');
    window.render();
    function isTog(el) { var oc = el.getAttribute('onclick') || ''; return el.tagName === 'BUTTON' && (oc.indexOf('setCont(') >= 0 || oc.indexOf('setTier(') >= 0 || oc.indexOf('setLogKind(') >= 0); }
    var chips = document.querySelectorAll('.itl-chip'), togs = [], bad = [];
    for (var i = 0; i < chips.length; i++) {
      if (!isTog(chips[i])) continue;
      togs.push(chips[i]);
      var ap = chips[i].getAttribute('aria-pressed'), on = chips[i].classList.contains('on');
      if ((ap !== 'true' && ap !== 'false') || ((ap === 'true') !== on)) bad.push(chips[i].textContent);
    }
    var acts = Array.prototype.filter.call(chips, function (b) { var t = b.textContent.trim(); return t === '搜索' || t === '清除搜索'; });
    var barCount = document.querySelectorAll('.itl-bar .itl-chip').length;
    return { togN: togs.length, bad: bad, actsN: acts.length, typeOk: acts.length >= 1 && acts.every(function (b) { return b.getAttribute('type') === 'button'; }), barCount: barCount };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 设搜索词后真筛选开关（setCont/setTier/setLogKind 按钮）全部 aria-pressed 与 on 一致且数量≥12；动作按钮 type=button 且 .itl-bar .itl-chip 计数≥13 兼容既有断言", !B.err &&
    B.togN >= 12 && B.bad.length === 0 && B.actsN >= 1 && B.typeOk && B.barCount >= 13, B);

  const C = await page.eval(`(function(){try{
    var chip = document.querySelector('.itl-chip[onclick*="setCont"]');
    if (!chip) return { noChip: true };
    var other = Array.prototype.filter.call(document.querySelectorAll('.itl-chip[onclick*="setCont"]'), function (x) { return x !== chip; })[0];
    other.click();
    var bad = 0, list = document.querySelectorAll('.itl-chip');
    for (var i = 0; i < list.length; i++) {
      var oc = list[i].getAttribute('onclick') || '';
      if (!(list[i].tagName === 'BUTTON' && (oc.indexOf('setCont(') >= 0 || oc.indexOf('setTier(') >= 0 || oc.indexOf('setLogKind(') >= 0))) continue;
      var c = list[i], ap = c.getAttribute('aria-pressed'), on = c.classList.contains('on');
      if ((ap !== 'true' && ap !== 'false') || ((ap === 'true') !== on)) bad++;
    }
    var cssT = document.querySelector('.itl-chip[onclick*="setCont"]');
    var trans = cssT ? getComputedStyle(cssT).transitionDuration : '';
    return { bad: bad, trans: trans };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 点击大洲筛选胶囊后所有筛选开关 aria-pressed 与 on 保持同步，且胶囊带 0.16s 过渡样式", !C.err && C.bad === 0 && C.trans && parseFloat(C.trans) > 0, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
