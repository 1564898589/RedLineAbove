# 《红线之上》实现台账（IMPLEMENTATION）

> 依据：V10.0 总控令第六章（需求↔代码双向追踪）、第十章（视觉资产专项验收）。
> 配合 [_dev/REQUIREMENTS.md](./REQUIREMENTS.md) 使用：本文件回答「每个需求落在哪段代码、每段新代码服务哪条需求」。
> 版本基线：0.18.55「全量村级」　更新：2026-12-18

## 一、工程总览

- 交付物：`index.html`（单文件、零依赖、可离线双击）＋ 外置素材目录 `assets/scenes/`（102 张）、`portraits/`（60 张，三档年龄链）。
- 构建链：`node _dev/build.mjs` 把 `src/` 下 12 个模块按清单顺序内联进 index.html 的 `<script id="hx-modules-begin">` 与 `<script id="hx-modules-end">` 之间；
  重复执行幂等；当前输出「12 个模块内联，模块代码 610.1 KB，index.html 现 5.15 MB」。
- 测试链：`node _dev/cdp.mjs _dev/<suite>.mjs`（无头 Chrome，1600×1000，真实 GPU 路径；`_dev/cdp.mjs` 驱动，模块导出 `page` 对象）。

| # | 模块 | 行数 | 全局入口 | 职责 | 需求编号 |
|---|---|---|---|---|---|
| 1 | src/data/geo_base.js | 6 | `HX_GEO` | 真实海岸线/湖泊/河流/山影/高程底图数据 | REQ-M01、M08 |
| 2 | src/data/scenes.js | 130 | `HX_SCENE_LIB` | 102 条场景资产注册表（id/cat/use/region/industry/ptype/cond/w/h/source/license） | REQ-V9-12、U09 |
| 3 | src/world/map.js | 1409 | `（index 内）` | 全国地图引擎：绘制/缩放/拖动/五图层/搜索/定地图 | REQ-M01、M03、M04、M12、M17、M18 |
| 4 | src/world/drill.js | 987 | `HX.drill` | 五级真地图下钻（0.18.55 扩到村/社区 d=4）：裁切/剖分/地形栅格/城廓街巷/路网/城标/聚落/邻域/图饰/标注避让/工具条/事件 | REQ-M02、M05、M08、M09、M11、M14、M15、M22、M23、C05、C02 |
| 4b | src/world/village.js | 289 | `HX.village` | 全量村级（确定性村/社区：人口/户数/耕地/集体经济/产业/档次/设施/项目/党员两委）与自检 | REQ-C05、C02、M22、V8-4 |
| 5 | src/world/transport.js | 650 | `HX.transport` | 交通网络（111 节点/157 边/六类边）、Dijkstra 通行时间、三条枢纽物流成本、线性工程挂线与通车回写、沿线经济年推进、省级下钻叠加绘制、地图屏交通网络面板、自检 | REQ-M06、M07、M16、M21、V8-4、V10-10（第 14 类） |
| 6 | src/world/admin.js | 857 | `HX.admin` | 批办六节点闭环＋14 路线本职要务＋政务运行屏 | REQ-G08、G09、F09 |
| 7 | src/economy/economy.js | 457 | `HX.economy` | 省级经济账本/企业池/年度结算 | REQ-A05、A09、C04、C06、D01–D07、D11、E04 |
| 8 | src/world/dynamics.js | 1043 | `HX.dyn` | NPC 自主演化、派系、记忆、关系 | REQ-A02、A10、A11、E03、E06、F01–F11 |
| 9 | src/events/chains.js | 343 | `HX.chain` | 事件链：条件/冷却/配额/多阶段/延迟后果 | REQ-A14、G02、G03、G04、E06 |
| 10 | src/ui/scenes.js | 508 | `HX.assets`、`HX_SCENES` | 视觉资产取用唯一入口（素材库/横幅/规则匹配/企业详情屏/设施与项目图） | REQ-V9-01–14、U09 |
| 11 | src/ui/portraits.js | 260 | `HX.portraits` | 三档年龄链图库（18 链＋6 单档／60 张）、档位取像、缓存 root 随龄换档、玩家选像随龄、旧档迁移 | REQ-P01–P09、V9-01 |

主逻辑仍在 `index.html`（约 8 万行，历次阶段共同构成）；新系统一律以「模块＋钩子」方式接入，不在旧函数体内大面积改写（REQ-V10-07）。

