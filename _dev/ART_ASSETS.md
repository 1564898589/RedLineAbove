# 美术资产包 · 资产登记（art-assets 分支）

> 用途：为 32 省世界（东澜共和国）的省域地图/下钻屏补齐按"省域类型"取景的实景照片，替换旧十省 `PROV_SCENE` 死映射。
> 全部图片为 ImageGen 生成（source:"aigen"，license:"project"），1792×1024 原图按 16:9 裁切后以 lanczos 缩放为 **1280×720 JPG（q:v 2 高画质，单张约 130–400 KB，49 张共约 14 MB）**——不再降采样到 640×360，避免在放大版地图/横幅里糊。注册表 `w:1280, h:720`；`HX.assets.selfTest` 同时接受 640×360（旧 102 张）与 1280×720（本次 49 张）。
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

文件：`assets/scenes/prov-<trait>-a.jpg` / `prov-<trait>-b.jpg`（26 张，共约 7.5 MB，1280×720）。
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

## 包 2 · V9 叙事事件现场（14 张，`v9-ev-<theme>.jpg`）

对应 `src/story/core.js` THEME 的 14 个主题 key，克制文学纪实风，取图接口已加在 `src/ui/scenes.js`：

| theme | 画面 | theme | 画面 |
|---|---|---|---|
| office | 黄昏机关楼道，门内暖光与文件堆 | night | 深夜办公室台灯、摊开的文件、冷茶 |
| meeting | 空会议室长桌、搪瓷茶杯 | funeral | 追思厅白菊与挽带（无遗像人脸） |
| field | 县城早市街巷，干部夹着本子走访 | reunion | 老茶馆木窗、两只盖碗茶冒着热气 |
| village | 雨后山村院坝、炊烟与远山 | memory | 旧相册、旧信捆、钢笔与老花镜 |
| factory | 车间旁的图纸桌与安全帽 | policy | 深夜桌上文件（红头模糊不可读）、钢笔老花镜 |
| disaster | 雨夜堤坝沙袋抢险、头灯暖光 | town | 落日下新区塔吊与未完工楼盘 |
| home | 老家属楼夜里的餐桌与暖灯 | street | 清晨老街早点摊蒸笼热气 |

取图：`HX.assets.storyScene(ev)` → id；`HX.assets.storyBanner(ev)` → `<figure>` 横幅（h:170，cls:hxa-story），theme 不认识时回退 `ev-policy`。

## 包 3 · 回忆录九章旧照（9 张，`mem-ch1..9.jpg`）

对应 `src/story/memoir.js` CHAPTERS 1–9（初入仕途 / 基层历练 / 第一次重大改革 / 政治风波 / 主政一方 / 时代转折 / 权力与责任 / 离任与交接 / 晚年回望），早期胶片褪色质感、轻微颗粒：
ch1 青年背影站在县委旧楼前 · ch2 雨后乡间土路与自行车 · ch3 红头文件夹与钢笔的签字桌 · ch4 暮色里散着文件的空会议室 · ch5 江城跨河大桥航拍 · ch6 旧砖厂房与新建玻璃展馆 · ch7 深夜顶楼办公室（只亮一盏台灯）· ch8 清空的办公桌、纸箱与一串钥匙 · ch9 秋日湖边木椅上的白发背影。
取图：`HX.assets.memoirImg(n)` → `<img>` 片段（n=1..9，越界返回空）。

## 接线建议（V9 事件 / 回忆录，2 行）

1. `src/story/core.js` `decorateEventHtml(h, ev)`：现有 `funeral/reunion` 专属卡保留；其余主题在 `var banner = "";` 之后补
   `if (!banner && HX.assets && HX.assets.storyBanner) banner = HX.assets.storyBanner(ev);`
2. `src/story/memoir.js` `screenHtml()` 的章节循环里，在 `.v9-ch-head` 内插入
   `'<div class="v9-ch-photo" style="height:96px;border-radius:8px;overflow:hidden;margin:6px 0;background:#E7E2D6">'+HX.assets.memoirImg(c.n)+'</div>'`
   （样式类可放进 memoir 的注入 CSS：`.v9-ch-photo .hxa-img{width:100%;height:100%;object-fit:cover;display:block}`）。

