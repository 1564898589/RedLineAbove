/* ============================================================
   HX.music —— 音乐鉴赏室与统一声音设置（V9.0 第十三章 · 视听整改 v3 版）
   ------------------------------------------------------------
   · 72 首正式配乐全部上线（原创谱面编曲 + GeneralUser GS 多声部采样离线渲染），
     覆盖 10 首场景主题、9 首国际场景、34 首国家专属、10 首人物常态/命运变奏与 9 首独立结局曲。
   · 鉴赏室试听走 HX.musicdyn 唯一 BGM 引擎（与自动场景配乐互斥），离开音乐屏
     或点「回到场景配乐」即恢复随场景切换；不再自动探测或播放临时合成音。
   · 本屏同时提供玩家向四项独立声音设置：音乐开关、音乐音量、音效开关、音效音量。
   · 状态落在 G.musicRoom：{ v, fav:[], played:{}, last:null }，旧档由 ensure 惰性建起。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function mmss(sec) {
    sec = Math.round(sec || 0);
    if (!sec) return "0:00";
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  var CATS = [["all", "全部"], ["theme", "场景主题"], ["ending", "结局与特殊曲"], ["intl", "国际外交"], ["country", "国家主题"], ["npc", "人物与命运"], ["fav", "我的收藏"]];
  var CAT_NAME = { theme: "场景主题", ending: "结局与特殊曲", intl: "国际外交", country: "国家主题", npc: "人物与命运" };

  /* 全部 72 首正式交付曲目：file、dur、loop 与 music/manifest.json 一致 */
  var TRACKS = [
  {
    "id": "shanhe",
    "title": "《山河序曲》",
    "cat": "theme",
    "sub": "主界面 / 全国地图",
    "loop": true,
    "file": "music/shanhe.mp3",
    "dur": 133.13,
    "status": "ready",
    "brief": "山河、城市与案头三样东西轮着出现。主菜单与地图循环使用，其余主题都从这一句里取变奏。重制版加强了铜管与弦乐的发展段。 现已扩展为 A+B 双段加长无缝母带（约 133 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。",
    "tag": "核心主题曲"
  },
  {
    "id": "shitu",
    "title": "《漫漫仕途》",
    "cat": "theme",
    "sub": "政务 / 干部档案 / 年终考核",
    "loop": true,
    "file": "music/shitu.mp3",
    "dur": 131.79,
    "status": "ready",
    "brief": "写一个人在层级里往上走的日常：不急，不悲，带一点钝感。重制版用周期推子弧线把前奏、行进与推进的强弱层次拉开。 现已扩展为 A+B 双段加长无缝母带（约 132 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。"
  },
  {
    "id": "gov-night",
    "title": "《夜灯》",
    "cat": "theme",
    "sub": "深夜政务 / 案头批阅与独思",
    "loop": true,
    "file": "music/gov-night.mp3",
    "dur": 139.15,
    "status": "ready",
    "brief": "深夜批阅的最后一盏台灯：钢琴低音与箫声遥遥呼应，钢片琴像窗外很远的灯。适合案头卷宗与独处批办界面。 现已扩展为 A+B 双段加长无缝母带（约 139 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。",
    "tag": "新场景曲"
  },
  {
    "id": "anliu",
    "title": "《暗流》",
    "cat": "theme",
    "sub": "派系 / 督查 / 危机",
    "loop": true,
    "file": "music/anliu.mp3",
    "dur": 145.25,
    "status": "ready",
    "brief": "派系角力与纪律风险的主题：低音弦乐经高通去浑后不再轰鸣，鼓点像走廊尽头的脚步，紧张而不写成廉价悬疑片。 现已扩展为 A+B 双段加长无缝母带（约 145 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。",
    "tag": "低频整治"
  },
  {
    "id": "renjian",
    "title": "《人间烟火》",
    "cat": "theme",
    "sub": "居民家庭 / 民生 / 市井",
    "loop": true,
    "file": "music/renjian.mp3",
    "dur": 125.01,
    "status": "ready",
    "brief": "普通人过日子的主题：菜市场、校门口、老小区的傍晚。用在民生、家庭与市井线，温暖但不甜腻。 现已扩展为 A+B 双段加长无缝母带（约 125 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。"
  },
  {
    "id": "shidai",
    "title": "《时代回响》",
    "cat": "theme",
    "sub": "历史年表 / 编年史 / 时代政策",
    "loop": true,
    "file": "music/shidai.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "回望一个时代的声音：比事件当下更慢、更宽，弦乐铺底托住编年与述职的时间跨度。"
  },
  {
    "id": "meet-council",
    "title": "《议程之上》",
    "cat": "theme",
    "sub": "重要会议 / 常委会与议程表决",
    "loop": true,
    "file": "music/meet-council.mp3",
    "dur": 119.79,
    "status": "ready",
    "brief": "重要会议专属：木鱼般的时钟滴答、克制的弦乐固定音型，中段短暂转入明亮调性再收回属七和弦，像议程里悬而未决的分歧。 现已扩展为 A+B 双段加长无缝母带（约 120 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。",
    "tag": "新场景曲"
  },
  {
    "id": "econ-market",
    "title": "《脉动之城》",
    "cat": "theme",
    "sub": "经济金融 / 股票市场与商业谈判",
    "loop": true,
    "file": "music/econ-market.mp3",
    "dur": 113.25,
    "status": "ready",
    "brief": "经济与金融专属：钢琴切分、马林巴与拨弦大提琴像盘口跳动的节拍，原声低音提琴稳住重心——现代感来自律动，不用廉价电子音。 现已扩展为 A+B 双段加长无缝母带（约 113 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。",
    "tag": "新场景曲"
  },
  {
    "id": "hist-moment",
    "title": "《大潮》",
    "cat": "theme",
    "sub": "重大历史事件（单次曲，演完回落场景曲）",
    "loop": false,
    "file": "music/hist-moment.mp3",
    "dur": 55.54,
    "status": "ready",
    "brief": "重大历史节点单次曲：小调蓄力转向大调辉煌，钟与合唱收束后自然落幕，随后自动回落日常场景配乐。",
    "tag": "单次历史插曲"
  },
  {
    "id": "intl-neg",
    "title": "《圆桌》",
    "cat": "intl",
    "sub": "谈判 / 国事访问",
    "loop": true,
    "file": "music/intl-neg.mp3",
    "dur": 133.13,
    "status": "ready",
    "brief": "谈判桌上的主题：代表时间流逝的稳定脉冲，弦乐与钢琴保持着礼貌而克制的距离。 现已扩展为 A+B 双段加长无缝母带（约 133 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。"
  },
  {
    "id": "intl-conf",
    "title": "《同声》",
    "cat": "intl",
    "sub": "国际组织 / 多边峰会",
    "loop": true,
    "file": "music/intl-conf.mp3",
    "dur": 87.16,
    "status": "ready",
    "brief": "多边会议主题：多种声部同时展开，最后收在同一个音上，适合国际组织与峰会氛围。"
  },
  {
    "id": "intl-coop",
    "title": "《通商》",
    "cat": "intl",
    "sub": "贸易 / 投资 / 科技协定",
    "loop": true,
    "file": "music/intl-coop.mp3",
    "dur": 82.97,
    "status": "ready",
    "brief": "合作主题：轻快但不喜庆，像港口开工第一天的早晨，适合贸易、投资与科技协定。"
  },
  {
    "id": "intl-crisis",
    "title": "《警报》",
    "cat": "intl",
    "sub": "国际危机 / 制裁反制",
    "loop": true,
    "file": "music/intl-crisis.mp3",
    "dur": 72.94,
    "status": "ready",
    "brief": "重编曲后的危机主题：中音拨弦脉冲、高音紧张持续音与单簧管焦虑动机叠起警示，彻底摆脱旧版低频轰鸣与平铺。",
    "tag": "彻底重编曲"
  },
  {
    "id": "intl-war",
    "title": "《前线》",
    "cat": "intl",
    "sub": "战争进行中",
    "loop": true,
    "file": "music/intl-war.mp3",
    "dur": 76.69,
    "status": "ready",
    "brief": "彻底重编曲的战争主题：中提琴战术固定音型与真实军鼓、定音鼓推进，圆号与小号奏出山河动机的战争变奏，压迫感来自配器而非轰鸣。",
    "tag": "彻底重编曲"
  },
  {
    "id": "intl-win",
    "title": "《代价》",
    "cat": "intl",
    "sub": "战胜结算",
    "loop": false,
    "file": "music/intl-win.mp3",
    "dur": 75.88,
    "status": "ready",
    "brief": "胜利主题：赢下来的声音里带着损耗，不是凯旋进行曲。单次播放，收束后回到场景配乐。",
    "tag": "单次结算"
  },
  {
    "id": "intl-lose",
    "title": "《失守》",
    "cat": "intl",
    "sub": "失利 / 停火",
    "loop": false,
    "file": "music/intl-lose.mp3",
    "dur": 74.76,
    "status": "ready",
    "brief": "失利主题：低音下行为主，收在悬着的和弦上。单次播放，不强行循环伤口。",
    "tag": "单次结算"
  },
  {
    "id": "intl-cease",
    "title": "《停火线》",
    "cat": "intl",
    "sub": "停火线 / 战线冻结",
    "loop": true,
    "file": "music/intl-cease.mp3",
    "dur": 82.39,
    "status": "ready",
    "brief": "停火主题：紧张退去但没散尽，留一截未解决的尾音。重制收窄了过宽的声场并做了动态控制。",
    "tag": "声场精修"
  },
  {
    "id": "intl-rebuild",
    "title": "《重建》",
    "cat": "intl",
    "sub": "战后重建 / 和平条约",
    "loop": true,
    "file": "music/intl-rebuild.mp3",
    "dur": 82.18,
    "status": "ready",
    "brief": "战后重建主题：慢板弦乐与钢琴，像把塌下来的东西一件件扶正。"
  },
  {
    "id": "c-donglan",
    "title": "《东澜》",
    "cat": "country",
    "sub": "本国",
    "loop": true,
    "file": "music/c-donglan.mp3",
    "dur": 75.68,
    "status": "ready",
    "brief": "本国主题：从山河动机里抽出的核心乐句用民乐与管弦色彩重写，明亮编钟与弦乐交错。"
  },
  {
    "id": "c-veylan",
    "title": "《维朗联邦》",
    "cat": "country",
    "sub": "维朗联邦",
    "loop": true,
    "file": "music/c-veylan.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "老牌大国主题：铜管与进行曲步幅，气势仍在却透出一丝疲态。"
  },
  {
    "id": "c-xihe",
    "title": "《曦和》",
    "cat": "country",
    "sub": "曦和",
    "loop": true,
    "file": "music/c-xihe.mp3",
    "dur": 77.03,
    "status": "ready",
    "brief": "东洲强国主题：弦乐与鼓点节奏利落，带着精密而紧绷的秩序感。"
  },
  {
    "id": "c-beiyuan",
    "title": "《北原联合体》",
    "cat": "country",
    "sub": "北原联合体",
    "loop": true,
    "file": "music/c-beiyuan.mp3",
    "dur": 84.6,
    "status": "ready",
    "brief": "北国主题：冷色调的和弦与宽广声场，像雪原上的长呼吸，冷但不荒凉。"
  },
  {
    "id": "c-canglan",
    "title": "《沧澜》",
    "cat": "country",
    "sub": "沧澜",
    "loop": true,
    "file": "music/c-canglan.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "海权国家主题：船歌式的摇摆律动，弦乐起伏像潮水拍岸，重制恢复了动态层次。"
  },
  {
    "id": "c-chisha",
    "title": "《赤砂》",
    "cat": "country",
    "sub": "赤砂",
    "loop": true,
    "file": "music/c-chisha.mp3",
    "dur": 86.29,
    "status": "ready",
    "brief": "沙漠产油国主题：异域调式与手鼓律动，循环的节奏里带着昼夜温差的干燥感。"
  },
  {
    "id": "npc-boss",
    "title": "《引路人》",
    "cat": "npc",
    "sub": "老领导 / 靠山",
    "loop": true,
    "file": "music/npc-boss.mp3",
    "dur": 87.16,
    "status": "ready",
    "brief": "带过你的人的主题：温厚的大提琴与钢琴动机，像他坐在对面替你把一盏茶推过来。",
    "tag": "常态主题"
  },
  {
    "id": "npc-rival",
    "title": "《对头》",
    "cat": "npc",
    "sub": "对手 / 竞争者",
    "loop": true,
    "file": "music/npc-rival.mp3",
    "dur": 83.89,
    "status": "ready",
    "brief": "对手的主题：旋律带棱角，锋芒里留着试探，与引路人的温厚互为镜像。",
    "tag": "常态主题"
  },
  {
    "id": "npc-family",
    "title": "《灯下》",
    "cat": "npc",
    "sub": "家人 / 配偶 / 子女",
    "loop": true,
    "file": "music/npc-family.mp3",
    "dur": 66.56,
    "status": "ready",
    "brief": "家人的主题：室内乐编制，短句与留白，像饭桌上特意为你留的一盏灯。",
    "tag": "常态主题"
  },
  {
    "id": "npc-faction",
    "title": "《派系领袖》",
    "cat": "npc",
    "sub": "五派领袖",
    "loop": true,
    "file": "music/npc-faction.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "派系领袖的动机：五派五色之外的听觉坐标，庄重里藏着各自的盘算。",
    "tag": "常态主题"
  },
  {
    "id": "npc-mentor",
    "title": "《老教员》",
    "cat": "npc",
    "sub": "恩师 / 党校教员",
    "loop": true,
    "file": "music/npc-mentor.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "教过你、也骂过你的人的动机：单簧管与弦乐对话，重制补入了大提琴低音与钢琴根音，不再轻飘发虚。",
    "tag": "低音补强"
  },
  {
    "id": "npc-boss-shadow",
    "title": "《引路人·夜雨》",
    "cat": "npc",
    "sub": "老领导 / 靠山失势或疏远（命运变奏）",
    "loop": true,
    "file": "music/npc-boss-shadow.mp3",
    "dur": 82.65,
    "status": "ready",
    "brief": "同一动机移入小调、主奏交给冷色大提琴：当老领导失势、被查或与你疏远时响起，旋律还是那句，只是灯暗了。",
    "tag": "命运变奏",
    "shadow": true
  },
  {
    "id": "npc-rival-shadow",
    "title": "《对头·逆转》",
    "cat": "npc",
    "sub": "对手 / 竞争者压制与摊牌（命运变奏）",
    "loop": true,
    "file": "music/npc-rival-shadow.mp3",
    "dur": 62.5,
    "status": "ready",
    "brief": "对手旋律的紧绷变奏：对抗加强、和声更锐，用于摊牌、压制与利益正面相撞的时刻。",
    "tag": "命运变奏",
    "shadow": true
  },
  {
    "id": "npc-family-shadow",
    "title": "《灯下·凉秋》",
    "cat": "npc",
    "sub": "家人 / 配偶 / 子女病重或离散（命运变奏）",
    "loop": true,
    "file": "music/npc-family-shadow.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "家人主题移入小调，二胡与冷钢琴作答：用于家人生病、离散、婚姻破裂等命运低谷。",
    "tag": "命运变奏",
    "shadow": true
  },
  {
    "id": "npc-faction-shadow",
    "title": "《派系·暗涌》",
    "cat": "npc",
    "sub": "五派领袖对立与派系危机（命运变奏）",
    "loop": true,
    "file": "music/npc-faction-shadow.mp3",
    "dur": 77.73,
    "status": "ready",
    "brief": "派系动机加入减七与属变和弦张力：派系公开分裂、围攻或清算迫近时的版本。",
    "tag": "命运变奏",
    "shadow": true
  },
  {
    "id": "npc-mentor-shadow",
    "title": "《老教员·秋深》",
    "cat": "npc",
    "sub": "恩师 / 党校教员晚年或病榻（命运变奏）",
    "loop": true,
    "file": "music/npc-mentor-shadow.mp3",
    "dur": 95.89,
    "status": "ready",
    "brief": "老教员动机交给箫与二胡，速度放慢：恩师年迈、病榻或故去时的秋日回声。",
    "tag": "命运变奏",
    "shadow": true
  },
  {
    "id": "luomu-legacy",
    "title": "《山河为名》",
    "cat": "ending",
    "sub": "结局：青史留名 / 山河为名",
    "loop": false,
    "file": "music/luomu-legacy.mp3",
    "dur": 52.6,
    "status": "ready",
    "brief": "《山河为名》——历史留名与百姓送行：山河动机完整展开并在钟声中庄严终止，写给那些被后来人记住的事。",
    "tag": "独立结局"
  },
  {
    "id": "luomu-success",
    "title": "《功成身退》",
    "cat": "ending",
    "sub": "结局：功成身退 / 平稳交接",
    "loop": false,
    "file": "music/luomu-success.mp3",
    "dur": 51.05,
    "status": "ready",
    "brief": "《功成身退》——平稳退休与急流勇退：弦乐与钢琴慢慢卸下负担，温暖地收在主和弦上。",
    "tag": "独立结局"
  },
  {
    "id": "luomu-ideal",
    "title": "《初心如愿》",
    "cat": "ending",
    "sub": "结局：初心如愿 / 理想达成",
    "loop": false,
    "file": "music/luomu-ideal.mp3",
    "dur": 49.97,
    "status": "ready",
    "brief": "《初心如愿》——理想实现与清白担当：竹笛与竖琴交织出明亮的五声色彩，像终于说出想说的话。",
    "tag": "独立结局"
  },
  {
    "id": "luomu-blocked",
    "title": "《壮志未酬》",
    "cat": "ending",
    "sub": "结局：壮志未酬 / 仕途受阻",
    "loop": false,
    "file": "music/luomu-blocked.mp3",
    "dur": 53.83,
    "status": "ready",
    "brief": "《壮志未酬》——仕途受阻、平调赋闲与未竟之事：悬置的加九和弦久久不肯落地，把话停在半句。",
    "tag": "独立结局"
  },
  {
    "id": "luomu-peak",
    "title": "《高处寒》",
    "cat": "ending",
    "sub": "结局：高处不胜寒 / 权力巅峰孤独",
    "loop": false,
    "file": "music/luomu-peak.mp3",
    "dur": 55.74,
    "status": "ready",
    "brief": "《高处寒》——权力巅峰与修宪集权：低铜管圣咏之上只有一架孤独的钢琴，越高越冷。",
    "tag": "独立结局"
  },
  {
    "id": "luomu-lonely",
    "title": "《灯下独行》",
    "cat": "ending",
    "sub": "结局：灯下独行 / 孤独终老",
    "loop": false,
    "file": "music/luomu-lonely.mp3",
    "dur": 62.9,
    "status": "ready",
    "brief": "《灯下独行》——闭门不出与孤独收场：大量留白的独奏钢琴，像屋子里只剩下脚步声。",
    "tag": "独立结局"
  },
  {
    "id": "luomu-regret",
    "title": "《晚钟遗恨》",
    "cat": "ending",
    "sub": "结局：晚钟遗恨 / 忏悔与追悔",
    "loop": false,
    "file": "music/luomu-regret.mp3",
    "dur": 59.4,
    "status": "ready",
    "brief": "《晚钟遗恨》——审查落马与晚节追悔：大提琴挽歌逐级下行，晚钟敲响后一切归于寂静。",
    "tag": "独立结局"
  },
  {
    "id": "cold-water",
    "title": "《冷水》",
    "cat": "ending",
    "sub": "特殊事件：冷水事件（单次，与彩蛋互斥）",
    "loop": false,
    "file": "music/cold-water-event.mp3",
    "dur": 21.32,
    "status": "ready",
    "brief": "事件「冷水」的专属配乐：位至高层、纪律风险越过红线之后，材料摆上桌的那一夜。克制而不渲染审判，与《画像之前》严格互斥。",
    "tag": "特殊事件曲"
  },
  {
    "id": "easter",
    "title": "《画像之前》",
    "cat": "ending",
    "sub": "特殊彩蛋：人民彩蛋曲（单次，与冷水事件互斥）",
    "loop": false,
    "file": "music/easter-egg.mp3",
    "dur": 46.28,
    "status": "ready",
    "brief": "人民立场特殊结局《画像之前》：人退下来了，画像还挂在墙上。原主题反复像有人在门外站了很久（经厅堂卷积立体声重建）。",
    "tag": "特殊结局曲"
  },
  {
    "id": "c-tieling",
    "title": "《铁岭汗国》",
    "cat": "country",
    "sub": "国家主题 / 铁岭汗国",
    "loop": true,
    "file": "music/c-tieling.mp3",
    "dur": 87.16,
    "status": "ready",
    "brief": "铁岭汗国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-cuizhou",
    "title": "《翠洲联盟》",
    "cat": "country",
    "sub": "国家主题 / 翠洲联盟",
    "loop": true,
    "file": "music/c-cuizhou.mp3",
    "dur": 93.55,
    "status": "ready",
    "brief": "翠洲联盟专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-yinshan",
    "title": "《银杉王国》",
    "cat": "country",
    "sub": "国家主题 / 银杉王国",
    "loop": true,
    "file": "music/c-yinshan.mp3",
    "dur": 106.56,
    "status": "ready",
    "brief": "银杉王国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-shuangyuan",
    "title": "《霜原公国》",
    "cat": "country",
    "sub": "国家主题 / 霜原公国",
    "loop": true,
    "file": "music/c-shuangyuan.mp3",
    "dur": 119.89,
    "status": "ready",
    "brief": "霜原公国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-baijing",
    "title": "《白鲸自治领》",
    "cat": "country",
    "sub": "国家主题 / 白鲸自治领",
    "loop": true,
    "file": "music/c-baijing.mp3",
    "dur": 98.35,
    "status": "ready",
    "brief": "白鲸自治领专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-yuntai",
    "title": "《云台城邦》",
    "cat": "country",
    "sub": "国家主题 / 云台城邦",
    "loop": true,
    "file": "music/c-yuntai.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "云台城邦专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-nanyu",
    "title": "《南屿群岛国》",
    "cat": "country",
    "sub": "国家主题 / 南屿群岛国",
    "loop": true,
    "file": "music/c-nanyu.mp3",
    "dur": 73.74,
    "status": "ready",
    "brief": "南屿群岛国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-cangwu",
    "title": "《苍梧共和国》",
    "cat": "country",
    "sub": "国家主题 / 苍梧共和国",
    "loop": true,
    "file": "music/c-cangwu.mp3",
    "dur": 103.68,
    "status": "ready",
    "brief": "苍梧共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-hanhai",
    "title": "《瀚海汗国》",
    "cat": "country",
    "sub": "国家主题 / 瀚海汗国",
    "loop": true,
    "file": "music/c-hanhai.mp3",
    "dur": 83.37,
    "status": "ready",
    "brief": "瀚海汗国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-jinchuan",
    "title": "《金川共和国》",
    "cat": "country",
    "sub": "国家主题 / 金川共和国",
    "loop": true,
    "file": "music/c-jinchuan.mp3",
    "dur": 76.69,
    "status": "ready",
    "brief": "金川共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-songling",
    "title": "《松陵共和国》",
    "cat": "country",
    "sub": "国家主题 / 松陵共和国",
    "loop": true,
    "file": "music/c-songling.mp3",
    "dur": 100.94,
    "status": "ready",
    "brief": "松陵共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-bingjiao",
    "title": "《冰岬共和国》",
    "cat": "country",
    "sub": "国家主题 / 冰岬共和国",
    "loop": true,
    "file": "music/c-bingjiao.mp3",
    "dur": 127.89,
    "status": "ready",
    "brief": "冰岬共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-aiselan",
    "title": "《艾瑟兰王国》",
    "cat": "country",
    "sub": "国家主题 / 艾瑟兰王国",
    "loop": true,
    "file": "music/c-aiselan.mp3",
    "dur": 87.16,
    "status": "ready",
    "brief": "艾瑟兰王国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-luojia",
    "title": "《洛迦共和国》",
    "cat": "country",
    "sub": "国家主题 / 洛迦共和国",
    "loop": true,
    "file": "music/c-luojia.mp3",
    "dur": 72.34,
    "status": "ready",
    "brief": "洛迦共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-yinhai",
    "title": "《银海王国》",
    "cat": "country",
    "sub": "国家主题 / 银海王国",
    "loop": true,
    "file": "music/c-yinhai.mp3",
    "dur": 109.61,
    "status": "ready",
    "brief": "银海王国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-alma",
    "title": "《阿尔玛共和国》",
    "cat": "country",
    "sub": "国家主题 / 阿尔玛共和国",
    "loop": true,
    "file": "music/c-alma.mp3",
    "dur": 76.69,
    "status": "ready",
    "brief": "阿尔玛共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-shenghui",
    "title": "《辉圣共和国》",
    "cat": "country",
    "sub": "国家主题 / 辉圣共和国",
    "loop": true,
    "file": "music/c-shenghui.mp3",
    "dur": 119.89,
    "status": "ready",
    "brief": "辉圣共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-nanan",
    "title": "《南岸联盟》",
    "cat": "country",
    "sub": "国家主题 / 南岸联盟",
    "loop": true,
    "file": "music/c-nanan.mp3",
    "dur": 79.89,
    "status": "ready",
    "brief": "南岸联盟专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-yunling",
    "title": "《云岭共和国》",
    "cat": "country",
    "sub": "国家主题 / 云岭共和国",
    "loop": true,
    "file": "music/c-yunling.mp3",
    "dur": 95.89,
    "status": "ready",
    "brief": "云岭共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-hezhou",
    "title": "《河洲共和国》",
    "cat": "country",
    "sub": "国家主题 / 河洲共和国",
    "loop": true,
    "file": "music/c-hezhou.mp3",
    "dur": 91.32,
    "status": "ready",
    "brief": "河洲共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-chilin",
    "title": "《赤林共和国》",
    "cat": "country",
    "sub": "国家主题 / 赤林共和国",
    "loop": true,
    "file": "music/c-chilin.mp3",
    "dur": 71.0,
    "status": "ready",
    "brief": "赤林共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-jiajiao",
    "title": "《岬角共和国》",
    "cat": "country",
    "sub": "国家主题 / 岬角共和国",
    "loop": true,
    "file": "music/c-jiajiao.mp3",
    "dur": 78.26,
    "status": "ready",
    "brief": "岬角共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-zhusha",
    "title": "《朱砂酋长国》",
    "cat": "country",
    "sub": "国家主题 / 朱砂酋长国",
    "loop": true,
    "file": "music/c-zhusha.mp3",
    "dur": 85.23,
    "status": "ready",
    "brief": "朱砂酋长国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-linhan",
    "title": "《临汉共和国》",
    "cat": "country",
    "sub": "国家主题 / 临汉共和国",
    "loop": true,
    "file": "music/c-linhan.mp3",
    "dur": 81.59,
    "status": "ready",
    "brief": "临汉共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-fanhe",
    "title": "《梵河共和国》",
    "cat": "country",
    "sub": "国家主题 / 梵河共和国",
    "loop": true,
    "file": "music/c-fanhe.mp3",
    "dur": 112.83,
    "status": "ready",
    "brief": "梵河共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-jinxiang",
    "title": "《金象王国》",
    "cat": "country",
    "sub": "国家主题 / 金象王国",
    "loop": true,
    "file": "music/c-jinxiang.mp3",
    "dur": 98.35,
    "status": "ready",
    "brief": "金象王国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-bihuan",
    "title": "《碧环联邦》",
    "cat": "country",
    "sub": "国家主题 / 碧环联邦",
    "loop": true,
    "file": "music/c-bihuan.mp3",
    "dur": 78.26,
    "status": "ready",
    "brief": "碧环联邦专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "c-lanmei",
    "title": "《澜湄共和国》",
    "cat": "country",
    "sub": "国家主题 / 澜湄共和国",
    "loop": true,
    "file": "music/c-lanmei.mp3",
    "dur": 93.55,
    "status": "ready",
    "brief": "澜湄共和国专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。",
    "tag": "国家专属曲"
  },
  {
    "id": "crisis-front",
    "title": "《风暴前线》",
    "cat": "theme",
    "sub": "国内危机 / 纪律风暴与紧急事态",
    "loop": true,
    "file": "music/crisis-front.mp3",
    "dur": 55.28,
    "status": "ready",
    "brief": "为危机事件与纪律风暴专门创作的紧张配乐：3-3-2 紧迫弦乐低音固定音型、压迫铜管短句与军鼓推进，与派系《暗流》彻底分开。",
    "tag": "危机专属曲"
  }
];

  var curTab = "all";
  var LIVE = {};        /* 兼容保留字段：曲目均已正式交付，无需网络探测补缺 */

  function ensure(G) {
    if (!G) return null;
    if (!G.musicRoom || typeof G.musicRoom !== "object") G.musicRoom = { v: 2, fav: [], played: {}, last: null };
    var M = G.musicRoom;
    if (!Array.isArray(M.fav)) M.fav = [];
    if (!M.played || typeof M.played !== "object") M.played = {};
    if (M.last === undefined) M.last = null;
    if (M.v !== 2) M.v = 2;
    return M;
  }
  function byId(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return null;
  }
  function eff(t) {
    return t && t.status === "ready" && t.file ? { ready: true, file: t.file, dur: t.dur || 0 } : { ready: false, file: null, dur: 0 };
  }
  function mdyn() { return (root.HX && root.HX.musicdyn) ? root.HX.musicdyn : null; }
  function isPlaying(t) {
    var e = t ? eff(t) : null;
    if (!e || !e.ready) return false;
    var D = mdyn();
    if (D) { var st = D.status(); return !!(st.playing && st.file === e.file); }
    return !!(root.MUSIC && root.MUSIC.playing && root.MUSIC.src === e.file);
  }
  function play(G, id) {
    var t = byId(id);
    var e = t ? eff(t) : null;
    if (!t || !e || !e.ready) return false;
    var D = mdyn(), ok = false;
    try {
      if (root.MUSIC) root.MUSIC.open = true;
      if (D) ok = D.preview(t.id);
      else if (typeof root.playMusic === "function") { root.playMusic(e.file, !!t.loop); ok = true; }
    } catch (e2) { }
    var M = ensure(G);
    if (M && ok && !D) { M.played[t.id] = (M.played[t.id] || 0) + 1; M.last = t.id; }
    if (typeof root.save === "function") { try { root.save(); } catch (e3) { } }
    if (typeof root.render === "function") root.render();
    return !!ok;
  }
  function stop() {
    var D = mdyn();
    try {
      if (D) { root.stopMusic(); D.frame(); }
      else if (typeof root.stopMusic === "function") root.stopMusic();
    } catch (e) { }
    if (typeof root.render === "function") root.render();
  }
  function backToAuto() {
    var D = mdyn();
    if (D) D.backToAuto();
    if (typeof root.render === "function") root.render();
  }
  function toggleFav(G, id) {
    var M = ensure(G); if (!M) return;
    var i = M.fav.indexOf(id);
    if (i >= 0) M.fav.splice(i, 1); else M.fav.push(id);
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function setTab(t) {
    curTab = t || "all";
    if (typeof root.render === "function") root.render();
    try { var sc = root.document ? root.document.querySelector(".screen") : null; if (sc) sc.scrollTop = 0; } catch (e) { }
  }

  function readyCount() { var n = 0; TRACKS.forEach(function (t) { if (eff(t).ready) n++; }); return n; }
  function pendingCount() { return TRACKS.length - readyCount(); }
  function navHint() { return "已上线 " + readyCount() + " 首 · 场景、人物命运与结局自动配乐"; }

  /* 曲目均已落盘：预热 extArt 封面索引，避免任何图片探测 404 与首帧跳变 */
  var coversSeeded = false;
  function seedCovers() {
    var X = root.HX && root.HX.extArt;
    if (coversSeeded || !X || typeof X._found !== "function") return;
    coversSeeded = true;
    var f = X._found();
    TRACKS.forEach(function (t) { f["cover:" + t.id] = "assets/music/" + t.id + ".jpg"; });
  }
  function probe() { seedCovers(); return { ready: readyCount(), total: TRACKS.length, missing: pendingCount() }; }

  var CSS = [
    ".mus-wrap{--mus-line:var(--line,#D8CFBB);--mus-ink:var(--ink,#27384B);--mus-ink3:var(--ink-3,#5D646C);--mus-paper:var(--paper-2,#FBF9F3);--mus-seal:#A63228;--mus-navy:#1F3A52}",
    ".mus-hero{border:1px solid var(--mus-line);border-radius:12px;padding:14px;background:linear-gradient(135deg,#FBF8F0 0%,#F2EEE3 100%);box-shadow:0 1px 0 rgba(30,40,50,.04)}",
    ".mus-hero-top{display:flex;gap:14px;align-items:center}",
    ".mus-hero-cov{width:112px;height:112px;flex:none;border-radius:10px;overflow:hidden;border:1px solid #CFC6B2;background:#E7E2D6;box-shadow:0 3px 10px rgba(20,28,38,.12)}",
    ".mus-hero-cov img{display:block;width:100%;height:100%;object-fit:cover}",
    ".mus-hero-info{flex:1;min-width:0}",
    ".mus-eyebrow{font-size:11px;letter-spacing:.14em;color:var(--mus-seal);font-weight:600;margin-bottom:4px}",
    ".mus-hero-title{font-size:19px;font-weight:700;color:var(--mus-ink);line-height:1.35}",
    ".mus-hero-sub{font-size:12px;color:var(--mus-ink3);margin-top:4px;line-height:1.5}",
    ".mus-prog{height:5px;border-radius:4px;background:#E3DECF;overflow:hidden;margin:10px 0 5px}",
    ".mus-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#1F3A52,#A63228);transition:width .4s linear}",
    ".mus-prog-meta{display:flex;justify-content:space-between;font-size:11.5px;color:var(--mus-ink3);font-variant-numeric:tabular-nums}",
    ".mus-hero-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}",
    ".mus-grid-set{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}",
    ".mus-grid-set .mx-set{margin-top:0;background:#FBF9F3}",
    ".mus-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 10px}",
    ".mus-tab{all:unset;cursor:pointer;border:1px solid var(--mus-line);border-radius:999px;padding:5px 12px;font-size:12.5px;background:#FBF9F3;color:var(--mus-ink);white-space:nowrap}",
    ".mus-tab.on{background:var(--mus-navy);border-color:var(--mus-navy);color:#fff}",
    ".mus-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
    ".mus-card{border:1px solid var(--mus-line);border-radius:12px;padding:11px 12px;background:var(--mus-paper);display:flex;gap:11px;align-items:flex-start;transition:border-color .15s}",
    ".mus-card.playing{border-color:var(--mus-seal);box-shadow:0 0 0 1px var(--mus-seal) inset;background:#FCF7EE}",
    ".mus-cov{width:76px;height:76px;flex:none;border-radius:8px;overflow:hidden;border:1px solid var(--mus-line);background:#E7E2D6}",
    ".mus-cov img{display:block;width:100%;height:100%;object-fit:cover}",
    ".mus-main{flex:1;min-width:0}",
    ".mus-h{display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
    ".mus-h b{font-size:14px;color:var(--mus-ink)}",
    ".mus-pill{font-size:10.5px;border-radius:999px;padding:1px 7px;border:1px solid var(--mus-line);line-height:1.5}",
    ".mus-pill.loop{color:#2F6B52;border-color:#B8D3C4;background:#F0F7F3}",
    ".mus-pill.once{color:#7A5A1E;border-color:#D9C79A;background:#F7F1E2}",
    ".mus-pill.tag{color:#1F3A52;border-color:#B9C8D6;background:#EEF3F8}",
    ".mus-pill.shadow{color:#6B3E5C;border-color:#D4BACB;background:#F8F0F5}",
    ".mus-cat{font-size:11px;color:var(--mus-ink3);margin-left:auto}",
    ".mus-sub{font-size:11.5px;color:var(--mus-ink3);margin-top:4px;line-height:1.5}",
    ".mus-brief{font-size:12px;line-height:1.65;color:var(--mus-ink);margin-top:6px}",
    ".mus-foot{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:8px;font-size:11.5px;color:var(--mus-ink3)}",
    ".mus-btn{all:unset;cursor:pointer;border:1px solid var(--mus-line);border-radius:7px;padding:4px 11px;font-size:12px;background:#fff;color:var(--mus-ink)}",
    ".mus-btn:hover{border-color:#9E937D}",
    ".mus-btn.on{background:var(--mus-seal);border-color:var(--mus-seal);color:#fff}",
    ".mus-btn.nav{background:var(--mus-navy);border-color:var(--mus-navy);color:#fff}",
    ".mus-empty{grid-column:1/-1;border:1px dashed var(--mus-line);border-radius:12px;padding:20px;text-align:center;font-size:12.5px;color:var(--mus-ink3)}",
    ".mus-credits{margin-top:14px;border:1px solid var(--mus-line);border-radius:10px;background:#F7F4EC;padding:10px 13px;font-size:12px;color:var(--mus-ink3);line-height:1.75}",
    ".mus-credits summary{cursor:pointer;font-weight:600;color:var(--mus-ink);font-size:12.5px}",
    ".mus-credits p{margin:7px 0 0}",
    ".mus-credits a{color:var(--mus-navy)}",
    "@media(max-width:900px){.mus-list{grid-template-columns:1fr}.mus-grid-set{grid-template-columns:1fr}}",
    "@media(max-width:640px){.mus-cat{margin-left:0;width:100%}.mus-hero-cov{width:76px;height:76px}.mus-hero-title{font-size:16px}.mus-hero-top{gap:10px}.mus-cov{width:64px;height:64px}}"
  ].join("");

  function cardHtml(G, M, t) {
    var fav = M.fav.indexOf(t.id) >= 0;
    var playing = isPlaying(t);
    var n = M.played[t.id] || 0;
    var foot = '<button type="button" class="mus-btn' + (playing ? " on" : "") + '" aria-pressed="' + (playing ? "true" : "false") + '" onclick="HX.music.' + (playing ? "stop()" : ("play('" + esc(t.id) + "')")) + '">' + (playing ? "■ 停止试听" : "▶ 试听") + '</button>'
      + '<button type="button" class="mus-btn' + (fav ? " on" : "") + '" aria-pressed="' + (fav ? "true" : "false") + '" onclick="HX.music.toggleFav(\'' + esc(t.id) + '\')">' + (fav ? "★ 已收藏" : "☆ 收藏") + '</button>'
      + '<span>已听 ' + n + ' 次 · ' + mmss(t.dur) + '</span>';
    return '<div class="mus-card' + (playing ? " playing" : "") + '" data-id="' + esc(t.id) + '">'
      + '<div class="mus-cov"><img src="assets/music/' + esc(t.id) + '.jpg" alt="' + esc(t.title) + '封面" loading="lazy" onerror="this.style.display=\'none\'"></div>'
      + '<div class="mus-main">'
      + '<div class="mus-h"><b>' + esc(t.title) + '</b>'
      + '<span class="mus-pill ' + (t.loop ? "loop" : "once") + '">' + (t.loop ? "循环" : "单次") + '</span>'
      + (t.tag ? '<span class="mus-pill ' + (t.shadow ? "shadow" : "tag") + '">' + esc(t.tag) + '</span>' : "")
      + '<span class="mus-cat">' + esc(CAT_NAME[t.cat] || t.cat) + '</span></div>'
      + '<div class="mus-sub">适用：' + esc(t.sub) + '</div>'
      + '<div class="mus-brief">' + esc(t.brief) + '</div>'
      + '<div class="mus-foot">' + foot + '</div>'
      + '</div></div>';
  }

  function screenHtml() {
    var G = root.G; if (!G) return "";
    probe();
    var M = ensure(G);
    var list = TRACKS.filter(function (t) {
      if (curTab === "all") return true;
      if (curTab === "fav") return M.fav.indexOf(t.id) >= 0;
      return t.cat === curTab;
    });
    var tabs = '<div class="mus-tabs">' + CATS.map(function (c) {
      var n = c[0] === "all" ? TRACKS.length : (c[0] === "fav" ? M.fav.length : TRACKS.filter(function (t) { return t.cat === c[0]; }).length);
      return '<button type="button" class="mus-tab' + (curTab === c[0] ? " on" : "") + '" aria-pressed="' + (curTab === c[0] ? "true" : "false") + '" onclick="HX.music.setTab(\'' + c[0] + '\')">' + esc(c[1]) + ' ' + n + '</button>';
    }).join("") + '</div>';

    var D = mdyn(), st = D ? D.status() : { playing: !!(root.MUSIC && root.MUSIC.playing), title: null, file: (root.MUSIC && root.MUSIC.src), reason: "" };
    var lastT = (st.id && byId(st.id)) || byId(M.last) || TRACKS[0];
    var covId = lastT ? lastT.id : "shanhe";
    var heroTitle = st.playing ? ("《" + (st.title || lastT.title.replace(/[《》]/g, "")) + "》") : "场景配乐待机";
    var heroSub = st.playing
      ? ((st.manual ? "鉴赏室试听中 · " : "随场景自动配乐 · ") + (st.reason || lastT.sub || ""))
      : (st.enabled === false ? "音乐开关当前为关闭状态，可在下方重新开启。" : "当前未播放配乐。点下方曲目「试听」，或回到场景配乐。");
    var settings = D ? D.settingsHtml() : "";
    var hero = '<div class="mus-hero">'
      + '<div class="mus-hero-top"><div class="mus-hero-cov"><img src="assets/music/' + esc(covId) + '.jpg" alt="当前曲目封面" onerror="this.style.display=\'none\'"></div>'
      + '<div class="mus-hero-info"><div class="mus-eyebrow">' + (st.playing ? (st.manual ? "正在试听" : "场景配乐") : "音乐鉴赏室") + '</div>'
      + '<div class="mus-hero-title">' + esc(heroTitle) + '</div>'
      + '<div class="mus-hero-sub">' + esc(heroSub) + '</div>'
      + '<div class="mus-prog"><i data-mus-progress></i></div>'
      + '<div class="mus-prog-meta"><span data-mus-curtime>0:00 / ' + mmss(lastT ? lastT.dur : 0) + '</span><span>' + (st.manual ? "手动试听模式" : "自动调度模式") + '</span></div>'
      + '<div class="mus-hero-btns">'
      + '<button type="button" class="mus-btn' + (st.playing ? " on" : "") + '" onclick="HX.music.' + (st.playing ? "stop()" : "backToAuto()") + '">' + (st.playing ? "■ 停止" : "▶ 恢复场景配乐") + '</button>'
      + (st.manual ? '<button type="button" class="mus-btn nav" onclick="HX.music.backToAuto()">↻ 回到场景自动配乐</button>' : "")
      + '<button type="button" class="mus-btn" onclick="HX.music.setTab(\'theme\')">场景主题 10 首</button>'
      + '<button type="button" class="mus-btn" onclick="HX.music.setTab(\'npc\')">人物与命运 10 首</button>'
      + '</div></div></div>' + settings + '</div>';

    var body = !list.length
      ? '<div class="mus-list"><div class="mus-empty">这一栏还没有曲目。点曲目卡上的「☆ 收藏」把喜欢的曲子收进来。</div></div>'
      : '<div class="mus-list">' + list.map(function (t) { return cardHtml(G, M, t); }).join("") + '</div>';

    var credits = '<details class="mus-credits"><summary>作曲、音源与商业授权说明（GeneralUser GS License v2.0）</summary>'
      + '<p><b>统一美学「庙堂与人间」</b>：山河（M1）、仕途（M2）、暗流（M3）、人间（M4）四组核心动机贯穿场景与人物曲。人物曲提供「常态 + 命运低谷」双版本，随人物审查、落马、病弱、退休或关系破裂自动切换变奏；七种结局各有独立成曲，自然收束不再循环。</p>'
      + '<p><b>作曲与编曲</b>：《红线之上》项目组原创谱面与编曲，不含现成商业歌曲旋律。70 首器乐采用 <b>GeneralUser GS SoundFont</b>（作者 <b>S. Christian Collins</b>，许可证 <b>GeneralUser GS License v2.0</b>，允许商业使用与再分发，须保留署名）经 tinysoundfont 多声部离线采样渲染；另 2 首特殊曲（《冷水》《画像之前》）为项目自有录音经厅堂卷积立体声重建。</p>'
      + '<p><b>交付规格</b>：44.1kHz 立体声 MP3（160kbps），循环曲 RMS 统一到同一响度（曲目间响度差 &lt; 0.3dB），首尾无缝交叠。署名与许可全文见 <a href="music/LICENSE-GeneralUser-GS.txt" target="_blank" rel="noopener">GeneralUser GS License v2.0 全文</a> 与 <code>music/CREDITS.md</code>。音效使用 CC0 1.0 公共领域拟音素材加工（详见 <code>audio/sfx/CREDITS.md</code>）。</p></details>';

    var top = (typeof root.screenTop === "function")
      ? root.screenTop("音乐鉴赏室", "原创配乐 " + TRACKS.length + " 首全上线 · 34 国专属 · 人物命运变奏 · 独立结局", '<button type="button" class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    return '<div class="screen mus-wrap"><style>' + CSS + '</style><div class="screen-in">' + top
      + '<div class="screen-body">' + hero + tabs + body + credits + '</div></div></div>';
  }

  HX.music = {
    ensure: ensure, tracks: TRACKS, byId: byId, play: function (id) { return play(root.G, id); }, stop: stop,
    backToAuto: backToAuto,
    toggleFav: function (id) { toggleFav(root.G, id); }, setTab: setTab, screenHtml: screenHtml, navHint: navHint,
    isPlaying: isPlaying, CATS: CATS, CAT_NAME: CAT_NAME, readyCount: readyCount, pendingCount: pendingCount,
    eff: eff, probe: probe,
    _state: function () { return { tab: curTab }; },
    _live: function () { return LIVE; },
    _setProbe: function () { },
    _resetProbe: function () { coversSeeded = false; }
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
