// 企业破产专项。运行：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-econ-bk.mjs
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const YEARS = 36;
const SEEDS = [4242, 777001, 9001, 9277];

export default async function (page) {
  let passed = 0;
  let checks = 0;
  function check(label, ok, detail) {
    checks++;
    if (ok) passed++;
    console.log((ok ? "PASS " : "FAIL ") + label + (detail === undefined ? "" : " :: " + JSON.stringify(detail)));
  }

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  if (!await page.waitFor("typeof startGame === 'function' && !!document.querySelector('.start')")) {
    throw new Error("开局屏未就绪");
  }

  const natural = await page.eval(`(() => {
    function run(seed, home) {
      return simSandbox(() => {
        startGame("county", seed, home);
        G.queue = [];
        const firstYear = G.year;
        const initiallyActive = G.juris.prov.list.filter(row => !row.isNation)
          .reduce((sum, row) => sum + row.enterprises.filter(en => en.status === "active").length, 0);
        const years = [];
        let largestRate = 0;
        let closed = 0;
        let enteredYears = 0;
        let failedLedger = 0;
        let failedStreak = 0;
        let failedAnnals = 0;
        let summedRates = 0;
        let jobs = 0;
        const ledgerExamples = [];
        for (let i = 0; i < ${YEARS}; i++) {
          G.year = firstYear + i;
          const reports = [];
          const before = new Map();
          for (const row of G.juris.prov.list.filter(row => !row.isNation)) {
            before.set(row.name, new Map(row.enterprises.map(en => [en.id, {
              active: en.status === "active", lossY: en.lossY, winY: en.winY,
              employees: en.employees
            }])));
          }
          HX.intl.yearTick(G, reports);
          HX.dyn.contractTick(G, reports);
          HX.regEv.yearTick(G, reports);
          economyYearTick();
          HX.dyn.yearTick(G, reports);
          hxAnnalsYear(reports);

          let annualClosed = 0;
          let annualActive = 0;
          let annualEntries = 0;
          let living = 0;
          for (const row of G.juris.prov.list.filter(row => !row.isNation)) {
            const old = before.get(row.name);
            const alive = row.enterprises.filter(en => en.status === "active");
            const bankrupt = row.enterprises.filter(en => en.status === "bankrupt");
            const ended = bankrupt.filter(en => old.get(en.id)?.active);
            const started = alive.filter(en => !old.has(en.id));
            annualActive += [...old.values()].filter(en => en.active).length;
            annualClosed += ended.length;
            annualEntries += started.length;
            living += alive.length;
            const led = row.ledger;
            if (led.closed !== ended.length || led.bankrupt !== bankrupt.length || led.alive !== alive.length ||
                ![led.sectorEmployment, led.jobsYoY, led.taxIncome, led.revenue, led.unemployment].every(Number.isFinite) ||
                led.taxIncome < 0 || led.sectorEmployment < 0) {
              failedLedger++;
              if (ledgerExamples.length < 2) ledgerExamples.push({ year: G.year, province: row.name,
                expected: [ended.length, bankrupt.length, alive.length],
                actual: [led.closed, led.bankrupt, led.alive],
                readings: [led.sectorEmployment, led.jobsYoY, led.taxIncome, led.revenue, led.unemployment] });
            }
            for (const en of ended) {
              if (en.closedYear !== G.year || en.jobsLost !== old.get(en.id).employees ||
                  en.employees !== 0 || en.tax !== 0) failedLedger++;
              jobs += en.jobsLost || 0;
            }
            for (const en of alive.concat(ended)) {
              const prev = old.get(en.id);
              if (!prev?.active) continue;
              if (!Number.isInteger(en.lossY) || en.lossY < 0 || !Number.isInteger(en.winY) || en.winY < 0 ||
                  (en.profit < 0 && (en.lossY !== prev.lossY + 1 || en.winY !== 0)) ||
                  (en.profit > 0 && (en.winY !== prev.winY + 1 || en.lossY !== 0))) failedStreak++;
            }
          }
          const annualSummary = G.annals.findLast(entry => entry.g === G.year && entry.k === "econ" && /全国GDP/.test(entry.t));
          if (!annualSummary?.t.includes("本年破产 " + annualClosed + " 家") ||
              !annualSummary.t.includes("在营企业 " + living + " 家")) failedAnnals++;
          closed += annualClosed;
          if (annualEntries) enteredYears++;
          const rate = annualClosed / annualActive;
          largestRate = Math.max(largestRate, rate);
          summedRates += rate;
          years.push([G.year, annualClosed, annualEntries, living, HX.macro.nationView(G).unemployment]);
        }
        return { seed, home, years, initiallyActive, closed, jobs, enteredYears, largestRate,
          meanRate: summedRates / years.length, failedLedger, failedStreak, failedAnnals, ledgerExamples };
      });
    }
    const runs = ${JSON.stringify(SEEDS)}.map((seed, i) => run(seed, i % 2 === 0 ? "P06" : "P11"));
    const repeat = run(runs[0].seed, runs[0].home);
    return { runs, deterministic: JSON.stringify(runs[0]) === JSON.stringify(repeat) };
  })()`);
  const runs = natural.runs;
  check("固定种子自然经营 36 年，多局出现实际破产和岗位流失",
    runs.every(run => run.years.length === YEARS && run.closed > 0 && run.jobs > 0),
    runs.map(({ seed, closed, jobs, years }) => ({ seed, closed, jobs, first: years.find(year => year[1] > 0)?.[0] })));
  check("清算有节制，多数企业保持经营且仍有新设",
    runs.every(run => run.largestRate < 0.1 && run.meanRate < 0.035 && run.enteredYears > 0 &&
      run.years.every(([, , , alive, unemployment]) => alive > run.initiallyActive * 0.65 &&
        Number.isFinite(unemployment) && unemployment >= 2 && unemployment < 12)),
    runs.map(({ seed, largestRate, meanRate, enteredYears }) => ({ seed, largestRate, meanRate, enteredYears })));
  check("每年清算、岗位、税收和企业数与省账一致，编年显示当年发生数",
    runs.every(run => run.failedLedger === 0 && run.failedAnnals === 0),
    runs.map(({ seed, failedLedger, failedAnnals, ledgerExamples }) => ({ seed, failedLedger, failedAnnals, ledgerExamples })));
  check("实际经营逐年滚动亏盈连年数，同种子重复可复现",
    natural.deterministic && runs.every(run => run.failedStreak === 0),
    { deterministic: natural.deterministic, failedStreak: runs.map(run => run.failedStreak) });

  const recovery = await page.eval(`simSandbox(() => {
    startGame("county", 20261218, "P06");
    const row = G.juris.prov.list.find(row => !row.isNation && row.name === WORLD.province);
    const en = HX.economy.foundEnterprise(G.juris, row.name, "bankruptcy-recovery", {
      name: "联川电器厂", industry: "manufacture"
    });
    en.stage = "growing";
    en.debt = 0;
    en.risk = 20;
    const history = [];
    for (let i = 0; i < 4 && en.stage !== "declining" && en.status === "active"; i++) {
      G.year++;
      // 营收刚不到正常工资和经营成本，模拟温和亏损。同一企业没有过量债务。
      en.revenue = Math.round(en.employees * 11);
      HX.economy.tickYear(G.juris, G.seed, G.year, mulberry32);
      history.push([en.stage, en.profit, en.lossY, en.winY, en.risk]);
    }
    const stress = history.at(-1);
    const recovery = [];
    for (let i = 0; i < 5 && en.status === "active"; i++) {
      G.year++;
      en.revenue = Math.round(en.employees * 40);
      HX.economy.tickYear(G.juris, G.seed, G.year, mulberry32);
      recovery.push([en.stage, en.profit, en.lossY, en.winY, en.risk]);
    }
    return { history, stress, recovery, status: en.status };
  })`);
  check("持续亏损的成长企业会进入困难期，重新盈利能复位亏损记录和缓解风险",
    recovery.stress?.[0] === "declining" && recovery.stress[2] >= 2 &&
    recovery.history.every(([, profit]) => profit < 0) && recovery.status === "active" &&
    recovery.recovery.length === 5 &&
    recovery.recovery.every(([, profit, lossY, winY], i) => profit > 0 && lossY === 0 && winY === i + 1) &&
    recovery.recovery.at(-1)[0] !== "declining" && recovery.recovery.at(-1)[4] < recovery.stress[4], recovery);

  const randomFlow = await page.eval(`simSandbox(() => {
    startGame("county", 20261218, "P06");
    function trace(lossY) {
      // 临时复制账本，只改一家企业的既往亏损记录，比较同一输入的省级随机流。
      const world = deep(G.juris);
      const row = world.prov.list.find(row => !row.isNation && row.name === WORLD.province);
      const [target, next] = row.enterprises;
      target.stage = "growing";
      target.debt = 0;
      target.risk = 72;
      target.revenue = Math.round(target.employees * 9);
      target.lossY = lossY;
      const draws = [];
      const factory = key => {
        const rnd = mulberry32(key);
        if (key !== G.seed + "|" + row.name + "|" + G.year) return rnd;
        return () => {
          const value = rnd();
          draws.push(value);
          return value;
        };
      };
      HX.economy.tickYear(world, G.seed, G.year, factory);
      return { stage: target.stage, draws, next: [next.stage, next.revenue, next.employees, next.profit, next.risk] };
    }
    const first = trace(0);
    const consecutive = trace(1);
    const insolvent = trace(4);
    return { first: first.stage, consecutive: consecutive.stage, insolvent: insolvent.stage,
      draws: first.draws.length,
      sameDraws: JSON.stringify(first.draws) === JSON.stringify(consecutive.draws),
      sameNeighbor: JSON.stringify(first.next) === JSON.stringify(consecutive.next) };
  })`);
  check("新增困难期判定不会吞掉同省既有随机流，下一家企业结算一致",
    randomFlow.first === "growing" && ["declining", "bankrupt"].includes(randomFlow.consecutive) &&
    randomFlow.draws > 0 && randomFlow.sameDraws && randomFlow.sameNeighbor, randomFlow);
  check("持续亏损走到止损线，即使企业无债也会退出经营",
    randomFlow.insolvent === "bankrupt", randomFlow);

  const fixture = await page.eval(`(() => {
    startGame("county", 20261218, "P06");
    G.queue = [];
    const row = G.juris.prov.list.find(row => !row.isNation && row.name === WORLD.province);
    const project = HX.macro.addLead(G, { prov: row.name, industry: "manufacture", name: "春江机床厂扩建项目" });
    if (!project) throw new Error("未能新建招商线索");
    for (let i = 0; project.stage !== "land" && i < 8; i++) {
      G.month++;
      G.energy = 100;
      HX.macro.advancePromote(G, project.id);
    }
    if (project.stage !== "land") throw new Error("招商项目未实际落地");
    const target = HX.macro.findEnterprise(G, project.entId);
    const peer = row.enterprises.find(en => en.id !== target.id && en.status === "active");
    window.__economyBankruptcy = { id: target.id, peer: peer.id, project: project.id, prov: row.name, name: target.name };

    // 同一企业、同一年底，用两份开局底账验证清算与正常经营的差别。
    const closureYear = G.year + 1;
    const staff = target.employees;
    const openingIds = new Set(row.enterprises.filter(en => en.status === "active").map(en => en.id));
    function readings(province) {
      const active = province.enterprises.filter(en => en.status === "active");
      const entries = active.filter(en => !openingIds.has(en.id)).length;
      const mergers = province.enterprises.filter(en => openingIds.has(en.id) && en.status === "merged").length;
      return { alive: province.ledger.alive, count: active.length, entries, mergers, closed: province.ledger.closed,
        u: province.ledger.unemployment, revenue: province.ledger.revenue, tax: province.ledger.taxIncome,
        jobs: province.ledger.sectorEmployment };
    }
    const healthy = simSandbox(() => {
      G.year = closureYear;
      G.month = 1;
      target.revenue = Math.max(target.revenue, staff * 40);
      target.debt = 0;
      yearEnd();
      return { ...readings(row), status: target.status, winY: target.winY };
    });

    const distressedRow = G.juris.prov.list.find(row => row.name === window.__economyBankruptcy.prov);
    const distressed = HX.macro.findEnterprise(G, window.__economyBankruptcy.id);
    const unrelated = HX.macro.findEnterprise(G, window.__economyBankruptcy.peer);
    G.year = closureYear;
    G.month = 1;
    distressed.debt = distressed.invest * 4;
    distressed.revenue = Math.max(1, Math.round(distressed.employees * 3));
    distressed.risk = 75;
    yearEnd();
    const linked = HX.macro.promoteView(G, distressedRow.name).items.find(item => item.id === project.id);
    const evidence = window.__economyBankruptcy;
    const rumors = G.world.rumors.filter(item => item.year === G.year && item.kind === "biz" &&
      item.text.includes(evidence.name) && /破产|清算/.test(item.text));
    const annals = G.annals.filter(item => item.g === G.year && item.k === "econ" &&
      item.t.includes(evidence.name) && /破产|清算/.test(item.t));
    const report = G.queue.find(item => item.yearReport);
    return { healthy, closureYear, staff, opening: openingIds.size,
      target: { year: distressed.closedYear, status: distressed.status,
      stage: distressed.stage, jobs: distressed.jobsLost, employees: distressed.employees, tax: distressed.tax,
      lossY: distressed.lossY, winY: distressed.winY },
      distressed: readings(distressedRow),
      unaffected: unrelated.status === "active", rumor: rumors.length, annals: annals.length,
      annualReport: report?.reports.some(text => /破产|注销|清算/.test(text)),
      project: { stage: linked?.stage, status: linked?.status, year: linked?.exitYear, reason: linked?.exitReason,
        history: linked?.history.map(entry => entry.stage) } };
  })()`);
  check("正常年结触发资不抵债清算，岗位和本年亏盈落入企业档案",
    fixture.target.status === "bankrupt" && fixture.target.stage === "bankrupt" &&
    fixture.target.year === fixture.closureYear && fixture.target.jobs === fixture.staff &&
    fixture.target.employees === 0 && fixture.target.tax === 0 && fixture.target.lossY > 0 &&
    fixture.target.winY === 0 && fixture.healthy.status === "active" && fixture.healthy.winY > 0 && fixture.unaffected,
    { staff: fixture.staff, closureYear: fixture.closureYear, target: fixture.target, healthy: fixture.healthy });
  const { healthy, distressed, opening } = fixture;
  check("破产企业退出在营数且全账核平，就业下降、失业抬升、财政税源减少",
    distressed.closed > healthy.closed &&
    [healthy, distressed].every(run => run.alive === run.count &&
      run.alive === opening + run.entries - run.mergers - run.closed) &&
    fixture.distressed.jobs < fixture.healthy.jobs && fixture.distressed.u > fixture.healthy.u &&
    fixture.distressed.tax < fixture.healthy.tax && fixture.distressed.revenue < fixture.healthy.revenue,
    { healthy: fixture.healthy, distressed: fixture.distressed });
  check("企业清算分别留在风闻、当年编年和年报，关联招商项目终止",
    fixture.rumor === 1 && fixture.annals === 1 && fixture.annualReport &&
    fixture.project.status === "exited" && fixture.project.stage === "exit" &&
    fixture.project.year === fixture.closureYear && /破产|清算/.test(fixture.project.reason || "") &&
    fixture.project.history.join(">") === "lead>talk>sign>land>exit",
    { rumor: fixture.rumor, annals: fixture.annals, annualReport: fixture.annualReport, project: fixture.project });

  const persistence = await page.eval(`(() => {
    const test = window.__economyBankruptcy;
    function snapshot() {
      const row = G.juris.prov.list.find(row => row.name === test.prov);
      const en = HX.macro.findEnterprise(G, test.id);
      const project = HX.macro.promoteView(G, test.prov).items.find(item => item.id === test.project);
      return JSON.stringify({
        company: [en.id, en.stage, en.status, en.closedYear, en.jobsLost, en.lossY, en.winY, en.employees, en.tax],
        ledger: [row.ledger.closed, row.ledger.bankrupt, row.ledger.alive, row.ledger.unemployment,
          row.ledger.taxIncome, row.ledger.revenue],
        project: [project?.stage, project?.status, project?.exitYear, project?.exitReason, project?.history],
        rumors: G.world.rumors.filter(item => item.kind === "biz" && item.text.includes(test.name)),
        annals: G.annals.filter(item => item.k === "econ" && item.t.includes(test.name))
      });
    }
    const before = snapshot();
    G.queue = [];
    save();
    flushSave();
    G = null;
    continueGame();
    const roundTrip = snapshot() === before;
    const valid = grabSaveText(G);
    const shut = HX.macro.findEnterprise(G, test.id);
    const active = HX.macro.findEnterprise(G, test.peer);
    const hadClosure = shut.status === "bankrupt";
    for (const en of [shut, active]) {
      delete en.closedYear;
      delete en.jobsLost;
      delete en.winY;
      delete en.lossY;
    }
    save();
    flushSave();
    G = null;
    continueGame();
    const oldShut = HX.macro.findEnterprise(G, test.id);
    const oldActive = HX.macro.findEnterprise(G, test.peer);
    const migrated = oldActive.lossY === 0 && oldActive.winY === 0 &&
      hadClosure && oldShut.status === "bankrupt" && oldShut.employees === 0;
    const noMadeUpClosure = !oldShut.closedYear && !oldShut.jobsLost;
    const beforeAdvance = G.world.rumors.filter(item => item.kind === "biz" && item.text.includes(test.name)).length;
    const oldClosureCount = G.juris.prov.list.find(row => row.name === test.prov).ledger.bankrupt;
    G.year++;
    economyYearTick();
    HX.dyn.yearTick(G, []);
    hxAnnalsYear([]);
    const oldRow = G.juris.prov.list.find(row => row.name === test.prov);
    const afterAdvance = G.world.rumors.filter(item => item.kind === "biz" && item.text.includes(test.name)).length;
    const noReplay = beforeAdvance === afterAdvance && (oldRow.ledger.bankrupt - oldClosureCount) === oldRow.ledger.closed;
    flushSave();
    writeSaveText(valid, curSlot());
    G = null;
    continueGame();
    G.queue = [];
    G.screen = null;
    openScreen("economy");
    return { roundTrip, migrated, noMadeUpClosure, noReplay, restoredScreen: G.screen,
      restoredClosure: HX.macro.findEnterprise(G, test.id).closedYear, restoredProvince: WORLD.province };
  })()`);
  check("实际存读档保留企业清算、招商终止、风闻、编年和财政就业",
    persistence.roundTrip && persistence.restoredClosure === fixture.closureYear, persistence);
  check("旧档补齐连年计数，历史已关停企业不伪造清算年份、不重复播报或入账",
    persistence.migrated && persistence.noMadeUpClosure && persistence.noReplay, persistence);

  const shotDir = process.env.HX_SHOT_DIR || mkdtempSync(join(tmpdir(), "hongxzs-econ-bk-"));
  mkdirSync(shotDir, { recursive: true });
  for (const [width, height] of [[1280, 920], [390, 844]]) {
    await page.send("Emulation.setDeviceMetricsOverride", {
      width, height, deviceScaleFactor: 1, mobile: width < 600,
    });
    const ui = await page.eval(`(async () => {
      const test = window.__economyBankruptcy;
      const panel = document.querySelector(".eco-liquidations");
      if (!panel) return { exists: false, screen: G.screen, province: WORLD.province,
        closure: HX.macro.findEnterprise(G, test.id).closedYear,
        promoRendered: document.body.innerText.includes("招商全流程") };
      panel.scrollIntoView({ block: "center", behavior: "instant" });
      // 等转场淡入结束，截图记录的是玩家停留时的可读状态。
      await Promise.all(document.getAnimations().filter(animation => {
        const timing = animation.effect?.getComputedTiming();
        return Number.isFinite(timing?.endTime) && timing.endTime <= 1000;
      }).map(animation => animation.finished.catch(() => {})));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const box = panel.getBoundingClientRect();
      const viewport = document.documentElement.clientWidth;
      const enterprise = HX.macro.findEnterprise(G, test.id);
      const text = panel.innerText;
      return { exists: true, screen: G.screen, title: text.includes(test.name), language: /破产|清算/.test(text),
        jobs: new RegExp("(^|[^0-9])" + enterprise.jobsLost + "\\\\s*(?:个|名|人)").test(text),
        visible: box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight,
        panelFits: box.left >= 0 && box.right <= viewport + 1 && panel.scrollWidth <= panel.clientWidth + 1,
        pageFits: document.documentElement.scrollWidth <= viewport + 1 && document.body.scrollWidth <= viewport + 1,
        viewport };
    })()`);
    const shot = join(shotDir, "econ-bk-" + width + ".png");
    await page.shot(shot);
    check(width + " 招商经济屏实渲染清算名称和岗位，面板及整屏无横溢",
      ui.exists && ui.screen === "economy" && ui.title && ui.language && ui.jobs &&
      ui.visible && ui.panelFits && ui.pageFits && ui.viewport === width, { ...ui, shot });
  }
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  check("浏览器无脚本异常", page.errors.length === 0, page.errors.slice(0, 4));
  console.log("SUMMARY: " + passed + "/" + checks + " passed");
  if (passed !== checks) process.exitCode = 1;
}
