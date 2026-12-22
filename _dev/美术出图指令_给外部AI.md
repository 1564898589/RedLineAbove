# 美术出图指令（给外部出图 AI · 直接整篇复制即可）

> 用途：给《红线之上》补写实美术资产。**本文件由项目主线维护，出图方只需按「第一批」清单出图并按文件名交付。**
> 交付后**不用改代码**：按约定文件名放进对应目录即可，游戏首次用到时自动探测、自动启用（0.25.0 起 `HX.extArt` 统一接入：结局画面／世界地图底图／剧情插画／领导人肖像）；缺图或加载失败自动保持现有矢量画面。

---

## 〇、项目一句话

《红线之上》是一款纯前端单文件的中文策略／仕途模拟游戏，世界是**完全虚构**的「东澜共和国」与五大洲 33 国（国家、人物、制度、历史均不对应任何现实国家、组织或个人）。全部图片**原创、零外链、无文字水印**。

## 一、统一规格（所有图都必须满足）

| 项 | 要求 |
|---|---|
| 题材红线 | 全部原创架空；**不得**出现现实国旗／国徽／政党标志／真实地标／真人明星脸；不得影射现实国家、民族、宗教 |
| 文字红线 | 画面里**不出现任何可辨认文字**：横幅、标语、文件、招牌、报纸、车牌、公章文字一律留白、虚化或改成无法辨认的笔画；不得有字母、数字、水印、签名、logo |
| 画风 | 克制的写实电影静帧：自然光、低饱和、暖灰／墨绿／赭石／藏蓝为主色，轻微 35mm 胶片颗粒，构图留白，不煽情、不海报化、不赛博、不二次元 |
| 画幅 | 横图 16:9（建议先出 1536×1024 或更大，再裁成 **1280×720**）；竖图肖像 4:5（**512×640**） |
| 格式体积 | JPG，质量 85 左右，单张 ≤ 400 KB（结局图 ≤ 500 KB）；不要拼图、不要分镜格、不要相框 |
| 一致性 | 同一批图的光线、颗粒、色彩要像同一个摄影指导拍的；人物肖像的服装年代为「当代东亚／架空共和国」语境，不古装、不未来装 |

## 二、第一批（必需，共 25 张）

### A. 结局专属画面 8 张 → `assets/endings/end-<family>.jpg`（1280×720）

每张对应一类结局氛围，画面里**只有一个主体人物剪影或背影**（不要正脸特写），情绪克制：

| 文件名 | 族名 | 画面要点 | 英文提示词（可直接用） |
|---|---|---|---|
| `assets/endings/end-peak.jpg` | 权力巅峰 | 深夜大会堂穹顶，一束顶光落在空旷的主席台上，台中央一个很小的背影；深蓝灰与暗金 | Cinematic still, vast dim assembly hall at night, grand dome ceiling, a single beam of warm light falling on an empty podium, one tiny lone figure seen from behind at center, deep navy and muted gold, low saturation, film grain, 16:9, no text, no logos |
| `assets/endings/end-fall.jpg` | 红线之后 | 深夜办公室，台灯只照亮桌面一叠摊开的卷宗和散落的纸页，椅背搭着外套；窗外雨夜，走廊尽头两个人影一前一后走远 | Cinematic still, late-night office, desk lamp lighting only a stack of open files and scattered papers, a coat draped over the chair, rain-streaked window, far down a dim corridor two silhouettes walk away, cold blue with a warm lamp pool, film grain, 16:9, no readable text |
| `assets/endings/end-retire.jpg` | 退场 | 黄昏公园，一张旧长椅坐着两位老人背影，远处城市天际线很低，梧桐落叶，几只飞鸟；暖橙与褐色 | Cinematic still, dusk in an old city park, two elderly figures seen from behind sitting on a wooden bench, low distant skyline, plane trees and fallen leaves, a few birds, warm amber and brown, gentle, film grain, 16:9, no text |
| `assets/endings/end-reform.jpg` | 改革 | 清晨工地，两座塔吊、几栋在建楼架，两个人站在图纸前（背影／侧影），朝阳从楼架间穿过 | Cinematic still, dawn at a construction site, two tower cranes, unfinished building frames, two figures seen from behind looking at a rolled drawing, low sun through the scaffolding, dusty gold light, film grain, 16:9, no text, no logos |
| `assets/endings/end-develop.jpg` | 上行 | 清晨江堤，一个人站在栏杆边眺望对岸新城的玻璃幕墙天际线，江面反光，桥横跨画面 | Cinematic still, a riverside embankment in early morning, one figure standing at the railing looking across the river at a modern glass-curtain skyline, a bridge spanning the frame, soft reflections on the water, pale blue and warm cream, film grain, 16:9, no text |
| `assets/endings/end-people.jpg` | 人民立场 | 一面斑驳的老墙，墙上一个空画框（框内留白，不放人脸），墙下树荫里站着一排普通群众剪影，像在送行；清晨柔光 | Cinematic still, weathered old wall with an empty wooden picture frame (blank inside, no portrait), a row of ordinary townspeople silhouettes standing under a big tree as if seeing someone off, soft morning light, muted warm tones, film grain, 16:9, no text |
| `assets/endings/end-death.jpg` | 燃尽 | 深夜书桌，台灯已熄灭，桌上一只凉了的茶杯、一叠叠好的文件、椅背上搭着外套；窗外月色 | Cinematic still, quiet desk at night, the lamp switched off, a cold cup of tea, a neatly stacked pile of documents, a coat over the chair back, moonlight through the window, deep blue with cold grey, still and silent, film grain, 16:9, no text |
| `assets/endings/end-family.jpg` | 家庭 | 黄昏的家里，窗边餐桌摆着凉了的饭菜，一把椅子被拉开歪在一边，一个人背对镜头站在窗前 | Cinematic still, a home dining table at dusk, cold untouched dishes, one chair pulled out and askew, one figure standing by the window with their back to the camera, dim warm-grey light, quiet and empty, film grain, 16:9, no text |

