# 《红线之上》实现状态（IMPLEMENTATION_STATUS）

> 编号对应根目录 `REQUIREMENTS.md`。状态只用五种：**未实现 / 部分实现 / 已实现但体验不合格 / 已实现待验证 / 已验证通过**。
> 判定：代码、页面、按钮、文档写过都不等于玩家可用；"已验证通过"须有可复跑探针或本轮实跑截图 + 断言；没跑过的写"已实现待验证"。
> 基线：分支 `rebuild-v2`，0.92.38，2026-12-22。探针结果未在本批复跑的，注明来源批次。

## 一、工程与过程

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-ENG-01 | 已验证通过 | 单文件 `index.html` 77 块；0.92.38 语法 77 块 0 错；未运行 `_dev/build.mjs` | — |
| R-ENG-02 | 部分实现 | 各批探针有真实状态断言；提示卡来源/位置小图/抵押已接（0.92.35/0.92.36）；`EXPERIENCE_AUDIT.md` 仍列主界面层级、人物卡等 | 体验层"只展示不联动"逐条清（P3） |
| R-ENG-03 | 已验证通过 | 本批 commit 仅含本批文件；未触碰并行脏文件 | — |
| R-ENG-04 | 已验证通过 | 开发期每批只跑变更探针 + 一份基础回归；`REGRESSION_REPORT.md` 如实记未跑项 | P5 统一验收 |
| R-ENG-05 | 已验证通过 | 六份文档已建：`REQUIREMENTS.md`、`IMPLEMENTATION_STATUS.md`、`EXPERIENCE_AUDIT.md`、`SYSTEM_LINKAGE.md`、`DEVELOPMENT_ROADMAP.md`、`REGRESSION_REPORT.md` | 每批更新 |
| R-ENG-06 | 部分实现 | 0.92.33 起按九步流程走并记 `REGRESSION_REPORT.md` | 独立审查子代理记录持续补齐 |
| R-ENG-07 | 已验证通过 | 0.92.33 新字段（`prow.yHist`、`mVV.hist`、`G.electBack`）旧档缺省即建/可缺省；`probe-eco-charts` 存档往返；`probe-migrate` 6/6（0.92.31 基线） | — |
| R-ENG-08 | 部分实现 | 提交前查状态；`_dev/_patch92_33.py` 等临时脚本需定期清理 | 清理 `_dev` 临时脚本 |

## 二、世界、地图与区划

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-WORLD-01 | 已验证通过 | `probe-identities`（历史批次）；地图页虚构声明 | — |
| R-WORLD-02 | 已验证通过 | `probe-v8village`、`probe-v8drill`、`probe-map-chain`、`probe-map-town`（历史批次） | — |
| R-WORLD-03 | 部分实现 | 省/市账本与企业齐全；县乡字段较简 | 低层字段细化（P4） |
| R-WORLD-04 | 已验证通过 | `probe-v8map` 9 组、`probe-map-seamless`（历史批次） | — |
| R-WORLD-05 | 已验证通过 | `probe-v8map` 13 层（历史批次） | — |
| R-WORLD-06 | 已验证通过 | `probe-v8transport`、`probe-v8macro` M10、`probe-entmap`（历史批次） | — |
| R-WORLD-07 | 已实现但体验不合格 | `EXPERIENCE_AUDIT.md`：拜访/出行无图无位置（第 7 项）；地图图例 10 项窄屏占半屏 | P1-5 加位置小图、图例收起 |
| R-WORLD-08 | 已验证通过 | `HX.assets` 唯一入口；`probe-art-assets`；0.92.33 经济图表走本地 SVG 未硬编码资产路径 | 新图表样式并入统一规范（P2-4） |

