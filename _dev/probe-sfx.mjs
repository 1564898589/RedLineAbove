// 骰子/扑克音效真实采样化：资源可解码、触发指向真实 mp3、无合成器残留
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ASSETS = [
  "die-roll-1.mp3", "die-roll-2.mp3", "die-roll-3.mp3", "die-roll-short-1.mp3", "die-roll-short-2.mp3",
  "die-land-1.mp3", "die-land-2.mp3", "dice-win-1.mp3", "dice-win-big-1.mp3", "dice-fail-1.mp3",
  "dice-fail-big-1.mp3", "poker-shuffle-1.mp3", "poker-deal-1.mp3", "poker-flip-1.mp3", "poker-chip-1.mp3",
  "poker-fold-1.mp3", "poker-allin-1.mp3", "poker-win-1.mp3", "poker-lose-1.mp3", "poker-show-1.mp3"
];

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 800));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* A. 资源全部 200 且可被音频元素解码出真实时长 */
  const A = await page.eval(`(async function(){
    var out=[];
    for (var i=0;i<${JSON.stringify(ASSETS)}.length;i++){
      var f=${JSON.stringify(ASSETS)}[i];
      var r=await fetch('assets/sfx/'+f);
      var buf=r.ok?await r.arrayBuffer():null;
      var dur=await new Promise(function(res){
        var a=new Audio('assets/sfx/'+f);
        a.preload='metadata';
        a.onloadedmetadata=function(){res(a.duration);};
        a.onerror=function(){res(-1);};
        setTimeout(function(){res(-2);},2500);
        a.load();
      });
      out.push({f:f, ok:r.ok, bytes:buf?buf.byteLength:0, dur:dur});
    }
    return out;
  })()`);
  const badA = A.filter(x => !x.ok || x.bytes < 2500 || !(x.dur > 0.15 && x.dur < 3));
  chk(badA.length === 0, "20 个真实音效文件可加载并解码出时长", badA.slice(0, 4));
  const total = A.reduce((s, x) => s + (x.bytes || 0), 0);
  chk(total < 300000, "音效总体积 < 300KB", { total });

  /* B. 骰子 sfx 七个入口各指向真实 mp3 */
  const B = await page.eval(`(function(){try{
    window.__played=[];
    var orig=window.HTMLMediaElement.prototype.play;
    if(!window.__playPatched){window.__playPatched=1;window.HTMLMediaElement.prototype.play=function(){
      window.__played.push({src:(this.src||'').split('/assets/sfx/')[1]||this.src, vol:this.volume});
      try{var p=orig.apply(this,arguments); if(p&&p.catch)p.catch(function(){}); return p;}catch(e){return null;}
    };}
    var p={sound:true, vol:1};
    HX.dice.sfx.roll(1500,p); HX.dice.sfx.roll(820,p); HX.dice.sfx.land(p);
    HX.dice.sfx.win(p,false); HX.dice.sfx.win(p,true);
    HX.dice.sfx.fail(p,false); HX.dice.sfx.fail(p,true);
    var names=window.__played.map(function(x){return x.src;});
    var vols=window.__played.map(function(x){return x.vol;});
    window.__played=[];
    HX.dice.sfx.roll(1500,{sound:false}); HX.dice.sfx.land({sound:false});
    var silent=window.__played.length;
    return {names:names, vols:vols, silent:silent};
  }catch(e){return {err:String(e)};}})()`);
  chk(!B.err && B.names.length === 7 && B.names.every(n => /^die-(roll|land)|^dice-/.test(n || ''))
    && /^die-roll-[123]\.mp3$/.test(B.names[0]) && /^die-roll-short-/.test(B.names[1])
    && /^die-land-/.test(B.names[2]) && B.names[3] === "dice-win-1.mp3" && B.names[4] === "dice-win-big-1.mp3"
    && B.names[5] === "dice-fail-1.mp3" && B.names[6] === "dice-fail-big-1.mp3" && B.silent === 0,
    "骰子 roll/land/win/fail 采样播放且关闭偏好时静音", B);

  /* C. 扑克牌桌开桌触发 shuffle/deal 采样 */
  await page.eval("(function(){try{window.__played=[];HX.poker.open(4,1000,{});}catch(e){}return true;})()");
  await sleep(120);
  const C1 = await page.eval("(function(){return {played:(window.__played||[]).map(function(x){return x.src;}), on:!!(G&&G.poker&&G.poker.on), err:(G&&G.poker&&G.poker.err)||''};})()");
  let pokerPlays = C1.played;
  for (const a of ["next", "check", "call", "fold", "min", "half", "pot"]) {
    if (pokerPlays.some(n => /poker-/.test(n || ""))) break;
    await page.eval("(function(){try{HX.poker.quick('" + a + "');}catch(e){}try{HX.poker.act('" + a + "');}catch(e){}return true;})()");
    await sleep(120);
    const C2 = await page.eval("(function(){return (window.__played||[]).map(function(x){return x.src;});})()");
    pokerPlays = pokerPlays.concat(C2);
  }
  chk(pokerPlays.some(n => /^poker-shuffle-1\.mp3$/.test(n || "")) || pokerPlays.some(n => /^poker-(deal|flip|chip)-/.test(n || "")),
    "扑克开桌/发牌触发真实采样音效", { played: pokerPlays, on: C1.on, err: C1.err });

  /* D. 无合成器残留：index 内不再出现 createOscillator / AudioContext */
  const D = await page.eval(`(async function(){try{
    var html=await (await fetch(location.href.split('#')[0])).text();
    return {osc:(html.match(/createOscillator/g)||[]).length, ac:(html.match(/AudioContext/g)||[]).length,
      sfxRefs:(html.match(/assets\\/sfx\\//g)||[]).length};
  }catch(e){return {err:String(e)};}})()`);
  chk(!D.err && D.osc === 0 && D.ac === 0 && D.sfxRefs >= 20, "index 内无振荡器/合成音频残留", D);

  await page.send("Emulation.clearDeviceMetricsOverride");
  const errors = page.errors.filter(e => !/favicon|Failed to load resource|play\(\) failed|NotAllowedError/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-sfx " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
