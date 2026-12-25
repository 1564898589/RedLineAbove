/* ============================================================
   HX.portraits —— 人物肖像：三档年龄图库 + 随年龄换像（V9.0，制作中）
   ------------------------------------------------------------
   · 素材：portraits/<root>.jpg（青年）/ <root>_2.jpg（中年）/ <root>_3.jpg（老年），
     300×400 统一画风；同一 root 三张是同一张脸的不同年龄。
   · 档位：青年 ≤37 岁、中年 38–54 岁、老年 ≥55 岁（tierOf）。
   · 同一人物始终同一张脸：G.hxPortraitProfiles[n.id] 缓存 root（写入存档），
     每次出图按当前年龄取该 root 对应档的那张；年龄跨档自动换像、不换脸。
   · 玩家本人：G.porPick 存所选 root（入局第四步），同样随年龄换档。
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

  var LIB = [], BY = {}, CHAIN = {}, ROOTS = [], NAMED_ROOTS = {};
  /* 固定姓名 → 肖像链 root：用户提供的八张照片，按姓名固定出图；
     不参与随机 NPC 分配、也不进玩家选像池（避免同一张脸又落到别的名字上）。 */
  var NAMED = { "曹逸凡": "m15", "陈世斌": "m16", "曹征圣": "m17", "刘芮州": "m18", "张正宇": "m19", "周均谕": "m20",
    "陈嘉豪": "m21", "李昊轩": "m22" };
  /* 三档链：ids = [青年, 中年, 老年] 的设定年龄（null 表示该档缺图） */
  function def(rootId, g, ages, named) {
    var sfx = ["", "_2", "_3"], tiers = ["y", "m", "o"], ch = {};
    CHAIN[rootId] = ch;
    ROOTS.push({ root: rootId, g: g, named: !!named });
    if (named) NAMED_ROOTS[rootId] = true;
    for (var i = 0; i < 3; i++) {
      if (ages[i] == null) continue;
      var id = rootId + sfx[i];
      var e = { id: id, g: g, age: ages[i], tier: tiers[i], root: rootId };
      LIB.push(e); BY[id] = e; ch[tiers[i]] = id;
    }
  }
  /* 单档底图：仅有一张（id 即 root），不可随年龄换档，只用于该档的池子 */
  function solo(rootId, g, age, tier) {
    var e = { id: rootId, g: g, age: age, tier: tier, root: rootId };
    LIB.push(e); BY[rootId] = e; ROOTS.push({ root: rootId, g: g });
    CHAIN[rootId] = {}; CHAIN[rootId][tier] = rootId;
  }
  /* 男：11 条三档链 + 3 张单档老年 */
  def("m01", "男", [28, 44, 64]); def("m02", "男", [32, 46, 66]); def("m03", "男", [29, 44, 64]);
  def("m04", "男", [29, 42, 62]); def("m05", "男", [30, 54, 70]); def("m09", "男", [36, 48, 68]);
  def("m10", "男", [31, 50, 66]); def("m11", "男", [27, 42, 64]); def("m12", "男", [29, 42, 64]);
  def("m13", "男", [33, 48, 65]); def("m14", "男", [29, 46, 64]);
  solo("m06", "男", 58, "o"); solo("m07", "男", 66, "o"); solo("m08", "男", 70, "o");
  /* 女：11 条三档链 + 3 张单档老年 */
  def("f01", "女", [27, 42, 62]); def("f02", "女", [31, 44, 64]); def("f03", "女", [29, 43, 64]);
  def("f04", "女", [29, 43, 64]); def("f05", "女", [30, 52, 68]); def("f09", "女", [35, 46, 66]);
  def("f10", "女", [31, 47, 66]); def("f11", "女", [26, 42, 62]); def("f12", "女", [30, 44, 62]);
  def("f13", "女", [35, 47, 64]); def("f14", "女", [28, 45, 64]);
  solo("f06", "女", 56, "o"); solo("f07", "女", 63, "o"); solo("f08", "女", 68, "o");
  /* 八张按真实姓名固定的三档链（曹逸凡 / 陈世斌 / 曹征圣 / 刘芮州 / 张正宇 / 周均谕 / 陈嘉豪 / 李昊轩） */
  def("m15", "男", [29, 46, 66], true); def("m16", "男", [28, 45, 65], true);
  def("m17", "男", [29, 46, 66], true); def("m18", "男", [28, 45, 65], true);
  def("m19", "男", [29, 46, 66], true); def("m20", "男", [29, 46, 66], true);
  def("m21", "男", [29, 46, 66], true); def("m22", "男", [29, 46, 66], true);
  /* V13 扩充：k01–k08 八条通用三档链（男 5 / 女 3），进随机池与入局选像池，不绑定姓名。
     k05 老年档为老花镜造型，仍属同一张脸。 */
  def("k01", "男", [28, 45, 65]); def("k02", "男", [30, 48, 66]);
  def("k04", "男", [31, 46, 65]); def("k06", "男", [32, 47, 66]); def("k07", "男", [28, 44, 64]);
  def("k03", "女", [27, 44, 63]); def("k05", "女", [30, 47, 66]); def("k08", "女", [29, 45, 65]);

  function tierOf(age) {
    age = (age == null || isNaN(+age) || +age <= 0) ? 34 : +age;
    return age < 38 ? "y" : (age < 55 ? "m" : "o");
  }
  function hstr(s) { var h = 2166136261 >>> 0; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function poolOf(g, t) {
    var out = [];
    for (var i = 0; i < LIB.length; i++) if (LIB[i].g === g && LIB[i].tier === t && !NAMED_ROOTS[LIB[i].root]) out.push(LIB[i]);
    return out.length ? out : LIB.filter(function (x) { return x.g === g && !NAMED_ROOTS[x.root]; });
  }
  /* 档内选图：只在年龄相符的那一档里选，绝不让青年落到中老年脸 */
  function pickId(gender, age, salt) {
    var g = (gender === "女") ? "女" : "男";
    age = (age == null || isNaN(+age)) ? 34 : +age;
    var pool = poolOf(g, tierOf(age));
    var seeds = hstr(salt), best = pool[0], bd = 1e9;
    for (var i = 0; i < pool.length; i++) {
      var d = Math.abs(pool[i].age - age) * 3 + ((seeds + i * 7919) % 10);
      if (d < bd) { bd = d; best = pool[i]; }
    }
    return best.id;
  }
  /* 统计已缓存人物在同性别、同年龄档里各 root 出现过几次 */
  function usedRoots(gender, tier, cache, selfId) {
    var used = {};
    if (!cache) return used;
    for (var k in cache) {
      if (!Object.prototype.hasOwnProperty.call(cache, k) || k === selfId) continue;
      var c = cache[k];
      if (!c || !c.por || !BY[c.por]) continue;
      var e = BY[c.por];
      if (e.g !== gender || e.tier !== tier) continue;
      var rid = c.root || e.root;
      if (NAMED_ROOTS[rid]) continue;
      used[rid] = (used[rid] || 0) + 1;
    }
    return used;
  }
  /* 首次定脸时的职位/性格权重：只影响第一次分配，一旦写入缓存 root 终身锁死不换脸 */
  function roleFit(n, rid) {
    if (!n) return 0;
    var tier = String(n.tier || ""), title = String(n.title || ""), tr = String(n.trait || n.persona || "");
    var high = tier === "prov" || tier === "nation" || tier === "state" || (typeof n.rank === "number" && n.rank >= 6) ||
      /书记|市长|省长|部长|主席|主任|常委/.test(title);
    var fit = 0;
    if (high) {
      if (rid === "k06") fit -= 170;   /* k06 休闲皮夹克造型不派给厅局级以上领导 */
      if (/^(m04|m05|m13|m14|f05|f09|f13)$/.test(rid)) fit += 42;
    }
    if (/敢闯|锋芒|果断|雷厉/.test(tr) && /^(m02|m10|m11|k01|k07)$/.test(rid)) fit += 34;
    if (/谨小慎微|爱惜羽毛|稳健|稳重/.test(tr) && /^(m03|m12|m13|f04|f12)$/.test(rid)) fit += 34;
    return fit;
  }
  /* 优先用没被同档 NPC 占过的脸；池子用尽后按使用次数均摊，并保持确定性 */
  function pickFresh(gender, age, salt, used, npcObj) {
    var pool = poolOf(gender, tierOf(age)), best = pool[0], bs = 1e9;
    for (var i = 0; i < pool.length; i++) {
      var e = pool[i], rid = e.root, u = used[rid] || 0;
      var score = u * 1000 + Math.abs(e.age - age) * 3 + (hstr(salt + "|" + rid) % 17) - roleFit(npcObj, rid);
      if (score < bs) { bs = score; best = e; }
    }
    return best;
  }
  /* 旧存档里按旧哈希算法分配的缓存脸：一次性按“少用优先”重排，避免开局班子撞脸 */
  function reconcile(cache) {
    if (!cache || cache.__v === 2) return;
    var used = {};
    for (var k in cache) {
      if (k === "__v" || !Object.prototype.hasOwnProperty.call(cache, k)) continue;
      var c = cache[k];
      if (!c || !c.root || !c.por || !BY[c.por] || NAMED_ROOTS[c.root]) continue;
      var e = BY[c.por], gk = e.g + "|" + e.tier, map = used[gk] || (used[gk] = {});
      var chosen = pickFresh(e.g, e.age, "fix:" + k + ":" + e.g, map);
      c.root = chosen.root;
      c.por = chosen.id;
      map[chosen.root] = (map[chosen.root] || 0) + 1;
    }
    cache.__v = 2;
  }
  /* 选脸库 LIB 全量 120 张（44 条人物链：m01–m22、f01–f14、k01–k08 含单档老年）均为统一 v6 油画，原图保留在 portraits/ 根目录 */
  var OIL_RE = /^(m(0[1-9]|1[0-9]|2[0-2])|f(0[1-9]|1[0-4])|k0[1-8])(_2|_3)?$/;
  function url(id) { var s = String(id || ""); return OIL_RE.test(s) ? "portraits/oil/" + s + ".jpg?v=4" : "portraits/" + s + ".jpg"; }

  function npcAge(n) {
    var age = (n.age != null) ? n.age : null;
    if (age == null && n.birth && root.absYear) { try { age = root.absYear() - n.birth; } catch (e) {} }
    if (age == null || isNaN(+age)) age = 32;
    return +age;
  }
  function profileOfNpc(n) {
    if (!n) return null;
    var cache = null;
    try {
      if (root.G && !root.G.hxPortraitProfiles) root.G.hxPortraitProfiles = {};
      cache = root.G && root.G.hxPortraitProfiles ? root.G.hxPortraitProfiles : null;
    } catch (e) {}
    if (cache) reconcile(cache);
    /* 固定具名者一律男性：旧档若随机成女性，改回男并把缓存里的女脸作废 */
    var _fixedMale = false;
    try { _fixedMale = n.name === root.VILLAIN_NAME || (root.FIXED_NAMES || []).indexOf(n.name) >= 0; } catch (e) {}
    if (_fixedMale && n.gender !== "男") { n.gender = "男"; n.female = false; }
    if (_fixedMale && cache && n.id) {
      var _oc = cache[n.id];
      if (_oc && ((_oc.por && BY[_oc.por] && BY[_oc.por].g !== "男") || /^f/i.test(String(_oc.root || "")))) {
        try { delete cache[n.id]; } catch (eDel) {}
      }
    }
    var gender = n.gender || (n.female ? "女" : "男");
    if (_fixedMale) gender = "男";
    var age = npcAge(n), tier = tierOf(age);
    /* 固定姓名：先于缓存与随机分配，始终用这个姓名绑定的那张脸及其年龄档 */
    var nroot = (n.name && NAMED[n.name]) ? NAMED[n.name] : null;
    if (nroot && CHAIN[nroot]) {
      var nid = CHAIN[nroot][tier] || CHAIN[nroot].y || CHAIN[nroot].m || CHAIN[nroot].o;
      if (cache && n.id) {
        var old = cache[n.id];
        if (!old || old.por !== nid || old.root !== nroot) cache[n.id] = { por: nid, root: nroot, age0: age };
      }
      return nid;
    }
    var c = (cache && n.id) ? cache[n.id] : null;
    var rootId = null;
    if (c) {
      if (c.root && CHAIN[c.root]) rootId = c.root;
      else if (c.por && BY[c.por]) rootId = BY[c.por].root;   /* 旧存档 {por} → root 迁移 */
    }
    var id = (rootId && CHAIN[rootId][tier]) ? CHAIN[rootId][tier] : null;
    if (!id) {
      /* 首次登场，或旧底图只有单档（无青年/中年版）→ 从当前年龄对应档池里定 root */
      var used = usedRoots(gender, tier, cache, n.id);
      var chosen = pickFresh(gender, age, "npc:" + (n.id || n.name || "") + ":" + (n.title || "") + ":" + gender, used, n);
      id = chosen.id;
      rootId = BY[id].root;
    }
    if (cache && n.id && (!c || c.por !== id || c.root !== rootId)) cache[n.id] = { por: id, root: rootId, age0: age };
    return id;
  }
  function playerPick() {
    var pick = null;
    try {
      if (root.G && root.G.porPick && BY[root.G.porPick]) pick = root.G.porPick;
      else if (root._porPick && BY[root._porPick]) pick = root._porPick;
    } catch (e) {}
    var g = "男", age = 34;
    try { g = (root.G ? root.G.gender : root._genderPick) || "男"; } catch (e) {}
    try { if (root.G && root.G.age != null && !isNaN(+root.G.age)) age = +root.G.age; } catch (e) {}
    if (pick) {
      var ch = CHAIN[BY[pick].root];
      return ch[tierOf(age)] || pick;   /* 单档底图（仅老年）保持原图 */
    }
    var salt = "pc:" + ((root.G && root.G.pcName) || root._pcName || "") + ":" + ((root.G && root.G.seed) || "");
    return pickId(g, age, salt);
  }

  /* 人物命运状态叠加：直接由 n.status / n.alive 实时推导，状态恢复自动还原，不改底图 */
  function stateOf(n) {
    if (!n) return null;
    var st = String(n.status || "");
    if (n.alive === false || st === "dead") return { k: "dead", label: "故", cls: "st-dead" };
    if (/jailed|convicted|prison|arrest/.test(st)) return { k: "jailed", label: "在押", cls: "st-jail" };
    if (/investig|suspended/.test(st)) return { k: "investigate", label: "停职审查", cls: "st-inv" };
    if (/retire/.test(st)) return { k: "retire", label: "退休", cls: "st-ret" };
    if (/removed|demot/.test(st)) return { k: "removed", label: "免职", cls: "st-inv" };
    return null;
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
    var stObj = opt.npc ? stateOf(opt.npc) : null;
    var ph = '<span class="por-ph' + (stObj ? " " + stObj.cls : "") + '"' + (opt.npc && opt.npc.id ? ' data-npc="' + E(opt.npc.id) + '"' : "") + '>' + imgTag(id, "por-img", { alt: grade + "肖像" })
      + (stObj && stObj.k === "dead" ? '<i class="por-ribbon"></i>' : "")
      + (stObj ? '<em class="por-badge">' + E(stObj.label) + '</em>' : "") + '</span>';
    if (opt.raw) return ph;
    var line = opt.line;
    if (line === undefined) {
      try {
        line = '<b>' + E(grade) + '</b>'
          + (typeof root.porTrackShort === "function" ? " · " + E(root.porTrackShort(d.track)) : "")
          + ' · 档案照';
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
    var id = profileOfNpc(n), stObj = stateOf(n);
    return '<div class="net-face' + (stObj ? " " + stObj.cls : "") + '"' + (n && n.id ? ' data-npc="' + E(n.id) + '"' : "") + ' style="position:relative">'
      + imgTag(id, "net-face-img", { top: true, alt: (n && n.name) || "人物" })
      + (stObj ? '<em class="por-badge">' + E(stObj.label) + '</em>' : "") + '</div>';
  }

  /* —— 入局选像：只列与入局年龄同档（青年）的底图 —— */
  function pickerHtml() {
    var g = (root._genderPick === "女") ? "女" : "男";
    var age = 34;
    try { age = (root.originMech && root._originPick) ? (root.originMech(root._originPick) || {}).age : 34; } catch (e) {}
    var t = tierOf(age);
    var cur = (root._porPick && BY[root._porPick]) ? BY[root._porPick].root : null;
    var list = [];
    for (var i = 0; i < ROOTS.length; i++) if (ROOTS[i].g === g && CHAIN[ROOTS[i].root][t] && !ROOTS[i].named) list.push(ROOTS[i].root);
    if (!cur) cur = BY[pickId(g, age, "pc:" + (root._pcName || "") + ":" + (root._originPick || ""))].root;
    return '<div class="porpick">' + list.map(function (rid) {
      var id = CHAIN[rid][t], e = BY[id];
      return '<button class="ppick' + (rid === cur ? " on" : "") + '" aria-pressed="' + (rid === cur ? "true" : "false") + '" aria-label="肖像 ' + rid + ' · 约 ' + e.age + ' 岁" onclick="HX.portraits.pickPor(\'' + rid + '\')" title="' + E(e.g + " · 约 " + e.age + " 岁") + '">'
        + '<img src="' + url(id) + '" alt="" loading="lazy">'
        + '<em>' + e.age + '</em></button>';
    }).join("") + '</div><span class="sr-hint">同一个人从入职到退休始终是同一张脸：随年龄增长自动换成年长档的肖像（青年 → 中年 → 老年）。</span>';
  }
  function pickPor(id) {
    if (!BY[id]) return;
    root._porPick = BY[id].root;
    if (typeof root.render === "function") root.render();
  }

  var API = {
    LIB: LIB, pickId: pickId, url: url, profileOfNpc: profileOfNpc, playerPick: playerPick,
    pickerHtml: pickerHtml, pickPor: pickPor, tierOf: tierOf, rootOf: function (id) { return BY[id] ? BY[id].root : null; },
    CHAIN: CHAIN, ROOTS: ROOTS, NAMED: NAMED,
    portraitHtml: portraitHtml, officialPortraitHtml: officialPortraitHtml,
    npcPortraitHtml: npcPortraitHtml, npcFaceHtml: npcFaceHtml, stateOf: stateOf, OIL_RE: OIL_RE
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
      ".por .por-ph{position:relative;display:block;width:var(--pw,132px);aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:#E4E8ED;border:1px solid #D5CBB8;box-shadow:0 1px 0 rgba(23,34,48,.04)}",
      ".st-dead img{filter:grayscale(1) brightness(.88) contrast(1.06)}",
      ".st-inv img{filter:grayscale(.5) brightness(.96)}",
      ".st-jail img{filter:grayscale(.85) brightness(.88)}",
      ".por-ribbon{position:absolute;left:0;top:0;width:0;height:0;border-style:solid;border-width:30px 30px 0 0;border-color:#1D2127 transparent transparent transparent;opacity:.88;pointer-events:none}",
      ".por-badge{position:absolute;left:50%;bottom:5px;transform:translateX(-50%);font-style:normal;font-size:10px;line-height:1.35;padding:1px 6px;border-radius:4px;white-space:nowrap;background:rgba(92,82,62,.88);color:#F7F1E3;letter-spacing:.04em;pointer-events:none}",
      ".st-inv .por-badge{background:rgba(43,76,126,.92)}.st-jail .por-badge{background:rgba(42,45,52,.92)}.st-dead .por-badge{background:rgba(28,30,34,.92)}",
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
