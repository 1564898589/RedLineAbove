# 《红线之上》主需求总账（MASTER_REQUIREMENTS）

> 依据：用户 2026-12-18 总控指令（19 章，原文见会话附件）；旧版逐条清单仍保留在 `_dev/REQUIREMENTS.md`。
> 本文件是 19 章口径下的总账：每条需求给出编号、内容、所属系统、实现文件、数据结构、玩家入口、关联系统、验收标准、实际测试结果、当前状态。
> 状态只使用：`已实现且验证通过` / `已实现但未验证` / `部分实现` / `实现质量不合格` / `尚未实现` / `外部条件阻塞`。
> **判定规则：函数存在、页面存在、按钮存在、文档写过都不算完成；必须有可复跑的测试证据或代码—数据链路证据。**
>
> 最后更新：2026-12-19（版本 0.20.0「世界运转」）
>
> **V13 口径说明**：用户 2026-12-18 下达的 V13 总控指令（三十部分）与 2026-12-19 的参考体系（第三十一、三十二部分）为最新最高依据。V13 逐部分状态与证据统一记在 [`_dev/V13_验收台账.md`](../_dev/V13_验收台账.md)；世界观设定见 [`docs/世界观设定.md`](./世界观设定.md)；参考体系原文见 [`_dev/参考体系_31-32.md`](../_dev/参考体系_31-32.md)。本文件以下 19 章口径（M* 编号）继续有效，作为底层系统需求总账。

## 一、总览

| 状态 | 条数 |
|---|---|
| 已实现且验证通过 | 48 |
| 已实现但未验证 | 2 |
| 部分实现 | 25 |
| 实现质量不合格 | 0 |
| 尚未实现 | 5 |
| 外部条件阻塞 | 1 |
| **合计** | **81** |

本轮新增/变化聚焦第五章开局重做：`index.html` 增六维出身背景（城乡/家底/资源/家风/学历/专业，各 4–5 档有给有收）、履历时间线（毕业年龄＋入职途径年限）、六条入职途径七件事（进入条件/初始岗位/可接触工作/优势/限制/转换条件/后续空间）与资格拦截、七步开局流程（世界与时代背景→家庭与成长环境→教育与职业经历→入职途径→地区与岗位→人物预览→确认进入游戏）；`G.bg` 入档并进 `SAVE_DEFAULTS`，背景影响属性/动作效率/晚间学习消耗/故事选项，学习 10 次或工作 12 次补短板；旧六参 `startGame` 保持中性兼容。`_dev/probe-v8start.mjs` 15 组 ALL OK，`_dev/shot-start.mjs` 19/19，`_dev/audit-v9copy.mjs` ALL OK，V8/V9/phase 回归全绿。

---

## 二、分章需求总账

### 第一章 任务性质与总体目标

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M01-01 | 完全架空现代国家，不混入真实国名/人名/机构设定 | 世界观 | `src/data/geo_base.js`、`index.html` | GEO_NOTE、虚拟十省 | 开局/地图 | 地图、人物、事件 | 全库无真实国家/人名作为设定 | `_dev/probe-identities.mjs` 通过；地图页虚构声明可见 | 已实现且验证通过 |
| M01-02 | 保留成熟模块、单文件离线可运行 | 工程 | `index.html`、`_dev/build.mjs` | 14 模块内联，5.39 MB | 双击 `index.html` | 全部系统 | 零依赖、无外链运行时 | 构建输出 14 模块 832.5 KB，index 5.39 MB；全部探针经本地静态服务走同一文件 | 已实现且验证通过 |
| M01-03 | 禁止只 UI 不接数据、假数据、空按钮、假测试 | 工程纪律 | `_dev/probe-v8policy.mjs`、各 probe | `page.eval` 状态断言 | — | 测试体系 | 新功能必须有真实状态变化断言 | 政策 10 组断言覆盖状态/账本/幂等/交接；回归 8 套全绿 | 已实现且验证通过 |
| M01-04 | 历史指令与旧会话上下文可追溯 | 工程 | `_dev/总控指令.md`、`_dev/V8_审查与路线.md`、本文件 | 文档索引 | — | 需求总账 | 历史要求可查，不可查的明确标注 | 本会话仅有 19 章新指令与仓内 V8/V9/V10 文档；更早会话原文不可访问 | 外部条件阻塞 |

### 第二章 理解项目并建立需求总账

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M02-01 | 建立 19 章口径的总账（编号/内容/系统/文件/数据/入口/关联/标准/测试/状态） | 工程 | `docs/MASTER_REQUIREMENTS.md` | 本文件 | — | 全部 | 每章条目可追溯 | 本文件已建 | 已实现但未验证 |
| M02-02 | 系统关联检查（政策→预算→拨款→项目→地区→人口企业→财政→评价→历史；任免→权限→工作台→交接→履历；开局→能力→任务→路线；地图→详情→世界→存档） | 工程 | `_dev/ACCEPTANCE.md`、各 probe | 联动断言 | — | 全部 | 每条链路有可复跑断言 | 政策链路（预算 queueSpend、项目、区域、历史、交接）已由 probe-v8policy 断言；其余链路部分有旧断言，完整矩阵见 `_dev/ACCEPTANCE.md` | 部分实现 |
| M02-03 | 仅展示不联动的位置补齐为真实联动 | UI/数据 | `index.html`、`src/*` | 各屏读写 G/HX | 各屏 | 全部 | 修改数据后界面/状态随之变化 | 0.19.0 政策屏 10 卡均接真实数据；`_dev/REQUIREMENTS.md` 中部分旧条目仍待补 | 部分实现 |

