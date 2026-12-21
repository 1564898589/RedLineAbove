# 《红线之上》验收台账（ACCEPTANCE）

> 依据：V10.0 总控令第四章（五层验收）、第五章（功能验收证据）、第七章（九阶段）、第八章（反向审查十问）、第九章（18 类联动）、第十四章（最终交付清单）。
> 状态词只用：`未开始` `开发中` `待测试` `部分完成` `验收通过` `受阻` `已批准调整`。
> 版本基线：0.18.55「全量村级」　更新：2026-12-18

## 一、九阶段依赖顺序（V10 第七章）

| 阶段 | 主题 | 状态 | 已完成内容与证据 | 缺口（指向 REQUIREMENTS） |
|---|---|---|---|---|
| ① | 审查 / 需求清单 / 数据架构 / 存档 / 测试基础 | 验收通过 | 需求 166 条（REQUIREMENTS.md）；数据结构文档；存档 default-fill；46 套 CDP 套件＋cdp 驱动 | 阶段① 的「18 类联动矩阵」未建（REQ-V10-10）→ 随 ⑤ 起补 |
| ② | 统一世界状态 / 时间 / 行政区划 / 地图 | 部分完成 | 分省账本（test-economy 16/16）、真实底图＋引擎（probe-v8map 9 组）、四层真地图下钻（probe-v8drill ALL OK，COVER 10/110/132/0 坏格；0.18.54 舆图详绘：地形/城廓/路网/聚落/图饰/标注避让，ELEM 组全 OK）＋0.18.55 五级下钻到村/社区（probe-v8village ALL OK） | 全量六级含村级（REQ-C05/C02）、县乡字段齐全（REQ-C03） |
| ③ | 人物 / 职位 / 组织 / 干部 / 仕途 | 验收通过 | ROLES 15 级、路线、考核、交流、任命（test-phase4 18/18、test-phase6 9/9、test-phase9 15/15）；批办六节点与要务（probe-v8admin ALL OK）；肖像库接管（REQ-P01/P02/P04） | 肖像专属化仍在制作（REQ-P05/P06，开发中） |
| ④ | 财政 / 企业 / 产业 / 人口 / 民生 | 部分完成 | 多级财政＋转移支付（test-transfer 10/10）、企业池生命周期（test-economy 16/16、test-biznpc 16/16）、设施建设（test-fac 17/17） | CPI/失业/进出口（REQ-D08/D09/D10）、外资合资并购撤资/供应链（D12/D13）、人口迁移体系（E05） |
| ⑤ | 交通 / 重大项目 / 地图联动 | 部分完成 | 项目七阶段与工地压图（test-projaward 19/19、test-fac 17/17、probe-v8drill）、地图与项目/设施角标联动（REQ-M15 验收通过）；0.18.52 交通网络（111 节点/157 边/六类边）＋线性工程生命周期＋铁路 11 环联动链（probe-v8transport ALL OK）；企业地图定位（REQ-M10 验收通过，probe-entmap ALL OK） | 普通公路网图层（REQ-M06 部分完成） |
| ⑥ | 事件 / 新闻 / 会议 / 汇报 / 政策 / 派系 | 部分完成 | 事件链（test-chains 19/19）、批办闭环（probe-v8admin）、派系与记忆（test-phase4 18/18、test-dynamics 18/18） | 文案去 AI 腔（REQ-G05）、多主体新闻（REQ-G06）、派系/记忆深化（F10/F11） |
| ⑦ | 最高权力 / 修宪 / 制度改革 / 多重结局 | 部分完成 | 修宪屏、选举屏、多结局（test-phase6 9/9、test-phase7 11/11、shot-screens 13 屏） | 修宪六路线→机制实改（REQ-V8-7 未开始） |
| ⑧ | 视觉资产接入 | 部分完成 | 102 场景全部有取用入口并通过规则断言（probe-v9assets 37 项 ALL OK）；60 肖像三档年龄链接入并随档（test-phase9 15/15、probe-v9assets 37 OK）；三张新截图复核通过 | 人物肖像专属化/扩充（REQ-P05/P06/P08，开发中）；旧路径残留（REQ-V9-12b） |
| ⑨ | UI 优化 / 动效 / 性能 / 长期模拟 / 完整验收 | 部分完成 | 新视觉体系验收（shot-screens、shot-start 15/15、shot-v9assets、shot-v9fac）；prefers-reduced-motion（test-phase10 14/14）；长跑 smoke2 | 18 类联动矩阵（REQ-V10-10）、迁移矩阵（REQ-S05）、V8-8 收束 |

## 二、功能验收证据（0.18.50 → 0.18.55）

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


### 2.4 0.18.52 交通成网（V8-4 交通网络与线性工程）

- 功能：十省 111 个节点（110 地市＋中京市）与 157 条边（公路/快速路/既有铁路/高铁/水运/航空六类）组成路网；Dijkstra 求城际最短通行时间与三条枢纽（中京/中州/东海）出发的物流成本（元/吨）；铁路/高速公路项目立项自动挂线（自动挑「修了能省钱」的走廊），建成后接入路网、重算通行时间与物流成本并给沿线省 GDP 每年 +0.5%（连续 4 年）、企业记录 `logiCost/logiSaved`；省级下钻地图叠加交通层（既有干线棕虚线、已建线路实线、在建虚线、两端车站可悬停）；地图屏「交通网络」面板列出线路状态/里程/预计时间、当前省会到三大枢纽的最短路、全省物流成本均值。
- 代码：`src/world/transport.js`（650 行，`HX.transport`）、`src/world/drill.js`（叠加层钩子）、`index.html`（projNew / finishProject / startGame / economyYearTick / mapScreenHtml / SAVE_DEFAULTS / HX_DEBUG.transport 注册）。
- 证据：`probe-v8transport.mjs` → 12 组断言 `ALL OK`，errors 0：
  - BOOT 路网：ver 0.18.52，nodes 111，edges 157，caps 10，kinds air,expr,hsr,rail,road,water，time0 93 分钟（中京→郑原 快速路），SHAPE_MISS []，selfTest []，SAVE_DEFAULTS.transport 在册。
  - LINE 立项挂线：rail 模板立项 → 自动挂「郑原市—川阳市高速铁路」104 公里 2 站；叠加含 gd-transport 与 building 虚线。
  - CHAIN 投资与进度：projAct('steady') → spent 3640 / cost 26000，进度 ≥95，调度格 key=project。
  - CHAIN 竣工通车：projectsTick → done，线路 status=built，2 站，路网边存在，叠加 gd-tline built ＋ gd-station。
  - CHAIN 通行时间下降：66 分钟（快速路）→ 25 分钟（高铁）。
  - CHAIN 物流成本下降：川阳省 167.4 → 146.6 元/吨（Δ −20.8）。
  - CHAIN 考核与财政记账：政绩 +15.8，spent/cost 记入项目账。
  - YEAR 沿线经济 4 年：yearTick 连续 4 年 applied=2（两省各 +0.5%），第 5 年 applied=0，两省 5 年比 1.020，effectN=4。
  - YEAR 企业物流成本：省企业行 logiCost 146.6 / logiSaved 20.8。
  - YEAR 存档往返：JSON 克隆往返后城际时间一致（25→25），transport 序列化 3183 字符。
  - UI 面板与叠加：screenHtml 含 交通网络/线路名/物流成本，drill.render d=1 含 gd-transport，openScreen('map') 含 交通网络，HX_DEBUG.transport().ok=true，横向溢出 0。
