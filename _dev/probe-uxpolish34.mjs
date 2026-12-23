// 体验打磨第三十四批：跨模块版式补齐（新闻首屏卡片填空、时间轴 8 卡均衡、战火家户空态卡、直播单卡横排）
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
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* A. 新闻首屏：左侧主卡图片撑满剩余高度，卡片内不出现大片空白 */
  await page.eval("(function(){try{closeScreen();G.screen='news';render();}catch(e){}return true;})()");
  await sleep(280);
  const A = await page.eval(`(function(){try{
    var hero=document.querySelector('.nws-hero'); if(!hero)return {err:'no-hero'};
    var c=hero.querySelector('.nws-card'), pic=c.querySelector('.nws-pic'), body=c.querySelector('.nws-body');
    var cr=c.getBoundingClientRect(), pr=pic.getBoundingClientRect(), br=body.getBoundingClientRect();
    var cards=hero.querySelectorAll('.nws-card');
    return {n:cards.length, cardH:Math.round(cr.height), picH:Math.round(pr.height),
      gap:Math.round(cr.bottom-br.bottom), picW:Math.round(pr.width),
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!A.err && A.n >= 3 && A.gap <= 2 && A.picH >= 280 && A.picW > 400 && A.sw <= A.iw + 1,
    "新闻首屏主卡图片撑满且底部无空白", A);

  /* B. 时间轴统计 8 卡等宽均衡（桌面 8 列一行，无孤立尾卡） */
  await page.eval("(function(){try{closeScreen();G.screen='timeline';render();}catch(e){}return true;})()");
  await sleep(180);
  const B = await page.eval(`(function(){try{
    var grid=document.querySelector('.tl-stats'); if(!grid)return {err:'no-stats'};
    var ks=[].slice.call(grid.querySelectorAll('.tl-stat'));
    var tops={}; ks.forEach(function(k){var t=Math.round(k.getBoundingClientRect().top); tops[t]=(tops[t]||0)+1;});
    var cols=getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
    var rows=Object.keys(tops).length, counts=Object.values(tops);
    var minW=Math.min.apply(null, ks.map(function(k){return k.getBoundingClientRect().width;}));
    return {n:ks.length, cols:cols, rows:rows, counts:counts, minW:Math.round(minW),
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!B.err && B.n === 8 && B.cols === 8 && B.rows === 1 && B.minW >= 95 && B.sw <= B.iw + 1,
    "时间轴 8 张统计卡单行均衡无孤卡", B);

  /* C. 战火家户空态：提示收进暖纸卡片 */
  await page.eval("(function(){try{closeScreen();G.screen='warhome';render();}catch(e){}return true;})()");
  await sleep(180);
  const C = await page.eval(`(function(){try{
    var e=document.querySelector('.wh-empty'); if(!e)return {err:'no-empty'};
    var cs=getComputedStyle(e), r=e.getBoundingClientRect();
    return {bw:parseFloat(cs.borderTopWidth), rad:parseFloat(cs.borderTopLeftRadius), bg:cs.backgroundColor,
      padL:parseFloat(cs.paddingLeft), w:Math.round(r.width), txt:(e.textContent||'').slice(0,20)};
  }catch(e){return {err:String(e)}}})()`);
  chk(!C.err && C.bw >= 1 && C.rad >= 10 && C.bg !== 'rgba(0, 0, 0, 0)' && C.padL >= 16 && C.w > 700 && C.txt.length > 4,
    "战火家户空态提示卡片化", C);

  /* D. 现场直播：仅 1 场时单卡横排占满整行，窄屏回落纵向 */
  await page.eval("(function(){try{closeScreen();openScreen('live');}catch(e){}return true;})()");
  await sleep(220);
  const D = await page.eval(`(function(){try{
    var grid=document.querySelector('.lv-cards'); if(!grid)return {err:'no-cards'};
    var card=grid.querySelector('.lv-card'); if(!card)return {err:'no-card'};
    var n=grid.querySelectorAll('.lv-card').length;
    var cs=getComputedStyle(card), thumb=card.querySelector('.lv-thumb');
    return {n:n, disp:cs.display, cardW:Math.round(card.getBoundingClientRect().width),
      thumbW:thumb?Math.round(thumb.getBoundingClientRect().width):0,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!D.err && D.n === 1 && D.disp === 'grid' && D.cardW >= 900 && D.thumbW >= 180 && D.thumbW <= 220 && D.sw <= D.iw + 1,
    "直播单卡横排占满整行", D);

  /* E. 390 窄屏：新闻主卡回落纵排、时间轴 2 列、直播单卡纵排、无溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){try{closeScreen();G.screen='news';render();}catch(e){}return true;})()");
  await sleep(220);
  const E1 = await page.eval(`(function(){try{
    var c=document.querySelector('.nws-hero .nws-card'), pic=c.querySelector('.nws-pic');
    return {row:getComputedStyle(c).gridRowStart, picH:Math.round(pic.getBoundingClientRect().height),
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E1.err && (E1.row === 'auto' || E1.row === '1') && E1.picH >= 180 && E1.picH <= 220 && E1.sw <= E1.iw + 1,
    "390 新闻主卡回落纵排不参与跨行", E1);

  await page.eval("(function(){try{closeScreen();G.screen='timeline';render();}catch(e){}return true;})()");
  await sleep(180);
  const E2 = await page.eval(`(function(){try{
    var grid=document.querySelector('.tl-stats');
    return {cols:getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E2.err && E2.cols === 2 && E2.sw <= E2.iw + 1, "390 时间轴统计 2 列且无溢出", E2);

  await page.eval("(function(){try{closeScreen();openScreen('live');}catch(e){}return true;})()");
  await sleep(220);
  const E3 = await page.eval(`(function(){try{
    var card=document.querySelector('.lv-card'); var thumb=card.querySelector('.lv-thumb');
    return {disp:getComputedStyle(card).display, thumbH:thumb?Math.round(thumb.getBoundingClientRect().height):0,
      cardW:Math.round(card.getBoundingClientRect().width), sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E3.err && E3.disp === 'block' && E3.thumbH >= 70 && E3.thumbH <= 100 && E3.cardW <= 390 && E3.sw <= E3.iw + 1,
    "390 直播单卡回落纵排且不溢出", E3);

  await page.send("Emulation.clearDeviceMetricsOverride");
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish34 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
