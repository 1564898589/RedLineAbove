# 《红线之上》验收台账（ACCEPTANCE）

> 依据：V10.0 总控令第四章（五层验收）、第五章（功能验收证据）、第七章（九阶段）、第八章（反向审查十问）、第九章（18 类联动）、第十四章（最终交付清单）。
> 状态词只用：`未开始` `开发中` `待测试` `部分完成` `验收通过` `受阻` `已批准调整`。
> 版本基线：0.18.51「看图识地」　更新：2026-12-18

## 一、九阶段依赖顺序（V10 第七章）

| 阶段 | 主题 | 状态 | 已完成内容与证据 | 缺口（指向 REQUIREMENTS） |
|---|---|---|---|---|
| ① | 审查 / 需求清单 / 数据架构 / 存档 / 测试基础 | 验收通过 | 需求 165 条（REQUIREMENTS.md）；数据结构文档；存档 default-fill；46 套 CDP 套件＋cdp 驱动 | 阶段① 的「18 类联动矩阵」未建（REQ-V10-10）→ 随 ⑤ 起补 |
| ② | 统一世界状态 / 时间 / 行政区划 / 地图 | 部分完成 | 分省账本（test-economy 16/16）、真实底图＋引擎（probe-v8map 9 组）、四层真地图下钻（probe-v8drill ALL OK，COVER 10/110/132/0 坏格） | 全量六级含村级（REQ-C05/C02）、县乡字段齐全（REQ-C03） |
| ③ | 人物 / 职位 / 组织 / 干部 / 仕途 | 验收通过 | ROLES 15 级、路线、考核、交流、任命（test-phase4 18/18、test-phase6 9/9、test-phase9 12/12）；批办六节点与要务（probe-v8admin ALL OK）；肖像库接管（REQ-P01/P02/P04） | 肖像专属化仍在制作（REQ-P05/P06，开发中） |
| ④ | 财政 / 企业 / 产业 / 人口 / 民生 | 部分完成 | 多级财政＋转移支付（test-transfer 10/10）、企业池生命周期（test-economy 16/16、test-biznpc 16/16）、设施建设（test-fac 17/17） | CPI/失业/进出口（REQ-D08/D09/D10）、外资合资并购撤资/供应链（D12/D13）、人口迁移体系（E05） |
| ⑤ | 交通 / 重大项目 / 地图联动 | 部分完成 | 项目七阶段与工地压图（test-projaward 19/19、test-fac 17/17、probe-v8drill）、地图与项目/设施角标联动（REQ-M15 验收通过） | 交通节点-边网络与通行时间（REQ-M06/M07/M16/M21 未开始，REQ-V8-4 部分完成） |
| ⑥ | 事件 / 新闻 / 会议 / 汇报 / 政策 / 派系 | 部分完成 | 事件链（test-chains 19/19）、批办闭环（probe-v8admin）、派系与记忆（test-phase4 18/18、test-dynamics 18/18） | 文案去 AI 腔（REQ-G05）、多主体新闻（REQ-G06）、派系/记忆深化（F10/F11） |
| ⑦ | 最高权力 / 修宪 / 制度改革 / 多重结局 | 部分完成 | 修宪屏、选举屏、多结局（test-phase6 9/9、test-phase7 11/11、shot-screens 13 屏） | 修宪六路线→机制实改（REQ-V8-7 未开始） |
| ⑧ | 视觉资产接入 | 部分完成 | 102 场景全部有取用入口并通过规则断言（probe-v9assets 37 项 ALL OK）；20 肖像接入并随档（test-phase9 12/12）；三张新截图复核通过 | 人物肖像专属化/扩充（REQ-P05/P06/P08，开发中）；旧路径残留（REQ-V9-12b） |
| ⑨ | UI 优化 / 动效 / 性能 / 长期模拟 / 完整验收 | 部分完成 | 新视觉体系验收（shot-screens、shot-start 15/15、shot-v9assets、shot-v9fac）；prefers-reduced-motion（test-phase10 14/14）；长跑 smoke2 | 18 类联动矩阵（REQ-V10-10）、迁移矩阵（REQ-S05）、V8-8 收束 |

