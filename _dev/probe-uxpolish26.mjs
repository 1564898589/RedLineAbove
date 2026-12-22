// 体验打磨第二十六批：战火家户屏页头统一（返回按钮入 .screen-top 右侧）与空态/记录态渲染
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function goWarhome(page) {
  return page.eval(`(function(){closeScreen();G.screen='warhome';render();return true;})()`);
}
const headCheck = `(function(){
  var st=document.querySelector('#app .screen-top');
  if(!st)return {noTop:true};
  var btns=[].slice.call(document.querySelectorAll('#app button')).filter(function(b){return (b.getAttribute('onclick')||'').indexOf('closeScreen')>=0;});
  var inTop=0,outTop=0,icon=0,rect=null;
  btns.forEach(function(b){var r=b.getBoundingClientRect();
    if(st.contains(b)){inTop++;if(b.classList.contains('icon-btn'))icon++;rect=rect?({l:Math.min(rect.l,r.left),t:Math.min(rect.t,r.top),r:Math.max(rect.r,r.right),b:Math.max(rect.b,r.bottom)}):{l:r.left,t:r.top,r:r.right,b:r.bottom};}
    else outTop++;});
  var sr=st.getBoundingClientRect();
  var title=st.querySelector('.st-t'),tr=title?title.getBoundingClientRect():null;
  return {inTop:inTop,outTop:outTop,icon:icon,
    btn:rect?{l:Math.round(rect.l),r:Math.round(rect.r),t:Math.round(rect.t),b:Math.round(rect.b)}:null,
    top:{l:Math.round(sr.left),r:Math.round(sr.right),t:Math.round(sr.top),b:Math.round(sr.bottom)},
    title:title?(title.textContent||'').trim():'',
    titleLines:title?(function(){var rg=document.createRange();rg.selectNodeContents(title);var rc=rg.getClientRects(),tops={},n=0;for(var i=0;i<rc.length;i++){var k=Math.round(rc[i].top);if(!tops[k]){tops[k]=1;n++;}}return n;})():0,
    docW:document.documentElement.scrollWidth,iw:window.innerWidth};
})()`;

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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(80);

  /* A. 空态：返回按钮在 .screen-top 内右侧（icon-btn），页头外无游离返回按钮 */
  await goWarhome(page);
  await sleep(60);
  const A = await page.eval(headCheck);
  chk(!A.noTop && A.inTop === 1 && A.outTop === 0 && A.icon === 1 && A.btn && A.btn.r <= A.top.r + 1 && A.btn.r >= A.top.r - 30
      && A.btn.t >= A.top.t - 1 && A.btn.b <= A.top.b + 1 && A.btn.l > A.top.l + (A.top.r - A.top.l) / 2
      && A.title === "战火下的家户" && A.titleLines === 1 && A.docW <= A.iw + 1,
    "空态页头返回按钮入 .screen-top 右侧且无游离返回按钮", A);

  /* B. 空态引导文案仍存在 */
  const B = await page.eval(`(function(){var t=document.getElementById('app').textContent||'';return {hasEmpty:/眼下没有战事落到人家头上/.test(t),rows:document.querySelectorAll('#app .wh-row').length};})()`);
  chk(B.hasEmpty && B.rows === 0, "空态仍显示引导文案且无记录行", B);

  /* C. 有记录态：注入 2001/2002 两条+三条记录，按年倒序分组、标签与省份呈现 */
  await page.eval(`(function(){
    G.warHome=G.warHome||{v:1,seq:0,log:[],lastY:0};
    G.warHome.log=[{y:2001,kind:'levy',prov:'临海省',text:'县里按丁抽夫，二十几个青壮被征去修路。'},
      {y:2002,kind:'loss',prov:'临海省',text:'前线传来消息，邻村的二柱没能回来。'},
      {y:2002,kind:'kin',prov:'',text:'他娘托人捎了封信到县里。'}];
    closeScreen();G.screen='warhome';render();return true;
  })()`);
  await sleep(60);
  const C = await page.eval(`(function(){
    var yrs=document.querySelectorAll('#app .wh-yh'),tags=document.querySelectorAll('#app .wh-tag'),rows=document.querySelectorAll('#app .wh-row');
    var yt=[].slice.call(yrs).map(function(e){return (e.textContent||'').trim();});
    var tt=[].slice.call(tags).map(function(e){return (e.textContent||'').trim();});
    var txt=document.getElementById('app').textContent||'';
    return {yrs:yt,rowN:rows.length,tags:tt,
      hasLevy:/县里按丁抽夫/.test(txt),hasProv:/临海省/.test(txt),hasKin:/捎了封信/.test(txt),
      order:[].slice.call(rows).map(function(r){var g=r.querySelector('.wh-tag');return g?(g.textContent||'').trim():'';})};
  })()`);
  chk(C.yrs.length === 2 && C.yrs[0].indexOf("2002") === 0 && C.yrs[1].indexOf("2001") === 0 && C.rowN === 3
      && C.tags.indexOf("征调") >= 0 && C.tags.indexOf("伤亡") >= 0 && C.tags.indexOf("家书") >= 0
      && C.hasLevy && C.hasProv && C.hasKin,
    "有记录态按年倒序分组，征调/伤亡/家书标签与正文、省份齐全", C);

  /* D. 有记录态页头仍统一，且无横向溢出 */
  const D = await page.eval(headCheck);
  chk(!D.noTop && D.inTop === 1 && D.outTop === 0 && D.icon === 1 && D.btn && D.btn.r <= D.top.r + 1 && D.btn.r >= D.top.r - 30
      && D.btn.t >= D.top.t - 1 && D.btn.b <= D.top.b + 1 && D.title === "战火下的家户" && D.docW <= D.iw + 1,
    "有记录态页头返回按钮仍位于 .screen-top 右侧且无溢出", D);

  /* E. 390 像素：页头统一、标题单行、记录行不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await goWarhome(page);
  await sleep(80);
  const E = await page.eval(`(function(){
    var st=document.querySelector('#app .screen-top');
    var b=[].slice.call(document.querySelectorAll('#app button')).filter(function(x){return (x.getAttribute('onclick')||'').indexOf('closeScreen')>=0;});
    var inTop=st?b.filter(function(x){return st.contains(x);}).length:0,outTop=b.length-inTop;
    var rows=document.querySelectorAll('#app .wh-row'),over=0,iw=window.innerWidth;
    for(var i=0;i<rows.length;i++){var r=rows[i].getBoundingClientRect();if(r.right>iw+1||r.left<-1)over++;}
    var br=b[0]?b[0].getBoundingClientRect():null,sr=st?st.getBoundingClientRect():null;
    return {inTop:inTop,outTop:outTop,rows:rows.length,over:over,docW:document.documentElement.scrollWidth,iw:iw,
      btnIn:!!(br&&sr&&br.right<=sr.right+1&&br.left>=sr.left-1&&br.top>=sr.top-1&&br.bottom<=sr.bottom+1)};
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  chk(E.inTop === 1 && E.outTop === 0 && E.rows === 3 && E.over === 0 && E.btnIn && E.docW <= E.iw + 1 && E.iw === 390,
    "390 像素战火家户页头返回按钮在 .screen-top 内、记录行与文档均不溢出", E);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish26 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
