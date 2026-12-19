// 地图特写：新几何 + 地貌 + 资源层
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen='map';render();return true;})()");
  await page.waitFor("document.querySelector('.map-svg')");
  await new Promise(r => setTimeout(r, 400));
  const geo = await page.eval(`(function(){
    var o={};
    MAP_REGIONS.forEach(function(p){
      var sh=GEO_SHAPES[p.k];
      var xs=sh.pts.map(function(q){return q[0];}),ys=sh.pts.map(function(q){return q[1];});
      o[p.k]={c:sh.c,n:sh.pts.length,len:sh.d.length,bb:[Math.min.apply(0,xs),Math.min.apply(0,ys),Math.max.apply(0,xs),Math.max.apply(0,ys)]};
    });
    return {shapes:o,coast:GEO_COAST.length,land:GEO_LAND_PATH.length};
  })()`);
  console.log("GEO", JSON.stringify(geo));
  const rect = await page.eval(`(function(){
    var el=document.querySelector('.map-svg');if(!el)return null;
    el.scrollIntoView({block:'center'});
    var r=el.getBoundingClientRect();
    return {x:r.x,y:r.y,w:r.width,h:r.height,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth};
  })()`);
  console.log("RECT", JSON.stringify(rect));
  await new Promise(r => setTimeout(r, 250));
  await page.shot("_dev/shots/map-new.png");

  // 开局面板里的同一张图（第贰步 · 定地）
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.eval("localStorage.clear()");
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startStepGo(4);return true;})()");
  await page.waitFor("document.querySelector('.geo-map .map-svg')");
  await new Promise(r => setTimeout(r, 300));
  const sc = await page.eval(`(function(){var el=document.querySelector('.geo-map .map-svg');if(!el)return null;el.scrollIntoView({block:'center'});var r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  console.log("START", JSON.stringify(sc));
  await new Promise(r => setTimeout(r, 250));
  await page.shot("_dev/shots/map-start.png");

  console.log("MAP OK errors:", page.errors.length, page.errors.slice(0, 5).join(" | "));
  return true;
}
