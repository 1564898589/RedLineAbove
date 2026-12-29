// 主界面信息架构探针（P1-2）：行动卡置顶、案头两列、预算入口去重、窄屏分组一致、关键入口两步可达
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? " :: " + JSON.stringify(extra) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.main.has-nav .nb')");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await sleep(320);

  const desk = await page.eval(`(function(){
    var main=document.querySelector('.main.has-nav');
    var kids=[].slice.call(main.children).filter(function(x){return !x.classList.contains('navbar');});
    var first=kids[0];
    var ctx=first?first.querySelector('.act-ctx'):null;
    var grid=document.querySelector('.main.has-nav > .desk-grid');
    var gs=grid?getComputedStyle(grid):null;
    var gw=grid?grid.getBoundingClientRect().width:0;
    var cells=grid?[].slice.call(grid.children).map(function(c){var r=c.getBoundingClientRect();return {w:Math.round(r.width),t:Math.round(r.top),wide:c.classList.contains('wide'),h2:(c.querySelector('.card-h h2')||{}).textContent||''};}):[];
    var logCell=cells.filter(function(c){return c.h2.indexOf('近期记事')>=0;})[0];
    var rumorCell=cells.filter(function(c){return c.h2.indexOf('风闻')>=0;})[0];
    var navBudget=[].filter.call(document.querySelectorAll('.navbar .nb'),function(b){return /财政预算/.test(b.textContent);})[0];
    var ghs=[].slice.call(document.querySelectorAll('.navbar .nav-gh'));
    return {firstCls:first?first.className:'',firstH2:first?(first.querySelector('.card-h h2')||{}).textContent:'',
      acts:first?first.querySelectorAll('.action-grid .act').length:0,
      ctxTitle:ctx?(ctx.querySelector('.scene-title')||{}).textContent:'',
      ctxDuty:ctx?(ctx.querySelector('.act-duty')||{}).textContent:'',
      gridDisplay:gs?gs.display:'',gridCols:gs?(gs.gridTemplateColumns||'').split(' ').length:0,
      gridW:Math.round(gw),cells:cells,cellN:cells.length,
      wideOk:cells.length>=2&&cells.filter(function(c){return c.wide;}).every(function(c){return c.w>=Math.round(gw)-2;}),
      pairOk:!!(logCell&&rumorCell)&&Math.abs(logCell.t-rumorCell.t)<2&&logCell.w<Math.round(gw)*0.6&&rumorCell.w<Math.round(gw)*0.6,
      navBudgetBadge:navBudget?navBudget.querySelectorAll('.badge').length:-1,
      topFin:!!document.querySelector('.topbar .tb-fin'),
      ghs:ghs.map(function(x){return x.textContent;}),ghVisible:ghs.filter(function(x){var r=x.getBoundingClientRect();return r.width>0&&r.height>0;}).length,
      navN:document.querySelectorAll('.navbar .nb').length};
  })()`);
  chk("MAIN 行动卡置顶为第一张主卡（在日程/政务之前）", desk.firstCls.indexOf('desk-primary')>=0 && /这个时段做什么|今晚怎么安排/.test(desk.firstH2), { cls: desk.firstCls, h2: desk.firstH2 });
  chk("MAIN 行动卡场景信息收成一行且行动格在位", /一级科员/.test(desk.ctxTitle) && /分管/.test(desk.ctxDuty) && desk.acts >= 5, { title: desk.ctxTitle, duty: desk.ctxDuty, acts: desk.acts });
  chk("MAIN 案头宽屏两列：宽卡跨列、记事与风闻并排", desk.gridDisplay === 'grid' && desk.gridCols === 2 && desk.wideOk && desk.pairOk, { disp: desk.gridDisplay, cols: desk.gridCols, wideOk: desk.wideOk, pairOk: desk.pairOk, n: desk.cellN });
  chk("NAV 财政预算不再重复挂待编徽标，状态仍在顶栏", desk.navBudgetBadge === 0 && desk.topFin, { badge: desk.navBudgetBadge, topFin: desk.topFin });
  chk("NAV 桌面左栏五组标签可见且分组与菜单一致", desk.ghVisible === 5 && desk.ghs.join('|') === '会务与日常|治理与调度|人与格局|世界与史料|案头与制度' && desk.navN >= 19, { vis: desk.ghVisible, groups: desk.ghs, navN: desk.navN });

  const dedup = await page.eval(`(function(){
    G.pendingBudget=true;
    var list=(typeof hxNotiList==="function")?hxNotiList():[];
    var hasBudget=list.some(function(x){return /预算/.test(x.t||"");});
    var fin=tbFinHtml(),noti=tbNotiHtml();
    return {hasBudget:hasBudget,finWarn:fin.indexOf("待编制")>=0&&fin.indexOf("warn")>=0,notiNoBudget:noti.indexOf("待编制")<0};
  })()`);
  chk("NOTI 预算待编只在顶栏财政 chip 报一次，不再重复计入通知", dedup.hasBudget === false && dedup.finWarn && dedup.notiNoBudget, dedup);

  const path = await page.eval(`(function(){
    function nb(label){var bs=[].slice.call(document.querySelectorAll('.navbar .nb'));for(var i=0;i<bs.length;i++)if((bs[i].textContent||'').indexOf(label)>=0)return bs[i];return null;}
    function back(pat){var bs=[].slice.call(document.querySelectorAll('.screen-top .icon-btn'));for(var i=0;i<bs.length;i++){var oc=bs[i].getAttribute('onclick')||'';if(oc.indexOf(pat)>=0){bs[i].click();return true;}}return false;}
    function want(label,screen,backPat,marker){
      var b=nb(label);if(!b)return {label:label,err:'no nav'};
      b.click();
      var open=(G.screen===screen)||!!document.querySelector(marker);
      var screenNow=G.screen;
      var bk=back(backPat);
      var closed=!G.screen&&!!document.querySelector('.main.has-nav .desk-primary');
      return {label:label,screen:screenNow,open:open,back:bk,closed:closed};
    }
    var r1=want('财政预算','budget','closeBudget','.budx-hero');
    var r2=want('个人财务','bank','closeScreen','.screen');
    var r3=want('干部档案','dossier','closeScreen','.screen');
    return {r1:r1,r2:r2,r3:r3,final:G.screen||null};
  })()`);
  const okPath = [path.r1,path.r2,path.r3].every(r => r && r.open && r.back && r.closed);
  chk("PATH 财政预算 / 个人财务 / 干部档案 各两步内打开并返回主屏", okPath && !path.final, path);
  await page.shot("_dev/shots/mainia-desk.png");

  // 390 窄屏：分组标签仍可见，案头回归单列
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(360);
  const m = await page.eval(`(async function(){
    var tg=document.querySelector('.navbar .nav-toggle');
    if(tg)tg.click(); await new Promise(r=>setTimeout(r,220));
    var ov=document.getElementById('hxNavSheet');
    var ghs=ov?[].slice.call(ov.querySelectorAll('.hx-navsheet-gt')).map(function(x){return x.textContent.trim();}):[];
    var nbs=ov?ov.querySelectorAll('.hx-navsheet-it').length:0;
    var fit=ov?[].every.call(ov.querySelectorAll('.hx-navsheet-it'),function(b){var r=b.getBoundingClientRect();return r.right<=innerWidth+1&&r.left>=-1;}):false;
    if(typeof navSheetClose==='function')navSheetClose();
    var grid=document.querySelector('.main.has-nav > .desk-grid');var gs=grid?getComputedStyle(grid):null;
    var cells=grid?[].slice.call(grid.children).map(function(c){return Math.round(c.getBoundingClientRect().width);}):[];
    var first=document.querySelector('.main.has-nav > .desk-primary');
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      ghVis:ghs.length,ghs:ghs,nb:nbs,fit:fit,tgOk:!!tg&&tg.getBoundingClientRect().width>0,
      disp:gs?gs.display:'',maxW:cells.length?Math.max.apply(null,cells):0,
      first:!!first,firstTop:first?Math.round(first.getBoundingClientRect().top):0,
      gridTop:grid?Math.round(grid.getBoundingClientRect().top):0};
  })()`);
  chk("M390 无横向溢出，全部功能面板仍显示五组标签与全部入口", m.sw <= m.iw + 1 && m.tgOk && m.ghVis === 5 && m.ghs.join('|') === '会务与日常|治理与调度|人与格局|世界与史料|案头与制度' && m.nb >= 19 && m.fit, m);
  chk("M390 行动卡置顶、案头单列且卡片不越界", m.first && m.disp === 'flex' && m.firstTop < m.gridTop && m.maxW <= m.iw, { first: m.first, disp: m.disp, maxW: m.maxW, vw: m.iw });
  await page.shot("_dev/shots/mainia-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("MAINIA FAILED " + bad) : "MAINIA ALL OK");
  return true;
}
