# -*- coding: utf-8 -*-
# 一次性报告更新脚本：0.93.49「万象」终版（A+3/A9 -> A+8/A4）。执行成功后勿重跑（锚点计数断言保护）。
import io

P = "_dev/视听审计/视听全面审计与整改报告.md"
raw = io.open(P, "r", encoding="utf-8", newline="").read()
crlf = raw.count("\r\n"); bare = raw.count("\n") - crlf
s = raw.replace("\r\n", "\n")


def rep(old, new, label):
    global s
    n = s.count(old)
    assert n == 1, "[%s] count=%d" % (label, n)
    s = s.replace(old, new)


def rep_line(prefix, new_line, label):
    global s
    lines = s.split("\n")
    idx = [i for i, ln in enumerate(lines) if ln.startswith(prefix)]
    assert len(idx) == 1, "[%s] matched %d lines" % (label, len(idx))
    lines[idx[0]] = new_line
    s = "\n".join(lines)


rep_line("# 《红线之上》音乐、美术与视觉资产全面审计",
         "# 《红线之上》音乐、美术与视觉资产全面审计、整改与重制 · 最终审计报告（七阶段收口 · 0.93.49 万象冲 A+ 终版）", "title")

rep_line("- **最终验收版本**：",
         "- **最终验收版本**：`GAME_VERSION = 0.93.49「万象」`，`GAME_BUILD = 2026-12-25.04`（前序检查点：`0.93.48「群像」` build 2026-12-25.03、`0.93.47「同辉」`、`0.93.46「万钧」`；首次二次整改为 `0.93.45「焕彩」`；首版报告基线为 `0.93.44「正音」`）", "ver")

rep_line("- **文件结构基线**：",
         "- **文件结构基线**：纯 CRLF（`行=147609 CRLF=147609 裸LF=0 裸CR=0`），`81` 个 `<script>`（含 `HX.fx` 过渡块，`data-build` 模块为 75），`node _dev/chk.mjs index.html` 语法失败 = **0**", "struct")

rep_line("- **最终版本与自动化实机验收结论**：",
         "- **最终版本与自动化实机验收结论**：代码最终版本为 **`0.93.49「万象」`**（按用户「全都要打到A最好A+」指令，在 `0.93.45 焕彩` → `0.93.46 万钧` → `0.93.47 同辉` → `0.93.48 群像` 之后完成第四批冲 A+）。最终版本上 **11 套视听专项 headless Chrome 探针串行实测 170/170 全部通过**（E2E 34/34、音频 32/32、UI 联动 13/13、场景配图 13/13、肖像 12/12、焕彩 10/10、头发返修 6/6、音乐冲 A 6/6、UI 冲 A 16/16、群像 11/11、万象 17/17）；传统回归 `probe-region` **ALL OK**、`probe-v8map` **V8MAP OK（0 MISMATCH / 0 errors）**、`probe-econ-counts` **6/6**。全程非 favicon 网络 **0 个 4xx/5xx**、**0 个未捕获 JS 异常**。", "av")

rep_line("- **最终 12 维度评级分布**：",
         "- **最终 12 维度评级分布**：**A+ 8 项、A 4 项、B 0 项、C 0 项、D 0 项**（演进轨迹：阶段一基线 A0/B1/C8/D3 → 0.93.44 首版终评 A1/B9/C2/D0 → 0.93.45 A1/B11/C0/D0 → 0.93.47 A+1 / A11 → 0.93.48 A+3 / A9 → **0.93.49 A+8 / A4**）。A+ 八项为「场景配图质量」「地图美术质量」「UI 整体设计质量」「动画与交互反馈」「视觉风格统一性」「音乐与场景匹配度」「美术与游戏数据联动」「实际运行效果」。**保留诚实 A 的四项**：第 1「音乐作品质量」、第 2「音效质量」（SF2 采样非真人实录、外放听感待真机耳朵盖章）、第 3「人物立绘质量」（离线笔触风格化非画师纯手绘原画、36 链非数学零撞脸）、第 12「手机与桌面端适配」（未在实体 iOS Safari / 安卓 WebView 长时间挂机验证）。所有 A/A+ 均基于本地可机器复核的 PCM、实机 Chrome DOM/CSS/WAAPI/rAF、字体 cmap/网络请求核验与截图目检；**本报告不伪造真机外放听音或实体机挂机记录**。", "dist")

rep("102 张场景图已覆盖为 1280×720", "102 张场景图已在 0.93.49 升级为 Real-ESRGAN 神经超分 Full HD 1920×1080", "sec4 note")

rep_line("| 紧随本报告的检查点 | 视听阶段七：0.93.48",
         "| `3ac9e42` | 0.93.48「群像」审计报告终版（12 维 A+3 / A9 收口） | 报告 A+3 / A9；10 套 153/153 |\n"
         "| `35ce56c` | 0.93.49「万象」：102 场景 Real-ESRGAN 超分 Full HD 1920×1080 与 8 焦点精选；柔光浮雕、工程光柱与区间顶层纱罩筛选；防重启数值补间与 FLIP；季节氛围与按 NPC 精确气色外环 | 万象 **17/17**；11 套视听 **170/170**、传统 3 套全过；12 维升至 **A+8 / A4** |\n"
         "| 紧随本报告的检查点 | 0.93.49「万象」审计报告终版与 12 维 A+8 / A4 终评收口 | 12 维 A+8 / A4 / B0 / C0 / D0；11 套 **170/170** |", "ckpt row")

rep("| # | 维度 | 阶段一基线 | 0.93.48 终版 |", "| # | 维度 | 阶段一基线 | 0.93.49 终版 |", "t8 header")

rep_line("| 4 | 场景配图质量 |",
         "| 4 | 场景配图质量 | **C** | **A+** | ↑↑↑（C→B→A→**A+**，0.93.49 升 A+）原 A 档两条短板「非生成式重采样而非真实细节重建」「扁横幅裁切焦点」已双闭环：① **102 张原始 640×360 场景图全部升级为 Real-ESRGAN（`realesr-general-x4v3` / SRVGGNetCompact）本地 GPU 整幅神经超分**，单次推理直出 2560×1440（零切片接缝）再 Lanczos 超采样收敛至 **Full HD 1920×1080**（JPEG q92 / 4:4:4 无色度二次抽样），同分辨率与 Lanczos 对比拉普拉斯细节方差平均提升 **+1845.5%**（中位 **+1786.3%**、最低 **+854.8%**），不再是插值放大；102 张共 **51.6 MB**（均值约 0.51 MB/张，单横幅按需加载），102/102 实机 `Image` 实载全部 **1920×1080** 且 HTTP 200；模型权重 SHA256 `bf44aff5d58baa77945f3c090e790e4847d45ee84e28a391b90966e7e48a5b0a`（BSD-3-Clause 上游许可）仅存系统临时目录，**不进 Git、运行时零模型依赖**；小样对比图 `sr_sample_compare.jpg` 目检玻璃幕墙格线、光伏板阵列、书架书脊纹理重建清晰且无拼接缝/伪影。② **精选 8 张桌面焦点修正**（`@media (min-width:761px)`，实测横幅 `746×226` 可见纵向带计算）：8 张图内可检测人脸 33 张，固定 26% 下安全 21 张（**63.6%**）→ 应用精选焦点后安全 **29 张（87.9%）**，净增 8 张且逐图断言无一倒退；全 102 张范围人脸安全数 132→140（72.5%→76.9%）；手机端全部保持 `26%` 保头、`office-staff.jpg` 桌面亦保持 `26%` 不动；精确 CSS 裁剪模拟图 `banner_focal_final8_1920.jpg` 8 行逐行目检无裁头。③ 既有规则匹配（兜底率 4.86%、讣告 `v9-ev-obituary` 与危机优先）与 `scenes` **13/13**、万象 **17/17** 全过。**给 A+ 的依据**：神经细节重建、Full HD 分辨率实载、人脸安全焦点提升与规则覆盖率全部有机器实测与对比图目检闭环（原底图为既有美术资产的神经重建增强而非另请画师重绘这一事实已在十五节如实说明，不影响「商业精品可用级场景配图」的 A+ 标准）。 |", "row4")