## 二、模块接口（摘要；详见 `_dev/模块接口说明.md`）

| 模块 | 导出 | 主要方法/字段 |
|---|---|---|
| HX.assets | 对象 | `LIB / byId / list / url / img / banner / forRegion / regionBanner / forOffice / officeBanner / forMeeting / meetBanner / forIndustry / entScene / forProject / projectThumb / forEvent / eventBanner / newsImg / economyBanner / archiveBanner / forFacility / facThumb / openEnt / closeEnt / findEnt / entScreenHtml / startRibbon / stats / selfTest` |
| HX.portraits | 对象 | `LIB / pickId / profileOfNpc / playerPick / pickPor / pickGender / pickerHtml / npcPortraitHtml / npcFaceHtml / officialPortraitHtml` 等 |
| HX.village | 对象 | `forTown / itemsFor / find / selfTest`；`HX_DEBUG.village()` 返回 `{ok,name:"全量村级",flags}` |
| HX.drill | 对象 | `partition / geoCells / parentOf / cells / render / view / zoom / reset / setLayer / down / move / up；0.18.54 渲染层 terrainRaster / overlayParts / placeLabels / furnHtml / siblingCells / applyView` |
| HX.transport | 对象 | `ensure / graphOf / base / cityPos / nodeId / capId / timeBetween / logiOfGraph / recomputeLogi / attachProject / onProjectDone / lines / yearTick / mapOverlaySvg / screenHtml / selfTest / modeName / speed / freight / baseRail / hubs`；`HX_DEBUG.transport()` 返回 `{ok,name:"交通网络",flags}` |
| HX.admin | 对象 | `boot / ensure / tick / ask / reply / handle / supervise / feedback / appoint / meet / tasks / taskDone / tally`（按 admin.js 导出表为准） |
| HX.economy | 对象 | 省级账本结算、企业池、资源乘数、转移支付钩子 |
| HX.dyn | 对象 | NPC 年度演化、派系、记忆、关系网 |
| HX.chain | 对象 | 事件链选取与推进 |

## 三、需求 → 代码追踪（按领域）

| 需求组 | 关键代码位置 | 说明 |
|---|---|---|
| REQ-A/B/C（定位·模块化·世界状态） | `index.html` 全局状态与存档表；`src/world/admin.js`、`src/world/drill.js`、`_dev/build.mjs` | 模块经 `_dev/build.mjs` 清单内联；`renderInto` 分派新屏 |
| REQ-M01–M18（地图） | `src/world/map.js`、`src/world/drill.js`、`src/world/transport.js`、`src/data/geo_base.js`、index.html `mapScreenHtml` / 定地图 | 0.18.47 引擎；0.18.50 四层下钻；0.18.51 下钻实景横幅；0.18.52 省级下钻交通叠加＋地图屏交通网络面板（M06 部分、M07/M16 完成）；0.18.54 舆图详绘（地形栅格/城廓街巷/路网示意/聚落/图饰/标注避让，三图层复用）；0.18.55 全量村级（d=4 村/社区层，HX.village 确定生成） |
| REQ-M19–M22（项目与设施） | index.html `projectCardHtml`、`facPanelHtml`、`hxFacDoneAt`；`src/world/drill.js` 压格角标；`src/world/transport.js` `attachProject/onProjectDone` | 完工后入辖区家当并改地图角标；rail/hwy 线性工程挂线、通车接入路网 |
| REQ-M23（舆图详绘） | `src/world/drill.js`（terrainRaster / overlayParts / placeLabels / furnHtml / siblingCells / applyView / zoom）、index.html 样式 `.gd-urban/.gd-street/.gd-road/.gd-road-case/.gd-sym-*/.gd-vil-*/.gd-furn/.gd-scale-*/.gd-north-*/.gd-ctx-lbl` | 0.18.54 下钻地图写实化：地形晕渲＋等高线、建成区城廓与街巷、同层路网（MST 示意）、四级城标、乡村聚落、邻域虚线界与邻名、比例尺/指北针、标注贪心避让 |
| REQ-C05/C02/M22（全量村级） | `src/world/village.js`（forTown/itemsFor/find/selfTest）、`src/world/drill.js`（d=4 剖分/据点/驻地街巷/邻镇参照/真实村名聚落）、`src/world/map.js`（village 视图态/mapGoVillage/mapEnterVillage/面包屑/图签/镇层进村按钮/村层总览与村情页）、index.html 样式 `.vil-*`/`.gd-road.d4`/`.gd-sym-vil`/`[data-d="4"]` | 0.18.55 五级下钻到村（社区）：全量 1,320 乡级单位可摊村，村情 22 字段＋设施＋项目 |
| REQ-D/E（经济·动态） | `src/economy/economy.js`、`src/world/dynamics.js` | 分省账本、企业池、NPC/派系演化 |
| REQ-F/G（人物·政治·叙事） | `src/world/dynamics.js`、`src/events/chains.js`、`src/world/admin.js`、index.html 人物档案/关系网/邸报 | 批办闭环 0.18.49 |
| REQ-S（存档） | index.html `SAVE_DEFAULTS` / `SAVE_PASSED` / `cloneDefault` / `save` / `continueGame` | 新字段：`admin`、`porPick`、`hxPortraitProfiles`、`hxFacSplits`、`reportRegistry`、`noticeRegistry`、`transport` |
| REQ-U（UI） | index.html 样式表（冷灰画布/白卡/靛蓝；`v8rise`/`v8fade`） | 0.18.48「清风桌面」 |
| REQ-P（肖像） | `src/ui/portraits.js`、`portraits/*.jpg`、index.html 入局第 4 步 `pickerHtml` | 0.18.51 起接入 |
| REQ-V9（视觉资产） | `src/data/scenes.js`、`src/ui/scenes.js`、`assets/scenes/*.jpg`、index.html 13 处钩子 | 见 §五 映射表 |

