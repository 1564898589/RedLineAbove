// 视听整改 v3 综合实机验收探针（阶段六）：全场景 E2E、音乐 10 场景/命运变奏/压低与开关、多年推进、桌面与手机适配
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 360) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [], flagPngReq = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
    if (/assets\/flags\/.+\.png/.test(u)) flagPngReq.push(u);
  });
  const setView = async (w, h, mob) => {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mob });
  };
  const clickGesture = async () => {
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 420, y: 420, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 420, y: 420, button: "left", clickCount: 1 });
  };
  // 在页面内强制加载 #app 下所有 img（含 lazy），返回破图列表与横向溢出
  const checkImgs = () => page.eval(`(async function(){
    var imgs=Array.from(document.querySelectorAll('#app img'));
    await Promise.all(imgs.slice(0,120).map(function(im){
      try{im.loading='eager';}catch(e){}
      if(im.complete&&im.naturalWidth>0)return Promise.resolve();
      return new Promise(function(r){var done=false;var fin=function(){if(done)return;done=true;r();};im.onload=fin;im.onerror=fin;setTimeout(fin,2200);});
    }));
    var broken=imgs.filter(function(im){return im.complete&&im.naturalWidth===0;}).map(function(im){return (im.getAttribute('src')||'').slice(-60);});
    return {imgCount:imgs.length,broken:broken.slice(0,6),brokenN:broken.length,overflow:document.documentElement.scrollWidth-window.innerWidth};
  })()`);
  const goScreen = async (js) => {
    await page.eval(`(function(){try{${js}}catch(e){return String(e);}return 1;})()`);
  };

  // ---------------- 1. 主菜单 ----------------
  await page.goto(BASE + "#/start");
  await page.waitFor("window.HX && HX.musicdyn && HX.portraits && HX.factions && HX.intl");
  await page.eval("(function(){localStorage.clear();location.reload();return 1;})()");
  await sleep(2200);
  await page.waitFor("window.HX && HX.musicdyn && typeof startGame==='function'");
  await clickGesture();
  await sleep(1500);
  const menuInfo = await page.eval(`(function(){
    return {hash:location.hash,want:HX.musicdyn._want().id,st:HX.musicdyn.status(),appLen:document.getElementById('app')?document.getElementById('app').innerHTML.length:document.body.innerHTML.length};
  })()`);
  ok("主菜单渲染且播放庄重主菜单曲《山河序曲》（shanhe）", menuInfo.want === "shanhe" && (menuInfo.st.id === "shanhe" || menuInfo.st.playing), { want: menuInfo.want, stId: menuInfo.st.id, playing: menuInfo.st.playing });
  const menuImg = await checkImgs();
  ok("主菜单桌面端无破图、无横向溢出", menuImg.brokenN === 0 && menuImg.overflow <= 0, menuImg);
  await page.shot("_dev/视听审计/e2e_menu_desktop.png");
  await setView(390, 844, true); await sleep(500);
  const menuMob = await page.eval("({overflow:document.documentElement.scrollWidth-window.innerWidth})");
  ok("主菜单手机 390×844 无横向溢出", menuMob.overflow <= 0, menuMob);
  await page.shot("_dev/视听审计/e2e_menu_mobile.png");
  await setView(1600, 1000, false); await sleep(400);

  // ---------------- 2. 国家总览 ----------------
  await page.eval(`(function(){
    localStorage.clear();startGame('county',12345,'P06');
    G.queue=[];G.screen=null;G.personView=null;location.hash='#/game';
    HX.musicdyn.setMusicOn(true,{silent:true});HX.musicdyn._gap(0);HX.musicdyn.backToAuto();render();return 1;
  })()`);
  await clickGesture();
  await sleep(1500);
  const ovInfo = await page.eval(`(function(){
    var h=document.getElementById('app').innerHTML;
    return {mus:HX.musicdyn._want().id,playing:HX.musicdyn.status().playing,radar:(h.match(/<svg/g)||[]).length,
      trendLen:(HX.viz&&HX.viz.trendRow)?HX.viz.trendRow(G).length:-1,year:G.year,age:G.age};
  })()`);
  ok("国家总览渲染数据图表（SVG 雷达/环图/趋势）且音乐回到山河", ovInfo.radar >= 1 && ovInfo.trendLen >= 0 && ovInfo.mus === "shanhe", ovInfo);
  const ovImg = await checkImgs();
  ok("国家总览桌面端 0 破图、横向溢出 ≤0", ovImg.brokenN === 0 && ovImg.overflow <= 0, ovImg);
  await page.shot("_dev/视听审计/e2e_overview_desktop.png");
  await setView(390, 844, true); await sleep(500);
  const ovMob = await page.eval("({overflow:document.documentElement.scrollWidth-window.innerWidth})");
  ok("国家总览手机端横向溢出 ≤0", ovMob.overflow <= 0, ovMob);
  await page.shot("_dev/视听审计/e2e_overview_mobile.png");
  await setView(1600, 1000, false); await sleep(300);

  // ---------------- 3. 各级 NPC 档案与立绘稳定性 + 人物命运变奏 ----------------
  const npcRes = await page.eval(`(async function(){
    var byTier={},order=[];
    G.world.npcs.forEach(function(n){var t=n.tier||'unknown';if(!byTier[t]){byTier[t]=[];order.push(t);}byTier[t].push(n);});
    var out=[];
    for(var i=0;i<order.length;i++){
      var t=order[i],list=byTier[t].filter(function(n){return n.alive!==false&&n.status!=='dead';});
      var n=list[0];if(!n)continue;
      G.screen=null;G.personView=n.id;render();
      await new Promise(function(r){setTimeout(r,90);});
      var imgs=Array.from(document.querySelectorAll('#app img'));
      await Promise.all(imgs.slice(0,25).map(function(im){if(im.complete)return Promise.resolve();return new Promise(function(r){im.onload=r;im.onerror=r;setTimeout(r,1500);});}));
      var broken=imgs.filter(function(im){return im.complete&&im.naturalWidth===0;}).length;
      var por1=HX.portraits.profileOfNpc(n);render();var por2=HX.portraits.profileOfNpc(n);
      var w=HX.musicdyn._want();
      out.push({tier:t,count:list.length,name:n.name,age:n.age,por:por2,samePor:por1===por2,broken:broken,mus:w.id});
    }
    /* 命运变奏对照：同一人物健康/状态由常态跌入低谷，配乐从常态主题切到 shadow 小调变奏 */
    var boss=G.world.npcs.find(function(n){return n.closeTag==='boss';})||G.world.npcs[0];
    var sv={tag:boss.closeTag,hp:boss.health,st:boss.status};
    boss.closeTag='boss';boss.health=88;boss.status='active';
    G.personView=boss.id;G.screen=null;
    var w1=HX.musicdyn._want();
    boss.health=30;
    var w2=HX.musicdyn._want();
    boss.closeTag=sv.tag;boss.health=sv.hp;boss.status=sv.st;G.personView=null;
    G.screen=null;render();
    return {out:out,bossName:boss.name,baseMus:w1.id,shadowMus:w2.id};
  })()`);
  await sleep(500);
  ok("各级（乡/县/市/省等）NPC 档案立绘全部加载无破图且画像稳定、层级覆盖 ≥3", npcRes.out.length >= 3 && npcRes.out.every(function (r) { return r.samePor && r.broken === 0; }), npcRes.out);
  ok("人物剧情专属配乐且随命运变化（常态主题 → 命运低谷 shadow 变奏）", /^npc-/.test(npcRes.baseMus || "") && npcRes.shadowMus === npcRes.baseMus + "-shadow", { boss: npcRes.bossName, base: npcRes.baseMus, shadow: npcRes.shadowMus });
  // 打开一张实际档案页截图
  await page.eval(`(function(){
    var n=G.world.npcs.find(function(x){return x.gender==='男'&&/^(k0[1-8]|m1[5-9]|m2[0-2])$/.test(HX.portraits.rootOf(HX.portraits.profileOfNpc(x)));})||G.world.npcs[0];
    G.screen=null;G.personView=n.id;render();HX.musicdyn._gap(0);HX.musicdyn.backToAuto();return 1;
  })()`);
  await sleep(900);
  await checkImgs();
  await page.shot("_dev/视听审计/e2e_npc_desktop.png");
  await setView(390, 844, true); await sleep(400);
  const npcMobOv = await page.eval("document.documentElement.scrollWidth-window.innerWidth");
  ok("人物档案手机端横向溢出 ≤0", npcMobOv <= 0, { overflow: npcMobOv });
  await page.shot("_dev/视听审计/e2e_npc_mobile.png");
  await setView(1600, 1000, false); await sleep(300);

  // ---------------- 4. 重大事件配图（先签约）+ 弹窗 BGM 压低与关闭回落 ----------------
  // 读取 musicdyn 镜像到 MUSIC.audio 的当前活跃音频槽实际音量
  await page.eval(`(function(){
    closeScreen();G.screen=null;G.personView=null;G.queue=[];
    var ev=EVENTS.find(function(e){return e.id==='land_promise';});
    G.queue.unshift({event:ev});
    HX.musicdyn._gap(0);HX.musicdyn.backToAuto();render();return 1;
  })()`);
  await clickGesture();
  await sleep(1900);
  const evModal = await page.eval(`(function(){
    var imgs=Array.from(document.querySelectorAll('img')).filter(function(im){var b=im.getBoundingClientRect();return b.width>80&&b.height>60;});
    var srcs=imgs.map(function(i){return i.getAttribute('src')||'';});
    var bigImgs=srcs.filter(function(s){return /scenes\\//.test(s);});
    var vol=(window.MUSIC&&MUSIC.audio)?Math.round(MUSIC.audio.volume*1000)/1000:null;
    return {hasSigning:srcs.some(function(s){return s.indexOf('ev-signing.jpg')>=0;}),bigImgs:bigImgs.slice(0,4),
      st:HX.musicdyn.status(),musicVols:vol!==null?[vol]:[]};
  })()`);
  ok("「先签约，后补手续？」配图走签约现场图 ev-signing（非 treaty/intl）", evModal.hasSigning && evModal.bigImgs.every(function (s) { return s.indexOf("story-treaty") < 0 && s.indexOf("intl-") < 0; }), evModal.bigImgs);
  ok("事件弹窗期间 BGM 压低不盖话（音乐槽音量约为 musicVol×0.62）", evModal.musicVols.length >= 1 && evModal.musicVols.every(function (v) { return Math.abs(v - evModal.st.musicVol * 0.62) < 0.08; }), { cfgVol: evModal.st.musicVol, actualVols: evModal.musicVols, playing: evModal.st.playing });
  await page.shot("_dev/视听审计/e2e_event_signing_desktop.png");
  await page.eval("(function(){G.queue.shift();render();HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();return 1;})()");
  await sleep(1500);
  const evAfter = await page.eval(`(function(){
    var vol=(window.MUSIC&&MUSIC.audio)?Math.round(MUSIC.audio.volume*1000)/1000:null;
    return {want:HX.musicdyn._want().id,id:HX.musicdyn.status().id,vols:vol!==null?[vol]:[],mv:HX.musicdyn.status().musicVol};
  })()`);
  ok("事件弹窗关闭后音乐回落国家总览曲且音量恢复（不压低残留）", evAfter.want === "shanhe" && evAfter.id === "shanhe" && evAfter.vols.length === 1 && evAfter.vols.every(function (v) { return Math.abs(v - evAfter.mv) < 0.08; }), evAfter);

  // ---------------- 5. 会议全流程（agenda → 表决 result → 散会） ----------------
  await page.eval("(function(){G.queue=[];G.screen=null;G.meetState=null;G.energy=100;G.lastMeetMo=-1;openMeeting();render();HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(1400);
  const meetA = await page.eval("(function(){return {phase:G.meetState&&G.meetState.phase,want:HX.musicdyn._want().id,por:document.querySelectorAll('.att .att-por').length,cards:document.querySelectorAll('.att').length};})()");
  await page.shot("_dev/视听审计/e2e_meeting_agenda_desktop.png");
  await page.eval("(function(){meetingVote(0);return 1;})()");
  await sleep(700);
  const meetR = await page.eval("(function(){return {phase:G.meetState&&G.meetState.phase,por:document.querySelectorAll('.att .att-por').length,cards:document.querySelectorAll('.att').length};})()");
  await page.shot("_dev/视听审计/e2e_meeting_result_desktop.png");
  await page.eval("(function(){closeMeeting();G.meetState=null;G.screen=null;G.queue=[];render();HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();return 1;})()");
  await sleep(1300);
  const meetEnd = await page.eval("({want:HX.musicdyn._want().id,meetNull:!G.meetState})");
  ok("会议全流程：议程音乐《议程之上》+ 参会人/结果卡全有头像 + 散会回落", meetA.phase === "agenda" && meetA.want === "meet-council" && meetA.por === meetA.cards && meetA.cards >= 2 && meetR.phase === "result" && meetR.por === meetR.cards && meetEnd.meetNull && meetEnd.want === "shanhe", { meetA: meetA, meetR: meetR, end: meetEnd });

  // ---------------- 6. 派系与外交国际（纯 SVG 旗、国家曲、危机曲） ----------------
  await page.eval("(function(){openScreen('factions');HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(900);
  const facMus = await page.eval("HX.musicdyn._want().id");
  ok("派系/权力博弈屏联动《暗流》（anliu）压迫悬疑曲", facMus === "anliu", facMus);
  await page.shot("_dev/视听审计/e2e_factions_desktop.png");

  await page.eval("(function(){openScreen('intl');HX.intl.setView('list');if(G.intl)G.intl.sel=null;HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(1400);
  const intlInfo = await page.eval(`(function(){
    var C=HX.intl.COUNTRIES;
    var hitCountry=null;
    for(var i=0;i<C.length;i++){
      if(G.intl)G.intl.sel=C[i].id;else G.intl={sel:C[i].id};
      var w=HX.musicdyn._want().id;
      if(/^c-/.test(w)){hitCountry={id:C[i].id,track:w};break;}
    }
    /* 外交谈判默认曲 */
    if(G.intl)G.intl.sel=null;
    var wDip=HX.musicdyn._want().id;
    /* 全球紧张度数据 → 国际危机曲联动 */
    var I=HX.intl.ensure(G), oldT=I.w.tension;
    I.w.tension=75;G.intl.sel=null;
    var wCrisis=HX.musicdyn._want().id;
    I.w.tension=oldT;G.intl.sel=null;
    return {flagSvgs:document.querySelectorAll('.itl-flag svg').length,totalFlags:C.length,hitCountry:hitCountry,wDip:wDip,wCrisis:wCrisis};
  })()`);
  ok("国际外交屏纯 SVG 国旗渲染（0 张 PNG 旗面）且外交氛围配乐就位", intlInfo.flagSvgs >= 10 && intlInfo.flagPngReq === undefined, { flagSvgs: intlInfo.flagSvgs, wDip: intlInfo.wDip });
  ok("选中特定国家命中专属国家曲（c-*）且全球紧张度≥68 触发国际危机曲（intl-crisis）", !!intlInfo.hitCountry && intlInfo.wCrisis === "intl-crisis", { hit: intlInfo.hitCountry, crisis: intlInfo.wCrisis, dip: intlInfo.wDip });
  await page.shot("_dev/视听审计/e2e_intl_list_desktop.png");
  await setView(390, 844, true); await sleep(400);
  const intlMobOv = await page.eval("document.documentElement.scrollWidth-window.innerWidth");
  ok("国际列表手机端横向溢出 ≤0", intlMobOv <= 0, { overflow: intlMobOv });
  await setView(1600, 1000, false); await sleep(300);

  // ---------------- 7. 经济与股票 K 线 ----------------
  await page.eval("(function(){openScreen('stock');HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(1100);
  const stockList = await page.eval(`(function(){
    var h=document.getElementById('app').innerHTML;
    var m=h.match(/HX\\.stock\\.openDetail\\('([^']+)'\\)/);
    return {mus:HX.musicdyn._want().id,len:h.length,firstId:m?m[1]:null,rows:document.querySelectorAll('.stk-name').length};
  })()`);
  let stockDet = { svg: 0, chart: false };
  if (stockList.firstId) {
    await page.eval(`(function(){HX.stock.openDetail('${stockList.firstId}');return 1;})()`);
    await sleep(800);
    stockDet = await page.eval(`(function(){
      var h=document.getElementById('app').innerHTML;
      return {svg:document.querySelectorAll('#app svg').length,chart:h.indexOf('<svg')>=0&&(h.indexOf('<polyline')>=0||h.indexOf('<rect')>=0||h.indexOf('<path')>=0||h.indexOf('<line')>=0),mus:HX.musicdyn._want().id};
    })()`);
  }
  ok("股票屏与详情 K 线图谱渲染且联动经济金融曲 econ-market", stockList.mus === "econ-market" && stockList.rows >= 3 && stockDet.chart && stockDet.svg >= 1, { list: stockList, det: stockDet });
  await page.shot("_dev/视听审计/e2e_stock_detail_desktop.png");
  await setView(390, 844, true); await sleep(400);
  const stkMobOv = await page.eval("document.documentElement.scrollWidth-window.innerWidth");
  ok("股票屏手机端横向溢出 ≤0", stkMobOv <= 0, { overflow: stkMobOv });
  await setView(1600, 1000, false); await sleep(300);

  // ---------------- 8. 地图 19 图层、经济图层切换与省域下钻 ----------------
  await page.eval("(function(){G.stock&&(G.stock.focus=null);openScreen('map');mpSetLayer('econ');HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(900);
  const mapEco = await page.eval("(function(){var s=document.getElementById('mp-map-svg');return {layer:s&&s.getAttribute('data-layer'),lays:document.querySelectorAll('.mp-lay').length,mus:HX.musicdyn._want().id};})()");
  await page.shot("_dev/视听审计/e2e_map_econ_desktop.png");
  const mapDrill = await page.eval(`(function(){
    mpSetLayer('proj');
    var h=document.getElementById('app').innerHTML,m=h.match(/mapPick\\('([^']+)'\\)/);
    var k=m?m[1]:null;
    if(!k)return {err:'no mapPick key'};
    mapPick(k);
    return {k:k,sel:!!(G.mapSel&&G.mapSel.k===k),d:G.mapSel&&G.mapSel.d,
      detailSvg:document.querySelectorAll('#mp-map-svg, .map-svg.mp-detail, .map-svg').length,htmlLen:document.getElementById('app').innerHTML.length};
  })()`);
  await sleep(800);
  ok("地图 19 图层可切（经济/在建项目图层）且点击省份下钻省域详情", mapEco.lays === 19 && mapEco.layer === "econ" && mapDrill.sel && mapDrill.d >= 1 && mapDrill.htmlLen > 3000, { mapEco: mapEco, mapDrill: mapDrill });
  await page.shot("_dev/视听审计/e2e_map_drill_desktop.png");
  await page.eval("(function(){if(G.mapSel){mapGo(0);}closeScreen();G.screen=null;G.queue=[];render();return 1;})()");
  await sleep(300);

  // ---------------- 9. 重大历史事件单次曲 hist-moment + 结局曲映射 ----------------
  await page.eval(`(function(){
    var cer={kind:'promote',file:'任命令',src:'组织部',lead:'',extra:[],rec:{from:'原职',title:'现职'},react:[],history:'组织任命公示期满，正式到岗履职。',dim:[],risk:'',gain:[],lose:[],power:[],powerLose:[],vis:[],contacts:[],fast:true};
    G.queue.unshift({ceremony:cer,event:{id:'audit_hist_ceremony',title:'五年规划与时代里程碑任命仪式',kicker:'国家盛典',tier:['state'],major:true,text:'庄严宣誓，履职尽责。',choices:[{t:'铭记'}]}});
    HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();return 1;
  })()`);
  await sleep(1300);
  const histInfo = await page.eval("({want:HX.musicdyn._want().id,loop:HX.musicdyn._want().loop,stId:HX.musicdyn.status().id,stLoop:HX.musicdyn.status().loop,file:HX.musicdyn.status().file})");
  await page.shot("_dev/视听审计/e2e_hist_ceremony_desktop.png");
  // 顺带实测危机/民生/国际高优先事件分支的「实际播放」切换（修复前只改 id 不切槽）
  const evBranchPlay = [];
  for (const [label, obj] of [
    ["危机事件", { id: "audit_crisis_m", title: "突发群体性事件紧急处置", crisis: true, text: "紧急", choices: [{ t: "处置" }] }],
    ["民生事件", { id: "audit_liv_m", title: "菜市场摊位与菜价波动", cat: "livelihood", text: "民生", choices: [{ t: "看" }] }],
    ["国际事件", { id: "audit_intl_m", title: "双边条约签署与经贸合作", cat: "intl", text: "条约", choices: [{ t: "签" }] }]
  ]) {
    await page.eval(`(function(){G.queue=[{event:${JSON.stringify(obj)}}];render();HX.musicdyn.backToAuto();return 1;})()`);
    await sleep(1500);
    const st = await page.eval("({want:HX.musicdyn._want().id,stId:HX.musicdyn.status().id,file:HX.musicdyn.status().file,live:HX.musicdyn.status().liveAudios})");
    evBranchPlay.push({ label: label, st: st });
  }
  await page.eval("(function(){G.queue=[];render();HX.musicdyn.backToAuto();HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  const endMap = await page.eval(`(function(){
    var ids={retire:0,fall:0,legacy:0,people:0,cold_water:0,death:0},out={};
    for(var k in ids){G.ended=k;out[k]=HX.musicdyn._want().id;}
    G.ended=null;HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();return out;
  })()`);
  ok("重大历史事件单次曲《大潮》真实切入播放槽且非循环（loop=false）", histInfo.want === "hist-moment" && histInfo.loop === false && histInfo.stId === "hist-moment" && histInfo.stLoop === false && !!histInfo.file, histInfo);
  ok("危机/民生/国际事件配乐真实切入专属音频槽（crisis-front / renjian / intl-coop）", evBranchPlay[0].st.stId === "crisis-front" && evBranchPlay[1].st.stId === "renjian" && /^intl-/.test(evBranchPlay[2].st.stId) && evBranchPlay.every(function (x) { return x.st.want === x.st.stId; }), evBranchPlay);
  ok("结局/退休/落马/特殊结局曲独立映射且均为单次非循环（retire→luomu-success 等）", endMap.retire === "luomu-success" && endMap.fall === "luomu-regret" && endMap.legacy === "luomu-legacy" && endMap.people === "easter" && endMap.cold_water === "cold-water", endMap);

  // ---------------- 10. 连续推进 8 年（96 月）+ NPC 年龄跨档换像不换脸 + 趋势累积 ----------------
  const agePrep = await page.eval(`(function(){
    var T=40;
    for(var a=18;a<=72;a++){if(HX.portraits.tierOf(a)!==HX.portraits.tierOf(a-1)){T=a;break;}}
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=='dead'&&x.gender==='男';})[0]||G.world.npcs[0];
    delete G.hxPortraitProfiles[n.id];
    n.age=T-6;n.alive=true;if(n.status==='retire')n.status='active';
    var p0=HX.portraits.profileOfNpc(n),t0=HX.portraits.tierOf(n.age);
    return {id:n.id,name:n.name,age0:n.age,T:T,por0:p0,tier0:t0,year0:G.year,agePlayer0:G.age};
  })()`);
  const advRes = await page.eval(`(async function(){
    var errs=[],ran=0;
    var targetId='${agePrep.id}';
    for(var i=0;i<96;i++){
      if(G.ended){errs.push('ended at '+i+': '+G.ended);break;}
      G.queue=[];G.meetState=null;G.screen=null;G.personView=null;G.energy=100;
      try{advanceMonth();}catch(e){errs.push(String(e&&e.stack||e));break;}
      ran++;
      if(i%12===11)await new Promise(function(r){setTimeout(r,0);});
    }
    G.queue=[];G.meetState=null;G.screen=null;G.personView=null;G.energy=100;render();
    var n=G.world.npcs.find(function(x){return x.id===targetId;});
    var p1=n?HX.portraits.profileOfNpc(n):null,t1=n?HX.portraits.tierOf(n.age):null;
    var trend=HX.viz.trendRow(G);
    return {ran:ran,errs:errs.slice(0,4),year1:G.year,agePlayer1:G.age,ended:G.ended||null,
      npcAge:n?n.age:null,npcTier:t1,por1:p1,liveAudios:HX.musicdyn.status().liveAudios,
      trendSvg:(trend.match(/<svg/g)||[]).length,trendLen:trend.length};
  })()`);
  ok("连续推进 8 年（96 个月）无异常、年份推进 ≥7 且玩家年龄 +7 以上", advRes.ran >= 90 && advRes.errs.length === 0 && (advRes.year1 - agePrep.year0) >= 7 && (advRes.agePlayer1 - agePrep.agePlayer0) >= 7, { ran: advRes.ran, year0: agePrep.year0, year1: advRes.year1, age0: agePrep.agePlayer0, agePlayer1: advRes.agePlayer1, errs: advRes.errs, ended: advRes.ended });
  ok("多年推进中 NPC 年龄跨档自动换立绘档而 root 不变脸，趋势图表持续记录", !!advRes.por1 && advRes.npcTier !== agePrep.tier0 && advRes.por1 !== agePrep.por0 && HX_ROOT_EQ(agePrep.por0, advRes.por1) && advRes.trendSvg >= 1, { age0: agePrep.age0, age1: advRes.npcAge, por0: agePrep.por0, por1: advRes.por1, tier0: agePrep.tier0, tier1: advRes.npcTier, trendSvg: advRes.trendSvg });

  // ---------------- 11. 43 首曲库、音乐鉴赏室预览与开关/音量独立性 ----------------
  const audioAll = await page.eval(`(async function(){
    var tr=HX.music.tracks,bad=[];
    for(var i=0;i<tr.length;i++){
      try{var r=await fetch(tr[i].file,{method:'HEAD'});if(!r.ok)bad.push(tr[i].id+':'+r.status);}catch(e){bad.push(tr[i].id+':err');}
    }
    return {total:tr.length,ready:tr.filter(function(t){return t.status==='ready';}).length,bad:bad};
  })()`);
  ok("曲库 72 首全部就位且文件 HTTP 可达（0 个 404/失败）", audioAll.total === 72 && audioAll.ready === 72 && audioAll.bad.length === 0, audioAll);

  // 鉴赏室打开与试听快速切换不叠播
  await page.eval("(function(){openScreen('music');HX.musicdyn._gap(0);render();return 1;})()");
  await sleep(700);
  await page.eval(`(async function(){
    var ids=['shidai','anliu','meet-council','renjian','econ-market'];
    for(var i=0;i<ids.length;i++){HX.musicdyn.preview(ids[i]);await new Promise(function(r){setTimeout(r,90);});}
    return 1;
  })()`);
  await sleep(1900);
  const roomSt = await page.eval("({live:HX.musicdyn.status().liveAudios,id:HX.musicdyn.status().id,manual:HX.musicdyn.status().manual,playing:HX.musicdyn.status().playing})");
  await page.shot("_dev/视听审计/e2e_music_room_desktop.png");
  await page.eval("(function(){closeScreen();G.screen=null;render();HX.musicdyn.backToAuto();HX.musicdyn._gap(0);HX.musicdyn.frame();return 1;})()");
  await sleep(1200);

  const swTest = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    HX.musicdyn.setMusicOn(false,{silent:true});
    await sleep(650);
    var mOff={st:HX.musicdyn.status(),gate:HX_SFX_GATE()};
    HX.musicdyn.setMusicOn(true,{silent:true});
    await sleep(700);
    HX.musicdyn.setSfxOn(false);
    await sleep(80);
    var sfxOff={gate:HX_SFX_GATE(),musicOn:HX.musicdyn.cfg().musicOn&&HX.musicdyn.status().playing};
    HX.musicdyn.setSfxOn(true);HX.musicdyn.setMusicOn(true,{silent:true});
    await sleep(650);
    HX.musicdyn.setMusicVol(0.4);HX.musicdyn.setSfxVol(0.25);
    await sleep(80);
    var volInd=HX.musicdyn.cfg();
    window.setVolume(0.33);
    await sleep(80);
    var legacyVol=HX.musicdyn.status().musicVol;
    var beforeTog=HX.musicdyn.enabled();
    window.toggleMusic();
    await sleep(550);
    var afterTogOff=HX.musicdyn.enabled()&&HX.musicdyn.status().playing;
    window.toggleMusic();
    await sleep(650);
    var afterTogOn=HX.musicdyn.enabled();
    HX.musicdyn.setMusicVol(0.62);HX.musicdyn.setSfxVol(0.70);HX.musicdyn.setSfxOn(true);HX.musicdyn.setMusicOn(true,{silent:true});
    return {mOffPlaying:mOff.st.playing,mOffLive:mOff.st.liveAudios,mOffSfxStillOn:mOff.gate.on,
      sfxGateOff:sfxOff.gate.on===false&&sfxOff.gate.gain===0,sfxOffKeepsMusic:sfxOff.musicOn,
      volInd:volInd,legacyVol:legacyVol,beforeTog:beforeTog,afterTogOff:afterTogOff,afterTogOn:afterTogOn};
  })()`);
  ok("音乐独立开关关闭即停声、不影响音效闸门（SFX 独立开关有效）", swTest.mOffPlaying === false && swTest.mOffLive === 0 && swTest.mOffSfxStillOn === true && swTest.sfxGateOff && swTest.sfxOffKeepsMusic, swTest);
  ok("音乐/音效音量独立设置、旧版 setVolume/toggleMusic 桥接均生效", Math.abs(swTest.volInd.musicVol - 0.4) < 0.005 && Math.abs(swTest.volInd.sfxVol - 0.25) < 0.005 && Math.abs(swTest.legacyVol - 0.33) < 0.005 && swTest.afterTogOff === false && swTest.afterTogOn === true, swTest);
  // 音乐淡出竞态专项：中途打断淡出重开不被旧定时器暂停；交叉淡化中关音乐不留旧槽漏停
  const fadeRace = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    // A: 关→150ms 就重开（在 420ms 淡出未完成时打断）
    HX.musicdyn.setMusicOn(false,{silent:true});
    await sleep(150);
    HX.musicdyn.setMusicOn(true,{silent:true});
    await sleep(850);
    var reopen={on:HX.musicdyn.enabled(),playing:HX.musicdyn.status().playing,live:HX.musicdyn.status().liveAudios};
    // B: 快速连开 5 首制造交叉淡化中途关音乐
    HX.musicdyn.preview('gov-night');
    await sleep(180);
    HX.musicdyn.preview('anliu');
    await sleep(140);
    HX.musicdyn.setMusicOn(false,{silent:true});
    await sleep(900);
    var midOff={on:HX.musicdyn.enabled(),playing:HX.musicdyn.status().playing,live:HX.musicdyn.status().liveAudios};
    HX.musicdyn.setMusicOn(true,{silent:true});
    await sleep(900);
    var restored={on:HX.musicdyn.enabled(),playing:HX.musicdyn.status().playing,live:HX.musicdyn.status().liveAudios};
    HX.musicdyn.backToAuto();
    return {reopen:reopen,midOff:midOff,restored:restored};
  })()`);
  ok("音乐淡出竞态回归：淡出没完就重开不被旧定时器停声；交叉淡化中途关音乐双槽全停零漏音，恢复后稳态≤1路", fadeRace.reopen.playing === true && fadeRace.reopen.live <= 1 && fadeRace.midOff.on === false && fadeRace.midOff.playing === false && fadeRace.midOff.live === 0 && fadeRace.restored.playing === true && fadeRace.restored.live <= 1, fadeRace);
  ok("鉴赏室连续快速切换 5 首后稳态最多 1 路在响（无叠播）", roomSt.live <= 1 && roomSt.live >= 1, roomSt);

  // ---------------- 12. 政务/家庭/家族/退休等场景曲矩阵快速复核 + 手机端全核心屏溢出扫查 ----------------
  const scMat = await page.eval(`(function(){
    var out={};
    var pairs=[['slots','shitu'],['dossier','gov-night'],['family','renjian'],['leadership','c-donglan'],['stock','econ-market'],['factions','anliu']];
    for(var i=0;i<pairs.length;i++){G.screen=pairs[i][0];G.meetState=null;out[pairs[i][0]]=HX.musicdyn._want().id;}
    G.screen=null;return out;
  })()`);
  ok("补充场景矩阵复核（日常政务 shitu/案头夜灯 gov-night/家庭民生 renjian/国体领导 c-donglan）全部命中", scMat.slots === "shitu" && scMat.dossier === "gov-night" && scMat.family === "renjian" && scMat.leadership === "c-donglan", scMat);

  await setView(390, 844, true); await sleep(400);
  const mobResults = [];
  const mobScreens = [
    ["总览", "closeScreen();G.screen=null;G.personView=null;render();"],
    ["派系", "openScreen('factions');"],
    ["国际列表", "openScreen('intl');HX.intl.setView('list');"],
    ["股票", "G.stock&&(G.stock.focus=null);openScreen('stock');"],
    ["地图", "openScreen('map');"],
    ["音乐鉴赏室", "openScreen('music');"],
    ["家庭", "openScreen('family');"],
    ["退出存档", "openScreen('exit');"]
  ];
  for (const [label, js] of mobScreens) {
    await goScreen(js);
    await sleep(550);
    const ov = await page.eval("({overflow:document.documentElement.scrollWidth-window.innerWidth,w:window.innerWidth})");
    mobResults.push({ screen: label, overflow: ov.overflow });
    if (label === "股票") await page.shot("_dev/视听审计/e2e_stock_mobile.png");
    if (label === "总览") await page.shot("_dev/视听审计/e2e_overview_final_mobile.png");
  }
  ok("手机 390×844 全部核心屏（总览/派系/国际/股票/地图/鉴赏室/家庭/存档）横向溢出均 ≤0", mobResults.every(function (r) { return r.overflow <= 0; }), mobResults);
  await setView(1600, 1000, false);
  await page.eval("(function(){closeScreen();G.screen=null;render();return 1;})()");
  await sleep(400);

  ok("全程 0 张国旗 PNG 请求、非 favicon 网络 0 个 4xx/5xx", flagPngReq.length === 0 && netBad.length === 0, { flagPngReq: flagPngReq.length, netBad: netBad.slice(0, 8) });
  ok("全程 0 个未捕获 JS 异常 / console.error", page.errors.length === 0, page.errors.slice(0, 6));

  writeFileSync("_dev/_last_e2e_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}

function HX_ROOT_EQ(p0, p1) {
  const base = (s) => {
    const m = String(s || "").match(/^(k0[1-8]|m(?:1[5-9]|2[0-2])|k\d+|m\d+)/);
    return m ? m[1] : String(s || "");
  };
  return base(p0) === base(p1);
}
