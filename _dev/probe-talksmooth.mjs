export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.talk");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.112';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='顺谈', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.talk.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.112、公告含「顺谈」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 112; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  /* B. filter 局部刷新：0 render、0 save、头像头部不动、aria-pressed 与 on 同步 */
  const B = await page.eval(`(function(){try{
    var T = HX.talk, npcs = (G.world.npcs || []).filter(function (n) { return !n.dead; }), n0 = npcs[0];
    var st = T.start(G, n0.id, { via: 'visit' });
    if (!st || st.ok === false) return { startFail: st };
    var S = G.talk;
    S.log = [];
    for (var i = 0; i < 40; i++) S.log.push({ k: (i % 4 === 0 ? 'risky' : 'social'), w: (i % 4 === 0 ? 'r' : 's'), t: '测试对话' + i });
    S.filter = ''; S.pick = '';
    G.screen = 'talk'; window.render();
    var sc = document.querySelector('.screen'), head0 = document.querySelector('.tl2-head');
    var rBtn = Array.prototype.slice.call(document.querySelectorAll('.tl2-fil .tl2-t')).filter(function (b) { return b.textContent.indexOf('只看摊牌') === 0; })[0];
    rBtn.focus({ preventScroll: true });
    sc.scrollTop = 60;
    var st0 = sc.scrollTop, rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    rBtn.click();
    var retSame = T.filter('risky');
    T.opt('');  // 空话题选择同样走局部
    window.render = oR; window.save = oS;
    var fil = document.querySelectorAll('.tl2-fil .tl2-t'), onN = 0, apN = 0, onTxt = '';
    fil.forEach(function (b) { if (b.classList.contains('on')) { onN++; onTxt = b.textContent; } if (b.getAttribute('aria-pressed') === 'true') apN++; });
    var logRows = document.querySelectorAll('.tl2-log .tl2-b');
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls, sameHead: document.querySelector('.tl2-head') === head0,
      sameSc: document.querySelector('.screen') === sc, onN: onN, apN: apN, onTxt: onTxt, logN: logRows.length, Sfil: S.filter,
      focusTxt: document.activeElement ? document.activeElement.textContent : '', st0: st0, st1: sc.scrollTop, maxAfter: sc.scrollHeight - sc.clientHeight, retSame: retSame };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 点「只看摊牌」：render 0 次、save 0 次、.screen 与 .tl2-head（头像/好感条）节点身份不变、筛选后流水全部 risky、on 与 aria-pressed 同步各 1 个且指向摊牌、焦点保留、同键再点返回 false",
    !B.err && B.scr === 'talk' && B.rCalls === 0 && B.sCalls === 0 && B.sameHead && B.sameSc &&
    B.onN === 1 && B.apN === 1 && B.onTxt.indexOf('只看摊牌') === 0 && B.logN === 10 && B.Sfil === 'risky' &&
    B.focusTxt.indexOf('只看摊牌') === 0 && Math.abs(B.st1 - Math.min(B.st0, B.maxAfter)) <= 1 && B.retSame === false, B);

  /* C. opt 话题点选：局部展开语气面板，0 render / 0 save */
  const C = await page.eval(`(function(){try{
    var T = HX.talk, S = G.talk, tk = T.TOPICS.filter(function (x) { return !x.hide; })[0] || T.TOPICS[0], k = tk.k;
    S.filter = '';
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    T.opt(k);
    var hasPick = !!document.querySelector('.tl2-pick'), sp = S.pick;
    T.opt('');
    var gonePick = !document.querySelector('.tl2-pick');
    window.render = oR; window.save = oS;
    // 非 talk 屏回退测试
    closeScreen(); window.render();
    var r2 = T.filter('social');
    window.save = oS;
    return { rCalls: rCalls, sCalls: sCalls, hasPick: hasPick, sp: sp, gonePick: gonePick, k: k, backFallbackOk: (r2 === true || r2 === undefined), SfilAfter: G.talk.filter };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 opt 话题点选与「换个话题」局部展开/收起语气面板（0 render / 0 save、S.pick 内存态更新），非 talk 屏回退不报错",
    !C.err && C.rCalls === 0 && C.sCalls === 0 && C.hasPick && C.sp === C.k && C.gonePick && C.backFallbackOk && C.SfilAfter === 'social', C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
