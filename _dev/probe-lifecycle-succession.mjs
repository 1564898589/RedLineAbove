import { BROWSER_LIB_SRC, freshPage, saveEvidence } from "./lifecycle-shared.mjs";

const CHAINS = [
  { name: "ch0-balanced-nocult", persona: "balanced", origin: "township", seed: 82001, home: "P06", cult: false },
  { name: "ch1-balanced-cult", persona: "balanced", origin: "county", seed: 82002, home: "P06", cult: true },
  { name: "ch2-steady-cult", persona: "steady", origin: "township", seed: 82003, home: "P06", cult: true },
  { name: "ch3-climber-cult", persona: "climber", origin: "student", seed: 82004, home: "P06", cult: true }
];

export default async function (page) {
  await freshPage(page);
  await page.eval("(" + BROWSER_LIB_SRC + ")()");
  const part = Number(process.env.LC_PART || 0);
  const onlyEnv = process.env.LC_ONLY;
  const allIndexed = CHAINS.map((c, i) => ({ ...c, _i: i }));
  const mine = onlyEnv ? allIndexed.filter(c => onlyEnv.split(",").map(Number).includes(c._i)) : allIndexed.slice(part * 2, part * 2 + 2);
  const tag = onlyEnv ? ("only" + onlyEnv.replace(",", "_")) : ("part" + part);
  const noAdopt = process.env.LC_NO_ADOPT === "1";
  const livingHo = process.env.LC_LIVING_HANDOVER === "1";
  const results = [];

  for (const cfg0 of mine) {
    const cfg = Object.assign({}, cfg0, { noAdopt: noAdopt, livingHo: livingHo });
    let lastSnap = null;
    await page.eval(`(function(){
      var L = window.__LCLIB, cfg = ${JSON.stringify(cfg)};
      L.leave();
      L.enter(cfg.seed ^ 0x1234abcd);
      L.resetSimCounters();
      startGame(cfg.origin, cfg.seed, cfg.home);
      simDrainUi();
      var st = L.makeStepper(cfg.persona);
      var D = HX.succession.ensure(G);
      window.__LCHAIN = {
        cfg: cfg, st: st, startAbsY: absYear(), lastAbsY: absYear(), maxAbsJump: 0,
        rows: [L.careerRow()], gens: [], handovers: 0, adoptions: 0, cultCount: 0, lastCultYm: -999,
        assists: 0, stuckStops: 0, extinct: null, stopReason: "", relEndIds: {},
        t0: performance.now(), yearStartMs: performance.now(), maxRankAll: G.rank
      };
      window.__LCHAIN.rows[0].gen = D.gen;
      return true;
    })()`);

    const targetYears = 200;
    const chunkStep = 10;
    for (let target = chunkStep; target <= targetYears + chunkStep - 1; target += chunkStep) {
      const snap = lastSnap = await page.eval(`(function(){
        var L = window.__LCLIB, S = window.__LCHAIN, targetYears = ${target};
        function nowYm(){ return G.year * 12 + G.month; }
        function doHandover(){
          var D = HX.succession.ensure(G);
          var endId = String(G.ended || "handover"), endReason = String(G.endReason || "");
          S.relEndIds[endId] = (S.relEndIds[endId] || 0) + 1;
          var ks = HX.succession.listKids(G) || [];
          var best = null, quotes = [], errs = [];
          ks.forEach(function(k){
            var q = HX.succession.quote(G, k.idx);
            if (q && q.ok) { quotes.push(q); if (!best || (q.startRank - best.startRank) || (q.ability - best.ability) > 0) best = q; }
            else if (q) errs.push(q.err || "?");
          });
          var adopted = false, adoptErr = "";
          if (!best && !S.cfg.noAdopt) {
            var aq = HX.succession.adoptQuote(G);
            if (aq && aq.ok) {
              var ar = HX.succession.adoptClan(G);
              if (ar && ar.ok !== false) { adopted = true; S.adoptions++; var q2 = HX.succession.quote(G, G.fam.kids.length - 1); if (q2 && q2.ok) best = q2; else adoptErr = (q2 && q2.err) || "adopt quote failed"; }
              else adoptErr = (ar && (ar.err || ar.msg)) || "adoptClan failed";
            } else adoptErr = (aq && aq.err) || "adoptQuote failed";
          } else if (!best && S.cfg.noAdopt) adoptErr = "adopt disabled by LC_NO_ADOPT";
          if (!best) {
            S.extinct = { absY: absYear(), gen: D.gen, endId: endId, endReason: endReason, age: G.age, rank: G.rank, clanN: D.clanN, kidsBrief: ks.map(function(k){ return { age: k.age, alive: k.alive, inOffice: k.inOffice }; }), sampleErrs: errs.slice(0, 3), adoptErr: adoptErr };
            return false;
          }
          var prevInfo = { gen: D.gen, name: G.pcName, age: G.age, rank: G.rank, endId: endId, endReason: endReason, absY: absYear(), relY: G.year, clanNBefore: D.clanN, adopted: adopted };
          var sr = HX.succession.succeedWith(G, best.kidIdx);
          if (!sr || sr.ok === false) {
            S.extinct = { absY: absYear(), gen: D.gen, endId: endId, why: "succeedWith failed", detail: sr, clanN: D.clanN };
            return false;
          }
          S.handovers++;
          simDrainUi();
          var nd = HX.succession.ensure(G);
          S.gens.push({
            prev: prevInfo, newName: G.pcName, newAge: G.age, newRank: G.rank, newTitle: sr.title,
            absYAfter: absYear(), relYAfter: G.year, clanN: nd.clanN, ancestorsN: nd.ancestors.length,
            firedAfter: (G.fired || []).length, factsAfter: (G.facts || []).length, cdN: Object.keys(G.cd || {}).length,
            lowFamilyAfter: G.lowFamilyStreak || 0, nwAfter: sr.netWorth || 0, relScale: sr.relScale, trait: sr.trait
          });
          return true;
        }
        var maxTicks = targetYears * 900 + 3000, n = 0;
        while (G && !S.extinct && (absYear() - S.startAbsY) < targetYears && n < maxTicks) {
          n++;
          if (G.ended) { if (!doHandover()) break; continue; }
          if (S.cfg.cult && nowYm() - S.lastCultYm >= 4) {
            S.lastCultYm = nowYm();
            var lks = (HX.succession.listKids(G) || []).filter(function(k){ return k.alive && !k.inOffice; }).slice(0, 3);
            for (var li = 0; li < lks.length; li++) {
              var acts = ["study", "grass", "gov"];
              for (var ai = 0; ai < acts.length; ai++) {
                if (HX.succession.cultWhy(G, lks[li].idx, acts[ai]) === "") {
                  var cr = HX.succession.cultivate(G, lks[li].idx, acts[ai]);
                  if (cr && cr.ok) S.cultCount++;
                  break;
                }
              }
            }
          }
          var t = S.st.tick();
          if (G.ended) { if (!doHandover()) break; }
          if (!G.ended && S.cfg.livingHo && G.age >= 50 && S.rows.length % 2 === 0) {
            // Once per year-ish check: if an adult heir with better long-run setup exists, use real living handover
            if (nowYm() % 12 === 1 && (S.lastLivingCheckY || 0) !== G.year) {
              S.lastLivingCheckY = G.year;
              var lq = null;
              (HX.succession.listKids(G) || []).forEach(function(k){ if (k.inOffice || !k.alive) return; var q = HX.succession.quote(G, k.idx); if (q.ok && (!lq || q.startRank > lq.startRank || (q.startRank === lq.startRank && q.age >= 29 && q.age < (lq.bestAge||99)))) { lq = q; lq.bestAge = q.age; } });
              if (lq && lq.age >= 27) { if (!doHandover()) break; continue; }
            }
          }
          if (t === "stuck") {
            S.stuckStops++;
            S.st.stuck = 0; S.st.lastSig = "";
            if (S.assists < 40 && S.stuckStops < 30) { try { advanceSlot(); S.assists++; } catch (e) {} }
            else { S.stopReason = "stuck"; break; }
          }
          var ay = absYear();
          if (ay !== S.lastAbsY) {
            if (ay - S.lastAbsY > S.maxAbsJump) S.maxAbsJump = ay - S.lastAbsY;
            var prevR = S.rows[S.rows.length - 1];
            if (prevR && prevR.ms === undefined) prevR.ms = Math.round(performance.now() - S.yearStartMs);
            S.yearStartMs = performance.now();
            S.lastAbsY = ay;
            var r = L.careerRow(); r.gen = HX.succession.ensure(G).gen; r.clanN = HX.succession.ensure(G).clanN; r.ancestorsN = HX.succession.ensure(G).ancestors.length;
            S.rows.push(r);
            if (G.rank > S.maxRankAll) S.maxRankAll = G.rank;
          }
        }
        if (S.extinct) S.stopReason = "extinct";
        else if ((absYear() - S.startAbsY) >= targetYears) S.stopReason = "maxYears";
        else if (n >= maxTicks) S.stopReason = "ticklimit";
        var D = HX.succession.ensure(G);
        return {
          cfg: S.cfg, build: GAME_BUILD, startAbsY: S.startAbsY, endAbsY: absYear(), absYearsCovered: absYear() - S.startAbsY,
          handovers: S.handovers, adoptions: S.adoptions, cultCount: S.cultCount, assists: S.assists, stuckStops: S.stuckStops,
          extinct: S.extinct, stopReason: S.stopReason, maxAbsJump: S.maxAbsJump, maxRankAll: S.maxRankAll, relEndIds: S.relEndIds,
          gens: S.gens, rows: S.rows, genNow: D.gen, clanN: D.clanN, annalsN: (G.annals || []).length, annalsOldestY: G.annals && G.annals[0] ? G.annals[0].y : null,
          forced: S.st.forced, forcedIds: S.st.forcedIds, repairs: S.st.repairs, simMs: Math.round(performance.now() - S.t0),
          yearEndCalls: L.yearEndCalls, startOfMonthCalls: L.startOfMonthCalls
        };
      })()`);
      console.log("CHAIN " + cfg.name + " absY=" + snap.endAbsY + " covered=" + snap.absYearsCovered + " handovers=" + snap.handovers + " adoptions=" + snap.adoptions + " stop=" + snap.stopReason + (snap.extinct ? " extinctGen=" + snap.extinct.gen : ""));
      saveEvidence("succession-" + cfg.name + "-partial.json", { partialChain: snap });
      if (snap.stopReason !== "maxYears" && snap.stopReason !== "") break;
    }
    await page.eval("(function(){ if (window.__LCLIB) window.__LCLIB.leave(); return true; })()");
    results.push(lastSnap);
    saveEvidence("succession-chain-" + cfg.name + ".json", { meta: { generatedAt: new Date().toISOString(), tag: tag, rule: "pure game APIs only: HX.succession.quote/adoptClan/succeedWith/cultivate; zero manual G.ended resets" }, chain: lastSnap });
  }
  saveEvidence("succession-" + tag + ".json", { meta: { generatedAt: new Date().toISOString(), tag: tag, rule: "pure game APIs only: HX.succession.quote/adoptClan/succeedWith/cultivate; zero manual G.ended resets" }, chains: results });
  const ok = results.filter(r => !r.error && r.maxAbsJump <= 1).length;
  console.log("SUMMARY " + ok + "/" + results.length);
}