## 四、代码 → 需求反向追踪（0.18.50–0.18.55 新增/改动）

| 文件·改动点 | 服务的需求 | 验证 |
|---|---|---|
| `src/world/drill.js` `innerPoint()`、`diagram()`、`FACT` 重试循环 | REQ-M02、M05、C02（剖分缺格修复） | probe-v8drill ALL OK |
| `src/world/drill.js` `partition()` 权重随经济体量 | REQ-M14、M15 | probe-v8drill COVER 断言 |
| `src/data/scenes.js` `HX_SCENE_LIB` 102 条 | REQ-V9-12、U09 | probe-v9assets 1 |
| `src/ui/scenes.js` `forOffice/officeBanner/tierOfPlace/officePlace` | REQ-V9-03 | probe-v9assets 6b（office） |
| `src/ui/scenes.js` `forProject` rail 细分（rail-hsr / rail-bridge / rail-station） | REQ-V9-06 | probe-v9assets 6b |
| `src/ui/scenes.js` `forFacility` FAC_KEY_SCENE 按层级 | REQ-V9-07 | probe-v9assets 6b、shot-v9fac |
| `src/ui/scenes.js` `EV_RULES` 新增 6 条＋fallback 层级＋`newsImg` press-hall | REQ-V9-08 | probe-v9assets 6–6b |
| `src/ui/scenes.js` `economyBanner()` / `archiveBanner()` | REQ-V9-02、V9-12 | shot-v9fac |
| `src/ui/scenes.js` `facThumb()`、CSS `.fac-thumb/.fac-cover` | REQ-V9-07 | shot-v9fac（3 缩略图、8 封面全载） |
| index.html `economyHtml`（cap-cbd 横幅）、`dossierScreenHtml`（archive-room 横幅）、`facPanelHtml`（缩略图/封面） | REQ-V9-07、V9-12 | shot-v9fac |
| `src/ui/portraits.js` 全模块（CHAIN/ROOTS/tierOf/pickId/playerPick/profileOfNpc/pickerHtml/npcPortraitHtml/npcFaceHtml/officialPortraitHtml）；0.18.53 三档年龄链重写 | REQ-P01–P09、V9-01 | test-phase9 15/15、probe-v9assets 37 OK、shot-portraits |
| `src/ui/portraits.js` `CHAIN`（18 条 root→{y,m,o}）＋`tierOf`（≤37/38–54/≥55）＋`pickId` 只在该档池选 | REQ-P03、P06 | test-phase9 档位严格（354 抽样 badTier 0）、全体 NPC 档位吻合 |
| `src/ui/portraits.js` `profileOfNpc` 缓存 {por,root,age0} 并按当前年龄取档；旧 `{por}` 迁移；`playerPick` 按 `G.age` 取同链档 | REQ-P02、P03、P01 | test-phase9 随龄换档（29→46→64）、旧档迁移、玩家 m05→m05_2→m05_3、读档不变 |
| index.html 入局第 4 步 picker、`startGame` 写 `G.porPick`、SAVE_DEFAULTS 字段 | REQ-P01、P02 | probe-v9assets 3–4、10 |
| `src/world/transport.js` `buildBase()`（十省节点＋首都节点＋六类边 111/157）＋`cityPos()` 补首都、`cityNamesOf()` | REQ-M06、M07、C01、C02、V8-4 | probe-v8transport BOOT（nodes 111/edges 157/kinds 六类/miss []/selftest []） |
| `src/world/transport.js` `graphOf()`（缓存路网＋已建线路边）、`dijkstra/dijkstraAll/timeBetweenG/timeBetween` | REQ-M16、V8-4 | probe-v8transport BOOT time0 93；CHAIN 通行时间 66→25 |
| `src/world/transport.js` `logiOfGraph/recomputeLogi`（三枢纽物流成本、省/市聚合、企业 `logiCost/logiSaved`） | REQ-M16、V8-4、V10-10 #14 | probe-v8transport CHAIN 物流 −20.8 元/吨；YEAR 企业 logiSaved 20.8 |
| `src/world/transport.js` `attachProject`（rail→hsr / hwy→expr，自动挑改善走廊）、`onProjectDone`（建线入网、重算物流） | REQ-M21、M07、V8-4 | probe-v8transport LINE（郑原—川阳高铁 104 km 2 站）、CHAIN 竣工通车 |
| `src/world/transport.js` `lines()`、`yearTick()`（沿线两省 GDP 每年 +0.5%，4 年） | REQ-V8-4、V10-10 #14 | probe-v8transport YEAR（applied=2×4、第 5 年 0、ratio 1.020、effectN 4） |
| `src/world/transport.js` `mapOverlaySvg()`（仅 d===1：既有铁路棕虚线、已建实线、在建虚线、两端 `.gd-station`）＋`src/world/drill.js` render 内钩子 | REQ-M07、M16、M06 | probe-v8transport LINE/CHAIN/UI；shot-v8transport OVERLAY {lines:3,built:1,stations:2} |
| `src/world/transport.js` `screenHtml()`（地图屏「交通网络」面板）＋`index.html mapScreenHtml` d===0 与下钻两支插入 | REQ-M16、M21、V8-4 | probe-v8transport UI（screenHtml/openScreen map 均含交通网络，ovf 0）；shot-v8transport 面板截图 |
| `index.html` 钩子：`startGame`→ensure、`projNew`→attachProject、`finishProject`→onProjectDone、`economyYearTick`→yearTick、SAVE_DEFAULTS.transport、HX_DEBUG.transport | REQ-V8-4、V10-10 #14、REQ-B06 | probe-v8transport 12 组 ALL OK；SAVE 往返一致 |
| `_dev/smoke2.mjs` 11 年自动局改为 12 段（每段 11 个月）分期驱动，语义不变 | REQ-V10-13（测试稳定性） | 见测试报告 V8-4 节 |
| `src/world/drill.js` `terrainRaster()` 高程栅格＋分层设色＋晕渲（lit 0.78–1.18）＋8 档等高线（计曲线加深），同父级缓存 `TR` 上限 20 条 | REQ-M23、M01、M08 | probe-v8drill ELEM（hillJpg true）；shot-v8drill v8drill-terrain.png |
| `src/world/drill.js` `overlayParts()` 城廓 blob＋街巷、同层路网（同父级 MST，`.gd-road`/`.gd-road-case`）、四级城标、聚落点（d3 每镇 3–8 个、d2 每县 1–2 个，放大 ≥1.5× 显村名） | REQ-M23、M22 | probe-v8drill ELEM（urb 10/sym 10/street 10/road 1/roadCase 1/vil 60，vshow 60/vback 0）；shot-v8drill v8drill-d3-zoom.png |
| `src/world/drill.js` `placeLabels()` 12 候选位贪心避让（图框/城标/比例尺/指北针障碍）；`furnHtml()` 比例尺与指北针；`siblingCells()` 邻域虚线界与反向缩放邻名；`applyView()` 反缩放组含 `.gd-ctx-lbl`；svg `data-d` 尺寸分档（d3 名 11.8px/副 8.8px） | REQ-M23、M09 | probe-v8drill ELEM（mx 0、ovN 0、ovS 0、sib 11、lbl 11、ch0 21→ch1 22）；L3 fs 11.8px |
| index.html 样式 `.gd-ctx .mp-land/.mp-river/.mp-lake/.gd-ctx-bord`、`.gd-cell/.gd-sel/.gd-par-bord/.gd-ctx-sib/.gd-ctx-lbl/.gd-street` 恒宽描边（non-scaling-stroke）＋ `#gd-map-svg[data-d="3"]` 标注字号；GAME_VERSION 0.18.54＋PATCHNOTES「舆图详绘」 | REQ-M23、M09 | probe-v8drill ELEM（rivNS true）；shot-v8drill 7 图 |
| `src/world/village.js` 新增 `HX.village`（forTown/itemsFor/find/selfTest，LRU 缓存 240 镇＋静态人口表 48 县）；`_dev/build.mjs` MODULES 增 world/village.js（12 模块） | REQ-C05、C02 | probe-v8village SELFTEST/DET/SWEEP（1,320 乡级 12,562 村，bad 0） |
| `src/world/drill.js` d=4：geoCells/cells/parentOf/staticItems 接村；overlayParts 村层据点与驻地街巷（street 1）、`.gd-road.d4`；siblingCells 9 邻镇；d3 聚落点改真实村名（60 点） | REQ-C05、C02、M22 | probe-v8village D4（cells 10/lbls 10/sib 9/roadD4 1/vilDot 0）、D3NAMES 60/60 |
| `src/world/map.js` village 视图态、mapGoVillage/mapEnterVillage/mapUp 村层退镇、mapLayer/mapCrumb/mapFileIdx（乡字）、mapNodeHtml 镇层「进村看看」＋村层总览/村情页、pdSelfName(4) 空、pdMarkAssets 跳过 d>3；`src/ui/scenes.js` regionBanner 识别村（社区） | REQ-C05、C02、M22 | probe-v8village TOWN/VPICK/BACK/SHAPE；shot-v8village 6 图 |
| `_dev/probe-v8drill.mjs` 新增 6b ELEM 舆图要素组（共 12 组）；`_dev/shot-v8drill.mjs` 增 d3-zoom 截图；`_dev/probe-v8transport.mjs` 版本断言改为与 GAME_VERSION 动态比对 | REQ-M23、M09、V10-13 | V8DRILL ALL OK errors 0；probe-v8transport ALL OK |

