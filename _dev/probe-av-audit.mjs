import fs from "node:fs";

const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT_DIR = "_dev/视听审计";
const SHOTS = OUT_DIR + "/shots";
fs.mkdirSync(SHOTS, { recursive: true });

export default async function (page) {
  const lines = [];
  const data = { screens: [], audioTests: {}, mediaLog: [], eventSamples: [], headChecks: {}, errors: [] };
  const ok = (n, c, x) => { lines.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : "")); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name, full = false) => {
    const params = { format: "png" };
    if (full) {
      const h = await page.eval("Math.min(6000, Math.ceil(Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)))");
      const w = await page.eval("window.innerWidth");
      params.clip = { x: 0, y: 0, width: w, height: h, scale: 1 };
      params.captureBeyondViewport = true;
    }
    const r = await page.send("Page.captureScreenshot", params);
    fs.writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(r.data, "base64"));
  };
  const setVp = async (w, h, mobile = false) => {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
  };
  await setVp(1600, 1000, false);

  // 1. Contact sheets screenshots (full page)
  const sheets = ["contact_c1", "contact_c2", "contact_c3", "contact_c4_1", "contact_c4_2", "contact_c4_3", "contact_c5"];
  for (const s of sheets) {
    await page.goto(`http://127.0.0.1:8780/_dev/${encodeURIComponent("视听审计")}/${s}.html`);
    await page.waitFor("Array.from(document.images).every(i => i.complete)", 12000);
    await sleep(300);
    await shot("phase1_" + s, true);
  }
  ok("联络表 7 张已截图", true);

  // 2. Start page & live game with Audio instrumentation
  await page.goto(BASE);
  await page.eval("(function(){localStorage.clear();sessionStorage.clear();return true;})()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    window.__audios = [];
    var Orig = window.Audio;
    function W(src){ var a = new Orig(src); window.__audios.push(a); return a; }
    W.prototype = Orig.prototype; window.Audio = W;
    window.__pauses = [];
    var op = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function(){ window.__pauses.push({src:(this.getAttribute('src')||this.src||'').slice(-40), vol:+this.volume.toFixed(3), t:+this.currentTime.toFixed(2), ts:Date.now()}); return op.apply(this, arguments); };
    return true;
  })()`);
  const metricsFn = `function(){
    var rootEl = document.querySelector('.screen') || document.getElementById('app') || document.body;
    var r = rootEl.getBoundingClientRect();
    var imgs = Array.from(rootEl.querySelectorAll('img')).filter(function(im){ var b=im.getBoundingClientRect(); var cs=getComputedStyle(im); return b.width>4 && b.height>4 && cs.display!=='none' && cs.visibility!=='hidden'; });
    var area = imgs.reduce(function(a,im){ var b=im.getBoundingClientRect(); return a+b.width*b.height; },0);
    var txt = (rootEl.innerText||'').replace(/\\s+/g,'');
    return {screen:(window.G&&G.screen)||'start', textLen:txt.length, imgs:imgs.length, imgAreaRatio:+Math.min(1,area/Math.max(1,r.width*r.height)).toFixed(3), svg: rootEl.querySelectorAll('svg').length, por: rootEl.querySelectorAll('.por,.net-face').length, tbl: rootEl.querySelectorAll('table,.rank-tbl').length, ovf: document.documentElement.scrollWidth > window.innerWidth+1, docW: document.documentElement.scrollWidth};
  }`;
  await shot("phase1_00_start_desktop");
  data.screens.push(await page.eval(`(${metricsFn})()`));

  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && window.HX && HX.musicdyn");
  // Clear initial modal queue safely
  await page.eval(`(function(){var n=0;while(G.queue&&G.queue.length&&n<80){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);}else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else G.queue.shift();}G.queue=[];render();return true;})()`);
  await page.eval("(function(){G.screen=null;render();return true;})()");
  // Real mouse click to unlock audio
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 780, y: 80, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 780, y: 80, button: "left", clickCount: 1 });
  await page.eval("HX.musicdyn._gap(0)");
  await sleep(1800);
  data.audioTests.initial = await page.eval(`({hash:location.hash, hxaEnabled:window.HX_AUDIO_ENABLED, ambEnabled:window.HX_AMBIENCE, dyn:HX.musicdyn.status(), MUSIC:{open:MUSIC.open,vol:MUSIC.volume,playing:MUSIC.playing,src:MUSIC.src}, playing:__audios.filter(a=>!a.paused).map(a=>({src:(a.getAttribute('src')||'').slice(-30),vol:+a.volume.toFixed(3),loop:a.loop}))})`);

  const tour = [["main", null], ["map", "map"], ["dossier", "dossier"], ["economy", "economy"], ["stock", "stock"], ["factions", "factions"], ["intl", "intl"], ["family", "family"], ["annals", "annals"], ["policy", "policy"], ["meeting", "meeting"], ["music", "music"]];
  for (const [name, sc] of tour) {
    await page.eval(`(function(){if(${JSON.stringify(sc)}) openScreen(${JSON.stringify(sc)}); else {G.screen=null;render();} return true;})()`);
    await sleep(1100);
    const m = await page.eval(`(${metricsFn})()`);
    m.musicId = await page.eval("HX.musicdyn.status().id");
    data.screens.push(m);
    await shot("phase1_desk_" + name);
  }

  // Map layers + facility panel
  await page.eval("(function(){openScreen('map');mpSetLayer('terrain');return true;})()");
  await sleep(700);
  await shot("phase1_desk_map_terrain");
  await page.eval("(function(){mpSetLayer('road');return true;})()");
  await sleep(600);
  await shot("phase1_desk_map_road");
  await page.eval("(function(){mpSetLayer('proj');return true;})()");
  await sleep(600);
  await shot("phase1_desk_map_proj");

  // Audio control bugs verification
  await page.eval("(function(){G.screen=null;render();return true;})()");
  await sleep(1200);
  // setVolume while musicdyn playing
  data.audioTests.beforeSetVol = await page.eval("__audios.filter(a=>!a.paused).map(a=>({src:(a.getAttribute('src')||'').slice(-28),vol:+a.volume.toFixed(3)}))");
  await page.eval("setVolume(0.1)");
  await sleep(300);
  data.audioTests.afterSetVol = await page.eval("__audios.filter(a=>!a.paused).map(a=>({src:(a.getAttribute('src')||'').slice(-28),vol:+a.volume.toFixed(3)}))");
  await page.eval("setVolume(0.6)");

  // toggleMusic off while musicdyn playing
  await page.eval("(function(){if(!MUSIC.open)MUSIC.open=true; toggleMusic(); return true;})()");
  await sleep(600);
  data.audioTests.afterToggleMusicOff = await page.eval("({open:MUSIC.open, playing:__audios.filter(a=>!a.paused).map(a=>({src:(a.getAttribute('src')||'').slice(-28),vol:+a.volume.toFixed(3)})), dyn:HX.musicdyn.status()})");
  await page.eval("(function(){MUSIC.open=true; return true;})()");

  // Music room preview overlap check
  await page.eval("HX.music.play('npc-family')");
  await sleep(80);
  data.audioTests.previewAt80ms = await page.eval("__audios.filter(a=>!a.paused).map(a=>({src:(a.getAttribute('src')||'').slice(-28),vol:+a.volume.toFixed(3)}))");
  await sleep(400);
  data.audioTests.previewAt480ms = await page.eval("__audios.filter(a=>!a.paused).map(a=>({src:(a.getAttribute('src')||'').slice(-28),vol:+a.volume.toFixed(3)}))");
  await page.eval("(function(){stopMusic();HX.musicdyn._stop();return true;})()");

  // SFX file existence (sample HEAD checks on HX_AUDIO registered wavs and env mp3s)
  data.headChecks.hxaSamples = await page.eval(`(async function(){
    var urls = ['audio/sfx/ui_click_01.wav','audio/sfx/ui_click_02.wav','audio/sfx/stamp_01.wav','audio/sfx/paper_turn_01.wav','audio/sfx/meet_murmur_01.wav','audio/sfx/phone_ring_01.wav','audio/sfx/vote_confirm_01.wav','audio/env/env_office_day_01.mp3','audio/env/env_meeting_room_01.mp3'];
    var out = [];
    for (var u of urls){ try{ var r = await fetch(u,{method:'HEAD'}); out.push({u,status:r.status}); }catch(e){ out.push({u,status:'ERR'}); } }
    var mp = ['music/shanhe.mp3','music/luomu.mp3','music/npc-family.mp3','music/c-donglan.mp3'];
    for (var u of mp){ var r = await fetch(u,{method:'HEAD'}); out.push({u,status:r.status}); }
    return out;
  })()`);

  // SFX click test after re-enabling? First test current default
  await page.eval("(function(){openScreen('dossier');return true;})()");
  await sleep(300);
  await page.eval("HX_AUDIO.play('ui_click')");
  await sleep(200);
  data.audioTests.hxaPlayDefaultState = await page.eval("HX_AUDIO.state()");

  // Advance months to sample real event cards + banners + music
  await page.eval("(function(){G.screen=null;render();return true;})()");
  for (let k = 0; k < 5; k++) {
    await page.eval(`(function(){
      if(G.queue.length){ var h=G.queue[0]; if(h.event){ window.__lastEvTitle=h.event.title; window.__lastEvBanner=(document.querySelector('.overlay .hxa-event img, .overlay figure img, .overlay img')||{}).src||''; choose(0); } else if(h.tip) closeTip(); else if(h.yearReport) confirmYear(); else G.queue.shift(); }
      else { try{advanceMonth();}catch(e){} }
      return true;
    })()`);
    await sleep(700);
    const evInfo = await page.eval(`(function(){
      var h=G.queue&&G.queue[0];
      if(h&&h.event){
        var ov=document.querySelector('.overlay');
        var im=ov&&ov.querySelector('img');
        return {title:h.event.title, cat:h.event.cat||'', tier:h.event.tier||'', crisis:!!h.event.crisis, hasImg:!!im, img:im?im.getAttribute('src'):'', ovTextLen:ov?(ov.innerText||'').replace(/\\s+/g,'').length:0};
      }
      return null;
    })()`);
    if (evInfo) {
      data.eventSamples.push(evInfo);
      if (k < 3) await shot("phase1_event_" + k);
      await page.eval("(function(){if(G.queue.length){var h=G.queue[0];if(h.event)choose(0);else if(h.tip)closeTip();else G.queue.shift();}return true;})()");
      await sleep(400);
    }
  }

  // Mobile 390x844 checks + screenshots
  await setVp(390, 844, true);
  const mScreens = [["main", null], ["map", "map"], ["dossier", "dossier"], ["intl", "intl"], ["music", "music"], ["family", "family"]];
  data.mobile = [];
  for (const [name, sc] of mScreens) {
    await page.eval(`(function(){G.queue=[];if(${JSON.stringify(sc)}) openScreen(${JSON.stringify(sc)}); else {G.screen=null;render();} return true;})()`);
    await sleep(500);
    const m = await page.eval(`(${metricsFn})()`);
    m.vw = 390;
    data.mobile.push(m);
    await shot("phase1_mob_" + name);
  }

  const mobOvf = data.mobile.filter((x) => x.ovf).map((x) => x.screen);
  ok("移动端 390 无横向溢出（6 主屏）", mobOvf.length === 0, mobOvf);
  ok("HX_AUDIO_ENABLED 当前默认关闭（音效主链路停用）", data.audioTests.initial.hxaEnabled === false, data.audioTests.initial.hxaEnabled);
  ok("HX_AMBIENCE 当前默认关闭（环境音关闭）", data.audioTests.initial.ambEnabled === false, data.audioTests.initial.ambEnabled);
  fs.writeFileSync(`${OUT_DIR}/phase1_probe.json`, JSON.stringify(data, null, 2), "utf8");
  console.log(lines.filter((l) => l.startsWith("FAIL")).join("\n"));
  console.log("SUMMARY probe-av-audit " + lines.filter((l) => l.startsWith("OK")).length + "/" + lines.length);
}