## 本地验证（art worktree，未提交 index.html）

- 包 2/3：`node _dev/build.mjs` 后跑 `_dev/probe-art-assets.mjs`：**ARTASSETS ALL OK (9)**（selfTest ok total=151；scene files 与注册表一一对应 missing/extra 均空；49 个新 id（26 省域 + 14 事件 + 9 回忆录）全部登记且 w=1280/h=720；V9_SCENE 14 主题齐全；storyBanner/memoirImg 返回正确；49 张新图经 HTTP 全部真实加载成功；0 console 错误）；回归 `probe-v9assets` 40 项 ALL OK。
- 2026-12-19 画质升级：49 张原图（`vibe_images/*.png` 1792×1024）重新 `crop=1792:1008:0:8,scale=1280:720:flags=lanczos -q:v 2` 导出，替换原 640×360 版本；注册表 49 条改 `w:1280,h:720`；selfTest 双尺寸兼容；`probe-art-assets` 新增“49 new entries registered 1280x720”断言，9 项全绿。注意：FFmpeg 老版本可能出现 `crop: Invalid too big` 的报错——`1008` 高度用 `1080-72` 方式重算，勿手输错。
- 验证端口 8780（8770 被占，未动）；验证后还原 `index.html`。

## 未做 / 后续可选包

- 肖像扩充（更多脸型、三档同脸）——需先与 opencode 确认肖像命名与 CHAIN 结构再补。
- 32 省地图专有底纹/图例素材——待地图渲染方案定型后按需补。

## 包 4 · 程序生成矢量资产（0.21.0「世界扩容」，不占图片额度）

- 生成器：`src/world/intl_art.js`（`HX.intlArt`），零依赖、零外链，运行时生成并缓存为 data URI。
- 国旗 33 面：`flagSvg(id)` 320×200，18 种版式（三横、三竖、两横、两竖、浅底、横带、canton、山形、十字、斜十字、宽条、镶边、四分、三角、横分、竖分、圆形）× 27 种徽记（五角星、七星、太阳、月亮、齿轮、麦穗、船锚、鲸、树、雪、环、山、轮、冠、塔、船、鹤、火、菱、钥匙、桥、莲、象、剑、叶、波、无）。`selfTest` 断言逐国不雷同；接近现实国旗的配色已改（曦和、洛迦、梵河、冰岬、临汉、金象）。
- 首都图 23 张：`capitalSvg(id)` 1280×720 扁平矢量天际线，按国家时段配天空，按出口结构加地标（科技＝玻璃高楼与环形地标，能源＝油罐与井架，农业＝田野与谷仓，制造＝厂房与烟囱，服务＝金融楼与港口吊机），单张 4.7–6.2KB。覆盖 23 个没有实景图的国家；原有 10 国首都实景（`assets/scenes/intl-cap-<id>.jpg`）保留并用。
- 场景库登记：`src/data/scenes.js` 末尾自动登记 `intl-cap-<id>`（`source:"svg"`），场景库共 193 条；`src/ui/scenes.js` 按 `source:"svg"` 走矢量输出，并自动插入「国名／简称／首都 → 首都图」配图规则。
- 验证：`_dev/probe-intl.mjs` 美术段 4/4；`_dev/probe-v9assets.mjs`「svg scenes render as inline data URI」。
- 后续可选：其余没有实景的省域／事件场景也可用同一套矢量办法补齐；各国首领肖像是下一块缺口。

## 包 5 · 程序生成矢量资产：结局专属画面（0.23.0「结局画面」，不占图片额度）

