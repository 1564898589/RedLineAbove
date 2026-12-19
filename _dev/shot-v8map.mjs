// V8 地图画面：地形层放大 / 人口层 / 资源层
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen='map';render();return true;})()");
  await page.waitFor("document.getElementById('mp-map-svg')");
  await page.eval("(function(){mpSetLayer('terrain');mpLocate('云岭');return true;})()");
  await new Promise(r => setTimeout(r, 450));
  await page.eval("(function(){mpZoom(1.35);return true;})()");
  await new Promise(r => setTimeout(r, 450));
  await page.shot("_dev/shots/map-v8-terrain.png");
  await page.eval("(function(){mpResetView();mpSetLayer('pop');return true;})()");
  await new Promise(r => setTimeout(r, 450));
  await page.shot("_dev/shots/map-v8-pop.png");
  console.log("V8SHOT OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