### 第三章 统一世界模型与时间系统

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M03-01 | 统一世界状态、稳定 ID、单一数据源（地图/人口/财政/新闻一致） | 世界状态 | `index.html`、`src/world/*`、`src/economy/*` | `G.juris.prov.list` 等，省/市/县/镇/村名称层级 | 地图/经济/财政 | 地图、经济、政策 | 各屏读取同一数据 | 政策快照从 `G.juris.prov.list` 汇总，与省账本一致（Y1 sumSpend===sumQueue） | 部分实现 |
| M03-02 | 时间推进 日/月/季度/年/届 | 时间 | `index.html`、`src/world/policy.js` | `G.year/month`、`BAL.termEvery=5`、`policy.terms` | 结束月/年终/换届 | 全部 | 各粒度结算幂等且届次正确 | 月/年/届已验证（LONG 第 6 年开第 2 届）；日/季度无独立结算入口 | 部分实现 |
| M03-03 | 结算幂等（刷新/读档/切屏不重复扣款、升迁、立项） | 时间/存档 | `src/world/policy.js` `tick` 的 `P.lastYear` 守卫 | `policy.lastYear` | 年终/读档 | 财政、政策 | 同一年重复 tick 不产生变化 | `Y1.idem===true`；`MIG` 旧档迁移通过 | 已实现且验证通过 |
| M03-04 | 因果记录（时间/对象/前后/原因/关联政策项目人物外部因素/后续） | 编年史/政策 | `src/world/policy.js` `addRecord/log/annal`、`index.html` annals | `policy.policies[].records/yearLog/log`、`G.annals` | 时代政策/邸报/编年史 | 政策、历史、事件 | 每条记录可查时间和原因 | Y1 记录实施、LONG 记录届中评估/任期总结/换届；`annals` 增加「政事」 | 部分实现 |
| M03-05 | 不虚构精确归因 | 政策/经济 | `src/world/policy.js` | 区域执行 reason 带真实百分比/分数 | 政策详情 | 经济 | 原因必须引用真实数值 | `Y1.badReason=[]`；25 条原因均含数字 | 已实现且验证通过 |

### 第四章 国家地图与行政区全面重构

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M04-01 | 国家→省→市→县→乡镇→村的完整行政层级 | 地图/区划 | `src/world/map.js`、`drill.js`、`village.js` | `mapSel.k/d/city/county/town/village`，1,320 乡级 12,562 村/社区 | 地图点击/下钻/返回 | 经济、政策 | 每级可下钻可返回、上级在册 | `probe-v8village` D4/BACK/SWEEP、`probe-v8drill` 12 组、`probe-v8road` 全 OK | 已实现且验证通过 |
| M04-02 | 每个地区有独立身份与字段（人口/经济/财政/设施/机构/官员/项目等） | 区划 | `src/world/admin.js`、`drill.js`、`src/economy/economy.js` | 省行含 ledger/gdp/pop/dims/enterprises；县乡字段较简 | 地图详情/经济页 | 经济、政策 | 各级字段在册可取，同级互不复制 | 省/市/县字段由旧 test-phase2/economy 覆盖；村级字段以确定性生成较简 | 部分实现 |
| M04-03 | 地图操作：缩放/拖动/选择/返回/定位/搜索/详情/密度随缩放 | 地图 | `src/world/map.js`、`drill.js` | zoom/pan/mapSel/mpLocate | 地图屏 | 全部 | 所有操作真实改视图或选择状态 | `probe-v8map` 9 组 OK、`probe-v8drill` ALL OK | 已实现且验证通过 |
| M04-04 | 至少 11 个真实地图图层 | 地图 | `src/world/map.js` `MP_LAYERS/mpLayerMetric/mpLayerFill/mpLayerNote` | 13 层：经济/人口/地形/资源/设施/财政/企业/项目/公路/铁路/政策/生态/民生 | 地图工具栏 | 交通、项目、政策、企业、财政 | 图层可切换且含义真实，数量≥11 | `probe-v8map` LAYER COUNT `{n:13, distinctNotes:13, distinctFills:13, allLayersOk:true}`、`LAYERS EXPECT OK`、0 console 错误；13 层逐一真实读 G 数据并给出含数值标题/说明 | 已实现且验证通过 |
| M04-05 | 地理差异（沿海/内陆/山区/平原、资源、交通、城乡） | 地图/数据 | `src/data/geo_base.js`、`drill.js` | 真实自然地理底图＋虚构省界 | 地图 | 经济 | 地图表现与数据差异一致 | `probe-v8drill` ELEM（地形/水系/聚落/邻域）；经济差异 test-economy | 部分实现 |
| M04-06 | 地图操作/建设改变真实状态 | 地图/项目/设施 | `src/world/drill.js`、`transport.js`、`index.html` | fac、projects、交通线路 | 建设/地图 | 项目、交通、政策 | 建项目/通车后地图与账本变化 | `probe-v8transport` CHAIN、`test-fac 17/17`、`probe-v8drill` | 已实现且验证通过 |
| M04-07 | 企业在地图上定位 | 地图/企业 | `index.html` `macroLocateEnt`、`src/economy/macro.js` `locate`、`src/ui/scenes.js` 企业详情按钮 | `G.mapSel.focusEnt/focusName`、下钻 `d=3 city/county/town` | 企业详情「在地图上定位注册地」/企业列表「地图」 | 企业、地图 | 点企业定位注册地 | `probe-v8macro` M10 EXPECT OK：按钮存在且 `macroLocateEnt` 切到地图屏、`sel.focusEnt===企业 id`、下钻至镇级、`.gd-sel` 高亮 1 处、面包屑含省/市/县/镇、0 console 错误 | 已实现且验证通过 |
| M04-08 | 世界稳定可扩展（新增政策/项目不破地图与存档） | 世界状态 | `index.html`、`_dev/build.mjs`、`src/world/policy.js` | SAVE_DEFAULTS/SAVE_PASSED 白名单 | 读档/开局 | 全部 | 新增模块不破坏旧档和地图 | `smoke 27/27`、`MIG ok:true`、`HX_DEBUG.policy().ok` | 已实现且验证通过 |

