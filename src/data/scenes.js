/* ============================================================
   HX_SCENE_LIB —— 场景视觉资产索引（V9.0）
   ------------------------------------------------------------
   · 每条资产一个唯一 ID，文件 assets/scenes/<id>.jpg（640×360，16:9）
   · 字段：id / cat / use（用于哪类界面）/ tags（匹配词）/
           region（适用区域）/ industry（适用行业）/ ptype（工程类型）/
           cond（阶段或条件）/ w / h / source / license
   · 代码里一律经 HX.assets 取图，禁止在页面各处硬编码图片路径。
   · 全部为 AI 原创生成（source:"aigen"），授权随项目使用（license:"project"）。
   ============================================================ */
var HX_SCENE_LIB = [
  /* —— A 国家与省域 —— */
  { id:"cap-panorama", cat:"region", use:["start","map","province"], tags:["首都","全景","天际线"], region:"zhongjing", industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"cap-cbd", cat:"region", use:["map","province"], tags:["首都","中央商务区","高楼"], region:"zhongjing", industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"cap-admin", cat:"gov", use:["map","office"], tags:["首都","国家机关","办公"], region:"zhongjing", industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"prov-coastal", cat:"region", use:["map","province"], tags:["沿海","省会","海湾"], region:null, industry:null, ptype:null, cond:"coastal", w:640, h:360, source:"aigen", license:"project" },
  { id:"prov-inland", cat:"region", use:["map","province"], tags:["内陆","省会","江河"], region:null, industry:null, ptype:null, cond:"inland", w:640, h:360, source:"aigen", license:"project" },
  { id:"port-city", cat:"region", use:["map","province","industry"], tags:["港口","沿海","集装箱"], region:null, industry:null, ptype:"port", cond:"coastal", w:640, h:360, source:"aigen", license:"project" },
  { id:"industrial-city", cat:"region", use:["map","province"], tags:["工业","烟囱","厂房"], region:null, industry:"manufacture", ptype:null, cond:"industrial", w:640, h:360, source:"aigen", license:"project" },
  { id:"resource-city", cat:"region", use:["map","province"], tags:["矿业","资源","山城"], region:null, industry:"energy", ptype:null, cond:"resource", w:640, h:360, source:"aigen", license:"project" },

  /* —— A2 省域产业类型场景（32 省世界 TRAITS 13 类，每类 2 张）—— */
  { id:"prov-metro-a", cat:"region", use:["map","province"], tags:["直辖市","省会","天际线","都会"], region:null, industry:null, ptype:null, cond:"metro", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-metro-b", cat:"region", use:["map","province"], tags:["直辖市","省会","商务区","大道"], region:null, industry:null, ptype:null, cond:"metro", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-coastalmfg-a", cat:"region", use:["map","province"], tags:["沿海制造","工业园","厂房"], region:null, industry:"manufacture", ptype:null, cond:"coastal_mfg", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-coastalmfg-b", cat:"region", use:["map","province"], tags:["沿海制造","车间","流水线"], region:null, industry:"manufacture", ptype:null, cond:"coastal_mfg", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-porttrade-a", cat:"region", use:["map","province"], tags:["港口贸易","集装箱","码头"], region:null, industry:null, ptype:"port", cond:"port_trade", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-porttrade-b", cat:"region", use:["map","province"], tags:["港口贸易","保税区","物流园"], region:null, industry:null, ptype:"port", cond:"port_trade", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-logi-a", cat:"region", use:["map","province"], tags:["物流枢纽","铁路","货运"], region:null, industry:null, ptype:"rail", cond:"logi", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-logi-b", cat:"region", use:["map","province"], tags:["物流枢纽","分拣中心","快递"], region:null, industry:null, ptype:null, cond:"logi", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-tech-a", cat:"region", use:["map","province"], tags:["科创","高新区","研发园区"], region:null, industry:null, ptype:null, cond:"tech", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-tech-b", cat:"region", use:["map","province"], tags:["科创","实验室","洁净室"], region:null, industry:null, ptype:null, cond:"tech", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-heavy-a", cat:"region", use:["map","province"], tags:["重工业","钢铁","高炉"], region:null, industry:"manufacture", ptype:null, cond:"heavy", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-heavy-b", cat:"region", use:["map","province"], tags:["重工业","机械","车间"], region:null, industry:"manufacture", ptype:null, cond:"heavy", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-energy-a", cat:"region", use:["map","province"], tags:["能源","电厂","冷却塔"], region:null, industry:"energy", ptype:null, cond:"energy", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-energy-b", cat:"region", use:["map","province"], tags:["能源","风电","光伏"], region:null, industry:"energy", ptype:null, cond:"energy", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-agri-a", cat:"region", use:["map","province"], tags:["农业","农田","平原"], region:null, industry:"agri", ptype:null, cond:"agri", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-agri-b", cat:"region", use:["map","province"], tags:["农业","大棚","合作社"], region:null, industry:"agri", ptype:null, cond:"agri", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-eco-a", cat:"region", use:["map","province"], tags:["生态","林区","山地"], region:null, industry:null, ptype:null, cond:"eco", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-eco-b", cat:"region", use:["map","province"], tags:["生态","湿地","保护区"], region:null, industry:null, ptype:null, cond:"eco", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-tourism-a", cat:"region", use:["map","province"], tags:["旅游","古镇","水乡"], region:null, industry:null, ptype:null, cond:"tourism", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-tourism-b", cat:"region", use:["map","province"], tags:["旅游","景区","山岳"], region:null, industry:null, ptype:null, cond:"tourism", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-outflow-a", cat:"region", use:["map","province"], tags:["人口流出","空心村","山区"], region:null, industry:null, ptype:null, cond:"outflow", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-outflow-b", cat:"region", use:["map","province"], tags:["人口流出","务工","汽车站"], region:null, industry:null, ptype:null, cond:"outflow", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-rich-a", cat:"region", use:["map","province"], tags:["发达","商业中心","夜景"], region:null, industry:null, ptype:null, cond:"rich", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-rich-b", cat:"region", use:["map","province"], tags:["发达","新区","商务园区"], region:null, industry:null, ptype:null, cond:"rich", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-transfer-a", cat:"region", use:["map","province"], tags:["转移支付","县城","山区"], region:null, industry:null, ptype:null, cond:"transfer", w:1280, h:720, source:"aigen", license:"project" },
  { id:"prov-transfer-b", cat:"region", use:["map","province"], tags:["转移支付","乡村公路","学校"], region:null, industry:null, ptype:"road", cond:"transfer", w:1280, h:720, source:"aigen", license:"project" },

  /* —— A3 V9 叙事事件现场（14 类 theme，克制文学纪实风）—— */
  { id:"v9-ev-office", cat:"event", use:["event","story"], tags:["机关","楼道","加班"], region:null, industry:null, ptype:null, cond:"v9_office", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-meeting", cat:"event", use:["event","story"], tags:["会议","空会议室","长桌"], region:null, industry:null, ptype:null, cond:"v9_meeting", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-field", cat:"event", use:["event","story"], tags:["基层","县域","走访"], region:null, industry:null, ptype:null, cond:"v9_field", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-village", cat:"event", use:["event","story"], tags:["乡野","院坝","山村"], region:null, industry:null, ptype:null, cond:"v9_village", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-factory", cat:"event", use:["event","story"], tags:["企业","车间","图纸"], region:null, industry:null, ptype:null, cond:"v9_factory", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-disaster", cat:"event", use:["event","story"], tags:["险情","防汛","抢险"], region:null, industry:null, ptype:null, cond:"v9_disaster", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-home", cat:"event", use:["event","story"], tags:["家事","家属楼","夜灯"], region:null, industry:null, ptype:null, cond:"v9_home", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-night", cat:"event", use:["event","story"], tags:["深夜","台灯","文件"], region:null, industry:null, ptype:null, cond:"v9_night", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-funeral", cat:"event", use:["event","story"], tags:["送别","花圈","挽带"], region:null, industry:null, ptype:null, cond:"v9_funeral", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-reunion", cat:"event", use:["event","story"], tags:["重逢","老茶馆","旧窗"], region:null, industry:null, ptype:null, cond:"v9_reunion", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-memory", cat:"event", use:["event","story"], tags:["旧事","相册","旧信"], region:null, industry:null, ptype:null, cond:"v9_memory", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-policy", cat:"event", use:["event","story"], tags:["政务","文件","批注"], region:null, industry:null, ptype:null, cond:"v9_policy", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-town", cat:"event", use:["event","story"], tags:["城建","塔吊","新区"], region:null, industry:null, ptype:null, cond:"v9_town", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-street", cat:"event", use:["event","story"], tags:["街巷","早市","小城"], region:null, industry:null, ptype:null, cond:"v9_street", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-obituary", cat:"event", use:["event","story"], tags:["讣告","送别","花圈"], region:null, industry:null, ptype:null, cond:"v9_obituary", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-court", cat:"event", use:["event","story"], tags:["法庭","开庭","审判"], region:null, industry:null, ptype:null, cond:"v9_court", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-verdict", cat:"event", use:["event","story"], tags:["判决","卷宗","法槌"], region:null, industry:null, ptype:null, cond:"v9_verdict", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-jail", cat:"event", use:["event","story"], tags:["入狱","服刑","监室"], region:null, industry:null, ptype:null, cond:"v9_jail", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-investigation", cat:"event", use:["event","story"], tags:["审查","谈话","卷宗"], region:null, industry:null, ptype:null, cond:"v9_investigation", w:1280, h:720, source:"aigen", license:"project" },
  { id:"v9-ev-release", cat:"event", use:["event","story"], tags:["出狱","刑满","归途"], region:null, industry:null, ptype:null, cond:"v9_release", w:1280, h:720, source:"aigen", license:"project" },

  /* —— A4 回忆录九章旧照（v9 人生纪事各章头图）—— */
  { id:"mem-ch1", cat:"event", use:["memoir","story"], tags:["回忆录","初入仕途","旧照"], region:null, industry:null, ptype:null, cond:"memoir_ch1", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch2", cat:"event", use:["memoir","story"], tags:["回忆录","基层历练","土路"], region:null, industry:null, ptype:null, cond:"memoir_ch2", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch3", cat:"event", use:["memoir","story"], tags:["回忆录","重大改革","签字"], region:null, industry:null, ptype:null, cond:"memoir_ch3", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch4", cat:"event", use:["memoir","story"], tags:["回忆录","政治风波","会议室"], region:null, industry:null, ptype:null, cond:"memoir_ch4", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch5", cat:"event", use:["memoir","story"], tags:["回忆录","主政一方","江城"], region:null, industry:null, ptype:null, cond:"memoir_ch5", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch6", cat:"event", use:["memoir","story"], tags:["回忆录","时代转折","新旧"], region:null, industry:null, ptype:null, cond:"memoir_ch6", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch7", cat:"event", use:["memoir","story"], tags:["回忆录","权力责任","深夜"], region:null, industry:null, ptype:null, cond:"memoir_ch7", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch8", cat:"event", use:["memoir","story"], tags:["回忆录","离任交接","钥匙"], region:null, industry:null, ptype:null, cond:"memoir_ch8", w:1280, h:720, source:"aigen", license:"project" },
  { id:"mem-ch9", cat:"event", use:["memoir","story"], tags:["回忆录","晚年回望","长椅"], region:null, industry:null, ptype:null, cond:"memoir_ch9", w:1280, h:720, source:"aigen", license:"project" },

  /* —— B 城市与城区 —— */
  { id:"city-district", cat:"region", use:["map","city"], tags:["市区","大道","地市"], region:null, industry:null, ptype:null, cond:"city", w:640, h:360, source:"aigen", license:"project" },
  { id:"county-seat", cat:"region", use:["map","county"], tags:["县城","街区","县"], region:null, industry:null, ptype:null, cond:"county", w:640, h:360, source:"aigen", license:"project" },
  { id:"old-town", cat:"region", use:["map","city"], tags:["老城","旧街","巷"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"new-town", cat:"region", use:["map","city","project"], tags:["新区","建设","塔吊"], region:null, industry:null, ptype:"urban", cond:"new", w:640, h:360, source:"aigen", license:"project" },
  { id:"residential", cat:"region", use:["map","city","livelihood"], tags:["住宅","小区","居民"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"city-traffic", cat:"region", use:["map","city","transport"], tags:["交通","路口","公交"], region:null, industry:null, ptype:"road", cond:"urban", w:640, h:360, source:"aigen", license:"project" },
  { id:"city-park", cat:"region", use:["map","city","livelihood"], tags:["公园","绿化","河畔"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },

  /* —— C 乡镇与农村 —— */
  { id:"town-street", cat:"region", use:["map","town"], tags:["乡镇","街道","集市"], region:null, industry:null, ptype:null, cond:"town", w:640, h:360, source:"aigen", license:"project" },
  { id:"township-gov", cat:"gov", use:["map","office"], tags:["乡镇政府","大院","旗帜"], region:null, industry:null, ptype:null, cond:"town", w:640, h:360, source:"aigen", license:"project" },
  { id:"village-houses", cat:"region", use:["map","village"], tags:["村庄","农舍","梯田"], region:null, industry:null, ptype:null, cond:"village", w:640, h:360, source:"aigen", license:"project" },
  { id:"village-road", cat:"transport", use:["map","village","project"], tags:["村道","公路","乡道"], region:null, industry:null, ptype:"road", cond:"rural", w:640, h:360, source:"aigen", license:"project" },
  { id:"farmland", cat:"region", use:["map","village","agri"], tags:["农田","水稻","梯田"], region:null, industry:"agri", ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"agri-park", cat:"industry", use:["industry","project"], tags:["农业园","大棚","冷链"], region:null, industry:"agri", ptype:"agri", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"rural-school", cat:"livelihood", use:["livelihood","facility","event"], tags:["乡村小学","学校","操场"], region:null, industry:null, ptype:null, cond:"rural", w:640, h:360, source:"aigen", license:"project" },
  { id:"village-clinic", cat:"livelihood", use:["livelihood","facility","event"], tags:["乡镇卫生院","诊所","医疗"], region:null, industry:null, ptype:null, cond:"town", w:640, h:360, source:"aigen", license:"project" },
  { id:"village-service", cat:"livelihood", use:["livelihood","facility"], tags:["村服务点","便民","公告栏"], region:null, industry:null, ptype:null, cond:"village", w:640, h:360, source:"aigen", license:"project" },

  /* —— D 政府机关与办公 —— */
  { id:"gov-nation", cat:"gov", use:["office","map"], tags:["国家机关","广场","台阶"], region:"zhongjing", industry:null, ptype:null, cond:"nation", w:640, h:360, source:"aigen", license:"project" },
  { id:"gov-prov", cat:"gov", use:["office","map"], tags:["省政府","机关","广场"], region:null, industry:null, ptype:null, cond:"province", w:640, h:360, source:"aigen", license:"project" },
  { id:"gov-city", cat:"gov", use:["office","map"], tags:["市政府","机关","大楼"], region:null, industry:null, ptype:null, cond:"city", w:640, h:360, source:"aigen", license:"project" },
  { id:"gov-county", cat:"gov", use:["office","map"], tags:["县政府","院子","机关"], region:null, industry:null, ptype:null, cond:"county", w:640, h:360, source:"aigen", license:"project" },
  { id:"gov-town", cat:"gov", use:["office","map"], tags:["镇政府","便民","小楼"], region:null, industry:null, ptype:null, cond:"town", w:640, h:360, source:"aigen", license:"project" },
  { id:"dept-org", cat:"office", use:["office","dossier"], tags:["组织部","档案柜","干部"], region:null, industry:null, ptype:null, cond:"org", w:640, h:360, source:"aigen", license:"project" },
  { id:"dept-fiscal", cat:"office", use:["office","budget"], tags:["财政局","账本","报表"], region:null, industry:null, ptype:null, cond:"fiscal", w:640, h:360, source:"aigen", license:"project" },
  { id:"dept-drc", cat:"office", use:["office","project"], tags:["发改委","规划","项目"], region:null, industry:null, ptype:null, cond:"drc", w:640, h:360, source:"aigen", license:"project" },
  { id:"dept-discipline", cat:"office", use:["office","crisis"], tags:["纪委","谈话","案卷"], region:null, industry:null, ptype:null, cond:"discipline", w:640, h:360, source:"aigen", license:"project" },
  { id:"office-leader", cat:"office", use:["office","meeting"], tags:["领导办公室","办公桌","书柜"], region:null, industry:null, ptype:null, cond:"leader", w:640, h:360, source:"aigen", license:"project" },
  { id:"office-staff", cat:"office", use:["office"], tags:["科员","办公室","工位"], region:null, industry:null, ptype:null, cond:"staff", w:640, h:360, source:"aigen", license:"project" },
  { id:"service-hall", cat:"office", use:["office","livelihood"], tags:["政务大厅","窗口","排队"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"archive-room", cat:"office", use:["office","dossier"], tags:["档案室","卷宗","库房"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"press-hall", cat:"office", use:["office","event"], tags:["发布厅","记者","话筒"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"reception-room", cat:"office", use:["office","meeting"], tags:["会客室","接待","握手"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },

  /* —— E 会议与政治活动 —— */
  { id:"meet-party", cat:"meeting", use:["meeting"], tags:["常委会","党委","长桌"], region:null, industry:null, ptype:null, cond:"standing", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-gov", cat:"meeting", use:["meeting"], tags:["政府常务会","会议","屏幕"], region:null, industry:null, ptype:null, cond:"exec", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-econ", cat:"meeting", use:["meeting","event"], tags:["经济工作会","礼堂","主席台"], region:null, industry:null, ptype:null, cond:"econ", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-org", cat:"meeting", use:["meeting"], tags:["组织工作会","人事","名单"], region:null, industry:null, ptype:null, cond:"org", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-appoint", cat:"meeting", use:["meeting","event"], tags:["任免","宣誓","任职"], region:null, industry:null, ptype:null, cond:"appoint", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-project", cat:"meeting", use:["meeting","project"], tags:["项目会","图纸","模型"], region:null, industry:null, ptype:null, cond:"project", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-research", cat:"meeting", use:["meeting","event"], tags:["调研","企业","车间"], region:null, industry:null, ptype:null, cond:"research", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-report", cat:"meeting", use:["meeting","event"], tags:["汇报","请示","领导"], region:null, industry:null, ptype:null, cond:"report", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-cadre", cat:"meeting", use:["meeting"], tags:["干部大会","民主推荐","礼堂"], region:null, industry:null, ptype:null, cond:"cadre", w:640, h:360, source:"aigen", license:"project" },
  { id:"meet-policy", cat:"meeting", use:["meeting","event"], tags:["学习","文件","政策"], region:null, industry:null, ptype:null, cond:"policy", w:640, h:360, source:"aigen", license:"project" },

  /* —— F 企业与工业 —— */
  { id:"ent-hq", cat:"industry", use:["industry","dossier"], tags:["总部","写字楼","公司"], region:null, industry:"service", ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"industrial-park", cat:"industry", use:["industry","map","project"], tags:["园区","厂房","鸟瞰"], region:null, industry:"manufacture", ptype:"park", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"factory-modern", cat:"industry", use:["industry","project"], tags:["智能工厂","厂房","光伏"], region:null, industry:"manufacture", ptype:null, cond:"mature", w:640, h:360, source:"aigen", license:"project" },
  { id:"workshop-machinery", cat:"industry", use:["industry"], tags:["机械","机床","车间"], region:null, industry:"manufacture", ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"workshop-electric", cat:"industry", use:["industry"], tags:["电气","开关柜","装配"], region:null, industry:"manufacture", ptype:"elec", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"line-auto", cat:"industry", use:["industry"], tags:["自动化","产线","机械臂"], region:null, industry:"manufacture", ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"plant-energy", cat:"industry", use:["industry","transport"], tags:["新能源","风电","光伏"], region:null, industry:"energy", ptype:"energy", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"plant-auto", cat:"industry", use:["industry"], tags:["汽车","总装","焊接"], region:null, industry:"manufacture", ptype:"auto", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"plant-electronics", cat:"industry", use:["industry"], tags:["电子","无尘","贴片"], region:null, industry:"tech", ptype:"electronics", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"plant-steel", cat:"industry", use:["industry"], tags:["钢铁","冶炼","热轧"], region:null, industry:"manufacture", ptype:"steel", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"plant-chemical", cat:"industry", use:["industry"], tags:["化工","罐区","管道"], region:null, industry:"manufacture", ptype:"chemical", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"warehouse", cat:"industry", use:["industry","transport"], tags:["仓储","货架","叉车"], region:null, industry:"service", ptype:"logistics", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"lab", cat:"industry", use:["industry"], tags:["研发","实验室","样机"], region:null, industry:"tech", ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"ent-construction", cat:"industry", use:["industry","project"], tags:["在建","塔吊","钢架"], region:null, industry:null, ptype:null, cond:"new", w:640, h:360, source:"aigen", license:"project" },
  { id:"ent-bankrupt", cat:"industry", use:["industry"], tags:["停产","废弃","锈"], region:null, industry:null, ptype:null, cond:"bankrupt", w:640, h:360, source:"aigen", license:"project" },

  /* —— G 交通与重大基础设施 —— */
  { id:"rail-hsr", cat:"transport", use:["project","map","event"], tags:["高铁","动车","高架"], region:null, industry:null, ptype:"rail", cond:"operate", w:640, h:360, source:"aigen", license:"project" },
  { id:"rail-station", cat:"transport", use:["project","event"], tags:["车站","候车厅","站房"], region:null, industry:null, ptype:"rail", cond:"open", w:640, h:360, source:"aigen", license:"project" },
  { id:"rail-bridge", cat:"transport", use:["project"], tags:["铁路桥","跨江","钢桁"], region:null, industry:null, ptype:"rail", cond:"bridge", w:640, h:360, source:"aigen", license:"project" },
  { id:"rail-tunnel", cat:"transport", use:["project"], tags:["隧道","穿山","洞口"], region:null, industry:null, ptype:"rail", cond:"tunnel", w:640, h:360, source:"aigen", license:"project" },
  { id:"rail-construction", cat:"transport", use:["project"], tags:["施工","桥墩","架梁"], region:null, industry:null, ptype:"rail", cond:"build", w:640, h:360, source:"aigen", license:"project" },
  { id:"highway", cat:"transport", use:["project","map"], tags:["高速","公路","互通"], region:null, industry:null, ptype:"road", cond:"highway", w:640, h:360, source:"aigen", license:"project" },
  { id:"road-rural", cat:"transport", use:["project","map"], tags:["县道","乡道","公路"], region:null, industry:null, ptype:"road", cond:"rural", w:640, h:360, source:"aigen", license:"project" },
  { id:"city-overpass", cat:"transport", use:["project","map"], tags:["立交","高架","城市"], region:null, industry:null, ptype:"road", cond:"urban", w:640, h:360, source:"aigen", license:"project" },
  { id:"river-bridge", cat:"transport", use:["project"], tags:["大桥","斜拉","跨江"], region:null, industry:null, ptype:"bridge", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"metro", cat:"transport", use:["project"], tags:["地铁","站台","轨道"], region:null, industry:null, ptype:"metro", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"transit-hub", cat:"transport", use:["project","map"], tags:["枢纽","客站","公交换乘"], region:null, industry:null, ptype:"hub", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"port-dock", cat:"transport", use:["project","industry"], tags:["码头","岸桥","货轮"], region:null, industry:null, ptype:"port", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"container-yard", cat:"transport", use:["project","industry"], tags:["集装箱","堆场","港口"], region:null, industry:"service", ptype:"port", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"airport", cat:"transport", use:["project","map"], tags:["机场","航站楼","飞机"], region:null, industry:null, ptype:"air", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"logistics-park", cat:"transport", use:["project","industry"], tags:["物流园","仓储","货运"], region:null, industry:"service", ptype:"logistics", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"power-plant", cat:"transport", use:["project"], tags:["电厂","冷却塔","电网"], region:null, industry:"energy", ptype:"power", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"substation", cat:"transport", use:["project"], tags:["变电站","输电","变压器"], region:null, industry:"energy", ptype:"power", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"reservoir", cat:"transport", use:["project"], tags:["水库","大坝","水利"], region:null, industry:null, ptype:"water", cond:null, w:640, h:360, source:"aigen", license:"project" },

  /* —— H 民生与社会 —— */
  { id:"school", cat:"livelihood", use:["livelihood","facility","event"], tags:["学校","操场","教学楼"], region:null, industry:null, ptype:"school", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"university", cat:"livelihood", use:["livelihood","facility"], tags:["大学","校园","图书馆"], region:null, industry:null, ptype:"university", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"hospital", cat:"livelihood", use:["livelihood","facility","event"], tags:["医院","急诊","门诊"], region:null, industry:null, ptype:"hospital", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"elderly", cat:"livelihood", use:["livelihood","facility"], tags:["养老","敬老院","庭院"], region:null, industry:null, ptype:"elderly", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"community", cat:"livelihood", use:["livelihood","facility"], tags:["社区","服务站","活动室"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"shopping-street", cat:"livelihood", use:["livelihood","map"], tags:["商业街","步行街","商铺"], region:null, industry:"service", ptype:"commercial", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"market", cat:"livelihood", use:["livelihood","facility"], tags:["农贸市场","摊位","菜场"], region:null, industry:null, ptype:"market", cond:null, w:640, h:360, source:"aigen", license:"project" },
  { id:"medical-care", cat:"livelihood", use:["livelihood","event"], tags:["病房","护理","医疗"], region:null, industry:null, ptype:null, cond:null, w:640, h:360, source:"aigen", license:"project" },

  /* —— I 新闻事件 —— */
  { id:"ev-signing", cat:"event", use:["event","news"], tags:["签约","合作","握手"], region:null, industry:null, ptype:null, cond:"signing", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-groundbreaking", cat:"event", use:["event","news"], tags:["开工","奠基","动土"], region:null, industry:null, ptype:null, cond:"groundbreaking", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-completion", cat:"event", use:["event","news"], tags:["竣工","建成","启用"], region:null, industry:null, ptype:null, cond:"completion", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-investment", cat:"event", use:["event","news"], tags:["招商","投资","洽谈"], region:null, industry:null, ptype:null, cond:"investment", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-renewal", cat:"event", use:["event","news"], tags:["旧改","棚改","城市更新"], region:null, industry:null, ptype:null, cond:"renewal", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-forum", cat:"event", use:["event","news"], tags:["论坛","大会","会场"], region:null, industry:null, ptype:null, cond:"forum", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-flood", cat:"event", use:["event","news"], tags:["洪涝","防汛","抢险"], region:null, industry:null, ptype:null, cond:"flood", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-accident", cat:"event", use:["event","news"], tags:["事故","安全","救援"], region:null, industry:null, ptype:null, cond:"accident", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-pollution", cat:"event", use:["event","news"], tags:["污染","环保","督察"], region:null, industry:null, ptype:null, cond:"pollution", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-livelihood", cat:"event", use:["event","news"], tags:["民生","走访","群众"], region:null, industry:null, ptype:null, cond:"livelihood", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-policy", cat:"event", use:["event","news"], tags:["政策","发布","文件"], region:null, industry:null, ptype:null, cond:"policy", w:640, h:360, source:"aigen", license:"project" },
  { id:"ev-reform", cat:"event", use:["event","news"], tags:["改革","会议","部署"], region:null, industry:null, ptype:null, cond:"reform", w:640, h:360, source:"aigen", license:"project" },

  /* —— J 国际与世界（V13） —— */
  { id:"intl-summit", cat:"intl", use:["intl","news"], tags:["国际峰会","外交","国事访问","会谈"], region:null, industry:null, ptype:null, cond:"summit", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-treaty", cat:"intl", use:["intl","news"], tags:["条约","外交签约","协定","和平条约"], region:null, industry:null, ptype:null, cond:"treaty", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-war", cat:"intl", use:["intl","news"], tags:["战争","边境","军事冲突","停火"], region:null, industry:null, ptype:null, cond:"war", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-capital-a", cat:"intl", use:["intl","news"], tags:["外国首都","工业城市","天际线"], region:null, industry:null, ptype:null, cond:"capital_a", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-capital-b", cat:"intl", use:["intl","news"], tags:["外国首都","海港","议会"], region:null, industry:null, ptype:null, cond:"capital_b", w:1280, h:720, source:"aigen", license:"project" },

  /* —— J2 国际世界十国首都实景（V13 补齐：每个虚构国家一张专属首都图，1280×720） —— */
  { id:"intl-cap-beiyuan", cat:"intl", use:["intl","news"], tags:["北原联合体","铁枢城","重工业","首都"], region:null, industry:"manufacture", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-canglan", cat:"intl", use:["intl","news"], tags:["沧澜共和国","澜港","海港","金融","首都"], region:null, industry:"service", ptype:"port", cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-chisha", cat:"intl", use:["intl","news"], tags:["赤砂联邦","砾城","能源","石化","首都"], region:null, industry:"energy", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-yinshan", cat:"intl", use:["intl","news"], tags:["银杉王国","银都","金融","精密仪器","首都"], region:null, industry:"service", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-cuizhou", cat:"intl", use:["intl","news"], tags:["翠洲联盟","禾城","农业","田园","首都"], region:null, industry:"agri", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-shuangyuan", cat:"intl", use:["intl","news"], tags:["霜原公国","雪枢","科研","寒地","首都"], region:null, industry:"tech", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-nanyu", cat:"intl", use:["intl","news"], tags:["南屿群岛国","珊瑚港","群岛","港口","首都"], region:null, industry:"service", ptype:"port", cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-tieling", cat:"intl", use:["intl","news"], tags:["铁岭汗国","黑石城","采矿","钢铁","首都"], region:null, industry:"energy", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-baijing", cat:"intl", use:["intl","news"], tags:["白鲸自治领","鲸湾","航运","渔港","首都"], region:null, industry:"service", ptype:"port", cond:"capital", w:1280, h:720, source:"aigen", license:"project" },
  { id:"intl-cap-yuntai", cat:"intl", use:["intl","news"], tags:["云台城邦","云台城","数字","会展","首都"], region:null, industry:"tech", ptype:null, cond:"capital", w:1280, h:720, source:"aigen", license:"project" },

  /* —— K 国家运行与居民生活（V13） —— */
  { id:"command-center", cat:"gov", use:["command"], tags:["运行指挥中心","调度","数据大屏"], region:null, industry:null, ptype:null, cond:"command", w:1280, h:720, source:"aigen", license:"project" },
  { id:"hh-life", cat:"livelihood", use:["hh","news"], tags:["居民生活","家庭","晚饭"], region:null, industry:null, ptype:null, cond:"family", w:1280, h:720, source:"aigen", license:"project" },
  { id:"biz-negotiation", cat:"event", use:["event","news","intl"], tags:["谈判","商务","备忘录"], region:null, industry:null, ptype:null, cond:"negotiation", w:1280, h:720, source:"aigen", license:"project" },
  { id:"city-night", cat:"region", use:["map","province","news"], tags:["城市夜景","灯光","江景"], region:null, industry:null, ptype:null, cond:"night", w:1280, h:720, source:"aigen", license:"project" }
];
/* J3 国际世界扩容（V14）：新增长的二十余国首都全景为程序化矢量图（HX.intlArt.capitalUri），
   不落位图、不引外链，逐国按产业/地理/时段生成；此处按国家表自动登记，资源库与配图规则同一来源。 */
(function () {
  var ID = (typeof window !== "undefined") && window.HX && window.HX.intlData;
  if (!ID || !ID.COUNTRIES || typeof HX_SCENE_LIB === "undefined") return;
  var IND = { manu: "manufacture", agri: "agri", energy: "energy", tech: "tech", svc: "service" };
  ID.COUNTRIES.forEach(function (co) {
    var id = "intl-cap-" + co.id;
    if (HX_SCENE_LIB.some(function (x) { return x.id === id; })) return;
    HX_SCENE_LIB.push({ id: id, cat: "intl", use: ["intl", "news"], tags: [co.name, co.capital, co.industry.split(" · ")[0], "首都"],
      region: null, industry: IND[co.exp] || null, ptype: co.geo === "island" ? "port" : null, cond: "capital", w: 1280, h: 720, source: "svg", license: "project" });
  });
})();