### B. 世界地图背景 1 张 → `assets/world/world-bg.jpg`（1920×1080）

- 架空世界的**五块大陆**地图底图：中洲（东澜所在，最大）、北洲、南洲、东洲、西洲，外加若干岛屿；**不要用现实地球的大陆轮廓**，不要真实国界与真实地名。
- 风格：做旧海图与当代制图混合——泛黄纸面、淡墨绿海、褐色山脊阴影、细密等高线、淡金航线弧线；四角压暗。
- **不要任何文字、数字、比例尺、罗盘字母**；中间与四周留出足够平坦区域，便于游戏在上面叠加矢量国界、圆点与连线。
- 英文提示词：Antique-modern hybrid world map background, five fictional continents (one large central continent, northern, southern, eastern, western landmasses plus small islands), parchment paper texture, muted sage-green seas, brown shaded mountain ridges, fine contour lines, faint golden shipping arcs, dark vignette corners, flat empty areas left for UI overlays, NO text, NO letters, NO real-world geography, 16:9

### C. 关键剧情插画 8 张 → `assets/scenes/story-<key>.jpg`（1280×720）

| 文件名 | 主题 | 画面要点 |
|---|---|---|
| `assets/scenes/story-visit.jpg` | 基层走访 | 雨后乡村土路，两名干部（深色夹克、手提公文包）与一位老农站在院门口说话，远处瓦房与稻田，阴天柔光 |
| `assets/scenes/story-flood.jpg` | 防汛抢险 | 夜间河堤，沙袋垒成的子堤，几名穿雨衣的人打着手电巡堤，探照灯光柱扫过浑浊水面，紧张但克制 |
| `assets/scenes/story-vote.jpg` | 会议表决 | 礼堂会场，长排座位与深色主席台，代表们举起手（从后侧方看），暖色顶灯，画面里没有任何横幅文字 |
| `assets/scenes/story-talk.jpg` | 纪委谈话 | 一间朴素的谈话室，一张木桌两把椅子，桌上一个摊开的笔记本和一杯茶，窗光斜切进来，画面里无人或只有背影 |
| `assets/scenes/story-nego.jpg` | 招商谈判 | 会议室长桌，双方各坐一侧，投影幕布只显示无法辨认的色块与折线，窗外是工业园区的厂房 |
| `assets/scenes/story-road.jpg` | 竣工通车 | 新修的高速公路与大桥贯通山河，远处县城，晨雾未散，一辆大巴正驶过，镜头航拍 |
| `assets/scenes/story-treaty.jpg` | 外交签约 | 会客厅长桌，两排座位，两人在文件上签字（只见手与侧影），身后两面**虚构**国旗（抽象色块与几何徽记），闪光灯微亮 |
| `assets/scenes/story-retire.jpg` | 退休还乡 | 老城区巷口，一位老人提着布包往家走，夕阳把影子拉长，邻居在门口择菜 |

### D. 主要国家领导人肖像 8 张 → `portraits/intl-<id>.jpg`（512×640 竖图）

- 全部为**虚构人物**，不得像任何现实政治人物；正面半身、深色背景、柔光；服装是架空共和国的正装（西装／立领／长衫），不带徽章文字。
- 文件名里的 `<id>` 是游戏里的国家 id（见 `src/world/intl_data.js`）：

