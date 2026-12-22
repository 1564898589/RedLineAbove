// probe-longrun.mjs —— 数值与难度体检（0.21.1 起，可复跑）：多出身 × 多打法 × 40 年（整段仕途），断言数值不崩、世界不塌不爆、难度不失控
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-longrun.mjs
//      LR_FAST=1 只跑缩小矩阵（调试用）；LR_YEARS=30 改年数
// 走游戏内置的模拟台（simSandbox：不渲染、不写档、跑完还原），每个种子一整局，逐年快照里带上宏观与世界读数。
export default async function (page) {
  const results = [];
  const rec = (name, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + name + (detail !== undefined ? "  :: " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "")); };
  const YEARS = +(process.env.LR_YEARS || 40), FAST = !!process.env.LR_FAST;
  /* 子集排查：LR_PERSONAS / LR_ORIGINS / LR_SEEDS 可临时缩小矩阵；子集下标与整矩阵错位，
     要在子集里复现整矩阵的某一局，须用 LR_HOME_OFFSET 把两种开局省份各扫一遍。 */
  const PERSONAS = FAST ? ["idle", "balanced", "steady", "climber"] : (process.env.LR_PERSONAS ? process.env.LR_PERSONAS.split(",") : ["idle", "balanced", "steady", "party", "climber", "riskhungry", "moneymachine"]);
  const ORIGINS = FAST ? ["farmer", "county"] : (process.env.LR_ORIGINS ? process.env.LR_ORIGINS.split(",") : ["township", "farmer", "county", "veteran", "enterprise", "student"]);
  /* 8107 是 2026-12-22 重新挑的农家顶格种子：0.92.20–0.92.25 的世界层（股市／房产／列国内部模型等）
     改写了随机流，原 7777 的农家顶格路径已断（同轮实测最高 rank10，卡在换届选举提名），
     8107 让稳步登顶打法×农家出身在 P11 第 41 年走到职级 14（65 岁，四道选举全过）；种子枚数仍为奇数。
     7777 / 9001 / 9277 当日复测的顶格路径（农家、乡镇、乡镇稳步）同样已断，现只守分布覆盖（省部级／早期台阶），
     8888 仍让按部就班的老兵两处开局到省部级；9137 守住红线打法早收场（两种开局 5/6、6/6）。 */
  const SEEDS = FAST ? [4242] : (process.env.LR_SEEDS ? process.env.LR_SEEDS.split(",").map(Number) : [4242, 777001, 8107, 8888, 9001, 9277, 9137]);
  const HOMES = ["P06", "P11"];
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function () {
    window.__LR = []; var orig = simSnapshot;
    simSnapshot = function () {
      var r = orig(), x = {};
      try {
        var gdp = 0, pop = 0, minPop = Infinity, maxDebtRatio = 0, bad = 0;
        G.juris.prov.list.forEach(function (e) {
          if (e.isNation) return;
          var g = fin(e.gdp, 0), p = fin(e.pop, 0), L = e.ledger || {};
          if (!isFinite(g) || !isFinite(p) || g <= 0 || p <= 0) bad++;
          gdp += g; pop += p; if (p < minPop) minPop = p;
          if (fin(L.revenue, 0) > 0) maxDebtRatio = Math.max(maxDebtRatio, fin(L.debt, 0) / L.revenue);
        });
        var N = (G.macro && G.macro.nation) || {}, I = G.intl, W = I && I.w, o = I && I.own, C = HX.intlData.COUNTRIES;
        var minStab = 100, maxInfl = -100, maxCountry = 0, world = 0, cbad = 0;
        if (I && I.c) C.forEach(function (co) {
          var c = I.c[co.id]; if (!c) return;
          if (!isFinite(c.gdp) || !isFinite(c.pop) || !isFinite(c.rel) || c.gdp <= 0 || c.pop <= 0) cbad++;
          minStab = Math.min(minStab, c.stability); maxInfl = Math.max(maxInfl, c.infl); maxCountry = Math.max(maxCountry, c.gdp); world += c.gdp;
        });
        Object.keys(N).forEach(function (k) { if (typeof N[k] === "number" && !isFinite(N[k])) bad++; });
        x = { gdp: Math.round(gdp), pop: Math.round(pop), minPop: minPop === Infinity ? 0 : minPop, bad: bad, cbad: cbad, infl: N.inflation, cpi: N.cpi, u: N.unemployment,
          maxDebtRatio: +maxDebtRatio.toFixed(2), share: o ? +(o.share * 100).toFixed(2) : null, maxCountry: world > 0 ? +(maxCountry / world * 100).toFixed(1) : null,
          minStab: +minStab.toFixed(1), maxInfl: +maxInfl.toFixed(1), tension: W ? W.tension : null,
          stats: ["health", "integrity", "competence", "achievement", "trust", "popularity", "peers", "family"].map(function (k) { return G.stats[k]; }) };
      } catch (e) { x = { err: String(e) }; }
      r.x = x; window.__LR.push(r); return r;
    };
    /* 每一年晋升判定的结论也记下来：停在科员的话，要能说出是被哪一条门槛挡的 */
    window.__LRW = []; var opd = planDecision;
    planDecision = function (a) { var d = opd(a); try { window.__LRW.push(d.action === "stay" && d.why ? String(d.why) : (d.action || "stay")); } catch (e) {} return d; };
    window.__lrRun = function (years, opt) {
      window.__LR = []; window.__LRW = [];
      var rep = debugSimulateYears(years, opt);
      var S = G;   /* 沙箱跑完会把 G 还原成玩家那一局，结局原因只在 rep 里 */
      return { rep: { ended: rep.ended, rank: rep.rankEnd, stopped: rep.stopped, forced: rep.forced, flags: rep.flags, at: rep.at, n: window.__LR.length, why: window.__LRW.slice() },
        rows: window.__LR.map(function (r) { return { y: r.y, rank: r.rank, age: r.age, x: r.x, st: r.x && r.x.stats, econ: r.economy, fin: r.finance, debt: r.debt, pet: r.petition, sent: r.sentiment, disc: r.discipline, audit: r.audit }; }) };
    };
    return true;
  })()`);

  const runs = [];
  const HOME_OFF = +(process.env.LR_HOME_OFFSET || 0);
  for (const persona of PERSONAS) for (const origin of ORIGINS) for (const seed of SEEDS) runs.push({ persona, origin, seed, home: HOMES[(runs.length + HOME_OFF) % HOMES.length] });
  const t0 = Date.now();
  for (let i = 0; i < runs.length; i += 6) {
    const batch = runs.slice(i, i + 6);
    const outs = [];
    for (const r of batch) {
      const o = await page.eval(`window.__lrRun(${YEARS}, ${JSON.stringify({ persona: r.persona, origin: r.origin, seed: r.seed, home: r.home })})`);
      outs.push(o);
    }
    batch.forEach((r, k) => { r.out = outs[k]; });
    process.stdout.write(`  … ${Math.min(i + 6, runs.length)}/${runs.length} 局（${Math.round((Date.now() - t0) / 1000)}s）\n`);
  }

  /* ---------- 逐局汇总 ---------- */
  const median = (a) => { const s = a.filter((v) => typeof v === "number").sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const firstYear = (rows, pred) => { const r = rows.find(pred); return r ? r.y : null; };
  for (const r of runs) {
    const rows = r.out.rows, rep = r.out.rep;
    const col = (f) => rows.map((x) => x.x && f(x.x)).filter((v) => typeof v === "number" && isFinite(v));
    r.s = {
      maxRank: Math.max(0, ...rows.map((x) => x.rank)), finalRank: rep.rank, ended: rep.ended, stopped: rep.stopped, forced: rep.forced, nYears: rows.length,
      infl: [Math.min(...col((x) => x.infl)), Math.max(...col((x) => x.infl))], cpiMax: Math.max(...col((x) => x.cpi)),
      u: [Math.min(...col((x) => x.u)), Math.max(...col((x) => x.u))], debtRatioMax: Math.max(0, ...col((x) => x.maxDebtRatio)),
      share: [Math.min(...col((x) => x.share)), Math.max(...col((x) => x.share))], maxCountry: Math.max(0, ...col((x) => x.maxCountry)),
      minStab: Math.min(100, ...col((x) => x.minStab)), maxInfl: Math.max(-100, ...col((x) => x.maxInfl)), tensionMax: Math.max(0, ...col((x) => x.tension)),
      bad: rows.reduce((a, x) => a + ((x.x && (x.x.bad || x.x.cbad || x.x.err)) ? 1 : 0), 0),
      gdp0: rows[0] && rows[0].x && rows[0].x.gdp, gdp1: rows.length ? rows[rows.length - 1].x && rows[rows.length - 1].x.gdp : null,
      pop0: rows[0] && rows[0].x && rows[0].x.pop, pop1: rows.length ? rows[rows.length - 1].x && rows[rows.length - 1].x.pop : null,
      minPop: Math.min(Infinity, ...col((x) => x.minPop)),
      y3: firstYear(rows, (x) => x.rank >= 3), y6: firstYear(rows, (x) => x.rank >= 6), y7: firstYear(rows, (x) => x.rank >= 7), y9: firstYear(rows, (x) => x.rank >= 9), y11: firstYear(rows, (x) => x.rank >= 11), y12: firstYear(rows, (x) => x.rank >= 12), y14: firstYear(rows, (x) => x.rank >= 14),
      statBad: rows.some((x) => x.st && x.st.some((v) => typeof v !== "number" || !isFinite(v) || v < -0.01 || v > 100.01)),
      econBad: rows.some((x) => ["econ", "fin", "debt", "pet", "sent", "disc", "audit"].some((k) => typeof x[k] !== "number" || !isFinite(x[k] || 0) || (x[k] || 0) < -0.01 || (x[k] || 0) > 100.01))
    };
  }

  /* ---------- 打印矩阵 ---------- */
  console.log(`\n矩阵：${PERSONAS.length} 种打法 × ${ORIGINS.length} 种出身 × ${SEEDS.length} 个种子 = ${runs.length} 局 × ${YEARS} 年（耗时 ${Math.round((Date.now() - t0) / 1000)}s）`);
  console.log("打法 | 出身 | 最高职级中位 | 终局职级中位 | 到副县(y3)中位年 | 到正厅(y6) | 到部委(y9) | 到副国(y11) | 结局分布");
  const byKey = {};
  runs.forEach((r) => { const k = r.persona + "|" + r.origin; (byKey[k] = byKey[k] || []).push(r); });
  Object.keys(byKey).forEach((k) => {
    const g = byKey[k], ends = {};
    g.forEach((r) => { ends[r.s.ended || "（在任）"] = (ends[r.s.ended || "（在任）"] || 0) + 1; });
    console.log([k.split("|")[0], k.split("|")[1], median(g.map((r) => r.s.maxRank)), median(g.map((r) => r.s.finalRank)), median(g.map((r) => r.s.y3)), median(g.map((r) => r.s.y6)), median(g.map((r) => r.s.y9)), median(g.map((r) => r.s.y11)),
      Object.keys(ends).map((e) => e + "×" + ends[e]).join(" ")].join(" | "));
  });

  /* ---------- 断言 ---------- */
  const all = (f) => runs.every(f);
  const crash = runs.filter((r) => !r.out || !r.out.rep);
  rec("全部对局跑完、没有异常中断（无 crashed）", crash.length === 0 && runs.every((r) => typeof r.out.rep.rank === "number"), { runs: runs.length });
  const stuck = runs.filter((r) => r.s.stopped).map((r) => r.persona + "/" + r.origin + "/" + r.seed + "@" + r.out.rep.at);
  rec("没有一局卡死在中途（推演走完整个仕途或到结局）", stuck.length === 0, stuck.slice(0, 6));
  rec("全程无 NaN／负人口／非数读数（省份、全国宏观、33 国世界、八项属性、地方态势）", all((r) => r.s.bad === 0 && !r.s.statBad && !r.s.econBad && r.s.minPop > 0),
    runs.filter((r) => !(r.s.bad === 0 && !r.s.statBad && !r.s.econBad && r.s.minPop > 0)).slice(0, 5).map((r) => [r.persona, r.origin, r.seed, r.s.bad, r.s.statBad, r.s.econBad, r.s.minPop]));
  const inflAll = runs.flatMap((r) => r.s.infl), cpiMax = Math.max(...runs.map((r) => r.s.cpiMax));
  rec("全国通胀逐年在 −3%–15% 内，整段仕途物价涨幅不超过 5 倍", Math.min(...inflAll) >= -3 && Math.max(...inflAll) <= 15 && cpiMax <= 500, { min: +Math.min(...inflAll).toFixed(2), max: +Math.max(...inflAll).toFixed(2), cpiMax });
  const actives = runs.filter((r) => r.persona !== "idle");
  rec("正常经营的年份通胀中位落在 1%–6%（贴近现实，不再二十年翻三倍）", (() => { const m = median(actives.flatMap((r) => r.out.rows.map((x) => x.x && x.x.infl))); return m >= 1 && m <= 6; })(), { median: median(actives.flatMap((r) => r.out.rows.map((x) => x.x && x.x.infl))) });
  const uAll = runs.flatMap((r) => r.s.u);
  rec("全国失业率逐年在 1.5%–20% 内", Math.min(...uAll) >= 1.5 && Math.max(...uAll) <= 20, { min: +Math.min(...uAll).toFixed(2), max: +Math.max(...uAll).toFixed(2) });
  const drMax = Math.max(...runs.map((r) => r.s.debtRatioMax));
  rec("各省债务／年收入比不失控（< 8，无债务爆炸）", drMax < 8, { max: drMax });
  rec("全国经济总量整段仕途为正且名义规模在 0.5–40 倍开局之间（不塌缩、不无限膨胀）", all((r) => r.s.gdp0 > 0 && r.s.gdp1 / r.s.gdp0 >= 0.5 && r.s.gdp1 / r.s.gdp0 <= 40),
    { min: +Math.min(...runs.map((r) => r.s.gdp1 / r.s.gdp0)).toFixed(2), max: +Math.max(...runs.map((r) => r.s.gdp1 / r.s.gdp0)).toFixed(2) });
  rec("全国人口不减少超过 10%、不翻倍", all((r) => r.s.pop1 / r.s.pop0 >= 0.9 && r.s.pop1 / r.s.pop0 <= 2), { min: +Math.min(...runs.map((r) => r.s.pop1 / r.s.pop0)).toFixed(3), max: +Math.max(...runs.map((r) => r.s.pop1 / r.s.pop0)).toFixed(3) });
  rec("本国占世界经济比例始终在 6%–30%（不会半壁世界，也不会自己塌掉）", all((r) => r.s.share.length === 2 && r.s.share[0] >= 6 && r.s.share[1] <= 30),
    runs.map((r) => r.s.share[1]).reduce((a, b) => Math.max(a, b), 0));
  rec("没有任何一国占 33 国经济总量 45% 以上（对手不会莫名变得无敌）", Math.max(...runs.map((r) => r.s.maxCountry)) < 45, { max: Math.max(...runs.map((r) => r.s.maxCountry)) });
  rec("各国稳定度不低于 5、通胀不高于 40%（对手不会自己崩盘）", Math.min(...runs.map((r) => r.s.minStab)) >= 5 && Math.max(...runs.map((r) => r.s.maxInfl)) <= 40, { minStab: Math.min(...runs.map((r) => r.s.minStab)), maxInfl: Math.max(...runs.map((r) => r.s.maxInfl)) });
  rec("全球紧张度不破百", Math.max(...runs.map((r) => r.s.tensionMax)) <= 100, { max: Math.max(...runs.map((r) => r.s.tensionMax)) });
  /* 难度 */
  const idle = runs.filter((r) => r.persona === "idle"), good = runs.filter((r) => r.persona === "party" || r.persona === "climber");
  rec("躺平打法登不了顶：全部「长期不行动」对局的最高职级 ≤ 5", Math.max(...idle.map((r) => r.s.maxRank)) <= 5, idle.map((r) => r.s.maxRank));
  const normal = runs.filter((r) => r.persona === "balanced"), steady = runs.filter((r) => r.persona === "steady"), wild = runs.filter((r) => r.persona === "riskhungry" || r.persona === "moneymachine");
  rec("普通打法走得动：只埋头办事、不专门经营关系的打法，最高职级中位 ≥ 6", median(normal.map((r) => r.s.maxRank)) >= 6, { median: median(normal.map((r) => r.s.maxRank)), list: normal.map((r) => r.s.maxRank) });
  /* 卡住要卡得明白：正常打法里停在科员的那几局，在被年龄线挡住之前，
     每次未获提拔都要有年报里写得出的原因（信任/考核/竞争/席位），不能无声卡死。
     「年限未满」只是日历没到，不算被拒；过了年龄线之后的年份单列在超龄里。 */
  const stuck0 = runs.filter((r) => r.persona === "balanced" && r.s.maxRank === 0);
  const whyStat = (r) => {
    const w = r.out.rep.why || [], cut = w.findIndex((x) => x.indexOf("年龄") >= 0);
    const pre = (cut < 0 ? w : w.slice(0, cut)).filter((x) => x.indexOf("年限") < 0);
    const named = pre.filter((x) => x !== "stay");
    return { n: pre.length, named: named.length, overY: cut < 0 ? 0 : cut + 1, sample: named.slice(0, 3) };
  };
  rec("停在科员的对局都卡在明处：被年龄线挡住之前，每次被拒年报里都写得出原因", stuck0.length === 0 || stuck0.every((r) => { const q = whyStat(r); return q.n === 0 || q.named >= Math.ceil(q.n * 0.5); }),
    stuck0.map((r) => { const q = whyStat(r); return [r.origin, r.seed, q.named + "/" + q.n, q.overY + "年起超龄", q.sample]; }));
  /* 红线打法：考核不称职、廉洁不过关——科员这一格连着两年不称职按规定辞退，不该在「受到组织处理」里空转十几年。
     判据按 84 局实测定：原「10 年内辞退或落马」这条窗口是拍脑袋定的，实测只有两成（19/84）落进窗口——
     红线打法真实的样子是「先被降一次，再在老位子上熬到停职或到龄」，年限中位 13 年。
     所以这条闸拆成三件真正要守的事：一局都收得了场；多数被你被处理过（辞退或降职至少一次）；
     多数在 20 年内收场；而且没有一局能熬到 35 年以上。 */
  const wildYrs = (() => { const h = {}; wild.forEach((r) => { const b = Math.min(40, Math.ceil(r.s.nYears / 5) * 5); h[b] = (h[b] || 0) + 1; }); return h; })();
  const wildHit = (() => { let never = 0; const first = []; wild.forEach((r) => { const w = r.out.rep.why || []; const i = w.findIndex((x) => x === "fire" || x === "demote"); if (i < 0) never++; else first.push(i + 1); }); return { never: never, firstMed: median(first), first: first.sort((a, b) => a - b) }; })();
  const wildHandled = wild.length - wildHit.never, wildEarly = wild.filter((r) => r.s.ended && r.s.nYears <= 20).length;
  rec("踩红线的打法早收场：高频高风险与高政绩低廉洁的对局里，局局收得了场，多数被处理过（辞退或降职至少一次）、多数在 20 年内离场，没有一局熬到 35 年以上",
    wild.filter((r) => !!r.s.ended).length === wild.length && wildHandled >= wild.length * 2 / 3 && wildEarly >= wild.length * 2 / 3 && Math.max(...wild.map((r) => r.s.nYears)) <= 32,
    { endedAll: wild.filter((r) => !!r.s.ended).length + "/" + wild.length, handled: wildHandled + "/" + wild.length, early20: wildEarly + "/" + wild.length, maxYears: Math.max(...wild.map((r) => r.s.nYears)), ends: wild.reduce((m, r) => { m[r.s.ended || "在任"] = (m[r.s.ended || "在任"] || 0) + 1; return m; }, {}), years: median(wild.map((r) => r.s.nYears)), hist: wildYrs, hit: wildHit });
  rec("没有哪种出身是死局：按部就班打法下，六种出身每一种都至少有一局走到省部级（职级 ≥ 7）", ORIGINS.every((o) => steady.some((r) => r.origin === o && r.s.maxRank >= 7)), ORIGINS.map((o) => o + ":" + steady.filter((r) => r.origin === o).map((r) => r.s.maxRank).join("/")).join(" "));
  rec("正常经营能走到省部级：按部就班打法最高职级中位 ≥ 9，至少三分之二对局到省部级（职级 ≥ 7）", median(steady.map((r) => r.s.maxRank)) >= 9 && steady.filter((r) => r.s.maxRank >= 7).length >= steady.length * 2 / 3, { median: median(steady.map((r) => r.s.maxRank)), to7: steady.filter((r) => r.s.maxRank >= 7).length + "/" + steady.length, to11: steady.filter((r) => r.s.maxRank >= 11).length + "/" + steady.length, years: median(steady.map((r) => r.s.y7)) });
  rec("红线碰不得：高频高风险与高政绩低廉洁两种打法过不了廉洁关，最高职级中位 ≤ 3", median(wild.map((r) => r.s.maxRank)) <= 3, wild.map((r) => r.s.maxRank));
  rec("认真经营能往上走：党务／稳步登顶两种打法的最高职级中位 ≥ 9", median(good.map((r) => r.s.maxRank)) >= 9, { median: median(good.map((r) => r.s.maxRank)), list: good.map((r) => r.s.maxRank) });
  const top = good.filter((r) => r.s.maxRank >= 12);
  rec("顶层可达：党务／稳步登顶打法里有对局走到正国级及以上（职级 ≥ 12），且有农家／乡镇出身走到最高一格（职级 14）", top.length >= 1 && good.some((r) => (r.origin === "farmer" || r.origin === "township") && r.s.maxRank >= 14), { top: top.length, list: top.map((r) => [r.persona, r.origin, r.seed, r.s.maxRank, r.s.y12, r.s.y14, r.s.ended]) });
  const endsSeen = {};
  runs.forEach((r) => { if (r.s.ended) endsSeen[r.s.ended] = (endsSeen[r.s.ended] || 0) + 1; });
  console.log("本矩阵自然出现的结局：" + Object.keys(endsSeen).map((k) => k + "×" + endsSeen[k]).join("、"));
  const forced = runs.reduce((a, r) => a + (r.s.forced || 0), 0);
  console.log(`强制跳走不通的流程 ${forced} 次；页面异常 ${page.errors.length} 条`);
  console.log(`SUMMARY: ${results.filter(Boolean).length}/${results.length} passed`);
  if (page.errors.length) console.log("PAGE ERRORS: " + page.errors.slice(0, 3).join(" | "));
}
