// V8-4 交通网络截图：省域下钻叠加线路与车站 · 地图屏「交通网络」面板 · 通车后市级车站标记
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('connected',2024,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.energy=90;render();return true;})()");

  const info = await page.eval(`(function(){
    var T=HX.transport;
    var tpl=PROJ_TEMPLATES.filter(function(t){return t.key==='rail';})[0];
    var p=projNew(tpl,'探针立项',new RNG((G.seed+101)>>>0),5);
    G.projects.push(p);
    var ln=p.line;
    G.screen=null;G.sched.cur=0;G.energy=90;p.progress=88;
    projAct(p.id,'steady');
    if(!p.done){G.screen=null;p.progress=100;p.touched=G.year*12+G.month;projectsTick();}
    /* 第二条在建线（虚线叠加） */
    var p2=projNew(tpl,'第二条',new RNG((G.seed+202)>>>0),30);
    G.projects.push(p2);
    G.queue=[];
    return {a:ln.a,b:ln.b,from:ln.from,to:ln.to,name:ln.name,done:!!p.done,p2:[p2.line.a,p2.line.b,p2.line.name]};
  })()`);
  console.log("INFO", JSON.stringify(info));

  await page.eval(`(function(){G.queue=[];G.screen='map';G.mapSel={k:${JSON.stringify(info.a)},d:1,city:null,county:null,town:null};render();window.scrollTo(0,0);return true;})()`);
  await sleep(900);
  const ov = await page.eval(`(function(){
    var g=document.querySelector('.gd-transport');
    return {has:!!g, lines:g?g.querySelectorAll('.gd-tline').length:0,
      built:g?g.querySelectorAll('.gd-tline.built').length:0,
      building:g?g.querySelectorAll('.gd-tline.building').length:0,
      stations:g?g.querySelectorAll('.gd-station').length:0,
      panel:document.body.innerHTML.indexOf('交通网络')>=0,
      ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  })()`);
  console.log("OVERLAY", JSON.stringify(ov));
  await page.eval("(function(){var s=document.getElementById('gd-map-svg');if(s)s.scrollIntoView({block:'center'});return true;})()");
  await sleep(400);
  await page.shot("_dev/shots/v8-transport-province.png");

  /* 滚到「交通网络」卡片 */
  await page.eval(`(function(){
    var ts=document.querySelectorAll('.sec-t');
    for(var i=0;i<ts.length;i++){if(ts[i].textContent.indexOf('交通网络')>=0){ts[i].scrollIntoView({block:'start'});break;}}
    return true;
  })()`);
  await sleep(500);
  await page.shot("_dev/shots/v8-transport-panel.png");

  console.log("errors", page.errors.length, page.errors.slice(0, 2).join(" | "));
  return true;
}
