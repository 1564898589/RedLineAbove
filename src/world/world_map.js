/* ============================================================
   HX.worldMap —— 国际世界「世界地图」：五大洲 + 34 国疆域
   ------------------------------------------------------------
   0.26.0 起整体重做（以本国真实地理为准扩展，不再拿插画底图硬套形状）：
   · 东澜是岛国：直接采用全国地图同一份真实海岸线（GEO_LAND_PATH，大陆 262 点 + 15 离岛）
     与 32 省多边形（GEO_SHAPES，按陆地裁切），摆在中洲东南海域；
     点「东澜」放大到本国（露出 32 省界与省名），再点（或双击 / 按钮）进入全国地图屏，
     那里是同一份海岸线与省界，可继续下钻市 / 县 / 乡镇 / 村——外面什么形状，放大进去还是什么形状；
   · 中洲大陆（其余 12 国）与北洲 / 西洲 / 东洲 / 南洲（21 国）用同一套矢量地图语言：
     纸纹地形陆地 + 浅滩晕 + 海岸墨线 + 同系多档国色（正片叠底）+ 有机抖动国界；
   · 疆域为加权 Voronoi（幂图）裁在大陆轮廓内；首都点 / 战争与世仇连线 / 经纬网 /
     指北针 / 比例尺 / 图框 / 暗角 / 海域名 / 大洲名；
   · 标签屏幕定尺（不随缩放变大变小）+ 碰撞避让；放大后自动露出被挤掉的国名与 32 省名；
   · 滚轮以指针为中心缩放、按钮缩放、拖动平移、双击复位；点空白取消选择；
   · 桌面 1000×562 横版；窄屏（≤640px）640×940 纵版：大陆与东澜分槽重排、文字放大。
   几何在首次渲染时算一次并缓存；不写存档。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var W = HX.worldMap = HX.worldMap || {};

  /* 五大洲轮廓：从写实底图 assets/world/world-bg.jpg 的陆地掩码提取（500×281 网格 → 1000×562 世界坐标，RDP 抽稀）
     与底图海岸线一一对应，国界用幂图裁在大洲轮廓内即得贴合真实海岸线的疆域 */
  var CONT = [
    { id: "bei", n: "北洲", path: "246.0,8.0 268.0,14.0 302.0,8.0 308.0,14.0 346.0,10.0 356.0,12.0 364.0,28.0 424.0,22.0 426.0,18.0 416.0,18.0 414.0,12.0 428.0,10.0 442.0,24.0 448.0,12.0 460.0,8.0 472.0,16.0 520.0,10.0 534.0,14.0 524.0,22.0 524.0,28.0 544.0,30.0 552.0,26.0 574.0,34.0 612.0,34.0 630.0,48.0 662.0,50.0 668.0,62.0 658.0,60.0 648.0,64.0 650.0,72.0 638.0,74.0 638.0,80.0 648.0,86.0 644.0,94.0 632.0,100.0 624.0,94.0 620.0,100.0 586.0,102.0 584.0,112.0 566.0,114.0 576.0,124.0 576.0,130.0 568.0,136.0 560.0,134.0 564.0,126.0 560.0,130.0 542.0,128.0 536.0,142.0 522.0,144.0 516.0,140.0 518.0,130.0 514.0,128.0 508.0,138.0 492.0,136.0 490.0,144.0 484.0,144.0 482.0,138.0 450.0,136.0 444.0,130.0 410.0,134.0 400.0,144.0 358.0,134.0 336.0,138.0 322.0,110.0 312.0,114.0 312.0,122.0 306.0,118.0 288.0,122.0 290.0,112.0 284.0,112.0 270.0,128.0 252.0,124.0 254.0,102.0 270.0,96.0 270.0,92.0 260.0,94.0 254.0,86.0 244.0,86.0 242.0,82.0 250.0,78.0 238.0,74.0 234.0,62.0 224.0,64.0 210.0,54.0 228.0,50.0 232.0,36.0 238.0,40.0 246.0,36.0 266.0,40.0 276.0,26.0 266.0,26.0 262.0,20.0 244.0,30.0 222.0,28.0 214.0,36.0 214.0,44.0 170.0,40.0 164.0,36.0 164.0,26.0 136.0,24.0 124.0,28.0 108.0,22.0 94.0,34.0 96.0,42.0 86.0,46.0 80.0,30.0 88.0,30.0 96.0,20.0 190.0,16.0 194.0,12.0 224.0,10.0 240.0,16.0" },
    { id: "xi", n: "西洲", path: "116.0,176.0 130.0,182.0 134.0,178.0 148.0,180.0 164.0,192.0 178.0,188.0 190.0,200.0 206.0,200.0 210.0,218.0 222.0,212.0 228.0,214.0 226.0,222.0 214.0,232.0 220.0,244.0 236.0,250.0 242.0,260.0 228.0,266.0 234.0,282.0 226.0,282.0 218.0,298.0 224.0,294.0 230.0,300.0 236.0,298.0 236.0,310.0 220.0,316.0 224.0,328.0 218.0,340.0 206.0,352.0 204.0,362.0 196.0,362.0 184.0,372.0 186.0,380.0 180.0,378.0 176.0,364.0 166.0,372.0 158.0,372.0 150.0,360.0 134.0,368.0 132.0,360.0 140.0,354.0 130.0,344.0 122.0,344.0 112.0,358.0 106.0,358.0 110.0,332.0 104.0,330.0 92.0,336.0 74.0,320.0 76.0,314.0 68.0,304.0 70.0,292.0 76.0,288.0 70.0,268.0 74.0,266.0 72.0,246.0 78.0,242.0 62.0,224.0 68.0,200.0 74.0,192.0 96.0,192.0" },
    { id: "zhong", n: "中洲", path: "504.0,142.0 530.0,148.0 536.0,154.0 534.0,162.0 502.0,166.0 492.0,174.0 494.0,182.0 488.0,190.0 466.0,212.0 476.0,218.0 482.0,208.0 486.0,210.0 486.0,220.0 474.0,224.0 488.0,238.0 476.0,244.0 484.0,246.0 490.0,258.0 504.0,258.0 506.0,266.0 516.0,268.0 508.0,276.0 508.0,284.0 496.0,282.0 494.0,304.0 498.0,306.0 504.0,298.0 518.0,298.0 524.0,306.0 536.0,304.0 536.0,318.0 526.0,320.0 526.0,308.0 518.0,314.0 504.0,314.0 494.0,320.0 486.0,334.0 476.0,336.0 486.0,342.0 482.0,350.0 474.0,346.0 460.0,350.0 450.0,344.0 434.0,356.0 428.0,368.0 418.0,366.0 414.0,358.0 416.0,334.0 404.0,322.0 378.0,320.0 370.0,324.0 362.0,318.0 354.0,302.0 346.0,300.0 360.0,294.0 360.0,288.0 350.0,284.0 350.0,264.0 342.0,260.0 340.0,252.0 326.0,254.0 310.0,224.0 324.0,206.0 334.0,204.0 334.0,196.0 360.0,190.0 364.0,182.0 372.0,182.0 376.0,176.0 384.0,176.0 394.0,190.0 402.0,190.0 412.0,188.0 436.0,168.0 444.0,168.0 456.0,180.0 456.0,170.0 468.0,166.0 462.0,176.0 462.0,180.0 468.0,180.0 484.0,160.0 506.0,156.0" },
    { id: "dong", n: "东洲", path: "754.0,122.0 762.0,122.0 772.0,130.0 784.0,130.0 788.0,122.0 800.0,126.0 812.0,122.0 834.0,144.0 834.0,148.0 824.0,144.0 816.0,150.0 816.0,162.0 826.0,160.0 830.0,152.0 836.0,154.0 840.0,166.0 858.0,162.0 862.0,176.0 866.0,172.0 874.0,174.0 874.0,192.0 884.0,190.0 896.0,202.0 912.0,200.0 914.0,206.0 900.0,212.0 878.0,212.0 878.0,226.0 852.0,238.0 858.0,252.0 848.0,256.0 836.0,252.0 830.0,264.0 820.0,264.0 820.0,280.0 812.0,280.0 816.0,298.0 810.0,306.0 806.0,298.0 792.0,306.0 802.0,308.0 802.0,312.0 792.0,314.0 792.0,320.0 804.0,336.0 810.0,336.0 798.0,348.0 792.0,348.0 794.0,340.0 766.0,340.0 766.0,326.0 748.0,314.0 748.0,304.0 752.0,296.0 746.0,292.0 736.0,294.0 738.0,304.0 728.0,292.0 720.0,294.0 722.0,312.0 714.0,312.0 716.0,326.0 710.0,332.0 700.0,332.0 700.0,342.0 704.0,342.0 704.0,336.0 718.0,334.0 720.0,338.0 716.0,350.0 706.0,352.0 700.0,360.0 694.0,352.0 688.0,356.0 682.0,346.0 676.0,346.0 682.0,358.0 674.0,358.0 654.0,328.0 650.0,328.0 648.0,338.0 642.0,338.0 638.0,302.0 658.0,292.0 658.0,282.0 664.0,278.0 660.0,262.0 668.0,254.0 664.0,222.0 646.0,210.0 654.0,208.0 654.0,198.0 664.0,192.0 674.0,202.0 680.0,202.0 680.0,194.0 698.0,198.0 692.0,186.0 704.0,178.0 714.0,180.0 726.0,168.0 724.0,156.0 714.0,146.0 728.0,136.0 742.0,136.0" },
    { id: "nan", n: "南洲", path: "388.0,416.0 400.0,416.0 404.0,424.0 414.0,428.0 422.0,424.0 428.0,428.0 442.0,426.0 446.0,434.0 456.0,438.0 472.0,430.0 498.0,428.0 510.0,442.0 520.0,442.0 530.0,450.0 556.0,446.0 574.0,458.0 586.0,458.0 590.0,452.0 582.0,446.0 590.0,444.0 610.0,458.0 620.0,448.0 628.0,448.0 648.0,458.0 682.0,460.0 680.0,470.0 700.0,472.0 704.0,482.0 698.0,484.0 694.0,478.0 672.0,474.0 672.0,480.0 680.0,484.0 682.0,498.0 646.0,502.0 644.0,508.0 656.0,510.0 656.0,514.0 626.0,518.0 622.0,502.0 604.0,504.0 600.0,510.0 584.0,504.0 580.0,510.0 570.0,512.0 562.0,502.0 562.0,494.0 528.0,496.0 528.0,502.0 542.0,500.0 548.0,504.0 546.0,510.0 534.0,512.0 528.0,506.0 522.0,510.0 494.0,508.0 476.0,514.0 470.0,522.0 456.0,524.0 450.0,520.0 446.0,528.0 432.0,526.0 430.0,530.0 424.0,526.0 394.0,528.0 390.0,522.0 380.0,520.0 364.0,524.0 350.0,518.0 324.0,524.0 310.0,516.0 294.0,516.0 296.0,510.0 324.0,508.0 326.0,500.0 322.0,496.0 334.0,490.0 334.0,482.0 324.0,486.0 320.0,494.0 306.0,494.0 296.0,500.0 294.0,490.0 288.0,496.0 266.0,492.0 256.0,472.0 242.0,472.0 240.0,466.0 244.0,462.0 258.0,466.0 264.0,456.0 274.0,458.0 278.0,450.0 286.0,452.0 296.0,438.0 296.0,434.0 286.0,434.0 288.0,424.0 300.0,434.0 330.0,434.0 332.0,430.0 342.0,434.0 354.0,422.0 386.0,420.0" }
  ];
  /* 旧气泡图的大陆包围盒（把旧国家坐标按比例映射进新大陆轮廓） */
  var OLD_BB = {
    zhong: [120, 140, 430, 455], bei: [170, 40, 620, 145], xi: [25, 270, 185, 520],
    nan: [415, 310, 615, 545], dong: [670, 40, 975, 490]
  };
  /* 各国「体量」权重（幂图权重）：档位越大疆域越宽 */
  /* 体量系数：按大陆人均格面积折算成幂图权重（超级大国 ≈ 2.4 倍均值，城邦 ≈ 0.3 倍） */
  var TIER_F = { super: 1.6, great: 1.32, mid: 1.08, small: 0.82, city: 0.55 };
  var VB = { w: 1000, h: 562 };
  var CP_VB = { w: 640, h: 940 };
  /* 东澜实形在桌面世界坐标里的落位：中洲大陆东南海域（比例 0.068 → 约 61×66） */
  var OWN_CONT = "zhong";
  var OWN_XF = { s: 0.085, tx: 592, ty: 300 };
  /* 窄屏纵版：各洲与东澜分槽重排（translate + scale） */
  var CP_SLOT = {
    bei: { s: 1.12, x: 55, y: 26, bx: 224, by: 41 },
    xi: { s: 1.22, x: 36, y: 168, bx: 67, by: 181 },
    zhong: { s: 1.34, x: 296, y: 156, bx: 315, by: 153 },
    dong: { s: 1.28, x: 150, y: 470, bx: 640, by: 126 },
    nan: { s: 1.08, x: 48, y: 800, bx: 258, by: 424 }
  };
  var CP_OWN = { s: 1.5, cx: 565, cy: 690 };
  /* 大洲名位置：桌面在海上，窄屏在每槽左上 */
  var D_CL = { bei: [702, 44], xi: [150, 402], zhong: [418, 392], dong: [700, 400], nan: [505, 548] };
  var CP_CL = { bei: [60, 20], xi: [40, 160], zhong: [300, 148], dong: [154, 462], nan: [52, 792] };
  /* 海域名（仅桌面）：[文字, x, y, 字号] */
  var D_SEA = [
    ["北 境 冰 海", 786, 84, 12.5], ["西 洋", 34, 470, 12.5], ["东 洋", 922, 404, 13],
    ["南 海", 728, 505, 12.5], ["内 海", 590, 176, 11]
  ];
  /* 同系四档配色：按国名哈希取一档，邻国不同色；正片叠底压在纸纹陆地上 */
  var PAL = {
    fr: ["#6FB592", "#5CA886", "#7DC09E", "#4F9C7C"],
    ne: ["#EDC26A", "#E5B65C", "#F2CC7C", "#DDAE52"],
    co: ["#E38973", "#D97A64", "#E89783", "#CE6E59"]
  };
  var DOT_R = { super: 3.5, great: 3.1, mid: 2.7, small: 2.1, city: 1.7 };
  var LBL_FS = { super: 15, great: 14.2, mid: 13.2, small: 12, city: 11 };
  var LBL_PRI = { super: 60, great: 52, mid: 44, small: 36, city: 30 };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pts(path) { return path.split(" ").map(function (p) { var a = p.split(","); return [+a[0], +a[1]]; }); }
  function dPath(poly) { return "M" + poly.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join("L") + "Z"; }
  function polyArea(poly) {
    var s = 0;
    for (var i = 0; i < poly.length; i++) { var a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(s) / 2;
  }
  function polyCentroid(poly) {
    var cx = 0, cy = 0, a = 0;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length], cr = p[0] * q[1] - q[0] * p[1];
      a += cr; cx += (p[0] + q[0]) * cr; cy += (p[1] + q[1]) * cr;
    }
    if (Math.abs(a) < 1e-6) { cx = 0; cy = 0; poly.forEach(function (p) { cx += p[0]; cy += p[1]; }); return [cx / poly.length, cy / poly.length]; }
    return [cx / (3 * a), cy / (3 * a)];
  }
  function bboxOf(poly) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    poly.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; });
    return [x0, y0, x1, y1];
  }
  function inPoly(poly, pt) {
    var x = pt[0], y = pt[1], inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  /* 半平面裁切：保留 a*x + b*y <= c 的一侧 */
  function clipHalf(poly, a, b, c) {
    var out = [], n = poly.length;
    for (var i = 0; i < n; i++) {
      var P = poly[i], Q = poly[(i + 1) % n];
      var dp = a * P[0] + b * P[1] - c, dq = a * Q[0] + b * Q[1] - c;
      if (dp <= 0) out.push(P);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
        var t = dp / (dp - dq);
        out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
      }
    }
    return out;
  }
  /* 若锚点落在大陆外，沿锚点→质心方向二分收进轮廓内 */
  function pullIn(poly, pt, cen) {
    if (inPoly(poly, pt)) return pt;
    var lo = 0, hi = 1;
    for (var k = 0; k < 22; k++) {
      var m = (lo + hi) / 2, q = [pt[0] + (cen[0] - pt[0]) * m, pt[1] + (cen[1] - pt[1]) * m];
      if (inPoly(poly, q)) hi = m; else lo = m;
    }
    return [pt[0] + (cen[0] - pt[0]) * hi, pt[1] + (cen[1] - pt[1]) * hi];
  }
  /* 闭合多边形 Chaikin 切角平滑（每轮点数翻倍） */
  function chaikin(poly, it) {
    var p = poly;
    for (var k = 0; k < it; k++) {
      var out = [];
      for (var i = 0; i < p.length; i++) {
        var a = p[i], b = p[(i + 1) % p.length];
        out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      p = out;
    }
    return p;
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var qx = ax + dx * t, qy = ay + dy * t;
    return Math.sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy));
  }
  function hstr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function nz(key, k) { return ((hstr(key + "#" + k) % 2000) / 1000) - 1; }

  /* ---------- 纸纹陆地（运行时生成可平铺地形纹理，不依赖外部底图） ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function tileNoise(size, grid, seed) {
    var rnd = mulberry32(seed), g = new Float32Array(grid * grid), i;
    for (i = 0; i < g.length; i++) g[i] = rnd();
    var out = new Float32Array(size * size);
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var fx = x / size * grid, fy = y / size * grid;
      var x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var x1 = (x0 + 1) % grid, y1 = (y0 + 1) % grid; x0 %= grid; y0 %= grid;
      var a = g[y0 * grid + x0], b = g[y0 * grid + x1], c = g[y1 * grid + x0], d = g[y1 * grid + x1];
      out[y * size + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    return out;
  }
  function fbm(size, seed, base) {
    var out = new Float32Array(size * size), amp = 0.5, tot = 0;
    for (var o = 0; o < 4; o++) {
      var n = tileNoise(size, base * (1 << o), seed + o * 97);
      for (var i = 0; i < out.length; i++) out[i] += n[i] * amp;
      tot += amp; amp *= 0.5;
    }
    for (var j = 0; j < out.length; j++) out[j] /= tot;
    return out;
  }
  var _tex = null;
  function landTexture() {
    if (_tex !== null) return _tex;
    _tex = "";
    try {
      if (!root.document || !root.document.createElement) return _tex;
      var S = 160, h1 = fbm(S, 1337, 3), h2 = fbm(S, 909, 2);
      var c = root.document.createElement("canvas"); c.width = c.height = S;
      var ctx = c.getContext("2d"); if (!ctx) return _tex;
      var img = ctx.createImageData(S, S);
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var i = y * S + x;
        var hl = h1[y * S + ((x - 1 + S) % S)], hr = h1[y * S + ((x + 1) % S)];
        var hu = h1[((y - 1 + S) % S) * S + x], hd = h1[((y + 1) % S) * S + x];
        var shade = 1 + ((hl - hr) + (hu - hd)) * 3.0 + (h2[i] - 0.5) * 0.09;
        shade = clamp(shade, 0.82, 1.08);
        img.data[i * 4] = clamp(233 * shade, 0, 255);
        img.data[i * 4 + 1] = clamp(226 * shade, 0, 255);
        img.data[i * 4 + 2] = clamp(208 * shade, 0, 255);
        img.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      _tex = c.toDataURL("image/jpeg", 0.86);
    } catch (e) { _tex = ""; }
    return _tex;
  }

  /* ---------- 东澜实形：全国地图同一份海岸线 + 32 省（960×1034 空间） ---------- */
  function xfPath(d, xf) {
    return String(d || "").replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, function (m, x, y) {
      return (xf.tx + (+x - 480) * xf.s).toFixed(2) + "," + (xf.ty + (+y - 517) * xf.s).toFixed(2);
    });
  }
  function parsePts(d) {
    var out = [], re = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, m;
    while ((m = re.exec(d))) out.push([+m[1], +m[2]]);
    return out;
  }
  function ownGeom() {
    var land = (typeof root.GEO_LAND_PATH === "string" && root.GEO_LAND_PATH) || "";
    var shapes = root.GEO_SHAPES || {};
    var provs = root.GEO_PROVS || [];
    if (!land || !Object.keys(shapes).length) return null;
    var xf = OWN_XF;
    function mp(p) { return [xf.tx + (p[0] - 480) * xf.s, xf.ty + (p[1] - 517) * xf.s]; }
    var all = parsePts(land);
    if (all.length < 20) return null;
    var worldPts = all.map(mp);
    var landWorld = xfPath(land, xf);
    var provOut = [], labelPts = [];
    provs.forEach(function (pr) {
      var sh = shapes[pr.k]; if (!sh) return;
      var lp = pr.label || pr.dot || sh.c || [480, 517];
      var w = mp(lp);
      labelPts.push(w);
      provOut.push({ k: pr.k, name: pr.name, d: xfPath(sh.d || "", xf), lx: w[0], ly: w[1] });
    });
    /* 首都星标：首都特区（P01 / hx32.CAPITAL_ID）的标注点 */
    var capK = (HX.hx32 && HX.hx32.CAPITAL_ID) || "P01", star = null;
    for (var pi = 0; pi < provs.length; pi++) {
      if (provs[pi].k === capK) { star = mp(provs[pi].label || provs[pi].dot || [480, 517]); break; }
    }
    if (!star) star = [xf.tx, xf.ty];
    /* 国名锚点：32 省标注点均值 */
    var lx = 0, ly = 0;
    labelPts.forEach(function (p) { lx += p[0]; ly += p[1]; });
    lx /= Math.max(1, labelPts.length); ly /= Math.max(1, labelPts.length);
    if (!inPoly(worldPts, [lx, ly])) { lx = xf.tx; ly = xf.ty; }
    var bb = bboxOf(worldPts);
    var title = String(root.GEO_COUNTRY || "东澜共和国");
    return {
      ok: true, xf: xf, land: land, landWorld: landWorld, pts: worldPts, bb: bb, cen: [lx, ly], lbCen: [lx, ly],
      star: star, provs: provOut, title: title,
      short: title.replace(/(共和国|联邦|帝国|王国|公国|汗国|联盟)$/, "").slice(0, 4) || "东澜"
    };
  }

  var _geo = null;
  function build() {
    if (_geo) return _geo;
    var D = HX.intlData || {};
    var C = D.COUNTRIES || [];
    var conts = {};
    CONT.forEach(function (c) {
      var raw = chaikin(pts(c.path), 1);
      conts[c.id] = { id: c.id, n: c.n, path: dPath(raw), poly: raw, bb: bboxOf(raw), cen: polyCentroid(raw), sites: [], segs: null };
    });
    var own = ownGeom();
    /* 旧坐标按大陆包围盒映射到新轮廓内 */
    function mapPt(cont, x, y) {
      var o = OLD_BB[cont], n = conts[cont].bb;
      var u = (x - o[0]) / (o[2] - o[0]), v = (y - o[1]) / (o[3] - o[1]);
      u = clamp(u, 0.08, 0.92); v = clamp(v, 0.08, 0.92);
      return [n[0] + u * (n[2] - n[0]), n[1] + v * (n[3] - n[1])];
    }
    C.forEach(function (co) {
      var ct = conts[co.cont]; if (!ct) return;
      var p = pullIn(ct.poly, mapPt(co.cont, +co.x || 0, +co.y || 0), ct.cen);
      ct.sites.push({ id: co.id, co: co, x: p[0], y: p[1], f: (TIER_F[co.tier] || 1), own: false, cont: co.cont });
    });
    /* 权重换算成绝对量：该洲平均格面积 × 体量系数 */
    CONT.forEach(function (c) {
      var ct = conts[c.id], n = ct.sites.length; if (!n) return;
      var avg = polyArea(ct.poly) / n;
      ct.sites.forEach(function (si) { si.w = avg * (si.f || 1); });
    });
    /* 幂图里小国若夹在大国之间可能被挤成空集：逐轮抬一点权重，保证每国都有可见疆域 */
    function cellOf(ct, si) {
      var poly = ct.poly.slice(), sites = ct.sites;
      for (var j = 0; j < sites.length; j++) {
        var sj = sites[j]; if (sj === si) continue;
        var a = 2 * (sj.x - si.x), b = 2 * (sj.y - si.y);
        var cc = sj.x * sj.x + sj.y * sj.y - si.x * si.x - si.y * si.y + si.w - sj.w;
        poly = clipHalf(poly, a, b, cc);
        if (poly.length < 3) break;
      }
      return poly;
    }
    CONT.forEach(function (c) {
      var ct = conts[c.id], n = ct.sites.length; if (!n) return;
      var avg = polyArea(ct.poly) / n, minA = Math.max(16, avg * 0.1);
      for (var it = 0; it < 16; it++) {
        var starved = false;
        ct.sites.forEach(function (si) {
          var poly = cellOf(ct, si);
          var ar = poly.length >= 3 ? polyArea(poly) : 0;
          si.cell = poly;
          if (ar < minA) { si.w *= 1.32; starved = true; }
        });
        if (!starved) break;
      }
    });
    var terr = {}, total = 0, ownArea = 0;
    CONT.forEach(function (c) {
      var ct = conts[c.id], sites = ct.sites;
      ct.segs = [];
      for (var q = 0; q < ct.poly.length; q++) { var A = ct.poly[q], B = ct.poly[(q + 1) % ct.poly.length]; ct.segs.push([A[0], A[1], B[0], B[1]]); }
      sites.forEach(function (si) {
        var poly = si.cell || ct.poly.slice();
        var ar = poly.length >= 3 ? polyArea(poly) : 0;
        var cen = poly.length >= 3 ? polyCentroid(poly) : [si.x, si.y];
        terr[si.id] = { id: si.id, co: si.co, poly: poly, area: ar, cen: cen, cont: c.id, own: false, site: [si.x, si.y], bb: poly.length >= 3 ? bboxOf(poly) : [si.x - 2, si.y - 2, si.x + 2, si.y + 2], segs: ct.segs };
        total += ar;
      });
    });
    if (own) {
      ownArea = polyArea(own.pts);
      terr["own"] = { id: "own", own: true, cont: OWN_CONT, poly: own.pts, area: ownArea, cen: own.cen, bb: own.bb, site: own.star };
    }
    _geo = { conts: conts, terr: terr, total: total, ownArea: ownArea, own: own };
    return _geo;
  }

  /* ---------- 国界有机抖动：共享边两侧用同一把钥匙，端点不动，海岸边不动 ---------- */
  function nearCoast(segs, x, y) {
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (segDist(x, y, s[0], s[1], s[2], s[3]) < 0.9) return true;
    }
    return false;
  }
  function organicPoly(poly, segs) {
    if (!poly || poly.length < 3) return poly;
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var P = poly[i], Q = poly[(i + 1) % poly.length];
      out.push(P);
      var mx = (P[0] + Q[0]) / 2, my = (P[1] + Q[1]) / 2;
      if (nearCoast(segs, mx, my)) continue;
      var dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.sqrt(dx * dx + dy * dy);
      if (L < 5) continue;
      var A = (P[0] < Q[0] || (P[0] === Q[0] && P[1] < Q[1])) ? P : Q;
      var B = A === P ? Q : P;
      var key = A[0].toFixed(1) + "," + A[1].toFixed(1) + "~" + B[0].toFixed(1) + "," + B[1].toFixed(1);
      var nseg = clamp(Math.round(L / 8), 2, 6);
      var ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L;
      var px = -uy, py = ux;
      var amp = Math.min(2.6, L * 0.06);
      var rev = !(P === A);
      for (var k = 1; k < nseg; k++) {
        var t = rev ? 1 - k / nseg : k / nseg;
        var bx = A[0] + (B[0] - A[0]) * t, by = A[1] + (B[1] - A[1]) * t;
        var off = amp * Math.sin(Math.PI * t) * (0.65 * nz(key, k) + 0.35 * nz(key, k + 40));
        out.push([bx + px * off, by + py * off]);
      }
    }
    return out;
  }

  function css() {
    if (root.document && !root.document.getElementById("hx-wm-css")) {
      var st = root.document.createElement("style");
      st.id = "hx-wm-css";
      st.textContent = [
        ".wm-svg{display:block;width:100%;height:auto;background:#A9C2C6;border-radius:12px;border:1px solid var(--line,#D8CFBB);touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;overflow:hidden}",
        ".wm-svg:active{cursor:grabbing}",
        ".wm-svg .wm-sea{pointer-events:none}",
        ".wm-svg .wm-grat{fill:none;stroke:rgba(48,66,72,.18);stroke-width:.8;pointer-events:none;vector-effect:non-scaling-stroke}",
        ".wm-svg .wm-land{stroke:none;pointer-events:none}",
        ".wm-svg .wm-base{pointer-events:none}",
        ".wm-svg.wm-based .wm-cg .wm-land{display:none}",
        ".wm-svg.wm-based .wm-terr{fill-opacity:.54}",
        ".wm-svg.wm-based .wm-terr:hover{fill-opacity:.66}",
        ".wm-svg.wm-based .wm-terr.on{fill-opacity:.88}",
        ".wm-svg.wm-based .wm-cg .wm-halo{opacity:.22}",
        ".wm-svg.wm-based .wm-cg .wm-shelf{opacity:.12}",
        ".wm-svg.wm-based .wm-cg .wm-coast{opacity:.55;stroke-width:1.1}",
        ".wm-svg.wm-based.wm-nobase .wm-cg .wm-land{display:block}",
        ".wm-svg.wm-based.wm-nobase .wm-terr{fill-opacity:.66}",
        ".wm-svg .wm-shelf{fill:none;stroke:#D3E4E2;stroke-width:20;stroke-linejoin:round;opacity:.3;pointer-events:none}",
        ".wm-svg .wm-halo{fill:none;stroke:#EDF4F1;stroke-width:6;stroke-linejoin:round;opacity:.42;pointer-events:none}",
        ".wm-svg .wm-coast{fill:none;stroke:#3A5568;stroke-width:1.5;stroke-linejoin:round;opacity:.82;pointer-events:none;vector-effect:non-scaling-stroke}",
        ".wm-svg .wm-terr{stroke:#4E3F2C;stroke-width:1;stroke-linejoin:round;fill-opacity:.66;mix-blend-mode:multiply;cursor:pointer;vector-effect:non-scaling-stroke;transition:fill-opacity .12s,stroke-width .12s}",
        ".wm-svg .wm-terr:hover{fill-opacity:.82;stroke-width:1.5}",
        ".wm-svg .wm-terr.on{fill-opacity:.95;stroke:#16324A;stroke-width:2.6;filter:drop-shadow(0 0 2.5px rgba(22,50,74,.55))}",
        ".wm-svg .nd{cursor:pointer;transition:none}",
        ".wm-svg .nd:hover,.wm-svg.itl-map .nd:hover{opacity:1}",
        ".wm-svg .wm-ownfill{fill:#E7B65A;fill-opacity:.8;mix-blend-mode:multiply;pointer-events:none}",
        ".wm-svg .wm-ownhatch{opacity:.5;pointer-events:none}",
        ".wm-svg .wm-prov{fill:none;stroke:#7E3224;stroke-width:.55;stroke-opacity:.62;stroke-linejoin:round;pointer-events:none;vector-effect:non-scaling-stroke;opacity:0;transition:opacity .15s}",
        ".wm-svg.wm-zoom .wm-prov{opacity:1}",
        ".wm-svg .wm-ownline{fill:none;stroke:#8C3A2B;stroke-width:1.9;stroke-linejoin:round;pointer-events:none;vector-effect:non-scaling-stroke}",
        ".wm-svg .wm-cap{fill:#FBF4E2;stroke:#3B4E5C;stroke-width:1;pointer-events:none}",
        ".wm-svg .wm-cap-d{fill:#3B4E5C;pointer-events:none}",
        ".wm-svg .wm-star{fill:#F3CF72;stroke:#27384B;stroke-width:1.4;stroke-linejoin:round;pointer-events:none}",
        ".wm-svg .wm-lb{fill:#2B2316;paint-order:stroke;stroke:#FBF6E8;stroke-width:2.8px;stroke-linejoin:round;font-weight:700;pointer-events:none;text-anchor:middle;dominant-baseline:central}",
        ".wm-svg .wm-lb.sel{fill:#7E2A1C}",
        ".wm-svg .wm-ownlb{fill:#5C2A1B;stroke-width:3.2px;letter-spacing:.04em}",
        ".wm-svg .wm-cl{fill:#5E5440;font-weight:700;letter-spacing:.22em;opacity:.82;stroke:#F4EEDC;stroke-width:2.2px;paint-order:stroke;pointer-events:none}",
        ".wm-svg .wm-sealb{fill:#4E6B70;font-style:italic;font-weight:600;letter-spacing:.32em;opacity:.6;paint-order:stroke;stroke:rgba(240,240,225,.5);stroke-width:1.6px;pointer-events:none}",
        ".wm-svg .wm-provlb{fill:#5A2A1E;font-weight:600;stroke:#F8E9C8;stroke-width:2.2px;paint-order:stroke;pointer-events:none}",
        ".wm-svg .wm-line{pointer-events:none}",
        ".wm-svg .wm-frame{fill:none;stroke:rgba(46,58,66,.4);stroke-width:1.2;pointer-events:none}",
        ".wm-svg .wm-frame2{fill:none;stroke:rgba(46,58,66,.18);stroke-width:.7;pointer-events:none}",
        ".wm-svg .wm-vig{pointer-events:none}",
        ".wm-svg .wm-rose{pointer-events:none}",
        ".wm-svg .wm-scale line{stroke:rgba(46,58,66,.68);stroke-width:1.2;vector-effect:non-scaling-stroke}",
        ".wm-svg .wm-scale text{font-size:10px;fill:rgba(46,58,66,.82);font-weight:700}",
        ".wm-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 2px 0;flex-wrap:wrap}",
        ".wm-hint{font-size:11.5px;color:var(--ink-3,#7A7466)}",
        ".wm-btns{display:inline-flex;gap:5px}",
        ".wm-btns button{all:unset;cursor:pointer;min-width:28px;height:26px;padding:0 8px;border:1px solid var(--line,#D8CFBB);border-radius:7px;background:#FBF9F3;color:#27384B;font-size:13px;text-align:center;line-height:26px;font-weight:700}",
        ".wm-btns button:hover{background:#F1ECDD}",
        ".wm-btns button.wm-gomap{background:#8C3A2B;color:#FBF4E2;border-color:#8C3A2B;font-size:12px;padding:0 10px}",
        ".wm-btns button.wm-gomap:hover{background:#7A3124}",
        ".wm-leg i{display:inline-block;width:11px;height:11px;border-radius:2px;vertical-align:-1px;margin-right:4px;border:1px solid rgba(0,0,0,.25)}"
      ].join("\n");
      (root.document.head || root.document.documentElement).appendChild(st);
    }
  }

  function relFill(id, rel) {
    var fam = rel >= 60 ? "fr" : (rel >= 35 ? "ne" : "co");
    var arr = PAL[fam];
    return arr[hstr(String(id)) % arr.length];
  }
  function starPts(cx, cy, ro, ri) {
    var p = [];
    for (var i = 0; i < 10; i++) { var ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : ro; p.push((cx + rr * Math.cos(ang)).toFixed(1) + "," + (cy + rr * Math.sin(ang)).toFixed(1)); }
    return p.join(" ");
  }
  function isCompact() { try { return (root.innerWidth || 1280) <= 640; } catch (e) { return false; } }
  function textW(t, fs, ls) {
    var w = 0; var s = String(t || "");
    for (var i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? 1.08 : 0.6;
    return w * fs * (ls || 1);
  }

  /* ---------- 连线：战争（粗虚线）/ 世仇（细虚线），带弧度 ---------- */
  function warLinesHtml(G, I, cp) {
    var S = HX.intlSim, g = _geo;
    if (!S || !S.eachPair || !I) return "";
    var out = "";
    S.eachPair(I, function (a, b, p) {
      var ta = g.terr[a.id], tb = g.terr[b.id];
      if (!ta || !tb || ta.own || tb.own) return;
      if (cp && ta.cont !== tb.cont) return;
      var feud = S.FEUD && S.FEUD[S.pairKey(a.id, b.id)];
      var war = p.war && p.war.on;
      if (!war && !feud) return;
      var A = slotPt(ta.cont, ta.cen[0], ta.cen[1], cp), B = slotPt(tb.cont, tb.cen[0], tb.cen[1], cp);
      var dx = B[0] - A[0], dy = B[1] - A[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
      var bow = Math.min(26, len * 0.12);
      var qx = (A[0] + B[0]) / 2 - dy / len * bow, qy = (A[1] + B[1]) / 2 + dx / len * bow;
      var d = "M" + A[0].toFixed(1) + "," + A[1].toFixed(1) + "Q" + qx.toFixed(1) + "," + qy.toFixed(1) + " " + B[0].toFixed(1) + "," + B[1].toFixed(1);
      if (war) out += '<path class="wm-line" d="' + d + '" fill="none" stroke="#B03A2E" stroke-width="2" stroke-dasharray="7 4" opacity=".85" vector-effect="non-scaling-stroke"><title>' + esc(a.name + "与" + b.name + "交战中（第 " + ((p.war.yr || 0) + 1) + " 年）") + "</title></path>";
      else out += '<path class="wm-line" d="' + d + '" fill="none" stroke="#B03A2E" stroke-width="1" stroke-dasharray="2 5" opacity=".3" vector-effect="non-scaling-stroke"><title>' + esc("世仇：" + a.name + "—" + b.name + "（" + feud + "）") + "</title></path>";
    });
    return out;
  }

  /* ---------- 单个国家 / 本国实形 ---------- */
  function countryGroupHtml(si, I, sel, g) {
    var t = g.terr[si.id];
    if (!t || !t.poly || t.poly.length < 3 || t.own) return "";
    var co = si.co, st = (I && I.c && I.c[co.id]) || {}, rel = st.rel === undefined ? (co.rb || 45) : st.rel;
    var on = sel === co.id;
    var fill = relFill(co.id, rel);
    var d = dPath(organicPoly(t.poly, t.segs));
    var tip = co.name + " · " + (st.gdp !== undefined && HX.intlUI ? HX.intlUI.fmtGdp(st.gdp) : "") + (st.pop !== undefined && HX.intlUI ? " · " + HX.intlUI.fmtPop(st.pop) : "") + " · 对东澜关系 " + Math.round(rel);
    return '<g class="nd" data-id="' + co.id + '" onclick="HX.worldMap.pick(event,\'' + co.id + '\')"><title>' + esc(tip) + "</title>"
      + '<path class="wm-terr' + (on ? " on" : "") + '" data-id="' + co.id + '" d="' + d + '" fill="' + fill + '"/></g>';
  }
  function ownGroupHtml(g, own, cp) {
    if (!own) return "";
    var tip = own.title + " · 本国 · 中洲东南海域岛国 · 与全国地图同一份海岸线与 32 省界 · 点击放大，再点进入全国地图";
    var prov = "";
    own.provs.forEach(function (pv) { prov += '<path class="wm-prov" d="' + pv.d + '"/>'; });
    var tr = "";
    if (cp) tr = ' transform="translate(' + CP_OWN.cx + "," + CP_OWN.cy + ") scale(" + CP_OWN.s + ") translate(" + (-OWN_XF.tx) + "," + (-OWN_XF.ty) + ')"';
    /* 与其余 33 国同一套画法：同样的关系配色（本国按友好档）、同样的正片叠底与国界线，不再单画红框/斜纹 */
    var fill = relFill("own", 100);
    return '<g class="nd wm-own" data-id="own" data-own="1"' + tr + ' onclick="HX.worldMap.pick(event,\'own\')"><title>' + esc(tip) + "</title>"
      + '<path class="wm-shelf" d="' + own.landWorld + '"/><path class="wm-halo" d="' + own.landWorld + '"/>'
      + '<path class="wm-land wm-ownland" d="' + own.landWorld + '" fill="url(#wm-landp)"/>'
      + '<path class="wm-terr wm-ownterr" d="' + own.landWorld + '" fill="' + fill + '"/>'
      + '<g clip-path="url(#wm-ownclip)">' + prov + "</g>"
      + '<path class="wm-coast" d="' + own.landWorld + '"/></g>';
  }
  function contGroupHtml(G, I, sel, ct, cp) {
    var g = _geo, inner = "";
    inner += '<path class="wm-shelf" d="' + ct.path + '"/><path class="wm-halo" d="' + ct.path + '"/>';
    inner += '<path class="wm-land" d="' + ct.path + '" fill="url(#wm-landp)"/>';
    ct.sites.forEach(function (si) { inner += countryGroupHtml(si, I, sel, g); });
    inner += '<path class="wm-coast" d="' + ct.path + '"/>';
    if (cp) {
      var sl = CP_SLOT[ct.id];
      return '<g class="wm-cg" data-cont="' + ct.id + '" transform="translate(' + sl.x + "," + sl.y + ") scale(" + sl.s + ") translate(" + (-sl.bx) + "," + (-sl.by) + ')">' + inner + "</g>";
    }
    return '<g class="wm-cg" data-cont="' + ct.id + '">' + inner + "</g>";
  }

  /* ---------- 标签：屏幕定尺 + 碰撞避让 ---------- */
  var OFF = [[0, 0], [0, -1.2], [0, 1.2], [-1.3, 0], [1.3, 0], [0, -2.35], [0, 2.35], [1.3, -1.2], [-1.3, -1.2], [1.3, 1.2], [-1.3, 1.2], [0, -3.5], [0, 3.5], [-2.5, 0], [2.5, 0]];
  function slotPt(contId, x, y, cp) {
    if (!cp) return [x, y];
    if (contId === "own") return [CP_OWN.cx + (x - OWN_XF.tx) * CP_OWN.s, CP_OWN.cy + (y - OWN_XF.ty) * CP_OWN.s];
    var sl = CP_SLOT[contId]; if (!sl) return [x, y];
    return [sl.x + (x - sl.bx) * sl.s, sl.y + (y - sl.by) * sl.s];
  }
  function labelsHtml(sel, cp, v) {
    var g = _geo, own = g.own;
    if (!g) return "";
    var vw = cp ? CP_VB.w : VB.w, vh = cp ? CP_VB.h : VB.h;
    var k = v.k, vx = v.x, vy = v.y;
    function scr(contId, x, y, raw) {
      var p = raw ? [x, y] : slotPt(contId, x, y, cp);
      return [p[0] * k + vx, p[1] * k + vy];
    }
    var items = [], dots = [], marks = "";
    /* 大洲名 */
    CONT.forEach(function (ct) {
      if (cp) items.push({ text: ct.n, raw: true, x: CP_CL[ct.id][0], y: CP_CL[ct.id][1], fs: 15, pri: 78, cls: "wm-cl", anchor: "start", ls: 1.22 });
      else items.push({ text: ct.n, raw: true, x: D_CL[ct.id][0], y: D_CL[ct.id][1], fs: 15, pri: 78, cls: "wm-cl", ls: 1.22 });
    });
    /* 海域名（桌面） */
    if (!cp) D_SEA.forEach(function (s) { items.push({ text: s[0], raw: true, x: s[1], y: s[2], fs: s[3], pri: 6, cls: "wm-sealb", ls: 1.32 }); });
    /* 国名 + 首都点 */
    CONT.forEach(function (ct0) {
      var ct = g.conts[ct0.id]; if (!ct) return;
      ct.sites.forEach(function (si) {
        var t = g.terr[si.id]; if (!t || !t.poly || t.own) return;
        var co = si.co, tier = co.tier || "mid";
        items.push({ id: co.id, text: co.short, cont: t.cont, x: t.cen[0], y: t.cen[1], fs: LBL_FS[tier] || 12, pri: LBL_PRI[tier] || 30, cls: "wm-lb", bb: t.bb, sel: sel === co.id, ls: 1 });
        dots.push({ id: co.id, cont: t.cont, x: si.x, y: si.y, r: DOT_R[tier] || 2.2, tier: tier });
      });
    });
    /* 首都点（屏幕定尺，不随缩放变大） */
    dots.forEach(function (d) {
      var p = scr(d.cont, d.x, d.y);
      if (p[0] < -10 || p[0] > vw + 10 || p[1] < -10 || p[1] > vh + 10) return;
      var r = d.r * (cp ? 1.2 : 1);
      marks += '<circle class="wm-cap" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r.toFixed(2) + '"/>';
      if (d.tier === "super" || d.tier === "great" || d.tier === "mid") marks += '<circle class="wm-cap-d" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (r * 0.4).toFixed(2) + '"/>';
    });
    /* 本国：星标 + 国名 + 32 省名（放大后出现） */
    var starR = cp ? 8.5 : 7;
    var starP = null;
    if (own) {
      starP = scr("own", own.star[0], own.star[1]);
      marks += '<polygon class="wm-star" points="' + starPts(starP[0], starP[1], starR, starR * 0.44) + '"/>';
      items.push({ id: "own", own: true, text: own.short, cont: "own", x: own.lbCen[0], y: own.bb[3] + 10, fs: 15, pri: 100, cls: "wm-lb", bb: own.bb, ls: 1, maxK: cp ? 1.5 : 2.15 });
      var pmin = cp ? 1.5 : 2.15;
      own.provs.forEach(function (pv) {
        items.push({ text: pv.name, cont: "own", x: pv.lx, y: pv.ly, fs: cp ? 14 : 10.5, pri: 14, cls: "wm-lb wm-provlb", minK: pmin, bb: own.bb, ls: 1 });
      });
    }
    /* 障碍：首都点 / 星标 */
    var placed = [];
    function pushOb(cx, cy, r) { placed.push({ x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r }); }
    dots.forEach(function (d) {
      var p = scr(d.cont, d.x, d.y);
      if (p[0] < -10 || p[0] > vw + 10 || p[1] < -10 || p[1] > vh + 10) return;
      pushOb(p[0], p[1], d.r * (cp ? 1.2 : 1) + 1.4);
    });
    if (starP) pushOb(starP[0], starP[1], starR + 1.4);
    /* 参与排版的标签 */
    var arr = [];
    items.forEach(function (it) {
      if (it.minK && k < it.minK) return;
      if (it.maxK && k >= it.maxK) return;
      var p = scr(it.cont, it.x, it.y, it.raw);
      if (p[0] < -90 || p[0] > vw + 90 || p[1] < -40 || p[1] > vh + 40) return;
      var bb = null;
      if (it.bb) { var a = scr(it.cont, it.bb[0], it.bb[1]), b = scr(it.cont, it.bb[2], it.bb[3]); bb = [a[0], a[1], b[0], b[1]]; }
      arr.push({ it: it, sx: p[0], sy: p[1], fs: it.fs * (cp ? 1.3 : 1), bb: bb, pri: it.pri + (it.sel ? 1000 : 0) });
    });
    arr.sort(function (a, b) { return b.pri - a.pri; });
    var out = marks;
    arr.forEach(function (e) {
      var it = e.it, fs0 = e.fs;
      var scales = (it.pri >= 44 || it.own) ? [1] : [1, 0.88, 0.78];
      var done = false;
      for (var si2 = 0; si2 < scales.length && !done; si2++) {
        var fs = Math.round(fs0 * scales[si2] * 10) / 10;
        var tw = textW(it.text, fs, it.ls), th = fs * 1.15;
        for (var oi = 0; oi < OFF.length && !done; oi++) {
          var cx = e.sx + OFF[oi][0] * fs0, cy = e.sy + OFF[oi][1] * fs0;
          var r = { x0: cx - tw / 2 - 2.2, x1: cx + tw / 2 + 2.2, y0: cy - th / 2 - 1.2, y1: cy + th / 2 + 1.2 };
          if (r.x0 < 13 || r.x1 > vw - 13 || r.y0 < 13 || r.y1 > vh - 13) continue;
          if (e.bb) {
            var pad = it.own ? 40 : 10;
            if (r.x0 < e.bb[0] - pad || r.x1 > e.bb[2] + pad || r.y0 < e.bb[1] - pad || r.y1 > e.bb[3] + pad) continue;
          }
          var bad = false;
          for (var k2 = 0; k2 < placed.length; k2++) {
            var q = placed[k2];
            if (!(r.x1 < q.x0 || r.x0 > q.x1 || r.y1 < q.y0 || r.y0 > q.y1)) { bad = true; break; }
          }
          if (bad) continue;
          placed.push(r); done = true;
          var cls = it.cls + (it.sel ? " sel" : "");
          out += '<text class="' + cls + '" x="' + cx.toFixed(1) + '" y="' + cy.toFixed(1) + '" font-size="' + fs + '"' + (it.anchor ? ' text-anchor="' + it.anchor + '"' : "") + ">" + esc(it.text) + "</text>";
        }
      }
    });
    return out;
  }

  /* ---------- 地图装饰：经纬网 / 指北针 / 比例尺 / 图框 / 暗角 ---------- */
  function graticule(vw, vh) {
    var d = "", x, y;
    for (x = 100; x < vw; x += 100) {
      var bx = x + (x - vw / 2) * 0.07;
      d += "M" + x + ",0Q" + bx.toFixed(1) + "," + (vh / 2) + " " + x + "," + vh;
    }
    for (y = 80; y < vh; y += 80) {
      var by = y + (y - vh / 2) * 0.07;
      d += "M0," + y + "Q" + (vw / 2) + "," + by.toFixed(1) + " " + vw + "," + y;
    }
    return '<path class="wm-grat" d="' + d + '"/>';
  }
  function compassHtml(cx, cy, r) {
    var o = '<g class="wm-rose" transform="translate(' + cx + "," + cy + ')">';
    o += '<circle r="' + (r * 1.06).toFixed(1) + '" fill="rgba(248,242,226,.78)" stroke="rgba(46,58,66,.45)" stroke-width="1"/>';
    o += '<circle r="' + (r * 0.86).toFixed(1) + '" fill="none" stroke="rgba(46,58,66,.26)" stroke-width=".7"/>';
    for (var i = 0; i < 8; i++) {
      var ang = (-90 + i * 45) * Math.PI / 180;
      var rr = i % 2 === 0 ? r : r * 0.62;
      var tipx = Math.cos(ang) * rr, tipy = Math.sin(ang) * rr;
      var w = r * 0.13;
      var lx = Math.cos(ang - Math.PI / 2) * w, ly = Math.sin(ang - Math.PI / 2) * w;
      var rx = Math.cos(ang + Math.PI / 2) * w, ry = Math.sin(ang + Math.PI / 2) * w;
      var dark = i === 0 ? "#8C3A2B" : "#3B4E5C";
      o += '<polygon points="' + tipx.toFixed(1) + "," + tipy.toFixed(1) + " " + lx.toFixed(1) + "," + ly.toFixed(1) + ' 0,0" fill="' + dark + '"/>';
      o += '<polygon points="' + tipx.toFixed(1) + "," + tipy.toFixed(1) + " " + rx.toFixed(1) + "," + ry.toFixed(1) + ' 0,0" fill="#F7F1E1" stroke="rgba(46,58,66,.35)" stroke-width=".5"/>';
    }
    o += '<circle r="' + (r * 0.17).toFixed(1) + '" fill="#F7F1E1" stroke="#3B4E5C" stroke-width="1"/>';
    o += '<text x="0" y="' + (-r * 1.06 - 6).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#5C2A1B">北</text>';
    o += "</g>";
    return o;
  }
  function scaleHtml(x, y, cp) {
    var seg = cp ? 60 : 44, n = 2, o = '<g class="wm-scale">';
    o += '<line x1="' + x + '" y1="' + y + '" x2="' + (x + seg * n) + '" y2="' + y + '"/>';
    for (var i = 0; i <= n * 2; i++) {
      var xx = x + seg * i / 2, h = i % 2 === 0 ? 5 : 3;
      o += '<line x1="' + xx + '" y1="' + (y - h) + '" x2="' + xx + '" y2="' + (y + h) + '"/>';
    }
    o += '<text x="' + x + '" y="' + (y - 8) + '" text-anchor="middle">0</text>';
    o += '<text x="' + (x + seg) + '" y="' + (y - 8) + '" text-anchor="middle">1000</text>';
    o += '<text x="' + (x + seg * n) + '" y="' + (y - 8) + '" text-anchor="start" dx="4">2000 公里</text>';
    o += "</g>";
    return o;
  }
  function furnishHtml(cp, vw, vh) {
    var o = "";
    o += compassHtml(vw - 58, 62, cp ? 21 : 19);
    o += scaleHtml(26, vh - 26, cp);
    o += '<rect class="wm-frame" x="6" y="6" width="' + (vw - 12) + '" height="' + (vh - 12) + '" rx="10"/>';
    o += '<rect class="wm-frame2" x="10.5" y="10.5" width="' + (vw - 21) + '" height="' + (vh - 21) + '" rx="7"/>';
    o += '<rect class="wm-vig" x="0" y="0" width="' + vw + '" height="' + vh + '" rx="12" fill="url(#wm-vig)"/>';
    return o;
  }

  /* ---------- 视图状态（内存态，不写档） ---------- */
  var views = { d: { k: 1, x: 0, y: 0 }, c: { k: 1, x: 0, y: 0 } };
  var _sel = null;
  function curKey() { return isCompact() ? "c" : "d"; }
  function vb() { return isCompact() ? CP_VB : VB; }
  function clampView(v, b) {
    if (v.k >= 1) { v.x = clamp(v.x, b.w * (1 - v.k), 0); v.y = clamp(v.y, b.h * (1 - v.k), 0); }
    else { v.x = b.w * (1 - v.k) / 2; v.y = b.h * (1 - v.k) / 2; }
  }

  W.svg = function (G, I, sel) {
    css();
    var g = build(), cp = isCompact(), own = g.own, tex = landTexture();
    _sel = sel || null;
    var v = views[cp ? "c" : "d"];
    var vw = cp ? CP_VB.w : VB.w, vh = cp ? CP_VB.h : VB.h;
    var landFill = tex ? "url(#wm-landp)" : "#E9E2CE";
    var out = '<svg class="itl-map wm-svg' + (cp ? " cp" : " wm-based") + (v.k >= (cp ? 1.3 : 1.45) ? " wm-zoom" : "") + '" viewBox="0 0 ' + vw + " " + vh + '" role="img" aria-label="世界地图：五大洲三十四国疆域，东澜与全国地图同一份海岸线与省界，可缩放拖动并进入全国地图" onwheel="HX.worldMap.wheel(event)" onpointerdown="HX.worldMap.down(event)" ondblclick="HX.worldMap.dbl(event)">';
    /* defs */
    out += "<defs>"
      + '<linearGradient id="wm-sea-g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="' + vh + '"><stop offset="0" stop-color="#BCD1D4"/><stop offset="0.55" stop-color="#AEC8CC"/><stop offset="1" stop-color="#9CBAC0"/></linearGradient>'
      + '<radialGradient id="wm-vig" cx="50%" cy="50%" r="75%"><stop offset="58%" stop-color="#1E1A10" stop-opacity="0"/><stop offset="100%" stop-color="#1E1A10" stop-opacity=".24"/></radialGradient>'
      + '<pattern id="wm-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="6" stroke="#8C3A2B" stroke-width="1.5" opacity=".55"/></pattern>';
    if (tex) out += '<pattern id="wm-landp" width="160" height="160" patternUnits="userSpaceOnUse"><image href="' + tex + '" width="160" height="160"/></pattern>';
    if (own) {
      out += '<clipPath id="wm-ownclip"><path d="' + own.landWorld + '"/></clipPath>';
    }
    out += "</defs>";
    /* 海面 */
    out += '<rect class="wm-sea" x="-200" y="-200" width="' + (vw + 400) + '" height="' + (vh + 400) + '" fill="url(#wm-sea-g)" onclick="HX.worldMap.pick(event,\'\')"/>';
    out += '<g class="wm-view" transform="translate(' + v.x.toFixed(1) + "," + v.y.toFixed(1) + ") scale(" + v.k.toFixed(3) + ')">';
    /* 桌面：写实底图（world-bg.jpg）作世界表面；缺图时 onerror 加 wm-nobase，退回自绘纸纹陆地 */
    if (!cp) out += '<image class="wm-base" href="assets/world/world-bg.jpg" x="0" y="0" width="' + vw + '" height="' + vh + '" preserveAspectRatio="none" onerror="var s=this.ownerSVGElement;if(s)s.classList.add(\'wm-nobase\');this.style.display=\'none\'"/>';
    out += graticule(vw, vh);
    CONT.forEach(function (ct) { out += contGroupHtml(G, I, sel, g.conts[ct.id], cp); });
    out += ownGroupHtml(g, own, cp);
    out += warLinesHtml(G, I, cp);
    out += "</g>";
    out += '<g class="wm-labels">' + labelsHtml(sel, cp, v) + "</g>";
    out += furnishHtml(cp, vw, vh);
    out += "</svg>";
    /* 控件条 */
    out += '<div class="wm-bar"><span class="wm-hint">拖动平移 · 滚轮缩放 · 双击空白复位 · 点国家看详情' + (own ? ' · 点「东澜」放大，再点进入全国地图（省 / 市 / 县 / 乡镇）' : "") + '</span><span class="wm-btns">'
      + '<button type="button" onclick="HX.worldMap.zoom(1.3)" title="放大" aria-label="放大">＋</button>'
      + '<button type="button" onclick="HX.worldMap.zoom(0.77)" title="缩小" aria-label="缩小">－</button>'
      + '<button type="button" onclick="HX.worldMap.reset()" title="复位" aria-label="复位">复位</button>'
      + (own ? '<button type="button" class="wm-gomap" onclick="HX.worldMap.goMap()" title="进入全国地图：省 / 市 / 县 / 乡镇 / 村">东澜全国地图 →</button>' : "")
      + "</span></div>";
    /* 图例 */
    out += '<div class="itl-leg wm-leg"><span><i style="background:#6FB592"></i>友好（≥60）</span><span><i style="background:#EDC26A"></i>一般（35–59）</span><span><i style="background:#E38973"></i>冷淡（&lt;35）</span>'
      + '<span><i style="background:' + relFill("own", 100) + ';border-color:#4E3F2C"></i>东澜（中洲东南海域 · 真实海岸线 · 含 32 省界）</span>'
      + '<span><i style="background:#FBF4E2;border:1.5px solid #3B4E5C;border-radius:50%"></i>首都</span>'
      + '<span><i style="background:none;border:2px solid #1F3346"></i>已选国家</span>'
      + '<span><i style="background:#B03A2E;height:2px;border-radius:1px;border:0"></i>战争连线</span>'
      + '<span>疆域面积为示意 · 东澜与全国地图同一份几何</span></div>';
    return out;
  };

  /* ---------------- 缩放 / 平移 / 点选 ---------------- */
  function refreshLabels() {
    var svg = root.document && root.document.querySelector(".wm-svg");
    if (!svg) return;
    var el = svg.querySelector(".wm-labels");
    if (!el) return;
    try { el.innerHTML = labelsHtml(_sel, isCompact(), views[curKey()]); } catch (e) { }
  }
  function applyView() {
    var v = views[curKey()], cp = isCompact();
    var svg = root.document && root.document.querySelector(".wm-svg");
    if (svg) {
      if (v.k >= (cp ? 1.3 : 1.45)) { if (svg.classList) svg.classList.add("wm-zoom"); }
      else if (svg.classList) svg.classList.remove("wm-zoom");
    }
    var el = svg && svg.querySelector(".wm-view");
    if (el) el.setAttribute("transform", "translate(" + v.x.toFixed(1) + "," + v.y.toFixed(1) + ") scale(" + v.k.toFixed(3) + ")");
    refreshLabels();
  }
  function zoomAt(cx, cy, f) {
    var v = views[curKey()], b = vb();
    var k2 = clamp(v.k * f, 0.85, 8);
    var ratio = k2 / v.k;
    v.x = cx - (cx - v.x) * ratio; v.y = cy - (cy - v.y) * ratio; v.k = k2;
    clampView(v, b);
    applyView();
  }
  W.zoom = function (f) { var b = vb(); zoomAt(b.w / 2, b.h / 2, f); };
  W.reset = function () { var v = views[curKey()]; v.k = 1; v.x = 0; v.y = 0; applyView(); };
  W.wheel = function (e) {
    if (!e) return;
    try { e.preventDefault(); } catch (err) { }
    var svg = e.currentTarget || (e.target && e.target.closest && e.target.closest(".wm-svg"));
    if (!svg) { W.zoom(e.deltaY < 0 ? 1.16 : 0.86); return; }
    var cp = isCompact(), b = cp ? CP_VB : VB, r = svg.getBoundingClientRect();
    if (!r.width) { W.zoom(e.deltaY < 0 ? 1.16 : 0.86); return; }
    var px = (e.clientX - r.left) / r.width * b.w, py = (e.clientY - r.top) / r.height * b.h;
    zoomAt(px, py, e.deltaY < 0 ? 1.16 : 0.86);
  };
  W.down = function (e) {
    if (!e || (e.button !== undefined && e.button !== 0)) return;
    var svg = e.currentTarget || (e.target && e.target.closest && e.target.closest(".wm-svg"));
    if (!svg) return;
    var v = views[curKey()], b = vb(), r0 = svg.getBoundingClientRect();
    if (!r0.width) return;
    var sx = e.clientX, sy = e.clientY, x0 = v.x, y0 = v.y, moved = false;
    var scaleX = b.w / r0.width, scaleY = b.h / r0.height;
    function mv(ev) {
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      v.x = x0 + dx * scaleX; v.y = y0 + dy * scaleY;
      clampView(v, b);
      applyView();
    }
    function up() {
      root.removeEventListener("pointermove", mv);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
      if (moved) { try { svg.dataset.wmMoved = "1"; setTimeout(function () { try { delete svg.dataset.wmMoved; } catch (e2) { } }, 80); } catch (e3) { } }
    }
    root.addEventListener("pointermove", mv);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
  };
  function zoomToOwn() {
    var g = _geo, o = g && g.own; if (!o) return;
    var cp = isCompact(), b = cp ? CP_VB : VB, v = views[cp ? "c" : "d"];
    var a = slotPt("own", o.bb[0], o.bb[1], cp), c = slotPt("own", o.bb[2], o.bb[3], cp);
    var w = Math.max(8, c[0] - a[0]), h = Math.max(8, c[1] - a[1]), cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2;
    var k = clamp(Math.min(b.w * (cp ? 0.8 : 0.58) / w, b.h * (cp ? 0.6 : 0.7) / h), 2.3, 7);
    v.k = k; v.x = b.w / 2 - cx * k; v.y = b.h / 2 - cy * k;
    clampView(v, b);
    applyView();
  }
  W.zoomOwn = zoomToOwn;
  W.goMap = function () { try { root.__hxMapFromIntl = 1; } catch (e) { } if (typeof root.openScreen === "function") root.openScreen("map"); };
  W.pick = function (ev, id) {
    var el = ev && ev.currentTarget, svg = el && el.ownerSVGElement;
    if (svg && svg.dataset && svg.dataset.wmMoved) return;
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (id === "own") {
      var v = views[curKey()];
      if (v.k >= 2.2) { W.goMap(); return; }
      zoomToOwn(); return;
    }
    if (!id) {
      if (_sel && HX.intl && HX.intl.clearSel) HX.intl.clearSel();
      return;
    }
    if (HX.intl && HX.intl.select) HX.intl.select(id);
  };
  W.dbl = function (ev) {
    var t = ev && ev.target && ev.target.closest ? ev.target.closest(".wm-own") : null;
    if (t) { W.goMap(); return; }
    W.reset();
  };
  W._build = build;
  W._resetView = function () { views = { d: { k: 1, x: 0, y: 0 }, c: { k: 1, x: 0, y: 0 } }; };
  W._view = function () { return views[curKey()]; };
  W._conts = CONT;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
