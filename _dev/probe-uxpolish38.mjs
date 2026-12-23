// 体验打磨第三十八批：现场直播选择事件自动定位详情（避开吸顶栏），桌面/390 与 Esc 回归
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 900));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.live");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 700, deviceScaleFactor: 1, mobile: false });
  await sleep(120);
  await page.eval(`(function(){try{
    function seqR(){var a=[0.11,0.73,0.31,0.58,0.22,0.47],i=0;return function(){return a[(i++)%a.length];};}
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0; L.sel=null;
    for(var k=0;k<3;k++){var o=HX.live._gen.disaster(G,seqR(),G.year);o.kind='disaster';o.year=G.year;o.month=G.month;HX.live.start(G,o);}
    closeScreen(); openScreen('live'); return true;
  }catch(e){return String(e);}})()`);
  await page.waitFor("G.screen==='live' && document.getElementById('lv-detail')");
  await sleep(140);

  const A = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var scr0=document.querySelector('.screen'), det0=document.getElementById('lv-detail');
    var head0=scr0?scr0.querySelector('.screen-top'):null;
    var hh0=head0?Math.round(head0.getBoundingClientRect().height):0;
    var d0=det0?Math.round(det0.getBoundingClientRect().top-scr0.getBoundingClientRect().top):999;
    var L=HX.live.ensure(G), evs=L.ev.slice().sort(function(a,b){return String(b.id).localeCompare(String(a.id));});
    var target=evs[2]||evs[0];
    HX.live.select(target.id); await wait(180);
    var scr=document.querySelector('.screen'), det=document.getElementById('lv-detail');
    var head=scr?scr.querySelector('.screen-top'):null;
    var hh=head?Math.round(head.getBoundingClientRect().height):0;
    var gap=det?Math.round(det.getBoundingClientRect().top-scr.getBoundingClientRect().top):999;
    var on=document.querySelector('.lv-card.on');
    return {hh0:hh0,hh:hh,d0:d0,gap:gap,scrollTop:scr?Math.round(scr.scrollTop):0,
      max:scr?Math.round(scr.scrollHeight-scr.clientHeight):0,sel:L.sel,targetId:target.id,
      targetTitle:target.title,onText:on?on.textContent.slice(0,180):'',onExists:!!on,
      detText:det?det.textContent.slice(0,180):'',detId:det?det.id:'',
      relief:!!document.querySelector('.lv-relief'),ropts:document.querySelectorAll('.lv-ropt').length};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,220)};}})()`);
  chk(!A.err && A.detId === "lv-detail" && A.d0 > 300 && A.hh > 40 && A.scrollTop > 0 && A.max >= A.scrollTop
    && A.gap >= A.hh + 4 && A.gap <= A.hh + 18 && A.sel === A.targetId && A.onExists
    && A.onText.indexOf(A.targetTitle) >= 0 && A.detText.indexOf(A.targetTitle) >= 0
    && A.relief && A.ropts === 3,
    "390 窄屏点选直播事件后详情滚到吸顶栏下方可见，选中卡与详情一致", A);

  const B = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var L=HX.live.ensure(G), evs=L.ev.slice().sort(function(a,b){return String(b.id).localeCompare(String(a.id));});
    var target=evs[1]||evs[0];
    var scr0=document.querySelector('.screen'); if(scr0)scr0.scrollTop=0;
    await wait(80);
    HX.live.select(target.id); await wait(180);
    var scr=document.querySelector('.screen'), det=document.getElementById('lv-detail');
    var head=scr?scr.querySelector('.screen-top'):null;
    var hh=head?Math.round(head.getBoundingClientRect().height):0;
    var gap=det?Math.round(det.getBoundingClientRect().top-scr.getBoundingClientRect().top):999;
    var on=document.querySelector('.lv-card.on');
    return {gap:gap,hh:hh,scrollTop:scr?Math.round(scr.scrollTop):0,sel:L.sel,targetId:target.id,
      targetTitle:target.title,onText:on?on.textContent.slice(0,160):''};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,220)};}})()`);
  const C = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    closeScreen(); openScreen('intl'); await wait(160);
    var scr0=document.querySelector('.screen'); if(scr0)scr0.scrollTop=0;
    var cid=HX.intl.COUNTRIES[0].id;
    HX.intl.select(cid); await wait(180);
    var scr=document.querySelector('.screen'), el=document.getElementById('itl-detail');
    var head=scr?scr.querySelector('.screen-top'):null;
    var hh=head?Math.round(head.getBoundingClientRect().height):0;
    var gap=el?Math.round(el.getBoundingClientRect().top-scr.getBoundingClientRect().top):999;
    var st=scr?Math.round(scr.scrollTop):0, sel=HX.intl.ensure(G).sel;
    HX.intl.select(cid); await wait(160);
    var scr2=document.querySelector('.screen');
    return {cid:cid,sel:sel,hh:hh,gap:gap,st:st,
      closed:!document.getElementById('itl-detail'),closeSt:scr2?Math.round(scr2.scrollTop):-1};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,220)};}})()`);
  chk(!C.err && C.sel === C.cid && C.st > 0 && C.gap >= C.hh + 4 && C.gap <= C.hh + 18
    && C.closed && C.closeSt <= 16,
    "390 窄屏国际世界点选国家后详情避开吸顶栏，再次点选恢复列表滚动", C);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 700, deviceScaleFactor: 1, mobile: false });
  await sleep(100);
  const D = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    closeScreen(); openScreen('live'); await wait(160);
    var L=HX.live.ensure(G), evs=L.ev.slice().sort(function(a,b){return String(b.id).localeCompare(String(a.id));});
    var target=evs[2]||evs[0];
    var scr0=document.querySelector('.screen'); if(scr0)scr0.scrollTop=0;
    HX.live.select(target.id); await wait(180);
    var scr=document.querySelector('.screen'), det=document.getElementById('lv-detail');
    var head=scr?scr.querySelector('.screen-top'):null;
    var hh=head?Math.round(head.getBoundingClientRect().height):0;
    var gap=det?Math.round(det.getBoundingClientRect().top-scr.getBoundingClientRect().top):999;
    var on=document.querySelector('.lv-card.on');
    var sel=L.sel, title=target.title;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(140);
    return {gap:gap,hh:hh,scrollTop:scr?Math.round(scr.scrollTop):0,sel:sel,targetId:target.id,
      onText:on?on.textContent.slice(0,160):'',title:title,closed:G.screen===null};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,220)};}})()`);
  chk(!B.err && B.scrollTop > 0 && B.gap >= B.hh + 4 && B.gap <= B.hh + 18 && B.sel === B.targetId && B.onText.indexOf(B.targetTitle) >= 0,
    "窄屏再次点选另一事件仍准确定位到新详情", B);
  chk(!D.err && D.scrollTop >= 0 && D.gap >= D.hh + 4 && D.gap <= D.hh + 18 && D.sel === D.targetId
    && D.onText.indexOf(D.title) >= 0 && D.closed,
    "桌面宽屏点选直播事件详情定位正确，Esc 仍可整屏返回", D);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish38 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
