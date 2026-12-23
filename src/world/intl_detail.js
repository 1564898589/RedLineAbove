/* ============================================================
   HX.intlUI —— 国际世界界面（第二部分）：国家详情 / 世界概况 / 组织 / 大事记 / 外部环境 / 屏幕装配
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var S = HX.intlSim, D = HX.intlData, U = HX.intlUI, C = U.C, BY = U.BY, ORGS = S.ORGS, CONT = U.CONT;
  var esc = U.esc, fin = U.fin, clamp = U.clamp, fmtPop = U.fmtPop, fmtGdp = U.fmtGdp, fmtPc = U.fmtPc, sgn = U.sgn, relColor = U.relColor;
  var I2 = root.HX.intl;
  function injectCss2() {
    if (typeof document === "undefined" || document.getElementById("hx-intl-css2")) return;
    var st = document.createElement("style");
    st.id = "hx-intl-css2";
    st.textContent = [
      ".itl-link{cursor:pointer;display:inline-flex;align-items:center;gap:6px;max-width:100%}",
      ".itl-link:hover b{color:var(--seal,#8C3A2B)}",
      ".itl-detail{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 14px 14px;margin:0 0 14px;scroll-margin-top:8px;min-width:0}",
      ".itl-dh{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}",
      ".itl-dh h3{margin:0;font-size:18px;color:var(--ink,#27384B)}",
      ".itl-x{all:unset;cursor:pointer;margin-left:auto;border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:2px 9px;font-size:12px;background:#FBF9F3;color:var(--ink,#27384B)}",
      ".itl-dtabs{display:flex;gap:6px;margin:2px 0 8px}",
      ".itl-dtab{all:unset;cursor:pointer;flex:1 1 0;text-align:center;border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:5px 8px;font-size:12.5px;background:#FBF9F3;color:var(--ink,#27384B)}",
      ".itl-dtab.on{background:var(--navy,#27384B);border-color:var(--navy,#27384B);color:#F2ECDD}",
      ".itl-pane{display:none}.itl-pane.on{display:block}",
      ".itl-info{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 14px;margin:8px 0;font-size:12.5px;line-height:1.6}",
      ".itl-leadbox{display:flex;gap:12px;align-items:flex-start;margin:8px 0}",
      ".itl-leadimg{width:96px;height:120px;object-fit:cover;border-radius:8px;border:1px solid var(--line,#D8CFBB);flex:none;background:#F4EFE2;display:block}",
      ".itl-leadbox .itl-info{flex:1;min-width:0;margin:0}",
      "@media(max-width:520px){.itl-leadimg{width:72px;height:90px}}",
      ".itl-info div{min-width:0}.itl-info span{color:var(--ink-3,#7A7466);margin-right:4px}.itl-info b{color:var(--ink,#27384B);font-weight:600;overflow-wrap:anywhere}",
      ".itl-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin:10px 0;background:#FBF9F3;border:1px solid var(--line-2,#EDE7D8);border-radius:10px;padding:10px}",
      ".itl-stats div{min-width:0}.itl-stats span{display:block;font-size:11px;color:var(--ink-3,#7A7466);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".itl-stats b{display:block;font-size:14.5px;color:var(--ink,#27384B);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".itl-2col{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:12px;margin:10px 0}",
      ".itl-box{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:10px 12px;min-width:0}",
      ".itl-box h4{margin:0 0 6px;font-size:13px;color:var(--ink,#27384B)}",
      ".itl-box .stat-help{margin-top:4px}",
      ".itl-admin-nav,.itl-admin-children{display:flex;gap:6px;flex-wrap:wrap}",
      ".itl-admin-nav{margin:0 0 8px}",
      ".itl-admin-children{margin-top:8px}",
      ".itl-admin-children .itl-btn{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}",
      ".itl-admin-children small{color:var(--ink-3,#7A7466)}",
      "#itl-admin-heading:focus{outline:2px solid var(--seal,#8C3A2B);outline-offset:2px}",
      ".itl-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
      ".itl-btn{all:unset;cursor:pointer;box-sizing:border-box;max-width:100%;border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:6px 10px;font-size:12.5px;background:#FBF9F3;color:var(--ink,#27384B);line-height:1.4}",
      ".itl-btn:hover{border-color:var(--seal,#8C3A2B)}",
      ".itl-btn[disabled]{opacity:.55;cursor:not-allowed;overflow-wrap:anywhere}",
      ".itl-btn.war{border-color:#B03A2E;color:#B03A2E}",
      ".itl-log{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;overflow:hidden}",
      ".itl-logrow{padding:9px 12px;border-bottom:1px solid var(--line-2,#EDE7D8);font-size:12.5px;line-height:1.6}",
      ".itl-logrow:last-child{border-bottom:0}",
      ".itl-logrow b{color:var(--ink,#27384B)}",
      ".itl-logrow .dt{color:var(--ink-3,#7A7466);font-size:11.5px;margin-right:6px;font-variant-numeric:tabular-nums}",
      ".itl-ev{display:grid;grid-template-columns:74px minmax(0,1fr);gap:8px;padding:7px 0;border-bottom:1px dashed var(--line-2,#EDE7D8);font-size:12.5px;line-height:1.55}",
      ".itl-ev:last-child{border-bottom:0}.itl-ev .y{color:var(--ink-3,#7A7466);font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".itl-org{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 14px;margin-bottom:10px;min-width:0}",
      ".itl-org h3{margin:0 0 4px;font-size:15.5px;color:var(--ink,#27384B)}",
      ".itl-mems{display:flex;flex-wrap:wrap;gap:4px 10px;margin:6px 0}",
      ".itl-mem{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--ink,#27384B);cursor:pointer;white-space:nowrap}",
      ".itl-mem:hover{text-decoration:underline}",
      ".itl-cl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}",
      ".itl-cl div{background:#FBF9F3;border-radius:8px;padding:8px 10px;min-width:0;font-size:12.5px;line-height:1.55}",
      ".itl-cl span{display:block;color:var(--ink-3,#7A7466);font-size:11.5px}.itl-cl b{font-variant-numeric:tabular-nums}",
      ".itl-pos{color:#2F6B52}.itl-neg{color:#B03A2E}",
      ".itl-sum{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}",
      ".itl-sum th,.itl-sum td{padding:6px 8px;border-bottom:1px solid var(--line-2,#EDE7D8);text-align:right;white-space:nowrap}",
      ".itl-sum th{color:var(--ink-3,#7A7466);font-weight:600}.itl-sum td:first-child,.itl-sum th:first-child{text-align:left}",
      ".itl-clwrap{border:0;max-height:300px;overflow:auto}.itl-sum td.itl-note{white-space:normal;text-align:left;min-width:200px}",
      "@media(max-width:640px){.itl-clwrap{max-height:none}.itl-sum td.itl-note{min-width:0;width:54%}.itl-sum{font-size:11.5px}.itl-sum th,.itl-sum td{padding:5px 3px}.itl-sum th.sm{font-size:0}.itl-sum th.sm:after{content:'国家';font-size:11.5px}.itl-sum th.lg{font-size:0}.itl-sum th.lg:after{content:'平均关系';font-size:11.5px}}",
      "@media(max-width:760px){.itl-info{grid-template-columns:repeat(2,minmax(0,1fr))}.itl-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.itl-2col{grid-template-columns:minmax(0,1fr)}.itl-cl{grid-template-columns:minmax(0,1fr)}}",
      ".ifac-wrap{display:grid;gap:10px;min-width:0}",
      ".ifac-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
      ".ifac-sum div{background:#FBF9F3;border:1px solid var(--line-2,#EDE7D8);border-radius:10px;padding:8px 10px;min-width:0}",
      ".ifac-sum span{display:block;font-size:11.5px;color:var(--ink-3,#7A7466);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".ifac-sum b{display:block;font-size:15px;color:var(--ink,#27384B);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}",
      ".ifac-bar{display:flex;height:12px;border-radius:999px;overflow:hidden;background:#EDE7D8;min-width:0}",
      ".ifac-bar i{display:block;height:100%;flex:none;min-width:1px;border-radius:0}",
      ".ifac-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;color:var(--ink-2,#4A5560)}",
      ".ifac-legend span{display:inline-flex;align-items:center;gap:4px;min-width:0}",
      ".ifac-legend i{width:9px;height:9px;border-radius:2px;flex:none;display:inline-block}",
      ".ifac-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}",
      ".ifac-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:10px 12px;min-width:0;cursor:pointer;display:grid;gap:5px;transition:border-color .18s ease,box-shadow .18s ease}",
      ".ifac-card:hover{border-color:var(--seal,#8C3A2B);box-shadow:0 2px 8px rgba(39,56,75,.08)}",
      ".ifac-card:focus-visible{outline:2px solid var(--seal,#8C3A2B);outline-offset:2px}",
      ".ifac-card.off{background:#FBF9F3;opacity:1}",
      ".ifac-ch{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}",
      ".ifac-dot{width:10px;height:10px;border-radius:3px;flex:none;display:inline-block}",
      ".ifac-name{font-size:13.5px;font-weight:700;color:var(--ink,#27384B);overflow-wrap:anywhere}",
      ".ifac-kind{font-size:11.5px;color:var(--ink-3,#7A7466)}",
      ".ifac-role{display:inline-flex;align-items:center;border:1px solid var(--line,#D8CFBB);border-radius:999px;padding:1px 7px;font-size:11px;color:var(--ink-2,#4A5560);background:#FBF9F3;white-space:nowrap}",
      ".ifac-role.gov{background:#2F6B52;border-color:#2F6B52;color:#F7F4EA}",
      ".ifac-role.co{background:#A56A2A;border-color:#A56A2A;color:#F7F4EA}",
      ".ifac-role.opp{background:#8C3A2B;border-color:#8C3A2B;color:#F7F4EA}",
      ".ifac-meta{font-size:12px;line-height:1.55;color:var(--ink-2,#4A5560);overflow-wrap:anywhere}",
      ".ifac-meta b{color:var(--ink,#27384B);font-weight:600}",
      ".ifac-mini{display:grid;grid-template-columns:minmax(0,1fr) 46px;gap:8px;align-items:center}",
      ".ifac-pct{font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".ifac-go{font-size:12px;color:var(--seal,#8C3A2B);font-weight:600;justify-self:end;white-space:nowrap;background:none;border:0;padding:0}",
      ".ifac-back{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:4px 9px;font-size:12px;background:#FBF9F3;color:var(--ink,#27384B);margin-bottom:8px}",
      ".ifac-back:hover{border-color:var(--seal,#8C3A2B)}",
      ".ifac-back:focus-visible{outline:2px solid var(--seal,#8C3A2B);outline-offset:2px}",
      "#itl-fac-heading:focus{outline:2px solid var(--seal,#8C3A2B);outline-offset:2px}",
      ".ifac-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}",
      ".ifac-stats div{background:#FBF9F3;border:1px solid var(--line-2,#EDE7D8);border-radius:8px;padding:7px 9px;min-width:0}",
      ".ifac-stats span{display:block;font-size:11px;color:var(--ink-3,#7A7466);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".ifac-stats b{display:block;font-size:14px;color:var(--ink,#27384B);font-variant-numeric:tabular-nums}",
      ".ifac-kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;font-size:12.5px;line-height:1.6}",
      ".ifac-kv div{min-width:0}.ifac-kv span{color:var(--ink-3,#7A7466);margin-right:5px}.ifac-kv b{color:var(--ink,#27384B);font-weight:600;overflow-wrap:anywhere}",
      ".ifac-list{margin:0;padding-left:18px;font-size:12.5px;line-height:1.65;color:var(--ink-2,#4A5560)}",
      ".ifac-list li{margin-bottom:2px;overflow-wrap:anywhere}",
      ".ifac-link{display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%;box-sizing:border-box;background:#FBF9F3;border:1px solid var(--line-2,#EDE7D8);border-radius:8px;padding:7px 9px;margin-bottom:5px;cursor:pointer;text-align:left;font-size:12.5px;color:var(--ink,#27384B)}",
      ".ifac-link:hover{border-color:var(--seal,#8C3A2B)}",
      ".ifac-link:focus-visible{outline:2px solid var(--seal,#8C3A2B);outline-offset:2px}",
      ".ifac-link b{font-weight:600}.ifac-link small{color:var(--ink-3,#7A7466);flex:1 1 100%;line-height:1.5}",
      ".ifac-tag{display:inline-flex;align-items:center;border-radius:999px;padding:1px 7px;font-size:11px;white-space:nowrap;border:1px solid transparent}",
      ".ifac-tag.ally{background:#E6F0EA;color:#2F6B52;border-color:#B9D2C2}",
      ".ifac-tag.coop{background:#EAF1F3;color:#2F6670;border-color:#BFD4D9}",
      ".ifac-tag.rival{background:#F4EEDD;color:#7A5A1E;border-color:#DCCB9C}",
      ".ifac-tag.hostile{background:#F6E4E0;color:#8C3A2B;border-color:#DFB8AF}",
      ".ifac-hidden{background:#FBF9F3;border:1px dashed var(--line,#D8CFBB);border-radius:10px;padding:9px 11px;font-size:12.5px;line-height:1.6;color:var(--ink-2,#4A5560)}",
      ".ifac-hidden b{color:var(--ink,#27384B)}",
      "@media(max-width:640px){.ifac-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.ifac-grid{grid-template-columns:minmax(0,1fr)}.ifac-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.ifac-kv{grid-template-columns:minmax(0,1fr)}}",
      "@media(max-width:480px){.itl-dtabs{gap:4px}.itl-dtab{padding:5px 4px;font-size:12px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- 对本国的影响（与 computeClimate 同一套伙伴权重，口径唯一） ---------------- */
  function gdpRank(I, gdp) { var r = 1; if (I.own.gdp > gdp) r++; C.forEach(function (co) { if (I.c[co.id].gdp > gdp) r++; }); return r; }
  function impact(G, I, id) {
    var co = BY[id], c = I.c[id], o = I.own, rows = [];
    var wt = S.partnerWeight(I, co), tot = S.weightTotal(I), share = tot > 0 ? wt / tot : 0;
    rows.push(["经贸权重", (share * 100).toFixed(1) + "%", share >= 0.06 ? "主要伙伴" : (share >= 0.02 ? "一般伙伴" : "次要伙伴")]);
    rows.push(["外需贡献", sgn(share * fin(c.g, 0), 2) + " 个百分点", "对方每增长 1%，按权重折进本国外需"]);
    if (c.treaties.trade) rows.push(["贸易协定", "+" + S.r2(S.treatyGain(I, id, "trade")) + "% / 年", "good"]);
    if (c.treaties.invest) rows.push(["投资合作", "+" + S.r2(S.treatyGain(I, id, "invest")) + "% / 年 · 改善外资环境", "good"]);
    if (c.treaties.tech) rows.push(["科技合作", "+" + S.r2(S.treatyGain(I, id, "tech")) + "% / 年 · 科技指数每年 +0.35", "good"]);
    if (c.treaties.energy) rows.push(["能源协议", "本国能源价格指数约 −" + S.r1(I.w.oil * 0.08) + " / 年", "good"]);
    if (co.res >= 0.04) {
      var war = c.war && c.war.status === "ongoing";
      var risk = co.res * (Math.max(0, 35 - c.rel) / 35 * (c.sanction ? 1 : 0.6) + (war ? 1.5 : 0));
      rows.push(["能源供应", risk > 0.08 ? "减供风险高（+" + Math.round(risk * 100) + "%）" : (risk > 0.02 ? "减供风险有限" : "供应稳定"), risk > 0.08 ? "bad" : ""]);
    }
    if (c.sanctionBy) rows.push(["该国制裁本国", "本国出口关税拖累 −0.5 个百分点 · 外资承压", "bad"]);
    if (c.sanction) rows.push(["本国制裁该国", "对方增速 −" + S.r1(clamp(1.5 * Math.pow(o.gdp / Math.max(1, c.gdp), 0.35), 0.3, 2.6)) + "% / 年（逐年衰减）· 本国 " + sgn(-0.08 * S.sizeF(I, c), 2) + "%", "bad"]);
    if (c.war && c.war.status === "ongoing") rows.push(["交战中", "本国 GDP 增速 −0.45% / 年 · 投资信心下降 · 民生承压", "bad"]);
    var al = S.alliesOf(I, id);
    if (al.length) rows.push(["盟友牵连", al.length + " 个盟友", "盟友与本国的关系好坏会带回该国对本国的态度"]);
    return rows;
  }
  function newsLink(G, e) {
    if (!e || !e.eventKey || !G.news || !G.news.items || !root.HX.news) return "";
    for (var i = 0; i < G.news.items.length; i++) if (G.news.items[i].eventKey === e.eventKey) return ' <a class="itl-mem" onclick="HX.news.openArticle(\'' + G.news.items[i].id + '\')">看报道 →</a>';
    return "";
  }

  function adminHtml(I, id) {
    var M = root.HX.intlModel;
    if (!M || !M.administration) return "";
    var selection = I.ui && I.ui.admin;
    var path = selection && selection.country === id ? selection.path : "";
    var view = M.administration(I, id, path) || M.administration(I, id, "");
    if (!view) return "";
    var unit = view.unit;
    function button(node, summary) {
      return '<button type="button" class="itl-btn" data-admin-path="' + node.path + '" onclick="HX.intl.selectAdmin(this.dataset.adminPath)">'
        + esc(node.name) + (summary ? '<small>' + esc(node.level + " · " + adminPop(node.pop)) + '</small>' : '') + '</button>';
    }
    function adminPop(p) {
      return p < 10000 ? p.toLocaleString("zh-CN") + " 人" : (p / 10000).toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " 万人";
    }
    function amount(v) { return v < 10000 ? v.toLocaleString("zh-CN") + " 万元" : fmtGdp(v / 10000) + "元"; }
    var facts = [["位置", unit.location], ["人口", adminPop(unit.pop)], ["地区生产总值", amount(unit.gdp)],
      ["财政收入估算", amount(unit.revenue)], ["主要产业", unit.industry], ["负责人", unit.official + " · " + unit.role],
      ["主要建筑", unit.buildings.join("、")], ["公共设施", unit.facilities.join("、")]];
    return '<section class="itl-box" id="itl-admin"><h4 id="itl-admin-heading" tabindex="-1">行政区划 · ' + esc(unit.name) + '</h4>'
      + '<nav class="itl-admin-nav" aria-label="行政区划路径">' + view.trail.slice(0, -1).map(function (node) { return button(node, false); }).join("")
      + '<span class="itl-tag" aria-current="location">' + esc(unit.level + (unit.capital && unit.depth ? " · 首都辖区" : "")) + '</span></nav>'
      + '<div class="itl-info">' + facts.map(function (item) { return '<div><span>' + esc(item[0]) + '</span><b>' + esc(item[1]) + '</b></div>'; }).join("") + '</div>'
      + (view.children.length ? '<div class="itl-admin-children" aria-label="下辖单位">' + view.children.map(function (node) { return button(node, true); }).join("") + '</div>' : '')
      + '<p class="stat-help">区划、负责人和设施为架空名录。人口与生产总值按当年国别账本分摊，财政收入按经济规模估算。</p></section>';
  }

  function facSparkSvg(vals, w, h, color, mini) {
    var W = 240, H = 46, padX = 8, padY = 7, n = (vals || []).length, pts = [];
    var v = (vals || []).map(function (x) { return clamp(fin(x, 0), 0, 100); });
    if (n === 1) pts.push([W / 2, padY + (H - padY * 2) * (1 - v[0] / 100)]);
    else for (var i = 0; i < n; i++) pts.push([padX + i * (W - padX * 2) / (n - 1), padY + (H - padY * 2) * (1 - v[i] / 100)]);
    var poly = pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    var dots = pts.map(function (p, j) {
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (j === pts.length - 1 ? 2.6 : 1.6) + '" fill="' + color + '"></circle>';
    }).join("");
    var line = pts.length >= 2 ? '<polyline fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="' + poly + '"></polyline>' : "";
    var style = mini ? "width:46px;height:24px;display:block;flex:none" : "width:100%;height:46px;display:block";
    return '<svg class="itl-spark fac-spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="' + style + '" role="img" aria-label="支持面走势">'
      + line + dots + '</svg>';
  }

  function facBarHtml(list, small) {
    var bar = list.map(function (f) { return '<i style="width:' + clamp(Math.round(f.support), 0, 100) + '%;background:' + f.color + '" title="' + esc(f.name + " " + f.support + "%") + '"></i>'; }).join("");
    if (!small) return '<div class="ifac-bar" role="img" aria-label="各派系支持面占比">' + bar + '</div>';
    return '<div class="ifac-bar" style="height:6px">' + bar + '</div>';
  }

  function facOverviewHtml(hm) {
    var order = hm.list.map(function (f) { return f.idx; });
    order.sort(function (a, b) {
      if (a === 0) return -1; if (b === 0) return 1;
      return hm.list[b].support - hm.list[a].support || a - b;
    });
    var legend = hm.list.map(function (f) {
      return '<span><i style="background:' + f.color + '"></i>' + esc(f.name) + ' ' + f.support + '%</span>';
    }).join("");
    var cards = order.map(function (idx) {
      var f = hm.list[idx];
      return '<div class="ifac-card' + (idx === 0 ? "" : " off") + '" role="button" tabindex="0" data-fac-idx="' + idx + '"'
        + ' onclick="HX.intl.selectFaction(this.dataset.facIdx)"'
        + ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();HX.intl.selectFaction(this.dataset.facIdx);}">'
        + '<div class="ifac-ch"><i class="ifac-dot" style="background:' + f.color + '"></i><span class="ifac-name">' + esc(f.name) + '</span>'
        + '<span class="ifac-role ' + f.statusCls + '">' + esc(f.status) + '</span><span class="ifac-kind">' + esc(f.kindLabel) + '</span></div>'
        + '<div class="ifac-meta">领袖 <b>' + esc(f.leader) + '</b>' + (f.deputy ? ' · 副手 ' + esc(f.deputy) : "") + '</div>'
        + '<div class="ifac-meta">对东澜：<b>' + esc(f.stance) + '</b> · ' + esc(f.doctrine) + '</div>'
        + '<div class="ifac-mini">' + facBarHtml([f], true) + facSparkSvg(f.hist, 46, 24, f.color, true) + '</div>'
        + '<div class="ifac-ch" style="justify-content:space-between"><span class="ifac-pct"><b>' + f.support + '%</b> · 影响力 ' + f.power + ' · 凝聚 ' + f.cohesion + ' · 年变 ' + (f.trend > 0 ? "+" : "") + f.trend + 'pt</span>'
        + '<span class="ifac-go">向下钻 →</span></div></div>';
    }).join("");
    return '<div class="ifac-wrap">'
      + '<div class="ifac-sum">'
      + '<div><span>派系数</span><b>' + hm.count + ' 个</b></div>'
      + '<div><span>' + (hm.co.length > 1 ? "执政联盟支持面" : "执政阵营支持面") + '</span><b>' + hm.coalitionSupport + '%</b></div>'
      + '<div><span>政治碎片化指数</span><b>' + hm.fragmentation + ' / 100</b></div>'
      + '</div>'
      + '<div class="itl-box"><h4>支持面分布 <em class="stat-help">' + esc(hm.name) + ' · ' + S.absY(hm.year) + ' 年</em></h4>'
      + facBarHtml(hm.list, false) + '<div class="ifac-legend" style="margin-top:6px">' + legend + '</div>'
      + '<div class="stat-help" style="margin-top:6px">支持面为各派在议会、官僚系统与社会舆论中的综合影响力估计，合计 100；碎片化指数越高表示权力越分散。</div></div>'
      + '<div class="itl-box"><h4>执政阵营支持面走势 <em class="stat-help">近 ' + hm.govHist.length + ' 年</em></h4>'
      + facSparkSvg(hm.govHist, 240, 46, hm.list[0].color, false)
      + '<div class="stat-help">当前 ' + hm.govSupport + '%' + (hm.govTrend ? "，较上一年" + (hm.govTrend > 0 ? "上升 " : "回落 ") + Math.abs(hm.govTrend) + " 个百分点" : "，与上一年持平") + '。点下方卡片下钻看领袖、主张、派系关系与深层研判。</div></div>'
      + '<div class="ifac-grid" aria-label="派系名录">' + cards + '</div>'
      + '<div class="stat-help">派系名录、领袖与主张为架空推演；支持面随增长、通胀、稳定度与战争逐年演化。可点卡片或按 Tab 后在卡片上按回车/空格下钻。</div>'
      + '</div>';
  }

  function facDetailHtml(hm, fd) {
    var f = fd.f;
    var links = fd.links.map(function (lk) {
      return '<button type="button" class="ifac-link" data-fac-idx="' + lk.idx + '" onclick="HX.intl.selectFaction(this.dataset.facIdx)">'
        + '<b>' + esc(lk.name) + '</b><span class="ifac-tag ' + lk.cls + '">' + esc(lk.label) + '</span>'
        + '<span class="ifac-kind">' + esc(lk.kindLabel) + ' · 支持面 ' + lk.support + '% · ' + esc(lk.status) + '</span>'
        + '<small>' + esc(lk.reason) + '</small></button>';
    }).join("");
    var demands = f.demands.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("");
    var events = fd.events.length ? fd.events.map(function (e) {
      return '<div class="itl-ev"><span class="y">' + S.absY(e.y) + ' 年 ' + fin(e.m, 1) + ' 月</span><div>' + esc(e.t) + (e.d ? '<div class="itl-sub">' + esc(e.d) + '</div>' : "") + '</div></div>';
    }).join("") : '<div class="itl-sub">年内暂无该派系的重大动态。</div>';
    var hidden = fd.hidden.ok
      ? fd.hidden.lines.map(function (x) { return '<div class="ifac-meta"><b>' + esc(x.k) + '</b>：' + esc(x.v) + '</div>'; }).join("")
      : '<div class="ifac-meta">深层研判尚未解锁：' + esc(fd.hidden.why) + '。提高职权与双边关系后可解锁。</div>';
    var kv = [
      ["领袖", f.leader], ["副手", f.deputy || "暂无公开副手"], ["类型", f.kindLabel], ["参政地位", f.status],
      ["核心路线", f.doctrine], ["对东澜立场", f.stance], ["社会基础", f.base], ["成员规模", f.membersText],
      ["势力据点", f.regions.join("、")]
    ];
    var y0 = hm.years.length ? hm.years[0] : hm.year, y1 = hm.year;
    return '<div class="ifac-wrap">'
      + '<button type="button" class="ifac-back" onclick="HX.intl.clearFaction()">← 返回派系概览</button>'
      + '<div class="ifac-ch"><i class="ifac-dot" style="background:' + f.color + '"></i><h4 id="itl-fac-heading" tabindex="-1" style="margin:0;font-size:16px;color:var(--ink,#27384B)">' + esc(f.name) + '</h4>'
      + '<span class="ifac-role ' + f.statusCls + '">' + esc(f.status) + '</span><span class="ifac-kind">' + esc(f.kindLabel) + '</span><span class="itl-tag">对东澜：' + esc(f.stance) + '</span></div>'
      + '<div class="ifac-stats">'
      + '<div><span>支持面</span><b>' + f.support + '%</b></div>'
      + '<div><span>政治影响力</span><b>' + f.power + ' / 100</b></div>'
      + '<div><span>内部凝聚力</span><b>' + f.cohesion + ' / 100</b></div>'
      + '<div><span>年度变化</span><b>' + (f.trend > 0 ? "+" : "") + f.trend + ' pt</b></div>'
      + '</div>'
      + '<div class="itl-box"><h4>支持面走势 <em class="stat-help">' + (y0 === y1 ? S.absY(y1) + " 年" : S.absY(y0) + "–" + S.absY(y1) + " 年") + '</em></h4>'
      + facSparkSvg(f.hist, 240, 46, f.color, false)
      + '<div class="stat-help">纵轴 0–100。' + (f.hist.length < 2 ? "目前只有开局一年记录，跨年后会延伸为多年走势。" : "共 " + f.hist.length + " 个年度观测点，随增长、通胀、稳定度与战争演化。") + '</div></div>'
      + '<div class="itl-box"><h4>核心档案</h4><div class="ifac-kv">' + kv.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join("") + '</div></div>'
      + '<div class="itl-box"><h4>核心主张</h4><ul class="ifac-list">' + demands + '</ul></div>'
      + '<div class="itl-box"><h4>与其他派系的关系 <em class="stat-help">按关系亲疏排序，可切换下钻</em></h4>' + (links || '<div class="itl-sub">国内没有其他派系。</div>') + '<div class="stat-help">关系由派系传统、执政联盟与当前利益计算；入阁伙伴视为盟友。</div></div>'
      + '<div class="itl-box"><h4>近期动态</h4>' + events + '</div>'
      + '<div class="ifac-hidden"><h4 style="margin:0 0 5px;font-size:13px;color:var(--ink,#27384B)">深层研判 <em class="stat-help">五层情报授权</em></h4>' + hidden + '</div>'
      + '<div class="stat-help">口径：派系支持面、关系与事件为架空国内政治推演，不映射现实国家、政党或组织。</div>'
      + '</div>';
  }

  function factionsHtml(I, id) {
    var M = root.HX.intlModel;
    if (!M || !M.factions) return "";
    var hm = M.factions(I, id);
    if (!hm) return '<div class="itl-box"><div class="itl-sub">暂无该国派系资料。</div></div>';
    var sel = I.ui && I.ui.fac;
    if (sel && sel.country === id && sel.idx !== undefined && sel.idx !== null) {
      var fd = M.factionDetail(I, id, sel.idx);
      if (fd) return facDetailHtml(hm, fd);
    }
    return facOverviewHtml(hm);
  }

  function detailHtml(G, I, id) {
    var co = BY[id], c = I.c[id]; if (!co || !c) return "";
    var st = U.statusOf(c), warOn = !!(c.war && c.war.status === "ongoing");
    var A = root.HX && root.HX.assets, cap = A && A.intlCap ? A.intlCap(co.id) : "", art = root.HX && root.HX.intlArt, X = root.HX && root.HX.extArt;
    var svgCap = !!(cap && A.byId(cap) && A.byId(cap).source === "svg"), pic = "";
    if (svgCap && !(X && X.has("cap", co.id))) {
      if (X) {
        var scr = root.G && root.G.screen;
        X.probe("cap", co.id, function (ok) { if (ok) X.rerenderIf(function () { return root.G && root.G.screen === scr; }); });
      }
      pic = art ? ('<div class="itl-cover" style="--ch:150px"><img src="' + esc(art.capitalUri(co.id)) + '" alt="' + esc(co.capital) + '"></div>') : (A && A.banner ? A.banner(cap || "intl-summit", { t: co.name, s: co.capital + " · " + st[0], h: 150 }) : "");
    } else {
      pic = A && A.banner ? A.banner(cap || "intl-summit", { t: co.name, s: co.capital + " · " + st[0], h: 150 }) : "";
    }
    var rh = c.relHist || [], d5 = rh.length > 5 ? c.rel - rh[rh.length - 6] : (rh.length > 1 ? c.rel - rh[0] : 0);
    var al = S.alliesOf(I, id).length;
    var nat = (D.NATURES && D.NATURES[co.nature]) || null, natName = nat ? nat.n : "—";
    var info = [["首都", co.capital], ["制度", co.system], ["领导人", c.lead + (c.leadSince ? "（" + S.absY(c.leadSince) + " 年起在任）" : "")], ["主要产业", co.industry], ["核心利益", co.interest], ["国家性格", natName + ((co.natureW || 1) > 1 ? "（鲜明）" : "")], ["国家特征", co.trait]];
    var stats = [["人口", fmtPop(c.pop)], ["经济总量", fmtGdp(c.gdp), "世界第 " + gdpRank(I, c.gdp) + " 位"], ["人均产出", fmtPc(c.gdp / c.pop)], ["本年增速", sgn(c.g) + "%", c.g >= 0 ? "pos" : "neg"],
      ["通胀", S.r1(c.infl) + "%"], ["政府债务率", Math.round(c.debt) + "%"], ["军力", Math.round(c.mil) + " / 100"], ["科技", Math.round(c.tech) + " / 100"],
      ["稳定度", Math.round(c.stability) + " / 100", c.stability < 35 ? "neg" : ""], ["对东澜关系", Math.round(c.rel) + " / 100", c.rel >= 60 ? "pos" : (c.rel < 35 ? "neg" : "")], ["近 " + Math.min(5, Math.max(1, rh.length)) + " 年关系变化", (d5 >= 0 ? "+" : "") + Math.round(d5), d5 > 0 ? "pos" : (d5 < 0 ? "neg" : "")], ["盟友", al + " 国"]];
    var pairs = S.pairList(I, id).slice(0, 6).map(function (p) {
      var tags = p.war ? '<span class="itl-tag war">交战 ' + (p.warYr + 1) + ' 年</span>' : (p.sanc ? '<span class="itl-tag warn">制裁</span>' : "") + (p.ally ? '<span class="itl-tag ok">盟友</span>' : "");
      return '<div class="itl-sub" style="margin-bottom:3px"><a class="itl-mem" onclick="HX.intl.select(\'' + p.id + '\')">' + esc(p.name) + '</a> <b style="color:' + relColor((p.rel + 100) / 2) + '">' + (p.rel > 0 ? "+" : "") + p.rel + '</b>' + tags + '</div>';
    }).join("") || '<div class="itl-sub">暂无显著往来记录。</div>';
    var evs = (I.log || []).filter(function (e) { return (e.related && (e.related.country === id || e.related.country2 === id)); }).slice(-4).reverse();
    var evHtml = evs.map(function (e) { return '<div class="itl-ev"><span class="y">' + S.absY(e.year) + ' 年 ' + e.month + ' 月</span><div>' + esc(e.title) + (e.sub ? '<div class="itl-sub">' + esc(e.sub) + '</div>' : "") + newsLink(G, e) + '</div></div>'; }).join("") || '<div class="itl-sub">今年暂无与该国相关的大事。</div>';
    var impRows = impact(G, I, id).map(function (r) {
      var good = r[2] === "good", bad = r[2] === "bad";
      return '<div class="itl-sub" style="display:flex;gap:8px;flex-wrap:wrap"><span style="flex:none;min-width:72px">' + esc(r[0]) + '</span><b class="' + (good ? "itl-pos" : (bad ? "itl-neg" : "")) + '">' + esc(r[1]) + '</b>' + (typeof r[2] === "string" && !good && !bad ? '<span>' + esc(r[2]) + '</span>' : "") + '</div>';
    }).join("");
    var acts = I2.ACTS.map(function (a) {
      var can = I2.canAct(G, id, a.k), cls = "itl-btn" + (a.k === "war" || a.k === "sanction" ? " war" : "");
      return can.ok ? '<button class="' + cls + '" title="' + esc(I2.actDesc(G, id, a.k)) + '" onclick="HX.intl.uiAct(\'' + id + '\',\'' + a.k + '\')">' + esc(a.n) + '（' + a.energy + ' 精力）</button>'
        : '<button class="' + cls + '" disabled title="' + esc(can.why) + '">' + esc(a.n) + ' · ' + esc(can.why) + '</button>';
    }).join("");
    var hist = (c.history || []).slice(-5).reverse().map(function (h) { return '<div class="itl-sub">' + S.absY(h.year) + ' 年 · ' + esc(h.msg) + '</div>'; }).join("");
    var dt = (I.ui && I.ui.detailTab) || "rel";
    if (dt !== "rel" && dt !== "eco" && dt !== "intel" && dt !== "admin" && dt !== "fac") dt = "rel";
    var dtabs = '<div class="itl-dtabs">' + [["rel", "关系"], ["eco", "经贸"], ["intel", "情报"], ["admin", "区划"], ["fac", "派系"]].map(function (t) {
      return '<button class="itl-dtab' + (dt === t[0] ? " on" : "") + '" onclick="HX.intl.setDetailTab(\'' + t[0] + '\')">' + t[1] + '</button>';
    }).join("") + '</div>';
    var ecoQuick = '<div class="itl-box"><h4>经贸速览</h4>'
      + '<div class="itl-sub">主要产业：' + esc(co.industry) + '</div>'
      + '<div class="itl-sub">经济总量：' + fmtGdp(c.gdp) + '（世界第 ' + gdpRank(I, c.gdp) + ' 位） · 人均 ' + fmtPc(c.gdp / c.pop) + '</div>'
      + '<div class="itl-sub">本年增速：<b class="' + (c.g >= 0 ? "itl-pos" : "itl-neg") + '">' + sgn(c.g) + '%</b> · 通胀 ' + S.r1(c.infl) + '% · 政府债务率 ' + Math.round(c.debt) + '%</div>'
      + '<div class="itl-sub">' + (co.res >= 0.1 ? "能源出口国：能源与粮食价格指数直接牵动其出口收入。" : "非能源出口国：受能源与粮食价格影响以进口成本为主。") + (co.hca ? " 属中洲经合成员，贸易与投资传导有加成。" : "") + '</div></div>';
    return '<div class="itl-detail" id="itl-detail">' + pic
      + '<div class="itl-dh">' + I2.flagHtml(co, true) + '<h3>' + esc(co.name) + '</h3>'
      + '<span class="itl-tag ' + st[1] + '">' + esc(st[0]) + '</span><span class="itl-tag">' + esc(U.tierName(co)) + '</span><span class="itl-tag">' + esc(U.contName(co)) + '</span><span class="itl-tag">' + esc(natName) + '</span>'
      + (c.bloc ? '<span class="itl-tag blk">' + esc(c.bloc === "oya" ? "环洋同盟" : "铁枢条约组织") + '</span>' : "") + (co.hca ? '<span class="itl-tag">中洲经合</span>' : "") + (co.res >= 0.1 ? '<span class="itl-tag">能源出口国</span>' : "")
      + '<button class="itl-x" onclick="HX.intl.clearSel()" title="关闭详情">收起</button></div>'
      + dtabs
      + '<div class="itl-pane' + (dt === "rel" ? " on" : "") + '" data-pane="rel">'
      + (function () {
        var X = root.HX && root.HX.extArt, leadPic = "";
        if (X) {
          if (X.has("leader", id)) leadPic = X.url("leader", id);
          else {
            X.probe("leader", id, function (ok) { if (ok) X.rerenderIf(function () { return root.G && root.G.screen === "intl"; }); });
            if (X.has("leader", id)) leadPic = X.url("leader", id);
          }
        }
        var grid = '<div class="itl-info">' + info.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join("") + '</div>';
        if (!leadPic) return grid;
        return '<div class="itl-leadbox"><img class="itl-leadimg" src="' + esc(leadPic) + '" alt="' + esc(co.name) + ' 领导人肖像" loading="lazy" onerror="this.remove()"><div style="flex:1;min-width:0">' + grid + '</div></div>';
      })()
      + '<div class="itl-stats">' + stats.map(function (x) { return '<div title="' + esc(x[2] ? String(x[2]).replace(/^(pos|neg)$/, "") : "") + '"><span>' + esc(x[0]) + '</span><b class="' + (x[2] === "pos" ? "itl-pos" : (x[2] === "neg" ? "itl-neg" : "")) + '">' + esc(x[1]) + '</b>' + (x[2] && x[2] !== "pos" && x[2] !== "neg" ? '<span style="margin-top:1px">' + esc(x[2]) + '</span>' : "") + '</div>'; }).join("") + '</div>'
      + (warOn || (c.war && c.war.status === "ceasefire") ? '<div class="itl-sub" style="margin-top:6px;color:#B03A2E"><b>' + (warOn ? "与本国交战中" : "与本国停火中") + '</b>：' + S.absY(c.war.startYear) + ' 年爆发，战果指数 ' + Math.round(fin(c.war.score, 0)) + '（≥20 可提和平条约，≤-60 将被迫停火）</div>' : "")
      + '<div class="itl-2col"><div class="itl-box"><h4>对东澜关系走势 <em class="stat-help">近 ' + rh.length + ' 年</em></h4>' + U.spark(rh, 240, 46, relColor(c.rel), 0, 100) + '<div class="stat-help">绿色 ≥60 友好 · 琥珀 35–59 一般 · 红色 &lt;35 冷淡。关系受对方立场、领导人倾向、协定、制裁与盟友牵连影响。</div></div>'
      + '<div class="itl-box"><h4>与各国关系 <em class="stat-help">按关系绝对值前 6</em></h4>' + pairs + '<div class="stat-help">数值为两国关系（−100 至 +100）。点国名切换详情。</div></div></div>'
      + '<div class="itl-box"><h4>外交事务 <em class="stat-help">你现任' + esc((root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].title) || "干部") + '（' + I2.LVL_NAME[I2._lvl(G)] + '）</em></h4><div class="itl-acts">' + acts + '</div>'
      + '<div class="stat-help" style="margin-top:8px">每项行动对同一国家每年限一次，消耗精力；按钮置灰时写明原因，悬停可见效果测算。</div>' + (hist ? '<div style="margin-top:8px"><div class="itl-sub" style="font-weight:700">交往记录</div>' + hist + '</div>' : "") + '</div>'
      + '</div>'
      + '<div class="itl-pane' + (dt === "eco" ? " on" : "") + '" data-pane="eco">'
      + ecoQuick
      + '<div class="itl-2col" style="grid-template-columns:1fr"><div class="itl-box"><h4>对本国的影响</h4>' + impRows + '<div class="stat-help">权重与「外部环境」同源：经济体量 × 关系 × 协定，洲内与中洲经合成员加成，制裁与战争折减。</div></div></div>'
      + '</div>'
      + '<div class="itl-pane' + (dt === "admin" ? " on" : "") + '" data-pane="admin">' + (dt === "admin" ? adminHtml(I, id) : "") + '</div>'
      + '<div class="itl-pane' + (dt === "intel" ? " on" : "") + '" data-pane="intel">'
      + (root.HX && root.HX.intlModel ? root.HX.intlModel.panelHtml(G, I, id) : "")
      + '<div class="itl-box" style="margin-top:8px"><h4>近期大事</h4>' + evHtml + '</div>'
      + '</div>'
      + '<div class="itl-pane' + (dt === "fac" ? " on" : "") + '" data-pane="fac">' + (dt === "fac" ? factionsHtml(I, id) : "") + '</div>'
      + '</div>';
  }

  /* ---------------- 世界概况 / 组织 / 大事记 / 外部环境 ---------------- */
  function worldView(G, I) {
    var s = U.mapSvg(G, I, I.sel), rows = [];
    CONT.forEach(function (ct) {
      var cs = C.filter(function (co) { return co.cont === ct.id; }), pop = 0, gdp = 0, rel = 0;
      cs.forEach(function (co) { var c = I.c[co.id]; pop += c.pop; gdp += c.gdp; rel += c.rel; });
      rows.push('<tr><td>' + esc(ct.n) + (ct.id === "zhong" ? '（含本国）' : "") + '</td><td>' + cs.length + '</td><td>' + fmtPop(pop + (ct.id === "zhong" ? I.own.pop : 0)) + '</td><td>' + fmtGdp(gdp + (ct.id === "zhong" ? I.own.gdp : 0)) + '</td><td>' + Math.round(rel / Math.max(1, cs.length)) + '</td></tr>');
    });
    var wars = S.activeWars(I), hot = [];
    wars.forEach(function (w) {
      var p = w.p, lead = Math.abs(p.war.score) >= 15 ? (p.war.score > 0 ? BY[w.a] : BY[w.b]) : null;
      hot.push('<div class="itl-sub" style="margin-bottom:4px"><a class="itl-mem" onclick="HX.intl.select(\'' + w.a + '\')">' + esc(BY[w.a].name) + '</a> 与 <a class="itl-mem" onclick="HX.intl.select(\'' + w.b + '\')">' + esc(BY[w.b].name) + '</a> 交战第 ' + (p.war.yr + 1) + ' 年' + (lead ? '，' + esc(lead.name) + '占优' : "，战线胶着") + ' <span class="itl-tag war">战争</span>' + (I.c[w.a].rel >= 40 && I.c[w.b].rel >= 40 ? '<span class="itl-tag mid">可斡旋</span>' : "") + '</div>');
    });
    if (I.w.shock) hot.push('<div class="itl-sub" style="margin-bottom:4px"><b class="itl-neg">' + esc(I.w.shock) + '</b>：环球经济处于危机阶段，贸易与投资收缩，预计 ' + S.absY(I.w.shockUntil) + ' 年后消退。</div>');
    C.forEach(function (co) { var c = I.c[co.id]; if (c.sanctionBy) hot.push('<div class="itl-sub" style="margin-bottom:4px"><a class="itl-mem" onclick="HX.intl.select(\'' + co.id + '\')">' + esc(co.name) + '</a> 正在对本国实施经济制裁 <span class="itl-tag warn">制裁本国</span></div>'); });
    C.forEach(function (co) { var c = I.c[co.id]; if (c.war && c.war.status === "ongoing") hot.push('<div class="itl-sub" style="margin-bottom:4px"><a class="itl-mem" onclick="HX.intl.select(\'' + co.id + '\')">' + esc(co.name) + '</a> 与本国交战中，战果指数 ' + Math.round(fin(c.war.score, 0)) + ' <span class="itl-tag war">交战</span></div>'); });
    return s + '<div class="itl-2col"><div class="itl-box"><h4>各大洲概况</h4><div class="itl-tblwrap" style="border:0"><table class="itl-sum"><tr><th>大洲</th><th class="sm">建交国</th><th>人口</th><th>经济总量</th><th class="lg">对东澜平均关系</th></tr>' + rows.join("") + '</table></div></div>'
      + '<div class="itl-box"><h4>当前热点 <em class="stat-help">战争 ' + wars.length + ' 场 · 世仇对 5 对</em></h4>' + (hot.join("") || '<div class="itl-sub">眼下没有战争或针对本国的制裁，世界大体平静。</div>') + '</div></div>';
  }
  function listView(G, I) {
    var ui = I.ui, list = U.filtered(I, ui);
    var chips = function (key, items, allLabel) {
      return '<span class="itl-bar">' + items.map(function (it) { var v = it[0], on = (ui[key] || "") === v; return '<button class="itl-chip' + (on ? " on" : "") + '" onclick="HX.intl.set' + (key === "cont" ? "Cont" : (key === "tier" ? "Tier" : "LogKind")) + '(\'' + v + '\')">' + esc(it[1]) + '</button>'; }).join("") + '</span>';
    };
    return '<div class="itl-bar">' + chips("cont", [["", "全部大洲"]].concat(CONT.map(function (c) { return [c.id, c.n]; }))) + chips("tier", [["", "全部档位"]].concat(Object.keys(U.TIERS).map(function (k) { return [k, U.TIERS[k].n]; })))
      + '<input class="itl-q" id="itl-q" placeholder="搜国名 / 首都 / 领导人" value="' + esc(ui.q || "") + '" onkeydown="if(event.key===\'Enter\')HX.intl.setQuery(this.value)" onsearch="HX.intl.setQuery(this.value)">'
      + '<button class="itl-chip" onclick="HX.intl.setQuery(document.getElementById(\'itl-q\').value)">搜索</button>' + (ui.q ? '<button class="itl-chip" onclick="HX.intl.setQuery(\'\')">清除搜索</button>' : "")
      + '<select class="itl-sel" onchange="HX.intl.setSort(this.value)">' + U.SORTS.map(function (x) { return '<option value="' + x[0] + '"' + ((ui.sort || "gdp") === x[0] ? " selected" : "") + '>按' + x[1] + '排序</option>'; }).join("") + '</select></div>'
      + '<div class="stat-help" style="margin-bottom:8px">共 ' + list.length + ' 个国家（全部 ' + C.length + ' 个建交国）。点卡片看详情。</div>'
      + (list.length ? '<div class="itl-grid">' + list.map(function (co) { return U.cardHtml(I, co, I.sel); }).join("") + '</div>' : '<div class="itl-empty">没有符合筛选条件的国家。</div>');
  }
  function orgsView(G, I) {
    return ORGS.map(function (og) {
      var st = I.orgs[og.id] || {}, mem = S.orgMembers(og, I), names = mem.filter(function (id) { return id !== "own"; });
      var lead = og.lead ? BY[og.lead] : null;
      var memHtml = og.all ? '<div class="itl-sub">本国与全部 ' + C.length + ' 个建交国</div>' : '<div class="itl-mems"><span class="itl-mem" style="cursor:default">' + I2.flagHtml({ id: "", short: "本国", flag: ["#8C3A2B"] }, false, true) + '本国</span>' + names.map(function (id) { return '<span class="itl-mem" onclick="HX.intl.select(\'' + id + '\')">' + I2.flagHtml(BY[id], false, true) + esc(BY[id].short) + '</span>'; }).join("") + '</div>';
      var tone = og.id === "oya" || og.id === "tt" ? '<div class="itl-sub">对东澜基调：' + (st.tone === 1 ? '<b class="itl-pos">缓和</b>' : (st.tone === -1 ? '<b class="itl-neg">强硬</b>' : "中性")) + '（随成员国平均关系变化）</div>' : "";
      var res = (st.res || []).length ? '<div class="itl-sub" style="margin-top:6px"><b>最近决议：</b>' + st.res.slice(-3).map(esc).join("；") + '</div>' : "";
      return '<div class="itl-org"><h3>' + esc(og.n) + ' <span class="itl-tag">' + esc(og.kind) + '</span></h3><div class="itl-sub">总部：' + esc(og.hq) + (og.lead ? ' · 主导国：<a class="itl-mem" onclick="HX.intl.select(\'' + og.lead + '\')">' + esc(lead.name) + '</a>' : "") + ' · 秘书长：' + esc(st.sec || "—") + (st.secSince !== undefined ? '（' + S.absY(st.secSince) + ' 年起）' : "") + ' · 成员 ' + mem.length + ' 方</div>'
        + '<div class="itl-sub" style="margin-top:4px">' + esc(og.d) + '</div>' + memHtml + tone + res + '</div>';
    }).join("");
  }
  var KINDS = [["", "全部"], ["war", "战争与和平"], ["sanc", "制裁"], ["dip", "外交与协定"], ["pol", "各国政局"], ["eco", "经济与危机"], ["org", "国际组织"]];
  function kindGroup(e) {
    var k = e.kind || "", cat = e.cat || "";
    if (/^(war|peace|ceasefire|clash|crisis|mediation|incident)$/.test(k)) return "war";
    if (/^(sanction|lift|retaliate)$/.test(k)) return "sanc";
    if (/^(visit|treaty|aid|thaw|alliance|minor)$/.test(k)) return "dip";
    if (/^(election|coup|succession|unrest|debt|disaster|recession)$/.test(k)) return "pol";
    if (k === "org") return "org";
    return "eco";
  }
  function logView(G, I) {
    var ui = I.ui, kf = ui.logKind || "", all = (I.log || []).slice().reverse();
    var list = kf ? all.filter(function (e) { return kindGroup(e) === kf; }) : all;
    var bars = '<div class="itl-bar">' + KINDS.map(function (k) { return '<button class="itl-chip' + (kf === k[0] ? " on" : "") + '" onclick="HX.intl.setLogKind(\'' + k[0] + '\')">' + k[1] + '</button>'; }).join("") + '</div>';
    var rows = list.slice(0, 80).map(function (e) {
      var cls = e.importance >= 3 ? "war" : (e.importance === 2 ? "mid" : "");
      var cs = [];
      if (e.related && e.related.country && BY[e.related.country]) cs.push('<a class="itl-mem" onclick="HX.intl.select(\'' + e.related.country + '\')">' + esc(BY[e.related.country].short) + '</a>');
      if (e.related && e.related.country2 && BY[e.related.country2]) cs.push('<a class="itl-mem" onclick="HX.intl.select(\'' + e.related.country2 + '\')">' + esc(BY[e.related.country2].short) + '</a>');
      return '<div class="itl-logrow"><span class="dt">' + S.absY(e.year) + ' 年 ' + e.month + ' 月</span><b>' + esc(e.title) + '</b>' + (cls ? ' <span class="itl-tag ' + cls + '">' + (e.importance >= 3 ? "重大" : "要闻") + '</span>' : "") + newsLink(G, e)
        + (e.sub ? '<div class="itl-sub">' + esc(e.sub) + '</div>' : "") + (cs.length ? '<div class="itl-sub">' + cs.join(" ") + '</div>' : "") + '</div>';
    }).join("");
    return bars + '<div class="stat-help" style="margin-bottom:8px">共 ' + all.length + ' 条（保留最近 200 条）。每条大事都由当时的世界状态触发，并反过来改写状态；重要事件同步编入新闻中心。</div>'
      + '<div class="itl-log">' + (rows || '<div class="itl-empty">这一类暂无记录。</div>') + '</div>';
  }
  function climateView(G, I) {
    var cl = I.climate, W = I.w;
    if (!cl) return '<div class="itl-box"><div class="itl-sub">年度结算后才有外部环境数据。</div></div>';
    var rows = [
      ["贸易协定收益", "+" + S.r2(cl.trade) + "%", cl.trade > 0 ? "pos" : "", "按伙伴经济体量与产业互补累计，边际递减，上限 0.9%"],
      ["投资合作收益", "+" + S.r2(cl.invest) + "%", cl.invest > 0 ? "pos" : "", "上限 0.6%"],
      ["科技合作收益", "+" + S.r2(cl.tech) + "%", cl.tech > 0 ? "pos" : "", "上限 0.6%"],
      ["制裁拖累", "−" + S.r2(cl.sancCost) + "%", cl.sancCost > 0 ? "neg" : "", "被 " + cl.sancByN + " 国制裁、本国制裁 " + cl.sancN + " 国"],
      ["战事拖累", "−" + S.r2(cl.warCost) + "%", cl.warCost > 0 ? "neg" : "", "进行中 " + cl.warN + " 场"],
      ["外需", sgn(cl.demand * 0.28, 2) + "%", cl.demand >= 0 ? "pos" : "neg", "伙伴加权增速 − 常年基准 4.4% = " + sgn(cl.demand, 2) + " 个百分点"],
      ["汇率", sgn(-(W.fx - 100) * 0.06 * 0.2, 2) + "%", W.fx <= 100 ? "pos" : "neg", "本币指数 " + S.r1(W.fx) + "（100 为常年均值，&gt;100 偏强、不利出口）"]
    ];
    var sum = rows.reduce(function (a, r) { return a + parseFloat(r[1].replace("−", "-")); }, 0);
    rows.push(["外部环境净影响", sgn(cl.net, 2) + "%", cl.net >= 0 ? "pos" : "neg", "按各省口岸与外向度打折后进入当年 GDP 增速"]);
    var hist = (I.climateHist || []).map(function (x) { return x.net; });
    return '<div class="itl-2col"><div class="itl-box"><h4>本年外部环境拆解 <em class="stat-help">' + S.absY(cl.y) + ' 年 · ' + esc(cl.phase) + '</em></h4><div class="itl-tblwrap itl-clwrap"><table class="itl-sum"><tr><th>项目</th><th>对全国 GDP 增速</th><th>口径</th></tr>'
      + rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="' + (r[2] === "pos" ? "itl-pos" : (r[2] === "neg" ? "itl-neg" : "")) + '" style="font-weight:700">' + esc(r[1]) + '</td><td class="itl-note">' + esc(r[3]) + '</td></tr>'; }).join("") + '</table></div></div>'
      + '<div class="itl-box"><h4>净影响走势 <em class="stat-help">近 ' + hist.length + ' 年</em></h4>' + U.spark(hist, 260, 60, "#8C3A2B") + '<div class="stat-help">逐年净影响（% GDP）。协定签得多、世界景气好则上行；制裁、战争与环球危机则下行。</div>'
      + '<h4 style="margin-top:10px">价格与资本流动</h4><div class="itl-cl"><div><span>能源价格指数</span><b>' + Math.round(cl.energy) + '</b>（100 为常年）→ 推高各省 CPI，能源企业受益、制造与运输承压</div>'
      + '<div><span>粮食价格指数</span><b>' + Math.round(cl.food) + '</b> → 推高食品与 CPI，农业企业受益</div>'
      + '<div><span>外资流入变化</span><b class="' + (cl.fdi >= 0 ? "itl-pos" : "itl-neg") + '">' + sgn(cl.fdi) + '%</b> → 影响各省投资</div>'
      + '<div><span>投资信心</span><b>' + cl.conf + '</b>（战争 ' + cl.warN + ' 场、全球紧张度 ' + cl.tension + '）</div>'
      + '<div><span>世界贸易增速</span><b>' + sgn(cl.gTrade) + '%</b></div><div><span>环球危机</span><b>' + esc(cl.shock || "无") + '</b></div></div></div></div>'
      + '<div class="itl-box" style="margin-top:10px"><h4>传导路径</h4><div class="itl-sub">世界各国增长、油价粮价、制裁与协定 → 折算为「外部气候」→ 经济引擎按各省口岸、企业外向度与能源企业占比差异化传导：出口量与企业订单（tradeShock）、CPI（能源与食品的输入性成本）、投资（外资与信心）、失业（外需）与 GDP 增速（净影响 × 外向度 × 0.6，单省上下限 ±3%）。同一年生效，年报「对外关系」一行同步说明。</div>'
      + '<div class="itl-acts"><button class="itl-btn" onclick="openScreen(\'economy\')">去经济企业屏 →</button><button class="itl-btn" onclick="openScreen(\'command\')">去运行总览 →</button><button class="itl-btn" onclick="HX.intl.setView(\'log\')">看国际大事记 →</button></div></div>';
  }

  function screenHtml() {
    var G = root.G; if (!G) return "";
    U.injectCss(); injectCss2();
    var I = I2.ensure(G); if (!I) return "";
    var ui = I.ui || (I.ui = { view: "world", cont: "", tier: "", q: "", sort: "gdp" });
    var st = S.worldStats(I), view = ui.view || "world", A = root.HX && root.HX.assets;
    var kpi = function (t, v, s, cls) { return '<div class="itl-kpi"><span>' + esc(t) + '</span><b class="' + (cls || "") + '">' + v + '</b><i>' + esc(s || "") + '</i></div>'; };
    var kpis = '<div class="itl-kpis">' + kpi("世界经济增长", sgn(st.gTrade) + "%", esc(st.phase) + (st.shock ? "" : " 阶段"))
      + kpi("能源价格指数", Math.round(st.oil), "粮食 " + st.food + " · 100 为常年")
      + kpi("全球紧张度", st.tension, st.tension >= 60 ? "高度紧张" : (st.tension >= 40 ? "有所升温" : "相对平稳"), st.tension >= 60 ? "itl-neg" : "")
      + kpi("进行中战事", st.wars + " 场", "国家间制裁 " + st.pairSanc + " 项 · 同盟 " + st.allies + " 对", st.wars ? "itl-neg" : "")
      + kpi("本国国际威望", Math.round(st.prestige), "协定越多、斡旋越成则越高")
      + kpi("本国经济总量", "世界第 " + st.rank + " 位", "占世界 " + st.share + "%") + '</div>';
    var tabs = '<div class="itl-tabs">' + [["world", "世界地图"], ["list", "列国"], ["table", "对比表"], ["orgs", "国际组织"], ["log", "大事记"], ["climate", "外部环境"]].map(function (t) { return '<button class="itl-tab' + (view === t[0] ? " on" : "") + '" onclick="HX.intl.setView(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join("") + '</div>';
    var body = view === "list" ? listView(G, I) : view === "table" ? U.tableHtml(I, ui) : view === "orgs" ? orgsView(G, I) : view === "log" ? logView(G, I) : view === "climate" ? climateView(G, I) : worldView(G, I);
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("国际世界", C.length + " 个建交国 · 世界经济 " + esc(st.phase) + " · 进行中战事 " + st.wars + " 场", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="itl-wrap">'
      + ((A && A.banner) ? A.banner("intl-summit", { s: "五大洲 " + C.length + " 个建交国自主演变：增长、结盟、制裁、战争与和平，并传导到本国经济", h: 150 }) : "")
      + kpis + tabs
      + (I.sel ? detailHtml(G, I, I.sel) : "")
      + body
      + '</div></div></div></div>';
  }

  function setUi(fn) { var G = root.G; if (!G) return; var I = I2.ensure(G); fn(I.ui || (I.ui = {})); try { if (typeof root.save === "function") root.save(); } catch (e) { } if (typeof root.render === "function") root.render(); }
  I2.screenHtml = screenHtml;
  I2.selectAdmin = function (path) {
    var G = root.G, M = root.HX.intlModel;
    if (!G || !M) return;
    var I = I2.ensure(G), country = I.sel;
    if (!M.administration(I, country, path)) return;
    setUi(function (ui) { ui.admin = { country: country, path: path }; });
    var heading = document.getElementById("itl-admin-heading");
    if (heading) heading.focus({ preventScroll: true });
  };
  function resetScreenScroll() { try { var sc = root.document ? root.document.querySelector(".screen") : null; if (sc) sc.scrollTop = 0; } catch (e) { } }
  function scrollDetailTop() {
    try {
      var sc = root.document ? root.document.querySelector(".screen") : null;
      var el = root.document ? root.document.getElementById("itl-detail") : null;
      if (el && sc) {
        var head = sc.querySelector(".screen-top");
        sc.scrollTop = Math.max(0, el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - ((head ? head.getBoundingClientRect().height : 0) + 8));
      } else if (sc) sc.scrollTop = 0;
    } catch (e) { }
  }
  I2.setView = function (v) { setUi(function (ui) { ui.view = v; }); resetScreenScroll(); };
  I2.setCont = function (c) { setUi(function (ui) { ui.cont = c; }); };
  I2.setTier = function (t) { setUi(function (ui) { ui.tier = t; }); };
  I2.setQuery = function (q) { setUi(function (ui) { ui.q = String(q || "").trim(); }); };
  I2.setSort = function (k) { setUi(function (ui) { ui.sort = k; if (ui.view !== "table" && ui.view !== "list") ui.view = "table"; }); };
  I2.setLogKind = function (k) { setUi(function (ui) { ui.logKind = k; }); };
  I2.clearSel = function () { var G = root.G; if (!G) return; var I = I2.ensure(G); I.sel = null; try { if (typeof root.save === "function") root.save(); } catch (e) { } if (typeof root.render === "function") root.render(); try { if (root.HX && root.HX.intl && root.HX.intl._restoreListScroll) root.HX.intl._restoreListScroll(); } catch (e) { } };
  I2.setDetailTab = function (k) { setUi(function (ui) { ui.detailTab = (k === "eco" || k === "intel" || k === "admin" || k === "fac") ? k : "rel"; }); scrollDetailTop(); };
  I2.selectFaction = function (idx) {
    var G = root.G, M = root.HX && root.HX.intlModel;
    if (!G || !M || !M.factions) return;
    var I = I2.ensure(G), country = I.sel;
    if (!country) return;
    var hm = M.factions(I, country); idx = Number(idx);
    if (!hm || !isFinite(idx) || idx < 0 || idx >= hm.list.length) return;
    setUi(function (ui) { ui.detailTab = "fac"; ui.fac = { country: country, idx: idx }; });
    var heading = document.getElementById("itl-fac-heading");
    if (heading) heading.focus({ preventScroll: true });
  };
  I2.clearFaction = function () {
    setUi(function (ui) { ui.fac = null; });
    var tab = document.querySelector(".itl-dtab.on");
    if (tab && tab.focus) tab.focus({ preventScroll: true });
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