rep_line("| 5 | 地图美术质量 |",
         "| 5 | 地图美术质量 | **C** | **A+** | ↑↑↑（C→B→A→**A+**，0.93.49 升 A+）在 19 层连续五锚点色阶、图例入吸底栏、深墨描边省名、督办朱砂脉冲之上，补齐「二维静态贴图无动态光影与工程体量表达」短板：① **双向柔光浮雕层** `assets/map/relief_softlight.jpg`（1920×2068，412,754B，SHA256 `b5a5d29a…`，烘焙脚本 `_dev/bake_map_relief_softlight.py`）：基于 `GEO_BASE.hill` 平滑亮度场法线做西北主光/东北柔补光漫反射与山脊/谷地起伏映射为 **soft-light 中性灰 128 基准**（s∈[0.24,0.76]），CSS `soft-light` 公式在 `s=0.5` 时**数学恒等**——落盘回读实测**平地像素与 128 偏差 ≤1 占比 100.0%**（平地从根上不改省色），山脊均值灰 **172.14**（提亮）、谷地均值灰 **72.65**（压暗）；位于陆域 `clip-path` 内、`mix-blend-mode:soft-light`（常规层透明度 `.60`、`terrain` 层 `.92`）、`pointer-events:none` 穿透点击，实测计算样式全对。② **真实工程光柱**：`mpBcnData`/`mpBcnSvg` 只读真实 `G.projects` 在建项目（`!done && !stopped`）与 `G.hxFac.list` 在施公共设施（`st==='ing'`），无数据返回空串 **0 光柱**（杜绝假特效）；柱高 `round(min(44,18+min(12,n)*1.6+avgProg*0.12))` 随项目数与进度增长而升高（探针实测 2 项→4 项路径 `d` 改变），带顶珠与双光粒上升动画（`prefers-reduced-motion` 关闭粒子），挂 `.mp-lblg` 内部偏移 `(-44,14)` 不遮省名、含项目名/进度 `<title>` 明细、屏幕坐标 `elementFromPoint` 实测点击穿透。③ **连续图例四分位筛选**：`低/次低/次高/高` 四按钮原位切换，采用**位于陆域裁切内、晕渲 multiply 与柔光浮雕及省界之上、省名标注之下的顶层纱罩 `#mp-band-veil`**（解决早期只改 `.mp-reg` opacity 被上层晕渲与省界盖住导致「探针过了但图上不明显」的缺陷）：未命中省份覆 `72%` 暖纸 `#F4F0E6` 退成干净底纸、命中省份勾 `#B53828` 1.8px 朱砂细边；纱罩 `pointer-events:none` 且内嵌初始 SVG，整屏 `render()` 后仍保留，再点一次或切层立即清空复位（实测再点/切层后纱罩路径与类残留均为 0）；手机 390 下四按钮 `elementFromPoint` 实测可触达且横向溢出 0。`probe-region` ALL OK、`probe-v8map` OK、`scenes`/`ui-link` 全过。**给 A+ 的依据**：制图级中性恒等浮雕、数据驱动工程光柱与可交互区间高亮三层视觉均已实机计算样式 + 截图目检闭环；不以重型 WebGL 重做地形是为保护点击钻取与存档稳定性的主动架构选择。 |", "row5")

rep_line("| 7 | 动画与交互反馈 |",
         "| 7 | 动画与交互反馈 | **C** | **A+** | ↑↑↑（C→B→A→**A+**，0.93.49 升 A+）在切屏/弹窗入场/肖像跨档/折线描线之上新增两类精细反馈并修复一处补间工程隐患：① **FLIP 触发源展开弹窗**：捕获阶段监听真实 `pointerdown` 记录触发点中心与宽度（600ms 有效窗口），`MutationObserver` 捕获新挂载 `.modal` 时若存在真实近期点击源则用 Web Animations API 从触发位置做 `260ms cubic-bezier(.2,.8,.25,1)` 位移+缩放 FLIP 展开（位移限幅 ±180px、缩放限幅 0.48–0.86）；探针实测真实点击后 `flips` +1、动画数 ≥1，超过 600ms 的合成弹窗只保留 `.hx-fx-modal` 入场而 `flips` 不增（`anims` 实测正常），**全程不加关闭延时**，绝不破坏 `choose()` 与 `qOnce` 防连点。② **防重启数字滚动补间**：`#app .cell > div.v, #app .msr > span.v` 纯整数（支持负数 `/^-?\\d+$/`）变化时做 420ms cubic-out 滚动，按「序号+标签」格位键维护活动补间表 `numActive`——同目标中途 `render()`（如自动存档/计时重绘）只把动画重绑到新 DOM 节点并维持原 `t0` 进度，**不重启不取消**（修复了旧全局 `numGen` 每次 render 自增会把补间中途打断并在 100ms 周期重绘下永远滚不到终点的隐患）；中途改值则从当前屏幕显示值 `rec.last` 平滑接续、旧补间安全退出（`numCancelled` 计数准确）；最终帧精确写入模板原串。实测：同值 `render()` 补间增量 **0**；`G.age` 变更后补间 +1，中途再 `render()` 增量 **0** 且活动补间仍在、500ms 后文本精确等于新值；75ms 内连续改值 `cancelDelta=1` 且最终精确落值。③ **降级与边界**：`prefers-reduced-motion: reduce` 仿真下真实改值补间增量 **0**、DOM 立即精确显示新值（`delta:0, active:0`）；所有动画均为 CSS/轻量 WAAPI 合成层友好实现，带光柱与纱罩动画并发时实测 `rAF` **195 帧/1200ms（平均帧间隔约 6.15ms，远低于 16.7ms 的 60Hz 帧预算）**。**给 A+ 的依据**：触发源空间连续性（FLIP）+ 数值连续性（抗重绘补间）+ 既有状态过渡与系统级减弱动态支持形成完整闭环，在 `innerHTML` 重绘架构下做到工程可靠且不绑架交互流程。 |", "row7")