### 第五章 开局身份、出身与人生路线

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M05-01 | 出身设定：家庭/城乡/经济/教育/专业/初职/履历/入口/年龄/资历/地区/岗位/能力/关系/机会限制 | 开局 | `index.html` BG_DIMS/startGame/idBgRowHtml | G.bg（labels/timeline/growth）入 SAVE_DEFAULTS | 新开局七步+身份卡 | 人物、职位、故事 | 各要素有选项且入人物档案 | `probe-v8start` 六维 24 档有给有收、学历＋入职年限推年龄与时间线、G.bg 入档并在身份卡显示；`shot-start` 19/19 | 已实现且验证通过 |
| M05-02 | 出身真实影响玩法且不永久锁死 | 开局/规则 | `index.html` bgEffects/pcTraitBgFx/actCostOf/bgAfterAction；`src/story/content.js` v9-bg-* | 属性、conn/heat/learn、acts、growth | 开局后/工作台/事件 | 职位、仕途 | 不同出身可测出不同数值/机会 | `probe-v8start`：城乡/家底改属性与效率，晚间学习 3→5，故事选项按专业/城乡增减，学习 10 次补齐短板 +1；旧入口保持中性 | 已实现且验证通过 |
| M05-03 | 多种进入仕途路线 | 开局/仕途 | `index.html` ORIGINS/ORIGIN_ENTRY/bgRouteBlock/entryPlanHtml | 六条途径七要素＋资格规则 | 开局第四步 | 职位 | 不同来路进入不同起点 | `probe-v8start`：六条途径均具备七要素与 workYears/priorWork/initialJob，中专拦选调/县府办，人文社科拦技术岗，pickOrigin 不可绕过；`shot-start` 带入职关与分口 | 已实现且验证通过 |
| M05-04 | 七步开局流程（每步可返回、说明影响） | 开局 UI | `index.html` START_STEPS/startStepBodyHtml | 正文7步：世界与时代背景→家庭与成长环境→教育与职业经历→入职途径→地区与岗位→人物预览→确认进入游戏 | 新开局 | 开局 | 7 步且每步可回退并说明影响 | `probe-v8start` 七步顺序/回退/单屏断言；`shot-start` 7 步截图与 7 条不同“这一步影响” | 已实现且验证通过 |
| M05-05 | 开局→能力→任务→路线闭环 | 开局/仕途 | `index.html`、`src/world/admin.js`、`src/story/content.js` | 能力、背景事件、路线要务 | 工作台 | 职位、任务 | 开局选择改变任务与路线 | 开局→能力/背景事件/短板成长由 `probe-v8start` 断言；路线任务由 `probe-v8admin` 覆盖，但跨模块链路的专项联动断言仍待补 | 部分实现 |

