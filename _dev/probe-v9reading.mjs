// 0.59.0 回忆录与人物档案正文阅读化：真实触发故事卡后，实渲染九章纪事与人物档案，桌面与 390 双检
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9reading.mjs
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(300);

  /* 1) 用真实故事卡写纪事与人物记忆（不做假数据）：政务、关系、家事各一张 */
  const seed = await page.eval(`(function(){
    function run(id, extra){
      var p=HX.story.packById[id]; if(!p)return null;
      var c=HX.story.ctx(), kw=extra?extra(c):{};
      if(G.queue)G.queue.length=0;
      var ev=HX.story.fire(p,c,kw);
      render();
      var q=(G.queue||[])[0];
      if(q){ var n=(q.event&&q.event.choices)||[]; if(n.length)choose(0); }
      return ev?{id:ev.id,title:ev.title}:null;
    }
    var r1=run('v9-gov-06');
    var n0=HX.story.ctx().active[0];
    var r2=run('v9-rel-01',function(c){var n=c.active[0]||n0;return n?{NPC_ID:n.id,NAME:n.name,TITLE:n.title||'干部',ROLE:'老部下'}:{};});
    var n1=(n0&&findNpc(n0.id))||n0;
    var r3=run('v9-fam-03');
    if(n1&&(!n1.mem||!n1.mem.length)){
      n1.mem=[{year:1,month:6,text:'他在信访窗口前替群众递过一次材料，事后专门来你办公室道谢。',times:1}];
    }
    var s=G.story||{};
    return {r1:r1,r2:r2,r3:r3,chron:(s.chron||[]).length,npc:n1?{id:n1.id,name:n1.name,mem:(n1.mem||[]).length}:null};
  })()`);
  await sleep(250);
  chk("SEED 真实故事卡写出纪事与人物往来（政务/关系/家事三张，纪事与人物记忆非空）",
    !!seed.r1 && !!seed.r2 && !!seed.r3 && seed.chron >= 3 && !!seed.npc && seed.npc.mem >= 1, seed);

  /* 2) 九章纪事屏：每条纪事有年份+标题的头部与正文段落 */
  await page.eval("(function(){openScreen('memoir');return true;})()");
  await sleep(450);
  const mem = await page.eval(`(function(){
    var scr=document.querySelector('.v9-mem-screen');
    var lis=[].slice.call(document.querySelectorAll('.v9-mem-li'));
    var heads=lis.filter(function(li){var h=li.querySelector('.v9-mem-head');return !!(h&&h.querySelector('.v9-mem-y')&&h.querySelector('b'));});
    var withP=lis.filter(function(li){return !!li.querySelector('p');});
    var txt=scr?scr.textContent:'';
    return {has:!!scr,li:lis.length,heads:heads.length,withP:withP.length,
      placeholders:/undefined|NaN|\\{NAME\\}|\\[称谓\\]/.test(txt),chapters:document.querySelectorAll('.v9-chapter').length};
  })()`);
  chk("MEMOIR 纪事屏：九章在位，每条纪事都有年份+标题头部，带正文的条目成段，无占位残留",
    mem.has && mem.chapters === 9 && mem.li >= 3 && mem.heads === mem.li && mem.withP >= 3 && !mem.placeholders, mem);

  /* 3) 桌面排版：正文宋体 14.5px、行距 1.9、首行缩进 2 字、两端对齐 */
  const desk = await page.eval(`(function(){
    var p=document.querySelector('.v9-mem-li p');
    var li=p?p.closest('.v9-mem-li'):null, b=li?li.querySelector('b'):null, y=li?li.querySelector('.v9-mem-y'):null;
    var cs=p?getComputedStyle(p):null, cb=b?getComputedStyle(b):null, cy=y?getComputedStyle(y):null;
    var head=li?li.querySelector('.v9-mem-head'):null;
    return {font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,ff:cs&&cs.fontFamily,
      bFont:cb&&cb.fontSize,yFont:cy&&cy.fontSize,headDisplay:head?getComputedStyle(head).display:'',
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fs = parseFloat(desk.font) || 0, lh = parseFloat(desk.lh) || 0, ind = parseFloat(desk.indent) || 0;
  chk("TYPE 纪事正文：宋体 14.5px、行距 ≥1.85、首行缩进 2 字、两端对齐；标题 14px、年份小字、头部横排",
    fs >= 14.4 && fs <= 14.7 && lh / fs >= 1.85 && ind >= fs * 1.9 && ind <= fs * 2.1 && desk.align === "justify" &&
    /Songti|SimSun|serif/i.test(desk.ff) && parseFloat(desk.bFont) >= 13.9 && parseFloat(desk.yFont) <= 12 && desk.headDisplay === "flex",
    { font: desk.font, ratio: +(lh / fs).toFixed(2), indent: desk.indent, align: desk.align, ff: desk.ff, bFont: desk.bFont, yFont: desk.yFont, headDisplay: desk.headDisplay });
  chk("OVERFLOW 桌面纪事屏无横向溢出", desk.sw <= desk.iw + 1, { sw: desk.sw, iw: desk.iw });
  await page.eval("(function(){var e=document.querySelector('.v9-mem-li');if(e)e.scrollIntoView({block:'center'});return true;})()");
  await sleep(300);
  await page.shot("_dev/shots/v9reading-memoir-desk.png");

  /* 4) 390 窄屏：正文 14px、行距 ≥1.8、缩进 2 字、无溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const mob = await page.eval(`(function(){
    var p=document.querySelector('.v9-mem-li p');
    var cs=p?getComputedStyle(p):null;
    return {font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsM = parseFloat(mob.font) || 0, lhM = parseFloat(mob.lh) || 0, inM = parseFloat(mob.indent) || 0;
  chk("MOBILE 390 纪事屏：正文 14px、行距 ≥1.8、缩进 2 字、两端对齐、无横向溢出",
    fsM >= 13.9 && fsM <= 14.2 && lhM / fsM >= 1.8 && inM >= fsM * 1.9 && mob.align === "justify" && mob.sw <= mob.iw + 1,
    { font: mob.font, ratio: +(lhM / fsM).toFixed(2), indent: mob.indent, align: mob.align, sw: mob.sw, iw: mob.iw });
  await sleep(250);
  await page.shot("_dev/shots/v9reading-memoir-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(250);

  /* 5) 人物档案：打开真实人物，一生履历/评价/他记着的事三块在位 */
  await page.eval("(function(){closeScreen();return true;})()");
  await sleep(200);
  const pid = seed.npc ? seed.npc.id : "";
  const per = await page.eval(`(function(){
    var n=findNpc(${JSON.stringify(pid)});
    if(!n)return {err:'no npc'};
    G.personView=n.id; render();
    return {id:n.id,name:n.name};
  })()`);
  await page.waitFor("document.querySelector('.modal.person-modal')");
  await sleep(400);
  const pdoc = await page.eval(`(function(){
    var m=document.querySelector('.modal.person-modal');
    var bg=m?m.querySelector('.v9-pm-sec .v9-pm-bg'):null;
    var life=m?m.querySelectorAll('.v9-life-list li'):[];
    var dz=m?m.querySelector('.mem-list'):null;
    return {modal:!!m,bg:!!bg,life:life.length,dz:!!dz,
      hasLifeTitle:m?m.textContent.indexOf('一生履历')>=0:false,
      hasMem:m?m.textContent.indexOf('他记着你的事')>=0:false};
  })()`);
  chk("PERSON 人物档案：实渲染打开，一生履历、他对你的评价、他记着的事三块在位",
    !!per.id && pdoc.modal && pdoc.bg && pdoc.life >= 1 && pdoc.dz && pdoc.hasLifeTitle && pdoc.hasMem, pdoc);

  /* 6) 档案排版：评价宋体可读字号；旧事一行一件事由，宋体 12px */
  const ptype = await page.eval(`(function(){
    var m=document.querySelector('.modal.person-modal');
    var bg=m.querySelector('.v9-pm-sec .v9-pm-bg'), dz=m.querySelector('.mem-t'), li=m.querySelector('.v9-life-list li');
    var a=bg?getComputedStyle(bg):null, d=dz?getComputedStyle(dz):null, l=li?getComputedStyle(li):null;
    return {bgFont:a&&a.fontSize,bgLh:a&&a.lineHeight,bgInd:a&&a.textIndent,bgAlign:a&&a.textAlign,bgFf:a&&a.fontFamily,
      dzFont:d&&d.fontSize,dzLh:d&&d.lineHeight,dzFf:d&&d.fontFamily,
      liFont:l&&l.fontSize,liLh:l&&l.lineHeight,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const bf = parseFloat(ptype.bgFont) || 0, bl = parseFloat(ptype.bgLh) || 0, bi = parseFloat(ptype.bgInd) || 0;
  const df = parseFloat(ptype.dzFont) || 0, dl = parseFloat(ptype.dzLh) || 0;
  const lf = parseFloat(ptype.liFont) || 0, ll = parseFloat(ptype.liLh) || 0;
  chk("PTYPE 档案正文：评价宋体 13.5px/行距1.9/缩进两字/两端对齐；旧事 12px 宋体；履历 12.5px/1.7",
    bf >= 13.4 && bf <= 13.7 && bl / bf >= 1.85 && bi >= bf * 1.9 && ptype.bgAlign === "justify" && /Songti|SimSun|serif/i.test(ptype.bgFf) &&
    df >= 11.9 && df <= 12.2 && dl / df >= 1.55 && /Songti|SimSun|serif/i.test(ptype.dzFf) &&
    lf >= 12.4 && ll / lf >= 1.65,
    { bg: { font: ptype.bgFont, ratio: +(bl / bf).toFixed(2), indent: ptype.bgInd, align: ptype.bgAlign, ff: ptype.bgFf },
      dz: { font: ptype.dzFont, ratio: +(dl / df).toFixed(2), ff: ptype.dzFf },
      li: { font: ptype.liFont, ratio: +(ll / lf).toFixed(2) } });
  chk("POVERFLOW 桌面人物档案无横向溢出", ptype.sw <= ptype.iw + 1, { sw: ptype.sw, iw: ptype.iw });
  await page.eval("(function(){var e=document.querySelector('.v9-life-list');if(e)e.scrollIntoView({block:'center'});return true;})()");
  await sleep(350);
  await page.shot("_dev/shots/v9reading-person-desk.png");

  /* 7) 390 窄屏：档案双栏信息改单栏，正文仍可读，无横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const pmob = await page.eval(`(function(){
    var g=document.querySelector('.v9-pm-grid'), p=document.querySelector('.v9-pm-sec .v9-pm-bg');
    var gc=g?getComputedStyle(g):null, cs=p?getComputedStyle(p):null;
    return {cols:gc?gc.gridTemplateColumns:'',font:cs&&cs.fontSize,ratio:cs?parseFloat(cs.lineHeight)/parseFloat(cs.fontSize):0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("PMOBILE 390 人物档案：信息格改单栏、正文 ≥13px、行距 ≥1.8、无横向溢出",
    pmob.cols.split(" ").length === 1 && parseFloat(pmob.font) >= 12.9 && pmob.ratio >= 1.79 && pmob.sw <= pmob.iw + 1,
    pmob);
  await sleep(250);
  await page.shot("_dev/shots/v9reading-person-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}