## 五、视觉资产使用位置映射表（V10 第十章专项）

> 判定口径：不是「有文件」，而是「游戏内有一个函数按规则会取到它，且有探针/截图证明」。102 个场景 ID 全部有取用路径，0 张孤图。

### 5.1 场景（102 张，`assets/scenes/<id>.jpg`，640×360）

| 分类 | ID 列表 | 取用入口 / 使用位置 |
|---|---|---|
| region（17） | cap-panorama, cap-cbd, prov-coastal, prov-inland, port-city, industrial-city, resource-city, city-district, county-seat, old-town, new-town, residential, city-traffic, city-park, town-street, village-houses, farmland | `forRegion`（PROV_SCENE＋层级映射）→ 开局四格条 `startRibbon`、地图下钻横幅 `mapScreenHtml`→`regionBanner`；`cap-cbd`→经济企业页 `economyBanner` |
| gov（7） | cap-admin, township-gov, gov-nation, gov-prov, gov-city, gov-county, gov-town | `forOffice`（tierOfPlace 按单位牌子建制分档；乡镇→township-gov）→ 主界面 `officeBanner`；`cap-admin`→事件 fallback（state 级） |
| office（10） | dept-org, dept-fiscal, dept-drc, dept-discipline, office-leader, office-staff, service-hall, archive-room, press-hall, reception-room | `forOffice`（TRACK_SCENE：组织/财政/发改/纪检；rank0→office-staff；主持全面工作→office-leader）→ 主界面；`archive-room`→干部档案 `archiveBanner`；`press-hall`→邸报 `newsImg`（congress/plenum/term）＋ EV 规则（发布会）；`service-hall`→EV（政务大厅/便民）；`reception-room`→EV（会见/接待） |
| meeting（10） | meet-party, meet-gov, meet-econ, meet-org, meet-appoint, meet-project, meet-research, meet-report, meet-cadre, meet-policy | `forMeeting`（会议 key→场景）→ 会议屏 `meetBanner`；EV 规则（调研/汇报/任免/政策等） |
| industry（16） | agri-park, ent-hq, industrial-park, factory-modern, workshop-machinery, workshop-electric, line-auto, plant-energy, plant-auto, plant-electronics, plant-steel, plant-chemical, warehouse, lab, ent-construction, ent-bankrupt | `forIndustry`（行业×阶段：ENT_SCENE/规则）→ 企业详情屏 `entScreenHtml`；EV 规则（招商→ev-investment 等）；`industrial-park`→设施 plant |
| transport（19） | village-road, rail-hsr, rail-station, rail-bridge, rail-tunnel, rail-construction, highway, road-rural, city-overpass, river-bridge, metro, transit-hub, port-dock, container-yard, airport, logistics-park, power-plant, substation, reservoir | `forProject`（PROJ_RULES＋rail 细分＋done 分支＋early 分支）→ 项目卡 `projectThumb`；`forFacility`（road→village-road/road-rural/city-overpass；water→reservoir；plant→industrial-park）→ 辖区家当/建设卡 |
| livelihood（11） | rural-school, village-clinic, village-service, school, university, hospital, elderly, community, shopping-street, market, medical-care | `forFacility`（clinic→village-clinic/hospital；school→rural-school/school；care→elderly；market→market；culture→village-service/community）→ 辖区家当/建设卡；`medical-care`→EV 规则（医保/医疗） |
| event（12） | ev-signing, ev-groundbreaking, ev-completion, ev-investment, ev-renewal, ev-forum, ev-flood, ev-accident, ev-pollution, ev-livelihood, ev-policy, ev-reform | `forEvent`（EV_RULES 22＋条关键词规则，确定性、不随机）→ 事件弹窗 `eventBanner` |

