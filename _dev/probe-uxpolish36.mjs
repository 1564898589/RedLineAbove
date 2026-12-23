// 体验打磨第三十六批：列国详情/派系/区划与世界档案详情的 Esc 逐层返回与列表滚动恢复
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
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 560, deviceScaleFactor: 1, mobile: false });
  await sleep(120);

  /* A. 列国：列表滚动被记住、详情回顶、Esc 收派系→收详情→列表位置恢复→收屏 */
  await page.eval("(function(){try{closeScreen();window.scrollTo(0,0);openScreen('intl');}catch(e){}return true;})()");
  await page.waitFor("G.screen==='intl' && document.querySelector('.screen')");
  await page.eval("(function(){try{HX.intl.ensure(G);HX.intl.setView('list');}catch(e){}return true;})()");
  await sleep(180);
  const A = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var scr=document.querySelector('.screen'); if(!scr) return {err:'no-screen'};
    var max=scr.scrollHeight-scr.clientHeight;
    scr.scrollTop=Math.min(460,max);
    await wait(140);
    var y0=scr.scrollTop;
    var I=HX.intl.ensure(G), M=HX.intlModel, cs=HX.intl.COUNTRIES, co=null;
    for(var i=0;i<cs.length;i++){var hm=M.factions(I,cs[i].id);if(hm&&hm.list&&hm.list.length){co=cs[i];break;}}
    if(!co) return {err:'no-faction-country'};
    HX.intl.select(co.id);
    var t0=Date.now(), yOpen=999, gap=999, hh=0;
    while(Date.now()-t0<1500){
      var sc=document.querySelector('.screen'), det=document.getElementById('itl-detail');
      var head=sc?sc.querySelector('.screen-top'):null;
      hh=head?Math.round(head.getBoundingClientRect().height):0;
      yOpen=sc?sc.scrollTop:999;
      gap=(sc&&det)?Math.round(det.getBoundingClientRect().top-sc.getBoundingClientRect().top):999;
      if(gap>=hh+4&&gap<=hh+18)break;
      await wait(50);
    }
    var hasDetail=!!document.getElementById('itl-detail');
    HX.intl.setDetailTab('fac'); await wait(100);
    HX.intl.selectFaction(0); await wait(120);
    var facShown=!!(I.ui.fac&&I.ui.fac.idx===0&&document.getElementById('itl-fac-heading'));
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(140);
    var afterFac=!I.ui.fac && I.sel===co.id && !!document.getElementById('itl-detail');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(140);
    var afterSel=!I.sel && !!document.querySelector('.itl-wrap');
    var scr2=document.querySelector('.screen');
    var yBack=scr2?scr2.scrollTop:0;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(120);
    var closed=(G.screen===null);
    return {max:max,y0:y0,yOpen:yOpen,gap:gap,hh:hh,hasDetail:hasDetail,facShown:facShown,afterFac:afterFac,
      afterSel:afterSel,yBack:yBack,closed:closed};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,200)};}})()`);
  chk(!A.err && A.max >= 400 && A.y0 >= 350 && A.gap >= A.hh + 4 && A.gap <= A.hh + 18 && A.hasDetail && A.facShown
    && A.afterFac && A.afterSel && Math.abs(A.yBack - A.y0) <= 6 && A.closed,
    "列国列表滚动记忆、详情回顶、Esc 逐层收派系/详情/整屏并恢复列表位置", A);

  /* B. 列国区划：Esc 逐层退回上级区划，再收详情与整屏 */
  await page.eval("(function(){try{openScreen('intl');}catch(e){}return true;})()");
  await page.waitFor("G.screen==='intl' && document.querySelector('.screen')");
  await page.eval("(function(){try{HX.intl.setView('list');}catch(e){}return true;})()");
  await sleep(140);
  const B = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var I=HX.intl.ensure(G), M=HX.intlModel, cs=HX.intl.COUNTRIES, co=null;
    for(var i=0;i<cs.length;i++){if(M.administration(I,cs[i].id,'1.1.1')){co=cs[i];break;}}
    if(!co) return {err:'no-admin-country'};
    HX.intl.select(co.id); await wait(220);
    HX.intl.setDetailTab('admin'); await wait(100);
    HX.intl.selectAdmin('1.1.1'); await wait(100);
    var p0=I.ui.admin&&I.ui.admin.path;
    var esc=function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));};
    esc(); await wait(120); var p1=I.ui.admin&&I.ui.admin.path;
    esc(); await wait(120); var p2=I.ui.admin&&I.ui.admin.path;
    esc(); await wait(120); var p3=I.ui.admin&&I.ui.admin.path;
    var stillSel=I.sel===co.id;
    esc(); await wait(120); var selGone=!I.sel;
    esc(); await wait(120); var closed=(G.screen===null);
    return {id:co.id,p0:p0,p1:p1,p2:p2,p3:p3,stillSel:stillSel,selGone:selGone,closed:closed};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,200)};}})()`);
  chk(!B.err && B.p0 === "1.1.1" && B.p1 === "1.1" && B.p2 === "1" && B.p3 === ""
    && B.stillSel && B.selGone && B.closed,
    "列国区划 Esc 逐层退回 1.1.1→1.1→1→根，再收详情与整屏", B);

  /* C. 世界档案：列表滚动被记住、人物详情回顶、Esc 收详情恢复列表→再收屏 */
  await page.eval("(function(){try{closeScreen();openScreen('worldarc');}catch(e){}return true;})()");
  await page.waitFor("G.screen==='worldarc' && document.querySelector('.screen')");
  await page.eval("(function(){try{HX.worldArc.setTab('people');}catch(e){}return true;})()");
  await sleep(160);
  const C = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var scr=document.querySelector('.screen'); if(!scr) return {err:'no-screen'};
    var max=scr.scrollHeight-scr.clientHeight;
    scr.scrollTop=Math.min(420,max);
    await wait(150);
    var y0=scr.scrollTop;
    var list=HX.worldArc.list();
    if(!list||!list.length) return {err:'no-people'};
    var rec=list[Math.min(2,list.length-1)];
    HX.worldArc.view(rec.id,'people');
    await wait(140);
    var scr1=document.querySelector('.screen');
    var yOpen=scr1?scr1.scrollTop:999;
    var viewed=HX.worldArc._ui.view===rec.id;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(140);
    var scr2=document.querySelector('.screen');
    var ui=HX.worldArc._ui;
    var backList=ui.view===null&&ui.tab==='people';
    var yBack=scr2?scr2.scrollTop:0;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(120);
    var closed=(G.screen===null);
    return {max:max,y0:y0,yOpen:yOpen,viewed:viewed,backList:backList,yBack:yBack,closed:closed};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,200)};}})()`);
  chk(!C.err && C.max >= 400 && C.y0 >= 320 && C.yOpen <= 1 && C.viewed && C.backList
    && Math.abs(C.yBack - C.y0) <= 6 && C.closed,
    "世界档案列表滚动记忆、详情回顶、Esc 收详情恢复列表并收屏", C);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish36 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
