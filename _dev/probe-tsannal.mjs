export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 650)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(200);

  // A. 领取压场回响写入编年史
  const A = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    if(!G.annals) G.annals=[];
    var n0=G.annals.length;
    T.stand.meet=3; T.standGot={}; G.stats.popularity=50; G.stats.trust=50;
    var r=TS.claimStand(G,'meet');
    var n1=G.annals.length, last=G.annals[n1-1]||{};
    var dup=TS.claimStand(G,'meet');
    var n2=G.annals.length;
    var oldM=G.month, oldY=G.year;
    G.month=oldM===12?1:oldM+1; if(oldM===12)G.year=oldY+1;
    var r2=TS.claimStand(G,'meet');
    var n3=G.annals.length;
    G.month=oldM; G.year=oldY;
    return {ok:r.ok, d1:n1-n0, last:last, dupOk:dup.ok, d2:n2-n1, nextOk:r2.ok, d3:n3-n2};
  })()`);
  ok("A1 领压场回响写入一条政事类编年史（含场合/称谓/到手数值），同月重复被拒不重复入册，跨月再领再记",
    A.ok && A.d1 === 1 && A.last && A.last.k === "pol" && /场面「会议汇报」/.test(A.last.t) && /熟门熟路/.test(A.last.t) && /口碑 \+0\.4/.test(A.last.t) && /高层信任 \+0\.1/.test(A.last.t)
    && !A.dupOk && A.d2 === 0 && A.nextOk && A.d3 === 1, A);

  // B. 四枚场合标签各自显示声望与称谓提示
  const B = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:3, inspect:1, banquet:0, approve:6}; T.standGot={};
    TS.openDom('meet');
    var tabs=Array.from(document.querySelectorAll('.ts-tab'));
    var list=tabs.map(function(b){
      var sp=b.querySelector('.ts-tab-stand');
      return {occ:b.getAttribute('data-occ'), txt:sp?sp.textContent:'', tier:sp?sp.getAttribute('data-tier'):'', title:sp?sp.getAttribute('title'):'', color:sp?getComputedStyle(sp).color:''};
    });
    TS.closeDom();
    return {n:tabs.length, list:list};
  })()`);
  const bMap = {}; (B.list || []).forEach(x => { bMap[x.occ] = x; });
  ok("B1 场面弹层四枚场合标签各标「· 声望 N」，达到档位的转金褐色并带称谓提示",
    B.n === 4 && bMap.meet && bMap.meet.txt === " · 声望 3" && bMap.meet.tier === "1" && bMap.meet.title === "熟门熟路"
    && bMap.inspect && bMap.inspect.txt === " · 声望 1" && bMap.inspect.tier === "0" && bMap.inspect.title === "初来乍到"
    && bMap.banquet && bMap.banquet.txt === " · 声望 0" && bMap.banquet.tier === "0"
    && bMap.approve && bMap.approve.txt === " · 声望 6" && bMap.approve.tier === "2" && bMap.approve.title === "镇得住场"
    && bMap.meet.color !== bMap.banquet.color && bMap.approve.color === bMap.meet.color, B);

  // C. 手机 390 标签带声望后仍两列两行不溢出
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  const C = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:3, inspect:1, banquet:0, approve:6}; T.standGot={};
    TS.openDom('meet');
    function R(e){var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),w:Math.round(r.width)};}
    var tabs=document.querySelector('.ts-tabs'), tbs=Array.from(document.querySelectorAll('.ts-tab')), rs=tbs.map(R), tr=R(tabs);
    var sp=document.querySelector('.ts-tab-stand');
    var out={sw:document.documentElement.scrollWidth, iw:window.innerWidth, n:tbs.length,
      twoByTwo:rs.length===4 && Math.abs(rs[0].t-rs[1].t)<=1 && Math.abs(rs[2].t-rs[3].t)<=1 && rs[2].t>rs[0].t+10,
      within:rs.every(function(x){return x.r<=tr.r+1 && x.l>=tr.l-1;}),
      tabsDisp:getComputedStyle(tabs).display, spW:sp?Math.round(sp.getBoundingClientRect().width):0,
      spText:sp?sp.textContent:''};
    TS.closeDom();
    return out;
  })()`);
  ok("C1 手机 390 弹层四标签带「· 声望」后仍两列两行、按钮不溢出、无横向滚动",
    C.sw <= C.iw && C.n === 4 && C.twoByTwo && C.within && C.tabsDisp === "grid" && C.spW > 20 && /声望 3/.test(C.spText), C);

  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1)})");
  ok("D1 版本号与更新公告头部正确", D.v === "0.93.79" && D.b === "2026-12-25.34" && D.pn === "入册" && D.pv === "0.93.79" && D.lead === "。", D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