- 截图：`shot-v8transport.mjs` → `_dev/shots/v8-transport-province.png`（江澜省下钻：棕色虚线既有铁路中州—江澜、红色实线已建高铁郑原—川阳、白圈车站，无破版）、`_dev/shots/v8-transport-panel.png`（地图屏「交通网络 · 线路与通行时间」面板：pill 徽标、里程、预计时间、最短路、物流成本均值），两图已人工复核；OVERLAY {has:true, lines:3, built:1, stations:2, panel:true, ovf:0}，errors 0。
- 本轮发现并修复的真实缺陷：① 中京市（首都）不在 citiesOfProvince('zhongjing') 中 → 路网缺首都节点、中京到各省无时间（time0=0）。修复：`cityPos` 补 GEO_SHAPES[k].c、`buildBase` 补首都节点、`cityNamesOf` 用于物流成本聚合。② 物流 `logiSaved` 符号写反 → 改为 base−cost 正值。③ 物流成本按省聚合曾取不到城市名（节点 id 为 k|城名）→ 统一 cityNamesOf。④ 市/县级叠加放大后红弧横穿县域地块 → 叠加层只画省级（d===1），公告与截图同步。
- 尚未达成的部分（如实保留）：全量村级（REQ-C05）；普通公路网单独图层（REQ-M06 部分完成，现只在路网计算与工程叠加中体现）。

### 2.5 回归（0.18.52 批次）

`_dev/_regress_v8_4.log`（临时日志）：probe-v8admin ALL OK、probe-v8drill ALL OK、probe-v8map OK、probe-v9assets 37 OK、test-economy 16/16、test-chains 19/19、test-projaward 19/19、test-phase4 18/18、test-phase9 12/12、test-dynamics 18/18、test-transfer 10/10、test-fac 17/17 —— 11 套件全部通过，无新增失败。`_dev/smoke2.mjs` 的 11 年长跑改为 12 段（每段 11 个月）驱动，语义不变，避免单次超长同步求值被外部超时掐断；重跑 **7/8 通过**，未过 1 项为「自动游玩耗时合理」（72410ms / 5280 帧，门槛 60000ms）。同种子 A/B（`_diag_perf.mjs`）显示交通模块不是原因：开交通 72620ms、关交通 89301ms（噪音内），耗时随年份增长（第 1 段 3.3s → 第 12 段 8.4s，NPC 160→453、企业池扩大）是长局自然变慢；登记 TD-16 待做年度 tick 优化，不改门槛不粉饰。
### 2.6 0.18.53 岁有其像（肖像三档年龄链）

- 功能：肖像库 20 → 60 张：男女各 9 条「青年→中年→老年」三档链（同脸不同岁）＋6 张单档老年底图；档位 青年 ≤37 / 中年 38–54 / 老年 ≥55（`tierOf`）；NPC 缓存 root（`G.hxPortraitProfiles[n.id] = {por, root, age0}`），每次出图按当前年龄取同链对应档——跨档自动换像不换脸；玩家 `G.porPick` 存 root，证件像/职级肖像随年龄换档；旧存档 `{por}` 自动归到同 root 并取当前档；入局选像只列青年档（男女各 9 张）。
- 代码：`src/ui/portraits.js`（260 行，CHAIN/ROOTS/tierOf/pickId 档内池/profileOfNpc/playerPick/pickerHtml）、`portraits/` 60 张 300×400（913 KB）、index.html `GAME_VERSION 0.18.53`＋PATCHNOTES「岁有其像」。
- 证据：`test-phase9.mjs` 15/15：图库 60 张齐备；149 NPC 全部出图且性别、档位与年龄吻合（tierBad 0）；年龄档男女各验；随年龄换像不换脸（29→46→64 走完 m03/m03_2/m03_3 与 f12/f12_2/f12_3 同一链）；档位严格 354 抽样 badTier 0、与设定年龄差 worst 10；旧存档迁移 m05→m05、m05_3；档案卡与名录同源；玩家 m05 随年龄 m05→m05_2→m05_3；缓存 153 条；读档后同 ID 不变、玩家选像按当前档出图（25 岁 m05）；主路径无 SVG；选像男 9 女 9 全青年档默认选 1。
- 证据：`probe-v9assets.mjs` → 37 项 `ALL OK`（选像 9/9、档案首领肖像 m10_2 读档稳定）；`shot-portraits.mjs` → `_dev/shots/por-picker.png`（男 9 张青年像＋提示语）、`por-picker-f.png`、`por-aging.png`（同一 id 男/女 29/46/64 岁六连图）、`por-ingame-25/47/62.png`（玩家证件像 m05→m05_2→m05_3），errors 0，逐图人工复核。
- 回归（0.18.53 批次）：smoke 27/27、test-phase10 14/14、test-phase12 7/7、probe-v8admin ALL OK（版本断言改为与 `GAME_VERSION` 动态比对，避免每次升版误报）。
- 尚未达成（如实保留）：关键人物专属肖像（REQ-P05）、更多底链扩充（REQ-P06）仍「开发中」；肖像制作阶段纪律不变（REQ-P08）。

### 2.7 0.18.54 舆图详绘（下钻地图写实化丰富化）