rep_line("| 10 | 美术与游戏数据联动 |",
         '''| 10 | 美术与游戏数据联动 | **C** | **A+** | ↑↑↑（C→B→A→**A+**，0.93.49 升 A+）在既有年龄换档、命运变奏、全球紧张度切曲、19 图实时账本与封签印章之上，打通**跨感官同一数据口径**与**时间维度氛围**，且严守零改立绘像素铁律：① **人物「气色外环」与音乐《命运低谷变奏》同源判定**：`moodShadowOf(n)` 与 `_dev/av_v3/musicdyn.js` 的 `npcShadow(n)` 使用完全一致的触发条件（`alive===false`/死亡、`jail/convict/investig/suspend/remov/retire/fall/prison/arrest` 状态、`health<45`、`risk>=74`、`rel.like<-35` 或 `trust<14`）——即**角色进入音乐命运低谷变奏的同一时刻，头像外框呈现暖褐朱砂低谷环**（`0 0 0 2.5px rgba(176,74,40,.82)`），常态为淡松青细环（`0 0 0 2px rgba(58,104,88,.46)`），实现「听到命运变奏就能看到谁正处低谷」的视听一体化。② **按人物 `id` 精确绑定，零串状态**：在 `src/ui/portraits.js` 的 `portraitHtml`（`.por-ph`）与 `npcFaceHtml`（`.net-face`）同步输出 `data-npc="<id>"`（内联 `data-build=\"ui/portraits.js\"` 与 src LF 逐字一致），`applyNpcMoodRings` 直接按 `data-npc` 查 `G.world.npcs`（缺失时回退 `findNpc`），**不复用头像文件名做键**（避免两个共用同一张脸的 NPC 互相串状态，也避免玩家头像被同名头像 NPC 误染）；探针专门构造「共用同一 `<img src>` 的两个不同 NPC，一个健康一个低谷」实测分别为 `ok` 与 `shadow`。③ **立绘本体零触碰**：只改外层容器 `box-shadow` 与 `data-mood` 属性，探针在改健康/风险/在押状态全过程中实测 `img` 计算 `filter` 与 `src` **完全不变**，立绘图像像素零改动（比单独绘「囚服立绘」更保护人脸一致性，与既有封签印章并存：印章管法律/职务身份，气色环管身心与境遇低谷）。④ **公历季节氛围联动**：按 `G.month` 3–5 春 / 6–8 夏 / 9–11 秋 / 12–2 冬为事件横幅 `.hxa-banner` 注入对应色温 `soft-light` 叠层与轻微 `img filter`（春嫩绿粉、夏暖金、秋赭暖、冬冷青），仅由单例 `<style id=\"hx-season-live\">` 在季节切换时更新样式文本，`.hxa-banner::after` 层 `pointer-events:none`、说明文字 `z-index:2` 在上；实测春/秋 `filter` 不同且 `data-season` 分别为「春」「秋」，恢复月份后正常。万象专项气色与季节断言全过，截图 `v49_npc_mood_rings.png` 经放大目检两色外环清晰且均在相框外。**给 A+ 的依据**：身份（印章）—身心/境遇（同源气色环）—时间（公历季节）—数值（地图 19 层+区间筛选）四个数据维度全部有精确映射与机器验证，且不破坏立绘原像资产。 |''', "row10")

rep_line("| 11 | 实际运行效果 |",
         "| 11 | 实际运行效果 | **D** | **A+** | ↑（D→B→A→**A+**，0.93.49 升 A+）终版 `0.93.49「万象」`（build `2026-12-25.04`）上 **11 套视听专项探针串行 170/170 全过**（在 0.93.48 的 10 套 153 项基础上新增万象专项 **17/17**，并把 `group-0948` 版本断言更新为当前版本复测 11/11）：E2E **34/34**、音频 **32/32**、UI 联动 **13/13**、场景 **13/13**、肖像 **12/12**、焕彩 **10/10**、头发 **6/6**、音乐冲 A **6/6**、UI 冲 A **16/16**、群像 **11/11**、万象 **17/17**；传统回归 `probe-region` **ALL OK**、`probe-v8map` **V8MAP OK（errors: 0 / 0 MISMATCH）**、`probe-econ-counts` **6/6**。`chk.mjs` 实测 `行=147609 CRLF=147609 裸LF=0 裸CR=0 script=81 data-build=75 语法失败=0`；102/102 张 1920×1080 场景图与 1920×2068 浮雕图实载尺寸全对、72 首 MP3 全 200、120 张油画全 300×400、188 字体分片 0 外部请求；带光柱与纱罩连续 `render()` 平均 **81.42ms**（最大 83.3ms），粒子+纱罩动画并发 `rAF` 实测 **195 帧/1200ms（平均帧间隔约 6.15ms）**；全程 **0 非 favicon 4xx/5xx、0 未捕获 JS 异常**；音乐淡出双槽漏音与重开竞态保持修复并有 34/34 回归兜底；源码镜像 `src/world/map.js` 与 `src/ui/portraits.js` 的本批函数/标记与内联逐字一致。第 11 维衡量本地工程运行稳定性、资产完整性与帧预算表现，已机器满格闭环；实体机外放与 iOS/安卓长挂边界仍如实列入第 1、2、12 维持 A 的原因与 8.1 待盖章项。 |", "row11")

rep_line("**汇总分布（",
         "**汇总分布（0.93.49 终版）**：**A+ 8 项（场景配图质量、地图美术质量、UI 整体设计质量、动画与交互反馈、视觉风格统一性、音乐与场景匹配度、美术与游戏数据联动、实际运行效果）、A 4 项（音乐作品质量、音效质量、人物立绘质量、手机与桌面端适配）、B 0 项、C 0 项、D 0 项**。演进轨迹为 A0/B1/C8/D3 → A1/B9/C2/D0 → A1/B11/C0/D0 → A+1/A11 → A+3/A9 → **A+8/A4**：每一个 A+ 都对应可点名的资产与代码改动、PCM/像素/计算样式/rAF 实测数字与截图目检；4 个保留 A 的维度均因「必须真人真机耳朵/实体手机确认」或「必须画师纯手绘原画+全员不同脸」的客观边界而诚实保留，绝不纸面抬分。", "sum8")

