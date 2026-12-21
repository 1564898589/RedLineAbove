# 《红线之上》项目状态

- 基线：rebuild-v2，0.83.0。可运行产物为 index.html（58 个脚本块）。
- 结构：G 为运行及存档主状态。G.juris.prov.list 持省账本和企业，G.macro 持宏观与招商，G.world 持人物、风闻、关系边与关系留痕（G.world.bondLog），G.annals 持编年。年度入口 yearEnd 联结 HX.intl、HX.economy、HX.macro 与 HX.dyn。
- 已交付基线模块：仕途与治理、地图、国际模拟、政策、会议及交办、个人财务、牌桌、人物语域（含档案卡月出口风）、人物记忆 MEM v2、关系变化留痕与人生时间线。详细实现与缺口查 _dev/V13_逐条对账.md 对应条目。
- 当前批次：0.83.0「来去有痕」（V16-5 / V17 五 六 十一）——关系边留痕：`G.world.bondLog`（上限 120）记 {y,a,b,type,w0,w1,why}（百分比），`addBond`/`weakenBond`/`strengthenBond`/`shiftPcBond`/`fadeBondsYear` 都会写一笔，理由中性不编事由；人物档案新增「关系怎么变的」（最近五笔，谁·哪层·几分→几分·为什么）。新增「人生时间线」（`npcLifeRows`/`npcLifeTimelineHtml`）：任职、与你有关的旧事、与旁人的关系、家事、故去/退休注记按年倒序；年代牌（十年一档，`G.personDecade`，换人复位）筛选；行内人名 `lt-jump` 点开 `openPerson` 直接翻档；同期比较并入头部；不足 3 笔的路人（非 boss/disc/rival、非亲近/反派）不占块。档案卡 `HX_CARDS.dossierHtml` 删旧的「往来记录」与 `trackHtml` 履历，改用 `npcMemHtml`/`npcBondHistHtml`/`npcLifeTimelineHtml` 同一出口。跨年代（V17 六）：NPC 对象与 mem/terms 随存档延续，十年后同一人、履历只增、重账与 y0 不变。0.82.0「记得住」MEM v2 同基线（详见 0.82.0 记录）。验证：probe-v17life 11/11、v17memory 12/12、v16rel 15/15、v16life 8/8、npclife ALL OK、v9dossier 6/6、uichain 5/5、clickgate 8/8、v9reading 8/8（卡口径更新后）；语法 58 块 0 错；LR_FAST 21/22（既有 0.74 顶层可达缺口，未新增失败）。
- 后续顺序：V16-5 余项（V17 七 自主人生深化、八 人生事件库 13 类、档案馆 UI 收尾）→ V16-6/V17 审计 → V15 M1–M6；0.74.0 长跑 21/22 缺口（农家/乡镇未到 14 级）仍待主线排查。文本台账（指令②）已无未做项，V13 中会议/文书等「全场合个性化」仍按部分登记继续收。
- 快速验收只跑变更对应探针；完整回归保留分探针结果和失败日志。旧版与新版结果分别登记。预览 http://127.0.0.1:8780/index.html。