- 起因：用户 2026-12-18 指示「地图太简陋了吧，我要真实一点啊，丰富一点啊，你那个省市乡镇地图什么玩意儿」。
- 功能（省/市/区县/乡镇四层下钻地图统一渲染层重写）：
  - 地形底图：按真实高程栅格生成分层设色＋山体晕渲（光照系数 0.78–1.18）＋ 8 档等高线（计曲线加深），地形图层整幅展示；同父级栅格缓存（上限 20 条，删最旧）。
  - 建成区城廓与街巷：每格按质心与面积画抖动城廓（blob）＋ 2–4 条街巷（d1 4 / d2 3 / d3 2 条），城镇与乡村底色层次拉开。
  - 同层路网：同父级单元格按最小生成树连 `.gd-road`＋`.gd-road-case` 描边，随缩放恒宽；属示意表现，不参与通行时间计算。
  - 四级城标：省会/市/县/镇/街道以不同形制符号（圆环/双圈/方块/菱形等）区分层级。
  - 乡村聚落：d3 每镇 3–8 个、d2 每县 1–2 个聚落点（`.gd-vilg`），默认隐藏村名，放大 ≥1.5× 全显，复位隐藏。
  - 邻域与邻名：同层相邻地块外轮廓用虚线绘出（`.gd-ctx-sib`），邻省/邻县名用反向缩放组 `.gd-ctx-lbl`（10px/11px 恒字号，缩放不胀）。
  - 图饰：左下比例尺（按当前层级换算「公里」）＋右上指北针（「北」字），均为标注避让的障碍区。
  - 标注避让：`labelMetrics` 分档（d1/d2 13.5/10px，d3 11.8/8.8px）＋ 12 候选位贪心评分（图框溢出×40、障碍重叠×权重），城标、比例尺、指北针不被压盖，标注互不重叠。
  - 恒宽线：水系（河/湖）、等高线、省界、格界、选中框、父界全部 `vector-effect: non-scaling-stroke`，放大后线条不粗。
  - 标注与聚落不被裁半截：聚落点移出父级裁剪组，村名可越界完整显示；邻名以独立反向缩放组随视图移动。
- 代码：`src/world/drill.js`（553 → 972 行，`HX.drill` 渲染层重写：`terrainRaster / overlayParts / placeLabels / furnHtml / siblingCells / applyView`）；index.html 样式（`.gd-ctx .mp-land/.mp-river/.mp-lake/.gd-ctx-bord`、`.gd-cell/.gd-sel/.gd-par-bord/.gd-ctx-sib/.gd-ctx-lbl/.gd-street` 及 `#gd-map-svg[data-d="3"]` 字号档）；`GAME_VERSION 0.18.54`＋PATCHNOTES「舆图详绘」；`node _dev/build.mjs` → 11 模块 587.8 KB，index.html 5.13 MB。
- 证据：`probe-v8drill.mjs` 12 组 ALL OK（新增 6b ELEM 舆图要素组）：
  - L1/L2/L3 三层剖分、覆盖（COVER 10/110/132，bad []）、标注字号（d1 13.5px、d3 11.8px）；
  - ELEM（d3 枫鼓区 10 格，一条复合断言含 23 项数值）：urb 10、sym 10、street 10、road 1、roadCase 1、vil 60、furn 1、比例尺刻度 ["0","20 公里"]、指北针「北」、邻名 sib 11、标注 lbl 11、hillJpg true、rivNS true（河流恒宽 72 条）、标注互不重叠 mx 0、不压指北针 ovN 0、不压比例尺 ovS 0、邻名缩放前 21 → 缩放后 22（不随 1.56× 胀大）、放大村名显示 vshow 60、复位隐藏 vback 0；
  - ZOOM（1.56→2.19→1 复位）、LAYER（三图层切换）、COVER、SELFCHECK ok、PICK（入局定地图点选乡镇）均 OK，errors 0。
- 截图：`shot-v8drill.mjs` 7 图逐图人工复核 — `_dev/shots/v8drill-d1.png`（江澜省 11 地市：地形晕渲＋城廓路网图标齐全）、`v8drill-d2.png`（青州市 12 县区）、`v8drill-d3.png`（枫鼓区 10 乡镇街道，标注可读不拥挤）、`v8drill-d3-zoom.png`（放大 1.5625× 显示 60 个村名）、`v8drill-terrain.png`（地形图层等高线）、`v8drill-mobile.png`（390 窄屏无溢出）、`v8drill-pick.png`（入局定地图真地图）。本轮经截图发现并修复：邻域省界/水系放大后变粗、格界过粗、d3 标注拥挤、街巷过密像噪点、邻名随缩放胀大、村名被父界裁半截。
- 回归（0.18.54 批次，重建后全部实跑）：probe-v8drill ALL OK（12 组）、probe-v8map OK、probe-v8transport ALL OK、probe-v8admin ALL OK、probe-v9assets ALL OK（37）、test-phase6 9/9、test-phase7 11/11、test-phase8 10/10、test-phase9 15/15、test-phase10 14/14、test-phase12 7/7、smoke 27/27；probe-map-chain/dom/town 无 FAIL/Error。`probe-v8transport.mjs` 原硬编码 `boot.ver === "0.18.52"` 改为与运行时 `GAME_VERSION` 比对，避免升版误报。
- 尚未达成（如实保留）：全量村级数据与点集（REQ-C05 未开始，现为每镇 3–8 个示意聚落）；普通公路网单独图层（REQ-M06 部分完成，现 `.gd-road` 为同层示意线、不入路网计算）。企业地图定位已于 0.18.56 验收通过（probe-entmap ALL OK）。

### 2.8 0.18.55 全量村级（V8-4 全量辖区收官）

- 起因：V8-4 最后缺的是乡级以下的村/社区（REQ-C05 未开始）；REQ-C02 六级层级与 REQ-M22 城乡差异因此停在部分完成。
- 功能：
  - 数据：新建 `src/world/village.js`（289 行，`HX.village`）——每镇（乡/街道）按体量与底册人口确定性摊出 4–16 个村（社区）；驻地排第一；每村 22 个字段（人口/户数/劳动力/外出/耕地/集体经济/产业/发展指数与档次/小组/通村路/设施/项目/党员两委/稳定 ID）。街道下社区、镇乡下村；村名不重名、不含镇名、不叠字。
  - 地图：`src/world/drill.js` 扩到 d=4——村层按本镇外轮廓重新剖分，驻地画街巷与城关符号、其余村小圆据点；9 邻镇虚线参照；链宽线、比例尺、指北针、图签（乡字第 N 号）；县层 60 个聚落点改用真实村名。
  - 视图：`src/world/map.js` 增 `village` 视图态、`mapGoVillage/mapEnterVillage`、多一级面包屑、d≥4 列表与图签、镇层「进村看看」按钮、村层总览面板与村情页（12 指标＋设施＋项目）、榜单第四条联动；`pdSelfName(4)` 空、`pdMarkAssets` 跳过 d>3。
  - 界面：index.html 增 `.vil-enter/.vil-facs/.vil-fac/.vil-proj`、`.gd-road.d4`、`.gd-sym-vil(.dot)`、`#gd-map-svg[data-d="4"]` 字号；`HX_DEBUG.village()` 自检；`HX.assets.regionBanner` 识别「村（社区）」。