## 二、本轮（0.18.50 → 0.18.51）功能验收证据

### 2.1 0.18.50 真地图下钻（V8-4 先行项）

- 功能：省/市/区县/乡镇四层真底图下钻；经济/人口/地形三图层；缩放 1×–4× 滚轮朝光标；按住拖动；入局定地图同步。
- 代码：`src/world/drill.js`（553 行，`HX.drill`）、`src/world/map.js`、`index.html` `mapScreenHtml`。
- 证据：`probe-v8drill.mjs` → `COVER {"prov":10,"city":110,"county":132,"bad":[],"worst":0.003,"n":252}`、`V8DRILL ALL OK errors: 0`。
- 本轮发现并修复的真实缺陷：泰丰市/海陵市/泽丰市三个市的区县地块各缺 2–3 格。根因：父级多边形过小，bbox 随机采样大量落在多边形外，Voronoi 空格被丢弃。修复：`innerPoint()`（bbox 采样＋顶点→质心扇形采样，均在多边形内）＋权重递减重试 `FACT=[1,0.75,0.5,0.3,0.15,0]` 保证 n 格全非空。修复后 bad=[]。
- 截图：`_dev/shots/v8drill-*.png`（由 shot-v8drill 生成，前轮已逐图复核）。

### 2.2 0.18.51 看图识地（V9 第一/二轮接线）

| 验收项 | 用例 / 操作路径 | 结果 | 数据变化 | 关联测试 | 代码位置 |
|---|---|---|---|---|---|
| 入局选肖像 | `startStepGo(3)`；男 10 张全为 m**、切女 10 张全为 f**、有且仅 1 张选中；`pickPor('f03')` | PASS | `_porPick='f03'` → `G.porPick='f03'` | probe-v9assets 3–4、test-phase9 | src/ui/portraits.js、index.html 入局第 4 步 |
| 主界面办公室实景 | 入局（青溪县民政局 一级科员）→ 主界面横幅 | PASS | 横幅 `gov-county`/`office-staff` 按单位与职级切换 | probe-v9assets 6b、shot-v9assets | src/ui/scenes.js `forOffice/officeBanner` |
| 事件弹窗现场图 | 注入「青澜高铁正式通车」事件 → `.overlay .hxa-banner img` | PASS | src=`assets/scenes/ev-completion.jpg` 且已加载 | probe-v9assets 7、shot-v9assets | `eventBanner`→`EV_RULES` |
| 规则确定性 | 高铁通车/防汛/签约/医保/老旧小区/发布会/政务大厅/会见客商/代表大会 | PASS | 7 项规则断言全 OK，无随机 | probe-v9assets 6–6b | `EV_RULES`、`newsImg` |
| 企业详情屏 | `HX.assets.openEnt(id)` | PASS | 屏 `G.screen="ent"`，≥10 格数据、≥1 沿革、横幅已加载 | probe-v9assets 8、shot-v9assets | `entScreenHtml` |
| 地图下钻实景 | `G.mapSel={k:'jianglan',d:1}` → 横幅 | PASS | src=`assets/scenes/prov-inland.jpg` 已加载 | probe-v9assets 9、shot-v9assets | `mapScreenHtml`→`regionBanner` |
| 经济页横幅 | 开经济屏 → `.screen-body .hxa-banner img` | PASS | src=`assets/scenes/cap-cbd.jpg` 已加载（shot-v9fac 输出 `assets/scenes/cap-cbd.jpg|true`） | shot-v9fac + 人工复核 `v9-econ-banner.png` | `economyHtml`→`economyBanner` |
| 干部档案横幅＋肖像 | `openScreen('dossier')` | PASS | 横幅 `archive-room` 已载；屏内肖像 img 9（8 已载＋横幅） | shot-v9fac + 人工复核 `v9-dossier.png` | `dossierScreenHtml`→`archiveBanner`、portraits |
| 辖区家当缩略图与建设卡封面 | 县层选到本镇 `云栖镇` | PASS | `.fac-thumb img` 3/3 已载；`.fac-cover img` 8/8 已载 | shot-v9fac + 人工复核 `v9-fac.png` | `facPanelHtml`→`facThumb/forFacility` |
| 肖像读档不换脸 | `save();G=null;continueGame()` | PASS | `porPick` 仍 f03，boss 肖像前后同 `m10`，id-card src=`portraits/f03.jpg` | probe-v9assets 10、test-phase9 读档断言 | `profileOfNpc` 缓存＋SAVE_DEFAULTS |
| 规则覆盖（设施/高铁/桥/条线） | 6b 组 19 个规则点 | PASS | town/city 设施不同图；rail-hsr vs rail-station vs rail-bridge；oStaff/oLeader | probe-v9assets 6b | `forFacility/forProject/forOffice` |
| 无报错与无横向溢出 | 全部上述操作 | PASS | errors 0，OVF 0 | shot-v9fac 输出 `OVF 0 errors: 0` | — |

