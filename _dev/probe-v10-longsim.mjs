// probe-v10-longsim.mjs —— v1.0 长期模拟验收：10/30/50/100 年世界与仕途稳定性
// 用法：node _dev/cdp.mjs _dev/probe-v10-longsim.mjs
// 证据落盘：_dev/v1.0-audit/14_longsim.json
import fs from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + (typeof d === "string" ? d : JSON.stringify(d)) : "")); };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function () {
    window.__V10 = []; var orig = simSnapshot;
    simSnapshot = function () {
      var r = orig(), x = {};
      try {
        var gdp = 0, pop = 0, minPop = Infinity, maxDebtRatio = 0, bad = 0;
        G.juris.prov.list.forEach(function (e) {
          if (e.isNation) return;
          var g = fin(e.gdp, 0), p = fin(e.pop, 0), L = e.ledger || {};
          if (!isFinite(g) || !isFinite(p) || g <= 0 || p <= 0) bad++;
          gdp += g; pop += p; if (p < minPop) minPop = p;
          if (fin(L.revenue, 0) > 0) maxDebtRatio = Math.max(maxDebtRatio, fin(L.debt, 0) / L.revenue);
        });
        var N = (G.macro && G.macro.nation) || {}, I = G.intl, W = I && I.w, o = I && I.own, C = HX.intlData.COUNTRIES;
        var minStab = 100, maxInfl = -100, maxCountry = 0, world = 0, cbad = 0;
        if (I && I.c) C.forEach(function (co) {
          var c = I.c[co.id]; if (!c) return;
          if (!isFinite(c.gdp) || !isFinite(c.pop) || !isFinite(c.rel) || c.gdp <= 0 || c.pop <= 0) cbad++;
          minStab = Math.min(minStab, c.stability); maxInfl = Math.max(maxInfl, c.infl); maxCountry = Math.max(maxCountry, c.gdp); world += c.gdp;
        });
        Object.keys(N).forEach(function (k) { if (typeof N[k] === "number" && !isFinite(N[k])) bad++; });
        x = { gdp: Math.round(gdp), pop: Math.round(pop), minPop: minPop === Infinity ? 0 : minPop, bad: bad, cbad: cbad, infl: N.inflation, cpi: N.cpi, u: N.unemployment,
          maxDebtRatio: +maxDebtRatio.toFixed(2), share: o ? +(o.share * 100).toFixed(2) : null, maxCountry: world > 0 ? +(maxCountry / world * 100).toFixed(1) : null,
          minStab: +minStab.toFixed(1), maxInfl: +maxInfl.toFixed(1), tension: W ? W.tension : null,
          stats: ["health", "integrity", "competence", "achievement", "trust", "popularity", "peers", "family"].map(function (k) { return G.stats[k]; }) };
      } catch (e) { x = { err: String(e) }; }
      r.x = x; window.__V10.push(r); return r;
    };
    window.__v10Run = function (years, opt) {
      window.__V10 = [];
      var t0 = Date.now();
      var rep = debugSimulateYears(years, opt);
      return { ms: Date.now() - t0, rep: { ended: rep.ended, rank: rep.rankEnd, stopped: rep.stopped, forced: rep.forced, flags: rep.flags, at: rep.at },
        rows: window.__V10.map(function (r) { return { y: r.y, rank: r.rank, age: r.age, x: r.x, econ: r.economy, fin: r.finance, debt: r.debt, pet: r.petition, sent: r.sentiment, disc: r.discipline, audit: r.audit }; }) };
    };
    return true;
  })()`);
  const plan = [
    { years: 10, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { years: 30, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { years: 30, opt: { persona: "steady", origin: "farmer", seed: 4242, home: "P11" } },
    { years: 50, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { years: 50, opt: { persona: "party", origin: "student", seed: 8888, home: "P11" } },
    { years: 100, opt: { persona: "steady", origin: "farmer", seed: 4242, home: "P11" } },
    { years: 100, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } }
  ];
  const out = [];
  for (const p of plan) {
    const r = await page.eval(`window.__v10Run(${p.years}, ${JSON.stringify(p.opt)})`);
    const rows = r.rows || [];
    const xs = rows.map((x) => x.x || {});
    const col = (k) => xs.map((x) => x[k]).filter((v) => typeof v === "number" && isFinite(v));
    const gdp0 = col("gdp")[0], gdp1 = col("gdp").slice(-1)[0], pop0 = col("pop")[0], pop1 = col("pop").slice(-1)[0];
    const statBad = rows.some((x) => x.x && x.x.stats && x.x.stats.some((v) => typeof v !== "number" || !isFinite(v) || v < -0.01 || v > 100.01));
    const econBad = rows.some((x) => ["econ", "fin", "debt", "pet", "sent", "disc", "audit"].some((k) => typeof x[k] !== "number" || !isFinite(x[k] || 0) || (x[k] || 0) < -0.01 || (x[k] || 0) > 100.01));
    const s = {
      years: p.years, opt: p.opt, ms: r.ms, n: rows.length, ended: r.rep.ended, rank: r.rep.rank, stopped: r.rep.stopped, at: r.rep.at,
      gdp0, gdp1, gdpRatio: gdp0 ? +(gdp1 / gdp0).toFixed(2) : null, pop0, pop1, popRatio: pop0 ? +(pop1 / pop0).toFixed(3) : null,
      badRows: rows.filter((x) => x.x && (x.x.bad || x.x.cbad || x.x.err)).length,
      minPop: Math.min(...col("minPop")),
      inflMin: Math.min(...col("infl")), inflMax: Math.max(...col("infl")), cpiMax: Math.max(...col("cpi")),
      uMin: Math.min(...col("u")), uMax: Math.max(...col("u")),
      debtRatioMax: Math.max(...col("maxDebtRatio")), share: [Math.min(...col("share")), Math.max(...col("share"))],
      maxCountry: Math.max(...col("maxCountry")), minStab: Math.min(...col("minStab")), maxInfl: Math.max(...col("maxInfl")),
      tensionMax: Math.max(...col("tension")), statBad, econBad
    };
    out.push(s);
    console.log(`  ${p.years}年 ${p.opt.persona}/${p.opt.origin}/${p.opt.seed}: ${r.ms}ms rows=${s.n} ended=${s.ended || "-"} rank=${s.rank} stopped=${s.stopped || "-"} gdp×${s.gdpRatio} pop×${s.popRatio} infl[${s.inflMin},${s.inflMax}] u[${s.uMin},${s.uMax}] debt≤${s.debtRatioMax} bad=${s.badRows}`);
  }
  const ok = (n, f, d) => rec(n, out.every(f), d);
  ok("V10-1 全部 7 组（10/30/50/100 年）跑完、无卡死无崩溃", (s) => s.stopped !== true && typeof s.rank === "number" && s.n > 0);
  ok("V10-2 全程无 NaN／负人口／非数读数（省份/宏观/33 国/属性/态势）", (s) => s.badRows === 0 && !s.statBad && !s.econBad && s.minPop > 0);
  ok("V10-3 通胀在 −3%–15%、CPI ≤ 500、失业率 1.5%–20%", (s) => s.inflMin >= -3 && s.inflMax <= 15 && s.cpiMax <= 500 && s.uMin >= 1.5 && s.uMax <= 20);
  ok("V10-4 省债/年收入 < 8、本国占比 6%–30%、单国占比 < 45%", (s) => s.debtRatioMax < 8 && s.share[0] >= 6 && s.share[1] <= 30 && s.maxCountry < 45);
  ok("V10-5 各国稳定度 ≥ 5、通胀 ≤ 40%、全球紧张度 ≤ 100", (s) => s.minStab >= 5 && s.maxInfl <= 40 && s.tensionMax <= 100);
  ok("V10-6 经济总量与人口不塌不爆（100 年内 GDP 0.5–80 倍、人口 0.85–2.2 倍）", (s) => s.gdp0 > 0 && s.gdpRatio >= 0.5 && s.gdpRatio <= 80 && s.popRatio >= 0.85 && s.popRatio <= 2.2);
  ok("V10-7 性能：100 年单局 ≤ 120 秒", (s) => s.years < 100 || s.ms <= 120000, out.filter((s) => s.years === 100).map((s) => s.ms));
  try { fs.mkdirSync("_dev/v1.0-audit", { recursive: true }); fs.writeFileSync("_dev/v1.0-audit/14_longsim.json", JSON.stringify(out, null, 1)); } catch (e) {}
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