- 证据：`probe-v8village.mjs` 10 组 ALL OK errors 0（含 SWEEP 1,320 乡级 → 12,562 村/社区、0 空 0 重 0 合计错；D4 10 格 10 标注、street 1、sib 9、mx 0.01、ovN 0/ovS 0、fs 11.8px；VPICK 设施 7/项目 2 与数据逐项相等；BACK 两级往返）；`shot-v8village.mjs` 6 图人工复核（桌面 d4 全要素、选中村情页、镇层按钮、1.56× 缩放、390 窄屏 0 溢出）。
- 回归（重建后实跑）：probe-v8drill ALL OK、probe-v8map OK、probe-v8transport ALL OK、probe-v8admin ALL OK、probe-v9assets ALL OK(37)、test-fac 17/17、smoke 27/27、test-phase2 7/7、test-phase6 9/9、test-phase8 10/10、test-phase10 14/14、test-phase12 7/7、test-economy 16/16、test-dynamics 18/18。
- 代码：`src/world/village.js`（新增 289 行）、`src/world/drill.js`（972 → 987 行）、`src/world/map.js`（1340 → 1409 行）、`src/ui/scenes.js`（regionBanner 单位）、`_dev/build.mjs`（12 模块）、index.html（面板/CSS/HX_DEBUG/版本 0.18.55＋PATCHNOTES「全量村级」）。
- 须诚实的三点：① 村（社区）数据是按真实区划结构**确定性生成**的模拟数据（与乡镇/县市数字同一套虚构世界观），不是实际普查数据；② 村层路网是示意 MST 细线（`.gd-road.d4`），通村道路里程与硬化率是每村独立指标，未与交通引擎 Dijkstra 相连；③ 普通公路网独立图层（REQ-M06）仍未做（企业地图定位 REQ-M10 已验收）。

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
| 14 | 铁路 → 通行时间 → 物流成本 → 沿线经济 | 验收通过 | probe-v8transport ALL OK（立项挂线→投资进度→竣工→线路/车站→接入路网→通行时间 66→25 分→物流成本 −20.8 元/吨→沿线 GDP 4 年 +2%→政绩与财政记账→存档往返） |
| 15 | 修宪 → 机构机制 → 人事/财政 | 未开始 | 无（REQ-V8-7） |
| 16 | 舆情/危机 → 仕途风险 | 验收通过 | test-phase7 11/11、probe-events |
| 17 | 选举 → 权力交接 | 验收通过 | test-phase7 11/11、smoke2 长跑 |
| 18 | 存档/读档/迁移 → 全部状态保持 | 验收通过 | test-phase8 10/10、probe-v9assets 往返 |

进度：验收通过 16 / 部分完成 1 / 未开始 1。（0.18.52 复核修正：此前写「14/1/3」与表内行数不符，实为 15/1/2；本次第 14 类转验收通过后为 16/1/1，剩余：第 1 类部分完成、第 15 类修宪待 V8-7。）

## 四、每阶段反向审查十问（V10 第八章；0.18.51 批次）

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

### 本轮 0.18.52 反向审查十问

1. **有没有原始要求被漏掉？** V8-4 逐项对照：全量辖区（省/市/县/乡已全，村未做→REQ-C05 保留未开始）、交通网络（六类边＋通行时间＋物流成本→完成）、线性工程生命周期（立项挂线→预算/成本→施工投资→竣工→线路/车站→接入路网→通行时间→物流成本→沿线经济→财政考核→存档往返→界面叠加→自检逐环有断言）；未漏项。
2. **有没有把没做完的标成完成？** 村级未标；REQ-M06 道路标「部分完成」（普通公路网未单独成图层）；M07/M16/M21 逐一有 probe-v8transport 对应断言才标验收通过；REQ-V10-10 标「部分完成」（第 15 类修宪链未做）。
3. **有没有用演示数据冒充真实数据？** 路网节点/里程来自既有 10 省 110 市真实人口/GDP 与真实地块裁切坐标；通行时间与物流成本由 Dijkstra 实算；经济后果（GDP 增速、企业 logiCost/logiSaved、政绩）全部写入真实状态字段而非展示层文案。
4. **改动是否破坏既有玩法或存档？** 全部为钩子式接入（try/catch 包裹，旧档缺 transport 由 SAVE_DEFAULTS 补齐，SHAPE_MISS 为空）；既有项目卡/调度/考核/财政流程未改语义；回归 11 套件全过；存档往返断言一致。
5. **有没有重复造轮子？** 通行时间与物流复用同一张路网图（graphOf 缓存）；线路复用既有项目系统（PROJ_TEMPLATES rail/hwy）而非另建「交通项目」；地图叠加走既有 drill.render 的 SVG 组而非第二套地图；面板复用既有 .sec-t/.pill/.mp-info 样式。
6. **新代码是否都有测试？** probe-v8transport 12 组断言（含 HX_DEBUG.transport 自检）+ shot-v8transport 2 张截图复核；发现并修复 4 处真实缺陷（首都节点缺失、logiSaved 符号、物流聚合城市名、县级叠加红弧），均有回归断言锁定。
7. **视觉素材是否都有实际使用位置？** 本轮未新增素材；铁路/高铁/公路项目卡沿用既有 forProject 规则映射（rail-hsr/rail-station/highway 等）。
8. **体积与性能是否可控？** index 5.10 MB（红线 5.6 MB 内）；模块代码 562.6 KB（+29 KB）；路网构建与 Dijkstra 结果带缓存（BASE / graphOf sig / baseLogi），渲染只取一次叠加字符串；smoke2 分段重跑见测试报告。
9. **文档是否同步？** REQUIREMENTS（M06/M07/M16/M21/V8-4/V10-10 与汇总 13/10/2/23/117＝165）、IMPLEMENTATION（11 模块、transport 接口与反向追踪）、ACCEPTANCE（本节 2.4/2.5、矩阵第 14 类）、TECHNICAL_DEBT（TD-09 关闭、TD-10 更新）、测试报告、阶段实施记录、V8_审查与路线、PATCHNOTES 0.18.52 全部更新。
10. **现场是否干净？** 临时日志 `_dev/_regress_v*.log`、`_dev/_diag_*`、`_dev/_smoke2_rerun.log` 登记 TD-06 不纳入版本库；过期截图 v8-transport-city.png 已删；可复现的 probe-v8transport / shot-v8transport 入库。

### 本轮 0.18.53 反向审查十问

