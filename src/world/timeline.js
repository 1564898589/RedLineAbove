/* ============================================================
   HX.timeline —— 历史时间轴统一视图（V13 第二十三部分 23.7）
   ------------------------------------------------------------
   只读聚合：把分散在各模块里的历史记录汇到一条按年份排列的时间轴上：
   · 国家编年史 G.annals（政事/经济/人事/派系/旧事）
   · 个人履历 G.history（职级变动）
   · 新闻中心 G.news.items（重要度≥2 的报道，可点开原文）
   · 现场直播 G.live.ev（可跳转直播）
   · 国际大事记 G.intl.log
   · 竣工工程 G.projects（done）
   不新增存档字段、不改任何状态；筛选状态存于模块内变量。
   入口：导航栏「历史年表」→ G.screen='timeline'
   挂载：window.HX.timeline
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function absY(y) {
    try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { }
    return fin(y, 1);
  }
  function curAbsYear() {
    try { return root.absYear ? root.absYear() : absY(root.G && root.G.year); } catch (e) { return 1; }
  }

  var FILTERS = [
    ["all", "全部"], ["self", "个人履历"], ["politics", "政事"], ["economy", "经济"],
    ["personnel", "人事"], ["intl", "国际"], ["project", "工程"], ["news", "新闻"], ["live", "直播"]
  ];
  var curFilter = "all";
  var curYear = null; /* null = 全部年份 */

  var KIND_LABEL = {
    self: "履历", politics: "政事", economy: "经济", personnel: "人事", faction: "派系",
    old: "旧事", intl: "国际", project: "工程", news: "新闻", live: "直播"
  };
  var KIND_CLASS = {
    self: "self", politics: "pol", economy: "eco", personnel: "per", faction: "fac",
    old: "old", intl: "intl", project: "prj", news: "news", live: "live"
  };

  /* 把编年史里的 kind 归一化到筛选键 */
  function normAnnalsKind(k) {
    k = String(k || "");
    if (/政|治|party|pol/i.test(k)) return "politics";
    if (/经|财|济|econ/i.test(k)) return "economy";
    if (/人事|任免|干部|person/i.test(k)) return "personnel";
    if (/派|faction/i.test(k)) return "politics";
    if (/旧|回访|old/i.test(k)) return "politics";
    return "politics";
  }

  /* 汇总条目：{y:绝对年, m:月(可空), k:类型, t:文本, ref:{type,id}} */
  function collect(G) {
    var out = [];
    if (!G) return out;
    /* 1. 国家编年史（含 annalsArc 分年代归档） */
    (typeof annalsAll === "function" ? annalsAll(G) : (G.annals || [])).forEach(function (a) {
      if (!a || !a.t) return;
      out.push({ y: fin(a.y, absY(a.g)), m: null, k: normAnnalsKind(a.k), rawK: a.k, t: String(a.t), ref: null });
    });
    /* 2. 个人履历 */
    (G.history || []).forEach(function (h) {
      if (!h) return;
      var t = (h.title || "") + (h.place ? " · " + h.place : "") + (h.age ? "（" + h.age + " 岁）" : "");
      out.push({ y: absY(fin(h.year, 1)), m: null, k: "self", t: t, ref: null });
    });
    /* 3. 新闻（重要度≥2） */
    var N = G.news;
    if (N && N.items && N.items.length) {
      N.items.forEach(function (it) {
        if (!it || it.same || fin(it.importance, 1) < 2) return;
        out.push({ y: fin(it.abs, absY(it.year)), m: fin(it.month, 0), k: "news", t: it.title, ref: { type: "news", id: it.id } });
      });
    }
    /* 4. 现场直播 */
    if (G.live && G.live.ev && G.live.ev.length) {
      G.live.ev.forEach(function (ev) {
        if (!ev || !ev.title) return;
        var sy = Math.floor(fin(ev.startAbs, 0) / 12), sm = (fin(ev.startAbs, 0) % 12) + 1;
        out.push({ y: sy, m: sm, k: "live", t: ev.kindName + "：" + ev.title, ref: { type: "live", id: ev.id } });
      });
    }
    /* 5. 国际大事记 */
    if (G.intl && G.intl.log && G.intl.log.length) {
      G.intl.log.forEach(function (e) {
        if (!e || !e.title) return;
        out.push({ y: absY(fin(e.year, 1)), m: fin(e.month, 0), k: "intl", t: e.title, ref: { type: "intl", id: e.id } });
      });
    }
    /* 6. 竣工工程 */
    (G.projects || []).forEach(function (p) {
      if (!p || !p.done || p.ruined || p.stopped) return;
      out.push({ y: absY(fin(p.doneYear, 1)), m: null, k: "project", t: "竣工：" + (p.name || "工程"), ref: null });
    });
    return out;
  }

  function filterItem(it, f) {
    if (f === "all") return true;
    if (f === "politics") return it.k === "politics";
    if (f === "self") return it.k === "self";
    if (f === "economy") return it.k === "economy";
    if (f === "personnel") return it.k === "personnel";
    if (f === "intl") return it.k === "intl";
    if (f === "project") return it.k === "project";
    if (f === "news") return it.k === "news";
    if (f === "live") return it.k === "live";
    return true;
  }

  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-tl-css")) return;
    var st = document.createElement("style");
    st.id = "hx-tl-css";
    st.textContent = [
      ".tl-wrap{max-width:980px;margin:0 auto}",
      ".tl-filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}",
      ".tl-f{all:unset;cursor:pointer;padding:4px 11px;border-radius:20px;font-size:12.5px;border:1px solid var(--line,#D8CFBB);background:#fff;color:var(--ink-2,#4A5666)}",
      ".tl-f.on{background:var(--seal,#8C3A2B);color:#fff;border-color:var(--seal,#8C3A2B)}",
      ".tl-f.tl-exp{margin-left:auto;border-color:var(--seal,#8C3A2B);color:var(--seal,#8C3A2B);background:#fff}",
      ".tl-f.tl-exp:hover{background:var(--seal-soft,#F6EEE4)}",
      ".tl-f.tl-exp.ghost{margin-left:0;border-color:var(--line,#D8CFBB);color:var(--ink-2,#4A5666)}",
      ".tl-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-bottom:14px}",
      ".tl-stat{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:8px 10px}",
      ".tl-stat span{display:block;font-size:11px;color:var(--ink-3,#7A7466)}",
      ".tl-stat b{display:block;font-size:17px;color:var(--ink,#27384B);margin-top:2px}",
      ".tl-year{font-size:16px;font-weight:700;color:var(--seal,#8C3A2B);letter-spacing:.06em;margin:18px 0 8px;display:flex;align-items:baseline;gap:8px}",
      ".tl-year em{font-style:normal;font-weight:400;font-size:12px;color:var(--ink-3,#7A7466)}",
      ".tl-list{position:relative;padding-left:18px;border-left:2px solid #E2DAC8;margin-left:4px}",
      ".tl-item{position:relative;padding:6px 0 8px}",
      ".tl-item:before{content:'';position:absolute;left:-24px;top:12px;width:9px;height:9px;border-radius:50%;background:#fff;border:2px solid #B9AD92}",
      ".tl-item.self:before{border-color:#8C3A2B}",
      ".tl-item.live:before{border-color:#B03A2E;background:#B03A2E}",
      ".tl-item.news:before{border-color:#2E4A6B}",
      ".tl-item.intl:before{border-color:#2F6B52}",
      ".tl-tag{display:inline-block;font-size:10.5px;padding:1px 7px;border-radius:4px;margin-right:6px;background:var(--seal-soft,#F6EEE4);color:var(--seal,#8C3A2B);vertical-align:1px}",
      ".tl-tag.eco{background:#EAF3EE;color:#2F6B52}.tl-tag.intl{background:#E7EEF6;color:#2E4A6B}.tl-tag.live{background:#F6E4E1;color:#B03A2E}.tl-tag.news{background:#EEF0F6;color:#3A4A6B}.tl-tag.prj{background:#F4EFE2;color:#7A5A1E}.tl-tag.per{background:#F1EAF4;color:#5B3A6B}",
      ".tl-t{font-size:13.5px;line-height:1.75;color:#2B3542}",
      ".tl-link{color:var(--seal,#8C3A2B);cursor:pointer;border-bottom:1px dotted var(--seal,#8C3A2B)}",
      ".tl-m{font-size:11.5px;color:var(--ink-3,#7A7466);margin-right:6px}",
      ".tl-empty{background:#fff;border:1px dashed var(--line,#D8CFBB);border-radius:10px;padding:16px;font-size:13px;color:var(--ink-3,#7A7466)}",
      "@media(max-width:640px){.tl-stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:760px){.tl-link{display:inline-block;padding:5px 0;line-height:1.45}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    var all = collect(G);
    var nowY = curAbsYear();
    var startY = all.length ? Math.min.apply(null, all.map(function (x) { return x.y; })) : nowY;
    /* 统计（全量，不受筛选影响） */
    function cnt(k) { return all.filter(function (x) { return x.k === k; }).length; }
    var stats = '<div class="tl-stats">'
      + '<div class="tl-stat"><span>时间跨度</span><b>' + (nowY - startY + 1) + ' 年</b></div>'
      + '<div class="tl-stat"><span>记录总数</span><b>' + all.length + ' 条</b></div>'
      + '<div class="tl-stat"><span>个人履历变动</span><b>' + cnt("self") + ' 次</b></div>'
      + '<div class="tl-stat"><span>重要报道</span><b>' + cnt("news") + ' 篇</b></div>'
      + '<div class="tl-stat"><span>现场直播</span><b>' + cnt("live") + ' 场</b></div>'
      + '<div class="tl-stat"><span>国际事件</span><b>' + cnt("intl") + ' 件</b></div>'
      + '<div class="tl-stat"><span>竣工工程</span><b>' + cnt("project") + ' 项</b></div>'
      + '</div>';
    var filters = '<div class="tl-filters">' + FILTERS.map(function (f) {
      return '<button class="tl-f' + (curFilter === f[0] ? " on" : "") + '" onclick="HX.timeline.setFilter(\'' + f[0] + '\')">' + esc(f[1]) + '</button>';
    }).join("")
      + '<button class="tl-f tl-exp" onclick="HX.timeline.exportMd()" title="把整份年表导出为 Markdown 文件">导出年表</button>'
      + '<button class="tl-f tl-exp ghost" onclick="HX.timeline.copyMd()" title="复制整份年表到剪贴板">复制</button>'
      + '</div>';
    var list = all.filter(function (x) { return filterItem(x, curFilter); });
    var body;
    if (!list.length) {
      body = '<div class="tl-empty">这个筛选下还没有记录。推进年份、办理政务或打开新闻中心后，历史会在这里按年份排成一条时间轴。</div>';
    } else {
      var byY = {};
      list.forEach(function (x) { (byY[x.y] = byY[x.y] || []).push(x); });
      var years = Object.keys(byY).map(Number).sort(function (a, b) { return b - a; });
      body = years.map(function (y) {
        var arr = byY[y].slice().sort(function (a, b) { return fin(a.m, 99) - fin(b.m, 99); });
        var ageTxt = "";
        /* 这一年玩家几岁：由履历里第一条推 */
        var h = (G.history || []).filter(function (x) { return absY(fin(x.year, 1)) === y; })[0];
        if (h && h.age) ageTxt = '<em>你 ' + h.age + ' 岁</em>';
        else if (G.age != null) { var baseAge = (G.history && G.history[0] && G.history[0].age) || G.age; var baseY = absY(fin((G.history && G.history[0] && G.history[0].year), 1)); if (y >= baseY) ageTxt = '<em>你 ' + (baseAge + (y - baseY)) + ' 岁</em>'; }
        return '<div class="tl-year">' + y + ' 年' + ageTxt + ' <em>· ' + arr.length + ' 条</em></div>'
          + '<div class="tl-list">' + arr.map(function (x) {
            var tag = '<span class="tl-tag ' + (KIND_CLASS[x.k] || "") + '">' + esc(KIND_LABEL[x.k] || x.k) + '</span>';
            var m = x.m ? '<span class="tl-m">' + x.m + ' 月</span>' : "";
            var t = esc(x.t);
            if (x.ref && x.ref.type === "news") t = '<span class="tl-link" onclick="HX.timeline.openNews(\'' + esc(x.ref.id) + '\')">' + t + '</span>';
            else if (x.ref && x.ref.type === "live") t = '<span class="tl-link" onclick="HX.timeline.openLive(\'' + esc(x.ref.id) + '\')">' + t + '</span>';
            else if (x.ref && x.ref.type === "intl") t = '<span class="tl-link" onclick="HX.timeline.openIntl()">' + t + '</span>';
            return '<div class="tl-item ' + (KIND_CLASS[x.k] || "") + '">' + m + tag + '<span class="tl-t">' + t + '</span></div>';
          }).join("") + '</div>';
      }).join("");
    }
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("历史年表", "国家 · 组织 · 个人 · 全部记录按年份排列 · 共 " + all.length + " 条", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    return '<div class="screen"><div class="screen-in">' + top
      + '<div class="screen-body"><div class="tl-wrap">'
      + stats + filters + body
      + '<div class="stat-help" style="margin-top:12px">本页只读聚合：编年史、个人履历、新闻中心（重要度≥2）、现场直播、国际大事记与竣工工程；点新闻、直播或国际条目可直接跳转原文／现场／大事记。</div>'
      + '</div></div></div></div>';
  }

  function setFilter(f) {
    curFilter = f || "all";
    if (typeof root.render === "function") root.render();
  }
  function openNews(id) {
    var G = root.G; if (!G) return;
    G.screen = "news";
    try { if (root.HX && root.HX.news) { root.HX.news.ensure(G).view = id; } } catch (e) { }
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function openIntl() {
    var G = root.G; if (!G) return;
    G.screen = "intl";
    try { if (root.HX && root.HX.intl && root.HX.intl.setView) root.HX.intl.setView("log"); } catch (e) { }
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function openLive(id) {
    var G = root.G; if (!G) return;
    G.screen = "live";
    try { if (root.HX && root.HX.live) { root.HX.live.ensure(G).sel = id; } } catch (e) { }
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }

  /* ---------- 年表导出：把整份时间轴（不受筛选影响）写成 Markdown 文本 ---------- */
  function exportText(G) {
    G = G || root.G; if (!G) return "";
    var all = collect(G);
    var nowY = curAbsYear();
    var startY = all.length ? Math.min.apply(null, all.map(function (x) { return x.y; })) : nowY;
    var endY = all.length ? Math.max.apply(null, all.map(function (x) { return x.y; })) : nowY;
    function cnt(k) { return all.filter(function (x) { return x.k === k; }).length; }
    var nm = G.pcName || "（未署名）";
    var post = "";
    try { if (typeof root.titleOf === "function") post = root.titleOf(G.rank) || ""; } catch (e) { }
    var L = [];
    L.push("# 《红线之上》· 东澜共和国历史年表");
    L.push("");
    L.push("- 姓名：" + nm + (post ? "（" + post + "）" : ""));
    L.push("- 时间跨度：" + startY + "–" + endY + " 年（共 " + (endY - startY + 1) + " 年）");
    L.push("- 记录总数：" + all.length + " 条（履历 " + cnt("self") + " · 政事 " + cnt("politics") + " · 经济 " + cnt("economy") + " · 人事 " + cnt("personnel") + " · 重要报道 " + cnt("news") + " · 现场直播 " + cnt("live") + " · 国际事件 " + cnt("intl") + " · 竣工工程 " + cnt("project") + "）");
    L.push("- 导出时点：" + nowY + " 年" + (G.month ? " " + fin(G.month, 1) + " 月" : ""));
    L.push("");
    var byY = {};
    all.forEach(function (x) { (byY[x.y] = byY[x.y] || []).push(x); });
    var years = Object.keys(byY).map(Number).sort(function (a, b) { return a - b; });
    years.forEach(function (y) {
      var arr = byY[y].slice().sort(function (a, b) { return fin(a.m, 99) - fin(b.m, 99); });
      L.push("## " + y + " 年");
      arr.forEach(function (x) {
        L.push("- " + (x.m ? x.m + " 月 " : "") + "【" + (KIND_LABEL[x.k] || x.k) + "】" + String(x.t || "").replace(/\s+/g, " "));
      });
      L.push("");
    });
    if (!all.length) L.push("（暂无记录）");
    return L.join("\n");
  }
  function exportMd() {
    var G = root.G; if (!G) return;
    var txt = exportText(G);
    try {
      var U = root.URL || (root.window && root.window.URL);
      var blob = new root.Blob(["\ufeff" + txt], { type: "text/markdown;charset=utf-8" });
      var url = U.createObjectURL(blob);
      var a = root.document.createElement("a");
      a.href = url;
      a.download = "红线之上_历史年表_" + (G.pcName || "履历") + "_第" + fin(G.year, 1) + "年.md";
      root.document.body.appendChild(a); a.click();
      setTimeout(function () { try { root.document.body.removeChild(a); U.revokeObjectURL(url); } catch (e) { } }, 400);
      if (typeof root.toast === "function") root.toast("历史年表已导出");
    } catch (e) {
      if (typeof root.toast === "function") root.toast("当前环境不支持导出，请改用「复制」");
    }
  }
  function copyMd() {
    var G = root.G; if (!G) return;
    var txt = exportText(G);
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
        root.navigator.clipboard.writeText(txt);
        if (typeof root.toast === "function") root.toast("历史年表已复制到剪贴板");
        return;
      }
    } catch (e) { }
    if (typeof root.toast === "function") root.toast("当前环境不支持复制，请用「导出年表」");
  }

  HX.timeline = {
    screenHtml: screenHtml, setFilter: setFilter, openNews: openNews, openLive: openLive, openIntl: openIntl,
    exportText: exportText, exportMd: exportMd, copyMd: copyMd,
    _collect: collect, _filters: FILTERS, _setYear: function (y) { curYear = y; }, _state: function () { return { f: curFilter }; }
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
