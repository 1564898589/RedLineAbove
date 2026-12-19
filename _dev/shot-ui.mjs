// UI 巡检：主屏 + 各功能屏逐张截图（县区开局）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar')");
  await page.eval("(function(){for(var i=0;i<3;i++){economyYearTick();rankUpdate([]);}render();return true;})()");
  await page.shot("_dev/shots/ui-main.png");

  const screens = ["budget", "rank", "map", "economy", "dossier", "leadership", "gazette", "annals", "handbook", "slots"];
  for (const s of screens) {
    await page.eval(`(function(){openScreen('${s}');return true;})()`);
    await page.waitFor("document.querySelector('.screen-in')", 4000);
    await new Promise(r => setTimeout(r, 250));
    await page.shot("_dev/shots/ui-" + s + ".png");
    await page.eval("(function(){closeScreen();return true;})()");
  }
  // 地图下钻一级
  await page.eval("(function(){openScreen('map');var s=mapSelGet?mapSelGet():null;if(window.mapDrillTo){mapDrillTo(0);}return true;})()");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/ui-map-drill.png");
  console.log("SHOTS OK, errors: " + page.errors.length + (page.errors.length ? " :: " + page.errors.slice(0, 3).join(" | ") : ""));
  return true;
}
