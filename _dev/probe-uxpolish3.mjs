// 体验打磨第三批：键盘跳到主内容、首页/档案/各屏 banner 与标题不重复、390 触控热区
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 260));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  /* A. 首页键盘跳过链接：默认离屏，聚焦可见，激活后聚焦主内容 */
  await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const A0 = await page.eval(`(function(){
    closeScreen(); render();
    var b=document.querySelector('.skip-link');
    if(!b)return {err:'no-skip'};
    window.__skipOff=b.getBoundingClientRect().top<0;
    b.focus();
    return {txt:b.textContent, off:window.__skipOff};
  })()`);
  await sleep(250);
  const A = await page.eval(`(function(){
    var b=document.querySelector('.skip-link');
    var r1=b.getBoundingClientRect();
    b.click();
    var m=document.getElementById('main');
    return {txt:b.textContent, off:window.__skipOff, on:r1.top>=0&&r1.top<40, main:!!m, focused:document.activeElement===m, tab:m?m.getAttribute('tabindex'):''};
  })()`);
  chk(!A.err && /跳到主内容/.test(A.txt) && A.off && A.on && A.main && A.focused && A.tab === "-1",
    "首页提供键盘跳到主内容链接，聚焦可见并可落焦主内容", A);

  /* B. 首页办公横幅不再重复下方场景标题与分管信息 */
  const B = await page.eval(`(function(){
    var cap=document.querySelector('.desk-primary .hxa-banner .hxa-cap');
    var ctx=document.querySelector('.desk-primary .act-ctx');
    return {hasCap:!!cap, capTxt:cap?cap.textContent:'', ctxTxt:ctx?ctx.textContent:''};
  })()`);
  chk(!B.hasCap && /东澜/.test(B.ctxTxt), "首页办公横幅不再与场景标题重复", B);

  /* C. 档案/指挥/国际/居民各屏横幅不重复屏幕标题 */
  const C = await page.eval(`(function(){
    function capOf(){
      var c=document.querySelector('.screen-body .hxa-banner .hxa-cap');
      var top=document.querySelector('.screen-top h1, .screen-top .st-title, .screen-top');
      return {cap:c?c.textContent:'', title:top?top.textContent:''};
    }
    openScreen('dossier'); var d=capOf();
    var dk=document.querySelector('.dosx-k'); var dkt=dk?dk.textContent:'';
    openScreen('command'); var cm=capOf();
    openScreen('intl'); var it=capOf();
    openScreen('hh'); var hh=capOf();
    return {d:d, dkt:dkt, cm:cm, it:it, hh:hh};
  })()`);
  chk(!/干部档案/.test(C.d.cap) && !/干部档案/.test(C.dkt) && !/国家运行指挥中心/.test(C.cm.cap) && !/国际世界/.test(C.it.cap) && !/居民家庭|普通人的账本/.test(C.hh.cap),
    "档案/指挥/国际/居民屏横幅不再重复屏幕标题或副标题", C);

  /* D. 390 像素触控热区：指挥中心链接与档案人名链接高度达标 */
  await page.send("Emulation.setDeviceMetricsOverride", { width:390, height:844, deviceScaleFactor:1, mobile:true });
  const D = await page.eval(`(function(){
    openScreen('command');
    var links=[].slice.call(document.querySelectorAll('.cmd-link'));
    var lh=links.map(function(x){return Math.round(x.getBoundingClientRect().height);});
    var lmin=lh.length?Math.min.apply(null,lh):0;
    openScreen('dossier');
    var names=[].slice.call(document.querySelectorAll('.dosx-roster .bond-name.link, .dosx-rels .bond-name.link'));
    var nh=names.map(function(x){return Math.round(x.getBoundingClientRect().height);});
    var nmin=nh.length?Math.min.apply(null,nh):0;
    openScreen('command');
    var nws=[].slice.call(document.querySelectorAll('.cmd-news a'));
    var wh=nws.map(function(x){return Math.round(x.getBoundingClientRect().height);});
    var wmin=wh.length?Math.min.apply(null,wh):0;
    return {links:links.length, lmin:lmin, names:names.length, nmin:nmin, nws:nws.length, wmin:wmin, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  chk(D.links >= 2 && D.lmin >= 28 && D.names >= 1 && D.nmin >= 30 && D.nws >= 1 && D.wmin >= 26 && D.sw <= D.iw + 1,
    "390 像素下指挥中心链接、快讯链接与档案人名可达 26–30px 触控热区且不溢出", D);
  const D2 = await page.eval(`(function(){
    openScreen('map'); var ml=document.querySelector('.mp-lay'); var mh=ml?Math.round(ml.getBoundingClientRect().height):0;
    openScreen('stock'); var sn=document.querySelector('.stk-name'); var sh=sn?Math.round(sn.getBoundingClientRect().height):0;
    openScreen('news'); var tk=document.querySelector('.nws-ticker span'); var th=tk?Math.round(tk.getBoundingClientRect().height):0;
    openScreen('timeline'); var tl=document.querySelector('.tl-link'); var lh=tl?Math.round(tl.getBoundingClientRect().height):0;
    closeScreen(); render();
    var q=document.querySelector('.act-q'); var hit='';
    if(q){var r=q.getBoundingClientRect();var el=document.elementFromPoint(r.left+8,r.top-5);hit=String(el&&el.className||'');}
    return {mpLay:mh, stk:sh, ticker:th, tl:lh, actHit:hit};
  })()`);
  chk(D2.mpLay >= 28 && D2.stk >= 28 && D2.ticker >= 26 && D2.tl >= 28 && /act-q/.test(D2.actHit),
    "390 像素下地图图层、股票名、快讯滚动条、时间线条目达到触控尺寸，行动问号热区外扩可点", D2);
  await page.send("Emulation.clearDeviceMetricsOverride");

  /* E. 非原生可点卡片/行可键盘聚焦，Enter 触发真实动作 */
  const E = await page.eval(`(function(){
    openScreen('stock');
    var el=document.querySelector('.stk-name');
    if(!el)return {err:'no-stk'};
    var ti=el.getAttribute('tabindex');
    el.focus();
    var focusOk=document.activeElement===el;
    var before=G.stock&&G.stock.focus||null;
    el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    var after=G.stock&&G.stock.focus||null;
    return {ti:ti, focusOk:focusOk, before:before, after:after};
  })()`);
  await sleep(120);
  const E2 = await page.eval("(function(){return {detail:!!document.querySelector('.stk-wrap .stk-chart, .stk-wrap .stk-empty, .stk-wrap')};})()");
  chk(!E.err && E.ti === "0" && E.focusOk && !E.before && !!E.after && E2.detail,
    "可点卡片/表格行可聚焦且 Enter 可触发", {E:E, E2:E2});

  /* F. 点击已缺失的报道不再静默：复位阅读态并给出提示 */
  const F = await page.eval(`(function(){
    openScreen('news');
    HX.news.openArticle('__missing_article__');
    var t=document.getElementById('toast');
    return {view:G.news&&G.news.view, txt:t?t.textContent:''};
  })()`);
  chk(F.view === null && /不在当前卷宗/.test(F.txt), "缺失报道给出提示并复位阅读态", F);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0,2));
  console.log("SUMMARY probe-uxpolish3 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
