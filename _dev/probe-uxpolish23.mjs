// 体验打磨第二十三批：行动预览键盘可达（原生按钮）、公告折叠状态语义与嵌套角色清理
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function press(page, key, code, vk) {
  await page.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: key === "Enter" ? "\r" : (key === " " ? " " : undefined), unmodifiedText: key === "Enter" ? "\r" : (key === " " ? " " : undefined) });
  await page.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 700));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");

  /* A. 更新公告折叠头：role/tabindex/aria-expanded/aria-controls 与键盘切换 */
  await page.eval("(function(){var h=document.querySelector('.pn-head');h.focus();return true;})()");
  const A0 = await page.eval(`(function(){var h=document.querySelector('.pn-head');return {role:h.getAttribute('role'),tb:h.getAttribute('tabindex'),exp:h.getAttribute('aria-expanded'),ctrl:h.getAttribute('aria-controls'),open:document.querySelector('.pn').classList.contains('pn-open'),focused:document.activeElement===h};})()`);
  await press(page, "Enter", "Enter", 13);
  await sleep(30);
  const A1 = await page.eval(`(function(){var h=document.querySelector('.pn-head');var inEl=document.getElementById('pn-in');return {exp:h.getAttribute('aria-expanded'),open:document.querySelector('.pn').classList.contains('pn-open'),ctrlTarget:!!inEl,fb:h.getAttribute('role'),tb:h.getAttribute('tabindex')};})()`);
  await page.eval("(function(){var h=document.querySelector('.pn-head');h.focus();return true;})()");
  await press(page, " ", "Space", 32);
  await sleep(30);
  const A2 = await page.eval(`(function(){var h=document.querySelector('.pn-head');return {exp:h.getAttribute('aria-expanded'),open:document.querySelector('.pn').classList.contains('pn-open'),target:!!document.getElementById('pn-in')};})()`);
  chk(A0.role === "button" && A0.tb === "0" && A0.exp === "false" && A0.ctrl === "pn-in" && !A0.open && A0.focused
      && A1.exp === "true" && A1.open && A1.ctrlTarget && A2.exp === "false" && !A2.open && !A2.target,
    "公告折叠头带角色/展开状态/控制区，Enter 与空格真实键盘切换且状态同步", { A0, A1, A2 });

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(60);

  /* B. 行动卡结构：预览问号是 sibling 原生按钮，不在行动按钮内，具备可访问名称 */
  const B = await page.eval(`(function(){
    var wraps=document.querySelectorAll('#app .action-grid > .act-wrap');
    var acts=document.querySelectorAll('#app .action-grid .act');
    var qs=document.querySelectorAll('#app .action-grid .act-q');
    var nested=document.querySelectorAll('#app .action-grid button button,#app .action-grid button [role="button"]');
    var bad=[],labels={},dup=0,empty=0;
    for(var i=0;i<qs.length;i++){
      var q=qs[i],lb=(q.getAttribute('aria-label')||'').trim();
      if(!lb)empty++; else { if(labels[lb])dup++; labels[lb]=1; }
      if(q.tagName!=="BUTTON"||q.type!=="button")bad.push('tag:'+q.tagName+'/'+q.type);
      if(q.closest('button')!==q)bad.push('nested');
      if(q.parentElement.className!=='act-wrap')bad.push('parent');
    }
    var enabled=0;for(var j=0;j<acts.length;j++){if(!acts[j].disabled)enabled++;}
    return {wraps:wraps.length,acts:acts.length,qs:qs.length,enabled:enabled,nested:nested.length,bad:bad.slice(0,4),empty:empty,dup:dup,firstLabel:(qs[0]&&qs[0].getAttribute('aria-label'))||''};
  })()`);
  chk(B.wraps >= 8 && B.acts === B.wraps && B.qs === B.enabled && B.qs >= 1 && B.nested === 0 && B.bad.length === 0 && B.empty === 0 && B.dup === 0 && /预看/.test(B.firstLabel),
    "行动卡为 .act-wrap 内两个兄弟原生按钮，预览问号有唯一可访问名称且无嵌套按钮", B);

  /* C. 真实键盘 Enter 打开某行动预览：不触发行动本身，弹层有标题，焦点进入弹层 */
  const prep = await page.eval(`(function(){
    var q=document.querySelector('#app .action-grid .act-q');
    var act=q&&q.parentElement?q.parentElement.querySelector('.act'):null;
    var name=act?((act.querySelector('.at')||{}).textContent||'').replace(/\\s+/g,' ').trim():'';
    var snap={energy:Math.round(G.energy),cur:G.sched.cur};
    if(q){window.__q23=q.getAttribute('onclick');q.focus();}
    return {ok:!!q,name:name,snap:snap,focused:!!q&&document.activeElement===q};
  })()`);
  await press(page, "Enter", "Enter", 13);
  await sleep(80);
  const C1 = await page.eval(`(function(){
    var ov=document.querySelector('.overlay');if(!ov)return {noOv:true};
    var h2=ov.querySelector('.modal h2');var rows=ov.querySelectorAll('.act-brief .ab-row');
    return {overlay:true,title:h2?(h2.textContent||'').trim():'',rows:rows.length,focusIn:ov.contains(document.activeElement),energy:Math.round(G.energy),cur:G.sched.cur,role:ov.getAttribute('role'),modal:ov.getAttribute('aria-modal')};
  })()`);
  chk(prep.ok && prep.focused && !C1.noOv && C1.overlay && C1.title && prep.name && C1.title.indexOf(prep.name) >= 0 && C1.rows >= 2
      && C1.focusIn && C1.role === "dialog" && C1.modal === "true" && C1.energy === prep.snap.energy && C1.cur === prep.snap.cur,
    "预览问号 Enter 打开行动预览弹层、不触发行动本体且焦点落在弹层内", { prep, C1 });

  /* D. Esc 关闭后焦点回到重绘后的同一预览按钮 */
  await press(page, "Escape", "Escape", 27);
  await sleep(80);
  const D = await page.eval(`(function(){
    var ov=document.querySelector('.overlay');
    var a=document.activeElement;
    return {closed:!ov,focusTag:a?a.tagName:'',focusCls:a?String(a.className||''):'',sameOpener:!!a&&(a.getAttribute('onclick')||'')===window.__q23,focusInApp:!!a&&!!a.closest('#app')};
  })()`);
  chk(D.closed && D.sameOpener && D.focusInApp, "Esc 关闭行动预览后焦点回到同一预览按钮", D);

  /* E. 空格也能打开预览 */
  await press(page, " ", "Space", 32);
  await sleep(80);
  const E = await page.eval(`(function(){var ov=document.querySelector('.overlay');return {open:!!ov,hasBrief:!!(ov&&ov.querySelector('.act-brief .ab-row'))};})()`);
  chk(E.open && E.hasBrief, "预览按钮空格键同样可打开", E);
  await press(page, "Escape", "Escape", 27);
  await sleep(60);

  /* F. 多屏内按钮嵌套的 onclick 元素不再被误标 role=button/tabindex */
  const screens = ["home", "news", "intl", "stock", "live", "globe", "worldarc", "history", "economy", "timeline", "policy", "map", "family"];
  const badAll = []; let nestedTotal = 0;
  for (const s of screens) {
    await page.eval(`(function(){try{closeScreen();G.screen=${JSON.stringify(s)};render();if(${JSON.stringify(s)}==='intl'&&HX.intl&&HX.intl.setView)HX.intl.setView('world');}catch(e){}return true;})()`);
    await sleep(25);
    const r = await page.eval(`(function(){
      var out=[],n=0;
      var host=document.querySelectorAll('#app button,#app a[href],#app [tabindex="0"]');
      for(var i=0;i<host.length;i++){
        var inner=host[i].querySelectorAll('[onclick]');
        for(var j=0;j<inner.length;j++){
          var e=inner[j],tag=e.tagName;
          if(tag==='BUTTON'||tag==='A'||tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')continue;
          n++;
          if(e.getAttribute('role')==='button'||e.getAttribute('tabindex')==='0')out.push(String(e.className||tag));
        }
      }
      return {n:n,bad:out.slice(0,4)};
    })()`);
    nestedTotal += r.n;
    for (const x of r.bad) badAll.push({ screen: s, x });
  }
  chk(badAll.length === 0, "全屏页中嵌套在按钮/链接/可聚焦宿主内的 onclick 元素不再被误标 role=button/tabindex", { nestedTotal, badN: badAll.length, bad: badAll.slice(0, 4) });

  /* G. 390 像素：行动卡与问号兄弟布局不溢出、无重叠 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){closeScreen();render();return true;})()");
  await sleep(60);
  const G = await page.eval(`(function(){
    var wraps=document.querySelectorAll('#app .action-grid > .act-wrap');
    var bad=[],iw=window.innerWidth;
    for(var i=0;i<wraps.length;i++){
      var w=wraps[i].getBoundingClientRect(),a=wraps[i].querySelector('.act').getBoundingClientRect(),q=wraps[i].querySelector('.act-q');
      if(w.right>iw+1||w.left<-1||a.right>w.right+1.5||a.left<w.left-1.5)bad.push({i:i,w:Math.round(w.width),a:Math.round(a.width)});
      if(q){var qr=q.getBoundingClientRect();if(qr.left<a.left||qr.right>a.right+1||qr.top<a.top-1)bad.push({i:i,q:'out'});}
    }
    return {n:wraps.length,bad:bad.slice(0,4),doc:document.documentElement.scrollWidth,iw:iw};
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  chk(G.n >= 8 && G.bad.length === 0 && G.doc <= G.iw, "390 像素下行动卡兄弟布局无溢出且问号在卡内", G);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish23 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
