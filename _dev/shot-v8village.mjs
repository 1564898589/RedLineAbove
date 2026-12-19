// 0.18.55 画面：第四层下钻（乡镇 → 村/社区）桌面 / 选中村详情 / 镇层面板进村按钮 / 窄屏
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
        lbls:svg?svg.querySelectorAll('.gd-lblg').length:0,
        bar:!!document.querySelector('.gd-bar'),
        ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,
        w:svg?Math.round(svg.getBoundingClientRect().width):0,h:svg?Math.round(svg.getBoundingClientRect().height):0};
    })()`);
    console.log("SHOT", JSON.stringify(r));
  }

  // 1) 镇层选中：面板带「进村看看」按钮
  await openMap({ k: "jianglan", d: 3, city: CITY, county: COUNTY, town: TOWN, village: null });
  await info("d3-town");
  await page.eval("(function(){var e=document.querySelector('.mp-info');if(e)e.scrollIntoView({block:'center'});return true;})()");
  await sleep(320);
  await page.shot("_dev/shots/v8village-d3-town.png");

  // 2) 村层总览：云栖镇 10 个村（社区）
  await openMap({ k: "jianglan", d: 4, city: CITY, county: COUNTY, town: TOWN, village: null });
  await info("d4");
  await page.shot("_dev/shots/v8village-d4.png");

  // 3) 选中一个村：详情面板（数据 / 设施 / 项目）
  const vn = await page.eval("(function(){var r=HX.village.forTown('jianglan'," + JSON.stringify(CITY) + "," + JSON.stringify(COUNTY) + "," + JSON.stringify(TOWN) + ");return r.list[3].n;})()");
  await openMap({ k: "jianglan", d: 4, city: CITY, county: COUNTY, town: TOWN, village: vn });
  await info("d4-pick");
  await page.shot("_dev/shots/v8village-d4-pick.png");
  await page.eval("(function(){var e=document.querySelector('.mp-info');if(e)e.scrollIntoView({block:'center'});return true;})()");
  await sleep(320);
  await page.shot("_dev/shots/v8village-d4-panel.png");

  // 4) 放大 2×：村名始终可读不胀
  await openMap({ k: "jianglan", d: 4, city: CITY, county: COUNTY, town: TOWN, village: null });
  await page.eval("(function(){HX.drill.zoom(1.25);HX.drill.zoom(1.25);return true;})()");
  await sleep(340);
  await page.shot("_dev/shots/v8village-d4-zoom.png");
  await page.eval("(function(){HX.drill.reset();return true;})()");
  await sleep(200);

  // 5) 窄屏 390：村层
  await openMap({ k: "jianglan", d: 4, city: CITY, county: COUNTY, town: TOWN, village: null });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(460);
  await info("d4-mobile");
  await page.shot("_dev/shots/v8village-d4-mobile.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  console.log("V8VILLAGE SHOT OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
