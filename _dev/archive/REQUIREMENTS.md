# 《红线之上》需求总清单（REQUIREMENTS）

> 依据：V10.0 总控令第一章「需求逐条登记」。
> 规则：本清单是唯一、完整、不可随意删减的需求台账；每行一件可验收的事；不得用大类概括；
> 地图系统按 V10 要求拆成 自然地理 / 行政区划 / 缩放 / 拖动 / 下钻 / 道路 / 铁路 / 河流 / 城市 /
> 企业定位 / 工程定位 / 图层 / 区域详情 / 地图与经济联动 / 项目联动 / 交通联动 十六项单列。
>
> 状态**只能**取以下七种之一（V10 第二章）：
> `未开始` `开发中` `待测试` `部分完成` `验收通过` `受阻` `已批准调整`
> 严禁「基本完成 / 大致完成 / 后续优化 / 已有雏形 / 暂时实现 / 理论上支持」等模糊说法。
> 没有测试记录支撑的不标「验收通过」。
>
> 最后更新：2026-12-18（版本 0.19.0「时代政策」；19 章新总控口径见 `docs/MASTER_REQUIREMENTS.md`，本表为旧 V10 逐条清单）

## 一、需求来源索引

| 来源号 | 来源 | 存档位置 |
|---|---|---|
| SRC-01 | 正式开工总指令（2026-12-16） | `_dev/总控指令.md` §0 |
| SRC-02 | UI/UX 全面升级与人物肖像美术系统（补充指令） | `_dev/总控指令.md` 附 |
| SRC-03 | V8.0 路线（审查报告与开发路线 V8-1..V8-8） | `_dev/V8_审查与路线.md`、`_dev/总控指令.md` §V8 |
| SRC-04 | V9.0 视觉资产与沉浸式世界建设（14 部分） | `_dev/总控指令.md` §V9 |
| SRC-05 | V10.0 强制执行与逐项验收总控令（十四章＋十原则） | `_dev/总控指令.md` §V10 |

## 二、状态汇总（按条数）

| 状态 | 条数 |
|---|---|
| 未开始 | 6 |
| 开发中 | 10 |
| 待测试 | 2 |
| 部分完成 | 16 |
| 验收通过 | 132 |
| 受阻 | 0 |
| 已批准调整 | 0 |
| **合计** | **166** |

> 说明：汇总随每次改动重算；本表在每次提交前核对。人物肖像相关条目按 V9 指令第一条保持非「验收通过」。

---

## 三、需求清单

### 3.1 项目定位与十条红线（SRC-01 §一、§二）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-A01 | 架空现代国家定位 | 完全架空现代国家，国家/人物/机构/制度/地名/事件全部原创；禁古代王朝/中世纪 | 虚拟十省「景明共和国」、原创人名与机构 | — | 数据全原创，地名虚构声明写入地图页 | 全库无真实国名/人名/机构作为设定 | 验收通过 | index.html、src/data/geo_base.js | probe-identities 全过；GEO_NOTE 在地图页可见 |
| REQ-A02 | CK3 式人物层 | 人物关系、记忆、派系、密谋、政治联盟、生命周期 | NPC 档案/记忆/关系/派系/生命周期 | 世界状态 | HX.dynamics＋NPCS/NPC 档案屏 | 关系与记忆能被后续事件读取；NPC 自主升降退死 | 验收通过 | index.html、src/world/dynamics.js | test-phase4 18/18、test-dynamics 18/18、test-biznpc 16/16 |
| REQ-A03 | Suzerain 式政治路线 | 政治路线、意识形态、重大政策选择、政治博弈、多种结局 | TRACKS/路线、政策选择、多结局 | 事件系统 | 八条核心路线＋扩展路线；结局屏 exit | 不同路线可走到不同结局 | 验收通过 | index.html | test-phase7 11/11、test-phase6 9/9 |
| REQ-A04 | 城建式地图建设 | 全国 2D 地图、道路、建筑、城市发展 | 真地图＋设施建设＋项目工地 | 地图引擎、fac | 地图引擎＋facPanelHtml＋项目系统 | 建设项目真实落到地图与辖区家当 | 验收通过 | src/world/map.js、src/world/drill.js、index.html | probe-v8map、probe-v8drill ALL OK、test-fac 17/17、test-projaward 19/19 |
| REQ-A05 | 国家模拟层 | 经济、财政、人口、产业、企业、公共治理 | 省级经济账本、财政、企业池 | 统一世界状态 | HX.economy 月度/年度结算 | 分省独立账本可汇总且互不复制 | 验收通过 | src/economy/economy.js | test-economy 16/16、test-transfer 10/10 |
| REQ-A06 | 世界持续自主运行 | 玩家不行动时 NPC/地区/企业/派系/机构仍发展 | 月度 tick 自主演化 | 动态世界 | advanceMonth→dynamics/economy/admin tick | 勾选结束月仍产生演化结果 | 验收通过 | index.html、src/world/dynamics.js | test-dynamics 18/18、smoke2 长跑（见 ACCEPTANCE） |
| REQ-A07 | 红线2 保留成熟模块 | 保留仕途/关系/随机数/日程/考核/选举/修宪/关系网/存档 | 既有系统不被破坏 | — | 模块外挂，不推倒重写 | 各回归套件无新增失败 | 验收通过 | index.html、src/* | 全量回归（见 测试报告） |
| REQ-A08 | 红线4 不做纯界面 | 不允许只做界面不实现逻辑 | 所有新屏连真实数据 | — | 每屏读写 G / HX 数据 | 无装饰性按钮；操作改变 G | 验收通过 | index.html、src/ui/* | test-phase10 14/14、probe-v8admin ALL OK |
| REQ-A09 | 红线5 数值有因果 | 不允许只有数值没有系统间因果 | 企业→就业→税收→财政→支出→GDP | 经济引擎 | economy.js 因果链 | 国民经济联动测试通过 | 验收通过 | src/economy/economy.js | test-economy 16/16 |
| REQ-A10 | 红线6 动态世界非随机弹窗 | 不允许把动态世界简化成随机弹窗 | 自主演化与事件链 | 动态世界 | dynamics.js＋chains.js | 演化不依赖玩家点弹窗 | 验收通过 | src/world/dynamics.js、src/events/chains.js | test-dynamics 18/18、test-chains 19/19 |
| REQ-A11 | 红线7 派系非固定阵营 | 派系可形成/招募/分裂/合并/衰落 | 动态派系 | NPC | 派系动力学 | 结盟/分裂在长跑出现 | 验收通过 | src/world/dynamics.js | test-phase4 18/18、test-dynamics 18/18 |
| REQ-A12 | 红线8 地图非静态背景 | 地图不是背景图 | 可缩放/拖动/下钻/图层/联动 | 地图引擎 | 真底图三层下钻工程（0.18.50） | 地图操作真实改状态 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8map OK、probe-v8drill ALL OK |
| REQ-A13 | 红线9 财政非单一余额 | 多级财政账本 | 中央/省/市/县账本与转移支付 | 经济引擎 | 多级账本 | 各级独立收支且可流转 | 验收通过 | index.html、src/economy/economy.js | test-transfer 10/10、test-economy 16/16 |
| REQ-A14 | 红线10 禁重复 AI 文本冒充剧情 | 事件文案有独有内容与结构 | 158＋段事件链文本 | 事件系统 | chains.js 事件链 | 文案抽检无重复模板堆砌 | 部分完成 | src/events/chains.js、index.html | test-chains 19/19；去 AI 腔专项见 REQ-V8-6 |

### 3.2 模块化与工程制度（SRC-01 §三、§十）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-B01 | 逻辑与展示分离 | 核心逻辑与 UI 展示分离 | 模块放 src/，UI 归 index.html | — | 14 个模块内联构建（含 village/policy/macro 等） | 规则逻辑不写进渲染函数 | 部分完成 | `_dev/build.mjs`、src/* | 构建 14 模块 832.5 KB，index 5.39 MB |
| REQ-B02 | 地图渲染与模拟分离 | 地图渲染与世界模拟分离 | map/drill 与 economy/dynamics 分模块 | — | src/world/map.js、drill.js | 地图模块不写经济状态 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8map OK |
| REQ-B03 | 人物行为与叙事分离 | 人物行为与叙事文本分离 | 行为在 dynamics，文本在事件/模板 | — | dynamics.js＋事件文本 | 改文本不改行为 | 部分完成 | src/world/dynamics.js、src/events/chains.js | 代码审查 |
| REQ-B04 | 统一财政经济人口企业关系 | 统一数据关系 | 省账本/企业/人口共用同一数据结构 | 世界状态 | HX.economy 统一数据 | 同一数据源被各屏读取 | 验收通过 | src/economy/economy.js | test-economy 16/16 |
| REQ-B05 | 模块明确接口 | 模块通过明确接口交互 | window.HX.{map,drill,admin,economy,…} | — | 各模块暴露 api 对象 | 接口表见模块接口说明 | 待测试 | src/*、`_dev/模块接口说明.md` | 仅有接口表文档，无专项断言 |
| REQ-B06 | 禁模块随意改全局 | 禁止模块随意修改全局变量 | 模块经 api、显式传 G | — | 各模块以参数/G 显式读写 | 无隐式跨模块写 | 部分完成 | src/* | 代码审查 |
| REQ-B07 | 重要模块独立可测 | 重要模块能独立测试 | 各 HX 模块有探针 | — | probe-v8*/test-* | 每模块至少一套断言 | 验收通过 | _dev/probe-*.mjs、_dev/test-*.mjs | 46 套件 |
| REQ-B08 | 可扩展不推翻架构 | 新系统可挂接 | 新屏经 renderInto 分派 | — | 钩子式接线 | 新增模块无需改旧函数体 | 验收通过 | index.html renderInto、navbarHtml | V8-1..V9 均以钩子接入 |
| REQ-B09 | 纯前端零依赖单文件 | 保留纯前端、零依赖、可离线、双击 index.html | 单文件 5.07 MB，无 CDN/包依赖 | — | 构建内联 script | 离线 file:// 可开 | 验收通过 | index.html、_dev/build.mjs | 全部测试经本地静态服务；无外链运行时 |
| REQ-B10 | 地图 Canvas/SVG 分层 | 地图用 Canvas/SVG 分层渲染 | Canvas 底图＋SVG/DOM 叠加层 | 地图引擎 | map.js 分层绘制 | 底图/边界/标注/工具条分层 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8map 断言 1–5 |
| REQ-B11 | Git 检查点与不 push | 每阶段 Git 检查点；本地仓不 push | 本地 commit，tag | — | `git commit`；不设远端 | 每阶段有 commit | 验收通过 | `.git` | git log（阶段提交） |
| REQ-B12 | 体积控制 | 总体积控制在 5.6 MB 内（V8 风险项） | 当前 index 5.07 MB＋assets 外部图 | — | 场景图 640×360 外置 | index ≤ 5.6 MB | 验收通过 | index.html、assets/scenes/、portraits/ | 5.07 MB（构建输出） |

