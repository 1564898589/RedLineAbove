/* ============================================================
   HX.musicdyn —— 全局唯一权威 BGM 引擎与统一声效设置（视听整改 v3）
   ------------------------------------------------------------
   · 唯一性：全游戏 BGM 只经本模块的两路常驻 <audio>（A/B 槽）播放，
     等功率交叉淡化，任何时刻同一首不重播、切换必停旧槽，不叠音。
   · 桥接：window.playMusic / stopMusic / toggleMusic / setVolume、
     playEasterEgg / stopEasterEgg、HX_AUDIO.music / musicStop 全部汇入这里。
   · 设置：localStorage["hx_audio_v2"] = { musicOn, musicVol, sfxOn, sfxVol, ambOn }，
     实时同步 MUSIC.open / MUSIC.volume，并通过 window.HX_SFX_GATE() 供音效系统读取。
   · 场景：10 类场景曲 + 5 组人物 base/shadow 命运变奏（读 G.world.npcs 真实字段）
     + 7 首独立结局曲（单次自然衰减，不再用拼接曲）+ 特殊曲《冷水》《画像之前》互斥。
   · 鉴赏室：preview(id) 进入试听态（与自动曲互斥），离开音乐屏或点停止恢复场景曲。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var LS_KEY = "hx_audio_v2";
  var OFF_KEY = "hx_musicdyn_off";
  var DEFAULTS = { musicOn: true, musicVol: 0.62, sfxOn: true, sfxVol: 0.70, ambOn: false };
  var cfg = { musicOn: true, musicVol: 0.62, sfxOn: true, sfxVol: 0.70, ambOn: false };

  function clamp01(v, dft) {
    v = +v;
    if (!isFinite(v)) return dft;
    return Math.max(0, Math.min(1, v));
  }
  function loadCfg() {
    var raw = null, legacyOff = false;
    try {
      raw = JSON.parse(root.localStorage.getItem(LS_KEY) || "null");
      legacyOff = root.localStorage.getItem(OFF_KEY) === "1";
    } catch (e) { }
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) cfg[k] = DEFAULTS[k];
    if (raw && typeof raw === "object") {
      if (typeof raw.musicOn === "boolean") cfg.musicOn = raw.musicOn;
      if (typeof raw.sfxOn === "boolean") cfg.sfxOn = raw.sfxOn;
      cfg.musicVol = clamp01(raw.musicVol, DEFAULTS.musicVol);
      cfg.sfxVol = clamp01(raw.sfxVol, DEFAULTS.sfxVol);
      cfg.ambOn = !!raw.ambOn;
    } else if (legacyOff) {
      cfg.musicOn = false;
    }
    persistCfg();
    applyMirrors();
  }
  function persistCfg() {
    try { if (root.localStorage) root.localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) { }
  }
  function applyMirrors() {
    if (root.MUSIC) {
      root.MUSIC.open = !!cfg.musicOn;
      root.MUSIC.volume = cfg.musicVol;
    }
    try { if (root.localStorage) root.localStorage.setItem(OFF_KEY, cfg.musicOn ? "0" : "1"); } catch (e) { }
    if (root.window || root) { try { root.HX_AMBIENCE = !!cfg.ambOn; } catch (e) { } }
  }
  loadCfg();

  /* 音效统一闸门：HX_AUDIO 的 play() 与牌桌 sfxPlay 都读取它 */
  root.HX_SFX_GATE = function () {
    return { on: !!cfg.sfxOn, gain: cfg.sfxOn ? (cfg.sfxVol / 0.70) : 0, vol: cfg.sfxVol };
  };

  /* 两路常驻音频槽（不在切歌时反复 new Audio） */
  function makeSlot(idx) {
    var a = null;
    try { a = new root.Audio(); } catch (e) { return null; }
    if (!a) return null;
    a.preload = "auto";
    a.loop = true;
    a.volume = 0;
    a._hxSlot = idx;
    a.addEventListener("ended", function () { onEnded(a); });
    a.addEventListener("error", function () {
      if (cur && cur.el === a) {
        lastFail[cur.id || cur.file] = Date.now();
        cur.error = true;
      }
    });
    return a;
  }
  var slots = [makeSlot(0), makeSlot(1)];
  var activeIdx = 0, cur = null;
  var fadeTimer = null, fadeGen = 0, fadeOutActive = false;
  var startSeq = 0, lastSwitch = 0, lastAnySwitch = 0;
  var cooldownMs = 900;          /* 非紧急切歌最小间隔；交叉淡化本身可取消 */
  var armed = false, timer = null;
  var lastFail = {}, oneShotDone = {};
  var override = null;           /* 手动试听/指定播放 {id,file,loop,title,source} */
  var manualPaused = false;      /* 鉴赏室点停止后保持暂停，直到再次播放或离开音乐屏 */
  var duckFactor = 1, dockOpen = false, lastVolFromUs = cfg.musicVol;

  function musicMod() { return (root.HX && root.HX.music) ? root.HX.music : null; }
  function trackOf(id) {
    if (!id) return null;
    var M = musicMod();
    if (M && typeof M.byId === "function") {
      var t = M.byId(id);
      if (t && t.file) return { id: t.id, file: t.file, loop: t.loop !== false, title: String(t.title || t.id).replace(/[《》]/g, ""), sub: t.sub || "" };
    }
    var file = (id === "cold-water") ? "music/cold-water-event.mp3"
      : (id === "easter") ? "music/easter-egg.mp3" : ("music/" + id + ".mp3");
    var loop = !(/^(hist-moment|intl-win|intl-lose|luomu-|cold-water|easter)/.test(id));
    return { id: id, file: file, loop: loop, title: id, sub: "" };
  }
  function trackByFile(file, loop) {
    var M = musicMod(), id = null, title = file || "";
    if (M && M.tracks) {
      for (var i = 0; i < M.tracks.length; i++) {
        if (M.tracks[i].file === file) { id = M.tracks[i].id; title = String(M.tracks[i].title || id).replace(/[《》]/g, ""); break; }
      }
    }
    if (!id) title = file === "music/cold-water-event.mp3" ? "冷水" : (file === "music/easter-egg.mp3" ? "画像之前" : (file || "").split("/").pop().replace(/\.mp3$/, ""));
    return { id: id || file, file: file, loop: !!loop, title: title };
  }
  function activeEl() { return cur && cur.el ? cur.el : null; }

  function effVol() {
    if (!cfg.musicOn) return 0;
    return Math.max(0, Math.min(1, cfg.musicVol * duckFactor));
  }

  function clearFade() {
    fadeGen++;
    fadeOutActive = false;
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
  }

  /* 等功率交叉淡化：outGain=cos(t*pi/2)，inGain=sin(t*pi/2)，旧槽淡出到底才 pause；中断旧淡化不留孤儿定时器 */
  function crossfadeTo(slot, fadeMs) {
    clearFade();
    var gen = fadeGen;
    if (!slot) return;
    var others = [];
    for (var i = 0; i < slots.length; i++) {
      if (slots[i] && slots[i] !== slot && !slots[i].paused) others.push({ el: slots[i], v0: slots[i].volume || 0 });
    }
    var target = effVol(), from = 0;
    try { from = slot.volume || 0; } catch (e) { from = 0; }
    if (target <= 0.0001) {
      slot.volume = 0;
      try { slot.pause(); } catch (e) { }
      for (var k = 0; k < others.length; k++) { try { others[k].el.pause(); } catch (e) { } }
      return;
    }
    var dur = Math.max(120, fadeMs || 850), steps = Math.max(3, Math.round(dur / 40)), n = 0;
    fadeTimer = setInterval(function () {
      if (gen !== fadeGen) { clearInterval(fadeTimer); fadeTimer = null; return; }
      n++;
      var t = Math.min(1, n / steps), inG = Math.sin(t * Math.PI / 2), outG = Math.cos(t * Math.PI / 2);
      try { slot.volume = Math.max(0, Math.min(1, from * (1 - t) * 0.25 + target * inG * (0.75 + 0.25 * t))); } catch (e) { }
      for (var j = 0; j < others.length; j++) {
        try { others[j].el.volume = Math.max(0, Math.min(1, others[j].v0 * outG)); } catch (e) { }
      }
      if (n >= steps) {
        clearInterval(fadeTimer); fadeTimer = null;
        for (var m = 0; m < others.length; m++) { try { others[m].el.pause(); others[m].el.volume = 0; } catch (e) { } }
        try { slot.volume = Math.min(1, effVol()); } catch (e) { }
        if (root.MUSIC && cur && cur.el === slot && !slot.paused) root.MUSIC.playing = true;
      }
    }, 40);
  }

  function refreshVolumes() {
    var slot = activeEl();
    if (!cfg.musicOn) {
      if (slot) {
        crossfadeOutOnly(400, true);
      }
      return;
    }
    if (slot && !slot.paused && !cur.error) {
      clearFade();
      try { slot.volume = effVol(); } catch (e) { }
    }
    applyMirrors();
  }
  function crossfadeOutOnly(ms, pauseAfter) {
    if (fadeTimer && fadeOutActive) return; /* 淡出进行中不重复重启，避免淡出被无限拉长 */
    clearFade();
    var gen = fadeGen, targets = [];
    for (var i = 0; i < slots.length; i++) if (slots[i] && !slots[i].paused) targets.push({ el: slots[i], v0: slots[i].volume || 0 });
    if (!targets.length) { if (root.MUSIC) root.MUSIC.playing = false; return; }
    var steps = Math.max(2, Math.round((ms || 500) / 50)), n = 0;
    fadeOutActive = true;
    var timer = setInterval(function () {
      if (gen !== fadeGen) { clearInterval(timer); if (fadeTimer === timer) { fadeTimer = null; fadeOutActive = false; } return; }
      n++;
      var t = Math.min(1, n / steps);
      for (var j = 0; j < targets.length; j++) { try { targets[j].el.volume = Math.max(0, targets[j].v0 * (1 - t)); } catch (e) { } }
      if (n >= steps) {
        clearInterval(timer);
        if (fadeTimer === timer) { fadeTimer = null; fadeOutActive = false; }
        for (var k = 0; k < targets.length; k++) { try { if (pauseAfter !== false) targets[k].el.pause(); targets[k].el.volume = 0; } catch (e) { } }
        if (root.MUSIC && (!root.MUSIC.src || (cur && root.MUSIC.src === cur.file))) root.MUSIC.playing = false;
      }
    }, 50);
    fadeTimer = timer;
  }

  function armGesture() {
    if (armed) return;
    armed = true;
    try {
      var handler = function () {
        if (cfg.musicOn && cur && cur.el) {
          var pr = cur.el.play();
          if (pr && pr.then) pr.then(function () {
            disarmGesture();
            crossfadeTo(cur.el, 600);
            if (root.MUSIC) { root.MUSIC.playing = true; root.MUSIC.audio = cur.el; }
          }).catch(function () { });
          else { disarmGesture(); crossfadeTo(cur.el, 600); }
        }
      };
      root._hxBgmGesture = handler;
      document.addEventListener("pointerdown", handler, true);
      document.addEventListener("keydown", handler, true);
    } catch (e) { armed = false; }
  }
  function disarmGesture() {
    if (!armed) return;
    armed = false;
    try {
      document.removeEventListener("pointerdown", root._hxBgmGesture, true);
      document.removeEventListener("keydown", root._hxBgmGesture, true);
    } catch (e) { }
  }

  function onEnded(node) {
    if (!cur || cur.el !== node) return;
    cur.ended = true;
    if (root.MUSIC) root.MUSIC.playing = false;
    if (cur.id) oneShotDone[cur.id] = Date.now();
    if (!cur.loop && cur.kind !== "ending" && cur.kind !== "special") {
      /* 单次场景插曲（如《大潮》《代价》《失守》）自然落幕后留 5 秒余韵，再回场景循环曲 */
      var id = cur.id;
      setTimeout(function () {
        if (cur && cur.id === id && cur.ended) frame(true);
      }, 5000);
    }
  }

  function playTrack(t, opts) {
    opts = opts || {};
    if (!t || !t.file) return false;
    if (!cfg.musicOn) {
      /* 关音乐时只登记状态，不出声；鉴赏室点试听视为玩家明确要听，自动打开音乐开关 */
      if (opts.forceUnmute) { cfg.musicOn = true; persistCfg(); applyMirrors(); }
      else return false;
    }
    var el = cur && cur.el;
    if (cur && cur.file === t.file && el && !el.paused && !el.ended && !cur.error) {
      if (cur.loop !== t.loop) { try { el.loop = cur.loop = t.loop; } catch (e) { } }
      cur.manual = !!opts.manual;
      if (opts.kind) cur.kind = opts.kind;
      syncMUSIC();
      return true;
    }
    /* 复用另一个槽位；若两个都在播（理论不会发生），先全停再播 */
    var nextIdx = (activeIdx + 1) % slots.length, slot = slots[nextIdx];
    if (!slot) return false;
    activeIdx = nextIdx;
    startSeq++;
    try {
      slot.pause();
      slot.src = t.file;
      slot.loop = t.loop !== false;
      slot.currentTime = 0;
      slot.volume = 0;
    } catch (e) { }
    cur = {
      id: t.id, file: t.file, title: t.title || t.id, loop: t.loop !== false,
      el: slot, kind: opts.kind || (t.loop ? "scene" : "once"), manual: !!opts.manual,
      reason: opts.reason || "", startedAt: Date.now(), error: false
    };
    lastSwitch = lastAnySwitch = Date.now();
    var pr = null;
    try { pr = slot.play(); } catch (e) { armGesture(); }
    if (pr && pr.then) {
      pr.then(function () {
        if (!cur || cur.el !== slot) return;
        disarmGesture();
        crossfadeTo(slot, opts.fadeMs || 850);
        syncMUSIC();
      }).catch(function () {
        if (!cur || cur.el !== slot) return;
        slot.volume = effVol();
        armGesture();
        syncMUSIC();
      });
    } else {
      crossfadeTo(slot, opts.fadeMs || 850);
    }
    syncMUSIC();
    return true;
  }

  function syncMUSIC() {
    if (!root.MUSIC) return;
    var playing = !!(cur && cur.el && !cur.el.paused && !cur.el.ended && !cur.error && cfg.musicOn);
    root.MUSIC.playing = playing;
    root.MUSIC.audio = (cur && cur.el) || null;
    root.MUSIC.src = (cur && !cur.ended) ? cur.file : (playing ? cur.file : null);
    root.MUSIC.easter = !!(cur && cur.file === "music/easter-egg.mp3" && playing);
    root.MUSIC.open = !!cfg.musicOn;
    root.MUSIC.volume = cfg.musicVol;
    try { root._currentAudio = root.MUSIC.audio; } catch (e) { }
  }

  function stopUser(reason) {
    override = null;
    manualPaused = true;
    startSeq++;
    crossfadeOutOnly(500, true);
    cur = { id: null, file: null, loop: true, el: cur ? cur.el : null, ended: true, manual: false, kind: "stopped" };
    if (root.MUSIC) { root.MUSIC.playing = false; root.MUSIC.src = null; }
    return true;
  }

  /* ---------------- 人物命运变奏（读真实字段） ---------------- */
  function findNpc(id) {
    var G = root.G;
    if (!G || !id) return null;
    var list = (G.world && G.world.npcs) || [], i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    if (typeof root.findNpc === "function") { try { return root.findNpc(id); } catch (e) { } }
    return null;
  }
  function npcShadow(n) {
    if (!n) return false;
    if (n.alive === false || n.status === "dead") return true;
    var st = String(n.status || "").toLowerCase();
    if (/jail|convict|investig|suspend|remov|retire|fall|prison|arrest/.test(st)) return true;
    if (typeof n.health === "number" && n.health < 45) return true;
    if (typeof n.risk === "number" && n.risk >= 74) return true;
    try {
      var r = root.G && root.G.rel && root.G.rel[n.id];
      if (r && (r.like < -35 || (r.trust !== undefined && r.trust < 14))) return true;
    } catch (e) { }
    return false;
  }
  function npcTheme(n) {
    if (!n) return null;
    var G = root.G || {}, base = null;
    var st = String(n.status || "").toLowerCase();
    if (/jail|convict|investig|remov|prison|arrest|fall/.test(st) && n.closeTag !== "boss") {
      /* 落难中的官员若属派系角力或对手线，用相应小调变奏 */
    }
    if (n.closeTag === "boss") base = "npc-boss";
    else if (n.closeTag === "rival") base = "npc-rival";
    else if (n.closeTag === "disc") base = "npc-mentor";
    else if (n.closeTag === "kin" || n.closeTag === "family" || (G.fam && G.fam.spouseId === n.id) ||
             (G.story && G.story.kin && G.story.kin[n.id])) base = "npc-family";
    else if (n.faction && G.factions && G.factions[n.faction] &&
             (G.factions[n.faction].leaderId === n.id || G.factions[n.faction].leader === n.id)) base = "npc-faction";
    else if (n.closeTag === "staff" || /教员|校长|导师|恩师/.test(String(n.title || ""))) base = "npc-mentor";
    else if (n.closeTag === "peer" && n.faction) base = "npc-faction";
    if (!base) {
      /* 深谈界面里的其他重要人物：按关系与身份归入五大家族之一 */
      var r = G.rel && G.rel[n.id];
      if (r && r.like < -20) base = "npc-rival";
      else if (r && r.like > 35) base = "npc-family";
      else base = null;
    }
    if (!base) return null;
    return npcShadow(n) ? base + "-shadow" : base;
  }

  var C_MAP = { beiyuan: "c-beiyuan", canglan: "c-canglan", chisha: "c-chisha", xihe: "c-xihe", weilan: "c-veylan", veylan: "c-veylan" };
  function countryTheme(sel) {
    if (!sel || sel === "donglan" || sel === "zh" || sel === "self") return null;
    var id = C_MAP[sel] || ("c-" + sel);
    var t = trackOf(id);
    return t && t.id === id ? id : null;
  }
  function intlPick(s) {
    if (/失利|失守|败退/.test(s)) return "intl-lose";
    if (/大捷|胜利|战果/.test(s)) return "intl-win";
    if (/战争|战事|前线|军事|开战|宣战|交火/.test(s)) return "intl-war";
    if (/停火|休战|冻结/.test(s)) return "intl-cease";
    if (/重建|和平条约|复建/.test(s)) return "intl-rebuild";
    if (/制裁|危机|紧张|冲突|反制|抗议|封锁/.test(s)) return "intl-crisis";
    if (/条约|协定|签约|通商|投资|合作|贸易/.test(s)) return "intl-coop";
    if (/峰会|多边|组织|议席|大会|国际会议/.test(s)) return "intl-conf";
    return "intl-neg";
  }
  function evText(ev) {
    var s = ((ev && ev.title) || "") + " " + ((ev && ev.kicker) || "");
    if (ev && ev.tags && ev.tags.length) s += " " + ev.tags.join(" ");
    return s;
  }
  function intlData() {
    try {
      if (!root.G || !root.HX || !root.HX.intl || typeof root.HX.intl.ensure !== "function") return null;
      var I = root.HX.intl.ensure(root.G);
      if (!I || !I.p) return null;
      var wars = 0, sanc = 0, k;
      for (k in I.p) {
        if (!Object.prototype.hasOwnProperty.call(I.p, k)) continue;
        var pr = I.p[k];
        if (!pr) continue;
        if (pr.war && pr.war.on) wars++;
        if (pr.sanc) sanc++;
      }
      return { wars: wars, sanc: sanc, tension: (I.w && +I.w.tension) || 0, sel: (root.G.intl && root.G.intl.sel) || (I.ui && I.ui.sel) || null };
    } catch (e) { return null; }
  }

  function endingTrack(G) {
    var id = String(G.ended || "");
    if (id === "people") return { id: "easter", file: "music/easter-egg.mp3", loop: false, title: "画像之前", kind: "special", fadeMs: 1400, reason: "人民立场特殊结局" };
    if (/cold_water/.test(id)) return { id: "cold-water", file: "music/cold-water-event.mp3", loop: false, title: "冷水", kind: "special", fadeMs: 1400, reason: "冷水结局" };
    var map = {
      "legacy": "luomu-legacy", "revere": "luomu-legacy", "head": "luomu-legacy", "top": "luomu-legacy",
      "retire": "luomu-success", "step_back": "luomu-success", "step_down": "luomu-success",
      "reformer": "luomu-ideal", "whistle": "luomu-ideal", "ideal": "luomu-ideal",
      "flatline": "luomu-blocked", "demote": "luomu-blocked", "sidelined": "luomu-blocked", "sideline_top": "luomu-blocked", "sea": "luomu-blocked", "martyr": "luomu-blocked",
      "supreme": "luomu-peak", "peak": "luomu-peak", "charter_king": "luomu-peak",
      "recluse": "luomu-lonely", "family": "luomu-lonely",
      "fall": "luomu-regret", "retire_invest": "luomu-regret", "purge": "luomu-regret", "death": "luomu-regret"
    };
    var tid = map[id] || "luomu-success", t = trackOf(tid);
    return { id: tid, file: t.file, loop: false, title: t.title, kind: "ending", fadeMs: 1500, reason: "结局配乐：" + (t.title || tid) };
  }

  function sceneWant(G) {
    var sc = G.screen || "";
    if (!sc || sc === "map") return { id: "shanhe", reason: "国家总览与地图·山河" };
    if (sc === "meeting" || sc === "meetpick" || sc === "schemepick" || G.meetState) return { id: "meet-council", reason: "重要会议" };
    if (sc === "stock" || sc === "economy" || sc === "bank" || sc === "ent") return { id: "econ-market", reason: "经济金融" };
    if (sc === "factions") return { id: "anliu", reason: "派系博弈与暗流" };
    if (sc === "crisis" || sc === "crforce") return { id: "crisis-front", reason: "危机与纪律风暴" };
    if (sc === "family" || sc === "estate" || sc === "live" || sc === "hh") return { id: "renjian", reason: "家庭民生" };
    if (sc === "timeline" || sc === "annals" || sc === "memoir" || sc === "news" || sc === "history" || sc === "top") return { id: "shidai", reason: "时代与编年" };
    if (sc === "intl" || sc === "globe" || sc === "worldarc" || sc === "warhome") {
      var d = intlData();
      if (sc === "warhome") return { id: "intl-war", reason: "战火家户·战争进行中" };
      if (d && d.wars > 0 && G.intl && G.intl.ui && /war|mil/.test(String(G.intl.ui.view || ""))) return { id: "intl-war", reason: "国际战事·数据联动" };
      if (d && d.tension >= 68) return { id: "intl-crisis", reason: "全球紧张度 " + d.tension };
      var sel = (G.intl && G.intl.sel) || (d && d.sel);
      var ct = countryTheme(sel);
      if (ct && !(G.intl && G.intl.ui && /nego|talk/.test(String(G.intl.ui.view || "")))) return { id: ct, reason: "国家主题" };
      return { id: sc === "worldarc" ? "shidai" : "intl-neg", reason: "外交国际" };
    }
    if (sc === "dossier" || sc === "admin") return { id: "gov-night", reason: "案头批阅·夜灯" };
    if (sc === "charter" || sc === "election" || sc === "leadership") return { id: "c-donglan", reason: "国体与领导" };
    if (sc === "slots" || sc === "music" || sc === "items" || sc === "poker" || sc === "handbook") return { id: "shitu", reason: "日常政务" };
    return { id: "shitu", reason: "政务治理" };
  }

  function endingWant(G) {
    if (override && override.source === "special" &&
        (override.endedId !== undefined && (override.endedId || null) !== (G.ended || null) || (cur && cur.ended && cur.file === override.file))) {
      override = null;
    }
    if (override && override.source === "special") return { id: override.id, file: override.file, loop: false, title: override.title, kind: "special", manual: true, reason: override.reason };
    var et = endingTrack(G);
    /* 结局曲为单次自然收束：播完即留白，不循环、不自动重播 */
    if (et && !et.loop && oneShotDone[et.id] && Date.now() - oneShotDone[et.id] < 600000) return { id: null, reason: "结局曲已自然收束（留白余韵）" };
    return et;
  }

  function want() {
    var G = root.G;
    var hash = (root.location && root.location.hash) || "";
    if (!cfg.musicOn) return { id: null, reason: "音乐开关关闭" };
    /* 主菜单（入局页）：庄重宏大的山河序曲 */
    if (hash && hash !== "#/game") {
      if (G && G.ended && (hash === "#/ending" || hash === "#/scene" || hash === "#/finale")) return endingWant(G);
      if (hash === "#/start" || !G) {
        if (override && override.source === "room") override = null;
        return Object.assign(trackOf("shanhe"), { kind: "menu", reason: "主菜单" });
      }
    }
    if (!G) return null;

    /* 手动试听覆盖（鉴赏室或指定播放） */
    if (override) {
      if (override.source === "room" && G.screen !== "music") override = null;
      else if (override.source === "event" && !(G.queue && G.queue[0] && G.queue[0].event && G.queue[0].event.bgm)) override = null;
      else return { id: override.id, file: override.file, loop: override.loop, title: override.title, kind: override.kind || "manual", manual: true, reason: override.reason || "手动指定播放" };
    }
    if (manualPaused && G.screen === "music") return { id: null, reason: "玩家在音乐页手动停止" };

    if (G.ended) return endingWant(G);

    /* 事件卡自带 bgm（如《冷水》）最高优先；与彩蛋互斥 */
    var head = G.queue && G.queue[0];
    if (head && head.event) {
      var ev = head.event, s = evText(ev);
      if (ev.bgm) {
        var file = (typeof root.bgmSrc === "function") ? root.bgmSrc(ev.bgm) : null;
        if (!file) file = ev.bgm === "ending_cold" ? "music/cold-water-event.mp3" : (String(ev.bgm).indexOf("/") >= 0 ? ev.bgm : null);
        if (file) {
          var isCold = file.indexOf("cold-water") >= 0;
          return { id: isCold ? "cold-water" : ("evbgm:" + file), file: file, loop: isCold ? false : true,
            title: isCold ? "冷水" : "事件配乐", kind: "event", fadeMs: 900, reason: "事件专属配乐" };
        }
      }
      if (ev.cat === "intl" || /外交|国际|峰|条约|国事访问|制裁|战事|停火|战争/.test(s)) return Object.assign(trackOf(intlPick(s)), { chain: ["shidai"], reason: "国际事件" });
      if (ev.crisis) return Object.assign(trackOf("crisis-front"), { reason: "危机事件·风暴前线" });
      if (ev.cat === "livelihood" || ev.cat === "folk" || ev.cat === "grass") return Object.assign(trackOf("renjian"), { reason: "民生事件" });
      /* 重大国家级事件 / 仪式：单次历史曲《大潮》，自然收束后回政务曲 */
      if (head.ceremony || (ev.tier && ev.tier.indexOf && ev.tier.indexOf("state") >= 0 && ev.major)) {
        if (!oneShotDone["hist-moment"] || Date.now() - oneShotDone["hist-moment"] > 90000) return Object.assign(trackOf("hist-moment"), { kind: "once", reason: "重大历史节点（单次）" });
      }
    }
    if (head && head.yearReport) {
      var yr = (root.absYear && typeof root.absYear === "function") ? root.absYear() : 0;
      if (yr && yr % 5 === 0 && (!oneShotDone["hist-moment"] || Date.now() - oneShotDone["hist-moment"] > 180000)) {
        return Object.assign(trackOf("hist-moment"), { kind: "once", reason: "五年规划历史节点" });
      }
      return Object.assign(trackOf("shidai"), { reason: "年度述职" });
    }

    /* 深谈 / 人物档案聚焦某 NPC：人物主题 + 命运变奏 */
    var pid = G.personView;
    if (!pid && head && head.personResult) pid = head.personResult.npcId || head.personResult.personId || (head.personResult.person && head.personResult.person.id);
    if (pid) {
      var n = findNpc(pid), nid = npcTheme(n);
      if (nid) {
        var np = n && n.name ? ("人物：" + n.name) : "人物主题";
        return Object.assign(trackOf(nid), { kind: "npc", reason: np + (npcShadow(n) ? "（命运低谷变奏）" : "（常态主题）") });
      }
    }

    var sw = sceneWant(G), t = trackOf(sw.id);
    if (t) {
      /* 单次场景曲刚自然播完时，不立刻重头再来 */
      if (!t.loop && oneShotDone[t.id] && Date.now() - oneShotDone[t.id] < 60000) {
        var fb = trackOf("shitu");
        return Object.assign(fb, { reason: sw.reason + "（插曲已收束，回落日常政务）" });
      }
      return Object.assign(t, { kind: t.loop ? "scene" : "once", reason: sw.reason });
    }
    return Object.assign(trackOf("shitu"), { reason: "默认政务" });
  }

  function shouldDuck(G) {
    try {
      if (!G) return false;
      if (G.screen === "meeting" || G.meetState) return true;
      if (G.queue && G.queue.length && G.queue[0] && (G.queue[0].event || G.queue[0].personResult || G.queue[0].flow)) return true;
      if (root.document && root.document.querySelector(".overlay .modal")) return true;
    } catch (e) { }
    return false;
  }

  function frame(force) {
    var G = root.G;
    if (manualPaused && (!G || G.screen !== "music")) manualPaused = false;
    /* 外部若直接改 MUSIC.volume（旧探针或老代码），同步回统一设置 */
    if (root.MUSIC && typeof root.MUSIC.volume === "number" && Math.abs(root.MUSIC.volume - lastVolFromUs) > 0.004) {
      cfg.musicVol = clamp01(root.MUSIC.volume, cfg.musicVol);
      persistCfg();
    }
    applyMirrors();

    /* 对话/会议/事件弹窗期间 BGM 自动压低约 4.2dB，不盖对话提示 */
    var wantDuck = shouldDuck(G) ? 0.62 : 1;
    if (Math.abs(wantDuck - duckFactor) > 0.02) {
      duckFactor = wantDuck;
      if (cur && cur.el && !cur.el.paused) { try { cur.el.volume = effVol(); } catch (e) { } }
    }

    var w = want();
    if (!cfg.musicOn || !w || !w.id) {
      if (cur && cur.el && !cur.el.paused) crossfadeOutOnly(450, true);
      if (root.MUSIC) root.MUSIC.playing = false;
      return;
    }
    /* 音乐页手动停止后保持安静，直到再次点播 */
    if (w.id === null) return;
    if (cur && cur.file === w.file && cur.el && !cur.el.paused && !cur.el.ended && !cur.error) {
      if (cur.loop !== w.loop) { try { cur.el.loop = w.loop; } catch (e) { } cur.loop = w.loop; }
      return;
    }
    var now = Date.now();
    if (!force && cur && cur.file && now - lastAnySwitch < cooldownMs && w.kind === "scene" && cur.kind === "scene") {
      return; /* 极短间隔来回点屏由下一次 render / 定时器收束，防机关枪切歌 */
    }
    var chain = w.chain || [], chosen = w.file ? w : Object.assign(trackOf(w.id) || {}, w);
    while (chosen && lastFail[chosen.id] && now - lastFail[chosen.id] < 60000 && chain.length) {
      var alt = trackOf(chain.shift());
      chosen = alt ? Object.assign(alt, { kind: "scene", reason: w.reason }) : null;
    }
    if (!chosen || !chosen.file) return;
    playTrack(chosen, { kind: chosen.kind, reason: chosen.reason, fadeMs: chosen.fadeMs || (chosen.kind === "ending" ? 1500 : 900) });
  }

  /* ---------------- 公开控制方法 ---------------- */
  function setMusicOn(on, opts) {
    cfg.musicOn = !!on;
    manualPaused = false;
    persistCfg(); applyMirrors();
    if (cfg.musicOn) {
      clearFade(); lastAnySwitch = 0; frame(true);
      /* 开启时确保旧淡出定时器已取消，并把当前槽从残余音量平滑拉回目标音量 */
      if (cur && cur.el && !cur.el.paused && !cur.error && (!fadeTimer || (cur.el.volume || 0) < effVol() * 0.95)) crossfadeTo(cur.el, 420);
      syncMUSIC();
    }
    else { crossfadeOutOnly(420, true); if (root.MUSIC) root.MUSIC.playing = false; }
    syncSettingsControls();
    refreshRoomSoon();
    if (!opts || !opts.silent) toastSafe(cfg.musicOn ? "音乐配乐已开启：随场景自动切换" : "音乐配乐已关闭（操作音效不受影响）");
    return cfg.musicOn;
  }
  function setMusicVol(v) {
    cfg.musicVol = clamp01(v, DEFAULTS.musicVol);
    lastVolFromUs = cfg.musicVol;
    persistCfg();
    if (root.MUSIC) root.MUSIC.volume = cfg.musicVol;
    if (cfg.musicOn && cur && cur.el && !cur.el.paused) { try { cur.el.volume = effVol(); } catch (e) { } }
    refreshLabelsOnly();
  }
  function setSfxOn(on) {
    cfg.sfxOn = !!on;
    persistCfg(); syncSettingsControls();
    if (cfg.sfxOn && root.HX_AUDIO) { try { root.HX_AUDIO.play("ui_confirm"); } catch (e) { } }
    toastSafe(cfg.sfxOn ? "操作音效已开启" : "操作音效已关闭（音乐不受影响）");
    return cfg.sfxOn;
  }
  function setSfxVol(v) {
    cfg.sfxVol = clamp01(v, DEFAULTS.sfxVol);
    persistCfg(); refreshLabelsOnly();
  }
  function setAmbOn(on) {
    cfg.ambOn = !!on;
    try { root.HX_AMBIENCE = cfg.ambOn; } catch (e) { }
    if (!cfg.ambOn && root.HX_AUDIO) { try { root.HX_AUDIO.ambienceStop(); } catch (e) { } }
    persistCfg(); syncSettingsControls();
  }
  function toastSafe(s) { try { if (typeof root.toast === "function") root.toast(s); } catch (e) { } }
  function refreshRoomSoon() {
    setTimeout(function () {
      try { if (root.G && root.G.screen === "music" && typeof root.render === "function") root.render(); } catch (e) { }
    }, 30);
  }

  function playFile(file, loop, opts) {
    opts = opts || {};
    if (!file) return false;
    var t = trackByFile(file, loop);
    var isRoom = G_screen() === "music" && !opts.fromEvent;
    override = { id: t.id, file: t.file, loop: t.loop, title: t.title, source: opts.fromEvent ? "event" : (isRoom ? "room" : "api"), kind: t.loop ? "manual" : "once", reason: opts.reason || "指定播放" };
    manualPaused = false;
    if (!cfg.musicOn) { cfg.musicOn = true; persistCfg(); applyMirrors(); }
    return playTrack(t, { manual: true, kind: t.loop ? "manual" : "once", fadeMs: 800, reason: override.reason });
  }
  function G_screen() { return (root.G && root.G.screen) || ""; }
  function playId(id, opts) {
    opts = opts || {};
    var t = trackOf(id);
    if (!t) return false;
    var M = musicMod();
    var G = root.G;
    if (G && M && typeof M.ensure === "function") {
      var st = M.ensure(G);
      if (st) { st.played[t.id] = (st.played[t.id] || 0) + 1; st.last = t.id; }
    }
    override = { id: t.id, file: t.file, loop: t.loop, title: t.title, source: opts.source || (G_screen() === "music" ? "room" : "api"), kind: t.loop ? "manual" : "once", reason: opts.reason || "鉴赏室试听" };
    manualPaused = false;
    if (!cfg.musicOn) { cfg.musicOn = true; persistCfg(); applyMirrors(); }
    var ok = playTrack(t, { manual: true, kind: t.loop ? "manual" : "once", fadeMs: 800, reason: override.reason, forceUnmute: true });
    syncSettingsControls();
    return ok;
  }
  function backToAuto() {
    override = null;
    manualPaused = false;
    lastAnySwitch = 0;
    frame(true);
    if (typeof root.render === "function") root.render();
  }
  function replayEaster() {
    /* 《画像之前》重听按钮：与《冷水》互斥（同一引擎内单轨切换） */
    override = { id: "easter", file: "music/easter-egg.mp3", loop: false, title: "画像之前", source: "special", kind: "special", endedId: (root.G && root.G.ended) || null, reason: "重听《画像之前》" };
    manualPaused = false;
    if (!cfg.musicOn) { cfg.musicOn = true; persistCfg(); applyMirrors(); }
    cur = null; /* 强制从头重播（原槽由 playTrack 复用切换） */
    var t = trackOf("easter");
    if (!t) return false;
    return playTrack(t, { kind: "special", fadeMs: 700, reason: override.reason, forceUnmute: true });
  }

  /* ---------------- 统一设置 UI（鉴赏室 + 设置面板 + 悬浮小坞共用） ---------------- */
  function settingsHtml() {
    var mOn = cfg.musicOn, sOn = cfg.sfxOn;
    return '<div class="mx-set" data-mx-scope="1">'
      + '<div class="mx-set-row"><span class="mx-lab">音乐配乐</span>'
      + '<button type="button" class="mx-tg' + (mOn ? " on" : "") + '" data-mus-act="musicOn" aria-pressed="' + (mOn ? "true" : "false") + '">' + (mOn ? "已开启" : "已关闭") + '</button>'
      + '<input type="range" min="0" max="100" step="1" value="' + Math.round(cfg.musicVol * 100) + '" data-mus-cfg="musicVol" aria-label="音乐音量">'
      + '<span class="mx-val" data-mus-val="musicVol">' + Math.round(cfg.musicVol * 100) + '%</span></div>'
      + '<div class="mx-set-row"><span class="mx-lab">操作音效</span>'
      + '<button type="button" class="mx-tg' + (sOn ? " on" : "") + '" data-mus-act="sfxOn" aria-pressed="' + (sOn ? "true" : "false") + '">' + (sOn ? "已开启" : "已关闭") + '</button>'
      + '<input type="range" min="0" max="100" step="1" value="' + Math.round(cfg.sfxVol * 100) + '" data-mus-cfg="sfxVol" aria-label="音效音量">'
      + '<span class="mx-val" data-mus-val="sfxVol">' + Math.round(cfg.sfxVol * 100) + '%</span></div>'
      + '<div class="mx-set-sub"><button type="button" class="mx-mini' + (cfg.ambOn ? " on" : "") + '" data-mus-act="ambOn" aria-pressed="' + (cfg.ambOn ? "true" : "false") + '">' + (cfg.ambOn ? "环境底噪：开" : "环境底噪：关（推荐）") + '</button>'
      + '<span class="mx-hint">对话与会议期间配乐自动压低；悬停按钮不发声。</span></div>'
      + '</div>';
  }
  function refreshLabelsOnly() {
    try {
      var els = document.querySelectorAll("[data-mus-cfg]");
      for (var i = 0; i < els.length; i++) {
        var k = els[i].getAttribute("data-mus-cfg"), val = k === "musicVol" ? cfg.musicVol : cfg.sfxVol;
        if (els[i].value !== String(Math.round(val * 100))) els[i].value = String(Math.round(val * 100));
      }
      var labs = document.querySelectorAll("[data-mus-val]");
      for (var j = 0; j < labs.length; j++) {
        var kk = labs[j].getAttribute("data-mus-val");
        labs[j].textContent = Math.round((kk === "musicVol" ? cfg.musicVol : cfg.sfxVol) * 100) + "%";
      }
    } catch (e) { }
  }
  function syncSettingsControls() {
    refreshLabelsOnly();
    try {
      var b = document.querySelectorAll("[data-mus-act]");
      for (var i = 0; i < b.length; i++) {
        var a = b[i].getAttribute("data-mus-act"), on = a === "musicOn" ? cfg.musicOn : (a === "sfxOn" ? cfg.sfxOn : cfg.ambOn);
        b[i].setAttribute("aria-pressed", on ? "true" : "false");
        b[i].classList.toggle("on", !!on);
        if (a === "musicOn") b[i].textContent = on ? "已开启" : "已关闭";
        else if (a === "sfxOn") b[i].textContent = on ? "已开启" : "已关闭";
        else if (a === "ambOn") b[i].textContent = on ? "环境底噪：开" : "环境底噪：关（推荐）";
      }
    } catch (e) { }
  }

  function ensureCss() {
    if (document.getElementById("mx-v3-css")) return;
    var st = document.createElement("style");
    st.id = "mx-v3-css";
    st.textContent = [
      ".mx-set{border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:10px 12px;background:rgba(255,255,255,.55);margin-top:8px}",
      ".mx-set-row{display:flex;align-items:center;gap:10px;margin:5px 0;font-size:13px;color:var(--ink,#27384B)}",
      ".mx-lab{width:4.4em;flex:none;font-weight:600}",
      ".mx-set-row input[type=range]{flex:1;min-width:60px;accent-color:#A63228;height:22px;cursor:pointer}",
      ".mx-val{width:3.1em;text-align:right;font-variant-numeric:tabular-nums;color:var(--ink-3,#5D646C);font-size:12px}",
      ".mx-tg{all:unset;cursor:pointer;width:4.6em;text-align:center;border:1px solid #C9BFA9;border-radius:7px;padding:3px 0;font-size:12px;background:#F3EFE5;color:#5D646C;flex:none}",
      ".mx-tg.on{background:#1F3A52;border-color:#1F3A52;color:#F7F3EA}",
      ".mx-set-sub{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:11.5px;color:var(--ink-3,#5D646C)}",
      ".mx-mini{all:unset;cursor:pointer;border:1px solid #D3CBB9;border-radius:6px;padding:2px 8px;background:#F6F2E8;color:#4E565E;font-size:11.5px}",
      ".mx-mini.on{border-color:#1F3A52;color:#1F3A52;background:#E6EDF4}",
      ".mx-hint{flex:1;min-width:180px;line-height:1.5}",
      ".mx-dock{position:fixed;left:14px;bottom:16px;z-index:40;font-family:inherit}",
      ".mx-dock-btn{all:unset;cursor:pointer;display:flex;align-items:center;gap:7px;padding:6px 11px;border-radius:999px;border:1px solid rgba(60,54,42,.28);background:rgba(248,245,237,.95);box-shadow:0 2px 10px rgba(20,26,34,.12);font-size:12px;color:#27384B;max-width:270px}",
      ".mx-dock-dot{width:7px;height:7px;border-radius:50%;background:#A39B8B;flex:none}",
      ".mx-dock-dot.playing{background:#2F6B52;box-shadow:0 0 0 3px rgba(47,107,82,.16)}",
      ".mx-dock-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:205px}",
      ".mx-dock-pop{position:absolute;left:0;bottom:44px;width:330px;max-width:calc(100vw - 28px);background:#FAF7F0;border:1px solid #CFC6B2;border-radius:12px;box-shadow:0 8px 28px rgba(20,26,34,.2);padding:12px;display:none}",
      ".mx-dock.open .mx-dock-pop{display:block}",
      ".mx-dock-pop .mx-set{margin-top:6px;border:none;background:transparent;padding:4px 0 0}",
      ".mx-dock-cur{font-size:12.5px;color:#27384B;line-height:1.55;margin-bottom:4px}",
      ".mx-dock-cur b{color:#8E2F28}",
      "@media(max-width:640px){.mx-dock{left:8px;bottom:66px}.mx-dock-btn{padding:5px 9px;max-width:170px}.mx-dock-name{max-width:110px;font-size:11px}.mx-dock-pop{width:min(330px,calc(100vw - 16px))}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function dockCurText() {
    if (!cfg.musicOn) return "配乐已关闭";
    if (cur && cur.title && !cur.ended) return (cur.manual ? "试听：" : "正在播放：") + "《" + cur.title + "》";
    return "自动场景配乐待机";
  }
  function ensureDock() {
    ensureCss();
    if (document.getElementById("mxDock")) return;
    var d = document.createElement("div");
    d.id = "mxDock";
    d.className = "mx-dock";
    d.innerHTML = '<div class="mx-dock-pop">'
      + '<div class="mx-dock-cur" id="mxDockCur">' + dockCurText() + '</div>'
      + settingsHtml()
      + '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'
      + '<button type="button" class="mx-mini" data-mus-act="backAuto">回到场景自动配乐</button>'
      + '<button type="button" class="mx-mini" data-mus-act="openRoom">音乐鉴赏室</button>'
      + '</div></div>'
      + '<button type="button" class="mx-dock-btn" data-mus-act="dockToggle" aria-expanded="false" aria-label="音乐与音效快捷设置" title="音乐与音效设置">'
      + '<span class="mx-dock-dot" id="mxDockDot"></span><span class="mx-dock-name" id="mxDockName">配乐</span></button>';
    (document.body || document.documentElement).appendChild(d);
  }
  function tickDock() {
    try {
      var dot = document.getElementById("mxDockDot"), nm = document.getElementById("mxDockName"), cc = document.getElementById("mxDockCur");
      var playing = !!(cur && cur.el && !cur.el.paused && !cur.el.ended && !cur.error && cfg.musicOn);
      if (dot) dot.className = "mx-dock-dot" + (playing ? " playing" : "");
      if (nm) nm.textContent = cfg.musicOn ? (playing && cur.title ? cur.title : "场景配乐") : "配乐关";
      if (cc) cc.innerHTML = '<b>' + dockCurText() + '</b>' + (cur && cur.reason ? ' <span style="opacity:.7;font-size:11px">' + escHtml(cur.reason) + '</span>' : '');
      /* 音乐鉴赏室进度条原地更新，不触发整屏 innerHTML 重绘 */
      if (root.G && root.G.screen === "music" && cur && cur.el && cur.el.duration) {
        var bars = document.querySelectorAll("[data-mus-progress]");
        for (var i = 0; i < bars.length; i++) bars[i].style.width = Math.min(100, (cur.el.currentTime / cur.el.duration) * 100).toFixed(1) + "%";
        var times = document.querySelectorAll("[data-mus-curtime]");
        for (var j = 0; j < times.length; j++) times[j].textContent = fmtTime(cur.el.currentTime) + " / " + fmtTime(cur.el.duration);
      }
    } catch (e) { }
  }
  function escHtml(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtTime(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }

  /* 委托事件：覆盖内嵌面板、鉴赏室控件与悬浮坞，不受 innerHTML 重绘影响 */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-mus-act]") : null;
    if (!t) return;
    var a = t.getAttribute("data-mus-act");
    if (a === "musicOn") { setMusicOn(!cfg.musicOn, { silent: true }); syncSettingsControls(); }
    else if (a === "sfxOn") { setSfxOn(!cfg.sfxOn); syncSettingsControls(); }
    else if (a === "ambOn") { setAmbOn(!cfg.ambOn); syncSettingsControls(); }
    else if (a === "dockToggle") {
      var dk = document.getElementById("mxDock");
      if (dk) {
        dockOpen = !dockOpen;
        dk.classList.toggle("open", dockOpen);
        var btn = dk.querySelector("[data-mus-act=dockToggle]");
        if (btn) btn.setAttribute("aria-expanded", dockOpen ? "true" : "false");
        syncSettingsControls(); tickDock();
      }
    } else if (a === "backAuto") { backToAuto(); }
    else if (a === "openRoom") {
      dockOpen = false;
      var d2 = document.getElementById("mxDock"); if (d2) d2.classList.remove("open");
      try { if (root.G) { root.G.screen = "music"; if (typeof root.render === "function") root.render(); } } catch (e2) { }
    }
  }, false);
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var k = t.getAttribute("data-mus-cfg");
    if (!k) return;
    var v = clamp01((+t.value) / 100, 0.5);
    if (k === "musicVol") {
      if (v > 0 && !cfg.musicOn) cfg.musicOn = true;
      setMusicVol(v);
      applyMirrors();
    } else if (k === "sfxVol") {
      if (v > 0 && !cfg.sfxOn) cfg.sfxOn = true;
      setSfxVol(v);
    }
    syncSettingsControls();
  }, true);

  /* HX_AUDIO 桥接：音乐不再经 HX_AUDIO 独立 new Audio，全部走唯一引擎 */
  function bridgeAudio() {
    var A = root.HX_AUDIO;
    if (!A) return;
    A.music = function (src, loop) { return playFile(src, loop, { fromEvent: true, reason: "事件专属配乐" }); };
    A.musicStop = function (ms) {
      if (override && override.source === "event") override = null;
      /* 事件曲淡出后回落场景曲，不留在静音黑洞 */
      crossfadeOutOnly(ms || 700, true);
      var oldEl = cur ? cur.el : null;
      cur = { id: null, file: null, loop: true, el: oldEl, ended: true, kind: "fade" };
      lastAnySwitch = 0;
      setTimeout(function () { frame(true); }, (ms || 700) + 80);
    };
    if (!A._origBusPanel) A._origBusPanel = A.panelHtml;
    A.panelHtml = function () {
      return '<div style="margin-top:10px;border-top:1px solid var(--line,#D8CFBB);padding-top:10px">'
        + '<div style="font-size:12.5px;font-weight:600;letter-spacing:.08em;color:#27384B">声音设置（配乐与音效独立控制）</div>'
        + settingsHtml()
        + '<details style="margin-top:8px;font-size:12px;color:#5D646C"><summary style="cursor:pointer">高级混音（分声部 dB 微调）</summary>'
        + (A._origBusPanel ? A._origBusPanel() : "") + '</details></div>';
    };
  }
  bridgeAudio();

  /* 全局旧接口全部收编（直接改函数对象属性，保证 window 引用同步） */
  root.playMusic = function (src, loop) { return playFile(src, loop); };
  root.stopMusic = function () { return stopUser("api"); };
  root.toggleMusic = function () { return setMusicOn(!cfg.musicOn); };
  root.setVolume = function (v) { setMusicVol(v); };
  root.playEasterEgg = function () { return replayEaster(); };
  root.stopEasterEgg = function () {
    if (cur && cur.file === "music/easter-egg.mp3") { stopUser("easter"); }
    else if (root.MUSIC) root.MUSIC.easter = false;
  };
  /* 清掉加载前可能由旧代码创建的散落 Audio */
  try {
    if (root._easterAudio) { root._easterAudio.pause(); root._easterAudio = null; }
    if (root._currentAudio && (!cur || root._currentAudio !== cur.el)) { root._currentAudio.pause(); }
  } catch (e) { }

  HX.musicdyn = {
    frame: function () { try { frame(false); } catch (e) { } },
    toggle: function () { return setMusicOn(!cfg.musicOn); },
    enabled: function () { return !!cfg.musicOn; },
    preview: function (id) { return playId(id, { source: "room", reason: "鉴赏室试听" }); },
    playId: playId,
    backToAuto: backToAuto,
    settingsHtml: settingsHtml,
    cfg: function () { return { musicOn: cfg.musicOn, musicVol: cfg.musicVol, sfxOn: cfg.sfxOn, sfxVol: cfg.sfxVol, ambOn: cfg.ambOn }; },
    setMusicOn: setMusicOn, setMusicVol: setMusicVol, setSfxOn: setSfxOn, setSfxVol: setSfxVol, setAmbOn: setAmbOn,
    status: function () {
      var playing = !!(cur && cur.el && !cur.el.paused && !cur.el.ended && !cur.error && cfg.musicOn);
      var liveAudios = 0;
      for (var i = 0; i < slots.length; i++) if (slots[i] && !slots[i].paused && !slots[i].ended && slots[i].volume > 0.001) liveAudios++;
      return {
        enabled: !!cfg.musicOn, musicOn: cfg.musicOn, musicVol: cfg.musicVol, sfxOn: cfg.sfxOn, sfxVol: cfg.sfxVol,
        id: cur ? cur.id : null, file: cur ? cur.file : null, title: cur ? cur.title : null,
        playing: playing, paused: !!(cur && cur.el && cur.el.paused), loop: cur ? cur.loop : null,
        manual: !!(cur && cur.manual), reason: cur ? cur.reason : "",
        currentTime: (cur && cur.el) ? cur.el.currentTime : 0,
        duration: (cur && cur.el && isFinite(cur.el.duration)) ? cur.el.duration : 0,
        liveAudios: liveAudios
      };
    },
    _want: function () {
      try {
        var w = want();
        if (!w) return { id: null };
        return { id: w.id || null, file: w.file || null, loop: w.loop, kind: w.kind || "", reason: w.reason || "", title: w.title || "", chain: w.chain || [] };
      } catch (e) { return { id: null, error: String(e) }; }
    },
    _gap: function (ms) { cooldownMs = (ms === undefined || ms === null) ? 900 : Math.max(0, +ms || 0); },
    _stop: function () { stopUser("internal"); _stopInternalReset(); }
  };
  function _stopInternalReset() { manualPaused = false; override = null; }

  try { setInterval(function () { try { frame(false); tickDock(); } catch (e) { } }, 1500); } catch (e) { }
  try {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { ensureDock(); });
    else setTimeout(ensureDock, 50);
  } catch (e) { }
})(window);
