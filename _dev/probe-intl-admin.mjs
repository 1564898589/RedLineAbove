// 8780 CDP，外国行政区划的账本分摊、下钻和存读档。
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let passed = 0, failed = 0;
  function check(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 155));
  }

  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(() => { startGame('county', 12345, 'jianglan'); G.queue=[]; return true; })()");
  const data = await page.eval(`(() => {
    const M = HX.intlModel, I = HX.intl.ensure(G), C = HX.intlData.COUNTRIES;
    const before = JSON.stringify(I);
    const bad = [], roots = [];
    for (const co of C) {
      const root = M.administration(I, co.id, "");
      if (!root || root.unit.pop !== Math.round(I.c[co.id].pop * 10000) ||
        root.unit.gdp !== Math.round(I.c[co.id].gdp * 10000)) bad.push(co.id);
      else roots.push(co.id);
    }
    const totals = [], fieldErrors = [], capital = [];
    for (const id of ["tieling", "yuntai", "nanyu"]) {
      const seen = new Set(), walk = path => {
        const view = M.administration(I, id, path), {unit, children, trail} = view;
        if (seen.has(unit.id) || trail.length !== unit.depth + 1 || !unit.official || !unit.location ||
          !unit.industry || !unit.buildings.length || !unit.facilities.length) fieldErrors.push(unit.id);
        seen.add(unit.id);
        if (unit.depth === 4) {
          if (children.length) fieldErrors.push(unit.id);
          return;
        }
        for (const k of ["pop","gdp","revenue"]) {
          if (children.reduce((sum, node) => sum + node[k], 0) !== unit[k]) totals.push(unit.id + ":" + k);
        }
        for (const node of children) {
          if (node.parentId !== unit.id || node.depth !== unit.depth + 1) fieldErrors.push(node.id);
          walk(node.path);
        }
      };
      walk("");
      const city = M.administration(I, id, "1.1").unit;
      capital.push(city.capital && city.name === C.find(x => x.id === id).capital);
    }
    const pure = before === JSON.stringify(I);
    const old = M.administration(I, "tieling", "1.1.1").unit;
    const alternate = {...I,c:{...I.c,tieling:{...I.c.tieling,pop:I.c.tieling.pop*2,gdp:I.c.tieling.gdp*2}}};
    const changed = M.administration(alternate, "tieling", old.path).unit;
    return { roots:roots.length, bad, totals, fieldErrors, capital, pure, changed: changed.id === old.id &&
      changed.official === old.official && changed.pop > old.pop && changed.gdp > old.gdp && changed.revenue > old.revenue,
      invalid: M.administration(I,"bad","") === null && M.administration(I,"tieling","1.1.1.1.1") === null &&
      M.administration(I,"tieling","1.9") === null };
  })()`);
  check(data.roots === 33 && !data.bad.length, "33 国行政账本与国别状态一致", data.bad);
  check(!data.totals.length && !data.fieldErrors.length && data.capital.every(Boolean), "父子层级、分摊和首都落位", data);
  check(data.pure && data.changed && data.invalid, "无持久化副本，国家账变化可追溯，非法路径拒绝", data);

  const ui = await page.eval(`(() => {
    openScreen("intl"); HX.intl.select("tieling");
    [...document.querySelectorAll(".itl-dtab")].find(b => b.textContent === "区划").click();
    const stages = [];
    for (let i = 0; i < 4; i++) {
      const btn = document.querySelector(".itl-admin-children button");
      if (!btn) return {stages};
      btn.click();
      stages.push(G.intl.ui.admin.path);
    }
    const leaf = document.querySelector("#itl-admin");
    const active = document.activeElement.id === "itl-admin-heading";
    const oldPath = G.intl.ui.admin.path;
    HX.intl.selectAdmin("1.7.7.7.7");
    return {stages, content:leaf.innerText, active, valid:G.intl.ui.admin.path === oldPath,
      breadcrumbs:leaf.querySelectorAll("nav button").length, leaf:!leaf.querySelector(".itl-admin-children")};
  })()`);
  check(ui.stages && ui.stages.join("|") === "1|1.1|1.1.1|1.1.1.1" && ui.breadcrumbs === 4 && ui.leaf &&
    ui.active && ui.valid && /财政收入估算/.test(ui.content) && /负责人/.test(ui.content), "实际点击四级下钻", ui.stages);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const mobile = await page.eval(`(() => {
    const card = document.querySelector("#itl-admin"), parent = card.parentElement, heading = document.querySelector("#itl-admin-heading");
    return {inside:card.getBoundingClientRect().right <= parent.getBoundingClientRect().right &&
      card.scrollWidth <= card.clientWidth, visible:heading.getBoundingClientRect().width > 0};
  })()`);
  check(mobile.inside && mobile.visible, "390 像素区划卡无横向溢出", mobile);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const loaded = await page.eval(`(() => {
    const before = G.intl.ui.admin.path;
    save(); G = null; continueGame();
    if (G.screen !== "intl") openScreen("intl");
    const oldId = document.querySelector("#itl-admin-heading")?.innerText;
    const after = G.intl.ui.admin.path;
    HX.intl.select("yuntai");
    const switched = document.querySelector("#itl-admin-heading")?.innerText;
    const button = document.querySelector(".itl-admin-children button");
    if (button) button.click();
    document.querySelector("#itl-admin nav button")?.click();
    return {before, after, switched, oldId, root:G.intl.ui.admin.path};
  })()`);
  check(loaded.before === loaded.after && loaded.oldId && /云台/.test(loaded.switched) && loaded.root === "",
    "存读档打开原辖区，切国回到本国根节点，面包屑可返回", loaded);
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  check(errors.length === 0, "脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-intl-admin " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
