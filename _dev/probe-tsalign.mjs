export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 700)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(200);

  // A. 桌面保持原排列：文字左、按钮右同行，进度条在下
  const A = await page.eval(`(function(){
    function R(e){var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:6,inspect:0,banquet:0,approve:0}; T.standGot={}; TS.openDom('meet');
    var bar=document.querySelector('.ts-stand-bar'), txt=bar.children[0], prog=document.querySelector('.ts-stand-prog'), btn=document.querySelector('.ts-stand-btn');
    var out={dir:getComputedStyle(bar).flexDirection, bar:R(bar), txt:R(txt), prog:R(prog), btn:R(btn)};
    TS.closeDom();
    return out;
  })()`);
  ok("A1 桌面端声望条保持文字左/按钮右同行、进度条独占下一行",
    A.dir === "row" && Math.abs(A.btn.t - A.txt.t) <= 14 && A.btn.w < 160 && A.prog.t >= A.txt.b - 1 && A.prog.t >= A.btn.b - 1 && A.prog.w >= A.bar.w - 28, A);

  // B. 手机 390：文字 → 进度条 → 通栏按钮
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  const B = await page.eval(`(function(){
    function R(e){var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:6,inspect:0,banquet:0,approve:0}; T.standGot={}; TS.openDom('meet');
    var bar=document.querySelector('.ts-stand-bar'), txt=bar.children[0], prog=document.querySelector('.ts-stand-prog'), btn=document.querySelector('.ts-stand-btn');
    var out={dir:getComputedStyle(bar).flexDirection, sw:document.documentElement.scrollWidth, iw:window.innerWidth,
      bar:R(bar), txt:R(txt), prog:R(prog), btn:R(btn), btnTxt:btn?btn.textContent:''};
    T.stand.meet=0; TS.refreshDom();
    var bar0=document.querySelector('.ts-stand-bar'), txt0=bar0.children[0], prog0=document.querySelector('.ts-stand-prog');
    var hint=Array.from(bar0.children).filter(function(x){return x.tagName==='SPAN';})[0];
    out.t0=R(txt0); out.p0=R(prog0); out.h0=hint?R(hint):null; out.hintTxt=hint?hint.textContent:'';
    TS.closeDom();
    return out;
  })()`);
  ok("B1 手机 390 声望条纵向顺排：文字 → 进度条 → 通栏领取按钮，不横向溢出",
    B.dir === "column" && B.sw <= B.iw && B.txt.b <= B.prog.t + 1 && B.prog.b <= B.btn.t + 1
    && B.btn.w >= B.bar.w - 26 && B.btn.r <= B.bar.r && B.prog.w >= B.bar.w - 28 && /领本月压场回响/.test(B.btnTxt), B);
  ok("B2 手机 390 未解锁档同样顺排：文字 → 进度条 → 解锁提示",
    B.t0 && B.p0 && B.h0 && B.t0.b <= B.p0.t + 1 && B.p0.b <= B.h0.t + 1 && /声望到 3 解锁/.test(B.hintTxt), { t0: B.t0, p0: B.p0, h0: B.h0, hint: B.hintTxt });

  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1)})");
  ok("D1 版本号与更新公告头部正确", D.v === "0.93.85" && D.b === "2026-12-25.40" && D.pn === "顺排" && D.pv === "0.93.85" && D.lead === "。", D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
