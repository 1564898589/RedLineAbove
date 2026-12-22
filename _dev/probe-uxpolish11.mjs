// 体验打磨第十四批：全屏页进入焦点落标题、返回首页还原触发按钮焦点
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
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

  const A = await page.eval(`(function(){
    closeScreen();render();
    var opener=document.querySelector('#app [onclick="openScreen(\\'history\\')"]');
    if(!opener)return {err:'no-opener'};
    opener.focus();
    opener.click();
    var ae=document.activeElement;
    var inScreen=!!(ae&&ae.closest&&ae.closest('.screen'));
    var res1={screen:G.screen,tag:ae?ae.tagName:'',role:ae?ae.getAttribute('role'):'',level:ae?ae.getAttribute('aria-level'):'',tab:ae?ae.getAttribute('tabindex'):'',
      cls:ae?String(ae.className):'',text:ae?(ae.textContent||'').trim().slice(0,20):'',inScreen:inScreen};
    closeScreen();
    var back=document.activeElement;
    var res2={screen:G.screen,tag:back?back.tagName:'',onclick:back?back.getAttribute('onclick'):'',inApp:!!(back&&document.getElementById('app').contains(back)),
      visible:!!(back&&back.getClientRects().length),text:back?(back.textContent||'').trim().slice(0,16):''};
    return {r1:res1,r2:res2};
  })()`);
  chk(!A.err && A.r1.screen === "history" && A.r1.inScreen && A.r1.tab === "-1" && A.r1.text.indexOf("国家历史档案") >= 0,
    "打开国家历史档案屏后焦点落到全屏页标题（heading level 1）", A.r1);
  chk(A.r2.screen === null && A.r2.onclick === "openScreen('history')" && A.r2.inApp && A.r2.visible,
    "返回首页后焦点还原到当初点开的导航按钮", A.r2);

  const B = await page.eval(`(function(){
    closeScreen();render();
    openScreen('globe');
    var g=document.activeElement, gt=g?(g.textContent||'').trim().slice(0,16):'';
    var gIn=!!(g&&g.closest&&g.closest('.screen'));
    G.screen='map';render();
    var m=document.activeElement, mt=m?(m.textContent||'').trim().slice(0,16):'';
    var mIn=!!(m&&m.closest&&m.closest('.screen'));
    var btn=document.querySelector('#app .screen .icon-btn');
    if(btn)btn.focus();
    render();
    var ae=document.activeElement;
    var stale=!!(ae&&ae.classList&&ae.classList.contains('st-t'));
    closeScreen();render();
    return {gt:gt,gIn:gIn,mt:mt,mIn:mIn,stale:stale};
  })()`);
  chk(B.gIn && B.gt.indexOf("全球经济") >= 0 && B.mIn && B.mt.length > 0 && !B.stale,
    "跨屏切换焦点跟随新屏标题，同屏重渲染不重复把焦点抢回标题", B);

  const C = await page.eval(`(function(){
    closeScreen();render();
    var open=document.querySelector('#app [onclick="openScreen(\\'news\\')"]');
    open.focus();open.click();
    var titleFocus=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.screen');
    closeScreen();
    var back=document.activeElement&&document.activeElement.getAttribute?document.activeElement.getAttribute('onclick'):'';
    G.queue=[{tip:{title:"提示",msg:"焦点守卫。",ok:true}}];render();
    var ov=document.querySelector('.overlay');
    var activeIn=!!(ov&&ov.contains(document.activeElement));
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    closeScreen();render();
    return {title:!!titleFocus,back:back,activeIn:activeIn};
  })()`);
  chk(C.title && C.back === "openScreen('news')" && C.activeIn,
    "新闻屏进入/返回焦点行为正确，队列弹窗出现时焦点仍优先进入弹窗", C);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish11 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
