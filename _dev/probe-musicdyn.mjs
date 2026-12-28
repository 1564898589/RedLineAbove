// 动态配乐调度（world/musicdyn.js）：场景换曲、人物主题、事件让路、开关与鉴赏室入口
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = async (x, y) => {
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await sleep(200);
  };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* 先用真鼠标点一下，浏览器才认这是有用户操作过的页面（自动播放要这一下） */
  const nx = await page.eval(`(function(){var b=document.querySelector('.wiz-nav .btn.seal');if(!b)return null;var r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
  if (nx) await click(nx.x, nx.y);

  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0 && window.HX && HX.musicdyn");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<80){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event)(function(){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);})();else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else G.queue.shift();}G.queue=[];return true;})()`);
  await page.eval("(function(){HX.musicdyn._gap(0);G.screen=null;render();return true;})()");
  await sleep(1600);

  /* A. 主界面：山河序曲在放 */
  const a = await page.eval("HX.musicdyn.status()");
  ok("入局回到主界面：《山河序曲》在放", a.enabled && a.id === "shanhe" && /music\/shanhe\.mp3$/.test(a.file || "") && a.playing, a);

  /* B. 派系格局 → 暗流 */
  await page.eval("(function(){openScreen('factions');return true;})()");
  await sleep(1200);
  const b = await page.eval("HX.musicdyn.status()");
  ok("派系格局屏换《暗流》", b.id === "anliu" && /music\/anliu\.mp3$/.test(b.file || "") && b.playing, b);
  await page.eval("(function(){closeScreen();return true;})()");

  /* C. 年表 → 时代回响 */
  await page.eval("(function(){openScreen('timeline');return true;})()");
  await sleep(1200);
  const c = await page.eval("HX.musicdyn.status()");
  ok("历史年表屏换《时代回响》", c.id === "shidai" && c.playing, c);
  await page.eval("(function(){closeScreen();return true;})()");

  /* D. 房产 → 人间烟火 */
  await page.eval("(function(){openScreen('estate');return true;})()");
  await sleep(1200);
  const d = await page.eval("HX.musicdyn.status()");
  ok("房产与住处屏换《人间烟火》", d.id === "renjian" && d.playing, d);
  await page.eval("(function(){closeScreen();G.screen=null;render();return true;})()");
  await sleep(1200);
  const d2 = await page.eval("HX.musicdyn.status()");
  ok("关屏回主界面又换回《山河序曲》", d2.id === "shanhe" && d2.playing, d2);

  /* E. 人物主题：老领导 / 对手 */
  const e = await page.eval(`(function(){
    var list=G.world.npcs||[];
    function clean(x){ return x && x.alive!==false && x.status!=="dead" && !/jail|convict|investig|suspend|remov|retire|fall|prison|arrest/i.test(String(x.status||"")) && !(x.health<45) && !(x.risk>=74); }
    var nf=list.filter(function(x){ return clean(x) && x.faction; })[0];
    if(!nf) return {no:1};
    var oldF=nf.closeTag, oldFac=nf.faction, oldRelF, hadRel=!!G.rel;
    if(!G.rel) G.rel={};
    oldRelF=G.rel[nf.id];
    G.rel[nf.id]={like:0,trust:50};
    nf.closeTag='boss';G.personView=nf.id;var w1=HX.musicdyn._want();
    nf.closeTag='rival';var w2=HX.musicdyn._want();
    nf.closeTag='peer';var w3=HX.musicdyn._want();
    nf.faction='';var w4=HX.musicdyn._want();
    nf.closeTag=oldF; nf.faction=oldFac;
    if(oldRelF===undefined) delete G.rel[nf.id]; else G.rel[nf.id]=oldRelF;
    if(!hadRel) G.rel=undefined;
    G.personView=null;
    return {w1:w1.id,w2:w2.id,w3:w3.id,w4:w4.id};
  })()`);
  ok("点开老领导 / 对手各放人物主题，有派系同僚放派系曲，无派系同僚不硬换曲（留主界面底曲）",
    e.w1 === "npc-boss" && e.w2 === "npc-rival" && e.w3 === "npc-faction" && e.w4 === "shanhe", e);

  /* F. 事件：自带曲子让路、危机、国际、民生 */
  const f = await page.eval(`(function(){
    function w(ev){G.queue=[{event:ev}];var r=HX.musicdyn._want();G.queue=[];return r.id;}
    return {
      bgm:w({id:'x',title:'冷水',bgm:'ending_cold'}),
      crisis:w({id:'y',title:'材料摆上桌',crisis:true}),
      war:w({id:'z',title:'边境交火升级',cat:'intl'}),
      treaty:w({id:'t',title:'通商协定签署',cat:'intl'}),
      folk:w({id:'f',title:'菜市场搬迁',cat:'livelihood'}),
      office:w({id:'o',title:'干部考核',cat:'office'})
    };
  })()`);
  ok("事件选曲：自带事件曲→冷水、危机→风暴前线、国际按事挑、民生→人间烟火、政务回落场景曲（主界面→山河）",
    f.bgm === "cold-water" && f.crisis === "crisis-front" && f.war === "intl-war" && f.treaty === "intl-coop" && f.folk === "renjian" && f.office === "shanhe", f);

  /* G. 关掉自动配乐：停、并且进别的屏也不启动 */
  await page.eval("(function(){HX.musicdyn.toggle();return true;})()");
  await sleep(700);
  const g0 = await page.eval("HX.musicdyn.status()");
  await page.eval("(function(){openScreen('factions');return true;})()");
  await sleep(900);
  const g1 = await page.eval("HX.musicdyn.status()");
  await page.eval("(function(){HX.musicdyn.toggle();return true;})()");
  await page.eval("(function(){closeScreen();G.screen=null;render();return true;})()");
  await sleep(1400);
  const g2 = await page.eval("HX.musicdyn.status()");
  ok("关掉配乐：停播且切屏不再起曲（状态 id 保留），再打开回主界面重新播放",
    g0.enabled === false && g0.playing === false && g1.enabled === false && g1.playing === false && g1.id === "shanhe" && g2.enabled === true && g2.id === "shanhe" && g2.playing, { g0, g1, g2 });

  /* H. 音乐鉴赏室：顶部有开关，进去不抢试听 */
  await page.eval("(function(){openScreen('music');return true;})()");
  await sleep(900);
  const h = await page.eval(`(function(){
    var box=document.querySelector('.mus-wrap .mx-set');
    var txt=box?box.textContent:'';
    var btn=box?box.querySelector('[data-mus-act="musicOn"]'):null;
    var sfx=box?box.querySelector('[data-mus-act="sfxOn"]'):null;
    var st=HX.musicdyn.status();
    return {hasBox:!!box,hasBtn:!!btn,hasSfx:!!sfx,txt:txt.slice(0,60),cards:document.querySelectorAll('.mus-card').length,
      id:st.id,playing:st.playing,manual:st.manual};
  })()`);
  ok("音乐鉴赏室顶部有音乐/音效设置区，开着鉴赏室不抢试听（自动配乐保留场景曲《漫漫仕途》）",
    h.hasBox && h.hasBtn && h.hasSfx && /音乐配乐/.test(h.txt) && h.cards === 72 && h.id === "shitu" && h.playing && h.manual === false, h);

  /* I. 390 窄屏：开关条不撑破 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const i9 = await page.eval(`(function(){
    var box=document.querySelector('.mus-wrap .mx-set');if(!box)return {no:1};
    var r=box.getBoundingClientRect();
    return {w:Math.round(r.width),vw:innerWidth,ovf:document.documentElement.scrollWidth>innerWidth+1};
  })()`);
  ok("390 窄屏：设置区收在屏内，页面不横向溢出", !i9.no && i9.w <= i9.vw && !i9.ovf, i9);
  await page.send("Emulation.clearDeviceMetricsOverride");
  await page.eval("(function(){closeScreen();G.screen=null;render();return true;})()");
  await sleep(600);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}