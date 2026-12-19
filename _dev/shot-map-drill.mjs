// 地图下钻巡检：省→市→县→镇 逐层截图
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen='map';render();var s=mapSelGet();mapPick('jianglan');return true;})()");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/map-prov.png");
  await page.eval("(function(){mapEnterCity(WORLD.city);return true;})()");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/map-city.png");
  await page.eval("(function(){mapEnterCounty(WORLD.county);return true;})()");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/map-county.png");
  await page.eval("(function(){mapEnterTown('云栖镇');return true;})()");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/map-town.png");
  console.log("MAP SHOTS OK errors:" + page.errors.length);
  return true;
}
