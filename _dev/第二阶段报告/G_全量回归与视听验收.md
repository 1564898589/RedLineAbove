# 报告 G · 全量回归与视听验收（2026-12-28，版本 0.93.164）

> 目的：在 0.93.163 基础上做一轮核心探针批量回归、首次加载/渲染性能实测与静态资源完整性核对，并把发现的失败逐条定性修复。

## 一、核心探针批量回归（8780 + CDP，0.93.163/0.93.164）

| 探针 | 结果 | 备注 |
|---|---|---|
| probe-v8start | 15/15 ALL OK | 七步开局、六维背景、资格、存档往返 |
| probe-p0-save | 5/5 | 存档读写 |
| probe-migrate | 6/6 | 旧档迁移 |
| probe-newsrc | ALL OK | 新闻来源/信誉 |
| probe-v9dossier | 6/6 | 人物详档 |
| probe-v17life | 11/11 | 人生时间线 |
| probe-uiflow / uiframework / uipeople | ALL OK | 主流程/框架/人物页 |
| probe-v9politics | 7/7 | 政治斗争包 |
| probe-v16life | 8/8 | 人生履历 |
| probe-worldarc | all passed | 世界档案 |
| probe-citypop | 9/9 | 城市人口 |
| probe-p1-popstruct | 8/8 | 人口队列 |
| probe-p3-detmpl | 15/15 | 文本去模板 |
| probe-p3-voices / p3-tale / p3-memhook | 6/6、6/6、5/5 | 各说/回忆录/寒暄钩子 |
| probe-multivoice / mvfollow / mvresp | 15/15、7/7、13/13 | 四份自述与后账 |
| probe-p1-ageecon | 10/10 | 抚养比/老龄化反馈 |
| probe-integration | 10/10 | 联动 |
| probe-v9qa | 13/13 | 185 事件 + 106 故事包 / 43,516 字 |
| probe-intl | 42/42（修后） | 见 §二 |
| probe-v17audit | 13/13（修后） | 见 §二 |
| probe-stock | 16/16（修后） | 见 §二 |
| probe-audit-scenes-v3 | 13/13 | 配图规则回归 |
| probe-perf | 见 §三 | 性能实测 |
| probe-clickgate | 7/8（0.93.171 复跑，32 分 45 秒） | 90 状态 / 3731 控件 / 3650 次点击：未定义 0、语法非法 0、禁用无原因 0、异常 0；25 次点击未检出反馈（全在 r12 档 5 个局部高亮/滚动类控件，见 H 报告 §四.3） |

## 二、回归发现与修复

1. **配图真 bug（0.93.164「国图」）**：`insertCountryRules()` 定义了却没有任何调用点，`COUNTRY_RULES` 恒为空，33 国首都图在新闻/事件配图里从未命中；同时 `forEvent` 里泛化的 `intl-summit`（关键词含「会谈」）会抢走「XX 国首都举行会谈」这类标题。修复：`forEvent` 首次调用时按需补建 `COUNTRY_RULES`；并在标题含「首都/会谈/会晤/会见/国事访问/正式访问/接见」时优先走国别首都规则。复测 `probe-intl` 42/42、`probe-audit-scenes-v3` 13/13。
2. **probe-stock 两处过时前提**：① 派息断言只看 `S.events[0]`，同一 tick 若有新股挂牌（unshift 在后）会把派息公告顶到 events[1] → 改为按 `id=HC02` 扫描含「派息」的事件；② 新股/退市闭环测试复用已有 18 家在市名额，已满额不再上新 → 改为临时开一张空市再验闭环。复测 16/16。
3. **probe-intl 存档校验过时**：0.93.149 起 `intl` 进打包字段（`{$hxPack:1,z}`），探针直接读 `j.intl.log` 会 undefined → 改为先 `inflateSave` 再校验。复测 42/42。
4. **probe-v17audit 两处过时**：① `G.story.mem` 是「npcId → 记忆数组」的映射，探针按数组 `.some` 调用；且条目字段可能是 `t` 而非 `text` → 改为遍历映射并兼容 `t/text`；② 存档体量改用真实 `grabSaveText(G)` 长度（旧口径 `JSON.stringify(G)` 未计打包）。复测 13/13。

## 三、性能实测（`probe-perf`，第 19 年、NPC 521）
- 主屏渲染：15 次，中位 **4 ms**，p95 5.4 ms
- 地图渲染：10 次，中位 **3.4 ms**；下钻 4.3 ms
- 存档：5 次，中位 0 ms（命中打包缓存），p95 **919.8 ms**，存档 2,019 KB
- DOM 节点 211；编年热表 249 条；无控制台错误

## 四、静态资源完整性（离线扫描 `index.html` 引用）
- `index.html` 引用的 `assets/ / portraits/ / music/ / audio/` 路径共 **182 个，缺失 0**。
- `audio/sfx` 88 个文件、`audio/env` 16 个环境音在位；`HX_AUDIO_ENABLED = true`（旧《视听审计》报告里「audio/ 目录不存在」的结论已过时）。
- 33 国首都图（矢量 + 实景）登记齐全，`probe-intl` 校验通过。

## 五、新手引导现状
- 《应知应会》手册、开局七步向导、主屏「?」预览卡均在位；`probe-v8start` 15/15、`probe-uiflow` ALL OK。
- 仍未做：真人前 30 分钟试玩（用户安排最后进行）。

## 六、未完成 / 待办
- `probe-clickgate` 全屏逐按钮审计已跑完（0.93.171，7/8）：25/3650 次点击未检出反馈，集中在高权限档 5 个局部高亮/滚动定位控件（详见 H 报告 §四.3），无点击异常。
- 第 41 章 20 项验收原文未入库，需与原文逐条对表。
- 推送仍卡 GitHub 认证。
