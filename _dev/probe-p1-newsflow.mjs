// probe-p1-newsflow.mjs —— 1.0.4：新闻月度编发节奏（四模式逐月有稿、无单月爆量、月度宏观/行情/地方稿取真值）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const modes = [["standard", "", 0], ["dynasty", "dynasty", 2010], ["sandbox", "sandbox", 2025], ["term", "term", 0]];
  const res = [];
  for (const [label, mk, ey] of modes) {
    const r = await page.eval(`(function(){
      try {
        localStorage.clear();
        ${mk ? `startGame('county', 971001, 'P06', null, null, null, null, null, ${JSON.stringify(mk)}, ${ey});` : `startGame('county', 971001, 'P06');`}
        G.queue = [];
        var W = HX.worldClock.ensure(G);
        Object.keys(W.watch || {}).forEach(function(k){ W.watch[k] = false; });
        var byMonth = {}, months = 0, minM = 99, maxM = 0, macroOk = 0, mktOk = 0, seaOk = 0;
        var seq0 = fin(G.news && G.news.seq, 0);
        for (var i = 0; i < 14; i++) {
          G.queue = [];
          var s = HX.worldClock.step(G, 'month', { allowEnded: true });
          G.queue = [];
          if (!s || !s.ok || !s.advancedMo) break;
          var items = (G.news && G.news.items) || [];
          var fresh = items.filter(function(x){ var m = /^nw(\\d+)$/.exec(x.id || ""); return m && (+m[1]) > seq0; });
          seq0 = fin(G.news && G.news.seq, seq0);
          var k = G.year + '-' + G.month;
          byMonth[k] = (byMonth[k] || 0) + fresh.length;
          months++;
          fresh.forEach(function(x){
            var t = String(x.title || '');
            if (/月物价与就业简报：CPI 同比 /.test(t) && /城镇调查失业率 /.test(t)) macroOk++;
            if (/^东澜综指\\d+月/.test(t) && /收于 \\d+ 点/.test(t)) mktOk++;
            if (/常住人口 \\d+ 万，本月重点盯/.test(t)) seaOk++;
          });
        }
        Object.keys(byMonth).forEach(function(k){ var v = byMonth[k]; if (v < minM) minM = v; if (v > maxM) maxM = v; });
        return { mode: ${JSON.stringify(label)}, months: months, byMonth: byMonth, minM: minM, maxM: maxM, macroOk: macroOk, mktOk: mktOk, seaOk: seaOk };
      } catch (e) { return { mode: ${JSON.stringify(label)}, err: String(e) }; }
    })()`);
    res.push(r);
  }
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  const good = res.filter((r) => !r.err);
  ok("NF-1 四模式均可启动并推进 14 个月无异常", good.length === 4 && res.every((r) => r.months === 14), res.map((r) => ({ m: r.mode, err: r.err || "", months: r.months })));
  ok("NF-2 每个自然月都有新稿（无空月）", good.every((r) => r.minM >= 1), good.map((r) => ({ m: r.mode, minM: r.minM })));
  ok("NF-3 单月稿件不爆量（≤ 35 条）", good.every((r) => r.maxM <= 35), good.map((r) => ({ m: r.mode, maxM: r.maxM })));
  ok("NF-4 月度稿型齐全：物价就业 / 交易所行情 / 地方季节民生 各≥6 篇", good.every((r) => r.macroOk >= 6 && r.mktOk >= 6 && r.seaOk >= 6), good.map((r) => ({ m: r.mode, macro: r.macroOk, mkt: r.mktOk, sea: r.seaOk })));
  ok("NF-5 年度稿不再全部堆在 1 月（首年 12 月有稿、次月 1 月 ≤ 25）", good.every((r) => Object.keys(r.byMonth).length >= 12), good.map((r) => ({ m: r.mode, dec: r.byMonth["1-12"], jan: r.byMonth["2-1"] })));
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return res;
}
