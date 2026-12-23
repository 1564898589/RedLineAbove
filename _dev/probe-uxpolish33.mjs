// 体验打磨第三十三批：全球经济界面暖纸卡片化重设计（吸顶栏/层级/对齐/明暗图表/390 单栏）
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
  await page.waitFor("G && G.intl && window.HX && HX.globe");
  await sleep(100);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){try{closeScreen();openScreen('globe');}catch(e){}return true;})()");
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-pulse') && document.querySelector('.gl-head')");
  await sleep(200);

  /* A. 首页整体：暖纸卡片、吸顶标题栏、四列 KPI、三列指数/榜单、五列板块 */
  const A = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    var wrap=s.querySelector('.gl-wrap'), head=s.querySelector('.gl-head');
    var pulse=s.querySelector('.gl-pulse'), p0=s.querySelector('.gl-pulse-i');
    var idx=s.querySelector('.gl-idxgrid'), idx0=s.querySelector('.gl-idx');
    var sec=s.querySelector('.gl-secgrid'), sec0=s.querySelector('.gl-sector');
    var g3=s.querySelector('.gl-grid3');
    var sp=idx0?idx0.querySelector('.gl-spark'):null;
    function cols(el){return getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length;}
    var cs=getComputedStyle(p0||wrap), ics=getComputedStyle(idx0||wrap), scs=getComputedStyle(sec0||wrap);
    return {wrapMax:getComputedStyle(wrap).maxWidth, wrapPadL:parseFloat(getComputedStyle(wrap).paddingLeft),
      headPos:getComputedStyle(head).position, headBg:getComputedStyle(head).backgroundColor,
      pCols:cols(pulse), pBold:p0?parseFloat(getComputedStyle(p0.querySelector('b')).fontSize):0,
      iCols:cols(idx), sCols:cols(sec), g3Cols:g3?cols(g3):0, g3kids:g3?g3.children.length:0,
      cBg:cs.backgroundColor, cBw:parseFloat(cs.borderTopWidth), cRad:parseFloat(cs.borderTopLeftRadius||cs.borderRadius), cSh:cs.boxShadow!=='none',
      iBg:ics.backgroundColor, iBw:parseFloat(ics.borderTopWidth), iSh:ics.boxShadow!=='none',
      sBg:scs.backgroundColor, sBw:parseFloat(scs.borderTopWidth),
      nPulse:s.querySelectorAll('.gl-pulse-i').length, nIdx:s.querySelectorAll('.gl-idx').length,
      nSec:s.querySelectorAll('.gl-sector').length, nNews:s.querySelectorAll('.gl-news .gl-newsi').length,
      sparkArea:!!(sp&&sp.querySelector('polygon')), sparkLine:!!(sp&&sp.querySelector('line')),
      pTxt:(p0||{}).textContent||'', headTxt:(head||{}).textContent||'', sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!A.err && A.wrapMax === "1180px" && A.wrapPadL >= 14 && A.headPos === "sticky"
    && A.headBg.indexOf("244, 240, 230") >= 0 && A.pCols === 4 && A.pBold >= 19 && A.iCols === 3
    && A.sCols === 5 && A.g3Cols === 3 && A.g3kids === 3 && A.nPulse === 8 && A.nIdx === 9
    && A.nSec === 10 && A.nNews >= 1 && A.sparkArea && A.sparkLine
    && A.cBw >= 1 && A.cRad >= 10 && A.cSh && A.iBw >= 1 && A.iSh && A.sBw >= 1
    && A.cBg !== 'rgba(0, 0, 0, 0)' && A.iBg !== 'rgba(0, 0, 0, 0)' && A.sBg !== 'rgba(0, 0, 0, 0)' && A.sw <= A.iw + 1,
    "首页暖纸卡片、4/3/5 列栅格与顶部吸顶栏", A);

  /* B. 滚动后标题栏吸附在容器顶部 */
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=420;}catch(e){}return true;})()");
  await sleep(160);
  const B = await page.eval(`(function(){try{
    var scr=document.querySelector('.screen'), head=scr.querySelector('.gl-head');
    var sr=scr.getBoundingClientRect(), hr=head.getBoundingClientRect(), cs=getComputedStyle(head);
    return {st:scr.scrollTop, gap:Math.round(hr.top-sr.top), pos:cs.position, bg:cs.backgroundColor, z:cs.zIndex};
  }catch(e){return {err:String(e)}}})()`);
  chk(!B.err && B.st >= 400 && B.pos === "sticky" && Math.abs(B.gap) <= 2 && B.bg.indexOf("244, 240, 230") >= 0 && parseInt(B.z, 10) >= 5,
    "滚动 420px 标题栏贴顶吸住且不透明", B);
  await page.eval("(function(){try{var scr=document.querySelector('.screen');scr.scrollTop=0;}catch(e){}return true;})()");
  await sleep(100);

  /* C. 全球个股：筛选条卡片化 + 本土代码标签 + 四列卡片 + 左对齐价格行 */
  await page.eval("(function(){try{HX.globe.setTab('firms');}catch(e){}return true;})()");
  await sleep(180);
  const C = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    var f=s.querySelector('.gl-filter'), fg=s.querySelector('.gl-firmgrid'), f0=s.querySelector('.gl-firm');
    var code=f0?f0.querySelector('.gl-code'):null;
    var cols=getComputedStyle(fg).gridTemplateColumns.split(' ').filter(Boolean).length;
    var fx=getComputedStyle(f);
    return {cols:cols, n:s.querySelectorAll('.gl-firm').length, code:(code||{}).textContent||'',
      fBg:fx.backgroundColor, fBw:parseFloat(fx.borderTopWidth), fRad:parseFloat(fx.borderTopLeftRadius||fx.borderRadius),
      cBg:getComputedStyle(f0).backgroundColor, cBw:parseFloat(getComputedStyle(f0).borderTopWidth),
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!C.err && C.cols === 4 && C.n >= 40 && /^代码 /.test(C.code) && C.fBw >= 1 && C.fRad >= 8 && C.cBw >= 1
    && C.cBg !== "rgba(0, 0, 0, 0)" && C.sw <= C.iw + 1,
    "全球个股筛选条卡片、代码前缀与四列卡片", C);

  /* D. 宏观页：对照表表头与数据网格对齐（9 列），条形图单根不过宽 */
  await page.eval("(function(){try{HX.globe.setTab('macro');}catch(e){}return true;})()");
  await sleep(180);
  const D = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    var head=s.querySelector('.gl-mhead'), r0=s.querySelector('.gl-mrow.gl-row');
    var wrap=s.querySelector('.gl-mtbl-wrap');
    var hcs=head?getComputedStyle(head):null, rcs=r0?getComputedStyle(r0):null;
    var hcols=hcs?hcs.gridTemplateColumns.split(' ').filter(Boolean).length:0;
    var rcols=rcs?rcs.gridTemplateColumns.split(' ').filter(Boolean).length:0;
    var hx=head?[].slice.call(head.children).map(function(c){return Math.round(c.getBoundingClientRect().left);}):[];
    var rx=r0?[].slice.call(r0.children).map(function(c){return Math.round(c.getBoundingClientRect().left);}):[];
    var diffs=[]; for(var i=0;i<Math.min(hx.length,rx.length);i++)diffs.push(Math.abs(hx[i]-rx[i]));
    var rows=s.querySelectorAll('.gl-mtbl .gl-mrow').length;
    var rowsData=s.querySelectorAll('.gl-mrow.gl-row').length;
    var lastRow=s.querySelectorAll('.gl-chartrow'); var flowSvg=lastRow.length?lastRow[lastRow.length-1].querySelector('svg'):null;
    var rects=flowSvg?flowSvg.querySelectorAll('rect'):[];
    var maxW=0; for(var j=0;j<rects.length;j++)maxW=Math.max(maxW,parseFloat(rects[j].getAttribute('width'))||0);
    return {head:!!head, hDisplay:hcs?hcs.display:'', rDisplay:rcs?rcs.display:'', hcols:hcols, rcols:rcols,
      maxDiff:Math.max.apply(null,diffs.concat([0])), rows:rows, rowsData:rowsData,
      wrapOx:wrap?getComputedStyle(wrap).overflowX:'', charts:s.querySelectorAll('.gl-chartrow .gl-spark, .gl-chartrow svg').length,
      maxBarW:maxW, nBars:rects.length, headHasRow:!!s.querySelector('.gl-mhead.gl-row'),
      inv:s.querySelectorAll('.gl-invgrid .gl-card').length, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!D.err && D.head && D.hDisplay === "grid" && D.rDisplay === "grid" && D.hcols === 9 && D.rcols === 9
    && D.maxDiff <= 2 && D.rows >= 34 && D.rowsData >= 34 && !D.headHasRow && D.wrapOx === "auto"
    && D.charts >= 5 && D.maxBarW <= 16.5 && D.inv === 5 && D.sw <= D.iw + 1,
    "宏观对照表 9 列网格对齐且流量条形宽度受控", D);

  /* E. 详情页：两栏布局（主区 + 粘性交易台）、明色 K 线、指标与事件 */
  await page.eval(`(function(){try{
    HX.globe.setTab('home');
    var fs=HX.globe.firms(G).filter(function(x){return x.listed&&x.status==='active';});
    if(fs.length)HX.globe.openDetail(fs[0].id);
  }catch(e){}return true;})()`);
  await page.waitFor("document.querySelector('.screen.scr-globe .gl-kline') && document.querySelector('.gl-trade')");
  await sleep(200);
  const E = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    var dl=s.querySelector('.gl-dlayout'), side=s.querySelector('.gl-dside'), main=s.querySelector('.gl-dmain');
    var svg=s.querySelector('.gl-kline'), leg=s.querySelector('.gl-chartleg');
    var trade=s.querySelector('.gl-trade');
    var firstLine=svg?svg.querySelector('line'):null;
    var candle=svg?svg.querySelector('rect[data-o]'):null;
    var kbg=svg?getComputedStyle(svg).backgroundColor:'';
    var kb=svg?svg.getBoundingClientRect():null;
    var cols=dl?getComputedStyle(dl).gridTemplateColumns.split(' ').filter(Boolean).length:0;
    var lines=firstLine?firstLine.getAttribute('stroke'):'';
    var cf=candle?candle.getAttribute('fill'):'';
    return {cols:cols, sidePos:side?getComputedStyle(side).position:'', mainW:main?Math.round(main.getBoundingClientRect().width):0,
      sideW:side?Math.round(side.getBoundingClientRect().width):0,
      tradeInSide:!!(side&&side.querySelector('.gl-trade')), trows:trade?trade.querySelectorAll('.gl-trow').length:0,
      buy:!!s.querySelector('#gl-buy'), sell:!!s.querySelector('#gl-sell'), own:(trade?trade.querySelector('.gl-own').textContent:''),
      kbg:kbg, kw:kb?Math.round(kb.width):0, candles:svg?svg.querySelectorAll('rect[data-o]').length:0,
      mas:svg?svg.querySelectorAll('polyline[data-ma]').length:0, evm:svg?svg.querySelectorAll('.gl-evm').length:0,
      leg:(leg||{}).textContent||'', gridStroke:lines, candleFill:cf,
      ind:s.querySelectorAll('.gl-indgrid .gl-ind').length, kv:s.querySelectorAll('.gl-kv2').length,
      fin:!!s.querySelector('.gl-fin'), evts:s.querySelectorAll('.gl-evtlist .gl-evte').length,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E.err && E.cols === 2 && E.sidePos === "sticky" && E.mainW > 550 && E.sideW >= 240 && E.tradeInSide
    && E.trows === 2 && E.buy && E.sell && /持有 \d+ 股/.test(E.own) && E.candles > 10 && E.mas === 4 && E.evm >= 1
    && /MA5/.test(E.leg) && /MA60/.test(E.leg) && E.ind === 16 && E.kv >= 10 && E.fin && E.evts >= 1
    && (E.gridStroke === "#E3DCCB" || E.gridStroke === "#B8AD94") && /#B03A2E|#2F6B52/i.test(E.candleFill)
    && E.kw > 500 && E.sw <= E.iw + 1,
    "详情页两栏主区+粘性交易台与明色 K 线", E);
  const E2 = await page.eval(`(function(){try{
    var svg=document.querySelector('.screen.scr-globe .gl-kline');
    var m=(getComputedStyle(svg).backgroundColor||'').match(/[0-9]+/g)||[];
    var sum=(parseInt(m[0]||0,10)+parseInt(m[1]||0,10)+parseInt(m[2]||0,10));
    return {kbg:getComputedStyle(svg).backgroundColor, sum:sum};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E2.err && E2.sum > 600, "K 线图为暖纸明底而非深色遗留", E2);

  /* F. 390 窄屏：单栏、KPI 2 列 15px 不溢出、详情与宏观表容器滚动不撑宽文档 */
  await page.eval("(function(){try{HX.globe.setTab('home');}catch(e){}return true;})()");
  await sleep(120);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(220);
  const F1 = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    function cols(el){return getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length;}
    var p=s.querySelector('.gl-pulse'), pb=p.querySelector('.gl-pulse-i b');
    var pcs=getComputedStyle(pb);
    return {pCols:cols(p), pbFs:pcs.fontSize, pbWs:pcs.whiteSpace,
      iCols:cols(s.querySelector('.gl-idxgrid')), secCols:cols(s.querySelector('.gl-secgrid')),
      secH:getComputedStyle(s.querySelector('.gl-sec-h')).flexDirection,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!F1.err && F1.pCols === 2 && F1.pbFs === "15px" && F1.pbWs === "nowrap" && F1.iCols === 1 && F1.secCols === 2
    && F1.secH === "column" && F1.sw <= F1.iw + 1,
    "390 首页 KPI 2列15px、指数/板块单栏两列且无溢出", F1);

  await page.eval("(function(){try{HX.globe.setTab('macro');}catch(e){}return true;})()");
  await sleep(180);
  const F2 = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    var wrap=s.querySelector('.gl-mtbl-wrap'), tbl=s.querySelector('.gl-mtbl');
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth,
      wrapOx:getComputedStyle(wrap).overflowX, wrapSw:wrap.scrollWidth, wrapCw:wrap.clientWidth, tblW:Math.round(tbl.getBoundingClientRect().width)};
  }catch(e){return {err:String(e)}}})()`);
  chk(!F2.err && F2.wrapOx === "auto" && F2.tblW >= 700 && F2.sw <= F2.iw + 1, "390 宏观对照表在容器内横向滚动不撑宽页面", F2);

  await page.eval(`(function(){try{
    HX.globe.setTab('home');
    var fs=HX.globe.firms(G).filter(function(x){return x.listed&&x.status==='active';});
    if(fs.length)HX.globe.openDetail(fs[0].id);
  }catch(e){}return true;})()`);
  await sleep(200);
  const F3 = await page.eval(`(function(){try{
    var s=document.querySelector('.screen.scr-globe');
    var dl=s.querySelector('.gl-dlayout'), side=s.querySelector('.gl-dside'), svg=s.querySelector('.gl-kline');
    var cols=getComputedStyle(dl).gridTemplateColumns.split(' ').filter(Boolean).length;
    var kb=svg?svg.getBoundingClientRect():null;
    var trade=s.querySelector('.gl-trade');
    var tb=trade?trade.getBoundingClientRect():null;
    var q=s.querySelector('.gl-dquote');
    return {cols:cols, sidePos:getComputedStyle(side).position, kw:kb?Math.round(kb.width):0,
      dqDir:q?getComputedStyle(q).flexDirection:'', tradeW:tb?Math.round(tb.width):0,
      trowWrap:trade?getComputedStyle(trade.querySelector('.gl-trow')).flexWrap:'',
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  }catch(e){return {err:String(e)}}})()`);
  chk(!F3.err && F3.cols === 1 && F3.sidePos === "static" && F3.kw > 240 && F3.kw <= 390 && F3.dqDir === "column"
    && F3.tradeW <= 390 && F3.trowWrap === "wrap" && F3.sw <= F3.iw + 1,
    "390 详情页单栏、交易台自适应且无横向溢出", F3);

  await page.send("Emulation.clearDeviceMetricsOverride");
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish33 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
