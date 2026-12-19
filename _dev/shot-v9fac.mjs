// V9 第二轮接线截图：经济页横幅 / 干部档案横幅 / 地图辖区家当（设施缩略图与建设卡封面）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};HX.portraits.pickPor('f03');startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.energy=80;render();return true;})()");
  await sleep(400);

  await page.eval("(function(){G.screen='economy';render();window.scrollTo(0,0);return true;})()");
  await sleep(900);
  const eb = await page.eval(`(function(){var i=document.querySelector('.screen-body .hxa-banner img');return i?(i.getAttribute('src')+'|'+(i.complete&&i.naturalWidth>0)):'none';})()`);
  console.log("ECON BANNER", eb);
  await page.shot("_dev/shots/v9-econ-banner.png");

  await page.eval("(function(){G.screen=null;openScreen('dossier');render();window.scrollTo(0,0);return true;})()");
  await sleep(900);
  const db = await page.eval(`(function(){
    var i=document.querySelector('.screen-body .hxa-banner img');
    var n=document.querySelectorAll('.screen-body img[src^="portraits/"]').length;
    var ld=0;var all=document.querySelectorAll('.screen-body img[src^="portraits/"]');for(var k=0;k<all.length;k++)if(all[k].complete&&all[k].naturalWidth>0)ld++;
    return {banner:i?i.getAttribute('src'):null,imgs:n,loaded:ld};
  })()`);
  console.log("DOSSIER", JSON.stringify(db));
  await page.shot("_dev/shots/v9-dossier.png");

  await page.eval("(function(){closeScreen();G.screen='map';G.mapSel={k:'jianglan',d:3,city:'临川市',county:'青溪县',town:'云栖镇'};render();return true;})()");
  await sleep(900);
  const fp = await page.eval(`(function(){
    var box=document.querySelector('.fac-box');
    if(box)box.scrollIntoView({block:'start'});
    return {box:!!box,thumbs:document.querySelectorAll('.fac-thumb img').length,covers:document.querySelectorAll('.fac-cover img').length};
  })()`);
  console.log("FAC", JSON.stringify(fp));
  await sleep(1200);
  const ldr = await page.eval(`(function(){
    var th=document.querySelectorAll('.fac-thumb img'),cv=document.querySelectorAll('.fac-cover img');
    function cnt(l){var c=0;for(var i=0;i<l.length;i++)if(l[i].complete&&l[i].naturalWidth>0)c++;return c;}
    return {thumbs:th.length,tLoaded:cnt(th),covers:cv.length,cLoaded:cnt(cv)};
  })()`);
  console.log("FAC IMG", JSON.stringify(ldr));
  await page.shot("_dev/shots/v9-fac.png");
  const ovf = await page.eval("document.documentElement.scrollWidth-document.documentElement.clientWidth");
  console.log("OVF", ovf, "errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}