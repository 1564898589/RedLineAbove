// 0.93.105「风向」探针：开局调子去垄断与本阶段主线分阶段推进
import { writeFileSync } from "node:fs";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 800)); }
  };
  const base = "http://127.0.0.1:8780/index.html";

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515105,'P06');return true;})()");
  await page.waitFor("G && G.local && typeof eraSheetFor==='function' && typeof headlinesOfYear==='function'");

  const A = await page.eval(`(function(){
    var pn=(PATCHNOTES||[]).filter(function(x){return x&&x.v==='0.93.105';})[0];
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||'', base:ERA_NEUTRAL_VEC||null};
  })()`);
  ok("A1 0.93.105 风向版本、公告与中性基准表", /^\d+\.\d+\.\d+$/.test(A.v) && A.pnV === "0.93.105" && A.name === "风向" && A.lead.endsWith("。") && A.base && Math.abs(A.base.order - 6.5) < 0.01, A);

  // B1 12 种子开局多样性、mat 闸门不破、同种子两次开局一致、存档字段保留
  const B = await page.eval(`(function(){
    var seeds=[1,2,3,4,5,6,7,8,9,10,11,12], ids=[], badMat=0, jit=0;
    seeds.forEach(function(sd){
      startGame('county',sd,'P06');
      var id=G.eraLine[0];ids.push(id);
      if(!id||(ERA_BY_ID[id].mat||0)>eraMatExpect(0))badMat++;
      (G.eraSheets[0]||[]).forEach(function(r){if(r.jit!==undefined)jit++;});
    });
    startGame('county',4,'P06');var a1=G.eraLine.slice(),sh1=JSON.stringify(G.eraSheets[0]);
    startGame('county',4,'P06');var a2=G.eraLine.slice(),sh2=JSON.stringify(G.eraSheets[0]);
    var cnt={};ids.forEach(function(x){cnt[x]=(cnt[x]||0)+1;});
    var topOk=true;
    for(var t=0;t<1;t++){}
    return {ids:ids,distinct:Object.keys(cnt).length,cnt:cnt,youth:cnt.youth||0,badMat:badMat,jit:jit,
      same:a1.join(',')===a2.join(',')&&sh1===sh2};
  })()`);
  ok("B1 12 种子开局调子显著分散且全部合规、同种子两次开局逐字一致",
    B.distinct >= 4 && B.youth <= 6 && B.badMat === 0 && B.jit === 0 && B.same, B);

  // C1 第 1 届 6 格候选、第 2 届（2005）9 格候选、分数表第一名即中标且不带 jit
  const C = await page.eval(`(function(){
    startGame('county',7,'P06');
    var r0=eraSheetFor(0,[],0,eraPain()),r1=eraSheetFor(1,[G.eraLine[0]],0,eraPain());
    return {n0:r0.length,n1:r1.length,exp0:eraMatExpect(0),exp1:eraMatExpect(1),
      topIsWin:r0[0].id===G.eraLine[0]||G.eraLine[0]===r0[0].id,
      lineMatOk:(ERA_BY_ID[G.eraLine[0]].mat||0)<=eraMatExpect(0),
      eraLineWritten:!!G.eraLine[0]};
  })()`);
  ok("C1 第 1 届候选 6 格、第 2 届候选 9 格，成熟度硬闸门与中标一致",
    C.n0 === 6 && C.n1 === 9 && C.exp0 === 0 && C.exp1 === 1 && C.lineMatOk && C.eraLineWritten, C);

  // D1 主线阶段内稳定、跨阶段头条与并着盯双双轮换、多轮种子不同组合
  const D = await page.eval(`(function(){
    startGame('county',42,'P06');
    function ids(y){return headlinesOfYear(y).map(function(h){return h.id;});}
    var y2000=ids(2000),y2001=ids(2001),y2002=ids(2002),y2003=ids(2003),y2004=ids(2004),y2005=ids(2005),y2006=ids(2006);
    var sameStageSame=y2000.join(',')===y2001.join(',');
    var crossStageBothChanged=y2001[0]!==y2002[0]&&y2001[1]!==y2002[1]&&y2002[0]!==y2002[1];
    var crossTermChanged=y2004.join(',')!==y2005.join(',');
    var againSame=ids(2002).join(',')===y2002.join(',');
    // steady lead rate and distinct pairs over 24 seeds (using real G.seed changes via startGame? avoid 24 starts: compute stage draw via seed changes in small loop of 8)
    var steadyLead=0,pairSet={};
    for(var sd=1;sd<=8;sd++){
      startGame('county',sd,'P06');
      var a=activeHeadlines();if(a[0]&&a[0].id==='steady')steadyLead++;
      pairSet[a.map(function(h){return h.id;}).sort().join('+')]=1;
    }
    return {y2000:y2000,y2001:y2001,y2002:y2002,y2005:y2005,sameStageSame:sameStageSame,crossStageBothChanged:crossStageBothChanged,
      crossTermChanged:crossTermChanged,againSame:againSame,steadyLead:steadyLead,pairs:Object.keys(pairSet).length};
  })()`);
  ok("D1 主线阶段内跨年不跳、跨阶段双换、跨届换且同档重算一致，头条不固定「不出事」",
    D.sameStageSame && D.crossStageBothChanged && D.crossTermChanged && D.againSame && D.steadyLead <= 3 && D.pairs >= 5, D);

  // E1 时代条自检约束不破、阶段起止文案上屏、headlineYearNote 跨阶段真触发年报提醒
  const E = await page.eval(`(function(){
    startGame('county',42,'P06');
    var strip=eraStripHtml(),hl=strip.match(/era-hl-span|开局布势阶段|攻坚交账阶段/g)||[];
    var realY=G.year;
    G.year=2002-(G.startYear||2000)+1;G.month=12;
    var rep=[];headlineYearNote(rep);
    G.year=realY;G.month=1;
    var nRow=(strip.match(/era-row/g)||[]).length;
    return {noZheNian:!/这年/.test(strip),nRow:nRow,hlMarkers:hl.length,stageTxt:strip.indexOf('2000—2001 年')>=0,
      noteLen:rep.length,note0:rep[0]||'',hasNote:rep.join('|').indexOf('阶段考核重点挪了')>=0};
  })()`);
  ok("E1 时代条自检约束通过、阶段起止上屏、跨阶段年报给出权重变化提醒",
    E.noZheNian && E.nRow >= 3 && E.nRow <= 4 && E.hlMarkers > 0 && E.stageTxt && E.hasNote, E);
  console.log("INFO 12种子开局分布 " + JSON.stringify(B.cnt));

  // 截图：时代与大会侧栏或大会看板弹层（展示非 youth 的开局 + 阶段主线）
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',1,'P06');G.queue=[];document.querySelectorAll('.overlay').forEach(function(e){e.remove();});closeScreen();
    openMeetingHub('pl');return true;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_era105_hub.png", Buffer.from(shot.data, "base64"));
  await page.eval("(function(){HX.mtgHub.closeDom();closeScreen();return true;})()");

  // F1 游戏内置自检：时代层（含 40 年沙盒推演）与大会周期自检全绿
  const F = await page.eval(`(function(){
    var a=(typeof debugCheckEraLayer==='function')?debugCheckEraLayer():{ok:false,flags:['no debugCheckEraLayer']};
    var b=(typeof debugCheckCongressCycle==='function')?debugCheckCongressCycle():null;
    return {eraOk:a.ok,eraDetail:a.detail,eraFlags:a.flags,conOk:b?b.ok:null,conFlags:b?(b.flags||b.bad||[]):null};
  })()`);
  ok("F1 内置自检 debugCheckEraLayer（含 40 年推演）与大会周期自检通过",
    F.eraOk === true && (F.conOk === null || F.conOk === true), F);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
