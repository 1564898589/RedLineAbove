// 拜访与谈话两屏实渲染（桌面 + 390）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  const fs = await import("node:fs");
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  await page.eval("(function(){G.energy=90;openScreen('visit');return true;})()");
  await page.waitFor("document.querySelector('.vs-row')");
  const a = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,rows:document.querySelectorAll('.vs-row').length};})()`);
  await page.send("Page.captureScreenshot", {}).then((r) => fs.writeFileSync("_dev/shot-visit-desktop.png", Buffer.from(r.data, "base64")));

  await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    G.screen='visit';HX.talk.start(G,n.id,{via:'visit'});
    HX.talk.say('life','soft');HX.talk.opt('work');
    return true;
  })()`);
  await page.waitFor("document.querySelector('.tl-log')");
  const b = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,bubbles:document.querySelectorAll('.tl-b').length,pick:!!document.querySelector('.tl-pick')};})()`);
  await page.send("Page.captureScreenshot", {}).then((r) => fs.writeFileSync("_dev/shot-talk-desktop.png", Buffer.from(r.data, "base64")));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("render()");
  await page.waitFor("document.querySelector('.tl-log')");
  const c = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
  await page.send("Page.captureScreenshot", {}).then((r) => fs.writeFileSync("_dev/shot-talk-mobile.png", Buffer.from(r.data, "base64")));

  await page.eval("(function(){HX.talk.end();G.screen=null;openScreen('visit');return true;})()");
  await page.waitFor("document.querySelector('.vs-row')");
  const d = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
  await page.eval("new Promise(function(r){setTimeout(r,450)})");
  await page.send("Page.captureScreenshot", {}).then((r) => fs.writeFileSync("_dev/shot-visit-mobile.png", Buffer.from(r.data, "base64")));

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  console.log(JSON.stringify({ visitD: a, talkD: b, talkM: c, visitM: d, errors: errs.slice(0, 3) }));
}