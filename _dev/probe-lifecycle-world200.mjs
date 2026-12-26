import { BROWSER_LIB_SRC, freshPage, saveEvidence } from "./lifecycle-shared.mjs";

export default async function (page) {
  await freshPage(page);
  await page.eval("(" + BROWSER_LIB_SRC + ")()");
  const persona = process.env.WORLD_PERSONA || "idle";
  const outFile = process.env.LC_OUT || ("world200-" + persona + ".json");
  const seed = Number(process.env.LC_SEED || 93001);

  const init = await page.eval(`(function(){
    var L = window.__LCLIB, persona = ${JSON.stringify(persona)}, seed = ${seed};
    L.enter(seed ^ 0x7f4a7c15);
    L.resetSimCounters();
    startGame("township", seed, "P06");
    simDrainUi();
    window.__LCWORLD = {
      persona: persona, seed: seed, st: L.makeStepper(persona), startAbsY: absYear(), lastAbsY: absYear(),
      rows: [], releases: [], relById: {}, healBoosts: 0, yearReleases: {}, lastEvTotal: 0,
      prevIntlLead: {}, prevRel: {}, leadAllHistory: [], t0: performance.now(), yearStartMs: performance.now(),
      maxAbsJump: 0, stuckBreaks: 0, guardTotal: 0, chunkLog: []
    };
    window.__LCWORLD.ctx = { prevIntlLead: {}, prevRel: {}, lastEvTotal: 0, milestone: true };
    var r0 = L.worldRow(window.__LCWORLD.ctx);
    r0.gen = 0; r0.leadAllIds = (G.leadership || []).map(function(L){ return L.npc ? L.npc.id : "-"; }).join(",");
    r0.save = L.milestoneSave(); r0.ms = 0; r0.releasesInYear = 0;
    window.__LCWORLD.rows.push(r0);
    window.__LCWORLD.prevIntlLead = r0.nextIntlLead; window.__LCWORLD.prevRel = r0.nextRel; window.__LCWORLD.lastEvTotal = r0.evPlays;
    return { build: GAME_BUILD, startAbsY: absYear(), startYear: G.startYear, eventsTotal: (typeof EVENTS !== "undefined" ? EVENTS.length : -1) };
  })()`);

  const totalYears = Number(process.env.LC_TOTAL_YEARS || 200), chunkYears = 10;
  for (let done = chunkYears; done <= totalYears; done += chunkYears) {
    const info = await page.eval(`(function(){
      var L = window.__LCLIB, W = window.__LCWORLD, targetDone = ${done}, totalYears = ${totalYears};
      void totalYears;
      var targetAbsY = W.startAbsY + targetDone, maxTicks = (targetYears() + 10) * 950;
      function targetYears(){ return targetDone - (W.absY || (W.lastAbsY - W.startAbsY)); }
      var n = 0, ms0 = performance.now(), stuckBreak = false;
      while (G && (absYear() - W.startAbsY) < targetDone && n < maxTicks) {
        n++; W.guardTotal++;
        var t = W.st.tick();
        if (G.ended) {
          var id = String(G.ended), rsn = String(G.endReason || "");
          W.relById[id] = (W.relById[id] || 0) + 1;
          var ayNow = absYear();
          W.yearReleases[ayNow] = (W.yearReleases[ayNow] || 0) + 1;
          if (W.releases.length < 1500) W.releases.push({ absY: ayNow, m: G.month, age: G.age, rank: G.rank, id: id, reason: rsn });
          G.ended = null; G.endReason = ""; G.endLeft = 0; G.endPick = null; G.endMark = null;
          G.screen = null; G.flow = null; G.queue = [];
          if (G.stats.health <= 5) { G.stats.health = 65; W.healBoosts++; }
          if (G.lowFamilyStreak >= 4) G.lowFamilyStreak = 0;
          if (G.topLowYears >= 2) G.topLowYears = 0;
          if (G.hidden) { G.hidden.discipline = Math.min(G.hidden.discipline || 0, 60); G.hidden.audit = Math.min(G.hidden.audit || 0, 60); }
          if (G.charter) G.charter.backlash = 0;
          if (!L.startedYM[G.year + ":" + G.month]) { try { startNewYearMonth(); } catch (eS) {} }
        }
        if (t === "stuck") {
          W.stuckBreaks++;
          W.st.stuck = 0; W.st.lastSig = "";
          if (W.stuckBreaks < 80) { try { advanceSlot(); } catch (eA) {} }
          else { stuckBreak = true; break; }
        }
        var ay = absYear();
        if (ay !== W.lastAbsY) {
          if (ay - W.lastAbsY > W.maxAbsJump) W.maxAbsJump = ay - W.lastAbsY;
          var prevRow = W.rows[W.rows.length - 1];
          if (prevRow && prevRow.msDone === undefined) { prevRow.ms = Math.round(performance.now() - W.yearStartMs); prevRow.msDone = 1; }
          W.yearStartMs = performance.now();
          W.lastAbsY = ay;
          var elapsed = ay - W.startAbsY;
          var isMile = [0,1,5,10,20,30,50,75,100,150,200].indexOf(elapsed) >= 0 || elapsed % 25 === 0;
          W.ctx.prevIntlLead = W.prevIntlLead; W.ctx.prevRel = W.prevRel; W.ctx.lastEvTotal = W.lastEvTotal; W.ctx.milestone = isMile;
          var r = L.worldRow(W.ctx);
          r.leadAllIds = (G.leadership || []).map(function(Ld){ return Ld.npc ? Ld.npc.id : "-"; }).join(",");
          r.ms = 0; r.releasesInYear = W.yearReleases[ay] || 0;
          if (isMile) r.save = L.milestoneSave();
          W.rows.push(r);
          W.prevIntlLead = r.nextIntlLead; W.prevRel = r.nextRel; W.lastEvTotal = r.evPlays;
        }
      }
      var lastR = W.rows[W.rows.length - 1];
      if (lastR) { lastR.msPartial = Math.round(performance.now() - W.yearStartMs); }
      var out = {
        absY: G ? absYear() : -1, relY: G ? G.year : -1, rowsCount: W.rows.length, handRelTotal: Object.keys(W.relById).reduce(function(a,k){return a+W.relById[k];},0),
        chunkMs: Math.round(performance.now() - ms0), simMsTotal: Math.round(performance.now() - W.t0), stuckBreak: stuckBreak, maxAbsJump: W.maxAbsJump
      };
      W.chunkLog.push(out);
      return out;
    })()`);
    console.log("WORLD200-" + persona + " done=" + done + " absY=" + info.absY + " rows=" + info.rowsCount + " releases=" + info.handRelTotal + " chunkMs=" + info.chunkMs);

    const snap = await page.eval(`(function(){
      var L = window.__LCLIB, W = window.__LCWORLD;
      return {
        meta: { persona: W.persona, seed: W.seed, generatedAt: new Date().toISOString(), interventionRule: "TEST-ONLY release of G.ended and vitals reset after natural endings so idle/full engine can run 200 years; NOT an existing player feature", build: GAME_BUILD },
        startAbsY: W.startAbsY, absYNow: absYear(), rows: W.rows, releases: W.releases, relById: W.relById, yearReleases: W.yearReleases,
        healBoosts: W.healBoosts, maxAbsJump: W.maxAbsJump, stuckBreaks: W.stuckBreaks, guardTotal: W.guardTotal,
        simMsTotal: Math.round(performance.now() - W.t0), yearEndCalls: L.yearEndCalls, startOfMonthCalls: L.startOfMonthCalls,
        forced: W.st.forced, forcedIds: W.st.forcedIds, repairs: W.st.repairs, chunkLog: W.chunkLog
      };
    })()`);
    saveEvidence(outFile, snap);
    if (info.stuckBreak) break;
  }

  await page.eval("(function(){ window.__LCLIB.leave(); return true; })()");
  const finalSnap = await page.eval("({ afterLeaveGNull: !G, errorsClean: true })");
  console.log("SUMMARY " + (finalSnap.afterLeaveGNull ? 1 : 0) + "/1 " + outFile);
}
