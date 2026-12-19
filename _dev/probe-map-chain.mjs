// 探针：玩家属地真实链条（省会→家乡县）图上层是否等于辖区名册
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("startGame('county',515007,'P06')");
  await page.waitFor("G && G.juris && G.juris.prov");
  const r = await page.eval(`(function(){
    function names(a){return (a||[]).map(function(x){return x.n||x.name;});}
    var out={world:{home:WORLD.home,prov:WORLD.province,city:WORLD.city,county:WORLD.county},me:myJurisdiction()};
    G.screen='map';render();mapPick('P06');mapEnterCity(WORLD.city);mapEnterCounty(WORLD.county);
    var s=mapSelGet(),L=mapLayer(s);
    out.layerTown=names(L.items);
    out.jurisTown=names(G.juris.town.list);
    out.townFound=out.layerTown.indexOf(WORLD.town)>=0;
    out.missing=out.jurisTown.filter(function(n){return out.layerTown.indexOf(n)<0;});
    out.extra=out.layerTown.filter(function(n){return out.jurisTown.indexOf(n)<0;});
    var L2=mapLayer({k:WORLD.home,d:2,city:WORLD.city,county:WORLD.county,town:null});
    out.layerCounty=names(L2.items);
    out.jurisCounty=names(G.juris.county.list);
    out.countyMissing=out.jurisCounty.filter(function(n){return out.layerCounty.indexOf(n)<0;});
    out.countyExtra=out.layerCounty.filter(function(n){return out.jurisCounty.indexOf(n)<0;});
    return out;})()`);
  console.log(JSON.stringify(r));
  return true;
}
