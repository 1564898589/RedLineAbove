// probe-music.mjs —— 音乐鉴赏室回归：目录/页签/收藏/试听/停止/旧档兜底/两首已上线音频可加载与时长（正式探针，随回归保留）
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

  // 音频文件真实元数据
  const meta = await page.eval(`(async function(){
    function d(src){ return new Promise(function(res){ var a=new Audio(); a.preload='metadata'; var done=false;
      function fin(o){ if(done) return; done=true; res(o); }
      a.onloadedmetadata=function(){ fin({src:src, ok:true, dur:Math.round(a.duration*10)/10}); };
      a.onerror=function(){ fin({src:src, ok:false}); };
      a.src=src; setTimeout(function(){ fin({src:src, ok:false, timeout:true}); }, 5000); }); }
    var out=[]; out.push(await d('music/cold-water-event.mp3')); out.push(await d('music/easter-egg.mp3')); return out;
  })()`);
  console.log("META", JSON.stringify(meta));
  rec("两首已上线音频可加载且有时长", meta.length === 2 && meta.every(x => x.ok && x.dur > 5), meta);

  const r = await page.eval(`(function(){
    var out = {};
    G.queue = []; G.ended = null; G.screen = "music"; location.hash = "#/game"; render();
    var wrap = document.querySelector(".mus-wrap");
    out.hasWrap = !!wrap;
    out.cardsAll = document.querySelectorAll(".mus-card").length;
    out.readyN = document.querySelectorAll(".mus-pill.ready").length;
    out.pendingN = document.querySelectorAll(".mus-pill.pending").length;
    out.tabs = document.querySelectorAll(".mus-tab").length;
    out.hasFlow = wrap ? wrap.innerHTML.indexOf("外部制作流程") >= 0 : false;
    out.trackN = HX.music.tracks.length;
    out.readyCount = HX.music.readyCount();
    out.hasSaveDef = Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, "musicRoom");
    // 页签过滤
    HX.music.setTab("theme"); out.themeN = document.querySelectorAll(".mus-card").length;
    HX.music.setTab("ending"); out.endingN = document.querySelectorAll(".mus-card").length;
    HX.music.setTab("intl"); out.intlN = document.querySelectorAll(".mus-card").length;
    HX.music.setTab("country"); out.countryN = document.querySelectorAll(".mus-card").length;
    HX.music.setTab("npc"); out.npcN = document.querySelectorAll(".mus-card").length;
    HX.music.setTab("fav"); out.favEmpty = !!document.querySelector(".mus-empty");
    HX.music.setTab("all");
    // 收藏
    HX.music.toggleFav("shanhe"); out.favHas = G.musicRoom.fav.indexOf("shanhe") >= 0;
    HX.music.setTab("fav"); out.favN = document.querySelectorAll(".mus-card").length;
    HX.music.toggleFav("shanhe"); HX.music.setTab("all"); out.favAfter = G.musicRoom.fav.length;
    // 试听：用桩替换 playMusic / stopMusic，验证走的是全局音乐控制器
    window.__calls = [];
    window.__pm = window.playMusic; window.__sm = window.stopMusic;
    window.playMusic = function(src, loop){ window.__calls.push(["play", src, !!loop]); MUSIC.src = src; MUSIC.playing = true; };
    window.stopMusic = function(){ window.__calls.push(["stop"]); MUSIC.playing = false; MUSIC.src = null; };
    var okReady = HX.music.play("cold-water");
    out.playReady = okReady;
    out.calls1 = window.__calls.slice();
    out.playing1 = HX.music.isPlaying(HX.music.byId("cold-water"));
    out.playedN = G.musicRoom.played["cold-water"] || 0;
    out.last = G.musicRoom.last;
    out.btnStop = document.querySelectorAll(".mus-card.playing .mus-btn.on").length;
    out.playingCard = document.querySelectorAll(".mus-card.playing").length;
    var okPending = HX.music.play("shanhe");
    out.playPending = okPending;
    out.calls2 = window.__calls.length;
    HX.music.stop();
    out.calls3 = window.__calls.slice();
    out.playing2 = HX.music.isPlaying(HX.music.byId("cold-water"));
    // 循环曲目标记（若已上线）
    window.playMusic = window.__pm; window.stopMusic = window.__sm; delete window.__pm; delete window.__sm;
    // 旧档兜底
    G.musicRoom = undefined; var M = HX.music.ensure(G);
    out.ensureOld = !!M && Array.isArray(M.fav) && M.fav.length === 0 && typeof M.played === "object" && M.last === null;
    // 导航入口与提示
    out.navHint = HX.music.navHint();
    return out;
  })()`);
  rec("音乐鉴赏室可渲染（mus-wrap · 28 张曲目卡 · 7 页签）", r.hasWrap && r.cardsAll === 28 && r.tabs === 7 && r.trackN === 28, { cards: r.cardsAll, tabs: r.tabs, trackN: r.trackN });
  rec("状态标注：已上线 2 · 待制作 26", r.readyN === 2 && r.pendingN === 26 && r.readyCount === 2, { ready: r.readyN, pending: r.pendingN });
  rec("缺口说明与外部制作流程在屏内写明", r.hasFlow === true);
  rec("页签过滤：主题 6 / 结局 2 / 国际 9 / 国家 6 / 人物 5", r.themeN === 6 && r.endingN === 2 && r.intlN === 9 && r.countryN === 6 && r.npcN === 5, { theme: r.themeN, ending: r.endingN, intl: r.intlN, country: r.countryN, npc: r.npcN });
  rec("收藏：空态 → 收一首进收藏页 → 取消后清空", r.favEmpty === true && r.favHas === true && r.favN === 1 && r.favAfter === 0, { empty: r.favEmpty, has: r.favHas, n: r.favN, after: r.favAfter });
  rec("试听已上线曲目：走 playMusic（路径/循环正确）并计数、标正在播放", r.playReady === true && r.calls1.length === 1 && r.calls1[0][0] === "play" && r.calls1[0][1] === "music/cold-water-event.mp3" && r.calls1[0][2] === false && r.playing1 === true && r.playedN === 1 && r.last === "cold-water" && r.btnStop === 1 && r.playingCard === 1, { calls: r.calls1, playing: r.playing1, playedN: r.playedN, last: r.last, btnStop: r.btnStop, card: r.playingCard });
  rec("待制作曲目不可试听（返回 false 且不触发播放）", r.playPending === false && r.calls2 === 1, { playPending: r.playPending, calls: r.calls2 });
  rec("停止：调 stopMusic 且不再显示正在播放", r.calls3.length === 2 && r.calls3[1][0] === "stop" && r.playing2 === false, r.calls3);
  rec("旧档兜底：musicRoom 缺失时 ensure 建默认结构；SAVE_DEFAULTS 已登记", r.ensureOld === true && r.hasSaveDef === true, { ensureOld: r.ensureOld, hasSaveDef: r.hasSaveDef });
  rec("导航提示文案", typeof r.navHint === "string" && r.navHint.indexOf("已上线 2 首") >= 0, r.navHint);
  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