- 生成器：`src/world/ending_art.js`（`HX.endArt`），零依赖、零外链、零请求，运行时生成内联 SVG；`endingHtml()` 顶部经 `HX.endArt.html(G.ended, G)` 接入。
- 画面族 8 个、覆盖 25 种结局：`peak` 权力巅峰（supreme/head/peak/charter_king）、`fall` 红线之后（fall/purge/retire_invest/martyr）、`retire` 退场（retire/step_back/step_down/flatline/sidelined/sideline_top/demote/recluse）、`reform` 改革（reformer/legacy/whistle）、`develop` 上行（top/sea）、`people` 人民立场（people/revere）、`death` 燃尽（death）、`family` 家庭（family）。
- 规格：`viewBox 0 0 1200 400`（3:1），带 `width/height` 属性与 `aria-label="结局画面：族名"`；页面上宽 100%、`aspect-ratio:1200/400`，桌面约 678×226、390px 下 364×121；容器 `.eart` 带圆角与 `contain:paint`。
- 变化：天际线高低、星点、雨丝、落叶、飞鸟按（结局键 + 存档 seed + 年份）确定性生成——同档同结局一致，不同局不同；未登记结局键回落 `retire` 族。
- 画面题注：`结局画面 · 族名` + `原创矢量场景 · 随本局历程生成`。
- 验证：`_dev/probe-endart.mjs`（正式探针）9/9——25 结局全部有画面、8 族互不相同、确定性、种子变化、未知键兜底、桌面与 390px 渲染无横向溢出、无控制台异常；截图复核 `fall / peak / retire / people` 四族可辨。
- 缺口：仍为矢量场景而非手绘／AI 插画；世界地图背景、剧情插画等其它美术缺口未动（见 `_dev/TECHNICAL_DEBT.md` TD-23-1）。

## 包 6 · 外部交付第一批（0.25.0 自动探测接入，25 张，2026-12-20 到位）

> 来源：外部 AI 按 `_dev/美术出图指令_给外部AI.md` 制作，压缩包 `红线之上_美术资产第一批.zip`（25 个文件，约 3.2 MB），已解压进仓库；零改代码，由 `HX.extArt` 按约定路径自动探测上线。

| 类别 | 数量 | 路径与命名 | 规格 | 实际体积 | 接入位 |
|---|---|---|---|---|---|
| 结局专属画面 | 8 | `assets/endings/end-<族>.jpg`（death/develop/fall/family/peak/people/reform/retire） | 1280×720 | 68–233 KB | `HX.endArt` 自动替换矢量，缺图回退矢量 |
| 世界地图背景 | 1 | `assets/world/world-bg.jpg` | 1920×1080 | 404 KB | 全国地图 SVG 底层（`mp-world-bg`，海洋底色之上、经纬网/陆地之下，opacity .6 multiply） |
| 剧情插画 | 8 | `assets/scenes/story-<key>.jpg`（visit/flood/vote/talk/nego/road/treaty/retire） | 1280×720 | 89–228 KB | `HX.scenes.forEvent` 命中 8 类事件时优先取图 |
| 国家领导人肖像 | 8 | `portraits/intl-<id>.jpg` | 512×640 | 28–48 KB | 国际详情页 `.itl-leadbox`（96×120，窄屏 72×90） |

- 交付校验（2026-12-20）：25 个文件数量、目录、命名、像素尺寸、单张体积全部与清单一致；JPEG 均为标准基线格式；抽查世界底图／肖像／结局／剧情各一张，画面无可辨认文字、字母、数字、logo、水印，人物为虚构肖像或背影剪影。
- **命名更正**：交付的 `portraits/intl-aisilan.jpg` 与游戏内国家 id 不一致（艾瑟兰王国 id 为 `aiselan`），已改名为 `portraits/intl-aiselan.jpg`；8 张肖像与 8 个国家 id 一一对应。
- 实测（临时探针，6/6）：8 张结局图逐族真实加载（1280×720，`ea-img`）；世界底图 `mp-world-bg` 真实加载（1920×1080，SVG 内 680×480）；8 张肖像逐国真实加载（512×640）；8 张剧情插画逐族探测命中并真实加载（1280×720）；无控制台异常。截图复核：地图底图与省份/路线叠加自然，肖像与结局插画不挤压文字、无破版。
- 回归：`probe-art-assets.mjs` 的 `scene files match registry` 排除 `story-*.jpg`（外部交付族不进 `HX_SCENE_LIB`）；`probe-extart` 17/17、`probe-music` 19/19 保持全绿。
- 说明：仓库根目录的 `红线之上_美术资产第一批.zip` 为原始交付压缩包，不入库；`portraits/` 内仍含早先的 `intl-*` 之外旧肖像（f/m/k 系列），互不影响。

## 包 7 · 外部交付第二批：剩余 25 国领导人肖像 + 配乐封面 28 张（2026-12-20 到位）

