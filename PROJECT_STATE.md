# 《红线之上》项目状态

- 基线：rebuild-v2，0.82.0。可运行产物为 index.html（58 个脚本块）。
- 结构：G 为运行及存档主状态。G.juris.prov.list 持省账本和企业，G.macro 持宏观与招商，G.world 持人物和风闻，G.annals 持编年。年度入口 yearEnd 联结 HX.intl、HX.economy、HX.macro 与 HX.dyn。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）。详细实现与缺口查 _dev/V13_逐条对账.md 对应条目。
- 当前批次：0.82.0「记得住」（V16-4 / V17 记忆系统 MEM v2）——记忆条目带 k/w/att/imp/pl/who/y0 七格，remember 统一打戳；上限 16、重者（≥70）不挤压，年结 memFadeTick 日常 −4/年、淡到底撤账只记 memFaded，memRepair 读档补齐老四格；memTop 一处排序供卡片/评语/对话共用；卡片「他记着你的事」含视角与当时单位，隔 ≥24 个月重见先写年数（memReunionNote）；memRecallLine 引账上原话、拒绝编造；assess 按 imp 定好恶。修 interact 已故不扣精力、企业破产记忆补齐字段。0.81.0「履历有据」与本批同基线：台上仍四元组，履历细节由 HX.npcLife.detailOf 现算；eraSheetFor 年头硬闸门 + eraLineRepair + eraSupportFaction 一致性修复（见 0.81.0 记录）。验证：probe-v17memory 12/12（21 年前后 saveKB 2917）、v16life 8/8、v16rel 15/15、v14audit 24/24、v9dossier 6/6、npclife ALL OK、meet 12/12、uichain 5/5、clickgate 8/8、语法 58 块 0 错；长跑 LR_FAST 21/22，失败仍是既有 0.74 顶层可达缺口，未新增失败。
- 后续顺序：V16-5/V17 关系演变、跨年代、自主人生、人生事件、档案馆 UI → V16-6/V17 审计 → V15 M1–M6；0.74.0 长跑 21/22 缺口（农家/乡镇未到 14 级）仍待主线排查。文本台账（指令②）已无未做项，V13 中会议/文书等「全场合个性化」仍按部分登记继续收。
- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 http://127.0.0.1:8780/index.html。
