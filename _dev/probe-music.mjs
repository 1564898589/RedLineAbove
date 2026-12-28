// probe-music.mjs —— 音乐鉴赏室回归（v3 全曲库口径）：72 首全上线 / 7 页签 / 收藏 / 旧档兜底 / 真实试听停止 / 四项声音设置 / 72 张封面
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = async (x, y) => {
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await sleep(160);
  };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  // 真鼠标点一下入局向导，让 headless 浏览器认这是有用户操作的页面（音频自动播放需手势）
  const nx = await page.eval(`(function(){var b=document.querySelector('.wiz-nav .btn.seal');if(!b)return null;var r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
  if (nx) await click(nx.x, nx.y);
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'P06');return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.music && HX.music.tracks && HX.musicdyn");
  await page.eval("(function(){G.queue=[];G.ended=null;G.screen='music';location.hash='#/game';render();return true;})()");
  await sleep(600);

  let pass = 0, fail = 0;
  const rec = (n, ok, d) => { console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? " :: " + JSON.stringify(d).slice(0, 700) : "")); ok ? pass++ : fail++; };

  const r = await page.eval(`(function(){
    var out = {};
    var wrap = document.querySelector(".mus-wrap");
    out.hasWrap = !!wrap;
    out.hero = !!document.querySelector(".mus-hero");
    out.setBox = !!document.querySelector(".mus-wrap .mx-set");
    out.musicBtn = !!document.querySelector('.mus-wrap [data-mus-act="musicOn"]');
    out.sfxBtn = !!document.querySelector('.mus-wrap [data-mus-act="sfxOn"]');
    out.cardsAll = document.querySelectorAll(".mus-card").length;
    out.tabs = document.querySelectorAll(".mus-tab").length;
    out.pendingCards = document.querySelectorAll(".mus-pending").length;
    out.trackN = HX.music.tracks.length;
    out.readyCount = HX.music.readyCount();
    out.pendingCount = HX.music.pendingCount();
    out.hasSaveDef = Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, "musicRoom");
    out.probe = HX.music.probe();
    out.liveN = Object.keys(HX.music._live() || {}).length;
    out.effAll = HX.music.tracks.every(function(t){ var e=HX.music.eff(t); return e.ready === true && !!e.file && e.dur > 0; });
    out.header72 = wrap ? wrap.textContent.indexOf("原创配乐 72 首全上线") >= 0 : false;
    out.headerOld = wrap ? /43 首|41 首|场景主题 9 首|外部制作流程|待制作/.test(wrap.textContent) : false;
    out.credits70 = wrap ? wrap.textContent.indexOf("70 首器乐") >= 0 : false;
    out.heroThemeBtn = wrap ? wrap.textContent.indexOf("场景主题 10 首") >= 0 : false;
    out.heroNpcBtn = wrap ? wrap.textContent.indexOf("人物与命运 10 首") >= 0 : false;
    // 页签过滤
    var counts = {};
    ["theme","ending","intl","country","npc","fav"].forEach(function(k){ HX.music.setTab(k); counts[k] = document.querySelectorAll(".mus-card").length; });
    HX.music.setTab("fav"); out.favEmpty = !!document.querySelector(".mus-empty");
    HX.music.setTab("all");
    out.counts = counts;
    out.tabLabels = Array.prototype.map.call(document.querySelectorAll(".mus-tab"), function(b){ return b.textContent; });
    // 收藏
    HX.music.toggleFav("shanhe"); out.favHas = G.musicRoom.fav.indexOf("shanhe") >= 0;
    HX.music.setTab("fav"); out.favN = document.querySelectorAll(".mus-card").length;
    HX.music.toggleFav("shanhe"); HX.music.setTab("all"); out.favAfter = G.musicRoom.fav.length;
    // 旧档兜底
    var keep = G.musicRoom; G.musicRoom = undefined; var M = HX.music.ensure(G);
    out.ensureOld = !!M && M.v === 2 && Array.isArray(M.fav) && M.fav.length === 0 && typeof M.played === "object" && M.last === null;
    G.musicRoom = keep;
    // 导航提示
    out.navHint = HX.music.navHint();
    return out;
  })()`);
  rec("曲库登记：72 首全部就绪（无待制作、无外部探测残留）", r.trackN === 72 && r.readyCount === 72 && r.pendingCount === 0 && r.probe.ready === 72 && r.probe.total === 72 && r.probe.missing === 0 && r.liveN === 0 && r.effAll === true, { trackN: r.trackN, ready: r.readyCount, pending: r.pendingCount, probe: r.probe, live: r.liveN, effAll: r.effAll });
  rec("鉴赏室可渲染：主视觉 + 设置区 + 72 张曲目卡 + 7 页签", r.hasWrap && r.hero && r.setBox && r.musicBtn && r.sfxBtn && r.cardsAll === 72 && r.tabs === 7 && r.pendingCards === 0, { wrap: r.hasWrap, hero: r.hero, set: r.setBox, musicBtn: r.musicBtn, cards: r.cardsAll, tabs: r.tabs, pending: r.pendingCards });
  rec("页签过滤：主题 10 / 结局 9 / 国际 9 / 国家 34 / 人物 10", r.counts.theme === 10 && r.counts.ending === 9 && r.counts.intl === 9 && r.counts.country === 34 && r.counts.npc === 10, r.counts);
  rec("收藏：空态 → 收一首进收藏页 → 取消后清空", r.favEmpty === true && r.favHas === true && r.favN === 1 && r.favAfter === 0, { empty: r.favEmpty, has: r.favHas, n: r.favN, after: r.favAfter });
  rec("旧档兜底：musicRoom 缺失时 ensure 建 v2 默认结构；SAVE_DEFAULTS 已登记", r.ensureOld === true && r.hasSaveDef === true, { ensureOld: r.ensureOld, hasSaveDef: r.hasSaveDef });
  rec("玩家可见文案：72 首全上线 / 70 首器乐 / 场景主题 10 首，无 43 首旧文案与待制作残留", r.header72 && r.credits70 && r.heroThemeBtn && r.heroNpcBtn && r.headerOld === false, { header72: r.header72, credits70: r.credits70, themeBtn: r.heroThemeBtn, npcBtn: r.heroNpcBtn, old: r.headerOld });
  rec("导航提示：已上线 72 首", typeof r.navHint === "string" && r.navHint.indexOf("已上线 72 首") >= 0, r.navHint);

  // 封面：72 张全部可加载且为 512×512（含 34 首国家主题与危机曲）
  const cv = await page.eval(`(async function(){
    var out = {};
    var imgs = Array.prototype.slice.call(document.querySelectorAll(".mus-card .mus-cov img"));
    out.domCov = imgs.length;
    out.domSrcs = imgs.slice(0, 2).map(function(im){ return im.getAttribute("src"); });
    var res = await Promise.all(HX.music.tracks.map(function(t){
      return new Promise(function(good){
        var im = new Image();
        im.onload = function(){ good(im.naturalWidth === 512 && im.naturalHeight === 512); };
        im.onerror = function(){ good(false); };
        im.src = "assets/music/" + t.id + ".jpg";
      });
    }));
    out.loadedN = res.filter(Boolean).length;
    out.bad = HX.music.tracks.filter(function(t, i){ return !res[i]; }).map(function(t){ return t.id; });
    out.coverFromExt = HX.extArt.has("cover", "shanhe") && HX.extArt.url("cover", "shanhe") === "assets/music/shanhe.jpg";
    var card = document.querySelector('.mus-card[data-id="shanhe"]');
    out.hasMain = !!card && !!card.querySelector(".mus-main");
    return out;
  })()`);
  rec("配乐封面：72 张卡片齐备（512×512 全部真实载入）", cv.domCov === 72 && cv.loadedN === 72 && cv.bad.length === 0 && cv.hasMain === true && cv.coverFromExt === true, cv);

  // 试听 / 停止：走 HX.musicdyn 唯一引擎真实播放
  await page.eval("(function(){HX.musicdyn.setMusicOn(true,{silent:true});HX.musicdyn._stop();G.musicRoom={v:2,fav:[],played:{},last:null};G.screen='music';render();return true;})()");
  await sleep(200);
  const play = await page.eval(`(async function(){
    var out = {};
    var ok = HX.music.play("shanhe");
    await new Promise(function(r){ setTimeout(r, 500); });
    var st = HX.musicdyn.status();
    out.playOk = ok;
    out.st1 = { id: st.id, file: st.file, playing: st.playing, manual: st.manual, loop: st.loop };
    out.isP = HX.music.isPlaying(HX.music.byId("shanhe"));
    out.playedN = G.musicRoom.played["shanhe"] || 0;
    out.last = G.musicRoom.last;
    out.cardPlaying = document.querySelectorAll('.mus-card[data-id="shanhe"].playing').length;
    out.btnStop = document.querySelectorAll('.mus-card[data-id="shanhe"] .mus-btn.on').length;
    var p2 = document.querySelectorAll(".mus-card.playing").length;
    out.playingCards = p2;
    // 单次曲：冷水（loop=false）
    HX.music.stop();
    await new Promise(function(r){ setTimeout(r, 750); });
    var okCold = HX.music.play("cold-water");
    await new Promise(function(r){ setTimeout(r, 500); });
    var st2 = HX.musicdyn.status();
    out.coldOk = okCold;
    out.st2 = { id: st2.id, file: st2.file, playing: st2.playing, manual: st2.manual, loop: st2.loop };
    out.playedCold = G.musicRoom.played["cold-water"] || 0;
    out.last2 = G.musicRoom.last;
    HX.music.stop();
    await new Promise(function(r){ setTimeout(r, 750); });
    var st3 = HX.musicdyn.status();
    out.afterStop = { playing: st3.playing, enabled: st3.enabled };
    out.isP2 = HX.music.isPlaying(HX.music.byId("cold-water"));
    out.btnBack = document.querySelectorAll('.mus-card[data-id="cold-water"] .mus-btn.on').length;
    return out;
  })()`);
  rec("试听已上线曲目：经唯一配乐引擎真实播放，计数与正在播放标记同步", play.playOk === true && play.st1.id === "shanhe" && play.st1.file === "music/shanhe.mp3" && play.st1.playing === true && play.st1.manual === true && play.isP === true && play.playedN === 1 && play.last === "shanhe" && play.cardPlaying === 1 && play.playingCards === 1 && play.btnStop === 1, play);
  rec("单次曲《冷水》试听：loop=false 正常播放并计数", play.coldOk === true && play.st2.id === "cold-water" && play.st2.file === "music/cold-water-event.mp3" && play.st2.playing === true && play.st2.loop === false && play.st2.manual === true && play.playedCold === 1 && play.last2 === "cold-water", play.st2);
  rec("停止：引擎停播且卡片恢复为「▶ 试听」", play.afterStop.playing === false && play.isP2 === false && play.btnBack === 0 && play.afterStop.enabled === true, play.afterStop);

  // 四项声音设置：音乐开关按钮可点并同步文字
  const st = await page.eval(`(function(){
    var btn = document.querySelector('.mus-wrap [data-mus-act="musicOn"]');
    if (!btn) return { err: "no btn" };
    var t0 = btn.textContent;
    btn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    var t1 = btn.textContent, on1 = HX.musicdyn.enabled();
    btn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    var t2 = btn.textContent, on2 = HX.musicdyn.enabled();
    return { t0: t0, t1: t1, t2: t2, on1: on1, on2: on2 };
  })()`);
  rec("声音设置：音乐开关「已开启→已关闭→已开启」真实生效", !st.err && st.t0 === "已开启" && st.on1 === false && st.t1 === "已关闭" && st.on2 === true && st.t2 === "已开启", st);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(String(e)));
  rec("全程无控制台异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
