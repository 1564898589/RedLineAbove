/* ============================================================
   HX.music —— 音乐鉴赏室与统一声音设置（V9.0 第十三章 · 视听整改 v3 版）
   ------------------------------------------------------------
   · 43 首正式配乐全部上线（原创谱面编曲 + GeneralUser GS 多声部采样离线渲染），
     覆盖 10 类场景、5 组人物常态/命运低谷变奏、7 首独立结局曲与 2 首特殊曲。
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

  /* 全部 43 首正式交付曲目：file、dur、loop 与 music/manifest.json 一致 */
  var TRACKS = /*__TRACKS__*/[];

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
    if (M && ok) { M.played[t.id] = (M.played[t.id] || 0) + 1; M.last = t.id; }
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
      + '<button type="button" class="mus-btn" onclick="HX.music.setTab(\'theme\')">场景主题 9 首</button>'
      + '<button type="button" class="mus-btn" onclick="HX.music.setTab(\'npc\')">人物与命运 10 首</button>'
      + '</div></div></div>' + settings + '</div>';

    var body = !list.length
      ? '<div class="mus-list"><div class="mus-empty">这一栏还没有曲目。点曲目卡上的「☆ 收藏」把喜欢的曲子收进来。</div></div>'
      : '<div class="mus-list">' + list.map(function (t) { return cardHtml(G, M, t); }).join("") + '</div>';

    var credits = '<details class="mus-credits"><summary>作曲、音源与商业授权说明（GeneralUser GS License v2.0）</summary>'
      + '<p><b>统一美学「庙堂与人间」</b>：山河（M1）、仕途（M2）、暗流（M3）、人间（M4）四组核心动机贯穿场景与人物曲。人物曲提供「常态 + 命运低谷」双版本，随人物审查、落马、病弱、退休或关系破裂自动切换变奏；七种结局各有独立成曲，自然收束不再循环。</p>'
      + '<p><b>作曲与编曲</b>：《红线之上》项目组原创谱面与编曲，不含现成商业歌曲旋律。41 首器乐采用 <b>GeneralUser GS SoundFont</b>（作者 <b>S. Christian Collins</b>，许可证 <b>GeneralUser GS License v2.0</b>，允许商业使用与再分发，须保留署名）经 tinysoundfont 多声部离线采样渲染；另 2 首特殊曲（《冷水》《画像之前》）为项目自有录音经厅堂卷积立体声重建。</p>'
      + '<p><b>交付规格</b>：44.1kHz 立体声 MP3（160kbps），循环曲 RMS 统一对齐（曲目间响度差 &lt; 0.3dB），首尾无缝交叠。署名与许可全文见 <a href="music/LICENSE-GeneralUser-GS.txt" target="_blank" rel="noopener">GeneralUser GS License v2.0 全文</a> 与 <code>music/CREDITS.md</code>。音效使用 CC0 1.0 公共领域拟音素材加工（详见 <code>audio/sfx/CREDITS.md</code>）。</p></details>';

    var top = (typeof root.screenTop === "function")
      ? root.screenTop("音乐鉴赏室", "原创配乐 43 首全上线 · 10 类场景 · 人物命运变奏 · 独立结局", '<button type="button" class="icon-btn" onclick="closeScreen()">返回</button>')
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
