// 0.93.43 UI 统一与数据联动探针：token、派系五色与徽记+领袖头像、会议头像立场环+音乐、地图图层与手机吸底
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 260) : "");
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
  const setView = async (w, h, mob) => {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mob });
  };

  await page.goto(BASE);
  await page.waitFor("window.HX && HX.factions && HX.musicdyn");
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();HX.musicdyn._gap(0);return 1;})()");
  await sleep(800);

  // 1) 权威 token 与五派系芯片 computed 颜色
  const tok = await page.eval(`(function(){
    var cs=getComputedStyle(document.documentElement);
    var b=document.createElement('div');b.style.cssText='position:absolute;visibility:hidden;';
    ['dev','stab','live','eco','prag'].forEach(function(k){var s=document.createElement('span');s.className='fac-chip fac-'+k;s.textContent=k;b.appendChild(s);});
    document.body.appendChild(b);
    var chips={};b.querySelectorAll('span').forEach(function(s){var c=getComputedStyle(s);chips[s.textContent]={bg:c.backgroundColor,fg:c.color};});
    b.remove();
    return {r:cs.getPropertyValue('--r').trim(),paper:cs.getPropertyValue('--paper').trim().toLowerCase(),ink3:cs.getPropertyValue('--ink-3').trim().toLowerCase(),chips:chips};
  })()`);
  const bgs = Object.values(tok.chips).map(function (x) { return x.bg; });
  ok("权威 token 生效（圆角 8px、纸色 #F3EFE5、三级墨 #5D646C）", tok.r === "8px" && tok.paper === "#f3efe5" && tok.ink3 === "#5d646c", tok);
  ok("派系芯片五色背景互不相同且不再是旧深蓝/金撞色", new Set(bgs).size === 5 && bgs.every(function (c) { return c.indexOf("rgb(") === 0; }), tok.chips);

  // 2) 派系屏徽记 + 领袖头像 + 五色实力条 + 音乐联动
  await page.eval("(function(){closeScreen();G.screen=null;openScreen('factions');return 1;})()");
  await sleep(1400);
  const facInfo = await page.eval(`(async function(){
    var cards=Array.from(document.querySelectorAll('.fac-card'));
    var embs=cards.map(function(c){var s=c.querySelector('.facx-emblem svg');return s?s.innerHTML:'';});
    var leaders=Array.from(document.querySelectorAll('.facx-leader'));
    // 强制加载头像（lazy 可能未立即 complete）
    var imgs=Array.from(document.querySelectorAll('.facx-leader-face img'));
    await Promise.all(imgs.map(function(im){return im.complete?Promise.resolve():new Promise(function(r){im.onload=r;im.onerror=r;setTimeout(r,1500);});}));
    var broken=imgs.filter(function(i){return i.naturalWidth===0;});
    var bars=Array.from(document.querySelectorAll('.fac-card > .fac-bar > i')).map(function(i){return getComputedStyle(i).backgroundColor;});
    return {cards:cards.length,embCount:embs.filter(Boolean).length,uniqEmbs:new Set(embs).size,leaders:leaders.length,leaderImgs:imgs.length,broken:broken.length,
      bars:bars,uniqBars:new Set(bars).size,mus:HX.musicdyn._want().id,overflow:document.documentElement.scrollWidth-window.innerWidth};
  })()`);
  ok("派系屏 5 张派系卡、5 枚互不相同的矢量徽记、5 条五色实力条", facInfo.cards === 5 && facInfo.embCount === 5 && facInfo.uniqEmbs === 5 && facInfo.uniqBars === 5, facInfo);
  ok("派系卡领袖/首席代表头像全部加载无破图", facInfo.leaders >= 1 && facInfo.broken === 0, facInfo);
  ok("派系屏音乐联动到政局暗流（anliu）", facInfo.mus === "anliu", facInfo.mus);
  await page.shot("_dev/视听审计/shot_factions_v3.png");

  await setView(390, 844, true);
  await sleep(500);
  const facMob = await page.eval("({overflow:document.documentElement.scrollWidth-window.innerWidth, facW:document.querySelector('.fac-card').getBoundingClientRect().width})");
  ok("手机 390 宽派系屏无横向溢出且卡片单列适配", facMob.overflow <= 0 && facMob.facW >= 300, facMob);
  await page.shot("_dev/视听审计/shot_factions_mobile_v3.png");
  await setView(1600, 1000, false);

  // 3) 会议全流程：agenda 参会人头像 + 表决后逐人表态头像
  await page.eval(`(function(){
    closeScreen();G.screen=null;G.meetState=null;G.queue=[];G.energy=100;G.lastMeetMo=-1;
    openMeeting();
    render();return 1;
  })()`);
  await sleep(1400);
  const meetInfo = await page.eval(`(async function(){
    var ms=G.meetState;
    if(!ms)return {started:false};
    var imgs=Array.from(document.querySelectorAll('.att .att-por img'));
    await Promise.all(imgs.map(function(im){return im.complete?Promise.resolve():new Promise(function(r){im.onload=r;im.onerror=r;setTimeout(r,1500);});}));
    var rings=Array.from(document.querySelectorAll('.att .att-por')).map(function(el){return getComputedStyle(el).borderColor;});
    return {started:true,phase:ms.phase,attCards:document.querySelectorAll('.att').length,porCount:document.querySelectorAll('.att .att-por').length,
      imgCount:imgs.length,broken:imgs.filter(function(i){return i.naturalWidth===0;}).length,
      uniqRings:new Set(rings).size,mus:HX.musicdyn._want().id,overflow:document.documentElement.scrollWidth-window.innerWidth};
  })()`);
  ok("会议 agenda 每张参会人卡片都带立场色环头像且无破图", meetInfo.started && meetInfo.phase === "agenda" && meetInfo.attCards >= 2 && meetInfo.porCount === meetInfo.attCards && meetInfo.broken === 0, meetInfo);
  ok("会议场景音乐联动到《议程之上》（meet-council）", meetInfo.mus === "meet-council", meetInfo.mus);
  await page.shot("_dev/视听审计/shot_meeting_faces_v3.png");

  const voteRes = await page.eval(`(async function(){
    try{meetingVote(0);}catch(e){return {err:String(e)};}
    await new Promise(function(r){setTimeout(r,200);});
    var imgs=Array.from(document.querySelectorAll('.att .att-por img'));
    await Promise.all(imgs.map(function(im){return im.complete?Promise.resolve():new Promise(function(r){im.onload=r;im.onerror=r;setTimeout(r,1500);});}));
    return {phase:G.meetState&&G.meetState.phase,cards:document.querySelectorAll('.att').length,porCount:document.querySelectorAll('.att .att-por').length,broken:imgs.filter(function(i){return i.naturalWidth===0;}).length};
  })()`);
  ok("表决结果页「你」与每位参会人逐人表态卡片全有头像且 0 破图", !voteRes.err && voteRes.cards >= 3 && voteRes.porCount === voteRes.cards && voteRes.broken === 0, voteRes);
  await page.shot("_dev/视听审计/shot_meeting_result_faces_v3.png");

  // 4) 地图屏：19 图层、proj 项目图层切换、缩放按钮、手机吸底工具栏与零横向溢出
  await page.eval("(function(){G.meetState=null;G.screen=null;openScreen('map');render();return 1;})()");
  await sleep(1200);
  const mapInfo = await page.eval("(function(){return {svg:!!document.getElementById('mp-map-svg'),layers:document.querySelectorAll('.mp-lay').length,zbtns:document.querySelectorAll('.mp-zooms button').length,layer:document.getElementById('mp-map-svg')&&document.getElementById('mp-map-svg').getAttribute('data-layer')};})()");
  await page.eval("(function(){mpSetLayer('proj');return 1;})()");
  await sleep(500);
  const projInfo = await page.eval("(function(){var s=document.getElementById('mp-map-svg');return {layer:s&&s.getAttribute('data-layer'),note:(document.getElementById('mp-layer-note')||{}).textContent||''};})()");
  ok("地图 19 图层、缩放按钮齐备且可切换项目图层", mapInfo.svg && mapInfo.layers === 19 && mapInfo.zbtns >= 3 && projInfo.layer === "proj", { mapInfo: mapInfo, projInfo: projInfo });
  await page.shot("_dev/视听审计/shot_map_v3.png");

  await setView(390, 844, true);
  await sleep(500);
  const mapMob = await page.eval("(function(){var b=document.querySelector('.map-wrap > .mp-bar'),m=document.getElementById('mp-map-svg');var br=b?b.getBoundingClientRect():null,mr=m?m.getBoundingClientRect():null;return {pos:b?getComputedStyle(b).position:'',gap:(br&&mr)?Math.round(br.top-mr.bottom):-999,overflow:document.documentElement.scrollWidth-window.innerWidth};})()");
  ok("手机 390 宽地图工具栏不遮图面且全页横向溢出为 0", (mapMob.pos === "static" || mapMob.pos === "relative") && mapMob.gap >= -1 && mapMob.overflow <= 0, mapMob);
  await page.shot("_dev/视听审计/shot_map_mobile_v3.png");
  await setView(1600, 1000, false);

  ok("全程非 favicon 0 个 4xx/5xx 网络错误", netBad.length === 0, netBad.slice(0, 8));
  ok("全程无未捕获 JS 异常", page.errors.length === 0, page.errors.slice(0, 6));

  writeFileSync("_dev/_last_ui_link_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
