// 阶段1 验收截图：开局页 / 主界面 / 全国地图(含下钻) / 人物关系(详档) / 人生纪事 / 时代政策
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await sleep(700);
  await page.shot("_dev/shots/stage1/01-start.png");

  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');G.queue=[];render();window.scrollTo(0,0);return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(500);
  await page.shot("_dev/shots/stage1/02-main.png");

  await page.eval("(function(){openScreen('map');return true;})()");
  await sleep(500);
  await page.shot("_dev/shots/stage1/03-map-nation.png");

  // 下钻到省 / 市 / 县
  await page.eval("(function(){if(typeof mapDrillTo==='function'){mapDrillTo(1);}return true;})()");
  await sleep(400);
  await page.shot("_dev/shots/stage1/04-map-prov.png");
  const dr = await page.eval("(function(){try{if(typeof mpDrillClick==='function'){mpDrillClick('jianglan');}else{var el=document.querySelector('#mp-map-svg .mp-reg');if(el)el.dispatchEvent(new MouseEvent('click',{bubbles:true}));}return {ok:true,sel:G.mapSel||null};}catch(e){return {err:''+e};}})()");
  console.log("DRILL", JSON.stringify(dr));
  await sleep(400);
  await page.shot("_dev/shots/stage1/05-map-drill.png");

  await page.eval("(function(){openScreen('dossier');return true;})()");
  await sleep(500);
  await page.shot("_dev/shots/stage1/06-dossier-relations.png");

  await page.eval("(function(){openScreen('memoir');return true;})()");
  await sleep(500);
  await page.shot("_dev/shots/stage1/07-memoir.png");

  await page.eval("(function(){for(var i=0;i<3;i++){G.queue=[];G.year++;G.month=1;yearEnd();}G.queue=[];openScreen('policy');return true;})()");
  await sleep(600);
  await page.shot("_dev/shots/stage1/08-policy.png");
  const info = await page.eval("(function(){return {ver:GAME_VERSION,screen:G.screen,ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,errs:[]};})()");
  console.log("INFO", JSON.stringify(info), "errors", page.errors.length);
  return page.errors.length === 0;
}
