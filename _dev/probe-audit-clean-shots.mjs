// 补拍无遮罩的国家总览（桌面+手机）与带图例/图层栏的地图色阶截图
export default async function (page) {
  await page.goto("http://127.0.0.1:8780/index.html#/game");
  await page.waitFor("window.HX && typeof startGame==='function'");
  await page.eval(`(function(){
    localStorage.clear();startGame('county',12345,'P06');
    G.queue=[];G.meetState=null;G.screen=null;G.personView=null;location.hash='#/game';
    if(typeof render==='function')render();
    window.scrollTo(0,0);
    return 1;
  })()`);
  await new Promise((r) => setTimeout(r, 1200));
  await page.eval(`(function(){G.queue=[];G.screen=null;render();window.scrollTo(0,0);return 1;})()`);
  await new Promise((r) => setTimeout(r, 600));
  const ov = await page.eval("({modals:document.querySelectorAll('.overlay .modal').length, svg:document.querySelectorAll('#app svg').length, ov:document.documentElement.scrollWidth-window.innerWidth})");
  await page.shot("_dev/视听审计/e2e_overview_clean_desktop.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 600));
  await page.shot("_dev/视听审计/e2e_overview_clean_mobile.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.eval(`(function(){openScreen('map');mpSetLayer('econ');render();window.scrollTo(0,0);return 1;})()`);
  await new Promise((r) => setTimeout(r, 1000));
  const mp = await page.eval("({lay:document.getElementById('mp-map-svg')&&document.getElementById('mp-map-svg').getAttribute('data-layer'),lays:document.querySelectorAll('.mp-lay').length,barTop:Math.round(document.querySelector('.map-wrap>.mp-bar').getBoundingClientRect().top),vh:window.innerHeight})");
  await page.shot("_dev/视听审计/e2e_map_layers_desktop.png");
  console.log("SUMMARY", JSON.stringify({ ov: ov, mp: mp }));
}
