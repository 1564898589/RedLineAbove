/* ============================================================
   HX.hh —— 居民家庭样本与人口迁移（V13 第九部分）
   ------------------------------------------------------------
   每个省生成 3 户可查看的普通家庭样本（成员/职业/收入/住房/教育与医疗负担/
   满意度），按年随本省经济与企业产出变化；年度计算人口吸引力并迁移。
   状态落在 G.hh：{v, lastYear, sel, prov:{name:{samples[]}}, lastMig[], hist[]}
   挂载：window.HX.hh
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function rng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }
  var SUR = "赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜".split("");
  var GN = ["建国", "秀兰", "志强", "桂英", "海涛", "晓梅", "国强", "玉兰", "建军", "红梅", "文斌", "小燕", "德明", "秀英", "立新", "春梅"];
  var JOBS = ["工厂工人", "超市店员", "个体摊主", "出租车司机", "小学教师", "社区卫生站护士", "快递员", "建筑工人", "办公室文员", "农技员", "退休职工", "家政工", "餐馆厨师", "公交司机"];
  var HOUSING = ["老旧小区两居", "自建平房", "商品房小三居", "单位宿舍", "租住城中村", "安置房"];

  function rows(G) {
    try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); }
    catch (e) { return []; }
  }
  function ensure(G) {
    if (!G) return null;
    if (!G.hh || typeof G.hh !== "object") G.hh = { v: 1, lastYear: 0, sel: null, prov: {}, lastMig: [], hist: [] };
    var H = G.hh;
    if (!H.prov) H.prov = {};
    if (!H.lastMig) H.lastMig = [];
    if (!Array.isArray(H.hist)) H.hist = [];
    rows(G).forEach(function (r) { if (!H.prov[r.name]) H.prov[r.name] = { samples: makeSamples(G, r) }; });
    if (!H.sel) H.sel = (root.WORLD && root.WORLD.province) || (rows(G)[0] && rows(G)[0].name) || null;
    return H;
  }
  function makeSamples(G, row) {
    var out = [], econ = fin(row.dims && row.dims.economy, 50), live = fin(row.dims && row.dims.livelihood, 50);
    for (var i = 0; i < 3; i++) {
      var r = rng(fin(G.seed, 0) + "|hh|" + row.name + "|" + i);
      var sur = SUR[Math.floor(r() * SUR.length)];
      var age = 32 + Math.floor(r() * 22);
      var income = Math.round(2600 + econ * 32 + r() * 2600);
      var members = [{ role: "户主", name: sur + GN[Math.floor(r() * GN.length)], age: age, job: JOBS[Math.floor(r() * JOBS.length)] }];
      if (r() < 0.85) members.push({ role: "配偶", name: SUR[Math.floor(r() * SUR.length)] + GN[Math.floor(r() * GN.length)], age: age - 2 + Math.floor(r() * 5), job: JOBS[Math.floor(r() * JOBS.length)] });
      if (r() < 0.75) members.push({ role: "子女", name: sur + GN[Math.floor(r() * GN.length)], age: 6 + Math.floor(r() * 14), job: "在读" });
      if (r() < 0.45) members.push({ role: "老人", name: sur + GN[Math.floor(r() * GN.length)], age: 60 + Math.floor(r() * 18), job: "退休/务农" });
      if (members.length < 2) members.push({ role: "配偶", name: SUR[Math.floor(r() * SUR.length)] + GN[Math.floor(r() * GN.length)], age: age - 2 + Math.floor(r() * 5), job: JOBS[Math.floor(r() * JOBS.length)] });
      var edu = members.some(function (m) { return m.role === "子女" && m.age >= 6 && m.age <= 22; }) ? Math.round(500 + r() * 1600) : 0;
      var med = Math.round(r() * 700 + (members.length >= 4 ? 300 : 0));
      var h = { id: "hh:" + row.name + ":" + i, prov: row.name, name: sur + "家", members: members, income: income, housing: HOUSING[Math.floor(r() * HOUSING.length)], area: 45 + Math.floor(r() * 75), eduBurden: edu, medBurden: med, consumption: Math.round(income * (0.55 + r() * 0.2)), note: "" };
      h.sat = satisfaction(h, live);
      out.push(h);
    }
    return out;
  }
  function satisfaction(h, live) {
    var disp = h.income - h.eduBurden - h.medBurden - Math.round(h.consumption * 0.35);
    var s = 42 + (disp / Math.max(1, h.income)) * 30 + (live - 50) * 0.4;
    return Math.round(clamp(s, 5, 98));
  }
  function yearTick(G, reports) {
    var H = ensure(G); if (!H) return;
    var year = fin(G.year, 0);
    if (H.lastYear === year) return;
    H.lastYear = year;
    var rs = rows(G); if (!rs.length) return;
    var r = rng(fin(G.seed, 0) + "|hhY|" + year);
    var avgScore = 0, scores = [];
    rs.forEach(function (row) {
      var d = row.dims || {};
      var g = fin(row.ledger && row.ledger.outputGrowth, 0);
      var score = fin(d.economy, 50) * 0.38 + fin(d.livelihood, 50) * 0.32 + fin(d.safety, 50) * 0.12 + fin(d.environment, 50) * 0.10 + clamp(g * 100, -10, 10) * 0.8;
      scores.push({ name: row.name, score: score, pop: fin(row.pop, 0), row: row });
      avgScore += score;
      var pack = H.prov[row.name] || (H.prov[row.name] = { samples: makeSamples(G, row) });
      pack.samples.forEach(function (h) {
        var growth = clamp(g, -0.08, 0.08) + (fin(d.livelihood, 50) - 50) * 0.0008 + (r() - 0.5) * 0.02;
        h.income = Math.max(1200, Math.round(h.income * (1 + growth)));
        h.consumption = Math.round(h.income * 0.6);
        h.eduBurden = Math.round(h.eduBurden * (1 + 0.02 * r()));
        h.medBurden = Math.round(h.medBurden * (1 + 0.03 * r()));
        h.sat = satisfaction(h, fin(d.livelihood, 50));
        h.note = h.sat >= 70 ? "日子还算过得去，最大的盼头是孩子。" : (h.sat >= 50 ? "紧巴巴地过，怕的是家里有人生病。" : "账算到月底总是差一截，正琢磨着换个地方。");
      });
    });
    avgScore /= scores.length;
    /* 人口迁移：吸引力高于均值者净流入，低于均值者净流出 */
    scores.forEach(function (s) {
      var dev = s.score - avgScore;
      var rate = clamp(dev * 0.0012 + (r() - 0.5) * 0.002, -0.012, 0.012);
      var delta = s.pop * rate;
      s.row.pop = Math.max(50, Math.round((fin(s.row.pop, 0) + delta) * 10) / 10);
      s.delta = Math.round(delta * 10) / 10;
    });
    scores.sort(function (a, b) { return b.delta - a.delta; });
    var gain = scores.filter(function (x) { return x.delta > 0; }).slice(0, 3);
    var lose = scores.filter(function (x) { return x.delta < 0; }).slice(-3).reverse();
    H.lastMig = { year: year, gain: gain.map(function (x) { return { name: x.name, n: x.delta }; }), lose: lose.map(function (x) { return { name: x.name, n: x.delta }; }) };
    H.hist.push({ y: year, gain: H.lastMig.gain, lose: H.lastMig.lose });
    if (H.hist.length > 20) H.hist.splice(0, H.hist.length - 20);
    if (reports && reports.push) {
      var t = "人口流动：";
      t += gain.length ? ("净流入居前 " + gain.map(function (x) { return x.name + "（+" + x.delta + " 万）"; }).join("、")) : "无明显净流入地区";
      t += "；" + (lose.length ? ("净流出居前 " + lose.map(function (x) { return x.name + "（" + x.delta + " 万）"; }).join("、")) : "无明显净流出地区") + "。";
      reports.push(t);
    }
  }

  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-hh-css")) return;
    var st = document.createElement("style");
    st.id = "hx-hh-css";
    st.textContent = [
      ".hh-wrap{max-width:1060px;margin:0 auto}",
      ".hh-picks{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}",
      ".hh-pick{all:unset;cursor:pointer;padding:4px 10px;border-radius:16px;font-size:12.5px;border:1px solid var(--line,#D8CFBB);background:#fff;color:var(--ink-2,#4A5666)}",
      ".hh-pick.on{background:var(--seal,#8C3A2B);color:#fff;border-color:var(--seal,#8C3A2B)}",
      ".hh-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}",
      ".hh-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 13px}",
      ".hh-card h3{margin:0 0 4px;font-size:15px;color:var(--ink,#27384B)}",
      ".hh-kv{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-top:8px;font-size:12px}",
      ".hh-kv span{display:block;color:var(--ink-3,#7A7466);font-size:11px}",
      ".hh-kv b{font-size:13px;color:var(--ink,#27384B)}",
      ".hh-mem{font-size:12px;line-height:1.8;color:var(--ink-2,#4A5666);margin-top:6px}",
      ".hh-note{font-size:12px;line-height:1.7;color:#6B5A3E;margin-top:8px;border-left:2px solid #D8CFBB;padding-left:8px}",
      ".hh-bar{height:6px;border-radius:3px;background:#EDE7D8;overflow:hidden;margin-top:6px}",
      ".hh-bar i{display:block;height:100%}",
      "@media(max-width:720px){.hh-cards{grid-template-columns:1fr}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }
  function card(h) {
    var mem = h.members.map(function (m) { return esc(m.role + "：" + m.name + "（" + m.age + " 岁，" + m.job + "）"); }).join("<br>");
    var col = h.sat >= 70 ? "#2F6B52" : (h.sat >= 50 ? "#A9792B" : "#B03A2E");
    return '<div class="hh-card"><h3>' + esc(h.name) + ' <span class="pill" style="font-size:11px">' + esc(h.prov) + '</span></h3>'
      + '<div class="hh-mem">' + mem + '</div>'
      + '<div class="hh-kv">'
      + '<div><span>家庭月收入</span><b>' + Math.round(h.income) + ' 元</b></div>'
      + '<div><span>住房</span><b>' + esc(h.housing) + ' · ' + h.area + '㎡</b></div>'
      + '<div><span>月消费</span><b>' + Math.round(h.consumption) + ' 元</b></div>'
      + '<div><span>教育 / 医疗月支出</span><b>' + Math.round(h.eduBurden) + ' / ' + Math.round(h.medBurden) + ' 元</b></div>'
      + '</div>'
      + '<div class="hh-bar"><i style="width:' + h.sat + '%;background:' + col + '"></i></div>'
      + '<div class="hh-kv"><div><span>生活满意度</span><b style="color:' + col + '">' + h.sat + ' / 100</b></div></div>'
      + (h.note ? '<div class="hh-note">' + esc(h.note) + '</div>' : '')
      + (h.disasterNote ? '<div class="hh-note" style="border-left-color:#B03A2E;color:#8C3A2B">' + esc(h.disasterNote) + '</div>' : '')
      + '</div>';
  }
  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    var H = ensure(G);
    var rs = rows(G);
    var sel = H.sel || (rs[0] && rs[0].name);
    var picks = rs.map(function (r) { return '<button class="hh-pick' + (r.name === sel ? " on" : "") + '" onclick="HX.hh.select(\'' + esc(r.name) + '\')">' + esc(r.name) + '</button>'; }).join("");
    var pack = H.prov[sel];
    var cards = pack ? pack.samples.map(card).join("") : '<div class="stat-help">暂无样本。</div>';
    var mig = H.lastMig && H.lastMig.year ? ('<div class="sec-t">最近年度人口流动 <span class="pill">' + H.lastMig.year + ' 年</span></div>'
      + '<div class="hh-kv" style="grid-template-columns:1fr 1fr;gap:12px">'
      + '<div><span>净流入居前</span><b style="font-weight:400;font-size:12.5px;line-height:1.8">' + (H.lastMig.gain.length ? H.lastMig.gain.map(function (x) { return esc(x.name) + " +" + x.n + " 万"; }).join("<br>") : "—") + '</b></div>'
      + '<div><span>净流出居前</span><b style="font-weight:400;font-size:12.5px;line-height:1.8">' + (H.lastMig.lose.length ? H.lastMig.lose.map(function (x) { return esc(x.name) + " " + x.n + " 万"; }).join("<br>") : "—") + '</b></div></div>') : "";
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("居民家庭", "普通人的账本 · 样本随经济与民生逐年变化", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="hh-wrap">'
      + ((root.HX && root.HX.assets && root.HX.assets.banner) ? root.HX.assets.banner("hh-life", { h: 170 }) : "")
      + '<div class="stat-help" style="margin-bottom:8px">每省 3 户家庭样本：收入随本省企业产出与民生状况逐年变动；满意度由收入扣除教育、医疗与基本消费后的余量决定。人口每年按地区吸引力净流入或净流出。</div>'
      + '<div class="hh-picks">' + picks + '</div>'
      + '<div class="hh-cards">' + cards + '</div>'
      + mig
      + '</div></div></div></div>';
  }
  function select(name) {
    var G = root.G; if (!G) return;
    var H = ensure(G); H.sel = name;
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }
  HX.hh = { ensure: ensure, yearTick: yearTick, screenHtml: screenHtml, select: select };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
