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

- 分支 rebuild-v2，版本 0.88.0。可运行产物 `index.html`（61 个 script 标签，其中 56 个 data-build 块）。禁止运行 `_dev/build.mjs`。
- 结构：G 为运行及存档主状态。`G.juris.prov.list` 持省账本和企业，`G.macro` 持宏观与招商，`G.world` 持人物、风闻、关系边、关系留痕（`G.world.bondLog`）、人物生平（`npc.lifeEv`）与各家人口底账（`G.world.famStat`），`G.annals` 持编年，`G.story.kin` 为家口账（`HX.dossier.kinOf` 生成），`G.story.famTree` 为 V15 家族关系数据层版本记号（`HX.famTree` 从 kin 账与 world.npcs 派生户号 F|头人/配偶 sid/子女 nid/姻亲边，不存第二本人物账），`G.story.romRoster` 为社会面适龄未婚人家名册（`HX.romance` 生成、随档走），`G.fam.rom` 为玩家婚恋追求状态。年度入口 yearEnd 联结 `HX.intl`、`HX.economy`、`HX.macro`、`HX.dyn`，年结跑 `npcLifeTick`、`famTickYear`（含 `HX.romance.yearTick`）与 `HX.npcMarriage.yearTick`。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）、人物记忆 MEM v2、关系变化留痕与人生时间线、人物自己的目标与十三类人生节点（`family` 节点现也承载婚育丧离）、婚恋阶段机与配偶筛查、家族关系数据层。实现细节与缺口查 `_dev/V13_逐条对账.md`。

## 当前批次：0.88.0「各家各户」（V15 M3 NPC 自主婚育·分层模拟）

- 新脚本块 `world/npcmarr.js`（`HX.npcMarriage`）：近场 NPC（同层级/有关系/玩家认得）逐年真实成家、添丁、丧偶、离异；远场按人口队列做统计层（成家率/生育率/死亡率，带余年进位），不逐人 micro-sim。
- 数据：`G.world.famStat={v:1,y,wed,birth,divorce,widow,kids,far:{wed,birth,dead,carry},last:{pop,single,married,young,byAge}}`；成家与添丁双向写入 `G.story.kin` 双侧（按 nid 镜像、不共享数组），同步 `HX.famTree` 配偶/父母/子女/姻亲；名册配偶退出相看池（`marriedOnce/marriedTo`）。
- API：`ensure/migrate/yearTick/onDeath/marry/divorce/bear/isNear/single/singles/rosterSingle/rosterKin/stat`；年度闸门接在 `livingTickYear`，去世钩子接在 `npcDie`，读档迁移接在 `migrateSaveData`。
- 兼容：风闻新增婚讯/添丁/离异/丧偶；生活事件沿用十三类里的 `family`（标签仍分写成家/添丁/丧偶/离异）；家口亲属边不写 bondLog，且 bondLog 满额时先挤旁人旧账、保留与玩家有关的留痕。
- 探针：`probe-v15npcmar` 21/21（15 年 15 桩婚、8 对真人 7 桩名册婚、添丁镜像、丧偶 8／离异 1、远场成家 23／生育 73／故去 4、8 年 15ms）。回归：v15romance 19/19、v15tree 9/9、v17audit 13/13、v17events 8/8、v16rel 15/15、v16life 8/8、v17memory 12/12、v17life 11/11、npclife ALL OK、migrate 6/6、clickgate 8/8、uichain 5/5、v9reading 8/8、v9dossier 6/6；LR_FAST 21/22（仍是既有 0.74 顶层可达缺口，未新增失败）。语法 56 块 0 错。

## 前几批

- 0.87.0「说亲」V15 M2 玩家婚恋阶段机 + 配偶筛查（九阶、九维筛查、三位推荐、托人引见→登记，`probe-v15romance` 19/19）。
- 0.86.0「一家一户」V15 M1 家族关系数据层（`world/famtree.js`，`probe-v15tree` 9/9）。
- 0.85.0「二十年对账」V16-6 / V17 十二 十三 审计（`probe-v17audit` 13/13）；0.84.0 各有各的路；0.83.0 关系留痕与时间线；0.82.0 MEM v2；0.81.0 履历有据；0.80.0 接触统一；0.79/0.78 V14 P2c/P2d 人口队列与家口出仕；0.74.0 企业兴衰与清算。
- 详细批次数字见 `_dev/接管进度.md`。

## 下一步

1. V15 M4 家族联姻与族谱 UI（姻亲边、联姻接受度、家族页 SVG、婚姻事件记录）→ M5 17 类事件库 → M6 `probe-v15marriage` + `probe-v14world` 100 年。
2. 其余缺口见 `_dev/未实现清单.md`（四档难度、0.74 长跑 21/22、会议文书全场合个性化、美术第三批）。

## 验收与提交约定

- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 `http://127.0.0.1:8780/index.html`（后台 `python -m http.server`，约两小时被停，需重启）。
- 本地提交只在用户确认后推送；并行会话的脏文件不纳入本批提交。
