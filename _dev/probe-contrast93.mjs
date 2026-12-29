import { writeFileSync } from "node:fs";
// 0.93.93 显字：浅色卡内四个入口按钮深字浅底高对比，顶栏深色 icon-btn 保持浅色字
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515107,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.multiVoice");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(o){o.remove();});return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.93';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='显字', lead:pn.lead.slice(-1), fx:k.fix||0, tn:k.tune||0, st:!!document.getElementById('hx-ts-09393')};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.93「显字」公告置顶且版本无关、fix/tune 分组与样式块齐备",
    !A.err && /^\d+\.\d+\.\d+$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.fx >= 2 && A.tn >= 1 && A.st, A);

  const B = await page.eval(`(function(){try{
    function lum(rgb){ var m = rgb.match(/\\d+(\\.\\d+)?/g).map(Number); return m.slice(0,3).map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}).reduce(function(a,c,i){return a+c*[0.2126,0.7152,0.0722][i];},0); }
    function ratio(c1,c2){ var l1=lum(c1), l2=lum(c2); if(l1<l2){var t=l1;l1=l2;l2=t;} return (l1+0.05)/(l2+0.05); }
    function infoOf(btn){ var cs = getComputedStyle(btn); var r = btn.getBoundingClientRect(); return {txt:btn.textContent.trim(), color:cs.color, bg:cs.backgroundColor, cr: Math.round(ratio(cs.color, cs.backgroundColor)*100)/100, cls:btn.className}; }
    HX.toneShow.actDom('make','meet');
    var host = document.createElement('div'); host.id = 'testHost93'; host.style.cssText='max-width:800px;margin:0 auto;background:#FBF9F4;padding:10px;position:fixed;left:0;top:0;z-index:999999;';
    host.innerHTML = HX.toneShow.logCardHtml(G);
    document.body.appendChild(host);
    var bs = Array.prototype.slice.call(host.querySelectorAll('button.icon-btn')).map(infoOf);
    // 顶栏深色 icon-btn 对照：保存按钮仍是浅色字
    var topBtn = Array.prototype.slice.call(document.querySelectorAll('button.icon-btn')).filter(function(b){return b.textContent.indexOf('保存')>=0 && !host.contains(b);})[0];
    var topColor = topBtn ? getComputedStyle(topBtn).color : null;
    return {n: bs.length, btns: bs, topColor: topColor, topLum: topColor ? lum(topColor) : 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 场面小卡/回看卡两个入口按钮对比度 ≥5（字色深、底浅），且顶栏「保存」按钮仍是深色顶栏浅色字（未误伤）",
    !B.err && B.n === 2 && B.btns.every(function(b){return b.cr >= 5 && b.cls.indexOf('ts-card-btn')>=0;}) && B.topColor && B.topLum > 0.5, B);

  const C = await page.eval(`(function(){try{
    function lum(rgb){ var m = rgb.match(/\\d+(\\.\\d+)?/g).map(Number); return m.slice(0,3).map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}).reduce(function(a,c,i){return a+c*[0.2126,0.7152,0.0722][i];},0); }
    function ratio(c1,c2){ var l1=lum(c1), l2=lum(c2); if(l1<l2){var t=l1;l1=l2;l2=t;} return (l1+0.05)/(l2+0.05); }
    function infoOf(btn){ var cs = getComputedStyle(btn); return {txt:btn.textContent.trim(), bg:cs.backgroundColor, cr: Math.round(ratio(cs.color, cs.backgroundColor)*100)/100, cls:btn.className}; }
    var MV = HX.multiVoice, M = MV.ensure(G);
    var fake = {id:'ev_fake_93', kind:'policy', kindName:'重大政策', title:'测试事件', ay:2000, m:1, newsId:'news_fake_93', voices:[], netFx:{petition:0,popularity:0,trust:0,integrity:0}};
    M.events.push(fake);
    var host = document.getElementById('testHost93');
    host.innerHTML = MV.eventHtml(fake) + MV.articleCardHtml(G, {id:'news_fake_93'});
    var bs = Array.prototype.slice.call(host.querySelectorAll('button.mv-card-btn')).map(infoOf);
    var foundArt = host.innerHTML.indexOf('展开四份完整自述') >= 0;
    // 真实点击「展开四份完整自述」应能打开弹层
    var btn = Array.prototype.slice.call(host.querySelectorAll('button.mv-card-btn')).filter(function(b){return b.textContent.indexOf('展开四份')>=0;})[0];
    btn.click();
    var opened = !!document.getElementById('hxMultiVoiceOv');
    if (opened) HX.multiVoice.closeDom();
    document.getElementById('testHost93').remove();
    return {n: bs.length, btns: bs, foundArt: foundArt, opened: opened};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 各说卡「看媒体主稿」「展开四份完整自述」对比度 ≥5、带 mv-card-btn，且点击「展开四份完整自述」真实打开各说弹层",
    !C.err && C.n === 2 && C.btns.every(function(b){return b.cr >= 5 && b.cls.indexOf('mv-card-btn')>=0;}) && C.foundArt && C.opened, C);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 150));
  const D = await page.eval(`(function(){try{
    HX.toneShow.openDom('meet');
    var ov = document.getElementById('hxToneShowOv');
    return {ovSW: ov.scrollWidth, winW: window.innerWidth};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 手机 390px 场面弹层无横向溢出", !D.err && D.ovSW <= D.winW + 1, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
