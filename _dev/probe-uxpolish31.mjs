// 体验打磨第三十一批：股市界面重设计（行情总览 hero / 板块筛选与排序 / 行情板 / 看盘页交易台与预估）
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
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){try{closeScreen();openScreen('stock');}catch(e){}return true;})()");
  await sleep(200);

  /* A. 列表行情总览：大字综指、涨跌家数分布条、板块与排序 chip、10 行行情板 */
  const A = await page.eval(`(function(){try{
    var w=document.querySelector('.stk-wrap');
    var hero=w.querySelector('.stk-hero');
    var idx=hero?hero.querySelector('.stk-hero-v b'):null;
    var bar=hero?hero.querySelectorAll('.stk-bbar i'):[];
    var chips=w.querySelectorAll('.stk-chip');
    var rows=w.querySelectorAll('.stk-board .stk-row');
    var spark=rows[0]?rows[0].querySelector('.stk-spark svg'):null;
    var mets=rows[0]?rows[0].querySelectorAll('.stk-metrics span'):[];
    return {hero:!!hero, idx:idx?idx.textContent:'', idxFs:idx?parseFloat(getComputedStyle(idx).fontSize):0,
      bar:bar.length, chips:chips.length, onChip:w.querySelectorAll('.stk-chip.on').length,
      rows:rows.length, spark:!!spark, mets:mets.length,
      txt:hero?hero.textContent:''};
  }catch(e){return {err:String(e)}}})()`);
  chk(!A.err && A.hero && /^\d+\.\d$/.test(A.idx) && A.idxFs >= 30 && A.bar === 3 && A.chips >= 15 && A.onChip >= 2 && A.rows === 10 && A.spark && A.mets === 4 && /上涨/.test(A.txt) && /下跌/.test(A.txt) && /总市值/.test(A.txt),
    "列表行情总览与 10 行行情板渲染完整", A);

  /* B. 点击板块 chip 筛选只留该板块，再点全部恢复 10 只 */
  const B = await page.eval(`(function(){try{
    var chips=document.querySelectorAll('.stk-chip');
    var pick=null;
    for(var i=0;i<chips.length;i++){if((chips[i].textContent||'').trim()==='电子科技'){pick=chips[i];break;}}
    if(!pick)return {err:'no-chip'};
    pick.click();
    var n1=document.querySelectorAll('.stk-board .stk-row').length;
    var t1=document.querySelector('.stk-board').textContent||'';
    var allBtn=null,cs=document.querySelectorAll('.stk-chip');
    for(var j=0;j<cs.length;j++){if((cs[j].textContent||'').trim()==='全部'){allBtn=cs[j];break;}}
    allBtn.click();
    var n2=document.querySelectorAll('.stk-board .stk-row').length;
    return {n1:n1, has:n1>0&&t1.indexOf('云屏科技')>=0, n2:n2};
  }catch(e){return {err:String(e)}}})()`);
  chk(!B.err && B.has && B.n1 === 1 && B.n2 === 10, "板块筛选与恢复全部", B);

  /* C. 点击排序 chip：现价降序、名称升序 */
  const C = await page.eval(`(function(){try{
    function clickSort(label){
      var cs=document.querySelectorAll('.stk-chip');
      for(var i=0;i<cs.length;i++){if((cs[i].textContent||'').trim()===label){cs[i].click();return true;}}
      return false;
    }
    var ok1=clickSort('现价');
    var xs=[].slice.call(document.querySelectorAll('.stk-row .stk-quote .stk-px')).map(function(e){return parseFloat(e.textContent)||0;});
    var desc=true;for(var i=1;i<xs.length;i++)if(xs[i]>xs[i-1])desc=false;
    var ok2=clickSort('名称');
    var ns=[].slice.call(document.querySelectorAll('.stk-row .stk-name')).map(function(e){return (e.textContent||'').trim();});
    var asc=true;for(var j=1;j<ns.length;j++)if(ns[j]<ns[j-1])asc=false;
    var ok3=clickSort('涨幅');
    return {ok1:ok1,desc:desc,n:xs.length,ok2:ok2,asc:asc,ok3:ok3};
  }catch(e){return {err:String(e)}}})()`);
  chk(!C.err && C.ok1 && C.ok2 && C.ok3 && C.desc && C.asc && C.n === 10, "排序现价降序与名称升序", C);

  /* D. 看盘页两栏与交易台：持仓卡、快捷股数、预估实时更新 */
  const D = await page.eval(`(function(){try{
    HX.stock.openDetail('DZ01');
    var tk=document.querySelector('.stk-ticket');
    var inp=document.getElementById('stq_DZ01');
    var est=document.getElementById('ste_DZ01');
    var qbs=tk?tk.querySelectorAll('.stk-qbtn'):[];
    var e0=est?est.textContent:'';
    if(qbs.length<4)return {err:'no-qbtns',n:qbs.length};
    qbs[1].click();
    var v500=inp.value, e1=est.textContent;
    qbs[3].click();
    var vAll=parseInt(inp.value,10), eAll=est.textContent;
    inp.value='300';
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    var e300=est.textContent;
    return {tk:!!tk, pos:!!tk.querySelector('.stk-pos'), qbs:qbs.length, e0:e0, v500:v500, e1:e1, vAll:vAll, eAll:eAll, e300:e300,
      aside:!!document.querySelector('.stk-aside'), chart:document.querySelectorAll('.stk-dmain .stk-chart').length};
  }catch(e){return {err:String(e)}}})()`);
  chk(!D.err && D.tk && D.pos && D.qbs >= 4 && D.aside && D.chart === 1
    && /买 100 股 ¥/.test(D.e0) && D.v500 === "500" && /买 500 股 ¥/.test(D.e1)
    && D.vAll >= 100 && D.vAll % 100 === 0 && /买 \d+ 股 ¥/.test(D.eAll)
    && /买 300 股 ¥/.test(D.e300) && /卖 300 股到账/.test(D.e300),
    "看盘页两栏交易台：快捷股数写入并实时预估买卖金额", D);

  /* E. 交易台买入成交 → 回执与持仓卡更新、卖出快捷全卖 */
  const E = await page.eval(`(function(){try{
    var W=HX.wealth.ensure(G);
    if(W.demand<5000)HX.wealth.post(G,{t:"txn",from:"cash",to:"demand",amt:5000});
    HX.stock.openDetail('DZ01');
    var inp=document.getElementById('stq_DZ01');
    inp.value='100'; inp.dispatchEvent(new Event('input',{bubbles:true}));
    var btns=document.querySelectorAll('.stk-tk-btns .stk-btn');
    var buyBtn=null,sellBtn=null;
    for(var i=0;i<btns.length;i++){if((btns[i].textContent||'').trim()==='买入')buyBtn=btns[i];if((btns[i].textContent||'').trim()==='卖出')sellBtn=btns[i];}
    if(!buyBtn)return {err:'no-buy'};
    buyBtn.click();
    var rcpt=document.querySelector('.stk-rcpt');
    var pos=document.querySelector('.stk-pos');
    var h=G.stock.hold.DZ01;
    var qAll=null,qs=document.querySelectorAll('.stk-qbtn');
    for(var j=0;j<qs.length;j++){if((qs[j].textContent||'').trim()==='全部')qAll=qs[j];}
    var hasSellQuick=!!qAll;
    if(qAll)qAll.click();
    var vSell=document.getElementById('stq_DZ01').value;
    var nBtns=document.querySelectorAll('.stk-tk-btns .stk-btn').length;
    return {sh:h?h.sh:0, rcpt:rcpt?rcpt.textContent:'', pos:pos?pos.textContent:'', hasSellQuick:hasSellQuick, vSell:vSell, nBtns:nBtns};
  }catch(e){return {err:String(e)}}})()`);
  chk(!E.err && E.sh === 100 && /买入 100 股/.test(E.rcpt) && /100 股/.test(E.pos) && E.hasSellQuick && E.vSell === "100" && E.nBtns === 2,
    "交易台买入成交、回执持仓更新、全卖快捷填数", E);

  /* F. 返回列表：持仓置顶卡与行内持仓摘要更新，再卖出清仓 */
  const F = await page.eval(`(function(){try{
    HX.stock.closeDetail();
    var pin=document.querySelectorAll('.stk-pin .stk-pc').length;
    var row=document.querySelector('.stk-row[data-k="DZ01"]');
    var hold=row?row.querySelector('.stk-hold').textContent:'';
    HX.stock.openDetail('DZ01');
    document.querySelectorAll('.stk-tk-btns .stk-btn')[1].click();
    var h=G.stock.hold.DZ01;
    HX.stock.closeDetail();
    var pin2=document.querySelectorAll('.stk-pin .stk-pc').length;
    return {pin:pin, hold:hold, shAfter:h?h.sh:0, pin2:pin2, rcpt:(G.stock.ui||{}).t||''};
  }catch(e){return {err:String(e)}}})()`);
  chk(!F.err && F.pin === 1 && /持有 100 股/.test(F.hold) && F.shAfter === 0 && F.pin2 === 0 && /卖出 100 股/.test(F.rcpt),
    "返回列表持仓置顶与摘要更新，卖出清仓后持仓移除", F);

  /* G. 390 窄屏列表与看盘页无横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(160);
  const G1 = await page.eval(`(function(){try{
    HX.stock.closeDetail();
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth,
      rows:document.querySelectorAll('.stk-board .stk-row').length,
      heroCols:getComputedStyle(document.querySelector('.stk-hero')).gridTemplateColumns.split(' ').length,
      rowCols:getComputedStyle(document.querySelector('.stk-row')).gridTemplateColumns.split(' ').length};
  }catch(e){return {err:String(e)}}})()`);
  await page.eval("(function(){try{HX.stock.openDetail('DZ01');}catch(e){}return true;})()");
  await sleep(120);
  const G2 = await page.eval(`(function(){try{
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth,
      tk:!!document.querySelector('.stk-ticket'),
      dwCols:getComputedStyle(document.querySelector('.stk-dwrap')).gridTemplateColumns.split(' ').length};
  }catch(e){return {err:String(e)}}})()`);
  chk(!G1.err && G1.rows === 10 && G1.heroCols === 1 && G1.rowCols === 2 && G1.sw <= G1.iw + 1, "390 列表单栏无横向溢出", G1);
  chk(!G2.err && G2.tk && G2.dwCols === 1 && G2.sw <= G2.iw + 1, "390 看盘页单栏无横向溢出", G2);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish31 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