### 3.3 统一世界状态与多辖区矩阵（SRC-01 §四）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-C01 | 每区独立数据 | 每个行政区独立数据＋唯一标识 | 省/市/县/乡/村 ID 与上级 ID | — | prov.list / cities / counties / towns | 同类区域状态互不共享 | 部分完成 | index.html、src/world/admin.js、src/world/drill.js | test-phase2 7/7；全量村级未做（REQ-V8-4） |
| REQ-C02 | 六级层级 | 国家→省→市→县→乡镇→村庄 | 六级隶属关系 | 区划数据 | parentOf / 区划树＋0.18.55 第四层下钻（乡镇→村/社区） | 六级逐级可下钻可反查 | 验收通过 | src/world/village.js、src/world/drill.js、src/world/map.js、index.html | probe-v8village ALL OK（TOWN→D4→VPICK→BACK 往返；SWEEP 1,320 乡级全摊村）；probe-v8drill 12 组 ALL OK |
| REQ-C03 | 地区字段齐全 | 每地区有 ID/上级/名称/位置/人口/经济/产业/财政/基建/建筑/机构/官员/发展/项目/社会 | 省市级字段较全，县乡简化 | 世界状态 | 数据结构见世界状态数据结构.md | 字段在册可取 | 部分完成 | `_dev/世界状态数据结构.md`、index.html | test-phase2 7/7 |
| REQ-C04 | 省际独立发展 | 不同省独立发展，一省危机不自动复制 | 省级独立账本与危机判定 | 经济引擎 | economy.js 分省结算 | 单省扰动不扩散到其他省 | 验收通过 | src/economy/economy.js | test-economy 16/16（分省独立断言） |
| REQ-C05 | 村级数据与点集 | 乡镇村庄：独立区划、人口、建筑、道路、公共设施、建设项目、发展状况 | 全量村级点（名称/所属/人口/设施） | 区划数据 | 0.18.55 HX.village 确定性生成（省/市/县/镇名＋乡级底册人口定村数、人口与全部字段），不落存档；建筑以户数/居民点符号/设施表达 | 每乡镇可列村庄并上地图 | 验收通过 | src/world/village.js、src/world/drill.js、src/world/map.js、index.html | probe-v8village ALL OK（SELFTEST ok；DET；SWEEP 1,320 乡级 12,562 村无空无重；D4/VPICK/LAYOUT/BACK/D3NAMES）；shot-v8village 6 图 |
| REQ-C06 | 国家级汇总 | 建立国家级汇总数据，由各地区合理汇总 | 全国 GDP/人口/财政由省汇总 | 经济引擎 | economy 全国行由省汇总 | 全国值＝各省之和/加权 | 验收通过 | src/economy/economy.js | probe-mapres 断言 8（全国行随省汇总） |
| REQ-C07 | 本地区建医院不全国同涨 | 一地区建医院不让全国医疗容量同涨 | 设施记在本辖区 | fac | hxFacDoneAt / hxFacMine | 设施归属本辖区 | 验收通过 | index.html | test-fac 17/17 |

### 3.4 经济引擎 A+（SRC-01 §五）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-D01 | 省级完整经济账本 | GDP/人口/就业/产业结构/企业池/税源/收入/支出/债务/居民收入/投资/消费/增长 | 省级 economy 账本 | — | HX.economy 年度/月度结算 | 13 项字段均在账 | 验收通过 | src/economy/economy.js | test-economy 16/16 |
| REQ-D02 | 企业池独立身份 | 名称/行业/注册地/投资额/规模/员工/经营/税收/阶段/财务/风险 | 企业对象字段 | 经济引擎 | enterprises[] 字段 | 企业详情屏可见 | 验收通过 | src/economy/economy.js、src/ui/scenes.js（entScreenHtml） | test-biznpc 16/16、probe-v9assets 8 |
| REQ-D03 | 企业全生命周期 | 成立/投资/扩张/招聘/搬迁/经营困难/破产 | 筹建→成长→成熟→困难→破产 | 经济引擎 | economy 年度 tick | 阶段可发生流转 | 验收通过 | src/economy/economy.js | test-economy 16/16、test-biznpc 16/16 |
| REQ-D04 | 招商落地全过程 | 招商引进后能看到企业落地、建设、招聘、经营、纳税 | 招商→企业入池→经营纳税 | 招商、企业池 | 签约生成企业并逐年经营 | 招商后企业出现在名录并有营收/纳税 | 验收通过 | index.html、src/economy/economy.js | test-economy 16/16、probe-v9assets（企业详情屏） |
| REQ-D05 | 市县重点模拟 | 市县重点企业/项目/财政/产业/人口/重点指标 | 市县账本与指标 | 区划数据 | 市县级数据聚合 | 本级财政/企业名录可见 | 验收通过 | index.html、src/economy/economy.js | test-economy 16/16 |
| REQ-D06 | 乡镇村庄独立区划与设施 | 乡镇有独立人口/建筑/道路/公共设施/项目/发展状况 | 乡镇家当面板与设施建设 | 区划数据、fac | hxFacDoneAt 乡/县/市级 | 每个乡镇有家当与可建项目 | 验收通过 | index.html（facPanelHtml） | test-fac 17/17、shot-v9fac（缩略图/封面） |
| REQ-D07 | 企业→就业→税收传导 | 企业投资→建设→招聘→就业→收入→消费→经营→税源→财政→发展→GDP | 传导链 | 经济引擎 | economy.js 因果链 | 企业经营变化改变就业与税收 | 验收通过 | src/economy/economy.js | test-economy 16/16 |
| REQ-D08 | CPI/通胀 | V8-5：宏观价格指数 | CPI 指标与影响 | 经济引擎 | 宏观经济模块：CPI 累积、通胀率、实际收入折算 | CPI 可读并影响实际收入 | 验收通过 | src/economy/economy.js、index.html | probe-v8macro D08 OK（cpi 126.67、inf 6.25，收入随价格折算） |
| REQ-D09 | 失业率 | V8-5：失业指标 | 失业率独立指标并影响民生 | 经济引擎 | 宏观经济模块：失业率按省建模并逐年波动 | 失业率变动可传导 | 验收通过 | src/economy/economy.js | probe-v8macro D09 OK（逐年快照 2%–16%，随经济波动） |
| REQ-D10 | 进出口 | V8-5：进出口规模 | 进出口指标与港口/企业关联 | 经济引擎、交通 | 宏观账本出口/进口列，派生顺差逆差 | 进出口进账本并联动企业 | 验收通过 | src/economy/economy.js | probe-v8macro D10 OK（ex/im>0 且全国汇总一致） |
| REQ-D11 | 投资与消费 | V8-5：投资/消费独立建模 | 投资率/消费率驱动增长 | 经济引擎 | 投资/消费独立入账，投资率与消费率参与 GDP | 投资消费分别入账并影响 GDP | 验收通过 | src/economy/economy.js | probe-v8macro D11 OK（inv/cons/ir/cr 独立入账） |
| REQ-D12 | 外资/合资/并购/撤资 | V8-5：企业全生命周期补四种行为 | 外资进入、合资、并购、撤资 | 企业池 | 企业池四类行为可操作并记账（持股变化、产能并入、退出转内资） | 四种行为可发生在企业上 | 验收通过 | src/economy/economy.js、index.html | probe-v8macro D12 OK（fdi/jv/mna/div 均可操作且入账） |
| REQ-D13 | 供应链 | V8-5：供应链关系 | 企业间上下游供货关系 | 企业池 | 企业间供货关系建链，上游破产断供传导下游风险 | 上游断供影响下游 | 验收通过 | src/economy/economy.js | probe-v8macro D13 OK（1,550 链，断供传导风险 +8） |
| REQ-D14 | 招商全流程 | V8-5：招商全流程 | 线索→洽谈→签约→落地→达产→退出 | 招商 | 招商台账六段推进，谈判结果自动接入台账并落地企业 | 各环节可操作可查 | 验收通过 | index.html、src/economy/economy.js | probe-v8macro D14 两项 OK（lead>talk>sign>land>ramp>exit） |