## 三、仕途、权限、治理与政策

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-GOV-01 | 已验证通过 | `probe-v8start` 15 组、`shot-start` 19/19（历史批次） | — |
| R-GOV-02 | 已验证通过 | `probe-v8admin`、`probe-v8policy` OPS（历史批次） | — |
| R-GOV-03 | 部分实现 | 换届交接断言；工作台汇报部分接账本 | 汇报口径全量核对（P3） |
| R-GOV-04 | 已验证通过 | 0.92.1 `promoVoiceWhy`；`probe-longrun` 口径有据（历史） | P5 复核 |
| R-GOV-05 | 已验证通过 | `HX.policy`、`probe-v8policy`、`probe-uipolitics`（历史批次）；0.92.33 宏观/省快照与政策 tick 同跑 | — |
| R-GOV-06 | 已验证通过 | 0.92.34 `probe-eco-tabs` E 两项：四档筛选（全部/靠拢/不明/反对）带人数、理由悬停；`probe-meetvoice` ALL OK（本批实跑） | — |
| R-GOV-07 | 已验证通过 | 选举十步 `elect*`；0.92.33 `probe-eco-charts` E 两项：返回确认条、可取消、确认才放弃 | 独立审查归档 |
| R-GOV-08 | 部分实现 | `SYSTEM_LINKAGE.md` 已接通 16 条、半接通 8 条、断链 6 条 | P3-1 起补财政→项目、政策→项目等 |
| R-GOV-09 | 已验证通过 | 0.92.36 合入 `world/reach.js`：逐级/组织安排递材料、月末批复开口子或退回、口子期约见登门 0.75；`probe-report` 7/7、`probe-visit` 8/8 | — |

## 四、经济、财政、企业与金融

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-ECON-01 | 已验证通过 | `probe-econ-bk`（历史 36 年多局）；0.92.33 `probe-eco-charts`：`HX.macro.yHist`（M.prov[].hist）与 `prow.yHist` 逐年落账 6/6 | — |
| R-ECON-02 | 部分实现 | 0.92.33 经济屏 11 走势+雷达；0.92.34 拆总览/企业/招商三页签（`probe-eco-tabs` 7/7、`probe-eco-charts` 7/7、截图 `eco-tab-over/ent`） | 产业/企业详情走势、房与车资产构成、银行资产负债图未上屏（P2-4） |
| R-ECON-03 | 部分实现 | `SYSTEM_LINKAGE.md`：预算→省财政、政策→财政已接通；财政→项目、政策→项目断链 | P3-1 |
| R-ECON-04 | 已验证通过 | `probe-stock` 15/15（0.92.32） | — |
| R-ECON-05 | 已验证通过 | 0.92.32：综指月线、月度涨跌柱、个股月 K、看盘页大 K+成交量+四档区间+返回；`probe-stock` 15/15、截图 `stock-list.png`/`stock-detail.png`/`stock-detail-mobile.png` | 自选/持仓置顶列为打磨（低） |
| R-ECON-06 | 已验证通过 | 0.92.36 `probe-estate` 17/17：`HX.wealth.collateralCap` 房产估值×0.6−在还按揭；购房按揭按成交价七成另批；预览月供；银行页读实时额度；`probe-bank` 14/14 | — |
| R-ECON-07 | 已验证通过 | `probe-bank` 14/14（0.92.21 基线）；0.92.35 `probe-tipui` A：主界面个人财务入口与 `HX.wealth.netWorth` 同口径（`home-nw.png`） | — |
| R-ECON-08 | 部分实现 | 房价→按揭购房通道、资产并入净资产；`SYSTEM_LINKAGE.md`：抵押定额 300 万、资产不进纪律风险 | P3-2/P3-3 |
| R-ECON-09 | 部分实现 | 国际→出口/外资事件→企业气候（已接通）；股价不读企业景气、外资不进资本（半接通） | P3-1 |
| R-ECON-10 | 已验证通过 | `probe-econ-bk`（历史：破产/清算/岗位/编年一致、同种子复现） | — |

