/* ============================================================
   HX.intlUI —— 国际世界界面（公共部分）：样式 / 格式化 / 世界地图 / 列国 / 对比表
   ------------------------------------------------------------
   承载 33 国：世界地图（节点按经济体量取半径、按对东澜关系着色、战争与世仇连线）、
   列国卡片（洲 / 档位 / 搜索 / 排序）、对比表（可排序、可横向滚动）。
   所有数字来自 HX.intlSim 的同一份状态；国家详情在 intl_detail.js。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var S = HX.intlSim, D = HX.intlData, C = S.C, BY = S.BY, CONT = D.CONTINENTS, TIERS = D.TIERS;
  var U = HX.intlUI = HX.intlUI || {};
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function trim0(s) { return String(s).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1"); }
  U.fin = fin; U.clamp = clamp; U.esc = esc; U.C = C; U.BY = BY; U.CONT = CONT; U.TIERS = TIERS;

  function fmtPop(v) { v = fin(v, 0); if (v >= 100000) return trim0((v / 10000).toFixed(2)) + " 亿"; if (v >= 10000) return trim0((v / 10000).toFixed(2)) + " 亿"; return Math.round(v) + " 万"; }
  function fmtGdp(v) { v = fin(v, 0); if (v >= 100000) return trim0((v / 10000).toFixed(1)) + " 万亿"; if (v >= 10000) return trim0((v / 10000).toFixed(2)) + " 万亿"; return Math.round(v).toLocaleString("en-US") + " 亿"; }
  function fmtPc(v) { return fin(v, 0).toFixed(2) + " 万"; }
  function num(v) { return Math.round(fin(v, 0)).toLocaleString("en-US"); }
  function sgn(v, d) { v = fin(v, 0); return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(d === undefined ? 1 : d); }
  U.fmtPop = fmtPop; U.fmtGdp = fmtGdp; U.fmtPc = fmtPc; U.num = num; U.sgn = sgn;
  U.contName = function (co) { for (var i = 0; i < CONT.length; i++) if (CONT[i].id === co.cont) return CONT[i].n; return co.cont; };
  U.tierName = function (co) { return (TIERS[co.tier] || {}).n || co.tier; };
  function relColor(v) { return v >= 60 ? "#2F6B52" : (v >= 35 ? "#A9792B" : "#B03A2E"); }
  U.relColor = relColor;
  function relWord(v) { return v >= 60 ? "友好" : (v >= 35 ? "一般" : "冷淡"); }
  function statusOf(c) {
    if (c.war && c.war.status === "ongoing") return ["交战", "war"];
    if (c.war && c.war.status === "ceasefire") return ["停火", "war"];
    if (c.sanctionBy && c.sanction) return ["互裁", "war"];
    if (c.sanctionBy) return ["制裁本国", "warn"];
    if (c.sanction) return ["受本国制裁", "warn"];
    if (c.rel >= 60) return ["友好", "ok"];
    if (c.rel >= 35) return ["一般", "mid"];
    return ["冷淡", "war"];
  }
  U.statusOf = statusOf; U.relWord = relWord;
  U.spark = function (vals, w, h, color, lo, hi) {
    if (!vals || vals.length < 2) return '<svg class="itl-spark" viewBox="0 0 ' + w + ' ' + h + '"><text x="' + (w / 2) + '" y="' + (h / 2 + 4) + '" text-anchor="middle" font-size="11" fill="#9A9385">暂无走势</text></svg>';
    var mn = lo !== undefined ? lo : Math.min.apply(null, vals), mx = hi !== undefined ? hi : Math.max.apply(null, vals);
    if (mx - mn < 1e-6) { mx = mn + 1; }
    var pts = vals.map(function (v, i) { var x = 2 + i * (w - 4) / (vals.length - 1), y = h - 3 - (v - mn) / (mx - mn) * (h - 6); return x.toFixed(1) + "," + y.toFixed(1); });
    return '<svg class="itl-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><polyline fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="' + pts.join(" ") + '"/></svg>';
  };
  U.cover = function (co, h) {
    var A = root.HX && root.HX.assets, art = root.HX && root.HX.intlArt, X = root.HX && root.HX.extArt, cap = A && A.intlCap ? A.intlCap(co.id) : "";
    var src = "", isJpg = false;
    if (cap && X && X.has("cap", co.id)) { src = X.url("cap", co.id); isJpg = true; }
    else {
      if (cap && A.byId(cap) && A.byId(cap).source === "svg" && X) {
        var scr = root.G && root.G.screen;
        X.probe("cap", co.id, function (ok) { if (ok) X.rerenderIf(function () { return root.G && root.G.screen === scr; }); });
      }
      if (cap && A.byId(cap) && A.byId(cap).source === "svg" && art) src = art.capitalUri(co.id);
      else if (cap) src = A.url(cap);
    }
    return '<div class="itl-cover" style="--ch:' + (h || 96) + 'px">' + (src ? '<img src="' + esc(src) + '" alt="' + esc(co.capital) + '" loading="lazy" decoding="async" onerror="' + (isJpg ? "HX.assets.capErr(this,'" + esc(co.id) + "')" : "this.remove()") + '">' : "")
      + '<span class="itl-cover-tag">' + esc(co.capital) + ' · ' + esc(U.contName(co)) + '</span></div>';
  };

  /* ---------------- 样式（一次注入；390px 单列、桌面多列） ---------------- */
  U.injectCss = function () {
    if (typeof document === "undefined" || document.getElementById("hx-intl-css")) return;
    var st = document.createElement("style");
    st.id = "hx-intl-css";
    st.textContent = [
      ".itl-wrap{max-width:1180px;margin:0 auto;width:100%;min-width:0}",
      ".itl-flag{position:relative;width:44px;height:28px;border-radius:4px;overflow:hidden;display:inline-block;flex:none;border:1px solid rgba(0,0,0,.18);vertical-align:middle;background:#EEE}",
      ".itl-flag .itl-fsvg,.itl-flag svg{display:block;width:100%;height:100%}",
      ".itl-flag img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block}",
      ".itl-flag.lg{width:64px;height:40px;border-radius:5px}",
      ".itl-flag.sm{width:26px;height:17px;border-radius:3px}",
      ".itl-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin:0 0 12px}",
      ".itl-kpi{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:8px 10px;min-width:0}",
      ".itl-kpi span{display:block;font-size:11.5px;color:var(--ink-3,#7A7466);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".itl-kpi b{display:block;font-size:16px;color:var(--ink,#27384B);margin-top:2px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".itl-kpi i{display:block;font-style:normal;font-size:11px;line-height:1.45;color:var(--ink-3,#7A7466);overflow-wrap:anywhere}",
      ".itl-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px;padding-bottom:2px;-webkit-overflow-scrolling:touch}",
      ".itl-tab{all:unset;flex:none;cursor:pointer;border:1px solid var(--line,#D8CFBB);border-radius:999px;padding:5px 12px;font-size:12.5px;background:#FBF9F3;color:var(--ink,#27384B);white-space:nowrap}",
      ".itl-tab.on{background:#8C3A2B;border-color:#8C3A2B;color:#fff}",
      ".itl-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px}",
      ".itl-chip{all:unset;cursor:pointer;display:inline-block;font-size:11.5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line,#D8CFBB);background:#FBF9F3;color:var(--ink,#27384B);white-space:nowrap}",
      ".itl-chip.on{background:#2E4A6B;border-color:#2E4A6B;color:#fff}",
      ".itl-q{flex:1 1 140px;min-width:0;border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:5px 9px;font-size:12.5px;background:#fff;color:var(--ink,#27384B)}",
      ".itl-sel{border:1px solid var(--line,#D8CFBB);border-radius:8px;padding:5px 8px;font-size:12.5px;background:#fff;color:var(--ink,#27384B);max-width:100%}",
      ".itl-map{display:block;width:100%;height:auto;background:#D9E6EA;border-radius:12px;border:1px solid var(--line,#D8CFBB)}",
      ".itl-map .nd{cursor:pointer;transition:opacity .12s}",
      ".itl-map .nd:hover{opacity:.82}",
      ".itl-map .lb{font-size:11px;fill:#27384B;paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round;font-weight:600;pointer-events:none}",
      ".itl-map .cl{font-size:12px;fill:#7A6F5C;letter-spacing:.2em;pointer-events:none}",
      ".itl-leg{display:flex;flex-wrap:wrap;gap:10px;font-size:11.5px;color:var(--ink-3,#7A7466);margin:8px 2px 0}",
      ".itl-leg i{display:inline-block;width:10px;height:10px;border-radius:50%;vertical-align:-1px;margin-right:4px}",
      ".itl-leg i.itl-star{background:#E8C56A;border:1.5px solid #27384B;border-radius:0;clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);box-sizing:border-box}",
      ".itl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:10px}",
      ".itl-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 13px;cursor:pointer;transition:border-color .15s;min-width:0}",
      ".itl-card:hover{border-color:var(--seal,#8C3A2B)}",
      ".itl-card.on{border-color:var(--seal,#8C3A2B);box-shadow:0 0 0 2px rgba(140,58,43,.14)}",
      ".itl-cover{position:relative;height:var(--ch,96px);margin:-12px -13px 10px;overflow:hidden;background:#E7E2D6}",
      ".itl-cover img{width:100%;height:100%;object-fit:cover;display:block}",
      ".itl-cover-tag{position:absolute;left:8px;bottom:6px;font-size:10.5px;color:#F6F2E7;background:rgba(16,24,34,.6);padding:1px 7px;border-radius:10px;letter-spacing:.04em;max-width:calc(100% - 16px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".itl-card-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
      ".itl-name{font-size:15px;font-weight:700;color:var(--ink,#27384B)}",
      ".itl-sub{font-size:11.5px;color:var(--ink-3,#7A7466);line-height:1.55;overflow-wrap:anywhere}",
      ".itl-relbar{height:6px;border-radius:3px;background:#EDE7D8;margin:8px 0 4px;overflow:hidden}",
      ".itl-relbar i{display:block;height:100%}",
      ".itl-kv{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-top:8px;font-size:11.5px}",
      ".itl-kv span{display:block;color:var(--ink-3,#7A7466);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".itl-kv b{display:block;font-size:13px;line-height:1.3;color:var(--ink,#27384B);font-variant-numeric:tabular-nums}",
      ".itl-tag{display:inline-block;font-size:10.5px;padding:1px 6px;border-radius:8px;margin-left:4px;background:#EDE7D8;color:#5A5346;white-space:nowrap}",
      ".itl-tag.war{background:#F6E4E1;color:#B03A2E}.itl-tag.ok{background:#E5F0EA;color:#2F6B52}.itl-tag.mid{background:#F6EEDB;color:#8A6A1E}.itl-tag.warn{background:#F6E4E1;color:#8C3A2B}.itl-tag.blk{background:#E7EEF6;color:#2E4A6B}",
      ".itl-tblwrap{overflow-x:auto;border:1px solid var(--line,#D8CFBB);border-radius:12px;background:#fff;-webkit-overflow-scrolling:touch}",
      ".itl-table{border-collapse:collapse;width:100%;min-width:1040px;font-size:12px}",
      ".itl-table th,.itl-table td{padding:7px 9px;border-bottom:1px solid var(--line-2,#EDE7D8);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}",
      ".itl-table th{background:#F6F2E7;color:var(--ink-3,#7A7466);font-weight:600;position:sticky;top:0;cursor:pointer}",
      ".itl-table th.l,.itl-table td.l{text-align:left}",
      ".itl-table td.l{overflow:hidden;text-overflow:ellipsis;max-width:190px}",
      ".itl-table tr.own td{background:#FBF3E6;font-weight:600}",
      ".itl-table tbody tr:hover td{background:#FBF9F3}",
      ".itl-spark{width:100%;height:46px;display:block}",
      ".itl-empty{padding:16px;text-align:center;color:var(--ink-3,#7A7466);font-size:12.5px}",
      ".sec-t{margin:16px 0 8px}",
      "@media(max-width:900px){.itl-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}",
      "@media(max-width:640px){.itl-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.itl-kpi b{font-size:14.5px}.itl-grid{grid-template-columns:1fr}.itl-kv b{font-size:12.5px}"
        + ".itl-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;overflow:visible}.itl-tab{text-align:center;padding:6px 4px;font-size:12.5px}"
        + ".itl-table{min-width:0;font-size:11.5px}.itl-table th,.itl-table td{padding:6px 5px}.itl-table th{white-space:normal;text-align:center}.itl-table td.l{max-width:118px}"
        + ".itl-table .m2{display:none}.itl-map .lb{font-size:17px;stroke-width:4px}.itl-map .cl{font-size:17px;letter-spacing:.3em}.itl-map{border-radius:10px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  };

  /* ---------------- 世界地图 ---------------- */
  /* 桌面：1000×560 横版；≤640px 紧凑纵版（640×940）：东洲整体下移，标签按屏幕物理字号放大，保证手机上可读可点 */
  var LABEL_AT = { zhong: [270, 425], bei: [300, 112], xi: [150, 240], nan: [515, 470], dong: [860, 150] };
  var LABEL_CP = { dong: [790, 255] };
  var DX = { x: -380, y: 380 };
  function isCompact() { try { return (root.innerWidth || 1280) <= 640; } catch (e) { return false; } }
  function nodeR(gdp, cp) { return Math.max(cp ? 8 : 6, 6 + 28 * Math.pow(clamp(gdp / 812000, 0.0005, 1), 0.8)); }
  function starPts(cx, cy, ro, ri) {
    var p = [];
    for (var i = 0; i < 10; i++) { var ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : ro; p.push((cx + rr * Math.cos(ang)).toFixed(1) + ',' + (cy + rr * Math.sin(ang)).toFixed(1)); }
    return p.join(' ');
  }
  U.mapSvg = function (G, I, sel) {
    /* 0.26.0 起世界地图改用 HX.worldMap（五大洲 + 34 国疆域）；旧气泡图仅作兜底 */
    if (HX.worldMap && HX.worldMap.svg) return HX.worldMap.svg(G, I, sel);
    var cp = isCompact(), fs = cp ? 13 : 11;
    var pos = function (co) { return co.cont === "dong" && cp ? [co.x + DX.x, co.y + DX.y] : [co.x, co.y]; };
    var out = '<svg class="itl-map' + (cp ? " cp" : "") + '" viewBox="' + (cp ? "0 0 640 940" : "0 0 1000 560") + '" role="img" aria-label="世界地图：圆点大小为经济体量，颜色为对东澜关系，星标为本国">';
    out += '<rect width="' + (cp ? "640" : "1000") + '" height="' + (cp ? "940" : "560") + '" fill="#DCE9EC"/>';
    CONT.forEach(function (c) {
      var g = c.id === "dong" && cp ? '<g transform="translate(' + DX.x + ',' + DX.y + ')">' : "";
      var p = (cp && LABEL_CP[c.id]) || LABEL_AT[c.id] || [500, 300];
      out += g + '<path d="' + c.path + '" fill="#EAE3D0" stroke="#B9AE95" stroke-width="1.2"/>'
        + '<text class="cl" x="' + p[0] + '" y="' + p[1] + '" text-anchor="middle">' + esc(c.n) + '</text>' + (g ? "</g>" : "");
    });
    /* 连线：世仇（细虚线）与战争（粗虚线）；紧凑版东洲已移位，跨洲连线不画（详情页仍可查） */
    var lines = "", linesDong = "";
    S.eachPair(I, function (a, b, p) {
      var feud = S.FEUD && S.FEUD[S.pairKey(a.id, b.id)], inDong = cp && a.cont === "dong", pa = inDong ? [a.x, a.y] : pos(a), pb = inDong ? [b.x, b.y] : pos(b);
      if (cp && (a.cont === "dong") !== (b.cont === "dong")) return;
      var tgt = inDong ? linesDong : lines;
      if (p.war && p.war.on) tgt += '<line x1="' + pa[0] + '" y1="' + pa[1] + '" x2="' + pb[0] + '" y2="' + pb[1] + '" stroke="#B03A2E" stroke-width="2.4" stroke-dasharray="8 4"><title>' + esc(a.name + "与" + b.name + "交战中（第 " + (p.war.yr + 1) + " 年）") + '</title></line>';
      else if (feud) tgt += '<line x1="' + pa[0] + '" y1="' + pa[1] + '" x2="' + pb[0] + '" y2="' + pb[1] + '" stroke="#B03A2E" stroke-width="1" stroke-dasharray="2 5" opacity=".45"><title>' + esc("世仇：" + a.name + "—" + b.name + "（" + feud + "）") + '</title></line>';
      if (inDong) linesDong = tgt; else lines = tgt;
    });
    out += lines;
    /* 国家节点 */
    var big = C.map(function (c) { return { id: c.id, g: I.c[c.id].gdp }; }).sort(function (x, y) { return y.g - x.g; }).slice(0, 10).map(function (x) { return x.id; });
    var dong = "";
    C.forEach(function (co) {
      var c = I.c[co.id], r = nodeR(c.gdp, cp), st = statusOf(c), on = sel === co.id, inDong = cp && co.cont === "dong", p = inDong ? [co.x, co.y] : pos(co);
      var stroke = st[1] === "war" ? '#B03A2E' : (st[1] === "warn" ? '#A9792B' : '#fff');
      var dash = st[1] === "warn" && !(c.war && c.war.status === "ongoing") ? ' stroke-dasharray="3 3"' : '';
      var node = '<g class="nd" onclick="HX.intl.select(\'' + co.id + '\')"><title>' + esc(co.name + " · " + fmtGdp(c.gdp) + " · " + fmtPop(c.pop) + " · 对东澜关系 " + Math.round(c.rel) + "（" + st[0] + "）") + '</title>'
        + '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (r + (on ? 2 : 0)).toFixed(1) + '" fill="' + relColor(c.rel) + '" fill-opacity=".88" stroke="' + stroke + '" stroke-width="' + (on ? 3 : (st[1] === "war" || st[1] === "warn" ? 2.2 : 1.3)) + '"' + dash + '/>'
        + (big.indexOf(co.id) >= 0 || on || co.res >= 0.15 ? '<text class="lb" x="' + p[0] + '" y="' + (p[1] + r + fs).toFixed(1) + '" text-anchor="middle">' + esc(co.short) + '</text>' : "")
        + '</g>';
      if (inDong) dong += node; else out += node;
    });
    if (dong) out += '<g transform="translate(' + DX.x + ',' + DX.y + ')">' + linesDong + dong + '</g>';
    /* 东澜：金色星标，最后绘制，始终在最上层 */
    var o = I.own, ownG = fin(o.gdp, 473000), rOwn = nodeR(ownG, cp), oc = [275, 265], nm = root.GEO_COUNTRY || "东澜";
    out += '<g class="nd" onclick="HX.intl.clearSel()"><title>' + esc(nm + " · 经济总量世界第 " + o.rank + " 位") + '</title>'
      + '<polygon points="' + starPts(oc[0], oc[1], rOwn * 1.12, rOwn * 0.5) + '" fill="#E8C56A" stroke="#27384B" stroke-width="2.6" stroke-linejoin="round"/>'
      + '<text class="lb" x="' + oc[0] + '" y="' + (oc[1] + rOwn * 1.12 + fs + 2).toFixed(1) + '" text-anchor="middle" style="fill:#27384B">' + esc(nm) + '</text></g>';
    out += '</svg>';
    out += '<div class="itl-leg"><span><i style="background:#2F6B52"></i>友好（≥60）</span><span><i style="background:#A9792B"></i>一般（35–59）</span><span><i style="background:#B03A2E"></i>冷淡（&lt;35）</span><span><i style="background:none;border:2px solid #B03A2E;border-radius:50%"></i>交战 / 停火</span><span><i style="background:none;border:2px dashed #A9792B;border-radius:50%"></i>制裁</span><span><i style="background:#B03A2E;height:2px;border-radius:1px"></i>战争连线</span><span><i class="itl-star"></i>本国</span><span>圆点越大经济体量越大 · 点圆点看国家详情</span></div>';
    return out;
  };

  /* ---------------- 列国卡片 ---------------- */
  U.cardHtml = function (I, co, sel) {
    var c = I.c[co.id], st = statusOf(c), t = c.treaties || {};
    var marks = (t.trade ? '<span class="itl-tag blk">贸</span>' : "") + (t.invest ? '<span class="itl-tag blk">投</span>' : "") + (t.tech ? '<span class="itl-tag blk">科</span>' : "") + (t.energy ? '<span class="itl-tag blk">能</span>' : "")
      + (c.bloc ? '<span class="itl-tag blk">' + esc(c.bloc === "oya" ? "环洋同盟" : "铁枢条约") + '</span>' : "") + (co.hca ? '<span class="itl-tag">中洲经合</span>' : "");
    var al = S.alliesOf(I, co.id).length;
    return '<div class="itl-card' + (sel === co.id ? " on" : "") + '" data-id="' + co.id + '" onclick="HX.intl.select(\'' + co.id + '\')">'
      + U.cover(co)
      + '<div class="itl-card-h">' + HX.intl.flagHtml(co) + '<span class="itl-name">' + esc(co.name) + '</span><span class="itl-tag ' + st[1] + '">' + esc(st[0]) + '</span></div>'
      + '<div class="itl-sub">' + esc(U.contName(co)) + ' · ' + esc(U.tierName(co)) + ' · ' + esc(co.system) + '</div>'
      + '<div class="itl-sub">' + esc(c.lead) + (al ? ' · 盟友 ' + al + ' 国' : '') + '</div>'
      + '<div class="itl-relbar"><i style="width:' + clamp(c.rel, 0, 100) + '%;background:' + relColor(c.rel) + '"></i></div>'
      + '<div class="itl-sub">对东澜关系 <b>' + Math.round(c.rel) + '</b> / 100' + (marks ? ' ' + marks : '') + '</div>'
      + '<div class="itl-kv"><div><span>人口</span><b>' + fmtPop(c.pop) + '</b></div><div><span>经济总量</span><b>' + fmtGdp(c.gdp) + '</b></div><div><span>人均产出</span><b>' + fmtPc(c.gdp / c.pop) + '</b></div><div><span>本年增速</span><b style="color:' + (c.g >= 0 ? "#2F6B52" : "#B03A2E") + '">' + sgn(c.g) + '%</b></div></div>'
      + '</div>';
  };
  U.filtered = function (I, ui) {
    ui = ui || I.ui || {};
    var q = String(ui.q || "").trim(), out = C.filter(function (co) {
      var c = I.c[co.id];
      if (ui.cont && co.cont !== ui.cont) return false;
      if (ui.tier && co.tier !== ui.tier) return false;
      if (q && (co.name + co.short + co.capital + co.system + c.lead + co.industry).indexOf(q) < 0) return false;
      return true;
    });
    var k = ui.sort || "gdp", fns = {
      gdp: function (co) { return -I.c[co.id].gdp; }, pop: function (co) { return -I.c[co.id].pop; }, rel: function (co) { return -I.c[co.id].rel; },
      mil: function (co) { return -I.c[co.id].mil; }, tech: function (co) { return -I.c[co.id].tech; }, g: function (co) { return -I.c[co.id].g; }, pc: function (co) { return -I.c[co.id].gdp / I.c[co.id].pop; }
    };
    out.sort(function (a, b) { var fa = (fns[k] || fns.gdp)(a), fb = (fns[k] || fns.gdp)(b); return fa - fb || a.name.localeCompare(b.name, "zh"); });
    return out;
  };
  U.SORTS = [["gdp", "经济总量"], ["pop", "人口"], ["pc", "人均产出"], ["rel", "对东澜关系"], ["mil", "军力"], ["tech", "科技"], ["g", "本年增速"]];

  /* ---------------- 对比表 ---------------- */
  U.tableHtml = function (I, ui) {
    var k = (ui && ui.sort) || "gdp", rows = U.filtered(I, ui), o = I.own;
    var ownRow = { co: { id: "own", name: root.GEO_COUNTRY || "东澜", short: "东澜", cont: "own", tier: "own", flag: ["#8C3A2B", "#E8C56A"] }, c: { gdp: o.gdp, pop: o.pop, g: (o.growth - ((root.G && root.G.macro && root.G.macro.nation && fin(root.G.macro.nation.inflation, 0)) || 0) / 100) * 100, infl: 0, mil: o.mil, tech: o.tech, stability: 90, rel: 100, treaties: {} } };
    var val = function (r) { var c = r.c; return { gdp: c.gdp, pop: c.pop, pc: c.gdp / c.pop, rel: c.rel, mil: c.mil, tech: c.tech, g: c.g }[k] || 0; };
    var all = rows.map(function (co) { return { co: co, c: I.c[co.id] }; });
    var ownIdx = 0; all.forEach(function (r, i) { if (k === "rel" ? false : val(r) > val(ownRow)) ownIdx = i + 1; });
    var h = function (key, label, left, m2) { return '<th class="' + (left ? "l " : "") + (m2 ? "m2" : "") + '"' + (key ? ' onclick="HX.intl.setSort(\'' + key + '\')" title="点击排序"' : "") + '>' + label + (key === k ? " ▾" : "") + '</th>'; };
    var s = '<div class="itl-tblwrap"><table class="itl-table"><thead><tr>' + h("", "国家", true) + h("", "洲 / 档位", true, 1) + h("pop", "人口") + h("gdp", "经济总量") + h("pc", "人均") + h("g", "增速", 0, 1) + h("", "通胀", 0, 1) + h("mil", "军力", 0, 1) + h("tech", "科技", 0, 1) + h("", "稳定", 0, 1) + h("rel", "对东澜关系") + h("", "状态", true, 1) + '</tr></thead><tbody>';
    function tr(r, cls) {
      var co = r.co, c = r.c, st = co.id === "own" ? ["本国", "own"] : statusOf(c);
      var name = co.id === "own" ? '<span class="itl-name">' + esc(co.name) + '</span>' : '<span class="itl-link" onclick="HX.intl.select(\'' + co.id + '\')">' + (root.HX.intl.flagHtml(co, false, true)) + ' <b>' + esc(co.name) + '</b></span>';
      return '<tr class="' + cls + '" data-id="' + co.id + '"><td class="l">' + name + '</td><td class="l m2">' + (co.id === "own" ? "—" : esc(U.contName(co).slice(0, 1) + "洲 · " + U.tierName(co))) + '</td>'
        + '<td>' + fmtPop(c.pop) + '</td><td>' + fmtGdp(c.gdp) + '</td><td>' + fmtPc(c.gdp / c.pop) + '</td><td class="m2" style="color:' + (c.g >= 0 ? "#2F6B52" : "#B03A2E") + '">' + sgn(c.g) + '%</td><td class="m2">' + (co.id === "own" ? "—" : S.r1(c.infl) + "%") + '</td>'
        + '<td class="m2">' + Math.round(c.mil) + '</td><td class="m2">' + Math.round(c.tech) + '</td><td class="m2">' + (co.id === "own" ? "—" : Math.round(c.stability)) + '</td><td style="color:' + relColor(co.id === "own" ? 100 : c.rel) + ';font-weight:700">' + (co.id === "own" ? "—" : Math.round(c.rel)) + '</td>'
        + '<td class="l m2">' + (co.id === "own" ? '<span class="itl-tag ok">本国</span>' : '<span class="itl-tag ' + st[1] + '">' + esc(st[0]) + '</span>') + '</td></tr>';
    }
    var shown = 0;
    if (k === "rel") { s += tr(ownRow, "own"); all.forEach(function (r) { s += tr(r, ""); }); }
    else all.forEach(function (r, i) { if (i === ownIdx) s += tr(ownRow, "own"); s += tr(r, ""); shown++; });
    if (ownIdx >= all.length) s += tr(ownRow, "own");
    s += '</tbody></table></div>';
    s += '<div class="stat-help" style="margin-top:6px">共 ' + C.length + ' 个建交国，另列本国作对照（高亮行）。人口单位万/亿，经济总量单位亿/万亿（与本省账本同口径）；增速为各国本币实际折算增速。点表头按该项排序，点国名看详情。</div>';
    return s;
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
