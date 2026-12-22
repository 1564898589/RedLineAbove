// 体验打磨第二批：指挥中心单位/折行/等高/趋势空态、股票走势图标签不重叠与首月不画巨烛、全球行情 390 KPI 换行
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 260));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  /* A. 指挥中心：GDP 统一走万亿/千亿/亿口径，数值列不折行，两栏不拉等高 */
  const A = await page.eval(`(function(){
    openScreen('command');
    var wrap=document.querySelector('.cmd-wrap'); if(!wrap)return {err:'no-wrap'};
    var kpis=[].slice.call(wrap.querySelectorAll('.cmd-kpi'));
    var gdpEl=kpis[0]?kpis[0].querySelector('b'):null;
    var gdpTxt=gdpEl?gdpEl.textContent:'';
    var rows=[].slice.call(wrap.querySelectorAll('.cmd-row .vv'));
    var wrapped=rows.filter(function(v){return getComputedStyle(v).whiteSpace!=='nowrap'||v.getBoundingClientRect().height>26;}).length;
    var col=getComputedStyle(wrap.querySelector('.cmd-2col')).alignItems;
    var vvTxt=rows.map(function(v){return v.textContent;});
    var bad=vvTxt.filter(function(t){return !/^[+-]?[0-9.]+ ?(万亿|千亿|亿|亿元|%|家)$/.test(t);}).length;
    var cards=[].slice.call(wrap.querySelectorAll('.cmd-card'));
    var rk=cards.filter(function(c){var h=c.querySelector('h3');return h&&h.textContent.indexOf('省级地区排行')>=0;})[0];
    var rkFirst=rk&&rk.querySelector('.cmd-row .vv')?rk.querySelector('.cmd-row .vv').textContent:'';
    var list=(G.juris&&G.juris.prov&&G.juris.prov.list||[]).filter(function(x){return x&&!x.isNation;});
    var mx=Math.max.apply(null,list.map(function(x){return +x.gdp||0;}));
    var rkExpect=mx>0?fmtGdp(mx):'';
    return {gdpTxt:gdpTxt, rows:rows.length, wrapped:wrapped, col:col, kpiN:kpis.length, bad:bad, sample:vvTxt.slice(0,3), rkFirst:rkFirst, rkExpect:rkExpect};
  })()`);
  chk(!A.err && /^[0-9.]+(万亿|千亿|亿)$/.test(A.gdpTxt) && A.wrapped === 0 && A.col === "start" && A.kpiN >= 8 && A.rows >= 8 && A.bad === 0,
    "指挥中心 GDP 走万亿/千亿口径、数值列单行不折行、两栏卡片不拉等高", A);
  chk(!A.err && A.rkExpect && A.rkFirst === A.rkExpect, "省级排行 GDP 与真实省账本同口径（万亿/千亿不错位）", {got:A.rkFirst, expect:A.rkExpect});

  /* B. 趋势空态：无快照时显示结构化虚线引导与已有快照数，而非单行小字 */
  const B = await page.eval(`(function(){
    var N=HX.news.ensure(G), keep=(N.hist||[]).slice();
    N.hist=[]; render();
    var e=document.querySelector('.cmd-spark-empty');
    var txt=e?e.textContent:'';
    var lines=e?e.querySelectorAll('svg line').length:0;
    N.hist=keep; render();
    return {has:!!e, txt:txt, lines:lines};
  })()`);
  chk(B.has && /推进一年后生成趋势/.test(B.txt) && /已有 0 个年度快照/.test(B.txt) && B.lines >= 1,
    "指挥中心趋势空态给出虚线与年度快照数引导", B);

  /* C. 股票综指走势图：刻度与最新值标签不重叠 */
  const C = await page.eval(`(function(){
    openScreen('stock');
    var svg=document.querySelector('.stk-chart svg');
    if(!svg)return {err:'no-svg'};
    var ts=[].slice.call(svg.querySelectorAll('text'));
    var rects=ts.map(function(t){var r=t.getBoundingClientRect();return {t:t.textContent,x:r.left,y:r.top,w:r.width,h:r.height};}).filter(function(r){return r.w>0&&r.h>0;});
    var ov=[];
    for(var i=0;i<rects.length;i++)for(var j=i+1;j<rects.length;j++){
      var a=rects[i],b=rects[j];
      var ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x), oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
      if(ox>1&&oy>1)ov.push(a.t+"|"+b.t);
    }
    return {n:rects.length, ov:ov.slice(0,4)};
  })()`);
  chk(!C.err && C.n >= 4 && C.ov.length === 0, "股票走势图刻度与最新值标签不重叠", C);

  /* D. 股票月 K：只有一个月时不画巨烛，列表与详情均给出等待态 */
  const D = await page.eval(`(function(){
    var S=HX.stock.ensure(G);
    var id=HX.stock.COMPANIES[0].id;
    var keepOhlc=S.ohlc[id]?S.ohlc[id].slice():null, keepFocus=S.focus;
    S.ohlc[id]=[[10,11,9.5,10.5,120]];
    S.focus=null; render();
    var mini=document.querySelector('.stk-mini');
    var miniTxt=mini?mini.textContent:'';
    HX.stock.openDetail(id);
    var wrap=document.querySelector('.stk-wrap');
    var empty=wrap?wrap.querySelector('.stk-empty'):null;
    var bigRect=wrap?wrap.querySelectorAll('.stk-chart svg rect').length:-1;
    var emptyTxt=empty?empty.textContent:'';
    S.focus=keepFocus||null;
    if(keepOhlc)S.ohlc[id]=keepOhlc;
    render();
    return {miniTxt:miniTxt, emptyTxt:emptyTxt, bigRect:bigRect};
  })()`);
  chk(/攒够两月/.test(D.miniTxt) && /攒够两个月/.test(D.emptyTxt) && D.bigRect <= 0,
    "股票仅一个月行情时显示等待态而非巨烛", D);

  /* E. 全球行情 390：脉冲 KPI 两列、字号收敛、不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width:390, height:844, deviceScaleFactor:1, mobile:true });
  const E = await page.eval(`(function(){
    openScreen('globe'); HX.globe.setTab('home');
    var g=document.querySelector('.screen.scr-globe'); if(!g)return {err:'no-globe'};
    var p=g.querySelector('.gl-pulse'); if(!p)return {err:'no-pulse'};
    var cols=getComputedStyle(p).gridTemplateColumns.split(' ').length;
    var b=p.querySelector('.gl-pulse-i b'); var cs=b?getComputedStyle(b):null;
    var items=[].slice.call(p.querySelectorAll('.gl-pulse-i'));
    var overflow=items.filter(function(it){return it.scrollWidth>it.clientWidth+1;}).length;
    return {cols:cols, fs:cs?cs.fontSize:'', ws:cs?cs.whiteSpace:'', overflow:overflow, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  chk(!E.err && E.cols === 2 && E.fs === "15px" && E.ws === "nowrap" && E.overflow === 0 && E.sw <= E.iw + 1,
    "390 像素下全球行情脉冲卡两列、字号收敛且不溢出", E);

  /* F. 指挥中心 390 无横向溢出 */
  const F = await page.eval(`(function(){
    openScreen('command');
    var wrap=document.querySelector('.cmd-wrap');
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, ok:!!wrap};
  })()`);
  chk(F.ok && F.sw <= F.iw + 1, "390 像素下指挥中心无横向溢出", F);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0,2));
  console.log("SUMMARY probe-uxpolish2 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