### 第六章 职位体系与不同岗位独立玩法

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M06-01 | 不同层级/部门/岗位有独立玩法 | 职位/工作台 | `src/world/admin.js`、`index.html` | ROLES 15 级、DEPTS、TRACKS、要务 | 工作台 | 任务、仕途 | 不同岗位面板/任务不同 | `probe-v8admin` ALL OK（路线×正副职、批办闭环） | 部分实现 |
| M06-02 | 权限随岗位变化并真实拦截 | 职位/权限 | `src/world/policy.js` `playerLevel/act`、`admin.js` | `ROLES[G.rank].tier`、`OP_REQ` | 时代政策 | 政策 | 越级操作必须拒绝且提示所需层级 | `probe-v8policy` OPS：一级科员/省长/国家三级权限拦截与放行断言通过 | 已实现且验证通过 |
| M06-03 | 任免/交流/交接/退休闭环 | 人事 | `index.html`、`src/world/dynamics.js`、`policy.termHook` | leadership、handovers、term inherit | 中央领导/换届 | 人物、政策 | 人事变化触发交接且履历留痕 | 政策换届交接四分支 `INHERIT` 通过；整体任免链旧 dynamics/admin 覆盖 | 部分实现 |
| M06-04 | 工作汇报来自真实记录 | 工作台 | `index.html`、`src/world/policy.js` `addRecord` | yearLog/records/ops | 工作台/时代政策 | 政策、历史 | 汇报数字与真实账本一致 | 政策年度报告引用 yearSpend/计划/届中评估；其余工作台汇报未全量核对 | 部分实现 |
| M06-05 | 职业评价真实、不靠点击刷升迁 | 仕途/考核 | `src/world/admin.js`、`index.html` | 考核、政绩 | 仕途 | 经济、政策 | 升迁受真实指标与考评约束 | 旧 test-phase4/smoke 覆盖；专项反点击刷分未做 | 部分实现 |