| 类别 | 数量 | 路径与命名 | 规格 | 实际体积 | 压缩包 |
|---|---|---|---|---|---|
| 国家领导人肖像（剩余 25 国） | 25 | `portraits/intl-<id>.jpg`（cuizhou/chisha/yinshan/shuangyuan/baijing/yuntai/nanyu/cangwu/hanhai/jinchuan/songling/bingjiao/yinhai/alma/shenghui/nanan/yunling/hezhou/chilin/jiajiao/zhusha/linhan/jinxiang/bihuan/lanmei） | 512×640 JPEG q88 | 24–46 KB | `红线之上_美术资产第二批_25国肖像.zip`（25 项，约 0.88 MB） |
| 配乐封面 | 28 | `assets/music/<track-id>.jpg`（id 见 `src/world/music.js` TRACKS：shanhe/shitu/anliu/renjian/shidai/luomu/cold-water/easter/intl-neg/intl-conf/intl-coop/intl-crisis/intl-war/intl-win/intl-lose/intl-cease/intl-rebuild/c-donglan/c-veylan/c-xihe/c-beiyuan/c-canglan/c-chisha/npc-boss/npc-rival/npc-family/npc-faction/npc-mentor） | 512×512 JPEG q88 | 17–63 KB | `红线之上_美术资产第二批_配乐封面28张.zip`（28 项，约 1.0 MB） |

- 肖像：与第一批同标准，33 国肖像现已齐全；目检无可读文字/徽章/旗帜/水印，虚构人物、当代／架空共和国正装。
- 封面：写实电影静帧风（暖灰／墨绿／赭石／藏蓝，轻微胶片颗粒），无文字/字母/数字/徽记/旗帜；逐张目检后重做 4 张（`intl-conf` 与 `c-veylan` 去旗、`c-xihe` 去双塔地标、`npc-boss` 改背影）。
- 接入（本轮唯一代码改动）：`src/world/ext_art.js` 新增 `CONV.cover`（`assets/music/<id>.jpg`）；`src/world/music.js` 首次打开音乐鉴赏室时 `HX.extArt.probeAll("cover", TRACKS ids)` 探测一次，`cardHtml` 左侧渲染 `.mus-cov` 88px 缩略图（≤640px 屏 64px），缺图省略封面、卡片照常渲染；`node _dev/build.mjs` 重建 `index.html`。
- 实测：`probe-music.mjs` 22/22（新增 3 项：28 张封面全部显示并真实载入 512×512；主题页签 6 张带封面；extArt 探测失败时 28 张卡片仍正常渲染且无封面）；`probe-extart.mjs` 17/17；桌面 1600×1000 与 390px 截图复核：封面与文字不挤压、无横向溢出、0 控制台异常。
- 说明：`music/` 目录下的 mp3 为另一条外部交付线（不在本包），音乐鉴赏室现可探测到全部 28 首音频；封面与音频探测互不影响。

## 包 8 · 第三批（已交付 2026-12-22）：23 国首都实景——已预接线自动生效

