const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) { if (ok) { passed++; return; } failed++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 700)); }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.music && HX.music.tracks");
  const reg = await page.eval("(function(){try{return {n:HX.music.tracks.length, ready:HX.music.readyCount(), ids:HX.music.tracks.map(function(t){return t.id;})};}catch(e){return {err:String(e)};}})()");
  await page.eval("(function(){try{HX.music._resetProbe();openScreen('music');}catch(e){}return true;})()");
  let st = null;
  for (let i = 0; i < 30; i++) {
    await sleep(400);
    st = await page.eval("(function(){try{return {ready:HX.music.readyCount(), pending:HX.music.pendingCount(), n:HX.music.tracks.length, live:Object.keys(HX.music._live()||{}).length};}catch(e){return {err:String(e)};}})()");
    if (st && st.ready === st.n) break;
  }
  chk(!reg.err && st && !st.err && st.ready === st.n && st.pending === 0 && st.n >= 26, "打开音乐鉴赏室后全部曲目自动探测为已上线", { n: reg.n, st });
  const eff = await page.eval("(function(){try{var out=[];HX.music.tracks.forEach(function(t){var e=HX.music.eff(t);out.push({id:t.id, ok:!!(e.ready&&e.file&&e.dur>0), file:e.file, dur:Math.round(e.dur||0), loop:!!t.loop});});return out;}catch(e){return {err:String(e)};}})()");
  const bad = eff.filter(x => !x.ok || !(x.dur > 10));
  chk(bad.length === 0, "每首探测到真实文件且时长有效", bad.slice(0, 5));
  const main = eff.filter(x => x.id !== "cold-water" && x.id !== "easter");
  const durBad = main.filter(x => !(x.dur >= 60 && x.dur <= 150));
  chk(durBad.length === 0, "主曲目（26 首）时长全部在 60–150s", durBad.slice(0, 5));
  const play = await page.eval(`(async function(){try{
    window.__au=[]; var OA=window.Audio; window.Audio=function(s){var a=new OA(s); window.__au.push(a); return a;};
    var t=HX.music.tracks[0]; var r=HX.music.play(t.id);
    var started=false;
    for(var i=0;i<25;i++){ await new Promise(function(res){setTimeout(res,120);}); if(window.MUSIC&&window.MUSIC.playing){started=true;break;} }
    var a=window.__au[window.__au.length-1]||null;
    var res={r:r, started:started, isP:!!HX.music.isPlaying(t), src:a?(a.src||'').split('/music/')[1]||'': '', dur:a?Math.round(a.duration||0):0, err:a?a.error?String(a.error.code):'':''};
    HX.music.stop(); await new Promise(function(res){setTimeout(res,200);});
    res.stopped = !(window.MUSIC&&window.MUSIC.playing);
    window.Audio=OA;
    return res;
  }catch(e){return {err:String(e)};}})()`);
  chk(!play.err && play.r === true && play.started && play.isP && play.src === "shanhe.mp3" && play.dur === 80 && play.stopped, "点试听经全局音乐控制器真实播放并可停止", play);
  const cards = await page.eval(`(function(){try{
    var h=HX.music.screenHtml();
    var tmp=document.createElement('div'); tmp.innerHTML=h;
    var els=tmp.querySelectorAll('[class*="mus-"]');
    var all=tmp.textContent||'';
    return {cards:tmp.querySelectorAll('.mus-card').length, tracks:HX.music.tracks.length, playing:(all.match(/已上线/g)||[]).length, pendCard:tmp.querySelectorAll('.mus-pending').length, len:h.length};
  }catch(e){return {err:String(e)};}})()`);
  chk(!cards.err && cards.cards === cards.tracks && cards.cards >= 26 && cards.pendCard === 0 && cards.playing >= 26, "鉴赏室卡片均为已上线且无待制作卡", cards);
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY music-live " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