### 5.2 肖像（60 张，`portraits/<root>.jpg` 青年 / `<root>_2.jpg` 中年 / `<root>_3.jpg` 老年，300×400，共 913 KB）

| 库 | ID | 使用位置 |
|---|---|---|
| 男三档链 9 条 | m01 m02 m03 m04 m05 m09 m10 m11 m12（29/46/64 岁一带，同 root 同脸） | 入局第 4 步选像（男 9 张青年档）；`profileOfNpc` 按性别＋年龄档选链并缓存 root → 干部档案、人物卡、名录/对话头像（`npcPortraitHtml` / `npcFaceHtml`）；玩家证件像/职级像（`officialPortraitHtml`）随 `G.age` 换档 |
| 女三档链 9 条 | f01 f02 f03 f04 f05 f09 f10 f11 f12 | 同上（女 9 张青年档） |
| 单档老年 6 张 | m06 m07 m08 f06 f07 f08 | 老年档池补充（55 岁及以上新登场人物可用，不参与跨档） |

## 六、测试套件索引

| 套件 | 覆盖 | 最近结果 |
|---|---|---|
| probe-v9assets.mjs | 注册表/肖像/场景规则/企业屏/地图实景/存档往返（37 断言） | V9ASSETS ALL OK (37) |
| test-phase9.mjs | 肖像三档年龄链（60 张齐备/性别与档位吻合/随龄换档/档位严格/旧档迁移/档案同源/选像 9+9/读档）15 断言 | 15/15 |
| shot-portraits.mjs | 选像（男/女）/老化展示条/玩家证件像 25→47→62 岁 5 图 | por-* errors 0 |
| test-phase10.mjs | 开局与多屏渲染 14 断言 | 14/14 |
| probe-v8transport.mjs | 路网（111/157/六类）/立项挂线/投资进度/竣工通车/通行时间/物流成本/沿线经济/存档往返/面板与叠加/自检 12 组 | ALL OK errors 0 |
| shot-v8transport.mjs | 省级下钻交通叠加＋地图屏交通网络面板 2 图 | OVERLAY lines 3/built 1/stations 2/ovf 0；errors 0 |
| probe-v8drill.mjs | 四层下钻剖分/覆盖（COVER）/工具条/角标/舆图要素（ELEM）/标注避让/邻域/放大显村名 12 组 | V8DRILL ALL OK errors 0 |
| shot-v8drill.mjs | 省/市/县三层真地图下钻＋放大 1.56× 村名＋地形图层＋窄屏 390＋入局定地图 7 图 | 逐图复核；errors 0 |
| probe-v8village.mjs | 全量村级：自检/确定性/全量扫描/镇层按钮/村层地图/选中村/标注避让/返回/真名聚落/存档形状 10 组 | V8VILLAGE ALL OK errors 0 |
| shot-v8village.mjs | 村层下钻 6 图：d3-town/d4/d4-pick/d4-panel/d4-zoom/d4-mobile | 逐图复核；errors 0 |
| probe-v8map.mjs | 全国图引擎 9 组 | OK errors 0 |
| probe-v8admin.mjs | 政务运行 11 组 | ALL OK errors 0 |
| smoke.mjs / smoke2.mjs | 全流程冒烟 / 11 年长跑 | smoke 27/27；smoke2 见测试报告 V9 节 |
| test-economy / chains / fac / projaward / transfer / biznpc / dynamics / phase2/4/5/6/7/8/12 | 各系统回归 | 全绿（见测试报告） |
| shot-v9assets / shot-v9fac / shot-screens / shot-start / shot-start-top / shot-ingame | 视觉验收截图 | 逐图复核 |

