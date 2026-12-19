// 阶段21：标题台与窄屏首屏取证（不点任何选择，只看第一眼）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d){ results.push({n, ok}); console.log((ok?"PASS ":"FAIL ")+n+(d?"  :: "+d:"")); }

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.hero')");
  await new Promise(r => setTimeout(r, 400));
  const d = await page.eval(`(function(){
    var hero=document.querySelector('.hero'), t=document.querySelector('.hero-title');
    var f=document.querySelector('.hero-facts'), wm=document.querySelector('.hero-wm');
    return {ov:document.documentElement.scrollWidth<=1602,
      title:t?t.textContent:"", facts:f?f.textContent:"", wm:!!wm,
      heroH:hero?Math.round(hero.getBoundingClientRect().height):0};})()`);
  rec("标题台就位、无水印溢出、事实条在", d.title==="红线之上" && d.wm && d.ov && /起步履历/.test(d.facts), JSON.stringify(d));
  await page.shot("_dev/shots/start-top.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 320));
  const m = await page.eval(`(function(){
    var rungs=document.querySelectorAll('.og-rung');
    var row=rungs.length?rungs[0].getBoundingClientRect().top:0;
    var oneRow=Array.prototype.every.call(rungs,function(x){return Math.abs(x.getBoundingClientRect().top-row)<2;});
    return {ov:document.documentElement.scrollWidth<=392, rungs:rungs.length, oneRow:oneRow};})()`);
  rec("窄屏无横向溢出、五级台阶收成一行", m.ov && m.rungs===5 && m.oneRow, JSON.stringify(m));
  await page.shot("_dev/shots/start-mobile-top.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0,3).join(" | "));
  console.log("SUMMARY: " + results.filter(r=>r.ok).length + "/" + results.length);
  return results.every(r=>r.ok);
}