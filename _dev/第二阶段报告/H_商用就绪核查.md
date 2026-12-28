# 报告 H · 商用就绪核查（2026-12-28，版本 0.93.164）

> 结论先说：**玩法与稳定性层面已达到「可对外发布试玩」；正式商用前还剩 5 项非代码工作**（见 §四），其中真人试玩由用户最后进行。

## 一、合规与版权（代码/资产侧）
| 资产 | 许可 | 商用 | 证据 |
|---|---|---|---|
| 字体 Noto Serif SC（53 个 woff2 切片） | SIL Open Font License 1.1 | 可商用 | `assets/fonts/noto-serif-sc/OFL.txt` 随包 |
| 配乐 43 首（`music/*.mp3`） | 谱面原创 + GeneralUser GS License v2.0 音源 | 可商用（须署名 S. Christian Collins 并保留许可全文） | `music/CREDITS.md`、`music/LICENSE-GeneralUser-GS.txt` |
| 骰子/扑克音效 20 个（`assets/sfx`） | Wyzowl SFX Kit CC0 1.0 | 可商用、无需署名 | `assets/sfx/CREDITS.md` |
| 政务/环境音效（`audio/sfx` 87 + `audio/env` 16） | CC0 1.0 加工 | 可商用 | `audio` 目录说明与 `_dev/sfx_src/provenance.json` |
| 美术（portraits 273 / scenes / flags / 首都矢量+实景） | 项目原创（AI 辅助生成 + 矢量绘制，登记在 `ART_ASSETS.md` / `_dev/视听审计/01_资源盘点与审计报告.md`） | 需按所用生成平台条款自行复核并保留生成记录 | 盘点报告 |
| 代码/文本 | 项目原创 | — | — |

- **零联网、零埋点**：`index.html` 内 `fetch(` / `XMLHttpRequest` / `WebSocket` / `sendBeacon` 出现次数为 **0**；全部数据在本地（localStorage + IndexedDB），不上传任何玩家数据。
- 资源完整性：`index.html` 引用的 `assets/ portraits/ music/ audio/` 路径共 **182 条，缺失 0**。

## 二、技术指标（0.93.164 实测）
| 项 | 实测 | 探针 |
|---|---|---|
| 冷加载 DOMContentLoaded | **829 ms**（本地 8780，三次中位） | `probe-perf-load` 4/4 |
| 首屏内容绘制 FCP | **860 ms** | 同上 |
| 主屏渲染 | 中位 **4 ms**（p95 5.4 ms） | `probe-perf` |
| 地图渲染 / 下钻 | 3.4 ms / 4.3 ms | 同上 |
| 存档（第 19 年，2,019 KB） | 中位 0 ms（缓存命中），p95 920 ms | 同上 |
| 300 年观世长局 | 10/10，存档 531 万字可读回 | `probe-p2-world300` |
| 10/30/50/100 年玩家模式 | 7/7，100 年单局 19.8–21.4 秒 | `probe-v10-longsim` |
| 核心探针批量回归 | 27 个全过（`probe-clickgate` 长跑另行安排） | 报告 G |

## 三、内容体量
- 事件 185 个 + 故事包 106 个 / 约 43,516 字（`probe-v9qa` 13/13）；
- 配乐 43 首在役（场景/国家/人物/结局/特殊事件），音效 20 + 87 + 16；
- 肖像 273 张、场景/国旗/首都图等 270 张；
- 单文件 `index.html` 157,039 行（含全部逻辑与样式），版本 0.93.164 / 玩家可见 1.0。

## 四、正式商用前还差的（非代码）
1. **真人试玩**：新手前 30 分钟引导、难度曲线、中后期重复感——用户安排最后进行。
2. **第 41 章 20 项验收原文对表**：原文未入库，`00_验收总表.md` 为按总纲归纳，需与原文逐条核对。
3. **`probe-clickgate` 全屏逐按钮审计**：单次 >25 分钟，正在后台重跑，需跑完看有无「点了没反馈」的控件。
4. **发布链路**：`rebuild-v2` 尚未推送（GitHub 认证未配置）；没有正式分发包/版本归档/更新说明的对外发布流程。
5. **AI 美术合规自查**：按所用生成平台条款确认商用范围，并保留生成记录/提示词档案；多浏览器与真机（Safari/iOS、低端安卓）矩阵尚未实测，目前仅无头 Chrome 桌面 + 390 宽窄屏探针。

## 五、AI 美术合规自查（2026-12-28 补）
- 场景库 `HX_SCENE_LIB`：177 条 `source:"aigen"` + 1 条 `source:"svg"`，全部 `license:"project"`；肖像 273 张、音乐封面 28 张、结局图等由项目内 ImageGen 生成并登记（`_dev/ART_ASSETS.md`、`_dev/视听审计/01_资源盘点与审计报告.md`）。
- 无第三方版权照片/插画入库；外部素材仅：Noto Serif SC（OFL 1.1，许可文件随包）、GeneralUser GS 音源渲染的原创配乐（许可全文随包、须署名）、CC0 音效与环境音。
- **待办（非代码）**：按所用生成平台当前服务条款确认商业发布范围，并把生成记录/提示词清单与条款存档（建议随发布包附 `THIRD_PARTY_NOTICES.md`，列出上述三项许可与署名）。

## 六、多引擎/多端矩阵（2026-12-28 补）
| 引擎/视口 | 探针 | 结果 |
|---|---|---|
| Chrome（无头）桌面 1280×860 | 批量 27 探针（报告 G） | 全过 |
| Edge（Chromium，`CHROME=msedge.exe`）桌面 | `probe-v8start` 15/15、`probe-uiflow` ALL OK | 通过 |
| Chrome 390 宽窄屏 | `probe-uiflow`/`probe-uiframework`/`probe-uipeople` 内含 390 检查 | ALL OK |
| 真机 iOS Safari / 低端安卓 | — | **未测**（本机无真机/无 Safari；建议上线前补） |
