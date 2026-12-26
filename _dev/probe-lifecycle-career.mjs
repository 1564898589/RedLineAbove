import { BROWSER_LIB_SRC, freshPage, saveEvidence } from "./lifecycle-shared.mjs";

const CONFIGS = [
  { persona: "balanced", origin: "township", seed: 71001, home: "P06" },
  { persona: "balanced", origin: "student", seed: 71002, home: "P06" },
  { persona: "climber", origin: "township", seed: 71003, home: "P06" },
  { persona: "climber", origin: "connected", seed: 71004, home: "P06" },
  { persona: "steady", origin: "county", seed: 71005, home: "P06" },
  { persona: "steady", origin: "tech", seed: 71006, home: "P06" },
  { persona: "moneymachine", origin: "enterprise", seed: 71007, home: "P06" },
  { persona: "riskhungry", origin: "township", seed: 71008, home: "P06" },
  { persona: "cleankin", origin: "worker", seed: 71009, home: "P06" },
  { persona: "gov", origin: "township", seed: 71010, home: "P06" },
  { persona: "party", origin: "veteran", seed: 71011, home: "P06" },
  { persona: "idle", origin: "township", seed: 71012, home: "P06" },
  { persona: "balanced", origin: "farmer", seed: 71013, home: "P06" },
  { persona: "climber", origin: "county", seed: 71014, home: "P06" },
  { persona: "steady", origin: "township", seed: 71015, home: "P06" },
  { persona: "riskhungry", origin: "connected", seed: 71016, home: "P06" }
];

export default async function (page) {
  await freshPage(page);
  await page.eval("(" + BROWSER_LIB_SRC + ")()");
  const part = Number(process.env.LC_PART || 0);
  const mine = CONFIGS.filter((_, i) => i % 2 === part);
  const runs = [];
  for (const cfg of mine) {
    const r = await page.eval(`(function(){
      var L = window.__LCLIB, cfg = ${JSON.stringify(cfg)};
      var out = null;
      L.enter(cfg.seed ^ 0x5bd1e995);
      try {
        L.resetSimCounters();
        startGame(cfg.origin, cfg.seed, cfg.home);
        simDrainUi();
        var startAbsY = absYear(), maxYears = 60;
        var st = L.makeStepper(cfg.persona);
        var rows = [L.careerRow()], lastAbsY = absYear(), guard = 0, maxGuard = maxYears * 900 + 2000, stopReason = "";
        var maxAbsJump = 0, firstTier = {}, maxRankSeen = G.rank, eraSet = {};
        eraSet[curEra().id] = 1;
        while (G && !G.ended && (absYear() - startAbsY) < maxYears && guard < maxGuard) {
          var t = st.tick(); guard++;
          var ay = absYear();
          if (ay !== lastAbsY) {
            if (ay - lastAbsY > maxAbsJump) maxAbsJump = ay - lastAbsY;
            lastAbsY = ay; rows.push(L.careerRow()); eraSet[curEra().id] = 1;
          }
          if (G.rank > maxRankSeen) maxRankSeen = G.rank;
          var rk = ROLES[G.rank] ? ROLES[G.rank].tier : "";
          if (rk && !firstTier[rk]) firstTier[rk] = { absY: ay, age: G.age };
          if (t === "stuck") { stopReason = "stuck"; break; }
        }
        var fin = L.careerRow();
        if (rows.length && rows[rows.length - 1].absY === fin.absY) rows[rows.length - 1] = fin; else rows.push(fin);
        if (!stopReason) stopReason = G.ended ? "ended" : ((absYear() - startAbsY) >= maxYears ? "maxYears" : "guard");
        out = {
          cfg: cfg, build: GAME_BUILD, startAbsY: startAbsY, endAbsY: absYear(), yearsSim: absYear() - startAbsY,
          stopReason: stopReason, ended: G.ended || null, endReason: G.endReason || "", ageEnd: G.age, rankEnd: G.rank,
          maxRankSeen: maxRankSeen, firstTier: firstTier, eraIds: Object.keys(eraSet), maxAbsJump: maxAbsJump,
          yearEndCalls: L.yearEndCalls, startOfMonthCalls: L.startOfMonthCalls,
          annalsN: (G.annals || []).length, annalsOldestY: G.annals && G.annals[0] ? G.annals[0].y : null,
          evUnique: Object.keys(G.evPlays || {}).length, eventsTotalPlays: rows[rows.length - 1].evPlays,
          forced: st.forced, forcedIds: st.forcedIds, stEvents: st.events, guard: guard, repairs: st.repairs, rows: rows
        };
      } catch (e) {
        out = { cfg: cfg, error: (e && e.stack) ? String(e.stack).slice(0, 600) : String(e) };
      } finally {
        L.leave();
      }
      return out;
    })()`);
    runs.push(r);
    console.log("CAREER " + cfg.persona + "/" + cfg.origin + " years=" + r.yearsSim + " end=" + r.ended + " reason=" + r.stopReason + " maxRank=" + r.maxRankSeen + " ageEnd=" + r.ageEnd);
  }
  saveEvidence("career-part" + part + ".json", { meta: { generatedAt: new Date().toISOString(), part: part, test: "natural career without handover or test intervention" }, runs: runs });
  const ok = runs.filter(r => !r.error && r.maxAbsJump <= 1).length;
  console.log("SUMMARY " + ok + "/" + runs.length);
}
