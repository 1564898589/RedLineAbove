// probe-perf-load.mjs —— 首次加载性能实测（单文件 10MB 级：HTML 解析 + 脚本执行 + 首屏绘制）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  const runs = [];
  for (let i = 0; i < 3; i++) {
    await page.goto("about:blank");
    await page.goto(BASE);
    await page.waitFor("document.querySelector('.start')");
    const r = await page.eval(`(function(){
      try {
        var nav = performance.getEntriesByType("navigation")[0] || {};
        var paints = performance.getEntriesByType("paint") || [];
        var res = performance.getEntriesByType("resource") || [];
        var fcp = 0; paints.forEach(function(p){ if (p.name === "first-contentful-paint") fcp = p.startTime; });
        var scripts = document.querySelectorAll("script").length;
        var resKB = 0, maxRes = 0, slow = "";
        res.forEach(function(x){ resKB += (x.transferSize || 0); if ((x.duration || 0) > maxRes) { maxRes = x.duration || 0; slow = x.name.split("/").slice(-1)[0]; } });
        return {
          htmlKB: Math.round((nav.transferSize || 0) / 1024),
          respEnd: Math.round(nav.responseEnd || 0),
          dcl: Math.round(nav.domContentLoadedEventEnd || 0),
          load: Math.round(nav.loadEventEnd || 0),
          fcp: Math.round(fcp),
          scripts: scripts,
          resN: res.length, resKB: Math.round(resKB / 1024), maxRes: Math.round(maxRes), slow: slow
        };
      } catch (e) { return { err: String(e) }; }
    })()`);
    runs.push(r);
  }
  const good = runs.filter((x) => !x.err);
  const med = (k) => { const a = good.map((x) => x[k]).sort((p, q) => p - q); return a[Math.floor(a.length / 2)] || 0; };
  const m = { htmlKB: med("htmlKB"), dcl: med("dcl"), load: med("load"), fcp: med("fcp"), resN: med("resN"), resKB: med("resKB"), maxRes: med("maxRes"), slow: good.length ? good[0].slow : "" };
  ok("LD-1 三次冷加载均能到开局页（无异常）", good.length === 3 && runs.every((x) => !x.err), runs.map((x) => x.err || "ok"));
  ok("LD-2 DOMContentLoaded ≤ 3000ms（本地静态服务，含 10MB 级 HTML 解析与脚本执行）", m.dcl > 0 && m.dcl <= 3000, m);
  ok("LD-3 首屏内容绘制 FCP ≤ 3500ms", m.fcp > 0 && m.fcp <= 3500, m);
  ok("LD-4 外部资源总量受控（≤ 3MB，字体按需切片加载）", m.resKB <= 3072, { resKB: m.resKB, resN: m.resN, slow: m.slow, maxRes: m.maxRes });
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return runs;
}
