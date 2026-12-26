export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515124,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.stock");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].v === GAME_VERSION && PATCHNOTES[i].name === '轻盘') has = true;
    return { okVer: !!m && +m[1] >= 124, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.124、公告「轻盘」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  /* B1. 个股详情切区间：0 render，交易台/输入框/行情卡节点不动，图表替换，焦点与滚动保留 */
  const B = await page.eval(`(function(){try{
    var S = HX.stock.ensure(G);
    var all = HX.stock.all(G).filter(function(c){ return c && c.id; });
    var pick = all[0];
    G.screen = 'stock'; location.hash = '#/game';
    HX.stock.openDetail(pick.id);
    var chart0 = document.querySelector('.stk-chart');
    if (!chart0) return { noChart: true, screen: G.screen };
    var wrap0 = document.querySelector('.stk-wrap'), quote0 = document.querySelector('.stk-quote-card'), aside0 = document.querySelector('.stk-aside');
    var inp0 = document.getElementById('stq_' + pick.id);
    if (inp0) inp0.value = '700';
    var tabs0 = document.querySelectorAll('.stk-tab');
    var btn6 = document.querySelector(".stk-tab[onclick*='setRange(6)']");
    if (!btn6) return { noBtn: true, tabs: tabs0.length };
    // 滚到非零位置（若页面可滚）
    var maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    var yTarget = Math.min(120, maxY);
    window.scrollTo(0, yTarget);
    var y0 = window.scrollY || 0;
    btn6.focus({ preventScroll: true });
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    btn6.click();
    window.render = oR;
    var chart1 = document.querySelector('.stk-chart');
    var ons = document.querySelectorAll('.stk-tab.on'), apOn = document.querySelectorAll('.stk-tab[aria-pressed="true"]');
    var maxY2 = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    var y1 = window.scrollY || 0;
    var localWrapHtml = document.querySelector('.stk-wrap').innerHTML;
    return {
      rCalls: rCalls, range: HX.stock.ensure(G).range,
      sameWrap: document.querySelector('.stk-wrap') === wrap0,
      sameQuote: document.querySelector('.stk-quote-card') === quote0,
      sameAside: document.querySelector('.stk-aside') === aside0,
      sameInput: !!inp0 && document.getElementById('stq_' + pick.id) === inp0 && inp0.value === '700',
      chartReplaced: chart1 !== chart0,
      svgChanged: chart0.querySelector('svg') !== chart1.querySelector('svg'),
      tabN: document.querySelectorAll('.stk-tab').length,
      onOk: ons.length === 1 && ons[0].textContent === '半年' && apOn.length === 1 && apOn[0] === ons[0],
      focusOk: document.activeElement === ons[0],
      scrollOk: Math.abs(y1 - Math.min(y0, maxY2)) <= 1,
      y0: y0, y1: y1, localWrapHtml: localWrapHtml
    };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 setRange 局部替换 .stk-chart：0 render、交易台输入框与行情卡节点不动、焦点与滚动保留", !B.err &&
    B.rCalls === 0 && B.range === 6 && B.sameWrap && B.sameQuote && B.sameAside && B.sameInput && B.chartReplaced && B.svgChanged &&
    B.tabN === 4 && B.onOk && B.focusOk && B.scrollOk, B);

  /* C1. 局部结果与全量 render 内容等价（剥离 hx-fx 瞬时动画类与自增渐变 id）+ 同键不刷新 */
  const C = await page.eval(`(function(){try{
    var norm=function(root){ var c=root.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('[class]'), function(el){ el.setAttribute('class', Array.prototype.filter.call(el.classList, function(x){ return x && x.indexOf('hx-fx-')!==0; }).join(' ')); }); Array.prototype.forEach.call(c.querySelectorAll('[role="heading"][tabindex]'), function(el){ el.removeAttribute('tabindex'); }); Array.prototype.forEach.call(c.querySelectorAll('linearGradient[id],radialGradient[id]'), function(el, gi){ el.id='grad-fixed-'+gi; }); Array.prototype.forEach.call(c.querySelectorAll('[fill],[stroke]'), function(el){ ['fill','stroke'].forEach(function(a){ var v=el.getAttribute(a); if(v && v.indexOf('url(#')===0) el.setAttribute(a,'url(#fixed)'); }); }); return c.innerHTML; };
    var localHtml = norm(document.querySelector('.stk-wrap'));
    window.render();
    var fullHtml = norm(document.querySelector('.stk-wrap'));
    // 同键不刷新
    var ch0 = document.querySelector('.stk-chart');
    var btn6 = document.querySelector(".stk-tab[onclick*='setRange(6)']");
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    btn6.click();
    window.render = oR;
    var sameKeyNoDom = document.querySelector('.stk-chart') === ch0 && rCalls === 0;
    var di=0; while(di<localHtml.length&&di<fullHtml.length&&localHtml[di]===fullHtml[di])di++;
    return { eqFull: localHtml === fullHtml, localLen: localHtml.length, fullLen: fullHtml.length, sameKeyNoDom: sameKeyNoDom, rCalls: rCalls,
      di: di, aCtx: localHtml.slice(Math.max(0,di-80), di+120), bCtx: fullHtml.slice(Math.max(0,di-80), di+120) };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 局部结果与全量 render 内容一致，同键 setRange 不改 DOM 且 0 render", !C.err && C.eqFull && C.sameKeyNoDom && C.rCalls === 0, C);

  /* D1. 离开个股详情（列表态）时回退原 render() */
  const D = await page.eval(`(function(){try{
    HX.stock.closeDetail();
    var rCalls = 0, oR = window.render;
    window.render = function(){ rCalls++; return oR.apply(this, arguments); };
    HX.stock.setRange(72);
    window.render = oR;
    return { rCalls: rCalls, range: HX.stock.ensure(G).range, hasAside: !!document.querySelector('.stk-aside') };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 不在个股详情页时 setRange 回退全量 render() 并保存区间值", !D.err && D.rCalls >= 1 && D.range === 72 && !D.hasAside, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
