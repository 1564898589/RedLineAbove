// Service Worker 离线可开：激活后断网重开仍能进主界面
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.send("Network.enable");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')", 15000);
  const sw = await page.eval(`(async function(){
    var reg=await navigator.serviceWorker.ready;
    for(var i=0;i<100 && !navigator.serviceWorker.controller;i++)await new Promise(function(r){setTimeout(r,100);});
    var c=await caches.open("hx-sw-"+(typeof GAME_BUILD!=="undefined"?GAME_BUILD:"1"));
    var k=await c.keys();
    return {ctrl:!!navigator.serviceWorker.controller, n:k.length};
  })()`);
  await page.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  const t0 = Date.now();
  await page.send("Page.navigate", { url: base });
  const ok = await page.waitFor("document.querySelector('.start')", 20000);
  const ms = Date.now() - t0;
  const info = await page.eval("(function(){return {title:document.querySelector('.start-hero h1, .start h1')?document.querySelector('.start h1').textContent:'',boot:!!document.getElementById('hxBootLoad'),sw:!!navigator.serviceWorker.controller};})()");
  console.log("SWOFFLINE sw=" + JSON.stringify(sw) + " ok=" + ok + " ms=" + ms + " info=" + JSON.stringify(info));
  await page.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
}