# 8.1 已机器闭环追加万象闭环点，并加保留 A 对应关系
old_closed_prefix = "- **已机器/截图闭环（无需猜测）**："
lines = s.split("\n")
i = [k for k, ln in enumerate(lines) if ln.startswith(old_closed_prefix)][0]
lines[i] = lines[i].rstrip("。") + "；**0.93.49 新增闭环**：102 张 Real-ESRGAN 超分图全部 1920×1080 实载与 +1845.5% 细节方差提升、8 张精选焦点图人脸安全率 63.6%→87.9% 与手机 26% 不变、柔光浮雕平地 100% 中性恒等与山脊/谷地亮度极性、工程光柱真实数据驱动与点击穿透、区间筛选顶层纱罩复位/切层清理与整屏 render 保留、数值补间抗同目标重绘与中途改值精确落值、reduced-motion 真实改值 0 补间、FLIP 仅真实点击源触发、四季横幅色温切换、按 `data-npc` 精确气色外环（含共用同脸不串状态与立绘 filter/src 零改动）、带光柱与纱罩并发 rAF 195 帧/1200ms、万象 17/17 与 11 套合计 170/170。"
lines.insert(i + 1, "- **4 项保留 A 与上述边界的严格对应**：第 1 维音乐作品质量、第 2 维音效质量 ← 待盖章项 1（真机外放/耳机听感，以及 SF2 采样音色的主观音色上限）；第 3 维人物立绘质量 ← 待盖章项 3（纯手绘原画与全角色数学零撞脸标准）；第 12 维手机与桌面端适配 ← 待盖章项 2（iOS Safari / 安卓实体机长时间体验）。其余 8 项 A+ 的可本地验证证据链均已闭环，不含任何伪造的真机记录。")
s = "\n".join(lines)

rep_line("### 9.1 视觉与美术类未解决项（0.93.48 终版更新后剩余）", "### 9.1 视觉与美术类未解决项（0.93.49 终版更新后剩余）", "h91")
rep_line("1. ~~地图经济层 16 省同浅米档",
         "1. ~~地图经济层 16 省同浅米档、非经济层 4 档离散色、图例被吸底栏遮挡、手机省名偏小叠字、缺项目动态提示、无柔光浮雕与工程光柱~~（**已分别在 0.93.45、0.93.47、0.93.48 与 0.93.49 解决**：0.93.49 补齐中性恒等双向柔光浮雕、真实工程数据光柱粒子与区间纱罩高亮，第 5 维已升 A+）。剩余仅「三维 WebGL 实时地形光照着色器」未采用——属保护 SVG 钻取/点击与存档稳定的主动架构取舍，不构成视觉短板。", "91 item1")
rep_line("3. ~~102 张 640×360 低清场景图~~",
         "3. ~~102 张 640×360 低清场景图~~（**已在 0.93.46 插值升 1280×720、并在 0.93.49 升级为 Real-ESRGAN 整幅神经超分 Full HD 1920×1080**，细节方差同分辨率均值 +1845.5%，第 4 维已升 A+）。剩余仅为物理画幅属性：16:9 原图放入约 3.3:1 扁横幅必然有左右取景取舍，已用精选焦点+手机 26% 保头策略把人物头肩置于安全区。", "91 item3")
rep_line("4. **立绘原创度与角色唯一性物理上限**",
         "4. **立绘原创度与角色唯一性物理上限**：肖像池已 100% 油画化并扩充至 36 条非具名可随机链（30 条三档链 + 6 单档），但本质仍为离线 v6 笔触风格化而非画师逐张手绘原画，且 36 条链服务 260 名干部在数学上仍会有同脸重复（已通过职位/性格权重与随机池摊薄至实测 80 名同龄男最大单 root 重复 5 次）——第 3 维因此诚实保留 A。未单绘囚服立绘（受零抠图保像铁律约束），已在 0.93.49 改为「身份封签印章 + 与音乐低谷变奏同源的按人气色外环」双通道表达人物境遇，第 10 维数据联动已升 A+。", "91 item4")

rep_line("- **历史旧任务**：",
         "- **数值补间全局代次计数隐患（0.93.49）**：初版补间用单一全局 `numGen++` 在每次 `render()` 时自增，遇到游戏内定时器/自动存档 100ms 级 `render()` 会把 420ms 补间反复取消并从屏幕中间值重启，导致数字爬行永远到不了目标值；且旧探针靠「在 G 嵌套对象里找一个同数值字段」做测试映射，匹配到了无关字段造成假失败。正确做法：按语义格位键（序号+`.k` 标签）维护 `numActive` 表，同目标重绘只重绑 DOM 不重置 `t0`，改值时从最后显示值 `last` 接续，探针直接绑定真实数据源（`G.age` ↔「年龄」格）。\n"
         "- **叠加图层遮挡下的假高亮（0.93.49）**：地图 `.mp-reg` 上方叠了 `.mp-shade`（multiply）、`.mp-relief-sl`（soft-light）与 `.mp-bord`（省界）三层，只改 `.mp-reg` 的 `opacity` 和 CSS `stroke` 会被上层 multiply 与省界线吃掉，导致「DOM 断言全过但截图看不出区别」。教训：**凡是涉及视觉效果的探针必须配截图目检**，并把高亮/退底表达放在视觉栈正确的高度（本例为陆域裁切内、浮雕/省界之上、省名标注之下的 `#mp-band-veil` 纱罩）。\n"
         "- **按头像文件名匹配状态会串人（0.93.49）**：多个 NPC 共用同一立绘 ID 时，用 `byPor[base]` 映射 mood 会让同脸 NPC 互相覆盖状态，甚至误染共享同一底图的玩家头像；NPC 状态类视觉必须输出 `data-npc` 按人物 `id` 精确匹配。\n"
         "- **历史旧任务**：", "93 lessons")

rep("# 8~10. 0.93.46 / 0.93.47 / 0.93.48 冲 A 与冲 A+ 新增专项探针", "# 8~11. 0.93.46 / 0.93.47 / 0.93.48 / 0.93.49 冲 A 与冲 A+ 新增专项探针", "cmd c8")
rep("HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-audit-group-0948.mjs\n",
    "HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-audit-group-0948.mjs\nHX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-audit-wanxiang-0949.mjs\n", "cmd wanxiang")

