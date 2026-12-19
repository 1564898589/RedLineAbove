// 0.19.0 画面验收：时代政策页数据可视化（雷达/走势/条形/环形/仪表/预算对比）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){for(var i=0;i<4;i++){G.queue=[];G.year++;G.month=1;yearEnd();}G.queue=[];openScreen('policy');return true;})()");
  await page.waitFor("document.querySelector('.screen-body')");

  async function shotAt(needle, path) {
    await page.eval(`(function(){
      var els=document.querySelectorAll('.screen-body .sec-t, .screen-body .card-h');
      for(var i=0;i<els.length;i++){ if(els[i].innerText.indexOf(${JSON.stringify(needle)})>=0){ els[i].scrollIntoView({block:'start'}); return true; } }
      return false;
    })()`);
    await sleep(350);
    await page.shot(path);
    return await page.eval(`(function(){return {svg:document.querySelectorAll('.screen-body svg').length,ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,bad:/undefined|NaN|\\[object Object\\]/.test(document.querySelector('.screen-body').innerText)};})()`);
  }
  console.log("SHOT trends", JSON.stringify(await shotAt("任内核心指标走势", "_dev/shots/v8policy/01-overview-trends.png")));
  console.log("SHOT radar", JSON.stringify(await shotAt("七维治理指标雷达图", "_dev/shots/v8policy/02-overview-radar.png")));
  console.log("SHOT themes", JSON.stringify(await shotAt("八类主题必要度分布", "_dev/shots/v8policy/03-themes-bars.png")));
  console.log("SHOT goals", JSON.stringify(await shotAt("施政目标与指标进度", "_dev/shots/v8policy/04-goals-gauges.png")));
  console.log("SHOT budget", JSON.stringify(await shotAt("预算执行 · 部门分工 · 重点工程", "_dev/shots/v8policy/05-budget-charts.png")));
  console.log("SHOT mid", JSON.stringify(await shotAt("中期评估", "_dev/shots/v8policy/06-midreview.png")));
}
