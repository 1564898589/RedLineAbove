// 视觉体系 v2 框架探针：顶栏国家条 / 左侧可收导航 / 右栏 / 390px 横滑条
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar .nb')");
  await sleep(250);

  const top = await page.eval(`(function(){
    var tb=document.querySelector('.topbar'),c=document.querySelector('.tb-country'),f=document.querySelector('.tb-fin'),n=document.querySelector('.tb-noti');
    return {c:c?c.textContent.replace(/\\s+/g,' ').trim():'',f:f?f.textContent.replace(/\\s+/g,' ').trim():'',n:n?n.textContent.replace(/\\s+/g,' ').trim():'',
      h:tb?Math.round(tb.getBoundingClientRect().height):0,notiTitle:n?n.getAttribute('title'):''};
  })()`);
  chk("TOP 顶栏国家条含国名与年月", /东澜共和国/.test(top.c) && /\d{4}年\d{1,2}月/.test(top.c), top.c);
  chk("TOP 财政与通知区在位", !!top.f && !!top.n && top.h >= 56 && top.h <= 70, { f: top.f, n: top.n, h: top.h });

  const nav = await page.eval(`(function(){
    var nb=[].slice.call(document.querySelectorAll('.navbar .nb'));
    var gh=[].slice.call(document.querySelectorAll('.navbar .nav-gh'));
    var rail=document.querySelector('.main.has-nav > .navbar'), main=document.querySelector('.main.has-nav');
    var r=rail.getBoundingClientRect(), m=main.getBoundingClientRect();
    var grid=getComputedStyle(main).display;
    var nbCols=Math.max.apply(null,nb.map(function(b){return b.getBoundingClientRect().left;}));
    var nbRows=new Set(nb.map(function(b){return Math.round(b.getBoundingClientRect().top);}));
    return {cnt:nb.length,groups:gh.map(function(g){return g.textContent;}),railW:Math.round(r.width),
      leftRail:r.left < m.left+30, vertical:nbRows.size >= 10, grid:grid,
      labels:nb.map(function(b){return (b.querySelector('.nbl')||{}).textContent||'';})};
  })()`);
  chk("NAV 19 项分 5 组进左栏", nav.cnt >= 19 && nav.groups.length === 5 && nav.vertical && nav.grid === 'grid', { cnt: nav.cnt, groups: nav.groups, railW: nav.railW });
  chk("NAV 关键入口未丢", ["上会议事", "财政预算", "政务运行", "全国地图", "干部档案", "应知应会"].every(x => nav.labels.indexOf(x) >= 0), nav.labels.slice(0, 6));

  const tip = await page.eval(`(function(){
    var b=document.querySelector('.navbar .nb');
    b.dispatchEvent(new MouseEvent('mouseenter'));
    var t=document.getElementById('nav-tip');
    var on=t&&t.classList.contains('on'),txt=t?t.textContent.replace(/\\s+/g,' ').trim():'';
    b.dispatchEvent(new MouseEvent('mouseleave'));
    return {on:on,txt:txt,off:!t||!t.classList.contains('on')};
  })()`);
  chk("NAV 悬浮说明卡", tip.on && tip.txt.length > 4 && tip.off, tip.txt.slice(0, 30));

  const col = await page.eval(`(function(){
    var b=document.querySelector('.navbar .nav-toggle');
    b.click();
    var rail=document.querySelector('.main.has-nav > .navbar');
    var nb=document.querySelector('.navbar .nb');
    var mini={min:document.body.classList.contains('nav-min'),w:Math.round(rail.getBoundingClientRect().width),
      lblHidden:getComputedStyle(nb.querySelector('.nbl')).display==='none'};
    b.click();
    var back={min:document.body.classList.contains('nav-min'),w:Math.round(rail.getBoundingClientRect().width)};
    return {mini:mini,back:back};
  })()`);
  chk("NAV 可收起为图标栏再展开", col.mini.min && col.mini.w <= 68 && col.mini.lblHidden && !col.back.min && col.back.w >= 200, col);

  const go = await page.eval(`(async function(){
    var btn=[].filter.call(document.querySelectorAll('.navbar .nb'),function(b){return /财政预算/.test(b.textContent);})[0];
    btn.click();
    await new Promise(r=>setTimeout(r,220));
    var opened=!!document.querySelector('.screen-in');
    if(typeof closeScreen==='function')closeScreen();else if(typeof backFromScreen==='function')backFromScreen();
    await new Promise(r=>setTimeout(r,120));
    return {opened:opened,closed:G.screen===null||G.screen===''||!G.screen};
  })()`);
  chk("NAV 点击入口照常进屏并返回", go.opened && go.closed, go);

  const ov1 = await page.eval("({sw:document.documentElement.scrollWidth,iw:window.innerWidth})");
  chk("DESK 1600 无横向溢出", ov1.sw <= ov1.iw + 1, ov1);
  await page.shot("_dev/shots/uifw-desktop.png");

  for (const w of [1280, 1024, 768]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 800 });
    await sleep(220);
    const st = await page.eval(`(function(){var nav=document.querySelector('.navbar');var cs=getComputedStyle(nav);
      return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,dir:cs.flexDirection,ox:cs.overflowX,
        navCnt:nav.querySelectorAll('.nb').length,side:!!document.getElementById('side')};})()`);
    chk("RESP " + w + " 不溢出且导航横滑条", st.sw <= st.iw + 1 && st.dir === 'row' && st.ox === 'auto' && st.navCnt >= 19, st);
    if (w === 1024) await page.shot("_dev/shots/uifw-1024.png");
  }

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(260);
  const m = await page.eval(`(function(){
    var tb=document.querySelector('.topbar');var nav=document.querySelector('.navbar');
    var btns=[].slice.call(document.querySelectorAll('.navbar .nb')).map(function(b){return b.getBoundingClientRect();});
    var vis=btns.filter(function(r){return r.width>0&&r.height>0;}).length;
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,tbH:Math.round(tb.getBoundingClientRect().height),
      navScroll:nav.scrollWidth>nav.clientWidth,navW:Math.round(nav.getBoundingClientRect().width),
      vis:vis,brand:document.querySelector('.brand h1').textContent};
  })()`);
  chk("MOBILE 390 无横向溢出且导航可横滑", m.sw <= m.iw + 1 && m.navScroll && m.vis >= 19 && m.brand === "红线之上", m);
  await page.shot("_dev/shots/uifw-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("UIFW FAILED " + bad) : "UIFW ALL OK");
  return true;
}