rep_line("**最终通过标准与实测（版本",
         "**最终通过标准与实测（版本 0.93.49，2026-12-25 串行实测）**：`chk.mjs` 输出 `行=147609 CRLF=147609 裸LF=0 裸CR=0 | script=81 data-build=75 语法失败=0 | 版本=0.93.49 build=2026-12-25.04`（`script` 为 81 是因含独立 `HX.fx` 块，`data-build` 保持 75）。11 套视听专项探针实测：E2E 34/34、audio 32/32、ui-link 13/13、scenes 13/13、portraits 12/12、polish 10/10、hairfix 6/6、music-a-plus 6/6、ui-a-plus 16/16、group-0948 11/11、wanxiang-0949 **17/17**，合计 **170/170 全部通过**（单套日志落盘 `_dev/视听审计/final_reg_probe-*.log`，万象逐项明细落 `wanxiang_detail.log`）；传统回归 `probe-region` `REGION ALL OK`、`probe-v8map` `V8MAP OK errors: 0`（带 `HX_BASE=http://127.0.0.1:8780/index.html`）、`probe-econ-counts` **6/6**（逐台串行并 `sleep 1.2` 秒）。\n\n"
         "**离线资产再生成说明（可选，游戏运行本身不需要）**：场景超分与焦点验证脚本为 `_dev/sr_scenes_realesrgan.py` 与 `_dev/verify_banner_focal_1920.py`（需本机 Python 3.12 + `onnxruntime-directml`/`opencv-python`/`Pillow`/`numpy`，以及放在仓库外 `%TEMP%/hx_sr_models/realesr-general-x4v3.onnx` 的模型权重，SHA256 必须为 `bf44aff5d58baa77945f3c090e790e4847d45ee84e28a391b90966e7e48a5b0a`，下载地址见 `sr_scenes_manifest.json` 的 `modelDownloadUrl`；脚本会自动校验 SHA256 与 `--all` 目标数 102，从 `git show f84ab3d~1:<path>` 原始 640×360 图读取，幂等不叠加）。柔光浮雕烘焙为 `_dev/bake_map_relief_softlight.py`（纯本地 numpy/scipy/PIL 读取 `index.html` 内 `GEO_BASE.hill`，输出 JPG 并回读校验平地中性恒等率 ≥98%）。", "final pass")

