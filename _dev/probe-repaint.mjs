// 0.92.20 同屏重绘不再闪：德州扑克点一次按钮，整屏不重新淡入；滚动位置保住；
// 换屏时进场动画照常放一遍。共 4 项。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-repaint.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];G.rank=4;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && window.HX && HX.poker");
  await sleep(300);

  const open = await page.eval(`(function(){
    HX.poker._manual(true);
    var o=HX.poker.open(3,1000);
    HX.stock&&HX.stock.ensure(G);
    return {ok:!!(o&&o.ok)};
  })()`);
  chk("REP 上桌", open.ok, open);
  await page.waitFor("document.querySelector('.pk-stage') && document.querySelector('#app .screen')");
  await sleep(420);   /* 等第一遍进场动画放完 */

  const anim1 = await page.eval(`(function(){
    var sc=document.querySelector('#app .screen');
    sc.scrollTop=120;
    return {name:getComputedStyle(sc).animationName,top:sc.scrollTop,cls:document.getElementById('app').className};
  })()`);
  chk("REP 进场那一屏有动画类、能滚", anim1.name === "fade", anim1);

  const after = await page.eval(`(function(){
    var st=HX.poker.state();
    var r=st.turn===0?HX.poker.act(st.toCall>0?'call':'check'):HX.poker._step();
    var sc=document.querySelector('#app .screen');
    return {ok:!!(r&&r.ok),name:getComputedStyle(sc).animationName,top:sc.scrollTop,
      rr:document.getElementById('app').classList.contains('rerender'),
      stage:!!document.querySelector('.pk-stage')};
  })()`);
  chk("REP 点过一手：整屏不再淡入（animation:none）", after.name === "none" && after.rr && after.stage, after);
  chk("REP 重绘之后滚动位置保住（不回顶）", after.top > 0 && after.top >= anim1.top - 40, {before: anim1.top, after: after.top});

  const back = await page.eval(`(function(){
    HX.poker.close();
    var sc=document.querySelector('#app .screen')||document.querySelector('.layout');
    return {rr:document.getElementById('app').classList.contains('rerender'),
      hasScreen:!!document.querySelector('#app .screen')};
  })()`);
  chk("REP 离桌回主界面：算换屏，收起重绘标记", !back.rr && !back.hasScreen, back);

  const errs = await page.eval("window.__errs||[]");
  chk("REP 无脚本异常", !errs.length, errs);
  console.log("SUMMARY " + (bad ? (bad + " failed") : "4/4 OK"));
  return bad;
}