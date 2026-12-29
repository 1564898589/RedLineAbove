// 导航与滚动往返：桌面左栏/手机全部功能面板、世界档案返回不丢位置、浏览器返回键关屏
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 700)); }
  };
  async function boot(w, h, mobile) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
    await page.waitFor("document.querySelector('.start')");
    await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515101,'P06');G.queue=[];return true;})()");
    await page.waitFor("window.G && G.local && typeof openScreen==='function'");
    await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(e){e.remove();});document.body.classList.remove('modal-lock');render();return true;})()");
    await sleep(220);
  }

  // ---------- 桌面 1280：左栏滚到世界档案 -> 打开 -> 返回，左栏不回顶 ----------
  await boot(1280, 900, false);
  const D1 = await page.eval(`(async function(){
    var nb=document.querySelector('.navbar'),btn=[].filter.call(nb.querySelectorAll('.nb'),function(b){return /世界档案/.test(b.textContent);})[0];
    nb.scrollTop=nb.scrollHeight; await new Promise(r=>setTimeout(r,90));
    var before=nb.scrollTop, br0=btn.getBoundingClientRect().top;
    btn.click(); await new Promise(r=>setTimeout(r,320));
    var opened=G.screen;
    var back=document.querySelector('.screen-top .icon-btn'); if(back)back.click(); else closeScreen();
    await new Promise(r=>setTimeout(r,320));
    var nb2=document.querySelector('.navbar'),btn2=[].filter.call(nb2.querySelectorAll('.nb'),function(b){return /世界档案/.test(b.textContent);})[0];
    var br=btn2.getBoundingClientRect();
    return {before:before,after:nb2.scrollTop,br0:Math.round(br0),top:Math.round(br.top),bottom:Math.round(br.bottom),opened:opened,screen:G.screen,iw:innerWidth,ih:innerHeight};
  })()`);
  ok("D1 桌面左栏滚到世界档案后往返，左栏停在原位且入口仍在视口内",
    D1.before > 100 && D1.opened === "worldarc" && D1.screen === null && Math.abs(D1.after - D1.before) <= 6 && D1.top >= 0 && D1.bottom <= D1.ih, D1);

  const D2 = await page.eval(`(async function(){
    openScreen('worldarc'); await new Promise(r=>setTimeout(r,300));
    var sc=document.querySelector('.screen'); sc.scrollTop=640; await new Promise(r=>setTimeout(r,80));
    var before=sc.scrollTop;
    var b1=sc.querySelector('.wa-row .wa-btn'); b1.click(); await new Promise(r=>setTimeout(r,300));
    var back=[].filter.call(document.querySelectorAll('.screen .wa-tab'),function(b){return /返回/.test(b.textContent);})[0];
    if(back)back.click(); await new Promise(r=>setTimeout(r,300));
    var after1=document.querySelector('.screen').scrollTop;
    var sc2=document.querySelector('.screen'); sc2.scrollTop=480; await new Promise(r=>setTimeout(r,80));
    var before2=sc2.scrollTop;
    var ghost=sc2.querySelector('.wa-row .wa-btn.ghost'); var hasGhost=!!ghost;
    if(ghost){ghost.click(); await new Promise(r=>setTimeout(r,300)); closePerson(); await new Promise(r=>setTimeout(r,300));}
    var after2=document.querySelector('.screen')?document.querySelector('.screen').scrollTop:-1;
    return {before:before,after1:after1,before2:before2,hasGhost:hasGhost,after2:after2};
  })()`);
  ok("D2 世界档案 列表(640)->档案->返回 仍在640；列表(480)->人物卡->关闭 仍在480",
    D2.before >= 600 && Math.abs(D2.after1 - D2.before) <= 6 && (!D2.hasGhost || Math.abs(D2.after2 - D2.before2) <= 6), D2);

  // ---------- 返回键 / 侧滑返回：关屏、关人物卡 ----------
  const D3 = await page.eval(`(async function(){
    closeScreen(); await new Promise(r=>setTimeout(r,180));
    openScreen('worldarc'); await new Promise(r=>setTimeout(r,260));
    var st1=history.state&&history.state.hxScreen;
    history.back(); await new Promise(r=>setTimeout(r,320));
    var a={st1:st1,screen:G.screen,home:!!document.querySelector('.main.has-nav')};
    var found=null; [].slice.call(document.querySelectorAll('.wa-row .wa-btn.ghost')).forEach(function(x){if(!found)found=x;});
    openScreen('worldarc'); await new Promise(r=>setTimeout(r,280));
    var sc=document.querySelector('.screen'); sc.scrollTop=360; await new Promise(r=>setTimeout(r,80));
    var g=sc.querySelector('.wa-row .wa-btn.ghost'); if(g)g.click(); await new Promise(r=>setTimeout(r,320));
    var pv=G.personView;
    history.back(); await new Promise(r=>setTimeout(r,360));
    var b={pvBefore:pv,person:G.personView,screen:G.screen,wa:!!document.querySelector('.wa-wrap')};
    if(G.screen)closeScreen(); await new Promise(r=>setTimeout(r,200));
    return {a:a,b:b,histState:history.state&&history.state.hxScreen||null,person2:G.personView||null};
  })()`);
  ok("D3 浏览器返回键可关屏；人物卡打开时返回键回到世界档案；关闭后历史里不留开屏状态",
    D3.a.st1 === "worldarc" && D3.a.screen === null && D3.a.home && !!D3.b.pvBefore && D3.b.person === null && D3.b.screen === "worldarc" && D3.b.wa && D3.histState === null && D3.person2 === null, D3);

  // ---------- 手机 390：全部功能面板 + 悬浮导航钮 ----------
  await boot(390, 844, true);
  const M1 = await page.eval(`(async function(){
    var nb=document.querySelector('.navbar'),tg=nb.querySelector('.nav-toggle');
    var tr=tg.getBoundingClientRect();
    var visGroups=[].filter.call(nb.querySelectorAll('.nav-grp'),function(g){return g.getBoundingClientRect().width>0;}).length;
    var fab=document.getElementById('mobNavBtn'); var fr=fab?fab.getBoundingClientRect():null;
    var fabTop=!!fab&&fab.classList.contains('show');
    window.scrollTo(0,760); await new Promise(r=>setTimeout(r,180));
    var fr2=fab.getBoundingClientRect(); var fabOff=fab.classList.contains('show');
    return {tgVis:tr.width>0&&tr.height>0,tgTxt:tg.innerText.trim(),visGroups:visGroups,fabTop:fabTop,fabOff:fabOff,fab:fr2?{w:Math.round(fr2.width),h:Math.round(fr2.height),l:Math.round(fr2.left),b:Math.round(fr2.bottom)}:null,sw:document.documentElement.scrollWidth,iw:innerWidth};
  })()`);
  ok("M1 390 首页导航收为一枚「全部功能」按钮，滚过它后悬浮导航钮才出现，无横向溢出",
    M1.tgVis && /全部功能/.test(M1.tgTxt) && M1.visGroups === 0 && !M1.fabTop && M1.fabOff && M1.fab && M1.fab.w >= 40 && M1.fab.l <= 20 && M1.sw <= M1.iw, M1);

  const M2 = await page.eval(`(async function(){
    document.getElementById('mobNavBtn').click(); await new Promise(r=>setTimeout(r,260));
    var ov=document.getElementById('hxNavSheet'); if(!ov)return {err:'no sheet'};
    var its=ov.querySelectorAll('.hx-navsheet-it'),gts=ov.querySelectorAll('.hx-navsheet-gt');
    var p=ov.querySelector('.hx-navsheet-panel').getBoundingClientRect();
    var smallFit=[].every.call(its,function(b){var r=b.getBoundingClientRect();return r.right<=innerWidth+1&&r.left>=-1;});
    return {n:its.length,groups:gts.length,lock:document.body.classList.contains('modal-lock'),pw:Math.round(p.width),smallFit:smallFit,sw:document.documentElement.scrollWidth,iw:innerWidth};
  })()`);
  ok("M2 面板列出 5 组全部入口、锁背景、不溢出 390",
    M2.n >= 30 && M2.groups === 5 && M2.lock && M2.pw <= 390 && M2.smallFit && M2.sw <= M2.iw, M2);

  const M3 = await page.eval(`(async function(){
    var ov=document.getElementById('hxNavSheet');
    var wa=[].filter.call(ov.querySelectorAll('.hx-navsheet-it'),function(b){return /世界档案/.test(b.textContent);})[0];
    wa.click(); await new Promise(r=>setTimeout(r,380));
    var r={sheetGone:!document.getElementById('hxNavSheet'),screen:G.screen,title:(document.querySelector('.screen-top .st-t')||{}).textContent||'',fabHidden:!document.getElementById('mobNavBtn').classList.contains('show')};
    history.back(); await new Promise(r=>setTimeout(r,380));
    r.backScreen=G.screen; r.home=!!document.querySelector('.main.has-nav'); var tgb=document.querySelector('.nav-toggle'); r.fabBack=(document.getElementById('mobNavBtn').classList.contains('show'))||(!!tgb&&tgb.getBoundingClientRect().height>0);
    return r;
  })()`);
  ok("M3 面板点世界档案直接进屏；手机返回键退出世界档案回到首页且悬浮钮恢复",
    M3.sheetGone && M3.screen === "worldarc" && /世界档案/.test(M3.title) && M3.fabHidden && M3.backScreen === null && M3.home && M3.fabBack, M3);

  const M4 = await page.eval(`(async function(){
    window.scrollTo(0,720); await new Promise(r=>setTimeout(r,90));
    var y1=window.scrollY;
    document.getElementById('mobNavBtn').click(); await new Promise(r=>setTimeout(r,220));
    document.getElementById('hxNavSheet').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(r=>setTimeout(r,220));
    return {y1:y1,sheetGone:!document.getElementById('hxNavSheet')};
  })()`);
  ok("M4 面板可 Esc 关闭", M4.sheetGone && M4.y1 >= 700, M4);

  const errs = page.errors.filter(e => !/favicon|Failed to load resource/.test(String(e)));
  ok("ERR 无运行时报错", errs.length === 0, errs.slice(0, 3));
  await page.send("Emulation.clearDeviceMetricsOverride");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
