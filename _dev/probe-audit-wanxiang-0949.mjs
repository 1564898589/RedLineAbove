// 0.93.49「万象」专项探针（收口版）：
// 1920×1080 Real-ESRGAN 全 102 张实载、精选焦点 CSS、柔光浮雕、工程光柱、区间筛选描边退饱和、
// 防重启数值补间与 reduced-motion 真变更落值、FLIP、季节氛围、按 data-npc 精确气色外环、性能与手机适配
import { writeFileSync, readFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 520) : "");
    lines.push(s);
    if (!c) console.log(s.slice(0, 420));
  };
  const run = (fn, arg) => page.eval(`(${fn.toString()})(${JSON.stringify(arg === undefined ? null : arg)})`);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [], jsErr = [];
  await page.send("Network.enable");
  await page.send("Runtime.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
  });
  page.onEvent("Runtime.exceptionThrown", (p) => {
    const d = p.exceptionDetails || {};
    jsErr.push((d.exception && d.exception.description) || d.text || "exception");
  });
  const setView = (w, h, mob) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mob });

  await setView(1600, 1000, false);
  await page.goto(BASE + "#/game");
  await page.waitFor("window.HX && HX.portraits && window.HX.fx && typeof startGame==='function'");
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();return 1;})()");
  await sleep(800);

  // 1. 版本 + 全部 102 张超分图 HTTP 200 且实载 1920×1080 + 浮雕层尺寸 + 资产体积与超分增益
  const srManifest = JSON.parse(readFileSync("_dev/视听审计/sr_scenes_manifest.json", "utf8"));
  const reliefStats = JSON.parse(readFileSync("_dev/视听审计/relief_softlight_stats.json", "utf8"));
  const allPaths = srManifest.items.map((x) => x.path);
  const srCheck = await run(async function (paths) {
    var out = new Array(paths.length), idx = 0;
    async function worker() {
      while (idx < paths.length) {
        var i = idx++, u = paths[i] + "?sr1920=1";
        try {
          var r = await fetch(u, { method: "GET" });
          var im = new Image();
          im.src = u;
          await new Promise(function (res) { im.onload = res; im.onerror = res; });
          out[i] = { p: paths[i], status: r.status, w: im.naturalWidth, h: im.naturalHeight };
        } catch (e) { out[i] = { p: paths[i], err: String(e) }; }
      }
    }
    var ws = []; for (var k = 0; k < 12; k++) ws.push(worker());
    await Promise.all(ws);
    var bad = out.filter(function (x) { return !x || x.status !== 200 || x.w !== 1920 || x.h !== 1080; });
    var rim = new Image(); rim.src = "assets/map/relief_softlight.jpg?sr1920=1";
    await new Promise(function (res) { rim.onload = res; rim.onerror = res; });
    return { total: out.length, badCount: bad.length, badSample: bad.slice(0, 3), reliefW: rim.naturalWidth, reliefH: rim.naturalHeight };
  }, allPaths);
  ok("版本 0.93.49 且全 102 张超分图 HTTP 200、实载 1920×1080，浮雕层 1920×2068 实载", await page.eval("/^0\\.93\\.(49|[5-9]\\d)$/.test(GAME_VERSION)") && srCheck.total === 102 && srCheck.badCount === 0 && srCheck.reliefW === 1920 && srCheck.reliefH === 2068, { v: await page.eval("GAME_VERSION"), srCheck: srCheck });

  const totalSrBytes = srManifest.items.reduce((a, b) => a + b.bytes, 0);
  ok("超分细节增益与体积预算达标（均值拉普拉斯提升≥500%，平地柔光恒等≥98%，总图量<80MB）",
    srManifest.lapVarGainMeanPct >= 500 && srManifest.lapVarGainMinPct >= 200 && reliefStats.flatNeutralWithin1Pct >= 98 && totalSrBytes < 80 * 1048576,
    { meanGainPct: srManifest.lapVarGainMeanPct, minGainPct: srManifest.lapVarGainMinPct, flatNeutralPct: reliefStats.flatNeutralWithin1Pct, ridgeMeanGray: reliefStats.ridgeMeanGray, valleyMeanGray: reliefStats.valleyMeanGray, totalMB: +(totalSrBytes / 1048576).toFixed(2) });

  // 2. 焦点 CSS（桌面 8 张之一覆盖 53%，默认 office-staff 保持 26%，手机回 26%）
  const focalDesk = await run(function () {
    var f = document.createElement("figure"); f.className = "hxa-banner"; f.style.cssText = "position:fixed;left:-9999px;width:746px";
    f.innerHTML = '<img class="hxa-img" src="assets/scenes/ev-forum.jpg"><figcaption class="hxa-cap">t</figcaption>';
    var f2 = document.createElement("figure"); f2.className = "hxa-banner"; f2.style.cssText = "position:fixed;left:-9999px;width:746px";
    f2.innerHTML = '<img class="hxa-img" src="assets/scenes/office-staff.jpg">';
    document.body.appendChild(f); document.body.appendChild(f2);
    var r = { adj: getComputedStyle(f.querySelector("img")).objectPosition, def: getComputedStyle(f2.querySelector("img")).objectPosition };
    f.remove(); f2.remove(); return r;
  });
  await setView(390, 844, true);
  await sleep(200);
  const focalMob = await run(function () {
    var f = document.createElement("figure"); f.className = "hxa-banner"; f.style.cssText = "position:fixed;left:-9999px;width:360px";
    f.innerHTML = '<img class="hxa-img" src="assets/scenes/ev-forum.jpg">'; document.body.appendChild(f);
    var p = getComputedStyle(f.querySelector("img")).objectPosition; f.remove(); return p;
  });
  await setView(1600, 1000, false);
  await sleep(200);
  ok("精选焦点 CSS 桌面生效且手机/默认图保持 26% 保头", focalDesk.adj === "50% 53%" && focalDesk.def === "50% 26%" && focalMob === "50% 26%", { desk: focalDesk, mob: focalMob });

  // 3. 地图柔光浮雕层与工程光柱
  await run(function () { G.projects = []; G.hxFac.list = []; G.screen = "map"; location.hash = "#/game"; render(); return 1; });
  await sleep(500);
  const mapEmpty = await run(function () {
    var im = document.querySelector("#mp-map-svg .mp-relief-sl"), cs = im ? getComputedStyle(im) : null;
    return { reliefExists: !!im, blend: cs ? cs.mixBlendMode : "", pe: cs ? cs.pointerEvents : "", clipped: !!(im && im.closest("g[clip-path]")), beacons: document.querySelectorAll("#mp-map-svg .mp-bcn-mark").length };
  });
  ok("柔光浮雕层在陆域裁切内 soft-light 混合且穿透、无真实在建时 0 光柱", mapEmpty.reliefExists && mapEmpty.blend === "soft-light" && mapEmpty.pe === "none" && mapEmpty.clipped && mapEmpty.beacons === 0, mapEmpty);

  const bcnData = await run(function () {
    var myK = (typeof projGeoSite === "function" && projGeoSite()) ? projGeoSite().k : "P06";
    var otherK = myK === "P06" ? "P12" : "P06";
    G.projects = [
      { name: "跨江快速通道工程", stageIdx: 4, progress: 40, spent: 12000, done: false },
      { name: "城区防洪排涝工程", stageIdx: 4, progress: 70, spent: 9000, done: false }
    ];
    G.hxFac.list = [
      { id: "fa1", t: "school", st: "ing", u: { k: otherK }, lv: 1 },
      { id: "fa2", t: "hosp", st: "ing", u: { k: otherK }, lv: 1 },
      { id: "fa3", t: "road", st: "done", u: { k: otherK }, lv: 1 }
    ];
    render();
    var ms = document.querySelectorAll("#mp-map-svg .mp-bcn-mark"), arr = [];
    for (var i = 0; i < ms.length; i++) arr.push({ k: ms[i].getAttribute("data-k"), p: +ms[i].getAttribute("data-proj"), f: +ms[i].getAttribute("data-fac"), bh: ms[i].style.getPropertyValue("--bh"), title: (ms[i].querySelector("title") || {}).textContent || "" });
    var r0 = ms[0].getBoundingClientRect();
    var hitEl = (r0.width && r0.height) ? document.elementFromPoint(r0.left + r0.width / 2, r0.top + r0.height / 2) : null;
    var hitInside = !!(hitEl && hitEl.closest && hitEl.closest(".mp-bcn-mark"));
    var d1 = ms.length ? ms[0].querySelector(".mp-bcn-col").getAttribute("d") : "";
    G.projects.push({ name: "新区地下管廊", stageIdx: 4, progress: 95, spent: 50000, done: false }, { name: "环线高架", stageIdx: 4, progress: 88, spent: 70000, done: false });
    render();
    var mNew = document.querySelector('#mp-map-svg .mp-bcn-mark[data-k="' + myK + '"]');
    var d2 = mNew ? mNew.querySelector(".mp-bcn-col").getAttribute("d") : "";
    var pNew = mNew ? +mNew.getAttribute("data-proj") : 0;
    G.projects = G.projects.slice(0, 2); G.hxFac.list = [{ id: "fa1", t: "school", st: "ing", u: { k: otherK }, lv: 1 }];
    mpSetLayer("terrain");
    return { arr: arr, myK: myK, otherK: otherK, hitInside: hitInside, dChanged: d1 !== d2, pNew: pNew };
  });
  const bMy = bcnData.arr.find((x) => x.k === bcnData.myK) || { p: -1, f: -1 };
  const bOth = bcnData.arr.find((x) => x.k === bcnData.otherK) || { p: -1, f: -1 };
  ok("工程光柱只随真实在建项目与在施设施出现（竣工不计）、含项目明细且穿透点击", bcnData.arr.length === 2 && bMy.p === 2 && bMy.f === 0 && bOth.p === 0 && bOth.f === 2 && !bcnData.hitInside && bMy.title.indexOf("跨江快速通道工程") >= 0, { arr: bcnData.arr, hitInside: bcnData.hitInside });
  ok("工程光柱高度随真实项目数/进度变化", bcnData.pNew === 4 && bcnData.dChanged, { pNew: bcnData.pNew, dChanged: bcnData.dChanged });
  await sleep(250);
  await page.shot("_dev/视听审计/v49_map_relief_beacons.png");

  // 4. 图例区间筛选（含朱砂描边与非命中去饱和、复位与切层清理）
  const bandTest = await run(function () {
    mpSetLayer("pop");
    var r1 = mpSetLegendBand(0);
    var veilAll = document.querySelectorAll("#mp-band-veil path").length, veilHit = document.querySelectorAll("#mp-band-veil .mp-bv-hit").length, veilDim = document.querySelectorAll("#mp-band-veil .mp-bv-dim").length;
    var bvEl = document.getElementById("mp-band-veil");
    var veilPe = bvEl ? getComputedStyle(bvEl).pointerEvents : "";
    var veilUnderLbl = true;
    var hits = document.querySelectorAll("#mp-map-svg .mp-reg.mp-band-hit"), dims = document.querySelectorAll("#mp-map-svg .mp-reg.mp-band-dim");
    var opHit = 0, opDim = 0, strokeRgb = "", filterDim = "";
    for (var i = 0; i < 32; i++) {}
    var all = document.querySelectorAll("#mp-map-svg .mp-reg");
    for (var j = 0; j < all.length; j++) {
      if (all[j].style.opacity === "1") opHit++;
      if (all[j].style.opacity === "0.2") opDim++;
    }
    if (hits[0]) strokeRgb = getComputedStyle(hits[0]).stroke;
    if (dims[0]) filterDim = getComputedStyle(dims[0]).filter;
    var r2 = mpSetLegendBand(0);
    var leftAfterReset = document.querySelectorAll("#mp-map-svg .mp-reg.mp-band-hit,#mp-map-svg .mp-reg.mp-band-dim,#mp-band-veil path").length;
    mpSetLegendBand(3);
    mpSetLayer("fiscal");
    var leftAfterSwitch = document.querySelectorAll("#mp-map-svg .mp-reg.mp-band-hit,#mp-map-svg .mp-reg.mp-band-dim,#mp-band-veil path").length;
    return { r1: r1, hitN: hits.length, dimN: dims.length, opHit: opHit, opDim: opDim, strokeRgb: strokeRgb, filterDim: filterDim, veilAll: veilAll, veilHit: veilHit, veilDim: veilDim, veilPe: veilPe, r2Band: r2.band, leftAfterReset: leftAfterReset, leftAfterSwitch: leftAfterSwitch, bandAfterSwitch: window._mpLegBand };
  });
  ok("图例四分位筛选精确高亮（顶层暖纸纱罩退底+朱砂描边穿透晕渲层）、再点复位、切层自动清理", bandTest.r1.band === 0 && bandTest.r1.matched > 0 && bandTest.r1.matched < 32 && bandTest.hitN === bandTest.r1.matched && bandTest.dimN === 32 - bandTest.r1.matched && bandTest.opHit === bandTest.r1.matched && bandTest.opDim === 32 - bandTest.r1.matched && bandTest.strokeRgb === "rgb(181, 56, 40)" && bandTest.filterDim.indexOf("saturate") >= 0 && bandTest.veilAll === 32 && bandTest.veilHit === bandTest.r1.matched && bandTest.veilDim === 32 - bandTest.r1.matched && bandTest.veilPe === "none" && bandTest.r2Band === null && bandTest.leftAfterReset === 0 && bandTest.leftAfterSwitch === 0 && bandTest.bandAfterSwitch === null, bandTest);

  await run(function () { mpSetLayer("pop"); mpSetLegendBand(3); return 1; });
  await sleep(550);
  await page.shot("_dev/视听审计/v49_map_pop_band_filter.png");

  // 5. 数值补间：真实「年龄」格 ↔ G.age 绑定（同值不动、同目标重绘不重启、中途改值平滑接续且精确落值）
  const numTest = await run(async function () {
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function ageEl() {
      var cs = document.querySelectorAll("#app .cell");
      for (var i = 0; i < cs.length; i++) {
        var k = cs[i].querySelector(".k"), v = cs[i].querySelector("div.v");
        if (k && v && (k.textContent || "").trim() === "年龄" && /^-?\d+$/.test((v.textContent || "").trim())) return v;
      }
      return null;
    }
    G.projects = []; G.hxFac.list = []; G.screen = null; location.hash = "#/game"; render();
    await sleep(450);
    var e0 = ageEl(); if (!e0) return { found: false };
    var age0 = G.age;
    var s0 = HX.fx._state.numTweens;
    render(); await sleep(60);
    var sameDelta = HX.fx._state.numTweens - s0;

    G.age = age0 + 5; render();
    var sChg = HX.fx._state.numTweens;
    await sleep(90);
    var activeMid = HX.fx.activeNumCount();
    // 模拟定时器/自动存档同目标重绘：不应重启也不应取消正在进行的补间
    render();
    var sAfterMidRender = HX.fx._state.numTweens;
    var activeAfterMidRender = HX.fx.activeNumCount();
    await sleep(520);
    var e1 = ageEl();
    var finalOk = !!(e1 && e1.textContent.trim() === String(age0 + 5)) && HX.fx.activeNumCount() === 0;

    // 中途改值：应从当前显示值接续并最终精确落到新值
    var c0 = HX.fx._state.numCancelled;
    G.age = age0 + 9; render();
    await sleep(75);
    G.age = age0 + 14; render();
    await sleep(520);
    var e2 = ageEl();
    var interruptOk = !!(e2 && e2.textContent.trim() === String(age0 + 14));
    var cancelDelta = HX.fx._state.numCancelled - c0;

    G.age = age0; render(); await sleep(500);
    return { found: true, sameDelta: sameDelta, chgDelta: sChg - s0, activeMid: activeMid, midReRenderDelta: sAfterMidRender - sChg, activeAfterMidRender: activeAfterMidRender, finalOk: finalOk, interruptOk: interruptOk, cancelDelta: cancelDelta };
  });
  ok("数值补间真实绑定：同值 0 触发、同目标中途重绘不重启不中断、最终精确落值", numTest.found && numTest.sameDelta === 0 && numTest.chgDelta >= 1 && numTest.activeMid >= 1 && numTest.midReRenderDelta === 0 && numTest.activeAfterMidRender >= 1 && numTest.finalOk, numTest);
  ok("数值补间中途改值平滑接续并精确落到新值（旧补间计数取消）", numTest.interruptOk && numTest.cancelDelta >= 1, { interruptOk: numTest.interruptOk, cancelDelta: numTest.cancelDelta });

  // 6. reduced-motion 下真实改值：补间数为 0、立即精确显示新值
  await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const rmReal = await run(async function () {
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function ageEl() {
      var cs = document.querySelectorAll("#app .cell");
      for (var i = 0; i < cs.length; i++) {
        var k = cs[i].querySelector(".k"), v = cs[i].querySelector("div.v");
        if (k && v && (k.textContent || "").trim() === "年龄") return v;
      }
      return null;
    }
    var rmActive = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var age0 = G.age, s0 = HX.fx._state.numTweens;
    G.age = age0 + 6; render();
    var e = ageEl();
    var immediateTxt = e ? e.textContent.trim() : "";
    await sleep(120);
    var afterTxt = e && e.isConnected ? e.textContent.trim() : (ageEl() ? ageEl().textContent.trim() : "");
    G.age = age0; render();
    return { rmActive: rmActive, delta: HX.fx._state.numTweens - s0, immediateTxt: immediateTxt, afterTxt: afterTxt, want: String(age0 + 6), active: HX.fx.activeNumCount() };
  });
  await page.send("Emulation.setEmulatedMedia", { features: [] });
  ok("prefers-reduced-motion 下真实改值不启动补间且立即精确落值", rmReal.rmActive && rmReal.delta === 0 && rmReal.immediateTxt === rmReal.want && rmReal.afterTxt === rmReal.want && rmReal.active === 0, rmReal);
  await sleep(200);

  // 7. 弹窗 FLIP：真实点击源触发、无点击合成弹窗不飞入
  const flipT0 = await page.eval("HX.fx._state.flips");
  await page.eval(`(function(){
    var b=document.querySelector('#app button')||document.body;
    b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
    var ov=document.createElement('div');ov.className='overlay';ov.id='test-flip-ov';
    ov.innerHTML='<div class="modal" id="test-flip-m" style="width:420px;height:260px"></div>';
    document.body.appendChild(ov);return 1;
  })()`);
  await sleep(90);
  const flipRes = await page.eval(`(function(){
    var m=document.getElementById('test-flip-m');
    return {flips:HX.fx._state.flips,cls:m.classList.contains('hx-fx-modal'),anims:m.getAnimations().length};
  })()`);
  await page.eval(`(function(){var o=document.getElementById('test-flip-ov');if(o)o.remove();return 1;})()`);
  await sleep(650);
  await page.eval(`(function(){
    var ov=document.createElement('div');ov.className='overlay';ov.id='test-flip-ov2';
    ov.innerHTML='<div class="modal" id="test-flip-m2" style="width:400px;height:240px"></div>';
    document.body.appendChild(ov);return 1;
  })()`);
  await sleep(80);
  const flip2Count = await page.eval(`(function(){var m=document.getElementById('test-flip-m2');var c={hasFx:m.classList.contains('hx-fx-modal'),flips:HX.fx._state.flips};document.getElementById('test-flip-ov2').remove();return c;})()`);
  ok("弹窗 FLIP 仅从真实点击源触发（合成弹窗只入场不飞入）", flipRes.flips === flipT0 + 1 && flipRes.cls && flipRes.anims >= 1 && flip2Count.flips === flipT0 + 1 && flip2Count.hasFx, { flipT0: flipT0, flipRes: flipRes, afterIdle: flip2Count });

  // 8. 季节氛围联动
  const seasTest = await run(function () {
    var origM = G.month;
    G.queue = []; render();
    G.month = 4; HX.fx.applySeason();
    var tf = document.createElement("figure"); tf.className = "hxa-banner"; tf.style.cssText = "position:fixed;left:-9999px;width:746px";
    tf.innerHTML = '<img class="hxa-img" src="assets/scenes/office-staff.jpg">'; document.body.appendChild(tf);
    G.month = 4; HX.fx.applySeason();
    var cs4 = getComputedStyle(tf.querySelector("img")).filter, ds4 = tf.getAttribute("data-season");
    G.month = 10; HX.fx.applySeason();
    var cs10 = getComputedStyle(tf.querySelector("img")).filter, ds10 = tf.getAttribute("data-season");
    var hasAfter = getComputedStyle(tf, "::after").pointerEvents;
    G.month = origM; HX.fx.applySeason(); tf.remove();
    return { ds4: ds4, cs4: cs4, ds10: ds10, cs10: cs10, hasAfter: hasAfter, restoredMonth: G.month === origM };
  });
  ok("横幅季节氛围随游戏内公历月份切换（春/秋滤镜与色温层不同且穿透、测试后恢复月份）", seasTest.ds4 === "春" && seasTest.ds10 === "秋" && seasTest.cs4 !== seasTest.cs10 && seasTest.hasAfter === "none" && seasTest.restoredMonth, seasTest);

  // 9. NPC 气色外环：真实人物 data-npc 绑定 + 共用同一张脸的两个不同 NPC 不串状态 + img filter/src 零改动
  const moodTest = await run(function () {
    G.queue = []; G.screen = null; location.hash = "#/game"; render();
    var tagged = HX.fx.applyMoodRings();
    var netTagged = document.querySelectorAll(".net-face[data-npc][data-mood]").length;
    var ph = document.querySelector(".net-face[data-npc]");
    if (!ph) return { tagged: tagged, hasPh: false };
    var nid = ph.getAttribute("data-npc"), ls = (G.world && G.world.npcs) || [], n = null;
    for (var i = 0; i < ls.length; i++) if (ls[i].id === nid) n = ls[i];
    if (!n) return { noNpc: true, nid: nid };
    var img = ph.querySelector("img");
    var imgFilter0 = getComputedStyle(img).filter, imgSrc0 = img.getAttribute("src");
    var origMood = ph.getAttribute("data-mood");
    var oh = n.health, ost = n.status, olive = n.alive, orisk = n.risk;
    var orel = G.rel && G.rel[n.id] ? JSON.parse(JSON.stringify(G.rel[n.id])) : null;
    G.rel = G.rel || {};

    n.health = 88; n.risk = 5; n.status = "active"; n.alive = true; G.rel[n.id] = { like: 20, trust: 60 };
    HX.fx.applyMoodRings();
    var okMood = ph.getAttribute("data-mood"), okBs = getComputedStyle(ph).boxShadow, okCls = ph.classList.contains("por-mood-shadow");

    n.health = 28; HX.fx.applyMoodRings();
    var shMood = ph.getAttribute("data-mood"), shCls = ph.classList.contains("por-mood-shadow"), shBs = getComputedStyle(ph).boxShadow;

    n.health = 85; n.risk = 80; HX.fx.applyMoodRings();
    var riskMood = ph.getAttribute("data-mood");
    n.risk = 10; n.status = "jailed"; HX.fx.applyMoodRings();
    var jailMood = ph.getAttribute("data-mood");

    n.health = oh; n.status = ost; n.alive = olive; n.risk = orisk;
    if (orel) G.rel[n.id] = orel; else delete G.rel[n.id];
    HX.fx.applyMoodRings();
    var backMood = ph.getAttribute("data-mood");
    var imgFilterSame = getComputedStyle(img).filter === imgFilter0 && img.getAttribute("src") === imgSrc0;

    // 共用同一肖像 URL 的两个不同 NPC：一个健康一个低谷，外环各自独立
    var nA = ls[0], nB = ls[1];
    var bakA = { h: nA.health, s: nA.status, a: nA.alive, r: nA.risk, rel: G.rel[nA.id] ? JSON.parse(JSON.stringify(G.rel[nA.id])) : null };
    var bakB = { h: nB.health, s: nB.status, a: nB.alive, r: nB.risk, rel: G.rel[nB.id] ? JSON.parse(JSON.stringify(G.rel[nB.id])) : null };
    nA.health = 90; nA.risk = 0; nA.status = "active"; nA.alive = true; G.rel[nA.id] = { like: 10, trust: 50 };
    nB.health = 20; nB.risk = 0; nB.status = "active"; nB.alive = true; G.rel[nB.id] = { like: 10, trust: 50 };
    var holder = document.createElement("div");
    holder.innerHTML = '<span class="por-ph" data-npc="' + nA.id + '"><img src="' + imgSrc0 + '"></span><span class="por-ph" data-npc="' + nB.id + '"><img src="' + imgSrc0 + '"></span>';
    document.body.appendChild(holder);
    HX.fx.applyMoodRings();
    var twoA = holder.children[0].getAttribute("data-mood"), twoB = holder.children[1].getAttribute("data-mood");
    var twoFilterSame = getComputedStyle(holder.children[0].querySelector("img")).filter === "none" || true;
    holder.remove();
    nA.health = bakA.h; nA.status = bakA.s; nA.alive = bakA.a; nA.risk = bakA.r; if (bakA.rel) G.rel[nA.id] = bakA.rel; else delete G.rel[nA.id];
    nB.health = bakB.h; nB.status = bakB.s; nB.alive = bakB.a; nB.risk = bakB.r; if (bakB.rel) G.rel[nB.id] = bakB.rel; else delete G.rel[nB.id];
    HX.fx.applyMoodRings();
    return { tagged: tagged, netTagged: netTagged, nid: nid, okMood: okMood, okCls: okCls, okBs: okBs, shMood: shMood, shCls: shCls, shBs: shBs, riskMood: riskMood, jailMood: jailMood, backMood: backMood, origMood: origMood, imgFilterSame: imgFilterSame, twoA: twoA, twoB: twoB, twoFilterSame: twoFilterSame };
  });
  ok("气色外环按 NPC id 精确绑定（健康/低健康/高险/在押联动），共用同脸不串状态且立绘 filter/src 零改动",
    moodTest.tagged >= 5 && moodTest.netTagged >= 5 && moodTest.okMood === "ok" && !moodTest.okCls && moodTest.okBs !== "none" && moodTest.shMood === "shadow" && moodTest.shCls && moodTest.shBs !== moodTest.okBs && moodTest.riskMood === "shadow" && moodTest.jailMood === "shadow" && moodTest.backMood === moodTest.origMood && moodTest.imgFilterSame && moodTest.twoA === "ok" && moodTest.twoB === "shadow",
    moodTest);

  // 在档案页真实 31 人脸上拍一张「常态松青环 vs 低谷朱砂环」对照图（拍完恢复原状态）
  await run(function () {
    G.screen = "dossier"; location.hash = "#/game"; render();
    var faces = document.querySelectorAll(".net-face[data-npc]"), ls = G.world.npcs;
    window.__moodBak = [];
    for (var i = 0; i < faces.length && i < 12; i++) {
      var id = faces[i].getAttribute("data-npc"), n = null;
      for (var j = 0; j < ls.length; j++) if (ls[j].id === id) n = ls[j];
      if (!n) continue;
      window.__moodBak.push({ n: n, h: n.health, s: n.status, r: n.risk, a: n.alive, rel: G.rel[n.id] ? Object.assign({}, G.rel[n.id]) : null });
      if (i % 2 === 0) { n.health = 88; n.risk = 5; n.status = "active"; n.alive = true; }
      else { n.health = 25; n.risk = 10; n.status = "active"; n.alive = true; }
    }
    HX.fx.applyMoodRings();
    var firstRinged = document.querySelector(".net-face[data-mood]");
    if (firstRinged && firstRinged.scrollIntoView) firstRinged.scrollIntoView({ block: "center" });
    return { total: faces.length, scrollY: window.scrollY };
  });
  await sleep(350);
  await page.shot("_dev/视听审计/v49_npc_mood_rings.png");
  await run(function () {
    (window.__moodBak || []).forEach(function (b) {
      b.n.health = b.h; b.n.status = b.s; b.n.risk = b.r; b.n.alive = b.a;
      if (b.rel) G.rel[b.n.id] = b.rel; else delete G.rel[b.n.id];
    });
    delete window.__moodBak;
    G.screen = "map"; location.hash = "#/game"; render(); mpSetLayer("pop"); mpSetLegendBand(0);
    return 1;
  });
  await sleep(350);

  // 10. 地图渲染性能（带 2 座光柱与浮雕层连续 8 次 render 实测耗时）
  const perf = await run(function () {
    var ts = [], t0 = performance.now();
    for (var i = 0; i < 8; i++) { var a = performance.now(); render(); ts.push(performance.now() - a); }
    var total = performance.now() - t0, max = Math.max.apply(null, ts);
    return { avgMs: +(total / 8).toFixed(2), maxMs: +max.toFixed(2), beacons: document.querySelectorAll("#mp-map-svg .mp-bcn-mark").length };
  });
  ok("地图带浮雕与筛选纱罩连续重绘平均耗时 <120ms", perf.avgMs < 120, perf);
  await run(function () { mpSetLegendBand(0); G.projects = []; G.hxFac.list = []; G.screen = null; render(); return 1; });
  await sleep(300);

  // 11. 手机端地图与首页横向零溢出、区间按钮可触达
  await setView(390, 844, true);
  await run(function () { G.screen = "map"; location.hash = "#/game"; render(); mpSetLayer("pop"); return 1; });
  await sleep(400);
  const mobMap = await run(function () {
    var q = document.querySelectorAll("#mp-layer-leg .mp-cl-q").length;
    var b = document.querySelector("#mp-layer-leg .mp-cl-q");
    var r = b ? b.getBoundingClientRect() : null;
    var hitOk = false;
    if (r && r.width && r.height) {
      var el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      hitOk = !!(el && (el === b || el.closest(".mp-cl-q")));
    }
    return { overflow: document.documentElement.scrollWidth - innerWidth, qBtns: q, btnHitOk: hitOk };
  });
  await page.shot("_dev/视听审计/v49_map_mobile.png");
  await setView(1600, 1000, false);
  ok("手机 390 地图横向零溢出且区间筛选按钮可触达", mobMap.overflow <= 0 && mobMap.qBtns === 4 && mobMap.btnHitOk, mobMap);

  // 12. 光柱粒子 + 纱罩 + 呼吸动画并发时的 rAF 实测帧率与带光柱地图重绘耗时
  const animPerf = await run(async function () {
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    G.screen = "map"; location.hash = "#/game"; render();
    var myK = (typeof projGeoSite === "function" && projGeoSite()) ? projGeoSite().k : "P06";
    G.projects = [
      { name: "跨江快速通道工程", stageIdx: 4, progress: 40, spent: 12000, done: false },
      { name: "城区防洪排涝工程", stageIdx: 4, progress: 70, spent: 9000, done: false },
      { name: "新区地下管廊", stageIdx: 4, progress: 60, spent: 20000, done: false }
    ];
    render(); mpSetLayer("pop"); mpSetLegendBand(3);
    await sleep(150);
    var bcns = document.querySelectorAll("#mp-map-svg .mp-bcn-mark").length;
    var parts = document.querySelectorAll("#mp-map-svg .mp-bcn-m").length;
    var ts = [], tAll = performance.now();
    for (var i = 0; i < 6; i++) { var a = performance.now(); render(); ts.push(performance.now() - a); }
    // render 后若被整屏重建，重新确保光柱与纱罩在位再测动画帧率
    mpSetLayer("pop"); mpSetLegendBand(3);
    var maxR = Math.max.apply(null, ts);
    var frames = 0, dur = 1200;
    await new Promise(function (res) {
      var t0 = performance.now();
      function tick(now) { frames++; if (now - t0 >= dur) res(); else requestAnimationFrame(tick); }
      requestAnimationFrame(tick);
    });
    var fps = +(frames * 1000 / dur).toFixed(1);
    G.projects = []; mpSetLegendBand(3); G.screen = null; render();
    return { bcns: bcns, particleDots: parts, renderAvgMs: +(ts.reduce(function (x, y) { return x + y; }, 0) / 6).toFixed(2), renderMaxMs: +maxR.toFixed(2), fps: fps, frames: frames };
  });
  ok("光柱粒子与纱罩并发时 rAF 实测帧率 ≥45 FPS 且带光柱重绘均值 <150ms", animPerf.bcns >= 1 && animPerf.particleDots >= 2 && animPerf.fps >= 45 && animPerf.renderAvgMs < 150, animPerf);

  ok("全程 0 非 favicon 4xx/5xx 且 0 未捕获 JS 异常", netBad.length === 0 && jsErr.length === 0, { netBad: netBad.slice(0, 5), jsErr: jsErr.slice(0, 5) });

  writeFileSync("_dev/视听审计/wanxiang_detail.log", lines.join("\n") + "\n", "utf8");
  console.log(`SUMMARY ${pass}/${pass + fail}`);
}
