/* ============================================================
   HX.forecast —— 政策情景推演（V13 第十九部分）
   ------------------------------------------------------------
   对当前政策与可提请新政策做财政成本 / 目标进度 / 地区差异 / 长期风险推演，
   明确写出假设条件与不确定性区间；不把预测伪装成确定未来。
   数据来自 HX.policy 的真实台账与全国快照。
   入口：G.screen = "forecast"（运行总览 / 时代政策内可进）
   挂载：window.HX.forecast
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function wan(v) { v = fin(v, 0); if (Math.abs(v) >= 10000) return (Math.round(v / 100) / 100) + " 亿元"; return Math.round(v) + " 亿元"; }
  function n1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  var DIM_CN = { economy: "经济", finance: "财政", livelihood: "民生", petition: "信访", sentiment: "舆情", safety: "平安", environment: "生态" };

  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-fc-css")) return;
    var st = document.createElement("style");
    st.id = "hx-fc-css";
    st.textContent = [
      ".fc-wrap{max-width:1080px;margin:0 auto}",
      ".fc-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:13px 15px;margin-bottom:10px}",
      ".fc-card h3{margin:0 0 4px;font-size:15.5px;color:var(--ink,#27384B);display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}",
      ".fc-card h3 em{font-style:normal;font-weight:400;font-size:12px;color:var(--ink-3,#7A7466)}",
      ".fc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px}",
      ".fc-cell{border:1px solid var(--line-2,#EDE7D8);border-radius:8px;padding:7px 9px;background:#FBF9F3}",
      ".fc-cell span{display:block;font-size:11px;color:var(--ink-3,#7A7466)}",
      ".fc-cell b{display:block;font-size:13.5px;color:var(--ink,#27384B);margin-top:2px}",
      ".fc-cell i{display:block;font-style:normal;font-size:11px;color:var(--ink-3,#7A7466);margin-top:2px}",
      ".fc-scen{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}",
      ".fc-scen div{border:1px solid var(--line-2,#EDE7D8);border-radius:8px;padding:7px 9px;font-size:12px;line-height:1.7;color:var(--ink-2,#4A5666)}",
      ".fc-scen b{color:var(--ink,#27384B)}",
      ".fc-note{font-size:11.5px;color:var(--ink-3,#7A7466);line-height:1.7;margin-top:8px;border-top:1px dashed var(--line-2,#EDE7D8);padding-top:6px}",
      ".fc-risk{color:#8A5A22}",
      "@media(max-width:720px){.fc-grid{grid-template-columns:repeat(2,1fr)}.fc-scen{grid-template-columns:1fr}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }
  function effText(eff) {
    var out = [];
    Object.keys(eff || {}).forEach(function (k) {
      if (k === "gdpPct" || k === "popPct" || k === "debtReduce") return;
      var v = fin(eff[k], 0); if (!v) return;
      out.push((DIM_CN[k] || k) + " " + (v > 0 ? "+" : "") + n1(v));
    });
    if (eff && eff.gdpPct) out.push("GDP 额外增速 +" + n1(eff.gdpPct * 100) + "%");
    if (eff && eff.popPct) out.push("人口 +" + n1(eff.popPct * 100) + "%");
    if (eff && eff.debtReduce) out.push("债务削减 " + n1(eff.debtReduce * 100) + "%GDP");
    return out.join("、") || "以目标进度为准";
  }
  function goalTxt(g) {
    return esc(g.name) + "：任初 " + n1(g.base) + " → 目标 " + n1(g.target) + "（" + (g.delta > 0 ? "+" : "") + n1(g.delta) + "）";
  }
  function policyCard(G, p, snap) {
    var curY = fin(G.year, 0);
    var endY = fin(p.cycle && p.cycle.endYear, curY + 3);
    var remain = Math.max(0, endY - curY + 1);
    var exec = clamp(fin(p.lastExec, 0.85), 0.2, 1.2);
    var alloc = fin(p.budgetAlloc, 0);
    var spent = fin(p.spent, 0);
    var leftCost = Math.round(alloc * remain);
    var costShare = snap.rev > 0 ? (alloc / snap.rev * 100) : 0;
    var eff = p.effect || {};
    var totalTxt = [];
    Object.keys(eff).forEach(function (k) {
      if (k === "gdpPct" || k === "popPct" || k === "debtReduce") return;
      var v = fin(eff[k], 0) * exec * remain;
      if (!v) return;
      totalTxt.push((DIM_CN[k] || k) + " " + (v > 0 ? "+" : "") + n1(v) + "（" + n1(v * 0.75) + "~" + n1(v * 1.25) + "）");
    });
    var gdpTot = fin(eff.gdpPct, 0) * exec * remain * 100;
    var goals = (p.goals || []).map(goalTxt).join("；");
    var prog = (p.lastEval && p.lastEval.progressAvg !== undefined) ? Math.round(p.lastEval.progressAvg * 100) : null;
    var regional = p.regional ? Object.keys(p.regional).length : 0;
    var scen = '<div class="fc-scen">'
      + '<div><b>延续</b>：执行率 ' + Math.round(exec * 100) + '%，年预算 ' + wan(alloc) + '，剩余约 ' + wan(leftCost) + '；预期 ' + (totalTxt.length ? totalTxt.join("、") : "—") + (gdpTot ? "，GDP 累计约 " + (gdpTot >= 0 ? "+" : "") + n1(gdpTot) + "%" : "") + '</div>'
      + '<div><b>加力</b>：预算 +15% → 年预算 ' + wan(alloc * 1.15) + '，剩余约 ' + wan(leftCost * 1.15) + '，执行率按 +10% 计，效果约 +15%；财政压力同步上升</div>'
      + '<div><b>收缩</b>：预算 -20% → 年预算 ' + wan(alloc * 0.8) + '，剩余约 ' + wan(leftCost * 0.8) + '，效果约 -20%，目标达标风险上升</div>'
      + '</div>';
    return '<div class="fc-card"><h3>' + esc(p.name) + ' <em>' + esc((HX.policy.STAGE_N && HX.policy.STAGE_N[p.stage]) || p.stage) + ' · 牵头 ' + esc(p.dept || "—") + ' · 剩余 ' + remain + ' 年' + (prog !== null ? ' · 目标进度 ' + prog + '%' : '') + '</em></h3>'
      + '<div class="fc-grid">'
      + '<div class="fc-cell"><span>年度预算</span><b>' + wan(alloc) + '</b><i>占全国财政收入 ' + n1(costShare) + '%</i></div>'
      + '<div class="fc-cell"><span>累计已支出</span><b>' + wan(spent) + '</b><i>剩余年度约需 ' + wan(leftCost) + '</i></div>'
      + '<div class="fc-cell"><span>预期累计效果（区间）</span><b style="font-size:12px;line-height:1.5">' + esc(totalTxt.join("、") || "以目标进度为准") + '</b><i>' + (gdpTot ? "GDP 累计约 " + (gdpTot >= 0 ? "+" : "") + n1(gdpTot) + "%（±25%）" : "效果随执行率浮动") + '</i></div>'
      + '<div class="fc-cell"><span>执行与风险</span><b>' + Math.round(exec * 100) + '%</b><i class="fc-risk">风险系数 ' + n1(fin(p.risk, 0.35) * 100) + '% · 地区 ' + regional + ' 个</i></div>'
      + '</div>'
      + '<div class="fc-note"><b>目标：</b>' + (goals || "—") + '<br><b>主要风险：</b>' + esc((p.risks || []).join("；") || "执行偏差与财政约束") + '</div>'
      + scen
      + '<div class="fc-note">假设条件：按最近一年执行率 ' + Math.round(exec * 100) + '%、年度预算不变、无重大外部冲击、政策不中断推算；见效滞后约 ' + fin(p.lag, 1) + ' 年。实际结果受财政收支、地区执行差异与突发事件影响，区间为 ±25% 的不确定性估计。</div>'
      + '</div>';
  }
  function templateCard(G, tpl, snap) {
    var need = Math.round(fin(snap.rev, 1) * fin(tpl.rate, 0.003));
    var dur = fin(tpl.dur, 5);
    return '<div class="fc-card"><h3>' + esc(tpl.name) + ' <em>牵头 ' + esc(tpl.dept || "—") + ' · 周期约 ' + dur + ' 年 · 见效滞后 ' + fin(tpl.lag, 1) + ' 年</em></h3>'
      + '<div class="fc-grid">'
      + '<div class="fc-cell"><span>预计年度预算</span><b>' + wan(need) + '</b><i>约占财政收入 ' + n1(snap.rev > 0 ? need / snap.rev * 100 : 0) + '%</i></div>'
      + '<div class="fc-cell"><span>全周期成本</span><b>' + wan(need * dur) + '</b><i>不含超支与调整</i></div>'
      + '<div class="fc-cell"><span>主要预期效果</span><b style="font-size:12px;line-height:1.5">' + esc(effText(tpl.effect)) + '</b><i>按满执行估算</i></div>'
      + '<div class="fc-cell"><span>风险系数</span><b>' + n1(fin(tpl.risk, 0.35) * 100) + '%</b><i class="fc-risk">' + esc(tpl.side || "执行偏差") + '</i></div>'
      + '</div>'
      + '<div class="fc-note"><b>目标：</b>' + esc((tpl.goals || []).map(function (g) { return g.k === "gdp" ? "GDP " + (g.delta > 0 ? "+" : "") + g.delta + "%" : (DIM_CN[g.k] || g.k) + " " + (g.delta > 0 ? "+" : "") + g.delta; }).join("；") || "—") + ' · 需在「时代政策」中达到相应职级后提请。</div>'
      + '</div>';
  }
  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    if (!(root.HX && HX.policy && HX.policy.ensure)) return '<div class="screen"><div class="screen-in"><div class="screen-body"><div class="stat-help">政策系统尚未就绪。</div></div></div></div>';
    var P = HX.policy.ensure(G);
    var snap = HX.policy.snapshot(G);
    var term = (P.terms && P.terms.length) ? P.terms[P.terms.length - 1] : null;
    var ids = term ? (term.policies || []) : [];
    var cards = ids.map(function (id) { return P.policies[id]; }).filter(Boolean).map(function (p) { return policyCard(G, p, snap); }).join("");
    if (!cards) cards = '<div class="fc-card"><div class="stat-help">本届尚未立项任何政策。可在「时代政策」中按职级提请新增。</div></div>';
    /* 可提请新政策预演：不在实施中的模板 */
    var used = {};
    ids.forEach(function (id) { var p = P.policies[id]; if (p && (p.stage === "implementing" || p.stage === "adjusting")) used[p.tplId] = 1; });
    var tpls = [];
    try {
      var TPL = HX.policy.TPL || {};
      Object.keys(TPL).forEach(function (k) { if (!used[k] && tpls.length < 4) tpls.push(TPL[k]); });
    } catch (e) { }
    var tplHtml = tpls.map(function (t) { return templateCard(G, t, snap); }).join("");
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("政策情景推演", "财政成本 · 目标进度 · 长期风险 · 假设与不确定性", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="fc-wrap">'
      + '<div class="stat-help" style="margin-bottom:10px">当前全国财政收入 ' + wan(snap.rev) + '，GDP ' + wan(snap.gdp) + '，债务率 ' + Math.round(fin(snap.debtRatio, 0) * 100) + '%。推演只是基于既有台账的情景估计，不是承诺；每一项都列出假设条件与波动区间。</div>'
      + '<div class="sec-t">在施政策推演 <span class="pill">' + ids.length + ' 项</span></div>' + cards
      + '<div class="sec-t">可提请新政策预演 <span class="pill">按当前财力估算</span></div>' + (tplHtml || '<div class="fc-card"><div class="stat-help">暂无可预演的新政策模板。</div></div>')
      + '<div style="display:flex;gap:14px;margin-top:10px;flex-wrap:wrap">'
      + '<button class="cmd-link" onclick="openScreen(\'policy\')">进入时代政策 →</button>'
      + '<button class="cmd-link" onclick="openScreen(\'command\')">返回运行总览 →</button>'
      + '</div>'
      + '</div></div></div></div>';
  }
  HX.forecast = { screenHtml: screenHtml };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
