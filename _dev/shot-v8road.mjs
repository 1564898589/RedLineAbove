// 0.18.56 画面：普通公路网图层（省/市/县/村 四层下钻）＋ 公路开关（隐藏态）＋ 窄屏
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.energy=80;render();return true;})()");
  const CITY = await page.eval("WORLD.city");
  const COUNTY = await page.eval("WORLD.county");
  const TOWN = await page.eval("WORLD.town");

  async function openMap(sel) {
    await page.eval(`(function(){
      if(typeof closeScreen==='function')closeScreen();
      G.screen='map';G.mapSel=${JSON.stringify(sel)};render();
      var el=document.querySelector('.map-wrap');if(el)el.scrollIntoView({block:'center'});
      return true;
    })()`);
    await page.waitFor("document.getElementById('gd-map-svg')");
    await sleep(460);
  }
  async function info(tag) {
    const r = await page.eval(`(function(){
      var svg=document.getElementById('gd-map-svg');
      return {tag:'${tag}',d:svg?svg.getAttribute('data-d'):'',cells:svg?svg.querySelectorAll('.gd-cell').length:0,
        hw:svg?svg.querySelectorAll('.gd-hw').length:0,tagN:svg?svg.querySelectorAll('.gd-hwtag').length:0,
        hwOn:svg?svg.getAttribute('data-hw'):'',bar:!!document.querySelector('.gd-bar'),
        ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth};
    })()`);
    console.log("SHOT", JSON.stringify(r));
  }

  // 1) 省层：高速/国道/省道 + 路号牌 + 线路
  await openMap({ k: "jianglan", d: 1, city: null, county: null, town: null, village: null });
  await info("d1");
  await page.shot("_dev/shots/v8road-d1.png");

  // 2) 市层：国道/省道成网
  await openMap({ k: "jianglan", d: 2, city: CITY, county: null, town: null, village: null });
  await info("d2");
  await page.shot("_dev/shots/v8road-d2.png");

  // 3) 县层：县道/乡道
  await openMap({ k: "jianglan", d: 3, city: CITY, county: COUNTY, town: null, village: null });
  await info("d3");
  await page.shot("_dev/shots/v8road-d3.png");

  // 4) 村层：村道（按每村通村路）
  await openMap({ k: "jianglan", d: 4, city: CITY, county: COUNTY, town: TOWN, village: null });
  await info("d4");
  await page.shot("_dev/shots/v8road-d4.png");

  // 5) 省层关闭「公路」开关
  await openMap({ k: "jianglan", d: 1, city: null, county: null, town: null, village: null });
  await page.eval("(function(){HX.drill.toggleHighway();return true;})()");
  await page.waitFor("document.getElementById('gd-map-svg')");
  await sleep(420);
  await info("d1-off");
  await page.shot("_dev/shots/v8road-d1-off.png");
  await page.eval("(function(){HX.drill.toggleHighway();return true;})()");
  await sleep(200);

  // 6) 地图屏（滚动到「交通网络」统计段）
  await page.eval("(function(){G.mapSel={k:'jianglan',d:1,city:null,county:null,town:null,village:null};G.screen='map';render();return true;})()");
  await page.waitFor("document.getElementById('gd-map-svg')");
  await page.eval("(function(){var els=document.querySelectorAll('.sec-t');for(var i=0;i<els.length;i++){if(/交通网络/.test(els[i].textContent)){els[i].scrollIntoView({block:'start'});break;}}return true;})()");
  await sleep(360);
  await page.shot("_dev/shots/v8road-panel.png");

  // 7) 窄屏 390：市层
  await openMap({ k: "jianglan", d: 2, city: CITY, county: null, town: null, village: null });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(460);
  await info("d2-mobile");
  await page.shot("_dev/shots/v8road-d2-mobile.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  console.log("V8ROAD SHOT OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
