# 《红线之上》项目状态

- 基线：rebuild-v2，0.79.0。可运行产物为 index.html（58 个脚本块）。
- 结构：G 为运行及存档主状态。G.juris.prov.list 持省账本和企业，G.macro 持宏观与招商，G.world 持人物和风闻，G.annals 持编年。年度入口 yearEnd 联结 HX.intl、HX.economy、HX.macro 与 HX.dyn。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）。详细实现与缺口查 _dev/V13_逐条对账.md 对应条目。
- 当前批次：0.79.0「孩子考进来」（V14 P2d 全量收口）——家口出仕链：`npcFamTickYear`（独立命名，不与玩家 famTickYear 重名）在 cohortTick 后跑，子女 22–32 岁按天资（pot≥44）与家底概率入 `W.famCadres`，年收 3、封顶 160、候缺 10 年；入池不建 NPC、不占 world.seq、不进 W.cadres。`fillWorldVacancies` 先用家口名册补乡镇科室（年 2 人），`famTookT` 让普通候补跳过同岗；`famHire` 落成真人并挂 `famMeta{nid,from,fam,pot,res,home}`，风闻写父母来路。A11–A15 全部实现（A1–A10 见 0.78.0）。验证：probe-famcadre 10/10、probe-p2d 8/8、v9dossier 6/6、v14cohort 9/9、v14career 10/10、migrate 6/6、perf 21 年 saveKB 2765、v14audit 24/24、语法 58 块 0 错；长跑 LR_FAST 21/22，失败仍是既有 0.74 顶层可达缺口，空名册不抽骰、未新增失败。
- 后续顺序：V17 MEM v2 → V16 → V15 M1–M6；0.74.0 长跑 21/22 缺口（农家/乡镇未到 14 级）仍待主线排查。文本台账（指令②）已无未做项，V13 中会议/文书等「全场合个性化」仍按部分登记继续收。
- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 http://127.0.0.1:8780/index.html。