### 第七章 历届领导集体与时代政策系统（本轮重点）

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M07-01 | 每届有起止年份/成员/接任状态/时代背景/历史任务/发展理念/国家战略/政策组合/中长期规划/重点工程/部门分工/财政安排/阶段目标/实施风险/任期总结/遗留问题/长期影响 | 时代政策 | `src/world/policy.js` `openTerm/buildProgram/refreshProgram/closeTerm` | `G.policy.terms[]`（startYear/endYear/leader/members/accession/themes/themeScores/policies/inherit/program/midReview/summary） | 时代政策屏 | 经济、财政、人事 | 每届对象字段完整且非空 | `probe-v8policy` BOOT/LONG：10+ 字段、goals≥3、depts≥1、projects≥2、stageGoals=3、risks≥2；`HX_DEBUG.policy()` ok | 已实现且验证通过 |
| M07-02 | 时代主题由真实条件推导，确定可复现，并含适用条件/资源/收益/代价/风险/周期/退出 | 时代政策 | `src/world/policy.js` `THEMES/evaluateThemes` | 8 主题 `score/why/need/benefit/cost/risk/duration/exit/picks` | 时代政策-时代主题 | 经济、人口、财政 | 同种子同输入结果一致；主题非随机命名 | BOOT `themes=3/themeScores=8/themeWhy=true`；DET 重开同签名字符串一致 | 已实现且验证通过 |
| M07-03 | 领导治理特质影响决策（预算上限、调整阈值、跨届容忍） | 时代政策 | `src/world/policy.js` `leaderProfile/leaderFromLeadership/createPolicy/buildMidReview/openTerm` | `leaderProfile`：style/traits/label/bias/budgetCapShare/adjustThreshold/inheritTolerance | 时代政策-总览 | 人事、财政 | 不同特质产生不同预算/调整/接续结果 | BOOT 显示性格与预算上限；特质分支已接入但未做同局对照测试 | 已实现但未验证 |
| M07-04 | 施政纲领与真实指标挂钩及完整政策数据结构 | 时代政策 | `buildProgram/createPolicy` | `program.goals`、`policies[]`（id/name/tplId/themeId/stage/lag/dur/budgetAlloc/spent/goals/records/costs/risks/related/conflicts） | 时代政策-施政目标/政策详情 | 财政、经济 | 每项政策字段齐全，目标基准来自真实快照 | BOOT/LONG 断言；`selfTest` ok；`policyEval` 输出进度 | 已实现且验证通过 |
| M07-05 | 生命周期：提出→论证→批准→实施→评估→调整/暂停/结束 | 时代政策 | `createPolicy/tick/adjustPolicy/pausePolicy/resumePolicy/terminatePolicy/closeTerm` | `records[]`、`p.stage`、`STAGE_N` | 政策详情生命周期 | 财政、历史 | 每阶段有记录，非法流转被拒 | OPS 记录「提出/论证/批准/实施/调整」；ARCH/LONG 有评估/交接；暂停/恢复/终止测试通过 | 已实现且验证通过 |
| M07-06 | 传导链：国家战略→部门计划→地方安排→预算→项目/企业→人口服务→地方反馈 | 时代政策/经济 | `buildProgram/refreshProgram/tick/act` | `program.depts[].planTxt`（年度计划）、`program.depts/fiscal/projects`、`p.regional`、`ledger.queueSpend`、`regional.feedback`、`p.lastTransmit` | 时代政策各卡 | 部门、地方、财政、项目、企业、人口 | 每环有真实数据且与下一环一致 | 预算与省份 queueSpend 精确相等（Y1 9,157,242）；部门年度计划/项目/反馈有断言；`p.lastTransmit` 记录预算→重点工程→全国人口/七维年度结果并在政策详情展示（BOOT deptPlans、Y1 transmitOK） | 已实现且验证通过 |
| M07-07 | 地方执行差异及原因：完整/部分/延迟/调整/暂缓/待启动/未安排 | 时代政策 | `tick` 省级执行循环、`initRegional` | `p.regional[prov]`：status/reason/exec/spend/alloc/budgetFit/... | 时代政策-区域执行地图/列表 | 财政、地方 | 同政策各省状态不同且原因含真实数值 | Y1：complete 35/adjusted 15/pending 10，`varied=5`，`reasonsN=25`，`badReason=[]`；SCREEN 区域地图可选省 | 已实现且验证通过 |
| M07-08 | 滞后期（短/中/长；教育不瞬时出人才，未建成基建不见效） | 时代政策 | `TPL[].lag`、`tick` `p.age>p.lag` 门槛与 ramp | `effectFromYear/effectFromAbs`、模板 lag（含 edu/infra/rail/tech/population=3–4） | 政策详情 | 教育、基建、经济 | 滞后期满前不得计效果，且见效年=创建年+lag+1 | Y1 `lagBad=[]`、`premature=[]`；LONG `effBad=[]`；selfTest 含滞后断言 | 已实现且验证通过 |
| M07-09 | 政策组合冲突与取舍，不保证全成功 | 时代政策 | `activeConflictMap/applyPolicyEffect/tick` | `conflicts/side`、`conflictMul`、`adjustThreshold` | 时代政策-风险/政策详情 | 经济、财政 | 冲突降低效果；部分政策调整或未达成 | LONG：4 项达成、1 项调整后跨届继续、1 项终止；ARCH 显示遗留问题 2 项 | 已实现且验证通过 |
| M07-10 | 跨届接续：继续/调整/暂停/终止，且研究上届在建项目/基础设施/人口/产业/公共服务/机构人事/地方反馈/历史 | 时代政策 | `buildProgram/legacyOf` 交接逻辑、`closeTerm` 总结 | `program.legacyRead`（在建/完工项目、已竣工/在建设施、上届地方反馈、上届领导、接任短板）、`inherit`、`summary.inherited/impact/stocks/legacy`、`P.history` | 时代政策-档案/总览 | 财政、项目、人事、历史 | 四种决定均能发生且已建资产/债务/记录不清零；纲领背景读取上届现状 | LONG 实际产生 continue；`INHERIT` 受控用例验证四分支；背景写入上届移交存量/交接任务，`summary.stocks` 写入离任存量（BOOT legacy/bg/tasks、LONG impact/stocks） | 已实现且验证通过 |
| M07-11 | 届中评估与任期总结均来自真实记录 | 时代政策 | `buildMidReview/closeTerm/policyEval` | `term.midReview`、`term.summary`（verdict/achievements/shortfalls/legacy/impact/policies/gdpChg） | 时代政策-中期评估/政策档案 | 历史、财政 | 结论含进度/预算/问题/调整与总结 | LONG：届中 goal 0.7223、adj 1；期末 verdict 总体达标、4/6 达成、遗留 2、impact 非空；ARCH 可读 | 已实现且验证通过 |
| M07-12 | 玩家按职级参与（反馈/本地方案/本省调整/建议调整/新增议题/暂停恢复终止） | 时代政策 | `playerLevel/act/OP_REQ/availableTemplatesForNew` | `policy.ops[]`、`regional.feedback/execBonus/allocMul/intensity` | 政策详情操作按钮 | 职位、财政 | 权限不足提示明确；合法操作写入记录并生效 | OPS：a1 拒绝、a2 反馈（+4%）、a2dup 拒绝、a3/a4 通过、a5 拒绝、a6 调整采纳（预算×0.85）、a7 新增立项、a8/a9 暂停恢复、a10 终止；ops=11 okN=8 | 已实现且验证通过 |
| M07-13 | 政策界面：本届总览/时代主题/目标/清单/详情/区域地图/预算/风险/中期评估/档案；每项解释为什么/谁/成本/困难地区/实际变化 | 时代政策 UI | `screenHtml/overviewCard/themesCard/goalsHtml/policyListCard/policyDetailCard/regionMapCard/budgetCard/risksCard/midReviewCard/archiveCard` | 只读渲染真实 G.policy 与快照 | 导航「时代政策」 | UI、政策 | 十块齐全；无占位文本/NaN/undefined；不横向溢出；切省/切届可用 | SCREEN：10 卡、10 个 SVG rect、10 项关键词全 true、hasLife/hasLock/hasFb true、bad=false、ovf=0、选省成功；ARCH 切届通过 | 已实现且验证通过 |
| M07-14 | 存档兼容：政策数据入档、旧档补齐、幂等迁移 | 存档 | `index.html` SAVE_DEFAULTS/`continueGame`、`policy.ensure` | `G.policy` 初始对象、`SAVE_DEFAULTS.policy` | 读档 | 存档 | 旧档删除政策字段后可迁移重开且类型正确 | MIG `{ok:true,badType:[],miss:[],gained:0}`；smoke 旧档迁移通过 | 已实现且验证通过 |

