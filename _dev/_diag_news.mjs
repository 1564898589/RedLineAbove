const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const modes = [
    ["standard", null, null],
    ["dynasty", "dynasty", 2010],
    ["sandbox", "sandbox", 2025],
    ["term", "term", 2020]
  ];
  for (const [label, mk, ey] of modes) {
    const r = await page.eval(`(function(){
      try {
        localStorage.clear();
        if (${JSON.stringify(mk)}) startGame('county', 970001, 'P06', null, null, null, null, null, ${JSON.stringify(mk)}, ${ey || 0});
        else startGame('county', 970001, 'P06');
        G.queue = [];
        var W = HX.worldClock.ensure(G);
        Object.keys(W.watch || {}).forEach(function(k){ W.watch[k] = false; });
        var y0 = G.year, m0 = G.month;
        for (var i = 0; i < 15; i++) {
          G.queue = [];
          var s = HX.worldClock.step(G, 'month', { allowEnded: true });
          G.queue = [];
          if (!s || !s.ok || !s.advancedMo) break;
        }
        var N = G.news || { items: [] };
        var by = {};
        (N.items || []).forEach(function(x){ var k = x.year + '-' + x.month; by[k] = (by[k] || 0) + 1; });
        var recent = (N.items || []).slice(0, 8).map(function(x){ return x.year + '/' + x.month + ' ' + String(x.title).slice(0, 26); });
        return { mode: ${JSON.stringify(label)}, y0: y0, m0: m0, y: G.year, m: G.month, n: (N.items || []).length, by: by, recent: recent, lastMonth: N.lastMonth };
      } catch (e) { return { mode: ${JSON.stringify(label)}, err: String(e) }; }
    })()`);
    console.log(JSON.stringify(r));
  }
  return true;
}
