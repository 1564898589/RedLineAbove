// 种子挑选：在第 2 个种子位（ Veteran=P11、农家=P11、乡镇=P06 的奇偶下）找同时满足
// ① 按部就班×老兵 到职级 ≥7 ② 党务/稳步登顶×农家或乡镇 到职级 14 ③ 红线两种打法各出身 40 年内收场且 ≤32 年
// 用法：HX_BASE=... SP_SEEDS=8000-8039 node _dev/cdp.mjs _dev/probe-seedpick.mjs
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const seeds = [];
  (process.env.SP_SEEDS || "8000-8039").split(",").forEach((s) => {
    const m = s.match(/^(\d+)-(\d+)$/);
    if (m) { for (let i = +m[1]; i <= +m[2]; i++) seeds.push(i); } else seeds.push(+s);
  });
  const HOMES = ["P06", "P11"];
  const SLOT = +(process.env.SP_SLOT || 2);
  const ORIGINS = ["township", "farmer", "county", "veteran", "enterprise", "student"];
  const homeOf = (oIdx) => HOMES[(oIdx + SLOT) % 2];
  const cfgs = [];
  ORIGINS.forEach((o, i) => { cfgs.push({ tag: "steady:" + o, persona: "steady", origin: o, home: homeOf(i) }); });
  ["riskhungry", "moneymachine"].forEach((pp) => ORIGINS.forEach((o, i) => { cfgs.push({ tag: "wild:" + pp + ":" + o, persona: pp, origin: o, home: homeOf(i) }); }));
  cfgs.push({ tag: "top:climber:farmer", persona: "climber", origin: "farmer", home: homeOf(1) });
  cfgs.push({ tag: "top:climber:township", persona: "climber", origin: "township", home: homeOf(0) });
  cfgs.push({ tag: "top:party:farmer", persona: "party", origin: "farmer", home: homeOf(1) });
  cfgs.push({ tag: "top:party:township", persona: "party", origin: "township", home: homeOf(0) });

  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function () {
    window.__SPR = []; var orig = simSnapshot;
    simSnapshot = function () { var r = orig(); window.__SPR.push(r.rank); return r; };
    window.__SP = function (cfgs) {
      var out = [];
      for (var i = 0; i < cfgs.length; i++) {
        var c = cfgs[i]; window.__SPR = [];
        var rep = debugSimulateYears(40, { persona: c.persona, origin: c.origin, seed: c.seed, home: c.home });
        out.push({ tag: c.tag, max: Math.max.apply(null, window.__SPR.concat([rep.rankEnd || 0])), n: window.__SPR.length, ended: rep.ended || null });
      }
      return out;
    };
    return true;
  })()`);

  const vet = [];
  for (const seed of seeds) {
    const r = await page.eval(`window.__SP(${JSON.stringify([{ tag: "steady:veteran", persona: "steady", origin: "veteran", seed, home: homeOf(3) }])})`);
    const m = r[0].max;
    if (m >= 7) { vet.push({ seed, m }); console.log("VET " + seed + " max=" + m); }
  }
  console.log("== 老兵过 7 的种子：" + vet.map((v) => v.seed).join(","));
  for (const v of vet) {
    const out = await page.eval(`window.__SP(${JSON.stringify(cfgs.map((c) => Object.assign({ seed: v.seed }, c)))})`);
    const get = (t) => out.find((x) => x.tag === t);
    const top = Math.max(get("top:climber:farmer").max, get("top:climber:township").max, get("top:party:farmer").max, get("top:party:township").max);
    const wild = out.filter((x) => x.tag.indexOf("wild:") === 0);
    const wildMax = Math.max.apply(null, wild.map((x) => x.n));
    const wildAllEnd = wild.every((x) => !!x.ended);
    const steadyMin = Math.min.apply(null, out.filter((x) => x.tag.indexOf("steady:") === 0).map((x) => x.max));
    console.log(["SEED", v.seed, "vet=" + v.m, "top=" + top, "wildMaxY=" + wildMax, "wildAllEnd=" + wildAllEnd, "steadyMin=" + steadyMin].join(" ") +
      "  top:" + out.filter((x) => x.tag.indexOf("top:") === 0).map((x) => x.tag.slice(4) + "=" + x.max).join(","));
  }
}