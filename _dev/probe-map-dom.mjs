// 探针：县层 treemap 每块的文本、以及玩家所在块
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen='map';render();mapPick('jianglan');mapEnterCity(WORLD.city);mapEnterCounty(WORLD.county);return true;})()");
  await page.waitFor("document.querySelector('.screen')");
  await new Promise(r => setTimeout(r, 400));
  const r = await page.eval(`(function(){
    var scr=document.querySelector('.screen');
    var cells=scr.querySelectorAll('.mp-tree .cell,.treemap .cell,.mp-tree > div, .tm-cell');
    var labels=[];
    scr.querySelectorAll('*').forEach(function(el){
      if(el.children.length===0&&/镇|乡/.test(el.textContent||'')&&(el.textContent||'').length<=6)
        labels.push({t:el.textContent,cls:el.className,rect:(function(){var b=el.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)];})()});
    });
    var pills=[];
    scr.querySelectorAll('.pill,[class*=pill]').forEach(function(el){pills.push({t:(el.textContent||'').slice(0,12),cls:el.className});});
    return {labels:labels,pills:pills};})()`);
  console.log(JSON.stringify(r));
  return true;
}
