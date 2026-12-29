// 主菜单曲延后加载的状态核对
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  const urls = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => { try { urls.push(p.response.url); } catch (e) { } });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(base);
  await sleep(1200);
  const s0 = await page.eval("(function(){var st=HX.musicdyn.status();var w=HX.musicdyn._want();return {st:{id:st.id,file:st.file,playing:st.playing,reason:st.reason},w:w,mp3:performance.getEntriesByType('resource').filter(function(r){return /\\.mp3/.test(r.name);}).map(function(r){return r.name;}),hash:location.hash};})()");
  console.log("P3 before " + JSON.stringify(s0));
  const box = await page.eval("(function(){var b=document.querySelector('.start');var r=b.getBoundingClientRect();return {x:Math.round(r.left+20),y:Math.round(r.top+20)};})()");
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await sleep(1500);
  const s1 = await page.eval("(function(){var st=HX.musicdyn.status();return {id:st.id,file:st.file,playing:st.playing,reason:st.reason,mp3:performance.getEntriesByType('resource').filter(function(r){return /\\.mp3/.test(r.name);}).map(function(r){return r.name.split('/').pop();})};})()");
  const mp3u = urls.filter((u) => /\.mp3/.test(u)).map((u) => u.split("/").pop());
  console.log("P3 after " + JSON.stringify(s1) + " netMp3=" + JSON.stringify(mp3u));
  await page.send("Emulation.clearDeviceMetricsOverride");
}
