// 探针：地图层与辖区名册是否对得上（家乡县/镇去哪了）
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
    function names(arr){return (arr||[]).map(function(x){return x.name||x.n||x;});}
    var out={};
    var me=myJurisdiction();
    out.self=me?{name:me.name,tier:me.tier}:null;
    out.jurisTown=names(G.juris.town.list).slice(0,30);
    out.jurisCounty=names(G.juris.county.list).slice(0,30);
    var rows=G.juris.county.list.filter(function(x){return x.name===WORLD.county;});
    out.countyRow=rows[0]?{towns:(rows[0].towns||[]).slice(0,20),keys:Object.keys(rows[0])}:null;
    G.screen='map';render();
    mapPick('P06');mapEnterCity(WORLD.city);mapEnterCounty(WORLD.county);
    var s=mapSelGet();
    var layer=mapLayer(s);
    out.sel=s;out.layerItems=layer?names(layer.items).slice(0,30):null;
    out.layerKey=layer?Object.keys(layer):null;
    var tw=G.juris.town.list.filter(function(x){return x.name===WORLD.town;});
    out.townRow=tw[0]?Object.keys(tw[0]):null;
    return out;})()`);
  console.log(JSON.stringify(r, null, 1));
  return true;
}