## 五、人物、记忆、关系与对话

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-NPC-01 | 部分实现 | 33 肖像与 `HX.assets` 按 ID 稳定映射；`probe-art-assets` | 部分高频卡仍用纯文字首字头像（P2-2 统一） |
| R-NPC-02 | 已验证通过 | `probe-persona` 9/9、`probe-npcvoice`、`probe-npcbio` 8/8、`probe-bondmask` 4/4（历史批次） | — |
| R-NPC-03 | 未实现 | `_dev/未实现清单.md` #1：MEM v2 无地点与多视角派生，评语未按轴分 | P3 扩 `remember` 地点与 `recordFact` 多视角 |
| R-NPC-04 | 已验证通过 | 0.92.31 `probe-talk` 11/11、`probe-dialog` 13/13、`probe-d20` 10/10、`probe-dice` 13/13 | — |
| R-NPC-05 | 部分实现 | `HX.factions`、`npc.lifeEv`、`probe-uipolitics`；派系/目标驱动事件密度仍可提升 | P3/P4 |
| R-NPC-06 | 已实现但体验不合格 | `EXPERIENCE_AUDIT.md` 第 2 项：人物卡 20+ 段、接触按钮在卡底；与档案屏两套布局 | P1-3 页签化与共用渲染 |
| R-NPC-07 | 部分实现 | `HX.assets` 场景库（办公室/会议/经济/新闻等 banner 已接）；普通谈话/接待/走访无场景切换 | P2-2 按活动切场景 |

## 六、家庭、婚姻与传承

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-FAM-01 | 已验证通过 | `probe-v15tree` 9/9、`probe-v15romance` 19/19、`probe-v15npcmar` 21/21（历史批次） | — |
| R-FAM-02 | 已验证通过 | `probe-v15family` 16/16、`probe-v15marrlib` 15/15、`probe-v15marriage` 15/15（历史批次） | — |
| R-FAM-03 | 已验证通过 | `probe-pcearly` 11/11、`probe-npchild` 11/11、`probe-kidearly` 7/7、`probe-widow` 10/10（历史批次） | 族谱"回到我这户"（低） |

## 七、国际与外交

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-INTL-01 | 已验证通过 | `probe-intlmodel` 10/10、`probe-intl` 39/39、`probe-extart` 17/17（0.92.23） | — |
| R-INTL-02 | 部分实现 | `extClimate`→出口/订单/企业气候已接通；国际会议/外事场景视觉与股市传导未接 | P2-2、P3-1 |
| R-INTL-03 | 已验证通过 | `probe-warhome` 8/8（0.92.28） | — |
| R-INTL-04 | 未实现 | `_dev/未实现清单.md` 口径：外国行政区划与国内派系下钻不在本轮 | 后续单列核对 |

## 八、叙事、文本与文书

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-TXT-01 | 已验证通过 | V9 各批探针（历史：`probe-v9ui`、人物详档、政治斗争、文案审计） | — |
| R-TXT-02 | 已验证通过 | 0.92.9–17 系列（`probe-pcearly`、`probe-npchild` 等）；`audit-v9copy` | — |
| R-TXT-03 | 已验证通过 | 0.92.0/0.92.2/0.92.4/0.92.31 探针全绿（历史） | — |
| R-TXT-04 | 已验证通过 | `PATCHNOTES` 公告体时间线；0.92.33–0.92.35 逐批追加 | — |

