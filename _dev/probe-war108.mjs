import { writeFileSync } from "node:fs";
// 0.93.108 万家：warHome 战事背景/六类筛选/伤亡档案直达/自家孩子卡 + 公元年修正 + 线索知情人可点/履历共N站
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515108,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.warHome");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], WH = HX.warHome, p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.108';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='万家', lead:pn.lead.slice(-1), nw:k.new||0, fx:k.fix||0,
      ui: typeof WH.uiFilter === 'function', fl: typeof WH.filter === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.108、公告含「万家」（new≥3 / fix≥1、lead 中文句号、版本无关）、uiFilter 与 filter 导出",
    !A.err && (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 108; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.nw >= 3 && A.fx >= 1 && A.ui && A.fl, A);

  /* B. 六类计数筛选 + 公元年修正 + 全部默认排序 */
  const B = await page.eval(`(function(){try{
    var WH = HX.warHome, W = WH.ensure(G), stY = G.startYear || 2000;
    window.__whBackup = { log: W.log.slice(), y: G.year, m: G.month, kids: (G.fam && G.fam.kids) ? G.fam.kids.slice() : null };
    var npc0 = (G.world && G.world.npcs && G.world.npcs.length) ? G.world.npcs[0] : null;
    var nid = npc0 ? npc0.id : null;
    G.year = 3; G.month = 5;
    W.log = [
      { y: 2, kind: 'levy', prov: '岭区', text: '测试征调记录A' },
      { y: 1, kind: 'loss', prov: '岭区', text: '测试伤亡记录B', who: nid },
      { y: 1, kind: 'kin', prov: '', text: '测试家书C', who: 'pc' },
      { y: 2, cy: 1999, kind: 'back', prov: '外县', text: '测试后方D' }
    ];
    WH.uiFilter('all');
    openScreen('warhome');
    var htmlAll = WH.screenHtml();
    var doc = new DOMParser().parseFromString(htmlAll, 'text/html');
    var yhs = Array.prototype.map.call(doc.querySelectorAll('.wh-yh'), function (e) { return e.textContent.trim(); });
    var rowsAll = doc.querySelectorAll('.wh-row').length;
    var fbtns = Array.prototype.map.call(doc.querySelectorAll('.wh-fbtn'), function (b) { return b.textContent.trim(); });
    WH.uiFilter('levy');
    var htmlF = WH.screenHtml();
    var docF = new DOMParser().parseFromString(htmlF, 'text/html');
    var rowsF = docF.querySelectorAll('.wh-row').length;
    var onF = (docF.querySelector('.wh-fbtn.on') || {}).textContent || '';
    var sumF = (docF.querySelector('.wh-sum') || {}).textContent || '';
    WH.uiFilter('bogus');
    var backAll = WH.filter();
    return { stY: stY, yhs: yhs, rowsAll: rowsAll, fbtns: fbtns, rowsF: rowsF, onF: onF, sumF: sumF, backAll: backAll,
      rootFindNpc: typeof window.findNpc };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 全部视图 4 条、筛选征调只剩 1 条且胶囊高亮与汇总提示同步、非法筛选回退全部；年份头用公元年（y=1→startYear，y=2 显式 cy=1999→1999），不再打印「1 年」",
    !B.err && B.rowsAll === 4 && B.rowsF === 1 && B.onF.indexOf("征调 1") === 0 && B.sumF.indexOf("当前只看「征调」") >= 0 &&
    B.backAll === "all" && B.yhs.indexOf(B.stY + " 年") >= 0 && B.yhs.indexOf("1999 年") >= 0 && B.yhs.indexOf("1 年") < 0 &&
    B.fbtns.length === 5, B);

  /* C. 伤亡档案直达按钮 + 背景卡战事传导 + 自家孩子卡 */
  const C = await page.eval(`(function(){try{
    var WH = HX.warHome;
    WH.uiFilter('all');
    var htmlAll = WH.screenHtml();
    var doc = new DOMParser().parseFromString(htmlAll, 'text/html');
    var btns = doc.querySelectorAll('.wh-txt button[onclick*="openPerson"]');
    var lossBtnTxt = btns.length ? btns[0].textContent.trim() : '';
    var emptyKin = htmlAll.indexOf('家里眼下还没有孩子留下从军记录') >= 0;
    if (!G.fam) G.fam = { kids: [] };
    if (!Array.isArray(G.fam.kids)) G.fam.kids = [];
    G.fam.kids.push({ name: '测试小郎', war: { y: 2001, text: '测试从前线捎回的信' } });
    var hKin = WH.screenHtml();
    var kinRowOk = hKin.indexOf('测试小郎') >= 0 && hKin.indexOf('测试从前线捎回的信') >= 0 && hKin.indexOf('wh-kinrow') >= 0;
    G.fam.kids.pop();
    var I = null; try { I = HX.intl && HX.intl.ensure ? HX.intl.ensure(G) : null; } catch (e) {}
    var bgOk = htmlAll.indexOf('天下战事与本省两头') >= 0 && htmlAll.indexOf('这本账怎么记') >= 0 && htmlAll.indexOf("openScreen('intl')") >= 0 && htmlAll.indexOf("openScreen('command')") >= 0;
    var warInjectOk = null, c0 = null, oldWar = null;
    if (I && I.c && HX.intl.COUNTRIES && HX.intl.COUNTRIES.length) {
      c0 = HX.intl.COUNTRIES[0];
      if (!I.c[c0.id]) I.c[c0.id] = {};
      oldWar = I.c[c0.id].war;
      I.c[c0.id].war = { status: 'ongoing', battles: 3, score: -12, startYear: (G.startYear || 2000) };
      var hW = WH.screenHtml();
      warInjectOk = hW.indexOf(c0.name) >= 0 && hW.indexOf('打得吃力') >= 0 && hW.indexOf('已经过 3 次战役结算') >= 0;
      I.c[c0.id].war = oldWar;
    }
    return { lossBtns: btns.length, lossBtnTxt: lossBtnTxt, emptyKin: emptyKin, kinRowOk: kinRowOk, bgOk: bgOk, warInjectOk: warInjectOk, hasNpc0: !!(G.world.npcs && G.world.npcs[0]), rootFindNpc: typeof window.findNpc };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 伤亡记录带 who 且 NPC 在册时渲染「翻开这户人家档案」（window.findNpc 可达）；背景卡含战事传导说明/六类图例/intl 与 command 入口，注入 ongoing 负分战事显示对手与「打得吃力」；自家孩子空态与有记录两态正确",
    !C.err && C.bgOk === true && C.emptyKin === true && C.kinRowOk === true &&
    (C.warInjectOk === null || C.warInjectOk === true) &&
    (!C.hasNpc0 || C.lossBtns >= 1), C);

  /* D. 侧边线索卡知情人可点 / 任职履历共 N 站 */
  const D = await page.eval(`(function(){try{
    var ch = (typeof clueCardHtml === 'function') ? clueCardHtml() : '';
    var hh = (typeof historyCardHtml === 'function') ? historyCardHtml() : '';
    var doc = new DOMParser().parseFromString(ch, 'text/html');
    var whoBtns = doc.querySelectorAll('.clue-who-btn');
    var badId = Array.prototype.some.call(whoBtns, function (b) { var s = b.getAttribute('onclick') || ''; return s.indexOf("openPerson('") !== 0 || s.indexOf(';') >= 0 || s.indexOf('<') >= 0 || s.indexOf('>') >= 0; });
    var n0 = G.history.length;
    var hTag = n0 === 0 ? (hh.indexOf('暂无变动') >= 0 && hh.indexOf('报到任职后的每一笔岗位变动') >= 0) : (hh.indexOf('共 ' + n0 + ' 站') >= 0);
    G.history.push({ year: 1, title: '测试任命', place: '测试地' });
    var hh1 = historyCardHtml();
    var hTag1 = hh1.indexOf('共 ' + (n0 + 1) + ' 站') >= 0 && hh1.indexOf('测试任命') >= 0;
    G.history.pop();
    return { chLen: ch.length, whoBtns: whoBtns.length, badId: badId, hTag: hTag, hTag1: hTag1 };
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 线索卡与任职履历正常渲染无异常、知情人按钮 id 已净化；履历空态显示「暂无变动」与引导、有记录显示「共 1 站」与条目",
    !D.err && D.chLen > 0 && D.badId === false && D.hTag === true && D.hTag1 === true, D);

  /* E. 手机 390px 家户屏无横向溢出 + 截图目检 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const E = await page.eval(`(function(){try{
    var WH = HX.warHome;
    WH.uiFilter('all');
    openScreen('warhome');
    var scr = document.querySelector('.screen'), fbar = document.querySelector('.wh-fbar');
    return { sw: document.documentElement.scrollWidth, w: window.innerWidth, scrSW: scr ? scr.scrollWidth : 0,
      fbarW: fbar ? Math.round(fbar.getBoundingClientRect().width) : 0,
      ovFbar: fbar ? fbar.getBoundingClientRect().right > window.innerWidth + 1 : true };
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 150));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_war108_m.png", Buffer.from(s.data, "base64"));
  ok("E1 手机 390px 战火家户屏（含背景卡、筛选胶囊、记录与自家孩子卡）不横向溢出",
    !E.err && E.sw <= E.w + 1 && E.scrSW <= E.w + 2 && E.ovFbar === false, E);

  await page.eval(`(function(){try{
    var W = HX.warHome.ensure(G), b = window.__whBackup;
    if (b) { W.log = b.log; G.year = b.y; G.month = b.m; }
    HX.warHome.uiFilter('all');
    return true;
  }catch(e){return false;}})()`);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
