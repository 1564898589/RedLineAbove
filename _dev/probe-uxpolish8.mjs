// 体验打磨第十一批：移动端底部“近况”抽屉的 dialog 语义、焦点进入/圈定/恢复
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

  await page.send("Emulation.setDeviceMetricsOverride", { width:390, height:844, deviceScaleFactor:1, mobile:true });
  const A = await page.eval(`(function(){
    closeScreen();render();
    var opener=document.querySelector('.side-toggle');
    if(!opener)return {err:'no-opener'};
    opener.focus();
    toggleSide(true);
    var s=document.getElementById('side');
    var close=s?s.querySelector('.side-close'):null;
    var focusClose=!!close&&document.activeElement===close;
    var fs=s?Array.prototype.slice.call(s.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(function(e){return e.getClientRects().length;}):[];
    var wrap=false,back=false;
    if(fs.length>=2){
      fs[fs.length-1].focus();
      var e1=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true});
      document.dispatchEvent(e1);
      wrap=e1.defaultPrevented&&document.activeElement===fs[0];
      fs[0].focus();
      var e2=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,shiftKey:true,cancelable:true});
      document.dispatchEvent(e2);
      back=e2.defaultPrevented&&document.activeElement===fs[fs.length-1];
    }
    return {open:!!s&&s.classList.contains('open'),role:s?s.getAttribute('role'):'',modal:s?s.getAttribute('aria-modal'):'',label:s?s.getAttribute('aria-label'):'',
      focusClose:focusClose,lock:document.body.classList.contains('side-lock'),
      backdrop:!!document.querySelector('#side-backdrop.on'),n:fs.length,wrap:wrap,back:back};
  })()`);
  chk(A.open && A.role === "dialog" && A.modal === "true" && A.label && A.focusClose && A.lock && A.backdrop && A.n >= 2 && A.wrap && A.back,
    "390 近况抽屉打开带 dialog 语义、焦点落入收起按钮、Tab/Shift+Tab 圈定在抽屉内并锁背景", A);

  const B = await page.eval(`(function(){
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var s=document.getElementById('side');
    var opener=document.querySelector('.side-toggle');
    return {open:!!s&&s.classList.contains('open'),role:s?s.getAttribute('role'):'',modal:s?s.getAttribute('aria-modal'):'',label:s?s.getAttribute('aria-label'):'',
      lock:document.body.classList.contains('side-lock'),backdrop:!!document.querySelector('#side-backdrop.on'),focusBack:document.activeElement===opener};
  })()`);
  chk(!B.open && B.role === null && B.modal === null && B.label === null && !B.lock && !B.backdrop && B.focusBack,
    "Esc 关闭近况抽屉后移除 dialog 语义、解锁并恢复触发按钮焦点", B);

  await page.send("Emulation.clearDeviceMetricsOverride");
  const C = await page.eval(`(function(){
    closeScreen();render();
    var s=document.getElementById('side');
    return {exists:!!s,role:s?s.getAttribute('role'):'',open:!!s&&s.classList.contains('open')};
  })()`);
  chk(C.exists && !C.open && C.role === null, "回到宽屏后侧栏不残留 dialog 语义", C);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish8 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