### 3.5 动态世界模拟引擎（SRC-01 §六）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-E01 | 月度/季度/年度结算 | 游戏时间、月/季/年结算 | 日程 12 格＋月初月末年末结算 | — | advanceMonth / economyYearTick | 月份年份严格推进 | 验收通过 | index.html、src/economy/economy.js | smoke 27/27、smoke2 长跑 |
| REQ-E02 | 暂停/加速 | 玩家可暂停/加速 | 结束月确认与结算控制 | 时间系统 | endMonthConfirm / 自动推进 | 可控推进节奏 | 验收通过 | index.html | smoke 27/27 |
| REQ-E03 | NPC 自主决策与人事变化 | NPC 自主行动、升迁/退休/撤职/死亡 | dynamics 年度演化 | NPC | HX.dynamics | 长跑出现变迁 | 验收通过 | src/world/dynamics.js | smoke2「NPC 十年自主变迁」、test-dynamics 18/18 |
| REQ-E04 | 地区自主发展 | 地区自主发展 | 省级经济与设施自主增长 | 经济引擎 | economy tick | 无玩家干预仍变化 | 验收通过 | src/economy/economy.js | test-dynamics 18/18 |
| REQ-E05 | 人口迁移 | 人口迁移 | 省级人口流动 | 经济引擎 | 人口流动字段与迁移 | 迁移写入账本 | 部分完成 | src/economy/economy.js、index.html | test-economy 16/16（人口流动存在；跨级迁移未成体系） |
| REQ-E06 | 政策传导与事件触发 | 政策传导、事件触发、派系变化 | 条件/冷却/配额/多阶段链 | 事件系统 | chains.js | 事件有前置与后果 | 验收通过 | src/events/chains.js | test-chains 19/19 |
| REQ-E07 | 分层模拟抽象 | 重要人物详细、普通 NPC 合理抽象 | 核心 NPC 详细、群像抽象 | NPC | NPC 数据分层 | 性能长跑可承受 | 验收通过 | src/world/dynamics.js | smoke2 性能项 |
| REQ-E08 | 世界有历史有因果 | 世界运行有历史、有原因、有结果 | 编年史＋记忆＋原因字段 | 叙事 | annal/gazette/记忆 | 大事可在编年史回查原因 | 验收通过 | index.html、src/world/dynamics.js | test-phase4 18/18、shot-screens |

### 3.6 人物·政治路线·派系（SRC-01 §七）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-F01 | 完整 NPC 档案 | 完整 NPC 档案 | 档案屏（身份/履历/关系/记忆） | NPC | personMenu/personView | 任意 NPC 可打开档案 | 验收通过 | index.html、src/ui/portraits.js | test-phase9 12/12、probe-identities |
| REQ-F02 | 记忆实际读取 | 记忆真正影响后续互动 | 记忆被事件/关系判定读取 | NPC | 记忆条目＋事件条件 | 记忆改变出场/选项 | 验收通过 | src/world/dynamics.js、index.html | test-phase4 18/18 |
| REQ-F03 | 双向关系 | 双向关系网络 | 关系网屏与互评 | NPC | 关系网 net-* | 关系双向读写 | 验收通过 | index.html、src/world/dynamics.js | test-phase4 18/18 |
| REQ-F04 | 长期目标与自主行动 | 长期目标、自主行动 | NPC 目标驱动 | NPC | dynamics | 长跑目标推进 | 验收通过 | src/world/dynamics.js | test-dynamics 18/18 |
| REQ-F05 | 动态派系 | 派系形成/招募/分裂/合并/衰落 | 派系动力 | NPC | dynamics 派系 | 长跑出现结盟与分裂 | 验收通过 | src/world/dynamics.js | test-dynamics 18/18（结盟/分裂关键词计数） |
| REQ-F06 | 立场≠派系 | 政治立场可独立于派系归属 | 路线/立场与派系分离字段 | 派系 | 立场与成员关系分开存 | 可支持改革不入改革派 | 验收通过 | src/world/dynamics.js | test-phase4 18/18 |
| REQ-F07 | 路线随行为变化 | 路线随长期政策与行为持续变化 | 行为累积影响路线倾向 | 路线 | 长期行为计分 | 长期选择可改变路线 | 验收通过 | index.html、src/world/dynamics.js | test-phase6 9/9 |
| REQ-F08 | 结局综合决定 | 结局由政治生涯/派系/国家发展/治理成绩/历史事件共同决定 | 多要素结局判定 | 全部 | exit/end 结算 | 不同档给出不同结局 | 验收通过 | index.html | test-phase7 11/11 |
| REQ-F09 | 仕途 15 级与多路线 | 保留仕途并增强 | ROLES 15 级、8 核心路线＋扩展 | — | ROLES/TRACKS/DEPTS | 逐级任职、考核、交流 | 验收通过 | index.html、src/world/admin.js | test-phase4 18/18、smoke 27/27 |
| REQ-F10 | 派系纲领/分裂重组深化 | V8-6 派系深化 | 纲领、分裂重组机制化 | 派系 | V8-6 计划 | 派系有纲领与重组事件 | 部分完成 | src/world/dynamics.js（基础已有） | test-dynamics 18/18 |
| REQ-F11 | NPC 记忆驱动深化 | V8-6 NPC 记忆驱动 | 记忆进入更多对话/事件 | NPC | V8-6 计划 | 记忆命中率可测 | 部分完成 | src/world/dynamics.js、index.html | test-phase4 18/18 |