## 七、版本与公告机制

- `GAME_VERSION` / `GAME_BUILD` / `PATCHNOTES` 位于 index.html 约 42917 行起；每次改动在 `PATCHNOTES` 头部追加一版。
- 0.18.50「真地图下钻」、0.18.51「看图识地」、0.18.52「交通成网」、0.18.53「岁有其像」、0.18.54「舆图详绘」、0.18.55「全量村级」为 V8/V9 阶段版本；0.18.49「政务运行」、0.18.48「清风桌面」对应 V8-3/V8-2。

## 八、0.19.0 时代政策（2026-12-18）

### 8.1 模块与挂载
- 新模块 `src/world/policy.js`（ES5 IIFE，约 1400 行，`window.HX.policy`），`_dev/build.mjs` 将其排在 `economy/economy.js` 之后、`economy/macro.js` 之前；构建 14 模块 832.5 KB，`index.html` 5.39 MB。
- 挂载点：`startGame` 尾部 `HX.policy.boot(G)`；`continueGame` `HX.policy.ensure(G)`；`yearEnd` 在 `settleHandovers()` 后 `HX.policy.tick(G, reports)`，在换届块内 `HX.policy.termHook(G, reports)`；`renderInto` 分派 `G.screen==="policy"` → `HX.policy.screenHtml()`；`navbarHtml` 新增「时代政策」入口；`SAVE_DEFAULTS.policy` 入默认表；`HX_DEBUG.policy()` 自检；`GAME_VERSION=0.19.0` / `GAME_BUILD=2026-12-18`；PATCHNOTES 头部追加 0.19.0 公告。

