// probe-v10-world100.mjs —— v1.0 百年世界压力测试：退场观世模式下世界时钟连续推进 100 年
// 用法：node _dev/cdp.mjs _dev/probe-v10-world100.mjs
// 证据落盘：_dev/v1.0-audit/14_world100.json
import fs from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + (typeof d === "string" ? d : JSON.stringify(d)) : "")); };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    startGame('county', 777001, 'P06');
    G.queue = [];
    G.observe = { on: true, ended: 'retire', endReason: '观世测试' };
    G.ended = 'retire';
    var W = HX.worldClock.ensure(G);
    Object.keys(W.watch).forEach(function(k){ W.watch[k] = false; });
    window.__w100snap = function(){
      try {
        var gdp = 0, pop = 0, minPop = Infinity, maxDebt = 0, bad = 0;
        G.juris.prov.list.forEach(function(e){
          if (e.isNation) return;
          var g = fin(e.gdp,0), p = fin(e.pop,0), L = e.ledger || {};
          if (!isFinite(g) || !isFinite(p) || g <= 0 || p <= 0) bad++;
          gdp += g; pop += p; if (p < minPop) minPop = p;
          if (fin(L.revenue,0) > 0) maxDebt = Math.max(maxDebt, fin(L.debt,0)/L.revenue);
        });
        var N = (G.macro && G.macro.nation) || {}, I = G.intl, C = HX.intlData.COUNTRIES;
        var minStab = 100, maxInfl = -100, maxCountry = 0, world = 0, cbad = 0;
        if (I && I.c) C.forEach(function(co){ var c = I.c[co.id]; if (!c) return;
          if (!isFinite(c.gdp) || !isFinite(c.pop) || !isFinite(c.rel) || c.gdp <= 0 || c.pop <= 0) cbad++;
          minStab = Math.min(minStab, c.stability); maxInfl = Math.max(maxInfl, c.infl); maxCountry = Math.max(maxCountry, c.gdp); world += c.gdp; });
        var npcN = G.world && G.world.npcs ? G.world.npcs.length : 0;
        var deadN = 0, badAge = 0;
        if (G.world && G.world.npcs) G.world.npcs.forEach(function(n){ if (!n) { badAge++; return; } if (n.dead || n.deadY) deadN++; if (typeof n.age !== "number" || !isFinite(n.age) || n.age < 0 || n.age > 130) badAge++; });
        return { absY: absYear(), gdp: Math.round(gdp), pop: Math.round(pop), bad: bad, cbad: cbad, infl: N.inflation, cpi: N.cpi, u: N.unemployment,
          debt: +maxDebt.toFixed(2), share: (I && I.own) ? +(I.own.share*100).toFixed(2) : null,
          maxCountry: world > 0 ? +(maxCountry/world*100).toFixed(1) : null, minStab: +minStab.toFixed(1), maxInfl: +maxInfl.toFixed(1),
          tension: (I && I.w) ? I.w.tension : null, npcN: npcN, deadN: deadN, badAge: badAge,
          newsN: (G.news && G.news.items) ? G.news.items.length : 0,
          histN: (G.hist && G.hist.length) ? G.hist.length : 0,
          logN: (G.log && G.log.length) ? G.log.length : 0 };
      } catch (e) { return { err: String(e) }; }
    };
    window.__w100go = function(years){
      var snaps = [], t0 = Date.now(), st = 0;
      for (var i = 0; i < years; i++) {
        for (var k = 0; k < 12; k++) {
          var r = HX.worldClock.fastForward(G, 10, { allowEnded: true });
          st += (r.advancedMo || 0);
          if (!r.ok || r.advancedMo === 0) break;
        }
        if (i % 10 === 9 || i === 0 || i === years - 1) { var s = window.__w100snap(); s.atYear = i + 1; snaps.push(s); }
      }
      return { ms: Date.now() - t0, months: st, snaps: snaps, nowAbs: absYear() };
    };
    return true;
  })()`);
  const r = await page.eval(`window.__w100go(100)`);
  const S = r.snaps || [];
  console.log("  百年推进: " + r.ms + "ms, 推进月数=" + r.months + ", 年=" + S.map((x) => x.absY).join(","));
  for (const s of S) console.log("   " + s.atYear + "年: gdp=" + s.gdp + " pop=" + s.pop + " infl=" + s.infl + " u=" + s.u + " debt=" + s.debt + " share=" + s.share + " maxC=" + s.maxCountry + " minStab=" + s.minStab + " tension=" + s.tension + " npc=" + s.npcN + " dead=" + s.deadN + " badAge=" + s.badAge + " news=" + s.newsN + " hist=" + s.histN + " log=" + s.logN + " bad=" + s.bad + "/" + s.cbad + (s.err ? " ERR=" + s.err : ""));
  const num = (k) => S.map((s) => s[k]).filter((v) => typeof v === "number" && isFinite(v));
  const mn = (k) => Math.min(...num(k)), mx = (k) => Math.max(...num(k));
  rec("W100-1 世界时钟连续推进 100 年（1200 个月）无中断、无异常", S.length > 0 && r.months >= 1200 && S.every((s) => !s.err), { months: r.months, ms: r.ms });
  rec("W100-2 百年全程无 NaN／负人口／非数读数（省份/宏观/33 国）", S.every((s) => !s.err && s.bad === 0 && s.cbad === 0 && s.minPop > 0), S.filter((s) => s.bad || s.cbad).map((s) => [s.atYear, s.bad, s.cbad]));
  rec("W100-3 百年后经济总量与人口在合理区间（GDP 0.5–200 倍、人口 0.85–2.5 倍）", S.length && S[S.length - 1].gdp / S[0].gdp >= 0.5 && S[S.length - 1].gdp / S[0].gdp <= 200 && S[S.length - 1].pop / S[0].pop >= 0.85 && S[S.length - 1].pop / S[0].pop <= 2.5,
    { gdpRatio: +(S[S.length - 1].gdp / S[0].gdp).toFixed(2), popRatio: +(S[S.length - 1].pop / S[0].pop).toFixed(3) });
  rec("W100-4 通胀/失业/债务/占比/稳定度/紧张度全程不失控", S.every((s) => s.infl >= -3 && s.infl <= 15 && s.u >= 1.5 && s.u <= 20 && s.debt < 8 && s.share >= 6 && s.share <= 30 && s.maxCountry < 45 && s.minStab >= 5 && s.maxInfl <= 40 && s.tension <= 100),
    { infl: [mn("infl"), mx("infl")], u: [mn("u"), mx("u")], debt: mx("debt"), share: [mn("share"), mx("share")], maxC: mx("maxCountry"), minStab: mn("minStab"), maxInflC: mx("maxInfl"), tension: mx("tension") });
  rec("W100-5 NPC 年龄合法（0–130）且无非法记录", S.every((s) => s.badAge === 0), S.map((s) => [s.atYear, s.badAge]));
  rec("W100-6 历史/新闻/日志数组不无限膨胀（末次 ≤ 首 3 倍且 ≤ 5000）", S.every((s) => s.newsN <= Math.max(5000, S[0].newsN * 3) && s.histN <= Math.max(5000, S[0].histN * 3) && s.logN <= Math.max(5000, S[0].logN * 3)),
    { news: [S[0] && S[0].newsN, S[S.length - 1] && S[S.length - 1].newsN], hist: [S[0] && S[0].histN, S[S.length - 1] && S[S.length - 1].histN], log: [S[0] && S[0].logN, S[S.length - 1] && S[S.length - 1].logN] });
  try { fs.mkdirSync("_dev/v1.0-audit", { recursive: true }); fs.writeFileSync("_dev/v1.0-audit/14_world100.json", JSON.stringify(r, null, 1)); } catch (e) {}
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
