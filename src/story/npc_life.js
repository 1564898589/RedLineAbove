/* V9 一般 NPC 全人生史 v2：为每个干部保留一份由真实字段推导、随事件追加的完整生年档案
   （出生—求学—入职—逐级任职—现职—健康转差—审查—退休—去世）。
   与 v1 的区别：开局前几十年的前史按出生年/学历/层级/年龄推出，现职的真实任命年写回 terms[0].y；
   不消耗世界生成的 RNG（只用 id 哈希），不改既有数值字段；存档以紧凑数组保存，旧档读档即补齐。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var CODE = { born: "生", school: "学", work: "工", post: "任", sick: "病", probe: "查", retire: "退", dead: "逝", gone: "去" };
  var LIFE_V = 4, CAP = 40;

  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function absYear(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function curG() { return root.G; }
  function h32(s) {
    var h = 2166136261 >>> 0; s = String(s || "");
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function schoolYears(edu) {
    edu = String(edu || "");
    if (/研究生|硕士|博士/.test(edu)) return 24;
    if (/大学|本科|专科|大专/.test(edu)) return 22;
    if (/中专|高中|职高/.test(edu)) return 19;
    return 18;
  }

  /* 层级阶梯：从基层起步，逐级向上；现职另记在 terms 上，不混进阶梯 */
  var LADDER = {
    county: [["县直机关科员", 22], ["副科长", 27], ["科室负责人", 31], ["乡镇党委副书记", 35], ["县局副局长", 39], ["县局局长", 43], ["县政府办主任", 46], ["副县长", 49]],
    city: [["县直机关科员", 22], ["乡镇副镇长", 28], ["乡镇党委书记", 32], ["县政府办主任", 36], ["县局局长", 40], ["县委副书记", 44], ["市局副局长", 47], ["市政府副秘书长", 50], ["副市长", 52]],
    prov: [["县直机关科员", 22], ["乡镇党委书记", 30], ["县长", 35], ["县委书记", 39], ["副市长", 43], ["市长", 47], ["市委书记", 51], ["副省长", 54], ["省委常委", 56]],
    nation: [["县直机关科员", 22], ["县委书记", 33], ["市长", 40], ["市委书记", 45], ["副省长", 50], ["省长", 53], ["省委书记", 56], ["国务委员", 59]],
    state: [["县直机关科员", 22], ["县委书记", 33], ["市长", 40], ["市委书记", 45], ["副省长", 50], ["省长", 53], ["省委书记", 56], ["国务委员", 59], ["中央部委部长", 61], ["中央议事局委员", 63]]
  };
  var LADDER_EDU = [["中学教师", 23], ["教研组长", 30], ["年级主任", 35], ["教导主任", 40], ["副校长", 45], ["校长", 49], ["教育部门负责人", 52]];
  var LADDER_BIZ = [["技术员", 23], ["班组长", 28], ["部门经理", 33], ["分公司负责人", 38], ["副总经理", 43], ["总经理", 47], ["董事长", 51]];
  var LADDER_OTHER = [["基层职员", 22], ["业务骨干", 28], ["科室负责人", 33], ["部门副职", 38], ["部门正职", 43], ["分管负责人", 47]];

  function ladderFor(n) {
    var t = String((n && n.title) || "");
    if (n && n.close) {
      if (/教授|老师|教师|校长|教研|院长/.test(t) || /教师|教育/.test(String(n.bg || ""))) return LADDER_EDU;
      if (/董事长|总经理|老板|经理|董事|公司|厂|商/.test(t)) return LADDER_BIZ;
      return (n.tier && LADDER[n.tier]) ? LADDER[n.tier] : LADDER_OTHER;
    }
    return LADDER[n.tier] || LADDER.county;
  }
  function seniorCap(n, age) {
    var l = ladderFor(n).length - 1;
    var t = String((n && n.title) || "");
    var head = /总议事长|主席|总理|委员长|议长|书记|省长|市长|县长|区长|镇长|部长|主任|局长|厅长|院长|校长|经理|老板|董事|总编/.test(t);
    if (age >= 58) return l;
    if (age >= 47) return Math.min(l, 6);
    if (age >= 37) return Math.min(l, head ? 4 : 3);
    return Math.min(l, head ? 2 : 1);
  }

  /* ---------- 生年档案（0.92.3）----------
     出生、求学、首任三笔在第一次建履历时落定（出生年 + 逐段校名与起止年 + 参加工作的年份），
     此后写进人物档案（n.bio），详档和人生时间线都读这一份，不再每次渲染重新推一遍。
     推法只用 id 哈希与本人既有字段（出生地/学历/年龄），不抽世界随机数、不改数值字段；
     开局前就是成年人的人，这几笔是补记 —— 从出生地与学历照实推，写进档后就固定不动。 */
  var BIO_V = 1;
  var SCHOOL_KIND = {
    primary: ["中心小学", "完小", "村小学"],
    junior: ["县第三中学", "县第一中学", "乡中学"],
    senior: ["县第一中学", "地区一中", "县第二中学"],
    vocational: ["地区师范学校", "县卫生学校", "地区财贸学校"],
    college: ["省师范学院", "省财经学院", "省农业学院"],
    two_year: ["地区师范专科学校", "省商业专科学校", "地区教育学院"],
    grad: ["省社会科学院研究生部", "部属高校研究生院", "省党校研究生班"]
  };
  function homeShort(n) {
    var s = String((n && (n.home || n.place)) || "").replace(/^原籍/, "");
    return s || "乡里";
  }
  function schoolChain(n, b) {
    var yrs = schoolYears(n.edu), out = [], h = h32(String((n && (n.id || n.name)) || "npc") + "|sch");
    var hs = homeShort(n);
    var push = function (k, from, to, nmPool) {
      if (to <= from) return;
      var nm = nmPool[(h + out.length * 7) % nmPool.length];
      if (!/^县|^地区|^省|^部属/.test(nm)) nm = hs + nm;
      out.push({ k: k, n: nm, y0: from, y1: to });
    };
    push("小学", b + 6, b + 12, SCHOOL_KIND.primary);
    push("初中", b + 12, b + 15, SCHOOL_KIND.junior);
    var edu = String(n.edu);
    if (yrs <= 19) push(/中专/.test(edu) ? "中专" : "高中", b + 15, b + yrs, /中专/.test(edu) ? SCHOOL_KIND.vocational : SCHOOL_KIND.senior);
    else {
      push("高中", b + 15, b + 18, SCHOOL_KIND.senior);
      if (yrs <= 22) {
        var coll = /专科|大专/.test(edu);
        push(coll ? "大专" : "大学", b + 18, b + yrs, coll ? SCHOOL_KIND.two_year : SCHOOL_KIND.college);
      } else {
        push("大学", b + 18, b + 22, SCHOOL_KIND.college);
        push("研究生", b + 22, b + yrs, SCHOOL_KIND.grad);
      }
    }
    return out;
  }
  function bioOf(n, G) {
    if (!n) return null;
    G = G || curG();
    var now = absYear(G), age = Math.max(16, Math.round(+n.age || 45));
    /* 归档后照旧用；本人年龄若被别的系统改过（重设人选、重新起底），按新年龄重推一遍 */
    if (n.bio && n.bio.v === BIO_V && n.bio.b && Math.abs((now - n.bio.b) - age) <= 1) return n.bio;
    var b = now - age, sch = schoolChain(n, b);
    /* 求学段不超过当下：年轻人刚出校门那几年，毕业年跟着当下收住 */
    while (sch.length && sch[sch.length - 1].y1 > now - 1) {
      var last = sch[sch.length - 1];
      last.y1 = Math.max(last.y0, now - 1);
      if (last.y1 <= last.y0) sch.pop(); else break;
    }
    var grad = sch.length ? sch[sch.length - 1].y1 : b + schoolYears(n.edu);
    var hv = h32(String(n.id || n.name || "npc") + "|life2");
    var work = grad + (hv % 3);
    if (work > now - 17) work = Math.max(grad, now - 17);
    n.bio = { v: BIO_V, b: b, sch: sch, grad: grad, first: { y: work } };
    return n.bio;
  }

  /* ---------- 幼年与求学逐年（0.92.5）----------
     出生后到毕业前，一年从年代池里取一句：票证年月说票证的事，电视进了村才说电视。
     按 id+年份 定句，不抽随机数也不落档 —— 渲染时现取，存读档不增重，翻档重建逐字相同。 */
  var CHILD_BANDS = [
    { k: "b1", from: 0, to: 1965 },
    { k: "b2", from: 1966, to: 1977 },
    { k: "b3", from: 1978, to: 1992 },
    { k: "b4", from: 1993, to: 2005 },
    { k: "b5", from: 2006, to: 2013 },
    { k: "b6", from: 2014, to: 9999 }
  ];
  var CHILD_EV = {
    b1: {
      c: ["跟着姐姐去挖野菜，篮子比人还高。",
        "村里办扫盲班，趴在窗台上听人念字。",
        "过年那天吃到白面馒头，是记事后头一件大事。",
        "煤油灯下大人开会，孩子在桌角睡着。",
        "逃荒的人从村口过，母亲把半碗粥端了出去。",
        "会数到一百那天，父亲难得露了个笑。"],
      u: ["筒子楼一层楼共用一个水龙头，接水要排队。",
        "副食本压在抽屉里，买什么都要划一道。",
        "院里孩子滚铁环、拍洋画，天黑才被喊回家。",
        "厂里的大喇叭每天响三遍，报完时间报天气。",
        "过年凭票买两斤带鱼，炸出来格外香。",
        "单位大院一到夏天就搬竹床出来纳凉，孩子睡到半夜才抱回去。"],
      s: ["学堂安在祠堂里，先生嗓门大，戒尺也大。",
        "课本靠借，一块石板写字，写完擦、擦了写。",
        "头一回考试，名次贴在山墙上，不敢去看。",
        "放学路上捡柴，书包里一半是柴火。",
        "先生夸字写得好，那本大字本一直留着。",
        "冬天手冻裂了，握笔直抖，功课没落下。"],
      h: ["学校在县城，住校搭伙，一个月回一趟家。",
        "课本扉页上写了名字，边上还包了书皮。",
        "晚自习点的是汽灯，灯下安静得能听见翻页声。",
        "俄语课上念单词，舌头总绕不过来。",
        "班里的黑板报一周一换，粉笔字写得端端正正。",
        "冬天教室生了炉子，靠窗的座位最抢手。"],
      d: ["省城的火车坐了一夜，下车时天还没亮。",
        "宿舍八个人一间，床头挂着洗脸袋。",
        "每月助学金发下来，先去食堂买饭票。",
        "图书馆的座位要趁早占，去晚了只能站着看。",
        "周末去劳动建校，挑土抬石头一下午。",
        "分配的去向贴在食堂门口，围了一层又一层人。"]
    },
    b2: {
      c: ["队里记工分，孩子也去地里拾麦穗。",
        "广播天天响，听不全懂，也跟着唱。",
        "口粮按人头分，添了人就是添了担子。",
        "父亲的名字写在队部墙上，他路过总要多看两眼。",
        "煤油按月发，天一黑就被赶上床。",
        "进城看见楼房那天，回来讲了一个冬天。"],
      u: ["厂区大院里同龄的娃成天凑在一块儿，饭点各家大人出来喊人。",
        "宣传队排节目，一群孩子跟在边上看热闹。",
        "粮店门口排长队，回来还得帮着择菜。",
        "家里换了蜂窝煤，搬煤球的活儿落到孩子头上。",
        "露天电影一放两部，搬着板凳早早占位。",
        "大人去了干校，一年见不上几面。"],
      s: ["学校离村八里，一天两趟，脚上全是泥。",
        "上课前先读报，读完再翻课本。",
        "课本不齐，两个人看一本，边抄边学。",
        "麦收时节全校下地，学农也是正课。",
        "字认得多了，替家里写信，也替邻居念信。",
        "教书的先生来了又走，课断过一阵，自己没松劲。"],
      h: ["学校停课那阵子，课桌搬去仓库落了一层灰。",
        "复课以后先学工，去厂里跟着师傅拧螺丝。",
        "学农的时候住村里，割麦子割到手上起泡。",
        "拉练走了几十里，背包里塞着干粮。",
        "宣传队到镇上演出，台下站满了人。",
        "招兵的消息一来，班里好几个报了名。"],
      d: ["班里同学来自厂矿农村，都是推荐来的。",
        "到了大学先下厂劳动，课本半年后才领到手。",
        "进校第一课是支农，背起铺盖去了农场。",
        "开卷考试，资料抄了厚厚一本。",
        "同学里有人带着工龄，年纪比老师还大。",
        "学校开会讲去向，一张调令就定了回哪儿。"]
    },
    b3: {
      c: ["包产到户头一年，家里的粮仓满了起来。",
        "村里有了头一台黑白电视，晚上半村的人都去挤。",
        "供销社的玻璃柜里摆着水果糖，攒钱买过一回。",
        "粮票攒在手绢里，跟着大人去粮站。",
        "家里添了弟妹，床板加宽了一块。",
        "过年杀猪，肉按票分，手里那方块记了很多年。"],
      u: ["家里头一回买了黑白电视，晚饭端到屏幕前吃。",
        "冰棍三分钱一根，零钱全进了小卖部。",
        "筒子楼里分了单独一间，终于是自己的屋子。",
        "挤公共汽车去赶集，被人流推着上去又推着下来。",
        "院里的大孩子成群结队，小的跟着屁股后头跑。",
        "副食店柜台上摆出了散装汽水。"],
      s: ["开学头一天，父亲把家里的鸡蛋卖了，凑齐学费。",
        "晚自习点蜡烛，四个人合用一盏。",
        "班主任罚抄错题十遍，抄到半夜。",
        "镇上的中学有了图书馆，借来的书翻了又翻。",
        "期末考前一月天天下雨，顶着塑料布去学校。",
        "有同学不念了，去学手艺，送到校门口谁也没说话。"],
      h: ["新书发下来，排在宿舍床头摞了半尺高。",
        "晚自习下课铃一响，自行车棚里挤成一团。",
        "食堂打饭排长队，搪瓷碗敲得叮当响。",
        "宿舍熄灯以后，有人打着手电看小说。",
        "月考名次贴在走廊上，从头看到尾才找到自己。",
        "班里元旦办晚会，有人弹吉他，围了半屋子人。"],
      d: ["校门口支着迎新的桌子，几个学生帮着搬行李。",
        "绿皮火车坐了十几个钟头，出站才觉得脚是软的。",
        "宿舍里天南地北的口音，聊到熄灯还停不下来。",
        "图书馆一早去占座，晚了就只能回宿舍看。",
        "周末礼堂放录像片，去晚的只能站在后排。",
        "布告栏里贴着分配名单，档案袋按系码成一排。"]
    },
    b4: {
      c: ["村里第一台彩电是谁家买的，孩子们天天去蹭。",
        "打工的人过年才回，蛇皮袋里掏出糖来。",
        "学费一学期一交，家长在灶台边掰着指头算。",
        "村口小卖部进了冰棍，奶油味的卖得最快。",
        "邮电所里打电话，说话先报自己的名字。",
        "家里砌了新屋，旧墙皮掉下来，孩子们在底下捡弹珠。"],
      u: ["家里装了座机，号码写在小本上挂在电话机旁。",
        "街口开了家录像厅，大人进去一待就是一下午。",
        "单位最后一次分房，赶上了个尾巴。",
        "借来的影碟一个院子轮着看，看坏过一张。",
        "家搬到县城边上，门口头一回通了公交车。",
        "副食店改成了自选商店，玻璃柜全拆了。"],
      s: ["开学摸底考完那几天，夜里翻来覆去睡不着。",
        "书包换成了双肩的，走路都挺起胸来。",
        "班上来了一位年轻的英语老师，全班跟着磁带念。",
        "住校头一晚，母亲烙的饼放在枕头边。",
        "晚自习散场，新装的路灯把回家那截路照亮了。",
        "班上比着攒邮票，攒满一本，换来先生一句夸。"],
      h: ["课桌上的书摞得比人还高，只留一块地方写字。",
        "晚自习教室灯火通明，走廊里贴满了错题。",
        "食堂的饭票换成了饭卡，刷一下就扣钱。",
        "宿舍楼下装了部 IC 卡电话，排队给家里报平安。",
        "学校运动会，班里做了一面大旗举着绕场跑。",
        "往届的学长回来讲经验，教室挤得插不进脚。"],
      d: ["校门口挂起迎新的横幅，路过的人都多看两眼。",
        "手头的钱掰着花，月底算账算了又算。",
        "宿舍楼下有公用电话，一人一张小磁卡，排队打。",
        "周末去学校的电脑房练打字，上机要先登记。",
        "图书馆的座位要抢，考研的人占了整整一层。",
        "招聘会上人挤人，简历打印了一沓揣在包里。"]
    },
    b5: {
      c: ["手机是舅舅带回来的，一家人围着看新奇。",
        "村里的路修成水泥的，跑急了膝盖摔破过。",
        "父母外出打工，跟着奶奶过，灶台边的小板凳早站惯了。",
        "村里的人一茬茬往镇上走，老屋空了好几间。",
        "过年的烟花是家里买的，大人说一年就这一回。",
        "跟母亲去父亲打工的地方，坐了两天两夜的火车。"],
      u: ["家里头一回添了台电脑，开机要等半天。",
        "家里搬进新小区，电梯验收前先爬了阵楼梯。",
        "大人给买衣裳总说买大一号，能多穿两年。",
        "随身的播放器里存了几十首歌，走路都在跟着哼。",
        "街边炸串摊一开张就排起队，零花钱全花在那一串上。",
        "商品房小区空地小，踢球得去体育场。"],
      s: ["雾霾天停过一次课，课本上的字反而记得更清。",
        "英语从三年级开课，家里咬牙买了复读机。",
        "课间攒卡片，被班主任收走过一回。",
        "电教室头一回放课件，全班看得眼睛发直。",
        "住校生自己卷铺盖，星期三家里捎咸菜来。",
        "县里中学来过招生老师，说考得好就能去读。"],
      h: ["课间跑到走廊尽头透口气，回来又是下一摞卷子。",
        "月考后全班按名次换座位，谁都不怎么说话。",
        "宿舍里偷偷藏了个手机，被收走一个学期。",
        "周末只放半天假，校门口的小吃摊挤满了人。",
        "老师把去年的分数线抄在黑板上，红粉笔写得很大。",
        "冬天早上跑操，呼出的白气糊了一脸。"],
      d: ["开学先办校园卡，进出宿舍楼都要刷卡。",
        "选课那天校园网卡得刷不进去。",
        "宿舍装了网线，晚上打游戏打到断网。",
        "寒暑假抢火车票，凌晨守在网上等放票。",
        "社团招新摆了一长排桌子，每个社团都送小礼品。",
        "期末周自习室通宵开放，桌上摆着书本和面包。"]
    },
    b6: {
      c: ["手机里能看动画，大人只许看二十分钟。",
        "镇上的集市搬进了新市场，周末赶集的人多了起来。",
        "老屋翻成了砖房，院子铺了水泥。",
        "那阵子哪儿也去不了，趴在窗台上看楼下空荡荡的街。",
        "县里组织夏令营，头一回去了市里的博物馆。",
        "生日那天，爷爷捉了只土鸡，说会念书的孩子该吃。"],
      u: ["小区门口开了便利店，零钱换成了刷手机。",
        "小区里的滑梯换了新的，周末排队都轮不过来。",
        "地铁修到了近郊，进城一趟快了一个钟头。",
        "街对面的公园翻修好了，傍晚全是遛弯的人。",
        "楼下快递柜天天塞满，取件要排半天队。",
        "生日那天家里订了蛋糕，外卖送到楼下。"],
      s: ["小学就开英语课，课本配着点读机。",
        "月考排进前十，老师在群里点了名。",
        "课间操换了新动作，全校练了一个星期。",
        "宿舍装上了空调，冬天不再冻手。",
        "晚自习多了一节，回家路上路灯把影子拉得很长。",
        "暑假去父亲打工的城市，坐了一回地铁。"],
      h: ["月考分数用手机查，排名一出来班级群里就炸了。",
        "课本和练习册堆满抽屉，同桌之间只隔一摞书。",
        "晚自习下课，操场的灯还亮着，有人还在跑步。",
        "宿舍装了空调，冬天的热水刷卡按时间供。",
        "教室后墙的黑板报换了又换，粉笔灰落在窗台上。",
        "周末回家，母亲把炖好的汤装进保温桶让带上。"],
      d: ["班级群、宿舍群、选课群，手机一天响个不停。",
        "选课系统一到点就崩，守着手机抢了半天。",
        "图书馆座位要提前预约，进馆刷校园卡。",
        "食堂外卖都能送到宿舍楼下，周末几乎不出校门。",
        "期末周图书馆通宵开放，有人抱着一摞书从早坐到晚。",
        "寒暑假做实习，简历上一行一行往下添。"]
    }
  };
  var CHILD_KINDS = { c: 1, u: 1, s: 1, h: 1, d: 1 };
  function childStage(age, gradAge) {
    if (age <= 15) return "s";
    if (age <= 17 || gradAge <= 19) return "h";
    return "d";
  }
  function childPatches(id, b, age0, age1, fill, kind) {
    var rows = [], used = {}, kk = CHILD_KINDS[kind] ? kind : "c";
    fill = (typeof fill === "number") ? fill : 45;
    for (var a = age0; a <= age1; a++) {
      var y = b + a, hv = h32(String(id) + "|cy" + y);
      if ((hv % 100) >= fill) continue;
      var band = bandOf(y), g = CHILD_EV[band.k] || {}, arr = g[kk];
      if (!arr || !arr.length) arr = g.s || g.c;
      if (!arr || !arr.length) continue;
      var idx = (hv >>> 9) % arr.length, hit = band.k + kk + "|" + idx;
      /* 同一个人一张表里不重样：撞了已用过的句子就顺延，仍只由 id 和年份定 */
      for (var t = 0; used[hit] && t < arr.length; t++) { idx = (idx + 1) % arr.length; hit = band.k + "|" + idx; }
      used[hit] = 1;
      rows.push({ age: a, y: y, t: arr[idx] });
    }
    return rows;
  }
  function bandOf(y) {
    for (var i = 0; i < CHILD_BANDS.length; i++) if (y <= CHILD_BANDS[i].to) return CHILD_BANDS[i];
    return CHILD_BANDS[CHILD_BANDS.length - 1];
  }
  function childRows(n, G) {
    var bio = bioOf(n, G); if (!bio || !bio.b || !bio.grad) return [];
    var id = String((n && (n.id || n.name)) || "npc");
    var rows = [];
    for (var y = bio.b + 2; y <= bio.grad - 1; y++) {
      var inSch = null;
      for (var si = 0; si < bio.sch.length; si++) {
        var sg = bio.sch[si];
        if (sg.y0 <= y && y <= sg.y1) { inSch = sg; break; }
      }
      var ph = inSch ? "s" : "c";
      var hv = h32(id + "|cy" + y);
      if ((hv % 100) >= (ph === "c" ? 75 : 70)) continue;
      var pool = ph === "s" ? childStage(y - bio.b, bio.grad - bio.b) : "c";
      var band = bandOf(y), arr = (CHILD_EV[band.k] || {})[pool];
      if (!arr && pool !== "c") arr = (CHILD_EV[band.k] || {}).c;
      if (!arr || !arr.length) continue;
      rows.push({ y: y, k: (ph === "c" ? "幼年" : "求学"), t: arr[(hv >>> 9) % arr.length] });
    }
    return rows;
  }

  /* ---------- 履历段：每一条任职带单位、地点、部门、职务、层级与去留原因 ----------
     文字一律从人物自己的真实字段推（jur/place/home/terms/level），地点名只进新字段，
     不改出生与任职那两行原文 —— 旧探针逐字比对过那两处。 */
  function deptOf(n) {
    var j = String((n && n.jur) || "");
    var i = j.lastIndexOf("·");
    return i >= 0 ? j.slice(i + 1) : "";
  }
  function placeKOf(n) {
    var s = String((n && (n.jur || n.place)) || "") + " " + String((n && n.home) || "");
    var k = "";
    try {
      (typeof MAP_REGIONS !== "undefined" ? MAP_REGIONS : []).forEach(function (r) {
        if (k || !r) return;
        if (s.indexOf(r.n) >= 0 || (r.k && s.indexOf(r.k) >= 0)) k = r.k;
      });
    } catch (e) {}
    return k;
  }
  function approxTitleLevel(t) {
    t = String(t || "");
    if (/中央办公厅|中央部委|国务院办公厅|国务委员|政治局|总议事长|总理|委员长|副总理/.test(t)) return 5;
    if (/部长|省长|省委书记|副省长|省委常委/.test(t)) return 4;
    if (/市长|市委书记|副市长|厅长|省政府|省委/.test(t)) return 3;
    if (/县长|县委书记|副县长|区长|区委书记|市局/.test(t)) return 2;
    if (/镇长|镇党委书记|乡长|乡党委书记|科员|科长|局长|主任|镇长/.test(t)) return 1;
    return 0;
  }
  var LIFE_DUTY = [
    ["跑村入户、盯台账，乡镇的日常事务都从这里过手",
     "包片驻村，催表、核数、调解纠纷，一天跑几头",
     "守窗口接访，低保评议、合作医疗一桩接一桩",
     "跟着老同志下队，材料与现场两头学",
     "跟着分管领导跑点，材料、协调、跟办一肩挑",
     "管一摊杂事，上面要的数、底下要的说法都得对上"],
    ["带一个小摊子，指标要完成，人也得稳住",
     "管一摊具体业务，报表、会议、现场三头跑",
     "上面千条线，落到这一层全靠排期",
     "手里的台账，检查的要看，自己也得看",
     "守着一摊日常业务，来文来电当天办结",
     "带两三个新人，活还是那些活，责任多了一层"],
    ["分管几个口，每天听汇报，拍板的字由你签",
     "一个县的盘子压在肩上，财税、民生、稳定三头顾",
     "抓一摊县域工作，重点项目和信访积案都要盯",
     "隔三岔五下乡镇调研，回来就是一张问题清单",
     "协调各路关系，项目、资金、人事都要过一遍手",
     "分管的摊子出了岔子，头一个被叫去开会"],
    ["管一条线的政策口径，重大事项要上会",
     "一个厅局的家底都在手上，人事、预算、项目三本账",
     "抓一条业务线，调研和督导排满日程",
     "跑部委对接，回来又是一摊自己的盘子",
     "一条线的年度盘子定下来，剩下的就是往下压进度",
     "上会汇报、下去督导，一年大半时间在路上"],
    ["统筹一方全局，抓班子、抓考核、抓重点项目",
     "在更高一层议事，重要人事与大政方针上表态",
     "一边跑部委对接，一边顾着家里的摊子",
     "一省的盘子，财税、项目、稳定几头并进",
     "到点开会、按线部署，重大事项签字担责",
     "下基层的日子多，回办公室批文件的日子少"],
    ["在中枢议事，一纸批示下去，几省几部都得动",
     "分管全国一条线，会议、调研、出访排得很满",
     "国之大计摆在案头，一份文件要过多少道手",
     "出访、会见排得密，日程以刻钟计",
     "分管的一摊牵动全局，表态之前先掂量",
     "开大会的前夜，办公室的灯常亮到很晚"]
  ];
  /* 起步那几级分两种口子：乡镇/街道下来的和在机关里的，干的活不一样 */
  var LIFE_DUTY_OFF = [
    "刚上手，学着看文件、记会议、跟着跑腿",
    "杂事一件件上手，材料、报表、协调都得会一点",
    "在办公室里打下手，谁手头忙就搭把手"
  ];
  /* 职务里带着的口子：同一级换来换去，管的事不一样，职责句就不能一成不变 */
  var LIFE_DIR = [
    [/组织/, "分管组织口"],
    [/宣传/, "分管宣传口"],
    [/纪检|纪委/, "分管纪检"],
    [/政法|综治|公安/, "分管政法综治"],
    [/统战/, "分管统战"],
    [/财政|审计/, "分管财政审计"],
    [/农业|林业|水利/, "分管农业农村"],
    [/发改|项目|招商/, "分管项目招商"],
    [/教育|学校/, "分管教育"],
    [/卫生|医院/, "分管卫生"],
    [/办公室/, "分管办公室"],
    [/书记/, "主抓党务与班子"],
    [/镇长|乡长|县长|市长|区长/, "主持政府日常"]
  ];
  function dutyFor(title, lv, h, avoid, unit) {
    var pool = LIFE_DUTY[clampInt(lv, 0, LIFE_DUTY.length - 1)] || LIFE_DUTY[0];
    if (lv === 0 && !/乡|镇|街道/.test(String(unit || ""))) pool = LIFE_DUTY_OFF;
    var t = String(title || ""), dir = "";
    for (var i = 0; i < LIFE_DIR.length; i++) {
      if (LIFE_DIR[i][0].test(t)) { dir = LIFE_DIR[i][1]; break; }
    }
    var prevs = (avoid ? [].concat(avoid) : []).map(function (s) { return String(s || "").split("；")[0]; });
    var pick = function (off) {
      return pool[Math.abs(h + off) % pool.length] || pool[0];
    };
    var base = pick(0), k, c;
    if (prevs.indexOf(base) >= 0) {
      for (k = 1; k < pool.length; k++) {
        c = pick(k);
        if (prevs.indexOf(c) < 0) { base = c; break; }
      }
      /* 同一级的说法用完了：至少别和紧挨着的上一段撞句 */
      if (prevs.indexOf(base) >= 0) {
        var hist = prevs[prevs.length - 1];
        for (k = 1; k < pool.length; k++) {
          c = pick(k);
          if (c !== hist) { base = c; break; }
        }
      }
    }
    return dir ? (base + "；" + dir) : base;
  }
  var LIFE_RESULT = [
    "当年考核称职",
    "任内没出大的纰漏",
    "主抓的几件事按期落地",
    "班子带得稳，底下没起大浪",
    "留下一两件能拿出来说的实事",
    "交接时账目清楚、人也没散"
  ];
  function mkDetail(n, code, y, title, src, prevTitle, avoidDuty) {
    var id = String((n && (n.id || n.name)) || "npc");
    var t = String(title || "");
    var h = h32(id + "|ld|" + y + "|" + code + "|" + t);
    /* 职责句按「这一段担任什么职务」的层级来写：早年科员不能写成中枢口吻 */
    var lv = code === "work" ? 0 : approxTitleLevel(t);
    if (lv === 0 && code === "post" && n && n.level != null) lv = clampInt(n.level, 0, LIFE_DUTY.length - 1);
    var nature = "";
    if (code === "work") nature = "任";
    else if (code === "post") {
      var prev = prevTitle == null ? "" : String(prevTitle);
      if (!prev) nature = "任";
      else {
        var d = approxTitleLevel(t) - approxTitleLevel(prev);
        nature = d > 0 ? "晋" : (d < 0 ? "降" : "转");
      }
    }
    var unit = (n && (n.jur || n.place)) || "";
    var duty = dutyFor(t, lv, h, avoidDuty, unit);
    var result = LIFE_RESULT[h % LIFE_RESULT.length];
    var reason = { 任: "到任", 晋: "按序提任", 转: "轮岗交流", 降: "改任", 兼: "兼任", 挂: "挂职" }[nature] || "";
    if (code === "school") {
      /* 上学这一段也落到具体学校：校名与学段取自生年档案，起止年不动（任期跨度仍按后续节点对齐） */
      var schE = null, bio0 = bioOf(n), sch0 = (bio0 && bio0.sch) || [];
      for (var si = 0; si < sch0.length; si++) if (sch0[si].y1 === y) { schE = sch0[si]; break; }
      if (!schE && sch0.length) schE = sch0[sch0.length - 1];
      if (schE) { unit = schE.n; duty = "在校读书，" + schE.k + "读满，按期毕业"; }
      else duty = "在校读书，学的这一门留在档案里";
      result = "按期毕业"; reason = "毕业分配";
    }
    return {
      y0: y, y1: y, m0: 1 + (h % 12),
      unit: unit, dept: deptOf(n), place: (n && n.place) || "",
      provK: placeKOf(n), title: t, level: lv, nature: nature,
      duty: duty, result: result, reason: reason, src: src || "fact"
    };
  }
  function clampInt(v, lo, hi) { v = Math.round(+v || 0); return v < lo ? lo : (v > hi ? hi : v); }
  /* 履历细节不落存档：整份细节都能由四元组（年/码/文/真实标记）与本人字段推出来，
     存档里只留一个位当标记，读的时候现算，免得每人十段把档撑大三成。 */
  var POINT = { sick: 1, probe: 1, retire: 1, dead: 1, gone: 1 };
  var _dMemo = (typeof WeakMap === "function") ? new WeakMap() : null;
  function detailOf(n, row) {
    if (!row) return null;
    if (row[4] && typeof row[4] === "object") return row[4];
    if (_dMemo && _dMemo.has(row)) return _dMemo.get(row);
    var real = row[4] === 1;
    var src = real ? "fact" : "derived";
    var title = String(row[2] || "");
    var arr = (n && n.life && n.life.s) || [], prev = "", prevRow = null, nxt = null;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] === row) {
        for (var k = i + 1; k < arr.length; k++) {
          if (!POINT[arr[k][1]] && arr[k][0] > row[0]) { nxt = arr[k]; break; }
        }
        break;
      }
      if (arr[i][1] === "post" || arr[i][1] === "work") { prev = arr[i][2]; prevRow = arr[i]; }
    }
    /* 同一个人前后各段的职责句都不重样，读下来才不像一句复制了九遍 */
    var avoid = [];
    for (var j = 0; j < arr.length; j++) {
      var rj = arr[j];
      if (rj === row) break;
      if (rj[1] === "post" || rj[1] === "work") {
        var pj = detailOf(n, rj);
        if (pj && pj.duty && avoid.indexOf(pj.duty) < 0) avoid.push(pj.duty);
      }
    }
    var d = mkDetail(n, row[1], row[0], title, src, prev, avoid);
    if (nxt) d.y1 = nxt[0] - 1;
    if (d.y1 < d.y0) d.y1 = d.y0;
    if (_dMemo) _dMemo.set(row, d);
    return d;
  }

  function pushStage(n, y, code, txt) {
    if (!n.life) return;
    var arr = n.life.s;
    y = Math.round(+y || 0) || 0;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i][0] === y && arr[i][1] === code && (txt === undefined || arr[i][2] === txt)) return;
    }
    var t = txt === undefined ? "" : String(txt).slice(0, 24);
    /* 第 0–3 位仍是老四元组（年/码/文/1）；第 4 位只留一个「真实任职」标记，
       细节（单位/月份/层级/职责/去留/跨度）由 detailOf 现算，不进存档。 */
    var row = [y, code, t, 1];
    var extra = arguments[4];
    if (extra === 1 || (extra && typeof extra === "object" && extra.src === "fact")) row[4] = 1;
    arr.push(row);
    arr.sort(function (a, b) { return a[0] - b[0]; });
    if (_dMemo) for (var mi = 0; mi < arr.length; mi++) _dMemo.delete(arr[mi]);
    /* 只砍最近的旧动态节点，出生那一条（最新的起点）永远保留 */
    if (arr.length > CAP) {
      for (var k = 1; k < arr.length && arr.length > CAP; ) {
        if (arr[k][1] !== "born" && arr[k][1] !== "school" && arr[k][1] !== "work") arr.splice(k, 1);
        else k++;
      }
      while (arr.length > CAP) arr.splice(1, 1);
    }
  }

  function lastCode(n, code) {
    var arr = (n.life && n.life.s) || [];
    for (var i = arr.length - 1; i >= 0; i--) if (arr[i][1] === code) return arr[i];
    return null;
  }

  /* 状态类节点：一次性结局只记一次；病/查保留年距节流 */
  function syncState(n, G) {
    if (!n || !n.life) return;
    G = G || curG();
    var now = absYear(G);
    if (n.health != null && n.health <= 32 && n.alive !== false) {
      var lk = lastCode(n, "sick");
      if (!lk || now - lk[0] >= 3) pushStage(n, now, "sick", "健康转差");
    }
    if (n.status === "investigate" || n.status === "investigated") {
      var lp = lastCode(n, "probe");
      if (!lp || now - lp[0] >= 2) pushStage(n, now, "probe", "接受组织审查");
    }
    if (n.status === "removed" && !lastCode(n, "gone")) pushStage(n, now, "gone", "被免职");
    if (n.status === "retire" && n.alive !== false && !lastCode(n, "retire")) pushStage(n, now, "retire", "到龄退休");
    if (n.alive === false && !lastCode(n, "dead")) pushStage(n, now, "dead", "去世");
  }

  function buildLife(n, G) {
    var now = absYear(G), sy = (G && G.startYear) || 2000;
    var age = Math.max(16, Math.round(+n.age || 45));
    var bio = bioOf(n, G);
    var birth = bio.b;
    var old = (n.life && n.life.s) ? n.life.s : null;
    n.life = { v: LIFE_V, b: birth, s: [], w: 0, y0: 0 };
    try { n.homeK = n.homeK || placeKOf(n); } catch (eHK) {}
    pushStage(n, birth, "born", (n.home || n.place || "乡里"));
    pushStage(n, bio.grad, "school", (n.edu || "求学"));

    var hv = h32(String(n.id || n.name || "npc") + "|life2");
    var work = bio.first.y;
    var lad = ladderFor(n);
    var cap = seniorCap(n, age);
    var senior = /总议事长|主席|总理|委员长|议长|省长|省委书记|市长|市委书记|部长|主任|局长|厅长/.test(String(n.title || ""));
    var ap = now - (1 + ((hv >>> 3) % (senior ? 7 : 4)));
    if (ap < work + 2) ap = Math.min(now, work + 2);
    if (ap > now) ap = now;
    var span = ap - work;
    pushStage(n, work, "work", lad[0][0]);
    var prevY = work;
    for (var k = 1; k <= cap; k++) {
      var floorY = birth + lad[k][1];
      var step = 2 + ((hv >>> (k + 4)) % 3);
      var yk = Math.max(prevY + step, floorY);
      if (yk >= ap - 1 || yk > now - 1) break;
      pushStage(n, yk, "post", lad[k][0]);
      prevY = yk;
    }

    var terms = n.terms || [];
    if (terms.length) {
      var t0 = terms[0] || {};
      if (t0.y === 1 || t0.y === undefined || t0.y === null) {
        var yrel = ap - sy + 1;
        if (yrel === 0) yrel = -1;
        t0.y = yrel;
        terms[0] = t0;
      }
      pushStage(n, ap, "post", t0.title || n.title || "干部", 1);
      for (var ti = 1; ti < terms.length; ti++) {
        var tt = terms[ti]; if (!tt) continue;
        var ty = Math.min(now, sy + ((tt.y || 1) - 1));
        pushStage(n, ty, "post", tt.title || "", 1);
      }
    } else {
      pushStage(n, ap, "post", n.title || "干部", 1);
    }
    n.life.w = work; n.life.y0 = ap;

    if (old && old.length) {
      for (var oi = 0; oi < old.length; oi++) {
        var st = old[oi];
        if (st && (st[1] === "sick" || st[1] === "probe" || st[1] === "retire" || st[1] === "dead" || st[1] === "gone")) pushStage(n, st[0], st[1], st[2]);
      }
    }
  }

  /* 轻量修：只处理两件铁定错的事 —— 年份越过当下、旧格式细节对象归一成标记。 */
  function lightFix(n, G) {
    var now = absYear(G), arr = (n && n.life && n.life.s) || [];
    var moved = false;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i][0] > now) { arr[i][0] = now; moved = true; }
      var d = arr[i][4];
      if (d && typeof d === "object") { if (d.src === "fact") arr[i][4] = 1; else delete arr[i][4]; moved = true; }
    }
    if (moved) arr.sort(function (a, b) { return a[0] - b[0]; });
  }

  /* 履历时间校验（不修数据，只报问题码）：
     future 越过当下 / order 年份倒挂 / born-order 出生晚于上学 / school-age 16–28 /
     work-age 16–30 / post-after-dead 故后仍有实职 / span 任期越界 */
  function validate(n, G) {
    G = G || curG();
    var out = [], arr = (n && n.life && n.life.s) || [];
    if (!arr.length) return ["empty"];
    var now = absYear(G), b = (n.life && n.life.b) || 0;
    var by = {}, lastY = -1, dead = 0;
    arr.forEach(function (x) {
      if (!by[x[1]]) by[x[1]] = x;
      if (x[0] > now) out.push("future");
      if (x[0] < lastY) out.push("order");
      if (x[0] > lastY) lastY = x[0];
      if (dead && (x[1] === "post" || x[1] === "work") && x[0] > dead) out.push("post-after-dead");
      if (x[1] === "dead") dead = x[0] || dead;
      var d = detailOf(n, x);
      if (d && d.y1 < x[0]) out.push("span");
      if (d && !(d.m0 >= 1 && d.m0 <= 12)) out.push("month");
    });
    if (by.born && by.school && by.born[0] > by.school[0]) out.push("born-order");
    if (b && by.school) { var sa = by.school[0] - b; if (sa < 16 || sa > 28) out.push("school-age"); }
    if (b && by.work) { var wa = by.work[0] - b; if (wa < 16 || wa > 30) out.push("work-age"); }
    return out.filter(function (v, i) { return out.indexOf(v) === i; });
  }

  function ensure(n, G) {
    if (!n) return null;
    G = G || curG();
    if (!n.life || n.life.v !== LIFE_V) buildLife(n, G);
    else if (n.age != null && Math.abs(ageOf(n, G) - n.age) > 1) buildLife(n, G);
    syncState(n, G);
    lightFix(n, G);
    return n.life;
  }

  function ageOf(n, G) {
    if (!n) return 0;
    G = G || curG();
    if (n.life && n.life.b) return Math.max(0, absYear(G) - n.life.b);
    return Math.round(+n.age || 0);
  }

  function syncAll(G) {
    G = G || curG();
    if (!G || !G.world || !G.world.npcs) return 0;
    var o = G.world.npcs;
    for (var i = 0; i < o.length; i++) { try { ensure(o[i], G); } catch (e) {} }
    return o.length;
  }

  function stageText(n, st) {
    var y = st[0], k = st[1], t = st[2] || "";
    if (k === "born") return y + "年，在" + (t || "此地") + "出生";
    if (k === "school") return y + "年，" + (t || "求学") + "毕业";
    if (k === "work") return y + "年，参加工作，任" + t;
    if (k === "post") return y + "年，" + (t || "任职");
    if (k === "sick") return y + "年，" + t;
    if (k === "probe") return y + "年，" + t;
    if (k === "retire") return y + "年，" + t;
    if (k === "dead") return y + "年，" + t;
    if (k === "gone") return y + "年，" + t;
    return y + "年，" + t;
  }

  function stages(n, G) {
    ensure(n, G);
    var arr = (n.life.s || []).slice().sort(function (a, b) { return a[0] - b[0]; });
    if (_dMemo) for (var i = 0; i < arr.length; i++) _dMemo.delete(arr[i]);
    return arr;
  }

  function deadYear(n) {
    var d = lastCode(n, "dead");
    return d ? d[0] : 0;
  }
  function summary(n, G) {
    var arr = stages(n, G);
    var age = ageOf(n, G);
    var dy = deadYear(n);
    var dead = n.alive === false || !!dy;
    var status = dead ? "已故" : (n.status === "retire" ? "退休" : (n.status === "active" ? "在职" : "去职"));
    return (n.home || n.place || "未详") + "人，" + (n.life.b || "") + "年生，"
      + (dead ? ("卒于 " + (dy || absYear(G)) + " 年，享年 " + age + " 岁") : ("今年 " + age + " 岁")) + "，" + status
      + "。曾任" + ((n.terms || []).slice(-2).map(function (t) { return t.title || ""; }).filter(Boolean).join("、") || n.title || "干部")
      + "；履历 " + arr.length + " 条。";
  }

  function dossierHtml(n, G) {
    try {
      ensure(n, G);
      var arr = stages(n, G).slice(-16);
      if (!arr.length) return "";
      var lastUnit = "", anyDerived = false;
      var lis = arr.map(function (st) {
        var d = (st[1] === "post" || st[1] === "work" || st[1] === "school") ? detailOf(n, st) : null, meta = "";
        if (d) {
          var seg = [];
          if (st[1] === "school") {
            /* 上学这一段写清哪所学校、读到哪一年：校名与学段起见年档案 */
            if (d.unit) seg.push(d.unit);
            if (d.duty) seg.push(d.duty);
            var bio1 = bioOf(n), sch1 = (bio1 && bio1.sch) || [], se1 = null;
            for (var b1 = 0; b1 < sch1.length; b1++) if (sch1[b1].y1 === st[0]) { se1 = sch1[b1]; break; }
            if (se1) seg.push(se1.y0 + "—" + se1.y1 + "年");
          } else {
            /* 同一单位连着几段不再逐行重复写一遍，换了地方才重新落名 */
            if (d.unit && d.unit !== lastUnit) seg.push(d.unit);
            if (d.unit) lastUnit = d.unit;
            if (d.duty) seg.push(d.duty);
            if (d.y1 != null && d.y1 > d.y0) seg.push("任至" + d.y1 + "年");
          }
          if (d.src === "derived") anyDerived = true;
          if (seg.length) meta = '<div class="v9-life-meta">' + esc(seg.join(" · ")) + '</div>';
        }
        return '<li><em>' + esc(st[0] + "年") + '</em><span class="v9-life-code k-' + st[1] + '">' + esc(CODE[st[1]] || "历") + '</span>' + esc(stageText(n, st).replace(/^\d+年，/, "")) + meta + '</li>';
      }).join("");
      return '<div class="v9-pm-sec v9-life"><h4>一生履历</h4>'
        + '<p class="v9-pm-bg">' + esc(summary(n, G)) + '</p>'
        + '<ul class="v9-life-list">' + lis + '</ul>'
        + (anyDerived ? '<div class="v9-life-note">据现职推定：未在档上逐段留痕的任职，单位、职责与起止年份按现职与年份推算。</div>' : '')
        + '</div>';
    } catch (e) { return ""; }
  }

  function wrapGlobal(name, after) {
    var orig = root[name];
    if (typeof orig !== "function" || orig._lifeWrapped) return false;
    var w = function () {
      var res = orig.apply(this, arguments);
      try { after(res, arguments); } catch (e) {}
      return res;
    };
    w._lifeWrapped = true; w._lifeOrig = orig;
    root[name] = w;
    return true;
  }

  function install() {
    var P = HX.npcLife;
    if (P._installed) return;
    P._installed = true;
    wrapGlobal("makePerson", function (p) { try { if (p) ensure(p, curG()); } catch (e) {} });
    wrapGlobal("npcMoveUp", function (res, args) {
      var p = args[0]; if (!p) return;
      ensure(p, curG());
      var last = (p.terms || [])[(p.terms || []).length - 1];
      pushStage(p, absYear(curG()), "post", (last && last.title) || p.title || "");
      syncState(p);
    });
    wrapGlobal("npcRetire", function (res, args) {
      var p = args[0]; if (!p) return;
      ensure(p, curG());
      pushStage(p, absYear(curG()), "retire", "到龄退休");
    });
    wrapGlobal("npcDie", function (res, args) {
      var p = args[0]; if (!p) return;
      ensure(p, curG());
      pushStage(p, absYear(curG()), "dead", "去世");
    });
    wrapGlobal("startInvestigation", function (res, args) {
      var p = args[0]; if (!p) return;
      ensure(p, curG());
      pushStage(p, absYear(curG()), "probe", "接受组织审查");
    });
    wrapGlobal("livingTickYear", function () { try { syncAll(curG()); } catch (e) {} });
    wrapGlobal("startGame", function () { try { setTimeout(function () { try { syncAll(curG()); } catch (e) {} }, 0); } catch (e) {} });
    wrapGlobal("continueGame", function () { try { syncAll(curG()); } catch (e) {} });
  }

  var API = {
    v: LIFE_V, ensure: ensure, syncAll: syncAll, stages: stages, summary: summary, ageOf: ageOf,
    dossierHtml: dossierHtml, pushStage: pushStage, install: install, deadYear: deadYear,
    validate: validate, lightFix: lightFix, detailOf: detailOf, mkDetail: mkDetail, bioOf: bioOf,
    childRows: childRows, childPatches: childPatches,
    _childPools: function () { return { bands: CHILD_BANDS, pool: CHILD_EV }; },
    selfTest: function (G) {
      G = G || curG();
      var npcs = (G && G.world && G.world.npcs) || [];
      var bad = [], withLife = 0;
      npcs.slice(0, 300).forEach(function (n) {
        var l = ensure(n, G);
        if (!l || !l.b || !l.s || l.s.length < 2) { bad.push(n.id); return; }
        if (l.v === LIFE_V && n.age != null && Math.abs(ageOf(n, G) - n.age) > 1) { bad.push(n.id + ":age"); return; }
        withLife++;
      });
      return { ok: bad.length === 0, checked: Math.min(300, npcs.length), withLife: withLife, bad: bad.slice(0, 5) };
    }
  };
  HX.npcLife = API;
  try { install(); } catch (e) {}
})(typeof window !== "undefined" ? window : this);
