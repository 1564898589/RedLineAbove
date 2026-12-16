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

// 8) 因果方向：企业普遍亏损 → 经济活力下降（不是"有企业就涨"）
{
  const W = fakeWorld(); eco.ensurePools(W);
  for (let i = 0; i < 3; i++) {
    const en = eco.foundEnterprise(W, "江澜省", 900 + i, { name: "亏" + i, industry: "manufacture" });
    en.employees = 3000; en.revenue = 200; en.debt = 8000; en.risk = 40; en.stage = "mature"; en.age = 6;
  }
  const before = W.prov.list[0].dims.economy;
  for (let y = 1; y <= 2; y++) eco.tickYear(W, 31, y);
  const after = W.prov.list[0].dims.economy;
  const led = W.prov.list[0].ledger;
  ok("企业亏损推动经济活力下降", after < before, before.toFixed(2) + "→" + after.toFixed(2) + " margin=" + led.margin);
}

// 9) 财政赤字 → 省债上升；账本字段齐全
{
  const W = fakeWorld(); eco.ensurePools(W);
  W.prov.list[0].dims.livelihood = 95;               // 高民生支出
  eco.foundEnterprise(W, "江澜省", 77, { name: "某", industry: "service" });
  eco.tickYear(W, 88, 1);
  const led = W.prov.list[0].ledger;
  const seedDebt = Math.round(40000 * 10000 * 0.30);
  ok("赤字年度省债高于期初", led.balance < 0 && led.debt > seedDebt, "balance=" + led.balance + " debt=" + led.debt);
  ok("账本九项齐全", ["revenue", "expenditure", "balance", "debt", "debtInterest", "residentIncome", "consumption", "investment", "enterpriseOutput"].every(k => typeof led[k] === "number"), JSON.stringify({ rev: led.revenue, exp: led.expenditure }));
}

// 10) 企业产出增长直接推动本省 GDP（东海省无企业，GDP 保持原值）
{
  const W = fakeWorld(); eco.ensurePools(W);
  for (let i = 0; i < 3; i++) eco.foundEnterprise(W, "江澜省", 300 + i, { name: "增" + i, industry: "tech" });
  const g0 = W.prov.list[0].gdp, dong0 = W.prov.list[1].gdp;
  for (let y = 1; y <= 4; y++) eco.tickYear(W, 2024, y);
  const g1 = W.prov.list[0].gdp, dong1 = W.prov.list[1].gdp;
  ok("企业产出增长推高本省 GDP", g1 > g0 && dong1 === dong0, g0 + "→" + g1 + " / 东海 " + dong1);
}

// 11) 20 年长跑：无 NaN、dims 不越界、债务有限
{
  const W = fakeWorld(); eco.ensurePools(W);
  for (let i = 0; i < 4; i++) eco.foundEnterprise(W, "江澜省", 500 + i, { name: "稳" + i });
  let bad = "";
  for (let y = 1; y <= 20; y++) {
    eco.tickYear(W, 777, y);
    const e = W.prov.list[0], L = e.ledger;
    if (!isFinite(e.gdp) || e.gdp <= 0) bad = "gdp y" + y;
    if (e.dims.economy < 18 || e.dims.economy > 90) bad = "eco y" + y + "=" + e.dims.economy;
    if (e.dims.finance < 18 || e.dims.finance > 90) bad = "fin y" + y + "=" + e.dims.finance;
    if (!isFinite(L.debt) || L.debt < 0) bad = "debt y" + y + "=" + L.debt;
  }
  ok("20 年推进数值稳定", bad === "", bad || ("gdp=" + W.prov.list[0].gdp + " debt=" + W.prov.list[0].ledger.debt));
}

// 12) 多级账本：省/市/县期初建账，市、县逐年推进
{
  const W = fakeWorld(); eco.ensurePools(W);
  W.city = { list: [{ name: "明州市", isNation: false, gdp: 3000, pop: 400, dims: { economy: 50, finance: 50, livelihood: 50 } }] };
  W.county = { list: [{ name: "石鼓县", isNation: false, gdp: 230, pop: 31, dims: { economy: 50, finance: 50, livelihood: 50 } }] };
  const n = eco.initFiscal(W, 1);
  ok("省/市/县期初账本建齐", n >= 4 && W.city.list[0].ledger.revenue > 0 && W.county.list[0].ledger.debt > 0, "n=" + n);
  const d0 = W.city.list[0].ledger.debt;
  for (let y = 2; y <= 4; y++) eco.tickFiscal(W, y);
  ok("市县账本逐年推进", W.city.list[0].ledger.year === 4 && W.city.list[0].ledger.debt !== d0, "y=" + W.city.list[0].ledger.year + " debt=" + W.city.list[0].ledger.debt);
}

// 13) 预算追加记进本级账本，并在年末结算转为支出
{
  const W = fakeWorld(); eco.ensurePools(W);
  W.prov.list[0].self = true;
  eco.initFiscal(W, 1);
  const rev = W.prov.list[0].ledger.revenue;
  const q = eco.addBudgetSpend(W, "prov", Math.round(rev * 0.05));
  eco.tickYear(W, 9, 2);
  const L = W.prov.list[0].ledger;
  ok("预算追加进入当年支出", q > 0 && L.expenditure > Math.round(rev * 0.16), "q=" + q + " exp=" + L.expenditure + " rev=" + rev);
}

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fail) process.exitCode = 1;
