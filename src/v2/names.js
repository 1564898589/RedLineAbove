/* data/names —— 架空国家「东澜共和国」的省名与各类地名/人名/企业名生成池（全部虚构） */
(function () {
  var HX = window.HX = window.HX || {};

  var PROVINCES = [
    { name: "北原省", short: "北原", cap: "原州市" },
    { name: "东澜省", short: "东澜", cap: "临澜市" },
    { name: "岭西省", short: "岭西", cap: "安岭市" },
    { name: "朔川省", short: "朔川", cap: "朔川市" },
    { name: "沧原省", short: "沧原", cap: "沧原市" },
    { name: "望海省", short: "望海", cap: "望海市" },
    { name: "松川省", short: "松川", cap: "松川市" },
    { name: "溪宁省", short: "溪宁", cap: "溪宁市" },
    { name: "丹岭省", short: "丹岭", cap: "丹岭市" },
    { name: "雁北省", short: "雁北", cap: "雁州市" },
    { name: "白麓省", short: "白麓", cap: "白麓市" },
    { name: "青屿省", short: "青屿", cap: "青屿市" },
    { name: "岳川省", short: "岳川", cap: "岳川市" },
    { name: "临沅省", short: "临沅", cap: "临沅市" },
    { name: "南屿省", short: "南屿", cap: "南屿市" },
    { name: "汉原省", short: "汉原", cap: "汉原市" },
    { name: "澄江省", short: "澄江", cap: "澄江市" },
    { name: "越川省", short: "越川", cap: "越川市" },
    { name: "苍岭省", short: "苍岭", cap: "苍岭市" },
    { name: "淮宁省", short: "淮宁", cap: "淮宁市" },
    { name: "洛原省", short: "洛原", cap: "洛原市" },
    { name: "燕岭省", short: "燕岭", cap: "燕岭市" },
    { name: "沂原省", short: "沂原", cap: "沂原市" },
    { name: "峨川省", short: "峨川", cap: "峨川市" },
    { name: "宁朔省", short: "宁朔", cap: "宁朔市" },
    { name: "海岚省", short: "海岚", cap: "海岚市" },
    { name: "龙原省", short: "龙原", cap: "龙原市" },
    { name: "凤川省", short: "凤川", cap: "凤川市" }
  ];
  var MUNIS = [
    { name: "云津市", short: "云津", cap: "云津市" },
    { name: "天岚市", short: "天岚", cap: "天岚市" },
    { name: "临港市", short: "临港", cap: "临港市" },
    { name: "锦原市", short: "锦原", cap: "锦原市" }
  ];

  var CITY_P = "云临安东南西北中青白苍松柏榆桐枫丹赤金银玉石沙河江湖海山岭峰谷原川源溪泉岚洲浦湾桥城阳平宁丰兴隆昌盛明清永泰康福瑞德义新华";
  var CITY_S = "州城安宁平阳川源河溪泉林原岭峰山石桥湾港浦洲津渡关口门台坪塘昌盛兴隆丰泰康定远明清和顺通";
  var CTY_P = "云临安东南西北中青白苍松柏榆桐枫丹赤金银玉石沙河江湖海山岭峰谷原川源溪泉岚洲浦湾桥城阳平宁丰兴隆昌盛明清永泰康福瑞德义新华";
  var CTY_S = "平宁安城阳川源河溪泉林原岭峰山石桥湾港浦洲津渡关口台坪塘昌盛兴隆丰泰康定远明清和顺通旺富乐";
  var TOWN_P = "新东大西小南中上双兴永安庆长平安富康福乐丰顺和明德仁义礼智信团结胜利前进光明红星红旗先锋建设工农联合人民广场中心城关镇北河柳松柏枫槐杨桃李杏梅兰竹菊荷莲桂榕樟";
  var TOWN_S = "桥湾港浦坪塘坝坡坳口关岭山石河溪泉井田村庄寨屯铺集坊园圃场窑炉滩洲沙河口渡边阳安平宁兴隆昌盛丰泰康福乐明清和水云霞";
  var VIL_P = "东大西小南中上双兴永安庆长平安富康福乐丰顺和明德仁义礼智信团结前进光明红星红旗先锋建设工农联合张家李家庄王家赵家刘家陈家杨家黄家周家吴家徐家孙家马家朱家胡家郭家何家高家林家罗家郑家梁家谢家宋家唐家许家韩家冯家邓家曹家彭家曾家肖家田家董家袁家潘家蒋家蔡家余家杜家叶家程家苏家魏家吕家丁家任家沈家姚家卢家姜家崔家钟家谭家陆家汪家范家廖家贾家夏家韦家付家方家白家邹家孟家熊家秦家邱家江家尹家薛家闫家段家雷家侯家龙家史家陶家黎家贺家顾家毛家郝家龚家邵家万家钱家严家武家戴家莫家孔家向家汤家";
  var VIL_SUF = "村湾坪坳桥河山岭铺集庄屯港洲塘坊寨峪沟园坡坝滩渡口井田寨坡桥头村尾沟口港湾";
  var HAMLET = ["东村", "西村", "南村", "北村", "中村", "新村", "老村", "上村", "下村", "前村", "后村", "河边", "桥头", "路口", "坳上", "坪里", "湾里", "岭下", "坪上", "寨里", "庄上", "铺里"];

  var SURNAME = ["王", "李", "张", "刘", "陈", "杨", "黄", "赵", "吴", "周", "徐", "孙", "马", "朱", "胡", "郭", "何", "高", "林", "罗", "郑", "梁", "谢", "宋", "唐", "许", "韩", "冯", "邓", "曹", "彭", "曾", "肖", "田", "董", "袁", "潘", "蒋", "蔡", "余", "杜", "叶", "程", "苏", "魏", "吕", "丁", "任", "沈", "姚", "卢", "姜", "崔", "钟", "谭", "陆", "汪", "范", "廖", "贾", "夏", "韦", "方", "白", "邹", "孟", "熊", "秦", "邱", "江", "尹", "薛", "段", "雷", "侯", "龙", "史", "陶", "黎", "贺", "顾", "郝", "龚", "邵", "万", "钱", "严", "武", "戴", "莫", "孔", "向", "汤"];
  var GIVEN = ["建", "国", "明", "华", "军", "平", "伟", "强", "刚", "勇", "杰", "涛", "峰", "斌", "宇", "浩", "鹏", "飞", "龙", "海", "波", "宁", "健", "磊", "超", "晨", "阳", "辉", "光", "亮", "春", "夏", "秋", "冬", "文", "武", "德", "志", "新", "民", "生", "福", "贵", "荣", "昌", "盛", "兴", "安", "康", "乐", "静", "雅", "敏", "慧", "淑", "芳", "兰", "梅", "菊", "竹", "云", "霞", "雪", "雨", "风", "月", "星", "辰", "晓", "红", "青", "松", "柏", "山", "河", "江", "洋", "帆", "航", "远", "征", "凯", "瑞", "祥", "和", "顺", "平", "正", "义", "礼", "智", "信", "诚", "勤", "俭", "谦", "让", "思", "远", "博", "学", "书", "画", "琴", "棋", "诗", "歌", "丹", "彤", "紫", "翠", "碧", "银", "玉", "珍", "珠", "玲", "莉", "婷", "娟", "秀", "英", "丽", "美", "佳", "怡", "欣", "悦", "欢", "爱", "友", "善", "良", "才", "俊", "豪", "宏", "伟", "承", "启", "泽", "润", "霖", "森", "林", "木", "金", "鑫", "杰", "浩", "澜", "汐"];
  var DOUBLES = ["子涵", "一鸣", "思远", "明哲", "嘉怡", "雨桐", "浩然", "文博", "静怡", "晓东", "建国", "志强", "秀英", "桂兰", "玉梅", "海燕", "丽华", "志明", "永刚", "晓峰", "立新", "春生", "秋月", "冬梅", "小军", "小燕", "卫东", "红梅", "国庆", "振华", "家豪", "雅婷", "欣怡", "梓涵", "宇航", "晨曦", "若曦", "天宇", "泽宇", "博文", "文韬", "思琪", "佳琪", "诗涵", "子轩", "浩宇", "宏伟", "德明", "学文", "正阳"];

  var ENT_BRAND = ["华", "恒", "鑫", "宏", "盛", "泰", "丰", "瑞", "兴", "东", "澜", "云", "青", "峰", "海", "天", "远方", "鼎", "凯", "航", "晨", "光", "金", "银", "龙", "凤", "翔", "宇", "远达", "顺达", "联合", "民生", "同心", "新宇", "恒通", "德胜", "永盛", "利民", "安泰", "康宁", "华信", "开泰", "腾达", "泰和", "嘉禾", "广源", "丰源", "福源"];
  var ENT_SUFF = {
    agr: ["农业发展", "农牧", "粮油", "农业科技", "果蔬种植", "水产养殖", "种业"],
    energy: ["能源集团", "矿业", "矿业集团", "新能源", "电力", "煤业", "油气"],
    mfg: ["精密制造", "装备制造", "电子科技", "机械", "汽车零部件", "新材料", "电气", "钢铁", "化工", "纺织", "食品工业", "医药制造"],
    constr: ["建设集团", "建工", "市政建设", "建筑安装", "路桥工程"],
    logi: ["物流", "物流集团", "港务", "供应链管理", "交通运输", "铁路物流"],
    trade: ["商贸", "贸易", "百货", "商业集团", "电商", "市场管理"],
    svc: ["生活服务", "物业集团", "餐饮管理", "文旅服务", "家政服务", "养老服务"],
    tech: ["科技", "信息技术", "软件", "大数据", "生物科技", "智能科技", "芯片技术"],
    tour: ["文旅集团", "旅游发展", "景区管理", "文化旅游", "旅业"],
    pub: ["公用事业", "水务集团", "燃气", "公共交通集团", "城投", "医疗健康"]
  };
  var ENT_KIND = ["集团有限公司", "股份有限公司", "有限责任公司", "有限公司", "有限公司", "厂", "合作社"];

  var RIVER_N = ["澜江", "沅水", "青河", "白川", "沧溪", "丹水", "松江", "岚河", "云溪", "雁河", "沂水", "汾湾河", "清源河", "玉带河", "锦水"];

  HX.names = {
    PROVINCES: PROVINCES, MUNIS: MUNIS,
    PROVINCE_CAPS: PROVINCES.map(function (p) { return p.cap; }).concat(MUNIS.map(function (p) { return p.cap; })),
    city: function (r, used) {
      for (var i = 0; i < 200; i++) {
        var n = CITY_P[r.int(0, CITY_P.length - 1)] + CITY_S[r.int(0, CITY_S.length - 1)] + "市";
        if (!used || !used[n]) { if (used) used[n] = 1; return n; }
      }
      var f = "新" + CITY_P[r.int(0, CITY_P.length - 1)] + "市"; if (used) used[f] = 1; return f;
    },
    county: function (r, used, preferType) {
      var types = preferType || "县";
      for (var i = 0; i < 300; i++) {
        var t = types;
        if (!preferType) t = r.chance(0.68) ? "县" : (r.chance(0.6) ? "县级市" : "区");
        var n = CTY_P[r.int(0, CTY_P.length - 1)] + CTY_S[r.int(0, CTY_S.length - 1)] + (t === "县级市" ? "市" : t);
        if (!used || !used[n]) { if (used) used[n] = 1; return n; }
      }
      var f = "新" + CTY_P[r.int(0, CTY_P.length - 1)] + CTY_S[r.int(0, CTY_S.length - 1)] + (types === "县级市" ? "市" : types);
      if (used) used[f] = 1; return f;
    },
    town: function (r, usedLocal) {
      for (var i = 0; i < 60; i++) {
        var t = r.chance(0.5) ? "镇" : (r.chance(0.5) ? "乡" : "街道");
        var base = TOWN_P[r.int(0, TOWN_P.length - 1)] + TOWN_S[r.int(0, TOWN_S.length - 1)];
        var n = base + t;
        if (!usedLocal || (!usedLocal[n] && !usedLocal["基" + base])) {
          if (usedLocal) { usedLocal[n] = 1; usedLocal["基" + base] = 1; }
          return { name: n, kind: t };
        }
      }
      return { name: "城关" + (usedLocal ? Object.keys(usedLocal).length : 1) + r.pick(["镇", "乡", "街道"]), kind: "镇" };
    },
    village: function (r, usedLocal) {
      for (var i = 0; i < 40; i++) {
        var isCom = r.chance(0.22);
        var base = r.chance(0.6)
          ? VIL_P[r.int(0, VIL_P.length - 1)] + VIL_SUF[r.int(0, VIL_SUF.length - 1)]
          : VIL_P[r.int(0, VIL_P.length - 1)] + r.pick(HAMLET);
        base = base.replace(/村$/, "");
        var n = base + (isCom ? "社区" : "村");
        if (!usedLocal || !usedLocal[n]) { if (usedLocal) usedLocal[n] = 1; return { name: n, kind: isCom ? "社区" : "村" }; }
      }
      return { name: "新村" + (usedLocal ? Object.keys(usedLocal).length : 1) + "村", kind: "村" };
    },
    person: function (r, used, sex) {
      for (var i = 0; i < 80; i++) {
        var sur = SURNAME[r.int(0, SURNAME.length - 1)];
        var g = r.chance(0.42) ? r.pick(DOUBLES) : GIVEN[r.int(0, GIVEN.length - 1)] + (r.chance(0.5) ? GIVEN[r.int(0, GIVEN.length - 1)] : "");
        var n = sur + g;
        if (!used || !used[n]) { if (used) used[n] = 1; return n; }
      }
      return SURNAME[r.int(0, SURNAME.length - 1)] + r.pick(DOUBLES) + (used ? Object.keys(used).length : "");
    },
    company: function (r, shortName, sector) {
      var brand = r.pick(ENT_BRAND);
      var word = r.pick(ENT_SUFF[sector] || ENT_SUFF.svc);
      var kind = r.pick(ENT_KIND);
      return shortName + brand + word + kind;
    },
    river: function (r) { return r.pick(RIVER_N); }
  };
})();