## 九、界面、交互与视觉系统

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-UI-01 | 部分实现 | 全局样式与暖纸色系已有；`EXPERIENCE_AUDIT.md`：字号/卡片/两套进度语言不统一 | P1-2、P2-1 设计 token 收敛 |
| R-UI-02 | 部分实现 | 0.92.34–0.92.37 会议/提示/位置小图/主界面收口；0.92.38 人物档案五层页签（身份·评价/履历/记忆/关系/接触）、V9 追写按层落位、关系网可点翻档与条数摘要、时间线年代牌带条数（`probe-uipeople` 26/26、`probe-v9dossier` 6/6、`probe-v16rel` 15/15、`probe-v17life` 11/11） | 干部档案整屏与弹窗仍两套布局；顶栏/通知/侧栏信息层级续收 |
| R-UI-03 | 已验证通过 | `_dev/_scanback` 39 屏扫描仅剩选举（0.92.33 已补返回确认条）与按职级未渲染屏；`probe-eco-charts` E 两项 | 战火家户返回按钮样式统一（低） |
| R-UI-04 | 已验证通过 | `qOnce`、`probe-uiguard` 9/9（历史）；0.92.35 提示回执加来源行与状态色条、显式来源优先、旧提示不造来源（`probe-tipui` 5/5，`tip-src.png`）；0.92.37 点击来源移出 `G` 到 `window._hxLastTap`，点击不再改存档；拜访对标选中态（`probe-visit` 8/8） | — |
| R-UI-05 | 部分实现 | 事件卡配图（`eventBanner`/`storyBanner`/`newsImg`）；提示/结果卡纯文字 | P2-4 复用类目图 |
| R-UI-06 | 部分实现 | 0.92.32 证券 K 线（`probe-stock` 15/15）；0.92.33 经济 11 张走势卡 + 七维雷达（`probe-eco-charts` 7/7、截图）；运行总览/派系/听证已有图 | 企业详情走势、房车资产构成、干部档案雷达、选举得票门槛线、HH 家庭结构图（P2-4） |
| R-UI-07 | 已验证通过 | `probe-repaint` 4/4（0.92.20）；新图表为静态 SVG 无动画 | — |

## 十、2026-12-22 全面整改指令

| 编号 | 状态 | 证据 | 缺口 / 下一步 |
|---|---|---|---|
| R-FIX-01 | 已验证通过 | 本阶段 0.92.32/0.92.33 连续实做并提交 | 持续到 P5 |
| R-FIX-02 | 已验证通过 | 六份根文档已建 | 随批更新 |
| R-FIX-03 | 部分实现 | 证券/经济图表已补；人物肖像库已有；场景与新闻分级视觉未全接 | P2-1～P2-4 |
| R-FIX-04 | 部分实现 | 选举返回、经济页面、会议筛选、提示来源、位置小图已改；主界面/人物卡未改 | P1-2 起继续 |
| R-FIX-05 | 部分实现 | 谈话 v2、D20 已交付；NPC 独立目标与资产后果仍浅 | P3/P4 |
| R-FIX-06 | 部分实现 | `SYSTEM_LINKAGE.md`：0.92.36 房价→抵押接通后 17 已通 / 8 半通 / 5 断链 | P3-1～P3-4 |
| R-FIX-07 | 部分实现 | 本阶段用只读子代理完成体验审计/联动/路线图/回归；开发由主线统一改 `index.html` | 后续大改按模块拆代理 |
| R-FIX-08 | 部分实现 | 0.92.33：`probe-eco-charts` 7/7（桌面+390 截图、联动落账、存档往返、交互确认）；长跑/压力按开发期策略留 P5 | 每批补齐 |
| R-FIX-09 | 已验证通过 | `DEVELOPMENT_ROADMAP.md` 24 批；已完成 P0-1、P1-1 多项、P1-2 主界面收口与 P1-3 档案分层（0.92.38：`probe-uipeople` 26/26、v9dossier/v16rel/v17life 全过、clickgate 8/8） | 继续 P1-4 谈话/事件/文书界面一致性 |
| R-FIX-10 | 已验证通过 | 每批本地 commit 不推送；未删旧档；临时脚本未入提交 | 定期清理 |

## 汇总（0.92.36 时点）

| 状态 | 条数 |
|---|---:|
| 已验证通过 | 36 |
| 已实现待验证 | 0 |
| 部分实现 | 17 |
| 已实现但体验不合格 | 3 |
| 未实现 | 2 |
| **合计** | **58** |

> 计数只统计本表 R-* 行；"部分实现"包含已交付主链但缺子项/缺视觉的情形，明细见各行缺口列。