### 第八章 财政、经济、企业与人口闭环

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M08-01 | 多级财政账本与转移支付，政策预算真实入账 | 财政 | `index.html`、`src/economy/economy.js`、`src/world/policy.js` | `ledger.revenue/expenditure/debt/queueSpend` | 财政屏/时代政策预算 | 政策、项目 | 政策支出计入省份支出且不重复 | Y1：`sumSpend=9,157,242 === sumQueue`；`idem=true`；旧 test-transfer 10/10 | 已实现且验证通过 |
| M08-02 | 企业生命周期与经营→就业→税收→财政→GDP 传导 | 经济 | `src/economy/economy.js`、`src/economy/macro.js` | `enterprises[]`、`prov.ledger` | 经济/企业详情 | 财政、人口 | 经营变化改变就业与税收 | `test-economy 16/16`、`test-biznpc 16/16`、`probe-v8macro ALL OK` | 已实现且验证通过 |
| M08-03 | 招商全流程（线索→洽谈→签约→落地→达产→退出） | 经济 | `src/economy/macro.js`、`economy.js` | 招商项目阶段 | 经济屏 | 企业、政策 | 各环节可操作可查 | `probe-v8macro` 覆盖推进阶段；全行业/多省样本未穷举 | 部分实现 |
| M08-04 | CPI/通胀、失业率、进出口、投资消费独立建模 | 宏观经济 | `src/economy/macro.js`、`probe-v8macro.mjs` | `HX.macro` 指标数据 | 经济屏/地图屏 | 经济、民生 | 指标可读且传导 | `probe-v8macro` 含 cpi/unemp/进出口/投资消费断言 ALL OK | 已实现且验证通过 |
| M08-05 | 外资/合资/并购/撤资、供应链上下游断供 | 经济 | `src/economy/macro.js`、`economy.js`、`src/ui/scenes.js` | `ownership/foreignShare/corpActions/supplyRisk/supplyCut/tradeShock` | 企业详情/经济屏 | 企业、外贸 | 四种行为与断供可在企业上发生并影响营收 | `probe-v8macro` 含 外资/合资/并购/撤资/供应链断言 ALL OK；企业详情展示资本/贸易/供应链 | 已实现且验证通过 |
| M08-06 | 人口迁移与人口结构联动 | 人口 | `src/economy/economy.js`、`src/world/policy.js` | `row.pop`、`popPct` | 经济/地图 | 政策、民生 | 迁移写入账本且影响结构 | 政策 `popPct` 作用于真实人口；旧 test-economy 有人口流动；跨级迁移体系仍有限 | 部分实现 |

### 第九章 人物、关系、组织与派系

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M09-01 | 完整 NPC 档案/记忆/关系/派系/生命周期 | 人物 | `src/world/dynamics.js`、`src/ui/portraits.js` | NPC 数据、记忆、关系网 | 人物档案/关系网 | 事件、人事 | 档案齐全，记忆被后续事件读取 | `test-phase4 18/18`、`test-dynamics 18/18`、`test-phase9 12/12` | 已实现且验证通过 |
| M09-02 | 动态派系纲领/招募/分裂/合并/衰落 | 派系 | `src/world/dynamics.js` | 派系对象、成员、纲领 | 派系屏 | 事件、路线 | 长跑出现结盟与分裂 | `test-dynamics 18/18`；纲领深化仅基础 | 部分实现 |
| M09-03 | 组织机构（部委/地方/企业/群团）有真实权限与人事 | 组织 | `index.html`、`src/world/admin.js` | DEPTS/ROLES/部门分工 | 工作台/中央领导 | 职位、政策 | 部门分工与权限可查且影响操作 | 政策纲领部门分工（duty/预算/项目）已接；跨机构权限矩阵未全量验证 | 部分实现 |

### 第十章 国家治理、制度路线与结局

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M10-01 | 政治路线、重大政策选择、多结局 | 路线/结局 | `index.html`、`src/events/chains.js` | TRACKS/路线/exit | 路线/结局屏 | 事件、仕途 | 不同路线可到不同结局 | `test-phase6 9/9`、`test-phase7 11/11` | 已实现且验证通过 |
| M10-02 | 修宪六路线落到真实机制（机构权限/人事/财政/监督/交接） | 制度 | `index.html`（基础修宪/选举） | 尚无制度后果字段 | 修宪屏 | 全部 | 修宪改变真实规则与机构 | 无专项断言；旧测试只覆盖基础修宪界面 | 尚未实现 |
| M10-03 | 历史结局矩阵与长期国家治理后果 | 结局 | `index.html` | exit 结算 | 结局屏 | 全部 | 多档结局受政治/派系/发展/事件共同决定 | `test-phase7 11/11` 覆盖基础；与时代政策长期结果未联合矩阵 | 部分实现 |

### 第十一章 文案与叙事系统

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M11-01 | 禁止占位/矛盾/身份/时间/结果错误；政策与档案文案一致 | 文案 | `src/world/policy.js`、`src/events/chains.js` | 记录/报告/档案文本 | 各屏 | 全部 | 界面无 undefined/NaN/[object Object]、数字与账本一致 | SCREEN `bad=false`、ARCH `bad2=false`；政策报告支出与账本一致 | 部分实现 |
| M11-02 | 事件链：背景→触发→选项→即时/延迟→反馈 | 事件 | `src/events/chains.js` | 158＋段事件链 | 事件屏 | 人物、历史 | 链可延续并回写历史 | `test-chains 19/19` | 已实现且验证通过 |
| M11-03 | 全游戏去 AI 腔专项改写 | 文案 | — | — | 各屏 | 文案 | 逐条审校清单 | 无专项样本与改写记录 | 尚未实现 |
| M11-04 | 多主体视角新闻（官方/民间/反对派） | 新闻 | — | — | 邸报/新闻 | 事件 | 同一事件多视角 | 无实现 | 尚未实现 |

