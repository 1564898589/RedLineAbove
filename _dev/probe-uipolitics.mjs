// 政治屏样板（0.29.1）：时代政策 / 派系格局 · 桌面 1600 与 390 窄屏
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
  await sleep(200);

  // ---------- 时代政策 ----------
  await page.eval("(function(){openScreen('policy');return true;})()");
  await page.waitFor("document.querySelector('.polx-wrap')");
  await sleep(380);
  const pol = await page.eval(`(function(){
    var P=G.policy, t=HX.policy.currentTerm(G);
    var cols=document.querySelector('.polx-cols');
    var side=document.querySelector('.polx-side').getBoundingClientRect();
    return {title:(document.querySelector('.st-t')||{}).textContent||'',
      hero:document.querySelectorAll('.polx-hero > .card').length,
      term:!!document.querySelector('.polx-term'),vitals:!!document.querySelector('.polx-vitals'),
      tabs:document.querySelectorAll('.polx-tab').length,terms:P.terms.length,
      curChip:/当前任期/.test(document.querySelector('.polx-termbar').textContent),
      kpis:document.querySelectorAll('.pv-tile').length,dm:document.querySelectorAll('.polx-delta .pv-dm').length,
      radar:!!document.querySelector('.polx-vitals svg polygon'),
      cols:getComputedStyle(cols).gridTemplateColumns.split(' ').length,
      mainCards:document.querySelectorAll('.polx-main > .card').length,
      sideCards:document.querySelectorAll('.polx-side > .card').length,
      cards:document.querySelectorAll('.card').length,
      goals:document.querySelectorAll('.polx-goal').length,
      pols:document.querySelectorAll('.polx-pol').length,polN:(t.policies||[]).length,
      themes:document.querySelectorAll('.polx-theme').length,
      rows:document.querySelectorAll('.polx-maprow').length,
      sideW:Math.round(side.width),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("POLICY 封面：届次领导 + 纲领 + 任期页签", pol.title === "时代政策" && pol.hero === 2 && pol.term && pol.vitals && pol.tabs === pol.terms && pol.curChip, { hero: pol.hero, tabs: pol.tabs, terms: pol.terms });
  chk("POLICY 读数：四项走势 + 七维雷达 + 七格差值", pol.kpis === 4 && pol.dm === 7 && pol.radar, { kpis: pol.kpis, dm: pol.dm });
  chk("POLICY 左右分栏：政策主线 + 背景旁栏", pol.cols === 2 && pol.mainCards >= 4 && pol.sideCards === 3 && pol.sideW <= 400, { cols: pol.cols, main: pol.mainCards, side: pol.sideCards, sideW: pol.sideW });
  chk("POLICY 目标/清单/主题/地图齐整", pol.goals >= 3 && pol.pols === pol.polN && pol.polN >= 3 && pol.themes === 3 && pol.rows >= 8 && pol.cards >= 11, { goals: pol.goals, pols: pol.pols, themes: pol.themes, rows: pol.rows, cards: pol.cards });
  chk("POLICY 1600 无横向溢出", pol.sw <= pol.iw + 1, { sw: pol.sw, iw: pol.iw });
  await page.shot("_dev/shots/uipol-policy.png");

  const pick = await page.eval(`(async function(){
    var b=document.querySelector('.polx-pol .mini-btn');
    var name=b?b.parentElement.querySelector('.polx-pol-top b').textContent:'';
    if(b)b.click();
    await new Promise(function(r){setTimeout(r,300);});
    var d=document.querySelector('.polx-detail');
    return {name:name,detail:!!d,
      title:d?(d.querySelector('.card-h h2')||{}).textContent:'',
      secs:d?d.querySelectorAll('.polx-dsec').length:0,
      kv:d?d.querySelectorAll('.polx-kv').length:0,
      life:!!(d&&/生命周期记录/.test(d.textContent)),
      acts:!!(d&&d.querySelector('[onclick*="HX.policy.uiAct"]'))};
  })()`);
  chk("POLICY 点查看后详情：分段 + 生命周期 + 参与按钮", pick.detail && pick.title.indexOf(pick.name) >= 0 && pick.secs >= 5 && pick.kv >= 2 && pick.life && pick.acts, pick);
  await page.eval("(function(){var d=document.querySelector('.polx-detail');if(d)d.scrollIntoView({block:'start'});return true;})()");
  await sleep(260);
  await page.shot("_dev/shots/uipol-policy-detail.png");

  const regName = await page.eval("(function(){var a=window.MAP_REGIONS||[];var m=a.filter(function(x){return /省$/.test(x.n);})[0]||a[0];return m?m.n:'';})()");
  await page.eval("(function(n){HX.policy.uiPickRegion(n);return true;})('" + regName + "')");
  await sleep(300);
  const reg = await page.eval(`(function(n){
    var txt=document.querySelector('.screen-body').innerText;
    return {name:n,sel:txt.indexOf(n+' · 各项政策落实情况')>=0,on:document.querySelectorAll('.polx-maprow.on').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })('` + regName + `')`);
  chk("POLICY 地图点省：落实明细展开且不溢出", reg.sel && reg.on === 1 && reg.sw <= reg.iw + 1, reg);

  // ---------- 派系格局 ----------
  await page.eval("(function(){G.screen='factions';render();return true;})()");
  await page.waitFor("document.querySelector('.fac-wrap')");
  await sleep(350);
  const fac = await page.eval(`(function(){
    var st=HX.factions.stats(G), al=HX.factions.alliances(G,st);
    var cols=document.querySelector('.facx-cols');
    var side=document.querySelector('.facx-side').getBoundingClientRect();
    return {head:!!document.querySelector('.facx-head'),
      segs:document.querySelectorAll('.facx-sharebar i').length,
      legend:document.querySelectorAll('.facx-lg').length,
      stats:document.querySelectorAll('.facx-stat').length,
      cards:document.querySelectorAll('.fac-card').length,listN:st.list.length,
      cols:getComputedStyle(cols).gridTemplateColumns.split(' ').length,
      pairs:document.querySelectorAll('.fac-pair').length,alN:al.length,
      log:!!document.querySelector('.fac-log'),logBox:!!document.querySelector('.facx-side .fac-log'),
      planks:document.querySelectorAll('.fac-planks li').length,
      tags:document.querySelectorAll('.fac-card .fac-tag').length,
      sideW:Math.round(side.width),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("FAC 力量格局条：五段占比 + 图例 + 四项读数", fac.head && fac.segs === 5 && fac.legend === 5 && fac.stats === 4, { segs: fac.segs, legend: fac.legend, stats: fac.stats });
  chk("FAC 五派卡片 + 联盟角力 + 动态纪要", fac.cards === 5 && fac.listN === 5 && fac.cols === 2 && fac.pairs === fac.alN && fac.logBox && fac.sideW <= 420, { cards: fac.cards, pairs: fac.pairs, alN: fac.alN, sideW: fac.sideW });
  chk("FAC 卡片含纲领条目与态度标签", fac.planks >= 10 && fac.tags >= 5, { planks: fac.planks, tags: fac.tags });
  chk("FAC 1600 无横向溢出", fac.sw <= fac.iw + 1, { sw: fac.sw, iw: fac.iw });
  await page.shot("_dev/shots/uipol-factions.png");

  // ---------- 390 窄屏 ----------
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const over = async (label, enter, waitSel, shot) => {
    await page.eval(enter);
    await page.waitFor(waitSel);
    await sleep(300);
    const st = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
    chk("MOBILE390 " + label + " 无横向溢出", st.sw <= st.iw + 1, st);
    await page.shot(shot);
    return st;
  };
  await page.eval("(function(){G.screen=null;render();return true;})()");
  await over("时代政策", "(function(){HX.policy.uiPickRegion('');openScreen('policy');return true;})()", "document.querySelector('.polx-wrap')", "_dev/shots/uipol-policy-390.png");
  const polM = await page.eval(`(function(){
    var tt=getComputedStyle(document.querySelector('.polx-term-top'));
    var cols=getComputedStyle(document.querySelector('.polx-cols'));
    var kp=getComputedStyle(document.querySelector('.pv-kpis'));
    var dm=getComputedStyle(document.querySelector('.polx-delta'));
    var hero=document.querySelector('.polx-term').getBoundingClientRect();
    return {tt:tt.gridTemplateColumns.split(' ').length,cols:cols.gridTemplateColumns.split(' ').length,
      kp:kp.gridTemplateColumns.split(' ').length,dm:dm.gridTemplateColumns.split(' ').length,
      heroW:Math.round(hero.width),vw:window.innerWidth};
  })()`);
  chk("MOBILE390 政策：封面单列、读数两列、主栏单列", polM.tt === 1 && polM.cols === 1 && polM.kp === 2 && polM.dm === 2 && polM.heroW <= polM.vw, polM);
  await over("派系格局", "(function(){G.screen='factions';render();return true;})()", "document.querySelector('.fac-wrap')", "_dev/shots/uipol-factions-390.png");
  const facM = await page.eval(`(function(){
    var g=getComputedStyle(document.querySelector('.facx-grid'));
    var c=getComputedStyle(document.querySelector('.facx-cols'));
    var card=document.querySelector('.fac-card').getBoundingClientRect();
    return {grid:g.gridTemplateColumns.split(' ').length,cols:c.gridTemplateColumns.split(' ').length,
      cardW:Math.round(card.width),vw:window.innerWidth};
  })()`);
  chk("MOBILE390 派系：卡片与分栏均单列、不越界", facM.grid === 1 && facM.cols === 1 && facM.cardW <= facM.vw, facM);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("UIPOLITICS FAILED " + bad) : "UIPOLITICS ALL OK");
  return true;
}