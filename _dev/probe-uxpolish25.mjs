// 体验打磨第二十五批：政策情景推演目标差值带符号、物件陈列墙桌面不放大失真
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

  /* A. 开局页公告折叠头：桌面默认收起且 aria-expanded=false（回归） */
  const A = await page.eval(`(function(){var h=document.querySelector('.pn-head');return {r:h?h.getAttribute('role'):'',e:h?h.getAttribute('aria-expanded'):'',open:document.querySelector('.pn')?document.querySelector('.pn').classList.contains('pn-open'):null};})()`);
  chk(A.r === "button" && A.e === "false" && A.open === false, "开局公告头默认收起且语义保留", A);

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(80);

  /* B. 政策情景推演：目标差值正数带 + 号、数值与区间/目标同时呈现 */
  await page.eval("(function(){closeScreen();G.screen='forecast';render();return true;})()");
  await sleep(80);
  const B = await page.eval(`(function(){
    var notes=document.querySelectorAll('#app .fc-note');
    var goals=[],bad=[],unsigned=0,plus=0;
    for(var i=0;i<notes.length;i++){
      var t=(notes[i].textContent||'');
      if(t.indexOf('目标：')<0)continue;
      var re=/任初\\s*([\\d.]+)\\s*→\\s*目标\\s*([\\d.]+)（([+-]?[\\d.]+)）/g,m;
      while((m=re.exec(t))){
        var delta=parseFloat(m[3]);
        goals.push({s:m[0],d:delta,signed:/[+-]/.test(m[3])});
        if(delta>0){if(/[+]/.test(m[3]))plus++;else unsigned++;}
      }
    }
    var tpl=document.querySelectorAll('#app .fc-card').length;
    return {cards:tpl,goals:goals.slice(0,4),goalN:goals.length,plus:plus,unsigned:unsigned,
      hasScen:document.querySelectorAll('#app .fc-scen').length,
      hasRiskText:/主要风险：/.test(document.getElementById('app').textContent||''),
      docW:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk(B.cards >= 5 && B.goalN >= 1 && B.plus >= 1 && B.unsigned === 0 && B.hasScen >= 5 && B.hasRiskText && B.docW <= B.iw + 1,
    "政策情景推演目标行正差值带 + 号，卡片情景与风险文本齐全且桌面无溢出", B);

  /* C. 390 像素下推演页：四格两列、三情景单列、无横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){closeScreen();G.screen='forecast';render();return true;})()");
  await sleep(80);
  const C = await page.eval(`(function(){
    var g=document.querySelector('#app .fc-grid'),s=document.querySelector('#app .fc-scen');
    var gcols=g?getComputedStyle(g).gridTemplateColumns.split(' ').length:0;
    var scols=s?getComputedStyle(s).gridTemplateColumns.split(' ').length:0;
    var cards=document.querySelectorAll('#app .fc-card'),over=0,iw=window.innerWidth;
    for(var i=0;i<cards.length;i++){var r=cards[i].getBoundingClientRect();if(r.right>iw+1||r.left<-1)over++;}
    return {gcols:gcols,scols:scols,over:over,docW:document.documentElement.scrollWidth,iw:iw,goals:document.querySelectorAll('#app .fc-note').length};
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  chk(C.gcols === 2 && C.scols === 1 && C.over === 0 && C.docW <= C.iw + 1 && C.goals >= 5,
    "390 像素推演页两列四格与单列情景不溢出", C);

  /* D. 物件屏陈列墙：桌面上限 480px，不随整页拉伸放大文字与格子 */
  await page.eval("(function(){closeScreen();G.screen='items';render();return true;})()");
  await sleep(80);
  const D = await page.eval(`(function(){
    var wrap=document.querySelector('#app .iy-roomwrap'),svg=document.querySelector('#app .iy-room');
    if(!wrap||!svg)return {noRoom:true};
    var wr=wrap.getBoundingClientRect(),sr=svg.getBoundingClientRect();
    var tx=svg.querySelector('text'),tr=tx?tx.getBoundingClientRect():null;
    return {wrapW:Math.round(wr.width),svgW:Math.round(sr.width),svgH:Math.round(sr.height),textH:tr?Math.round(tr.height):0,
      left:Math.round(wr.left),right:Math.round(wr.right),iw:window.innerWidth,docW:document.documentElement.scrollWidth};
  })()`);
  chk(!D.noRoom && D.wrapW <= 481 && D.svgW <= 481 && D.textH > 8 && D.textH <= 24 && D.right <= D.iw + 1 && D.docW <= D.iw + 1,
    "物件屏陈列墙桌面上限 480px，标题文字不再随整页放大", D);

  /* E. 390 像素陈列墙：占满可用宽度且不溢出、文字尺寸正常 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){closeScreen();G.screen='items';render();return true;})()");
  await sleep(80);
  const E = await page.eval(`(function(){
    var wrap=document.querySelector('#app .iy-roomwrap'),svg=document.querySelector('#app .iy-room');
    if(!wrap||!svg)return {noRoom:true};
    var wr=wrap.getBoundingClientRect(),tx=svg.querySelector('text'),tr=tx?tx.getBoundingClientRect():null;
    return {wrapW:Math.round(wr.width),left:Math.round(wr.left),right:Math.round(wr.right),textH:tr?Math.round(tr.height):0,
      iw:window.innerWidth,docW:document.documentElement.scrollWidth};
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  chk(!E.noRoom && E.wrapW >= 280 && E.wrapW <= 391 && E.left >= -1 && E.right <= E.iw + 1 && E.textH > 8 && E.textH <= 22 && E.docW <= E.iw + 1,
    "390 像素陈列墙适配可用宽度、不溢出且标题文字正常", E);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish25 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
