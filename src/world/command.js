/* ============================================================
   HX.command —— 国家运行指挥中心（V13 第十二部分）
   ------------------------------------------------------------
   只做聚合与可视化：全部数据来自真实世界状态
   （各省账本、企业池、政策台账、国际世界、新闻中心、居民样本），不造数。
   入口：导航栏「运行总览」→ G.screen = "command"
   挂载：window.HX.command
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function wan(v) { v = fin(v, 0); if (Math.abs(v) >= 10000) return (Math.round(v / 100) / 100) + " 亿元"; return Math.round(v) + " 亿元"; }
  function yi(v) { v = fin(v, 0); return root.fmtGdp ? root.fmtGdp(v / 10000) : wan(v); }
  function rows(G) { try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; } }

  function sparkSvg(vals, color) {
    if (!vals || vals.length < 2) return '<div class="cmd-spark-empty"><svg width="100%" height="46" viewBox="0 0 220 46" preserveAspectRatio="none"><line x1="2" y1="38" x2="218" y2="38" stroke="#D8CFBB" stroke-width="1" stroke-dasharray="3 4"/><circle cx="2" cy="38" r="2.4" fill="#B9AD92"/></svg><span>推进一年后生成趋势 · 已有 ' + ((vals && vals.length) || 0) + ' 个年度快照</span></div>';
    var w = 220, h = 46, mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), sp = (mx - mn) || 1;
    var pts = vals.map(function (v, i) { return (i * w / (vals.length - 1)).toFixed(1) + "," + (h - 4 - (v - mn) / sp * (h - 10)).toFixed(1); }).join(" ");
    return '<svg width="100%" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><polyline points="' + pts + '" fill="none" stroke="' + (color || "#8C3A2B") + '" stroke-width="1.8"/></svg>';
  }
  function kpi(label, value, sub, color) {
    return '<div class="cmd-kpi"><span>' + esc(label) + '</span><b' + (color ? ' style="color:' + color + '"' : '') + '>' + esc(value) + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</div>';
  }

  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-cmd-css")) return;
    var st = document.createElement("style");
    st.id = "hx-cmd-css";
    st.textContent = [
      ".cmd-wrap{max-width:1120px;margin:0 auto}",
      ".cmd-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}",
      ".cmd-kpi{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:10px 12px}",
      ".cmd-kpi span{display:block;font-size:11.5px;color:var(--ink-3,#7A7466)}",
      ".cmd-kpi b{display:block;font-size:19px;color:var(--ink,#27384B);margin-top:2px;font-variant-numeric:tabular-nums}",
      ".cmd-kpi i{display:block;font-style:normal;font-size:11px;color:var(--ink-3,#7A7466);margin-top:2px}",
      ".cmd-2col{display:grid;grid-template-columns:1.2fr 1fr;gap:12px;margin-bottom:12px;align-items:start}",
      ".cmd-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 14px}",
      ".cmd-card h3{margin:0 0 8px;font-size:14px;color:var(--ink,#27384B);display:flex;justify-content:space-between;align-items:baseline}",
      ".cmd-card h3 em{font-style:normal;font-weight:400;font-size:11.5px;color:var(--ink-3,#7A7466)}",
      ".cmd-row{display:flex;align-items:center;gap:8px;font-size:12.5px;line-height:1.9}",
      ".cmd-row .nm{flex:none;width:76px;color:var(--ink-2,#4A5666);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".cmd-row .bar{flex:1;height:8px;border-radius:4px;background:#EDE7D8;overflow:hidden}",
      ".cmd-row .bar i{display:block;height:100%;background:var(--seal,#8C3A2B)}",
      ".cmd-row .vv{flex:none;min-width:84px;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums;color:var(--ink,#27384B)}",
      ".cmd-spark-empty{position:relative}.cmd-spark-empty svg{display:block}.cmd-spark-empty span{position:absolute;inset:0 0 6px 0;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--ink-3,#7A7466)}",
      ".cmd-news{font-size:12.5px;line-height:1.85}",
      ".cmd-news a{cursor:pointer;color:var(--ink,#27384B);border-bottom:1px dotted var(--line,#B9AD92);display:inline-block;padding:4px 0;line-height:1.6}",
      ".cmd-news a:hover{color:var(--seal,#8C3A2B)}",
      ".cmd-link{all:unset;cursor:pointer;font-size:12px;display:inline-flex;align-items:center;min-height:30px;padding:4px 2px;color:var(--seal,#8C3A2B);border-bottom:1px dotted var(--seal,#8C3A2B)}",
      ".cmd-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
      ".cmd-tag{font-size:11.5px;padding:2px 8px;border-radius:10px;background:var(--seal-soft,#F6EEE4);color:var(--seal,#8C3A2B)}",
      "@media(max-width:760px){.cmd-kpis{grid-template-columns:repeat(2,1fr)}.cmd-2col{grid-template-columns:1fr}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    var rs = rows(G);
    var tot = { gdp: 0, pop: 0, rev: 0, exp: 0, debt: 0, founded: 0, closed: 0, jobs: 0, ents: 0 };
    rs.forEach(function (r) {
      var L = r.ledger || {};
      tot.gdp += fin(r.gdp, 0) * 10000; tot.pop += fin(r.pop, 0);
      tot.rev += fin(L.revenue, 0); tot.exp += fin(L.expenditure, 0); tot.debt += fin(L.debt, 0);
      tot.founded += fin(L.founded, 0); tot.closed += fin(L.closed, 0); tot.jobs += fin(L.jobsYoY, 0);
      tot.ents += (r.enterprises || []).filter(function (e) { return e && e.status === "active"; }).length;
    });
    var gap = tot.rev - tot.exp;
    var N = (root.HX && HX.news && HX.news.ensure) ? HX.news.ensure(G) : null;
    var hist = (N && N.hist) ? N.hist : [];
    var gdpSeries = hist.map(function (x) { return x.gdp; });
    var gdpYoY = (hist.length >= 2 && hist[hist.length - 2].gdp > 0) ? ((hist[hist.length - 1].gdp / hist[hist.length - 2].gdp - 1) * 100) : null;
    var I = (root.HX && HX.intl && HX.intl.ensure) ? HX.intl.ensure(G) : null;
    var treaties = 0, wars = 0, sanctions = 0;
    if (I && I.c) Object.keys(I.c).forEach(function (id) {
      var c = I.c[id]; if (!c) return;
      if (c.treaties) treaties += (c.treaties.trade ? 1 : 0) + (c.treaties.invest ? 1 : 0) + (c.treaties.tech ? 1 : 0) + (c.treaties.energy ? 1 : 0);
      if (c.war && c.war.status === "ongoing") wars++;
      if (c.sanction) sanctions++;
    });
    var P = null; try { if (root.HX && HX.policy && HX.policy.ensure) P = HX.policy.ensure(G); } catch (e) { }
    var polActive = 0, polTotal = 0;
    if (P && P.policies) { Object.keys(P.policies).forEach(function (id) { var p = P.policies[id]; if (!p) return; polTotal++; if (p.stage === "implementing" || p.stage === "adjusting") polActive++; }); }
    var projActive = (G.projects || []).filter(function (p) { return p && !p.done; });
    var H = (root.HX && HX.hh && HX.hh.ensure) ? HX.hh.ensure(G) : null;
    var avgSat = 0, hhN = 0;
    if (H && H.prov) Object.keys(H.prov).forEach(function (k) { (H.prov[k].samples || []).forEach(function (h) { avgSat += h.sat; hhN++; }); });
    if (hhN) avgSat = Math.round(avgSat / hhN);

    var kpis = '<div class="cmd-kpis">'
      + kpi("全国 GDP", yi(tot.gdp), gdpYoY === null ? "首个统计年度" : ("同比 " + (gdpYoY >= 0 ? "+" : "") + (Math.round(gdpYoY * 10) / 10) + "%"), gdpYoY !== null && gdpYoY < 0 ? "#B03A2E" : "")
      + kpi("全国人口", Math.round(tot.pop) + " 万人", rs.length + " 个省级地区")
      + kpi("财政收入", yi(tot.rev), "支出 " + yi(tot.exp) + " · " + (gap >= 0 ? "结余 " : "缺口 ") + yi(Math.abs(gap)), gap < 0 ? "#B03A2E" : "")
      + kpi("债务余额", yi(tot.debt), "债务率 " + (tot.gdp > 0 ? Math.round(tot.debt / tot.gdp * 100) : 0) + "%")
      + kpi("在营企业", tot.ents + " 家", "上年新设 " + Math.round(tot.founded) + " · 注销 " + Math.round(tot.closed))
      + kpi("就业岗位", (tot.jobs >= 0 ? "+" : "") + Math.round(tot.jobs) + " 个", "上年净变动")
      + kpi("在施政策", polActive + " 项", "政策台账共 " + polTotal + " 项")
      + kpi("对外协定", treaties + " 项", "进行中战事 " + wars + " 场" + (sanctions ? " · 制裁 " + sanctions + " 国" : ""))
      + '</div>';

    /* 地区排行 */
    var ranked = rs.slice().sort(function (a, b) { return fin(b.gdp, 0) - fin(a.gdp, 0); });
    var maxG = ranked.length ? fin(ranked[0].gdp, 1) : 1;
    var rankHtml = ranked.slice(0, 10).map(function (r, i) {
      var g = fin(r.gdp, 0);
      return '<div class="cmd-row"><span class="nm">' + (i + 1) + '. ' + esc(r.name) + '</span><div class="bar"><i style="width:' + Math.round(g / maxG * 100) + '%"></i></div><span class="vv">' + (root.fmtGdp ? root.fmtGdp(g) : wan(g * 10000)) + '</span></div>';
    }).join("");
    /* 产业结构（按在营企业数） */
    var indN = {};
    rs.forEach(function (r) { (r.enterprises || []).forEach(function (e) { if (e && e.status === "active") indN[e.industry] = (indN[e.industry] || 0) + 1; }); });
    var IND_CN = { manufacture: "制造", service: "服务", agri: "农业", energy: "能源", tech: "科技" };
    var indKeys = Object.keys(indN).sort(function (a, b) { return indN[b] - indN[a]; });
    var indMax = indKeys.length ? indN[indKeys[0]] : 1;
    var indHtml = indKeys.map(function (k) {
      return '<div class="cmd-row"><span class="nm">' + esc(IND_CN[k] || k) + '</span><div class="bar"><i style="width:' + Math.round(indN[k] / indMax * 100) + '%;background:#2E4A6B"></i></div><span class="vv">' + indN[k] + ' 家</span></div>';
    }).join("") || '<div class="stat-help">尚无在营企业数据</div>';

    var projHtml = projActive.slice(0, 5).map(function (p) {
      var pr = fin(p.progress, 0);
      return '<div class="cmd-row"><span class="nm" style="width:130px">' + esc(p.name || "工程") + '</span><div class="bar"><i style="width:' + clamp(pr, 0, 100) + '%;background:#2F6B52"></i></div><span class="vv">' + Math.round(pr) + '%</span></div>';
    }).join("") || '<div class="stat-help">当前没有在办工程。可在「全国地图」与「政务运行」中推动建设项目。</div>';

    var newsHtml = (N && N.items && N.items.length) ? N.items.slice(0, 6).map(function (x) {
      return '<div><a onclick="G.screen=\'news\';HX.news.openArticle(\'' + esc(x.id) + '\')">' + esc(x.title) + '</a> <span class="stat-help">· ' + esc((HX.news._CAT_NAME && HX.news._CAT_NAME[x.cat]) || x.cat) + '</span></div>';
    }).join("") : '<div class="stat-help">尚无新闻稿件，推进一年后自动编发。</div>';

    var mig = (H && H.lastMig && H.lastMig.year) ? (H.lastMig.year + " 年净流入居前：" + (H.lastMig.gain.map(function (x) { return x.name + " +" + x.n + " 万"; }).join("、") || "—")) : "推进一年后生成人口流动数据";

    /* 派系格局速览：只读 HX.factions.stats / alliances，与派系屏同一口径 */
    var facHtml = "";
    try {
      var FX = root.HX && root.HX.factions;
      if (FX && FX.stats) {
        var fst = FX.stats(G), fal = FX.alliances ? FX.alliances(G, fst) : [];
        var mN = 0, rN = 0;
        fal.forEach(function (x) { if (x && x.label === "合流") mN++; else if (x && x.label === "角力") rN++; });
        var fb = (fst.list || []).slice(0, 5).map(function (r) {
          var sh = Math.round(fin(r.share, 0) * 100);
          var col = (FX.PLATFORM && FX.PLATFORM[r.home || r.k] && FX.PLATFORM[r.home || r.k].color) || "#8C3A2B";
          return '<div class="cmd-row"><span class="nm" style="width:64px">' + esc(r.n || r.k) + '</span><div class="bar"><i style="width:' + clamp(sh, 0, 100) + '%;background:' + col + '"></i></div><span class="vv">' + sh + '%</span></div>';
        }).join("");
        facHtml = '<div class="cmd-card"><h3>派系格局 <em>在册 ' + fst.total + ' 人</em></h3>' + (fb || '<div class="stat-help">尚未形成派系分布。</div>')
          + '<div class="cmd-tags" style="margin-top:8px"><span class="cmd-tag">合流 ' + mN + ' 对</span><span class="cmd-tag">角力 ' + rN + ' 对</span></div>'
          + '<div style="display:flex;gap:14px;margin-top:10px"><button class="cmd-link" onclick="openScreen(\'factions\')">查看派系格局 →</button></div></div>';
      }
    } catch (eFac) { }

    /* 专项督查速览：读 G.news.watch，与地图督查图层同一口径 */
    var watchHtml = "";
    try {
      var ws = ((G.news && G.news.watch) || []);
      var wIns = ws.filter(function (w) { return w && w.inspected && w.status === "inspected"; });
      var wDone = ws.filter(function (w) { return w && w.inspected && w.status !== "inspected"; });
      var wOpen = ws.filter(function (w) { return w && w.status === "open"; });
      var wRows = wIns.slice(0, 3).map(function (w) {
        var nid = w.inspectNewsId || w.newsId || "";
        return '<div><a onclick="G.screen=\'news\';HX.news.openArticle(\'' + esc(nid) + '\')">' + esc(w.title || "督办事项") + '</a> <span class="stat-help">· ' + esc(w.inspectDimName || "专项督查") + (w.inspectRegion ? " · " + esc(w.inspectRegion) : "") + '</span></div>';
      }).join("");
      watchHtml = '<div class="cmd-card"><h3>专项督查 <em>督办台账 ' + ws.length + ' 项</em></h3>'
        + '<div class="cmd-tags"><span class="cmd-tag">在查 ' + wIns.length + ' 项</span><span class="cmd-tag">已通报 ' + wDone.length + ' 项</span><span class="cmd-tag">待批转 ' + wOpen.length + ' 项</span></div>'
        + '<div class="cmd-news" style="margin-top:8px">' + (wRows || '<div class="stat-help">眼下没有在查的专项督查事项。重要报道可列入督办，再转专项督查。</div>') + '</div>'
        + '<div style="display:flex;gap:14px;margin-top:10px"><button class="cmd-link" onclick="openScreen(\'news\')">进入新闻中心 →</button><button class="cmd-link" onclick="openScreen(\'map\')">在地图上查看督查 →</button></div></div>';
    } catch (eW) { }

    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("国家运行指挥中心", esc(root.GEO_COUNTRY || "本国") + " · " + absYear() + " 年 · 实时总览", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="cmd-wrap">'
      + ((root.HX && root.HX.assets && root.HX.assets.banner) ? root.HX.assets.banner("command-center", { s: "一屏总览经济、财政、人口、民生与涉外态势", h: 170 }) : "")
      + kpis
      + '<div class="cmd-2col">'
      + '<div class="cmd-card"><h3>全国经济总量趋势 <em>最近 ' + hist.length + ' 个年度</em></h3>' + sparkSvg(gdpSeries, "#8C3A2B")
      + '<div style="margin-top:8px"><div class="cmd-row"><span class="nm" style="width:90px">财政收入</span><div class="bar"><i style="width:' + (tot.gdp > 0 ? clamp(tot.rev / tot.gdp * 100, 0, 100) : 0) + '%;background:#2F6B52"></i></div><span class="vv">' + yi(tot.rev) + '</span></div>'
      + '<div class="cmd-row"><span class="nm" style="width:90px">债务余额</span><div class="bar"><i style="width:' + (tot.gdp > 0 ? clamp(tot.debt / tot.gdp * 100, 0, 100) : 0) + '%;background:#A9792B"></i></div><span class="vv">' + yi(tot.debt) + '</span></div></div>'
      + '<div class="stat-help" style="margin-top:8px">趋势由新闻中心年度快照生成；数值来自各省账本汇总。</div></div>'
      + '<div class="cmd-card"><h3>省级地区排行 <em>按 GDP 前 10</em></h3>' + rankHtml + '</div>'
      + '</div>'
      + '<div class="cmd-2col">'
      + '<div class="cmd-card"><h3>产业结构 <em>按在营企业数</em></h3>' + indHtml + '</div>'
      + '<div class="cmd-card"><h3>重大工程 <em>在办 ' + projActive.length + ' 项</em></h3>' + projHtml + '</div>'
      + '</div>'
      + '<div class="cmd-2col">'
      + '<div class="cmd-card"><h3>最新快讯 <button class="cmd-link" onclick="openScreen(\'news\')">进入新闻中心 →</button></h3><div class="cmd-news">' + newsHtml + '</div></div>'
      + '<div class="cmd-card"><h3>国际与民生 <em>对外 · 居民</em></h3>'
      + '<div class="cmd-tags"><span class="cmd-tag">贸易/投资/科技协定 ' + treaties + ' 项</span><span class="cmd-tag">进行中战事 ' + wars + ' 场</span><span class="cmd-tag">居民样本平均满意度 ' + (avgSat || "—") + '</span></div>'
      + '<div class="stat-help" style="margin-top:8px">' + esc(mig) + '</div>'
      + '<div style="display:flex;gap:14px;margin-top:10px;flex-wrap:wrap">'
      + '<button class="cmd-link" onclick="openScreen(\'intl\')">进入国际世界 →</button>'
      + '<button class="cmd-link" onclick="openScreen(\'hh\')">查看居民家庭 →</button>'
      + '<button class="cmd-link" onclick="openScreen(\'policy\')">时代政策 →</button>'
      + '<button class="cmd-link" onclick="openScreen(\'forecast\')">政策情景推演 →</button>'
      + '</div></div>'
      + '</div>'
      + ((facHtml || watchHtml) ? ('<div class="cmd-2col">' + (facHtml || '<div class="cmd-card"><h3>派系格局</h3><div class="stat-help">派系数据尚未就绪。</div></div>') + (watchHtml || '<div class="cmd-card"><h3>专项督查</h3><div class="stat-help">新闻督办数据尚未就绪。</div></div>') + '</div>') : '')
      + '</div></div></div></div>';
  }
  HX.command = { screenHtml: screenHtml };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
