/* ============================================================
   HX.endArt —— 结局专属画面（V9.0 第十二章 / 第十六章）
   ------------------------------------------------------------
   · 25 种结局归入 8 个画面族（权力巅峰／红线之后／退场／改革／上行／人民立场／燃尽／家庭），
     每种结局在结局页顶部得到一张专属矢量画面：无外链、无文字水印、零请求。
   · 画面按（结局键 + 存档种子）做确定性变化：天际线高低、星点、雨丝、飞鸟位置每局不同，
     同一份存档任何时候打开都一致。
   · 入口：endingHtml() 顶部调用 HX.endArt.html(G.ended, G)；挂载：window.HX.endArt
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function hash(str) {
    var h = 2166136261 >>> 0; str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function n(v) { return Math.round(v * 10) / 10; }

  var FAMILY = {
    supreme: "peak", head: "peak", peak: "peak", charter_king: "peak",
    fall: "fall", purge: "fall", retire_invest: "fall", martyr: "fall",
    retire: "retire", step_back: "retire", step_down: "retire", flatline: "retire",
    sidelined: "retire", sideline_top: "retire", demote: "retire", recluse: "retire",
    reformer: "reform", legacy: "reform", whistle: "reform",
    top: "develop", sea: "develop",
    people: "people", revere: "people",
    death: "death", family: "family"
  };
  var FAMILY_NAME = { peak: "权力巅峰", fall: "红线之后", retire: "退场", reform: "改革", develop: "上行", people: "人民立场", death: "燃尽", family: "家庭" };

  function stars(r, cnt, maxY, color, op) {
    var s = "";
    for (var i = 0; i < cnt; i++) s += '<circle cx="' + n(r() * 1200) + '" cy="' + n(r() * maxY) + '" r="' + n(0.7 + r() * 1.3) + '" fill="' + color + '" opacity="' + n(op * (0.4 + r() * 0.6)) + '"/>';
    return s;
  }
  function birds(r, cnt, cx, cy, span, color, op) {
    var s = "";
    for (var i = 0; i < cnt; i++) {
      var x = cx + (r() - 0.5) * span, y = cy + (r() - 0.5) * span * 0.4, w = 6 + r() * 7;
      s += '<path d="M' + n(x - w) + ' ' + n(y) + ' Q' + n(x - w * 0.4) + ' ' + n(y - w * 0.55) + ' ' + n(x) + ' ' + n(y) + ' Q' + n(x + w * 0.4) + ' ' + n(y - w * 0.55) + ' ' + n(x + w) + ' ' + n(y) + '" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round" opacity="' + n(op) + '"/>';
    }
    return s;
  }
  function skyline(r, x0, x1, base, minH, maxH, fill, op, gap) {
    var d = "M" + x0 + " " + base, x = x0;
    while (x < x1) {
      var w = 22 + r() * 42, h = minH + r() * (maxH - minH);
      d += " L" + n(x) + " " + n(base - h) + " L" + n(x + w) + " " + n(base - h) + " L" + n(x + w) + " " + base;
      x += w + (gap === undefined ? 2 : gap) + r() * 6;
    }
    d += " L" + x1 + " " + base + " Z";
    return '<path d="' + d + '" fill="' + fill + '" opacity="' + n(op) + '"/>';
  }
  function figure(x, base, s, fill, op) {
    /* 一个站着的人：头 + 大衣轮廓（无面部、无文字） */
    return '<g transform="translate(' + n(x) + ' ' + n(base) + ') scale(' + n(s) + ')" fill="' + fill + '" opacity="' + n(op) + '">'
      + '<circle cx="0" cy="-52" r="9"/>'
      + '<path d="M-11 -42 Q0 -47 11 -42 L15 -14 Q16 0 12 0 L6 0 L5 -16 L3 0 L-3 0 L-5 -16 L-6 0 L-12 0 Q-16 0 -15 -14 Z"/>'
      + '</g>';
  }
  function figureSeat(x, base, s, fill, op) {
    return '<g transform="translate(' + n(x) + ' ' + n(base) + ') scale(' + n(s) + ')" fill="' + fill + '" opacity="' + n(op) + '">'
      + '<circle cx="0" cy="-46" r="8"/>'
      + '<path d="M-10 -38 Q0 -42 10 -38 L12 -12 L16 -2 L-16 -2 L-12 -12 Z"/>'
      + '</g>';
  }

  /* ================= 八个画面族 ================= */
  var SCENES = {
    peak: function (r, id) {
      var s = '<defs><linearGradient id="ea-peak-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141C2B"/><stop offset="0.62" stop-color="#27354B"/><stop offset="1" stop-color="#3D4B60"/></linearGradient>'
        + '<radialGradient id="ea-peak-glow" cx="0.5" cy="0.1" r="0.85"><stop offset="0" stop-color="#E8C98A" stop-opacity="0.42"/><stop offset="0.55" stop-color="#E8C98A" stop-opacity="0.08"/><stop offset="1" stop-color="#E8C98A" stop-opacity="0"/></radialGradient>'
        + '<linearGradient id="ea-peak-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A2E22"/><stop offset="1" stop-color="#3F1712"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-peak-sky)"/>' + stars(r, 26, 170, "#E9DFC6", 0.55);
      s += '<rect width="1200" height="400" fill="url(#ea-peak-glow)"/>';
      /* 穹顶与柱廊 */
      s += '<path d="M250 250 A350 210 0 0 1 950 250 Z" fill="#1B2536" opacity="0.9"/>';
      s += '<path d="M330 250 A270 158 0 0 1 870 250 Z" fill="#22304A" opacity="0.9"/>';
      s += '<g fill="#2B3A52">';
      for (var i = 0; i < 8; i++) { var x = 250 + i * 93; s += '<rect x="' + x + '" y="250" width="26" height="86" rx="3"/>'; }
      s += '</g>';
      /* 主席台与台阶 */
      s += '<rect x="0" y="336" width="1200" height="64" fill="#1C2638"/>';
      s += '<rect x="380" y="292" width="440" height="46" rx="4" fill="#243149"/>';
      s += '<rect x="404" y="300" width="392" height="4" fill="#E8C98A" opacity="0.55"/>';
      s += '<path d="M430 400 L470 338 L730 338 L770 400 Z" fill="url(#ea-peak-floor)"/>';
      s += '<g stroke="#E8C98A" stroke-width="1" opacity="0.35"><path d="M470 356 L730 356"/><path d="M458 374 L742 374"/></g>';
      /* 光束 */
      s += '<g opacity="0.16" fill="#F1DFB6"><path d="M600 0 L420 338 L520 338 Z"/><path d="M600 0 L780 338 L680 338 Z"/></g>';
      /* 台上的一个人 */
      s += figure(600, 338, 1.15, "#0E1522", 0.95);
      s += '<circle cx="600" cy="274" r="22" fill="#E8C98A" opacity="0.12"/>';
      return s;
    },
    fall: function (r, id) {
      var s = '<defs><linearGradient id="ea-fall-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10151D"/><stop offset="1" stop-color="#1D2733"/></linearGradient>'
        + '<linearGradient id="ea-fall-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2D9A0" stop-opacity="0.55"/><stop offset="1" stop-color="#F2D9A0" stop-opacity="0.02"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-fall-bg)"/>';
      /* 窗与雨 */
      s += '<rect x="70" y="42" width="300" height="250" fill="#1A2432" stroke="#2C3A4C" stroke-width="3"/>';
      s += '<g stroke="#2C3A4C" stroke-width="3"><path d="M170 42 L170 292"/><path d="M270 42 L270 292"/><path d="M70 160 L370 160"/></g>';
      s += '<g stroke="#8FA6BF" stroke-width="1" opacity="0.35">';
      for (var i = 0; i < 26; i++) { var x = 80 + r() * 280, y = 52 + r() * 226; s += '<path d="M' + n(x) + ' ' + n(y) + ' l-4 16"/>'; }
      s += '</g>';
      /* 地面与桌 */
      s += '<rect x="0" y="330" width="1200" height="70" fill="#0E141C"/>';
      s += '<rect x="520" y="250" width="420" height="16" rx="3" fill="#2A2118"/>';
      s += '<rect x="548" y="266" width="14" height="64" fill="#241C14"/><rect x="898" y="266" width="14" height="64" fill="#241C14"/>';
      /* 台灯与光锥 */
      s += '<path d="M560 250 L640 250 L700 330 L500 330 Z" fill="url(#ea-fall-cone)"/>';
      s += '<rect x="600" y="196" width="8" height="54" fill="#3A2E22"/><path d="M572 196 L636 196 L622 176 L586 176 Z" fill="#4A3A28"/>';
      s += '<ellipse cx="600" cy="196" rx="34" ry="6" fill="#F2D9A0" opacity="0.5"/>';
      /* 摊开的卷宗与散页 */
      s += '<g fill="#D9D2C0" opacity="0.85"><rect x="690" y="238" width="66" height="12" transform="rotate(-4 690 238)"/><rect x="770" y="236" width="58" height="12" transform="rotate(3 770 236)"/></g>';
      s += '<g fill="#CFC7B4" opacity="0.6">';
      for (var k = 0; k < 7; k++) { var px = 420 + r() * 640, py = 322 + r() * 40; s += '<rect x="' + n(px) + '" y="' + n(py) + '" width="34" height="7" transform="rotate(' + n(-24 + r() * 48) + ' ' + n(px) + ' ' + n(py) + ')"/>'; }
      s += '</g>';
      /* 走廊尽头：两个人影一前一后 */
      s += '<rect x="990" y="60" width="150" height="270" fill="#141C27"/>';
      s += '<rect x="1010" y="80" width="110" height="250" fill="#232F3F" opacity="0.7"/>';
      s += figure(1040, 330, 1.05, "#0A0F16", 0.95);
      s += figure(1096, 330, 1.0, "#0A0F16", 0.85);
      s += '<rect x="1010" y="80" width="110" height="250" fill="none" stroke="#33445A" stroke-width="2" opacity="0.5"/>';
      return s;
    },
    retire: function (r, id) {
      var s = '<defs><linearGradient id="ea-ret-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3D9B0"/><stop offset="0.55" stop-color="#E7B98A"/><stop offset="1" stop-color="#C98F6B"/></linearGradient>'
        + '<linearGradient id="ea-ret-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8C6B55"/><stop offset="1" stop-color="#5E4738"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-ret-sky)"/>';
      s += '<circle cx="' + n(820 + r() * 120) + '" cy="' + n(236 + r() * 20) + '" r="54" fill="#FBEBC8" opacity="0.85"/>';
      s += skyline(r, 0, 1200, 292, 18, 78, "#9C7A64", 0.55, 3);
      s += skyline(r, 0, 1200, 300, 10, 42, "#7E6050", 0.5, 1);
      s += '<rect x="0" y="296" width="1200" height="104" fill="url(#ea-ret-ground)"/>';
      /* 梧桐与落叶 */
      s += '<g stroke="#4E3A2C" stroke-width="10" stroke-linecap="round" fill="none"><path d="M150 400 L150 210"/><path d="M150 240 L96 176"/><path d="M150 224 L206 168"/><path d="M150 200 L120 142"/><path d="M150 196 L182 136"/></g>';
      s += '<g fill="#C9823F" opacity="0.85"><ellipse cx="96" cy="158" rx="52" ry="30"/><ellipse cx="206" cy="150" rx="54" ry="30"/><ellipse cx="150" cy="120" rx="58" ry="34"/><ellipse cx="122" cy="176" rx="36" ry="22"/><ellipse cx="180" cy="172" rx="38" ry="22"/></g>';
      s += '<g fill="#B4682F" opacity="0.6">';
      for (var i = 0; i < 12; i++) { var lx = 60 + r() * 1080, ly = 318 + r() * 70; s += '<ellipse cx="' + n(lx) + '" cy="' + n(ly) + '" rx="6" ry="2.6" transform="rotate(' + n(r() * 60 - 30) + ' ' + n(lx) + ' ' + n(ly) + ')"/>'; }
      s += '</g>';
      /* 长椅与坐着的人 */
      s += '<g fill="#3F2D21"><rect x="700" y="286" width="190" height="10" rx="3"/><rect x="712" y="256" width="166" height="8" rx="3"/><rect x="716" y="296" width="8" height="52"/><rect x="866" y="296" width="8" height="52"/></g>';
      s += figureSeat(762, 286, 1.0, "#2E2118", 0.95);
      s += figureSeat(820, 286, 0.98, "#35261B", 0.95);
      s += birds(r, 4, 560 + r() * 260, 110 + r() * 50, 180, "#5E4738", 0.55);
      return s;
    },
    reform: function (r, id) {
      var s = '<defs><linearGradient id="ea-ref-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6E3C4"/><stop offset="0.5" stop-color="#F0C896"/><stop offset="1" stop-color="#E3A76E"/></linearGradient>'
        + '<linearGradient id="ea-ref-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6E5A48"/><stop offset="1" stop-color="#463A30"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-ref-sky)"/>';
      s += '<circle cx="' + n(260 + r() * 140) + '" cy="' + n(212 + r() * 26) + '" r="66" fill="#FFF3D6" opacity="0.9"/>';
      s += skyline(r, 760, 1200, 300, 40, 140, "#B98B66", 0.5, 2);
      s += '<rect x="0" y="300" width="1200" height="100" fill="url(#ea-ref-ground)"/>';
      /* 塔吊 */
      s += '<g stroke="#4A3626" stroke-linecap="round" fill="none">';
      s += '<path d="M300 300 L300 96" stroke-width="9"/><path d="M300 96 L560 96" stroke-width="7"/><path d="M300 96 L190 110" stroke-width="6"/><path d="M300 120 L420 96" stroke-width="3"/><path d="M300 150 L360 96" stroke-width="3"/>';
      s += '<path d="M520 96 L520 168" stroke-width="3"/><path d="M520 168 L508 180 L532 180 Z" stroke-width="3" fill="#4A3626"/>';
      s += '<path d="M820 300 L820 130" stroke-width="8"/><path d="M820 130 L1010 130" stroke-width="6"/><path d="M820 152 L920 130" stroke-width="3"/><path d="M820 176 L880 130" stroke-width="3"/>';
      s += '<path d="M970 130 L970 196" stroke-width="3"/><path d="M970 196 L958 208 L982 208 Z" stroke-width="3" fill="#4A3626"/>';
      s += '</g>';
      /* 在建楼架 */
      s += '<g stroke="#3E3128" stroke-width="5" fill="none">';
      for (var i = 0; i < 4; i++) { var bx = 380 + i * 104, bh = 70 + (i % 2) * 44; s += '<rect x="' + bx + '" y="' + (300 - bh) + '" width="82" height="' + bh + '" fill="#5A4A3C" fill-opacity="0.28"/><path d="M' + bx + ' ' + (300 - bh) + ' L' + (bx + 82) + ' 300"/><path d="M' + (bx + 82) + ' ' + (300 - bh) + ' L' + bx + ' 300"/>'; }
      s += '</g>';
      s += '<g fill="#2F251D"><rect x="0" y="322" width="1200" height="6" opacity="0.4"/><rect x="0" y="352" width="1200" height="6" opacity="0.3"/></g>';
      /* 看图纸的两个人 */
      s += figure(660, 330, 1.1, "#241C15", 0.95);
      s += figure(708, 330, 1.06, "#2B2118", 0.95);
      s += '<rect x="646" y="292" width="76" height="10" rx="2" fill="#E9DCC2" opacity="0.9" transform="rotate(-8 646 292)"/>';
      return s;
    },
    develop: function (r, id) {
      var s = '<defs><linearGradient id="ea-dev-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE0EA"/><stop offset="0.55" stop-color="#F1E4CC"/><stop offset="1" stop-color="#F6D9B4"/></linearGradient>'
        + '<linearGradient id="ea-dev-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9BCC4"/><stop offset="1" stop-color="#6F8794"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-dev-sky)"/>';
      s += '<circle cx="' + n(880 + r() * 120) + '" cy="' + n(120 + r() * 30) + '" r="44" fill="#FFF6DC" opacity="0.9"/>';
      s += skyline(r, 0, 1200, 262, 40, 150, "#7F95A6", 0.55, 2);
      s += skyline(r, 120, 1080, 270, 26, 96, "#5C7386", 0.65, 1);
      s += '<rect x="0" y="270" width="1200" height="130" fill="url(#ea-dev-water)"/>';
      /* 桥 */
      s += '<g stroke="#40525F" fill="none"><path d="M0 286 Q600 226 1200 286" stroke-width="5"/><path d="M180 282 Q180 244 180 236 M420 270 Q420 238 420 230 M780 270 Q780 238 780 230 M1020 282 Q1020 244 1020 236" stroke-width="3"/><path d="M0 292 L1200 292" stroke-width="3" opacity="0.6"/></g>';
      /* 水面反光 */
      s += '<g stroke="#F6E3C4" stroke-width="2" opacity="0.45">';
      for (var i = 0; i < 14; i++) { var wx = 60 + r() * 1080, wy = 300 + r() * 84, ww = 18 + r() * 44; s += '<path d="M' + n(wx) + ' ' + n(wy) + ' h' + n(ww) + '"/>'; }
      s += '</g>';
      /* 江堤与看城的人 */
      s += '<rect x="0" y="360" width="1200" height="40" fill="#4E4A44"/>';
      s += '<rect x="0" y="356" width="1200" height="6" fill="#6A655C"/>';
      s += figure(596, 356, 1.25, "#26303A", 0.95);
      s += birds(r, 6, 420 + r() * 300, 92 + r() * 40, 220, "#40525F", 0.55);
      return s;
    },
    people: function (r, id) {
      var s = '<defs><linearGradient id="ea-peo-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9EEF0"/><stop offset="0.6" stop-color="#F5EBDD"/><stop offset="1" stop-color="#EBD9C0"/></linearGradient>'
        + '<linearGradient id="ea-peo-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9D0BE"/><stop offset="1" stop-color="#B8AC96"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-peo-sky)"/>';
      s += '<circle cx="' + n(600 + (r() - 0.5) * 200) + '" cy="86" r="120" fill="#FFF7E4" opacity="0.5"/>';
      /* 老墙与空画框 */
      s += '<rect x="0" y="180" width="1200" height="220" fill="url(#ea-peo-wall)"/>';
      s += '<rect x="0" y="180" width="1200" height="10" fill="#9E917A" opacity="0.7"/>';
      s += '<g><rect x="506" y="92" width="188" height="132" rx="4" fill="#3E3226"/><rect x="520" y="106" width="160" height="104" fill="#F3EAD8"/>'
        + '<circle cx="600" cy="146" r="24" fill="#D9CBB0"/><path d="M560 210 Q600 168 640 210 Z" fill="#D9CBB0"/></g>';
      /* 树下的人影：送行的人群，由远及近 */
      s += '<g stroke="#5E4E3C" stroke-width="9" stroke-linecap="round" fill="none"><path d="M120 400 L120 220"/><path d="M120 252 L58 190"/><path d="M120 240 L184 180"/></g>';
      s += '<g fill="#9BA57A" opacity="0.85"><ellipse cx="58" cy="172" rx="62" ry="34"/><ellipse cx="184" cy="162" rx="64" ry="36"/><ellipse cx="120" cy="140" rx="70" ry="38"/></g>';
      var xs = [260, 320, 372, 700, 752, 812, 884, 950, 1012, 1068];
      for (var i = 0; i < xs.length; i++) {
        var sc = 0.72 + (i % 3) * 0.12 + r() * 0.1;
        s += figure(xs[i], 398, sc, i % 2 ? "#3B342C" : "#2E2A24", 0.78 + r() * 0.16);
      }
      s += birds(r, 5, 760 + r() * 200, 70 + r() * 30, 200, "#6A5D4C", 0.45);
      return s;
    },
    death: function (r, id) {
      var s = '<defs><linearGradient id="ea-dea-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F1622"/><stop offset="1" stop-color="#1E2A3A"/></linearGradient>'
        + '<linearGradient id="ea-dea-moon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCE6F2" stop-opacity="0.5"/><stop offset="1" stop-color="#DCE6F2" stop-opacity="0.02"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-dea-sky)"/>' + stars(r, 30, 150, "#D8E2F0", 0.5);
      /* 窗与月 */
      s += '<rect x="410" y="34" width="380" height="250" fill="#16202E" stroke="#2A3A50" stroke-width="4"/>';
      s += '<g stroke="#2A3A50" stroke-width="4"><path d="M600 34 L600 284"/><path d="M410 150 L790 150"/></g>';
      s += '<circle cx="' + n(690 + r() * 40) + '" cy="' + n(84 + r() * 16) + '" r="30" fill="#E6EEF8" opacity="0.9"/>';
      s += '<path d="M600 34 L790 284 L600 284 Z" fill="url(#ea-dea-moon)" opacity="0.5"/>';
      /* 桌、熄掉的台灯、凉了的茶杯、叠好的文件 */
      s += '<rect x="0" y="330" width="1200" height="70" fill="#0D131B"/>';
      s += '<rect x="360" y="252" width="480" height="16" rx="3" fill="#2B2219"/>';
      s += '<rect x="386" y="268" width="14" height="62" fill="#241C14"/><rect x="800" y="268" width="14" height="62" fill="#241C14"/>';
      s += '<g fill="#3A2E22"><rect x="560" y="214" width="7" height="38"/><path d="M536 214 L592 214 L580 196 L548 196 Z"/></g>';
      s += '<rect x="474" y="236" width="26" height="16" rx="3" fill="#CFC7B4" opacity="0.85"/><path d="M500 240 q10 4 0 8" fill="none" stroke="#CFC7B4" stroke-width="2" opacity="0.85"/>';
      s += '<g fill="#D9D2C0" opacity="0.8"><rect x="660" y="240" width="80" height="12"/><rect x="664" y="226" width="80" height="12"/></g>';
      /* 搭在椅背上的外套、空椅子 */
      s += '<g fill="#1E2836"><rect x="860" y="250" width="120" height="10" rx="3"/><rect x="866" y="222" width="104" height="8" rx="3"/><rect x="872" y="260" width="8" height="70"/><rect x="954" y="260" width="8" height="70"/></g>';
      s += '<path d="M846 250 Q850 206 884 210 L884 300 Q862 304 850 292 Z" fill="#2C3A4C" opacity="0.9"/>';
      return s;
    },
    family: function (r, id) {
      var s = '<defs><linearGradient id="ea-fam-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A2F38"/><stop offset="0.6" stop-color="#3A3E44"/><stop offset="1" stop-color="#23272E"/></linearGradient>'
        + '<linearGradient id="ea-fam-win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6E7A8C"/><stop offset="1" stop-color="#C9A98A"/></linearGradient></defs>';
      s += '<rect width="1200" height="400" fill="url(#ea-fam-bg)"/>';
      /* 窗：黄昏 */
      s += '<rect x="430" y="44" width="340" height="214" fill="url(#ea-fam-win)" stroke="#1B1F26" stroke-width="5"/>';
      s += '<g stroke="#1B1F26" stroke-width="5"><path d="M600 44 L600 258"/><path d="M430 152 L770 152"/></g>';
      s += skyline(r, 436, 766, 256, 12, 60, "#4B5361", 0.55, 1);
      /* 餐桌：凉了的饭菜，一把拉开的椅子 */
      s += '<rect x="0" y="330" width="1200" height="70" fill="#1B1E24"/>';
      s += '<rect x="300" y="256" width="600" height="18" rx="4" fill="#3B2E22"/><rect x="332" y="274" width="16" height="60" fill="#2E241A"/><rect x="852" y="274" width="16" height="60" fill="#2E241A"/>';
      s += '<g fill="#CFC7B4" opacity="0.85"><ellipse cx="430" cy="250" rx="40" ry="9"/><ellipse cx="600" cy="250" rx="46" ry="10"/><ellipse cx="766" cy="250" rx="38" ry="9"/></g>';
      s += '<g fill="#8C3A2B" opacity="0.55"><ellipse cx="430" cy="247" rx="22" ry="4"/><ellipse cx="600" cy="247" rx="26" ry="5"/></g>';
      /* 三把椅子，其中一把拉开、歪着 */
      s += '<g fill="#2A2119"><rect x="360" y="212" width="9" height="70"/><rect x="352" y="276" width="44" height="9"/><rect x="700" y="212" width="9" height="70"/><rect x="692" y="276" width="44" height="9"/></g>';
      s += '<g fill="#33271C" transform="rotate(14 930 300)"><rect x="918" y="206" width="10" height="76"/><rect x="908" y="276" width="48" height="10"/></g>';
      /* 墙上停摆的钟 */
      s += '<circle cx="600" cy="24" r="0" fill="none"/>';
      /* 窗边一个人的背影 */
      s += figure(560, 330, 1.2, "#12151A", 0.95);
      return s;
    }
  };

  /* 写实插画接入位：外部出图（_dev/美术出图指令_给外部AI.md）交付后在此填路径，
     例：ART.peak = "assets/endings/end-peak.jpg"；为 null 时用矢量场景，图片加载失败自动回退矢量 */
  var ART = { peak: null, fall: null, retire: null, reform: null, develop: null, people: null, death: null, family: null };
  function setArt(fam, file) { if (Object.prototype.hasOwnProperty.call(ART, fam)) ART[fam] = file || null; }
  function imgOk(img) {
    var d = img.parentNode; if (!d) return;
    var s = d.querySelector(".ea-svg"); if (s) s.style.display = "none";
    if (d.classList) d.classList.add("has-img");
  }
  function imgErr(img) {
    var d = img.parentNode; if (!d) return;
    var s = d.querySelector(".ea-svg"); if (s) s.style.display = "";
    var em = d.querySelector(".eart-cap em"); if (em) em.textContent = "原创矢量场景 · 随本局历程生成";
    if (d.classList) d.classList.remove("has-img");
    img.remove();
  }

  function svgFor(ended, G) {
    var key = String(ended || "");
    var fam = FAMILY[key] || "retire";
    var seed = hash(key + "|" + ((G && G.seed) || 0) + "|" + ((G && G.year) || 0));
    var r = rng(seed);
    var inner = SCENES[fam](r, key);
    var label = FAMILY_NAME[fam] || "结局";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400" width="1200" height="400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="结局画面：' + label + '" class="ea-svg">' + inner + '</svg>';
  }
  function html(ended, G) {
    var fam = FAMILY[String(ended || "")] || "retire";
    var file = ART[fam];
    /* 外部交付自动接入：ART 未手工登记时，探测约定文件 assets/endings/end-<族>.jpg；
       探到就自动用位图并在结局屏重画一次，没探到保持矢量场景 */
    var X = root.HX && root.HX.extArt;
    if (!file && X) {
      if (X.has("ending", fam)) file = X.url("ending", fam);
      else {
        X.probe("ending", fam, function (ok) {
          if (ok) X.rerenderIf(function () { return root.G && root.G.ended; });
        });
        if (X.has("ending", fam)) file = X.url("ending", fam);
      }
    }
    var media = file
      ? ('<img class="ea-img" src="' + String(file).replace(/"/g, "&quot;") + '" alt="结局画面：' + (FAMILY_NAME[fam] || "结局")
        + '" onload="HX.endArt._imgOk(this)" onerror="HX.endArt._imgErr(this)">'
        + svgFor(ended, G).replace('class="ea-svg"', 'class="ea-svg" style="display:none"'))
      : svgFor(ended, G);
    var note = file ? "原创插画 · 随本局历程生成" : "原创矢量场景 · 随本局历程生成";
    return '<div class="eart" data-fam="' + fam + '">' + media
      + '<div class="eart-cap"><span>结局画面 · ' + (FAMILY_NAME[fam] || "结局") + '</span><em>' + note + '</em></div></div>';
  }

  HX.endArt = { svgFor: svgFor, html: html, FAMILY: FAMILY, FAMILY_NAME: FAMILY_NAME, families: Object.keys(SCENES), _hash: hash, setArt: setArt, ART: ART, _imgOk: imgOk, _imgErr: imgErr };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
