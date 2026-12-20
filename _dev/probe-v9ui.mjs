// 0.51.0 事件正文排版：V9 长事件按自然段成段（首行缩进两字、两端对齐、行距 2），桌面与 390 窄屏实渲染复核
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9ui.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");

  const fired = await page.eval(`(function(){
    var S=HX.story; if(G.queue)G.queue.length=0;
    G.screen=null;location.hash='#/game';G.year=4;G.month=6;
    var p=S.packById['v9-letter-citizen'];
    var ev=S.fire(p,S.ctx(),p.bind(S.ctx()));
    render();
    var lines=String(ev.text).split('\\n').filter(function(x){return x.trim().length>0;});
    return {id:ev.id,lines:lines.length,len:ev.text.length,text:ev.text};
  })()`);
  await page.waitFor("document.querySelector('.v9-ev')");
  await sleep(350);

  const desk = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev'), ps=m?m.querySelectorAll('.v9-prose p'):[];
    var p0=ps[0], cs=p0?getComputedStyle(p0):null, h2=m?m.querySelector('.card-h h2'):null, hs=h2?getComputedStyle(h2):null;
    var txt=m?m.querySelector('.v9-prose'):null, t=txt?txt.textContent:'';
    return {has:!!m,pCount:ps.length,noBrace:t.indexOf('{')<0,hasName:t.indexOf('周明礼')>=0,hasPlace:t.indexOf('柳溪村')>=0,
      sameText:txt?t.replace(/\\s/g,'')==='${fired.text.replace(/\n/g, "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'.replace(/\\s/g,''):false,
      font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,ff:cs&&cs.fontFamily,
      h2ff:hs&&hs.fontFamily,h2ls:hs&&hs.letterSpacing,
      choices:m?m.querySelectorAll('.choices > *').length:0,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsD = parseFloat(desk.font) || 0, lhD = parseFloat(desk.lh) || 0, inD = parseFloat(desk.indent) || 0;
  chk("PROSE 多段事件按自然段成段：来信 4 段渲染成 4 个 <p>，全文与事件原文一致、真名与村名在位、无占位符",
    desk.has && desk.pCount === fired.lines && desk.sameText && desk.hasName && desk.hasPlace && desk.noBrace,
    { firedLines: fired.lines, pCount: desk.pCount, same: desk.sameText, name: desk.hasName, place: desk.hasPlace });
  chk("TYPE 桌面正文排版：宋体 15.5px、行距 ≥1.8 倍、首行缩进 2 字、两端对齐",
    fsD >= 15 && lhD / fsD >= 1.8 && inD >= fsD * 1.9 && inD <= fsD * 2.1 && desk.align === "justify" && /Songti|SimSun|serif/i.test(desk.ff),
    { font: desk.font, lineHeight: desk.lh, ratio: +(lhD / fsD).toFixed(2), indent: desk.indent, align: desk.align, ff: desk.ff });
  chk("TITLE 标题排版：宋体、字距拉开，三选项在位",
    /Songti|SimSun|serif/i.test(desk.h2ff) && parseFloat(desk.h2ls) > 0 && desk.choices === 3,
    { ff: desk.h2ff, ls: desk.h2ls, choices: desk.choices });
  chk("OVERFLOW 桌面：弹窗与正文无横向溢出", desk.sw <= desk.iw + 1, { sw: desk.sw, iw: desk.iw });
  await page.shot("_dev/shots/v9ui-letter-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const mob = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev'), ps=m?m.querySelectorAll('.v9-prose p'):[];
    var p0=ps[0], cs=p0?getComputedStyle(p0):null;
    var txt=m?m.querySelector('.v9-prose'):null, t=txt?txt.textContent:'';
    return {has:!!m,pCount:ps.length,noBrace:t.indexOf('{')<0,hasName:t.indexOf('周明礼')>=0,
      font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,
      choices:m?m.querySelectorAll('.choices > *').length:0,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsM = parseFloat(mob.font) || 0, lhM = parseFloat(mob.lh) || 0, inM = parseFloat(mob.indent) || 0;
  chk("MOBILE 390 窄屏：4 段成段、字号 ≥15px、缩进 2 字、三选项在位、无横向溢出",
    mob.has && mob.pCount === fired.lines && mob.noBrace && mob.hasName && fsM >= 15 && lhM / fsM >= 1.8 && inM >= fsM * 1.9 && mob.align === "justify" && mob.choices === 3 && mob.sw <= mob.iw + 1,
    { pCount: mob.pCount, font: mob.font, ratio: +(lhM / fsM).toFixed(2), indent: mob.indent, choices: mob.choices, sw: mob.sw, iw: mob.iw });
  await sleep(300);
  await page.shot("_dev/shots/v9ui-letter-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  const err = await page.eval(`(function(){
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    return {errs:(typeof pageErrors!=='undefined'&&pageErrors)?pageErrors.length:0};
  })()`);
  chk("ERRORS 渲染与选择流程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3), inner: err });
  console.log("SUMMARY: " + (6 - bad) + "/6 passed");
}