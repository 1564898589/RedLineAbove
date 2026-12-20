# 《红线之上》UI 页面清单与重构地图

> 2026-12-20 · 视觉体系重构（用户「全局 UI/UX 视觉体系重构」指令）的逐页底账。
> 依据：只读盘点 `index.html` 引擎本体（47000–76000 行）与 `src/` 47 个内联模块；行号随版本推移会漂移，以函数名为准。

## 一、框架与外壳（0.28.0 第一批已完成）

| 区域 | 生成函数 | 说明 |
|---|---|---|
| 顶栏国家条 | `topbarHtml` / `tbFinHtml` / `tbNotiHtml` | 国名·年月·官阶·年龄 + 财政 + 通知 + 节奏 + 近况/保存/存档/回标题 |
| 左侧导航 | `navbarHtml` / `nbBtn` / `navGrp` | 19 项分 5 组；≥1320px 为左栏（可收 56px、悬浮说明、选择持久化）；<1320px 为横滑条 |
| 中央工作区 | `gameHtml` → `.layout > .main.has-nav` | 日程、行动卡、十余张内嵌卡 |
| 右栏 | `.side` | 近况、身份卡、手上的事、案头材料；≤767px 变底部抽屉 |
| 模态基座 | `modalHtml` | 事件卡、提示、人物结果、年终报告、三步剧本、仪式、行动预览 |

## 二、全屏页面（`G.screen` 路由，`.screen` 覆层）

| 屏 | 渲染函数 | 入口 | 重构优先级 |
|---|---|---|---|
| rank（排名/榜单） | `rankHtml` | 导航 | P1（驾驶舱化样板） |
| map | `mapScreenHtml` + `drill` | 导航 | P1 样板屏（真实下钻图已成型，只做框架皮肤） |
| economy | `economyHtml` | 导航 | P1（专业图表） |
| command | `HX.command.screenHtml` | 导航 | P2 |
| news | `HX.news.screenHtml` | 导航 | P2 |
| intl | `HX.intl.screenHtml` | 导航 | P2（军事外交门面） |
| live | `HX.live.screenHtml` | 导航 | P2 |
| timeline | `HX.timeline.screenHtml` | 导航 | P2 |
| music | `HX.music.screenHtml` | 导航 | P3 |
| admin | `HX.admin.screenHtml` | 导航 + 主屏内嵌 panel | P2 |
| dossier | `dossierScreenHtml` | 导航 | P1 样板屏（人物详档） |
| leadership | `leadershipScreenHtml` | 导航 | P2 |
| factions | `HX.factions.screenHtml` | 导航 | P2 |
| policy | `HX.policy.screenHtml` | 导航 | P2（深度评估） |
| handbook | `handbookScreenHtml` | 导航 | P3 |
| annals | `annalsHtml` | 导航 | P3 |
| memoir | `HX.story.screenHtml` | 导航 | P2（沉浸叙事） |
| slots | `slotScreenHtml` | 顶栏 | P3 |
| meetpick / budget / meeting / election | `meetPickHtml` / `budgetHtml` / `meetingHtml` / `electionHtml` | 导航 / 流程 | P1（预算·会议） |
| charter / top | `charterScreenHtml` / `topPowerScreenHtml` | 条件入口 | P2 |
| crisis / crforce / exit | `crisisScreenHtml` / `crForceScreenHtml` / `exitPlanScreenHtml` | 流程 | P2 |
| gazette / hh / forecast / ent / schemepick | 各模块 | 内嵌卡 | P3 |
| 整页 | `startHtml` / `endScreenHtml` / `endingHtml` / `finaleHtml` | hash 路由 | P2（开局与结局门面） |

## 三、CSS 结构与约束

- 单 `<style>`（13–4016 行）分 6 层：基础 → 追加 → 功能 → 档案化 → 朱批 v2 → V8-2 政务工作台（最终生效）。
- **视觉体系 v2 块追加在 `</style>` 之前（4016 之后）**，只覆盖外层框架、tokens 与通用组件；不进入任何模块命名空间（`.itl-/.cmd-/.nws-/.lv-/.tl-/.mus-/.fac-/.fc-/.hh-/.adm-/.era-/.gd-/.mp-/.pd-/.v9-/.dz-/.gz-/.hb-` 等）。
- 15 个模块在运行时向 `<head>` 注入各自的 `<style>`，晚于 head 静态块 → **逐屏改造必须改模块源码里的 CSS 字符串，不能靠 head 层硬顶**。
- 改 `src/` 后一般要 `node _dev/build.mjs`；**当前有并行会话未提交文件**（`src/world/music.js`、`src/world/ext_art.js`、`src/ui/scenes.js`、`src/world/intl_*.js` 等），重建会把 HEAD 里已内联的 `capErr` 等特性回退 → 现阶段只手工改 `index.html` 本体（壳与引擎屏），涉及模块的屏等并行文件落定后再重建。

## 四、重复组件收口清单（后续批次）

- sparkline 3 套：`src/ui/viz.js:79`、`src/world/intl_ui.js:66`、`src/world/command.js:18` → 以 `viz.js` 为准。
- 进度条/仪表 4 套：`.bar`、`.ps-bar`、`.viz-*`、`.viz-dial` → 统一到 `viz.js` 组件。
- 各屏自建 `.tabs/.tab` 之外的表头、KPI 卡 → 统一到 `.card/.kpi` 类。

## 五、批次路线

| 批次 | 范围 | 验收 |
|---|---|---|
| 0.28.0（已做） | tokens v2、顶栏国家条、左栏分组导航（可收/悬浮说明/持久化）、横滑条、卡片/按钮/标题栏收敛 | `probe-uiframework` 13/13；桌面 1600/1280/1024/768 + 390 截图；smoke/uichain/v8admin/v8policy/v8map/seamless 回归 |
| 0.28.1 | 样板屏：案头行动区 + 日程 + 右栏近况（主屏内部布局） | 截图 + uichain + smoke |
| 0.28.2 | 样板屏：财政预算 + 会议 + 排名（流程屏信息层级） | 对应探针 + 截图 |
| 0.29.x | 人物详档 / 干部档案 / 领导 / 派系 / 政策 | probe-v9dossier / v8policy / v14audit |
| 0.30.x | 地图 / 经济 / 运行总览 / 新闻·直播·年表 / 国际世界 / 音乐 | probe-v8map / seamless / buildmap / uichain |
| 0.31.x | 开局 / 结局 / 模态与浮层细节、动效收敛、可访问性 | smoke / endings / uiwalk |

## 六、硬约束（每批核对）

- 不改 `GEO_*` 数据；不删功能、不改 handlers；禁止空壳/占位卡；每批升级 `GAME_VERSION` + `PATCHNOTES` + 进度文档 + 提交；只提交本批文件，绝不提交并行会话文件。
