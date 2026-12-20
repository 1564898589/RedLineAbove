// probe-endart.mjs —— 结局专属画面回归：25 结局归 8 族、无外链、确定性、结局页真实渲染、390px 无横向溢出（正式探针，随回归保留）
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'P06')");
  await page.waitFor("G && G.queue.length>0");
  let pass = 0, fail = 0;
  const rec = (n, ok, d) => { console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? " :: " + JSON.stringify(d) : "")); ok ? pass++ : fail++; };

  const r = await page.eval(`(function(){
    var out = { keys: Object.keys(ENDINGS), fam: {}, perKey: {} };
    var fams = {};
    out.keys.forEach(function(k){
      var fam = HX.endArt.FAMILY[k];
      var svg = HX.endArt.svgFor(k, G);
      var block = (function(){ G.ended = k; G.retireSealed = 1; G.endPick = 0; var h = endingHtml(); var m = h.match(/<div class="eart"[\\s\\S]*?<\\/div><\\/div>/); return m ? m[0] : ""; })();
      out.perKey[k] = { fam: fam, len: svg.length, svgOk: svg.indexOf("<svg") === 0 && svg.indexOf('viewBox="0 0 1200 400"') > 0 && svg.indexOf("aria-label=") > 0,
        clean: svg.indexOf("undefined") < 0 && svg.indexOf("NaN") < 0, noExt: svg.indexOf("href=") < 0 && svg.indexOf("url(http") < 0 && svg.indexOf("<image") < 0,
        blockOk: block.length > 0 && block.indexOf("eart-cap") > 0 && block.indexOf("结局画面 · ") > 0, blkClean: block.indexOf("undefined") < 0 && block.indexOf("NaN") < 0 };
      if (!fams[fam]) fams[fam] = { svg: svg, n: 0 }; fams[fam].n++;
    });
    out.fams = Object.keys(fams);
    out.famN = out.fams.length;
    out.famDistinct = {};
    out.fams.forEach(function(f){ out.famDistinct[f] = fams[f].n; });
    // 族间画面互不相同：取每族第一张 svg 的主体（去掉 svg 标签与 aria）做签名
    var sig = {}; out.fams.forEach(function(f){ var core = fams[f].svg.replace(/^<svg[^>]*>/, ""); sig[f] = core.slice(0, 160); });
    var vals = out.fams.map(function(f){ return sig[f]; });
    out.distinct = vals.filter(function(v, i){ return vals.indexOf(v) === i; }).length;
    // 确定性 + 种子变化
    var a1 = HX.endArt.svgFor("fall", G), a2 = HX.endArt.svgFor("fall", G);
    out.deterministic = a1 === a2;
    var s0 = G.seed; G.seed = (s0 || 0) + 777; var a3 = HX.endArt.svgFor("fall", G); G.seed = s0;
    out.seedVaries = a3 !== a1;
    // 未知键兜底
    var unk = HX.endArt.svgFor("no_such_ending", G);
    out.unknownFallsBack = unk.indexOf("<svg") === 0 && unk.indexOf("结局画面：退场") > 0;
    return out;
  })()`);
  const bad = r.keys.filter(k => !(r.perKey[k].svgOk && r.perKey[k].clean && r.perKey[k].noExt && r.perKey[k].blockOk && r.perKey[k].blkClean && r.perKey[k].fam));
  rec("25 种结局全部有专属画面（svg 合法 / 无 undefined·NaN / 无外链 / 带画面题注）", r.keys.length === 25 && bad.length === 0, { keys: r.keys.length, bad: bad });
  rec("8 个画面族全部覆盖且族间画面互不相同", r.famN === 8 && r.distinct === 8, { famN: r.famN, distinct: r.distinct, dist: r.famDistinct });
  rec("同档同结局画面一致（确定性）", r.deterministic === true);
  rec("不同种子画面不同（随本局变化）", r.seedVaries === true);
  rec("未登记结局键回落退场族且仍是合法 svg", r.unknownFallsBack === true);

  // 真实渲染：桌面 + 390px
  const dom = await page.eval(`(function(){
    var out = {};
    G.ended = "fall"; G.retireSealed = 1; G.endPick = 0; G.screen = null; location.hash = "#/ending"; render();
    var art = document.querySelector(".eart"), svg = document.querySelector(".eart svg");
    out.hasArt = !!art; out.hasSvg = !!svg;
    if (svg) { var b = svg.getBoundingClientRect(); out.w = Math.round(b.width); out.h = Math.round(b.height); }
    out.docOver = document.documentElement.scrollWidth - window.innerWidth;
    out.cap = art ? art.querySelector(".eart-cap span").textContent : "";
    return out;
  })()`);
  rec("结局页真实渲染出画面（.eart svg 可见、比例 3:1、无横向溢出）", dom.hasArt && dom.hasSvg && dom.w > 600 && Math.abs(dom.w / dom.h - 3) < 0.08 && dom.docOver <= 1, dom);
  rec("画面题注写明族名", dom.cap === "结局画面 · 红线之后", dom.cap);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("new Promise(function(r){setTimeout(r,900)})");
  const mob = await page.eval(`(function(){
    var art = document.querySelector(".eart"), svg = document.querySelector(".eart svg");
    var b = art ? art.getBoundingClientRect() : null;
    return { has: !!svg, w: b ? Math.round(b.width) : 0, right: b ? Math.round(b.right) : 0, docOver: document.documentElement.scrollWidth - window.innerWidth, inner: window.innerWidth };
  })()`);
  rec("390px 下画面不溢出（宽度 ≤ 视口、无横向滚动）", mob.has && mob.w <= 390 && mob.right <= 391 && mob.docOver <= 1, mob);
  await page.send("Emulation.clearDeviceMetricsOverride");
  // 写实插画接入位：填入图片路径即替换矢量场景，图片失败自动回退
  const art = await page.eval(`(async function(){
    function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
    function st(){ var img=document.querySelector(".eart .ea-img"), svg=document.querySelector(".eart .ea-svg"), em=document.querySelector(".eart-cap em"); return { img: !!img, svg: !!svg, svgDisp: svg ? svg.style.display : null, cap: em ? em.textContent : "" }; }
    var o = {};
    G.ended = "fall"; G.retireSealed = 1; G.endPick = 0; render();
    HX.endArt.setArt("fall", "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400"><rect width="1200" height="400" fill="teal"/></svg>'));
    render(); await sleep(250); o.okCase = st();
    HX.endArt.setArt("fall", "data:image/png;base64,AAAA");
    render(); await sleep(350); o.badCase = st();
    HX.endArt.setArt("fall", null); render(); await sleep(60); o.restored = st();
    return o;
  })()`);
  rec("接入位：填图片路径 → 出 img 并隐藏矢量、题注改「原创插画」", art.okCase.img === true && art.okCase.svgDisp === "none" && art.okCase.cap === "原创插画 · 随本局历程生成", art.okCase);
  rec("回退：图片加载失败 → 移除 img 并恢复矢量场景与题注", art.badCase.img === false && art.badCase.svgDisp === "" && art.badCase.cap === "原创矢量场景 · 随本局历程生成", art.badCase);
  rec("清空接入位后恢复纯矢量", art.restored.img === false && art.restored.svg === true && art.restored.svgDisp === "", art.restored);
  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
