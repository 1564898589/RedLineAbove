// 阶段16 目视：连载卡（遮账 + 打听栏）与打听后的样子
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',618007,'jianglan')");
  await page.waitFor("G && G.juris");
  await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_b1'){e=EVENTS[i];break;}}
    G.queue=[];G.screen=null;G.energy=70;openEvent(e);render();return true;})()`);
  await page.waitFor("document.querySelector('.modal')");
  await new Promise(r=>setTimeout(r,400));
  await page.shot("_dev/shots/chains-fog.png");
  await page.eval("HX.chain.intel()");
  await new Promise(r=>setTimeout(r,350));
  await page.shot("_dev/shots/chains-revealed.png");
  console.log("errors:", page.errors.length? page.errors.slice(0,3):"none");
  return page.errors.length===0;
}
