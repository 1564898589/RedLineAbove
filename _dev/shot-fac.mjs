const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.autoPick=true;go('#/game');return true;})()`);
  await page.eval(`(function(){
    var k=playerRegionKey();
    G.mapSel={k:k,d:3,city:WORLD.city,county:WORLD.county,town:WORLD.town};
    var u={k:k,city:WORLD.city,county:WORLD.county,town:WORLD.town};
    var pick=null;HX_FAC_TYPES.forEach(function(t){if(!pick&&!hxFacTypeInUnit(u,t.k))pick=t;});
    facBuild(pick.k);
    var f=G.hxFac.list[0];f.left=2;
    G.screen="map";render();return true;})()`);
  await new Promise(r=>setTimeout(r,800));
  await page.eval(`(function(){var b=document.querySelector('.fac-box');if(b)b.scrollIntoView({block:'start'});return true;})()`);
  await new Promise(r=>setTimeout(r,400));
  await page.shot("_dev/shots/fac-panel.png");
}
