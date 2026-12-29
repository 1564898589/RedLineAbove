/* V9 回忆录与文学结局：九章全部由真实生涯记录、G.policy、G.story 生成，不编造未发生的事；并注入人物档案与结局评价样式。 */
(function (root) {
  "use strict";
  var HX = root.HX; if (!HX || !HX.story) return;
  var S = HX.story, esc = S.esc, ensure = S.ensure;

  var CN_NUM = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
  var CHAPTERS = [
    { n: 1, t: "初入仕途", sub: "报到头一天，办公室里人还没认全，文件先堆了一桌。" },
    { n: 2, t: "基层历练", sub: "下乡跑村，鞋底沾的泥干了又湿。" },
    { n: 3, t: "第一次重大改革", sub: "方案改了七八稿，会上还是有人不点头。" },
    { n: 4, t: "政治风波", sub: "那几年会多，散了会还肯一起吃饭的人少了。" },
    { n: 5, t: "主政一方", sub: "一个县的家底、人事和烂账，都摆到了你桌上。" },
    { n: 6, t: "时代转折", sub: "风向变了，好些事得重新学、重新办。" },
    { n: 7, t: "权力与责任", sub: "签字的分量越来越重，能商量的人越来越少。" },
    { n: 8, t: "离任与交接", sub: "清单列了三页，没办完的事还是写不下。" },
    { n: 9, t: "晚年回望", sub: "退下来以后，旧人旧事一件件找上门来。" }
  ];

  function yrOf(e) { return e && (e.absY || e.y) ? String(e.absY || e.y) : ""; }
  function effChapter(e) {
    if (e.ch && e.ch >= 1 && e.ch <= 9) return e.ch;
    var tags = (e.tags || []).join(","), cat = e.cat || "", k = e.kind || "";
    if (/履新|起点|初心/.test(tags) || cat === "履新") return 1;
    if (/群众|民生|基层|走访|信访|低保|欠薪|教育|养老|修路|饮水|值守|院坝|调研|乡野/.test(tags)) return 2;
    if (/改革|政策|制度|城建|交通|招商|项目|经济|财政|政务/.test(tags)) return 3;
    if (/斗争|派系|对手|匿名信|常委会|盟友|妥协|检讨|忏悔|旧案|联签/.test(tags) || cat === "忏悔" || cat === "派系") return 4;
    if (/干部|组织|考察|推荐|调任|提拔|培养|履新/.test(tags) || cat === "仕途") return 5;
    if (/历史|地方|重游|档案|跨届|地方志/.test(tags) || cat === "地方") return 6;
    if (/深夜|尽责|担当|决策|权/.test(tags) || k === "抉择") return 7;
    if (/退休|交接|送别|离任/.test(tags)) return 8;
    if (/丧亲|晚年|故人|重逢|承诺|遗愿|遗体/.test(tags) || cat === "生死" || cat === "家事" || cat === "故人" || k === "生死") return 9;
    if (cat === "日常" || cat === "公文" || cat === "会议") return 7;
    if (cat === "经济" || cat === "财政" || cat === "地方" || cat === "城市" || cat === "治理" || cat === "城建") return 5;
    if (cat === "政策" || cat === "历史") return 6;
    return 0;
  }
  function stageByProgress(e) {
    if (e.ch) return e.ch;
    var g = G, sy = g.startYear || 2000, cur = S.absY();
    var span = Math.max(1, cur - sy);
    var p = Math.max(0, Math.min(1, ((e.absY || cur) - sy) / span));
    return Math.min(7, 2 + Math.floor(p * 5));
  }
  function memoirData() {
    var s = ensure(), g = G;
    var chron = (s.chron || []).slice();
    var hist = (g.history || []).slice();
    /* 把真实的履历节点也作为纪事进入相应章节，只用已有字段，不补写不存在的事 */
    var histEntries = hist.map(function (h, i) {
      /* 0.93.158 履历不念干部任免表：升降方向按真实 rank 对比，句式多套轮换 */
      var prev = i > 0 ? hist[i - 1] : null;
      var dir = (prev && typeof h.rank === "number" && typeof prev.rank === "number")
        ? (h.rank > prev.rank ? "up" : (h.rank < prev.rank ? "move" : "same")) : (i === 0 ? "first" : "same");
      var ti = h.title || "职务", pl = h.place || "", full = ti + (pl ? "（" + pl + "）" : "");
      var ageTxt = "时年" + (h.age != null ? h.age + "岁" : "不详");
      var arr;
      if (dir === "up") arr = [
        "升任" + full + "，" + ageTxt + "。头一件是去新办公室认门，第二件是把前任留下的材料搬出来。",
        "这年调到" + full + "，" + ageTxt + "。报到那天开了个短会，各科室的人见了一遍。",
        "组织上定了由自己任" + full + "，" + ageTxt + "，签字的事从这周起过手。",
        "进了" + full + "，" + ageTxt + "，手头的摊子大了一圈。"
      ];
      else if (dir === "move") arr = [
        "改任" + full + "，" + ageTxt + "，换了地方，还是那些事。",
        "转任" + full + "，" + ageTxt + "，到新的岗位报到。",
        "工作调动，任" + full + "，" + ageTxt + "，认识的熟人少了，生面孔多了。"
      ];
      else arr = [
        (i === 0 ? "初入仕途，任" : "任") + full + "，" + ageTxt + "，在岗上干着。",
        "到" + full + "报到，" + ageTxt + "，这一摊事接过来了。",
        "在" + (pl || ti) + "任职（" + ti + "），" + ageTxt + "，日子照常上班下班。"
      ];
      var memTxt = arr[memHash("hist|" + i + "|" + (h.year || 1) + "|" + ti + "|" + h.rank) % arr.length];
      return { y: h.year, absY: (g.startYear || 2000) + (h.year || 1) - 1, kind: "履历", cat: "仕途",
        title: h.title || h.place || "任职", text: memTxt,
        ch: i === 0 ? 1 : (i >= hist.length - 1 ? 8 : 0), tags: ["履历"], _hist: true };
    });
    var all = chron.concat(histEntries).sort(function (a, b) { return (a.absY || 0) - (b.absY || 0); });
    var byCh = {};
    all.forEach(function (e) {
      var c = effChapter(e) || stageByProgress(e);
      (byCh[c] = byCh[c] || []).push(e);
    });
    return { s: s, all: all, byCh: byCh };
  }
  function entryHtml(e) {
    return '<li class="v9-mem-li"><div class="v9-mem-head"><span class="v9-mem-y">' + esc((e.absY || e.y || "") + (e.m ? "年" + e.m + "月" : "")) + '</span>'
      + '<b>' + esc(e.title || e.cat || "") + '</b></div>'
      + (e.text ? '<p>' + esc(e.text) + '</p>' : '') + '</li>';
  }
  function peopleHtml() {
    var s = ensure(), g = G;
    var ids = Object.keys(s.mem || {});
    if (!ids.length) return '<p class="v9-mem-empty">还没有记下谁的事。</p>';
    var list = ids.map(function (id) {
      var n = (typeof findNpc === "function") ? findNpc(id) : null;
      var mem = s.mem[id] || [];
      return { id: id, n: n, mem: mem, score: mem.reduce(function (a, x) { return a + (x.w || 1); }, 0) + mem.length };
    }).sort(function (a, b) { return b.score - a.score; }).slice(0, 12);
    return '<div class="v9-people">' + list.map(function (x) {
      var n = x.n, nm = n ? n.name : (x.mem[0] && x.mem[0].t ? "故人" : x.id);
      var st = n ? (n.alive === false ? "已故" : (n.status === "retire" ? "已退休" : (n.status === "removed" ? "已去职" : "在职"))) : "";
      var top = x.mem.slice(0, 3).map(function (m) { return '<li><em>' + esc(m.y + "年") + '</em>' + esc(m.k) + '：' + esc(m.t) + '</li>'; }).join("");
      return '<div class="v9-person-card"><div class="v9-pc-head"><b>' + esc(nm) + '</b><span>' + esc(n ? (n.title || "") + " · " + st : "") + '</span></div><ul>' + top + '</ul></div>';
    }).join("") + '</div>';
  }
  function ledgerHtml() {
    var s = ensure(), g = G;
    var out = [];
    var conf = s.conf || [], prom = s.promises || [], reg = s.regrets || [];
    if (conf.length) {
      var CL = { reopen: "重新审查旧案", compensate: "寻访当事人家属、先行补救", reform: "推动制度整改", internal: "只在内部处理", drop: "决定不再追究", own: "主动报告并担责", fix: "检测鉴定并组织整改", fund: "追补资金、查清责任", admit: "当面认错", explain: "向群众说明", other: "另作处理" };
      out.push('<h4>忏悔与担责</h4><ul class="v9-lg-ul">' + conf.slice(-10).map(function (c) {
        var txt = (c.text && !/^[a-z_]+$/.test(c.text)) ? c.text : (CL[c.choice] || c.scene || "旧事一桩");
        return '<li><em>' + esc(c.y + "年") + '</em>' + esc(txt) + (c.resolved ? '<span class="v9-tag ok">已着手</span>' : '<span class="v9-tag">未了</span>') + '</li>';
      }).join("") + '</ul>');
    }
    if (prom.length) {
      out.push('<h4>许过的话</h4><ul class="v9-lg-ul">' + prom.slice(-10).map(function (p) {
        return '<li><em>' + esc(p.y + "年") + '</em>' + esc(p.text) + (p.done ? '<span class="v9-tag ok">已践</span>' : '<span class="v9-tag warn">未践</span>') + '</li>';
      }).join("") + '</ul>');
    }
    if (reg.length) {
      out.push('<h4>没说出口的遗憾</h4><ul class="v9-lg-ul">' + reg.slice(-10).map(function (r) {
        return '<li><em>' + esc(r.y + "年") + '</em>' + esc(r.text) + (r.resolved ? '<span class="v9-tag ok">已释怀</span>' : '') + '</li>';
      }).join("") + '</ul>');
    }
    var led = (s.ledger || []).filter(function (x) { return x.type !== "confession"; }).slice(-12);
    if (led.length) {
      out.push('<h4>留下字据的决定</h4><ul class="v9-lg-ul">' + led.map(function (x) {
        return '<li><em>' + esc(x.y + "年") + '</em><b>' + esc(x.title) + '</b> ' + esc(x.text) + '</li>';
      }).join("") + '</ul>');
    }
    return out.length ? out.join("") : '<p class="v9-mem-empty">还没有写下需要交代的事。</p>';
  }
  function policyHtml() {
    var s = ensure(), pol = G.policy, out = [];
    if (pol && Array.isArray(pol.terms) && pol.terms.length) {
      pol.terms.forEach(function (t, i) {
        var ev = s.policyEval && s.policyEval[i];
        var sum = t.summary;
        if (!ev && !sum) return;
        out.push('<div class="v9-pol-item"><b>第' + (i + 1) + '届</b>'
          + (ev && ev.lines && ev.lines.length ? '<p>' + esc(ev.lines.join("；")) + '</p>' : '')
          + (ev && ev.verdict ? '<p class="v9-pol-verdict">' + esc(ev.verdict) + '</p>' : '')
          + (sum && sum.shortfalls && sum.shortfalls.length ? '<p class="v9-pol-gap">留下的欠账：' + esc(sum.shortfalls.slice(0, 3).join("；")) + '</p>' : '')
          + '</div>');
      });
    }
    var depth = (HX.polDepth && HX.polDepth.itemsHtml) ? HX.polDepth.itemsHtml(G, true) : "";
    if (depth) out.push('<div class="v9-depth-head">逐项政策深度评估（背景·分歧·执行差异·真实数据·群体反应·短期与长期后果·后世评价）</div>' + depth);
    return out.length ? out.join("") : '<p class="v9-mem-empty">这一届的事，还压在案头，没来得及被人翻看。</p>';
  }
  function localHtml() {
    var s = ensure(), out = [];
    var lh = s.local || {};
    Object.keys(lh).forEach(function (k) {
      var x = lh[k];
      if (x.place) out.push('<p class="v9-local-place"><b>' + esc(x.place) + '</b>：' + esc(x.mem && x.mem.length ? x.mem.slice(-3).map(function (m) { return m.y + "年，" + m.t; }).join("；") : "这里的日子照旧过着。") + '</p>');
      if (x.hist && x.hist.length >= 2) {
        var a = x.hist[0], b = x.hist[x.hist.length - 1], plc = x.place || k;
        var locArr = [
          "从 " + a.y + " 年到 " + b.y + " 年，" + plc + "的经济总量从 " + fmt(a.gdp) + " 变到 " + fmt(b.gdp) + "，民生从 " + fmt(a.livelihood) + " 变到 " + fmt(b.livelihood) + "，债务从 " + fmt(a.debt) + " 变到 " + fmt(b.debt) + "。",
          "拿 " + a.y + " 年和 " + b.y + " 年的 " + plc + " 比：" + a.y + " 年经济 " + fmt(a.gdp) + "、民生 " + fmt(a.livelihood) + "、债务 " + fmt(a.debt) + "；到 " + b.y + " 年分别是 " + fmt(b.gdp) + "、" + fmt(b.livelihood) + "、" + fmt(b.debt) + "。",
          "在 " + plc + " 那些年，" + a.y + " 年经济 " + fmt(a.gdp) + "、民生 " + fmt(a.livelihood) + "、债务 " + fmt(a.debt) + "；到 " + b.y + " 年，账上是经济 " + fmt(b.gdp) + "、民生 " + fmt(b.livelihood) + "、债务 " + fmt(b.debt) + "。",
          "用三个数看" + plc + "：" + a.y + "年经济 " + fmt(a.gdp) + "、民生 " + fmt(a.livelihood) + "、债务 " + fmt(a.debt) + "，到" + b.y + "年是经济 " + fmt(b.gdp) + "、民生 " + fmt(b.livelihood) + "、债务 " + fmt(b.debt) + "。"
        ];
        out.push('<p class="v9-local-snap">' + esc(locArr[memHash("loc|" + String(k) + "|" + String(plc)) % locArr.length]) + '</p>');
      }
    });
    return out.length ? out.join("") : '<p class="v9-mem-empty">还没到回望故地的时候。</p>';
  }
  function fmt(v) { return (v === null || v === undefined || v === "") ? "—" : String(Math.round(+v)); }
  function memHash(s) { s = String(s == null ? "" : s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function familyHtml() {
    var fam = G.fam;
    if (!fam) return '<p class="v9-mem-empty">家事未入档。</p>';
    var out = [];
    if (fam.spouse) out.push('<p><b>伴侣</b> ' + esc(fam.spouse.name || "") + (fam.spouse.job ? " · " + esc(fam.spouse.job) : "") + (fam.spouse.alive === false ? "（已故" + (fam.spouse.deadYear ? "·" + esc(fam.spouse.deadYear) + "年" : "") + "）" : (fam.spouse.sick ? "（抱病）" : "")) + '</p>');
    (fam.kids || []).forEach(function (k) { out.push('<p><b>子女</b> ' + esc(k.name || "") + ' · ' + (k.birth ? "生于" + esc((G.startYear || 2000) + (k.birth || 1) - 1) + "年" : "") + '</p>'); });
    if (window.HX && HX.succession) out.push(HX.succession.familyEntryHtml());
    (fam.parents || []).forEach(function (p) { out.push('<p><b>' + esc(p.rel || "亲人") + '</b> ' + esc(p.name || "") + (p.alive === false ? ' <span class="v9-tag">已故' + (p.deadYear ? "·" + esc(p.deadYear) : "") + '</span>' : '') + '</p>'); });
    out.push('<p class="v9-local-snap">' + esc("回头看，家里老小的冷暖最挂心，家里这头记着 " + fmt(G.stats && G.stats.family) + (fam.bond != null ? " 分，两口子这些年的情分记了 " + Math.round(fam.bond) + " 分。" : " 分。")) + '</p>');
    return out.join("");
  }

  /* 序（0.92.8）：档案头一页 —— 出生、小时候、读书那些年，只念现成的早年履历，不另编；
     行头按九章的纪事体写公历年（0.92.11），出生行写「出生在 + 地名」；
     末了接上考入/毕业/报到几笔（0.92.12），序一直落到入仕那天 */
  function preludeHtml() {
    var rows = [];
    try { if (typeof pcYearRows === "function") rows = pcYearRows() || []; } catch (e) { rows = []; }
    if (!rows.length) return "";
    try {
      if (typeof bgTimeline === "function" && typeof originMech === "function") {
        rows = (bgTimeline(G.bg, originMech(G.origin)) || []).concat(rows).sort(function (x, y) { return (x.y || 0) - (y.y || 0); });
      }
    } catch (e) {}
    var b0 = null;
    try { b0 = absYear() - fin(G.age, 30); } catch (e) { b0 = null; }
    var lis = rows.map(function (r) {
      var lab = (b0 != null && isFinite(b0)) ? (b0 + (r.y || 0)) + "年" : (r.y > 0 ? r.y + " 岁" : "出生");
      return '<li class="v9-mem-li"><div class="v9-mem-head"><span class="v9-mem-y">' + esc(lab) + '</span></div><p>' + esc(r.y === 0 ? "出生在" + r.t : r.t) + '</p></li>';
    }).join("");
    return '<section class="v9-pre"><div class="v9-ch-head"><span class="v9-ch-num">序</span><h3>入仕之前</h3><p>档案头一页写着的那些年 —— 出生、小时候、读书，一直记到报到那天。</p></div>'
      + '<ul class="v9-mem-list">' + lis + '</ul></section>';
  }
  function screenHtml() {
    var s = ensure(), g = G;
    var d = memoirData();
    var title = (g.pcName || "我") + " · 人生纪事";
    var top = (typeof screenTop === "function") ? screenTop("人生纪事", "九章 · 从上班头一天到退下来，只写档案里有的", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : '<div class="screen-h"><h2>人生纪事</h2></div>';
    var chHtml = CHAPTERS.map(function (c) {
      var arr = d.byCh[c.n] || [];
      return '<section class="v9-chapter"><div class="v9-ch-head"><span class="v9-ch-num">第' + CN_NUM[c.n - 1] + '章</span><h3>' + esc(c.t) + '</h3><p>' + esc(c.sub) + '</p></div>'
        + '<div class="v9-ch-photo">' + ((typeof HX !== "undefined" && HX.assets && HX.assets.memoirImg) ? HX.assets.memoirImg(c.n) : "") + '</div>'
        + (arr.length ? '<ul class="v9-mem-list">' + arr.map(entryHtml).join("") + '</ul>'
          : '<p class="v9-mem-empty">这一章还没有记事。</p>')
        + '</section>';
    }).join("");
    var statsLine = [];
    if (g.stats) {
      [["popularity", "口碑"], ["competence", "能力"], ["integrity", "操守"], ["achievement", "政绩"], ["family", "家庭"], ["health", "身体"]].forEach(function (x) {
        if (g.stats[x[0]] != null) statsLine.push(x[1] + " " + Math.round(g.stats[x[0]]));
      });
    }
    return '<div class="screen v9-mem-screen"><div class="screen-in">' + top
      + '<div class="screen-body">'
      + '<div class="v9-mem-cover"><div class="v9-mem-seal">纪事</div><h1>' + esc(title) + '</h1>'
      + '<p class="v9-mem-sub">' + esc((g.startYear || 2000) + "年参加工作 · 至今" + S.absY() + "年 · 时年" + (g.age || "") + "岁") + '</p>'
      + '<p class="v9-mem-stats">' + esc(statsLine.join(" · ")) + '</p>'
      + '<p class="v9-mem-count">纪事 ' + d.all.length + ' 条 · 故人 ' + Object.keys(s.mem || {}).length + ' 位 · 决定 ' + (s.ledger || []).length + ' 项 · 忏悔 ' + (s.conf || []).length + ' 件</p>'
      + '<div class="btn-row"><button class="btn ghost" onclick="window.print()">打印这一册</button></div></div>'
      + '<div class="v9-mem-block"><h3>人物志 · 谁被记住了</h3>' + peopleHtml() + '</div>'
      + '<div class="v9-mem-block"><h3>交代 · 承诺 · 遗憾</h3>' + ledgerHtml() + '</div>'
      + '<div class="v9-mem-two"><div class="v9-mem-block"><h3>时代政策与后任评说</h3>' + policyHtml() + '</div>'
      + '<div class="v9-mem-block"><h3>家人 · 家事</h3>' + familyHtml() + '<h3 style="margin-top:14px">地方记忆</h3>' + localHtml() + '</div></div>'
      + '<div class="v9-chapters">' + preludeHtml() + chHtml + '</div>'
      + '</div></div></div>';
  }

  /* ---------- 文学结局 ---------- */
  function archetype() {
    var g = G, st = g.stats || {}, s = ensure();
    var conf = s.conf || [], reg = s.regrets || [], prom = s.promises || [], led = s.ledger || [];
    var refused = conf.filter(function (c) { return /internal|drop|closed/.test(c.choice || "") || c.resolved === false; }).length;
    var opened = conf.filter(function (c) { return /reopen|compensate|reform|own|fix|fund/.test(c.choice || ""); }).length;
    var kept = prom.filter(function (p) { return p.done; }).length, broken = prom.filter(function (p) { return !p.done; }).length;
    var resolvedReg = reg.filter(function (r) { return r.resolved; }).length;
    var peopleAct = led.filter(function (x) { return /民生|群众|低保|欠薪|教育|养老|修路|饮水|整改/.test((x.tags || []).join(",") + x.text); }).length;
    var reformAct = led.filter(function (x) { return /改革|制度|政策|政务|招商/.test((x.tags || []).join(",") + x.text); }).length;
    var comp = led.filter(function (x) { return /妥协|人情|圆滑/.test((x.tags || []).join(",") + x.text); }).length;
    var fam = (st.family || 0) + (g.fam && g.fam.bond ? (g.fam.bond - 50) / 5 : 0);
    var sc = {
      "为民实干者": (st.popularity || 0) + (st.trust || 0) * 0.7 + peopleAct * 4 + kept * 2,
      "改革推动者": (st.competence || 0) * 0.8 + (st.achievement || 0) * 0.8 + reformAct * 5 + opened * 2,
      "稳健治理者": (st.integrity || 0) * 0.9 + (st.competence || 0) * 0.5 - broken * 2 - refused * 2,
      "孤独掌权者": (st.achievement || 0) * 0.9 + (100 - (st.popularity || 50)) * 0.5 + (100 - (st.family || 50)) * 0.4,
      "理想主义者": (st.integrity || 0) * 1.1 + opened * 5 + resolvedReg * 3,
      "妥协政治家": comp * 5 + (100 - (st.integrity || 60)) * 0.4 + broken * 2,
      "失去初心者": (100 - (st.integrity || 60)) * 0.9 + (st.achievement || 0) * 0.4 + refused * 6,
      "功成身退者": ((g.age || 40) >= 60 ? 30 : 0) + fam * 0.8 + kept * 3 + (st.integrity || 0) * 0.4,
      "平凡而伟大者": fam * 0.9 + (st.integrity || 0) * 0.6 + Math.min(20, (s.chron || []).length * 0.4)
    };
    /* 若玩家提前因事去职、尚未走到常用方向，避免把“平凡”硬套给有明显污点的人 */
    if ((st.integrity || 0) < 35 && (st.achievement || 0) > 55) sc["失去初心者"] += 25;
    if ((g.age || 40) >= 60 && (st.family || 0) >= 55) sc["功成身退者"] += 12;
    var best = "平凡而伟大者", bv = -1;
    Object.keys(sc).forEach(function (k) { if (sc[k] > bv) { bv = sc[k]; best = k; } });
    return { title: best, scores: sc, conf: conf, reg: reg, prom: prom, led: led, kept: kept, broken: broken, opened: opened, refused: refused, resolvedReg: resolvedReg };
  }
  function endingBlock() {
    var g = G, st = g.stats || {}, s = ensure(), a = archetype();
    var paras = [];
    var place = "";
    try { var j = (typeof myJurisdiction === "function") ? myJurisdiction() : null; place = j ? (j.n || j.name || "") : ""; } catch (e) {}
    paras.push((g.pcName || "你") + "从" + (g.startYear || 2000) + "年参加工作，在" + (place || "这片地方") + "待了" + Math.max(1, S.absY() - (g.startYear || 2000)) + "年。"
      + "如今回头想，会上说过的话大多不记得了。老同事私下提起，倒常说起" + (a.title === "失去初心者" ? "那些没守住原则的事。" : (a.title === "孤独掌权者" ? "他办公室那盏总亮到半夜的灯。" : (a.title === "理想主义者" ? "那几回吃了亏也不肯松口的劲。" : (a.title === "妥协政治家" ? "他在原则和人情之间来回为难的样子。" : "几件落到具体人家门口的变化。")))));
    var ev = (s.ledger || []).slice(-6).map(function (x) { return x.title; }).filter(Boolean);
    if (ev.length) paras.push("档案里留下字据的决定有：" + ev.join("、") + "。其中有些后来证明做对了，也有些至今还有人议论。");
    else if ((s.chron || []).length) paras.push("生涯里记下的头一件事是" + s.chron[0].title + "，最后一件事是" + s.chron[s.chron.length - 1].title + "。中间那些年，多半平常。");
    if (s.ledger && s.ledger.length >= 3) {
      paras.push("档案里翻得出" + (s.chron || []).length + "条纪事、" + (s.conf || []).length + "件要交代的旧事。"
        + (a.opened ? "其中" + a.opened + "件你后来重新管了，该纠正的纠正，该补的补，该改规矩的改规矩。" : (a.refused ? "其中有些，你后来没再提。" : ""))
        + (s.promises && s.promises.length ? "许过" + s.promises.length + "句话，做到了" + a.kept + "句，没做到" + a.broken + "句。" : ""));
    }
    var names = Object.keys(s.mem || {}).slice(0, 6).map(function (id) { var n = (typeof findNpc === "function") ? findNpc(id) : null; return n ? n.name : null; }).filter(Boolean);
    if (names.length) paras.push("记在档案里的名字有：" + names.join("、") + "。有的人还在，有的人退了，也有人先走了。他们记得的版本，跟你的自述未必一样。");
    if (s.regrets && s.regrets.length) paras.push("没过去的事：" + a.reg.slice(-2).map(function (r) { return "“" + r.text + "”"; }).join("；") + "。有的还来得及补，有的只能留在纸上。");
    if (g.fam) {
      var sp = g.fam.spouse ? g.fam.spouse.name : "";
      paras.push("家里" + (sp ? "有" + sp : "的人") + "，有" + ((g.fam.kids || []).length) + "个孩子。" + ((st.family || 0) >= 60 ? "这些年家里那头一直给他留着灯。" : ((st.family || 0) <= 35 ? "只是那些年家里常等不到人。" : "家里的事谈不上圆满，还过得去。")));
    }
    var pol = [];
    if (g.policy && Array.isArray(g.policy.terms)) {
      g.policy.terms.forEach(function (t, i) { var e = s.policyEval && s.policyEval[i]; if (e && e.verdict) pol.push("第" + (i + 1) + "届：" + e.verdict); });
    }
    if (pol.length) paras.push("后来的政策评价：" + pol.slice(0, 3).join(" "));
    return '<section class="v9-end-narrative"><div class="v9-end-seal">盖棺</div><h2>历史评价 · ' + esc(a.title) + '</h2>'
      + '<blockquote>' + esc(a.title) + '——据' + esc((s.chron || []).length) + '条生涯纪事、' + esc((s.ledger || []).length) + '项决定、' + esc((s.conf || []).length) + '件忏悔、' + esc(Object.keys(s.mem || {}).length) + '位故人及历届政策账目整理。</blockquote>'
      + paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join("")
      + '<p class="v9-end-note">以上内容只取自档案里记下的事；没经历过的功绩和人物，这里一个字没写。</p></section>';
  }
  function injectEnding(h) {
    try {
      if (!G) return h;
      var block = endingBlock();
      if (h.indexOf('class="btn-row"') >= 0) return h.replace('<div class="btn-row"', block + '<div class="btn-row"');
      return h + block;
    } catch (e) { return h; }
  }

  var CSS = [
    '.v9-ev .scene-text,.ev-book .scene-text{font-family:"Songti SC","SimSun",Georgia,serif;line-height:2;letter-spacing:.3px;font-size:15.5px;color:#2f2a22;margin-top:4px}',
    '.v9-prose p{margin:0 0 .55em;text-indent:2em;text-align:justify;text-justify:inter-ideograph}',
    '.v9-prose p:last-child{margin-bottom:0}',
    '.v9-ev .card-h h2,.ev-book .card-h h2{font-family:"Songti SC","SimSun",serif;letter-spacing:1.5px}',
    '@media(max-width:480px){.v9-ev .scene-text,.ev-book .scene-text{font-size:15px;line-height:1.95;letter-spacing:.2px}.v9-prose p{margin-bottom:.45em}}',
    '.v9-ev-head{display:flex;align-items:center;gap:12px;margin:6px 0 12px;padding:8px 12px;border-left:3px solid var(--seal,#B03A2E);background:linear-gradient(90deg,rgba(176,58,46,.06),transparent)}',
    '.v9-seal{width:32px;height:32px;border:1px solid var(--seal,#B03A2E);color:var(--seal,#B03A2E);display:flex;align-items:center;justify-content:center;font-family:"Songti SC",serif;font-weight:700;border-radius:4px;flex:none}',
    '.v9-ev-meta{display:flex;flex-direction:column;line-height:1.3}.v9-ev-meta b{font-size:13px;color:var(--ink,#21262C)}.v9-ev-meta span{font-size:11px;color:#7a7160}',
    '.v9-ev-por{margin-left:auto;display:flex;align-items:center;gap:6px}.v9-ev-por img{width:40px;height:52px;object-fit:cover;border:1px solid var(--line,#DED6C2)}.v9-ev-por span{font-size:11px;color:#555}',
    '.v9-pm-sec{margin:10px 0;padding:10px 12px;border:1px solid var(--line,#DED6C2);background:rgba(255,253,247,.6)}',
    '.v9-pm-sec h4{margin:0 0 6px;font-size:12px;letter-spacing:1px;color:var(--seal,#B03A2E)}',
    '.v9-pm-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-size:12px}.v9-pm-grid label{color:var(--ink-3,#5F676E);margin-right:4px}',
    '.v9-pm-bg{font-family:"Songti SC","SimSun",serif;font-size:13.5px;line-height:1.9;letter-spacing:.2px;text-indent:2em;text-align:justify;text-justify:inter-ideograph;color:#453f34;margin:6px 0 0}',
    '.v9-pm-sec ul{margin:0;padding:0;list-style:none;font-size:12.5px}.v9-pm-sec li{margin:4px 0;line-height:1.7}',
    '.v9-pm-sec li em{font-style:normal;color:var(--ink-3,#5F676E);margin-right:5px}.v9-pm-k{color:var(--seal,#B03A2E);margin-right:4px}',
    '.v9-mem-screen{background:var(--paper,#F4F0E6)}.v9-mem-screen .screen-body{max-width:980px;margin:0 auto}',
    '.v9-mem-cover{text-align:center;padding:22px 16px 16px;border-bottom:1px solid var(--line,#DED6C2);position:relative}',
    '.v9-mem-seal{position:absolute;right:8px;top:8px;border:1px solid var(--seal,#B03A2E);color:var(--seal,#B03A2E);padding:3px 8px;font-family:"Songti SC",serif;border-radius:3px;transform:rotate(2deg);opacity:1}',
    '.v9-mem-cover h1{font-family:"Songti SC","SimSun",serif;font-size:26px;margin:4px 0 6px;letter-spacing:3px}',
    '.v9-mem-sub,.v9-mem-stats,.v9-mem-count{font-size:12px;color:#716857;margin:3px 0}',
    '.v9-mem-block{margin:16px 0;padding:12px 14px;border:1px solid var(--line,#DED6C2);background:var(--paper-2,#FCFAF3)}',
    '.v9-mem-block h3{font-family:"Songti SC",serif;font-size:15px;margin:0 0 8px;border-left:3px solid var(--seal,#B03A2E);padding-left:8px}',
    '.v9-mem-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:760px){.v9-mem-two{grid-template-columns:1fr}}',
    '.v9-mem-empty{font-size:12px;color:var(--ink-3,#5F676E);font-style:italic;margin:4px 0}',
    '.v9-people{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}',
    '.v9-person-card{border:1px solid var(--line,#DED6C2);padding:8px 10px;background:#fff}.v9-pc-head{display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px}.v9-pc-head span{font-size:11px;color:var(--ink-3,#5F676E)}',
    '.v9-person-card ul{margin:0;padding:0;list-style:none;font-size:11.5px;color:#544d40}.v9-person-card li{margin:2px 0;line-height:1.5}.v9-person-card em{font-style:normal;color:#968b78;margin-right:4px}',
    '.v9-lg-ul{margin:0 0 10px;padding:0;list-style:none;font-size:13px}.v9-lg-ul li{margin:5px 0;line-height:1.7}.v9-lg-ul em{font-style:normal;color:#938873;margin-right:6px}',
    '.v9-tag{display:inline-block;font-size:10.5px;padding:1px 6px;margin-left:6px;border:1px solid #c9bfa9;border-radius:2px;color:#7c705b}',
    '.v9-tag.ok{border-color:#6f9a86;color:#3E6B5E}.v9-tag.warn{border-color:#c38e52;color:#A9792B}',
    '.v9-pol-item{border-bottom:1px dashed var(--line,#DED6C2);padding:6px 0;font-size:13px;line-height:1.7}.v9-pol-item p{margin:3px 0}.v9-pol-verdict{color:var(--seal,#B03A2E)}.v9-pol-gap{color:#7a6b55}',
    '.v9-depth-head{font-size:12px;color:var(--seal,#B03A2E);margin:10px 0 4px;letter-spacing:1px}.v9-depth-item{border:1px solid var(--line,#DED6C2);background:#fff;margin:5px 0;padding:4px 8px;font-size:12.5px}.v9-depth-item summary{cursor:pointer;display:flex;justify-content:space-between;gap:8px;align-items:center}.v9-depth-status{font-size:11px;color:var(--ink-3,#5F676E)}.v9-depth-body p{margin:4px 0;line-height:1.75;font-size:12.5px;color:#4d463a}.v9-depth-body label{display:inline-block;min-width:68px;color:var(--seal,#B03A2E);font-weight:600}',
    '.v9-scene-banner{display:flex;align-items:center;gap:16px;margin:8px 0 14px;padding:12px 16px;border:1px solid var(--line,#DED6C2);background:#FCFAF3;position:relative;overflow:hidden}',
    '.v9-sb-por{flex:0 0 auto;border:3px solid #FBF7EE;box-shadow:0 2px 10px rgba(60,45,30,.18)}.v9-scene-funeral .v9-sb-por img{filter:grayscale(1) contrast(1.05)}.v9-scene-reunion .v9-sb-por img{filter:sepia(.25) saturate(.9)}',
    '.v9-sb-txt{flex:1;min-width:0;font-family:"Songti SC","SimSun",serif}.v9-sb-txt b{display:block;font-size:17px;letter-spacing:2px;margin:2px 0}.v9-sb-txt p{margin:3px 0;font-size:12px;line-height:1.6;color:#5b5345}.v9-sb-meta{color:var(--ink-3,#5F676E)}.v9-sb-line{font-style:italic;color:#6f6553}',
    '.v9-sb-stamp{display:inline-block;font-size:11px;letter-spacing:3px;padding:2px 8px;border:1px solid var(--seal,#B03A2E);color:var(--seal,#B03A2E);font-family:"Songti SC",serif}',
    '.v9-scene-funeral{border-left:4px solid #2b2b2b;background:linear-gradient(90deg,#F2EEE4,#FCFAF3)}.v9-sb-ribbon{position:absolute;right:-28px;top:10px;transform:rotate(32deg);background:#2b2b2b;color:#F6F1E4;font-size:10px;letter-spacing:2px;padding:2px 28px}',
    '.v9-scene-reunion{border-left:4px solid var(--seal,#B03A2E)}',
    '.v9-life-list{list-style:none;margin:4px 0 0;padding:0;border-left:2px solid var(--line,#DED6C2)}.v9-life-list li{padding:4px 0 4px 12px;font-size:12.5px;line-height:1.7;color:#453f34;position:relative}.v9-life-list li:before{content:"";position:absolute;left:-4px;top:10px;width:6px;height:6px;border-radius:50%;background:#B03A2E}.v9-life-list em{font-style:normal;color:var(--ink-3,#5F676E);margin-right:5px}.v9-life-code{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:50%;background:#EFE8D8;color:#6b5f4a;font-size:11px;margin-right:6px}.v9-life-meta{margin-top:2px;font-size:11.5px;line-height:1.6;color:var(--ink-3,#5F676E)}.v9-life-note{margin-top:6px;font-size:11px;line-height:1.6;color:var(--ink-3,#5F676E)}.v9-life-code.k-dead{background:#2b2b2b;color:#F6F1E4}.v9-life-code.k-retire{background:#B03A2E;color:#fff}',
    '.v9-chapter,.v9-pre{margin:22px 0 16px}.v9-ch-head{margin-bottom:8px}.v9-ch-num{font-size:11px;color:var(--seal,#B03A2E);letter-spacing:1px}',
    '.v9-pre{border-bottom:1px dashed rgba(150,140,120,.4);padding-bottom:10px}',
    '.v9-ch-photo{height:96px;border-radius:8px;overflow:hidden;margin:6px 0 2px;background:#E7E2D6}.v9-ch-photo .hxa-img{width:100%;height:100%;object-fit:cover;display:block}',
    '.v9-ch-head h3{font-family:"Songti SC",serif;font-size:19px;margin:2px 0;letter-spacing:2px}.v9-ch-head p{font-size:12px;color:var(--ink-3,#5F676E);margin:0}',
    '.v9-mem-list{list-style:none;margin:0;padding:0;border-left:2px solid var(--line,#DED6C2)}',
    '.v9-mem-li{position:relative;padding:7px 0 7px 18px;font-size:14px}.v9-mem-li:before{content:"";position:absolute;left:-5px;top:13px;width:8px;height:8px;border-radius:50%;background:var(--paper,#F4F0E6);border:2px solid var(--seal,#B03A2E)}',
    '.v9-mem-head{display:flex;align-items:baseline;gap:8px}.v9-mem-y{flex:none;font-size:11.5px;color:var(--ink-3,#5F676E)}.v9-mem-li b{font-weight:600;font-size:14px;line-height:1.5}.v9-mem-li p{margin:3px 0 0;font-family:"Songti SC","SimSun",serif;font-size:14.5px;line-height:1.9;letter-spacing:.2px;text-indent:2em;text-align:justify;text-justify:inter-ideograph;color:#4f4839}',
    '@media(max-width:480px){.v9-mem-li{padding-left:15px}.v9-mem-li p{font-size:14px;line-height:1.85}.v9-pm-grid{grid-template-columns:1fr}.v9-pm-bg{font-size:13px;line-height:1.8}}',
    '.v9-end-narrative{margin:18px 0;padding:16px 18px;border:1px solid var(--line,#DED6C2);background:var(--paper-2,#FCFAF3);font-family:"Songti SC","SimSun",serif;position:relative}',
    '.v9-end-narrative h2{font-size:19px;margin:0 0 8px;letter-spacing:2px}.v9-end-narrative blockquote{margin:0 0 10px;padding:6px 10px;border-left:3px solid var(--seal,#B03A2E);font-size:12px;color:#6f6655}',
    '.v9-end-narrative p{font-size:13.5px;line-height:1.95;margin:7px 0;color:#3b352b}.v9-end-note{font-size:11.5px;color:var(--ink-3,#5F676E)}',
    '.v9-end-seal{position:absolute;right:14px;top:12px;border:1px solid var(--seal,#B03A2E);color:var(--seal,#B03A2E);padding:2px 6px;font-size:11px;border-radius:3px;transform:rotate(3deg);opacity:.8}',
    '@media print{.v9-mem-screen .screen-h,.v9-mem-cover .btn-row{display:none}}'
  ].join("\n");
  function injectStyle() {
    if (document.getElementById("v9-story-css")) return;
    var st = document.createElement("style"); st.id = "v9-story-css"; st.textContent = CSS;
    document.head.appendChild(st);
  }
  try { injectStyle(); } catch (e) {}

  S.screenHtml = screenHtml;
  S.injectEnding = injectEnding;
  S.memoirData = memoirData;
  S.archetype = archetype;
  S.endingBlock = endingBlock;
  S.chaptersMeta = CHAPTERS;
})(window);
