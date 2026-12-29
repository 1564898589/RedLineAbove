// probe-p1-eraalign.mjs —— 1.0.4：时代方向（eraLine）与本届施政纲领主题/背景/界面是否对齐
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){try{G.observe={on:true};G.ended='retire';}catch(e){}return 1;})()");
  const r = await page.eval(`(function(){
    try {
      G.queue = [];
      var W = HX.worldClock.ensure(G);
      Object.keys(W.watch || {}).forEach(function (k) { W.watch[k] = false; });
      var ff = null, mo = 0;
      for (var yy = 0; yy < 24; yy++) { G.queue = []; ff = HX.worldClock.fastForward(G, 12, { allowEnded: true }); if (!ff || !ff.ok || !ff.advancedMo) break; mo += (ff.advancedMo || 0); }
      var P = G.policy || {};
      var terms = (P.terms || []);
      var out = { n: terms.length, rows: [], bad: [], ff: { ok: ff && ff.ok, mo: mo }, year: G.year, abs: absYear(), polTerms: (P.terms||[]).length, curIdx: P.curIdx };
      terms.forEach(function (t, i) {
        var prog = t.program || {};
        var t0 = (t.themes && t.themes[0]) || null;
        var era = prog.era || null;
        var row = { idx: t.idx, era: t.era || null, progEra: era ? era.id : null, fit: era ? era.fit : null,
          t0: t0 ? t0.id : null, t0fit: t0 ? !!t0.eraFit : null, promoted: t0 ? !!t0.eraPromoted : null,
          bgEra: /时代方向/.test(prog.background || ""), philEra: /时代方向/.test(prog.philosophy || ""),
          stratEra: /时代方向/.test(prog.strategy && prog.strategy.line || "") };
        out.rows.push(row);
        if (!era) out.bad.push("term" + t.idx + ": 无时代方向");
        if (era && t.era && era.id !== t.era) out.bad.push("term" + t.idx + ": 纲领记录时代与届记录不一致");
        if (!row.bgEra) out.bad.push("term" + t.idx + ": 背景未写时代方向");
        if (!row.philEra) out.bad.push("term" + t.idx + ": 发展理念未写时代方向");
        if (era && era.fit !== true) out.bad.push("term" + t.idx + ": 主线与时代方向不相合");
        if (t0 && !t0.eraFit) out.bad.push("term" + t.idx + ": 主线主题未获时代相合分");
      });
      out.fitMap = typeof ERA_THEME_FIT === "object" && !!ERA_THEME_FIT[Object.keys(ERA_THEME_FIT)[0]];
      out.eraLineN = (G.eraLine || []).length;
      /* 界面：政策屏显示「时代方向」一行 */
      var _sv = { ended: G.ended, ob: G.observe, sc: G.screen };
      try {
        G.ended = null; G.observe = { on: false }; G.screen = "policy";
        try { render(); } catch (e1) {}
        var app = document.getElementById("app");
        var txt = (app && app.innerText) || document.body.innerText || "";
        out.uiEraLine = txt.indexOf("时代方向") >= 0;
        out.uiBgLine = txt.indexOf("时代背景") >= 0;
        out.uiLen = txt.length;
      } finally {
        G.ended = _sv.ended; G.observe = _sv.ob; G.screen = _sv.sc;
        try { render(); } catch (e2) {}
      }
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/6"); return; }
  ok("EA-1 时代→主题相合表已就位（ERA_THEME_FIT）", r.fitMap === true, { fitMap: r.fitMap });
  ok("EA-2 推演期内至少经历 2 届班子且有施政纲领", r.n >= 2 && r.rows.length >= 2, { n: r.n, eraLineN: r.eraLineN, ff: r.ff, year: r.year, abs: r.abs, curIdx: r.curIdx });
  ok("EA-3 每届纲领都记录时代方向且与届记录一致", r.rows.every((x) => !!x.era && x.era === x.progEra), { bad: r.bad.slice(0, 5) });
  ok("EA-4 每届纲领主线与时代方向相合（相合分 + 置顶）", r.rows.every((x) => x.fit === true && x.t0fit === true), r.rows.map((x) => [x.idx, x.era, x.t0, x.fit, x.promoted]));
  ok("EA-5 纲领背景/理念/战略均写明时代方向", r.rows.every((x) => x.bgEra && x.philEra && x.stratEra), r.rows.map((x) => [x.idx, x.bgEra, x.philEra, x.stratEra]));
  ok("EA-6 政策屏同时显示「时代方向」与「时代背景」", r.uiEraLine === true && r.uiBgLine === true, { uiEraLine: r.uiEraLine, uiBgLine: r.uiBgLine });
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return r;
}
