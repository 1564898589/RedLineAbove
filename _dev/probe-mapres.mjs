// 资源层探针（32 省世界）：徽标数、点徽标选省、资源表口径、年度增速接进经济
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.screen='map';render();return true;})()");
  await page.waitFor("document.querySelector('.map-svg')");

  const dom = await page.eval(`(function(){
    var res=[].slice.call(document.querySelectorAll('.mp-res'));
    var rows=[].slice.call(document.querySelectorAll('.mp-res-row'));
    var titles=res.map(function(g){var t=g.querySelector('title');return t?t.textContent:'';});
    var want=0; MAP_REGIONS.forEach(function(p){want+=resListOf(p.k).length;});
    var portTitle=titles.filter(function(t){return /港/.test(t);})[0]||'';
    return {n:res.length,rows:rows.length,want:want,ex:titles.slice(0,3),portTitle:portTitle};
  })()`);
  console.log("DOM", JSON.stringify(dom));

  // 点一枚港口资源章：应当等同点省 → 进到该省地市层
  const click = await page.eval(`(function(){
    var res=[].slice.call(document.querySelectorAll('.mp-res'));
    var hit=res.filter(function(g){var t=g.querySelector('title');return t&&/港/.test(t.textContent);})[0];
    if(!hit)return {err:'no badge'};
    var k=(MAP_REGIONS.filter(function(p){return hit.querySelector('title').textContent.indexOf(p.n+' · ')===0;})[0]||{}).k||'';
    hit.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return {want:k,k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d};
  })()`);
  console.log("CLICK", JSON.stringify(click));
  await page.waitFor("document.querySelector('.pd-svg, .place-map, .map-crumb')");
  const afterClick = await page.eval("({screen:G.screen,k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d})");
  console.log("AFTER", JSON.stringify(afterClick));

  // 回全国层，选省面板读数：mapNodeHtml 里的 主要资源 一格
  const node = await page.eval(`(function(){
    G.screen='map';mapGo(0);render();
    G.mapSel={k:'P07',d:1,city:null,county:null,town:null};render();
    var t=(document.getElementById('app')||{}).innerText||'';
    return {hasResCell:/主要资源/.test(t),hasList:t.indexOf(resTextOf('P07'))>=0,grow:resGrowthPct('P07')};
  })()`);
  console.log("NODE", JSON.stringify(node));

  const tbl = await page.eval(`(function(){
    var out={};
    ['P05','P01','P06','P16','P19'].forEach(function(k){out[k]=[resTextOf(k),resGrowthOf(k),resGrowthPct(k)];});
    out.byName=regionKeyByName('东澜省')+'|'+regionKeyByName('不存在');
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
    var expect={}; MAP_REGIONS.forEach(function(p){expect[p.n]=resGrowthOf(p.k);});
    economyYearTick();
    var out={ok:true,bad:[],sum:0};
    rows.forEach(function(r){out.sum+=r.gdp;if(r.gdp<990||r.gdp>1030)out.bad.push(r.name+':'+r.gdp);});
    var nat=G.juris.prov.list.filter(function(e){return e.isNation;})[0];
    out.nat=nat?nat.gdp:null;
    out.rows=rows.length;
    HX.economy.tickYear=orig;HX.economy.tickFiscal=of;
    out.bad=out.bad.slice(0,5);
    return out;
  })()`);
  console.log("ECO", JSON.stringify(eco));

  const okDom = dom.n === dom.want && dom.rows === 32 && dom.n >= 64 && !!dom.portTitle;
  const okClick = click.k === click.want && click.d === 1 && afterClick.screen === 'map' && afterClick.k === click.want && afterClick.d === 1;
  const okNode = node.hasResCell && node.hasList && node.grow.length > 0;
  const okTbl = tbl.byName === 'P06|' && tbl.P06[0].length > 0 && tbl.P06[1] > 0 && /%/.test(tbl.P06[2]) && tbl.P01[0].length > 0;
  const okEco = eco.ok && eco.bad.length === 0 && eco.rows === 32 && Math.abs(eco.nat - eco.sum) < 0.6;
  console.log("DOM", okDom ? "OK" : "MISMATCH");
  console.log("CLICK", okClick ? "OK" : "MISMATCH");
  console.log("NODE", okNode ? "OK" : "MISMATCH");
  console.log("TBL", okTbl ? "OK" : "MISMATCH");
  console.log("ECO EXPECT", okEco ? "OK" : "MISMATCH");

  console.log("RES errors:", page.errors.length, page.errors.slice(0, 5).join(" | "));
  const fails = [okDom, okClick, okNode, okTbl, okEco].filter((x) => !x).length;
  console.log("MAPRES", fails ? fails + " FAIL" : "ALL OK");
  return fails === 0;
}