### 第十二章 UI、视觉、肖像与场景资源

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M12-01 | 统一视觉体系与动效，无横向溢出、尊重减少动态 | UI | `index.html` 样式表 | v8rise/v8fade、媒体查询 | 全部 | UI | 截图/测量通过 | `test-phase10 14/14`、`probe-v8policy` ovf=0 | 已实现且验证通过 |
| M12-02 | 场景/机关/会议/企业/工程/民生/新闻图片按规则匹配，无孤图 | 视觉资产 | `src/data/scenes.js`、`src/ui/scenes.js` | 102 张场景注册表 | 各屏 | 全部 | 0 张孤图、规则命中 | `probe-v9assets 37 OK`、`probe-v9assets` 至 0.18.53 | 已实现且验证通过 |
| M12-03 | 人物肖像随龄换档且同人同脸，玩家可选像 | 肖像 | `src/ui/portraits.js` | 60 张三档年龄链、`G.porPick` | 开局选像/档案 | 人物 | 档位严格、读档不变 | `test-phase9 15/15`、`probe-v9assets` | 已实现且验证通过 |
| M12-04 | 重要人物专属肖像与更多 NPC 多样性 | 肖像 | `src/ui/portraits.js` | 通用库 60 张 | 档案 | 人物 | 关键人物可识别专属图 | 仍用通用档池 | 部分实现 |

### 第十三章 因果解释与历史档案

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M13-01 | 政策/预算/区域/历史的可读因果链与档案 | 历史/政策 | `src/world/policy.js` 档案/记录/日志、`index.html` 编年史 | `policy.log/ops/history/terms[].records/summary` | 时代政策/编年史 | 全部 | 发生过的事可回查原因与结果 | LONG/ARCH 断言；logN=17、annals=10、history=5 | 已实现且验证通过 |
| M13-02 | 全局历史档案（跨系统事件因果图/时间线） | 历史 | `index.html` 邸报/编年史 | 文本年表 | 编年史 | 全部 | 同一年跨系统事件可关联查询 | 编年史有记录但无跨系统因果图/关联索引 | 部分实现 |

### 第十四章 存档、兼容与项目体积

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M14-01 | 版本号/结构版本/迁移器/旧档兼容 | 存档 | `index.html` SAVE_DEFAULTS/SAVE_PASSED、`HX_DEBUG.migration` | 默认表补齐机制 | 读档 | 全部 | 旧档读入缺字段补齐、类型正确 | `smoke 27/27`、`test-phase8 10/10`、`MIG ok` | 已实现且验证通过 |
| M14-02 | 多槽存档、手动/自动存、校验 | 存档 | `index.html` | slots | 存档屏 | 全部 | 存读往返一致 | `test-phase12 7/7` | 已实现且验证通过 |
| M14-03 | 版本迁移矩阵（历史各版本档逐个读入） | 存档 | — | — | 读档 | 全部 | 版本矩阵自动扫 | 无历史真实档样本 | 尚未实现 |
| M14-04 | 项目体积红线与离线单文件 | 工程 | `_dev/build.mjs`、`index.html` | 内联 14 模块 | 双击 | 全部 | index ≤5.6 MB、资源外置 | 构建 5.39 MB、模块 832.5 KB | 已实现且验证通过 |

### 第十五章 测试与质量验收

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M15-01 | 自动化测试与回归全绿 | 测试 | `_dev/probe-*.mjs`、`_dev/test-*.mjs`、`_dev/cdp.mjs` | CDP 断言 | — | 全部 | 新功能探针 + 既有回归无新增失败 | `probe-v8policy` 10 组 ALL OK；smoke 27/27；v8macro/admin/transport/village/road ALL OK；phase10 14/14；phase12 7/7 | 已实现且验证通过 |
| M15-02 | 长期模拟与七场景全量验收 | 测试 | `_dev/smoke2.mjs`、`_dev/ACCEPTANCE.md` | 长跑场景 | — | 全部 | 七场景逐一实跑通过 | 旧 smoke2 分段重跑 7/8（耗时门槛未过，记 TD-16）；七场景未逐项签字 | 部分实现 |
| M15-03 | 性能（帧时序、无长时卡顿） | 测试 | `_dev/test-phase10.mjs`、`probe-perf.mjs` | 帧耗时 | — | UI | p95<60ms、无>250ms 卡顿 | phase10 帧时序 PASS（p95 12.2ms、max 145.5ms） | 已实现且验证通过 |
| M15-04 | 无控制台异常与界面实测 | 测试 | 各 probe/shot | errors=0 | — | UI | 各套件 errors 0 | 回归汇总均 errors 0 | 已实现且验证通过 |

