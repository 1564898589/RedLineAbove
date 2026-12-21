# 《红线之上》项目状态

- 基线：rebuild-v2，0.80.0。可运行产物为 index.html（58 个脚本块）。
- 结构：G 为运行及存档主状态。G.juris.prov.list 持省账本和企业，G.macro 持宏观与招商，G.world 持人物和风闻，G.annals 持编年。年度入口 yearEnd 联结 HX.intl、HX.economy、HX.macro 与 HX.dyn。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）。详细实现与缺口查 _dev/V13_逐条对账.md 对应条目。
- 当前批次：0.80.0「打过照面」（V16-2 接触与关系统一）——`openPerson` 只对 `personMetOk` 记 `metAt`，未照面高层点档不算见过、不出首句；`reachOf` 并入 `reachLineOk`（同分管线/同辖区/known≥8 旧渠道，限差 2 层），新增 `reachTier` 六档与分档 `reachWhy`；`addBond` 增 `pub/evt` 并迁移补默认；`kinOf` 经 `kinBondSync` 把配偶（`sid`）/子女写进 kin/inlaw 边带 `nm`，家眷与关系网同源；`assess` 合并 `story.mem ∪ n.mem`，未结识无往来给「素不相识」；`dossierHtml` 加 `personOpenOk` 闸（七栏仍在，家眷/性情/派系/操守/目标与评价遮蔽，不为陌生人生成家眷）；`npcBondsHtml` 按情报级遮名遮强度。验证：probe-v16rel 15/15、npcvoice ALL OK、v14audit 24/24、v9dossier 6/6、clickgate 8/8、famcadre 10/10、p2d 8/8、npclife ALL OK、v14npc 10/10、v14career 10/10、v14cohort 9/9、v14counter 9/9、endings 32/32、perf 21 年 saveKB 2769、migrate 6/6、identities ALL OK、v9text ALL OK、语法 58 块 0 错；长跑 LR_FAST 21/22，失败仍是既有 0.74 顶层可达缺口，未新增失败。
- 后续顺序：V16-3 履历与传记 → V16-4/V17 MEM v2 → V16-5/V17 关系演变与人生档案 → V16-6/V17 审计 → V15 M1–M6；0.74.0 长跑 21/22 缺口（农家/乡镇未到 14 级）仍待主线排查。文本台账（指令②）已无未做项，V13 中会议/文书等「全场合个性化」仍按部分登记继续收。
- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 http://127.0.0.1:8780/index.html。