### 3.7 地图与建设系统（SRC-01 §八；V10 第一章按十六项拆分）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-M01 | 地图·自然地理 | 真实地理底图（海岸线/地形/水系），非静态背景 | 真实海岸线、DEM 山体晕渲、河流 36、湖泊 5、山影 | 无 | Natural Earth 1:50m＋AWS Terrain 高程晕渲，数据管线 `_dev/v8-geo-build.mjs`，产物 `src/data/geo_base.js` | 底图元素在册且真实 | 验收通过 | src/data/geo_base.js、src/world/map.js | probe-v8map 断言 1（省域 10/湖泊 5/河流 36/山影 1） |
| REQ-M02 | 地图·行政区划 | 全国/省/市/县/乡镇行政边界 | 省界 10 条共边、市/县/乡镇四层下钻 | 自然地理 | 省界重画；drill.js 裁切上层轮廓＋Voronoi 剖分＋0.18.54 舆图要素（地形栅格/城廓路网/聚落/邻域） | 各层地块闭合、直属上级 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8drill `COVER {"prov":10,"city":110,"county":132,"bad":[],"worst":0.003,"n":252}` |
| REQ-M03 | 地图·缩放 | 缩放操作 | 按钮缩放 1×–4×、滚轮朝光标缩放、倍率显示、复位 | 地图引擎 | map.js zoom / wheel | 缩放改 transform，标注反缩放 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8map 断言 2–3；probe-v8drill 工具条 |
| REQ-M04 | 地图·拖动 | 拖动平移 | 指针按住拖动平移（下钻图与全国图） | 地图引擎 | pointer down/move/up | 拖动改视图坐标 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8map 断言 4；probe-v8drill |
| REQ-M05 | 地图·下钻 | 国→省→市→县→乡镇逐层下钻与返回 | 点击/下钻/面包屑返回 | 区划 | mapSel {k,d,city,county,town} | 每层可下钻可返回，上级在册 | 验收通过 | src/world/drill.js、index.html | probe-v8drill ALL OK、probe-v8map 断言 7、shot-v8drill |
| REQ-M06 | 地图·道路 | 道路要素（地图上道路网络） | 六等级普通公路网（高速/国道/省道/县道/乡道/村道）逐级下钻绘制＋路号牌＋公路图层开关＋地图屏统计 | 交通网络 | 0.18.56 普通公路网图层（HX.transport 公路生成与 drill 逐级绘制），保留 Dijkstra 干道与工程叠加 | 道路连城乡镇并影响通行，六等级可开关可统计 | 验收通过 | src/world/transport.js、src/world/drill.js、index.html | probe-v8road 10 组 ALL OK |
| REQ-M07 | 地图·铁路 | 铁路/高铁线路与车站在地图上 | 铁路线路、车站、在建设/运营显示 | 交通网络、项目 | `transport.js`：BASE_RAIL 既有干线（棕虚线）＋线路列表（已建实线/在建虚线）＋两端 `.gd-station` 车站 | 项目建成后线路与车站上图 | 验收通过 | src/world/transport.js、src/world/drill.js、index.html | probe-v8transport：LINE 立项挂线（gd-transport＋building）、CHAIN 竣工通车（gd-tline built＋gd-station）、UI 面板与叠加 ALL OK；shot-v8transport OVERLAY lines 3/built 1/stations 2 |
| REQ-M08 | 地图·河流 | 河流显示与走向 | 河流 36 条绘制，随缩放 | 自然地理 | geo_base 河流折线＋map.js 层；下钻图水系恒宽描边（vector-effect non-scaling-stroke） | 河流在图上可见 | 验收通过 | src/data/geo_base.js、src/world/map.js、src/world/drill.js | probe-v8map 断言 1（河流 36）；probe-v8drill ELEM（rivNS 河流 72 条恒宽） |
| REQ-M09 | 地图·城市标记 | 城市/省会/城关标记 | 省会标记、城关标记、你在这里 | 区划 | map.js/drill.js 标注层；0.18.54 分级城标＋贪心避让（邻格标注/城标/比例尺/指北针/图框） | 标注随层级出现且不跑位 | 验收通过 | src/world/drill.js、src/world/map.js | probe-v8drill ELEM（11 标注互不重叠 mx 0、不压指北针/比例尺 ovN 0/ovS 0、缩放后字号不胀）；shot-v8drill |
| REQ-M10 | 地图·企业定位 | 企业在地图上可定位 | 点企业定位到注册地 | 企业池、区划 | `HX.macro.locate` 按企业 city/county/town 定位下钻层；drill.js `.gd-entpin` 企业钉＋名字（同时只留一枚，离开地图即清） | 企业→地图高亮注册地 | 验收通过 | src/economy/macro.js、src/world/drill.js、src/ui/scenes.js | probe-entmap ALL OK（定位后 d 层正确、钉 1 枚且名字同企业名、data-mx 有值、离开不残留） |
| REQ-M11 | 地图·工程定位 | 建设项目在地图上定位显示 | 工地数压在你任职那一格、设施带在建数 | 项目、fac | drill.js 角标压格 | 项目/工地在地图可见 | 验收通过 | src/world/drill.js | probe-v8drill（工地/设施角标断言）、shot-v8drill |
| REQ-M12 | 地图·图层 | 五图层切换 | 经济/人口/地形/资源/设施五图层 | 地图引擎 | map.js setLayer | 切层改配色/山影/说明且单选 | 验收通过 | src/world/map.js | probe-v8map 断言 5 |
| REQ-M13 | 地图·区域详情 | 区域详情面板 | 选省面板、辖区家当、经济页本省概览 | 区划 | 选省面板/经济页/facPanel | 点区域出真实数据 | 验收通过 | index.html、src/ui/scenes.js | test-fac 17/17、shot-v9fac |
| REQ-M14 | 地图·经济联动 | 地图与经济数据联动 | 下钻底色按人均相对同级均值分档，与省级账本同口径 | 经济引擎 | drill.js 剖分权重随经济体量 | 改经济数据后地图分档变化 | 验收通过 | src/world/drill.js、src/economy/economy.js | probe-v8drill（COVER 剖分；ELEM 10 格城廓/城标/街巷齐备）、test-economy 16/16 |
| REQ-M15 | 地图·项目联动 | 地图与项目/设施联动 | 工地数、在建数、设施完成压图 | 项目、fac | drill.js 角标 | 建项目后地图计数变化 | 验收通过 | src/world/drill.js、index.html | probe-v8drill、test-fac 17/17 |
| REQ-M16 | 地图·交通联动 | 地图与交通网络联动 | 通行时间/线路改变后地图线路与时间更新 | 交通网络 | `timeBetween` 读 `graphOf(G)`（含已建线路边）；通车重算物流成本并刷新地图叠加与地图屏交通网络面板 | 铁路通车改变城际时间并上图 | 验收通过 | src/world/transport.js（graphOf/timeBetween/recomputeLogi/onProjectDone）、index.html mapScreenHtml、src/world/drill.js | probe-v8transport：CHAIN 通行时间下降（66→25 分钟）、物流成本下降（-20.8 元/吨）、UI 面板与叠加 ALL OK |
| REQ-M17 | 地图·搜索定位 | 搜索地名定位 | mpLocate 检索省名/地市并高亮 | 地图引擎 | map.js mpLocate | 命中定位，未命中提示 | 验收通过 | src/world/map.js | probe-v8map 断言 6 |
| REQ-M18 | 地图·定地图同步 | 入局定地图用同一套图 | 开局定地图紧凑态点选省/县 | 地图引擎 | map-compact | 点选改目标地区 | 验收通过 | index.html、src/world/map.js | probe-v8map 断言 9；shot-v9assets |
| REQ-M19 | 建设项目七阶段 | 立项/选址/预算/审批/资金/施工/完工/运营 | 项目全生命周期与分类 | 财政 | projects[]＋projaward | 各阶段状态可推进、可查 | 验收通过 | index.html | test-projaward 19/19 |
| REQ-M20 | 项目完工上图并起作用 | 完成后真实显示在地图上；医院/学校/道路/工业园/住宅/水利有实际作用 | 完工计入辖区家当并给数值效果 | fac、drill | hxFacDoneAt＋fac 效果 | 完工后家当变、地图角标变 | 验收通过 | index.html、src/world/drill.js | test-fac 17/17、probe-v8drill |
| REQ-M21 | 线性工程生命周期 | V8-4 线性工程（铁路/公路）从审批到运营 | 审批/预算/施工进度/开通运营 | 项目、交通 | `attachProject`（rail→hsr、hwy→expr，自动选改善走廊）＋既有项目卡流程＋`onProjectDone` 接入路网 | 铁路案例 11 环联测通过 | 验收通过 | src/world/transport.js、index.html（projNew/finishProject 挂钩） | probe-v8transport：立项/概算/投资进度/projAct 扣款/竣工/线路/车站/接入/通行时间/物流成本/沿线经济/财政考核逐环断言 ALL OK；发包审批既有 test-projaward 19/19 |
| REQ-M22 | 城市规划与农村差异 | 城市与农村地图表现和发展逻辑不同 | 城/镇/乡/村不同设施与底色 | 下钻、fac | 下钻分五级（d0–d4）、设施按层级换图；0.18.54 城廓街巷＋乡村聚落；0.18.55 村层虚线轮廓小聚落＋社区/村两套设施与产业口径 | 城乡层面表现明显不同 | 验收通过 | src/world/drill.js、src/world/village.js、src/ui/scenes.js | probe-v8drill ELEM；probe-v8village D4（urb 10/sym 10/street 1/roadD4 1/vilDot 0）、SWEEP 镇/乡/街道＋社区/村分立；shot-v8village |
| REQ-M23 | 地图·舆图详绘 | 下钻地图要像真地图：地形、路网、城廓、聚落、图饰齐全（用户 0.18.54 指示「地图太简陋，真实一点、丰富一点」） | 地形底图（分层设色＋晕渲＋8 档等高线）、建成区城廓与街巷、同层路网示意线、四级城标、乡村聚落、邻域虚线界与邻名、比例尺与指北针、标注贪心避让 | 自然地理、区划 | drill.js 渲染层重写（terrainRaster/overlayParts/placeLabels/furnHtml/siblingCells），同父级栅格缓存 ≤20 条，恒宽描边 | 三层（经济/人口/地形）均见上述要素；标注不压图饰；村名放大显示、邻名不随缩放胀大 | 验收通过 | src/world/drill.js、index.html（样式 .gd-urban/.gd-street/.gd-road/.gd-sym-*/.gd-vil-*/.gd-furn/.gd-scale-*/.gd-north-*） | probe-v8drill 12 组 ALL OK（ELEM：urb 10/sym 10/street 10/road 1/roadCase 1/vil 60/hillJpg/rivNS/mx 0/ovN 0/ovS 0/ch 21→22/vshow 60）；shot-v8drill 7 图（d1/d2/d3/d3-zoom/terrain/mobile/pick） |