### 8.2 数据结构 `G.policy`
`{v:1, terms:[], policies:{}, order:[], log:[], ops:[], history:[], lastYear:0, seq:0}`
- `terms[]`：`id/idx/startYear/endYear/absStart/absEnd/entryYear/partialEntry/leader/members/accession/themes/themeScores/policies/inherit/midReview/summary/createdAt`；
  - `leader`：`leaderProfile`（style/traits/label/bias/budgetCapShare/adjustThreshold/inheritTolerance/members）；
  - `accession`：全国加权快照（y/absY/gdp/pop/debt/rev/exp/dims/ents/entAlive/debtRatio/growth/popGrowth）；
  - `themes`：从 8 主题 `THEMES` 按真实条件打分取前 3（growth/livelihood/infra/green/safety/reform/open/aging），每项含 why/need/benefit/cost/risk/duration/exit；
  - `program`：title/background/tasks/philosophy/strategy/goals/depts/fiscal/projects/stageGoals/risks；
  - `midReview`：第 3 年结算后生成（goalAvg/budgetExec/issues/adjustments/policyRows/verdict）；`summary`：期末 verdict/achievements/shortfalls/legacy/impact/policies/继承。
- `policies[id]`：`id/name/tplId/themeId/dept/lead/via/termIdx/lag/dur/stage/budgetAlloc/spent/costs/goals/records/yearLog/regional/metrics/effectFromYear/outcome/adjustCount/pause/inherit/result/lastEval`；
  - `regional[省名]`：`status/reason/exec/spend/alloc/budgetFit/execBonus/allocMul/intensity/feedback/lastFbYear/lastPlanYear/lastAdjYear/plan`；
  - `goals[]`：基准/目标/额外增量/`baseYear/planYears/trend`，按“剔除自然趋势后的超额”计进度（GDP 趋势 6%/年，七维趋势按维度基准 1.35–2.98 分/年；债务率按相对接任压降上限 0.85 计）。
