// 谈话记录里的个人口风（0.92.4）：正式口径照旧，散会时谈话人补一句本人口吻的话
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-talkvoice.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(250);

  /* 1) 接口与自检：口风池并入全库后仍零重复 */
  const api = await page.eval(`(function(){
    var V=HX.voice;
    return {talk:typeof V.talkAside, raw:typeof V._talkPool, self:V.selfTest()};
  })()`);
  chk("API talkAside / _talkPool 在位，口风池并入后全库仍零重复",
    api.talk === "function" && api.raw === "function" && api.self.dupInPool === 0 && api.self.lines >= 450,
    { self: api.self });

  /* 2) 池子：六语域 × 三类谈话 × 各 2 句 = 36，句句不同，家人一档不上表 */
  const pool = await page.eval(`(function(){
    var V=HX.voice,regs=["grassroots","county","bureau","leader","business","oldfriend"],kinds=["pre","warn","remind"];
    var all=[],miss=[],seen={},dup=0;
    regs.forEach(function(r){kinds.forEach(function(k){
      var arr=V._talkPool(r,k);
      if(arr.length<2)miss.push(r+":"+k);
      arr.forEach(function(s){if(seen[s])dup++;seen[s]=1;all.push(s);});
    });});
    return {total:all.length,uniq:Object.keys(seen).length,dup:dup,miss:miss,
      family:V._talkPool("family","pre").length};
  })()`);
  chk("POOL 六语域×三谈话×各 2 句共 36、零重复，家人不走这套",
    pool.total === 36 && pool.uniq === 36 && pool.dup === 0 && pool.miss.length === 0 && pool.family === 0, pool);

  /* 3) 取句：真人按本人语域取；同一份谈话同一句，换个编号可以换句 */
  const pick = await page.eval(`(function(){
    var V=HX.voice,npcs=G.world.npcs.filter(function(n){return n&&n.alive!==false;}).slice(0,80);
    var n=0,mismatch=[],same=0,vary=0;
    npcs.forEach(function(x){
      var reg=V.profile(x).reg; if(reg==="family")return;
      var own=V._talkPool(reg,"pre");
      var a=V.talkAside(x,"pre","tagA"), b=V.talkAside(x,"pre","tagA"), c=V.talkAside(x,"pre","tagB");
      n++;
      if(own.indexOf(a)<0)mismatch.push({id:x.id,reg:reg});
      if(a===b)same++;
      if(a!==c)vary++;
    });
    var others=["visit","dine","gift"];
    return {n:n,mismatch:mismatch.slice(0,5),same:same,vary:vary,
      notKind:others.every(function(k){return V.talkAside(G.world.npcs[0],k,"x")==="";})};
  })()`);
  chk("PICK 真人按本人语域取句、同标签逐字相同、换标签可换句，非谈话类别不给句",
    pick.n >= 40 && pick.mismatch.length === 0 && pick.same === pick.n && pick.vary > pick.n * 0.5 && pick.notKind === true, pick);

  /* 4) 接线：谈话记录里谈话人（直属领导）的补句来自他本人的语域池 */
  const wire = await page.eval(`(function(){
    var b0=(G.npc&&G.npc.boss)?G.npc.boss:null;
    var bn=(b0&&b0.wid&&typeof findNpc==="function")?findNpc(b0.wid):null;
    if(!bn)return {err:"no boss npc"};
    var reg=HX.voice.profile(bn).reg;
    var out={reg:reg,ok:true,detail:[]};
    ["pre","warn","remind"].forEach(function(k){
      var doc=HX.talkdoc.docFor({kind:k});
      var own=HX.voice._talkPool(reg==="family"||!HX.voice._talkPool(reg,k).length?"leader":reg,k);
      var hit=own.indexOf(doc.aside)>=0;
      if(!hit)out.ok=false;
      out.detail.push({kind:k,aside:doc.aside.slice(0,8),hit:hit});
    });
    return out;
  })()`);
  chk("WIRE 三种谈话记录的补句都落在谈话人本人语域池里",
    !wire.err && wire.ok === true, wire);

  /* 5) 确定性：同一输入两遍逐字一致，文书里没有函数可存档 */
  const det = await page.eval(`(function(){
    var a=JSON.stringify(HX.talkdoc.docFor({kind:"warn"})), b=JSON.stringify(HX.talkdoc.docFor({kind:"warn"}));
    var d=JSON.parse(a);
    return {same:a===b,hasAside:!!d.aside,plain:a.indexOf("function")<0};
  })()`);
  chk("DET 同一输入重放逐字一致（含补句），纯 JSON 可存档",
    det.same === true && det.hasAside === true && det.plain === true, det);

  /* 6) 落档与存读档：归档后补句原样回来 */
  const arc = await page.eval(`(function(){
    var doc=HX.talkdoc.archive({kind:"remind"});
    var back=JSON.parse(JSON.stringify(G.talkDocs));
    var last=back[back.length-1]||{};
    return {n:G.talkDocs.length,aside:!!(doc&&doc.aside),kept:last.aside===doc.aside,id:doc&&doc.id};
  })()`);
  chk("ARCHIVE 归档后的谈话记录带补句，存读档往返一字不差", arc.aside === true && arc.kept === true && arc.n >= 1, arc);

  /* 7) 实渲染：弹窗里补句在签字之前，桌面与 390 都不横向溢出 */
  await page.eval("(function(){HX.talkdoc.open('__last');return true;})()");
  await page.waitFor("document.querySelector('.tkd-modal')");
  await sleep(300);
  const ui = await page.eval(`(function(){
    var a=document.querySelector('.tkd-aside');
    var signs=document.querySelector('.tkd-signs');
    var txt=a?a.textContent:"";
    return {has:!!a,txt:txt.slice(0,30),beforeSigns:!!(a&&signs&&(a.compareDocumentPosition(signs)&Node.DOCUMENT_POSITION_FOLLOWING)),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 谈话记录补句在签字栏之前、带「没让记进去」，桌面无横向溢出",
    ui.has && ui.beforeSigns && ui.txt.indexOf("没让记进去") >= 0 && ui.sw <= ui.iw + 1, ui);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const m = await page.eval(`(function(){return {has:!!document.querySelector('.tkd-aside'),sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
  chk("UI390 窄屏补句仍在且不横向溢出", m.has && m.sw <= m.iw + 1, m);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  chk("no runtime errors", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("TALKVOICE FAILED " + bad) : "TALKVOICE ALL OK");
  return true;
}