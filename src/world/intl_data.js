/* ============================================================
   HX.intlData —— 虚构国际世界静态设定（数据层，不含逻辑）
   ------------------------------------------------------------
   所有国家、人物、组织、地名均为原创虚构设定，不对应任何现实国家、组织或人物。
   口径（与国内 32 省账本同一套单位）：
   · pop  人口，单位「万」（东澜全国约 61,000 万 = 6.1 亿人）
   · gdp  经济总量，单位「亿元」（东澜全国约 473,000 亿 = 47.3 万亿）
   · 人均产出（万元）= gdp / pop
   世界标定（开局年）：33 个建模国家 + 东澜 + 「世界其余经济体」汇总，
   全球人口约 61.5 亿、经济总量约 370 万亿；东澜约占世界人口 10%、经济 13%，
   经济总量居世界第 2（次于维朗联邦、略高于曦和共和国）。
   挂载：window.HX.intlData
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  /* 大洲：世界地图（1000×560 视图）上的陆轮廓，全部为原创形状 */
  var CONTINENTS = [
    { id: "zhong", n: "中洲", en: "Central", d: "东澜所在的大陆，人口稠密、发展落差大，既有老牌工业国也有内陆农业国。",
      path: "M150,180 C190,140 260,150 300,165 C350,150 400,175 410,215 C430,250 400,285 410,320 C400,370 360,400 330,430 C300,455 270,440 250,410 C215,400 185,370 175,330 C140,310 120,265 135,230 Z" },
    { id: "bei", n: "北洲", en: "North", d: "横亘世界北方的辽阔陆块，能源与矿藏富集，冬季漫长、人口集中在铁路沿线。",
      path: "M170,110 C200,60 300,45 380,55 C450,40 560,60 600,95 C620,120 580,135 540,128 C480,140 420,125 370,135 C310,145 240,140 200,130 Z" },
    { id: "xi", n: "西洲", en: "West", d: "西半球最富裕的大陆，老牌工业国与新兴市场并存，金融与技术标准的主要输出地。",
      path: "M40,300 C70,270 130,275 160,300 C185,330 170,370 185,400 C170,440 140,480 105,510 C80,520 55,490 50,450 C30,410 25,350 40,300 Z" },
    { id: "nan", n: "南洲", en: "South", d: "赤道横贯、雨林与荒漠并存的大陆，资源型经济为主，人口年轻、增长快。",
      path: "M430,330 C470,310 540,315 580,345 C610,380 615,430 595,470 C575,510 540,540 505,545 C480,530 460,490 450,450 C430,410 415,370 430,330 Z" },
    { id: "dong", n: "东洲", en: "East", d: "东半球人口最多的大陆，从高收入岛国到十亿人口的大国都在这里，制造业链条最完整。",
      path: "M700,70 C760,40 850,45 910,80 C960,110 975,170 950,220 C965,270 940,320 900,340 C870,380 840,430 800,470 C770,490 745,460 750,420 C720,380 705,330 710,280 C680,240 670,180 685,130 Z" }
  ];

  /* 档位：超级大国 / 大国 / 中等强国 / 小国 / 城邦（另以 kinds 标注 资源国/岛国/内陆国 等身份） */
  var TIERS = {
    super: { n: "超级大国", ord: 0 },
    great: { n: "大国", ord: 1 },
    mid: { n: "中等强国", ord: 2 },
    small: { n: "小国", ord: 3 },
    city: { n: "城邦", ord: 4 }
  };

  /* 领导人姓名池（按文化圈），大选/更替时从中确定性抽取，避免现实名人 */
  var NAME_POOLS = {
    zh: ["沈望舒", "裴玄朔", "凌霜寒", "郑南屏", "官季明", "罗望田", "白令仪", "顾之遥", "陆行舟", "苏清和", "温知远", "章思齐", "柳若谷", "贺怀瑾", "秦嘉树", "燕雪松", "池蕴章", "韩明川", "桑疏影", "陆静渊"],
    north: ["列昂·索恩", "玛尔塔·维森", "彼得·卢恩", "英格·哈德", "英格丽·霍尔姆", "尼尔斯·奥达尔", "卡佳·莫尔", "斯温·艾克", "沃佳·列森", "达丽娅·霍尔"],
    west: ["劳伦斯·凯恩", "奥托·林德", "埃蒂安·罗什", "马格努斯·维尔", "朱莉安·巴克", "菲利普·德恩", "海伦·克劳斯", "维克多·帕尔", "亚瑟·霍恩", "塞琳娜·杜瓦尔"],
    lat: ["马蒂亚斯·科尔瓦", "埃克托·圣克鲁斯", "维森特·萨尔", "埃斯特万·基罗斯", "伊莎贝尔·雷耶斯", "卢西亚诺·帕尔马", "卡米拉·奥约斯", "罗德里格·凡丹", "蒂亚戈·塞佩达", "玛丽娜·索托"],
    des: ["哈立德·纳吉", "沙米勒·本·欧麦尔", "阿西夫·拉赫曼", "莱拉·本·萨利姆", "塔里克·祖瓦维", "法蒂玛·海达尔", "奥马尔·萨比特", "努拉·卡西姆"],
    afr: ["恩万科沃·阿德", "塔博·姆贝", "科菲·杜尔", "阿米娜·奥孔", "塞古·迪亚", "乔莫·基塔", "塔图·恩泽", "玛丽亚姆·班达"],
    ea: ["桐生道臣", "一濑清正", "水泽雅人", "结城慎太郎", "高辻伸一郎", "苅谷澄江", "橘庆太", "鸭川义信"],
    kor: ["柳承默", "崔明远", "韩道勋", "宋在鹤", "郑律", "河允贞", "权赫", "闵哲浩"],
    sa: ["拉维·瓦尔玛", "阿尼尔·梅农", "普里娅·南丹", "苏迪尔曼·普拉", "阿贡·威博沃", "斯里·瓦尤", "威沙努·猜", "颂猜·帕侬", "黎光海", "阮文明", "岩披·宋", "坎温·拉塔纳"]
  };

  /* 国家表。字段：
     id / name / short / capital / cont(洲) / tier(档位) / kinds(身份标签) / geo(coastal|island|inland)
     flag:[色1,色2,色3]  fl:{l:旗面版式, e:徽记, c:徽记色}（由 HX.intlArt 生成 SVG 国旗）
     pop(万) / gdp(亿) / mil / tech / grow(潜在增速基线%，缺省按人均产出推算)
     industry(产业) / exp(主出口类别 energy|agri|manu|tech|svc) / res(能源出口权重) / food(粮食出口权重)
     system(制度) / leadTitle(新任领导人称谓) / leader(开局领导人) / pool(姓名池) / term(选举周期年，0=无定期选举)
     interest(核心利益) / ik(利益类别，用于判定国家间争夺点) / rb(对东澜关系基准 0-100) / stance(口径标签)
     trait(特征) / bl(所属军事集团) / x,y(世界地图坐标) */
  var COUNTRIES = [
    /* ============ 中洲 ============ */
    { id: "tieling", name: "铁岭汗国", short: "铁岭", capital: "黑石城", cont: "zhong", tier: "great", kinds: ["内陆国", "资源国"], geo: "inland",
      flag: ["#5A3A2E", "#D9C7A8", "#1E1A16"], fl: { l: "v3", e: "gear", c: "#1E1A16" },
      pop: 21400, gdp: 88000, mil: 72, tech: 44, industry: "采矿 · 钢铁 · 机械", exp: "manu", res: 0.12, food: 0.02,
      system: "部族联邦制", leadTitle: "大汗", leader: "大汗 巴图尔", pool: "zh", term: 6,
      interest: "矿产出口通道与边境安全", ik: "minerals", rb: 30, stance: "警惕", bl: "tt", x: 345, y: 205,
      trait: "体量仅次于东澜的内陆邻国，资源与武力并重，出海口问题始终是它的心病" },
    { id: "cuizhou", name: "翠洲联盟", short: "翠洲", capital: "禾城", cont: "zhong", tier: "great", kinds: ["农业大国"], geo: "coastal", hca: 1,
      flag: ["#4E8A4E", "#F3F0E2", "#C99A2E"], fl: { l: "h3", e: "wheat", c: "#C99A2E" },
      pop: 26800, gdp: 62000, mil: 28, tech: 40, industry: "农业 · 食品加工 · 生态旅游", exp: "agri", res: 0, food: 0.28,
      system: "联盟理事会", leadTitle: "轮值主席", leader: "轮值主席 罗望田", pool: "zh", term: 5,
      interest: "粮食出口与农业技术引进", ik: "food", rb: 42, stance: "中立", bl: "", x: 330, y: 380,
      trait: "人口第二多的中洲国家，世界的粮仓之一，工业基础薄弱、雨季洪涝频发" },
    { id: "chisha", name: "赤砂联邦", short: "赤砂", capital: "砾城", cont: "zhong", tier: "mid", kinds: ["资源国", "能源出口国"], geo: "coastal", hca: 1, grow: 4.6,
      flag: ["#B5651D", "#F4E9D8", "#2F2A24"], fl: { l: "h3", e: "sun", c: "#B5651D" },
      pop: 9600, gdp: 56000, mil: 58, tech: 46, industry: "能源 · 矿产 · 石化", exp: "energy", res: 0.2, food: 0,
      system: "联邦酋长会议", leadTitle: "首席执政", leader: "首席执政 阿穆尔·哈桑", pool: "des", term: 0,
      interest: "能源定价权与管道走向", ik: "energy", rb: 40, stance: "中立", bl: "", x: 180, y: 300,
      trait: "中洲最大的能源出口国，财政随油价起落，部落政治与联邦制并行" },
    { id: "canglan", name: "沧澜共和国", short: "沧澜", capital: "澜港", cont: "zhong", tier: "great", kinds: [], geo: "coastal", hca: 1,
      flag: ["#1F6F8B", "#F2EFE6"], fl: { l: "h2", e: "wave", c: "#F2EFE6" },
      pop: 12600, gdp: 121000, mil: 48, tech: 74, industry: "航运 · 金融 · 精密制造", exp: "svc", res: 0, food: 0.02,
      system: "共和内阁制", leadTitle: "总统", leader: "总统 沈望舒", pool: "zh", term: 5,
      interest: "海上贸易自由与港口联盟", ik: "sealane", rb: 55, stance: "友好", bl: "", x: 395, y: 290,
      trait: "中洲最发达的口岸经济体，金融开放、航线遍布各洲，与东澜经贸往来最密" },
    { id: "yinshan", name: "银杉王国", short: "银杉", capital: "银都", cont: "zhong", tier: "mid", kinds: ["发达国家"], geo: "coastal", hca: 1,
      flag: ["#4A6B5E", "#F5F1E6", "#B8963E"], fl: { l: "h3", e: "tree", c: "#B8963E" },
      pop: 6100, gdp: 84000, mil: 30, tech: 80, industry: "金融 · 医药 · 精密仪器", exp: "tech", res: 0, food: 0,
      system: "君主立宪制", leadTitle: "首相", leader: "首相 艾琳·维尔", pool: "west", term: 4,
      interest: "金融中心地位与技术标准", ik: "finance", rb: 54, stance: "友好", bl: "", x: 350, y: 165,
      trait: "高附加值产业立国，防务开支低，王室更多是象征，真正的权力在内阁" },
    { id: "shuangyuan", name: "霜原公国", short: "霜原", capital: "雪枢", cont: "zhong", tier: "small", kinds: ["发达国家"], geo: "coastal", hca: 1,
      flag: ["#5B6E8C", "#FFFFFF", "#2A3550"], fl: { l: "fess", e: "snow", c: "#5B6E8C" },
      pop: 1380, gdp: 29000, mil: 26, tech: 88, industry: "科研 · 教育 · 半导体设计", exp: "tech", res: 0, food: 0,
      system: "公国摄政制", leadTitle: "大公", leader: "大公 凌霜寒", pool: "zh", term: 0,
      interest: "技术出口管制与人才引进", ik: "tech", rb: 52, stance: "友好", bl: "", x: 265, y: 165,
      trait: "人口不足千万的科研强国，掌握芯片设计与精密仪器的一环，市场小、依赖出口" },
    { id: "baijing", name: "白鲸自治领", short: "白鲸", capital: "鲸湾", cont: "zhong", tier: "small", kinds: ["岛国", "发达国家"], geo: "island", hca: 1,
      flag: ["#3C6E8F", "#F4F1E8"], fl: { l: "h2", e: "whale", c: "#F4F1E8" },
      pop: 920, gdp: 17000, mil: 22, tech: 58, industry: "渔业 · 航运服务 · 离岸金融", exp: "svc", res: 0, food: 0.04,
      system: "自治领议会", leadTitle: "总督", leader: "总督 白令仪", pool: "zh", term: 4,
      interest: "渔场权益与航运保险", ik: "sealane", rb: 44, stance: "中立", bl: "", x: 445, y: 230,
      trait: "体量很小的岛国，靠渔场与航运保险立足，是世界航运赔款的裁定地之一" },
    { id: "yuntai", name: "云台城邦", short: "云台", capital: "云台城", cont: "zhong", tier: "city", kinds: ["城邦", "发达国家", "金融中心"], geo: "island", hca: 1,
      flag: ["#6B4E8C", "#F3EFE6", "#C9A227"], fl: { l: "pale", e: "ring", c: "#4B3168" },
      pop: 480, gdp: 10800, mil: 18, tech: 84, industry: "数字服务 · 金融 · 会展", exp: "svc", res: 0, food: 0,
      system: "城邦议事会", leadTitle: "首席议事", leader: "首席议事 官季明", pool: "zh", term: 4,
      interest: "数据流通与中立金融中心", ik: "finance", rb: 52, stance: "友好", bl: "", x: 430, y: 325,
      trait: "人均产出全球第一的城邦，靠中立与规则吃饭，环球理事会总部所在地" },
    { id: "nanyu", name: "南屿群岛国", short: "南屿", capital: "珊瑚港", cont: "zhong", tier: "great", kinds: ["岛国", "新兴市场"], geo: "island", hca: 1,
      flag: ["#2E8B9A", "#F7F3E3", "#E0A33A"], fl: { l: "h3", e: "anchor", c: "#E0A33A" },
      pop: 23700, gdp: 69000, mil: 36, tech: 52, industry: "港口物流 · 电子组装 · 渔业 · 修造船", exp: "manu", res: 0.03, food: 0.06,
      system: "群岛议会制", leadTitle: "总理", leader: "总理 郑南屏", pool: "zh", term: 5,
      interest: "海峡通行与港口中转", ik: "sealane", rb: 42, stance: "中立", bl: "", x: 300, y: 480,
      trait: "扼守中洲以南航道的千岛之国，两亿多人口散布在数百个岛上，承接了大量劳动密集型产业" },
    { id: "cangwu", name: "苍梧共和国", short: "苍梧", capital: "麓川", cont: "zhong", tier: "small", kinds: ["内陆国", "最不发达"], geo: "inland", hca: 1, grow: 3.8,
      flag: ["#2F6B4F", "#EFE3B0", "#8A5A2B"], fl: { l: "tri", e: "mount", c: "#EFE3B0" },
      pop: 6900, gdp: 8900, mil: 24, tech: 22, industry: "山地农业 · 水电 · 林产", exp: "agri", res: 0.04, food: 0,
      system: "共和总统制", leadTitle: "总统", leader: "总统 岩披·宋", pool: "sa", term: 5,
      interest: "出海通道与水电出口", ik: "water", rb: 48, stance: "友好", bl: "", x: 205, y: 355,
      trait: "多山的内陆农业国，被三条大河切割，水电资源丰富却没有出海口" },
    { id: "hanhai", name: "瀚海汗国", short: "瀚海", capital: "金帐城", cont: "zhong", tier: "small", kinds: ["内陆国", "资源国"], geo: "inland", hca: 1,
      flag: ["#2C7A86", "#F2E9CF", "#1F3B4D"], fl: { l: "hor", e: "wheel", c: "#F2E9CF" },
      pop: 3100, gdp: 9600, mil: 32, tech: 34, industry: "畜牧 · 铀矿 · 铁路运输", exp: "energy", res: 0.05, food: 0.03,
      system: "选王制汗国", leadTitle: "汗", leader: "汗 阿尔斯兰·拓", pool: "north", term: 0,
      interest: "过境运输收入与草场水源", ik: "water", rb: 40, stance: "中立", bl: "tt", x: 205, y: 200,
      trait: "草原与荒漠之间的内陆国，靠过境铁路和铀矿过活，各部两年一会推举大汗" },
    { id: "jinchuan", name: "金川共和国", short: "金川", capital: "金川港", cont: "zhong", tier: "mid", kinds: ["新兴市场"], geo: "coastal", hca: 1,
      flag: ["#C9962B", "#F7F3E3", "#1F4E5F"], fl: { l: "chev", e: "star5", c: "#1F4E5F" },
      pop: 4300, gdp: 26000, mil: 38, tech: 58, industry: "造船 · 化工 · 半导体材料", exp: "manu", res: 0, food: 0.02,
      system: "议会共和制", leadTitle: "总理", leader: "总理 崔明远", pool: "kor", term: 4,
      interest: "航道安全与产业链上游地位", ik: "sealane", rb: 50, stance: "友好", bl: "", x: 375, y: 345,
      trait: "三面环海的半岛国家，造船与材料工业见长，与东澜既是伙伴也是对手" },

    /* ============ 北洲 ============ */
    { id: "beiyuan", name: "北原联合体", short: "北原", capital: "铁枢城", cont: "bei", tier: "super", kinds: ["资源国", "军事强国"], geo: "coastal",
      flag: ["#2E4A6B", "#E8E2D2", "#8C3A2B"], fl: { l: "h3", e: "star7", c: "#8C3A2B" },
      pop: 34600, gdp: 268000, mil: 88, tech: 70, industry: "重工 · 军工 · 冶金 · 油气", exp: "energy", res: 0.16, food: 0.08,
      system: "联邦议会制", leadTitle: "联邦执政官", leader: "联邦执政官 裴玄朔", pool: "zh", term: 6,
      interest: "北方航道与陆路通道安全", ik: "hegemony", rb: 34, stance: "中立", bl: "tt", x: 400, y: 88,
      trait: "横跨北洲的庞然大物，重工业与军力雄厚，对外部资源与出海口依赖高" },
    { id: "songling", name: "松陵共和国", short: "松陵", capital: "白桦城", cont: "bei", tier: "mid", kinds: [], geo: "coastal",
      flag: ["#1E5A3E", "#F1EDE0", "#27384B"], fl: { l: "cross", e: "leaf", c: "#F1EDE0" },
      pop: 5400, gdp: 19800, mil: 30, tech: 56, industry: "林业 · 造纸 · 机械", exp: "manu", res: 0.04, food: 0.05,
      system: "共和半总统制", leadTitle: "总统", leader: "总统 彼得·松涅", pool: "north", term: 5,
      interest: "森林资源可持续与北方冰海航道", ik: "minerals", rb: 44, stance: "中立", bl: "", x: 235, y: 95,
      trait: "北洲西部的森林之国，夹在北原与西洲列国之间，奉行平衡外交" },
    { id: "bingjiao", name: "冰岬共和国", short: "冰岬", capital: "极光城", cont: "bei", tier: "small", kinds: ["岛国", "发达国家"], geo: "island",
      flag: ["#4C7FA8", "#F4F6F8", "#1E2F45"], fl: { l: "h2", e: "diamond", c: "#1E2F45" },
      pop: 860, gdp: 4600, mil: 12, tech: 66, industry: "渔业 · 地热发电 · 云计算", exp: "svc", res: 0, food: 0.03,
      system: "议会共和制", leadTitle: "总理", leader: "总理 英格·哈德", pool: "north", term: 4,
      interest: "渔场与海底光缆安全", ik: "sealane", rb: 46, stance: "中立", bl: "oya", x: 560, y: 160,
      trait: "北大洋上的冷岛，地热便宜到数据中心扎堆，人口不足百万" },

    /* ============ 西洲 ============ */
    { id: "weilan", name: "维朗联邦", short: "维朗", capital: "曜石城", cont: "xi", tier: "super", kinds: ["发达国家", "军事强国", "金融中心"], geo: "coastal",
      flag: ["#243B6B", "#F4F1E8", "#B03A2E"], fl: { l: "canton", e: "star5", c: "#F4F1E8" },
      pop: 31200, gdp: 812000, mil: 95, tech: 94, industry: "航空航天 · 金融 · 软件 · 医药 · 农业", exp: "tech", res: 0.08, food: 0.14,
      system: "联邦总统制", leadTitle: "联邦总统", leader: "联邦总统 劳伦斯·凯恩", pool: "west", term: 4,
      interest: "科技霸权与同盟体系主导权", ik: "hegemony", rb: 36, stance: "中立", bl: "oya", x: 105, y: 300,
      trait: "世界第一大经济体与头号军事强国，主导环洋同盟，把东澜视为最主要的战略竞争者" },
    { id: "aiselan", name: "艾瑟兰王国", short: "艾瑟兰", capital: "鹰堡", cont: "xi", tier: "great", kinds: ["发达国家"], geo: "coastal",
      flag: ["#2B2F3A", "#C9A227", "#8C2F39"], fl: { l: "h2", e: "crown", c: "#C9A227" },
      pop: 9300, gdp: 196000, mil: 52, tech: 86, industry: "汽车 · 化工 · 机床 · 绿色能源", exp: "manu", res: 0, food: 0.03,
      system: "君主立宪制", leadTitle: "首相", leader: "首相 奥托·林德", pool: "west", term: 4,
      interest: "出口市场与能源转型", ik: "energy", rb: 44, stance: "中立", bl: "oya", x: 85, y: 370,
      trait: "西洲的制造业引擎，出口一半靠汽车与机床，最怕能源价格和外部市场同时出问题" },
    { id: "luojia", name: "洛迦共和国", short: "洛迦", capital: "百合城", cont: "xi", tier: "great", kinds: ["发达国家", "核大国"], geo: "coastal",
      flag: ["#1F4E79", "#F4F1E8", "#C9962B"], fl: { l: "v3", e: "tower", c: "#1F4E79" },
      pop: 7100, gdp: 152000, mil: 70, tech: 84, industry: "航空 · 奢侈品 · 核电 · 农食", exp: "manu", res: 0.02, food: 0.06,
      system: "半总统共和制", leadTitle: "总统", leader: "总统 埃蒂安·罗什", pool: "west", term: 5,
      interest: "战略自主与海外影响力", ik: "hegemony", rb: 42, stance: "中立", bl: "oya", x: 60, y: 420,
      trait: "追求战略自主的西洲大国，核电与航空见长，常与维朗同盟却不同调" },
    { id: "yinhai", name: "银海王国", short: "银海", capital: "峡湾城", cont: "xi", tier: "small", kinds: ["发达国家"], geo: "coastal",
      flag: ["#2F6B8F", "#F4F6F8", "#C9A227"], fl: { l: "cross", e: "ship", c: "#C9A227" },
      pop: 980, gdp: 24000, mil: 24, tech: 82, industry: "海工装备 · 新能源 · 远洋渔业", exp: "manu", res: 0.05, food: 0.02,
      system: "君主立宪制", leadTitle: "首相", leader: "首相 英格丽·霍尔姆", pool: "north", term: 4,
      interest: "北海油气与海运通道", ik: "energy", rb: 50, stance: "友好", bl: "oya", x: 45, y: 262,
      trait: "北海边的富裕小王国，主权基金规模惊人，海工与新能源技术领先" },
    { id: "alma", name: "阿尔玛共和国", short: "阿尔玛", capital: "银湖城", cont: "xi", tier: "great", kinds: ["新兴市场", "资源国"], geo: "coastal",
      flag: ["#2F7D5B", "#F4E9D8", "#3A5FA8"], fl: { l: "band", e: "sun", c: "#C9962B" },
      pop: 15800, gdp: 74000, mil: 46, tech: 50, industry: "牛肉大豆 · 铁矿石 · 页岩油气", exp: "agri", res: 0.06, food: 0.22,
      system: "联邦总统制", leadTitle: "总统", leader: "总统 马蒂亚斯·科尔瓦", pool: "lat", term: 4,
      interest: "大宗商品价格与区域一体化", ik: "food", rb: 46, stance: "中立", bl: "", x: 120, y: 460,
      trait: "西洲南部的大粮仓与矿篮子，通胀常年两位数，货币三年一贬" },
    { id: "shenghui", name: "辉圣共和国", short: "辉圣", capital: "圣辉港", cont: "xi", tier: "small", kinds: ["岛国", "新兴市场"], geo: "island",
      flag: ["#B8963E", "#F7F3E3", "#8C3A2B"], fl: { l: "quad", e: "flame", c: "#8C3A2B" },
      pop: 2900, gdp: 8200, mil: 18, tech: 38, industry: "旅游 · 蔗糖 · 离岸服务", exp: "svc", res: 0, food: 0.02,
      system: "总统共和制", leadTitle: "总统", leader: "总统 埃克托·圣克鲁斯", pool: "lat", term: 5,
      interest: "旅游业与侨汇", ik: "sealane", rb: 42, stance: "中立", bl: "oya", x: 215, y: 440,
      trait: "西洲东岸的群岛小国，一年一半的收入来自游客，飓风季一过就要重建" },

    /* ============ 南洲 ============ */
    { id: "nanan", name: "南岸联盟", short: "南岸", capital: "琥珀城", cont: "nan", tier: "great", kinds: ["新兴市场", "农业大国"], geo: "coastal",
      flag: ["#2F8F4E", "#F2C230", "#1E3A5A"], fl: { l: "border", e: "crane", c: "#1E3A5A" },
      pop: 18900, gdp: 66000, mil: 50, tech: 54, industry: "支线航空 · 铁矿 · 咖啡 · 深海油田", exp: "agri", res: 0.08, food: 0.2,
      system: "联盟总统制", leadTitle: "总统", leader: "总统 维森特·萨尔", pool: "lat", term: 4,
      interest: "雨林保护话语权与深海油气", ik: "energy", rb: 48, stance: "中立", bl: "", x: 560, y: 380,
      trait: "南洲最大的经济体，支线客机与咖啡一样有名，基础设施欠账是老大难" },
    { id: "yunling", name: "云岭共和国", short: "云岭", capital: "高原城", cont: "nan", tier: "small", kinds: ["内陆国", "资源国"], geo: "inland", grow: 3.9,
      flag: ["#C25A2B", "#F2C94C"], fl: { l: "v2", e: "mount", c: "#F2C94C" },
      pop: 4700, gdp: 9400, mil: 26, tech: 32, industry: "铜锂矿 · 高原农业 · 手工纺织", exp: "energy", res: 0.05, food: 0,
      system: "多民族共和国", leadTitle: "总统", leader: "总统 埃斯特万·基罗斯", pool: "lat", term: 5,
      interest: "矿业主权与高原水源", ik: "minerals", rb: 44, stance: "中立", bl: "", x: 455, y: 380,
      trait: "高原深处的内陆矿国，铜与锂是全部外汇来源，高原公路一年封雪四个月" },
    { id: "hezhou", name: "河洲共和国", short: "河洲", capital: "双河城", cont: "nan", tier: "mid", kinds: ["新兴市场", "农业大国"], geo: "coastal", grow: 4.2,
      flag: ["#2E6B5E", "#E8C56A", "#1F3B4D"], fl: { l: "h3", e: "bridge", c: "#E8C56A" },
      pop: 8300, gdp: 9100, mil: 56, tech: 36, industry: "灌溉农业 · 运河通行 · 纺织 · 侨汇", exp: "agri", res: 0.02, food: 0.04,
      system: "总统共和制", leadTitle: "总统", leader: "总统 哈立德·纳吉", pool: "des", term: 6,
      interest: "河水分配与运河通行费", ik: "water", rb: 48, stance: "中立", bl: "", x: 480, y: 335,
      trait: "靠一条大河与一条运河养活的南洲古国，人口挤在河谷，水权是它与上游邻居永远谈不完的题" },
    { id: "chilin", name: "赤林共和国", short: "赤林", capital: "河口城", cont: "nan", tier: "great", kinds: ["新兴市场", "资源国"], geo: "coastal", grow: 4.0,
      flag: ["#1F7A4D", "#F4F1E8", "#B03A2E"], fl: { l: "pal", e: "leaf", c: "#1F7A4D" },
      pop: 16200, gdp: 13000, mil: 44, tech: 26, industry: "石油 · 可可 · 电信服务", exp: "energy", res: 0.06, food: 0,
      system: "联邦总统制", leadTitle: "总统", leader: "总统 恩万科沃·阿德", pool: "afr", term: 4,
      interest: "石油收入分配与地区安全", ik: "energy", rb: 50, stance: "友好", bl: "", x: 500, y: 420,
      trait: "南洲人口最多的国家，石油富、电力缺，青壮年一半在二十五岁以下" },
    { id: "jiajiao", name: "岬角共和国", short: "岬角", capital: "桌山城", cont: "nan", tier: "mid", kinds: ["新兴市场", "资源国"], geo: "coastal",
      flag: ["#1E3A5A", "#2F8F4E", "#F2C230"], fl: { l: "split", e: "key", c: "#F2C230" },
      pop: 5100, gdp: 17000, mil: 42, tech: 48, industry: "黄金钻石 · 电力设备 · 金融", exp: "energy", res: 0.04, food: 0.05,
      system: "议会共和制", leadTitle: "总统", leader: "总统 塔博·姆贝", pool: "afr", term: 5,
      interest: "矿区安全与区域电力网", ik: "minerals", rb: 50, stance: "友好", bl: "", x: 535, y: 510,
      trait: "南洲最南端的工业国，矿产与金融是两张牌，失业率常年两位数" },
    { id: "zhusha", name: "朱砂酋长国", short: "朱砂", capital: "月泉城", cont: "nan", tier: "mid", kinds: ["资源国", "能源出口国"], geo: "coastal", grow: 3.4,
      flag: ["#8C1F1F", "#F4E9D8", "#1E1A16"], fl: { l: "h3", e: "moon", c: "#F4E9D8" },
      pop: 3400, gdp: 29000, mil: 48, tech: 44, industry: "原油 · 石化 · 主权基金", exp: "energy", res: 0.18, food: 0,
      system: "世袭酋长国", leadTitle: "酋长", leader: "酋长 沙米勒·本·欧麦尔", pool: "des", term: 0,
      interest: "油价与海湾安全", ik: "energy", rb: 40, stance: "中立", bl: "", x: 575, y: 340,
      trait: "人均油井最多的国度，主权基金买下了半个西洲的地标，劳力九成靠外聘" },

    /* ============ 东洲 ============ */
    { id: "xihe", name: "曦和共和国", short: "曦和", capital: "曦京", cont: "dong", tier: "great", kinds: ["岛国", "发达国家"], geo: "island",
      flag: ["#B03A2E", "#F4F1E8"], fl: { l: "v2", e: "ring", c: "#C9962B" },
      pop: 12700, gdp: 436000, mil: 54, tech: 92, industry: "汽车 · 机器人 · 精密电子 · 文化内容", exp: "manu", res: 0, food: 0.01,
      system: "议会君主立宪制", leadTitle: "内阁总理大臣", leader: "内阁总理大臣 桐生道臣", pool: "ea", term: 4,
      interest: "海上生命线与海外市场", ik: "sealane", rb: 38, stance: "中立", bl: "oya", x: 935, y: 235,
      trait: "世界第三大经济体，资源几乎全靠海运，老龄化严重，与东澜争夺第二大经济体席位多年" },
    { id: "linhan", name: "临汉共和国", short: "临汉", capital: "汉阳", cont: "dong", tier: "mid", kinds: ["发达国家", "新兴市场"], geo: "coastal",
      flag: ["#F4F1E8", "#1F4E79", "#B03A2E"], fl: { l: "band", e: "sword", c: "#F4F1E8" },
      pop: 4700, gdp: 47000, mil: 66, tech: 80, industry: "半导体 · 造船 · 显示面板 · 化妆品", exp: "manu", res: 0, food: 0.01,
      system: "总统共和制", leadTitle: "总统", leader: "总统 柳承默", pool: "kor", term: 5,
      interest: "芯片供应链地位与北方边境安全", ik: "tech", rb: 44, stance: "中立", bl: "oya", x: 700, y: 200,
      trait: "半个世纪从战争废墟爬到高收入行列，存储芯片占全球一半，北方边境常年紧绷" },
    { id: "fanhe", name: "梵河共和国", short: "梵河", capital: "晨光城", cont: "dong", tier: "great", kinds: ["新兴市场", "人口大国", "农业大国"], geo: "coastal",
      flag: ["#2F7D5B", "#F4E9D8", "#8C3A2B"], fl: { l: "h3", e: "lotus", c: "#2E4E8F" },
      pop: 114000, gdp: 154000, mil: 76, tech: 52, industry: "软件服务 · 制药 · 粮食 · 纺织", exp: "svc", res: 0.03, food: 0.12,
      system: "联邦议会制", leadTitle: "总理", leader: "总理 拉维·瓦尔玛", pool: "sa", term: 5,
      interest: "水陆边疆与软件外包市场", ik: "water", rb: 40, stance: "中立", bl: "", x: 790, y: 400,
      trait: "世界人口第一大国，年轻人占一半，软件外包与制药闻名，基础设施与教育仍是短板" },
    { id: "jinxiang", name: "金象王国", short: "金象", capital: "大象城", cont: "dong", tier: "small", kinds: ["新兴市场", "农业大国"], geo: "coastal",
      flag: ["#8C2F39", "#F4F1E8", "#1F7A6B"], fl: { l: "h3", e: "elephant", c: "#C9962B" },
      pop: 6400, gdp: 19000, mil: 40, tech: 42, industry: "稻米 · 汽车组装 · 旅游 · 橡胶", exp: "agri", res: 0.03, food: 0.14,
      system: "君主立宪制", leadTitle: "总理", leader: "总理 威沙努·猜", pool: "sa", term: 4,
      interest: "大米出口与旅游业", ik: "food", rb: 50, stance: "友好", bl: "", x: 760, y: 300,
      trait: "世界最大的稻米出口国，旅游业占两成收入，军方与文官政府轮流做庄" },
    { id: "bihuan", name: "碧环联邦", short: "碧环", capital: "棕榈城", cont: "dong", tier: "great", kinds: ["岛国", "新兴市场", "资源国"], geo: "island", grow: 4.8,
      flag: ["#1F7A6B", "#F4F1E8", "#C9962B"], fl: { l: "h2", e: "ring", c: "#C9962B" },
      pop: 21800, gdp: 47000, mil: 46, tech: 40, industry: "煤炭镍矿 · 棕榈油 · 电商 · 纺织", exp: "energy", res: 0.09, food: 0.1,
      system: "联邦总统制", leadTitle: "总统", leader: "总统 苏迪尔曼·普拉", pool: "sa", term: 5,
      interest: "群岛航道与镍矿话语权", ik: "sealane", rb: 46, stance: "中立", bl: "", x: 800, y: 500,
      trait: "一万七千个岛组成的联邦，镍与煤炭是硬通货，地震海啸是常态" },
    { id: "lanmei", name: "澜湄共和国", short: "澜湄", capital: "湄安", cont: "dong", tier: "small", kinds: ["新兴市场"], geo: "coastal",
      flag: ["#B03A2E", "#F4E9D8"], fl: { l: "v2", e: "wave", c: "#F4E9D8" },
      pop: 8100, gdp: 8900, mil: 52, tech: 36, industry: "电子组装 · 纺织鞋类 · 咖啡 · 海产", exp: "manu", res: 0.03, food: 0.06,
      system: "社会主义共和制", leadTitle: "总理", leader: "总理 黎光海", pool: "sa", term: 5,
      interest: "承接产业转移与南方海域", ik: "sealane", rb: 38, stance: "中立", bl: "", x: 830, y: 310,
      trait: "窄长的沿海国家，制造业增速全东洲最快，承接了大量自东澜转出的加工订单" }
  ];

  /* 国家性格：trait 是给人看的散文，nature 才是模拟里真正起作用的秉性。
     八类各有四个权重：mil（军费目标）/ ally（结盟倾向）/ trade（贸易开放）/ sanc、war（危机反应）。
     强度 natureW 1–2，2 表示这类秉性更鲜明，权重按倍数放大。 */
  var NATURES = {
    trade: { n: "贸易立国", ally: 1, trade: 5, sanc: -1, war: -1, mil: -2 },
    military: { n: "军事强国", ally: 0, trade: -2, sanc: 5, war: 4, mil: 6 },
    balance: { n: "均势外交", ally: 3, trade: 2, sanc: -1, war: -1, mil: 1 },
    peace: { n: "和平主义", ally: 2, trade: 2, sanc: -4, war: -3, mil: -4 },
    resource: { n: "资源立国", ally: 0, trade: 1, sanc: 1, war: 1, mil: 2 },
    tech: { n: "科技立国", ally: 2, trade: 4, sanc: 0, war: 0, mil: 0 },
    regional: { n: "地区强国", ally: 2, trade: 1, sanc: 2, war: 2, mil: 3 },
    opportunist: { n: "机会主义", ally: -2, trade: 0, sanc: 3, war: 2, mil: 1 }
  };
  var NATURE_OF = {
    tieling: ["military", 2], cuizhou: ["peace", 1], chisha: ["resource", 2], canglan: ["trade", 2],
    yinshan: ["tech", 1], shuangyuan: ["tech", 2], baijing: ["trade", 1], yuntai: ["balance", 1],
    nanyu: ["trade", 1], cangwu: ["peace", 1], hanhai: ["resource", 1], jinchuan: ["regional", 1],
    beiyuan: ["military", 2], songling: ["balance", 1], bingjiao: ["peace", 1],
    weilan: ["military", 2], aiselan: ["trade", 2], luojia: ["balance", 2], yinhai: ["trade", 1],
    alma: ["resource", 2], shenghui: ["peace", 1],
    nanan: ["resource", 1], yunling: ["resource", 1], hezhou: ["balance", 1], chilin: ["resource", 1],
    jiajiao: ["regional", 1], zhusha: ["resource", 2],
    xihe: ["tech", 2], linhan: ["tech", 2], fanhe: ["regional", 2], jinxiang: ["balance", 1],
    bihuan: ["resource", 2], lanmei: ["opportunist", 2]
  };
  COUNTRIES.forEach(function (co) {
    var q = NATURE_OF[co.id] || ["balance", 1];
    co.nature = q[0]; co.natureW = q[1];
  });

  /* 世仇对：历史积怨未解的对手，关系长期为负、易升级为制裁与战争（世界地图上以红色虚线相连） */
  var FEUD = {
    "chisha|zhusha": "近海油气田与能源定价权", "cuizhou|tieling": "跨境河流上游筑坝与粮食过境通道",
    "beiyuan|canglan": "北方航道与出海口", "nanan|yunling": "铜锂矿产区划界", "bihuan|xihe": "群岛以东海域划界与渔场"
  };

  /* 世界其余经济体（未单独建模的小国与地区汇总），只用于世界合计与份额口径 */
  var WORLD_REST = { n: "世界其余经济体", pop: 102000, gdp: 224000, d: "未单独建模的一百余个中小经济体" };

  /* 国际组织（全部原创虚构） */
  var ORGS = [
    { id: "gc", n: "环球理事会", en: "Global Council", kind: "全球综合", hq: "云台城", lead: "", all: true,
      d: "各国平等发声的最高讲坛，有权呼吁停火、通过集体制裁与援助决议；头两大经济体的反对可否决实质性决议。" },
    { id: "oya", n: "环洋同盟", en: "Oceanic Alliance", kind: "军事同盟", hq: "曜石城", lead: "weilan",
      d: "维朗联邦主导的集体防务集团，共同演习、共同立场，对东澜以竞争与防范为主调。" },
    { id: "tt", n: "铁枢条约组织", en: "Northland Pact", kind: "军事同盟", hq: "铁枢城", lead: "beiyuan",
      d: "北原联合体拉起的集体安全条约，成员多为资源型与内陆国，与环洋同盟长期对峙。" },
    { id: "eef", n: "能源输出国会议", en: "Energy Exporters Forum", kind: "资源协调", hq: "砾城", lead: "chisha",
      d: "主要能源出口国的产量协调机制，减产保价或增产稳价直接牵动全球能源价格。" },
    { id: "hca", n: "环中洲经济合作组织", en: "Central Continent Economic Partnership", kind: "区域经济", hq: "澜港", lead: "",
      d: "中洲及周边国家的关税减让与投资便利化机制，东澜是创始成员。" }
  ];

  /* 旧口径（0.20.0 及更早的 10 国数据），仅用于存档迁移 v1→v2 时换算体量 */
  var OLD_BASE = {
    beiyuan: { pop: 8600, gdp: 41000 }, canglan: { pop: 6200, gdp: 36000 }, chisha: { pop: 4300, gdp: 21000 },
    yinshan: { pop: 3800, gdp: 30000 }, cuizhou: { pop: 7200, gdp: 19000 }, shuangyuan: { pop: 2100, gdp: 24000 },
    nanyu: { pop: 3100, gdp: 15000 }, tieling: { pop: 5200, gdp: 17000 }, baijing: { pop: 1400, gdp: 12000 },
    yuntai: { pop: 900, gdp: 22000 }
  };

  HX.intlData = {
    CONTINENTS: CONTINENTS, TIERS: TIERS, COUNTRIES: COUNTRIES, NAME_POOLS: NAME_POOLS,
    NATURES: NATURES, ORGS: ORGS, WORLD_REST: WORLD_REST, OLD_BASE: OLD_BASE, FEUD: FEUD
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