1. **有没有原始要求被漏掉？** 用户两条新指示：① 肖像太少 → 20→60 张（三档链 18 条＋6 单档）；② 年龄老了肖像也会变、不能二十多岁老脸 → 三档年龄链＋档位严格取像＋同 root 跨档换像＋旧档迁移＋玩家随龄换档，逐项有断言。下钻地图写实化尚在本轮之后另行处理。
2. **有没有把没做完的标成完成？** 关键人物专属肖像（REQ-P05）、更多底链（REQ-P06）、肖像制作纪律（REQ-P08）仍标「开发中」；REQ-P03 标「部分完成」。
3. **有没有用演示数据冒充真实数据？** 60 张均为真实文件（test-phase9 核对 60 张在盘、LIB 与盘一致 ASSET_FILES 零缺）；同脸老化由 img2img 逐链生成并人工对照三档表复核，未用占位图。
4. **改动是否破坏既有玩法或存档？** `profileOfNpc` 旧缓存 `{por}` 迁移到 root 并按当前年龄取档（test-phase9 迁移断言）；`_porPick/G.porPick` 仍为字符串 root（旧 id 即 root 名）；save/continueGame 往返断言一致；smoke 27/27、test-phase10/12 通过。
5. **有没有重复造轮子？** 仍在既有 `src/ui/portraits.js` 内推进（V9 指令：不另起第二套肖像工程）；未新增模块，构建仍是 11 模块。
6. **新代码是否都有测试？** test-phase9 扩到 15 断言（含随龄换档、档位严格抽样、旧档迁移、玩家换档）；probe-v9assets 同步到 9/9 选像与动态期望；shot-portraits 5 图人工复核。
7. **视觉素材是否都有实际使用位置？** 60 张全部入 LIB：三档链 54 张进 NPC/玩家池，单档老年 6 张进老年池；无孤图（ASSET_FILES 对照）。
8. **体积与性能是否可控？** index 5.10 MB（红线 5.6 MB 内，模块 565.2 KB，+2.6 KB）；肖像 913 KB（外置）；出图只做 O(1) 链查表，无额外循环。
9. **文档是否同步？** REQUIREMENTS（P01/P03/P05/P06/P07/P09/V9-13/V10-11/LIM-04）、IMPLEMENTATION（模块行/5.2 表/测试索引/追踪行）、ACCEPTANCE（本节 2.6＋十问）、TECHNICAL_DEBT（TD-07/TD-08）、测试报告、阶段实施记录、V8_审查与路线、PATCHNOTES 0.18.53 全部更新。
10. **现场是否干净？** 一次性生成/裁切/拼表脚本与对照表 `_dev/_sheet*.ps1`、`_dev/shots/_chain_*.png`、`_dev/_doc_053.cjs` 为临时件（登记 TD-06 不入库）；vibe_images 下的生成原图在会话目录外，不入仓库。

### 本轮 0.18.54 反向审查十问

1. **有没有原始要求被漏掉？** 用户指示「地图太简陋，要真实、丰富」拆成七件事逐项落实并有断言：地形底图（hillJpg）、城廓街巷（urb/street）、路网（road/roadCase）、四级城标与聚落（sym/vil）、邻域与邻名（sib/ctx-lbl）、比例尺与指北针（sc/north）、标注不溢出（mx 0/ovN 0/ovS 0）；四层（省/市/县/乡）共用同一渲染层。
2. **有没有把没做完的标成完成？** 本轮只把新建的「REQ-M23 舆图详绘」标「验收通过」（有 12 组断言＋7 图复核）；REQ-M22 仍「部分完成」（村级缺）；REQ-M06 仍「部分完成」（示意路网不入 Dijkstra，真实公路图层未做）；REQ-C05 仍「未开始」。
3. **有没有用演示数据冒充真实数据？** 地形栅格由真实高程数据生成，水系/山影/海岸来自 geo_base 真实数据；城廓、街巷、路网、聚落为示意生成并在图下注明「路网/城廓/聚落为示意」——不冒充真实村落或公路数据。
4. **改动是否破坏既有玩法或存档？** 只改渲染层与 CSS，不新增存档字段（SHAPE_MISS []）；四层点击下钻/返回/缩放/拖动/定地图点选（CLICK1/CLICK2/ZOOM/PICK）全部复测通过；全量回归列于 2.7 节逐套通过。
5. **有没有重复造轮子？** 全部在既有 `src/world/drill.js`（HX.drill）与 index.html 既有样式内重写/追加，未新建第二套地图或模块（仍 11 模块）；聚落/路网复用已剖分好的 cells 坐标。
6. **新代码是否都有测试？** 新增 ELEM 组复合断言（23 项数值）；L3 字号断言同步 11.8px；shot-v8drill 增 d3-zoom 图；截图暴露的 6 处真实缺陷（邻界变粗、格界过粗、d3 标注拥挤、街巷像噪点、邻名缩放胀大、村名被裁半截）全部修复并被断言锁定。
7. **视觉素材是否都有实际使用位置？** 本轮未新增图片素材；地形栅格为运行时按高程生成（JPEG dataURL，同父级缓存 ≤20 条），无外置文件。
8. **体积与性能是否可控？** index 5.13 MB（红线 5.6 MB 内）；模块 587.8 KB（+22.6 KB）；地形栅格按父级缓存且上限 20 条防内存涨；渲染只做一次字符串拼装；全量回归无超时故障。
9. **文档是否同步？** REQUIREMENTS（新增 M23、M02/M08/M09/M14/M22/V8-4 更新、汇总 13/10/2/23/118＝166）、IMPLEMENTATION（drill.js 972 行、§四 反向追踪、§六 测试索引）、ACCEPTANCE（2.7、本节十问、§五）、TECHNICAL_DEBT（TD-05 体积、TD-14 备注）、测试报告、阶段实施记录、V8_审查与路线、PATCHNOTES 0.18.54 全部更新。
10. **现场是否干净？** 临时脚本 `_dev/_doc_054.cjs`、片段 `_dev/_frag_054_*.md` 为一次性件（TD-06 不纳入版本库）；入库仅 `src/world/drill.js`、`index.html`、probe/shot 套件与 7 份文档。

### 本轮 0.18.55 反向审查十问

