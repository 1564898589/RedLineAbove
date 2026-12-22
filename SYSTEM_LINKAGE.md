# 系统联动核对

口径：`index.html` 0.92.38，原行号取 2026-12-22 15:33 快照，合流后按函数名定位。**有并行会话正在改 index.html，行号可能漂移，以函数名为准。**
三档：**已接通**＝数据真的一路写到底并回读；**半接通**＝写到了，但下游只读一半或只进文案；**断链**＝两页同名同义，中间没有代码。

## 一、已接通

| 链路 | 证据（函数 + 行号） | 落点 |
|---|---|---|
| 会议决议 → 企业气候 | meetingVote 36546 → 36642 `HX.dyn.policyShift` → 96032 policyShift 写 `G.entClimate` | 企业扩张/风险/用工 |
| 政策 → 执行 → 维度与 GDP | `HX.policy.tick` 93205；`applyPolicyEffect` 93171 写 row.dims、row.gdp、debt、pop | 省账本七维 |
| 政策当年支出 → 省财政 | 93293 `L.queueSpend += pay` → `fiscalOf` 91994 读 queueSpend 计入支出、92002 清零 | 结余七成转债务 |
| 预算 → 省财政 | confirmBudget 38014 → economyBudgetSpend 37977 → addBudgetSpend 92054/92060 | 同上 |
| 预算 → 企业气候 | 38049 `HX.dyn.budgetShift` → 96074 budgetShift | 企业扩张/风险 |
| 辖区态势 → 企业气候 | localClimate 95996（读 row.dims）→ climateForRow 96020 | 企业 tick 输入 |
| 企业 → 就业 → 失业/民生 | 92147 `ledger.sectorEmployment` → 95464 uTarget 读 sectorEmployment/jobsYoY/closed → 95499 写 dims.livelihood | 民生与失业率 |
| 企业 → 股市（上市/退市/EPS） | ipoYear 115637（省名录上市）、115701 EPS＝企业利润、delist 115617（破产退市） | 交易所名录 |
| 股市/房产 → 个人净资产 | netWorth 115125 并 stock.value 115598、estate.value 116382；月结快照 115147 | 净资产曲线 |
| 房价 → 省情 | tickMonth 116429：`S.idx` 由通胀＋econNow＋噪声；houseValue 116362 | 房价指数 |
| 房价 → 按揭（购房通道） | buyHouse 116481 → 116489 贷额＝房价×70% → applyLoan("mortgage") 115046；0.92.36 预览带月供 | 月供/欠款 |
| 房价 → 抵押额度 | `HX.wealth.collateralCap`＝名下房产估值×0.6−在还按揭；`loanCap("mortgage")` 读它，银行页额度说明读实时抵押额度（`probe-estate` 17/17、`probe-bank` 14/14，0.92.36） | 个人贷款额度 |
| 国际 → 出口与订单 → 企业 | extClimate 95357（`G.intl.climate`）→ 95438 extMult → 95459 `en.tradeShock` | 企业下年营收 |
| 国际 → 外资/合资/并购 | autoCorp 95002（fdiIn/jv/mna/divest 计数与事件） | 企业涉外行为 |
| 项目 → 企业（发包） | setContractor 96456 / contractTick 96486 | 工程落到名录内企业 |
| 关系 → 政治行为 → 晋升 | behavAction 25343 写 G.behav（behavAdd 25208）；PROMO_INPUTS 9828；promoVoiceW 7995「谁替你说话」把具名 NPC 折进比较线 | 提拔比较线 |
| 职位 → 行动 → 权限 → 晋升 | getAvailableActions 13524 → canDo 33293 → applyFx 33532 → promote 35144 | 行动格与任免 |

## 二、半接通