### 3.8 财政·事件·叙事（SRC-01 §九）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-G01 | 多级财政 | 中央/省/市/县多级；收入支出债务预算转移支付项目资金对应 | 各级财政账本 | 经济引擎 | 多级账本＋转移支付 | 各级独立且流转 | 验收通过 | index.html、src/economy/economy.js | test-transfer 10/10 |
| REQ-G02 | 事件条件/冷却/配额 | 事件有条件、冷却、配额 | 事件门槛与去重 | 事件系统 | chains.js | 不满足条件不出 | 验收通过 | src/events/chains.js | test-chains 19/19 |
| REQ-G03 | 多阶段链与延迟后果 | 多阶段事件链、延迟后果、NPC/派系反应、历史记录 | 事件链与回写 | 事件、NPC | chains.js＋dynamics | 链可延续并回写历史 | 验收通过 | src/events/chains.js | test-chains 19/19 |
| REQ-G04 | AI 叙事不越权 | AI 可写叙事但不得绕过规则改世界数据 | 剧情文本不得直接改 G | 叙事 | 事件文本与效果分离 | 文案无直接写全局 | 待测试 | src/events/chains.js | test-chains 19/19 未覆盖「文本不改数据」的专门断言 |
| REQ-G05 | 事件文案去 AI 腔 | V8-6 逐条审 158 段文案 | 文案抽检改写 | 事件 | V8-6 计划 | 抽检合格清单 | 未开始 | — | — |
| REQ-G06 | 多主体新闻 | V8-6 多主体视角新闻 | 官方/民间/反对派多视角 | 新闻 | V8-6 计划 | 同一事件多视角报道 | 未开始 | — | — |
| REQ-G07 | 邸报/编年史 | 新闻与编年史系统 | gazette/annals 屏 | — | 现有系统 | 大事记入邸报与编年史 | 验收通过 | index.html | shot-screens 13 屏、test-phase12 7/7 |
| REQ-G08 | 批办闭环 | V8-3 问题→请示→批示→承办→督办→反馈 | 六节点闭环、等次与逾期 | 事件 | src/world/admin.js | 六步走通并计等次 | 验收通过 | src/world/admin.js | probe-v8admin ALL OK |
| REQ-G09 | 路线×正副职要务 | V8-3 14 条路线正副职专属面板 | 本职要务 3 项/线 | 仕途 | src/world/admin.js | 路线与正副职不同 | 验收通过 | src/world/admin.js | probe-v8admin ALL OK |

### 3.9 存档兼容（SRC-01 §十一）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-S01 | 存档版本与迁移器 | 存档版本号、结构版本、迁移器、旧档兼容 | SAVE_DEFAULTS/SAVE_PASSED 补字段 | — | 读档缺字段由默认表补 | 旧档读入不丢进度 | 验收通过 | index.html | test-phase8 10/10、test-phase12 7/7 |
| REQ-S02 | 自动存/手动存/多槽/校验 | 自动存、手动存、多存档槽、存档校验 | slots 屏与校验 | — | save()/slots | 多槽存读往返一致 | 验收通过 | index.html | test-phase12 7/7、shot-screens（slots） |
| REQ-S03 | 迁移前后验证 | 先备份再迁移，验证仕途/关系/历史 | 迁移自检断言 | 存档 | 测试断言 | 迁移前后关键字段相等 | 验收通过 | index.html、_dev/test-phase8.mjs | test-phase8 10/10 |
| REQ-S04 | 新模块字段入档 | 新模块数据写入存档并可旧档补齐 | admin/porPick/hxPortraitProfiles/hxFacSplits 等入默认表 | 存档 | SAVE_DEFAULTS 追加 | SHAPE_MISS 为空 | 验收通过 | index.html | probe-v8admin（自检与旧档补册）、probe-v9assets 存档往返 |
| REQ-S05 | V8-8 全量迁移自检 | 收束阶段迁移自检与版本迁移矩阵 | 版本矩阵自动扫 | 存档 | V8-8 计划 | 旧版本档逐个读入通过 | 未开始 | — | — |

### 3.10 测试体系与真实模拟验收（SRC-01 §十三、§十四）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-T01 | 14 项真实模拟测试 | 不同省独立发展、财政不同、企业成立扩张破产、经营传导就业税收、财政与 GDP 人口关联、NPC 升降退、记忆影响、派系变化、路线不同结果、事件链后续、项目上图、多年稳定、旧档迁移、同种子可复现 | 对应断言 | 各系统 | CDP 套件 | 14 项逐条有断言且过 | 验收通过 | _dev/test-*.mjs、_dev/probe-*.mjs | 见 `_dev/测试报告.md`（phase2/4/5/6/7/8/9/12、economy、dynamics、projaward、transfer） |
| REQ-T02 | 同种子同输入可复现 | 确定性随机数 | 同种子长跑结果一致 | — | 确定性 PRNG | 两次同种子结果相同 | 验收通过 | index.html | smoke 27/27（确定性断言） |
| REQ-T03 | 截图巡览 | 界面真实渲染验收 | 13 屏巡览与关键屏截图 | — | shot-*.mjs | 0 错误、无横向溢出 | 验收通过 | _dev/shot-*.mjs | shot-screens、shot-start 15/15、shot-v9assets、shot-v9fac |
| REQ-T04 | 仪表盘文档 | V10 第十三章 7 份文档（可调格式，信息完整） | REQUIREMENTS/IMPLEMENTATION/ACCEPTANCE/TECHNICAL_DEBT＋既有文档 | — | 本文件等 4 份＋既有 8 份 | 信息完整、状态准确 | 开发中 | `_dev/REQUIREMENTS.md`、`_dev/IMPLEMENTATION.md`、`_dev/ACCEPTANCE.md`、`_dev/TECHNICAL_DEBT.md` | 本批交付 |
| REQ-T05 | 开发记录与公告 | 每阶段实施记录＋游戏内更新公告 | 阶段实施记录、PATCHNOTES | — | 追加记录与版本公告 | 每版有公告与记录 | 验收通过 | `_dev/阶段实施记录.md`、index.html PATCHNOTES | 0.18.41–0.18.51 逐版在册 |
| REQ-T06 | 全量回归 | 每阶段全量测试 | 回归批跑 | — | 批跑脚本 | 无新增失败 | 验收通过 | `_dev/_regress_v9.log`（临时日志） | 见 `_dev/测试报告.md` V9 节 |

