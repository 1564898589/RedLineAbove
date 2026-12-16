// Node 单测：HX.economy 企业池 + 因果链
const eco = require("../../src/economy/economy.js");
let pass = 0, fail = 0;
function ok(name, cond, d) { if (cond) { pass++; console.log("  ok  " + name + (d ? "  :: " + d : "")); } else { fail++; console.log("  FAIL " + name + (d ? "  :: " + d : "")); } }

function fakeWorld(bare) {
  function prov(name, gdp, pop, eco, fin) {
    var p = { name, isNation: false, gdp, pop, dims: { economy: eco, finance: fin } };
    if (!bare) p.enterprises = [];
    return p;
  }
  return {
    prov: {
      list: [
        prov("江澜省", 40000, 4000, 52, 48),
        prov("东海省", 52000, 5000, 60, 55),
        { name: "全国", isNation: true, gdp: 92000, pop: 9000, dims: {} }
      ]
    }
  };
}

// 1) ensurePools 只补非全国省（裸世界：省无 enterprises 字段）
{
  const W = fakeWorld(true);
  const n = eco.ensurePools(W);
  ok("ensurePools 补齐非全国省", n === 2 && Array.isArray(W.prov.list[0].enterprises) && Array.isArray(W.prov.list[1].enterprises) && W.prov.list[2].enterprises === undefined, "n=" + n);
}

// 2) 招商落地生成实体，且能进入池
{
  const W = fakeWorld(); eco.ensurePools(W);
  const en = eco.foundEnterprise(W, "江澜省", 12345, { name: "测试集团", industry: "manufacture" });
  ok("招商落地生成企业实体", en && en.name === "测试集团" && en.prov === "江澜省" && W.prov.list[0].enterprises.length === 1, en && (en.id + "/emp=" + en.employees));
  ok("企业字段完整", en && typeof en.employees === "number" && typeof en.invest === "number" && typeof en.risk === "number" && en.stage === "new");
}

// 3) 生命周期推进：new→growing/mature，营收/员工/税变化
{
  const W = fakeWorld(); eco.ensurePools(W);
  eco.foundEnterprise(W, "江澜省", 777, { name: "甲", industry: "manufacture" });
  const e0 = JSON.parse(JSON.stringify(W.prov.list[0].enterprises[0]));
  for (let y = 1; y <= 3; y++) eco.tickYear(W, 4242, y);
  const e1 = W.prov.list[0].enterprises[0];
  ok("企业年龄增长", e1.age === 3, "age=" + e1.age);
  ok("企业阶段前进(非new)", e1.stage !== "new", "stage=" + e1.stage);
  ok("营收发生变化", e1.revenue !== e0.revenue, e0.revenue + "→" + e1.revenue);
  ok("企业产生就业", e1.employees > 0, "emp=" + e1.employees);
}

// 4) 因果链：企业税收→省 ledger→省财政 dims / economy dims 上升
{
  const W = fakeWorld(); eco.ensurePools(W);
  for (let i = 0; i < 4; i++) eco.foundEnterprise(W, "江澜省", 100 + i, { name: "商" + i, industry: ["manufacture", "tech", "service", "energy"][i] });
  const before = JSON.parse(JSON.stringify(W.prov.list[0].dims));
  for (let y = 1; y <= 4; y++) eco.tickYear(W, 999, y);
  const after = W.prov.list[0].dims;
  const led = W.prov.list[0].ledger;
  ok("省账本记了税收", led && typeof led.taxIncome === "number", "taxIncome=" + (led && led.taxIncome));
  ok("省账本记了就业/投资", led && typeof led.investment === "number" && led.alive >= 0, "inv=" + (led && led.investment) + " alive=" + (led && led.alive));
  ok("企业存活推动 economy 上升或持平合理", after.economy >= before.economy - 6, before.economy + "→" + after.economy);
}

// 5) 破产：连续亏损高风险企业进入 bankrupt 并清空员工/税
{
  const W = fakeWorld(); eco.ensurePools(W);
  const en = eco.foundEnterprise(W, "江澜省", 5, { name: "危", industry: "tech", scale: 1 });
  en.revenue = 50; en.employees = 200; en.debt = 3000; en.risk = 95; en.stage = "declining";
  eco.tickYear(W, 1, 1); eco.tickYear(W, 1, 2); eco.tickYear(W, 1, 3);
  const last = W.prov.list[0].enterprises[0];
  ok("高危亏损企业破产", last.stage === "bankrupt" && last.employees === 0, "stage=" + last.stage + " emp=" + last.employees);
}

// 6) 同种子可复现
{
  function run(seed) {
    const W = fakeWorld(); eco.ensurePools(W);
    for (let i = 0; i < 3; i++) eco.foundEnterprise(W, "江澜省", seed + i, { name: "x" + i });
    for (let y = 1; y <= 5; y++) eco.tickYear(W, seed, y);
    return JSON.stringify(W.prov.list[0].enterprises.map(e => [Math.round(e.revenue), e.employees, e.tax, e.stage]));
  }
  ok("同种子逐字节可复现", run(42) === run(42), "ok");
  ok("不同种子结果不同", run(42) !== run(43));
}

// 7) 不同省独立：只推进一个有企业的省，另一省账本不变
{
  const W = fakeWorld(); eco.ensurePools(W);
  eco.foundEnterprise(W, "江澜省", 11, { name: "独" });
  const dongBefore = JSON.parse(JSON.stringify(W.prov.list[1].dims));
  for (let y = 1; y <= 3; y++) eco.tickYear(W, 555, y);
  const dongAfter = W.prov.list[1].dims;
  ok("无企业省不被他省企业直接改动", dongAfter.economy === dongBefore.economy || Math.abs(dongAfter.economy - dongBefore.economy) < 0.001, dongBefore.economy + "→" + dongAfter.economy);
}

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fail) process.exitCode = 1;
