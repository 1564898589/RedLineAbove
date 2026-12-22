// 体验打磨第十二批：抽屉与导航折叠按钮的 aria-expanded / aria-controls 状态语义
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 300));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  await page.send("Emulation.setDeviceMetricsOverride", { width:390, height:844, deviceScaleFactor:1, mobile:true });
  const A = await page.eval(`(function(){
    closeScreen();render();
    var t=document.querySelector('.nav-toggle'), nb=document.querySelector('.navbar');
    var pre={ctl:t?t.getAttribute('aria-controls'):'',exp:t?t.getAttribute('aria-expanded'):'',label:t?t.getAttribute('aria-label'):'',id:nb?nb.id:'',min:document.body.classList.contains('nav-min')};
    if(t)t.click();
    var mid={min:document.body.classList.contains('nav-min'),exp:t?t.getAttribute('aria-expanded'):''};
    if(t)t.click();
    var post={min:document.body.classList.contains('nav-min'),exp:t?t.getAttribute('aria-expanded'):''};
    return {pre:pre,mid:mid,post:post};
  })()`);
  chk(A.pre.ctl === "navbar" && A.pre.exp === "true" && !!A.pre.label && A.pre.id === "navbar" && !A.pre.min && A.mid.min && A.mid.exp === "false" && !A.post.min && A.post.exp === "true",
    "导航折叠按钮带控件名与展开状态，点击收起/展开时 aria-expanded 同步切换", A);

  const B = await page.eval(`(function(){
    var trs=Array.prototype.slice.call(document.querySelectorAll('[onclick="toggleSide()"]'));
    var pre=trs.map(function(t){return {c:t.getAttribute('aria-controls'),e:t.getAttribute('aria-expanded')};});
    toggleSide(true);
    var open=trs.map(function(t){return {c:t.getAttribute('aria-controls'),e:t.getAttribute('aria-expanded')};});
    toggleSide(false);
    var closed=trs.map(function(t){return {c:t.getAttribute('aria-controls'),e:t.getAttribute('aria-expanded')};});
    return {n:trs.length,pre:pre,open:open,closed:closed};
  })()`);
  const allCtl = (arr) => arr.every(x => x.c === "side");
  chk(B.n >= 2 && allCtl(B.pre) && B.pre.every(x => x.e === "false")
      && B.open.every(x => x.c === "side" && x.e === "true")
      && B.closed.every(x => x.c === "side" && x.e === "false"),
    "390 抽屉所有触发按钮带 aria-controls=side，打开/关闭时 aria-expanded 在 true/false 同步切换", B);

  await page.send("Emulation.clearDeviceMetricsOverride");
  const C = await page.eval(`(function(){
    closeScreen();render();
    var trs=Array.prototype.slice.call(document.querySelectorAll('[onclick="toggleSide()"]'));
    return {n:trs.length,ctl:trs.map(function(t){return t.getAttribute('aria-controls');}),exp:trs.map(function(t){return t.getAttribute('aria-expanded');})};
  })()`);
  chk(C.n >= 2 && C.ctl.every(x => x === "side") && C.exp.every(x => x === null),
    "回到宽屏后抽屉触发按钮保留 aria-controls 且不残留 aria-expanded", C);

  await page.eval("(function(){try{localStorage.removeItem('hx-nav-min');}catch(e){}return true;})()");
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish9 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
