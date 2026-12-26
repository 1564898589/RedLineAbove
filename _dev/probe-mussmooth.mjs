export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515120,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.music");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || "");
    var has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].v === GAME_VERSION && PATCHNOTES[i].name === '聆曲') has = true;
    return { okVer: !!m && +m[1] >= 120, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '', rl: typeof HX.music.refreshLocal === 'function' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.120、公告「聆曲」在列且 lead 句号收尾、refreshLocal 已导出", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。" && A.rl, A);

  /* B1. setTab 局部刷新：0 render / 0 save，hero/页签栏/授权说明不动，列表替换，焦点与选中态正确 */
  const B = await page.eval(`(function(){try{
    HX.music.ensure(G).fav = [];
    G.screen = 'music'; location.hash = '#/game'; window.render();
    HX.music.setTab('all');
    var wrap0 = document.querySelector('.mus-wrap'), hero0 = document.querySelector('.mus-hero'), tabs0 = document.querySelector('.mus-tabs'), list0 = document.querySelector('.mus-list'), cr0 = document.querySelector('.mus-credits');
    if (!wrap0 || !hero0 || !tabs0 || !list0) return { noDom: true };
    wrap0.scrollTop = 60;
    var btn = document.querySelector(".mus-tab[data-cat='country']");
    if (!btn) return { noBtn: true };
    btn.focus({ preventScroll: true });
    var rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    btn.click();
    window.render = oR; window.save = oS;
    var cards = document.querySelectorAll('.mus-list .mus-card'), expN = HX.music.tracks.filter(function(t){return t.cat==='country';}).length;
    var allMatch = cards.length === expN && cards.length > 0;
    for (var i = 0; i < cards.length; i++) { if (HX.music.byId(cards[i].getAttribute('data-id')).cat !== 'country') allMatch = false; }
    var onTabs = document.querySelectorAll('.mus-tab.on'), apOn = document.querySelectorAll('.mus-tab[aria-pressed="true"]');
    return {
      rCalls: rCalls, sCalls: sCalls,
      sameWrap: document.querySelector('.mus-wrap') === wrap0,
      sameHero: document.querySelector('.mus-hero') === hero0,
      sameTabs: document.querySelector('.mus-tabs') === tabs0,
      sameCr: document.querySelector('.mus-credits') === cr0,
      listReplaced: document.querySelector('.mus-list') !== list0,
      allMatch: allMatch, expN: expN, gotN: cards.length,
      onOk: onTabs.length === 1 && onTabs[0].getAttribute('data-cat') === 'country' && apOn.length === 1 && apOn[0] === onTabs[0],
      focusKept: document.activeElement === onTabs[0],
      st0: wrap0.scrollTop
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 setTab 局部替换列表：0 render / 0 save、hero/tabs/credits 不动、卡片全属目标分类、胶囊与焦点正确", !B.err &&
    B.rCalls === 0 && B.sCalls === 0 && B.sameWrap && B.sameHero && B.sameTabs && B.sameCr && B.listReplaced && B.allMatch && B.onOk && B.focusKept, B);

  /* C1. 同键不刷新 + 收藏局部同步徽标/列表 + fav 页取消收藏移除 + 切页回顶 */
  const C = await page.eval(`(function(){try{
    var out = {}, wrap = document.querySelector('.mus-wrap');
    // 同键重复点 country：.mus-list 不重建
    var l0 = document.querySelector('.mus-list');
    document.querySelector(".mus-tab[data-cat='country']").click();
    out.sameListOnSameKey = document.querySelector('.mus-list') === l0;

    // 回全部，收藏第一张卡
    document.querySelector(".mus-tab[data-cat='all']").click();
    var hero0 = document.querySelector('.mus-hero'), rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    var card0 = document.querySelector('.mus-card'), id = card0.getAttribute('data-id');
    var fb = null, fbs = card0.querySelectorAll('button');
    for (var i=0;i<fbs.length;i++) if ((fbs[i].getAttribute('onclick')||'').indexOf('toggleFav')>=0) fb = fbs[i];
    fb.focus({ preventScroll: true });
    fb.click();
    window.render = oR;
    out.rCallsFav = rCalls;
    out.favSaved = G.musicRoom.fav.indexOf(id) >= 0;
    out.sameHeroAfterFav = document.querySelector('.mus-hero') === hero0;
    var favTab = document.querySelector(".mus-tab[data-cat='fav']");
    out.favTabTxt = favTab.textContent;
    var newCard = document.querySelector('.mus-card[data-id="' + id + '"]'), nfb = newCard ? newCard.querySelectorAll('button')[1] : null;
    out.newCardFavOn = !!nfb && nfb.getAttribute('aria-pressed') === 'true' && nfb.classList.contains('on');

    // 切到收藏页签（应回顶）
    wrap.scrollTop = 80;
    favTab.click();
    out.scrollTopAfterTab = wrap.scrollTop;
    out.favListOne = document.querySelectorAll('.mus-card').length === 1 && document.querySelector('.mus-card').getAttribute('data-id') === id;

    // 在收藏页取消收藏 → 空态出现、徽标归零、列表仍局部替换
    wrap.scrollTop = 0;
    var fbs2 = document.querySelector('.mus-card').querySelectorAll('button');
    for (var j=0;j<fbs2.length;j++) if ((fbs2[j].getAttribute('onclick')||'').indexOf('toggleFav')>=0) { fbs2[j].click(); break; }
    out.emptyAfterUnfav = !!document.querySelector('.mus-empty');
    out.favCleared = G.musicRoom.fav.length === 0;
    out.favTabZero = favTab.textContent.indexOf(' 0') >= 0 || favTab.textContent.trim().slice(-1) === '0';
    out.favTabStillSameNode = favTab === document.querySelector(".mus-tab[data-cat='fav']");
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 同键空操作、toggleFav 免 render 局部同步徽标与按钮态、收藏页取消后清空并保留胶囊节点", !C.err &&
    C.sameListOnSameKey && C.rCallsFav === 0 && C.favSaved && C.sameHeroAfterFav && C.newCardFavOn &&
    C.scrollTopAfterTab === 0 && C.favListOne && C.emptyAfterUnfav && C.favCleared && C.favTabZero && C.favTabStillSameNode, C);

  /* D1. 非 music 屏回退 render()，切回音乐屏后 curTab 生效 */
  const D = await page.eval(`(function(){try{
    G.screen = 'overview'; window.render();
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    HX.music.setTab('npc');
    window.render = oR;
    var rFallback = rCalls >= 1 && HX.music._state().tab === 'npc';
    G.screen = 'music'; location.hash = '#/game'; window.render();
    var on = document.querySelector('.mus-tab.on');
    var expNpc = HX.music.tracks.filter(function(t){return t.cat==='npc';}).length;
    return { rFallback: rFallback, rCalls: rCalls, onCat: on ? on.getAttribute('data-cat') : '', cardN: document.querySelectorAll('.mus-card').length, expNpc: expNpc };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 离开 music 屏后 setTab 回退整页 render 且再进音乐屏按 curTab 渲染", !D.err && D.rFallback && D.onCat === 'npc' && D.cardN === D.expNpc, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
