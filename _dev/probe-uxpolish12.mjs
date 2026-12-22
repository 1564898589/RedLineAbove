// 体验打磨第十五批：同屏重绘保留正在操作控件的焦点，不把焦点丢到 body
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
    var btn=document.querySelector('#app .nb[onclick="openScreen(\\'history\\')"]');
    if(!btn)return {err:'no-nav'};
    btn.focus();
    var before={oc:btn.getAttribute('onclick'),cls:String(btn.className)};
    render();
    var ae=document.activeElement;
    var after={tag:ae?ae.tagName:'',oc:ae?ae.getAttribute('onclick'):'',cls:ae?String(ae.className):'',vis:!!(ae&&ae.getClientRects().length),inApp:!!(ae&&document.getElementById('app').contains(ae))};
    return {before:before,after:after};
  })()`);
  chk(!A.err && A.after.oc === A.before.oc && A.after.cls === A.before.cls && A.after.vis && A.after.inApp,
    "首页同屏重绘后焦点仍落在原操作按钮（onclick/class 一致且可见）", A);

  const B = await page.eval(`(function(){
    closeScreen();openScreen('stock');
    var btn=document.querySelector('#app .stk-btn');
    if(!btn)return {err:'no-btn'};
    btn.focus();
    var before={oc:btn.getAttribute('onclick'),txt:(btn.textContent||'').trim()};
    render();
    var ae=document.activeElement;
    var after={tag:ae?ae.tagName:'',oc:ae?ae.getAttribute('onclick'):'',txt:ae?(ae.textContent||'').trim():'',vis:!!(ae&&ae.getClientRects().length),inScreen:!!(ae&&ae.closest&&ae.closest('.stk-wrap'))};
    closeScreen();render();
    return {before:before,after:after};
  })()`);
  chk(!B.err && B.after.oc === B.before.oc && B.after.txt === B.before.txt && B.after.vis && B.after.inScreen,
    "证券屏同屏重绘后焦点回到同一买/卖按钮且仍在屏内", B);

  const C = await page.eval(`(function(){
    closeScreen();render();
    var btn=document.querySelector('#app .nb[onclick="openScreen(\\'news\\')"]');
    btn.focus();
    G.queue=[{tip:{title:"提示",msg:"同屏重绘弹窗焦点。",ok:true}}];render();
    var ov=document.querySelector('.overlay');
    var inModal=!!(ov&&ov.contains(document.activeElement));
    var tag=document.activeElement?document.activeElement.tagName:'';
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    closeScreen();render();
    var after=document.activeElement;
    return {inModal:inModal,tag:tag,afterTag:after?after.tagName:'',body:after===document.body};
  })()`);
  chk(C.inModal && !C.body && C.afterTag !== "",
    "同屏重绘伴随队列弹窗时焦点仍优先进入弹窗，关闭后不落 body", C);

  const D = await page.eval(`(function(){
    closeScreen();openScreen('news');
    var tabs=document.querySelectorAll('#app .nws-tab');
    var target=null;
    for(var i=0;i<tabs.length;i++){if(!tabs[i].classList.contains('on')&&tabs[i].getAttribute('onclick')){target=tabs[i];break;}}
    if(!target)return {err:'no-inactive-tab'};
    var oc=target.getAttribute('onclick'),txt=(target.textContent||'').trim();
    target.focus();target.click();
    var ae=document.activeElement;
    var res={oc:oc,txt:txt,tag:ae?ae.tagName:'',on:!!(ae&&ae.classList&&ae.classList.contains('nws-tab')&&ae.classList.contains('on')),
      sameOc:!!(ae&&ae.getAttribute&&ae.getAttribute('onclick')===oc),sameTxt:ae?(ae.textContent||'').trim()===txt:'',body:ae===document.body};
    closeScreen();render();
    return res;
  })()`);
  chk(!D.err && D.tag === "BUTTON" && D.on && D.sameOc && D.sameTxt && !D.body,
    "新闻分类 tab 点击后同屏重绘，焦点保留在切换后的同一 tab（类名由 nws-tab 变 nws-tab on）", D);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish12 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
