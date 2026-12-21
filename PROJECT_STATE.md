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

- 分支 rebuild-v2，版本 0.92.2。可运行产物 `index.html`（63 个 script 标签，其中 58 个 data-build 块）。禁止运行 `_dev/build.mjs`。
- 结构：G 为运行及存档主状态。`G.juris.prov.list` 持省账本和企业，`G.macro` 持宏观与招商，`G.world` 持人物、风闻、关系边、关系留痕（`G.world.bondLog`）、人物生平（`npc.lifeEv`）与各家人口底账（`G.world.famStat`），`G.annals` 持编年，`G.story.kin` 为家口账（`HX.dossier.kinOf` 生成），`G.story.famTree` 为 V15 家族关系数据层版本记号（`HX.famTree` 从 kin 账与 world.npcs 派生户号 F|头人/配偶 sid/子女 nid/姻亲边，不存第二本人物账；玩家这一户 `F|pc` 由 `G.fam` 现译 `pcKin`，子女镜像进配偶那一页 kin 账），`G.story.romRoster` 为社会面适龄未婚人家名册（`HX.romance` 生成、随档走），`G.fam.rom` 为玩家婚恋追求状态，`G.fam.marEv` 为玩家婚事流水（上限 48 条，旧档无此账时由家口账年份现推）。年度入口 yearEnd 联结 `HX.intl`、`HX.economy`、`HX.macro`、`HX.dyn`，年结跑 `npcLifeTick`、`famTickYear`（含 `HX.romance.yearTick`）与 `HX.npcMarriage.yearTick`。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）、人物记忆 MEM v2、关系变化留痕与人生时间线、人物自己的目标与十三类人生节点（`family` 节点现也承载婚育丧离）、婚恋阶段机与配偶筛查、家族关系数据层、家族联姻与族谱 UI、婚姻事件库（17 类，含世上婚事按实况落卡）。实现细节与缺口查 `_dev/V13_逐条对账.md`。

## 当前批次：0.92.2「走动应声」（联络三件事按人物语域出句）

- `story/voice.js`：新增 `INTER_LINES`（grassroots/county/bureau/leader/business/oldfriend 六语域 × visit/dine/gift 三件事 × ok/no × 3 句 = 108 句，家人不上表），`rawInterPool`/`interPool(n,act,ok)` 现取，`_lines()` 纳入（`lines` 306→414，`dupInPool` 仍 0），`_interPool` 供探针。
- `interactSay`：非下级一侧先取本人语域池（`pickFreshSay` 去重照旧、一次抽取不额外消耗随机数），取不到（试探/施压/权力类）或家人回落原池；下级一侧不动，仍走 `sayOkSub/sayNoSub` 的谨慎口风。
- 回归：`probe-intervoice` 8/8（新；六语域×三件事×两边各 3 句以「，」起头、108 句零重复、80 真人按语域取池无错配、非下级 1230 次抽样全部落在本人池、下级仍走谨慎池、同人三连不撞句、真走一场私下走动）；`probe-meetvoice` 8/8、`probe-voice` 11/11、`probe-uiflow` ALL OK、`probe-npcvoice` ALL OK、`audit-v9copy` ALL OK、`probe-v9text` ALL OK；语法 58 块 0 错。

## 前几批

- 0.92.1「拒了要说清」比较线未过同批时年报不再写「条件未齐」，改点名谁替你说话/同批动了几个（`probe-longrun` 全矩阵 21/22，卡龄 4 例 2/2 有据）。
- 0.92.0「会上开口」会议逐人表态接入人物语域（六语域×三立场 54 句，同场不复读，家人回落通池；`probe-meetvoice` 8/8 等全绿）。
- 0.91.1 履历去重（人物详档职责句按段与口子分开写、相邻与已用不重样、同单位只落一次名、学校段不写任至、推定标注收到底部一行；`probe-v16life` 8/8 等全绿）。
- 0.91.0「四把尺子」V14 P3 四档难度 + 自定义十项（`world/diff.js`，十处判定接线，入局页难度栏，`probe-v14difficulty` 17/17）。

- 0.90.0「十七件婚事」V15 M5 婚姻事件库（17 包 `v15m-*`，真事按实况落卡、玩家婚礼/生育卡排期、成长四道杠、冷战修复分支，`probe-v15marrlib` 15/15）；M6 百年多代自动模拟验收 `probe-v15marriage` 15/15。
- 0.89.0「一谱两姓」V15 M4 家族联姻与族谱 UI（`HX.famTree.pcKin`、联姻接受度三笔账、家事页两页签与族谱 SVG，`probe-v15family` 16/16）。
- 0.88.0「各家各户」V15 M3 NPC 自主婚育分层模拟（近场真实婚育丧离、远场统计层、`G.world.famStat`、`probe-v15npcmar` 21/21）。
- 0.87.0「说亲」V15 M2 玩家婚恋阶段机 + 配偶筛查（九阶、九维筛查、三位推荐、托人引见→登记，`probe-v15romance` 19/19）。
- 0.86.0「一家一户」V15 M1 家族关系数据层（`world/famtree.js`，`probe-v15tree` 9/9）。
- 0.85.0「二十年对账」V16-6 / V17 十二 十三 审计（`probe-v17audit` 13/13）；0.84.0 各有各的路；0.83.0 关系留痕与时间线；0.82.0 MEM v2；0.81.0 履历有据；0.80.0 接触统一；0.79/0.78 V14 P2c/P2d 人口队列与家口出仕；0.74.0 企业兴衰与清算。
- 详细批次数字见 `_dev/接管进度.md`。

## 下一步

1. 后续优先级按 `_dev/未实现清单.md`：文书生成接入语域（会议 0.92.0、首见与互动应声 0.92.2 均已接）、一般 NPC 生年档案、美术第三批 23 国首都。0.74 长跑在 0.92.1 全矩阵 21/22（唯一 FAIL 为旧判据，已按实测重定并在 84 局子集验证），下一轮全矩阵复核。

## 验收与提交约定

- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 `http://127.0.0.1:8780/index.html`（后台 `python -m http.server`，约两小时被停，需重启）。
- 本地提交只在用户确认后推送；并行会话的脏文件不纳入本批提交。
