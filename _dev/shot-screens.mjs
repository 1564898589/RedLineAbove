// 巡检：局内全部独立大屏（榜单/地图/经济/档案/手册/邸报/年鉴/班子/上级/退路/存档/章程）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar')");
  await page.eval("(function(){economyYearTick();rankUpdate([]);render();return true;})()");

  // 推进若干个月，让各屏有真实数据
  for (let i = 0; i < 50; i++) {
    const st = await page.eval(`(function(){
      if(G.ended)return 'ended';
      if(G.queue.length){var h=G.queue[0];
        if(h.tip){closeTip();return 'x';}
        if(h.event){(function(){var h=G.queue[0];if(!h||!h.event)return;var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})();return 'x';}
        if(h.flow){flowNext();return 'x';}
        if(h.yearReport){confirmYear();return 'x';}
        if(h.endMonthConfirm){confirmEndMonth(true);return 'x';}
        if(h.personResult){closePersonResult();return 'x';}
        G.queue.shift();return 'x';}
      if(G.pendingBudget&&G.month===1){try{openBudget();BUDGET_ITEMS.forEach(function(it){var b=G.budget;var cur=b.items[it.k]||0;if(cur<2)budAdj(it.k,2-cur);});confirmBudget();closeBudget();}catch(e){}return 'x';}
      if(G.screen){closeScreen();return 'x';}
      G.energy=100;
      var pool=ACTIONS.filter(function(a){return (curTimeType()==='night'?a.time==='night':(a.time==='day'||a.time==='frag'));});
      if(pool[0])perform(pool[0].key);
      return 'x';
    })()`);
    if (st === "ended") break;
  }
  const when = await page.eval("({y:G.year,m:G.month,rank:G.rank,off:G.office||null,ended:G.ended||null})");
  console.log("STATE", JSON.stringify(when));

  const screens = ["rank", "map", "economy", "dossier", "handbook", "gazette", "annals", "leadership", "top", "exit", "slots", "charter"];
  const report = [];
  for (const k of screens) {
    const info = await page.eval(`(function(){
      try{
        G.queue=[];G.screen='${k}';render();
        var t=(document.getElementById('app')||{}).innerText||'';
        return {len:t.length,head:t.slice(0,40).replace(/\\n/g,'·')};
      }catch(e){return {err:String(e)};}
    })()`);
    await new Promise(r => setTimeout(r, 280));
    await page.shot("_dev/shots/scr-" + k + ".png");
    report.push([k, info]);
  }
  await page.eval("(function(){G.screen=null;render();return true;})()");

  // 窄屏：榜单与地图两张最密的
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  for (const k of ["rank", "map", "dossier"]) {
    await page.eval(`(function(){G.queue=[];G.screen='${k}';render();return true;})()`);
    await new Promise(r => setTimeout(r, 280));
    await page.shot("_dev/shots/scr-" + k + "-m.png");
  }
  await page.eval("(function(){G.screen=null;render();window.scrollTo(0,0);return true;})()");
  await page.send("Emulation.clearDeviceMetricsOverride", {});

  const flow = await page.eval("({ovf:document.documentElement.scrollWidth>document.documentElement.clientWidth})");
  console.log("SCREENS OK", JSON.stringify(flow), "errors:", page.errors.length, page.errors.slice(0, 4).join(" | "));
  console.log("SCREEN REPORT", JSON.stringify(report));
  return true;
}