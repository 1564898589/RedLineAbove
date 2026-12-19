// 资源层探针：徽标数、点徽标选省、资源表口径、年度增速接进经济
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

  const dom = await page.eval(`(function(){
    var res=[].slice.call(document.querySelectorAll('.mp-res'));
    var rows=[].slice.call(document.querySelectorAll('.mp-res-row'));
    var titles=res.map(function(g){var t=g.querySelector('title');return t?t.textContent:'';});
    return {n:res.length,rows:rows.length,ex:titles.slice(0,3),hasDonghai:titles.indexOf('东海省 · 港口')>=0,hasHaiyun:titles.indexOf('海云省 · 渔业')>=0};
  })()`);
  console.log("DOM", JSON.stringify(dom));

  // 点一枚东海的资源章：应当等同点省 → 进到东海省地市层
  const click = await page.eval(`(function(){
    var res=[].slice.call(document.querySelectorAll('.mp-res'));
    var hit=res.filter(function(g){var t=g.querySelector('title');return t&&t.textContent==='东海省 · 港口';})[0];
    if(!hit)return {err:'no badge'};
    hit.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return {k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d};
  })()`);
  console.log("CLICK", JSON.stringify(click));
  await page.waitFor("document.querySelector('.pd-svg, .place-map, .map-crumb')");
  const afterClick = await page.eval("({screen:G.screen,k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d})");
  console.log("AFTER", JSON.stringify(afterClick));

  // 回全国层，选省面板读数：mapNodeHtml 里的 主要资源 一格
  const node = await page.eval(`(function(){
    G.screen='map';mapGo(0);render();
    G.mapSel={k:'yunling',d:1,city:null,county:null,town:null};render();
    var t=(document.getElementById('app')||{}).innerText||'';
    return {hasResCell:/主要资源/.test(t),hasList:/有色金属、林木、旅游/.test(t),hasGrowth:/0\.45%/.test(t)};
  })()`);
  console.log("NODE", JSON.stringify(node));

  const tbl = await page.eval(`(function(){
    var out={};
    ['beiyuan','zhongjing','jianglan','haiyun','lingnan'].forEach(function(k){out[k]=[resTextOf(k),resGrowthOf(k),resGrowthPct(k)];});
    out.byName=regionKeyByName('江澜省')+'|'+regionKeyByName('不存在');
    return out;
  })()`);
  console.log("TBL", JSON.stringify(tbl));

  // 年度增速：把 tickYear 换成空壳，只看本函数里这一步乘数是否落到各省行并同步到全国行
  const eco = await page.eval(`(function(){
    var orig=HX.economy.tickYear,of=HX.economy.tickFiscal;
    HX.economy.tickYear=function(){return {ok:true};};
    HX.economy.tickFiscal=function(){};
    var rows=G.juris.prov.list.filter(function(e){return !e.isNation;});
    rows.forEach(function(r){r.gdp=1000;});
    economyYearTick();
    var out={};
    rows.forEach(function(r){out[r.name]=r.gdp;});
    var nat=G.juris.prov.list.filter(function(e){return e.isNation;})[0];
    out._nat=nat?nat.gdp:null;
    HX.economy.tickYear=orig;HX.economy.tickFiscal=of;
    return out;
  })()`);
  console.log("ECO", JSON.stringify(eco));
  const okEco = eco["江澜省"] === 1006 && eco["中京市"] === 1000 && eco["海云省"] === 1003 &&
    eco["北原省"] === 1004.5 && Math.abs(eco._nat - 10040.5) < 0.01;
  console.log("ECO EXPECT", okEco ? "OK" : "MISMATCH");

  console.log("RES OK errors:", page.errors.length, page.errors.slice(0, 5).join(" | "));
  return true;
}
