// 体验打磨第三十五批：滚屏记忆、股票/全球详情滚动与吸顶、历史顶栏吸顶、Esc 收屏、全局回顶
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 800));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.histsim && window.HX && HX.globe && HX.stock");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(120);

  /* A. .screen 滚屏记忆 + 历史档案顶栏吸顶 + .screen 回顶 + 弹层时隐藏回顶 */
  const A = await page.eval(`(async function(){try{
    closeScreen(); openScreen('history');
    await new Promise(function(r){setTimeout(r,120);});
    var scr=document.querySelector('.screen'); if(!scr) return {err:'no-screen'};
    var top=scr.querySelector('.hs-wrap>.hs-top');
    var max=scr.scrollHeight-scr.clientHeight;
    scr.scrollTop=Math.min(420,max);
    await new Promise(function(r){setTimeout(r,160);});
    var sr=scr.getBoundingClientRect();
    var tr=top?top.getBoundingClientRect():null;
    var tcs=top?getComputedStyle(top):null;
    var sticky={pos:tcs?tcs.position:'', gap:tr?Math.round(tr.top-sr.top):999,
      bg:tcs?tcs.backgroundColor:'', z:tcs?parseInt(tcs.zIndex,10)||0:0};
    var y0=scr.scrollTop;
    var btn=document.getElementById('toTopBtn');
    var showOn=!!(btn&&btn.classList.contains('show'));
    var ov=document.createElement('div'); ov.className='overlay'; document.body.appendChild(ov);
    try{syncToTop();}catch(e){}
    var hiddenByOverlay=!!(btn&&!btn.classList.contains('show'));
    ov.parentNode.removeChild(ov);
    try{syncToTop();}catch(e){}
    var shownAgain=!!(btn&&btn.classList.contains('show'));
    closeScreen(); await new Promise(function(r){setTimeout(r,70);});
    var afterClose=G.screen;
    openScreen('history'); await new Promise(function(r){setTimeout(r,120);});
    var scr2=document.querySelector('.screen'); var y1=scr2?scr2.scrollTop:0;
    try{btn.click();}catch(e){}
    var t0=Date.now(); while(scr2&&scr2.scrollTop>10&&Date.now()-t0<1800){await new Promise(function(r){setTimeout(r,60);});}
    var y2=scr2?scr2.scrollTop:0;
    var showAfter=!!(btn&&btn.classList.contains('show'));
    closeScreen(); await new Promise(function(r){setTimeout(r,60);});
    return {max:max,y0:y0,sticky:sticky,showOn:showOn,hiddenByOverlay:hiddenByOverlay,shownAgain:shownAgain,
      afterClose:afterClose,y1:y1,y2:y2,showAfter:showAfter};
  }catch(e){return {err:String(e)}}})()`);
  chk(!A.err && A.max >= 400 && A.y0 >= 380 && A.sticky.pos === "sticky" && Math.abs(A.sticky.gap) <= 2
    && A.sticky.bg !== "rgba(0, 0, 0, 0)" && A.sticky.z >= 5 && A.showOn && A.hiddenByOverlay && A.shownAgain
    && !A.afterClose && Math.abs(A.y1 - A.y0) <= 6 && A.y2 <= 10 && !A.showAfter,
    ".screen 滚屏记忆、历史顶栏吸顶、弹层隐藏回顶与点击回顶", A);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 560, deviceScaleFactor: 1, mobile: false });
  await sleep(120);

  /* B. 股票列表/详情：滚动记忆、打开详情回顶、列表恢复、双处顶栏吸顶、Esc 收详情/收屏 */
  await page.eval("(function(){try{window.scrollTo(0,0);openScreen('stock');}catch(e){}return true;})()");
  await sleep(160);
  await page.eval("(function(){try{window.scrollTo(0,440);}catch(e){}return true;})()");
  await sleep(160);
  const B1 = await page.eval(`(function(){try{
    var head=document.querySelector('.stk-wrap .stk-head');
    var hr=head?head.getBoundingClientRect():null;
    var cs=head?getComputedStyle(head):null;
    var btn=document.getElementById('toTopBtn');
    return {y:window.scrollY, pos:cs?cs.position:'', gap:hr?Math.round(hr.top):999,
      bg:cs?cs.backgroundColor:'', show:!!(btn&&btn.classList.contains('show')),
      max:document.documentElement.scrollHeight-window.innerHeight};
  }catch(e){return {err:String(e)}}})()`);
  chk(!B1.err && B1.max >= 420 && B1.y >= 400 && B1.pos === "sticky" && Math.abs(B1.gap) <= 2
    && B1.bg !== "rgba(0, 0, 0, 0)" && B1.show,
    "股票列表滚屏后顶栏吸顶且回顶按钮出现", B1);

  const B2 = await page.eval(`(async function(){try{
    var yList=window.scrollY;
    HX.stock.openDetail('DZ01');
    await new Promise(function(r){setTimeout(r,140);});
    var yOpen=window.scrollY;
    var head=document.querySelector('.stk-wrap .stk-head');
    var isDetail=!!document.querySelector('.stk-dwrap')&&/东澜重工/.test((head&&head.textContent)||'');
    window.scrollTo(0,460); await new Promise(function(r){setTimeout(r,160);});
    var hr=head.getBoundingClientRect(), cs=getComputedStyle(head);
    var gap=Math.round(hr.top), posNow=cs.position, bgNow=cs.backgroundColor, yDetail=window.scrollY;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(function(r){setTimeout(r,140);});
    var S=HX.stock.ensure(G);
    var backList=!S.focus;
    var yBack=window.scrollY;
    var head2=document.querySelector('.stk-wrap .stk-head');
    var listTitle=/东澜证券交易所/.test((head2&&head2.textContent)||'');
    var btn=document.getElementById('toTopBtn');
    try{btn.click();}catch(e){}
    var t0=Date.now(); while(window.scrollY>10&&Date.now()-t0<1800){await new Promise(function(r){setTimeout(r,60);});}
    var yTop=window.scrollY;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(function(r){setTimeout(r,100);});
    var closed=(G.screen===null);
    return {yList:yList,yOpen:yOpen,isDetail:isDetail,gap:gap,pos:posNow,bg:bgNow,yDetail:yDetail,
      backList:backList,yBack:yBack,listTitle:listTitle,yTop:yTop,closed:closed};
  }catch(e){return {err:String(e)}}})()`);
  chk(!B2.err && B2.yOpen <= 1 && B2.isDetail && B2.yDetail >= 40 && B2.pos === "sticky" && Math.abs(B2.gap) <= 2
    && B2.bg !== "rgba(0, 0, 0, 0)" && B2.backList && Math.abs(B2.yBack - B1.y) <= 6
    && B2.listTitle && B2.yTop <= 10 && B2.closed,
    "股票详情打开回顶、返回恢复列表位置、详情顶栏吸顶、Esc 逐层退出", B2);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(100);

  /* C. 全球屏：列表/详情滚动记忆、详情回顶、返回恢复、Esc 收详情/收屏 */
  await page.eval("(function(){try{closeScreen();openScreen('globe');}catch(e){}return true;})()");
  await page.waitFor("document.querySelector('.screen.scr-globe')");
  await page.eval("(function(){try{HX.globe.setTab('firms');}catch(e){}return true;})()");
  await sleep(170);
  const C = await page.eval(`(async function(){try{
    var scr=document.querySelector('.screen.scr-globe');
    var max0=scr.scrollHeight-scr.clientHeight;
    scr.scrollTop=Math.min(430,max0);
    await new Promise(function(r){setTimeout(r,150);});
    var yList=scr.scrollTop;
    var fs=HX.globe.firms(G).filter(function(x){return x.listed&&x.status==='active';});
    var id=fs.length?fs[0].id:null; if(!id)return {err:'no-firm'};
    HX.globe.act('open',id);
    await new Promise(function(r){setTimeout(r,150);});
    var scr1=document.querySelector('.screen.scr-globe');
    var yOpen=scr1.scrollTop;
    var hasDetail=!!scr1.querySelector('.gl-dhead');
    scr1.scrollTop=Math.min(300,scr1.scrollHeight-scr1.clientHeight);
    await new Promise(function(r){setTimeout(r,80);});
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(function(r){setTimeout(r,150);});
    var scr2=document.querySelector('.screen.scr-globe');
    var backTab=HX.globe._ui().tab;
    var yBack=scr2?scr2.scrollTop:0;
    var stillScreen=G.screen==='globe';
    HX.globe.openDetail(id);
    await new Promise(function(r){setTimeout(r,150);});
    var scr3=document.querySelector('.screen.scr-globe');
    var yOpen2=scr3.scrollTop;
    HX.globe.act('back');
    await new Promise(function(r){setTimeout(r,150);});
    var scr4=document.querySelector('.screen.scr-globe');
    var yBack2=scr4?scr4.scrollTop:0;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(function(r){setTimeout(r,100);});
    var closed=(G.screen===null);
    return {max0:max0,yList:yList,yOpen:yOpen,hasDetail:hasDetail,backTab:backTab,
      yBack:yBack,stillScreen:stillScreen,yOpen2:yOpen2,yBack2:yBack2,closed:closed};
  }catch(e){return {err:String(e)}}})()`);
  chk(!C.err && C.max0 >= 400 && C.yList >= 380 && C.yOpen <= 1 && C.hasDetail
    && C.backTab === "firms" && C.stillScreen && Math.abs(C.yBack - C.yList) <= 6
    && C.yOpen2 <= 1 && Math.abs(C.yBack2 - C.yList) <= 6 && C.closed,
    "全球列表/详情滚动记忆、详情回顶与 Esc 逐层退出", C);

  /* D. Esc 关闭普通整屏，保护进行中的会议屏 */
  const D = await page.eval(`(async function(){try{
    openScreen('dossier'); await new Promise(function(r){setTimeout(r,100);});
    var opened=G.screen==='dossier';
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(function(r){setTimeout(r,100);});
    var closedDossier=(G.screen===null);
    G.screen='meeting';
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await new Promise(function(r){setTimeout(r,60);});
    var keptMeeting=(G.screen==='meeting');
    closeScreen(); await new Promise(function(r){setTimeout(r,60);});
    return {opened:opened,closedDossier:closedDossier,keptMeeting:keptMeeting};
  }catch(e){return {err:String(e)}}})()`);
  chk(!D.err && D.opened && D.closedDossier && D.keptMeeting,
    "Esc 关闭普通整屏但保留会议等强制流程", D);

  /* E. 390 窄屏：股票列表吸顶与回顶按钮不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(180);
  await page.eval("(function(){try{window.scrollTo(0,0);openScreen('stock');}catch(e){}return true;})()");
  await sleep(160);
  await page.eval("(function(){try{window.scrollTo(0,380);}catch(e){}return true;})()");
  await sleep(160);
  const E = await page.eval(`(function(){try{
    var head=document.querySelector('.stk-wrap .stk-head');
    var hr=head?head.getBoundingClientRect():null;
    var cs=head?getComputedStyle(head):null;
    var btn=document.getElementById('toTopBtn');
    var br=btn?btn.getBoundingClientRect():null;
    return {y:window.scrollY,pos:cs?cs.position:'',gap:hr?Math.round(hr.top):999,
      show:!!(btn&&btn.classList.contains('show')),bw:br?Math.round(br.width):0,
      rightGap:br?Math.round(window.innerWidth-br.right):-1,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E.err && E.y >= 350 && E.pos === "sticky" && Math.abs(E.gap) <= 2 && E.show
    && E.bw >= 40 && E.bw <= 46 && E.rightGap >= 8 && E.sw <= E.iw + 1,
    "390 窄屏股票顶栏吸顶、回顶按钮尺寸位置正确且无横向溢出", E);
  await page.eval("(function(){try{closeScreen();window.scrollTo(0,0);}catch(e){}return true;})()");
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish35 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
