# 《红线之上》项目状态

- 基线：rebuild-v2，0.81.0。可运行产物为 index.html（58 个脚本块）。
- 结构：G 为运行及存档主状态。G.juris.prov.list 持省账本和企业，G.macro 持宏观与招商，G.world 持人物和风闻，G.annals 持编年。年度入口 yearEnd 联结 HX.intl、HX.economy、HX.macro 与 HX.dyn。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）。详细实现与缺口查 _dev/V13_逐条对账.md 对应条目。
- 当前批次：0.81.0「履历有据」（V16-3 履历与传记）——履历细节不落存档，台上仍是四元组 `[年,码,文,1]`（真实任职只加 `row[4]=1`），细节由 `HX.npcLife.detailOf` 现算（单位·月份·层级·职责·考核·去留·来源 fact/derived）；`y1` 取下一段实职前一年、点事件不延任期；`validate` 八码、`lightFix` 拉回当下；传记卡每段多一行 `.v9-life-meta`；21 年 saveKB 2776。同批一致性修复：`eraSheetFor` 年头改为硬闸门（按 `eraMatExpect` 滤掉超前成熟度的格子，2000–2004 只出早格子）；新增 `eraLineRepair()` 在迁移时撤掉老档里越界的届并由 `eraFillToNow` 重定（记 `G.eraLineRebuilt`）；`eraSupportFaction()` 让「主要支持的一派」对准本届 praise；时代层自检 `debugCheckEraLayer` 全绿。验证：probe-v16life 8/8、probe-v16rel 15/15、probe-uichain 5/5（修了探针只补学历不补城乡/家底导致的农家/教师/经商卡死）、probe-v8start 15/15、npclife ALL OK、v9dossier 6/6、v14audit 24/24、clickgate 8/8、identities 全过、uiflow/uiframework/uipeople/uipolitics/uiwalk/v8policy/askdoc/noticedoc/summarydoc/reportdoc/v9text 全 OK、语法 58 块 0 错；长跑 LR_FAST 21/22，失败仍是既有 0.74 顶层可达缺口，未新增失败。
- 后续顺序：V16-4/V17 MEM v2 → V16-5/V17 关系演变与人生档案 → V16-6/V17 审计 → V15 M1–M6；0.74.0 长跑 21/22 缺口（农家/乡镇未到 14 级）仍待主线排查。文本台账（指令②）已无未做项，V13 中会议/文书等「全场合个性化」仍按部分登记继续收。
- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 http://127.0.0.1:8780/index.html。
