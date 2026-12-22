// 顶格种子扫描：同一页面里连跑多局（打法×出身×种子×省份），只打最高职级与到顶年份
// 用法：HX_BASE=... LR_PERSONAS=climber,party LR_ORIGINS=farmer,township LR_SEEDS=8000-8059 LR_HOMES=P06,P11 node _dev/cdp.mjs _dev/probe-lrseed.mjs
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const YEARS = +(process.env.LR_YEARS || 40);
  const P = (process.env.LR_PERSONAS || "climber,party").split(",");
  const O = (process.env.LR_ORIGINS || "farmer,township").split(",");
  const H = (process.env.LR_HOMES || "P06,P11").split(",");
  const seeds = [];
  (process.env.LR_SEEDS || "4242-4261").split(",").forEach((s) => {
    const m = s.match(/^(\d+)-(\d+)$/);
    if (m) { for (let i = +m[1]; i <= +m[2]; i++) seeds.push(i); } else seeds.push(+s);
  });
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function () {
    window.__LRR = []; var orig = simSnapshot;
    simSnapshot = function () { var r = orig(); window.__LRR.push(r.rank); return r; };
    window.__LRS = function (years, opt) { window.__LRR = []; var rep = debugSimulateYears(years, opt); return { rank: rep.rankEnd, ended: rep.ended, maxRank: Math.max.apply(null, window.__LRR.concat([rep.rankEnd || 0])) }; };
    return true;
  })()`);
  const hits = [];
  for (const persona of P) for (const origin of O) for (const home of H) for (const seed of seeds) {
    const o = await page.eval(`window.__LRS(${YEARS}, ${JSON.stringify({ persona, origin, seed, home })})`);
    /* debugSimulateYears 的 rep 里带 maxRank 才准；没有就从 rows 取，见下行兜底 */
    console.log([persona, origin, seed, home, "max=" + o.maxRank, "end=" + (o.ended || "-")].join(" "));
    if (o.maxRank >= 14) hits.push({ persona, origin, seed, home, ended: o.ended });
  }
  console.log("== 到 14 的组合：" + JSON.stringify(hits));
}