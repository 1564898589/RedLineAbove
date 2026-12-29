import { writeFileSync } from "node:fs";
// 0.93.91 轻切：纯切标签/焦点只刷新弹层，不触发主屏 root.render；真改数值仍重绘主屏
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515077,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.arcLight && HX.multiVoice");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(o){o.remove();});return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.91';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='轻切', lead:pn.lead.slice(-1), tn:k.tune||0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.91「轻切」公告置顶且版本无关、含 tune 项",
    !A.err && /^\d+\.\d+\.\d+$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1, A);

  /* B. 三个弹层切标签 / 焦点：render 调用次数为 0，弹层仍正常刷新且选中态正确 */
  const B = await page.eval(`(function(){try{
    var orig = window.render, calls = 0;
    window.render = function(){ calls++; return orig.apply(this, arguments); };
    var out = {};
    HX.toneShow.openDom('meet');
    var r1 = HX.toneShow.actDom('tab', 'banquet');
    var tsOn = document.querySelector('#hxToneShowOv .ts-tab.on');
    out.ts = {calls: calls, ok: r1.ok, skip: r1.skipMain === true, occ: tsOn ? tsOn.getAttribute('data-occ') : null, open: !!document.getElementById('hxToneShowOv')};
    HX.toneShow.actDom('tab', 'meet');
    out.tsSecond = calls;

    HX.arcLight.openDom('all');
    var beforeAl = calls;
    var r2 = HX.arcLight.actDom('tab', 'hostile');
    var afterTab = calls;
    var r3 = HX.arcLight.actDom('focus', 'npc_x');
    out.al = {tabCalls: afterTab - beforeAl, focusCalls: calls - afterTab, ok: r2.ok && r3.ok, skip: r2.skipMain === true && r3.skipMain === true,
      stage: r2.stage, focus: r3.focus, open: !!document.getElementById('hxArcLightOv'), bodyHas: (document.getElementById('hxArcLightOv')||{textContent:''}).textContent.length > 0};

    HX.multiVoice.openDom('all');
    var beforeMv = calls;
    var r4 = HX.multiVoice.actDom('tab', 'policy');
    var afterTab4 = calls;
    var r5 = HX.multiVoice.actDom('focus', 'ev_x');
    out.mv = {tabCalls: afterTab4 - beforeMv, focusCalls: calls - afterTab4, ok: r4.ok && r5.ok, skip: r4.skipMain === true && r5.skipMain === true,
      kind: r4.kind, open: !!document.getElementById('hxMultiVoiceOv')};
    window.render = orig;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 场面切标签、弧光切标签/焦点、各说切标签/焦点：render 调用均为 0、返回 skipMain=true、弹层保持打开且选中/状态正确",
    !B.err && B.ts.calls === 0 && B.ts.ok && B.ts.skip && B.ts.occ === "banquet" && B.ts.open && B.tsSecond === 0 &&
    B.al.tabCalls === 0 && B.al.focusCalls === 0 && B.al.ok && B.al.skip && B.al.stage === "hostile" && B.al.focus === "npc_x" && B.al.open && B.al.bodyHas &&
    B.mv.tabCalls === 0 && B.mv.focusCalls === 0 && B.mv.ok && B.mv.skip && B.mv.kind === "policy" && B.mv.open, B);

  /* C. 真改状态的操作仍会刷新主屏：场面现场生成一张卡调用 root.render >= 1 */
  const C = await page.eval(`(function(){try{
    var orig = window.render, calls = 0;
    window.render = function(){ calls++; return orig.apply(this, arguments); };
    HX.toneShow.openDom('meet');
    var r = HX.toneShow.actDom('make', 'meet');
    window.render = orig;
    return {calls: calls, ok: r.ok, skip: r.skipMain === true, hasCards: document.querySelectorAll('#hxToneShowOv .ts-card').length};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 现场生成演出卡仍触发主屏 render（≥1 次）且不标 skipMain、弹层新卡可见",
    !C.err && C.calls >= 1 && C.ok && !C.skip && C.hasCards >= 1, C);

  /* D. Esc 关闭链路不受弹层开关影响 */
  const D = await page.eval(`(function(){try{
    HX.toneShow.closeDom(); HX.arcLight.closeDom(); HX.multiVoice.closeDom();
    return {none: !document.getElementById('hxToneShowOv') && !document.getElementById('hxArcLightOv') && !document.getElementById('hxMultiVoiceOv')};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 三弹层 closeDom 后节点移除干净", !D.err && D.none === true, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
