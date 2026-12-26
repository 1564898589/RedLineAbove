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
  /* 省级产业的底子：按省禀赋（hx32 的 13 类 trait）偏科，不搞每省一模一样的行业抽签 */
  var TRAIT_MIX = {
    metro:       { manufacture: 0.18, service: 0.34, agri: 0.10, energy: 0.10, tech: 0.28 },
    rich:        { manufacture: 0.24, service: 0.30, agri: 0.12, energy: 0.12, tech: 0.22 },
    coastal_mfg: { manufacture: 0.44, service: 0.18, agri: 0.10, energy: 0.10, tech: 0.18 },
    port_trade:  { manufacture: 0.30, service: 0.32, agri: 0.14, energy: 0.12, tech: 0.12 },
    logi:        { manufacture: 0.24, service: 0.34, agri: 0.18, energy: 0.12, tech: 0.12 },
    tech:        { manufacture: 0.18, service: 0.22, agri: 0.08, energy: 0.08, tech: 0.44 },
    heavy:       { manufacture: 0.40, service: 0.14, agri: 0.10, energy: 0.28, tech: 0.08 },
    energy:      { manufacture: 0.22, service: 0.14, agri: 0.12, energy: 0.46, tech: 0.06 },
    agri:        { manufacture: 0.18, service: 0.22, agri: 0.40, energy: 0.10, tech: 0.10 },
    eco:         { manufacture: 0.12, service: 0.30, agri: 0.32, energy: 0.10, tech: 0.16 },
    tourism:     { manufacture: 0.14, service: 0.44, agri: 0.18, energy: 0.12, tech: 0.12 },
    outflow:     { manufacture: 0.20, service: 0.28, agri: 0.34, energy: 0.10, tech: 0.08 },
    transfer:    { manufacture: 0.20, service: 0.18, agri: 0.30, energy: 0.22, tech: 0.10 }
  };
  var MIX_FLAT = { manufacture: 0.30, service: 0.28, agri: 0.18, energy: 0.12, tech: 0.12 };

  /* 省级企业名额：按 GDP 定 8~16 家，省再穷也不是只剩两三家 */
  function provQuota(gdp) { return clamp(Math.round(fin(gdp, 0) / 1500), 8, 16); }
  function pickIndustryOf(trait, r) {
    var w = TRAIT_MIX[trait] || MIX_FLAT, x = r(), acc = 0, i;
    for (i = 0; i < INDUSTRY.length; i++) { acc += fin(w[INDUSTRY[i].k], 0); if (x < acc) return INDUSTRY[i]; }
    return INDUSTRY[INDUSTRY.length - 1];
  }
  var NAME_A = ["云岭", "东华", "澜江", "中州", "南泽", "海云", "岭南", "西川", "北原", "江海",
    "青禾", "华胥", "越山", "临川", "松岭", "启元", "恒泰", "汇通", "博远", "正维"];
  var NAME_B = ["实业", "科技", "建设", "新能源", "生物", "智能", "精工", "文旅", "物流", "农业",
    "材料", "港务", "置业", "控股", "电子", "化工", "食品", "纺织", "医药", "环保"];
  var NAME_C = ["集团", "股份", "有限公司", "控股", "合伙企业"];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function aliveEnt(en) { return !!en && (!en.status || en.status === "active"); }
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
    var ind = opts.industry ? INDUSTRY.filter(function (x) { return x.k === opts.industry; })[0] : pickIndustryOf(opts.trait, r);
    if (!ind) ind = INDUSTRY[0];
    var nm = (opts.name) || (NAME_A[Math.floor(r() * NAME_A.length)] + NAME_B[Math.floor(r() * NAME_B.length)] + NAME_C[Math.floor(r() * NAME_C.length)]);
    var scaleF = opts.scale || (0.6 + r() * 1.2);           // 规模系数
    /* 规模上下限：小到一家乡镇厂，大到一省龙头，不出现"几家小作坊撑起一省"或天文数字 */
    var invest = clamp(Math.round((800 + r() * 4200) * scaleF), 300, 23000);   // 万元
    var employees = clamp(Math.round((60 + r() * 900) * scaleF), 30, 4400);
    // 营收锚定在人工成本的 2.6~4.2 倍（真实制造/服务企业的营收/工资比），避免一开局就永远亏损
    var payroll0 = employees * (4.6 + r() * 1.6);
    var revenue0 = clamp(Math.round(payroll0 * (2.6 + r() * 1.6)), 400, 80000);
    return {
      id: "ent:" + provName + ":" + (opts.seq || Math.floor(r() * 1e6)),
      name: nm,
      industry: ind.k,
      industryName: ind.n,
      prov: provName,
      city: opts.city || null,                          /* 市重点企业归属；省外企业暂不细分到市 */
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
  // climate：政策/预算/辖区态势合成后的企业气候（HX.dyn 注入）；favor：受过照顾的企业
  function tickEnterprise(en, ind, r, econFactor, climate, year) {
    var cl = climate || {};
    var indCl = (cl.byInd && cl.byInd[en.industry]) || {};
    var favor = (en.favor && fin(en.favor.until, 0) >= fin(year, 0)) ? en.favor : null;
    var ageRamp = en.age < 3 ? (1.05 + en.age * 0.06) : (en.age < 9 ? 1.05 : 1.0);
    var market = 0.9 + econFactor * 0.2;           // 省经济活力带来的市场系数
    var risk = clamp(en.risk + (r() - 0.55) * 8 + fin(cl.risk, 0) + fin(indCl.risk, 0) + fin(en.supplyRisk, 0) + fin(en.xpRisk, 0), 0, 100);
    if (favor) risk -= fin(favor.riskCut, 0);

    // 营收按阶段与市场变化
    var growth = (r() - 0.48) * 0.10 + (market - 1) * 0.08;
    if (en.stage === "new" || en.stage === "growing") growth += 0.05;
    if (en.stage === "declining") growth -= 0.08;
    if (risk > 70) growth -= 0.10;
    growth += fin(cl.grow, 0) + fin(indCl.grow, 0);
    growth += fin(en.tradeShock, 0) + fin(en.supplyCut, 0);
    growth += fin(en.xpCut, 0);   // 跨省上游供给冲击对增速的净拖累（HX.xChain 按企业个体货源明细折算）
    growth += fin(en.labGrow, 0);   // 劳动力到位率与技能匹配对产能释放/订单交付的影响（HX.labFactor）
    growth += fin(en.extOrdGrow, 0);   // 外部订单簿净增减（HX.extTrade 按国别买家订单明细折算）
    if (favor) growth += fin(favor.grow, 0);
    en.revenue = Math.max(0, Math.round(en.revenue * (1 + growth)));
    /* 承建的工程：政府工地上的钱进了这家企业的账（HX.dyn 每年结算一次） */
    var contractWan = fin(en.contract && en.contract.wan, 0);
    if (contractWan > 0) en.revenue = Math.round(en.revenue + contractWan);

    // 成本：人工 + 付息 + 经营（经营成本率 0.62~0.70，留出正常利润空间）
    var payroll = Math.round(en.employees * (4.6 + r() * 1.6) * fin(en.wageMul, 1));   // 万元/年（wageMul 为加薪抢人/用工荒工资压力倍率）
    var interest = Math.round(en.debt * 0.05);
    var cost = payroll + interest + Math.round(en.revenue * (0.60 + ind.risk * 0.08));
    en.profit = en.revenue - cost;

    // 税：亏损则免，盈利按行业税率（含一点韧性）；气候的税负与照顾的减免都在这里落地
    var taxRate = ind.tax * (1 + fin(cl.tax, 0) + fin(indCl.tax, 0));
    if (favor) taxRate *= (1 - fin(favor.taxCut, 0));
    en.tax = en.profit > 0 ? Math.round(en.profit * clamp(taxRate, 0.005, 0.25)) : 0;

    // 就业随经营阶段与盈亏变化（有粘性，不凭空无限扩张）
    var empMul = en.stage === "growing" ? 1.03 : en.stage === "mature" ? 1.005 : en.stage === "declining" ? 0.94 : 0.97;
    empMul += fin(cl.hire, 0) + fin(indCl.hire, 0);
    if (favor) empMul += fin(favor.hire, 0);
    if (contractWan > 0) empMul += clamp(contractWan / Math.max(en.revenue, 1) * 0.3, 0, 0.08);
    if (en.profit < 0) empMul = Math.min(empMul, 0.96);
    var empTarget = Math.max(10, Math.round(en.employees * empMul * (0.99 + r() * 0.02)));
    if (typeof en.hireCap === "number" && isFinite(en.hireCap)) { var hcEmp = Math.max(10, Math.round(en.employees * en.hireCap)); if (empTarget > hcEmp) empTarget = hcEmp; }
    en.employees = Math.round(en.employees + (empTarget - en.employees) * 0.6);

    // 风险：亏损抬升，盈利下降
    if (en.profit < 0) risk += 6 + (-en.profit) / Math.max(en.revenue, 1) * 40;
    else risk -= 3;
    en.risk = clamp(Math.round(risk), 0, 100);

    // 扩张：赚钱的成长/成熟企业把利润投回去，投资存量跟着涨
    if (en.profit > 0 && (en.stage === "growing" || en.stage === "mature") && en.risk < 65)
      en.invest = Math.round(en.invest * (1.02 + r() * 0.05));

    // 阶段迁移
    if (en.age === 0 && en.stage === "new") en.stage = "growing";
    else if (en.stage === "growing" && en.age >= 3 && en.profit > 0) en.stage = "mature";
    else if (en.stage === "mature" && en.profit < 0 && en.risk > 55) en.stage = "declining";
    /* 自然淘汰：高风险企业每年 3%~7% 撑不下去（风险越高越接近上限），
       企业池才有新陈代谢，不是一池子企业永远在营 */
    var bRate = 0.03 + clamp((en.risk - 55) / 45, 0, 1) * 0.04;
    if ((en.stage === "declining" || en.stage === "mature") && en.risk > 55 && r() < bRate) en.stage = "bankrupt";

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

  /* ---------------- 同级转移支付 ----------------
     同一层（全国各省 / 一省的地市 / 一市的县区 / 一县的乡镇）先按人头把
     上年财力摊平：人均财力高的按差额上解，低的按差额与人口占比受助。
     池子只在同级之间走，两头清账；上解最多当年收入的 6%，受助最多自身
     收入的 18% —— 转移支付是兜底，不是替谁养家。
     只读上年账本与人口、不抽随机数：同一种子算出来的每一笔都一样。 */
  function transferPlan(list, year) {
    var rows = (list || []).filter(function (r) {
      return !r.isNation && fin(r.gdp, 0) > 0 && fin(r.pop, 0) > 0;
    });
    var out = {};
    rows.forEach(function (r) { out[r.name] = { in: 0, out: 0 }; });
    if (rows.length < 2) return out;
    var caps = rows.map(function (r) {
      var rev = fin(r.ledger && r.ledger.revenue, 0);
      var pop = fin(r.pop, 1);
      return { r: r, rev: rev, pop: pop, cap: rev / Math.max(pop, 1) };
    });
    var popAll = caps.reduce(function (a, x) { return a + x.pop; }, 0);
    if (!(popAll > 0)) return out;
    var avg = caps.reduce(function (a, x) { return a + x.cap * x.pop; }, 0) / popAll;
    if (!(avg > 0)) return out;
    var senders = [], takers = [];
    caps.forEach(function (x) {
      if (x.cap > avg * 1.06 && x.rev > 0) senders.push(x);
      else if (x.cap < avg * 0.94 && x.rev > 0) takers.push(x);
    });
    if (!senders.length || !takers.length) return out;
    function wantOut(x) { return Math.min((x.cap - avg) * x.pop, x.rev * 0.06); }
    function needIn(x) { return (avg - x.cap) * x.pop; }
    var needAll = takers.reduce(function (a, x) { return a + needIn(x); }, 0);
    var pool = senders.reduce(function (a, x) { return a + wantOut(x); }, 0);
    if (!(pool > 0) || !(needAll > 0)) return out;
    var given = 0;
    takers.forEach(function (x) {
      var amt = Math.min(Math.round(pool * needIn(x) / needAll), Math.round(x.rev * 0.18));
      out[x.r.name].in = amt; given += amt;
    });
    var factor = given > 0 ? given / pool : 0;
    senders.forEach(function (x) {
      out[x.r.name].out = Math.round(wantOut(x) * factor);
    });
    /* 四舍五入的零头让最大的贡献者吃下：两端必须相等，不能凭空生钱 */
    var outAll = senders.reduce(function (a, x) { return a + out[x.r.name].out; }, 0);
    var diff = given - outAll;
    if (diff !== 0) {
      var top = senders.slice().sort(function (a, b) { return wantOut(b) - wantOut(a); })[0];
      out[top.r.name].out = Math.max(0, out[top.r.name].out + diff);
    }
    return out;
  }

  /* ---------------- 通用辖区财政账本（省/市/县三级共用） ----------------
     收入按 GDP 税基派生（财政质量调节），支出按人口与民生水平派生，
     缺口七成进债务、盈余最多还掉四成五 —— 财政不是余额数字，是有收支的账。
     转移支付（opts.transferIn / transferOut）在税基派生之后并入当年收支：
     受助算收入，上解算支出，债务口径不另开一套。
     preview=true 只算不落账，供开局初始化与 UI 预估用。 */
  function fiscalOf(row, opts) {
    opts = opts || {};
    var led = row.ledger || (row.ledger = {});
    var gdp = fin(row.gdp, 0), dims = row.dims || {};
    var finIdx = clamp(fin(dims.finance, 50), 0, 100);
    var liv = clamp(fin(dims.livelihood, 50), 0, 100);
    var taxBase = gdp * 10000 * 0.175 * (0.88 + finIdx / 100 * 0.28);
    var tIn = Math.max(0, Math.round(fin(opts.transferIn, 0)));
    var tOut = Math.max(0, Math.round(fin(opts.transferOut, 0)));
    var revenue = Math.round(taxBase * (1 + clamp(fin(opts.taxMood, 0), -0.2, 0.2))) + tIn;
    var debt = fin(led.debt, Math.round(gdp * 10000 * 0.30));
    var debtInterest = Math.round(debt * 0.045);
    var extra = fin(led.queueSpend, 0);                  /* 本年度预算追加（玩家编的盘子） */
    var expenditure = Math.round(gdp * 10000 * 0.160 * (0.92 + liv / 100 * 0.16)) + debtInterest + extra + tOut;
    var balance = revenue - expenditure;
    var newDebt = Math.max(0, Math.round(debt + (balance < 0 ? -balance * 0.7 : -Math.min(debt, balance * 0.45))));
    var out = { revenue: revenue, expenditure: expenditure, balance: balance, debtInterest: debtInterest,
      debt: opts.preview ? debt : newDebt, prevDebt: debt, extraSpend: extra, taxBase: Math.round(taxBase),
      transferIn: tIn, transferOut: tOut };
    if (!opts.preview) {
      led.queueSpend = 0;
      led.revenue = revenue; led.expenditure = expenditure; led.balance = balance;
      led.debt = newDebt; led.debtInterest = debtInterest; led.year = fin(opts.year, led.year);
      led.transferIn = tIn; led.transferOut = tOut;
    }
    return out;
  }

  // 开局/读档：为省/市/县/镇每一行建出期初账本（乡镇只做财政账，不跑企业引擎；全国行作为国家级账本）
  function initFiscal(W, year) {
    var n = 0;
    ["prov", "city", "county", "town"].forEach(function (tier) {
      var b = W && W[tier];
      if (!b || !b.list) return;
      b.list.forEach(function (row) {
        if (row.isNation && tier !== "prov") return;
        if (!row.ledger) row.ledger = { debt: Math.round(fin(row.gdp, 0) * 10000 * 0.30), queueSpend: 0 };
        var f = fiscalOf(row, { preview: true, year: year });
        var L = row.ledger;
        if (L.revenue === undefined) { L.revenue = f.revenue; L.expenditure = f.expenditure; L.balance = f.balance; L.debtInterest = f.debtInterest; L.year = year; }
        n++;
      });
    });
    return n;
  }

  // 市/县/镇逐年结算（省级与国家级由 tickYear/tickFiscal 分工，避免重复扣账）
  function tickFiscal(W, year) {
    var n = 0;
    ["city", "county", "town"].forEach(function (tier) {
      var b = W && W[tier];
      if (!b || !b.list) return;
      var T = transferPlan(b.list, year);
      b.list.forEach(function (row) {
        if (row.isNation || !(fin(row.gdp, 0) > 0)) return;
        var t = T[row.name] || { in: 0, out: 0 };
        var f = fiscalOf(row, { year: year, transferIn: t.in, transferOut: t.out });
        if (row.dims) row.dims.finance = clamp(fin(row.dims.finance, 50) + clamp(f.revenue > 0 ? f.balance / f.revenue * 4 : 0, -0.8, 0.8), 18, 90);
        n++;
      });
    });
    /* 全国账本：只有国家级的岗位会用到，但不该永远是期初数 */
    var pb = W && W.prov;
    if (pb && pb.list) pb.list.forEach(function (row) {
      if (!row.isNation || !(fin(row.gdp, 0) > 0)) return;
      fiscalOf(row, { year: year });
      n++;
    });
    return n;
  }

  // 玩家预算落账：按当年可用财力的比例计一笔追加支出，明年账上见
  function addBudgetSpend(W, tier, amount) {
    var b = W && W[tier];
    if (!b || !b.list) return 0;
    var row = b.list.filter(function (e) { return e.self; })[0];
    if (!row) return 0;
    if (!row.ledger) row.ledger = {};
    row.ledger.queueSpend = Math.round(fin(row.ledger.queueSpend, 0) + Math.max(0, amount));
    return row.ledger.queueSpend;
  }

  // 市级只读视图：本市重点企业 + 市财政
  function cityView(W, provName, cityName) {
    if (!W || !W.prov || !W.prov.list) return null;
    var prow = W.prov.list.filter(function (x) { return !x.isNation && x.name === (provName || ""); })[0];
    var city = W.city && W.city.list ? W.city.list.filter(function (x) { return x.name === cityName; })[0] : null;
    var ents = ((prow && prow.enterprises) || []).filter(function (en) { return en.city === cityName; });
    var alive = ents.filter(aliveEnt);
    var emp = 0, tax = 0, rev = 0;
    alive.forEach(function (en) { emp += en.employees; tax += en.tax || 0; rev += en.revenue; });
    return { name: cityName, city: city || null, fiscal: city && city.ledger ? city.ledger : null,
      enterprises: ents, alive: alive.length, employees: emp, taxIncome: tax, output: rev };
  }

  // 主 tick：推进各省企业池，汇总出省账本，并把企业经营/财政收支真正接回 dims 与 GDP
  // opts.climateFor(row) 由 HX.dyn 提供：政策/预算/辖区态势合成的企业气候
  function tickYear(W, seed, year, mulberry32Factory, opts) {
    if (!W || !W.prov || !W.prov.list) return { provinces: 0, enterprises: 0, tax: 0, output: 0 };
    var R = mulberry32Factory || rngFrom;
    var provN = 0, entN = 0, taxAll = 0, outAll = 0;
    var TP = transferPlan(W.prov.list, year);
    /* 全国企业部门的产出增速常态（上年实测，首年按开局口径 8.5%）：
       企业产出只在「快于全国企业部门」时才给本省 GDP 加分，水平本身不叠成无条件增速（0.21.1） */
    var entNorm = clamp(fin(W._entNorm, 0.085), -0.3, 0.3), entOutNow = 0, entOutPrev = 0;
    W.prov.list.forEach(function (e) {
      if (e.isNation) return;
      provN++;
      if (!Array.isArray(e.enterprises)) e.enterprises = [];
      /* 没有企业池的省不归本模块接管：避免把别省的企业当成自己的账去改 dims */
      if (!e.enterprises.length) return;
      var climate = null;
      try { climate = opts && opts.climateFor ? opts.climateFor(e) : null; } catch (err) { climate = null; }
      var econFactor = clamp((fin(e.dims && e.dims.economy, 50)) / 50, 0.4, 1.8);
      var r = R(seed + "|" + e.name + "|" + year);
      var ledger = e.ledger || (e.ledger = {});
      var prevRev = fin(ledger.enterpriseOutput, 0), prevEmp = fin(ledger.sectorEmployment, 0);
      var sumTax = 0, sumPay = 0, sumEmp = 0, sumRev = 0, sumProfit = 0, invest = 0, alive = 0, activeCount = 0, bankruptNow = 0;
      e.enterprises.forEach(function (en) {
        if (!aliveEnt(en)) return;
        activeCount++;
        var ind = INDUSTRY.filter(function (x) { return x.k === en.industry; })[0] || INDUSTRY[0];
        var out = tickEnterprise(en, ind, r, econFactor, climate, year);
        if (en.stage === "bankrupt") { en.bankruptcyYear = fin(opts && opts.activityYear, year); bankruptNow++; }
        sumTax += out.tax; sumPay += out.payroll + out.interest; sumRev += out.revenue;
        sumProfit += fin(en.profit, 0); sumEmp += out.employees;
        if (en.status === "active") { alive++; invest += en.invest; }
      });
      entN += e.enterprises.length;
      if (!activeCount) return;

      var outputGrowth = prevRev > 0 ? (sumRev - prevRev) / prevRev : 0;
      entOutNow += sumRev; entOutPrev += prevRev;
      var empRate = prevEmp > 0 ? (sumEmp - prevEmp) / prevEmp : 0;
      var margin = sumRev > 0 ? sumProfit / sumRev : 0;
      var gdp = fin(e.gdp, 0);

      /* ---- 省财政账本（万元）：税基按 GDP 派生，企业税源景气调节收入；刚性支出按人口与服务水平 ---- */
      var taxMood = fin(ledger.taxIncome, 0) > 0 ? clamp(sumTax / ledger.taxIncome - 1, -0.06, 0.06) : 0;
      var tp = TP[e.name] || { in: 0, out: 0 };
      var f = fiscalOf(e, { taxMood: taxMood, year: year, transferIn: tp.in, transferOut: tp.out });
      var revenue = f.revenue, expenditure = f.expenditure, balance = f.balance, debt = f.debt, debtInterest = f.debtInterest;

      /* ---- 因果：企业盈亏→经济活力；财政收支→财政质量；企业产出增长→GDP ---- */
      var ecoShift = clamp(margin * 3 + outputGrowth * 1.5 + empRate * 0.8 - bankruptNow * 0.2, -0.8, 0.8);
      var finShift = clamp((revenue > 0 ? balance / revenue : 0) * 4, -0.8, 0.8);
      if (e.dims) {
        e.dims.economy = clamp(fin(e.dims.economy, 50) + ecoShift, 18, 90);
        e.dims.finance = clamp(fin(e.dims.finance, 50) + finShift, 18, 90);
      }
      /* 企业 → GDP（0.21.1 改两遍）：这里先记下本省企业产出增速与利润率，等各省都结完，
         再按「当年全国企业部门的增速」算相对表现落到 GDP（见循环后的第二遍）。
         基准增速在 rankUpdate 的潜在增速里，这里只记相对表现。 */
      ledger._og = outputGrowth; ledger._mg = Math.round(margin * 1000) / 1000;
      ledger.marginPrev = fin(ledger.margin, margin);

      ledger.year = year;
      ledger.taxIncome = Math.round(sumTax);
      ledger.payroll = Math.round(sumPay);
      ledger.residentIncome = Math.round(sumPay);          /* 工资总额 = 居民收入的主要来源 */
      ledger.consumption = Math.round(sumPay * 0.62);      /* 工资大部分转成消费 */
      ledger.investment = invest;
      ledger.enterpriseOutput = Math.round(sumRev);
      ledger.outputGrowth = Math.round(outputGrowth * 1000) / 1000;
      ledger.sectorEmployment = sumEmp;
      ledger.jobsYoY = sumEmp - prevEmp;
      ledger.margin = Math.round(margin * 1000) / 1000;
      /* 0.93.137 破产出清：破产满 8 年的僵尸企业移出热池，累计破产数保留在 ledger.bankrupt */
      var closedKeep = [], prunedN = 0;
      e.enterprises.forEach(function (en) {
        if (en && en.status === "bankrupt") {
          var by = fin(en.bankruptcyYear, fin(en.closedYear, year - 9));
          if (year - by >= 8) { prunedN++; return; }
        }
        closedKeep.push(en);
      });
      if (prunedN > 0) {
        e.enterprises = closedKeep;
        ledger.archivedClosed = fin(ledger.archivedClosed, 0) + prunedN;
      }
      /* ---- 新设：企业池不是开局的死名单。按省级名额（8~16 家）补齐缺口，
             地方活力高补得快、破产多补得慢；每年一省最多新设 2 家。 ---- */
      var quota = provQuota(gdp);
      var gap = Math.max(0, quota - alive);
      var cycEnt = (opts && Number.isFinite(opts.cycleWave)) ? opts.cycleWave * 0.25 : 0;
      var want = clamp(0.08 + gap * 0.35 + (econFactor - 1) * 0.40 - bankruptNow * 0.22 + cycEnt +
        fin(climate && climate.entry, 0), 0, 2.0);
      want *= 0.6 + r();
      var nNew = Math.floor(want) + (r() < (want - Math.floor(want)) ? 1 : 0);
      if (nNew > 2) nNew = 2;
      if (nNew > gap) nNew = gap;
      var names = {};
      e.enterprises.forEach(function (x) { names[x.name] = 1; });
      var founded = 0;
      for (var ni = 0; ni < nNew; ni++) {
        var nr = R(seed + "|newent|" + e.name + "|" + year + "|" + ni);
        var cand = makeEnterprise(e.name, nr, { seq: e.enterprises.length, trait: e.trait });
        var guard = 0;
        while (names[cand.name] && guard < 12) {
          cand = makeEnterprise(e.name, nr, { seq: e.enterprises.length + guard + 1, trait: e.trait });
          guard++;
        }
        if (names[cand.name]) cand.name = cand.name.slice(0, Math.max(2, cand.name.length - 2)) + "新设" + (ni + 1);
        names[cand.name] = 1;
        cand.id = "ent:" + e.name + ":n" + year + ":" + e.enterprises.length;
        cand.openedYear = fin(opts && opts.activityYear, year);
        if (opts && Number.isFinite(opts.activityAbsYear)) cand.foundedYear = opts.activityAbsYear;
        cand.stage = "new";
        cand.age = 0;
        e.enterprises.push(cand);
        founded++;
      }
      ledger.founded = founded;
      ledger.closed = bankruptNow;
      ledger.alive = alive + founded;
      ledger.bankrupt = fin(ledger.bankrupt, 0) + bankruptNow;
      ledger.revenue = revenue;
      ledger.expenditure = expenditure;
      ledger.balance = balance;
      ledger.debt = debt;
      ledger.debtInterest = debtInterest;
      taxAll += ledger.taxIncome; outAll += ledger.enterpriseOutput;
    });
    /* 第二遍：企业产出快于当年全国企业部门 → 本省 GDP 加分；利润率比去年改善 → 小幅加分。
       用当年全国均值当基准，企业部门整体快慢不再叠成本省的无条件增速。 */
    var normNow = (entOutPrev > 0 && entOutNow > 0) ? clamp(entOutNow / entOutPrev - 1, -0.3, 0.3) : entNorm;
    W.prov.list.forEach(function (e) {
      if (e.isNation || !e.ledger || e.ledger._og === undefined) return;
      var gb = clamp((e.ledger._og - normNow) * 0.25 + (e.ledger._mg - fin(e.ledger.marginPrev, e.ledger._mg)) * 0.015, -0.03, 0.03);
      e.ledger.gdpBoostEnt = Math.round(gb * 1000) / 1000;
      if (e.gdp > 0) e.gdp = Math.round(e.gdp * (1 + gb) * 10) / 10;
      delete e.ledger._og; delete e.ledger._mg;
    });
    W._entNorm = normNow;
    return { provinces: provN, enterprises: entN, tax: taxAll, output: outAll };
  }

  // 招商落地：在指定省建立企业（供 nego 流程调用）
  function foundEnterprise(W, provName, seed, opts) {
    if (!W || !W.prov || !W.prov.list) return null;
    var e = W.prov.list.filter(function (x) { return !x.isNation && x.name === provName; })[0];
    if (!e) return null;
    if (!Array.isArray(e.enterprises)) e.enterprises = [];
    var r = rngFrom(seed + "|found|" + provName + "|" + e.enterprises.length);
    var used = {};
    if (opts && opts.avoid) Object.keys(opts.avoid).forEach(function (k) { used[k] = 1; });
    e.enterprises.forEach(function (x) { used[x.name] = 1; });
    var en = makeEnterprise(provName, r, opts || {});
    for (var g = 0; used[en.name] && g < 20; g++) en = makeEnterprise(provName, r, opts || {});
    if (opts && opts.avoid) opts.avoid[en.name] = 1;
    en.seq = e.enterprises.length;
    if (opts && Number.isFinite(opts.openedYear)) en.openedYear = opts.openedYear;
    if (opts && Number.isFinite(opts.foundedYear)) en.foundedYear = opts.foundedYear;
    e.enterprises.push(en);
    return en;
  }

  function activityCounts(row, year) {
    var out = { founded: 0, closed: 0, merged: 0 };
    (row && row.enterprises || []).forEach(function (en) {
      var oldBirth = /:n(\d+):\d+$/.exec(en.id || "");
      var opened = fin(en.openedYear, fin(en.pmYear, oldBirth ? Number(oldBirth[1]) - 1 : -1));
      var closed = fin(en.bankruptcyYear, fin(en.closedYear, -1) - 1);
      if (opened === year) out.founded++;
      if (en.status === "bankrupt" && closed === year) out.closed++;
      if (en.status === "merged" && en.mergedYear === year) out.merged++;
    });
    return out;
  }

  // 只读视图：给 UI 用，不暴露可变引用
  function provinceView(W, provName) {
    if (!W || !W.prov || !W.prov.list) return null;
    var e = W.prov.list.filter(function (x) { return !x.isNation && x.name === provName; })[0];
    if (!e) return null;
    var ents = (e.enterprises || []).filter(aliveEnt);
    var byStage = {}; STAGES.forEach(function (s) { byStage[s] = 0; });
    var empTotal = 0, taxTotal = 0;
    ents.forEach(function (en) { byStage[en.stage] = (byStage[en.stage] || 0) + 1; empTotal += en.employees; taxTotal += (en.tax || 0); });
    return { name: e.name, gdp: e.gdp, dims: { economy: e.dims && e.dims.economy, finance: e.dims && e.dims.finance }, enterprises: ents.length, byStage: byStage, employees: empTotal, taxIncome: taxTotal, ledger: e.ledger || null };
  }

  var API = {
    INDUSTRY: INDUSTRY, STAGES: STAGES, TRAIT_MIX: TRAIT_MIX,
    provQuota: provQuota, pickIndustryOf: pickIndustryOf,
    ensurePools: ensurePools, makeEnterprise: makeEnterprise, tickEnterprise: tickEnterprise,
    enterpriseForecast: enterpriseForecast, tickYear: tickYear, foundEnterprise: foundEnterprise, activityCounts: activityCounts,
    fiscalOf: fiscalOf, initFiscal: initFiscal, tickFiscal: tickFiscal,
    addBudgetSpend: addBudgetSpend, cityView: cityView,
    transferPlan: transferPlan,
    provinceView: provinceView, _rngFrom: rngFrom, _hashStr: hashStr
  };
  root.HX = root.HX || {};
  root.HX.economy = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
