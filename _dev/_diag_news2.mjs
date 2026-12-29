const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r = await page.eval(`(function(){
    startGame('county', 970011, 'P06'); G.queue = [];
    var W = HX.worldClock.ensure(G);
    Object.keys(W.watch || {}).forEach(function(k){ W.watch[k] = false; });
    var log = [], prev = 0;
    for (var i = 0; i < 15; i++) {
      G.queue = [];
      var s = HX.worldClock.step(G, 'month', { allowEnded: true });
      G.queue = [];
      var items = (G.news && G.news.items) || [];
      var fresh = items.slice(0, items.length - prev);
      var cats = {}; fresh.forEach(function(x){ cats[x.cat] = (cats[x.cat] || 0) + 1; });
      log.push({ i: i, y: G.year, m: G.month, add: fresh.length, cats: cats, t: fresh.slice(0, 2).map(function(x){ return x.year + '/' + x.month + ' ' + String(x.title).slice(0, 24); }) });
      prev = items.length;
    }
    return log;
  })()`);
  console.log(JSON.stringify(r));
  return r;
}
