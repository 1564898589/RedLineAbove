/* V9 一般 NPC 全人生史：为每个干部保留一份由真实字段推导并随事件追加的简洁生年档案
   （出生—求学—入职—历任—健康转差—审查—退休—去世），不额外消耗世界生成的 RNG，
   不改既有字段；沿存档以紧凑数组保存，并在人物档案与纪念场景中展示。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var CODE = { born: "生", school: "学", work: "工", post: "任", sick: "病", probe: "查", retire: "退", dead: "逝", gone: "去" };

  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function absYear(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function curG() { return root.G; }

  function schoolYears(edu) {
    edu = String(edu || "");
    if (/研究生|硕士|博士/.test(edu)) return 24;
    if (/大学|本科|专科|大专/.test(edu)) return 22;
    if (/中专|高中|职高/.test(edu)) return 19;
    return 18;
  }
  function firstTermYear(G, n) {
    var t = (n.terms && n.terms[0]) || null;
    var sy = (G && G.startYear) || 2000;
    if (t && t.y) return sy + (t.y - 1);
    return (n.life && n.life.b ? n.life.b + schoolYears(n.edu) : sy);
  }

  function pushStage(n, y, code, txt) {
    if (!n.life) return;
    var arr = n.life.s;
    y = Math.round(+y || 0) || 0;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i][0] === y && arr[i][1] === code && (txt === undefined || arr[i][2] === txt)) return;
    }
    arr.push([y, code, txt === undefined ? "" : String(txt).slice(0, 24), 1]);
    if (arr.length > 26) arr.splice(0, arr.length - 26);
  }

  function ensure(n, G) {
    if (!n) return null;
    G = G || curG();
    if (!n.life || n.life.v !== 1) {
      var now = absYear(G);
      var birth = now - (n.age || 45) + 1;
      n.life = { v: 1, b: birth, s: [] };
      pushStage(n, birth, "born", (n.home || n.place || "乡里"));
      pushStage(n, birth + schoolYears(n.edu), "school", (n.edu || "求学"));
      var terms = n.terms || [];
      if (!terms.length) {
        pushStage(n, Math.min(now, birth + schoolYears(n.edu) + 1), "work", (n.title || "干部"));
      } else {
        terms.forEach(function (t, i) {
          if (!t) return;
          var y = Math.min(now, ((G && G.startYear) || 2000) + ((t.y || 1) - 1));
          if (i === 0) pushStage(n, y, "work", (t.title || n.title || "干部"));
          else pushStage(n, y, "post", t.title || "");
        });
      }
    }
    syncState(n, G);
    return n.life;
  }

  function lastCode(n, code) {
    var arr = (n.life && n.life.s) || [];
    for (var i = arr.length - 1; i >= 0; i--) if (arr[i][1] === code) return arr[i];
    return null;
  }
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
    if (n.status === "removed") pushStage(n, now, "gone", "被免职");
    if (n.status === "retire" && n.alive !== false) pushStage(n, now, "retire", "到龄退休");
    if (n.alive === false) pushStage(n, now, "dead", "去世");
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
    if (k === "born") return y + "年，" + (t ? "生于" + t : "出生");
    if (k === "school") return y + "年，" + (t || "求学") + "（学历）";
    if (k === "work") return y + "年，参加工作，任" + t;
    if (k === "post") return y + "年，任" + t;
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
    var age = n && n.age != null ? n.age : null;
    var dy = deadYear(n);
    var dead = n.alive === false || !!dy;
    var status = dead ? "已故" : (n.status === "retire" ? "退休" : (n.status === "active" ? "在职" : "去职"));
    return (n.home || n.place || "未详") + "人，" + (n.life.b || "") + "年生，"
      + (dead ? ("卒于 " + (dy || absYear(G)) + " 年" + (age != null ? "，享年 " + age + " 岁" : "")) : (age != null ? ("今年 " + age + " 岁") : "")) + "，" + status
      + "。曾任" + ((n.terms || []).slice(-2).map(function (t) { return t.title || ""; }).filter(Boolean).join("、") || n.title || "干部")
      + "；履历 " + arr.length + " 条。";
  }

  function dossierHtml(n, G) {
    try {
      ensure(n, G);
      var arr = stages(n, G).slice(-14);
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
      var p = args[0]; if (!p || !p.life) return;
      pushStage(p, absYear(curG()), "probe", "接受组织审查");
    });
    wrapGlobal("livingTickYear", function () { try { syncAll(curG()); } catch (e) {} });
    wrapGlobal("startGame", function () { try { setTimeout(function () { try { syncAll(curG()); } catch (e) {} }, 0); } catch (e) {} });
    wrapGlobal("continueGame", function () { try { syncAll(curG()); } catch (e) {} });
  }

  var API = {
    v: 1, ensure: ensure, syncAll: syncAll, stages: stages, summary: summary,
    dossierHtml: dossierHtml, pushStage: pushStage, install: install, deadYear: deadYear,
    selfTest: function (G) {
      G = G || curG();
      var npcs = (G && G.world && G.world.npcs) || [];
      var bad = [], withLife = 0;
      npcs.slice(0, 300).forEach(function (n) {
        var l = ensure(n, G);
        if (!l || !l.b || !l.s || l.s.length < 2) { bad.push(n.id); return; }
        withLife++;
      });
      return { ok: bad.length === 0, checked: Math.min(300, npcs.length), withLife: withLife, bad: bad.slice(0, 5) };
    }
  };
  HX.npcLife = API;
  try { install(); } catch (e) {}
})(typeof window !== "undefined" ? window : this);