截图（本轮新出，均已人工复核）：
- `_dev/shots/v9-econ-banner.png`：深靛屏头＋CBD 实景横幅＋「江澜省·经济与企业」概览与企业名录；横幅底部标题可读。
- `_dev/shots/v9-dossier.png`：档案屏横幅「干部档案 在册名录·关系与履历」＋女肖像（f03）与基本信息六格对齐，无破版。
- `_dev/shots/v9-fac.png`：地图下钻页「辖区家当」三张设施缩略图齐全；「能建什么」八张建设卡封面按设施类型换图（卫生院楼、中心小学、水厂、农贸市场、乡道、车间、文化礼堂、敬老院），已建成项置灰。

### 2.3 回归（本轮批次）

`_dev/_regress_v9.log`（临时日志）汇总：probe-v9assets 37 OK、test-phase9 12/12、test-phase10 14/14（已修正过期断言）、probe-v8drill ALL OK、probe-v8map OK、probe-v8admin ALL OK、probe-events ok、probe-identities PASS、test-phase2 7/7、test-phase4 18/18、test-phase5 12/12、test-phase6 9/9、test-phase7 11/11、test-phase8 10/10、test-phase12 7/7、test-fac 17/17、test-economy 16/16、test-chains 19/19、test-dynamics 18/18、test-projaward 19/19、test-transfer 10/10、test-biznpc 16/16。详细结果见 `_dev/测试报告.md` V9 节。

## 三、18 类全局联动测试矩阵（V10 第九章）

| # | 联动类别 | 状态 | 证据 |
|---|---|---|---|
| 1 | 财政 → 预算 → 项目 | 部分完成 | test-projaward 19/19（项目资金/预算）、test-transfer 10/10 |
| 2 | 项目 → 设施 → 民生 | 验收通过 | test-fac 17/17（完工入家当并给数值效果） |
| 3 | 企业 → 就业 → 税收 | 验收通过 | test-economy 16/16 |
| 4 | 企业经营 → 破产 → 财政 | 验收通过 | test-economy 16/16 |
| 5 | 招商 → 企业落地 → 经营纳税 | 验收通过 | test-economy 16/16、probe-v9assets 8 |
| 6 | 省级独立发展 | 验收通过 | test-economy 16/16（分省独立） |
| 7 | 资源禀赋 → GDP | 验收通过 | probe-mapres 断言 7–8 |
| 8 | 人事任免 → NPC 关系/派系 | 验收通过 | test-phase4 18/18 |
| 9 | 记忆 → 事件条件 | 验收通过 | test-phase4 18/18、test-dynamics 18/18 |
| 10 | 路线 → 职责 → 考核 | 验收通过 | probe-v8admin（路线×正副职）、test-phase6 9/9 |
| 11 | 批办闭环 → 信任/纪律/审计 | 验收通过 | probe-v8admin ALL OK |
| 12 | 项目 → 地图角标 | 验收通过 | probe-v8drill、test-fac |
| 13 | 经济 → 地图剖分分档 | 验收通过 | probe-v8drill COVER |
| 14 | 铁路 → 通行时间 → 物流成本 → 沿线经济 | 未开始 | 无交通网络（REQ-V8-4） |
| 15 | 修宪 → 机构机制 → 人事/财政 | 未开始 | 无（REQ-V8-7） |
| 16 | 舆情/危机 → 仕途风险 | 验收通过 | test-phase7 11/11、probe-events |
| 17 | 选举 → 权力交接 | 验收通过 | test-phase7 11/11、smoke2 长跑 |
| 18 | 存档/读档/迁移 → 全部状态保持 | 验收通过 | test-phase8 10/10、probe-v9assets 往返 |

