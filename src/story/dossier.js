/* V9 人物完整档案：在既有 NPC 真实字段（trait/persona/faction/focus/bottom/
   health/probity/risk/terms/goal/mem）之上，补出家庭、性格、派系立场、能力操守与
   「他对你的真实评价」。家庭成员按 NPC id 与局种子确定性生成并落在 G.story.kin，
   不消耗世界 RNG、不改 NPC 既有字段；所有内容均为纯 JSON，随存档往返。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  if (HX.dossier) return;

  var SUR = "王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦方白邹孟熊秦邱江尹薛段雷侯龙史陶黎贺顾毛郝龚邵万钱严武戴莫孔向汤";
  var GIV = "国华建军明伟芳秀英敏静丽强磊军洋勇艳杰娟涛超霞平刚桂兰文辉力鹏华宇浩晨欣怡雨涵子轩嘉怡思远志强海燕春梅玉兰红梅晓东立新";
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
  function genName(r, surname) {
    var g = pick(r, ["男", "女"]);
    var len = r() < 0.6 ? 2 : 1;
    var name = surname + GIV[Math.floor(r() * GIV.length) % GIV.length];
    if (len === 2) name += GIV[Math.floor(r() * GIV.length) % GIV.length];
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
    if (store[id]) return store[id];
    var age = Math.max(20, +n.age || 45);
    var r = rng(id + "|kin|" + ((G && G.seed) || 0));
    var surn = surnameOf(n);
    var base = { v: 1 };
    /* 配偶：适婚年龄以上大概率有；年龄相差不超过几岁 */
    if (age >= 25 && r() < 0.88) {
      var sp = genName(r, r() < 0.55 ? surn : pick(r, SUR.split("")));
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
      base.children = kids;
    } else {
      base.spouse = null; base.children = [];
    }
    /* 父母：年长些的多已送走，年轻的父母尚在老家 */
    if (age >= 58) base.parents = { alive: false, note: "双亲均已过世" };
    else if (age >= 46) base.parents = r() < 0.35 ? { alive: true, note: "双亲尚在老家，年事已高，逢年过节回去看看" } : { alive: false, note: "双亲均已过世" };
    else base.parents = { alive: true, note: r() < 0.5 ? "父母尚在老家，身体硬朗" : "母亲帮着带孩子，父亲还在乡下" };
    try {
      var keys = Object.keys(store);
      if (keys.length > 600) { keys.sort(); for (var k = 0; k < keys.length - 520; k++) delete store[keys[k]]; }
      store[id] = base;
    } catch (e) {}
    return base;
  }

  function traitText(n) {
    var p = n.persona || {};
    var bits = [];
    if (n.trait) bits.push("性情属" + n.trait);
    if (p.amb >= 0.62) bits.push("心里有往上走的劲");
    else if (p.amb <= 0.38) bits.push("不争不抢，守好眼前一摊");
    if (p.guile >= 0.62) bits.push("话不说透，账算得细");
    else if (p.guile <= 0.38) bits.push("直来直去，藏不住事");
    if (p.warm >= 0.62) bits.push("待人热络，肯替人垫一句话");
    else if (p.warm <= 0.38) bits.push("面上客气，心里有杆秤");
    if (p.risk >= 0.62) bits.push("遇事敢拍板，也容易冒进");
    else if (p.risk <= 0.38) bits.push("步子求稳，宁慢不险");
    return bits.join("；") || "性情未见记载";
  }
  function factionText(n) {
    var fn = "", fd = "";
    try { if (typeof factionName === "function") fn = factionName(n); } catch (e) {}
    try { if (typeof factionOf === "function") { var f = factionOf(n); fd = (f && (f.d || f.desc)) || ""; } } catch (e) {}
    if (!fn && n.faction) fn = n.faction;
    var focus = [];
    (n.focus || []).forEach(function (k) { if (FOCUS_CN[k]) focus.push(FOCUS_CN[k]); });
    var out = "属" + (fn || "务实派") + (focus.length ? "，平时最在意" + focus.join("、") : "");
    if (fd) out += "。" + fd;
    var b = null;
    try { if (typeof bottomOf === "function") b = bottomOf(n); } catch (e) {}
    if (b) {
      if (!/[。！？]$/.test(out)) out += "。";
      out += "他的底线：" + b.n + "——" + (b.d || "");
    } else out += "底线未见明说，要看具体事情。";
    return out;
  }
  function abilityText(n) {
    var prob = n.probity != null ? n.probity : null;
    var risk = n.risk != null ? n.risk : null;
    var lv = n.level != null ? ("层级 " + n.level) : "";
    var out = [];
    if (prob != null) out.push(prob >= 0.75 ? "操守上爱惜羽毛，不肯轻易伸手" : (prob >= 0.5 ? "守规矩，但人情往来推不掉" : "手底下不算干净，做事得留个心眼"));
    if (risk != null) out.push(risk >= 65 ? "出事的风险不小，经不起细查" : (risk >= 40 ? "有些把柄，平时还算收敛" : "底子较稳，查不出大毛病"));
    if (lv) out.push(lv);
    return out.join("；") + "。";
  }
  function clipMem(s, n) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    if (s.length <= n) return s;
    return s.slice(0, n).replace(/[\s。，、；：！？]+$/, "");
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
    var mem = (G && G.story && G.story.mem && G.story.mem[nid(n)]) || [];
    var pos = 0, neg = 0, lastPos = "", lastNeg = "";
    mem.forEach(function (x) {
      var k = String(x.k || ""), t = k + " " + String(x.t || "");
      if (/帮助|支持|提携|护|兑现|承诺|帮|信任|推荐|情/.test(t)) { pos++; if (!lastPos) lastPos = x.t || k; }
      if (/否定|压|驳|弃|冷|食言|不给|挡|争|反对|批/.test(t)) { neg++; if (!lastNeg) lastNeg = x.t || k; }
    });
    var s = [];
    if (mem.length) s.push("他一共记得你 " + mem.length + " 件事：" + (lastPos ? "念着「" + clipMem(lastPos, 26) + "」" : "") + (lastPos && lastNeg ? "，也记着「" : (lastNeg ? "记着「" : "")) + (lastNeg ? clipMem(lastNeg, 26) + "」" : "") + "。");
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

  function dossierHtml(n, G) {
    try {
      if (!n) return "";
      G = G || curG();
      var kin = kinOf(n, G);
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
        + '<div><label>家庭</label>' + esc(fam) + '</div>'
        + '<div><label>性格</label>' + esc(traitText(n)) + '</div>'
        + '<div><label>派系</label>' + esc(factionText(n)) + '</div>'
        + '<div><label>能力与操守</label>' + esc(abilityText(n)) + '</div>'
        + '<div><label>目标</label>' + esc(n.goal || "守好手里这份差事") + '</div>'
        + '<div><label>健康</label>' + esc((n.health != null ? (n.health <= 30 ? "身子已不大撑得住" : (n.health <= 55 ? "常年带病，精神尚可" : "康健")) : "未详") + (n.alive === false ? " · 已故" : (n.status === "retire" ? " · 已退休" : (n.status === "removed" ? " · 已去职" : " · 在职")))) + '</div>'
        + '</div>'
        + '<p class="v9-pm-bg"><b>他对你的真实评价：</b>' + esc(as.text) + '</p>'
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
      ["家庭", "性格", "派系", "能力与操守", "目标", "健康", "他对你的真实评价"].forEach(function (lb) { if (h.indexOf(lb) < 0) bad.push(nid(n) + ":" + lb); });
    });
    var stored = false, plain = false;
    try {
      stored = !!(G && G.story && G.story.kin && Object.keys(G.story.kin).length > 0);
      plain = JSON.stringify({ kin: G.story && G.story.kin }).indexOf("function") < 0;
    } catch (e) {}
    return { ok: bad.length === 0 && checked > 0, checked: checked, withSpouse: withSpouse, withChild: withChild, bad: bad.slice(0, 5), stored: stored, plain: plain };
  }

  HX.dossier = { v: 1, kinOf: kinOf, assess: assess, dossierHtml: dossierHtml, traitText: traitText, factionText: factionText, abilityText: abilityText, selfTest: selfTest };
})(typeof window !== "undefined" ? window : this);
