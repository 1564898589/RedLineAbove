/* V9 人物完整档案：在既有 NPC 真实字段（trait/persona/faction/focus/bottom/
   health/probity/risk/terms/goal/mem）之上，补出家庭、性格、派系立场、能力操守与
   「他对你的真实评价」。家庭成员按 NPC id 与局种子确定性生成并落在 G.story.kin，
   不消耗世界 RNG、不改 NPC 既有字段；所有内容均为纯 JSON，随存档往返。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  if (HX.dossier) return;

  var SUR = "王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦方白邹孟熊秦邱江尹薛段雷侯龙史陶黎贺顾毛郝龚邵万钱严武戴莫孔向汤";
  var GIV_M = "国华建军明伟强磊洋勇杰涛超平刚桂文辉力鹏宇浩晨子轩思远志强晓东立新";
  var GIV_F = "芳秀英敏静丽艳娟霞兰梅怡雨涵欣嘉海燕春玉红晓桂珍玲婷雪琴";
  var FOCUS_CN = { economy: "经济", achievement: "政绩", petition: "信访", safety: "安全", livelihood: "民生", popularity: "口碑", environment: "生态", competence: "能力", finance: "财政", audit: "审计", debt: "债务", trust: "上级信任" };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function curG() { return root.G; }
  function nid(n) { return n && (n.id || n.wid) || ""; }
  function hash(s) {
    var h = 2166136261;
    s = String(s || "");
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var h = hash(seed);
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function genName(r, surname, gforce) {
    var gr = pick(r, ["男", "女"]);
    var g = gforce || gr;
    var len = r() < 0.6 ? 2 : 1;
    var P = g === "女" ? GIV_F : GIV_M;
    var name = surname + P[Math.floor(r() * P.length) % P.length];
    if (len === 2) name += P[Math.floor(r() * P.length) % P.length];
    return { name: name, gender: g };
  }
  function surnameOf(n) {
    var nm = String((n && n.name) || "");
    if (!nm) return "王";
    if (SUR.indexOf(nm[0]) >= 0) return nm[0];
    return pick(rng(nid(n) + "|sur"), SUR.split(""));
  }
  function childLife(age, r) {
    if (age < 7) return "学龄前，跟着家里";
    if (age < 13) return "读小学";
    if (age < 16) return "读初中";
    if (age < 19) return pick(r, ["读高中", "读中专"]);
    if (age < 23) return pick(r, ["读大学", "在外地读大专", "刚参加工作"]);
    if (age < 32) return pick(r, ["在县里上班", "在外地打工，逢年过节回来", "已成家另过", "在省城工作"]);
    return pick(r, ["在外地安家", "在本地做小生意", "在县里单位上班", "常年在外跑车"]);
  }

  /* ---------- P2d 家族数据层（0.78.0）----------
     子女从"一句话"长成"一个人"：出生年、门第、天资各记一格，年龄一律由
     出生年派生。家底另起一条骰子（id+"|kinres|"+seed）—— 老的那条 r 一个
     数都不许动，动了长局四十年的种子底账就全换了。 */
  function kinNowY(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function kinChief(n) {
    try {
      var t = String(n.title || ""), T = W_TITLES[n.tier] || {};
      return (T.chiefs || []).indexOf(t) >= 0 || /总议事长|主席|总理|委员长|议长/.test(t);
    } catch (e) { return false; }
  }
  function kinRes(n) {
    var lv = fin(n.level, 0), edu = 0;
    try { var ix = (typeof EDU !== "undefined") ? EDU.indexOf(String(n.edu || "")) : -1; if (ix > 0) edu = Math.min(1, ix / 3); } catch (e) {}
    var v = 0.55 * Math.min(1, lv / 5) + (kinChief(n) ? 0.2 : 0) + 0.15 * edu + 0.10 * ((n.terms || []).length >= 3 ? 1 : 0);
    return Math.round(clamp(v, 0, 1) * 100) / 100;
  }
  function famRow(name) {
    for (var i = 0; i < COHORT_FAM.length; i++) if (COHORT_FAM[i].n === name) return COHORT_FAM[i];
    return COHORT_FAM[COHORT_FAM.length - 1];
  }
  function kinFamName(rk, n, res) {
    var lv = fin(n.level, 0), t = String(n.title || ""), pool;
    if (lv >= 3 || /书记|省长|市长|部长|总理|主席/.test(t)) pool = [COHORT_FAM[0], COHORT_FAM[1], COHORT_FAM[2]];
    else if (lv >= 2) pool = [COHORT_FAM[1], COHORT_FAM[2], COHORT_FAM[4], COHORT_FAM[5]];
    else if (lv <= 0) pool = [COHORT_FAM[3], COHORT_FAM[3], COHORT_FAM[2], COHORT_FAM[4]];
    else pool = [COHORT_FAM[0], COHORT_FAM[2], COHORT_FAM[3], COHORT_FAM[4], COHORT_FAM[5]];
    if (fin(res, 0) >= 0.7) pool = pool.concat([COHORT_FAM[0], COHORT_FAM[1]]);
    return pool[Math.floor(rk() * pool.length) % pool.length].n;
  }
  function kinAgeKids(k, now) {
    if (!k || !k.children || now < fin(k.y, now)) return;
    k.y = now;
    k.children.forEach(function (c) {
      var a = now - fin(c.bornY, now - fin(c.age, 0));
      if (a > fin(c.age, 0) && a <= 110) c.age = a;
    });
  }
  function kinUpgradeOne(k, pid, G) {
    if (!k || k.v === 2) return k;
    var now = kinNowY(G);
    k.v = 2;
    if (k.res == null) k.res = 0.6;
    if (k.y == null) k.y = now;
    var rk = rng(pid + "|kinres|" + ((G && G.seed) || 0));
    (k.children || []).forEach(function (c, ci) {
      if (c.nid == null) c.nid = pid + "|k" + ci;
      if (c.bornY == null) c.bornY = now - Math.max(0, +c.age || 0);
      if (c.fam == null) c.fam = kinFamName(rk, { level: fin(k.level, 2) }, fin(k.res, 0.6));
      if (c.pot == null) c.pot = Math.round(clamp(40 + famRow(c.fam).pot + fin(k.res, 0) * 22 + (rk() * 18 - 9), 5, 96));
    });
    return k;
  }
  function kinUpgradeAll(store, G) {
    Object.keys(store).forEach(function (pid) { try { kinUpgradeOne(store[pid], pid, G); } catch (e) {} });
  }
  /* 家眷也进关系网：亲属边与名册同源，配偶和子女各带一个稳定的成员 id。
     名册里的人不是 world.npcs 里的独立人物，所以边上另存 nm（名字），
     关系网渲染时凭它列"亲属"一行 —— 两处看到的才是同一家人。 */
  function kinBondSync(pid, G, k) {
    if (!pid || !k || k.bonded) return;
    var W = G && G.world;
    if (!W || !Array.isArray(W.bonds) || typeof addBond !== "function") return;
    function link(mid, type, src, nm) {
      /* 家口入网不是「关系变化」：不写 bondLog，免得把真正的人事往来挤出 120 条的窗口 */
      for (var i = 0; i < W.bonds.length; i++) {
        var x = W.bonds[i];
        if ((x.a === pid && x.b === mid) || (x.b === pid && x.a === mid)) { x.nm = nm; return; }
      }
      W.bonds.push({ a: pid, b: mid, type: type, w: 0.9, src: src, since: G.year, ev: 0, pub: 1, evt: 0, nm: nm });
    }
    if (k.spouse) {
      k.spouse.sid = k.spouse.sid || (pid + "|s");
      link(k.spouse.sid, "inlaw", "配偶", k.spouse.name);
    }
    (k.children || []).forEach(function (c) {
      if (!c.nid) return;
      link(c.nid, "kin", "子女", c.name);
    });
    k.bonded = 1;
  }
  function kinPrune(store) {
    var keys = Object.keys(store);
    if (keys.length <= 600) return;
    var byId = {}, npcs = (curG() && curG().world && curG().world.npcs) || [];
    npcs.forEach(function (n) { if (n && n.id) byId[n.id] = n; });
    var w = {};
    keys.forEach(function (pid) {
      var n = byId[pid] || {};
      w[pid] = fin(n.level, 0) * 3 + (n.close ? 2 : 0) + Math.min(4, (n.terms || []).length) + fin(store[pid].res, 0)
        + (store[pid].m3keep ? 80 : 0);
    });
    keys.sort(function (a, b) { return (w[b] || 0) - (w[a] || 0); });
    keys.slice(520).forEach(function (pid) { delete store[pid]; });
  }

  function ensureKinStore(G) {
    G = G || curG(); if (!G) return null;
    if (HX.story && HX.story.ensure) { try { HX.story.ensure(G); } catch (e) {} }
    var s = G.story || (G.story = {});
    if (!s.kin) s.kin = {};
    return s.kin;
  }

  function kinOf(n, G) {
    if (!n) return null;
    G = G || curG();
    var store = ensureKinStore(G); if (!store) return null;
    var id = nid(n); if (!id) return null;
    var had = store[id];
    if (had) {
      if (had.v !== 2) kinUpgradeOne(had, id, G);
      kinAgeKids(had, kinNowY(G));
      try { kinBondSync(id, G, had); } catch (eB) {}
      return had;
    }
    var age = Math.max(20, +n.age || 45);
    var r = rng(id + "|kin|" + ((G && G.seed) || 0));
    var surn = surnameOf(n);
    var rk = rng(id + "|kinres|" + ((G && G.seed) || 0));   /* 家底一条新的骰子，r 流不动 */
    var now = kinNowY(G), res = kinRes(n);
    var base = { v: 2, res: res, y: now };
    /* 配偶：适婚年龄以上大概率有；年龄相差不超过几岁 */
    if (age >= 25 && r() < 0.88) {
      var sp = genName(r, r() < 0.55 ? surn : pick(r, SUR.split("")), "女");
      var spAge = Math.max(21, age + Math.floor(r() * 9) - 5);
      var spState = spAge >= 60 ? "退休在家" : (r() < 0.45 ? "在职" : (r() < 0.5 ? "操持家务" : "打零工"));
      var spHealth = spAge >= 68 && r() < 0.5 ? "身体不大好，常年吃药" : (r() < 0.15 ? "有些慢性病" : "身体尚可");
      base.spouse = { name: sp.name, age: spAge, status: spState, health: spHealth };
      /* 子女：随年龄档分布，不凭空造出大龄未婚无米之炊 */
      var maxAge = age - 23;
      var want = 0;
      if (maxAge >= 0) {
        if (age < 30) want = r() < 0.35 ? 1 : 0;
        else if (age < 40) want = 1 + (r() < 0.35 ? 1 : 0);
        else if (age < 55) want = 1 + (r() < 0.55 ? 1 : 0) + (r() < 0.15 ? 1 : 0);
        else want = r() < 0.8 ? 2 : 1;
        if (want > 3) want = 3;
      }
      var kids = [];
      for (var i = 0; i < want; i++) {
        var cAge = Math.max(0, Math.min(maxAge, Math.floor(r() * (maxAge + 1))));
        var cn = genName(r, n.gender === "女" && i === 0 && r() < 0.2 ? pick(r, SUR.split("")) : surn);
        kids.push({ name: cn.name, gender: cn.gender, age: cAge, life: childLife(cAge, r) });
      }
      kids.sort(function (a, b) { return b.age - a.age; });
      kids.forEach(function (c, ki) {
        c.nid = id + "|k" + ki;
        c.bornY = now - Math.max(0, +c.age || 0);
        c.fam = kinFamName(rk, n, res);
        c.pot = Math.round(clamp(40 + famRow(c.fam).pot + res * 22 + (rk() * 18 - 9), 5, 96));
        c.p = (typeof kinProvKey === "function") ? kinProvKey(n) : "";
      });
      base.children = kids;
    } else {
      base.spouse = null; base.children = [];
    }
    /* 父母：年长些的多已送走，年轻的父母尚在老家 */
    if (age >= 58) base.parents = { alive: false, note: "双亲均已过世" };
    else if (age >= 46) base.parents = r() < 0.35 ? { alive: true, note: "双亲尚在老家，年事已高，逢年过节回去看看" } : { alive: false, note: "双亲均已过世" };
    else base.parents = { alive: true, note: r() < 0.5 ? "父母尚在老家，身体硬朗" : "母亲帮着带孩子，父亲还在乡下" };
    try { kinBondSync(id, G, base); } catch (eB) {}
    try {
      kinUpgradeAll(store, G);   /* 先升级存量，再裁剪 —— 顺序反了会砍掉带新字段的那几条 */
      store[id] = base;
      kinPrune(store);
    } catch (e) {}
    return base;
  }

  function kinDeath(n, G) {
    if (!n) return null;
    G = G || curG();
    var id = nid(n); if (!id) return null;
    var store = ensureKinStore(G); if (!store || !store[id]) return null;
    var k = kinUpgradeOne(store[id], id, G), now = kinNowY(G);
    if (!k.children || !k.children.length) return k;
    k.children.forEach(function (c) {
      if (!c.hist) c.hist = [];
      c.hist.unshift({ y: now, t: "父母过世" });
      if (c.hist.length > 4) c.hist.length = 4;
    });
    try { HX.story.pushChron("death", "旧事", n.name + "去世", n.name + "走了，膝下" + k.children.length + "个子女。", { who: id }); } catch (e) {}
    try {
      var s = HX.story.ensure(G); if (!s.obits) s.obits = [];
      s.obits.push({ y: now, id: id, name: n.name || "", lv: fin(n.level, 0) });
      if (s.obits.length > 60) s.obits.splice(0, s.obits.length - 60);
    } catch (e) {}
    try { hxAnnalsLine("echo", n.name + "去世，生前任" + (n.title || "干部")); } catch (e) {}
    return k;
  }
  function migrate(G) {
    G = G || curG(); var store = ensureKinStore(G); if (!store) return 0;
    var n = 0;
    Object.keys(store).forEach(function (pid) { if (store[pid] && store[pid].v !== 2) { kinUpgradeOne(store[pid], pid, G); n++; } });
    return n;
  }

  /* 0.93.169 自述：详档里的性情、派系、操守三栏不再千人一面同一句，每档各备三套说法，
     按人物 id 定句（同一个人每次打开都一样），判档口径不动 */
  function dHash(s) {
    s = String(s == null ? "" : s); var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) | 0; }
    return (h >>> 0);
  }
  function dPick(arr, seed) { return arr[dHash(seed) % arr.length]; }
  function dIdOf(n) { return String((n && (n.id != null ? n.id : n.name)) || "npc"); }
  function traitText(n) {
    var p = n.persona || {}, id = dIdOf(n);
    var bits = [];
    if (n.trait) bits.push(dPick(["性情属", "性子属", "为人属"], id + "|tr0") + n.trait);
    if (p.amb >= 0.62) bits.push(dPick(["心里有往上走的劲", "憋着一股往上走的劲", "还想着再往上挪一步"], id + "|amb"));
    else if (p.amb <= 0.38) bits.push(dPick(["不争不抢，守好眼前一摊", "不求升迁，把眼前一摊守好", "没什么野心，安稳就好"], id + "|amb"));
    if (p.guile >= 0.62) bits.push(dPick(["话不说透，账算得细", "说话留半句，账算得很清", "城府深，话到嘴边留三分"], id + "|gui"));
    else if (p.guile <= 0.38) bits.push(dPick(["直来直去，藏不住事", "心里想什么脸上就挂着", "说话不绕弯子"], id + "|gui"));
    if (p.warm >= 0.62) bits.push(dPick(["待人热络，肯替人垫一句话", "见人三分笑，肯替人说话", "人缘好，乐意帮人递个话"], id + "|warm"));
    else if (p.warm <= 0.38) bits.push(dPick(["面上客气，心里有杆秤", "客气归客气，心里分得很清", "礼数周到，未必走心"], id + "|warm"));
    if (p.risk >= 0.62) bits.push(dPick(["遇事敢拍板，也容易冒进", "敢下决心，就是有时候冲得太前", "拍板快，风险也担得大"], id + "|risk"));
    else if (p.risk <= 0.38) bits.push(dPick(["步子求稳，宁慢不险", "稳字当头，宁肯慢一步", "凡事求稳，不冒头"], id + "|risk"));
    return bits.join("；") || "性情未见记载";
  }
  function factionText(n) {
    var fn = "", fd = "";
    try { if (typeof factionName === "function") fn = factionName(n); } catch (e) {}
    try { if (typeof factionOf === "function") { var f = factionOf(n); fd = (f && (f.d || f.desc)) || ""; } } catch (e) {}
    if (!fn && n.faction) fn = n.faction;
    var focus = [];
    (n.focus || []).forEach(function (k) { if (FOCUS_CN[k]) focus.push(FOCUS_CN[k]); });
    var id = dIdOf(n);
    var out = focus.length
      ? dPick(["属" + (fn || "务实派") + "，平时最在意" + focus.join("、"), (fn || "务实派") + "这一路的人，最挂心的是" + focus.join("、"), "算" + (fn || "务实派") + "，凡事看" + focus.join("、")], id + "|fa0")
      : "属" + (fn || "务实派");
    if (fd) out += "。" + fd;
    var b = null;
    try { if (typeof bottomOf === "function") b = bottomOf(n); } catch (e) {}
    if (b) {
      if (!/[。！？]$/.test(out)) out += "。";
      out += dPick(["他的底线：", "碰不得的地方：", "他的死线摆在那儿："], id + "|fa1") + b.n + "——" + (b.d || "");
    } else out += dPick(["底线未见明说，要看具体事情。", "底线还没露过，得碰了事才知道。", "什么能碰什么不能碰，还没摸出来。"], id + "|fa2");
    return out;
  }
  function abilityText(n) {
    var prob = n.probity != null ? n.probity : null;
    var risk = n.risk != null ? n.risk : null;
    var lv = n.level != null ? ("层级 " + n.level) : "";
    var id = dIdOf(n);
    var out = [];
    if (prob != null) out.push(prob >= 0.75
      ? dPick(["操守上爱惜羽毛，不肯轻易伸手", "手干净，钱上的事很避讳", "爱惜羽毛，不占公家便宜"], id + "|pr")
      : (prob >= 0.5
        ? dPick(["守规矩，但人情往来推不掉", "大面上守规矩，人情账难推", "规矩是守的，熟人的面子也得给"], id + "|pr")
        : dPick(["手底下不算干净，做事得留个心眼", "手脚不太干净，跟他打交道得多留神", "有些地方经不起细看"], id + "|pr")));
    if (risk != null) out.push(risk >= 65
      ? dPick(["出事的风险不小，经不起细查", "把柄不少，认真查就出事", "风险高，最好别沾"], id + "|rk")
      : (risk >= 40
        ? dPick(["有些把柄，平时还算收敛", "有点把柄，平时还算收着", "风评一般，暂时没出大格"], id + "|rk")
        : dPick(["底子较稳，查不出大毛病", "底子干净，没查出什么", "没什么把柄"], id + "|rk")));
    if (lv) out.push(lv);
    return out.join("；") + "。";
  }
  function clipMem(s, n) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    if (s.length <= n) return s;
    return s.slice(0, n).replace(/[\s。，、；：！？]+$/, "");
  }
  function scopeText(n) {
    try {
      if (typeof npcScopeOf === "function") {
        var s = npcScopeOf(n);
        var what = s.focusName ? ("「" + s.focusName + "」这一摊") : "本级的日常";
        if (s.tier >= 5) return "看得见全国的盘子，说得清" + what;
        return "说得清" + what + "；" + s.tierName + "这一层以上的事，只能听说";
      }
    } catch (e) {}
    return "未详";
  }
  function assess(n, G) {
    G = G || curG();
    var rel = null;
    try { if (typeof getRel === "function") rel = getRel(nid(n)); } catch (e) {}
    if (!rel && G && G.rel) rel = G.rel[nid(n)] || null;
    var like = rel && rel.like != null ? +rel.like : 0;
    var trust = rel && rel.trust != null ? +rel.trust : 30;
    var fear = rel ? (+rel.fear || 0) : 0;
    var favor = rel ? (+rel.favor || 0) : 0;
    /* 两本记忆并成一本：年度大账（story.mem）与日常往来（n.mem）。
       早先只读前者，打过十次照面，评语仍停在"点头之交"。 */
    var mem = [], seenT = {};
    function pushMem(x) {
      if (!x) return;
      var t = String(x.t || x.text || "").trim();
      if (!t || seenT[t]) return;
      seenT[t] = 1;
      mem.push({ k: String(x.k || x.cls || ""), t: t, imp: x.imp, w: x.w, att: x.att });
    }
    ((G && G.story && G.story.mem && G.story.mem[nid(n)]) || []).forEach(pushMem);
    (n.mem || []).forEach(pushMem);
    var known = rel ? (+rel.known || 0) : 0;
    if (!mem.length && known <= 0 && !n.close) {
      return { text: "你和他素不相识，只在干部名册上见过这个名字。", like: like, trust: trust, pos: 0, neg: 0, memLen: 0 };
    }
    var pos = 0, neg = 0, lastPos = "", lastNeg = "";
    mem.forEach(function (x) {
      var k = String(x.k || ""), t = x.t;
      /* MEM v2 的条目自己带着方向（imp）：他当时怎么想，账上写的就是怎么想的，
         不再靠关键词去猜；老条目没有这一格，才退回正则。 */
      var imp = (x.imp === undefined || x.imp === null) ? null : +x.imp;
      if (imp !== null && !isNaN(imp) && imp !== 0) {
        if (imp > 0) { pos++; if (!lastPos) lastPos = t; }
        else { neg++; if (!lastNeg) lastNeg = t; }
        return;
      }
      var tt = k + " " + t;
      if (/帮助|支持|提携|护|兑现|承诺|帮|信任|推荐|情/.test(tt)) { pos++; if (!lastPos) lastPos = t; }
      if (/否定|压|驳|弃|冷|食言|不给|挡|争|反对|批/.test(tt)) { neg++; if (!lastNeg) lastNeg = t; }
    });
    var s = [];
    if (mem.length) {
      var qp = [];
      if (lastPos) qp.push("念着「" + clipMem(lastPos, 26) + "」");
      if (lastNeg) qp.push("记着「" + clipMem(lastNeg, 26) + "」");
      if (qp.length) s.push("他一共记得你 " + mem.length + " 件事：" + qp.join("，也") + "。");
      else s.push("他一共记得你 " + mem.length + " 件事，都是公事上的往来，谈不上恩，也谈不上怨。");
    }
    else s.push("你和他之间尚未共过什么大事，印象还停在场面上的点头之交。");
    var band;
    if (like >= 35 && trust >= 55) band = "打心底认你这个人，背后愿意替你说句公道话。";
    else if (like >= 12) band = "对你印象不错，工作上是肯配合的。";
    else if (like <= -35) band = "心里对你有气，只是当差的脸面上不撕破。";
    else if (like <= -12) band = "对你存着看法，面上过得去，事情上未必尽力。";
    else band = "说不上亲近也说不上疏远，先看你怎么办事。";
    if (trust >= 60) band += "信得过你的承诺。";
    else if (trust <= 20) band += "对你话里的分寸一直留着戒心。";
    if (fear >= 30) band += "畏惧你手里的权，不敢正面顶。";
    if (favor >= 15) band += "手里还记着你给的人情。";
    if (pos > neg + 1) band += "过往几件事上，你站过他。";
    else if (neg > pos + 1) band += "过往几件事上，你驳过他的面子。";
    s.push(band);
    if (n.closeTag) {
      var map = { boss: "身边人里的老领导", disc: "同路起步的老同事", rival: "一直较着劲的对手", peer: "同僚", staff: "替你办事的人" };
      if (map[n.closeTag]) s.push("身份：" + map[n.closeTag] + "。");
    }
    return { text: s.join(""), like: like, trust: trust, pos: pos, neg: neg, memLen: mem.length };
  }

  /* 详档里那几栏（家眷、性情、派系、操守、目标）不是公示材料：
     得真打过交道、组织上也摸得清，才看得见。公开的只有辖区、职务、年龄、学历。 */
  function personOpenOk(n) {
    if (!n) return false;
    if (n.close) return true;
    try { if (typeof intelLevel === "function" && intelLevel(n) >= 2) return true; } catch (e) {}
    try { if (typeof knownOf === "function" && knownOf(n.id) >= 20) return true; } catch (e) {}
    return false;
  }

  function dossierHtml(n, G) {
    try {
      if (!n) return "";
      G = G || curG();
      var open = personOpenOk(n);
      var mask = '<span class="intel-locked">需先打过交道</span>';
      /* 没打过交道的人不生成家眷 —— 既不该出现在档案里，也不必替他编一户口本 */
      var kin = open ? kinOf(n, G) : null;
      var fam = "未详";
      if (kin) {
        var parts = [];
        if (kin.spouse) parts.push("配偶 " + kin.spouse.name + "（" + kin.spouse.age + " 岁，" + kin.spouse.status + "，" + kin.spouse.health + "）");
        else parts.push("身边没有配偶");
        if (kin.children && kin.children.length) {
          parts.push("子女 " + kin.children.length + " 人：" + kin.children.map(function (c) { return c.name + "（" + c.age + " 岁，" + c.life + "）"; }).join("、"));
        } else parts.push("膝下无子女");
        if (kin.parents) parts.push(kin.parents.note || (kin.parents.alive ? "父母尚在" : "双亲已故"));
        fam = parts.join("；");
      }
      var as = assess(n, G);
      var html = '<div class="v9-pm-sec v9-dossier"><h4>人物详档</h4>'
        + '<div class="v9-pm-grid">'
        + '<div><label>家庭</label>' + (open ? esc(fam) : mask) + '</div>'
        + '<div><label>性格</label>' + (open ? esc(traitText(n)) : mask) + '</div>'
        + '<div><label>派系</label>' + (open ? esc(factionText(n)) : mask) + '</div>'
        + '<div><label>能力与操守</label>' + (open ? esc(abilityText(n)) : mask) + '</div>'
        + '<div><label>目标</label>' + (open ? esc(n.goal || "守好手里这份差事") : mask) + '</div>'
        + '<div><label>认知范围</label>' + esc(scopeText(n)) + '</div>'
        + '<div><label>健康</label>' + esc((n.health != null ? (n.health <= 30 ? "身子已不大撑得住" : (n.health <= 55 ? "常年带病，精神尚可" : "康健")) : "未详") + (n.alive === false ? " · 已故" : (n.status === "retire" ? " · 已退休" : (n.status === "removed" ? " · 已去职" : " · 在职")))) + '</div>'
        + '</div>'
        + '<p class="v9-pm-bg"><b>他对你的真实评价：</b>' + (open ? esc(as.text) : '<span class="intel-locked">未打过交道，谈不上什么评价</span>') + '</p>'
        + '</div>';
      return html;
    } catch (e) { return ""; }
  }

  function selfTest(G) {
    G = G || curG();
    var npcs = (G && G.world && G.world.npcs) || [];
    var bad = [], checked = 0, withSpouse = 0, withChild = 0;
    npcs.slice(0, 300).forEach(function (n) {
      if (!n) return;
      checked++;
      var k = kinOf(n, G);
      if (!k || !k.parents) { bad.push(nid(n)); return; }
      if (k.spouse) withSpouse++;
      if (k.children && k.children.length) withChild++;
      var as = assess(n, G);
      if (!as || as.text.length < 10) bad.push(nid(n));
      var h = dossierHtml(n, G);
      ["家庭", "性格", "派系", "能力与操守", "目标", "认知范围", "健康", "他对你的真实评价"].forEach(function (lb) { if (h.indexOf(lb) < 0) bad.push(nid(n) + ":" + lb); });
    });
    var stored = false, plain = false;
    try {
      stored = !!(G && G.story && G.story.kin && Object.keys(G.story.kin).length > 0);
      plain = JSON.stringify({ kin: G.story && G.story.kin }).indexOf("function") < 0;
    } catch (e) {}
    return { ok: bad.length === 0 && checked > 0, checked: checked, withSpouse: withSpouse, withChild: withChild, bad: bad.slice(0, 5), stored: stored, plain: plain };
  }

  HX.dossier = { v: 2, kinOf: kinOf, kinDeath: kinDeath, migrate: migrate, assess: assess, dossierHtml: dossierHtml, traitText: traitText, factionText: factionText, abilityText: abilityText, selfTest: selfTest };
})(typeof window !== "undefined" ? window : this);
