// 出行屏实渲染截图（桌面 + 390）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("openScreen('travel')");
  await page.waitFor("document.querySelector('.tr-now')");
  const m = await page.eval(`(function(){var sw=document.documentElement.scrollWidth,iw=window.innerWidth;return {sw:sw,iw:iw,chips:document.querySelectorAll('.tr-chip').length,rows:document.querySelectorAll('.tr-way .row').length};})()`);
  await page.send("Page.captureScreenshot", {}).then(async (r) => {
    const fs = await import("node:fs");
    fs.writeFileSync("_dev/shot-travel-desktop.png", Buffer.from(r.data, "base64"));
  });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("render()");
  await page.waitFor("document.querySelector('.tr-now')");
  const mm = await page.eval(`(function(){var sw=document.documentElement.scrollWidth,iw=window.innerWidth;return {sw:sw,iw:iw};})()`);
  await page.send("Page.captureScreenshot", {}).then(async (r) => {
    const fs = await import("node:fs");
    fs.writeFileSync("_dev/shot-travel-mobile.png", Buffer.from(r.data, "base64"));
  });
  await page.send("Emulation.clearDeviceMetricsOverride");
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  console.log(JSON.stringify({ desktop: m, mobile: mm, errors: errs.slice(0, 3) }));
}