| 链路 | 证据 | 缺哪一段 |
|---|---|---|
| 企业 → 股价 | stepOne 115684 只用 macro 通胀＋噪声＋个股 beta；企业利润仅在 115701 每年折一次 EPS | 价格不读企业景气，企业也不受股价影响 |
| 房价 → 抵押/信贷 | 0.92.36 房贷已改读 `collateralCap`；其它贷款仍按工资 36/60 倍 | 消费/经营贷未与资产挂钩 |
| 国际 → 股市 | 全仓股价只读 `G.macro.nation.inflation` | intl climate 不进交易所 |
| 政策 → 项目 | TPL 的 `projects` 只是字符串（约 92300 段） | 不生成 G.projects，只在图上出现项目名 |
| 项目 → 财政 | 39382「跑资金」`p.funded+=got`；39384 `p.spent` 随进度加数 | p.spent 不进任何账本，超概算只影响卡面 |
| 资产 → 财务风险 | estate 月结欠费（116470）只 emit 一条「money」风闻；W.credit.score 只影响再贷款 | 不进纪律/审计，不生成催收或处置事件 |
| 人口 → 家庭层 | `G.world.famStat` 104226 只统计婚育丧离 | 不回写 row.pop；row.pop 另有四处写入（38794/38854/93067/109568） |
| 关系 → 事件 | incriminatingMem（MEM_RISK）驱动举报线 | 婚姻/家族关系不触发政治事件 |

## 三、断链

| 断链 | 证据 | 后果 |
|---|---|---|
| 财政 → 项目 | confirmBudget 38014/38049 只改气候与维度；G.projects.push 全仓仅 39151（接任补位）与 39208（玩家申报） | 预算排得再满，工地也没钱下来；项目钱来自"跑资金"随机拨付 39382 |
| 政策 → 项目 | policy 模块内无 G.projects 写入 | 政策"上的项目"永远只是文案 |
| 个人资产 → 纪律风险 | netWorth 115125 的第二消费者只有 bank 页与快照（全仓无第三处） | 身家再高也不产生财产申报/审计风险 |
| 股市 → 企业 | buy/sell 115? 只走 HX.wealth.post；无融资/回购/质押 | 股市是玩家的赌桌，不是企业的资金池 |
| 国际 → 企业资本 | autoCorp 95002 只计数与记事件 | 外资不增加企业投资/股本，撤资不减 |

## 四、同一数据多页面各算一遍

| 数据 | 各算的地方 | 风险 |
|---|---|---|
| 财政收支 | `HX.policy.snapshot` 92791（缺账自算 0.175/0.16 兜底）、fiscalOf 91982、economyHtml 本级/市级财政（38458 段）、指挥中心 109987 | 兜底公式与账本会给出两个数 |
| GDP / 人口 | policy snapshot 92791、macro nationView 953?、nationalGdpLive、economyHtml 全国分布 | 加权口径不同（pop 加权 vs 直接相加） |
| 企业数/就业/税收 | provinceView 92223 自加、economyHtml 企业表逐行加、macro 读 led.sectorEmployment 92147 | "在营"判定三处各写一遍 |
| 净资产 | netWorth 115125、estate.value 116382、stock.value 115598 | 三处都能答"我名下多少"，口径不一 |
| 房价 | houseValue 116362（月供/物业/出租/卖房/净资产/预览 6 处调用）＋S.idx 月漂移 | 同月不同页可能差一档 |
| 失业率 | macro 95464 主模型、94802 预览兜底、economyHtml 展示 | 预览与结算不同源 |

## 五、最优先要接的 5 条断链

1. **财政 → 项目**：把 BUDGET_ITEMS 的 infra/industry 档数折成项目额度，p.spent 记账时同步扣本级 ledger（38014 → 39384）。
2. **政策 → 项目**：TPL.projects 落成 1–2 条真实 G.projects（source="政策·名"），政策终止时随交接。
3. **个人资产 → 纪律**：审计/申报读 netWorth 与工资差额，生成「财产申报」事件，接 G.hidden.audit。
4. ~~房价 → 抵押~~（0.92.36 已接：`collateralCap` 房产估值×0.6−在还按揭；购房按揭按成交价七成另批；预览月供；违约处置留后续）。
5. **股市 → 企业**：stepOne 115684 读 `en.profit/risk`，企业 tick 反向读股价作融资成本，形成闭环。

**统一建议**：钱只走三条链——省/市 ledger（收支债务）、wealth（个人）、enterprise（企业）；页面一律读视图函数（provinceView / snapshot / netWorth / cityView），删掉 92791 那种 0.175/0.16 的页面自算兜底，缺账就显示零。