// 0.58.0 主事件库弹窗文本呈现：全部主事件走书页排版（分段/宋体/行距/缩进），桌面与 390 实渲染复核
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9evbook.mjs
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

  /* 1. 全量主事件：都走 ev-book + v9-prose，多段按换行分段 */
  const cover = await page.eval(`(function(){
    var list=EVENTS||[],total=list.length,withText=0,multi=0,noBook=[],badLines=[],samples=[];
    list.forEach(function(ev){
      var t=String(ev.text||"");
      if(!t.trim())return;
      withText++;
      var lines=t.split("\\n").map(function(x){return x.trim();}).filter(function(x){return x.length;});
      if(lines.length>1)multi++;
      var h=eventHtml({event:ev});
      var isBook=h.indexOf("modal ev-book")>=0, isProse=h.indexOf('class="scene-text v9-prose"')>=0;
      if(!isBook||!isProse){noBook.push(ev.id);return;}
      var m=h.match(/<div class="scene-text v9-prose">([\\s\\S]*?)<\\/div>/);
      var np=m?(m[1].match(/<p>/g)||[]).length:0;
      if(np!==lines.length)badLines.push({id:ev.id,np:np,lines:lines.length});
      if(lines.length>1&&samples.length<6)samples.push({id:ev.id,lines:lines.length,title:ev.title});
    });
    var synth={id:"probe-book",title:"合成多段检测",text:"第一段旁白。\\n第二段旁白。\\n\\n第三段旁白。",choices:[{t:"知道了",fx:{}}]};
    var sh=eventHtml({event:synth});
    var sm=sh.match(/<div class="scene-text v9-prose">([\\s\\S]*?)<\\/div>/);
    var synthOk=sh.indexOf("modal ev-book")>=0 && !!sm && (sm[1].match(/<p>/g)||[]).length===3;
    return {total:total,withText:withText,multi:multi,noBook:noBook.slice(0,8),badLines:badLines.slice(0,8),samples:samples,synthOk:synthOk};
  })()`);
  chk("COVER 主事件库全部 185 条带正文事件都按书页排版（ev-book + v9-prose、一段成段）；换行分段对合成三段事件成立（3 个 <p>）",
    cover.withText >= 150 && cover.noBook.length === 0 && cover.badLines.length === 0 && cover.synthOk,
    { total: cover.total, withText: cover.withText, multi: cover.multi, noBook: cover.noBook, badLines: cover.badLines, synthOk: cover.synthOk });
  chk("SINGLE 现有主事件均为单段，全部照常成书页（不是只有多段才套排版）",
    cover.total === 185 && cover.multi === 0 && cover.withText === 185, { single: cover.total, multi: cover.multi });

  /* 2. 挑一条真实主事件走队列渲染（桌面） */
  const pick = await page.eval(`(function(){
    var list=(EVENTS||[]).filter(function(ev){var t=String(ev.text||"");return t.trim()&&t.indexOf("{")<0&&t.indexOf("[")<0&&ev.choices&&ev.choices.length===3;});
    if(!list.length)return null;
    list.sort(function(a,b){return (b.w||0)-(a.w||0);});
    var ev=JSON.parse(JSON.stringify(list[0]));
    if(G.queue)G.queue.length=0;
    G.screen=null;location.hash='#/game';G.ended=null;
    G.queue.push({event:ev});
    render();
    return {id:ev.id,title:ev.title,lines:1,choices:ev.choices.length,kicker:ev.kicker||"",text:ev.text};
  })()`);
  await page.waitFor("document.querySelector('.modal.ev-book')");
  await sleep(350);
  const desk = await page.eval(`(function(){
    var m=document.querySelector('.modal.ev-book'), ps=m?m.querySelectorAll('.v9-prose p'):[];
    var p0=ps[0], cs=p0?getComputedStyle(p0):null, h2=m?m.querySelector('.card-h h2'):null, hs=h2?getComputedStyle(h2):null;
    var t=ps.length?[].map.call(ps,function(x){return x.textContent;}).join(''):'';
    return {has:!!m,pCount:ps.length,noBrace:t.indexOf('{')<0,same:t.replace(/\\s/g,'')==='${String(pick ? pick.text : "").replace(/\s/g, "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")}',
      font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,ff:cs&&cs.fontFamily,
      h2ff:hs&&hs.fontFamily,h2ls:hs&&hs.letterSpacing,
      choices:m?m.querySelectorAll('.choices > *').length:0,tag:m?m.querySelectorAll('.ev-tag').length:0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsD = parseFloat(desk.font) || 0, lhD = parseFloat(desk.lh) || 0, inD = parseFloat(desk.indent) || 0;
  chk("RENDER 真实主事件弹窗：ev-book 书页类、成段与原文一致、全文无占位、三选项在位",
    !!pick && desk.has && desk.pCount === pick.lines && desk.same && desk.noBrace && desk.choices === pick.choices + 0,
    { pick: pick && { id: pick.id, lines: pick.lines, choices: pick.choices }, pCount: desk.pCount, same: desk.same, choices: desk.choices });
  chk("TYPE 主事件弹窗排版：宋体 15.5px、行距 2、首行缩进 2 字、两端对齐，标题宋体拉开字距",
    fsD >= 15.4 && lhD / fsD >= 1.9 && inD >= fsD * 1.9 && inD <= fsD * 2.1 && desk.align === "justify" &&
    /Songti|SimSun|serif/i.test(desk.ff) && /Songti|SimSun|serif/i.test(desk.h2ff) && parseFloat(desk.h2ls) > 0,
    { font: desk.font, ratio: +(lhD / fsD).toFixed(2), indent: desk.indent, align: desk.align, ff: desk.ff, h2ff: desk.h2ff, h2ls: desk.h2ls });
  chk("OVERFLOW 桌面：弹窗与正文无横向溢出", desk.sw <= desk.iw + 1, { sw: desk.sw, iw: desk.iw });
  await page.shot("_dev/shots/v9evbook-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const mob = await page.eval(`(function(){
    var m=document.querySelector('.modal.ev-book'), ps=m?m.querySelectorAll('.v9-prose p'):[];
    var p0=ps[0], cs=p0?getComputedStyle(p0):null;
    return {has:!!m,pCount:ps.length,font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,
      choices:m?m.querySelectorAll('.choices > *').length:0,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsM = parseFloat(mob.font) || 0, lhM = parseFloat(mob.lh) || 0, inM = parseFloat(mob.indent) || 0;
  chk("MOBILE 390：主事件弹窗仍分段、字号 ≥15px、缩进 2 字、行距 ≥1.8、选项在位、无横向溢出",
    mob.has && pick && mob.pCount === pick.lines && fsM >= 15 && lhM / fsM >= 1.8 && inM >= fsM * 1.9 &&
    mob.align === "justify" && mob.choices === pick.choices + 0 && mob.sw <= mob.iw + 1,
    { pCount: mob.pCount, font: mob.font, ratio: +(lhM / fsM).toFixed(2), indent: mob.indent, choices: mob.choices, sw: mob.sw, iw: mob.iw });
  await sleep(300);
  await page.shot("_dev/shots/v9evbook-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  /* 3. V9 故事卡分支不被改写：v9 事件仍走 v9-ev，不叠 ev-book */
  const v9 = await page.eval(`(function(){
    var ev={id:"probe-v9",v9:true,title:"测试故事卡",text:"第一句。第二句。",choices:[{t:"知道了",fx:{},_v9:{}}],_v9:{pid:"probe",cat:"test",theme:"office"}};
    var h=eventHtml({event:ev});
    return {hasV9:h.indexOf("modal v9-ev")>=0,hasBook:h.indexOf("ev-book")>=0};
  })()`);
  chk("BRANCH V9 故事卡仍走原 v9-ev 分支，不与主事件 ev-book 叠类",
    v9.hasV9 && !v9.hasBook, v9);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}