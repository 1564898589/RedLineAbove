const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function(page) {
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  const result = await page.eval(`(() => {
    startGame('county', 515007, 'P06');
    G.queue = [];
    openScreen('economy');
    const counter = () => /本年新设\\s*(\\d+)\\s*家、破产\\s*(\\d+)/.exec(document.querySelector('#app').innerText)?.slice(1).map(Number);
    const before = counter();
    const en = economyFoundOnNego(WORLD.province, "retail", 1);
    render();
    const after = counter();
    return {year: absYear(), before, after, founded:!!en, province:WORLD.province};
  })()`);
  let passed = 0, failed = 0;
  function check(ok, name, data) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(data).slice(0, 190));
  }
  check(result.founded && result.before && result.after && result.after[0] === result.before[0] + 1,
    "经济总览即时报数", result);

  const history = await page.eval(`(() => {
    const H = G.histsim;
    const prior = H.leaders.filter(x => !x.current).length;
    openScreen("annals");
    const chron = document.querySelector("#app").innerText;
    const raw = H.people.find(p => p.death && p.posts.length);
    HX.worldArc.ensure(G);
    openScreen("worldarc");
    const rec = HX.worldArc.record(raw.id);
    HX.worldArc.view(raw.id);
    const person = document.querySelector("#app").innerText;
    return {prior, title:H.events.find(e=>e.y===1940).title,
      years:/1940 年/.test(chron) && /1999 年/.test(chron) && /2000 年/.test(chron),
      count:/第 ?9 ?届/.test(chron), person:person.includes(raw.name), cat:rec.cat,
      death:rec.death?.y, expected:raw.death.y, end:rec.posts[0]?.to, endExpected:raw.posts[0].to};
  })()`);
  check(history.years && history.count, "旧编年史含历史节点和延续届次", history);
  check(history.person && history.cat === "historical" && history.death === history.expected &&
    history.end === history.endExpected, "人物旧入口正确读到历史卒年、分类和任期", history);

  const obituary = await page.eval(`(() => {
    const current = new Set(G.leadership.map(x => x.npc && x.npc.id));
    const npc = G.world.npcs.find(p => !p.hist && p.alive && p.status === "active" && !current.has(p.id) && p.level >= 5);
    npcDie(npc, new RNG(202), []);
    const rec = HX.worldArc.record(npc.id);
    const story = HX.worldArc.personNews(G, rec).find(x => x.eventKey === "death:" + npc.id);
    if (!story) return {story:false};
    HX.worldArc.openNews(story.id);
    const active = document.querySelector(".nws-art-img")?.getAttribute("src");
    G.news.items = G.news.items.filter(x => x.id !== story.id);
    openScreen("worldarc");
    HX.worldArc.openNews(story.id);
    return {story:true, img:story.img, active, src:document.querySelector(".wa-art img")?.getAttribute("src")};
  })()`);
  check(obituary.story && /v9-ev-(funeral|obituary)/.test(obituary.src || "") && /v9-ev-(funeral|obituary)/.test(obituary.active || ""), "永久新闻旧入口显示讣告配图", obituary);
  const close = await page.eval(`(() => {
    const row = G.juris.prov.list.find(r => r.name === WORLD.province);
    const en = row.enterprises.at(-1);
    en.stage = "declining"; en.lossY = 8; en.debt = en.invest * 10; en.revenue = 1;
    G.month = 1; G.year++;
    economyYearTick();
    HX.histsim.tick(G);
    openScreen("economy");
    const live = document.querySelector("#app").innerText;
    const record = G.histsim.years.at(-1);
    return {failed:en.status === "bankrupt", recordYear:record.year, founded:record.enterprises.founded, bankrupt:record.enterprises.closed,
      prior:live.includes((absYear()-1) + " 年结算")};
  })()`);
  check(close.failed && close.prior && close.recordYear === 2000 && close.founded > 0 && close.bankrupt > 0, "年结破产和历史账本使用同一结算年", close);

  const roster = await page.eval(`(() => {
    openScreen("worldarc"); HX.worldArc.setTab("roster");
    const steps = [];
    for (let i = 0; i < 4; i++) {
      const sel = document.getElementById("wa-roster-next");
      if (!sel || sel.options.length < 2) return {steps};
      sel.selectedIndex = i === 0 && sel.options.length > 3 ? 3 : 1;
      steps.push(sel.options[sel.selectedIndex].textContent);
      sel.dispatchEvent(new Event("change", {bubbles:true}));
    }
    const button = document.querySelector("#wa-roster .wa-rowfoot button");
    const before = Object.keys(HX.worldArc.ensure(G).people).length;
    button?.click();
    const text = document.querySelector("#app").innerText;
    const count = Object.keys(HX.worldArc.ensure(G).people).length - before;
    return {steps, detail:text.includes(steps.at(-1)), dossier:text.includes("职务履历"), count};
  })()`);
  check(roster.steps.length === 4 && roster.detail && roster.dossier && roster.count === 1, "全国名录可翻到异地乡镇并按需建档", roster);
  console.log("SUMMARY probe-econ-counts " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
