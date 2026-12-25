// 视听整改 v3 音频批探针：唯一 BGM 引擎、10 场景、人物命运变奏、7 结局、设置桥接、0 音频 404
// 独立 headless Chrome（cdp.mjs 每次新建临时 user-data-dir），不触碰任何并行会话。
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 240) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const audioNet = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (/\.(mp3|wav|ogg)(\?|$)/i.test(u)) audioNet.push({ u, status: p.response.status });
  });

  await page.goto(BASE);
  await page.eval("(function(){localStorage.clear();return 1;})()");
  await page.goto(BASE);
  await page.waitFor("window.HX && HX.musicdyn && HX.music");
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.eval("(function(){HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(1800);
  let st = await page.eval("HX.musicdyn.status()");
  ok("主菜单播放《山河序曲》且只一路发声", st.playing && st.id === "shanhe" && st.liveAudios === 1, st);

  await page.eval("(function(){startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();return 1;})()");
  await sleep(2200);
  st = await page.eval("HX.musicdyn.status()");
  ok("入局主界面配乐正常且不叠音", st.playing && st.liveAudios === 1 && st.file, st);

  const matrix = await page.eval(`(function(){
    var G=window.G, out={};
    var save={screen:G.screen,meet:G.meetState,pv:G.personView};
    var cases=[
      ['shanhe','',{screen:null}], ['shanhe','map',{screen:'map'}],
      ['meet-council','meeting',{screen:'meeting'}],
      ['econ-market','stock',{screen:'stock'}], ['econ-market','economy',{screen:'economy'}],
      ['anliu','factions',{screen:'factions'}], ['crisis-front','crisis',{screen:'crisis'}],
      ['renjian','family',{screen:'family'}], ['shidai','timeline',{screen:'timeline'}],
      ['gov-night','dossier',{screen:'dossier'}], ['shitu','policy',{screen:'policy'}]
    ];
    for(var i=0;i<cases.length;i++){
      G.screen=cases[i][2].screen; G.meetState=null;
      var w=HX.musicdyn._want();
      out[cases[i][1]||'overview']={want:w.id, ok:w.id===cases[i][0], reason:w.reason};
    }
    G.screen=save.screen;G.meetState=save.meet;G.personView=save.pv;
    return out;
  })()`);
  for (const k of Object.keys(matrix)) ok("场景选曲 " + k + " -> " + matrix[k].want, matrix[k].ok, matrix[k]);

  await page.eval("(function(){openScreen('stock');return 1;})()");
  await sleep(2300);
  st = await page.eval("HX.musicdyn.status()");
  ok("打开股票屏实际切到《脉动之城》且淡入后只剩 1 路在播", st.id === "econ-market" && st.playing && st.liveAudios === 1, st);

  await page.eval("(function(){closeScreen();G.screen=null;render();return 1;})()");
  await sleep(1600);
  const npcBase = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.gender==='男'&&x.alive!==false;})[0];
    window.__tn={n:n,closeTag:n.closeTag,status:n.status,health:n.health,risk:n.risk};
    n.closeTag='boss';n.status='active';n.health=85;n.risk=10;n.alive=true;
    G.personView=n.id;render();
    return {id:n.id,want:HX.musicdyn._want().id};
  })()`);
  await sleep(2200);
  st = await page.eval("HX.musicdyn.status()");
  ok("聚焦老领导播《引路人》常态曲", npcBase.want === "npc-boss" && st.id === "npc-boss" && st.playing, st);
  await page.eval("(function(){var n=window.__tn.n;n.status='investigate';render();return 1;})()");
  await sleep(2200);
  st = await page.eval("HX.musicdyn.status()");
  ok("老领导被立案自动切到《引路人·夜雨》变奏", st.id === "npc-boss-shadow" && st.playing, st);
  await page.eval(`(function(){
    var t=window.__tn;n=t.n;n.closeTag=t.closeTag;n.status=t.status;n.health=t.health;n.risk=t.risk;
    G.personView=null;G.screen='stock';render();return 1;
  })()`);
  await sleep(2200);
  st = await page.eval("HX.musicdyn.status()");
  ok("离开人物后自动回到股票屏场景曲", st.id === "econ-market" && st.liveAudios === 1, st);

  await page.eval("setVolume(0.33)");
  await sleep(150);
  const volCheck = await page.eval("({cfg:HX.musicdyn.cfg().musicVol, m:MUSIC.volume, el:(HX.musicdyn.status().playing?MUSIC.audio.volume:null)})");
  ok("setVolume(0.33) 同步 MUSIC.volume 与实际音频音量", volCheck.cfg === 0.33 && volCheck.m === 0.33 && volCheck.el !== null && Math.abs(volCheck.el - 0.33) < 0.02, volCheck);
  await page.eval("toggleMusic()");
  await sleep(700);
  const offCheck = await page.eval("({open:MUSIC.open,on:HX.musicdyn.enabled(),live:HX.musicdyn.status().liveAudios})");
  ok("toggleMusic() 关闭音乐并停声（音效独立）", offCheck.open === false && offCheck.on === false && offCheck.live === 0, offCheck);
  await page.eval("toggleMusic()");
  await sleep(1500);
  st = await page.eval("HX.musicdyn.status()");
  ok("再次 toggleMusic() 恢复配乐", st.enabled && st.playing && st.liveAudios === 1, st);

  const sfxTest = await page.eval(`(function(){
    HX.musicdyn.setSfxOn(false);
    var g1=window.HX_SFX_GATE(), before=JSON.stringify(HX_AUDIO.state().active);
    HX_AUDIO.play('stamp',{force:true});
    var after=JSON.stringify(HX_AUDIO.state().active);
    HX.musicdyn.setSfxOn(true);HX.musicdyn.setSfxVol(0.4);
    var g2=window.HX_SFX_GATE();
    return {offNoSfx:g1.on===false && before===after, gateBack:g2.on===true && Math.abs(g2.gain-0.4/0.7)<1e-6, musicStillOn:HX.musicdyn.enabled()};
  })()`);
  ok("音效独立关闭拦截 HX_AUDIO 播放且不关音乐，音效音量生效", sfxTest.offNoSfx && sfxTest.gateBack && sfxTest.musicStillOn, sfxTest);

  const roomInfo = await page.eval(`(function(){
    openScreen('music');
    HX.music.play('meet-council');
    var h=HX.music.screenHtml();
    return {total:HX.music.tracks.length, ready:HX.music.readyCount(), pending:HX.music.pendingCount(),
      hasPendingText:/待外部制作|待制作|外部制作流程/.test(h), hasCredits:/GeneralUser GS/.test(h) && /S\\. Christian Collins/.test(h),
      hasSliders:h.indexOf('data-mus-cfg="musicVol"')>=0 && h.indexOf('data-mus-cfg="sfxVol"')>=0 && h.indexOf('data-mus-act="musicOn"')>=0 && h.indexOf('data-mus-act="sfxOn"')>=0};
  })()`);
  await sleep(1600);
  st = await page.eval("HX.musicdyn.status()");
  ok("鉴赏室 72 首全 ready、无开发者缺口文案、有署名与四控件", roomInfo.total === 72 && roomInfo.ready === 72 && roomInfo.pending === 0 && !roomInfo.hasPendingText && roomInfo.hasCredits && roomInfo.hasSliders, roomInfo);
  ok("鉴赏室试听《议程之上》走统一引擎", st.playing && st.id === "meet-council" && st.manual, st);
  await page.eval("HX.music.play('econ-market')");
  await sleep(1600);
  st = await page.eval("HX.musicdyn.status()");
  ok("连续点两首试听后只留一首在播", st.id === "econ-market" && st.playing && st.liveAudios === 1, st);
  await page.eval("(function(){closeScreen();G.screen='stock';render();return 1;})()");
  await sleep(2000);
  st = await page.eval("HX.musicdyn.status()");
  ok("离开鉴赏室自动退出试听恢复场景曲", st.id === "econ-market" && !st.manual && st.liveAudios === 1, st);

  const endCheck = await page.eval(`(function(){
    G.ended='fall';G.endReason='审计测试';G.queue=[];G.screen=null;location.hash='#/ending';render();
    return {want:HX.musicdyn._want()};
  })()`);
  await sleep(2300);
  st = await page.eval("HX.musicdyn.status()");
  ok("落马结局播放独立《晚钟遗恨》且不循环", endCheck.want.id === "luomu-regret" && st.id === "luomu-regret" && st.playing && st.loop === false && st.liveAudios === 1, st);
  await sleep(2600);
  st = await page.eval("HX.musicdyn.status()");
  ok("结局曲播放 5 秒不被 hxAudioFrame 停掉或铺底噪", st.id === "luomu-regret" && st.playing, st);

  await page.eval("playEasterEgg()");
  await sleep(1500);
  st = await page.eval("HX.musicdyn.status()");
  ok("《画像之前》与《冷水》互斥：重听彩蛋后只剩 1 路且 src 为彩蛋", st.file === "music/easter-egg.mp3" && st.liveAudios === 1 && st.playing, st);

  await page.eval("(function(){G.ended='retire';render();return 1;})()");
  await sleep(2100);
  st = await page.eval("HX.musicdyn.status()");
  ok("退休结局切到《功成身退》", st.id === "luomu-success" && st.playing, st);

  await page.eval("(function(){location.hash='#/game';G.ended=null;G.screen='slots';render();return 1;})()");
  await sleep(600);
  const slotPanel = await page.eval("(function(){var b=document.getElementById('app');return b?b.innerHTML:'';})()");
  ok("存档设置屏渲染统一音乐/音效设置面板", slotPanel.indexOf('data-mus-cfg="musicVol"') >= 0 && slotPanel.indexOf('data-mus-cfg="sfxVol"') >= 0, { len: slotPanel.length });

  const a404 = audioNet.filter((x) => x.status >= 400);
  ok("全程音频网络请求 0 个 404/失败", a404.length === 0, { totalAudioReq: audioNet.length, bad: a404.slice(0, 10) });
  ok("页面无未捕获 JS 异常与 console.error", page.errors.length === 0, page.errors.slice(0, 5));

  writeFileSync("_dev/_last_audio_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
