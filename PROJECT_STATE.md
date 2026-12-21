# 《红线之上》项目状态

- 基线：rebuild-v2，0.78.0。可运行产物为 index.html（58 个脚本块）。
- 结构：G 为运行及存档主状态。G.juris.prov.list 持省账本和企业，G.macro 持宏观与招商，G.world 持人物和风闻，G.annals 持编年。年度入口 yearEnd 联结 HX.intl、HX.economy、HX.macro 与 HX.dyn。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）。详细实现与缺口查 _dev/V13_逐条对账.md 对应条目。
- 当前批次：0.78.0「家口落地」（V14 P2d 数据层切片）——子女记录升 v2：`nid/bornY/fam/pot`，年龄由出生年派生；家底独立骰子 `id+"|kinres|"+seed`，原 `r` 流未动；老档 `{v:1}` 经 `migrate`/`kinOf` 惰性升级且保名保岁；`npcDie` 对 level≥2/身边人/任满四届者调 `kinDeath` 落子女「父母过世」、讣告与纪事；`cohortCareerPick` 读 `res`（仅 res>0 生效）、`cohortEdu` 收可选第三参。验证：probe-p2d 8/8、v9dossier 6/6、v14cohort 9/9、v14career 10/10、migrate 6/6、perf 21 年 saveKB 2765、v14audit 24/24、语法 58 块 0 错；长跑 LR_FAST 21/22，失败仍是既有 0.74 顶层可达缺口。P2d 未做 A11–A13（子女出仕落 W.famCadres），A12 完整代码不在仓库，需重设计。
- 后续顺序：P2d A11–A13、V17 MEM v2、V16、V15 M1–M6；0.74.0 长跑 21/22 缺口（农家/乡镇未到 14 级）仍待主线排查。文本台账（指令②）已无未做项，V13 中会议/文书等「全场合个性化」仍按部分登记继续收。
- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 http://127.0.0.1:8780/index.html。
