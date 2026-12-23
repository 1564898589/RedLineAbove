/* ============================================================
   HX.music —— 音乐鉴赏室与配乐曲目档案（V9.0 第十三章）
   ------------------------------------------------------------
   · 曲目登记表 TRACKS：六大主题、结局与事件曲、国际事件、国家主题、人物主题；
     每首写清分类、对应场景、循环、创作背景、文件与状态（ready 已上线 / pending 待外部制作）。
   · 已上线曲目可试听（走全局 MUSIC 控制器 playMusic / stopMusic），记录收藏与播放次数。
   · 外部交付自动探测：待制作曲目按约定命名 music/<id>.mp3（或 .ogg）放进 music/，
     打开音乐鉴赏室时自动探测文件，探测到即转「已上线」并读出时长，不用改代码。
   · 待制作曲目只登记、不冒充：本作不使用 JS 音符、MIDI 或循环音阶冒充配乐；
     缺口与外部制作流程写在本屏顶部与 _dev/音乐资产索引.md。
   · 配乐封面：assets/music/<曲目 id>.jpg 由 HX.extArt（kind:"cover"）探测，卡片左侧显示 88px 缩略图，缺图自动省略。
   · 状态落在 G.musicRoom：{ v, fav:[], played:{}, last:null }，旧档由 ensure 惰性建起。
   · 入口：导航栏「音乐鉴赏室」→ G.screen='music'；挂载：window.HX.music
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function mmss(sec) {
    sec = Math.round(sec || 0);
    if (!sec) return "—";
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  var CATS = [["all", "全部"], ["theme", "主题曲"], ["ending", "结局与事件"], ["intl", "国际事件"], ["country", "国家主题"], ["npc", "人物主题"], ["fav", "我的收藏"]];
  var CAT_NAME = { theme: "主题曲", ending: "结局与事件", intl: "国际事件", country: "国家主题", npc: "人物主题" };

  /* status: ready 已上线（有音频文件）/ pending 待外部制作（只有曲目档案，没有音频文件） */
  var TRACKS = [
    /* —— 六大主题 —— */
    { id: "shanhe", title: "《山河序曲》", cat: "theme", sub: "开局 · 主界面 · 全国地图", loop: true, file: null, dur: 0, status: "pending",
      brief: "全作的主题动机：山河、城市与案头三样东西轮着出现。开局与主界面循环使用，其余主题都从这一句里取变奏。" },
    { id: "shitu", title: "《漫漫仕途》", cat: "theme", sub: "政务运行 · 干部档案 · 年终考核", loop: true, file: null, dur: 0, status: "pending",
      brief: "写一个人在层级里往上走的日常：不急，不悲，带一点钝感。县处级以下用简配，厅局级以上加弦乐层。" },
    { id: "anliu", title: "《暗流》", cat: "theme", sub: "派系格局 · 专项督查 · 危机事件", loop: true, file: null, dur: 0, status: "pending",
      brief: "派系角力与纪律风险的主题：低音弦乐打底，鼓点像走廊尽头的脚步，不把紧张写成悬疑片。" },
    { id: "renjian", title: "《人间烟火》", cat: "theme", sub: "居民家庭 · 民生工程 · 市井新闻", loop: true, file: null, dur: 0, status: "pending",
      brief: "普通人过日子的主题：菜市场、校门口、老小区的傍晚。用在民生与家庭线，不用在政务大厅。" },
    { id: "shidai", title: "《时代回响》", cat: "theme", sub: "历史年表 · 国家编年史 · 时代政策", loop: true, file: null, dur: 0, status: "pending",
      brief: "回望用的主题：一个时代过去以后再听的声音，比事件当下更慢、更宽。" },
    { id: "luomu", title: "《落幕之后》", cat: "theme", sub: "结局演出（七种变奏）", loop: false, file: null, dur: 0, status: "pending",
      brief: "结局主题，按七种收场各写一版变奏：功成名就、理想实现、改革受阻、权力巅峰、孤独退场、遗憾离去、历史留名。终局屏按结局类型选版本。" },

    /* —— 结局与事件（已上线两首） —— */
    { id: "cold-water", title: "《冷水》", cat: "ending", sub: "事件「冷水」· 高层纪律清算", loop: false, file: "music/cold-water-event.mp3", dur: 21.6, status: "ready",
      brief: "事件「冷水」的专属配乐：位至高层、纪律风险越过红线之后，材料摆上桌的那一夜。全曲克制，不写审判式的重音。" },
    { id: "easter", title: "《画像之前》", cat: "ending", sub: "人民立场特殊结局 · 走完全程后", loop: false, file: "music/easter-egg.mp3", dur: 46.5, status: "ready",
      brief: "人民立场特殊结局走完全程后自动响起：人退下来了，画像还挂在墙上。全曲只有一个主题反复，像有人在门外站了很久。" },

    /* —— 国际事件 —— */
    { id: "intl-neg", title: "《圆桌》", cat: "intl", sub: "外交谈判 · 国事访问会谈", loop: true, file: null, dur: 0, status: "pending",
      brief: "谈判桌上的主题：节拍器一样的底鼓，代表时间在走。" },
    { id: "intl-conf", title: "《同声》", cat: "intl", sub: "国际组织会议 · 多边峰会", loop: true, file: null, dur: 0, status: "pending",
      brief: "多边会议主题：多种语言同时响起的感觉，最后收在同一个音上。" },
    { id: "intl-coop", title: "《通商》", cat: "intl", sub: "贸易／投资／科技协定签署", loop: true, file: null, dur: 0, status: "pending",
      brief: "合作主题：轻快但不喜庆，像港口开工第一天的早晨。" },
    { id: "intl-crisis", title: "《警报》", cat: "intl", sub: "国际危机 · 制裁与反制", loop: true, file: null, dur: 0, status: "pending",
      brief: "危机主题：只用低频与脉冲，不写旋律，避免把外交摩擦写成战争片。" },
    { id: "intl-war", title: "《前线》", cat: "intl", sub: "战争进行中 · 战况推进", loop: true, file: null, dur: 0, status: "pending",
      brief: "战争背景主题：持续的行军节奏，刻意不写英雄式的旋律。" },
    { id: "intl-win", title: "《代价》", cat: "intl", sub: "战争胜利 · 战果结算", loop: false, file: null, dur: 0, status: "pending",
      brief: "胜利主题：赢下来的声音里带着损耗，不是凯旋进行曲。" },
    { id: "intl-lose", title: "《失守》", cat: "intl", sub: "战事失利 · 被迫停火", loop: false, file: null, dur: 0, status: "pending",
      brief: "失利主题：低音下行为主，收在悬着的和弦上。" },
    { id: "intl-cease", title: "《停火线》", cat: "intl", sub: "停火生效 · 战线冻结", loop: true, file: null, dur: 0, status: "pending",
      brief: "停火主题：紧张退去但没散尽，留一截未解决的尾音。" },
    { id: "intl-rebuild", title: "《重建》", cat: "intl", sub: "战后重建 · 和平条约落实", loop: true, file: null, dur: 0, status: "pending",
      brief: "重建主题：慢板，像把塌下来的东西一件件扶正。" },

    /* —— 国家主题 —— */
    { id: "c-donglan", title: "《东澜》", cat: "country", sub: "本国主题 · 国家主界面", loop: true, file: null, dur: 0, status: "pending",
      brief: "本国主题：从《山河序曲》里抽出来的四句，用民乐配器重写。" },
    { id: "c-veylan", title: "《维朗联邦》", cat: "country", sub: "世界第一经济体 · 国际世界", loop: true, file: null, dur: 0, status: "pending",
      brief: "老牌大国的主题：铜管与进行曲步幅，带一点疲态。" },
    { id: "c-xihe", title: "《曦和》", cat: "country", sub: "世界第三经济体 · 国际世界", loop: true, file: null, dur: 0, status: "pending",
      brief: "东洲强国的主题：弦乐与太鼓，节奏利落。" },
    { id: "c-beiyuan", title: "《北原联合体》", cat: "country", sub: "北洲 · 国际世界", loop: true, file: null, dur: 0, status: "pending",
      brief: "北国主题：手风琴与合唱，冷，但不荒凉。" },
    { id: "c-canglan", title: "《沧澜》", cat: "country", sub: "西洲 · 国际世界", loop: true, file: null, dur: 0, status: "pending",
      brief: "海权国家主题：三拍子的船歌，鼓点像浪打船舷。" },
    { id: "c-chisha", title: "《赤砂》", cat: "country", sub: "南洲 · 国际世界", loop: true, file: null, dur: 0, status: "pending",
      brief: "沙漠产油国主题：乌德琴与手鼓，循环的鼓点像昼夜温差。" },

    /* —— 人物主题 —— */
    { id: "npc-boss", title: "《引路人》", cat: "npc", sub: "老领导 · 靠山", loop: true, file: null, dur: 0, status: "pending",
      brief: "带过你的人的主题：一句反复的钢琴动机，速度比《漫漫仕途》慢半拍。" },
    { id: "npc-rival", title: "《对头》", cat: "npc", sub: "对手 · 竞争者", loop: true, file: null, dur: 0, status: "pending",
      brief: "对手的主题：同一段旋律用不同调式演奏，和《引路人》互为镜像。" },
    { id: "npc-family", title: "《灯下》", cat: "npc", sub: "家人 · 配偶 · 子女", loop: true, file: null, dur: 0, status: "pending",
      brief: "家人的主题：室内乐编制，短，像饭桌上留的一盏灯。" },
    { id: "npc-faction", title: "《派系领袖》", cat: "npc", sub: "五派领袖 · 派系格局", loop: true, file: null, dur: 0, status: "pending",
      brief: "派系领袖的通用动机，五个派系各换一种主奏乐器。" },
    { id: "npc-mentor", title: "《老教员》", cat: "npc", sub: "恩师 · 党校教员", loop: true, file: null, dur: 0, status: "pending",
      brief: "教过你、也骂过你的人的动机：单簧管独奏，不带伴奏。" }
  ];

  var curTab = "all";

  /* ---------- 外部交付自动探测 ----------
     待制作曲目给一个约定文件名 music/<id>.mp3（备用 .ogg）；打开鉴赏室时探一次，
     探到就把文件与时长记进 LIVE，卡片自动转「已上线」、可试听；没探到就仍是「待制作」。
     探针失败只是 404，不抛异常、不弹错；每次会话只探一次，避免反复请求。 */
  TRACKS.forEach(function (t) { if (!t.cand && !(t.status === "ready" && t.file)) t.cand = "music/" + t.id + ".mp3"; });
  var LIVE = {};        /* id -> { file, dur } 探测到的音频 */
  var probed = false;
  var probeFn = null;   /* 可替换：function(src, ok(dur), err()) */
  function candList(t) {
    var c = t.cand || ("music/" + t.id + ".mp3");
    var out = [c];
    if (/\.mp3$/i.test(c)) out.push(c.replace(/\.mp3$/i, ".ogg"));
    return out;
  }
  function defaultProbe(src, ok, err) {
    var a = new Audio(), done = false;
    function fin(fn, v) { if (done) return; done = true; try { a.onloadedmetadata = null; a.onerror = null; } catch (e) { } fn(v); }
    a.preload = "metadata";
    a.onloadedmetadata = function () { fin(ok, a.duration); };
    a.onerror = function () { fin(err); };
    try { a.src = src; } catch (e) { fin(err); }
    setTimeout(function () { fin(err); }, 8000);
  }
  var _probeT = null;
  function afterProbe() {
    if (_probeT) return;
    _probeT = setTimeout(function () {
      _probeT = null;
      try { if (root.G && root.G.screen === "music" && typeof root.render === "function") root.render(); } catch (e) { }
    }, 30);
  }
  function probe(force) {
    if (probed && !force) return;
    probed = true;
    var fn = probeFn || defaultProbe;
    TRACKS.forEach(function (t) {
      if (t.status === "ready" && t.file) return;
      if (LIVE[t.id]) return;
      var list = candList(t);
      (function tryOne(i) {
        if (i >= list.length) return;
        try {
          fn(list[i], function (dur) {
            LIVE[t.id] = { file: list[i], dur: +dur || 0 };
            afterProbe();
          }, function () { tryOne(i + 1); });
        } catch (e) { }
      })(0);
    });
  }
  /* 有效状态：登记 ready 或探测到文件都算已上线 */
  function eff(t) {
    if (t.status === "ready" && t.file) return { ready: true, file: t.file, dur: t.dur || 0 };
    var lv = LIVE[t.id];
    if (lv && lv.file) return { ready: true, file: lv.file, dur: lv.dur || 0 };
    return { ready: false, file: t.file || t.cand || null, dur: 0 };
  }

  function ensure(G) {
    if (!G) return null;
    if (!G.musicRoom || typeof G.musicRoom !== "object") G.musicRoom = { v: 1, fav: [], played: {}, last: null };
    var M = G.musicRoom;
    if (!Array.isArray(M.fav)) M.fav = [];
    if (!M.played || typeof M.played !== "object") M.played = {};
    if (M.last === undefined) M.last = null;
    return M;
  }
  function byId(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return null;
  }
  function isPlaying(t) {
    var e = t ? eff(t) : null;
    return !!(e && e.ready && e.file && root.MUSIC && root.MUSIC.playing && root.MUSIC.src === e.file);
  }
  function play(G, id) {
    var t = byId(id);
    var e = t ? eff(t) : null;
    if (!t || !e || !e.ready || !e.file) return false;
    try {
      if (root.MUSIC && root.MUSIC.open === false) root.MUSIC.open = true;
      if (typeof root.playMusic === "function") root.playMusic(e.file, !!t.loop);
    } catch (e2) { }
    var M = ensure(G);
    if (M) {
      M.played[id] = (M.played[id] || 0) + 1;
      M.last = id;
      if (M.fav.indexOf(id) < 0 && M.fav.length >= 0) { /* 只记录播放，不自动收藏 */ }
    }
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
    return true;
  }
  function stop() {
    try { if (typeof root.stopMusic === "function") root.stopMusic(); } catch (e) { }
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
  function navHint() { return "已上线 " + readyCount() + " 首 · 登记 " + TRACKS.length + " 首 · 配乐缺口已写明"; }

  var CSS = ".mus-wrap{--mus-line:var(--line,#D8CFBB);--mus-ink:var(--ink,#27384B);--mus-ink3:var(--ink-3,#7A7466);--mus-paper:var(--paper-2,#FBF9F3);--mus-seal:var(--seal,#8C3A2B);}"
    + ".mus-note{border:1px solid var(--mus-line);border-radius:12px;padding:11px 13px;background:#FBF7EE;font-size:12.5px;line-height:1.75;color:var(--mus-ink)}"
    + ".mus-note b{color:var(--mus-seal)}.mus-note .mus-flow{margin-top:6px;color:var(--mus-ink3);font-size:12px}"
    + ".mus-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 10px}"
    + ".mus-tab{all:unset;cursor:pointer;border:1px solid var(--mus-line);border-radius:999px;padding:5px 12px;font-size:12.5px;background:#FBF9F3;color:var(--mus-ink);white-space:nowrap}"
    + ".mus-tab.on{background:var(--mus-seal);border-color:var(--mus-seal);color:#fff}"
    + ".mus-list{display:flex;flex-direction:column;gap:9px}"
    + ".mus-card{border:1px solid var(--mus-line);border-radius:12px;padding:11px 13px;background:var(--mus-paper);display:flex;gap:12px;align-items:flex-start}"
    + ".mus-card.playing{border-color:var(--mus-seal);box-shadow:0 0 0 1px var(--mus-seal) inset}"
    + ".mus-main{flex:1;min-width:0}"
    + ".mus-cov{width:88px;height:88px;flex:none;border-radius:8px;overflow:hidden;border:1px solid var(--mus-line);background:#E7E2D6}"
    + ".mus-cov img{display:block;width:100%;height:100%;object-fit:cover}"
    + ".mus-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}"
    + ".mus-h b{font-size:14.5px;color:var(--mus-ink)}"
    + ".mus-pill{font-size:11px;border-radius:999px;padding:1px 8px;border:1px solid var(--mus-line)}"
    + ".mus-pill.ready{color:#2F6B52;border-color:#9CC3B0;background:#EAF3EE}"
    + ".mus-pill.pending{color:#7A5A1E;border-color:#D9C79A;background:#F4EFE2}"
    + ".mus-cat{font-size:11.5px;color:var(--mus-ink3);margin-left:auto}"
    + ".mus-sub{font-size:12px;color:var(--mus-ink3);margin-top:3px}"
    + ".mus-brief{font-size:12.5px;line-height:1.7;color:var(--mus-ink);margin-top:6px}"
    + ".mus-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:12px;color:var(--mus-ink3)}"
    + ".mus-btn{all:unset;cursor:pointer;border:1px solid var(--mus-line);border-radius:8px;padding:4px 11px;font-size:12.5px;background:#fff;color:var(--mus-ink)}"
    + ".mus-btn.on{background:var(--mus-seal);border-color:var(--mus-seal);color:#fff}"
    + ".mus-btn.ghost{background:transparent;color:var(--mus-ink3)}"
    + ".mus-wait{color:#7A5A1E}"
    + ".mus-empty{border:1px dashed var(--mus-line);border-radius:12px;padding:18px;text-align:center;font-size:12.5px;color:var(--mus-ink3)}"
    + ".mus-foot .mus-file{margin-left:auto;font-variant-numeric:tabular-nums}"
    + "@media(max-width:640px){.mus-cat{margin-left:0}.mus-foot .mus-file{margin-left:0;width:100%}.mus-cov{width:64px;height:64px}}";

  function cardHtml(G, M, t) {
    var fav = M.fav.indexOf(t.id) >= 0;
    var e = eff(t);
    var ready = e.ready && !!e.file;
    var playing = isPlaying(t);
    var n = M.played[t.id] || 0;
    var foot;
    if (ready) {
      foot = '<button class="mus-btn' + (playing ? " on" : "") + '" onclick="HX.music.' + (playing ? "stop()" : ("play('" + esc(t.id) + "')")) + '">' + (playing ? "■ 停止" : "▶ 试听") + '</button>'
        + '<button class="mus-btn' + (fav ? " on" : "") + '" onclick="HX.music.toggleFav(\'' + esc(t.id) + '\')">' + (fav ? "★ 已收藏" : "☆ 收藏") + '</button>'
        + '<span>已听 ' + n + ' 次</span>'
        + '<span class="mus-file">' + esc(e.file) + ' · ' + mmss(e.dur) + (t.loop ? " · 循环" : "") + '</span>';
    } else {
      foot = '<span class="mus-wait">待外部制作 · 暂无音频文件</span>'
        + '<button class="mus-btn' + (fav ? " on" : "") + '" onclick="HX.music.toggleFav(\'' + esc(t.id) + '\')">' + (fav ? "★ 已收藏" : "☆ 收藏") + '</button>'
        + '<span class="mus-file">' + (t.loop ? "循环" : "单次") + ' · 时长未定</span>';
    }
    var cov = "", X = root.HX && root.HX.extArt;
    if (X && X.has("cover", t.id)) cov = '<div class="mus-cov"><img src="' + esc(X.url("cover", t.id)) + '" alt="" loading="lazy" onerror="this.parentNode.remove()"></div>';
    return '<div class="mus-card' + (playing ? " playing" : "") + '" data-id="' + esc(t.id) + '">'
      + cov
      + '<div class="mus-main">'
      + '<div class="mus-h"><b>' + esc(t.title) + '</b>'
      + '<span class="mus-pill ' + (ready ? "ready" : "pending") + '">' + (ready ? "已上线" : "待制作") + '</span>'
      + '<span class="mus-cat">' + esc(CAT_NAME[t.cat] || t.cat) + '</span></div>'
      + '<div class="mus-sub">对应场景：' + esc(t.sub) + '</div>'
      + '<div class="mus-brief">' + esc(t.brief) + '</div>'
      + '<div class="mus-foot">' + foot + '</div>'
      + '</div>'
      + '</div>';
  }

  var coversAsked = false;
  function probeCovers() {
    var X = root.HX && root.HX.extArt;
    if (!X || coversAsked) return;
    coversAsked = true;
    X.probeAll("cover", TRACKS.map(function (t) { return t.id; }), function () {
      X.rerenderIf(function () { return root.G && root.G.screen === "music"; });
    });
  }

  function screenHtml() {
    var G = root.G; if (!G) return "";
    probe();
    probeCovers();
    var M = ensure(G);
    var list = TRACKS.filter(function (t) {
      if (curTab === "all") return true;
      if (curTab === "fav") return M.fav.indexOf(t.id) >= 0;
      return t.cat === curTab;
    });
    var tabs = '<div class="mus-tabs">' + CATS.map(function (c) {
      var n = c[0] === "all" ? TRACKS.length : (c[0] === "fav" ? M.fav.length : TRACKS.filter(function (t) { return t.cat === c[0]; }).length);
      return '<button class="mus-tab' + (curTab === c[0] ? " on" : "") + '" onclick="HX.music.setTab(\'' + c[0] + '\')">' + esc(c[1]) + ' ' + n + '</button>';
    }).join("") + '</div>';
    var rc = readyCount(), pc = TRACKS.length - rc;
    var note = '<div class="mus-note"><b>配乐现状（据实登记）</b>：全作登记曲目 ' + TRACKS.length + ' 首，已上线 ' + rc + ' 首'
      + (rc ? '（已可试听）' : '')
      + (pc ? ('；六大主题曲、国际事件、国家主题与人物主题共 ' + pc + ' 首尚无音频文件，标为「待制作」。') : '；全部曲目均已上线。')
      + '本作不使用 JS 音符、MIDI 或循环音阶冒充配乐。'
      + '<div class="mus-flow">外部制作流程：① 按每首的创作背景与场景写 60–150 秒 demo → ② 用真实乐器或商业编曲软件制作、混音成 44.1kHz MP3／OGG（单曲 ≤1.5 MB）→ ③ 把音频按 <b>music/&lt;曲目 id&gt;.mp3</b>（或 .ogg）放进 music/——打开本页会自动探测文件，探到就转「已上线」并读出时长，不用改代码（也可在 HX.music 登记表显式填 file／dur／status）→ ④ 跑探针核对文件可加载、可播放、体积与时长。</div></div>';
    var body;
    if (!list.length) {
      body = '<div class="mus-empty">这一栏还没有曲目。点「☆ 收藏」把想再听的曲子收进来。</div>';
    } else {
      body = '<div class="mus-list">' + list.map(function (t) { return cardHtml(G, M, t); }).join("") + '</div>';
    }
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("音乐鉴赏室", "原创配乐 · 曲目档案 · 已上线 " + readyCount() + " / " + TRACKS.length + " 首", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    return '<div class="screen mus-wrap"><style>' + CSS + '</style><div class="screen-in">' + top
      + '<div class="screen-body">' + note + tabs + body
      + '<div class="stat-help" style="margin-top:12px">本页只读档案 + 试听：已上线曲目点「试听」经全局音乐控制器播放（与事件配乐同一套音量与开关）；「待制作」曲目只登记创作背景与对应场景，没有音频文件就不提供播放按钮。</div>'
      + '</div></div></div>';
  }

  HX.music = {
    ensure: ensure, tracks: TRACKS, byId: byId, play: function (id) { return play(root.G, id); }, stop: stop,
    toggleFav: function (id) { toggleFav(root.G, id); }, setTab: setTab, screenHtml: screenHtml, navHint: navHint,
    isPlaying: isPlaying, CATS: CATS, CAT_NAME: CAT_NAME, readyCount: readyCount, pendingCount: pendingCount,
    eff: eff, candList: candList, probe: probe,
    _state: function () { return { tab: curTab }; },
    _live: function () { return LIVE; },
    _setProbe: function (fn) { probeFn = fn || null; },
    _resetProbe: function () { LIVE = {}; probed = false; probeFn = null; }
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
