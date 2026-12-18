/* ============================================================
   HX.portraits —— 人物肖像：图像库接管 + 入职选像（V9.0，制作中）
   ------------------------------------------------------------
   · 素材：portraits/m01..m10 / f01..f10（300×400，统一画风）
   · 同一人物始终对应同一张：优先 G.hxPortraitProfiles[id] 缓存，
     并写入存档；玩家本人用 G.porPick（入局第四步选择）。
   · 旧 SVG 肖像系统（HX_PORTRAITS）保留为缺图兜底，不删除。
   ============================================================ */
(function (root) {
  "use strict";
  if (!root || !root.document) return;
  var E = (typeof root.esc === "function") ? root.esc : function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  var LIB = [
    { id: "m01", g: "男", age: 28 }, { id: "m02", g: "男", age: 32 }, { id: "m03", g: "男", age: 42 },
    { id: "m04", g: "男", age: 46 }, { id: "m05", g: "男", age: 54 }, { id: "m06", g: "男", age: 58 },
    { id: "m07", g: "男", age: 66 }, { id: "m08", g: "男", age: 70 }, { id: "m09", g: "男", age: 36 },
    { id: "m10", g: "男", age: 48 },
    { id: "f01", g: "女", age: 27 }, { id: "f02", g: "女", age: 31 }, { id: "f03", g: "女", age: 40 },
    { id: "f04", g: "女", age: 44 }, { id: "f05", g: "女", age: 52 }, { id: "f06", g: "女", age: 56 },
    { id: "f07", g: "女", age: 63 }, { id: "f08", g: "女", age: 68 }, { id: "f09", g: "女", age: 35 },
    { id: "f10", g: "女", age: 47 }
  ];
  var BY = {};
  LIB.forEach(function (x) { BY[x.id] = x; });

  function hstr(s) { var h = 2166136261 >>> 0; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function pickId(gender, age, salt) {
    var g = (gender === "女") ? "女" : "男";
    var pool = LIB.filter(function (x) { return x.g === g; });
    age = (age == null || isNaN(age)) ? 40 : +age;
    /* 年龄差为主，散列为辅：同岁的人分到不同张，年龄段相近的人不会撞成一张 */
    var seeds = hstr(salt);
    var best = null, bd = 1e9;
    for (var i = 0; i < pool.length; i++) {
      var d = Math.abs(pool[i].age - age) * 10 + ((seeds + i * 7919) % 10);
      if (d < bd) { bd = d; best = pool[i]; }
    }
    return best ? best.id : "m03";
  }
  function url(id) { return "portraits/" + id + ".jpg"; }

  function profileOfNpc(n) {
    if (!n) return null;
    var cache = null;
    try {
      if (root.G && !root.G.hxPortraitProfiles) root.G.hxPortraitProfiles = {};
      cache = root.G && root.G.hxPortraitProfiles ? root.G.hxPortraitProfiles : null;
    } catch (e) {}
    if (cache && n.id && cache[n.id] && BY[cache[n.id].por]) return cache[n.id].por;
    var gender = n.gender || (n.female ? "女" : "男");
    var age = (n.age != null) ? n.age : null;
    if (age == null && n.birth && root.absYear) { try { age = root.absYear() - n.birth; } catch (e) {} }
    if (age == null) age = 45;
    var id = pickId(gender, age, "npc:" + (n.id || n.name || "") + ":" + (n.title || "") + ":" + gender);
    if (cache && n.id) cache[n.id] = { por: id, age0: age };
    return id;
  }
  function playerPick() {
    try {
      if (root.G && root.G.porPick && BY[root.G.porPick]) return root.G.porPick;
      if (root._porPick && BY[root._porPick]) return root._porPick;
    } catch (e) {}
    var g = "男", age = 34;
    try { g = root.G ? root.G.gender : root._genderPick; } catch (e) {}
    try { age = root.G ? root.G.age : 34; } catch (e) {}
    var salt = "pc:" + ((root.G && root.G.pcName) || root._pcName || "") + ":" + ((root.G && root.G.seed) || "");
    return pickId(g || "男", age, salt);
  }

  function imgTag(id, cls, opt) {
    opt = opt || {};
    var src = url(id || "m03");
    var pos = opt.top ? "50% 10%" : "50% 18%";
    return '<img class="' + (cls || "") + '" src="' + src + '" alt="' + E(opt.alt || "人物肖像") + '" loading="lazy" decoding="async"'
      + ' style="object-position:' + pos + '"'
      + ' onerror="this.style.display=\'none\';this.parentNode.classList.add(\'por-miss\');">';
  }

  /* —— 主入口：签名与旧实现保持一致 —— */
  function portraitHtml(d, opt) {
    opt = opt || {};
    d = d || {};
    var grade = d.grade || "科员级";
    var female = (opt.gender || d.gender) === "女";
    var age = (opt.age != null) ? opt.age : ((root.G && root.G.age) || 34);
    var id;
    if (opt.npc) id = profileOfNpc(opt.npc);
    else if (opt.player) id = playerPick();
    else id = pickId(female ? "女" : "男", age, "d:" + (opt.uid || opt.name || "") + ":" + grade + ":" + (d.track || ""));
    var pw = opt.w ? ' style="--pw:' + opt.w + 'px"' : "";
    var ph = '<span class="por-ph">' + imgTag(id, "por-img", { alt: grade + "肖像" }) + '</span>';
    if (opt.raw) return ph;
    var line = opt.line;
    if (line === undefined) {
      try {
        line = '<b>' + E(grade) + '</b>' + (typeof root.porInsigniaLabel === "function" ? " · " + E(root.porInsigniaLabel(grade)) : "")
          + '<br>' + (typeof root.porTrackShort === "function" ? E(root.porTrackShort(d.track)) : "") + ' · 档案照';
      } catch (e) { line = E(grade); }
    }
    return '<div class="por hxp2' + (opt.compact ? " compact" : "") + '"' + pw + '>' + ph
      + (opt.label === false ? "" : '<div class="por-lbl">' + line + '</div>')
      + '</div>';
  }

  function officialPortraitHtml(rank, opt) {
    opt = opt || {};
    var role = (root.ROLES && root.ROLES[rank]) || (root.ROLES && root.ROLES[0]) || { grade: "科员级" };
    var tk = opt.track;
    if (!tk) {
      tk = (root.G && root.G.rank === rank && typeof root.curTrackKey === "function") ? root.curTrackKey()
        : ((typeof root.trackForRole === "function") ? root.trackForRole(rank) : "party");
    }
    var o = Object.assign({}, opt, { track: tk });
    if (root.G && root.G.rank === rank) o.player = true;
    return portraitHtml({ grade: role.grade, track: tk, gender: (root.G && root.G.rank === rank) ? root.G.gender : opt.gender }, o);
  }

  function npcPortraitHtml(n, opt) {
    opt = opt || {};
    var d = {
      grade: (typeof root.porGradeOfNpc === "function") ? root.porGradeOfNpc(n) : "科员级",
      track: opt.track || ((typeof root.porTrackForTitle === "function") ? root.porTrackForTitle(n && n.title) : "party"),
      gender: n && n.gender
    };
    var o = Object.assign({}, opt, { npc: n });
    if (o.label === undefined) o.label = false;
    if (o.w === undefined) o.w = 84;
    o.compact = true;
    return portraitHtml(d, o);
  }

  function npcFaceHtml(n) {
    var id = profileOfNpc(n);
    return '<div class="net-face">' + imgTag(id, "net-face-img", { top: true, alt: (n && n.name) || "人物" }) + '</div>';
  }

  /* —— 入局选像 —— */
  function pickerHtml() {
    var g = (root._genderPick === "女") ? "女" : "男";
    var cur = (root._porPick && BY[root._porPick]) ? root._porPick : null;
    var pool = LIB.filter(function (x) { return x.g === g; });
    if (!cur) {
      var age = 34;
      try { age = (root.originMech && root._originPick) ? (root.originMech(root._originPick) || {}).age : 34; } catch (e) {}
      cur = pickId(g, age, "pc:" + (root._pcName || "") + ":" + (root._originPick || ""));
    }
    return '<div class="porpick">' + pool.map(function (x) {
      return '<button class="ppick' + (x.id === cur ? " on" : "") + '" onclick="HX.portraits.pickPor(\'' + x.id + '\')" title="' + E(x.g + " · 约 " + x.age + " 岁") + '">'
        + '<img src="' + url(x.id) + '" alt="" loading="lazy">'
        + '<em>' + x.age + '</em></button>';
    }).join("") + '</div><span class="sr-hint">同一个人从档案到任免始终是这一张；以后只随年龄与身份换装，不换脸。</span>';
  }
  function pickPor(id) {
    if (!BY[id]) return;
    root._porPick = id;
    if (typeof root.render === "function") root.render();
  }

  var API = {
    LIB: LIB, pickId: pickId, url: url, profileOfNpc: profileOfNpc, playerPick: playerPick,
    pickerHtml: pickerHtml, pickPor: pickPor,
    portraitHtml: portraitHtml, officialPortraitHtml: officialPortraitHtml,
    npcPortraitHtml: npcPortraitHtml, npcFaceHtml: npcFaceHtml
  };

  /* 接管全局入口；内部再守卫一次：出任何错都落回旧 SVG 层 */
  function takeover() {
    var prev = {
      portrait: root.portraitHtml, official: root.officialPortraitHtml,
      npc: root.npcPortraitHtml, face: root.npcFaceHtml
    };
    root.portraitHtml = function (d, o) { try { return portraitHtml(d, o); } catch (e) { return prev.portrait ? prev.portrait(d, o) : ""; } };
    root.officialPortraitHtml = function (r, o) { try { return officialPortraitHtml(r, o); } catch (e) { return prev.official ? prev.official(r, o) : ""; } };
    root.npcPortraitHtml = function (n, o) { try { return npcPortraitHtml(n, o); } catch (e) { return prev.npc ? prev.npc(n, o) : ""; } };
    root.npcFaceHtml = function (n) { try { return npcFaceHtml(n); } catch (e) { return prev.face ? prev.face(n) : ""; } };
    try { root.pickGender = function (g) { root._genderPick = g; root._porPick = null; if (typeof root.render === "function") root.render(); }; } catch (e) {}
  }

  function injectCss() {
    if (document.getElementById("hxp2-css")) return;
    var st = document.createElement("style");
    st.id = "hxp2-css";
    st.textContent = [
      ".por .por-ph{display:block;width:var(--pw,132px);aspect-ratio:3/4;border-radius:10px;overflow:hidden;background:#E4E8ED;border:1px solid #D9E0E8;box-shadow:0 1px 0 rgba(23,34,48,.04)}",
      ".por .por-ph img{display:block;width:100%;height:100%;object-fit:cover}",
      ".por .por-ph.por-miss{background:repeating-linear-gradient(45deg,#E6E0D2,#E6E0D2 10px,#DDD6C5 10px,#DDD6C5 20px)}",
      ".net-face{background:#E4E8ED}",
      ".net-face img.net-face-img{display:block;width:100%;height:100%;object-fit:cover}",
      ".porpick{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;max-width:420px}",
      ".ppick{position:relative;all:unset;cursor:pointer;border-radius:8px;overflow:hidden;aspect-ratio:3/4;border:2px solid transparent;background:#E4E8ED}",
      ".ppick img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 10%}",
      ".ppick em{position:absolute;right:3px;bottom:3px;font-style:normal;font-size:9.5px;color:#F5F2E8;background:rgba(16,24,34,.55);padding:0 4px;border-radius:8px}",
      ".ppick.on{border-color:#8E2F28;box-shadow:0 0 0 2px rgba(142,47,40,.18)}",
      ".ppick:hover{border-color:#B9AB8C}",
      "@media(max-width:640px){.porpick{grid-template-columns:repeat(5,1fr);gap:5px;max-width:none}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  root.HX = root.HX || {};
  root.HX.portraits = API;
  if (typeof root._porPick === "undefined") root._porPick = null;
  injectCss();
  takeover();
})(typeof window !== "undefined" ? window : this);