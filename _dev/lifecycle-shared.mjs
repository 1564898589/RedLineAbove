import { writeFileSync, mkdirSync } from "node:fs";

export const BASE = "http://127.0.0.1:8780/index.html";

export async function freshPage(page, devMode = false) {
  const url = devMode ? BASE + "?dev=1" : BASE;
  await page.goto(url);
  await page.eval("localStorage.clear()");
  await page.goto(url);
  await page.eval("new Promise(r=>{if(document.readyState==='complete')r();else addEventListener('load',()=>r())})");
}

export function saveEvidence(fileName, data) {
  mkdirSync("_dev/lifecycle-evidence", { recursive: true });
  writeFileSync("_dev/lifecycle-evidence/" + fileName, JSON.stringify(data, null, 1), "utf8");
}

// Browser-side helper library (installed once per page, works with manual sandbox so long runs can be chunked across CDP eval calls).
export const BROWSER_LIB_SRC = `function(){
  if (window.__LCLIB) return true;
  var L = { sb: null, yearEndCalls: 0, startOfMonthCalls: 0, monthSeqLog: [], startedYM: {} };
  window.__LCLIB = L;

  L.enter = function (randSeed) {
    if (L.sb) return;
    var sb = {
      snapG: (typeof G !== "undefined" ? G : null),
      snapW: JSON.parse(JSON.stringify(WORLD)),
      origRender: render, origSave: save, origConfirm: window.confirm, origRandom: Math.random,
      origStartOfMonth: startOfMonth, origYearEnd: yearEnd,
      snapSlots: saveSlotSnapshots(),
      rs: (randSeed >>> 0) || 0x9E3779B9
    };
    L.sb = sb; L.yearEndCalls = 0; L.startOfMonthCalls = 0; L.monthSeqLog = []; L.startedYM = {};
    render = function(){};
    save = function(){};
    window.confirm = function(){ return true; };
    Math.random = function(){ var s = sb.rs; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; sb.rs = s >>> 0; return (s >>> 0) / 4294967296; };
    startOfMonth = function(){ L.startOfMonthCalls++; L.startedYM[G.year + ":" + G.month] = true; if (L.monthSeqLog.length < 60000) L.monthSeqLog.push(G.year + ":" + G.month); return sb.origStartOfMonth.apply(this, arguments); };
    yearEnd = function(){ L.yearEndCalls++; return sb.origYearEnd.apply(this, arguments); };
  };

  L.leave = function () {
    if (!L.sb) return;
    var sb = L.sb; L.sb = null;
    try { render = sb.origRender; save = sb.origSave; window.confirm = sb.origConfirm; Math.random = sb.origRandom; startOfMonth = sb.origStartOfMonth; yearEnd = sb.origYearEnd; } catch (e) {}
    try { G = sb.snapG; } catch (e) {}
    try { Object.keys(sb.snapW).forEach(function(k){ WORLD[k] = sb.snapW[k]; }); if (typeof rebuildPlaces === "function") rebuildPlaces(); } catch (e) {}
    try { saveSlotRestore(sb.snapSlots); } catch (e) {}
    try { render(); } catch (e) {}
  };

  L.setPersona = function (k) { _simPersona = SIM_PERSONAS[k] || SIM_PERSONAS.balanced; };
  L.resetSimCounters = function () { try { SIM_EV_SEEN = {}; SIM_ARCH_SEEN = {}; SIM_TALENTS = {}; } catch (e) {} };

  L.makeStepper = function (personaKey) {
    var st = { persona: personaKey, lastSig: "", stuck: 0, guard: 0, forced: 0, events: 0, forcedIds: [], repairs: {}, lastAuditSeq: -1 };
    L.setPersona(personaKey);
    st.tick = function () {
      st.guard++;
      L.setPersona(personaKey);
      simLocalEnv();
      try {
        var au = G.stateAudit;
        if (au && au.seq !== st.lastAuditSeq) {
          st.lastAuditSeq = au.seq;
          (au.repairs || []).forEach(function (r) { var k = String(r).replace(/\\d+/g, "#"); st.repairs[k] = (st.repairs[k] || 0) + 1; });
        }
      } catch (e) {}
      var sig = [G.year, G.month, G.sched.cur, G.queue.length, simHeadKey(G.queue[0]), G.screen || "", G.pendingBudget ? 1 : 0, G.meetState ? G.meetState.phase : "",
        G.elect && G.elect.st ? (G.elect.st.phase + ":" + G.elect.st.visits) : ""].join("|");
      if (G.queue && G.queue.length) {
        if (st.stuck >= 4) { if (st.forcedIds.length < 14) st.forcedIds.push(simHeadKey(G.queue[0]) + "@" + G.year + "/" + G.month + "/" + G.sched.cur); G.queue.shift(); st.forced++; }
        else if (simCloseHead()) st.events++;
      } else if (G.screen) {
        if (G.screen === "meetpick") { var c0 = G.sched.cur; closeScreen(); openMeeting(meetingAvailable()[0]); if (G.screen !== "meeting" && G.sched.cur === c0) advanceSlot(); }
        else if (G.screen === "meeting") simMeetDrive();
        else if (G.screen === "election") simElectDrive();
        else if (G.screen === "budget") closeBudget();
        else { G.screen = null; G.flow = null; }
      } else if (G.pendingBudget) {
        if (!G.budget) G.budget = initBudget(); simBudgetFill(); confirmBudget();
      } else {
        if (G.rank >= 12 && G.rank < 14 && G.tenure >= BAL.termAskTenure && G.age <= promoAgeCapFor(G.rank, 100)) {
          var ew = (typeof exitWindow === "function") ? exitWindow() : null; if (ew && ew.renew) renewTerm();
        }
        if (G.sched.cur >= 12) { advanceMonth(); }
        else if (simAdminDrive()) { advanceSlot(); }
        else if (!simStepAction()) { advanceSlot(); }
        if (G.sched.cur >= 12 && !G.queue.length && !G.pendingBudget) advanceMonth();
      }
      if (sig === st.lastSig) st.stuck++; else { st.stuck = 0; st.lastSig = sig; }
      return st.stuck >= 9 ? "stuck" : "";
    };
    st.stepUntilYear = function (targetRelYear, maxTicks, onEnded) {
      var lim = maxTicks || 6000, n = 0, reason = "target";
      while (G && G.year < targetRelYear && n < lim) {
        n++;
        var t = st.tick();
        if (G.ended && onEnded) onEnded();
        if (t === "stuck") { reason = "stuck"; break; }
        if (G.ended) { reason = "ended"; break; }
      }
      if (n >= lim) reason = "ticklimit";
      return { reason: reason, ticks: n, year: G ? G.year : -1, absY: G ? absYear() : -1, ended: G ? (G.ended || null) : "noG" };
    };
    return st;
  };

  L.careerRow = function () {
    var nw = 0; try { nw = HX.wealth && HX.wealth.netWorth ? Math.round(HX.wealth.netWorth(G)) : 0; } catch (e) {}
    var evTotal = 0, evPl = G.evPlays || {}; Object.keys(evPl).forEach(function(k){ evTotal += evPl[k] || 0; });
    return {
      absY: absYear(), relY: G.year, m: G.month, age: G.age, rank: G.rank, title: (typeof titleOf === "function" ? titleOf(G.rank) : (ROLES[G.rank] && ROLES[G.rank].title) || ""),
      tier: ROLES[G.rank] ? ROLES[G.rank].tier : "", tenure: G.tenure, stall: G.stall || 0, demoteCount: G.demoteCount || 0,
      hp: G.stats.health, integ: G.stats.integrity, comp: G.stats.competence, ach: G.stats.achievement, fam: G.stats.family, pop: G.stats.popularity, peers: G.stats.peers, trust: G.stats.trust,
      disc: Math.round(G.hidden.discipline || 0), audit: Math.round(G.hidden.audit || 0),
      nw: nw, kidsN: (G.fam && G.fam.kids ? G.fam.kids.length : 0), kidsAdult22: (G.fam && G.fam.kids ? G.fam.kids.filter(function(k){ return k && k.age >= 22; }).length : 0),
      kidsBrief: (G.fam && G.fam.kids ? G.fam.kids.map(function(k){ return { age: k.age, alive: k.alive !== false, inOffice: !!k.inOffice }; }) : []),
      evUnique: Object.keys(evPl).length, evPlays: evTotal, factsN: (G.facts || []).length, firedN: (G.fired || []).length,
      annalsN: (G.annals || []).length, annalsOldestY: G.annals && G.annals[0] ? G.annals[0].y : null,
      newsSeq: G.news ? G.news.seq : 0, eraId: curEra().id,
      ended: G.ended ? String(G.ended) : null, endReason: G.ended ? G.endReason : "",
      leEnds: null
    };
  };

  L.worldRow = function (ctx) {
    var list = (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function(x){ return !x.isNation; });
    var pGdp = 0, pPop = 0, maxDebt = 0, minP = Infinity, maxP = -Infinity, entN = 0, entActive = 0, entStatus = {}, fFounded = 0, fClosed = 0, nanN = 0;
    list.forEach(function(e){
      var g = Number(e.gdp), p = Number(e.pop);
      if (!isFinite(g) || !isFinite(p)) nanN++; else { pGdp += g; pPop += p; if (g < minP) minP = g; if (g > maxP) maxP = g; }
      var lg = e.ledger || {};
      var dr = lg.debtRatio !== undefined ? Number(lg.debtRatio) : (Number(lg.debt) || 0) / Math.max(1, Number(lg.revenue) || 1);
      if (isFinite(dr) && dr > maxDebt) maxDebt = dr;
      fFounded += Number(lg.founded) || 0; fClosed += Number(lg.closed) || 0;
      (e.enterprises || []).forEach(function(en){ entN++; var st = en.status || "?"; entStatus[st] = (entStatus[st] || 0) + 1; if (st === "active") entActive++; });
    });
    var nps = (G.world && G.world.npcs) || [], alive = 0, dead = 0, retAlive = 0, act = 0, ret90 = 0, over95 = 0, youngAct = 0, ageSumAct = 0, removed = 0, invest = 0;
    var facC = {};
    nps.forEach(function(p){ if (!p) return; if (!p.alive) { dead++; return; } alive++; if (p.status === "retire") { retAlive++; if (p.age >= 90) ret90++; } else if (p.status === "active") { act++; ageSumAct += (p.age || 0); if (p.age < 35) youngAct++; if (p.faction) facC[p.faction] = (facC[p.faction] || 0) + 1; } else if (p.status === "removed") removed++; else if (p.status === "investigate") invest++; if (p.age >= 95) over95++; });
    var facN = Object.keys(facC).length, facMax = 0; Object.keys(facC).forEach(function(k){ if (facC[k] > facMax) facMax = facC[k]; });
    var mn = G.macro && G.macro.nation || {};
    ["gdp","cpi","inflation","unemployment","exports","imports"].forEach(function(k){ if (mn[k] !== undefined && !isFinite(Number(mn[k]))) nanN++; });
    try { if (HX.intlSim && HX.intlSim.ensure) HX.intlSim.ensure(G); } catch (eI) {}
    var IC = (G.intl && G.intl.c) || {}, IW = (G.intl && G.intl.w) || {};
    var C = HX.intlData && HX.intlData.COUNTRIES || [], wGdp = 0, wMin = Infinity, wMax = -Infinity, lChg = 0, stabMin = 100, stabMax = 0;
    var prevLead = (ctx && ctx.prevIntlLead) || {}, ctxNextLead = {};
    C.forEach(function(c){ var ic = IC[c.id]; if (!ic) return; wGdp += Number(ic.gdp) || 0; if (ic.gdp < wMin) wMin = ic.gdp; if (ic.gdp > wMax) wMax = ic.gdp; if (ic.stability < stabMin) stabMin = ic.stability; if (ic.stability > stabMax) stabMax = ic.stability; var ls = String(ic.leadN || ic.lead || ""); if (prevLead[c.id] && prevLead[c.id] !== ls) lChg++; ctxNextLead[c.id] = ls; });
    var warsOn = 0, warObjs = 0, relSum = 0, relAbsD = 0, prevRel = (ctx && ctx.prevRel) || {}, nextRel = {};
    var pk = (G.intl && G.intl.p) || {};
    Object.keys(pk).forEach(function(k){ var p = pk[k]; if (!p) return; if (p.war) warObjs++; if (p.war && p.war.on) warsOn++; var r = Number(p.rel) || 0; relSum += r; nextRel[k] = r; if (prevRel[k] !== undefined) relAbsD += Math.abs(r - prevRel[k]); });
    var leadArr = G.leadership || [], leadVac = 0, leadAct = 0, topLeadIds = [];
    leadArr.forEach(function(L, i){ if (!L.npc) leadVac++; else { if (L.acting) leadAct++; if (i < 6) topLeadIds.push(L.npc.id); } });
    var stS = G.stock || {}, delisted = 0; Object.keys(stS.status || {}).forEach(function(k){ if (stS.status[k] === "delisted") delisted++; });
    var evPl = G.evPlays || {}, evTotal = 0; Object.keys(evPl).forEach(function(k){ evTotal += evPl[k] || 0; });
    var A = G.worldArc || {};
    var ev = (typeof eraSlotOf === "function" && typeof eraTermOf === "function") ? eraSlotOf(eraTermOf(absYear())) : curEra();
    var topKeys = [];
    if (ctx && ctx.milestone) {
      Object.keys(G).forEach(function(k){ try { var v = G[k]; if (v && typeof v === "object") topKeys.push({ k: k, n: JSON.stringify(v).length }); } catch (e) {} });
      topKeys.sort(function(a,b){ return b.n - a.n; });
    }
    var out = {
      absY: absYear(), relY: G.year, m: G.month, age: G.age, rank: G.rank, eraId: ev.id, eraSpan: ev.span, eraUnwritten: !!ev.unwritten, eraTerm: (typeof eraTermOf === "function" ? eraTermOf(absYear()) : -1),
      npcTotal: nps.length, npcAlive: alive, npcDead: dead, npcRetAlive: retAlive, npcRet90: ret90, npcOver95: over95, npcAct: act, npcYoungAct: youngAct, npcMeanActAge: act ? Math.round(ageSumAct / act * 10) / 10 : 0, npcRemoved: removed, npcInvest: invest, facN: facN, facMaxShare: act ? Math.round(facMax / act * 1000) / 1000 : 0,
      leadN: leadArr.length, leadVac: leadVac, leadAct: leadAct, topLeadIds: topLeadIds.join(","),
      pGdp: Math.round(pGdp * 10) / 10, pPop: Math.round(pPop * 10) / 10, pGdpRatio: isFinite(minP) && minP > 0 ? Math.round(maxP / minP * 10) / 10 : -1, maxDebt: Math.round(maxDebt * 100) / 100,
      entN: entN, entActive: entActive, entStatus: entStatus, fFounded: fFounded, fClosed: fClosed,
      mGdp: mn.gdp, mCpi: mn.cpi, mInfl: mn.inflation, mUnemp: mn.unemployment, mExp: mn.exports, mImp: mn.imports,
      stockIdx: stS.idx, stockListed: (stS.listed || []).length, stockDelisted: delisted,
      wGdp: Math.round(wGdp), wGdpRatio: isFinite(wMin) && wMin > 0 ? Math.round(wMax / wMin * 10) / 10 : -1, warsOn: warsOn, warObjs: warObjs, tension: IW.tension, oil: IW.oil, intlRelMean: Math.round(relSum / Math.max(1, Object.keys(pk).length)), intlRelAbsD: Math.round(relAbsD), intlLeaderChg: lChg, stabMin: stabMin, stabMax: stabMax,
      annalsN: (G.annals || []).length, annalsOldestY: G.annals && G.annals[0] ? G.annals[0].y : null,
      newsN: G.news && G.news.items ? G.news.items.length : 0, newsSeq: G.news ? G.news.seq : 0,
      newsTitles: G.news && G.news.items ? G.news.items.slice(0, 20).map(function(x){ return String(x.title || x.t || ""); }) : [],
      evUnique: Object.keys(evPl).length, evPlays: evTotal, evPlaysY: evTotal - ((ctx && ctx.lastEvTotal) || 0), archUnique: Object.keys(typeof SIM_ARCH_SEEN !== "undefined" ? SIM_ARCH_SEEN : {}).length,
      factsN: (G.facts || []).length, firedN: (G.fired || []).length, histN: (G.history || []).length, cdN: Object.keys(G.cd || {}).length,
      waPeople: A.people ? Object.keys(A.people).length : 0, waNews: A.news ? A.news.length : 0, waPending: A.pending ? A.pending.length : 0,
      nanN: nanN, topKeys: topKeys.slice(0, 6),
      nextIntlLead: ctxNextLead, nextRel: nextRel
    };
    return out;
  };
  L.milestoneSave = function () {
    var t0 = performance.now(), rawLen = 0, packedLen = 0, packedMs = 0, quotaOk = false, quotaErr = "", slotWriteOk = false, slotWriteErr = "", slotKeyUsed = "";
    try { rawLen = JSON.stringify(G).length; } catch (e) { rawLen = -1; }
    var t1 = performance.now();
    var txt = grabSaveText(G);
    packedMs = Math.round(performance.now() - t1); packedLen = txt ? txt.length : -1;
    var probeK = "__lc_quota_probe__";
    try { localStorage.setItem(probeK, txt); quotaOk = true; localStorage.removeItem(probeK); }
    catch (e) { quotaErr = (e && e.name) || String(e); try { localStorage.removeItem(probeK); } catch (e2) {} }
    try { var sk = slotKey(3); slotKeyUsed = sk; var before = localStorage.getItem(sk); localStorage.setItem(sk, txt); slotWriteOk = (localStorage.getItem(sk) === txt); if (before === null) localStorage.removeItem(sk); else localStorage.setItem(sk, before); }
    catch (e) { slotWriteErr = (e && e.name) || String(e); }
    return { rawJsonLen: rawLen, packedLen: packedLen, packMs: packedMs, measureMs: Math.round(performance.now() - t0), quotaOk: quotaOk, quotaErr: quotaErr, slot3WriteOk: slotWriteOk, slot3WriteErr: slotWriteErr };
  };
  return true;
}`;
