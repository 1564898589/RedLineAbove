// probe-extart.mjs —— 外部交付美术自动接入回归：约定路径 / 探针单次与缓存 / 结局画面 / 领导人肖像 / 世界地图底图 / 剧情插画（正式探针，随回归保留）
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

  // 1) 约定路径与探针行为（单次、缓存、并发共用、失败不再重探）
  const u = await page.eval(`(function(){
    var X = HX.extArt, o = {};
    o.paths = {
      ending: X.path("ending", "peak"), world: X.path("world", "bg"), story: X.path("story", "flood"), leader: X.path("leader", "weilan"),
      badStory: X.path("story", "nosuch"), badKind: X.path("nope", "x"), badKey: X.path("leader", "../etc"), empty: X.path("ending", "")
    };
    o.storyKeys = X.STORY_KEYS.slice();
    X._resetProbe();
    var calls = [];
    X._setProbe(function(src, ok, err){ calls.push(src); err(); });
    var r1 = [], r2 = [];
    X.probe("ending", "peak", function(ok){ r1.push(ok); });
    X.probe("ending", "peak", function(ok){ r2.push(ok); });
    o.failCalls = calls.slice();
    o.failCb = [r1, r2];
    o.failHas = X.has("ending", "peak");
    X.probe("ending", "peak", function(ok){ r2.push(ok); });
    o.failCallsAfter = calls.length;
    // 并发共用一次探测
    X._resetProbe();
    var pend = [];
    X._setProbe(function(src, ok, err){ calls.push(src); pend.push(function(){ ok(); }); });
    var a = [], b = [];
    X.probe("leader", "weilan", function(ok){ a.push(ok); });
    X.probe("leader", "weilan", function(ok){ b.push(ok); });
    o.pendN = pend.length;
    pend.forEach(function(f){ f(); });
    o.shared = { a: a, b: b, has: X.has("leader", "weilan"), url: X.url("leader", "weilan") };
    // 全量命中
    X._resetProbe();
    X._setProbe(function(src, ok, err){ ok(); });
    var done = null;
    X.probeAll("ending", ["peak","fall","retire","reform","develop","people","death","family"], function(any){ done = any; });
    o.allAny = done;
    o.allN = ["peak","fall","retire","reform","develop","people","death","family"].filter(function(f){ return X.has("ending", f); }).length;
    o.allUrl = X.url("ending", "death");
    X._resetProbe();
    return o;
  })()`);
  rec("约定路径：ending/world/story/leader 四类与 8 个剧情键", u.paths.ending === "assets/endings/end-peak.jpg" && u.paths.world === "assets/world/world-bg.jpg" && u.paths.story === "assets/scenes/story-flood.jpg" && u.paths.leader === "portraits/intl-weilan.jpg" && u.paths.badStory === "" && u.paths.badKind === "" && u.paths.badKey === "" && u.paths.empty === "" && u.storyKeys.length === 8, { paths: u.paths, keys: u.storyKeys });
  rec("探针失败：回调 false、不登记、同一文件只探一次（不重复请求）", u.failCalls.length === 1 && u.failCb[0][0] === false && u.failCb[1][0] === false && u.failHas === false && u.failCallsAfter === 1 && u.failCb[1].length === 2, { calls: u.failCalls, after: u.failCallsAfter, cb: u.failCb, has: u.failHas });
  rec("并发探测共用一次请求，命中后登记 url 并回调双方", u.pendN === 1 && u.shared.a[0] === true && u.shared.b[0] === true && u.shared.has === true && u.shared.url === "portraits/intl-weilan.jpg", { pend: u.pendN, shared: u.shared });
  rec("probeAll 批量探测 8 个结局族全部命中", u.allAny === true && u.allN === 8 && u.allUrl === "assets/endings/end-death.jpg", { any: u.allAny, n: u.allN, url: u.allUrl });

  // 2) 剧情插画：交付后事件横幅改用 story-<key>，未交付保持原规则
  const st = await page.eval(`(function(){
    var X = HX.extArt, A = HX.assets, o = {};
    X._resetProbe(); X._setProbe(function(src, ok, err){ err(); });
    var ev = { id: "ev-x", kicker: "防汛", title: "连夜加固河堤", text: "暴雨将至，干部群众上堤抢险。" };
    o.base = A.forEvent(ev);
    X._resetProbe(); X._setProbe(function(src, ok, err){ if (src === "assets/scenes/story-flood.jpg") ok(); else err(); });
    o.hit = A.forEvent(ev);
    o.imgHtml = A.img("story-flood");
    o.bannerHtml = A.eventBanner(ev);
    o.bannerTag = o.bannerHtml.indexOf('src="assets/scenes/story-flood.jpg"') >= 0 && o.bannerHtml.indexOf("事件现场") >= 0;
    o.other = A.forEvent({ id: "ev-y", kicker: "会议", title: "专题会部署工作", text: "" });
    o.hasStory = X.has("story", "flood");
    X._resetProbe();
    return o;
  })()`);
  rec("剧情插画未交付：事件仍走原场景规则", st.base === "ev-flood", { base: st.base });
  rec("剧情插画交付（story-flood.jpg）：防汛事件自动改用 story-flood 并进横幅", st.hit === "story-flood" && st.hasStory === true && st.imgHtml.indexOf('src="assets/scenes/story-flood.jpg"') >= 0 && st.bannerTag === true, { hit: st.hit, has: st.hasStory, img: st.imgHtml.slice(0, 90), tag: st.bannerTag });
  rec("其余事件不受影响（无对应插画仍走原规则）", typeof st.other === "string" && st.other.length > 0 && st.other.indexOf("story-") !== 0, { other: st.other });

  // 3) 领导人肖像：国际详情页自动出现肖像；未交付无图不破版
  const ld = await page.eval(`(async function(){
    function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
    var X = HX.extArt, o = {};
    var origRemove = Element.prototype.remove;
    Element.prototype.remove = function(){ if (this.classList && this.classList.contains("itl-leadimg")) return; return origRemove.apply(this, arguments); };   /* 探针环境无真实图片文件：图片 404 时保留节点以便检查接入结果 */
    X._resetProbe(); X._setProbe(function(src, ok, err){ if (src === "portraits/intl-weilan.jpg") ok(); else err(); });
    openScreen("intl"); HX.intl.ensure(G); HX.intl.select("weilan"); await sleep(40);
    var img = document.querySelector("#itl-detail .itl-leadimg");
    var box = document.querySelector("#itl-detail .itl-leadbox");
    o.withPic = { img: !!img, src: img ? img.getAttribute("src") : "", alt: img ? img.getAttribute("alt") : "", box: !!box, infoIn: !!document.querySelector("#itl-detail .itl-leadbox .itl-info") };
    if (img) { var r = img.getBoundingClientRect(); o.withPic.w = Math.round(r.width); o.withPic.h = Math.round(r.height); }
    o.overWith = document.documentElement.scrollWidth - window.innerWidth;
    HX.intl.select("xihe"); await sleep(40);
    o.noPic = { img: !!document.querySelector("#itl-detail .itl-leadimg"), info: !!document.querySelector("#itl-detail .itl-info"), box: !!document.querySelector("#itl-detail .itl-leadbox") };
    // 异步命中后自动重画：先渲染出无图，探到后补上
    X._resetProbe();
    X._setProbe(function(src, ok, err){ setTimeout(function(){ if (src === "portraits/intl-xihe.jpg") ok(); else err(); }, 20); });
    HX.intl.clearSel(); HX.intl.select("xihe"); await sleep(5);
    o.asyncBefore = !!document.querySelector("#itl-detail .itl-leadimg");
    await sleep(200);
    o.asyncAfter = !!document.querySelector("#itl-detail .itl-leadimg");
    X._resetProbe();
    Element.prototype.remove = origRemove;
    return o;
  })()`);
  rec("领导人肖像交付：国际详情页自动出现肖像（src/alt/尺寸、信息仍在）", ld.withPic.img === true && ld.withPic.src === "portraits/intl-weilan.jpg" && ld.withPic.alt.indexOf("维朗联邦") >= 0 && ld.withPic.box === true && ld.withPic.infoIn === true && ld.withPic.w >= 60 && ld.withPic.h > ld.withPic.w && ld.overWith <= 1, ld.withPic);
  rec("未交付的国家：详情页无肖像、信息网格正常", ld.noPic.img === false && ld.noPic.info === true && ld.noPic.box === false, ld.noPic);
  rec("肖像异步探到后自动重画补上", ld.asyncBefore === false && ld.asyncAfter === true, { before: ld.asyncBefore, after: ld.asyncAfter });

  // 4) 世界地图底图：交付后垫在海洋底色之上、经纬网之下
  const mp = await page.eval(`(async function(){
    function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
    var X = HX.extArt, o = {};
    X._resetProbe(); X._setProbe(function(src, ok, err){ if (src === "assets/world/world-bg.jpg") ok(); else err(); });
    openScreen("map"); await sleep(60);
    var svg = document.querySelector(".map-svg"), bg = svg ? svg.querySelector(".mp-world-bg") : null;
    o.hit = { bg: !!bg, href: bg ? bg.getAttribute("href") : "", w: bg ? bg.getAttribute("width") : "", h: bg ? bg.getAttribute("height") : "",
      beforeGrat: !!(bg && bg.nextElementSibling && (bg.nextElementSibling.getAttribute("class") || "").indexOf("mp-grat") >= 0),
      nextTag: bg && bg.nextElementSibling ? (bg.nextElementSibling.tagName + "." + (bg.nextElementSibling.getAttribute("class") || "")) : "none",
      kids: svg ? Array.prototype.slice.call(svg.children, 0, 5).map(function(n){ return n.tagName + "." + (n.getAttribute("class") || ""); }) : [],
      underLand: !!(bg && svg.querySelector(".mp-land")), svgOk: !!svg };
    o.over = document.documentElement.scrollWidth - window.innerWidth;
    X._resetProbe(); X._setProbe(function(src, ok, err){ err(); });
    openScreen("map"); await sleep(60);
    var svg2 = document.querySelector(".map-svg");
    o.miss = { bg: !!(svg2 && svg2.querySelector(".mp-world-bg")), land: !!(svg2 && svg2.querySelector(".mp-land")), frame: !!(svg2 && svg2.querySelector(".mp-frame")) };
    X._resetProbe();
    return o;
  })()`);
  rec("世界地图底图交付：svg 内出现 .mp-world-bg（680×480、在经纬网与陆地之前、无溢出）", mp.hit.bg === true && mp.hit.href === "assets/world/world-bg.jpg" && mp.hit.w === "680" && mp.hit.h === "480" && mp.hit.beforeGrat === true && mp.hit.underLand === true && mp.hit.svgOk === true && mp.over <= 1, mp.hit);
  rec("未交付底图：地图无底图节点，陆地与图框照常渲染", mp.miss.bg === false && mp.miss.land === true && mp.miss.frame === true, mp.miss);

  // 5) 结局画面：交付后自动替换矢量；异步探到后自动重画；未交付的族保持矢量
  const en = await page.eval(`(async function(){
    function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
    var X = HX.extArt, o = {};
    var origErr = HX.endArt._imgErr;
    HX.endArt._imgErr = function(){};   /* 探针环境无真实图片文件：屏蔽回退，便于检查接入结果 */
    function st(){ var img=document.querySelector(".eart .ea-img"), svg=document.querySelector(".eart .ea-svg"), em=document.querySelector(".eart-cap em"), art=document.querySelector(".eart"); return { img: !!img, src: img ? img.getAttribute("src") : "", hasImg: !!(art && art.classList.contains("has-img")), svgDisp: svg ? svg.style.display : null, cap: em ? em.textContent : "" }; }
    G.ended = "fall"; G.retireSealed = 1; G.endPick = 0; G.screen = null; location.hash = "#/ending";
    X._resetProbe(); X._setProbe(function(src, ok, err){ if (src === "assets/endings/end-fall.jpg") ok(); else err(); });
    render();
    var im0 = document.querySelector(".eart .ea-img"); if (im0) HX.endArt._imgOk(im0);
    o.hit = st();
    G.ended = "peak"; render(); await sleep(60); o.other = st();
    // 异步探到后自动重画
    X._resetProbe();
    X._setProbe(function(src, ok, err){ setTimeout(function(){ if (src === "assets/endings/end-peak.jpg") ok(); else err(); }, 20); });
    render(); await sleep(5); o.asyncBefore = st();
    await sleep(220);
    var im1 = document.querySelector(".eart .ea-img"); if (im1) HX.endArt._imgOk(im1);
    o.asyncAfter = st();
    o.over = document.documentElement.scrollWidth - window.innerWidth;
    HX.endArt._imgErr = origErr;
    X._resetProbe();
    return o;
  })()`);
  rec("结局画面交付：end-fall.jpg 自动替换矢量（img + has-img + 题注改「原创插画」）", en.hit.img === true && en.hit.src === "assets/endings/end-fall.jpg" && en.hit.hasImg === true && en.hit.svgDisp === "none" && en.hit.cap === "原创插画 · 随本局历程生成", en.hit);
  rec("未交付的结局族保持矢量场景", en.other.img === false && en.other.svgDisp === "" && en.other.cap === "原创矢量场景 · 随本局历程生成", en.other);
  rec("结局画面异步探到后自动重画补上（先矢量后位图、无溢出）", en.asyncBefore.img === false && en.asyncAfter.img === true && en.asyncAfter.src === "assets/endings/end-peak.jpg" && en.asyncAfter.hasImg === true && en.over <= 1, { before: en.asyncBefore, after: en.asyncAfter });

  // 6) 390px：肖像与结局图不溢出
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("new Promise(function(r){setTimeout(r,700)})");
  const mob = await page.eval(`(function(){
    var X = HX.extArt, o = {};
    var origRemove = Element.prototype.remove;
    Element.prototype.remove = function(){ if (this.classList && this.classList.contains("itl-leadimg")) return; return origRemove.apply(this, arguments); };
    X._resetProbe(); X._setProbe(function(src, ok, err){ if (src === "portraits/intl-weilan.jpg") ok(); else err(); });
    G.ended = null; location.hash = "#/game"; openScreen("intl"); HX.intl.ensure(G); HX.intl.select("weilan");
    var img = document.querySelector("#itl-detail .itl-leadimg");
    var r = img ? img.getBoundingClientRect() : null;
    o.lead = { img: !!img, w: r ? Math.round(r.width) : 0, right: r ? Math.round(r.right) : 0, over: document.documentElement.scrollWidth - window.innerWidth };
    Element.prototype.remove = origRemove;
    return o;
  })()`);
  rec("390px：领导人肖像缩到 72px 且不溢出", mob.lead.img === true && mob.lead.w === 72 && mob.lead.right <= 391 && mob.lead.over <= 1, mob.lead);
  await page.send("Emulation.clearDeviceMetricsOverride");

  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
