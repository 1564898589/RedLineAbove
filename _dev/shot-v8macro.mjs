// 0.18.57 画面：宏观账本 / 招商全流程 / 供应链 / 企业详情定位与涉外操作 / 地图定位高亮
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',20261218,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];for(var y=0;y<3;y++){rankUpdate([]);economyYearTick();}render();return true;})()");

  // 1) 经济屏：宏观账本段
  await page.eval(`(function(){
    G.screen='economy';render();
    var el=Array.prototype.slice.call(document.querySelectorAll('.sec-t')).filter(function(x){return x.innerText.indexOf('宏观账本')>=0;})[0];
    if(el)el.scrollIntoView({block:'start'});
    return true;
  })()`);
  await page.waitFor("document.body.innerText.indexOf('宏观账本')>=0");
  await sleep(350);
  await page.shot("_dev/shots/v8macro/01-economy-macro.png");

  // 2) 经济屏：招商全流程 + 供应链 + 涉外行为段
  await page.eval(`(function(){
    var el=Array.prototype.slice.call(document.querySelectorAll('.sec-t')).filter(function(x){return x.innerText.indexOf('招商全流程')>=0;})[0];
    if(el)el.scrollIntoView({block:'start'});
    return true;
  })()`);
  await sleep(350);
  await page.shot("_dev/shots/v8macro/02-economy-promote.png");

  // 3) 企业详情（外资操作后）：资本·贸易·定位卡片
  const entId = await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var al=row.enterprises.filter(function(e){return e.status==='active';});
    var a=al[0];
    HX.macro.corpAct(G,'fdi',a.id,{});
    G.screen='ent';G.entView=a.id;render();
    var el=Array.prototype.slice.call(document.querySelectorAll('.card-h')).filter(function(x){return x.innerText.indexOf('资本')>=0;})[0];
    if(el)el.scrollIntoView({block:'start'});
    return a.id;
  })()`);
  await page.waitFor("document.body.innerText.indexOf('在地图上定位注册地')>=0");
  await sleep(350);
  await page.shot("_dev/shots/v8macro/03-ent-detail.png");

  // 4) 地图定位高亮
  await page.eval("(function(){macroLocateEnt(" + JSON.stringify(entId) + ");return true;})()");
  await page.waitFor("G.screen==='map' && document.querySelector('.gd-sel')");
  await sleep(450);
  await page.shot("_dev/shots/v8macro/04-map-locate.png");
  console.log("SHOT map", JSON.stringify(await page.eval("(function(){return {sel:G.mapSel,gdSel:document.querySelectorAll('.gd-sel').length};})()")));

  // 5) 招商三步式谈判屏（洽谈项目）
  await page.eval(`(function(){
    var it=HX.macro.addLead(G,{});
    HX.macro.advancePromote(G,it.id,{});
    macroUiNego(it.id);
    return true;
  })()`);
  await page.waitFor("G.queue.length>0 && G.queue[0].flow && G.queue[0].flow.kind==='nego'");
  await sleep(400);
  await page.shot("_dev/shots/v8macro/05-nego-flow.png");
  console.log("SHOT nego", JSON.stringify(await page.eval("(function(){var f=G.queue[0]&&G.queue[0].flow;return {kind:f&&f.kind,step:f&&f.step,company:f&&f.company};})()")));
}
