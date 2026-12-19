// 探针：全国各县的县区、乡镇基名重复扫描
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("typeof genLocalNames==='function' && typeof townsOfCounty==='function'");
  const r = await page.eval(`(function(){
    var bad=[];
    function bases(list,strip){var m={},d=[];list.forEach(function(n){var b=n.replace(strip,"");if(m[b])d.push(b);m[b]=1;});return d;}
    MAP_REGIONS.forEach(function(p){
      var g=genLocalNames(p.k);
      var cd=bases(g.counties,/县$|区$/);
      if(cd.length)bad.push(p.k+" 县区基名重复:"+cd.join(","));
      g.cities.forEach(function(cn){
        var arr=townsOfCounty(p.k,cn,g.counties[0]).map(function(t){return t.n;});
        var td=bases(arr,/镇$|乡$|街道$/);
        if(td.length)bad.push(p.k+"/"+cn+" 镇名基名重复:"+td.join(","));
      });
    });
    return bad;
  })()`);
  console.log(JSON.stringify(r, null, 1));
  return true;
}