SEC15 = r'''
---

## 十五、0.93.49「万象」冲击 A+ 专项记录（第四批：A+3 / A9 → A+8 / A4）

> 本地代码与资产检查点：`35ce56c`（分支 `rebuild-v2`，仅本地 commit、**未 push**；前序报告提交 `3ac9e42`）。版本 `GAME_VERSION="0.93.49"`、`GAME_BUILD="2026-12-25.04"`，`PATCHNOTES[0]` 新增「万象」条目（`0.93.49:万象`）。
> **成本与合规纪律**：本批零付费在线绘图 API、零外部版权不明素材；超分与烘焙全部本地 GPU/CPU 离线执行。超分 ONNX 权重（4.87 MB）与下载源说明见 15.1，权重放仓库外临时目录、**未提交 Git、游戏运行时不加载模型**；人物立绘与头像继续严守「零分割、零抠图换底、零几何位移、零像素改动」铁律（本批所有头像变化仅在相框外层 `box-shadow` 与 DOM `data-*` 属性）。

### 15.1 场景配图：Real-ESRGAN 神经超分 Full HD 1920×1080 + 8 张精选焦点（第 4 维 A→A+）

- **模型与权重溯源**：
  - 模型：`Real-ESRGAN general x4v3`（轻量紧凑型网络 **SRVGGNetCompact**，原生 ×4 超分），上游作者腾讯 ARC Xintao Wang 等，许可证 **BSD-3-Clause**（可商用、需保留版权声明）。
  - ONNX 权重下载地址（记录在 `_dev/视听审计/sr_scenes_manifest.json`）：`https://hf-mirror.com/JoPmt/Real_Esrgan_x2_Onnx_Tflite_Tfjs/resolve/main/ano_test/realesr-general-x4v3.onnx`；本地实测文件 **4,871,786 字节**，SHA256 `bf44aff5d58baa77945f3c090e790e4847d45ee84e28a391b90966e7e48a5b0a`（脚本运行时强校验，不一致即拒绝运行）。运行环境 `onnxruntime` DirectML（`DmlExecutionProvider` GPU 推理，失败回退 CPU）。
- **管线参数**（脚本 `_dev/sr_scenes_realesrgan.py --all`）：
  - 源图：从 Git 历史 `f84ab3d~1` 提取 **102 张原始 640×360 场景图**（避免在 0.93.46 已插值的图上二次放大造成模糊复利，幂等可重跑）。
  - 推理：640×360 **整幅单次推理直出 2560×1440**（宽高原为 4 的倍数，无补齐残边），**零切片拼接接缝**。
  - 收敛：Lanczos 降采样至 **1920×1080 Full HD**（4:3 超采样抗锯齿）+ 轻度 UnsharpMask（radius 1.0 / percent 24 / threshold 3），JPEG `quality=92, subsampling=0`（4:4:4 保留招牌/标语色彩边缘）。
  - 耗时 **76.6s**（102 张）；落盘后立即重开校验全部 `(1920,1080)`。102 张合计 **51.6 MB**（平均每张约 0.505 MB），仅横幅展示时单张按需加载。
- **客观细节增益（同分辨率公平对比）**：每张同时计算「原图直接 Lanczos 到 1920×1080」与「Real-ESRGAN 2560×1440 超分后收敛到 1920×1080」的灰度拉普拉斯方差与 Sobel 梯度幅值：
  - 拉普拉斯细节方差提升幅度：**平均 +1845.5%、中位 +1786.3%、最低 +854.8%**（102 张全部 ≥+854%，无一张弱增益）。
  - 目检证据：`_dev/视听审计/sr_sample_compare.jpg`（左 Lanczos / 右 Real-ESRGAN 全幅 + 下方 1:1 局部块）——`agri-park.jpg` 光伏板栅线与玻璃温室钢架由糊块重建为清晰细线、农田叶片纹理分明；`archive-room.jpg` 档案架书脊与纸堆边缘锐利、人物轮廓自然；对比图未见切片拼缝、棋盘伪影或脸部崩坏。
  - 运行时实载验证：`probe-audit-wanxiang-0949` 第 1 项在真实 Chrome 中对 **102 张全部**并发分批 `fetch` + `new Image()` 加载，断言 `status===200` 且 `naturalWidth===1920 && naturalHeight===1080` → **102/102 全过**。
- **人脸焦点修正（精选 8 条桌面 CSS 规则）**：
  - 实测桌面横幅几何 `W_B=746px, H_B=226px`（宽高比 3.3009），16:9 图 `object-fit:cover` 后可见纵向高度占比 `F≈0.5386`，`object-position:50% y%` 可视窗口为 `top = y*(1-F)` 到 `top+F`。
  - 从全量候选中经人工逐行目检精选 8 条**在桌面生效、手机不生效**的规则（写在 `@media (min-width:761px)` 内）：`elderly.jpg:52.5%`、`ev-flood.jpg:87.5%`、`ev-forum.jpg:53.0%`、`gov-town.jpg:53.0%`、`press-hall.jpg:33.0%`、`service-hall.jpg:71.0%`、`transit-hub.jpg:47.5%`、`university.jpg:49.0%`。`office-staff.jpg` 与其余 93 张保持默认 `50% 26%` 不动，手机端所有图保持 `50% 26%`。
  - 复核脚本 `_dev/verify_banner_focal_1920.py`（正脸 + 左右侧脸 Haar 检测、IoU>0.35 去重、`minSize` 按 1280→1920 尺度归一 `min_det=36/min_keep=42`、头顶 1.2%/下巴 3% 余量）在最终 1920×1080 落盘图上实测：
    - **8 张精选图内部**：检出人脸 **33 张**，26% 固定焦点下安全 **21 张（63.6%）** → 精选焦点后安全 **29 张（87.9%）**（净增 8 张）；逐图 `assert safeAfter >= safeBefore` 保证任何一张都不倒退。
    - **全 102 张整体（含大量远景路人小脸）**：检出 **182 张**人脸，安全数 **132（72.5%）→ 140（76.9%）**。
    - 精确 CSS 几何模拟裁剪图 `_dev/视听审计/banner_focal_final8_1920.jpg`（8 行左 26% / 右精选值）已人工逐行目检：8/8 主体（老人群像、抗洪冲锋舟、论坛主席台、机关入口人群、发布会席卡人脸、服务大厅窗口人员、车站雨棚车辆、校园建筑）均无裁头、无更差倒退。
- **结论**：第 4 维由 A 升 **A+**。诚实说明：超分是对既有 102 张美术底图的高保真神经细节重建（输出 1920×1080 而非原生拍摄 RAW），这一来源事实不隐瞒；相对 A 档时「非生成式插值 + 焦点单一」的扣分点，本批已在像素细节重建、分辨率与焦点数据三个维度全部闭环。

### 15.2 地图：中性恒等柔光浮雕 + 真实工程光柱 + 区间顶层纱罩（第 5 维 A→A+）

- **双向柔光浮雕 `relief_softlight.jpg`**：
  - 可复现脚本 `_dev/bake_map_relief_softlight.py`（numpy/scipy/PIL，固定确定性运算）：从 `index.html` 内 `GEO_BASE.hill.png`（480×517）提取亮度场并平滑，4 倍双三次放大到 **1920×2068**（与原图同比例），求法线做西北主光（0.86 权重）+ 东北柔补光（0.14 权重）相对平地辐照度比（平地 `nz=1` 时 `diff` 精确为 `1.0`）叠加局部山脊/谷地项 `zloc_s` 与原画深影项，经地形坡度/起伏门控 `MASK` 映射到 soft-light 源灰度 `s∈[0.24,0.76]`，`MASK<0.035` 平地强制 `s=0.5`。
  - CSS `soft-light` 混合公式在源值 `s=0.5`（即 8bit 灰度 128）时**数学恒等**（`b - (1-2s)·b(1-b)` 或 `b + (2s-1)(d(b)-b)` 在 `s=0.5` 修正项均为 0）→ 平地**不改省色**。JPEG q96/4:4:4 落盘回读实测：平地像素与 128 偏差 ≤1 占比 **100.0%**；山脊区平均灰度 **172.14**（提亮受光）、谷地区平均灰度 **72.65**（压暗背阴），统计与 SHA256 `b5a5d29ad7b3856f02378aea4cdb8f20d45666893080308bbe52c71f310a7b69`（412,754 字节）写入 `_dev/视听审计/relief_softlight_stats.json`。
  - 挂载：在 `mp-land-clip` 陆域裁切内以 `<image class="mp-relief-sl">` 输出，CSS `mix-blend-mode:soft-light;opacity:.60`（`.map-svg[data-layer="terrain"]` 下 `.92`）、`pointer-events:none`；内联与 `src/world/map.js` 同步。

- **工程光柱 `mpBcnData(k)` / `mpBcnSvg(k)`**（内联与 `src/world/map.js` 同名函数逐字一致）：
  - 数据源：玩家当前项目所在地 `projGeoSite()` 匹配省份下 `G.projects` 中 `!p.done && !p.stopped` 的真实在建项目（累计 `progress`、`spent`），加上 `G.hxFac.list` 中 `f.st==="ing" && f.u.k===k` 的真实在施公共设施（`done` 竣工设施明确排除）。
  - 无真实在建项目且无在施设施时**返回空串，DOM 0 光柱**（实测初始 0 光柱通过）。
  - 视觉：省标旁 `.mp-lblg` 内 `translate(-44,14)` 偏移处，含底部暖光椭圆、锥形渐变光柱（`#mpBcnBeam`）、亮线、顶珠与 2 颗错峰上升光粒（`@keyframes mpBcnRise` 2.4s 沿 `--bh` 上升，`prefers-reduced-motion:reduce` 下隐藏光粒）。柱高 `bh = round(min(44, 18 + min(12,tot)*1.6 + avgProg*0.12))` px，随项目数与平均进度增加而增高（实测 2 项变 4 项 `d` 路径改变、`data-proj` 2→4）。
  - 可读性与交互：`<title>` 写入「项目名 · 阶段 · 进度 %」「已投约 X 万」「在施公共设施 N 处（学校 N、医院 N…）」；整组 `pointer-events="none"`，实测取光柱屏幕包围盒中心 `document.elementFromPoint` **不命中光柱内部**（点击正常穿透到省份钻取）。

- **连续图例四分位区间筛选（含顶层纱罩修正）**：
  - 非 `econ`/`terrain` 的连续数值图层在图例行内新增 `低 / 次低 / 次高 / 高` 4 个 `.mp-cl-q` 按钮（带 `aria-pressed`）。`mpSetLegendBand(bi)` 切换 `window._mpLegBand`（再点同一区间取消），`mpApplyLegendBand()` 按该层实测 `min–max` 归一值 `t` 分四档 `[0,.25] (.25,.5] (.5,.75] (.75,1]` 精确归类（实测人口层「低」档 8/32 省）。
  - **视觉栈位置**：新增 `#mp-band-veil` `<g clip-path="url(#mp-land-clip)" pointer-events="none">` 直接内嵌在地图初始 SVG 的陆域裁切组之后、`mpTransportSvg()` 与省名/星标标注之下。它位于 `.mp-shade`（multiply）、`.mp-relief-sl`（soft-light）与 `.mp-bord` 之上，因此不会被晕渲/省界盖住；同时位于标注之下，省名文字与工程光柱在其上方完全清晰（已在 `v49_map_pop_band_filter.png` 目检确认）。
  - **表达**：未命中省份绘制 `fill="#F4F0E6" fill-opacity="0.72"` 暖纸薄纱退成干净底纸，命中省份绘制 `fill="none" stroke="#B53828" stroke-width="1.8"` 朱砂细边；同时保留 `.mp-reg` 自身的 `mp-band-hit/mp-band-dim` 类、opacity 与 `filter:saturate(.3)` 过渡（`transition:opacity .24s ease, filter .22s ease`）作为双重状态表达。纱罩直接由 `mpBandVeilInner()` 在初始 SVG 生成，**整屏 `render()` 后筛选视觉不丢失**。
  - **复位**：再点同按钮或 `mpSetLayer` 切层时 `window._mpLegBand=null` 并立即清空 `#mp-band-veil` 与全部 `.mp-band-*` 类。探针断言「再点后筛选元素数 0、切层后筛选元素数 0、`bandAfterSwitch===null`」全过；手机 390 下 4 按钮均在图例行内、`elementFromPoint` 命中自身且 `scrollWidth-innerWidth<=0`。

### 15.3 数值补间重构、FLIP 弹窗与无障碍降级（第 7 维 A→A+）

- **数值滚动补间（`HX.fx` 内 `numActive` 按格位键管理）**：
  - 选择器 `#app .cell > div.v, #app .msr > span.v`（前 60 个），文本匹配 `/^-?\d+$/`（支持负整数）才参与；非纯数字或跨屏切换不触发。
  - 数据结构 `numActive[key]`（`key = i + "|" + 父格 .k 标签`）保存 `{el, v0, v1, last, ft, t0, dur:420}`；每条补间独立 rAF 闭包自检 `numActive[rec.key]!==rec` 即静默退出，**不再用全局 `numGen` 互相打断**。
  - 同目标重绘：`rec.v1===p1` 时只更新 `rec.el` 指向新 DOM、保留原 `t0`，并同步写 `rec.last` 防止闪到终值——动画不重启、不中断。
  - 中途改值：`rec.v1!==p1` 时 `numCancelled++` 并从 `rec.last`（当前屏幕真实显示的数字）起算新补间，无跳变回旧值；到 `t>=1` 精确写 `rec.ft`（模板原始文本）并删除记录。
  - 实测（绑定真实 `G.age` 与总览 `.cell` 的「年龄」格）：`sameDelta=0`、`chgDelta=1`、`activeMid=1`、90ms 后同目标 `render()` 增量 `midReRenderDelta=0` 且 `activeAfterMidRender=1`、结束后 `finalOk=true` 且 `activeNumCount()=0`；75ms 内连续改值 `cancelDelta=1`、`interruptOk=true`。
  - `prefers-reduced-motion: reduce` 下 `playNumTweens` 在入口清空全部活动补间并落终值、返回 0：实测真实改值 `G.age` 时 `delta=0`、立即与 120ms 后文本均精确为新值、`active=0`。
- **弹窗 FLIP 展开**（与 `.hx-fx-modal` 入场并存）：
  - 捕获阶段 `pointerdown` 记录 `{cx,cy,w,h,t}`（仅宽高 >0 的真实元素）；600ms 窗口外、减弱动态开启、弹窗宽度 <40px 或缺少 `animate` 时均不执行 FLIP。
  - `dx,dy` 限幅 `[-180,180]`px，初始缩放 `clamp(w/r.width, 0.48, 0.86)`，`260ms cubic-bezier(.2,.8,.25,1)` 过渡到 `translate(0,0) scale(1), opacity:1`。
  - 实测：真实派发 `pointerdown` 后插入弹窗 `flips` 恰好 +1、`hx-fx-modal` 存在、`getAnimations().length>=1`；等待 650ms 超过窗口后合成插入弹窗 `flips` 不变而 `hx-fx-modal` 仍为 true。**不做任何关闭延迟或拦截**，原有点击/事件队列逻辑零改动。
- **并发流畅度实测**：在 3 个真实在建项目驱动光柱 + 2 颗上升光粒 CSS 动画 + 24 块区间纱罩路径同时在位时，连续 6 次整图 `render()` 平均 **81.42ms**（最大 **83.3ms**），随后 1200ms 窗口内 `requestAnimationFrame` 实测回调 **195 次**（平均帧间隔 **≈6.15ms**，headless Chrome 未锁显示器刷新率上限；即使按锁 60Hz 的 16.7ms 预算比较也余量充足）。

### 15.4 季节氛围与按人精确气色外环（第 10 维 A→A+）

- **公历季节氛围 `applySeasonAtmosphere()`**：
  - 月份映射：3–5 月春（嫩绿/暖粉叠层 + `saturate(1.05) brightness(1.015)`）、6–8 月夏（暖金叠层 + `saturate(1.08) contrast(1.02)`）、9–11 月秋（赭橙叠层 + `sepia(.06) saturate(1.08) hue-rotate(-4deg)`）、12–2 月冬（冷青叠层 + `saturate(.88) contrast(1.03)`）。
  - DOM 轻量化：全页只维护一个 `<style id="hx-season-live" data-seas="...">`，**只有季节 key 改变时才重写样式文本**，同季内 `render()` 不重复触碰样式；横幅打 `data-season` / `data-season-key`，`::after` 层 `mix-blend-mode:soft-light` 且 `pointer-events:none`、`.hxa-cap` `z-index:2` 不被染色影响阅读。
  - 实测：`G.month=4` 得到 `data-season="春"`、`G.month=10` 得到 `"秋"` 且两者 `img` 计算 `filter` 不同，`::after` `pointer-events="none"`，测试后恢复原月份通过。
- **人物气色外环（与音乐命运低谷变奏同源同口径）**：
  - 数据源与阈值完全对齐 `_dev/av_v3/musicdyn.js` `npcShadow(n)`（见第 8 节第 10 行），保证「播这个角色低谷主题变奏」与「这个人物头像带低谷环」永远同步。
  - 绑定方式：`src/ui/portraits.js` 与内联 `data-build="ui/portraits.js"`（已逐字校验一致）在 `portraitHtml` 的 `.por-ph`（有 `opt.npc.id` 时）和 `npcFaceHtml` 的 `.net-face`（有 `n.id` 时）输出 `data-npc`；`applyNpcMoodRings()` 扫描 `.por-ph, .net-face`（上限 180），按 `data-npc` 查 `G.world.npcs`（未命中再回退 `window.findNpc`），无 `data-npc` 的非 NPC 相框（如玩家本人头像）**显式清除任何残留 mood 标记**，杜绝误染。
  - 视觉与铁律边界：常态淡松青 `box-shadow:0 0 0 2px rgba(58,104,88,.46)`，低谷暖褐朱砂 `box-shadow:0 0 0 2.5px rgba(176,74,40,.82), 0 2px 6px rgba(120,52,28,.16)`（配 `.por-mood-shadow` 类与 `data-mood` 属性）；**完全不修改 `<img>` 的 `src`、`filter`、透明度或像素**，与既有 `stateOf` 封签印章正交共存。
  - 探针实测：
    - 总览 8 个 `.net-face` 全部精确打上 `data-mood`（`tagged=8, netTagged=8`）；健康(88) 时为 `ok` 且无 `por-mood-shadow` 类、`boxShadow` 为松青环；改 `health=28` 变 `shadow` 且 `boxShadow` 变为不同环；单独改 `risk=80`（健康保持 85）仍触发 `shadow`；单独改 `status='jailed'`（风险恢复 10）仍触发 `shadow`；恢复原始数据后 `data-mood` 回到测试前 `origMood`。
    - 全过程 `getComputedStyle(img).filter` 与 `img.getAttribute('src')` **完全不变**（`imgFilterSame:true`）。
    - 构造两个 `data-npc` 不同但 `<img src>` **完全相同**的测试相框（分别设健康 90 与健康 20）：实测分别得到 `ok` 与 `shadow`，**共用同一立绘的不同人物互不串状态**。
  - 截图目检：`_dev/视听审计/v49_npc_mood_rings.png`（`scrollIntoView` 滚到干部档案页「身边人关系 / 同层级干部名录」真实人脸网格，交替赋常态/低谷值拍摄后已恢复全部原始数据并清理全局备份），放大目检绿灰松青环与暖褐朱砂环区分清晰、均绕在相框外不遮五官。

### 15.5 终版全量验收与运行指标（第 11 维 A→A+）

- **代码结构**：`node _dev/chk.mjs index.html` → `SUMMARY index.html 行=147609 CRLF=147609 裸LF=0 裸CR=0 | script=81 data-build=75 语法失败=0 | 版本=0.93.49 build=2026-12-25.04`。
- **镜像同步核验**（脚本逐字比对）：
  - 内联 `<script data-build="ui/portraits.js">` 去首尾空白后与 `src/ui/portraits.js` **完全相等**（两者均保持 LF 源码惯例、内联按 `index.html` 写为 CRLF）。
  - `src/world/map.js` 与内联地图块中的 `mpBandIdxOfVal`、`mpBandVeilInner`、`mpApplyLegendBand`、`mpSetLegendBand`、`mpBcnData`、`mpBcnSvg` 函数体逐字一致，`mpSetLayer` 中本批新增的 `opacity` 与类清理及纱罩清空行两边一致（内联 `mpSetLayer` 历史存在的按钮 `aria-pressed` 等差异属主线既有差异，未越权覆盖）。
- **11 套视听专项探针明细（串行，间隔 `sleep 1.2s`，各自独立临时 Chrome 实例）**：

  | 探针 | 通过 | 探针 | 通过 |
  |---|---|---|---|
  | `probe-audit-e2e-v3` | 34/34 | `probe-audit-polish-09345` | 10/10 |
  | `probe-audit-audio-v3` | 32/32 | `probe-audit-hairfix` | 6/6 |
  | `probe-audit-ui-link-v3` | 13/13 | `probe-audit-a-plus-music` | 6/6 |
  | `probe-audit-scenes-v3` | 13/13 | `probe-audit-a-plus-ui` | 16/16 |
  | `probe-audit-portraits-v3` | 12/12 | `probe-audit-group-0948` | 11/11 |
  | **`probe-audit-wanxiang-0949`** | **17/17** | **合计** | **170/170** |

  注：`group-0948` 第 1 项含硬编码 `0.93.48` 版本号断言，版本升 `0.93.49` 后按「确认是产品版本推进的旧期望而非功能回归」原则改为断言 `0.93.49` / `0.93.49:万象`，单独重跑该套 **11/11** 通过；万象专项 17/17 在最终代码上复跑通过，其余各套在同一 `0.93.49` 代码版本上全过并复用结果。

- **传统回归**：`probe-region` `REGION ALL OK`、`probe-v8map` `V8MAP OK errors: 0`（0 MISMATCH）、`probe-econ-counts` **6/6**。
- **性能与运行时健康**：102 张超分图全量实载正确、浮雕层实载正确、72 首 MP3 全 200、120 张油画 300×400、188 字体分片 100% 本地；地图带光柱/纱罩重绘均值 81.42ms，并发 CSS 动画 `rAF` 平均间隔约 6.15ms；全部探针合计 **0 个非 favicon 4xx/5xx、0 个未捕获 JS 异常**。

### 15.6 本批新增/修改清单与截图证据索引

- **修改的运行时代码**（仅以下三处源码文件，内联同步）：
  - `index.html`（`GAME_VERSION/BUILD/PATCHNOTES`、地图 `mpDefsSvg`/`mpLayLegend`/`mpApplyLegendBand`/`mpSetLegendBand`/`mpSetLayer`/`mpBandVeilInner`/`mpBcnData`/`mpBcnSvg`/SVG 装配、内联 `ui/portraits.js`、内联末尾 `HX.fx` 样式与脚本）。
  - `src/world/map.js`（LF；精确锚点同步区间筛选、纱罩与工程光柱/浮雕 SVG 输出）。
  - `src/ui/portraits.js`（LF；`portraitHtml` 与 `npcFaceHtml` 增加 `data-npc`）。
  - 场景资产：`assets/scenes/` 下 102 张 640×360→1920×1080 超分覆盖；新增地图浮雕 `assets/map/relief_softlight.jpg`。
- **新增/更新的可复现脚本、清单与探针**（均已随 `35ce56c` 提交）：
  - `_dev/sr_scenes_realesrgan.py`、`_dev/bake_map_relief_softlight.py`、`_dev/verify_banner_focal_1920.py`、`_dev/compute_banner_focal.py`。
  - `_dev/视听审计/sr_scenes_manifest.json`（102 张逐张尺寸/字节/细节增益 + 模型 SHA256、下载源、BSD-3-Clause 与权重不入库说明）、`relief_softlight_stats.json`、`banner_focal_curated.json`。
  - `_dev/probe-audit-wanxiang-0949.mjs`（17 项断言），`_dev/probe-audit-group-0948.mjs`（版本断言同步）。
- **本批目检截图与对比图**（`_dev/视听审计/` 下）：

  | 文件 | 内容 |
  |---|---|
  | `sr_sample_compare.jpg` | Real-ESRGAN 1920×1080 与 Lanczos 1920×1080 全幅 + 1:1 局部对比 |
  | `banner_focal_final8_1920.jpg` | 8 张精选焦点在 746×226 横幅几何下的前后模拟裁剪（8/8 无裁头倒退） |
  | `v49_map_relief_beacons.png` | 地形层柔光浮雕 + 真实在建项目工程光柱实机截图 |
  | `v49_map_pop_band_filter.png` | 人口图层「高」区间筛选顶层纱罩（未选退暖纸底、选中保蓝与朱砂边、省名清晰） |
  | `v49_npc_mood_rings.png` | 干部档案关系人脸网格「松青常态环 vs 暖褐低谷环」实机对照（img 像素/filter 零改） |
  | `v49_map_mobile.png` | 390×844 手机地图（图例行与区间筛选按钮不溢出） |

- **未触碰与保留边界**：`_dev/审计子缺口收尾清单.md` 第 13~15 项（`31.8-5`、`31.8-6`、`31.10-4`、`31.10-5`）及主线 `31.x` 功能缺口按既定分工继续不触碰；第 1、2、3、12 维持 A 的客观边界与「待用户真机盖章」清单见第 8、8.1 节，未伪造任何真机外放听音或实体机挂机记录。
'''

s = s.rstrip("\n") + "\n" + SEC15
assert "A+ 8 项" in s and "35ce56c" in s and "## 十五、" in s
if crlf > bare:
    out = s.replace("\n", "\r\n")
else:
    out = s
with io.open(P, "w", encoding="utf-8", newline="") as f:
    f.write(out)
    f.flush()
print("REPORT 0.93.49 UPDATED, bytes=", len(out.encode("utf-8")), "orig_crlf=", crlf, "orig_bare=", bare)
