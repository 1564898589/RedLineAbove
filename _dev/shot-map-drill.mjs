// 地图下钻巡检：全国→省→市→县→镇 逐层截图
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  const PROV = await page.eval("playerRegionKey()");
  const CITY = await page.eval("WORLD.city");
  const COUNTY = await page.eval("WORLD.county");
  const TOWN = await page.eval("WORLD.town");
  await page.eval(`(function(){window.confirm=function(){return true;};G.queue=[];G.screen='map';render();var s=mapSelGet();if(s.d>0)mapGo(0);return true;})()`);
  await sleep(360);
  await page.shot("_dev/shots/map-national.png");
  await page.eval(`(function(){mapPick(${JSON.stringify(PROV)});return true;})()`);
  await sleep(360);
  await page.shot("_dev/shots/map-prov.png");
  await page.eval(`(function(){mapEnterCity(${JSON.stringify(CITY)});return true;})()`);
  await sleep(360);
  await page.shot("_dev/shots/map-city.png");
  await page.eval(`(function(){mapEnterCounty(${JSON.stringify(COUNTY)});return true;})()`);
  await sleep(360);
  await page.shot("_dev/shots/map-county.png");
  await page.eval(`(function(){mapEnterTown(${JSON.stringify(TOWN)});return true;})()`);
  await sleep(360);
  await page.shot("_dev/shots/map-town.png");
  const info = await page.eval(`(function(){
    var svg=document.getElementById('gd-map-svg');
    return {d:svg?svg.getAttribute('data-d'):'',cells:svg?svg.querySelectorAll('.gd-cell').length:0,
      lbls:svg?svg.querySelectorAll('.gd-lblg').length:0,
      aria:(document.querySelector('.map-svg')||{}).getAttribute?document.querySelector('.map-svg').getAttribute('aria-label'):''};
  })()`);
  console.log("MAP SHOTS OK", JSON.stringify(info), "errors:" + page.errors.length);
  return true;
}
