// V8-1b 画面：省 / 市 / 区县 三层真地图下钻 · 地形层 · 入局定地 · 窄屏
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.energy=80;render();return true;})()");

  async function openMap(sel) {
    await page.eval(`(function(){
      if(typeof closeScreen==='function')closeScreen();
      G.screen='map';G.mapSel=${JSON.stringify(sel)};render();
      var el=document.querySelector('.map-wrap');if(el)el.scrollIntoView({block:'center'});
      return true;
    })()`);
    await page.waitFor("document.getElementById('gd-map-svg')");
    await sleep(420);
  }
  async function info(tag) {
    const r = await page.eval(`(function(){
      var svg=document.getElementById('gd-map-svg');
      return {tag:'${tag}',cells:svg?svg.querySelectorAll('.gd-cell').length:0,
        lbls:svg?svg.querySelectorAll('.gd-lblg').length:0,
        here:svg?svg.querySelectorAll('.gd-lblg .here').length:0,
        bar:!!document.querySelector('.gd-bar'),
        ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,
        w:svg?Math.round(svg.getBoundingClientRect().width):0,h:svg?Math.round(svg.getBoundingClientRect().height):0};
    })()`);
    console.log("SHOT", JSON.stringify(r));
  }

  // 1) 省层：江澜 · 11 地市
  await openMap({ k: "P06", d: 1, city: null, county: null, town: null });
  await info("d1");
  await page.shot("_dev/shots/v8drill-d1.png");

  // 2) 市层：青州市 · 12 县区
  var homeCity = await page.eval("WORLD.city");
  var homeCounty = await page.eval("WORLD.county");
  await openMap({ k: "P06", d: 2, city: homeCity, county: null, town: null });
  await info("d2");
  await page.shot("_dev/shots/v8drill-d2.png");

  // 3) 县层：枫鼓区 · 10 乡镇街道（选中云栖镇前先看全层）
  await openMap({ k: "P06", d: 3, city: homeCity, county: homeCounty, town: null });
  await info("d3");
  await page.shot("_dev/shots/v8drill-d3.png");
  // 3b) 放大 2× —— 城关街巷与村名聚落
  await page.eval("(function(){HX.drill.zoom(1.25);HX.drill.zoom(1.25);return true;})()");
  await sleep(320);
  const zv = await page.eval("(function(){var svg=document.getElementById('gd-map-svg');var v=svg.querySelectorAll('.gd-vilg').length;var show=[].filter.call(svg.querySelectorAll('.gd-vil-lbl'),function(t){return t.style.display!=='none';});return {z:HX.drill.view.z,vil:v,vilShow:show.length,first:show.length?show[0].textContent:''};})()");
  console.log("SHOT", JSON.stringify(Object.assign({ tag: "d3-zoom" }, zv)));
  await page.shot("_dev/shots/v8drill-d3-zoom.png");
  await page.eval("(function(){HX.drill.reset();return true;})()");
  await sleep(200);

  // 4) 地形层（市层）
  await openMap({ k: "P06", d: 2, city: homeCity, county: null, town: null });
  await page.eval("(function(){HX.drill.setLayer('terrain');return true;})()");
  await sleep(420);
  await info("d2-terrain");
  await page.shot("_dev/shots/v8drill-terrain.png");
  await page.eval("(function(){HX.drill.setLayer('econ');return true;})()");
  await sleep(200);

  // 5) 窄屏 390：省层
  await openMap({ k: "P06", d: 1, city: null, county: null, town: null });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(450);
  await page.eval("(function(){var el=document.querySelector('.map-wrap');if(el)el.scrollIntoView({block:'center'});return true;})()");
  await sleep(300);
  await info("d1-mobile");
  await page.shot("_dev/shots/v8drill-mobile.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  // 6) 入局定地图（全国图点省，原地切成省内下钻图）
  await page.goto("about:blank");
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){startStepGo(4);return true;})()");
  await page.waitFor("document.querySelector('.geo-map .map-svg')");
  await page.eval("(function(){var e=document.querySelector('.geo-map .mp-reg[data-k=\"P06\"]');e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return true;})()");
  await page.waitFor("document.querySelector('.geo-map #gd-map-svg')");
  await page.eval("(function(){var el=document.querySelector('.geo-map .map-wrap');if(el)el.scrollIntoView({block:'center'});return true;})()");
  await sleep(420);
  const pk = await page.eval("(function(){var s=document.querySelector('.geo-map #gd-map-svg');return {d:s?s.getAttribute('data-d'):'',cells:s?s.querySelectorAll('.gd-cell').length:0,bar:!!document.querySelector('.geo-map .gd-bar'),ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth};})()");
  console.log("SHOT", JSON.stringify(Object.assign({ tag: "pick" }, pk)));
  await page.shot("_dev/shots/v8drill-pick.png");

  console.log("V8DRILL SHOT OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
