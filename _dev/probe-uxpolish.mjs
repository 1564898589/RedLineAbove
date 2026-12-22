// 体验打磨：切屏不落全量存档、牌厅按钮样式、Esc 关弹窗+滚动锁、切屏返回滚动记忆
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

  /* A. 切屏不触发 localStorage 写入且耗时低 */
  const A = await page.eval(`(function(){
    var orig=Storage.prototype.setItem,writes=0,keys=[];
    Storage.prototype.setItem=function(k,v){writes++;keys.push(k);return orig.apply(this,arguments);};
    try{
      var t0=performance.now();
      var names=["command","admin","economy","map","dossier"];
      names.forEach(function(n){openScreen(n);});
      var t1=performance.now();
      closeScreen();
      var t2=performance.now();
      window.__uxWrites=writes;window.__uxKeys=keys.slice(0,3);
      return {writes:writes,avgOpen:Math.round((t1-t0)/names.length*10)/10,closeMs:Math.round((t2-t1)*10)/10,screen:G&&G.screen};
    }finally{Storage.prototype.setItem=orig;}
  })()`);
  await sleep(120);
  const A2 = await page.eval("({w:window.__uxWrites,keys:window.__uxKeys})");
  chk(A.writes === 0 && A2.w === 0 && A.avgOpen < 150 && A.avgOpen > 0 && A.screen === null,
    "切屏与返回不落全量存档、单次切屏低于 150ms", A);

  /* B. 牌厅按钮使用统一视觉（非浏览器默认控件） */
  await page.eval("(function(){openScreen('poker');return true;})()");
  const B = await page.eval(`(function(){
    var b=document.querySelector('.pk-a');
    if(!b)return {err:'no-pk-a'};
    var cs=getComputedStyle(b),r=b.getBoundingClientRect();
    return {app:cs.appearance||cs.webkitAppearance,bg:cs.backgroundColor,br:cs.borderRadius,fs:cs.fontSize,h:Math.round(r.height),txt:b.textContent.slice(0,20)};
  })()`);
  await page.eval("(function(){closeScreen();return true;})()");
  chk(!B.err && (B.app === "none") && B.br === "8px" && B.bg !== "rgb(240, 240, 240)" && B.h >= 24,
    "牌厅按钮为统一圆角纸色控件（非系统默认按钮）", B);

  /* C. Esc 关闭人物档案弹窗，打开时锁背景滚动 */
  const C = await page.eval(`(function(){
    var n=G.world.npcs[0];
    openPerson(n.id);
    var open=!!document.querySelector('.person-overlay');
    var lock=document.body.classList.contains('modal-lock');
    var ovf=getComputedStyle(document.body).overflow;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var closed=!document.querySelector('.person-overlay');
    var unlock=!document.body.classList.contains('modal-lock');
    return {open:open,lock:lock,ovf:ovf,closed:closed,unlock:unlock,pv:G.personView};
  })()`);
  chk(C.open && C.lock && C.ovf === "hidden" && C.closed && C.unlock && !C.pv,
    "人物档案弹窗打开锁背景滚动，Esc 可关闭", C);

  /* D. Esc 关闭历史档案中心弹窗 */
  const D = await page.eval(`(function(){
    openScreen('history');
    if(!window.HX||!HX.histsim||!HX.histsim.trace)return {err:'no-histsim'};
    HX.histsim.trace('gdp',1960);
    var open=!!document.querySelector('.hs-modal');
    var lock=document.body.classList.contains('modal-lock');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var closed=!document.querySelector('.hs-modal');
    closeScreen();
    return {open:open,lock:lock,closed:closed};
  })()`);
  chk(!D.err && D.open && D.lock && D.closed, "历史档案弹窗打开锁滚动，Esc 可关闭", D);

  /* E. 切屏返回保留原滚动位置，新屏回到顶部 */
  const E = await page.eval(`(function(){
    closeScreen();render();
    window.scrollTo(0,700);
    var y0=window.scrollY;
    openScreen('command');
    var y1=window.scrollY;
    closeScreen();
    var y2=window.scrollY;
    render();
    var y3=window.scrollY;
    openScreen('command');
    var y4=window.scrollY;
    closeScreen();
    return {y0:y0,y1:Math.round(y1),y2:Math.round(y2),y3:Math.round(y3),y4:Math.round(y4)};
  })()`);
  chk(E.y0 > 400 && Math.abs(E.y1) <= 1 && Math.abs(E.y2 - E.y0) <= 2 && Math.abs(E.y3 - E.y0) <= 2 && Math.abs(E.y4 - E.y1) <= 2,
    "离开长页再返回恢复原滚动位置，重绘不丢位置，新屏在顶部", E);

  /* F. Esc 关闭简单提示弹窗（单「知道了」按钮），不误触事件选项弹窗 */
  const F = await page.eval(`(function(){
    closeScreen();render();
    var d=document.createElement('div');d.className='overlay';
    d.innerHTML='<div class="modal"><div class="btn-row"><button id="tmp-esc-ok" class="btn seal" onclick="this.closest(&quot;.overlay&quot;).remove()">知道了</button></div></div>';
    document.body.appendChild(d);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var closed=!document.getElementById('tmp-esc-ok');
    var c=document.createElement('div');c.className='overlay';
    window.__escChoice=0;
    c.innerHTML='<div class="modal"><div class="choices"><button class="btn seal" onclick="window.__escChoice++">选A</button></div></div>';
    document.body.appendChild(c);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var choiceSafe=window.__escChoice===0;
    c.remove();
    return {closed:closed,choiceSafe:choiceSafe};
  })()`);
  chk(F.closed && F.choiceSafe, "Esc 可关闭简单提示弹窗，不误触事件选项", F);

  /* G. 队列提示弹窗打开时锁背景滚动，关闭后解锁 */
  const Gg = await page.eval(`(function(){
    closeScreen();G.queue=[{tip:{title:"提示",msg:"测试弹窗背景滚动锁。",ok:true}}];render();
    var ov=!!document.querySelector('.overlay');
    var lock=document.body.classList.contains('modal-lock');
    var ovf=getComputedStyle(document.body).overflow;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var closed=!document.querySelector('.overlay');
    var unlock=!document.body.classList.contains('modal-lock');
    return {ov:ov,lock:lock,ovf:ovf,closed:closed,unlock:unlock};
  })()`);
  chk(Gg.ov && Gg.lock && Gg.ovf === "hidden" && Gg.closed && Gg.unlock, "通用弹窗打开时锁定背景滚动，Esc 后恢复", Gg);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