- 缺口：33 国首都图中已有 10 国实景（`intl-cap-<id>.jpg` 已登记），其余 23 国（cangwu/hanhai/jinchuan/songling/bingjiao/weilan/aiselan/luojia/yinhai/alma/shenghui/nanan/yunling/hezhou/chilin/jiajiao/zhusha/xihe/linhan/fanhe/jinxiang/bihuan/lanmei）仍为 `source:"svg"` 程序矢量图；第三批出图指令（1280×720，`assets/scenes/intl-cap-<id>.jpg`）已交外部 AI。
- 接入（已做，2026-12-20）：`HX.extArt` 新增 `cap` 约定（`assets/scenes/intl-cap-<id>.jpg`）；首都图三处取图（`src/ui/scenes.js` 的 `img()`、`src/world/intl_ui.js` 的 `U.cover`、`src/world/intl_detail.js` 的详情头图）在矢量分支先查 `HX.extArt.has("cap", id)`，未命中则探测一次并在同屏重画；命中即改用 JPG；加载失败经 `HX.assets.capErr` 回退矢量。**外部交付文件入目录即自动生效，无需再改代码或重建**；缺图国家静默保持矢量。
- 验证：`probe-intl.mjs` 39/39（新增 2 项：约定路径与非法 key；实景探到后换 JPG+同屏重画、未到位国家保持矢量、已命中不重复探测）；真实文件级临时实测（放一张 1280×720 JPG 为 weilan 首都 → 列表卡片从 data URI 矢量自动切成 `assets/scenes/intl-cap-weilan.jpg` 并真实加载 1280×720，其余国家仍矢量，0 控制台异常；测后已删）；`probe-v9assets` 41 项 OK、`probe-extart` 17/17、`probe-music` 22/22。
- **交付到位（2026-12-22）**：23 张 1280×720 JPG 全部落盘 `assets/scenes/intl-cap-<id>.jpg`（cangwu/hanhai/jinchuan/songling/bingjiao/weilan/aiselan/luojia/yinhai/alma/shenghui/nanan/yunling/hezhou/chilin/jiajiao/zhusha/xihe/linhan/fanhe/jinxiang/bihuan/lanmei），单张 133–284 KB（ffmpeg q3，≤400 KB），AI 出图（原创虚构城市，无文字/无现实地标）；33 国首都图至此 10 实景 + 23 实景 = 全实景，`probe-intl` 39/39 全绿；`index.html` 重新构建内联 cap 约定。

## 包 9 · 司法/讣告写实配图 6 张（2026-12-23，本批）

| 文件（`assets/scenes/`） | 场景 | 接线 |
|---|---|---|
| `v9-ev-obituary.jpg` | 黑布蒙住的空遗像架 + 白菊花圈 + 香炉（**无任何人脸/肖像**，避免与 NPC 长相不符） | 讣告新闻 `articleImage`、事件规则「讣告/逝世/追悼」、世界档案 dead 状态、`V9_SCENE.obituary` |
| `v9-ev-court.jpg` | 空法庭木法官席与法槌 | 事件规则「开庭/庭审/法院/公诉」、`V9_SCENE.court`、人物卡司法履历 trial/sue/transfer_justice |
| `v9-ev-verdict.jpg` | 案卷 + 法槌 + 钢笔 + 红章局部静物 | 事件规则「判刑/宣判/判决生效」、`V9_SCENE.verdict`、档案 convicted / 人物卡 convicted/verdict_eff |
| `v9-ev-jail.jpg` | 看守所铁栅走廊 | 事件规则「入狱/服刑/看守所/监狱」、`V9_SCENE.jail`、档案 jailed / 人物卡 serving |
| `v9-ev-investigation.jpg` | 纪委谈话室夜灯 + 卷宗 + 录音笔 | 事件规则「审查调查/留置/停职/政务处分」、`V9_SCENE.investigation`、档案 investigate/removed / 人物卡 investigate/suspend/removed/discipline |
| `v9-ev-release.jpg` | 出狱男子提袋背影走离铁门 | 事件规则「刑满释放/出狱/假释」、`V9_SCENE.release`、档案 released / 人物卡 released |

- 规格与来源：1280×720 JPEG（约 70–140 KB/张），`source:"aigen"`、`license:"project"`；由 ImageGen 生成 1536×1024 后裁掉带“AI生成”水印的底部 160px、按 16:9 缩至 1280×720。全部无文字/logo/徽标/水印，无固定肖像人脸。
- 接线点：`HX_SCENE_LIB`（6 条新登记，`src/data/scenes.js` 同步）；`EV_RULES` 优先匹配 6 条（`src/ui/scenes.js` 同步）；`V9_SCENE` 6 个 theme（`src/ui/scenes.js` 同步）；`HX.news.articleImage` 讣告改用 `v9-ev-obituary`（`src/world/news.js` 同步）；`HX.worldArc` 死亡主稿改 `v9-ev-obituary`（缅怀副稿保留 `v9-ev-funeral`），档案详情按 `rec.status` 插入 `.wa-banner` 场景图 + 图注；人物卡司法履历按最新 stage 插入 `.dz-jud-ban` 场景图。
- 实测：`HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-art-justice.mjs` → `SUMMARY probe-art-justice 7/7`（6 图加载/规格、规则映射、讣告新闻、档案三状态、人物卡服刑配图、390 窄屏不溢出、无异常）。
