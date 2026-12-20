
/* V9 一般 NPC 全人生史 v2：为每个干部保留一份由真实字段推导、随事件追加的完整生年档案
   （出生—求学—入职—逐级任职—现职—健康转差—审查—退休—去世）。
   与 v1 的区别：开局前几十年的前史按出生年/学历/层级/年龄推出，现职的真实任命年写回 terms[0].y；
   不消耗世界生成的 RNG（只用 id 哈希），不改既有数值字段；存档以紧凑数组保存，旧档读档即补齐。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var CODE = { born: "生", school: "学", work: "工", post: "任", sick: "病", probe: "查", retire: "退", dead: "逝", gone: "去" };
  var LIFE_V = 2, CAP = 40;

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
    state: [["县直机关科员", 22], ["县委书记", 33], ["市长", 40], ["市委书记", 45], ["副省长", 50], ["省长", 53], ["省委书记", 56], ["国务委员", 59], ["中央部委部长", 61], ["中央政治局委员", 63]]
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
    var head = /总书记|主席|总理|委员长|议长|书记|省长|市长|县长|区长|镇长|部长|主任|局长|厅长|院长|校长|经理|老板|董事|总编/.test(t);
    if (age >= 58) return l;
    if (age >= 47) return Math.min(l, 6);
    if (age >= 37) return Math.min(l, head ? 4 : 3);
    return Math.min(l, head ? 2 : 1);
  }

  function pushStage(n, y, code, txt) {
    if (!n.life) return;
    var arr = n.life.s;
    y = Math.round(+y || 0) || 0;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i][0] === y && arr[i][1] === code && (txt === undefined || arr[i][2] === txt)) return;
    }
    arr.push([y, code, txt === undefined ? "" : String(txt).slice(0, 24), 1]);
    arr.sort(function (a, b) { return a[0] - b[0]; });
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
    var birth = now - age;
    var old = (n.life && n.life.s) ? n.life.s : null;
    n.life = { v: LIFE_V, b: birth, s: [], w: 0, y0: 0 };
    pushStage(n, birth, "born", (n.home || n.place || "乡里"));
    var eduEnd = birth + schoolYears(n.edu);
    if (eduEnd > now - 1) eduEnd = now - 1;
    pushStage(n, eduEnd, "school", (n.edu || "求学"));

    var hv = h32(String(n.id || n.name || "npc") + "|life2");
    var work = eduEnd + (hv % 3);
    if (work > now - 17) work = Math.max(eduEnd, now - 17);
    var lad = ladderFor(n);
    var cap = seniorCap(n, age);
    var senior = /总书记|主席|总理|委员长|议长|省长|省委书记|市长|市委书记|部长|主任|局长|厅长/.test(String(n.title || ""));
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
      pushStage(n, ap, "post", t0.title || n.title || "干部");
      for (var ti = 1; ti < terms.length; ti++) {
        var tt = terms[ti]; if (!tt) continue;
        var ty = Math.min(now, sy + ((tt.y || 1) - 1));
        pushStage(n, ty, "post", tt.title || "");
      }
    } else {
      pushStage(n, ap, "post", n.title || "干部");
    }
    n.life.w = work; n.life.y0 = ap;

    if (old && old.length) {
      for (var oi = 0; oi < old.length; oi++) {
        var st = old[oi];
        if (st && (st[1] === "sick" || st[1] === "probe" || st[1] === "retire" || st[1] === "dead" || st[1] === "gone")) pushStage(n, st[0], st[1], st[2]);
      }
    }
  }

  function ensure(n, G) {
    if (!n) return null;
    G = G || curG();
    if (!n.life || n.life.v !== LIFE_V) buildLife(n, G);
    else if (n.age != null && Math.abs(ageOf(n, G) - n.age) > 1) buildLife(n, G);
    syncState(n, G);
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
    return (n.life.s || []).slice().sort(function (a, b) { return a[0] - b[0]; });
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
      return '<div class="v9-pm-sec v9-life"><h4>一生履历</h4>'
        + '<p class="v9-pm-bg">' + esc(summary(n, G)) + '</p>'
        + '<ul class="v9-life-list">' + arr.map(function (st) {
          return '<li><em>' + esc(st[0] + "年") + '</em><span class="v9-life-code k-' + st[1] + '">' + esc(CODE[st[1]] || "历") + '</span>' + esc(stageText(n, st).replace(/^\d+年，/, "")) + '</li>';
        }).join("") + '</ul></div>';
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
