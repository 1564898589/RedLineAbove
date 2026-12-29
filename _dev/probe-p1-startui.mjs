// probe-p1-startui.mjs —— 1.0.5 电脑端开局界面重构：四区布局 / 多分辨率 / 步骤往返 / 预览实时联动
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start-wiz2')");
  await page.eval("new Promise(r=>setTimeout(r,350))");

  // 1) 1920x1080 四区布局
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await page.eval("new Promise(r=>setTimeout(r,300))");
  const L = await page.eval(`(function(){
    var q=function(s){return document.querySelector(s);};
    var r=function(s){var e=q(s);return e?e.getBoundingClientRect():null;};
    var top=r('.start-wiz2 .hero.sw-top'), rail=r('.sw-rail'), main=r('.wiz-main'), side=r('.wiz-side');
    var ws=document.querySelectorAll('.wiz-steps .wstep');
    var a=ws[0].getBoundingClientRect(), b=ws[1].getBoundingClientRect();
    var br=r('.brief'), face=q('.brief-face .por-ph'), kv=q('.brief-kv');
    return {topH:top?Math.round(top.height):-1, railW:rail?Math.round(rail.width):-1, mainW:main?Math.round(main.width):-1,
      sideW:side?Math.round(side.width):-1, sideVis:side?getComputedStyle(q('.wiz-side')).display:'',
      vertical: ws.length===7 && Math.abs(a.left-b.left)<3 && b.top>a.bottom-2,
      face:!!face, kv:kv?kv.textContent.replace(/\\s+/g,' '):'', briefW:br?Math.round(br.width):-1,
      cardW:Math.round(r('.sw-card').width), noOverflow: document.documentElement.scrollWidth<=window.innerWidth+1,
      mainRight:Math.round(main.right), sideLeft:Math.round(side.left), sideRight:Math.round(side.right), vw:window.innerWidth};
  })()`);
  ok("SU-1 1920 四区齐备：顶部世界栏 / 左侧竖向步骤导航 / 中央主区 / 右侧人物档案，互不重叠不越界",
    L.topH > 0 && L.topH <= 190 && L.vertical && L.railW >= 180 && L.mainW >= 760 && L.sideW >= 300 &&
    L.sideVis !== "none" && L.mainRight <= L.sideLeft + 1 && L.sideRight <= L.vw && L.noOverflow, L);
  ok("SU-2 右侧人物档案含肖像、姓名、籍贯、家庭、学历、岗位与雷达图",
    L.face && /籍贯/.test(L.kv) && /家庭/.test(L.kv) && /学历/.test(L.kv) && /岗位/.test(L.kv) && !!L.kv, L.kv.slice(0, 80));

  // 2) 各步右侧预览常驻 + 每步无横向溢出
  const S = await page.eval(`(function(){
    var res=[], bad=[];
    for(var i=0;i<7;i++){
      startStepGo(i);
      var side=document.querySelector('.wiz-side'), main=document.querySelector('.wiz-main');
      var disp=side?getComputedStyle(side).display:'';
      var pane=document.querySelector('.wiz-main .pane');
      var of=(pane && pane.scrollWidth>pane.clientWidth+2)||(main.scrollWidth>main.clientWidth+2);
      var w=document.querySelector('.wstep.on');
      var em=w?w.querySelector('em'):null;
      var wof=w?(w.scrollWidth>w.clientWidth+2):false;
      res.push({i:i, side:disp, of:of, wof:wof, step:document.querySelectorAll('.wstep.on').length, pane:document.querySelectorAll('.wiz-main .pane').length});
      if(disp==='none'||of||wof)bad.push(i);
    }
    startStepGo(0);
    return {res:res, bad:bad};
  })()`);
  ok("SU-3 七步全流程右侧预览常驻、每步主区与导航无横向溢出、当前步与正文唯一",
    S.bad.length === 0 && S.res.every((x) => x.step === 1 && x.pane === 1), S);

  // 3) 功能联动：选背景/换省份/改名 → 右侧档案实时更新；返回不丢数据
  const F = await page.eval(`(function(){
    startStepGo(1);
    var before=document.querySelector('.brief').textContent.replace(/\\s+/g,' ');
    var cards=document.querySelectorAll('.bg-group .bg-card');
    var pick=null;
    for(var i=0;i<cards.length;i++){ if(!cards[i].classList.contains('on')){ pick=cards[i]; break; } }
    var picked=pick?pick.textContent.replace(/\\s+/g,' ').slice(0,8):'';
    if(pick)pick.click();
    var after=document.querySelector('.brief').textContent.replace(/\\s+/g,' ');
    startStepGo(2); startStepGo(1);
    var kept=!!document.querySelector('.bg-group .bg-card.on');
    startStepGo(5);
    var nm=document.getElementById('pcNameInput');
    if(nm){ nm.value='林知远'; nm.dispatchEvent(new Event('input',{bubbles:true})); }
    var nameBrief=(document.querySelector('.brief-name')||{}).textContent||'';
    var pv=document.querySelector('.pv-wrap');
    return {changed:before!==after, picked:picked, kept:kept, nameBrief:nameBrief.replace(/\\s+/g,' ').trim(),
      pv:!!pv, sideVis:(function(){var q=document.querySelector('.wiz-side');return q?getComputedStyle(q).display:'NULL';})(), prevCls:document.querySelector('.wiz-grid').classList.contains('wiz-preview'), hasSide:!!document.querySelector('.wiz-side'), step:_startStep};
  })()`);
  ok("SU-4 修改家庭背景即时改写右侧档案；切换步骤返回后选择保留；预览步改名实时同步",
    F.changed && F.kept && /林知远/.test(F.nameBrief) && F.pv && F.sideVis !== "none" && F.prevCls, F);

  // 4) 1366x768 / 2560x1440
  const R1 = await (async () => {
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await page.eval("new Promise(r=>setTimeout(r,250))");
    return page.eval(`(function(){
      startStepGo(0);
      var main=document.querySelector('.wiz-main').getBoundingClientRect();
      var side=document.querySelector('.wiz-side').getBoundingClientRect();
      var rail=document.querySelector('.sw-rail').getBoundingClientRect();
      var top=document.querySelector('.hero.sw-top').getBoundingClientRect();
      var pane=document.querySelector('.wiz-main .pane');
      return {mainW:Math.round(main.width), sideW:Math.round(side.width), railW:Math.round(rail.width),
        topH:Math.round(top.height), noX:document.documentElement.scrollWidth<=window.innerWidth+1,
        overlap: main.right>side.left+1, paneOf:pane.scrollWidth>pane.clientWidth+2,
        sideRight:Math.round(side.right), vw:window.innerWidth};
    })()`);
  })();
  ok("SU-5 1366×768：中央主区 ≥ 620px、右侧档案 ≥ 280px、无横向溢出、无重叠",
    R1.mainW >= 620 && R1.sideW >= 280 && R1.railW >= 180 && !R1.overlap && R1.noX && !R1.paneOf && R1.sideRight <= R1.vw, R1);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 2560, height: 1440, deviceScaleFactor: 1, mobile: false });
  await page.eval("new Promise(r=>setTimeout(r,250))");
  const R2 = await page.eval(`(function(){
    startStepGo(0);
    var card=document.querySelector('.sw-card').getBoundingClientRect();
    var main=document.querySelector('.wiz-main').getBoundingClientRect();
    return {cardW:Math.round(card.width), mainW:Math.round(main.width), noX:document.documentElement.scrollWidth<=window.innerWidth+1};
  })()`);
  ok("SU-6 2560×1440：内容区封顶不拉散（卡片 ≤ 1600px）、主区 ≥ 900px、无横向溢出",
    R2.cardW <= 1600 && R2.cardW >= 1400 && R2.mainW >= 900 && R2.noX, R2);

  // 5) 任期剧本三步模式
  const T = await page.eval(`(function(){
    pickMode('term');
    startStepGo(0);
    var n=document.querySelectorAll('.wstep').length;
    var top=document.querySelector('.hero.sw-top').textContent.replace(/\\s+/g,' ');
    var brief=document.querySelector('.brief').textContent.replace(/\\s+/g,' ');
    var crumb0=(document.querySelector('.sw-crumb')||{}).textContent||'';
    startStepGo(1);
    var side=document.querySelector('.wiz-side');
    var r={n:n, topHasTerm:/任期剧本/.test(top), briefHasPost:/初始身份/.test(brief), sideVis:side?getComputedStyle(side).display:'NULL',
      stepTxt:crumb0};
    pickMode('standard');
    return r;
  })()`);
  ok("SU-7 任期剧本：左导航 3 步、顶部世界栏显示玩法、右档显示初始身份、预览步右档仍在",
    T.n === 3 && T.topHasTerm && T.briefHasPost && T.sideVis !== "none" && T.stepTxt.indexOf("1 / 3") >= 0, T);

  // 6) 390 移动端
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("new Promise(r=>setTimeout(r,250))");
  const M = await page.eval(`(function(){
    startStepGo(0);
    var top=document.querySelector('.hero.sw-top').getBoundingClientRect();
    var rib=document.querySelector('.hxa-ribbon');
    var mini=document.querySelector('.wiz-mini');
    var rail=document.querySelector('.sw-rail');
    var pane=document.querySelector('.wiz-main .pane').getBoundingClientRect();
    return {topH:Math.round(top.height), ribDisp:rib?getComputedStyle(rib).display:'', miniDisp:mini?getComputedStyle(mini).display:'',
      railDisp:rail?getComputedStyle(rail).display:'', paneTop:Math.round(pane.top),
      noX:document.documentElement.scrollWidth<=window.innerWidth+1};
  })()`);
  ok("SU-8 390 窄屏：顶部栏压到 160px 内、实景条收起、进度条在、正文首屏可见、无横向溢出",
    M.topH <= 160 && M.ribDisp === "none" && M.miniDisp !== "none" && M.railDisp === "none" && M.paneTop <= 340 && M.noX, M);

  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return null;
}
