const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) { if (ok) { passed++; return; } failed++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 600)); }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  const R = await page.eval(`(async function(){try{
    var ay=(typeof absYear==='function')?absYear():((G.startYear||2000)+G.year-1);
    var res={ay:ay, gy:G.year};
    var id=G.world.npcs[0].id; openPerson(id);
    await new Promise(function(r){setTimeout(r,160);});
    var code=document.querySelector('.dz-code');
    res.code=code?code.textContent:'';
    res.codeOk=!!(code&&code.textContent.indexOf('更新于 '+ay+'年'+G.month+'月')>=0);
    try{closePerson();}catch(e){}
    return res;
  }catch(e){return {err:String(e)};}})()`);
  chk(!R.err && R.codeOk && R.ay === 2000 && R.gy === 1, "人物档案头部显示绝对年份更新日期", R);
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY yearfix " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
