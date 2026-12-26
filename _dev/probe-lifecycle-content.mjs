import { BROWSER_LIB_SRC, freshPage, saveEvidence } from "./lifecycle-shared.mjs";

const RUNS = [
  { persona: "balanced", origin: "township", seed: 71001, home: "P06" },
  { persona: "climber", origin: "county", seed: 71014, home: "P06" },
  { persona: "balanced", origin: "student", seed: 71002, home: "P06" },
  { persona: "steady", origin: "county", seed: 71005, home: "P06" },
  { persona: "climber", origin: "township", seed: 71003, home: "P06" },
  { persona: "steady", origin: "tech", seed: 71006, home: "P06" }
];

export default async function (page) {
  await freshPage(page);
  await page.eval("(" + BROWSER_LIB_SRC + ")()");
  const part = Number(process.env.LC_PART || 0);
  const mine = RUNS.filter((_, i) => i % 3 === part);
  const results = [];
  for (const cfg of mine) {
    const r = await page.eval(`(function(){
      var L = window.__LCLIB, cfg = ${JSON.stringify(cfg)};
      L.enter(cfg.seed ^ 0x51f15eed);
      try {
        L.resetSimCounters();
        startGame(cfg.origin, cfg.seed, cfg.home); simDrainUi();
        var startAbsY = absYear(), st = L.makeStepper(cfg.persona);
        var marks = [], lastAbsY = absYear(), guard = 0, newsSample = [];
        function snapshot(){
          var used = (typeof archUseTable === "function" && archUseTable()) ? archUseTable() : {};
          var archSeenKeys = Object.keys(used);
          var nonRepIds = {}; HISTORY_ARCHETYPES.forEach(function(a){ if (!a.repeat) nonRepIds[a.id] = 1; });
          var nonRepUsed = archSeenKeys.filter(function(id){ return !!nonRepIds[id]; }).length;
          var classicNonChain = EVENTS.filter(function(e){ return !e.chainOnly; });
          var classicPlayed = classicNonChain.filter(function(e){ return (G.evPlays && G.evPlays[e.id]) || (typeof hasContentSeen === "function" && hasContentSeen(e.id)); }).length;
          var archIdsPlayed = EVENTS.filter(function(e){}).length; // dummy 0
          marks.push({
            absY: absYear(), relY: G.year, age: G.age, rank: G.rank, ended: G.ended || null,
            classicPoolN: classicNonChain.length, classicPlayed: classicPlayed,
            archTotal: HISTORY_ARCHETYPES.length, archNonRepeatN: Object.keys(nonRepIds).length,
            archUsedDistinct: archSeenKeys.length, archNonRepeatUsed: nonRepUsed,
            evPlaysKeysN: Object.keys(G.evPlays || {}).length, firedN: (G.fired || []).length,
            newsTotalItems: G.news && G.news.items ? G.news.items.length : 0
          });
        }
        snapshot();
        while (G && !G.ended && (absYear() - startAbsY) < 45 && guard++ < 30000) {
          st.tick();
          var ay = absYear();
          if (ay !== lastAbsY) {
            // count genuinely new news items for the year that just completed (ay-1)
            var doneY = ay - 1;
            if ((doneY - startAbsY) === 5 || (doneY - startAbsY) === 15 || (doneY - startAbsY) === 30 || (doneY - startAbsY) === 40 || doneY === startAbsY + 1) {
              var items = (G.news && G.news.items) ? G.news.items : [];
              var k0 = items.length ? Object.keys(items[0]) : [];
              var yTitles = items.filter(function(it){ return (it.abs !== undefined ? it.abs : (it.year !== undefined ? it.year : it.y)) === doneY; }).map(function(it){ return String(it.title || it.t || ""); });
              var norm = yTitles.map(function(t){ return t.replace(/\\d+(\\.\\d+)?/g, "#"); });
              newsSample.push({ absY: doneY, itemKeys: k0, n: yTitles.length, uniqPct: yTitles.length ? Math.round(new Set(yTitles).size / yTitles.length * 1000) / 10 : 0, normUniqPct: yTitles.length ? Math.round(new Set(norm).size / norm.length * 1000) / 10 : 0, sample: yTitles.slice(0, 10) });
            }
            lastAbsY = ay;
            if ((ay - startAbsY) % 5 === 0) snapshot();
          }
        }
        snapshot();
        return { cfg: cfg, yearsSim: absYear() - startAbsY, ended: G.ended || null, marks: marks, newsSample: newsSample, startAbsY: startAbsY, archUseTableOnG: (function(){ for (var k in G) if (/arch/i.test(k)) {} return Object.keys(G).filter(function(k){ return /arch/i.test(k); }); })() };
      } finally { L.leave(); }
    })()`);
    results.push(r);
    const last = r.marks[r.marks.length - 1];
    console.log("CONTENT " + cfg.persona + "/" + cfg.origin + " yrs=" + r.yearsSim + " classic=" + last.classicPlayed + "/" + last.classicPoolN + " archUsed=" + last.archUsedDistinct + "/" + last.archTotal + " nonRepUsed=" + last.archNonRepeatUsed + "/" + last.archNonRepeatN);
  }
  saveEvidence("content-part" + part + ".json", { meta: { generatedAt: new Date().toISOString(), part: part }, runs: results });
  console.log("SUMMARY " + results.filter(r => !r.error).length + "/" + results.length);
}
