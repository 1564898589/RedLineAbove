// 体验打磨第九批：toast 实时播报语义、非原生可点控件补 role=button、键盘激活回归
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const names = ['admin','annals','bank','budget','charter','command','crforce','crisis','dossier','economy','election','ent','estate','factions','family','forecast','gazette','globe','handbook','hh','history','intl','items','leadership','live','map','meeting','memoir','music','news','poker','policy','rank','slots','stock','timeline','travel','visit','warhome','worldarc'];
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
    var t=document.getElementById('toast');
    if(!t)return {err:'no-toast'};
    toast('已保存当前进度');
    return {role:t.getAttribute('role'),live:t.getAttribute('aria-live'),atomic:t.getAttribute('aria-atomic'),txt:t.textContent,show:t.classList.contains('show')};
  })()`);
  chk(!A.err && A.role === "status" && A.live === "polite" && A.atomic === "true" && A.txt === "已保存当前进度" && A.show,
    "toast 容器带 status/live=polite 语义且文案可见", A);

  const B = await page.eval(`(function(){
    var names=${JSON.stringify(names)}, totalOn=0, missingRole=0, missingTab=0, samples=[];
    for(var j=0;j<names.length;j++){
      try{
        closeScreen(); G.screen=names[j]; render();
        var els=document.querySelectorAll('#app [onclick]');
        for(var i=0;i<els.length;i++){
          var e=els[i]; if(!e.getClientRects().length)continue;
          var tag=e.tagName;
          if(tag==="BUTTON"||tag==="A"||tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA"||tag==="OPTION")continue;
          if(e.namespaceURI&&e.namespaceURI.indexOf('svg')>=0)continue;
          totalOn++;
          if(!e.getAttribute('role')){missingRole++; if(samples.length<6)samples.push(names[j]+':'+tag+'.'+String(e.className).slice(0,22));}
          if(e.getAttribute('tabindex')!=='0'&&!e.closest('button,a,[tabindex="0"]')){missingTab++;}
        }
      }catch(e){}
    }
    closeScreen();render();
    return {totalOn:totalOn,missingRole:missingRole,missingTab:missingTab,samples:samples};
  })()`);
  chk(B.totalOn > 100 && B.missingRole === 0 && B.missingTab === 0,
    "全部屏幕非原生可点控件具备 role=button 且键盘可聚焦", B);

  const C = await page.eval(`(function(){
    closeScreen();openScreen('globe');
    var rows=Array.prototype.slice.call(document.querySelectorAll('.gl-row'));
    if(rows.length<2)return {err:'few-rows'};
    var target=rows[1], beforeTab=HX.globe._ui().tab;
    target.focus();
    var focused=document.activeElement===target;
    var ev=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});
    target.dispatchEvent(ev);
    var afterTab=HX.globe._ui().tab;
    var glRole=target.getAttribute('role'), glTab=target.getAttribute('tabindex');
    openScreen('history');
    var hk=document.querySelector('.hs-link');
    var hsRole=hk?hk.getAttribute('role'):'', hsTab=hk?hk.getAttribute('tabindex'):'';
    closeScreen();render();
    return {focused:focused,prevented:ev.defaultPrevented,beforeTab:beforeTab,afterTab:afterTab,glRole:glRole,glTab:glTab,hsRole:hsRole,hsTab:hsTab};
  })()`);
  chk(!C.err && C.focused && C.prevented && C.afterTab === "detail" && C.glRole === "button" && C.glTab === "0" && C.hsRole === "button" && C.hsTab === "0",
    "全球经济行/历史链接均为 role=button+tabindex=0，Enter 可打开个股详情", C);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish6 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
