# 《红线之上》项目状态

> 只看三份就够：本页（做到哪）· `_dev/未实现清单.md`（还缺什么）· `_dev/接管进度.md`（每批怎么做的）。
> 其余文档已收进 `_dev/archive/`，不再作为进度口径。

## 文档索引（现行）

| 文档 | 用途 |
|---|---|
| `PROJECT_STATE.md` | 当前基线、结构、本轮批次、下一步 |
| `_dev/未实现清单.md` | 已确认未实现/部分实现的唯一清单 |
| `_dev/接管进度.md` | 按版本排列的批次流水与验收数字 |
| `_dev/V13_逐条对账.md` | 需求条目 ↔ 实现位置逐条对账 |
| `_dev/V15_婚姻与家族传承_指令.md` | 当前执行中的总指令（M4–M6 在此） |
| `_dev/文本资产索引.md` / `_dev/音乐资产索引.md` | 探针读取的文本/音乐资产登记 |
| `_dev/ART_ASSETS.md` / `_dev/美术出图指令_给外部AI.md` | 外部美术交付约定（并行会话维护） |
| `_dev/archive/` | 历史指令、旧审计、一次性报告（仅追溯） |

## 基线

- 分支 rebuild-v2，版本 0.91.0。可运行产物 `index.html`（63 个 script 标签，其中 58 个 data-build 块）。禁止运行 `_dev/build.mjs`。
- 结构：G 为运行及存档主状态。`G.juris.prov.list` 持省账本和企业，`G.macro` 持宏观与招商，`G.world` 持人物、风闻、关系边、关系留痕（`G.world.bondLog`）、人物生平（`npc.lifeEv`）与各家人口底账（`G.world.famStat`），`G.annals` 持编年，`G.story.kin` 为家口账（`HX.dossier.kinOf` 生成），`G.story.famTree` 为 V15 家族关系数据层版本记号（`HX.famTree` 从 kin 账与 world.npcs 派生户号 F|头人/配偶 sid/子女 nid/姻亲边，不存第二本人物账；玩家这一户 `F|pc` 由 `G.fam` 现译 `pcKin`，子女镜像进配偶那一页 kin 账），`G.story.romRoster` 为社会面适龄未婚人家名册（`HX.romance` 生成、随档走），`G.fam.rom` 为玩家婚恋追求状态，`G.fam.marEv` 为玩家婚事流水（上限 48 条，旧档无此账时由家口账年份现推）。年度入口 yearEnd 联结 `HX.intl`、`HX.economy`、`HX.macro`、`HX.dyn`，年结跑 `npcLifeTick`、`famTickYear`（含 `HX.romance.yearTick`）与 `HX.npcMarriage.yearTick`。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）、人物记忆 MEM v2、关系变化留痕与人生时间线、人物自己的目标与十三类人生节点（`family` 节点现也承载婚育丧离）、婚恋阶段机与配偶筛查、家族关系数据层、家族联姻与族谱 UI、婚姻事件库（17 类，含世上婚事按实况落卡）。实现细节与缺口查 `_dev/V13_逐条对账.md`。

## 当前批次：0.91.0「四把尺子」（V14 P3 四档难度 + 自定义十项）

- 数据层：`world/diff.js`（`HX.diff`，插在 `world/npcmarr.js` 之后）持 `G.difficulty={tier,custom,v}`；四档 p=0.85/1/1.15/1.3，自定义 0.6–1.6 缺项回 1；`shift/coop/drag/p/make/migrate/label` 对外；旧档无此栏由 `migrateSaveData` 补 `std`，`SAVE_DEFAULTS.difficulty=null`。
- 十处真实判定接线：晋升门槛（promoAudit 三线平移）、同侪动频（hxNpcActTick/hxPlotsTick）、纪律审计底盘（normalizeRisk）、企业景气（economyYearTick→tickEnterprise 增速项）、财政进项（annualFinance）、外交结盟/通商（intl ally/tradeChance）、他国潜在增速（aiGrowth）、开战（warChance）、制裁（sancChance）、随机事件碰面（maybeSlotEvent）。
- 入局页第 0 步新增难度栏：四张档卡 + 自定义卡（十根滑杆 id `dv-*`），回执与局中小结带「难度 · X」；`startGame` 第 8 参 `diffOpts`。
- 标准档逐位不变：所有乘数 1 / 平移 0 / 增速 +0，既有长局种子与老公式对得上（探针⑮逐位比对）。
- `_dev/probe-v14difficulty.mjs`（新，17 项）全绿：默认标准、四档收紧、十项各自随自定义改、缺项回标准、旧档迁移、标准与旧公式逐位一致、同种子 22 年四档末态可区分。截图（桌面/传奇选中/自定义/390）在临时目录核过，无溢出。
- 回归（同代码版本）：probe-v9qa 13/13、probe-v8start 15/15、probe-migrate 6/6、probe-v14world 9/9、probe-v14nature 7/7、probe-v14npc 10/10、probe-v15marriage 15/15。

## 前几批

- 0.90.0「十七件婚事」V15 M5 婚姻事件库（17 包 `v15m-*`，真事按实况落卡、玩家婚礼/生育卡排期、成长四道杠、冷战修复分支，`probe-v15marrlib` 15/15）；M6 百年多代自动模拟验收 `probe-v15marriage` 15/15。
- 0.89.0「一谱两姓」V15 M4 家族联姻与族谱 UI（`HX.famTree.pcKin`、联姻接受度三笔账、家事页两页签与族谱 SVG，`probe-v15family` 16/16）。
- 0.88.0「各家各户」V15 M3 NPC 自主婚育分层模拟（近场真实婚育丧离、远场统计层、`G.world.famStat`、`probe-v15npcmar` 21/21）。
- 0.87.0「说亲」V15 M2 玩家婚恋阶段机 + 配偶筛查（九阶、九维筛查、三位推荐、托人引见→登记，`probe-v15romance` 19/19）。
- 0.86.0「一家一户」V15 M1 家族关系数据层（`world/famtree.js`，`probe-v15tree` 9/9）。
- 0.85.0「二十年对账」V16-6 / V17 十二 十三 审计（`probe-v17audit` 13/13）；0.84.0 各有各的路；0.83.0 关系留痕与时间线；0.82.0 MEM v2；0.81.0 履历有据；0.80.0 接触统一；0.79/0.78 V14 P2c/P2d 人口队列与家口出仕；0.74.0 企业兴衰与清算。
- 详细批次数字见 `_dev/接管进度.md`。

## 下一步

1. V15 主线 M1–M6 已全部交付；后续优先级按 `_dev/未实现清单.md`：四档难度（V14 P3）居首。
2. 其余缺口：0.74 长跑 21/22、会议文书全场合个性化、美术第三批 23 国首都。

## 验收与提交约定

- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 `http://127.0.0.1:8780/index.html`（后台 `python -m http.server`，约两小时被停，需重启）。
- 本地提交只在用户确认后推送；并行会话的脏文件不纳入本批提交。
