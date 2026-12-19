// 债务#3 证据：跑内置"事件重复"自检（30年×2局，数真上桌的卡）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r = await page.eval(`(function(){
    var out;
    try{out=debugCheckEventRepetition();}catch(e){out={err:""+e};}
    return out;})()`);
  console.log("EVREP :: " + JSON.stringify(r));
  console.log("ERRORS :: " + JSON.stringify(page.errors.slice(0, 3)));
  return !!(r && r.ok);
}
