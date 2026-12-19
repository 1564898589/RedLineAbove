# 美术资产包 · 资产登记（art-assets 分支）

> 用途：为 32 省世界（东澜共和国）的省域地图/下钻屏补齐按"省域类型"取景的实景照片，替换旧十省 `PROV_SCENE` 死映射。
> 全部图片为 ImageGen 生成（source:"aigen"，license:"project"），1792×1024 原图裁切缩放为 640×360 JPG（16:9，与现有 102 张场景库同一规格）。
> 媒体已登记进 `src/data/scenes.js` 的 `HX_SCENE_LIB`（A2 节，26 条，cat:"region"，use:["map","province"]，cond 与 v2 `TRAITS` key 同名）。

## 包 1 · 省域类型场景（26 张）

| trait key | v2 TRAITS label | 图片 id | 画面 |
|---|---|---|---|
| metro | 大都市 | prov-metro-a / prov-metro-b | 都会 CBD 天际线 / 商务区林荫大道 |
| coastal_mfg | 沿海制造业地区 | prov-coastalmfg-a / prov-coastalmfg-b | 沿海工业园区厂房 / 电子装配车间 |
| port_trade | 港口贸易地区 | prov-porttrade-a / prov-porttrade-b | 集装箱码头航拍 / 保税物流场站 |
| logi | 内陆物流枢纽 | prov-logi-a / prov-logi-b | 铁路货运枢纽 / 快递分拣中心 |
| tech | 科技创新城市 | prov-tech-a / prov-tech-b | 科创园区湖景楼群 / 洁净实验室 |
| heavy | 重工业基地 | prov-heavy-a / prov-heavy-b | 高炉钢厂暮色 / 重型机械车间 |
| energy | 能源资源型地区 | prov-energy-a / prov-energy-b | 火电厂冷却塔 / 风电+光伏基地 |
| agri | 农业主产区 | prov-agri-a / prov-agri-b | 平原农田航拍 / 大棚合作社采收 |
| eco | 山区生态保护区 | prov-eco-a / prov-eco-b | 山地森林云海溪流 / 湿地保护区 |
| tourism | 旅游城市 | prov-tourism-a / prov-tourism-b | 江南水乡古镇 / 山岳景区游客中心 |
| outflow | 人口外流老龄化地区 | prov-outflow-a / prov-outflow-b | 山区空心村 / 县城车站外出务工 |
| rich | 财政富裕地区 | prov-rich-a / prov-rich-b | 商业中心蓝调夜景 / 富裕新区园区 |
| transfer | 转移支付依赖地区 | prov-transfer-a / prov-transfer-b | 山区县城主街 / 新修盘山公路与学校 |

文件：`assets/scenes/prov-<trait>-a.jpg` / `prov-<trait>-b.jpg`（26 张，共约 1.7 MB）。
注册表条目：`src/data/scenes.js` 内 `/* —— A2 省域产业类型场景 —— */` 段，字段与旧条目一致（region:null，industry/ptype 按画面对应，cond= trait key）。

## 接线建议（给主线合入方）

1. 合入本分支的 `assets/scenes/prov-*.jpg` 26 张与 `src/data/scenes.js` 的 A2 段 26 条（直接 `git cherry-pick` 本分支提交，或逐文件复制；`index.html` **未**在本分支重建，避免与主线冲突）。
2. `src/ui/scenes.js` 增加按省域类型取景：
   ```js
   var TRAIT_SCENE = { metro:"prov-metro", coastal_mfg:"prov-coastalmfg", port_trade:"prov-porttrade",
     logi:"prov-logi", tech:"prov-tech", heavy:"prov-heavy", energy:"prov-energy", agri:"prov-agri",
     eco:"prov-eco", tourism:"prov-tourism", outflow:"prov-outflow", rich:"prov-rich", transfer:"prov-transfer" };
   ```
   省域（省/直辖市）级 `forRegion(sel)`：优先取该省 `trait`（v2 world.js 省份对象字段 `trait`、`traitLabel`）→ `TRAIT_SCENE[trait] + (hash(省名或省 id)%2 ? "-b" : "-a")`；无 trait 字段时回退旧 `PROV_SCENE` / `prov-inland`。市/县/镇/村级取景保持原规则不变。
3. 合并后 `node _dev/build.mjs` 重建 `index.html`，跑 `probe-v9assets.mjs`（selfTest 会核 w=640/h=360/tags 非空）与 32 省地图截图。

## 本地验证（art worktree 内，未提交 index.html）

- `node _dev/build.mjs`（21 模块）→ 临时构建产物 `index.html`；本地静态服（8780 端口，8770 被占用未动）跑 `probe-v9assets.mjs`：**V9ASSETS ALL OK (40)**，`registry selfTest ok total=128`（region 43），`scene files exist {missing:[],extra:[]}`，0 console 错误。
- 验证后已还原 `index.html`，本分支只提交 26 张 jpg + `src/data/scenes.js` A2 段 + 本文件。

## 未做 / 后续可选包

- V9 叙事事件现场大图（深夜、忏悔、追悼、重逢、公开检讨、故地重游、初次上任等）——尚未开工，待主线事件渲染接线方式确认后按同规格补。
- 旧照片时间线 / 回忆录配图、肖像扩充（更多脸型、三档同脸）——尚未开工。
