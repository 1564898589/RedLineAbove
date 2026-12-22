// 体验打磨第二十四批：行动预览弹层标签列不折行、移动端不溢出、预览热区达标
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 700));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(80);

  const measure = `(function(){
    var m=document.querySelector('.overlay .modal');
    var cb=m?m.querySelector('.card-b'):null;
    if(!m)return {no:true};
    function lines(el){
      var r=document.createRange(); r.selectNodeContents(el);
      var rects=r.getClientRects(),tops={},n=0;
      for(var i=0;i<rects.length;i++){var t=Math.round(rects[i].top);if(!tops[t]){tops[t]=1;n++;}}
      return n;
    }
    var rows=document.querySelectorAll('.overlay .act-brief .ab-row');
    var bad=[],maxLines=0,kw=0,hasWhy=false,whyLines=0;
    for(var j=0;j<rows.length;j++){
      var k=rows[j].querySelector('.ab-k'),v=rows[j].querySelector('.ab-v');
      var kr=k.getBoundingClientRect(),vr=v.getBoundingClientRect(),rr=rows[j].getBoundingClientRect();
      var ln=lines(k);if(ln>maxLines)maxLines=ln;
      if((k.textContent||'').indexOf('为什么现在能做')>=0){hasWhy=true;whyLines=ln;}
      if(kr.width>kw)kw=kr.width;
      if(ln!==1)bad.push({i:j,l:ln,t:(k.textContent||'').slice(0,8)});
      if(k.scrollWidth>k.clientWidth+1)bad.push({i:j,clip:k.clientWidth+'/'+k.scrollWidth});
      if(kr.right>vr.left+1)bad.push({i:j,over:Math.round(kr.right-vr.left)});
      if(vr.right>rr.right+1)bad.push({i:j,vout:Math.round(vr.right-rr.right)});
      if(vr.right>m.getBoundingClientRect().right+1)bad.push({i:j,mout:1});
    }
    var mr=m.getBoundingClientRect();
    var cr=cb?cb.getBoundingClientRect():mr;
    return {
      rows:rows.length,bad:bad.slice(0,5),maxLines:maxLines,kw:Math.round(kw),hasWhy:hasWhy,whyLines:whyLines,
      modal:{l:Math.round(mr.left),r:Math.round(mr.right),w:Math.round(mr.width)},
      modalScroll:m.scrollWidth<=m.clientWidth+1,
      cardScroll:cb?cb.scrollWidth<=cb.clientWidth+1:true,
      docOverflow:document.documentElement.scrollWidth<=window.innerWidth,
      iw:window.innerWidth
    };
  })()`;

  /* A. 桌面：打开行动预览，8 问标签全部单行、不裁切、不与值列重叠，弹层不溢出 */
  await page.eval("(function(){closeScreen();render();var q=document.querySelector('#app .action-grid .act-q');if(q)q.click();return !!q;})()");
  await sleep(80);
  const A = await page.eval(measure);
  chk(!A.no && A.rows >= 4 && A.hasWhy && A.whyLines === 1 && A.maxLines === 1 && A.bad.length === 0
      && A.kw >= 88 && A.modalScroll && A.cardScroll && A.docOverflow && A.modal.l >= -1 && A.modal.r <= A.iw + 1,
    "桌面预览弹层标签列单行不折行、不裁字、不压值列且弹层无溢出", A);

  /* B. 390 像素：同一弹层标签仍单行、列宽足够、无横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){closeActionBrief();render();var q=document.querySelector('#app .action-grid .act-q');if(q)q.click();return !!q;})()");
  await sleep(100);
  const B = await page.eval(measure);
  chk(!B.no && B.rows >= 4 && B.hasWhy && B.whyLines === 1 && B.maxLines === 1 && B.bad.length === 0
      && B.kw >= 88 && B.modalScroll && B.cardScroll && B.docOverflow && B.modal.l >= -1 && B.modal.r <= B.iw + 1 && B.iw === 390,
    "390 像素预览弹层标签列单行、不压值列、弹层与页面均无横向溢出", B);

  /* C. 390 像素预览问号触控热区外扩后仍可点中（视觉 16px，热区约 38px） */
  const C = await page.eval(`(function(){
    closeActionBrief();render();
    var qs=document.querySelectorAll('#app .action-grid .act-q'),hit=0,tot=0,bad=[],sizes=[];
    function hits(x,y){var e=document.elementFromPoint(x,y);return !!(e&&(e===q||(e.closest&&e.closest('.act-q')===q)));}
    for(var i=0;i<qs.length&&i<4;i++){
      var q=qs[i];q.scrollIntoView({block:'center'});
      var r=q.getBoundingClientRect(),cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
      tot++;
      var pts=[[r.left-8,cy],[r.right+8,cy],[cx,r.top-8],[cx,r.bottom+6]];
      var okAll=true;
      for(var j=0;j<pts.length;j++){if(!hits(pts[j][0],pts[j][1])){okAll=false;bad.push({i:i,j:j});}}
      if(okAll)hit++;
      sizes.push(Math.round(r.width));
    }
    return {tot:tot,hit:hit,bad:bad.slice(0,4),sizes:sizes};
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");
  chk(C.tot >= 3 && C.hit === C.tot && C.bad.length === 0, "390 像素行动卡预览问号热区外扩后四向均可命中", C);

  /* D. 关闭弹层后桌面复检仍正常（无残留遮罩/滚动锁） */
  await page.eval("(function(){closeActionBrief();return true;})()");
  await sleep(60);
  const D = await page.eval(`(function(){
    var ov=document.querySelector('.overlay');
    return {closed:!ov,docOverflow:document.documentElement.scrollWidth<=window.innerWidth,iw:window.innerWidth,
      wraps:document.querySelectorAll('#app .action-grid > .act-wrap').length,
      qs:document.querySelectorAll('#app .action-grid .act-q').length};
  })()`);
  chk(D.closed && D.docOverflow && D.wraps >= 8 && D.qs >= 1, "关闭预览后无残留遮罩且桌面首页正常", D);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish24 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