1. **有没有原始要求被漏掉？** REQ-C05 原始要求「乡镇村庄：独立区划、人口、建筑、道路、公共设施、建设项目、发展状况」逐项落到字段与面板：独立 ID/区划/人口/耕地/通村道路/12 类设施/1–3 个项目/发展指数与档次；「每乡镇可列村庄并上地图」由 SWEEP（1,320 乡级 12,562 村）与 D4 地图断言证明。没有建筑单列字段（以户数、居民点符号与设施表达），已在 §2.8 诚实注明。
2. **有没有把没做完的标成完成？** 只把三条有断言支撑的条目改为验收通过：REQ-C05（新建）、REQ-C02（六级逐级可下钻，BACK 往返）、REQ-M22（五级外观差异与社区/村两套设施产业口径）；REQ-M06、REQ-V8-4、REQ-C03 保持部分完成；REQ-M10、REQ-D08 等 12 条保持未开始。
3. **有没有用演示数据冒充真实数据？** 村（社区）数据为确定性模拟（世界观设定），与既有县市数字同源；未冒称普查数据，PATCHNOTES 与 §2.8 均明言「由省/市/县/镇名与乡级底册人口确定」。
4. **改动是否破坏既有玩法或存档？** `mapSel.village` 只是视图态（老档自动补 null），SHAPE_MISS []；镇层原设施面板/城关角标/进镇流线全保留（BACK 断言 fac true/btn true/sel 1）；probe-v8drill 12 组、shot-map-drill、test-fac、smoke 等全量回归实跑通过。
5. **有没有重复造轮子？** 村数据独立成模块（第 12 个），但地图复用既有 `HX.drill` 剖分/标注/图饰管线（d=4 只加参数分支），列表复用 `pdColHtml`，未另起第二套地图或面板框架。
6. **新代码是否都有测试？** probe-v8village 10 组（含全量扫描、确定性、UI 往返、标注几何、真名聚落）；shot-v8village 6 图人工复核；过程中探针真实抓到并修复 4 处缺陷：① 街道下误生成「村」而非「社区」（form 判定错用镇建制）；② `makeName` 参数被误替换致语法错模块未挂载；③ 自检样本重复导致 ID 误报；④ 村名叠字「湾湾」。
7. **视觉素材是否都有实际使用位置？** 本轮未新增图片素材；村情页公共设施以字徽（卫/便/水/灯…）呈现，不依赖外部图；地图据点用 SVG 符号。
8. **体积与性能是否可控？** index 5.15 MB（红线 5.6 MB 内，模块 610.1 KB，+22.3 KB）；全量生成 1,320 镇×~10 村在测试机 <2 s 完成且带 LRU 缓存（240 镇）与静态人口表（48 县）；渲染仍为一次字符串拼装，村名无 NaN/溢出（LAYOUT 断言）。
9. **文档是否同步？** REQUIREMENTS（C02/C05/M22→验收通过，M06/V8-4 注记，B01 模块数 12，汇总 12/10/2/21/121＝166）、IMPLEMENTATION（village.js 289 行、drill.js 987 行、map.js 1409 行、§二/§三/§四/§六/§七）、ACCEPTANCE（2.8、本节十问、§五）、TECHNICAL_DEBT（版本/体积）、V8_审查与路线、阶段实施记录、测试报告。
10. **现场是否干净？** 临时件 `_dev/_patch_055.cjs`、`_dev/_bump_055.cjs`、`_dev/_doc_055.cjs`、`_dev/_frag_*`、`_dev/_tmp_*`、`_dev/_dbg_*` 均为一次性件（TD-06 不入库）；入库：`src/world/village.js`（新）、`src/world/drill.js`、`src/world/map.js`、`src/ui/scenes.js`、`_dev/build.mjs`、`index.html`、`_dev/probe-v8village.mjs`、`_dev/shot-v8village.mjs` 与 7 份文档。

## 五、最终交付清单（V10 第十四章，如实列未完成）

**已完成且验收通过**：
- 0.18.47 真山真水（V8-1）；0.18.48 清风桌面（V8-2）；0.18.49 政务运行（V8-3）；0.18.50 真地图下钻（V8-4 先行）；0.18.51 看图识地（V9 第一/二轮接线，37 断言）；0.18.52 交通成网（V8-4 交通网络＋线性工程＋铁路联动链，12 组断言）；0.18.53 岁有其像（肖像 60 张三档年龄链＋随龄换像，test-phase9 15/15）；0.18.54 舆图详绘（下钻地图地形/城廓/路网/聚落/图饰/标注避让，probe-v8drill 12 组含 ELEM ALL OK，shot-v8drill 7 图）；0.18.55 全量村级（五级下钻到村/社区，probe-v8village 10 组 ALL OK，shot-v8village 6 图）。
- 102 场景全接入、60 肖像（18 条三档链）接入并可读档随龄换档、地图五级下钻（省/市/县/乡/村/社区）与五图层缩放拖动完整（0.18.54 舆图详绘＋0.18.55 全量村级）、路网 111 节点/157 边＋铁路 11 环联动链完整。
- 2026-12-19：宏观账本（CPI/通胀、失业、进出口、投资消费）、企业涉外四行为与供应链、招商六段台账全项验收（probe-v8macro SUMMARY ALL OK）；普通公路网六等级图层验收（probe-v8road 10 组 ALL OK）；HX_DEBUG.all 八项子检全绿（_dbg-all SUB 全 true、ROWS BAD []）。

**未完成（保留在 REQUIREMENTS 中，不粉饰）**：
1. V8-6：文案去 AI 腔（REQ-G05）、多主体新闻（REQ-G06）、派系与记忆深化（REQ-F10/F11）。
2. V8-7：修宪六路线 → 机制实改与结局矩阵（REQ-V8-7）。
3. V8-8：迁移矩阵、收束体检（REQ-S05、REQ-V8-8）。
4. V9 人物肖像：关键人物专属肖像（REQ-P05）、更多底链扩充（REQ-P06）— 保持「开发中」，不标完成（0.18.53 已扩到 60 张三档年龄链）。
5. V10 制度项：联动矩阵第 15 类修宪链（REQ-V10-10 部分完成，随 V8-7）、5 层验收逐条证据继续补齐（REQ-V10-05）。
6. 待测试 2 条：REQ-B05、REQ-G04。

**2026-12-19 补记**：V8-4（含 REQ-M06 普通公路网图层）与 V8-5（REQ-D08–D14：CPI、失业、进出口、投资消费、外资/合资/并购/撤资、供应链、招商六段）经 probe-v8macro/probe-v8road 实跑全 OK，状态改为验收通过；同时修复 HX_DEBUG 八项自检（traitEcho 确定性、handbook 文案触发、secPick 经开区、socialPressure 省情覆盖与去重、talent 事件/路线、eraLayer 四十年），_dbg-all 全绿。REQUIREMENTS 汇总随之为 6/10/2/16/132＝166。

**下一步（依赖顺序）**：V8-6 叙事·新闻·派系·NPC → V8-7 修宪六路线机制 → V8-8 收束。

## 2.9 0.19.0 时代政策（第七章重点）

**实现**：`src/world/policy.js` 独立模块；`index.html` 挂载开局/读档/年终/换届/渲染/导航/存档默认表/自检/版本公告。

