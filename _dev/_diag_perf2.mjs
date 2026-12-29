// 性能与离线缓存复核：首屏加载壳是否先出现、首访是否不再预载 3.2MB 主菜单曲、
// 首次交互后配乐正常、Service Worker 激活后二次打开是否走缓存秒开
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  const urls = [];
  await page.send("Page.enable");
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => { try { urls.push(p.response.url); } catch (e) { } });
  await page.send("Network.setCacheDisabled", { cacheDisabled: true });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // 1) 节流首屏：本地 3MB/s 模拟国际链路，期间抓加载壳和首次绘制
  await page.send("Network.emulateNetworkConditions", { offline: false, latency: 90, downloadThroughput: 12 * 1024 * 1024 / 8, uploadThroughput: 1024 * 1024 / 8 });
  const t0 = Date.now();
  await page.send("Page.navigate", { url: base });
  await sleep(2000);
  const early = await page.eval(`(function(){
    var q=document.querySelector('#hxBootLoad');var r=q?q.getBoundingClientRect():null;
    var ps=performance.getEntriesByType('paint').map(function(p){return {n:p.name,t:Math.round(p.startTime)};});
    return {loader:!!q, vis:!!r&&r.height>0, paints:ps, rs:document.readyState, start:!!document.querySelector('.start')};
  })()`);
  await page.shot("_dev/_perf_loader_early.png");
  const okStart = await page.waitFor("document.querySelector('.start')", 40000);
  const tStart = Date.now() - t0;
  await sleep(400);
  const first = await page.eval(`(function(){
    var nav=performance.getEntriesByType('navigation')[0]||{};
    var res=performance.getEntriesByType('resource').map(function(r){return {n:r.name.split('/').slice(-2).join('/'),d:r.decodedBodySize||0};});
    var mp3=res.filter(function(r){return /\\.mp3$/.test(r.n);});
    return {dcl:Math.round(nav.domContentLoadedEventEnd||0),load:Math.round(nav.loadEventEnd||0),loaderNow:!!document.getElementById('hxBootLoad'),mp3:mp3,rc:res.length};
  })()`);
  console.log("PERF2 early " + JSON.stringify(early) + " startMs=" + tStart + " okStart=" + okStart);

  // 2) 首次交互前不得请求主菜单曲；点一下后配乐正常进入
  const beforeClick = urls.filter((u) => /\.mp3(\?|$)/.test(u)).length;
  const box = await page.eval(`(function(){var b=document.querySelector('.start');if(!b)return null;var r=b.getBoundingClientRect();return {x:Math.round(r.left+16),y:Math.round(r.top+16)};})()`);
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: box ? box.x : 200, y: box ? box.y : 400, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box ? box.x : 200, y: box ? box.y : 400, button: "left", clickCount: 1 });
  await sleep(1400);
  const afterClick = urls.filter((u) => /\.mp3(\?|$)/.test(u));
  const st = await page.eval("(window.HX&&HX.musicdyn)?HX.musicdyn.status():null");
  console.log("PERF2 musicBefore=" + beforeClick + " after=" + afterClick.length + " status=" + JSON.stringify(st && { id: st.id, playing: st.playing, file: st.file }));

  // 3) Service Worker：注册、接管、二次打开走缓存
  const sw1 = await page.eval(`(async function(){
    try{
      var reg=await navigator.serviceWorker.ready;
      for(var i=0;i<80 && !navigator.serviceWorker.controller;i++)await new Promise(function(r){setTimeout(r,100);});
      var keys=await caches.keys();
      return {reg:!!reg, ctrl:!!navigator.serviceWorker.controller, scope:reg&&reg.scope, keys:keys};
    }catch(e){return {err:String(e)};}
  })()`);
  const t1 = Date.now();
  await page.send("Page.navigate", { url: base });
  await sleep(400);
  const secondEarly = await page.eval(`(function(){return {loader:!!document.getElementById('hxBootLoad'),start:!!document.querySelector('.start'),rs:document.readyState};})()`);
  const ok2 = await page.waitFor("document.querySelector('.start')", 40000);
  const t2 = Date.now() - t1;
  const sw2 = await page.eval(`(async function(){try{var reg=await navigator.serviceWorker.ready;var keys=await caches.keys();return {ctrl:!!navigator.serviceWorker.controller,keys:keys};}catch(e){return {err:String(e)};}})()`);
  console.log("PERF2 sw " + JSON.stringify(sw1) + " | 2nd startMs=" + t2 + " ok=" + ok2 + " early=" + JSON.stringify(secondEarly) + " sw2=" + JSON.stringify(sw2));
  await page.shot("_dev/_perf_loader_second.png");

  await page.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.send("Network.setCacheDisabled", { cacheDisabled: false });
}
