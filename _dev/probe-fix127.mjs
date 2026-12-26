export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const ev = (c) => page.eval(c);
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await ev("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await ev("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515127,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.poker && HX.policy");
  await ev("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A1. 版本与公告（版本无关） */
  const A = await ev(`(function(){try{
    var pn = PATCHNOTES[0], m = /^0\\.93\\.(\\d+)$/.exec(GAME_VERSION || ""), has = false;
    for (var i = 0; i < PATCHNOTES.length; i++) if (PATCHNOTES[i].name === '修面') has = true;
    return { okVer: !!m && +m[1] >= 127, pnSame: pn && pn.v === GAME_VERSION, has: has, leadEnd: pn ? pn.lead.slice(-1) : '' };
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.127、公告「修面」在列且 lead 句号收尾", !A.err && A.okVer && A.pnSame && A.has && A.leadEnd === "。", A);

  /* B1. 地图图层工具条不再被经济柱条样式压扁裁切 */
  const B = await ev(`(function(){try{
    G.screen = 'map'; G.mapSel = { k: playerRegionKey(), d: 1, city: null, county: null, town: null, village: null }; location.hash = '#/game'; render();
    var bar = document.querySelector('.map-wrap>.gd-bar'), lays = document.querySelector('.gd-lays');
    if (!bar || !lays) return { noBar: true };
    var rb = bar.getBoundingClientRect(), rl = lays.getBoundingClientRect(), cs = getComputedStyle(bar);
    var btns = bar.querySelectorAll('.gd-lay, .gd-hwbtn, .gd-zooms button'), clipped = 0;
    for (var i = 0; i < btns.length; i++) { var r = btns[i].getBoundingClientRect(); if (r.top < rb.top - 1 || r.bottom > rb.bottom + 1) clipped++; }
    return { h: Math.round(rb.height), laysBottomOk: rl.bottom <= rb.bottom - 2, overflow: cs.overflow, clipped: clipped, layN: document.querySelectorAll('.gd-lay').length };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 下钻地图 .gd-bar 高度正常、overflow 可见、按钮均未被裁切", !B.err && !B.noBar && B.h >= 34 && B.laysBottomOk && B.overflow === 'visible' && B.clipped === 0 && B.layN >= 3, B);

  /* C1. 指挥中心成对卡片底边对齐 */
  const C = await ev(`(function(){try{
    G.screen = 'command'; location.hash = '#/game'; render();
    var cols = document.querySelectorAll('.cmd-2col'), rows = [], bad = 0;
    for (var i = 0; i < cols.length; i++) {
      var cs = cols[i].children; if (cs.length < 2) continue;
      var a = cs[0].getBoundingClientRect(), b = cs[1].getBoundingClientRect();
      var d = Math.abs(Math.round(a.bottom - b.bottom)), hd = Math.abs(Math.round(a.height - b.height));
      rows.push({ i: i, bottomDiff: d, heightDiff: hd, acts: cols[i].querySelectorAll('.cmd-acts').length });
      if (d > 1 || hd > 1) bad++;
    }
    return { rows: rows, bad: bad, colN: cols.length };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 国家运行指挥中心每对 .cmd-2col 卡片同高同底、操作行使用 .cmd-acts", !C.err && C.colN >= 3 && C.bad === 0 && C.rows.every(function (r) { return r.bottomDiff <= 1 && r.heightDiff <= 1; }), C);

  /* D1. 时代政策雷达图指标名与数值不重叠 */
  await ev("(function(){G.screen='policy'; location.hash='#/game'; render(); return true;})()");
  await wait(450);
  const D = await ev(`(function(){try{
    var svgs = document.querySelectorAll('.screen svg'), svg = null;
    for (var i = 0; i < svgs.length; i++) if ((svgs[i].getAttribute('aria-label') || '').indexOf('雷达') >= 0) svg = svgs[i];
    if (!svg) return { noSvg: true };
    var texts = svg.querySelectorAll('text'), boxes = [], vals = 0;
    for (var j = 0; j < texts.length; j++) {
      var t = texts[j], b = t.getBoundingClientRect(), tx = (t.textContent || '').trim();
      boxes.push({ txt: tx, x: b.left, y: b.top, w: b.width, h: b.height });
      if (/^\\d+(\\.\\d+)?$/.test(tx)) vals++;
    }
    var overlaps = [];
    for (var a = 0; a < boxes.length; a++) for (var c = a + 1; c < boxes.length; c++) {
      var A = boxes[a], B = boxes[c];
      if (A.x < B.x + B.w - 2 && B.x < A.x + A.w - 2 && A.y < B.y + B.h - 2 && B.y < A.y + A.h - 2) overlaps.push([A.txt, B.txt]);
    }
    var svgR = svg.getBoundingClientRect(), outOfBox = 0;
    for (var k = 0; k < boxes.length; k++) { var bx = boxes[k]; if (bx.x < svgR.left - 2 || bx.x + bx.w > svgR.right + 2 || bx.y < svgR.top - 2 || bx.y + bx.h > svgR.bottom + 2) outOfBox++; }
    return { n: boxes.length, vals: vals, overlaps: overlaps.length, sample: overlaps.slice(0, 3), outOfBox: outOfBox };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 政策雷达图 7 项指标名与数值分行显示、两两不重叠且不出 SVG 画框", !D.err && !D.noSvg && D.n >= 14 && D.vals >= 7 && D.overlaps === 0 && D.outOfBox === 0, D);

  /* E1. 牌桌中央说明与底边手牌在多种宽度下均不重叠 */
  const pkRes = [];
  for (const w of [430, 460, 390, 1100]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: 760, deviceScaleFactor: 1, mobile: w < 500 });
    const r = await ev(`(function(){try{
      try { if (!G.poker || !G.poker.on) { try { HX.wealth._state().cash = 20000; } catch (e) {} while (G.queue && G.queue.length) G.queue.shift(); HX.poker.open(6, 5000, { type: 'high' }); G.queue = []; } } catch (e) {}
      G.screen = 'poker'; location.hash = '#/game'; render();
      var st = document.querySelector('.pk-street'), c = document.querySelector('.pk-seat.me .pk-cards'), stage = document.querySelector('.pk-stage');
      if (!st || !c || !stage) return { noEl: true };
      var rs = st.getBoundingClientRect(), rc = c.getBoundingClientRect();
      return { gap: Math.round(rc.top - rs.bottom), stageH: Math.round(stage.getBoundingClientRect().height), streetH: Math.round(rs.height) };
    }catch(e){return {err:String(e)};}})()`);
    pkRes.push(Object.assign({ w: w }, r));
  }
  ok("E1 牌桌 430/460/390/1100 宽度下中央说明与手牌间距 ≥4px 且舞台高度 ≥420", pkRes.every(function (x) { return !x.err && !x.noEl && x.gap >= 4 && x.stageH >= 420; }), pkRes);

  /* F1. 音乐：冷却内切屏定时补切 + 压低音量平滑 + 切回同曲续播 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 400, y: 400, button: "left", clickCount: 1 });
  await ev("(function(){HX.musicdyn._gap(0); HX.musicdyn.frame(); return true;})()");
  await wait(900);
  const P = await ev(`(function(){try{
    while (G.queue && G.queue.length) G.queue.shift();
    G.screen = 'stock'; location.hash = '#/game'; render();
    HX.musicdyn._gap(0); HX.musicdyn.frame();
    HX.musicdyn._gap(900);
    window.__tos = []; var oT = window.setTimeout;
    window.setTimeout = function (fn, ms) { window.__tos.push(ms); return oT(fn, ms); };
    G.screen = 'crisis'; render();
    window.setTimeout = oT;
    var pend = window.__tos.filter(function (x) { return x >= 700 && x <= 1000; });
    return { pend: pend.length, tos: window.__tos.slice(), want: HX.musicdyn._want().id, id: HX.musicdyn.status().id };
  }catch(e){return {err:String(e)};}})()`);
  await wait(1200);
  const P2 = await ev("HX.musicdyn.status()");
  ok("F1 冷却内切场景：挂出约冷却时长的补切定时器并在冷却结束切到目标曲", !P.err && P.pend >= 1 && P.want === "crisis-front" && P2 && P2.id === "crisis-front" && P2.playing === true, { P: P, after: { id: P2 && P2.id, playing: P2 && P2.playing } });

  await ev("(function(){G.screen='stock'; render(); HX.musicdyn._gap(0); HX.musicdyn.frame(); return true;})()");
  await wait(1700);
  const D0 = await ev(`(function(){
    var ev = EVENTS.find(function (e) { return e.id === 'land_promise'; });
    G.queue.unshift({ event: ev }); render();
    var a = (window.MUSIC && MUSIC.audio && !MUSIC.audio.paused) ? MUSIC.audio : null;
    return { v0: a ? Math.round(a.volume * 1000) / 1000 : null, cfg: HX.musicdyn.cfg().musicVol };
  })()`);
  await wait(700);
  const D1 = await ev("(function(){var a=(window.MUSIC&&MUSIC.audio&&!MUSIC.audio.paused)?MUSIC.audio:null;return a?Math.round(a.volume*1000)/1000:null;})()");
  await ev("(function(){G.queue.shift(); render(); return true;})()");
  await wait(700);
  const D2 = await ev("(function(){var a=(window.MUSIC&&MUSIC.audio&&!MUSIC.audio.paused)?MUSIC.audio:null;return a?Math.round(a.volume*1000)/1000:null;})()");
  ok("F1b 弹层压低音量平滑：刚弹窗时未瞬时跳变，约 0.7s 后降到约 0.62 倍，关闭后回升", !D0 || (D0.v0 !== null && D0.cfg > 0 && Math.abs(D0.v0 - D0.cfg) < 0.03 && Math.abs(D1 - D0.cfg * 0.62) < 0.05 && Math.abs(D2 - D0.cfg) < 0.05), { v0: D0.v0, v1: D1, v2: D2, cfg: D0.cfg });

  await ev("(function(){ HX.musicdyn._gap(0); G.screen='stock'; render(); HX.musicdyn.frame(); return true;})()");
  await wait(1600);
  await ev("(function(){ try { if (MUSIC.audio) MUSIC.audio.currentTime = 6; } catch (e) {} return true;})()");
  await wait(250);
  await ev("(function(){ G.screen='crisis'; render(); HX.musicdyn._gap(0); HX.musicdyn.frame(); return true;})()");
  await wait(600);
  await ev("(function(){ G.screen='stock'; render(); HX.musicdyn._gap(0); HX.musicdyn.frame(); return true;})()");
  await wait(900);
  const R = await ev("HX.musicdyn.status()");
  ok("F1c 切走再切回同一场景循环曲，续接上次播放位置而非从 0 重播", R && R.id === "econ-market" && R.playing === true && R.currentTime > 4.5, { id: R && R.id, t: R && R.currentTime, playing: R && R.playing });

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