进度：验收通过 14 / 部分完成 1 / 未开始 3。

## 四、每阶段反向审查十问（V10 第八章；本轮 0.18.51）

1. **有没有原始要求被漏掉？** 本轮逐条核对 V9 十四部分：11 项验收通过（部分由前轮完成），人物肖像 3 项（P05/P06/P08）保持「开发中」，未漏。
2. **有没有把没做完的标成完成？** 人物肖像未标完成；REQ-V9-12b（禁硬编码路径）标「部分完成」并挂 TD-03。
3. **有没有用演示数据冒充真实数据？** 场景/肖像全部是真实文件＋真实注册表；shot-v9fac 断言 `naturalWidth>0` 实载，未用占位图。
4. **改动是否破坏既有玩法或存档？** 新字段（porPick/hxPortraitProfiles 等）全部进 SAVE_DEFAULTS；全量回归无新增失败；旧档缺字段由默认表补齐（probe-v9assets 10、test-phase8）。
5. **有没有重复造轮子？** 肖像在既有 `src/ui/portraits.js`（已注册库）内推进，未另起第二套工程；场景复用既有 `HX_SCENE_LIB` 注册表。
6. **新代码是否都有测试？** 19 张补接线资产全部进 probe-v9assets（37 断言）；地图剖分缺陷修复由 probe-v8drill 覆盖；新截图 3 张复核。
7. **视觉素材是否都有实际使用位置？** 102 场景按 §IMPLEMENTATION 5.1 表全部有入口，无孤图（REQ-V9-14）。
8. **体积与性能是否可控？** index 5.07 MB（红线 5.6 MB 内）；素材外置 5.43 MB；长跑自动局（诊断脚本 27 年自动跑）0 错误。
9. **文档是否同步？** 新增 REQUIREMENTS / IMPLEMENTATION / ACCEPTANCE / TECHNICAL_DEBT 四份；测试报告、阶段实施记录、V8_审查与路线、总控指令同步追加；PATCHNOTES 0.18.51 已写。
10. **现场是否干净？** 临时诊断脚本与日志（`_dev/_diag_*`、`_dev/_regress_v*.log`）已登记在技术债 TD-06，不纳入版本库。

## 五、最终交付清单（V10 第十四章，如实列未完成）

**已完成且验收通过**：
- 0.18.47 真山真水（V8-1）；0.18.48 清风桌面（V8-2）；0.18.49 政务运行（V8-3）；0.18.50 真地图下钻（V8-4 先行）；0.18.51 看图识地（V9 第一/二轮接线，37 断言）。
- 102 场景全接入、20 肖像接入并可读档、地图四层下钻与五图层缩放拖动完整。

**未完成（保留在 REQUIREMENTS 中，不粉饰）**：
1. V8-4 剩余：全量村级（REQ-C05）、交通节点-边网络与通行时间（REQ-M06/M07/M16/M21）、铁路案例 11 环联动链。
2. V8-5：CPI/失业/进出口（REQ-D08/D09/D10）、外资/合资/并购/撤资/供应链（REQ-D12/D13）、招商全流程补全（REQ-D14）。
3. V8-6：文案去 AI 腔（REQ-G05）、多主体新闻（REQ-G06）、派系与记忆深化（REQ-F10/F11）。
4. V8-7：修宪六路线 → 机制实改与结局矩阵（REQ-V8-7）。
5. V8-8：迁移矩阵、收束体检（REQ-S05、REQ-V8-8）。
6. V9 人物肖像：关键人物专属肖像（REQ-P05）、普通 NPC 扩充（REQ-P06）— 保持「开发中」，不标完成。
7. V10 制度项：18 类联动矩阵补完（REQ-V10-10）、5 层验收逐条证据补齐（REQ-V10-05）。
8. 待测试 2 条：REQ-B05、REQ-G04。

**下一步（依赖顺序）**：V8-4 全量辖区＋交通网络＋线性工程（含铁路联动链测试）。
