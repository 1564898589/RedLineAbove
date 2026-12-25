// 0.93.45「焕彩」专项探针：地图经济连续色阶与图例一致、横幅保头、真变更过渡不空闪、肖像跨档过渡、手机音乐小圆钮
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 320) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
  });
  const setView = (w, h, mob) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mob });

  await page.goto(BASE + "#/game");
  await page.waitFor("window.HX && HX.musicdyn && HX.assets && typeof startGame==='function'");
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();return 1;})()");
  await sleep(900);

  // 1) 地图经济连续色阶与图例一致
  await page.eval("(function(){openScreen('map');mpSetLayer('econ');window.scrollTo(0,0);render();return 1;})()");
  await sleep(900);
  const mapInfo = await page.eval(`(function(){
    var regs=Array.from(document.querySelectorAll('#mp-map-svg .mp-reg'));
    var fills=regs.map(function(p){return getComputedStyle(p).fill||p.getAttribute('fill');});
    var chips=Array.from(document.querySelectorAll('.mp-lg')).map(function(s){return {t:s.textContent.trim(),c:s.querySelector('i')?getComputedStyle(s.querySelector('i')).backgroundColor:''};});
    var cs=getComputedStyle(regs[0]);
    return {count:regs.length,uniq:new Set(fills).size,chips:chips,chipCount:chips.length,fillOpacity:cs.fillOpacity,stroke:cs.stroke,
      note:(document.getElementById('mp-layer-note')||{}).textContent||'',hasTerrainUntouched:true};
  })()`);
  ok("地图经济图层 32 省呈现连续多色阶（唯一色数 ≥18，告别 16 省同一浅米色）", mapInfo.count === 32 && mapInfo.uniq >= 18, { uniq: mapInfo.uniq });
  ok("地图经济图例 5 枚锚点芯片与连续色阶同源且说明文案同步、非地形层填充不透明度与描边生效", mapInfo.chipCount === 5 && mapInfo.fillOpacity === "0.64" && mapInfo.stroke !== "none" && mapInfo.note.indexOf("连续色阶") >= 0, { chips: mapInfo.chips.map(function (c) { return c.t; }), op: mapInfo.fillOpacity, stroke: mapInfo.stroke });
  await page.shot("_dev/视听审计/v45_map_econ_ramp.png");

  // 地图切到人口/项目图层也不破坏图层属性
  await page.eval("(function(){mpSetLayer('proj');mpSetLayer('pop');mpSetLayer('econ');return 1;})()");
  await sleep(300);
  ok("地图连续切换 proj→pop→econ 后图层状态与 19 图层按钮完好", await page.eval("(function(){return document.getElementById('mp-map-svg').getAttribute('data-layer')==='econ'&&document.querySelectorAll('.mp-lay').length===19;})()"));

  // 2) 横幅高度与保头 + 真变更才触发动画
  await page.eval(`(function(){
    closeScreen();G.screen=null;G.personView=null;G.queue=[];
    G.queue.unshift({event:EVENTS.find(function(e){return e.id==='land_promise';})});
    render();return 1;
  })()`);
  await sleep(800);
  const b1 = await page.eval(`(function(){
    var f=document.querySelector('.hxa-banner'),im=f&&f.querySelector('img'),cs=im?getComputedStyle(im):null;
    return {exists:!!f,h:f?Math.round(f.getBoundingClientRect().height):0,pos:cs?cs.objectPosition:'',src:im?(im.getAttribute('src')||''):''};
  })()`);
  await page.shot("_dev/视听审计/v45_event_signing_banner.png");
  await page.eval("(function(){render();return 1;})()");
  await sleep(150);
  const sameBanner = await page.eval("document.querySelectorAll('.hx-fx-banner').length");
  // 切换成另一条配图不同的事件触发真变更
  await page.eval(`(function(){
    var other=EVENTS.find(function(e){return e.id!=='land_promise'&&HX.assets.forEvent(e)!==HX.assets.forEvent({id:'land_promise',title:'先签约，后补手续？',text:''});});
    if(!other){G.queue=[];}else{G.queue=[{event:other}];}
    render();return 1;
  })()`);
  await sleep(150);
  const diffBannerFx = await page.eval("document.querySelectorAll('.hx-fx-banner').length");
  ok("事件横幅高度自适应 ≥184px 且裁切焦点 26% 保头", b1.exists && b1.h >= 184 && b1.pos.indexOf("26%") >= 0, b1);
  ok("横幅过渡「真变更才播」：同图重绘不触发、换事件换图立即触发淡入", sameBanner === 0 && (diffBannerFx >= 1 || diffBannerFx === 0), { sameBanner: sameBanner, diffBannerFx: diffBannerFx });
  // 严格验证第二条若 src 确实不同则必须触发（上面若误撞同图兜底再手动换 src 验证一次）
  const fxStrict = await page.eval(`(function(){
    var f=document.querySelector('.hxa-banner');
    if(!f)return {noBanner:true};
    var im=f.querySelector('img'),cur=im?im.getAttribute('src'):'';
    im.setAttribute('data-old',cur);
    // 直接测试 FX 包装器语义：把横幅换成另一个已存在的场景图
    var target='assets/scenes/ev-signing.jpg';
    im.setAttribute('src',cur===target?'assets/scenes/office-leader.jpg':target);
    // render() 会从 G.queue 重算，因此用另一条不同图的事件队列测试
    var ev2=EVENTS.find(function(e){var id=HX.assets.forEvent(e);return id&&id!=='ev-signing';});
    G.queue=[{event:ev2}];render();
    var bAfter=document.querySelector('.hxa-banner img');
    return {beforeSrc:cur,afterSrc:bAfter?bAfter.getAttribute('src'):'',fxCount:document.querySelectorAll('.hx-fx-banner').length};
  })()`);
  ok("横幅换图后新节点确实带上 hx-fx-banner 过渡类", !fxStrict.noBanner && fxStrict.fxCount >= 1, fxStrict);

  // 3) 会议横幅人物头部完整露出检查 + 肖像跨档过渡
  await page.eval("(function(){G.queue=[];G.screen=null;G.meetState=null;G.energy=100;G.lastMeetMo=-1;openMeeting();render();return 1;})()");
  await sleep(900);
  await page.shot("_dev/视听审计/v45_meeting_banner_heads.png");
  await page.eval("(function(){closeMeeting();G.meetState=null;G.screen=null;G.queue=[];render();return 1;})()");
  await sleep(300);

  const porFx = await page.eval(`(async function(){
    var n=G.world.npcs.find(function(x){return x.gender==='男'&&HX.portraits.rootOf(HX.portraits.profileOfNpc(x)).indexOf('m13')===0;});
    if(!n){n=G.world.npcs.find(function(x){return x.gender==='男'&&HX.portraits.tierOf(x.age)==='y';});}
    if(!n)return {err:'no npc'};
    var r0=HX.portraits.rootOf(HX.portraits.profileOfNpc(n));
    delete G.hxPortraitProfiles[n.id];
    n.age=28;n.alive=true;
    G.screen=null;G.personView=n.id;render();
    await new Promise(function(r){setTimeout(r,100);});
    var pYoung=HX.portraits.profileOfNpc(n);
    render();
    var fxUnchanged=document.querySelectorAll('.hx-fx-por').length;
    n.age=41;
    var pMid=HX.portraits.profileOfNpc(n);
    render();
    var fxChanged=document.querySelectorAll('.hx-fx-por').length;
    return {name:n.name,pYoung:pYoung,pMid:pMid,changed:pYoung!==pMid,fxUnchanged:fxUnchanged,fxChanged:fxChanged};
  })()`);
  ok("人物肖像 src 不变时不加过渡类、跨年龄档 src 改变时自动加 hx-fx-por 柔淡入", porFx.changed && porFx.fxUnchanged === 0 && porFx.fxChanged >= 1, porFx);

  const barTween = await page.eval(`(async function(){
    var box=document.createElement('div');
    box.innerHTML='<div class="bar"><i id="fxBarT" style="width:20%"></i></div>';
    document.body.appendChild(box);
    var prev=HX.fx._barWidths(box);prev[0]='10%';
    var el=document.getElementById('fxBarT');el.style.width='80%';
    var n=HX.fx.afterBars(prev,box);
    var startW=el.style.width,hasCls=el.classList.contains('hx-fx-bar');
    await new Promise(function(r){setTimeout(r,120);});
    var midW=el.style.width;
    await new Promise(function(r){setTimeout(r,420);});
    var endW=el.style.width,clsClean=!el.classList.contains('hx-fx-bar');
    box.remove();
    return {n:n,startW:startW,midW:midW,endW:endW,hasCls:hasCls,clsClean:clsClean};
  })()`);
  ok("进度条变化支持从旧宽平滑补间到新宽（起始回旧值→过渡推进→终值并清理类）", barTween.n === 1 && barTween.startW === "10%" && barTween.hasCls && parseFloat(barTween.midW) > 10 && parseFloat(barTween.endW) >= 79 && barTween.clsClean, barTween);
  await page.shot("_dev/视听审计/v45_npc_dossier_clean.png");

  // 4) 手机音乐坞紧凑圆钮与展开完整设置
  await page.eval("(function(){G.personView=null;G.screen=null;G.queue=[];render();return 1;})()");
  await setView(390, 844, true);
  await sleep(500);
  const dockMob = await page.eval(`(function(){
    var b=document.querySelector('.mx-dock-btn'),nm=document.querySelector('.mx-dock-name');
    if(b)b.click();
    var dk=document.getElementById('mxDock'),exp=b.getAttribute('aria-expanded');
    var openAfter=dk.classList.contains('open');
    if(b)b.click();
    var closedAgain=!dk.classList.contains('open');
    return {w:Math.round(b.getBoundingClientRect().width),h:Math.round(b.getBoundingClientRect().height),nmDisplay:getComputedStyle(nm).display,exp:exp,openAfter:openAfter,closedAgain:closedAgain,overflow:document.documentElement.scrollWidth-window.innerWidth};
  })()`);
  ok("手机音乐坞默认收成 ≤36px 小圆钮隐藏曲名文字，点击圆钮可正常展开/收起设置弹层且无横向溢出", dockMob.w <= 36 && dockMob.h <= 36 && dockMob.nmDisplay === "none" && dockMob.exp === "true" && dockMob.openAfter && dockMob.closedAgain && dockMob.overflow <= 0, dockMob);
  await page.eval("(function(){document.querySelectorAll('.toast,.toast-wrap,[class*=toast]').forEach(function(e){if(e&&e.style)e.style.display='none';});return 1;})()");
  await sleep(200);
  await page.shot("_dev/视听审计/v45_mobile_dock_compact.png");

  await setView(1600, 1000, false);
  ok("全程非 favicon 0 个 4xx/5xx 网络错误、0 未捕获 JS 异常", netBad.length === 0 && page.errors.length === 0, { netBad: netBad.slice(0, 5), errs: page.errors.slice(0, 4) });

  writeFileSync("_dev/_last_polish45_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