| 文件名 | 国家 | 人物设定（取自游戏数据） | 提示词要点 |
|---|---|---|---|
| `portraits/intl-weilan.jpg` | 维朗联邦（weilan） | 联邦总统 劳伦斯·凯恩，男，六十余岁，银发，深蓝西装 | Formal half-length portrait, man in his 60s, silver hair, navy suit, composed, dark studio backdrop, soft key light, fictional |
| `portraits/intl-xihe.jpg` | 曦和共和国（xihe） | 内阁总理大臣 桐生道臣，男，五十余岁，深灰西装，神情严谨 | Formal half-length portrait, East-Asian man in his 50s, charcoal suit, restrained expression, dark backdrop, soft light, fictional |
| `portraits/intl-beiyuan.jpg` | 北原联合体（beiyuan） | 联邦执政官 裴玄朔，男，五十余岁，深色立领外套 | Formal half-length portrait, man in his 50s, dark high-collar coat, calm and severe, cold grey backdrop, fictional |
| `portraits/intl-aiselan.jpg` | 艾瑟兰王国（aiselan） | 首相 奥托·林德，男，六十岁，灰发，三件套西装 | Formal half-length portrait, man in his 60s, grey hair, three-piece suit, dark backdrop, fictional |
| `portraits/intl-fanhe.jpg` | 梵河共和国（fanhe） | 总理 拉维·瓦尔玛，男，五十余岁，浅色立领长衫，温和 | Formal half-length portrait, man in his 50s, light-colored high-collar tunic, gentle, warm neutral backdrop, fictional |
| `portraits/intl-luojia.jpg` | 洛迦共和国（luojia） | 总统 埃蒂安·罗什，男，五十岁，深色西装，微卷发 | Formal half-length portrait, man in his 50s, dark suit, wavy hair, composed, dark backdrop, fictional |
| `portraits/intl-canglan.jpg` | 沧澜共和国（canglan） | 总统 沈望舒，男，五十余岁，深色中山装式正装 | Formal half-length portrait, East-Asian man in his 50s, dark Mao-style suit, steady gaze, dark backdrop, fictional |
| `portraits/intl-tieling.jpg` | 铁岭汗国（tieling） | 大汗 巴图尔，男，五十岁，短须，深色长袍与皮帽 | Formal half-length portrait, man in his 50s, short beard, dark robe and fur-trimmed hat, stern, dark warm backdrop, fictional |

## 三、第二批（有余力再做，先出第一批）

- 其余 25 国领导人肖像（同样 512×640，命名 `portraits/intl-<id>.jpg`，id 见 `src/world/intl_data.js`）。
- 六大主题曲封面／曲目卡插画（正方形 512×512，命名 `assets/music/<track-id>.jpg`，id 见 `src/world/music.js` 的 `TRACKS`）。
- 重要 NPC 剧情立绘（按 `portraits/` 现有 `f01..fNN` 规则）。

## 四、交付与接入（出图方只需按文件名交，主线零改代码）

1. 出图方：按上表文件名放到 `assets/endings/`、`assets/world/`、`assets/scenes/`、`portraits/`，打包回传即可；不要改 `index.html` 与 `src/`。
2. 主线接入（0.25.0 起自动，无需改代码）：
   - 约定路径由 `src/world/ext_art.js`（`HX.extArt`）统一登记：结局 `assets/endings/end-<族>.jpg`、世界地图底图 `assets/world/world-bg.jpg`、剧情插画 `assets/scenes/story-<key>.jpg`（key：visit／flood／vote／talk／nego／road／treaty／retire）、领导人肖像 `portraits/intl-<国家 id>.jpg`、配乐封面 `assets/music/<曲目 id>.jpg`（id 见 `src/world/music.js` 的 `TRACKS`）、各国首都实景 `assets/scenes/intl-cap-<国家 id>.jpg`（33 国 id 见 `src/world/intl_data.js`；已有 10 国实景，第三批 23 国见交付指令，缺图自动回退程序矢量首都图）。
   - 文件放进目录、把 `index.html` 与图片一起部署即可：游戏首次用到时探测一次，命中即自动启用——结局页换成写实插画并把题注改「原创插画」；地图海洋底色上垫底图；走访／防汛／表决／谈话／招商／通车／签约／退休八类事件改用对应剧情插画；国际详情页出现领导人肖像（窄屏缩到 72px）；音乐鉴赏室曲目卡左侧出现封面缩略图（88px，窄屏 64px）。异步探到会自动重画补上。
   - 未交付或加载失败：静默回退现有矢量／程序化画面，不报错、不弹窗、不破版；也可在 `src/world/ending_art.js` 的 `ART` 表显式登记覆盖（`setArt(fam,file)`）。
   - 验收：`probe-extart.mjs`（17/17，四类接入位 + 桩探针）、`probe-endart.mjs`（12/12）、`probe-v9assets.mjs`（41 项）全绿；截图复核桌面与 390px；补 `_dev/ART_ASSETS.md` 登记尺寸与授权来源。

## 五、自检清单（出图方交付前逐条打勾）

- [ ] 文件名、目录、尺寸与上表一致（结局 8 张 1280×720；世界地图 1920×1080；剧情 8 张 1280×720；肖像 8 张 512×640）
- [ ] 画面内没有任何可辨认文字、字母、数字、logo、水印、签名
- [ ] 没有现实国旗／地标／明星脸／现实国家影射
- [ ] 单张体积达标（结局 ≤500 KB，其余 ≤400 KB）
- [ ] 同一批色调、光线、颗粒一致，像同一部片子的剧照
- [ ] 人物只出现背影／剪影或虚构肖像，不出现真实人物
