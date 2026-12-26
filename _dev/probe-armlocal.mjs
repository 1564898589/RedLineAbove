export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515126,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.globe && HX.policy");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '补障') has = true;
    return { okVer: !!m && +m[1] >= 126, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.126、公告「补障」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  /* B1. 全球经济局部刷新后：非原生可点 div 全带 role=button / tabindex=0 */
  const B = await page.eval(`(function(){try{
    function scan(sel){
      var box=document.querySelector(sel); if(!box) return {noBox:true};
      var els=box.querySelectorAll('[onclick]'), cand=0, bad=[], svgN=0, svgNoLabel=0;
      for(var i=0;i<els.length;i++){
        var el=els[i], tag=el.tagName;
        if(tag==='BUTTON'||tag==='A'||tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA'||tag==='OPTION') continue;
        if(el.classList&&(el.classList.contains('overlay')||el.classList.contains('hs-modal'))) continue;
        var isSvg=!!(el.namespaceURI&&el.namespaceURI.indexOf('svg')>=0);
        if(isSvg&&(tag==='svg'||(tag==='RECT'&&el.classList&&el.classList.contains('wm-sea')))) continue;
        if(!isSvg&&el.parentElement&&el.parentElement.closest&&el.parentElement.closest('button,a,[tabindex="0"]')) continue;
        if(isSvg&&el.parentNode&&el.parentNode.closest&&el.parentNode.closest('button,a,[tabindex="0"]')) continue;
        cand++;
        if(isSvg){ svgN++; if(!el.getAttribute('aria-label')) svgNoLabel++; }
        if(el.getAttribute('role')!=='button'||el.getAttribute('tabindex')!=='0') bad.push(tag+'|'+(el.getAttribute('onclick')||'').slice(0,36));
      }
      return {cand:cand, bad:bad.length, sample:bad.slice(0,2), svgN:svgN, svgNoLabel:svgNoLabel};
    }
    G.screen = 'globe'; location.hash = '#/game'; HX.globe.act('tab','home'); window.render();
    HX.globe.act('tab','exchanges');
    HX.globe.act('tab','home');
    return {scan: scan('.gl-body-slot'), tab: (document.querySelector('.gl-tab.on')||{}).getAttribute ? document.querySelector('.gl-tab.on').getAttribute('data-gt') : ''};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 全球经济局部切回行情首页后，可点卡片 div 全带 role=button 与 tabindex=0", !B.err && !B.scan.noBox && B.scan.cand > 0 && B.scan.bad === 0 && B.tab === 'home', B);

  /* C1. 政策屏局部切届次后：地图区域 SVG <g> 全带 aria-label / role=button / tabindex=0 */
  const C = await page.eval(`(function(){try{
    function scan(sel){
      var box=document.querySelector(sel); if(!box) return {noBox:true};
      var els=box.querySelectorAll('[onclick]'), cand=0, bad=[], svgN=0, svgNoLabel=0;
      for(var i=0;i<els.length;i++){
        var el=els[i], tag=el.tagName;
        if(tag==='BUTTON'||tag==='A'||tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA'||tag==='OPTION') continue;
        if(el.classList&&(el.classList.contains('overlay')||el.classList.contains('hs-modal'))) continue;
        var isSvg=!!(el.namespaceURI&&el.namespaceURI.indexOf('svg')>=0);
        if(isSvg&&(tag==='svg'||(tag==='RECT'&&el.classList&&el.classList.contains('wm-sea')))) continue;
        if(!isSvg&&el.parentElement&&el.parentElement.closest&&el.parentElement.closest('button,a,[tabindex="0"]')) continue;
        if(isSvg&&el.parentNode&&el.parentNode.closest&&el.parentNode.closest('button,a,[tabindex="0"]')) continue;
        cand++;
        if(isSvg){ svgN++; if(!el.getAttribute('aria-label')) svgNoLabel++; }
        if(el.getAttribute('role')!=='button'||el.getAttribute('tabindex')!=='0') bad.push(tag+'|'+(el.getAttribute('onclick')||'').slice(0,36));
      }
      return {cand:cand, bad:bad.length, sample:bad.slice(0,2), svgN:svgN, svgNoLabel:svgNoLabel};
    }
    var P0 = HX.policy.ensure(G), guard = 0;
    while (P0.terms.length < 2 && guard < 4) { G.year += 5; try { HX.policy.termHook(G, []); } catch (eT) {} guard++; }
    G.screen = 'policy'; location.hash = '#/game'; window.render();
    var tabs = document.querySelectorAll('.polx-tab'), btn = null;
    for (var i = 0; i < tabs.length; i++) if (!tabs[i].classList.contains('on')) { btn = tabs[i]; break; }
    if (btn) btn.click();
    var s1 = scan('.polx-wrap');
    HX.policy.uiPickRegion('云津市');
    var s2 = scan('.polx-wrap');
    return {afterTerm: s1, afterRegion: s2};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 政策屏局部切届次/点地区后，地图 SVG <g> 均有 aria-label、role=button、tabindex=0", !C.err &&
    C.afterTerm && C.afterTerm.cand > 0 && C.afterTerm.bad === 0 && C.afterTerm.svgN > 0 && C.afterTerm.svgNoLabel === 0 &&
    C.afterRegion && C.afterRegion.cand > 0 && C.afterRegion.bad === 0 && C.afterRegion.svgNoLabel === 0, C);

  /* D1. 多屏局部刷新扫一遍：替换容器内不残留未增强的非原生可点击元素 */
  const D = await page.eval(`(function(){try{
    function scan(sel){
      var box=document.querySelector(sel); if(!box) return {noBox:true};
      var els=box.querySelectorAll('[onclick]'), cand=0, bad=0;
      for(var i=0;i<els.length;i++){
        var el=els[i], tag=el.tagName;
        if(tag==='BUTTON'||tag==='A'||tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA'||tag==='OPTION') continue;
        if(el.classList&&(el.classList.contains('overlay')||el.classList.contains('hs-modal'))) continue;
        var isSvg=!!(el.namespaceURI&&el.namespaceURI.indexOf('svg')>=0);
        if(isSvg&&(tag==='svg'||(tag==='RECT'&&el.classList&&el.classList.contains('wm-sea')))) continue;
        if(!isSvg&&el.parentElement&&el.parentElement.closest&&el.parentElement.closest('button,a,[tabindex="0"]')) continue;
        if(isSvg&&el.parentNode&&el.parentNode.closest&&el.parentNode.closest('button,a,[tabindex="0"]')) continue;
        cand++;
        if(el.getAttribute('role')!=='button'||el.getAttribute('tabindex')!=='0') bad++;
      }
      return {cand:cand, bad:bad};
    }
    var out = {};
    try { G.screen='economy'; G.ecoUi={tab:'over'}; window.render(); ecoSetTab('ent'); out.eco=scan('.screen-body'); } catch(e){ out.eco={err:String(e)}; }
    try { G.screen='intl'; window.render(); HX.intl.setView('list'); HX.intl.setCont('all'); out.intl=scan('.itl-view-slot'); } catch(e){ out.intl={err:String(e)}; }
    try { G.screen='family'; HX.romance.uiTab('marry'); window.render(); out.rom=scan('.rom-body-slot'); } catch(e){ out.rom={err:String(e)}; }
    try { G.screen='stock'; window.render(); HX.stock.setFilter('all'); out.stock=scan('.stk-board'); } catch(e){ out.stock={err:String(e)}; }
    try { G.screen='music'; window.render(); HX.music.setTab('country'); out.music=scan('.mus-list'); } catch(e){ out.music={err:String(e)}; }
    try { G.screen='globe'; HX.globe.act('tab','home'); window.render(); HX.globe.act('tab','firms'); out.globe=scan('.gl-body-slot'); } catch(e){ out.globe={err:String(e)}; }
    var totalCand = 0, anyBad = 0, errs = [];
    Object.keys(out).forEach(function(k){ if(out[k].err) errs.push(k+':'+out[k].err); else { totalCand += out[k].cand; anyBad += out[k].bad; } });
    return {out: out, totalCand: totalCand, anyBad: anyBad, errs: errs};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 经济/国际/婚姻/股市/音乐/全球经济局部刷新后替换容器内均无漏增强元素", !D.err &&
    D.errs.length === 0 && D.anyBad === 0 && D.totalCand > 0, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