**测试证据**（2026-12-18 实跑）：
- `node _dev/cdp.mjs _dev/probe-v8policy.mjs` → **ALL OK**（10 组）：
  - BOOT：0.19.0、HX.policy 挂载、导航含「时代政策」、1 届 5 政策、纲领 4 目标/部门/10 项目/3 阶段/3 风险、3 主题/8 评分、接任底账引用真实 GDP/人口/债务/七维、权限与自检 ok、queueSpend 0；
  - DET：同种子重开政策签名完全一致；
  - SCREEN：10 卡/10 SVG/10 关键词/生命周期/未解锁/反馈入口齐全，无 undefined/NaN/对象串，横向溢出 0，选省显示区域详情；
  - OPS：一级科员/省长/国家三级权限 gating，反馈/本地方案/本省调整/调整建议/新增议题/暂停/恢复/终止全部按预期改变状态与账本；
  - Y1：政策支出 9,157,242 == 省 queueSpend 合计；省级状态 complete35/adjusted15/pending10、5 项政策跨省差异、25 条原因均含数字；年龄/滞后无提前见效；重复 tick 幂等；年终报告与编年史写入；
  - LONG：第 6 年开第 2 届；第 1 届届中评估（平均进度 72%、调整 1 项）；期末总结总体达标（4/6 达成、遗留 2、长期影响）；新届 6 政策（含 1 项跨届继续）；滞后公式全对；
  - ARCH：历届档案显示任期总结/长期影响/跨届接续/归档说明，切回本届正常；
  - Y7：新届首年 6 政策支出 15,079,254 == queueSpend，1 项 carry（age 6）+5 项 new；
  - MIG：旧档删除所有默认字段后迁移 `ok:true,badType:[],miss:[],gained:0`；
  - INHERIT：受控触发 continue/adjust/pause/terminate 四分支全部符合预期。
- 回归全绿：smoke 27/27；probe-v8macro/admin/transport/village/road 均 ALL OK；test-phase10 14/14；test-phase12 7/7。

**状态与缺口**：M07-01..14 已实现且验证通过。校准说明：自然趋势常量按本作底账实测（游戏自然漂移很大），改基础经济模型后需重跑 probe-v8policy 校准趋势常量。

**补强复验（2026-12-18 同日）**：
- `probe-v8policy.mjs` 再跑 **ALL OK**：BOOT 断言 `program.legacyRead.lowDims` 两项、背景含「上届移交存量」、任务含「交接任务」、`deptPlans` 年度计划齐全；Y1 断言 `lastTransmit`（预算>0、项目数≥1、人口、七维目标变化、民生/生态/平安）齐全；LONG/INHERIT 保持全绿；SCREEN `svg=40`、10 卡齐全、无占位、溢出 0。
- `node _dev/cdp.mjs _dev/shot-v8policy.mjs` 输出 6 张截图至 `_dev/shots/v8policy/`：七维雷达图＋差值卡、任内 GDP/财政收入/人口/债务率走势、八类主题必要度条形图、施政目标环形仪表、预算到位对比＋部门环形分布、中期评估环形分布；实看无挤压（部门分工/国家战略/执政特质已用 span 收拢 flex 子项）。

## 2.10 0.19.0 V9 叙事内核（src/story）

**实现**：`src/story/core.js`（G.story 状态/长期记忆/动态引擎/选择后果/生命节点/家庭/政策评估）、`content.js` + `events_lib.js`（现 81 个独立事件包，13 类；政治斗争两包见 §2.12）、`memoir.js`（九章人生纪事屏 + 九类文学结局 + 样式注入）。`_dev/build.mjs` 追加 4 个 story 模块；`index.html` 仅加 `SAVE_DEFAULTS.story:null`、`renderInto` memoir 分支、导航「人生纪事」。详见 `_dev/V9_叙事重构_验收报告.md`（含逐项完成度、遗留问题与版本公告）。

**测试证据**（2026-12-18 实跑）：
- `probe-v9story.mjs` → ALL OK / 17（81 包/BANNED 0；事件弹窗印章+肖像；纪事/台账/记忆/关系/人物档案；《没有寄出的信》5 选项+后续排期；退休/讣告+npcDie 空缺；对手线 24 月后续；回忆录九章；九类结局注入；存档往返与旧档 ensure；120 月模拟 once 重复 0；控制台 0 错误）。
- `test-v9integration.mjs` → ALL OK / 5（真实自动对局 5 年/738 步，37 个 V9 包触发，59 纪事/16 台账/22 记忆/1 忏悔，回忆录九章，0 错误）。
- 回归：`probe-v9assets.mjs` V9ASSETS ALL OK (40)；`test-phase9.mjs` 17/17。

**状态**：核心闭环已完成并测试；后续遗留已由 §2.11/§2.12 补齐（政策深度、NPC 全人生史、追悼/重逢、人物详档、政治斗争、文案审计）。

## 2.11 0.19.1 V9 遗留补齐（政策深度 / NPC 履历 / 场景演出）

- 实现：`src/politics/policy_depth.js`（`HX.polDepth`，20 项政策模板八维评估，真实数据来自 `G.policy`，落 `G.policy.depth`，v2 宿主落 `S.pol.depth`）；`src/story/npc_life.js`（`HX.npcLife`，NPC 生年—求学—入职—历任—健康—审查—退休—去世紧凑履历，入人物档案）；`core.js` 退休节奏（每年≤1、不连续年份）与追悼/重逢专属大图；`memoir.js` 政策深度折叠区与样式；`build.mjs` 20 模块。
- 测试：`probe-v9supp.mjs` ALL OK / 11（含 v2 S.pol 14 主题适配）；回归 `probe-v9story` 17/17、`test-v9integration` 5/5、`probe-v9assets` 40 OK、`test-phase9` 17/17。截图 `shot-v9supp-policy.png`、`shot-v9supp-funeral.png`、`shot-v9supp-reunion.png`。
- 状态：已完成（政策深度、NPC 履历、退休节奏、追悼/重逢大图均已补齐并复测）。

## 2.12 V9 尾项补齐（人物详档 / 政治斗争 / 文案审计）

- 实现：
  - `src/story/dossier.js`（第 21 个内联模块，`HX.dossier`）：确定性生成 NPC 家庭（配偶/子女/双亲，落 `G.story.kin` 纯 JSON 随存档）；性格/派系/能力操守读真实字段；「他对你的真实评价」由 `G.rel` 与 `G.story.mem` 真实往来生成；`core.js` 人物弹窗追写「人物详档」7 栏。同步修复旧层 `schemeLaunchBlock` 按钮开始标签缺 `>` 导致 `.dz` 弹窗 DOM 嵌套错位（修复后叙事段落真实位于 `.dz` 弹窗内）。
  - `src/story/content.js` 新增政治斗争两包：`v9-politics-reassess`（公开认错/私下请教/坚持技术调整）与 `v9-politics-ally-ask`（推回如实交代/签字压下记人情/给一夜自查），事件包 79→81、政治斗争 8→10。
  - `_dev/audit-v9copy.mjs` 扩面扫描旧内联层 + V9 模块层，检查套话与长句模板重复；旧层 `index.html` 改写 6 处套话模板。
