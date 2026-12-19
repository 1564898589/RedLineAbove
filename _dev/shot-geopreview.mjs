// 地理底图预览截图（数据管线调试用）
const BASE = process.env.HX_BASE_ROOT || "http://127.0.0.1:8770";
export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1300, height: 1420, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE + "/_dev/geo_src/" + (process.env.GEO_PREV || "preview-coast.html"));
  await new Promise(r => setTimeout(r, 400));
  await page.shot("_dev/shots/" + (process.env.GEO_SHOT || "geo-coast.png"));
  console.log("PREVIEW OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
