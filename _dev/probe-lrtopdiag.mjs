// 顶层可达诊断：按全矩阵里那一局的（打法,出身,种子,省份）单跑一遍，逐年打出职级/年龄/属性与晋升被拒原因
// 用法：HX_BASE=... LR_CFG='{"persona":"party","origin":"farmer","seed":7777,"home":"P11"}' node _dev/cdp.mjs _dev/probe-lrtopdiag.mjs
export default async function (page) {
  const cfg = JSON.parse(process.env.LR_CFG || '{"persona":"party","origin":"farmer","seed":7777,"home":"P11"}');
  const YEARS = +(process.env.LR_YEARS || 40);
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function () {
    window.__LR = []; var orig = simSnapshot;
    simSnapshot = function () { var r = orig(), x = {}; try { x = { s: r.rank, age: r.age, st: G.stats, energy: G.energy, tenure: G.tenure, startAge: G.startAge }; } catch (e) {} r.x = x; window.__LR.push(r); return r; };
    window.__LRW = []; var opd = planDecision;
    planDecision = function (a) { var d = opd(a); try { window.__LRW.push([G.year, G.rank, d.action, d.why || "", d.rating || ""]); } catch (e) {} return d; };
    window.__LRD = function (years, opt) { window.__LR = []; window.__LRW = []; var rep = debugSimulateYears(years, opt); return { rep: { ended: rep.ended, rank: rep.rankEnd, stopped: rep.stopped, at: rep.at }, rows: window.__LR.map(function (r) { return { y: r.y, rank: r.rank, age: r.age, x: r.x }; }), why: window.__LRW }; };
    return true;
  })()`);
  const o = await page.eval(`window.__LRD(${YEARS}, ${JSON.stringify({ persona: cfg.persona, origin: cfg.origin, seed: cfg.seed, home: cfg.home })})`);
  console.log("== " + JSON.stringify(cfg) + " ended=" + o.rep.ended + " rankEnd=" + o.rep.rank + (o.rep.stopped ? " STOPPED@" + o.rep.at : ""));
  o.rows.forEach((r) => {
    const st = (r.x && r.x.st) || [];
    console.log([r.y, "rank=" + r.rank, "age=" + r.age, "ten=" + (r.x && r.x.tenure), "E=" + Math.round((r.x && r.x.energy) || 0),
      "ach=" + st[3], "trust=" + st[4], "integ=" + st[1], "comp=" + st[2], "peers=" + st[6]].join("  "));
  });
  const byRank = {};
  (o.why || []).forEach((w) => { const k = "r" + w[1] + ":" + (w[3] || w[2] || "stay"); byRank[k] = (byRank[k] || 0) + 1; });
  console.log("== 晋升判定分布：", JSON.stringify(byRank));
  const tail = (o.why || []).slice(-14);
  console.log("== 最后十四次判定：");
  tail.forEach((w) => console.log("   y" + w[0] + " rank" + w[1] + " " + w[2] + " " + w[3] + " " + w[4]));
}