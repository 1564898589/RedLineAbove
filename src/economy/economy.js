/* ============================================================
   HX.economy —— 省级经济账本 + 企业池 + 因果链（阶段3 / A+ 分层）
   ------------------------------------------------------------
   设计原则（对齐总控第五条）：
   · 每个省（G.juris.prov.list 的非 isNation 行）持有独立企业池 enterprises[]。
   · 企业有完整生命周期：new→growing→mature→declining→bankrupt；有员工/投资/营收/利润/税/债务/风险。
   · 因果链：企业产出→就业→居民收入→消费→税收→省财政→省 GDP/dims 反馈。
   · 招商（HX.economy.foundEnterprise）真正建立企业实体并随后续 tick 建设/招聘/纳税，而不是只 +GDP。
   · 所有随机走注入的 RNG（mulberry32），同种子可复现。
   · 不直接改 UI；只改世界数据。UI 由渲染层读 HX.economy 的只读视图。
   ------------------------------------------------------------
   挂载：window.HX.economy（浏览器）/ module.exports（Node 测试）。
   ============================================================ */
(function (root) {
  "use strict";

  var INDUSTRY = [
    { k: "manufacture", n: "制造", base: 1.00, jobs: 1.15, tax: 0.055, risk: 0.30 },
    { k: "service", n: "服务", base: 0.86, jobs: 1.30, tax: 0.060, risk: 0.22 },
    { k: "agri", n: "农业", base: 0.62, jobs: 1.60, tax: 0.020, risk: 0.34 },
    { k: "energy", n: "能源", base: 1.12, jobs: 0.85, tax: 0.075, risk: 0.40 },
    { k: "tech", n: "科技", base: 1.20, jobs: 1.05, tax: 0.065, risk: 0.46 }
  ];
  var STAGES = ["new", "growing", "mature", "declining", "bankrupt"];
  var NAME_A = ["云岭", "东华", "澜江", "中州", "南泽", "海云", "岭南", "西川", "北原", "江海",
    "青禾", "华胥", "越山", "临川", "松岭", "启元", "恒泰", "汇通", "博远", "正维"];
  var NAME_B = ["实业", "科技", "建设", "新能源", "生物", "智能", "精工", "文旅", "物流", "农业",
    "材料", "港务", "置业", "控股", "电子", "化工", "食品", "纺织", "医药", "环保"];
  var NAME_C = ["集团", "股份", "有限公司", "控股", "合伙企业"];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rngFrom(s) {
    // 与游戏一致的 mulberry32 语义；若外部传入 mulberry32 优先用外部
    var a = hashStr(String(s));
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function ensurePools(W) {
    if (!W || !W.prov || !W.prov.list) return 0;
    var n = 0;
    W.prov.list.forEach(function (e) {
      if (e.isNation) return;
      if (!Array.isArray(e.enterprises)) { e.enterprises = []; n++; }
      if (!e.ledger) e.ledger = { taxIncome: 0, payroll: 0, investment: 0, consumption: 0, budget: 0 };
    });
    return n;
  }

  // 生成一家企业；seedKey 保证同种子同名同位次可复现
  function makeEnterprise(provName, r, opts) {
    opts = opts || {};
    var ind = opts.industry ? INDUSTRY.filter(function (x) { return x.k === opts.industry; })[0] : INDUSTRY[Math.floor(r() * INDUSTRY.length)];
    if (!ind) ind = INDUSTRY[0];
    var nm = (opts.name) || (NAME_A[Math.floor(r() * NAME_A.length)] + NAME_B[Math.floor(r() * NAME_B.length)] + NAME_C[Math.floor(r() * NAME_C.length)]);
    var scaleF = opts.scale || (0.6 + r() * 1.2);           // 规模系数
    var invest = Math.round((800 + r() * 4200) * scaleF);   // 万元
    var employees = Math.round((60 + r() * 900) * scaleF);
    // 营收锚定在人工成本的 2.6~4.2 倍（真实制造/服务企业的营收/工资比），避免一开局就永远亏损
    var payroll0 = employees * (4.6 + r() * 1.6);
    var revenue0 = Math.round(payroll0 * (2.6 + r() * 1.6));
    return {
      id: "ent:" + provName + ":" + (opts.seq || Math.floor(r() * 1e6)),
      name: nm,
      industry: ind.k,
      industryName: ind.n,
      prov: provName,
      scale: scaleF,
      invest: invest,
      employees: employees,
      revenue: revenue0,
      profit: 0,
      tax: 0,
      debt: Math.round(invest * (0.15 + r() * 0.35)),
      stage: opts.stage || "new",
      risk: Math.round(clamp(20 + r() * 40, 0, 100)),
      age: 0,
      status: "active"
    };
  }

  // 一家企业推进一年：成长/衰退/破产 + 产出
  function tickEnterprise(en, ind, r, econFactor) {
    var ageRamp = en.age < 3 ? (1.05 + en.age * 0.06) : (en.age < 9 ? 1.05 : 1.0);
    var market = 0.9 + econFactor * 0.2;           // 省经济活力带来的市场系数
    var risk = clamp(en.risk + (r() - 0.55) * 8, 0, 100);

    // 营收按阶段与市场变化
    var growth = (r() - 0.48) * 0.10 + (market - 1) * 0.08;
    if (en.stage === "new" || en.stage === "growing") growth += 0.05;
    if (en.stage === "declining") growth -= 0.08;
    if (risk > 70) growth -= 0.10;
    en.revenue = Math.max(0, Math.round(en.revenue * (1 + growth)));

    // 成本：人工 + 付息 + 经营（经营成本率 0.62~0.70，留出正常利润空间）
    var payroll = Math.round(en.employees * (4.6 + r() * 1.6));   // 万元/年
    var interest = Math.round(en.debt * 0.05);
    var cost = payroll + interest + Math.round(en.revenue * (0.60 + ind.risk * 0.08));
    en.profit = en.revenue - cost;

    // 税：亏损则免，盈利按行业税率（含一点韧性）
    en.tax = en.profit > 0 ? Math.round(en.profit * ind.tax) : 0;

    // 就业随营收增减（滞后、有粘性）
    var empTarget = Math.max(10, Math.round(en.employees * (0.94 + (en.revenue > 0 ? 0.08 : -0.4))));
    en.employees = Math.round(en.employees + (empTarget - en.employees) * 0.5);

    // 风险：亏损抬升，盈利下降
    if (en.profit < 0) risk += 6 + (-en.profit) / Math.max(en.revenue, 1) * 40;
    else risk -= 3;
    en.risk = clamp(Math.round(risk), 0, 100);

    // 阶段迁移
    if (en.age === 0 && en.stage === "new") en.stage = "growing";
    else if (en.stage === "growing" && en.age >= 3 && en.profit > 0) en.stage = "mature";
    else if (en.stage === "mature" && en.profit < 0 && en.risk > 55) en.stage = "declining";
    else if (en.stage === "declining" && (en.profit < 0 && en.risk > 75)) en.stage = "bankrupt";

    if (en.stage === "bankrupt" || (en.revenue <= 0 && en.debt > en.invest * 0.9)) {
      en.stage = "bankrupt";
      en.status = "bankrupt";
      en.employees = 0;
      en.tax = 0;
    }
    // 新阶段若恢复盈利，从 declining 拉回 growing（企业自救）
    if (en.stage === "declining" && en.profit > 0 && en.risk < 40) en.stage = "growing";

    en.age++;
    return { payroll: payroll, interest: interest, revenue: en.revenue, tax: en.tax, employees: en.employees };
  }

  // 一家企业的"预期纳税与就业"，给招商预览用
  function enterpriseForecast(en) {
    var ind = INDUSTRY.filter(function (x) { return x.k === en.industry; })[0] || INDUSTRY[0];
    var estTax = Math.max(0, Math.round(en.revenue * ind.tax));
    return { tax: estTax, employees: en.employees, invest: en.invest };
  }

  // 主 tick：推进所有省的企业池，汇总进省 ledger 与 dims/gdp，再由上层折回
  function tickYear(W, seed, year, mulberry32Factory) {
    if (!W || !W.prov || !W.prov.list) return { provinces: 0, enterprises: 0 };
    var R = mulberry32Factory || rngFrom;
    var provN = 0, entN = 0;
    W.prov.list.forEach(function (e) {
      if (e.isNation) return;
      provN++;
      if (!Array.isArray(e.enterprises)) e.enterprises = [];
      var econFactor = clamp((fin(e.dims && e.dims.economy, 50)) / 50, 0.4, 1.8);
      var r = R(seed + "|" + e.name + "|" + year);
      var sumTax = 0, sumPay = 0, sumEmp = 0, sumRev = 0, alive = 0, invest = 0;
      var activeCount = 0;
      e.enterprises.forEach(function (en) {
        if (en.status === "bankrupt") { return; }
        activeCount++;
        var ind = INDUSTRY.filter(function (x) { return x.k === en.industry; })[0] || INDUSTRY[0];
        var out = tickEnterprise(en, ind, r, econFactor);
        sumTax += out.tax; sumPay += out.payroll + out.interest; sumRev += out.revenue; sumEmp += out.employees;
        if (en.status === "active") { alive++; invest += en.invest; }
      });
      entN += e.enterprises.length;
      // 账本
      var ledger = e.ledger || (e.ledger = {});
      ledger.taxIncome = Math.round(sumTax);
      ledger.payroll = Math.round(sumPay);
      ledger.consumption = Math.round(sumRev * 0.42);   // 居民消费的粗估（企业营收的一部分转成消费）
      ledger.investment = invest;
      ledger.alive = alive;
      // 因果链只对"有在营企业"的省生效；无企业的省不动其 dims（由世界模拟层另行驱动）
      if (e.dims && activeCount > 0) {
        var ecoShift = clamp(alive > 0 ? (0.15 + Math.log10(alive + 1) * 0.6) : -0.8, -2, 3);
        var finShift = sumTax > 0 ? clamp(sumTax / Math.max(fin(e.gdp, 1), 1) * 60, 0, 3) : -0.5;
        e.dims.economy = clamp(fin(e.dims.economy, 50) + ecoShift, 18, 90);
        e.dims.finance = clamp(fin(e.dims.finance, 50) + finShift, 18, 90);
      }
    });
    return { provinces: provN, enterprises: entN };
  }

  // 招商落地：在指定省建立企业（供 nego 流程调用）
  function foundEnterprise(W, provName, seed, opts) {
    if (!W || !W.prov || !W.prov.list) return null;
    var e = W.prov.list.filter(function (x) { return !x.isNation && x.name === provName; })[0];
    if (!e) return null;
    if (!Array.isArray(e.enterprises)) e.enterprises = [];
    var r = rngFrom(seed + "|found|" + provName + "|" + e.enterprises.length);
    var en = makeEnterprise(provName, r, opts || {});
    en.seq = e.enterprises.length;
    e.enterprises.push(en);
    return en;
  }

  // 只读视图：给 UI 用，不暴露可变引用
  function provinceView(W, provName) {
    if (!W || !W.prov || !W.prov.list) return null;
    var e = W.prov.list.filter(function (x) { return !x.isNation && x.name === provName; })[0];
    if (!e) return null;
    var ents = (e.enterprises || []).filter(function (x) { return x.status !== "bankrupt"; });
    var byStage = {}; STAGES.forEach(function (s) { byStage[s] = 0; });
    var empTotal = 0, taxTotal = 0;
    ents.forEach(function (en) { byStage[en.stage] = (byStage[en.stage] || 0) + 1; empTotal += en.employees; taxTotal += (en.tax || 0); });
    return { name: e.name, gdp: e.gdp, dims: { economy: e.dims && e.dims.economy, finance: e.dims && e.dims.finance }, enterprises: ents.length, byStage: byStage, employees: empTotal, taxIncome: taxTotal, ledger: e.ledger || null };
  }

  var API = {
    INDUSTRY: INDUSTRY, STAGES: STAGES,
    ensurePools: ensurePools, makeEnterprise: makeEnterprise, tickEnterprise: tickEnterprise,
    enterpriseForecast: enterpriseForecast, tickYear: tickYear, foundEnterprise: foundEnterprise,
    provinceView: provinceView, _rngFrom: rngFrom, _hashStr: hashStr
  };
  root.HX = root.HX || {};
  root.HX.economy = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
