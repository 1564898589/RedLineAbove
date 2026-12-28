import { writeFileSync } from "node:fs";
// 0.93.70 看准（跨面板跳转与核实覆盖可视化）：主屏胶囊点击定位高亮 + 场面卡底数核实胶囊
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.infoGate && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 导出 */
  const A = await page.eval(`(function(){try{
    var IG = HX.infoGate, pn = PATCHNOTES[0], p70 = PATCHNOTES.filter(function(x){return x && x.v==='0.93.70';})[0], k = {};
    if (p70) (p70.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, hName:p70&&p70.name, nw:k.new||0, tn:k.tune||0, gc: typeof IG.gateCoverage==='function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本号合法且公告置顶、0.93.70「看准」条目仍在（历史版本兼容）、gateCoverage 导出", !A.err && /^\d+\.\d+\.\d+$/.test(A.ver) && A.pnV === A.ver && A.hName === "看准" && A.nw >= 3 && A.tn >= 1 && A.gc, A);

  /* B1. 主屏胶囊真实点击 → openDom 定位高亮 debt 行、滚动生效、层叠 z-index 100002 */
  const B1 = await page.eval(`(function(){try{
    var IG = HX.infoGate, IGd = IG.ensure(G);
    IGd.verified = {}; IG.closeDom();
    var host = document.createElement('div'); host.id = 'testIgHost'; host.style.cssText='position:fixed;left:20px;top:20px;z-index:9990;background:#fff;padding:8px;width:600px';
    host.innerHTML = IG.panelHtml(G); document.body.appendChild(host);
    var chips = host.querySelectorAll('button.ig-chip'), chip0 = host.querySelector('.ig-chip[data-k="debt"]');
    var debtRowBefore = host.querySelector('.ig-chip[data-k="debt"]');
    if (chip0) chip0.click();
    var ov = document.getElementById('hxInfoGateOv');
    var row = ov ? ov.querySelector('.ig-row[data-k="debt"]') : null;
    var r = {chipN:chips.length, hasDebtChip:!!chip0, ovOpen:!!ov, flash:row?row.getAttribute('data-flash'):null,
      st:ov?getComputedStyle(ov).zIndex:'', topEl:document.body.lastElementChild && document.body.lastElementChild.id,
      scrollTop:ov?ov.scrollTop:-1, border:row?row.style.border:''};
    IG.closeDom(); if (host.parentNode) host.parentNode.removeChild(host);
    return r;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 panelHtml 输出 8 枚 ig-chip 按钮；真实点击 debt 胶囊直接开弹层、debt 行 data-flash=1 加边框且弹层发生向下滚动、z-index=100002 置顶",
    !B1.err && B1.chipN === 8 && B1.hasDebtChip && B1.ovOpen && B1.flash === "1" && B1.st === "100002" && B1.topEl === "hxInfoGateOv" && B1.scrollTop > 0 && B1.border.indexOf("2px solid") >= 0, B1);

  /* B2. gateCoverage 精确计数与 6 个月有效期回潮 */
  const B2 = await page.eval(`(function(){try{
    var IG = HX.infoGate, IGd = IG.ensure(G);
    IGd.verified = {};
    var g0 = IG.gateCoverage(G);
    IG.markVerified(G, 'debt', 90, 'ledger');
    var g1 = IG.gateCoverage(G);
    IG.markVerified(G, 'economy', 88, 'insider');
    var g2 = IG.gateCoverage(G);
    IGd.verified['debt'].ym = G.year*12 + G.month - 7;
    var g3 = IG.gateCoverage(G);
    return {g0:g0, g1:g1.v, g2:g2.v, g3:g3.v, n:g3.n, verFlag: IG.viewRow(G, 'debt').verified};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 gateCoverage 随核实递增（0→1→2），超过 6 个月有效期自动回潮不再计已核",
    !B2.err && B2.g0.v === 0 && B2.g0.n === 8 && B2.g1 === 1 && B2.g2 === 2 && B2.g3 === 1 && B2.verFlag === false, B2);

  /* B3. 场面卡 ts-gate-btn 计数实时更新、点击真开 infoGate 并压在场面弹层之上，关闭门控后场面仍在 */
  const B3 = await page.eval(`(function(){try{
    var TS = HX.toneShow, IG = HX.infoGate, IGd = IG.ensure(G);
    IGd.verified = {};
    IG.markVerified(G, 'debt', 90, 'ledger');
    var c = TS.makeCard(G, 'meet', {});
    var h1 = TS.cardHtml(c);
    var btnCount1 = (h1.match(/class="ts-gate-btn"/g) || []).length;
    TS.openDom('meet');
    IGd.verified = {}; TS.refreshDom();
    var before = document.querySelector('#hxToneShowOv .ts-gate-btn');
    var txtBefore = before ? before.textContent : '';
    IG.markVerified(G, 'livelihood', 88, 'insider');
    TS.refreshDom();
    var btnAfter = document.querySelector('#hxToneShowOv .ts-gate-btn');
    var txtAfter = btnAfter ? btnAfter.textContent : '';
    var en0 = G.energy, ver0 = JSON.stringify(G.infoGate.verified);
    if (btnAfter) btnAfter.click();
    var ovTs = document.getElementById('hxToneShowOv'), ovIg = document.getElementById('hxInfoGateOv');
    var pure = (G.energy === en0 && JSON.stringify(G.infoGate.verified) === ver0);
    var stacked = !!(ovIg && ovTs && document.body.lastElementChild === ovIg && +getComputedStyle(ovIg).zIndex > +getComputedStyle(ovTs).zIndex);
    IG.closeDom();
    var tsStill = !!document.getElementById('hxToneShowOv');
    TS.closeDom();
    return {txtH1: h1.indexOf('底数核实 已核 1/8') >= 0 && h1.indexOf('② 现场真实数据') >= 0, btnCount1:btnCount1,
      txtBefore:txtBefore, txtAfter:txtAfter, pure:pure, stacked:stacked, tsStill:tsStill};
  }catch(e){return {err:String(e)};}})()`);
  ok("B3 场面卡真账块只挂 1 枚 ts-gate-btn 且显示实时覆盖数；点击按钮直接弹出压在场面之上的 infoGate，纯打开不改数值，关门控后场面不丢",
    !B3.err && B3.txtH1 && B3.btnCount1 === 1 && B3.txtBefore.indexOf("0/8") >= 0 && B3.txtAfter.indexOf("1/8") >= 0 &&
    B3.pure && B3.stacked && B3.tsStill, B3);

  /* C. 桌面与手机截图 */
  await page.eval("(function(){ HX.infoGate.openDom('debt'); return true; })()");
  await new Promise(r => setTimeout(r, 80));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_look_ig.png", Buffer.from(s.data, "base64"));
  await page.eval("(function(){ HX.infoGate.closeDom(); var c=HX.toneShow.makeCard(G,'meet',{}); HX.toneShow.openDom('meet'); return true; })()");
  await new Promise(r => setTimeout(r, 80));
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 160));
  const M = await page.eval(`(function(){ var ov=document.getElementById('hxToneShowOv'); var b=ov.querySelector('.ts-gate-btn'); if(b) b.scrollIntoView({block:'center'}); return {sw:ov?ov.scrollWidth:0, iw:window.innerWidth, hasB:!!b}; })()`);
  await new Promise(r => setTimeout(r, 80));
  s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_look_ts.png", Buffer.from(s.data, "base64"));
  ok("C1 手机 390px 下带 ts-gate-btn 的场面卡无横向溢出", M.iw === 390 && M.hasB && M.sw <= M.iw + 1, M);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