- 20 个政策模板 `TPL`（含滞后 lag 1–4 年、部门、风险、冲突、关联、项目、收益/代价），8 个主题 `THEMES`。

### 8.3 年度 tick 与幂等
- `P.lastYear===G.year` 直接返回；活跃政策按省份分配计划（人口×需求系数×预算力度×强度）、受省财政收入 7.5% 上限约束；结合财政质量、债务率、执行力、±5% 噪声与玩家反馈加成，判定 complete/partial/delayed/adjusted/paused/pending，原因字符串带真实数字；
- 支出写入 `row.ledger.queueSpend`（随后由 `fiscalOf` 计入支出并清零，Y1 断言政策支出合计与省 queueSpend 合计精确相等）；
- `p.age>p.lag` 才设 `effectFromYear=G.year`（=createdYear+lag+1），按 `0.55+0.45*(age-lag)/(dur-lag)` ramp 与执行率、冲突系数作用到七维/人口/GDP/债务；玩家所在省另按 0.45 系数写 `G.local`；
- 失败规则：连续低执行按领导者调整阈值转调整，二次不达标或容忍度低则暂停；`age>=dur && 达成且全部目标达成` 才提前收官；
- 第 3 年届中评估（问题/调整/结论）；期末 `closeTerm` 形成总结与遗留问题；换届 `openTerm` 对上届未完结政策逐项决定 continue/adjust/pause/terminate 并写回上届 `summary.impact`。

### 8.4 玩家参与
- 权限按 `ROLES[G.rank].tier` 映射 5 级（乡镇县区/地市/省/部委/国家），`OP_REQ`：feedback1、localPlan2、adjustProv3、proposeAdjust/proposeNew4、pause/terminate/resume5；越级返回「权限不足：…」并写 ops；合法操作写记录并影响区域执行参数或政策阶段。

### 8.5 界面
- 十块：本届总览（接任底账/领导特质/主题/接续/历史）、时代主题（8 主题分与 why）、施政目标（超额进度条/目标）、政策清单（届次 tab/查看）、政策详情（背景/目标/预算/收益代价/调整退出/关联冲突/生命周期记录/省级执行/操作按钮/未解锁说明/归档提示）、区域执行地图（SVG 省域按状态着色+图例+原因列表+选省明细）、预算执行（财政容量/承诺占比/政策表/部门分工/项目）、风险、中期评估、政策档案（历届切换/任期总结/长期影响/政策结果表）。

### 8.6 测试索引
- `_dev/probe-v8policy.mjs`（10 组）：BOOT/DET/SCREEN/OPS/Y1/LONG/ARCH/Y7/MIG/INHERIT 全 OK。
- 回归：smoke 27/27、probe-v8macro/admin/transport/village/road ALL OK、test-phase10 14/14、test-phase12 7/7。

### 8.7 数据可视化与第七章补强（2026-12-18）
- 可视化全部内嵌 SVG（policy.js 内 `vizRadar/vizSpark/vizRankBars/vizGauge/vizDonut/vizBudgetBars`）：总览七维雷达（接任 vs 当前/任末）＋七维差值卡、任内 GDP/财政收入/人口/债务率走势小图；时代主题必要度横向条形＋排序依据；施政目标与单项政策目标环形仪表；预算执行政策累计计划/到位对比图＋部门预算占比环形图；中期评估结论环形图＋平均进度/到位率仪表；区域执行地图保留。
- `buildProgram` 新增 `legacyOf` → `program.legacyRead`（在建/完工项目、已竣工/在建设施、上届政策地方反馈次数与涉及政策数、上届领导/换任、接任短板两项），写入纲领背景文字与「交接任务」；`closeTerm` 新增 `summary.stocks` 并写入 `summary.impact` 离任移交存量。
- `refreshProgram` 为每个部门生成年度计划 `dept.planTxt` 并在预算卡部门分工显示；`tick` 为每项活跃政策写 `p.lastTransmit`（年度预算到位→重点工程数→全国人口及年度增速→首个七维目标较任初变化→民生/生态/平安分值），政策详情卡展示「传导记录」。
- 截图脚本 `_dev/shot-v8policy.mjs` 输出 6 图至 `_dev/shots/v8policy/`，无横向溢出、无 undefined/NaN。