- 测试证据（2026-12-18 实跑）：
  - `probe-v9dossier.mjs` → ALL OK / 6（149 人自检 0 坏、7 栏齐全、kin 确定性/互异/plain JSON、评价随 `G.rel` 与记忆变化、弹窗内实渲染、存档往返、0 错误）；截图 `shot-v9dossier.png`。
  - `probe-v9politics.mjs` → ALL OK / 7（10 个政治斗争包各 ≥3 选项、两包真实触发无占位符并有版头肖像、公开认错使信任+8 好感+6 并落纪事记忆台账、签字压下使好感/信任/人情上升并记遗憾与台账、会议 `stanceReason` 给出派系/看重事项的人情来由、0 错误）。
  - `audit-v9copy.mjs` → ALL OK（旧层 16,297 条/1,949,527 字、模块层 1,288 条/165,386 字；套话 0、长句模板重复 0）。
  - 回归：`probe-v9story` 17/17（81 包）、`probe-v9supp` 11/11、`test-v9integration` 5/5、`probe-v9assets` 40 OK、`test-phase9` 17/17。
- 状态：V9 指令 15 项全部完成（第 2/6 项及旧文案项均已补齐并复测）；v2 宿主需同步本次 `core.js/content.js/dossier.js/build.mjs` 变更并核对自身 `ui/portraits.js` 入构建。
- v2 同步（v2-work `92b732f`，未推送，主仓只读核验存在）：v2 已把 `ui/portraits.js` 加入构建（24 模块，96 张全登记），并补齐真实页面接线——收件箱对 V9 待处置条目调用 `decorateEventHtml` 使 `.v9-ev-head/.v9-ev-por` 与追悼/重逢 `.v9-scene-banner` 真正渲染；`ensureCast` 补 `gender` 防女 NPC 取男像；`G.hxPortraitProfiles` 随存档往返；`.por.hxp2` 覆盖大空框（版头 68×91、大图 112×149）。v2 `_dev/shot-v2e.mjs` 实跑 0 console 错误：版头与追悼/重逢肖像 `naturalWidth=300`（300×400）、无 `undefined`、缺图隐藏、存读一致；v2 `t-v9story/t-v9supp/t-open1/t-careers/t-pol-ev/t-save/t-save-matrix/t-loop` 全绿，`shot-v2`~`shot-v2e` 均 0 console 错误；`V2_STATUS.md` 已记录。主仓验收报告「三之补三」已记。


## 2.13 整合批次（2026-12-19）：地图逐层可点与文字避让 / 企业定位 / 32 省数据尺度

- 起因：用户要求「地图要方便点击，一层层的」「现在字都挤在一起，美观一点」；同时核对 32 省世界下企业/NPC/镇级经济尺度不出现极端值。
- 下钻地图（`src/world/drill.js` + index.html CSS）：
  - `.gd-lblg` 标注组整组可点（`cursor:pointer`，`onclick="ctx.fn(name)"` 逐层下钻），`.gd-cell` 地块可点；点「中城市」实测 `G.mapSel.d=2/city=中城市`，errors 0。
  - 避让分级：贪心优先占位（`prior` 候选 + 18 方向），挤不下时 `.tight` 隐藏副名、次选 `.faint` 淡化，主名始终保留；d1–d4 截图标注无重叠。
- 全国图（`src/world/map.js` + CSS）：
  - 总览档（`MP_VIEW.z<1.6`）只画省名：`mpOverviewLayout` 以当前视口坐标做贪心矩形避让（pick/here/省会优先），放不下时按方向偏移并画 `.mp-lead` 引线；省会名、资源徽章、工程角标在缩放 ≥1.6（`mp-detail`）恢复显示。
  - 「你在这里」「所选省」标签框按名宽预留（here 框向右 72/向下 44 viewBox 单位），修复压字；截图 `_dev/shots/nat-32.png`、`nat-zoom.png` 复核干净。
- 企业地图定位（REQ-M10 验收通过）：`HX.macro.locate` 按企业 city/county/town 定层，drill.js 画 `.gd-entpin` 企业钉＋企业名，同时只留 1 枚、离开地图即清除；`probe-entmap.mjs` ALL OK（定位层正确、钉 1 枚、名字同企业、data-mx 有值、离开无残留、errors 0）。
- 32 省数据尺度（`src/world/hx32.js`）：同县各镇原先按人口平摊 GDP，人均财力几乎一样，转移支付无收无支；改为「人口 × 确定性因子（镇名哈希 0.72–1.34）」后按全县 GDP 归一，县 GDP 不变、镇间人均拉开真实差距；`test-transfer` 10/10（省/市/县/镇四层均有 in/out/pay/recv）。
- 旧档续跑测试修正（`_dev/test-phase8.mjs`）：无人值守长跑可能自己走到「两年不称职」终局；旧档（阶段 3 之前）本无终局与连降计数，迁移时按旧档口径剥掉 `ended/demoteCount` 再读档续跑，`test-phase8` 10/10（from 22 → to 24、annals 10、gz 28、errs 0）。
- 回归（本次实跑）：test-economy 16/16、test-phase2 7/7、test-phase4 18/18、test-phase5 12/12、test-phase6 9/9、test-phase8 10/10、test-phase10 14/14、test-phase12 7/7、test-fac 17/17、test-transfer 10/10、test-projaward 19/19、test-biznpc 16/16、test-chains 19/19、test-dynamics 18/18、test-v9integration 5/5；probe-entmap ALL OK、probe-v8drill ALL OK。

### 2.13 补记（文案与界面修补）
- 乱码：`{NAME}/{NPC_AGE}/{TITLE}` 字面量出现在事件弹窗——根因是 readyPack 未走自定义 bind，已修；probe-v9text 断言通过。
- 制服术语：「肩章无星」改「素色无饰」；全仓库不再出现该词。
- 人物档案弹窗：先开口一句话移到身份区下方，不再是接触区最底的一段孤引文；档案编号 NaN 修复（HX-14459）。
- 事件弹窗：去掉与事件现场图重复的第二张往事图，只留一张。
- 来路牌面：去掉划叉灰格与甲乙丙丁编号，对不上的收进一行注记并去掉重复冠名。
- 验证：probe-v9text ALL OK、probe-v9story 17/17、probe-v9politics 7/7、audit-v9copy ALL OK。
