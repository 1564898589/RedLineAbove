// 体验打磨第三十二批：全国地图 HUD 随页面滚动保持在吸顶标题栏下方可见
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 800));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(80);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 620, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){try{closeScreen();G.mapSel=null;G.screen='map';render();}catch(e){}return true;})()");
  await page.waitFor("document.getElementById('mp-map-svg') && document.getElementById('mp-hud') && document.querySelector('.screen')");
  await sleep(200);

  const m0 = await page.eval(`(function(){try{
    var scr=document.querySelector('.screen');
    var head=scr.querySelector('.screen-top');
    var wrap=document.getElementById('mp-hud').parentNode;
    return {scrollable:scr.scrollHeight-scr.clientHeight, headBottom:head.getBoundingClientRect().bottom,
      wrapTop:wrap.getBoundingClientRect().top, wrapH:wrap.getBoundingClientRect().height,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!m0.err && m0.scrollable > 200 && m0.wrapH > 300 && m0.sw <= m0.iw + 1, "地图页可滚动且无横向溢出", m0);

  /* 悬停省份显示 HUD，记录未滚动时的位置 */
  await page.eval("(function(){try{mpSetHover('P06');}catch(e){}return true;})()");
  await sleep(120);
  const A = await page.eval(`(function(){try{
    var hud=document.getElementById('mp-hud');
    var head=document.querySelector('.screen .screen-top');
    var wrap=hud.parentNode;
    var hr=hud.getBoundingClientRect(), hdr=head.getBoundingClientRect(), wr=wrap.getBoundingClientRect();
    return {on:hud.classList.contains('on'), top:Math.round(hr.top), bottom:Math.round(hr.bottom), h:Math.round(hr.height),
      headBottom:Math.round(hdr.bottom), wrapTop:Math.round(wr.top), wrapBottom:Math.round(wr.bottom),
      vis:getComputedStyle(hud).visibility, txt:(hud.textContent||'').slice(0,40)};
  }catch(e){return {err:String(e)}}})()`);
  chk(!A.err && A.on && A.vis !== "hidden" && A.h > 60 && A.top >= A.headBottom && A.top < A.wrapTop + 40 && A.bottom <= A.wrapBottom,
    "悬停 HUD 初始显示在标题栏下方地图内", A);

  /* 滚动 220px：HUD 跟随到吸顶标题栏下方，不被遮挡 */
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=220;}catch(e){}return true;})()");
  await sleep(160);
  const B = await page.eval(`(function(){try{
    var hud=document.getElementById('mp-hud');
    var head=document.querySelector('.screen .screen-top');
    var wrap=hud.parentNode;
    var hr=hud.getBoundingClientRect(), hdr=head.getBoundingClientRect(), wr=wrap.getBoundingClientRect();
    var cs=getComputedStyle(hud);
    return {scrollTop:document.querySelector('.screen').scrollTop, top:Math.round(hr.top), bottom:Math.round(hr.bottom),
      headBottom:Math.round(hdr.bottom), wrapTop:Math.round(wr.top), wrapBottom:Math.round(wr.bottom),
      vis:cs.visibility, opacity:parseFloat(cs.opacity), on:hud.classList.contains('on'), inlineTop:hud.style.top};
  }catch(e){return {err:String(e)}}})()`);
  chk(!B.err && B.scrollTop >= 200 && B.on && B.vis !== "hidden" && B.opacity > 0.8
    && B.top >= B.headBottom + 4 && B.top <= B.headBottom + 24 && B.top < A.top - 100 && B.bottom <= B.wrapBottom,
    "滚动 220px 后 HUD 下移到吸顶标题栏下方且仍在地图内", { A, B });

  /* 悬停换一个省，HUD 内容变化后仍保持在标题栏下方 */
  await page.eval("(function(){try{mpSetHover('P01');}catch(e){}return true;})()");
  await sleep(120);
  const C = await page.eval(`(function(){try{
    var hud=document.getElementById('mp-hud');
    var head=document.querySelector('.screen .screen-top');
    var hr=hud.getBoundingClientRect(), hdr=head.getBoundingClientRect();
    return {top:Math.round(hr.top), headBottom:Math.round(hdr.bottom), vis:getComputedStyle(hud).visibility,
      txt:(hud.textContent||'').slice(0,30)};
  }catch(e){return {err:String(e)}}})()`);
  chk(!C.err && C.vis !== "hidden" && C.top >= C.headBottom + 4 && C.top <= C.headBottom + 24, "滚动后切换悬停省份 HUD 仍贴标题栏下方", C);

  /* 滚到底：不压在标题栏上（隐藏或仍在标题栏下） */
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=scr.scrollHeight;}catch(e){}return true;})()");
  await sleep(160);
  const D = await page.eval(`(function(){try{
    var hud=document.getElementById('mp-hud');
    var head=document.querySelector('.screen .screen-top');
    var hr=hud.getBoundingClientRect(), hdr=head.getBoundingClientRect();
    return {scrollTop:document.querySelector('.screen').scrollTop, top:Math.round(hr.top), bottom:Math.round(hr.bottom),
      headBottom:Math.round(hdr.bottom), vis:getComputedStyle(hud).visibility};
  }catch(e){return {err:String(e)}}})()`);
  const sD = await page.eval("(function(){try{return document.querySelector('.screen').scrollHeight-document.querySelector('.screen').clientHeight;}catch(e){return 0;}})()");
  chk(!D.err && D.scrollTop > sD - 5 && (D.vis === "hidden" || D.top >= D.headBottom + 4 || D.bottom <= D.headBottom),
    "滚到页面底部 HUD 不压在标题栏上", D);

  /* 滚回顶部：HUD 恢复原位可见 */
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=0;}catch(e){}return true;})()");
  await sleep(160);
  const E = await page.eval(`(function(){try{
    var hud=document.getElementById('mp-hud');
    var hr=hud.getBoundingClientRect();
    return {top:Math.round(hr.top), vis:getComputedStyle(hud).visibility, on:hud.classList.contains('on')};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E.err && E.on && E.vis !== "hidden" && Math.abs(E.top - A.top) <= 4, "滚回顶部 HUD 恢复初始位置", { A: A.top, E });

  /* 390 窄屏：滚动后仍贴标题栏下方且无横向溢出 */
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=0;}catch(e){}return true;})()");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 560, deviceScaleFactor: 1, mobile: true });
  await sleep(200);
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=320;}catch(e){}return true;})()");
  await sleep(160);
  const F = await page.eval(`(function(){try{
    var hud=document.getElementById('mp-hud');
    var head=document.querySelector('.screen .screen-top');
    var hr=hud.getBoundingClientRect(), hdr=head.getBoundingClientRect();
    return {scrollTop:document.querySelector('.screen').scrollTop, top:Math.round(hr.top), left:Math.round(hr.left),
      width:Math.round(hr.width), headBottom:Math.round(hdr.bottom), wrapTop:Math.round(hud.parentNode.getBoundingClientRect().top),
      vis:getComputedStyle(hud).visibility, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!F.err && F.scrollTop > 300 && F.wrapTop < F.headBottom && F.vis !== "hidden" && F.top >= F.headBottom + 4 && F.top <= F.headBottom + 24
    && F.left >= 4 && F.left + F.width <= 390 && F.sw <= F.iw + 1,
    "390 窄屏滚动后 HUD 仍贴标题栏下方且不溢出", F);
  await page.send("Emulation.clearDeviceMetricsOverride");

  /* G. 贴底过渡带扫描：任意可见位置都不得被吸顶标题栏遮挡或越出地图（ia34 修复回归） */
  const sizes = [{ w: 1280, h: 700, m: false }, { w: 900, h: 500, m: false }, { w: 390, h: 700, m: true }];
  let bandBad = [], bandSamples = 0;
  for (const sz of sizes) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: sz.w, height: sz.h, deviceScaleFactor: 1, mobile: sz.m });
    await sleep(220);
    await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=0;mpSetHover('P01');mpSetHover('P06');}catch(e){}return true;})()");
    await sleep(140);
    const maxSt = await page.eval("(function(){try{var s=document.querySelector('.screen');return Math.max(0,s.scrollHeight-s.clientHeight);}catch(e){return 0;}})()");
    const start = Math.max(0, maxSt - 320);
    for (let st = start; st <= maxSt; st += 20) {
      await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=" + st + ";}catch(e){}return true;})()");
      await sleep(45);
      const r = await page.eval(`(function(){try{
        var hud=document.getElementById('mp-hud'), head=document.querySelector('.screen .screen-top'), svg=document.getElementById('mp-map-svg');
        if(!hud||!head||!svg)return {skip:true};
        var hr=hud.getBoundingClientRect(), hb=head.getBoundingClientRect().bottom, sb=svg.getBoundingClientRect().bottom;
        return {st:Math.round(document.querySelector('.screen').scrollTop), vis:getComputedStyle(hud).visibility,
          top:Math.round(hr.top), bottom:Math.round(hr.bottom), hb:Math.round(hb), sb:Math.round(sb)};
      }catch(e){return {err:String(e)}}})()`);
      if (r.skip || r.err) { bandBad.push({ sz: sz.w + "x" + sz.h, st: st, err: r.err || "skip" }); continue; }
      bandSamples++;
      if (r.vis !== "hidden") {
        if (r.top < r.hb + 4) bandBad.push({ sz: sz.w + "x" + sz.h, r: r, why: "above-header" });
      }
    }
  }
  chk(bandBad.length === 0 && bandSamples >= 30, "贴底过渡带任意可见位置不压标题栏", { bandSamples, bandBad: bandBad.slice(0, 5) });

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish32 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
