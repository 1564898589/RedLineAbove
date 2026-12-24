/* ============================================================
   HX.intlArt —— 国际世界的矢量美术生成器（国旗 / 首都全景）
   ------------------------------------------------------------
   纯前端零依赖：33 个国家的国旗与首都全景全部按国家设定程序化生成 SVG，
   不引外链、不依赖位图、不会加载失败；逐国的旗面版式 × 徽记 × 配色互不相同。
   · 国旗：HX.intlArt.flagSvg(id) → 行内 SVG（320×200 画幅）
   · 首都：HX.intlArt.capitalUri(id) → data URI（1280×720，按产业/地理/时段取景）
   既有十国若已有人工交付的国旗位图与首都实景（assets/flags、assets/scenes），
   界面优先用位图，位图缺失时自动落到这里生成的矢量图。
   挂载：window.HX.intlArt
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var D = HX.intlData;
  var byId = {};
  (D.COUNTRIES || []).forEach(function (c) { byId[c.id] = c; });
  var uriCache = {}, svgCache = {};

  function hstr(s) { s = String(s); var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) {
    var a = hstr(seed);
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function n2(v) { return Math.round(v * 100) / 100; }
  function n1(v) { return String(Math.round(v * 10) / 10); }
  function hex2rgb(h) { h = String(h || "#000").replace("#", ""); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h, 16); if (isNaN(n)) return [0, 0, 0]; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { var A = hex2rgb(a), B = hex2rgb(b); return "rgb(" + Math.round(A[0] + (B[0] - A[0]) * t) + "," + Math.round(A[1] + (B[1] - A[1]) * t) + "," + Math.round(A[2] + (B[2] - A[2]) * t) + ")"; }
  function lite(a, t) { return mix(a, "#FFFFFF", t); }
  function dark(a, t) { return mix(a, "#000000", t); }

  /* ---------------- 徽记库（坐标盒 100×100，中心为原点） ---------------- */
  function starPath(n, ro, ri, rot) {
    var p = [];
    for (var i = 0; i < n * 2; i++) { var a = Math.PI * (i / n) - Math.PI / 2 + (rot || 0), r = i % 2 ? ri : ro; p.push(n2(Math.cos(a) * r) + "," + n2(Math.sin(a) * r)); }
    return '<polygon points="' + p.join(" ") + '"/>';
  }
  function lines(pts, w, col) { return '<g fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round">' + pts.map(function (p) { return '<path d="' + p + '"/>'; }).join("") + '</g>'; }
  var EM = {
    star5: function (c) { return '<g fill="' + c + '">' + starPath(5, 50, 20) + '</g>'; },
    star7: function (c) { return '<g fill="' + c + '">' + starPath(7, 50, 24) + '</g>'; },
    sun: function (c) { var s = '<circle fill="' + c + '" r="22"/>', ps = []; for (var i = 0; i < 12; i++) { var a = Math.PI * i / 6; ps.push("M" + n2(Math.cos(a) * 30) + "," + n2(Math.sin(a) * 30) + "L" + n2(Math.cos(a) * 48) + "," + n2(Math.sin(a) * 48)); } return s + lines(ps, 6, c); },
    moon: function (c) { return '<path fill="' + c + '" d="M14,-40 A42,42 0 1,0 14,40 A34,34 0 1,1 14,-40 Z"/>'; },
    gear: function (c) { var s = '<g fill="' + c + '">'; for (var i = 0; i < 10; i++) s += '<rect x="-7" y="-50" width="14" height="18" transform="rotate(' + (i * 36) + ')"/>'; return s + '<path fill-rule="evenodd" d="M0,-38 A38,38 0 1,0 0,38 A38,38 0 1,0 0,-38 Z M0,-16 A16,16 0 1,1 0,16 A16,16 0 1,1 0,-16 Z"/></g>'; },
    wheat: function (c) { var s = '<g fill="' + c + '">'; [-28, -10, 8, 26].forEach(function (y, i) { s += '<ellipse cx="-11" cy="' + y + '" rx="14" ry="7" transform="rotate(-36 -11 ' + y + ')"/><ellipse cx="11" cy="' + y + '" rx="14" ry="7" transform="rotate(36 11 ' + y + ')"/>'; }); return s + '<rect x="-3" y="-36" width="6" height="86"/></g>'; },
    anchor: function (c) { return lines(["M0,-27 L0,44", "M-22,-8 L22,-8", "M-40,14 A40,40 0 0,0 40,14"], 8, c) + '<circle fill="none" stroke="' + c + '" stroke-width="8" cy="-36" r="9"/><g fill="' + c + '"><polygon points="-48,2 -32,12 -46,22"/><polygon points="48,2 32,12 46,22"/></g>'; },
    whale: function (c) { return '<path fill="' + c + '" d="M-46,8 C-30,-26 30,-30 44,-4 C36,2 30,4 26,10 L46,34 L20,22 C4,34 -30,32 -46,8 Z"/>' + lines(["M-18,-24 C-22,-38 -32,-40 -34,-50", "M-18,-24 C-14,-38 -4,-40 -2,-50"], 5, c) + '<circle cx="-28" cy="-6" r="3" fill="#fff" opacity=".9"/>'; },
    tree: function (c) { return '<g fill="' + c + '"><polygon points="0,-50 -34,-6 34,-6"/><polygon points="0,-28 -40,22 40,22"/><rect x="-6" y="20" width="12" height="30"/></g>'; },
    snow: function (c) { var ps = []; for (var i = 0; i < 6; i++) { var a = Math.PI * i / 3, cs = Math.cos(a), sn = Math.sin(a); ps.push("M0,0L" + n2(cs * 46) + "," + n2(sn * 46)); var bx = cs * 26, by = sn * 26, px = -sn, py = cs; ps.push("M" + n2(bx) + "," + n2(by) + "L" + n2(bx + cs * 10 + px * 10) + "," + n2(by + sn * 10 + py * 10)); ps.push("M" + n2(bx) + "," + n2(by) + "L" + n2(bx + cs * 10 - px * 10) + "," + n2(by + sn * 10 - py * 10)); } return lines(ps, 6, c); },
    ring: function (c) { return '<circle r="34" fill="none" stroke="' + c + '" stroke-width="12"/>'; },
    mount: function (c) { return '<g fill="' + c + '"><polygon points="-50,40 -16,-34 18,40"/><polygon points="-6,40 22,-16 54,40"/></g><polygon points="-16,-34 -26,-12 -6,-12" fill="#fff" opacity=".8"/><polygon points="22,-16 14,2 30,2" fill="#fff" opacity=".8"/>'; },
    wheel: function (c) { var ps = []; for (var i = 0; i < 8; i++) { var a = Math.PI * i / 4; ps.push("M" + n2(Math.cos(a) * 9) + "," + n2(Math.sin(a) * 9) + "L" + n2(Math.cos(a) * 38) + "," + n2(Math.sin(a) * 38)); } return '<circle r="40" fill="none" stroke="' + c + '" stroke-width="7"/>' + lines(ps, 6, c) + '<circle r="9" fill="' + c + '"/>'; },
    crown: function (c) { return '<g fill="' + c + '"><path d="M-46,30 L-46,-10 L-22,10 L0,-34 L22,10 L46,-10 L46,30 Z"/><rect x="-46" y="34" width="92" height="10"/></g>'; },
    tower: function (c) { return '<path fill="' + c + '" d="M-22,48 L-22,-30 L-32,-30 L-32,-46 L-18,-46 L-18,-36 L-6,-36 L-6,-46 L8,-46 L8,-36 L20,-36 L20,-46 L34,-46 L34,-30 L24,-30 L24,48 Z"/><rect x="-8" y="20" width="16" height="28" fill="#fff" opacity=".3"/>'; },
    ship: function (c) { return '<g fill="' + c + '"><path d="M-50,18 L50,18 L36,40 L-36,40 Z"/><rect x="-3" y="-46" width="6" height="64"/><polygon points="-6,-44 -6,12 -40,12"/><polygon points="6,-40 6,12 36,12"/></g>'; },
    crane: function (c) { return '<g fill="' + c + '"><ellipse cx="4" cy="10" rx="24" ry="13"/><polygon points="4,0 42,-16 30,12"/><circle cx="-3" cy="-44" r="5"/></g>' + lines(["M-14,4 C-26,-10 -14,-30 -4,-42", "M0,22 L-4,48", "M12,22 L10,48"], 5, c) + '<path d="M-2,-44 L12,-42" stroke="' + c + '" stroke-width="3"/>'; },
    flame: function (c) { return '<path fill="' + c + '" d="M0,-50 C14,-26 32,-14 32,12 A32,32 0 1,1 -32,12 C-32,-10 -12,-22 0,-50 Z"/><path fill="#fff" opacity=".55" d="M0,-12 C8,0 14,6 14,18 A14,14 0 1,1 -14,18 C-14,6 -6,2 0,-12 Z"/>'; },
    diamond: function (c) { return '<g fill="' + c + '"><polygon points="0,-50 38,0 0,50 -38,0"/></g><polygon points="0,-28 20,0 0,28 -20,0" fill="#fff" opacity=".45"/>'; },
    key: function (c) { return '<circle cx="-26" cy="0" r="18" fill="none" stroke="' + c + '" stroke-width="9"/><g fill="' + c + '"><rect x="-10" y="-5" width="54" height="10"/><rect x="24" y="4" width="9" height="18"/><rect x="38" y="4" width="8" height="24"/></g>'; },
    bridge: function (c) { var ps = []; [-30, -15, 0, 15, 30].forEach(function (x) { var y = 26 - 56 * Math.sqrt(Math.max(0, 1 - (x / 56) * (x / 56))) * 1.0; ps.push("M" + x + "," + n2(y) + "L" + x + ",26"); }); return lines(["M-50,26 C-24,-30 24,-30 50,26", "M-50,26 L50,26"], 8, c) + lines(ps, 4, c) + '<g fill="' + c + '"><rect x="-48" y="26" width="10" height="22"/><rect x="38" y="26" width="10" height="22"/></g>'; },
    lotus: function (c) { return '<g fill="' + c + '"><ellipse cx="0" cy="-6" rx="13" ry="30"/><ellipse cx="0" cy="-6" rx="12" ry="28" transform="rotate(-38 0 24)"/><ellipse cx="0" cy="-6" rx="12" ry="28" transform="rotate(38 0 24)"/><ellipse cx="0" cy="-6" rx="10" ry="24" transform="rotate(-70 0 24)"/><ellipse cx="0" cy="-6" rx="10" ry="24" transform="rotate(70 0 24)"/></g><path fill="' + c + '" d="M-48,18 A48,48 0 0,0 48,18 L40,26 A40,40 0 0,1 -40,26 Z"/>'; },
    elephant: function (c) { return '<path fill="' + c + '" d="M-44,10 C-46,-22 -20,-40 4,-38 C28,-38 44,-24 44,-4 C44,2 48,10 46,24 C45,32 36,32 36,24 L36,12 C30,16 22,18 14,18 L14,44 L2,44 L2,20 L-16,20 L-16,44 L-28,44 L-28,16 C-36,16 -42,14 -44,10 Z"/><path fill="#fff" opacity=".35" d="M-20,-26 C-6,-34 6,-28 6,-16 C6,-4 -8,0 -18,-6 Z"/>'; },
    sword: function (c) { return '<g fill="' + c + '" transform="rotate(-45)"><polygon points="0,-52 9,-40 9,26 -9,26 -9,-40"/><rect x="-24" y="26" width="48" height="9"/><rect x="-5" y="35" width="10" height="18"/><circle cy="58" r="7"/></g>'; },
    leaf: function (c) { return '<path fill="' + c + '" d="M0,-50 C34,-30 44,10 0,50 C-44,10 -34,-30 0,-50 Z"/><path d="M0,-42 L0,44" stroke="#fff" stroke-width="4" opacity=".5" fill="none"/>'; },
    wave: function (c) { return lines([-28, 0, 28].map(function (y) { return "M-48," + y + " C-32," + (y - 16) + " -16," + (y + 16) + " 0," + y + " C16," + (y - 16) + " 32," + (y + 16) + " 48," + y; }), 9, c); },
    none: function () { return ""; }
  };

  /* ---------------- 旗面版式 ---------------- */
  var W = 320, H = 200;
  function rect(x, y, w, h, f) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"/>'; }
  function flagBg(l, c) {
    var a = c[0], b = c[1], d = c[2] || c[1];
    switch (l) {
      case "h3": return rect(0, 0, W, 67, a) + rect(0, 67, W, 66, b) + rect(0, 133, W, 67, d);
      case "v3": return rect(0, 0, 107, H, a) + rect(107, 0, 106, H, b) + rect(213, 0, 107, H, d);
      case "h2": return rect(0, 0, W, 100, a) + rect(0, 100, W, 100, b);
      case "v2": return rect(0, 0, 160, H, a) + rect(160, 0, 160, H, b);
      case "pale": return rect(0, 0, 80, H, a) + rect(80, 0, 160, H, b) + rect(240, 0, 80, H, d);
      case "fess": return rect(0, 0, W, 50, a) + rect(0, 50, W, 100, b) + rect(0, 150, W, 50, d);
      case "canton": return rect(0, 0, W, 100, a) + rect(0, 100, W, 100, d) + rect(0, 0, 150, 100, b);
      case "chev": return rect(0, 0, W, H, a) + '<polygon points="0,0 130,100 0,200" fill="' + b + '"/>';
      case "cross": return rect(0, 0, W, H, a) + rect(88, 0, 36, H, b) + rect(0, 82, W, 36, b);
      case "saltire": return rect(0, 0, W, H, b) + '<polygon points="0,0 0,34 286,200 320,200 320,166 34,0" fill="' + a + '"/><polygon points="320,0 286,0 0,166 0,200 34,200 320,34" fill="' + a + '"/>';
      case "band": return rect(0, 0, W, H, a) + '<polygon points="320,0 320,200 0,200" fill="' + d + '"/><polygon points="0,160 260,0 320,0 320,40 60,200 0,200" fill="' + b + '"/>';
      case "border": return rect(0, 0, W, H, a) + rect(0, 0, W, 16, b) + rect(0, 184, W, 16, b) + rect(0, 0, 16, H, b) + rect(304, 0, 16, H, b);
      case "quad": return rect(0, 0, 160, 100, a) + rect(160, 100, 160, 100, a) + rect(160, 0, 160, 100, b) + rect(0, 100, 160, 100, b) + '<circle cx="160" cy="100" r="50" fill="' + b + '" stroke="' + d + '" stroke-width="6"/>';
      case "tri": return rect(0, 0, W, H, a) + rect(0, 150, W, 50, d) + '<polygon points="0,0 124,100 0,200" fill="' + b + '"/>';
      case "hor": return rect(0, 0, W, 40, a) + rect(0, 40, W, 40, b) + rect(0, 80, W, 40, a) + rect(0, 120, W, 40, b) + rect(0, 160, W, 40, a);
      case "pal": return rect(0, 0, 80, H, a) + rect(80, 0, 160, H, b) + rect(240, 0, 80, H, a);
      case "split": return rect(0, 0, W, H, a) + '<polygon points="320,0 320,200 0,200" fill="' + b + '"/>';
      case "circle": return rect(0, 0, W, H, a) + '<circle cx="196" cy="100" r="58" fill="' + b + '"/>';
      default: return rect(0, 0, W, 67, a) + rect(0, 67, W, 66, b) + rect(0, 133, W, 67, d);
    }
  }
  var EM_POS = {
    h3: [160, 100, 0.62], v3: [160, 100, 0.6], h2: [160, 100, 0.6], v2: [160, 100, 0.58], pale: [160, 100, 0.6], fess: [160, 100, 0.6],
    canton: [70, 50, 0.5], chev: [216, 100, 0.62], cross: [238, 100, 0.5], saltire: [160, 100, 0.5], band: [160, 100, 0.56],
    border: [160, 100, 0.6], quad: [160, 100, 0.56], tri: [212, 100, 0.6], hor: [160, 100, 0.58], pal: [160, 100, 0.6],
    split: [160, 100, 0.54], circle: [160, 100, 0]
  };
  function flagSvg(id) {
    var co = (typeof id === "string") ? byId[id] : id;
    if (!co) return "";
    if (svgCache["f:" + co.id]) return svgCache["f:" + co.id];
    var fl = co.fl || { l: "h3", e: "none" }, pos = EM_POS[fl.l] || EM_POS.h3;
    var em = pos[2] > 0 && EM[fl.e] ? '<g transform="translate(' + pos[0] + "," + pos[1] + ") scale(" + pos[2] + ')">' + EM[fl.e](fl.c || co.flag[2]) + '</g>' : "";
    var s = '<svg class="itl-fsvg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' + flagBg(fl.l, co.flag) + em + '<rect x="0" y="0" width="320" height="64" fill="#FFFFFF" opacity="0.05" pointer-events="none"/><rect x="0" y="136" width="320" height="64" fill="#0B1622" opacity="0.06" pointer-events="none"/><rect x="1.5" y="1.5" width="317" height="197" fill="none" stroke="#14202E" stroke-opacity="0.2" stroke-width="3" pointer-events="none"/></svg>';
    svgCache["f:" + co.id] = s;
    return s;
  }
  function flagUri(id) { var s = flagSvg(id); return s ? ("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s)) : ""; }

  /* ---------------- 首都全景（1280×720） ---------------- */
  var TOD = [
    { n: "黎明", top: "#F3CDB6", mid: "#F6E7D2", hor: "#CFE0E6", sun: "#F4C258", sunY: 330, far: "#7F98AB", sea: "#B7CCD6", win: 0 },
    { n: "午后", top: "#B7D6E8", mid: "#D9E8EC", hor: "#EEF1E6", sun: "#FFF6D0", sunY: 120, far: "#8FAABD", sea: "#6D9FBD", win: 0 },
    { n: "黄昏", top: "#D9764F", mid: "#EEAE6E", hor: "#F5D79A", sun: "#F8B866", sunY: 350, far: "#6F5F80", sea: "#C98A66", win: 0.45 },
    { n: "夜", top: "#111B33", mid: "#1C2B4A", hor: "#2C4163", sun: "#F3EBD6", sunY: 130, far: "#17233B", sea: "#16243D", win: 1 }
  ];
  function capitalSvg(id) {
    var co = byId[id]; if (!co) return "";
    if (svgCache["c:" + id]) return svgCache["c:" + id];
    var r = rng("cap|" + id), f = co.flag;
    var t = TOD[Math.floor(r() * 4)], pfx = "ia" + hstr(id).toString(36);
    var sea = co.geo !== "inland", exp = co.exp;
    var city = mix(t.far, f[0], 0.42), city2 = lite(city, 0.18), cityD = dark(city, 0.3);
    var HZ = 432;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">'
      + '<defs><linearGradient id="' + pfx + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t.top + '"/><stop offset=".62" stop-color="' + t.mid + '"/><stop offset="1" stop-color="' + t.hor + '"/></linearGradient>'
      + '<radialGradient id="' + pfx + 'g"><stop offset="0" stop-color="' + t.sun + '" stop-opacity=".55"/><stop offset="1" stop-color="' + t.sun + '" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="' + pfx + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t.sea + '"/><stop offset="1" stop-color="' + dark(t.sea, 0.28) + '"/></linearGradient>'
      + '<pattern id="' + pfx + 'm" width="16" height="16" patternUnits="userSpaceOnUse"><rect x="7" width="2" height="16" fill="rgba(255,255,255,.16)"/></pattern>' + '<pattern id="' + pfx + 'w" width="22" height="30" patternUnits="userSpaceOnUse"><rect x="7" y="9" width="6" height="10" fill="#F6D58A"/></pattern>'
      + '<linearGradient id="' + pfx + 'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + lite(f[0], 0.1) + '"/><stop offset="1" stop-color="' + dark(f[0], 0.25) + '"/></linearGradient></defs>';
    s += rect(0, 0, 1280, HZ + 4, "url(#" + pfx + "s)");
    /* 日/月与光晕 */
    var sx = 200 + r() * 880, sy = t.sunY + r() * 60;
    s += '<circle cx="' + n2(sx) + '" cy="' + n2(sy) + '" r="210" fill="url(#' + pfx + 'g)"/><circle cx="' + n2(sx) + '" cy="' + n2(sy) + '" r="' + n2(34 + r() * 16) + '" fill="' + t.sun + '"/>';
    /* 云（夜/黄昏不出） */
    if (t.win < 0.4) for (var ci = 0; ci < 4; ci++) { var cx = r() * 1280, cy = 70 + r() * 200, cw = 70 + r() * 90; s += '<g fill="#fff" opacity="' + n2(0.28 + r() * 0.22) + '"><ellipse cx="' + n2(cx) + '" cy="' + n2(cy) + '" rx="' + n2(cw) + '" ry="' + n2(14 + r() * 8) + '"/><ellipse cx="' + n2(cx + cw * 0.5) + '" cy="' + n2(cy - 12) + '" rx="' + n2(cw * 0.6) + '" ry="' + n2(12 + r() * 6) + '"/></g>'; }
    /* 远山（两层） */
    function ridge(base, amp, col, step) {
      var d = "M0," + base, x = 0, y = base;
      while (x < 1280) { x += step * (0.6 + r()); var py = base - amp * (0.35 + r() * 0.65); d += "L" + n2(x - step * 0.3) + "," + n2(py) + "L" + n2(x) + "," + n2(base - amp * r() * 0.25); }
      return '<path fill="' + col + '" d="' + d + "L1280," + base + "L1280," + (base + 60) + "L0," + (base + 60) + 'Z"/>';
    }
    if (!sea) { s += ridge(HZ + 6, 240, lite(t.far, 0.22), 150); s += ridge(HZ + 6, 150, t.far, 110); }
    else { s += ridge(HZ + 6, 90, lite(t.far, 0.3), 220); for (var ii = 0; ii < 3; ii++) { var ix = r() * 1280; s += '<ellipse cx="' + n2(ix) + '" cy="' + (HZ + 2) + '" rx="' + n2(40 + r() * 70) + '" ry="' + n2(6 + r() * 8) + '" fill="' + t.far + '"/>'; } }
    /* 水面或田野 */
    if (sea) s += rect(0, HZ, 1280, 288, "url(#" + pfx + "w)");
    else {
      var fy = HZ, k = 0;
      while (fy < 720) { var fh = 16 + k * 9; s += rect(0, fy, 1280, fh + 1, (k % 2 ? lite(f[0], 0.25 + r() * 0.15) : mix(f[0], "#C9A93A", 0.5))); fy += fh; k++; }
    }
    /* 城市天际线：同色形状合并进一条 path，窗灯用 pattern，控制体积 */
    var night = t.win > 0, glass = (exp === "tech" || exp === "svc");
    var pb = {}, wb = {};
    function pr(bk, x0, y0, w, h) { pb[bk] = (pb[bk] || "") + "M" + n1(x0) + "," + n1(y0) + "h" + n1(w) + "v" + n1(h) + "h-" + n1(w) + "Z"; }
    function pl(bk, pts) { pb[bk] = (pb[bk] || "") + "M" + pts.map(function (p) { return n1(p[0]) + "," + n1(p[1]); }).join("L") + "Z"; }
    function bpush(bk, x0, y0, w, h, lit) {
      pr(bk, x0, y0, w, h);
      if (lit && night && h > 64) wb[bk] = (wb[bk] || "") + "M" + n1(x0 + 6) + "," + n1(y0 + 12) + "h" + n1(Math.max(6, w - 12)) + "v" + n1(Math.max(6, h - 22)) + "h-" + n1(Math.max(6, w - 12)) + "Z";
    }
    var blds = [], x = -60;
    while (x < 1340) {
      var boost = 1 + 0.7 * Math.max(0, 1 - Math.abs(x + 60 - 640) / 760);
      var w = 34 + r() * 92, h = (60 + Math.pow(r(), 1.3) * 250) * boost;
      blds.push({ x: x, w: w, h: h, k: r() }); x += w + 6 + r() * 22;
    }
    var cx0 = 640, mono = /王国|公国|酋长|汗国|君主/.test(co.system), smokes = "";
    blds.forEach(function (b) {
      var y0 = HZ - b.h, isGlass = glass && b.k < 0.7, cx = b.x + b.w / 2;
      if (Math.abs(cx - cx0) < 150) return; /* 正中留给地标 */
      if (isGlass) {
        bpush("c2", b.x, y0, b.w, b.h + 4, true);
        pr("hi", b.x + 6, y0 + 8, b.w * 0.18, b.h - 12); pr("hi2", b.x + b.w * 0.62, y0 + 8, b.w * 0.1, b.h - 12);
        if (b.k < 0.2) pr("d", cx - 2, y0 - 46, 4, 46);
      } else if (b.k < 0.35 && (exp === "manu" || exp === "energy")) { /* 锯齿厂房 + 烟囱 */
        bpush("c", b.x, y0, b.w, b.h + 4, true);
        var n = Math.max(1, Math.floor(b.w / 34));
        for (var q = 0; q < n; q++) pl("c", [[b.x + q * b.w / n, y0], [b.x + (q + 1) * b.w / n, y0 - 22], [b.x + (q + 1) * b.w / n, y0]]);
        if (b.k < 0.18) { pr("d", cx - 5, y0 - 80, 10, 80); if (!night) smokes += '<ellipse cx="' + n1(cx + 10) + '" cy="' + n1(y0 - 96) + '" rx="20" ry="10" fill="#fff" opacity=".35"/>'; }
      } else {
        bpush("c", b.x, y0, b.w, b.h + 4, b.h > 70);
        if (b.k < 0.5) pr("d", b.x + b.w * 0.3, y0 - 14, b.w * 0.2, 14);
      }
    });
    if (pb.c) s += '<path fill="' + city + '" d="' + pb.c + '"/>';
    if (pb.c2) s += '<path fill="' + city2 + '" d="' + pb.c2 + '"/>';
    if (pb.hi) s += '<path fill="rgba(255,255,255,.22)" d="' + pb.hi + '"/>';
    if (pb.hi2) s += '<path fill="rgba(255,255,255,.12)" d="' + pb.hi2 + '"/>';
    if (pb.d) s += '<path fill="' + cityD + '" d="' + pb.d + '"/>';
    if (pb.c2) s += '<path fill="url(#' + pfx + 'm)" d="' + pb.c2 + '"/>';
    ["c", "c2"].forEach(function (bk) { if (wb[bk]) s += '<path fill="url(#' + pfx + 'w)" opacity="' + t.win + '" d="' + wb[bk] + '"/>'; });
    s += smokes;
    /* 中央地标 */
    var lb = HZ + 4;
    if (exp === "energy") {
      [[470, 1], [800, 0.85]].forEach(function (p) { var tx = p[0], s2 = p[1]; s += '<path fill="' + cityD + '" d="M' + n2(tx - 30 * s2) + "," + n2(HZ - 190 * s2) + "C" + n2(tx - 20 * s2) + "," + n2(HZ - 90 * s2) + " " + n2(tx - 46 * s2) + "," + n2(HZ - 40 * s2) + " " + n2(tx - 52 * s2) + "," + lb + "L" + n2(tx + 52 * s2) + "," + lb + "C" + n2(tx + 46 * s2) + "," + n2(HZ - 40 * s2) + " " + n2(tx + 20 * s2) + "," + n2(HZ - 90 * s2) + " " + n2(tx + 30 * s2) + "," + n2(HZ - 190 * s2) + 'Z"/>'; if (!night) s += '<ellipse cx="' + tx + '" cy="' + n2(HZ - 205 * s2) + '" rx="' + n2(34 * s2) + '" ry="12" fill="#fff" opacity=".4"/>'; });
      s += rect(632, HZ - 300, 12, 300, cityD) + '<path fill="' + lite(f[2] || f[0], 0.2) + '" d="M638,' + n2(HZ - 300) + 'C652,' + n2(HZ - 326) + ' 650,' + n2(HZ - 348) + ' 638,' + n2(HZ - 372) + 'C626,' + n2(HZ - 348) + ' 624,' + n2(HZ - 326) + ' 638,' + n2(HZ - 300) + 'Z"/>';
      s += rect(560, HZ - 60, 70, 60, city) + '<path d="M560,' + (HZ - 60) + 'A35,35 0 0,1 630,' + (HZ - 60) + '" fill="' + city + '"/>';
    } else if (exp === "agri") {
      [[520, 1], [600, 1.15], [690, 0.9]].forEach(function (p) { var tx = p[0], s2 = p[1], th = 130 * s2; s += rect(n2(tx - 22 * s2), n2(HZ - th), n2(44 * s2), n2(th), city) + '<path d="M' + n2(tx - 22 * s2) + "," + n2(HZ - th) + "A" + n2(22 * s2) + "," + n2(22 * s2) + ' 0 0,1 ' + n2(tx + 22 * s2) + "," + n2(HZ - th) + '" fill="' + city2 + '"/>'; });
      s += rect(760, HZ - 170, 8, 170, cityD) + '<g transform="translate(764,' + n2(HZ - 170) + ')" fill="' + city2 + '"><polygon points="0,0 0,-58 8,-58"/><polygon points="0,0 0,-58 8,-58" transform="rotate(120)"/><polygon points="0,0 0,-58 8,-58" transform="rotate(240)"/></g>';
    } else if (exp === "tech") {
      s += rect(600, HZ - 330, 90, 330, city2) + rect(608, HZ - 322, 16, 314, "rgba(255,255,255,.25)") + '<path fill="' + city2 + '" d="M600,' + n2(HZ - 330) + 'L645,' + n2(HZ - 400) + 'L690,' + n2(HZ - 330) + 'Z"/><rect x="643" y="' + n2(HZ - 470) + '" width="4" height="72" fill="' + cityD + '"/><circle cx="645" cy="' + n2(HZ - 250) + '" r="74" fill="none" stroke="' + lite(f[0], 0.3) + '" stroke-width="6" opacity=".8"/>';
    } else if (mono) {
      [[540, 0.8], [740, 0.8]].forEach(function (p) { var tx = p[0], s2 = p[1], th = 220 * s2; s += rect(n2(tx - 26 * s2), n2(HZ - th), n2(52 * s2), n2(th), city) + '<path fill="' + cityD + '" d="M' + n2(tx - 34 * s2) + "," + n2(HZ - th) + "L" + tx + "," + n2(HZ - th - 70 * s2) + "L" + n2(tx + 34 * s2) + "," + n2(HZ - th) + 'Z"/>'; });
      s += rect(570, HZ - 170, 140, 170, city) + rect(584, HZ - 150, 112, 150, city2) + '<path fill="' + lite(f[2] || f[0], 0.15) + '" d="M640,' + n2(HZ - 232) + "L590," + n2(HZ - 170) + "L690," + n2(HZ - 170) + 'Z"/>';
    } else {
      s += rect(520, HZ - 120, 240, 120, city) + '<path fill="' + city2 + '" d="M580,' + n2(HZ - 120) + "A60,60 0 0,1 700," + n2(HZ - 120) + 'Z"/>' + rect(636, HZ - 196, 8, 20, cityD);
      for (var cl = 0; cl < 8; cl++) s += rect(532 + cl * 28, HZ - 100, 10, 92, city2);
    }
    if (night) s += '<rect x="600" y="' + (HZ - 90) + '" width="80" height="60" fill="#F6D58A" opacity=".85"/>';
    /* 港机与船 */
    if (sea) {
      [[930, 1], [1090, 0.85]].forEach(function (p) { var tx = p[0], s2 = p[1], th = 170 * s2; s += rect(n2(tx - 6), n2(HZ - th), 12, n2(th), cityD) + lines(["M" + n2(tx - 90 * s2) + "," + n2(HZ - th + 10) + "L" + n2(tx + 70 * s2) + "," + n2(HZ - th - 26)], 7, cityD) + lines(["M" + tx + "," + n2(HZ - th) + "L" + n2(tx + 70 * s2) + "," + n2(HZ - th - 26)], 3, cityD); });
      var bx = 160 + r() * 200, by = 520 + r() * 120;
      s += '<path fill="' + dark(t.sea, 0.5) + '" d="M' + n2(bx) + "," + n2(by) + "L" + n2(bx + 150) + "," + n2(by) + "L" + n2(bx + 128) + "," + n2(by + 26) + "L" + n2(bx + 20) + "," + n2(by + 26) + 'Z"/>' + rect(n2(bx + 62), n2(by - 50), 4, 50, dark(t.sea, 0.5)) + '<polygon points="' + n2(bx + 68) + "," + n2(by - 48) + " " + n2(bx + 68) + "," + n2(by - 6) + " " + n2(bx + 100) + "," + n2(by - 6) + '" fill="#fff" opacity=".8"/>';
      var wsp = ""; for (var wl = 0; wl < 26; wl++) { var wy = HZ + 20 + r() * 250, wx = r() * 1280; wsp += "M" + n1(wx) + "," + n1(wy) + "h" + n1(20 + r() * 90) + "v3h-" + n1(20 + r() * 90) + "Z"; } s += '<path fill="rgba(255,255,255,.3)" d="' + wsp + '"/>';
      s += '<path fill="' + t.sun + '" opacity=".35" d="M' + n2(sx - 50) + "," + (HZ + 6) + "L" + n2(sx + 50) + "," + (HZ + 6) + "L" + n2(sx + 130) + ",720L" + n2(sx - 130) + ',720Z"/>';
    } else {
      var tk = "", tc = ""; for (var tr = 0; tr < 9; tr++) { var tx2 = 40 + r() * 1200, ty2 = 560 + r() * 130, ts2 = 10 + r() * 16; tk += "M" + n1(tx2 - 3) + "," + n1(ty2) + "h6v" + n1(ts2) + "h-6Z"; tc += '<circle cx="' + n1(tx2) + '" cy="' + n1(ty2 - ts2 * 0.4) + '" r="' + n1(ts2 * 1.1) + '"/>'; } s += '<path fill="' + dark(f[0], 0.45) + '" d="' + tk + '"/><g fill="' + dark(f[0], 0.2) + '">' + tc + '</g>';
      s += '<path fill="' + dark(f[0], 0.6) + '" d="M600,720L636,' + (HZ + 2) + 'L648,' + (HZ + 2) + 'L700,720Z" opacity=".55"/>';
    }
    if (t.win < 0.4) for (var bi = 0; bi < 5; bi++) { var bx2 = 300 + r() * 700, by2 = 90 + r() * 160; s += '<path d="M' + n2(bx2) + "," + n2(by2) + 'l9,-7l9,7" fill="none" stroke="' + dark(t.far, 0.3) + '" stroke-width="2.4" stroke-linecap="round"/>'; }
    s += '</svg>';
    svgCache["c:" + id] = s;
    return s;
  }
  function capitalUri(id) { var k = "u:" + id; if (!uriCache[k]) { var s = capitalSvg(id); uriCache[k] = s ? ("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s)) : ""; } return uriCache[k]; }

  function selfTest() {
    var f = [], flags = {}, caps = {}, art = {};
    D.COUNTRIES.forEach(function (c) {
      var a = flagSvg(c.id), b = capitalSvg(c.id);
      if (!a || a.indexOf("<svg") < 0 || a.length < 150) f.push(c.id + " 国旗生成失败");
      if (!b || b.indexOf("<svg") < 0 || b.length < 800) f.push(c.id + " 首都图生成失败");
      if (flags[a]) f.push("国旗与 " + flags[a] + " 雷同：" + c.id); else flags[a] = c.id;
      if (caps[b]) f.push("首都图与 " + caps[b] + " 雷同：" + c.id); else caps[b] = c.id;
      var k = c.fl.l + "|" + c.fl.e; if (art[k]) f.push("版式×徽记重复 " + k); art[k] = c.id;
      if (b.length > 14000) f.push(c.id + " 首都图过大 " + b.length);
    });
    return f;
  }

  HX.intlArt = { flagSvg: flagSvg, flagUri: flagUri, capitalSvg: capitalSvg, capitalUri: capitalUri, emblem: EM, selfTest: selfTest };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
