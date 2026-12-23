/* ============================================================
   HX.hh —— 居民家庭样本与人口迁移（V13 第九部分）
   ------------------------------------------------------------
   每个省生成 6 户可查看的普通家庭样本（按阶层分层：工薪 2 户、个体 1 户、
   事业 1 户、退休 1 户、灵活就业 1 户；成员/职业/收入/住房/教育与医疗负担/
   满意度），按年随本省经济与企业产出变化；年度计算人口吸引力并迁移。
   状态落在 G.hh：{v, lastYear, sel, prov:{name:{samples[],hist[]}}, lastMig[], hist[]}
   v=2 起每省 6 户；旧档 v=1 只抽了 3 户，读入时按同一注种子补齐到 6 户。
   挂载：window.HX.hh
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function dispYear(y) {
    try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { }
    return y;
  }
  function rng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }
  var SUR = "赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜".split("");
  var GN = ["建国", "秀兰", "志强", "桂英", "海涛", "晓梅", "国强", "玉兰", "建军", "红梅", "文斌", "小燕", "德明", "秀英", "立新", "春梅"];
  var JOBS = [{ n: "工厂工人", pay: 0.92, tier: "工薪" }, { n: "超市店员", pay: 0.78, tier: "工薪" }, { n: "个体摊主", pay: 1.18, tier: "个体" }, { n: "出租车司机", pay: 1.02, tier: "工薪" }, { n: "小学教师", pay: 1.08, tier: "事业" }, { n: "社区卫生站护士", pay: 1.0, tier: "事业" }, { n: "快递员", pay: 0.85, tier: "工薪" }, { n: "建筑工人", pay: 0.95, tier: "工薪" }, { n: "办公室文员", pay: 1.0, tier: "工薪" }, { n: "农技员", pay: 0.88, tier: "事业" }, { n: "退休职工", pay: 0.62, tier: "退休" }, { n: "家政工", pay: 0.72, tier: "工薪" }, { n: "餐馆厨师", pay: 0.94, tier: "个体" }, { n: "公交司机", pay: 0.96, tier: "工薪" }, { n: "打零工", pay: 0.66, tier: "灵活" }, { n: "摆地摊", pay: 0.76, tier: "灵活" }, { n: "跑腿代办", pay: 0.70, tier: "灵活" }];
  var HOUSING = ["老旧小区两居", "自建平房", "商品房小三居", "单位宿舍", "租住城中村", "安置房"];
  /* 分层抽样：每省 6 户各占一个阶层槽位，免得六户全抽成同一类人。
     槽位顺序固定，户号 i 与种子 |i 一一对应：旧档补户、跨年重算都不会换人。 */
  var TIER_SLOTS = ["工薪", "个体", "事业", "退休", "灵活", "工薪"];
  var TIER_ZONE = { "工薪": "居", "个体": "商", "事业": "公", "退休": "居", "灵活": "工" };
  var ZONE_LABEL = { "居": "居住区", "商": "商业区", "工": "工业区", "公": "公共服务区", "农": "农田与近郊", "水": "水域与绿地" };
  /* 分区需求对接（31.4-9，0.93.22）：家庭按阶层住进所在省的某个用地片区，片区满意度按两成并入家庭满意度 */
  function znOfProv(name) {
    var zn = root.HX && root.HX.zoneNeed;
    try { if (zn && zn.computeForProvName) return zn.computeForProvName(name); } catch (eZ) { }
    return null;
  }
  function znFill(h, zn) {
    var zInfo = null;
    if (zn && zn.zones) zn.zones.forEach(function (zz) { if (!zInfo && zz.z === h.zone) zInfo = zz; });
    if (zInfo && zInfo.n > 0) {
      h.zoneSat = Math.round(zInfo.sat * 10) / 10; h.zoneGap = zInfo.gapName; h.zoneGapVal = Math.round(zInfo.gapVal);
      return true;
    }
    h.zoneSat = null; h.zoneGap = ""; h.zoneGapVal = null;
    return false;
  }

  var HH_N = TIER_SLOTS.length;
  var JOBS_BY_TIER = {};
  JOBS.forEach(function (j) { (JOBS_BY_TIER[j.tier] = JOBS_BY_TIER[j.tier] || []).push(j); });
  function jobForTier(tier, r) {
    var pool = JOBS_BY_TIER[tier] || JOBS;
    return pool[Math.floor(r() * pool.length) % pool.length];
  }

  function rows(G) {
    try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); }
    catch (e) { return []; }
  }
  function ensure(G) {
    if (!G) return null;
    if (!G.hh || typeof G.hh !== "object") G.hh = { v: 2, lastYear: 0, sel: null, prov: {}, lastMig: [], hist: [] };
    var H = G.hh;
    if (typeof H.v !== "number") H.v = 1;
    if (!H.prov) H.prov = {};
    if (!H.lastMig) H.lastMig = [];
    if (!Array.isArray(H.hist)) H.hist = [];
    rows(G).forEach(function (r) {
      var pack = H.prov[r.name];
      if (!pack) pack = H.prov[r.name] = { samples: makeSamples(G, r), hist: [] };
      if (!Array.isArray(pack.samples)) pack.samples = [];
      /* 旧档每省只有 3 户：原有 0–2 号原样留着，按同一注种子把 3–5 号补齐 */
      if (pack.samples.length < HH_N) {
        for (var i = pack.samples.length; i < HH_N; i++) pack.samples.push(makeSampleAt(G, r, i));
      }
      /* 分区评分只在有家庭还没打过分时才算一次，平时不重复算 */
      var needZn = false;
      pack.samples.forEach(function (h) { if (!h) return; if (!h.zone) h.zone = TIER_ZONE[h.tier] || "居"; if (h.zoneSat === undefined) needZn = true; });
      if (needZn) { var zn0 = znOfProv(r.name); pack.samples.forEach(function (h) { if (h && h.zoneSat === undefined) znFill(h, zn0); }); }
      if (!Array.isArray(pack.hist)) pack.hist = [];
      recordHist(G, pack);
    });
    if (H.v < 2) H.v = 2;
    if (!H.sel) H.sel = (root.WORLD && root.WORLD.province) || (rows(G)[0] && rows(G)[0].name) || null;
    return H;
  }
  function recordHist(G, pack) {
    if (!pack || !pack.samples || !pack.samples.length) return;
    var n = pack.samples.length, inc = 0, sat = 0;
    pack.samples.forEach(function (h) { inc += fin(h.income, 0); sat += fin(h.sat, 0); });
    var item = { y: fin(G.year, 0), inc: Math.round(inc / n), sat: Math.round(sat / n) };
    if (!Array.isArray(pack.hist)) pack.hist = [];
    var last = pack.hist[pack.hist.length - 1];
    if (last && last.y === item.y) pack.hist[pack.hist.length - 1] = item;
    else pack.hist.push(item);
    if (pack.hist.length > 24) pack.hist.splice(0, pack.hist.length - 24);
  }
  function makeSampleAt(G, row, i) {
    var econ = fin(row.dims && row.dims.economy, 50), live = fin(row.dims && row.dims.livelihood, 50);
    var r = rng(fin(G.seed, 0) + "|hh|" + row.name + "|" + i);
    var sur = SUR[Math.floor(r() * SUR.length)];
    var age = 32 + Math.floor(r() * 22);
    var j0 = jobForTier(TIER_SLOTS[i % TIER_SLOTS.length], r);
    var income = Math.round((2600 + econ * 32) * j0.pay * (0.82 + r() * 0.36) + 400);
    var members = [{ role: "户主", name: sur + GN[Math.floor(r() * GN.length)], age: age, job: j0.n, tier: j0.tier }];
    if (r() < 0.85) members.push({ role: "配偶", name: SUR[Math.floor(r() * SUR.length)] + GN[Math.floor(r() * GN.length)], age: age - 2 + Math.floor(r() * 5), job: JOBS[Math.floor(r() * JOBS.length)].n });
    if (r() < 0.75) members.push({ role: "子女", name: sur + GN[Math.floor(r() * GN.length)], age: 6 + Math.floor(r() * 14), job: "在读" });
    if (r() < 0.45) members.push({ role: "老人", name: sur + GN[Math.floor(r() * GN.length)], age: 60 + Math.floor(r() * 18), job: "退休/务农" });
    if (members.length < 2) members.push({ role: "配偶", name: SUR[Math.floor(r() * SUR.length)] + GN[Math.floor(r() * GN.length)], age: age - 2 + Math.floor(r() * 5), job: JOBS[Math.floor(r() * JOBS.length)].n });
    var edu = members.some(function (m) { return m.role === "子女" && m.age >= 6 && m.age <= 22; }) ? Math.round(500 + r() * 1600) : 0;
    var med = Math.round(r() * 700 + (members.length >= 4 ? 300 : 0));
    var h = { id: "hh:" + row.name + ":" + i, prov: row.name, job: j0.n, tier: j0.tier, zone: TIER_ZONE[j0.tier] || "居", name: sur + "家", members: members, income: income, housing: HOUSING[Math.floor(r() * HOUSING.length)], area: 45 + Math.floor(r() * 75), eduBurden: edu, medBurden: med, consumption: Math.round(income * (0.55 + r() * 0.2)), note: "" };
    h.sat = satisfaction(h, live);
    return h;
  }
  function makeSamples(G, row) {
    var out = [];
    for (var i = 0; i < HH_N; i++) out.push(makeSampleAt(G, row, i));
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
      var zn = znOfProv(row.name);
      if (zn) score += (zn.totalSat - 60) * 0.12;
      scores.push({ name: row.name, score: score, pop: fin(row.pop, 0), row: row });
      avgScore += score;
      var pack = H.prov[row.name] || (H.prov[row.name] = { samples: makeSamples(G, row) });
      pack.samples.forEach(function (h) {
        var growth = clamp(g, -0.08, 0.08) + (fin(d.livelihood, 50) - 50) * 0.0008 + (r() - 0.5) * 0.02;
        h.income = Math.max(1200, Math.round(h.income * (1 + growth)));
        h.consumption = Math.round(h.income * 0.6);
        h.eduBurden = Math.round(h.eduBurden * (1 + 0.02 * r()));
        h.medBurden = Math.round(h.medBurden * (1 + 0.03 * r()));
        var baseSat = satisfaction(h, fin(d.livelihood, 50));
        h.baseSat = baseSat;
        if (!h.zone) h.zone = TIER_ZONE[h.tier] || "居";
        h.sat = znFill(h, zn) ? Math.round(clamp(baseSat * 0.8 + h.zoneSat * 0.2, 5, 98)) : baseSat;
        h.note = h.sat >= 70 ? "日子还算过得去，最大的盼头是孩子。" : (h.sat >= 50 ? "紧巴巴地过，怕的是家里有人生病。" : "账算到月底总是差一截，正琢磨着换个地方。");
        if (h.zoneSat !== null && h.zoneSat !== undefined && h.zoneSat < 48) h.note = "住在" + (ZONE_LABEL[h.zone] || h.zone) + "，" + h.zoneGap + "跟不上（" + h.zoneGapVal + " 分），日子不顺，正琢磨换个片区。";
      });
      recordHist(G, pack);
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
      ".hh-trend{margin:0 0 14px}",
      ".hh-trend-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}",
      ".hh-trend-h b{font-size:14px;color:var(--ink,#27384B)}",
      ".hh-trend-h span{font-size:11.5px;color:var(--ink-3,#5F676E)}",
      ".hh-charts{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
      ".hh-chart{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:10px 12px 8px}",
      ".hh-chart-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px}",
      ".hh-chart-top span{font-size:11.5px;color:var(--ink-3,#5F676E)}",
      ".hh-chart-val{font-size:17px;font-weight:700;color:var(--ink,#27384B);letter-spacing:-.2px}",
      ".hh-chart-val em{font-style:normal;font-size:11px;font-weight:400;color:var(--ink-3,#5F676E);margin-left:2px}",
      ".hh-chart-delta{font-size:11px;color:var(--ink-3,#5F676E);white-space:nowrap}",
      ".hh-chart-delta.up{color:#2F6B52}",
      ".hh-chart-delta.down{color:#B03A2E}",
      ".hh-chart svg{display:block;width:100%;height:auto;margin-top:6px}",
      "@media(max-width:720px){.hh-cards{grid-template-columns:1fr}.hh-charts{grid-template-columns:1fr}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }
  function card(h) {
    var mem = h.members.map(function (m) { return esc(m.role + "：" + m.name + "（" + m.age + " 岁，" + m.job + "）"); }).join("<br>");
    var col = h.sat >= 70 ? "#2F6B52" : (h.sat >= 50 ? "#A9792B" : "#B03A2E");
    return '<div class="hh-card"><h3>' + esc(h.name) + ' <span class="pill" style="font-size:11px">' + esc(h.prov) + '</span></h3>'
      + '<div class="hh-mem">' + mem + '</div>'
      + '<div class="hh-kv">'
      + '<div><span>户主饭碗</span><b>' + esc((h.job || (h.members && h.members[0] && h.members[0].job) || '') + ((h.tier || (h.members && h.members[0] && h.members[0].tier)) ? ' · ' + (h.tier || (h.members && h.members[0] && h.members[0].tier)) : '')) + '</b></div>'
      + '<div><span>家庭月收入</span><b>' + Math.round(h.income) + ' 元</b></div>'
      + '<div><span>住房</span><b>' + esc(h.housing) + ' · ' + h.area + '㎡</b></div>'
      + '<div><span>月消费</span><b>' + Math.round(h.consumption) + ' 元</b></div>'
      + '<div><span>教育 / 医疗月支出</span><b>' + Math.round(h.eduBurden) + ' / ' + Math.round(h.medBurden) + ' 元</b></div>'
      + '<div><span>居住片区</span><b>' + esc(ZONE_LABEL[h.zone] || h.zone || "居住区") + (h.zoneSat !== undefined && h.zoneSat !== null ? ' · 片区 ' + h.zoneSat + ' 分' : '') + '</b></div>'
      + '<div><span>片区最短板</span><b>' + (h.zoneGap ? esc(h.zoneGap + "（" + h.zoneGapVal + " 分）") : '—') + '</b></div>'
      + '</div>'
      + '<div class="hh-bar"><i style="width:' + h.sat + '%;background:' + col + '"></i></div>'
      + '<div class="hh-kv"><div><span>生活满意度</span><b style="color:' + col + '">' + h.sat + ' / 100</b></div></div>'
      + (h.note ? '<div class="hh-note">' + esc(h.note) + '</div>' : '')
      + (h.disasterNote ? '<div class="hh-note" style="border-left-color:#B03A2E;color:#8C3A2B">' + esc(h.disasterNote) + '</div>' : '')
      + '</div>';
  }
  function trendSvg(vals, years, col, aria) {
    var W = 320, H = 96, x0 = 38, x1 = W - 8, y0 = 10, y1 = H - 22;
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mx - mn < 1) { mx += 1; mn = Math.max(0, mn - 1); }
    var pad = (mx - mn) * 0.12; mx += pad; mn = Math.max(0, mn - pad);
    var xy = function (i, v) {
      var x = vals.length > 1 ? x0 + i * (x1 - x0) / (vals.length - 1) : (x0 + x1) / 2;
      var y = y1 - (v - mn) / (mx - mn) * (y1 - y0);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    };
    var line = "", area = "", dots = "";
    vals.forEach(function (v, i) {
      var p = xy(i, v);
      line += (i ? "L" : "M") + p[0] + "," + p[1];
      area += (i ? "L" : "M") + p[0] + "," + p[1];
      dots += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === vals.length - 1 ? 3 : 2.2) + '" fill="' + (i === vals.length - 1 ? col : "#fff") + '" stroke="' + col + '" stroke-width="1.4"/>';
    });
    var fp = xy(0, vals[0]);
    area += "L" + xy(vals.length - 1, vals[vals.length - 1])[0] + "," + y1 + "L" + fp[0] + "," + y1 + "Z";
    var grid = "", digits = (mx - mn) < 6 ? 1 : 0;
    [0, 0.5, 1].forEach(function (t) {
      var gy = Math.round((y0 + (y1 - y0) * t) * 10) / 10;
      var raw = mx - (mx - mn) * t;
      var gv = digits ? (Math.round(raw * 10) / 10).toFixed(1) : String(Math.round(raw));
      grid += '<line x1="' + x0 + '" y1="' + gy + '" x2="' + x1 + '" y2="' + gy + '" stroke="#EDE7D8" stroke-width="1"/>'
        + '<text x="' + (x0 - 5) + '" y="' + (gy + 3.2) + '" text-anchor="end" font-size="9.5" fill="#5F676E">' + gv + '</text>';
    });
    var ya = years[0], yb = years[years.length - 1];
    var one = vals.length === 1;
    var xlab = '<text x="' + (one ? ((x0 + x1) / 2).toFixed(1) : x0) + '" y="' + (H - 6) + '" text-anchor="' + (one ? "middle" : "start") + '" font-size="9.5" fill="#5F676E">' + ya + ' 年</text>';
    if (yb !== ya) xlab += '<text x="' + x1 + '" y="' + (H - 6) + '" text-anchor="end" font-size="9.5" fill="#5F676E">' + yb + ' 年</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(aria) + '" data-n="' + vals.length + '" data-first="' + ya + '" data-last="' + yb + '">'
      + grid
      + (vals.length > 1 ? '<path d="' + area + '" fill="' + col + '" fill-opacity=".1"/>' : '')
      + (vals.length > 1 ? '<path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' : '')
      + dots + xlab + '</svg>';
  }
  function deltaOf(cur, prev, pct) {
    if (prev === null || prev === undefined) return { t: "首年基线", c: "" };
    var d = cur - prev;
    if (!pct) return { t: "较上年 " + ((d > 0 ? "+" : "") + Math.round(d)) + " 点", c: d > 0 ? "up" : (d < 0 ? "down" : "") };
    var r = prev ? Math.round(d / prev * 1000) / 10 : 0;
    return { t: "较上年 " + ((r > 0 ? "+" : "") + r) + "%", c: d > 0 ? "up" : (d < 0 ? "down" : "") };
  }
  function trendHtml(pack, sel) {
    var all = (pack && Array.isArray(pack.hist)) ? pack.hist : [];
    var hs = all.slice(-12);
    if (!hs.length) return "";
    var last = hs[hs.length - 1], prev = hs.length > 1 ? hs[hs.length - 2] : null;
    var years = hs.map(function (x) { return dispYear(fin(x.y, 0)); });
    var incs = hs.map(function (x) { return fin(x.inc, 0); });
    var sats = hs.map(function (x) { return fin(x.sat, 0); });
    var di = deltaOf(last.inc, prev && prev.inc, true);
    var ds = deltaOf(last.sat, prev && prev.sat, false);
    var tail = all.length > 12 ? ("（最近 12 年，共保留 " + all.length + " 年）") : "";
    var hn = (pack && pack.samples && pack.samples.length) || HH_N;
    var span = hs.length > 1
      ? (years[0] + "—" + years[years.length - 1] + " 年" + tail + " · " + hn + " 户均值")
      : (years[0] + " 年 · 首年基线，待下一次年度结算");
    return '<div class="hh-trend"><div class="hh-trend-h"><b>' + esc(sel) + ' 家庭样本走势</b><span>' + span + '</span></div>'
      + '<div class="hh-charts">'
      + '<div class="hh-chart"><div class="hh-chart-top"><span>家庭月收入均值</span><span class="hh-chart-delta ' + di.c + '">' + di.t + '</span></div>'
      + '<div class="hh-chart-val">' + Math.round(last.inc) + '<em>元</em></div>'
      + trendSvg(incs, years, "#8C3A2B", sel + "家庭样本月收入均值走势：" + years[0] + "年" + Math.round(incs[0]) + "元，最新" + Math.round(last.inc) + "元") + '</div>'
      + '<div class="hh-chart"><div class="hh-chart-top"><span>生活满意度均值</span><span class="hh-chart-delta ' + ds.c + '">' + ds.t + '</span></div>'
      + '<div class="hh-chart-val">' + Math.round(last.sat) + '<em>/ 100</em></div>'
      + trendSvg(sats, years, "#2F6B52", sel + "家庭样本生活满意度均值走势：" + years[0] + "年" + Math.round(sats[0]) + "分，最新" + Math.round(last.sat) + "分") + '</div>'
      + '</div></div>';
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
    var trend = pack ? trendHtml(pack, sel) : "";
    var mig = H.lastMig && H.lastMig.year ? ('<div class="sec-t">最近年度人口流动 <span class="pill">' + H.lastMig.year + ' 年</span></div>'
      + '<div class="hh-kv" style="grid-template-columns:1fr 1fr;gap:12px">'
      + '<div><span>净流入居前</span><b style="font-weight:400;font-size:12.5px;line-height:1.8">' + (H.lastMig.gain.length ? H.lastMig.gain.map(function (x) { return esc(x.name) + " +" + x.n + " 万"; }).join("<br>") : "—") + '</b></div>'
      + '<div><span>净流出居前</span><b style="font-weight:400;font-size:12.5px;line-height:1.8">' + (H.lastMig.lose.length ? H.lastMig.lose.map(function (x) { return esc(x.name) + " " + x.n + " 万"; }).join("<br>") : "—") + '</b></div></div>') : "";
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("居民家庭", "普通人的账本 · 样本随经济与民生逐年变化", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="hh-wrap">'
      + ((root.HX && root.HX.assets && root.HX.assets.banner) ? root.HX.assets.banner("hh-life", { h: 170 }) : "")
      + '<div class="stat-help" style="margin-bottom:8px">每省 6 户家庭样本（按阶层分层：工薪 2 户、个体 1 户、事业 1 户、退休 1 户、灵活就业 1 户）：收入随本省企业产出与民生状况逐年变动；满意度由收入扣除教育、医疗与基本消费后的余量决定。人口每年按地区吸引力净流入或净流出。</div>'
      + '<div class="hh-picks">' + picks + '</div>'
      + trend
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