### 第十六章 自主开发执行规则

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M16-01 | 不覆盖用户未提交修改、阶段检查点、可回滚 | 工程 | `.git`、提交记录 | 本地 commit | — | 工程 | 每阶段 commit，不清空用户改动 | 本阶段提交前核对 diff，`_dev/_*` 临时文件未入库；未 push | 部分实现 |
| M16-02 | 重大设计/不可逆/付费/外传才询问，普通技术细节自主决定 | 工程 | 会话执行 | — | — | 工程 | 不每步停下要「继续」 | 本阶段政策校准/测试/文档自主完成 | 已实现且验证通过 |
| M16-03 | 禁止虚假完成、删失败测试、擅改需求 | 工程 | 本文件、probe | 状态列 | — | 测试 | 未过项如实标注 | 地图 11 层/开局 7 步/全局文案等如实标不合格/未实现 | 部分实现 |

### 第十七章 游戏内公告与更新记录

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M17-01 | 每版更新公告（PATCHNOTES）与实施记录 | 公告/文档 | `index.html` PATCHNOTES、`_dev/IMPLEMENTATION.md` | 0.19.0 公告条目 | 游戏内更新记录/关于 | 工程 | 版本与变更可查 | 0.19.0 公告已写入 GAME_VERSION/ GAME_BUILD；`probe-v8policy` BOOT ver=0.19.0 | 已实现且验证通过 |
| M17-02 | 阶段实施记录与验收证据同步 | 文档 | `_dev/IMPLEMENTATION.md`、`_dev/ACCEPTANCE.md`、`_dev/TECHNICAL_DEBT.md`、`_dev/REQUIREMENTS.md` | 文档 | — | 工程 | 与版本一致 | 本轮补 0.19.0 记录；旧版部分段落先于 0.18.56 未更新 | 部分实现 |

### 第十八章 最终交付与验收报告

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M18-01 | 最终交付与验收报告（含未完成项、测试证据、版本说明） | 工程 | — | — | — | 工程 | 全需求状态与证据一致 | 尚有未实现/不合格条目，未到最终交付 | 尚未实现 |

### 第十九章 立即执行

| 编号 | 内容 | 所属系统 | 实现文件 | 数据结构 | 玩家入口 | 关联系统 | 验收标准 | 实际测试结果 | 当前状态 |
|---|---|---|---|---|---|---|---|---|---|
| M19-01 | 读取项目/Git/数据/测试/记录，建总账后按依赖顺序自主实施 | 工程 | 本文件、各阶段提交 | — | — | 工程 | 先总账后开发，持续更新 | 本文件建立；0.19.0 时代政策完成并验证；其余缺口见下节 | 部分实现 |

---

## 三、当前明确缺口（下一批按依赖顺序）

1. **修宪制度后果**（M10-02）、**去 AI 腔文案专项**（M11-03）、**多主体新闻**（M11-04）、**版本迁移矩阵**（M14-03）。
2. **七场景验收与最终交付报告**（M15-02、M18-01）。

已补强：地图 13 个真实图层（M04-04，`probe-v8map` `{n:13,distinctNotes:13,distinctFills:13,allLayersOk:true}`）与企业→地图定位（M04-07，`probe-v8macro` M10 EXPECT OK，切地图屏并高亮注册地/镇级下钻）均已实跑通过；开局重做（M05-01～04）按第五章七步与六维出身背景完成，`probe-v8start` 15 组 ALL OK、`shot-start` 19/19；经济 tick 重复执行时新设企业 ID 由序号改为当前企业池长度，修复同省重号导致的并购目标引用错位（`probe-v8macro` 回归 ALL OK）；第七章跨届接续读取（M07-10）与传导链/部门年度计划（M07-06）转为已实现且验证通过；时代政策页七维等数据改为 SVG 可视化，探针 SCREEN svg=40。

## 四、最近验证命令

```bash
node _dev/build.mjs
node _dev/cdp.mjs _dev/probe-v8start.mjs       # 15 组 ALL OK
node _dev/cdp.mjs _dev/shot-start.mjs          # 19/19
node _dev/audit-v9copy.mjs                     # COPY AUDIT ALL OK
node _dev/cdp.mjs _dev/probe-v8policy.mjs      # 10 组 ALL OK
node _dev/cdp.mjs _dev/probe-v8map.mjs         # 13 图层 LAYERS EXPECT OK
node _dev/cdp.mjs _dev/probe-v8macro.mjs       # ALL OK（M10 企业定位 EXPECT OK）
node _dev/cdp.mjs _dev/probe-v8admin.mjs       # ALL OK
node _dev/cdp.mjs _dev/probe-v8transport.mjs   # ALL OK
node _dev/cdp.mjs _dev/probe-v8village.mjs     # ALL OK
node _dev/cdp.mjs _dev/probe-v8road.mjs        # ALL OK
node _dev/cdp.mjs _dev/test-phase10.mjs        # 14/14
node _dev/cdp.mjs _dev/test-phase12.mjs        # 7/7
```
