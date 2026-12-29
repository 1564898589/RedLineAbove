// 机制说明文案表检查：条目、宿主接线、字号约束
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(base);
  await page.waitFor("typeof debugCheckMechTips==='function'", 15000);
  const r = await page.eval("(function(){try{return debugCheckMechTips();}catch(e){return {err:String(e)};}})()");
  console.log("MECHTIPS " + JSON.stringify(r));
}