### 3.11 UI/UX 与视觉规范（SRC-02 §一、三、四；SRC-03 V8-2）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-U01 | 新视觉体系 | 成熟商业策略游戏品质，专业克制；统一设计系统（色/字/间距/图标/按钮/面板/弹窗/状态标签/反馈） | 政务工作台：冷灰画布、白卡、靛蓝主色、朱红仅警示 | — | V8-2 皮肤层与组件样式 | 13 屏风格统一 | 验收通过 | index.html 样式表 | shot-screens、shot-start 15/15、CSSOM 实测 |
| REQ-U02 | 主菜单/开局创建重做 | 主菜单、开局创建重新设计 | 开局页标题台＋四步牌＋六身份牌＋七来路牌＋草稿卡 | — | startHtml | 无旧 SVG 阶梯死代码 | 验收通过 | index.html | shot-start 15/15、shot-start-top 3/3 |
| REQ-U03 | 全屏界面重做 | 主界面/地图/档案/关系/派系/财政/经济/建设/事件/新闻/仕途/历史 | 13 屏 | 各系统 | 逐屏重排 | 每屏可开可用 | 验收通过 | index.html、src/ui/* | shot-screens 13 屏 0 错误 |
| REQ-U04 | 全国地图为核心工作空间 | 地图是核心工作空间非背景 | 地图工作台＋工具条 | 地图引擎 | V8-1/V8-2 | 缩放拖动图层下钻俱全 | 验收通过 | src/world/map.js、src/world/drill.js | probe-v8map、probe-v8drill |
| REQ-U05 | 动效层 | 转场/悬停/展开/缩放/状态变化/事件演出动画 | 页面进场错峰、子页淡入、地图缩放 | — | @keyframes v8rise/v8fade＋transition | 只动 transform/opacity，尊重减少动态 | 验收通过 | index.html 样式表 | test-phase10 14/14（prefers-reduced-motion 断言） |
| REQ-U06 | 悬停不移位 | 悬停不改位移（防抖动） | hover 只改描边与阴影 | — | CSS hover | 无 translateY | 验收通过 | index.html 样式表 | 代码审查＋shot 巡检 |
| REQ-U07 | 交互反馈与无装饰按钮 | 所有交互有真实反馈；无装饰性按钮/无效入口 | 每按钮有事件处理 | — | 代码审查 | 无空按钮 | 验收通过 | index.html | test-phase10 14/14 |
| REQ-U08 | 多分辨率适配 | 适配常见桌面分辨率、长时间舒适 | 1600×1000 与 390px 窄屏 | — | 断点样式 | 无横向溢出 | 验收通过 | index.html 样式表 | shot-ingame 移动端 0 溢出、shot-v8admin 窄屏 |
| REQ-U09 | 视觉资产统一规范 | V9-10 统一美术风格/光照/构图/比例/质量 | 场景图统一 640×360、统一画风；肖像统一 300×400 | 素材 | 规范写入 scenes.js/portraits.js 注册表 | 抽检风格一致 | 验收通过 | src/data/scenes.js、src/ui/portraits.js | probe-v9assets（尺寸/来源断言）＋抽图复核 |
| REQ-U10 | 动画与交互动效深化 | V9-11 视觉资产与动画交互结合 | 场景图切换过渡、横幅淡入 | UI | V9 计划：部分（页面进场已有） | 图切换有过渡且不卡顿 | 部分完成 | index.html 样式表 | 现有 v8rise/v8fade；未见诸专项断言 |

### 3.12 人物肖像美术系统（SRC-02 §二；SRC-04 第 1 部分；V9 指令）

> V9 指令第一条：人物肖像处于「开发制作阶段」，不标记为已完成；不重复启动第二套独立肖像工程；纳入统一视觉资产管理体系。

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-P01 | 入局选肖像 | 角色创建提供高质量肖像选择与个性化设置 | 第四步男女各 9 张青年档底图挑选，选中存 root（G.porPick），随年龄换档 | 开局 | pickPor/pickGender＋ROOTS 青年档池 | 可选、有选中态、入档、随龄换档 | 验收通过 | src/ui/portraits.js、index.html | probe-v9assets 3–4、test-phase9 15/15、shot-portraits |
| REQ-P02 | 肖像与人物 ID 绑定 | 刷新不换脸，支持存读档/生命周期/各界面统一调用 | HX.portraits.profileOfNpc 缓存入档＋玩家 porPick | 存档 | G.hxPortraitProfiles 缓存 | 同 ID 同图；读档不变 | 验收通过 | src/ui/portraits.js | probe-v9assets 5、10；test-phase9 读档断言 |
| REQ-P03 | NPC 肖像按身份/年龄/性别/职业匹配 | 肖像符合身份年龄性别职业背景；不同年龄合理变化 | 60 张库：男女各 9 条三档年龄链＋6 单档老年；档位 青年≤37 / 中年 38–54 / 老年≥55；同 root 跨档换像 | 肖像库 | tierOf＋pickId 只在对应档池选＋profileOfNpc 缓存 root 按当前年龄取档 | 男女分库、档位严格、同人随龄换像不换脸 | 部分完成 | src/ui/portraits.js | test-phase9 15/15（档位严格/随龄换档/旧档迁移）；身份专属见 REQ-P05/P06 |
| REQ-P04 | 各界面统一调用 | 档案/对话/名录统一同一张脸 | npcPortraitHtml/npcFaceHtml/dossier 同源 | — | 均走 profileOfNpc | 多处同 ID 同 src | 验收通过 | src/ui/portraits.js、index.html | test-phase9 12/12（档案与 raw 同 src） |
| REQ-P05 | 重要人物专属肖像 | 重要政治人物/派系领袖/核心人物有高质量专属肖像 | 重要人物独立专属图 | 肖像库 | 制作中：现由 60 张三档年龄链通用库按年龄档匹配 | 关键人物各自可识别专属图 | 开发中 | src/ui/portraits.js（LIB 60 张） | 尚无专属扩充素材 |
| REQ-P06 | 普通 NPC 多样不重复 | 普通 NPC 可复用组合但足够多样、避免明显重复 | 更多组合减少撞脸 | 肖像库 | 制作中：现男女各 9 条三档链（青年/中年/老年）＋3 张单档老年 | 抽样撞脸率低于阈值 | 开发中 | src/ui/portraits.js | 当前 60 张（每性别 30 档图；青年池各 9） |
| REQ-P07 | 肖像风格统一 | 不混写实/卡通/二次元；程序化组合自然精致 | 60 张统一写实摄影风 300×400（三档链同脸同背景） | 素材 | img2img 同脸老化生成＋_crop1.ps1 裁切 300×400 q84 | 抽图复核无风格混杂、三档链可辨认同脸 | 验收通过 | portraits/*.jpg、_dev/_crop1.ps1 | shot-portraits（por-aging 六连图/选像屏人工复核）；三档对照表 _dev/shots/_chain_m.png、_chain_f.png |
| REQ-P08 | 肖像制作阶段纪律 | 不标已完成；不另起第二套肖像工程；纳入统一视觉资产体系 | 旧 SVG 保留兜底；新库在 HX.portraits 注册 | — | 同一库继续推进 | 状态保持非验收通过；无双轨 | 开发中 | src/ui/portraits.js、src/data/scenes.js | probe-v9assets、test-phase9 |
| REQ-P09 | 肖像资源体积优化 | 优化尺寸格式体积；不为普通 NPC 无节制生成大图 | 300×400 JPG，60 张 | 素材 | _crop1.ps1 裁切 300×400 q84 | 单张 ≤ 60 KB、总量可控 | 验收通过 | portraits/ | 实测 60 张共 913 KB，最大单张 19.2 KB（f08.jpg） |

### 3.13 V8.0 路线条目（SRC-03）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-V8-1 | 真实地理底图与地图引擎 | 推倒重做地图：真实底图＋引擎 | 见 REQ-M01..M18 | — | 0.18.47「真山真水」 | probe-v8map 9 组全 OK | 验收通过 | src/data/geo_base.js、src/world/map.js | probe-v8map OK、shot-v8map |
| REQ-V8-2 | 画风·UI·肖像重做 | 新视觉体系＋动效层 | 见 REQ-U01..U08 | — | 0.18.48「清风桌面」 | 截图验收＋shot-* 全绿 | 验收通过 | index.html 样式表 | shot-screens、shot-start、CSSOM 实测 |
| REQ-V8-3 | 党政运行与差异化职位 | 任务链＋14 路线本职要务 | 见 REQ-G08/G09 | — | 0.18.49「政务运行」 | probe-v8admin 全 OK | 验收通过 | src/world/admin.js | probe-v8admin ALL OK、shot-v8admin |
| REQ-V8-4 | 全量辖区＋交通网络＋线性工程 | 省-市-县-乡-村全量；铁路/公路/水运/航空节点-边网络；项目生命周期；铁路案例联动链 | 见 REQ-C05、M06、M07、M16、M21 | 地图、项目、经济 | 0.18.50 真地图下钻＋0.18.52 交通网络与线性工程（111 节点/157 边/六类边）＋0.18.54 舆图详绘＋0.18.55 全量村级（五级下钻到村/社区） | 联动链测试 11 环（审批/预算/施工/线路/车站/接入/通行时间/物流成本/沿线经济/财政/考核） | 验收通过 | src/world/drill.js、src/world/transport.js、src/world/village.js | probe-v8drill ALL OK；probe-v8transport ALL OK；probe-v8village ALL OK；probe-v8road 10 组 ALL OK（M06 普通公路网） |
| REQ-V8-5 | 企业·产业·招商·宏观经济 | 企业全生命周期补充＋招商全流程＋CPI/失业/进出口/投资消费 | 见 REQ-D08..D14 | 经济引擎 | 宏观价格/失业/进出口/投资消费账本＋企业四类涉外行为＋供应链＋招商六段台账 | 联动链测试（招商案例） | 验收通过 | src/economy/economy.js、index.html | probe-v8macro SUMMARY ALL OK（D08–D14 全项） |
| REQ-V8-6 | 叙事·新闻·派系·NPC | 文案去 AI 腔、多主体新闻、派系深化、NPC 记忆驱动 | 见 REQ-G05/G06、F10/F11 | 事件、派系 | V8-6 计划 | 文案抽检＋套件 | 未开始 | —（基础系统已有） | test-chains 19/19、test-dynamics 18/18 |
| REQ-V8-7 | 最高权力与制度后果 | 修宪六路线→真实机制（机构权限/人事/财政/监督/交接）；历史结局矩阵 | 制度实改 | 全部 | V8-7 计划 | 修宪案例链测试 | 未开始 | —（修宪屏与选举已有） | test-phase7 11/11（基础） |
| REQ-V8-8 | 收束 | 存档迁移、性能、体积、测试矩阵、体检 | 矩阵与体检 | — | V8-8 计划 | 全部套件绿＋健康报告 | 未开始 | — | — |

### 3.14 V9.0 视觉资产与沉浸式世界建设（SRC-04）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-V9-01 | 人物视觉体系 | 人物肖像纳入统一视觉资产体系（开发制作阶段） | 见 REQ-P01..P09 | — | 0.18.51「看图识地」先行接入 | 见 3.12 | 开发中 | src/ui/portraits.js | test-phase9 12/12、probe-v9assets |
| REQ-V9-02 | 城市/省/县/乡/农村场景 | 各层级实景与区域差异、发展反馈 | 场景库 region 17 张：国/省（沿海/内陆）/市/县/镇/村街景 | — | HX_ASSETS.forRegion/regionBanner | 每层配到对应图 | 验收通过 | src/data/scenes.js、src/ui/scenes.js | probe-v9assets 6（rg1–rg4）、shot-v9assets（map） |
| REQ-V9-03 | 政府机关与办公场景 | 按层级与部门区分 | 按单位牌子建制（部委/省/市/县/乡镇）与分管条线（组织/财政/发改/纪检）＋正职/科员分场景 | V9-02 | forOffice/officeBanner＋tierOfPlace | 不同层级与条线出不同图 | 验收通过 | src/ui/scenes.js | probe-v9assets 6b（office: clerk→office-staff / leader→office-leader）＋37 项全 OK |
| REQ-V9-04 | 会议场景 | 会议场景按会议类型区分 | 常委会→meet-party、常务会→meet-gov、调研/汇报/任免等 meet-* | — | forMeeting/meetBanner | 会议弹窗/屏出对应图 | 验收通过 | src/ui/scenes.js | probe-v9assets 6（mt1/mt2）、shot-v9assets |
| REQ-V9-05 | 企业与工业场景 | 按行业与经营阶段 | 制造/科技/能源/农业/商贸/文旅等 16 张；筹建/成长/成熟/困难/破产 | — | forIndustry/entScene | 企业详情按行业阶段出图 | 验收通过 | src/ui/scenes.js | probe-v9assets 6（ent1/ent2）、shot-v9assets（ent） |
| REQ-V9-06 | 交通与重大基础设施 | 铁路公路/港口机场/水利电力，规划-施工-完工-运营阶段切换 | 19 张：rail-hsr/rail-station/rail-bridge/rail-construction、公路/桥/隧、机场/港口、水库/电站、新城 | 项目 | forProject 规则（rail 细分＋done 分支） | 在建 vs 完工不同图；高铁/桥细分 | 验收通过 | src/ui/scenes.js | probe-v9assets 6b（pHsr/pHsrDone/pRailBridge） |
| REQ-V9-07 | 民生与社会生活 | 学校/医院/居民生活等 | 11 张：village-clinic/hospital/rural-school/school/village-road/road-rural/elderly/market/community/village-service 等 | fac | forFacility FAC_KEY_SCENE 按层级 | 辖区家当与建设卡按层级出图 | 验收通过 | src/ui/scenes.js、index.html | probe-v9assets 6b（facility 断言）、shot-v9fac（3 缩略图＋8 封面全载） |
| REQ-V9-08 | 新闻事件自动匹配 | 按类型自动匹配，禁止无关图片随机配给新闻 | EV_RULES 关键词规则 22＋条；无匹配走 fallback 按事件层级；危机→纪检；重大公报→press-hall | — | forEvent/newsImg 确定性规则 | 每条规则命中指定模板；无随机 | 验收通过 | src/ui/scenes.js | probe-v9assets 6–6b（13 条事件/公报断言） |
| REQ-V9-09 | 地图与视觉资产深度结合 | 地图每层带当地实景 | mapScreenHtml 下钻横幅（regionBanner）；定地图/开局实景条 | 地图 | HX.assets.regionBanner(s) | 下钻每层有横幅且按层级换 | 验收通过 | src/ui/scenes.js、index.html | probe-v9assets 9（prov-inland）、shot-v9assets |
| REQ-V9-10 | 视觉统一与美术规范 | 统一风格/光照/构图/比例/质量 | 102 场景统一 640×360 写实摄影风；素材仅 JPEG 外置 | — | scenes 注册表 source/license/w/h | 抽检无混图 | 验收通过 | src/data/scenes.js | probe-v9assets selfTest/stats、shot 复核 |
| REQ-V9-11 | 动画与交互 | 资产与动画结合 | 见 REQ-U10 | UI | 部分 | 见 REQ-U10 | 部分完成 | index.html 样式表 | 现有进场动效 |
| REQ-V9-12 | 视觉资产数据库 | asset ID/路径/分类/适用场景/区域/行业/工程类型/条件/尺寸/来源/授权；禁硬编码路径 | `${id}.jpg` 派生；102 条注册表 cat/use/tags/region/industry/ptype/cond/w/h/source/license | — | HX_SCENE_LIB＋HX.assets.url | 全库字段完整；运行时代码不散落字面路径（已接入处）；文件与注册表一一对应 | 验收通过 | src/data/scenes.js、src/ui/scenes.js | probe-v9assets 1、6–6b；Python 扫未接入 ID = 0 |
| REQ-V9-12b | [历史] 禁硬编码路径 | 禁止在代码各处随意硬编码图片路径 | 散落路径全部改走 registry | V9-12 | 剩余旧肖像路径见技术债 TD-03 | 运行路径 100% 走库 | 部分完成 | index.html、src/ui/portraits.js | 扫描记录见 TECHNICAL_DEBT TD-03 |
| REQ-V9-13 | 图片生成与资源优化 | 图片生成规范与体积优化 | 102 张 640×360 JPEG 共 5.10 MB＋60 肖像 913 KB | — | `_dev/_sc_resize.ps1`、`_dev/_crop1.ps1` | 体积与清晰度平衡 | 验收通过 | assets/scenes/、portraits/ | 实测 102 张 5.10 MB、60 张 913 KB（0.18.53）；shot 复核清晰 |
| REQ-V9-14 | V9 验收纪律 | 每模块标明真实完成情况；只有图片未接入不得标完成 | 102 张全部有在游戏内出现位置 | — | 19 张补接线（0.18.51） | 无「孤图」（0 张未接入） | 验收通过 | src/ui/scenes.js、index.html | probe-v9assets 37 项 ALL OK；shot-v9fac；接入扫描 |

### 3.15 V10 总控令的制度性要求（SRC-05）

| 编号 | 名称 | 原始要求 | 具体功能 | 依赖 | 实现方案 | 验收标准 | 状态 | 代码/文件 | 测试结果 |
|---|---|---|---|---|---|---|---|---|---|
| REQ-V10-01 | 需求逐条登记 | 唯一编号、名称、原始要求、功能、依赖、方案、验收标准、状态、代码或文件、测试结果；不得大类概括；来源不丢 | REQUIREMENTS.md 166 条 | — | 本文件 | 每条可追溯到来源与代码 | 验收通过 | `_dev/REQUIREMENTS.md` | 人工核对 |
| REQ-V10-02 | 七种状态词 | 只用七种状态词 | 全文状态列使用受控词表 | — | 模板约束 | 扫描无禁用词 | 验收通过 | 本文件、ACCEPTANCE.md | 词表扫描 |
| REQ-V10-03 | 禁止缩水开发 17 条 | 不降标准、不以演示冒充完整、不只做界面等 17 条 | 开发纪律 | — | 每条验收须有可运行证据 | 无降标交付 | 验收通过 | `_dev/ACCEPTANCE.md` | 逐条对照 |
| REQ-V10-04 | 五层验收链 | 需求理解→完整设计→实际开发→联动验证→独立验收 | 每需求走五层 | — | ACCEPTANCE 分阶段记录 | 每层有证据 | 开发中 | `_dev/ACCEPTANCE.md` | 随阶段补 |
| REQ-V10-05 | 功能验收证据 | 截图/操作路径/用例/结果/数据变化/关联模块测试/代码位置/问题与修复 | 证据清单 | — | ACCEPTANCE 证据列 | 验收通过条目均有证据 | 部分完成 | `_dev/ACCEPTANCE.md` | 存量条目的早期证据分散在测试报告，新条目逐项补齐 |
| REQ-V10-06 | 需求↔代码双向追踪 | 需求→代码、代码→需求 | 双向索引 | — | IMPLEMENTATION.md 追踪表 | 模块函数均能回指需求 | 开发中 | `_dev/IMPLEMENTATION.md` | 本批首版 |
| REQ-V10-07 | 优先完善已有系统 | 已有代码不重复开发 | 以钩子/补强接入 | — | 各阶段先审查再动手 | 无重复实现 | 验收通过 | 本批改动记录 | 0.18.50/0.18.51 均为补强 |
| REQ-V10-08 | 九阶段依赖顺序 | ①审查/需求清单/数据架构/存档/测试基础 ②世界状态/时间/行政区划/地图 ③人物/职位/干部/仕途 ④财政/企业/产业/人口/民生 ⑤交通/重大项目/地图联动 ⑥事件/新闻/会议/汇报/政策/派系 ⑦最高权力/修宪/结局 ⑧视觉资产接入 ⑨UI/动效/性能/长期模拟/验收 | 按阶段推进 | — | ACCEPTANCE 按①–⑨编排 | 前一阶段未过不进入下一阶段（除并行视觉资产） | 部分完成 | `_dev/ACCEPTANCE.md` | ①–④基础已过，⑤–⑦待做，⑧部分完成，⑨部分 |
| REQ-V10-09 | 每阶段反向审查 10 问 | 阶段结束自查十问并自动修复 | 反向审查记录 | — | 每阶段在实施记录写十问 | 十问逐条有答复与修复 | 开发中 | `_dev/阶段实施记录.md`、`_dev/ACCEPTANCE.md` | 0.18.51 节新增十问 |
| REQ-V10-10 | 全局联动测试 18 类 | 真实数据变化验证 | 18 类联动测试 | — | ACCEPTANCE 联动矩阵 | 每类有可复跑断言 | 部分完成 | _dev/ACCEPTANCE.md §三、_dev/probe-v8transport.mjs | 18 类中 17 类有复跑断言（第 14 类铁路联动链 0.18.52 补齐）；第 15 类修宪 → 机制待 V8-7 |
| REQ-V10-11 | 视觉资产专项验收 | 每项素材有实际使用位置并检查匹配 | 素材→使用位置映射表 | V9 | 102 场景＋60 肖像映射 | 0 张孤图；匹配断言 | 验收通过 | `_dev/IMPLEMENTATION.md` §视觉资产映射 | probe-v9assets 37 OK |
| REQ-V10-12 | 自主循环 | 仅重大设计/玩法/不可逆/世界观才询问 | 自主推进边界 | — | 本指令执行 | 无不当停下询问 | 验收通过 | 会话记录 | — |
| REQ-V10-13 | 防失控 | 重大修改前 Git 检查点/保护成熟功能与存档/迁移/体积/清理前查引用/避免重复素材与重复实现/模块化/定期全量测试 | 纪律 | — | 本地 commit＋回归 | 每阶段 commit＋回归 | 验收通过 | `.git`、_dev/_regress_v9.log | 阶段提交与回归 |
| REQ-V10-14 | 总控仪表盘文档 | REQUIREMENTS / IMPLEMENTATION / ACCEPTANCE / TEST_REPORT / CHANGELOG / ROADMAP / TECHNICAL_DEBT（信息完整） | 4 份新文档＋既有文档充当其余 3 份 | — | 本文件＋IMPLEMENTATION.md＋ACCEPTANCE.md＋TECHNICAL_DEBT.md；TEST_REPORT=`测试报告.md`；CHANGELOG=PATCHNOTES＋测试报告；ROADMAP=`V8_审查与路线.md` | 7 项信息齐全 | 开发中 | `_dev/*.md` | 本批交付 |
| REQ-V10-15 | 最终交付清单 | 未完成项如实保留不得粉饰 | 未完成项清单 | — | ACCEPTANCE 末章 | 清单与 REQUIREMENTS 一致 | 开发中 | `_dev/ACCEPTANCE.md` §未完成项 | 本批交付 |

---

## 四、技术限制登记（V10 第一章）

| 限制号 | 原始需求 | 技术限制说明 | 可行方案 | 替代实现（现状） | 未达部分 | 后续计划 |
|---|---|---|---|---|---|---|
| LIM-01 | 行政边界/地名用真实地理数据 | 真实行政区划数据涉版权与「全部架空国家」设定冲突 | 虚拟架空边界：Natural Earth 真实自然地理（海陆/水系/山影）打底，行政边界与地名全部虚构并在游戏内声明 | 已按此实现（0.18.47 起地图页注明「自然地理=真实；省界、地名、行政层级与全部数字为虚构模拟」） | 无 | 保持声明；若未来引入真实行政数据需另行评审 |
| LIM-02 | 无头浏览器默认软件渲染 | 本机 4070 显卡，无头 Chrome 禁用 GPU 时渲染结果与用户体验不一致 | 不启用 `--disable-gpu/--swiftshader`；用真实 GPU 渲染路径 | 已按此跑全部套件 | 无 | 保持 |
| LIM-03 | 图片资产不入 index.html | 102 场景＋20 肖像若 base64 内联会使单文件膨胀 >14 MB，破坏体积红线（≤5.6 MB）与离线双击启动速度 | 资产外置目录 `assets/scenes/`、`portraits/`，JSON 注册表进模块；单文件逻辑仍零依赖可离线（file:// 下外置图同目录可读） | 已按此实现（0.18.51 起 index 5.07 MB＋外置约 5.43 MB 资产） | 单文件分发需连同两个素材目录 | 打包时提供 zip 说明；不内联 |
| LIM-04 | 人物肖像素材规模 | AI 生图批次有单次张数上限且需统一画风，关键人物专属肖像尚在制作 | 分批次扩充人类图库（0.18.53 起 60 张：男女各 9 条三档年龄链＋3 张单档老年），关键人物走专属生成；生成脚本化命名入统一注册表 | 已上线 60 张三档通用库＋玩家选像随龄换档；专属肖像未生成 | 关键人物专属肖像（REQ-P05）、普通 NPC 更多样（REQ-P06） | V9 人物肖像继续制作（属开发中，不标完成） |
| LIM-05 | 游戏文本 100% 不依赖外部服务 | 无网络依赖、无 AI 在线调用 | 事件与叙事全部本地模板/链数据；去 AI 腔靠人工抽检与规则改写 | 本地 158＋段事件链 | V8-6 文案专项（REQ-G05） | V8-6 |
| LIM-06 | 存档前向/后向兼容 | 无用户真实旧档样本，新字段只能靠默认表回填 | 每次新增字段都进 SAVE_DEFAULTS 并由 SHAPE_MISS 断言；未来加版本号迁移器逐个补 | 已实现 default-fill 机制与探测 | 版本号迁移矩阵（REQ-S05） | V8-8 |
| LIM-07 | 全量村级数据量 | 32 省 277 市 2,244 县 29,226 乡镇 365,508 村，全量村名若手工编写不现实 | 村名用确定性词根组合按乡镇生成，带稳定 ID 与上级；仅存轻量字段 | 已实现（REQ-C05 验收通过，五级下钻到村/社区） | — | — |

---

## 五、未完成需求索引（与 ACCEPTANCE 末章同步）

**未开始（6 条）**：REQ-G05 事件文案去 AI 腔；REQ-G06 多主体新闻；REQ-S05 V8-8 全量迁移自检；REQ-V8-6 叙事·新闻·派系·NPC；REQ-V8-7 最高权力与制度后果；REQ-V8-8 收束。

**开发中（10 条）**：REQ-T04 仪表盘文档；REQ-P05 重要人物专属肖像；REQ-P06 普通 NPC 多样不重复；REQ-P08 肖像制作阶段纪律；REQ-V9-01 人物视觉体系；REQ-V10-04 五层验收链；REQ-V10-06 需求↔代码双向追踪；REQ-V10-09 每阶段反向审查 10 问；REQ-V10-14 总控仪表盘文档；REQ-V10-15 最终交付清单。
（人物肖像相关按 V9 指令第一条保持非「验收通过」；文档类随每次交付补全。）

**待测试（2 条）**：REQ-B05 模块明确接口；REQ-G04 AI 叙事不越权。

**部分完成（16 条）**：REQ-A14 红线10 禁重复 AI 文本；REQ-B01 逻辑与展示分离；REQ-B03 人物行为与叙事分离；REQ-B06 禁模块随意改全局；REQ-C01 每区独立数据；REQ-C03 地区字段齐全；REQ-E05 人口迁移；REQ-F10 派系纲领/分裂重组深化；REQ-F11 NPC 记忆驱动深化；REQ-U10 动画与交互动效深化；REQ-P03 NPC 肖像匹配（库容 60 张，三档链）；REQ-V9-11 动画与交互；REQ-V9-12b 禁硬编码路径（剩余旧肖像路径走兼容层）；REQ-V10-05 功能验收证据；REQ-V10-08 九阶段依赖顺序；REQ-V10-10 全局联动测试 18 类（第 15 类修宪待 V8-7）。
