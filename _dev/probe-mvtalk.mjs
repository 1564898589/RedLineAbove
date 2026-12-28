import { writeFileSync } from "node:fs";
// 0.93.68 分头（31.10-4 深化 + 画面）：四角色分色 + 每方单独约谈一次、因人施策
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.multiVoice && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 导出 / 四角色配色 */
  const A = await page.eval(`(function(){try{
    var MV = HX.multiVoice, pn = PATCHNOTES[0], p68 = PATCHNOTES.filter(function(x){return x && x.v==='0.93.68';})[0], k = {};
    if (p68) (p68.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    var cols = ['direct','hurt','rival','superior'].map(function(r){ return (MV.ROLE_STYLE[r]||{}).col; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, hName:p68&&p68.name, nw:k.new||0, tn:k.tune||0, cost:MV.TALK.cost,
      cols4:new Set(cols).size === 4, fns:typeof MV.talkRole==='function' && typeof MV.talkHtml==='function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本号合法且公告置顶、0.93.68「分头」条目仍在（历史版本兼容）、TALK.cost=1、四角色配色互不相同、导出齐备",
    !A.err && /^\d+\.\d+\.\d+$/.test(A.ver) && A.pnV === A.ver && A.hName === "分头" && A.nw >= 3 && A.tn >= 1 && A.cost === 1 && A.cols4 && A.fns, A);

  /* B1. 直接当事人约谈 + 拒绝条件 */
  const B1 = await page.eval(`(function(){try{
    var MV = HX.multiVoice, ev = MV.land(G, {kind:'policy', title:'城中村改造安置方案征求意见'});
    G.energy = 80;
    var vd = ev.voices.filter(function(x){return x.role==='direct';})[0];
    if (!G.rel) G.rel = {};
    G.rel[vd.whoId] = {like:10, trust:20, favor:0};
    var r = MV.talkRole(G, ev.id, 'direct');
    var again = MV.talkRole(G, ev.id, 'direct');
    var enSave = G.energy; G.energy = 0;
    var lowEn = MV.talkRole(G, ev.id, 'hurt');
    G.energy = enSave;
    var badRole = MV.talkRole(G, ev.id, 'foo');
    var badEv = MV.talkRole(G, 'no_such_ev', 'hurt');
    var M = MV.ensure(G);
    M.events.push({id:'fake_ev_x', title:'空', voices:[]});
    var missRole = MV.talkRole(G, 'fake_ev_x', 'hurt');
    M.events.pop();
    window.__evId1 = ev.id;
    return {r:r, again:again, lowEn:lowEn, badRole:badRole, badEv:badEv, missRole:missRole,
      like:G.rel[vd.whoId].like, trust:G.rel[vd.whoId].trust, en:G.energy, talk:vDirectTalk(vd)};
      function vDirectTalk(x){ return x.talk; }
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 约谈直接当事人：精力 80→79、好感/信任各 +3、回执落盘；已谈/精力不足/未知角色/无此事/无该角色五种拒绝文案准确",
    !B1.err && B1.r.ok === true && B1.like === 13 && B1.trust === 23 && B1.en === 79 &&
    B1.r.talk.name === "单独交底" && B1.talk && B1.talk.fxText.indexOf("好感 +3") >= 0 &&
    B1.again.ok === false && B1.again.err.indexOf("已经单独谈过") >= 0 &&
    B1.lowEn.ok === false && B1.lowEn.err.indexOf("精力不足") >= 0 &&
    B1.badRole.ok === false && B1.badRole.err.indexOf("未知角色") >= 0 &&
    B1.badEv.ok === false && B1.badEv.err.indexOf("没有这件事") >= 0 &&
    B1.missRole.ok === false && B1.missRole.err.indexOf("没有这个角色的自述") >= 0, B1);

  /* B2. hurt / rival / superior 三方因人施策数值 */
  const B2 = await page.eval(`(function(){try{
    var MV = HX.multiVoice, ev = MV.ensure(G).events.filter(function(e){return e.id===window.__evId1;})[0];
    G.energy = 50; G.local.petition = 50; G.stats.popularity = 40; G.stats.integrity = 60; G.stats.trust = 50;
    var vh = ev.voices.filter(function(x){return x.role==='hurt';})[0];
    var vr = ev.voices.filter(function(x){return x.role==='rival';})[0];
    if (!G.rel) G.rel = {}; G.rel[vr.whoId] = {like:0, trust:40};
    if (!G.hidden) G.hidden = {}; G.hidden.discipline = 30;
    var rH = MV.talkRole(G, ev.id, 'hurt');
    var rR = MV.talkRole(G, ev.id, 'rival');
    var rS = MV.talkRole(G, ev.id, 'superior');
    var M = MV.ensure(G);
    var talkActs = M.acts.filter(function(a){ return String(a.k||'').indexOf('talk_') === 0; }).length;
    return {rH:rH.ok, pet:G.local.petition, pop:G.stats.popularity, rR:rR.ok, rTr:G.rel[vr.whoId].trust, integ:G.stats.integrity,
      rS:rS.ok, tr:G.stats.trust, disc:G.hidden.discipline, en:G.energy, talkActs:talkActs, vrTalk:vr.talk.name, topK:M.acts[0].k};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 受损群体信访 -0.7 口碑 +0.3；对手派系信任 +2 廉洁 -0.2；上级信任 +0.4 纪律热度 -0.2；三次精力 -3 且四条流水入 M.acts",
    !B2.err && B2.rH && B2.pet === 49.3 && B2.pop === 40.3 && B2.rR && B2.rTr === 42 && B2.integ === 59.8 &&
    B2.rS && B2.tr === 50.4 && B2.disc === 29.8 && B2.en === 47 && B2.talkActs >= 4 && B2.vrTalk === "私下递话" && B2.topK === "talk_superior", B2);

  /* C. 弹层 DOM 四色 computedStyle + actDom('talk') 刷新 + 按钮替换 + toast + 存读档 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const C = await page.eval(`(function(){try{
    var MV = HX.multiVoice, ev2 = MV.land(G, {kind:'accident', title:'西郊水库堤坝渗漏险情'});
    G.energy = 80; HX.multiVoice.openDom('all');
    var ov = document.getElementById('hxMultiVoiceOv');
    var cards = ov.querySelectorAll('.mv-ev[data-id="' + ev2.id + '"]');
    var card = cards[0];
    var roleCols = {};
    ['direct','hurt','rival','superior'].forEach(function(r){
      var ve = card.querySelector('.mv-v[data-role="' + r + '"]');
      roleCols[r] = ve ? getComputedStyle(ve).borderLeftColor : '';
    });
    var distinctCols = new Set(Object.keys(roleCols).map(function(k){return roleCols[k];})).size === 4 && roleCols.direct !== '';
    var a1 = MV.actDom('talk', ev2.id + '|hurt');
    var hurtBox = card.querySelector('.mv-v[data-role="hurt"]'); // 刷新后重新查 DOM
    card = document.querySelector('#hxMultiVoiceOv .mv-ev[data-id="' + ev2.id + '"]');
    hurtBox = card.querySelector('.mv-v[data-role="hurt"]');
    var doneCount = hurtBox.querySelectorAll('.mv-talk-done').length, btnLeftOnHurt = hurtBox.querySelectorAll('.mv-talk-btn').length;
    var btnLeftOthers = card.querySelectorAll('.mv-talk-btn').length;
    var toastMsg = ''; window.toast = function(m){ toastMsg = m; };
    var a2 = MV.actDom('talk', ev2.id + '|hurt');
    // 旧 v 无 evId 直接 voiceHtml 不报错不出孤儿按钮
    var legacy = MV.voiceHtml({role:'hurt', roleName:'受损群体', who:'老王', whoTitle:'商户', cause:'c', text:'t', act:{name:'上访', desc:'d'}});
    var rt = JSON.parse(JSON.stringify(MV.ensure(G).events.filter(function(e){return e.id===ev2.id;})[0]));
    var rtHurt = rt.voices.filter(function(x){return x.role==='hurt';})[0];
    // ensure 补齐旧档缺 evId 的 v
    delete rtHurt.evId;
    var M = MV.ensure(G); M.events.push({id:rt.id, voices:[rtHurt]}); // 临时不存在重复 id 也无妨，下一行弹出
    var backfilled = false;
    M.events.forEach(function(e){ if(e.id===rt.id && e.voices && e.voices[0] && e.voices[0].evId===rt.id) backfilled = true; });
    M.events.pop();
    return {distinctCols:distinctCols, a1:a1.ok, doneCount:doneCount, btnLeftOnHurt:btnLeftOnHurt, btnLeftOthers:btnLeftOthers,
      toastOk: toastMsg.indexOf('已经单独谈过') >= 0 && a2.ok === false, legacyOk: legacy.indexOf('mv-talk-btn') < 0 && legacy.indexOf('mv-v') >= 0,
      rtOk: !!(rtHurt.talk && rtHurt.talk.name === '听诉安抚'), backfilled:backfilled};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 弹层四角色 computed border-left 颜色互不相同；actDom('talk') 后该角色换已谈回执（其余 3 枚按钮仍在）；重复点击 toast 原因；旧档兼容与往返正常",
    !C.err && C.distinctCols && C.a1 && C.doneCount === 1 && C.btnLeftOnHurt === 0 && C.btnLeftOthers === 3 &&
    C.toastOk && C.legacyOk && C.rtOk && C.backfilled, C);

  /* D. 桌面与手机截图 + 不溢出 */
  await page.eval("(function(){ var el=document.querySelector('#hxMultiVoiceOv .mv-ev[data-id]'); if(el) el.scrollIntoView({block:'start'}); return true; })()");
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_talk_desktop.png", Buffer.from(s.data, "base64"));
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const D = await page.eval(`(function(){ var ov=document.getElementById('hxMultiVoiceOv'); if(ov) ov.scrollTop=0; return {sw:ov?ov.scrollWidth:0, iw:window.innerWidth}; })()`);
  await new Promise(r => setTimeout(r, 100));
  s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_talk_mobile.png", Buffer.from(s.data, "base64"));
  ok("D1 手机 390px 下各说弹层无横向溢出", D.iw === 390 && D.sw <= D.iw + 1, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
