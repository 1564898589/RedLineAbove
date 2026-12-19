// V9 视觉资产截图：开局实景条 / 选像 / 办公横幅+档案肖像 / 事件现场图 / 企业详情 / 地图实景 / 邸报
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await sleep(900);
  await page.shot("_dev/shots/v9-start.png");

  await page.eval("(function(){startStepGo(5);return true;})()");
  await sleep(600);
  const el = await page.eval("(function(){var e=document.querySelector('.setup');if(e)e.scrollIntoView({block:'start'});return true;})()");
  await sleep(350);
  await page.shot("_dev/shots/v9-picker.png");

  // 窄屏选像
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(400);
  const ovf = await page.eval("document.documentElement.scrollWidth-document.documentElement.clientWidth");
  await page.shot("_dev/shots/v9-picker-m.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  console.log("OVF mobile picker", ovf);

  await page.eval("(function(){HX.portraits.pickPor('m05');window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.energy=80;render();return true;})()");
  await sleep(900);
  await page.shot("_dev/shots/v9-ingame.png");

  await page.eval(`(function(){
    G.queue=[{event:{id:'probe_ev',title:'青澜城际铁路正式通车',kicker:'重大项目 · 通车',text:'全线通车，沿线三市进入一小时通勤圈。',choices:[{t:'知道了',d:'',fx:{}}]}}];
    render();return true;
  })()`);
  await sleep(800);
  await page.shot("_dev/shots/v9-event.png");
  await page.eval("(function(){G.queue=[];render();return true;})()");
  await sleep(200);

  await page.eval("(function(){G.screen='economy';render();return true;})()");
  await sleep(500);
  await page.shot("_dev/shots/v9-economy.png");
  const entId = await page.eval(`(function(){
    var ps=G.juris.prov.list.filter(function(p){return !p.isNation&&p.enterprises&&p.enterprises.length;});
    return ps.length?ps[0].enterprises[0].id:null;
  })()`);
  if (entId) {
    await page.eval(`(function(){HX.assets.openEnt(${JSON.stringify(entId)});return true;})()`);
    await sleep(800);
    await page.shot("_dev/shots/v9-ent.png");
    await page.eval("(function(){HX.assets.closeEnt();return true;})()");
    await sleep(200);
  }

  await page.eval("(function(){G.screen='map';G.mapSel={k:'jianglan',d:1,city:null,county:null,town:null};render();return true;})()");
  await sleep(800);
  await page.eval("(function(){window.scrollTo(0,0);return true;})()");
  await sleep(300);
  await page.shot("_dev/shots/v9-map.png");

  await page.eval("(function(){G.screen=null;if(!G.gazette||!G.gazette.length)G.gazette=[{type:'congress',abs:absYear(),month:1,title:'年度经济工作会议召开',text:'部署全年经济工作，重大项目集中开工。'}];G.screen='gazette';render();return true;})()");
  await sleep(800);
  await page.shot("_dev/shots/v9-gazette.png");

  console.log("V9 SHOT OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}