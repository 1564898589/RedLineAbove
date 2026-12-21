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

- 分支 rebuild-v2，版本 0.90.0。可运行产物 `index.html`（62 个 script 标签，其中 57 个 data-build 块）。禁止运行 `_dev/build.mjs`。
- 结构：G 为运行及存档主状态。`G.juris.prov.list` 持省账本和企业，`G.macro` 持宏观与招商，`G.world` 持人物、风闻、关系边、关系留痕（`G.world.bondLog`）、人物生平（`npc.lifeEv`）与各家人口底账（`G.world.famStat`），`G.annals` 持编年，`G.story.kin` 为家口账（`HX.dossier.kinOf` 生成），`G.story.famTree` 为 V15 家族关系数据层版本记号（`HX.famTree` 从 kin 账与 world.npcs 派生户号 F|头人/配偶 sid/子女 nid/姻亲边，不存第二本人物账；玩家这一户 `F|pc` 由 `G.fam` 现译 `pcKin`，子女镜像进配偶那一页 kin 账），`G.story.romRoster` 为社会面适龄未婚人家名册（`HX.romance` 生成、随档走），`G.fam.rom` 为玩家婚恋追求状态，`G.fam.marEv` 为玩家婚事流水（上限 48 条，旧档无此账时由家口账年份现推）。年度入口 yearEnd 联结 `HX.intl`、`HX.economy`、`HX.macro`、`HX.dyn`，年结跑 `npcLifeTick`、`famTickYear`（含 `HX.romance.yearTick`）与 `HX.npcMarriage.yearTick`。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）、人物记忆 MEM v2、关系变化留痕与人生时间线、人物自己的目标与十三类人生节点（`family` 节点现也承载婚育丧离）、婚恋阶段机与配偶筛查、家族关系数据层、家族联姻与族谱 UI、婚姻事件库（17 类，含世上婚事按实况落卡）。实现细节与缺口查 `_dev/V13_逐条对账.md`。

## 当前批次：0.90.0「十七件婚事」（V15 M5 婚姻事件库）

- 故事包：`story/marriage.js` 注册 17 包（`v15m-*`，分类「婚姻家庭」）：初见 / 两家见面 / 情分 / 两家谈不拢 / 桌上协商 / 婚礼 / 添丁 / 孩子成长 / 月底紧账 / 冷战 / 找台阶 / 离异 / 丧偶 / 再婚 / 两家联姻 / 亲家闲话 / 两地分居。每张 ≥120 字、三选项，选后写纪事、记人物记忆与愧疚，冷战两条台阶各排一张修复卡。
- 真事落卡：钩 `HX.npcMarriage.yearTick/onDeath`，近场成家按实况分到婚礼 / 联姻（两家层级都高）/ 再婚（有过丧偶离异）三包，添丁 / 离异 / 丧偶各自成卡；每年至多两张、pid+原文去重，远场只记大账不上卡。钩 `HX.romance.act`：登记成家后头个月出婚礼卡；钩 `kidMidGame`：家中添丁后排生育卡。
- 内核：`story/core.js` 的 `pendingLifeFire` 认条目自带的 `pid`，人生事不再只按 kind 一对一出包。孩子成长四道杠（6/12/15/18 岁）每道每人一次；修复卡按 `talk/elder` 分支出词。
- 探针：`probe-v15marrlib` 15/15（新）；文本闸门 probe-v9qa 13/13（185 事件 / 106 包 / 43516 字）、probe-v9lit 6/6、audit-v9copy ALL OK、probe-v9text ALL OK；回归 v15family 16/16、v15romance 19/19、v15tree 9/9、v15npcmar 21/21、v17audit 13/13、v17events 8/8、v16rel 15/15、v9dossier 6/6、npclife ALL OK、migrate 6/6；语法 57 块 0 错。

## 前几批

- 0.89.0「一谱两姓」V15 M4 家族联姻与族谱 UI（`HX.famTree.pcKin`、联姻接受度三笔账、家事页两页签与族谱 SVG，`probe-v15family` 16/16）。
- 0.88.0「各家各户」V15 M3 NPC 自主婚育分层模拟（近场真实婚育丧离、远场统计层、`G.world.famStat`、`probe-v15npcmar` 21/21）。
- 0.87.0「说亲」V15 M2 玩家婚恋阶段机 + 配偶筛查（九阶、九维筛查、三位推荐、托人引见→登记，`probe-v15romance` 19/19）。
- 0.86.0「一家一户」V15 M1 家族关系数据层（`world/famtree.js`，`probe-v15tree` 9/9）。
- 0.85.0「二十年对账」V16-6 / V17 十二 十三 审计（`probe-v17audit` 13/13）；0.84.0 各有各的路；0.83.0 关系留痕与时间线；0.82.0 MEM v2；0.81.0 履历有据；0.80.0 接触统一；0.79/0.78 V14 P2c/P2d 人口队列与家口出仕；0.74.0 企业兴衰与清算。
- 详细批次数字见 `_dev/接管进度.md`。

## 下一步

1. V15 M6 多代自动模拟验收：`probe-v15marriage`（≥10 项：自主结婚、关系双向、子女生成与成年、联姻边、离婚/丧偶/再婚、百年人口不断代、存读档、性能）+ `probe-v14world` 100 年。
2. 其余缺口见 `_dev/未实现清单.md`（四档难度、0.74 长跑 21/22、会议文书全场合个性化、美术第三批）。

## 验收与提交约定

- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 `http://127.0.0.1:8780/index.html`（后台 `python -m http.server`，约两小时被停，需重启）。
- 本地提交只在用户确认后推送；并行会话的脏文件不纳入本批提交。
