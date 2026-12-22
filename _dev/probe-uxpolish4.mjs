// 体验打磨第六批：弹窗焦点与语义、Tab 焦点圈定、减少动态偏好、历史屏触控热区、快讯条基线
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 300));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  /* A. 队列提示弹窗带 dialog 语义、打开时焦点落入弹窗、Tab 在弹窗内循环 */
  const A = await page.eval(`(function(){
    closeScreen();render();
    var m=document.getElementById('main'); if(m)m.focus();
    G.queue=[{tip:{title:"提示",msg:"焦点与语义测试。",ok:true}}];render();
    var ov=document.querySelector('.overlay');
    var role=ov?ov.getAttribute('role'):'';
    var modal=ov?ov.getAttribute('aria-modal'):'';
    var label=ov?(ov.getAttribute('aria-label')||''):'';
    var activeIn=!!(ov&&ov.contains(document.activeElement));
    var fs=ov?Array.prototype.slice.call(ov.querySelectorAll('button:not([disabled]),a[href],[tabindex="0"]')).filter(function(e){return e.getClientRects().length;}):[];
    var okWrap=false,okBack=false;
    if(fs.length===1){
      fs[0].focus();
      var ev1=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true});
      document.dispatchEvent(ev1);
      okWrap=document.activeElement===fs[0]&&ev1.defaultPrevented;
      okBack=okWrap;
    }else if(fs.length>=2){
      fs[fs.length-1].focus();
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));
      okWrap=document.activeElement===fs[0];
      fs[0].focus();
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,shiftKey:true,cancelable:true}));
      okBack=document.activeElement===fs[fs.length-1];
    }
    return {role:role,modal:modal,label:label,activeIn:activeIn,n:fs.length,okWrap:okWrap,okBack:okBack};
  })()`);
  chk(A.role === "dialog" && A.modal === "true" && /提示/.test(A.label) && A.activeIn && A.n >= 1 && A.okWrap && A.okBack,
    "通用弹窗具备 dialog 语义，打开即聚焦内部控件，Tab/Shift+Tab 不逃出弹窗", A);

  /* B. Esc 关闭后解锁并将焦点还给主区 */
  const B = await page.eval(`(function(){
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var closed=!document.querySelector('.overlay');
    var unlock=!document.body.classList.contains('modal-lock');
    return {closed:closed,unlock:unlock,active:document.activeElement&&document.activeElement.id};
  })()`);
  chk(B.closed && B.unlock && B.active === "main", "弹窗关闭后恢复背景锁定并回到主内容焦点", B);

  /* C. 人物档案弹窗语义与焦点，Esc 后仍可恢复 */
  const C = await page.eval(`(function(){
    G.screen='dossier';render();
    var n=G.world.npcs[0];
    openPerson(n.id);
    var ov=document.querySelector('.person-overlay');
    var role=ov?ov.getAttribute('role'):'';
    var modal=ov?ov.getAttribute('aria-modal'):'';
    var label=ov?(ov.getAttribute('aria-label')||''):'';
    var activeIn=!!(ov&&ov.contains(document.activeElement));
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var closed=!document.querySelector('.person-overlay');
    var unlock=!document.body.classList.contains('modal-lock');
    var ae=document.activeElement,back=ae?(ae.id||ae.tagName):'';
    var inScreen=!!(ae&&ae.closest&&ae.closest('.screen'));
    closeScreen();render();
    return {role:role,modal:modal,label:label,name:n.name,activeIn:activeIn,closed:closed,unlock:unlock,back:back,inScreen:inScreen};
  })()`);
  chk(C.role === "dialog" && C.modal === "true" && C.name && C.label.indexOf(C.name) >= 0 && C.activeIn && C.closed && C.unlock && (C.back === "main" || C.back === "BUTTON" || C.inScreen),
    "人物档案弹窗带人物名称语义、焦点进入并可 Esc 关闭恢复", C);

  /* D. 减少动态偏好：遮罩、弹窗、整屏入场动画关闭 */
  await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const D = await page.eval(`(function(){
    closeScreen();render();
    G.queue=[{tip:{title:"提示",msg:"减少动态测试。",ok:true}}];render();
    var ov=document.querySelector('.overlay'),md=ov?ov.querySelector('.modal'):null;
    var ao=ov?getComputedStyle(ov).animationName:'';
    var am=md?getComputedStyle(md).animationName:'';
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    openScreen('command');
    var sc=document.querySelector('.screen');
    var as=sc?getComputedStyle(sc).animationName:'';
    closeScreen();render();
    return {ov:ao,modal:am,screen:as};
  })()`);
  await page.send("Emulation.setEmulatedMedia", { features: [] });
  chk(D.ov === "none" && D.modal === "none" && D.screen === "none",
    "系统启用减少动态时遮罩/弹窗/整屏不再播放缩放淡入动画", D);

  /* E. 390：快讯滚动条标签与条目垂直居中，历史屏链接/按钮达到触控尺寸且不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const E = await page.eval(`(function(){
    closeScreen();render();
    openScreen('news');
    var tk=document.querySelector('.nws-ticker');
    var b=tk?tk.querySelector('b'):null, sp=tk?tk.querySelector('span'):null;
    var diff=null, sh=0;
    if(b&&sp){var rb=b.getBoundingClientRect(),rs=sp.getBoundingClientRect();diff=Math.round(Math.abs((rb.top+rb.height/2)-(rs.top+rs.height/2))*10)/10;sh=Math.round(rs.height*10)/10;}
    openScreen('history');
    var hs=document.querySelector('.hs-link'), btn=document.querySelector('.hs-btn'), chip=document.querySelector('.hs-chip');
    var hh=hs?Math.round(hs.getBoundingClientRect().height*10)/10:0;
    var bh=btn?Math.round(btn.getBoundingClientRect().height*10)/10:0;
    var ch=chip?Math.round(chip.getBoundingClientRect().height*10)/10:0;
    var sw=document.documentElement.scrollWidth, iw=window.innerWidth;
    closeScreen();render();
    return {diff:diff,span:sh,link:hh,btn:bh,chip:ch,sw:sw,iw:iw};
  })()`);
  const F = await page.eval(`(function(){
    closeScreen();render();openScreen('globe');
    var sc=document.querySelector('.screen');
    var g=document.querySelector('.gl-idxgrid'), h=document.querySelector('.gl-sec-h');
    var cols=g?getComputedStyle(g).gridTemplateColumns.split(' ').filter(function(x){return x;}).length:0;
    var fd=h?getComputedStyle(h).flexDirection:'';
    var it={sw:sc?sc.scrollWidth:0,iw:window.innerWidth,cols:cols,fd:fd};
    closeScreen();render();
    return it;
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  chk(F.sw <= F.iw && F.cols === 1 && F.fd === "column",
    "390 下全球经济屏移动端规则生效：单列指数卡、分区说明换行且无横向溢出", F);
  chk(E.diff !== null && E.diff <= 2 && E.span >= 26 && E.link >= 29 && E.btn >= 30 && E.chip >= 30 && E.sw <= E.iw,
    "390 下快讯条居中对齐、历史屏链接与筛选按钮达触控尺寸且无横向溢出", E);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish4 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
