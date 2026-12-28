// probe-music-live.mjs —— 72 首曲库落盘与真实播放复核（v3 全曲库口径）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) { if (ok) { passed++; return; } failed++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 700)); }
  const click = async (x, y) => {
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await sleep(160);
  };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  const nx = await page.eval(`(function(){var b=document.querySelector('.wiz-nav .btn.seal');if(!b)return null;var r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
  if (nx) await click(nx.x, nx.y);
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.music && HX.music.tracks && HX.musicdyn");

  const reg = await page.eval(`(async function(){
    try{
      var files = await Promise.all(HX.music.tracks.map(function(t){
        return fetch(t.file, { method: "HEAD", cache: "no-store" }).then(function(r){ return { id: t.id, file: t.file, ok: r.ok, len: +(r.headers.get("content-length") || 0) }; }).catch(function(e){ return { id: t.id, file: t.file, ok: false, err: String(e) }; });
      }));
      return { n: HX.music.tracks.length, ready: HX.music.readyCount(), pending: HX.music.pendingCount(),
        loopN: HX.music.tracks.filter(function(t){ return t.loop; }).length,
        onceN: HX.music.tracks.filter(function(t){ return !t.loop; }).length,
        badFiles: files.filter(function(f){ return !f.ok || !(f.len > 10000); }) };
    }catch(e){ return { err: String(e) }; }
  })()`);
  chk(!reg.err && reg.n === 72 && reg.ready === 72 && reg.pending === 0 && reg.loopN === 60 && reg.onceN === 12 && reg.badFiles.length === 0, "72 首曲目登记为已上线，磁盘文件全部可访问", reg);

  const eff = await page.eval("(function(){try{var out=[];HX.music.tracks.forEach(function(t){var e=HX.music.eff(t);out.push({id:t.id, ok:!!(e.ready&&e.file&&e.dur>0), dur:Math.round((e.dur||0)*100)/100, loop:!!t.loop});});return out;}catch(e){return {err:String(e)};}})()");
  const bad = eff.filter(x => !x.ok || !(x.dur > 10));
  chk(bad.length === 0, "每首曲目时长有效", bad.slice(0, 5));
  const loopBad = eff.filter(x => x.loop && !(x.dur >= 55 && x.dur <= 150));
  const onceBad = eff.filter(x => !x.loop && !(x.dur >= 20 && x.dur <= 150));
  chk(loopBad.length === 0 && onceBad.length === 0, "循环曲 55–150s、单次曲 20–150s（危机曲 55.3s 为唯一样本例外）", { loopBad: loopBad.slice(0, 5), onceBad: onceBad.slice(0, 5) });

  await page.eval("(function(){try{HX.musicdyn.setMusicOn(true,{silent:true});HX.musicdyn._stop();openScreen('music');}catch(e){}return true;})()");
  await sleep(500);
  const play = await page.eval(`(async function(){try{
    var t = HX.music.byId("shanhe"); var r = HX.music.play(t.id);
    var started = false, st = null;
    for(var i=0;i<30;i++){ await new Promise(function(res){setTimeout(res,120);}); st=HX.musicdyn.status(); if(st.playing){started=true;break;} }
    var res = { r: r, started: started, isP: HX.music.isPlaying(t), id: st && st.id, file: st && st.file, manual: st && st.manual, dur: st ? Math.round(st.duration || 0) : 0, live: st ? st.liveAudios : 0 };
    HX.music.stop(); await new Promise(function(res){setTimeout(res,750);});
    var st2 = HX.musicdyn.status();
    res.stopped = !st2.playing && !HX.music.isPlaying(t);
    return res;
  }catch(e){return {err:String(e)};}})()`);
  chk(!play.err && play.r === true && play.started && play.isP && play.id === "shanhe" && /music\/shanhe\.mp3$/.test(play.file || "") && play.manual === true && play.dur > 0 && play.stopped, "点试听经全局配乐引擎真实播放并可停止", play);

  const cards = await page.eval(`(function(){try{
    var h = HX.music.screenHtml();
    var tmp = document.createElement('div'); tmp.innerHTML = h;
    var all = tmp.textContent || '';
    return { cards: tmp.querySelectorAll('.mus-card').length, tracks: HX.music.tracks.length, pendCard: tmp.querySelectorAll('.mus-pending').length,
      oldCopy: /43 首|41 首|待制作|外部制作流程/.test(all), has72: all.indexOf("原创配乐 72 首全上线") >= 0, has70: all.indexOf("70 首器乐") >= 0, hasTheme10: all.indexOf("场景主题 10 首") >= 0, len: h.length };
  }catch(e){return {err:String(e)};}})()`);
  chk(!cards.err && cards.cards === cards.tracks && cards.cards === 72 && cards.pendCard === 0 && cards.oldCopy === false && cards.has72 && cards.has70 && cards.hasTheme10, "鉴赏室 72 张卡片全部就绪且无旧文案", cards);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(String(e)));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY music-live " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
