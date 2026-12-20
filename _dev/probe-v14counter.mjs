// P1e 反制面板：五类入口各有代价（识别看情报、调查耗精力、保护耗人情、反击要证据、整顿伤士气），
// NPC 会对反制有反应（畏惧/着急/换目标/记仇）；暗处的手卡实渲染，按钮真点击生效。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14counter.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(300);

  /* 0) 准备：一桩针对玩家的暗账（情报通）+ 一桩针对玩家盟友的谋划 */
  const setup = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      if(typeof hxPlotsEnsure==='function')hxPlotsEnsure();
      if(typeof hxNpcSchemesEnsure==='function')hxNpcSchemesEnsure();
      G.npcPlots.length=0;(G.hxNpcSchemes||[]).length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      var a=ns[0], b=ns[1], ally=ns[2];
      G.world.bonds.push({a:PC_ID,b:ally.id,type:'ally',w:.6,ev:0});
      getRel(ally.id).favor=20;
      var relA=getRel(a.id);relA.known=30;relA.fear=0;
      a.villain=false;a.persona={amb:.7,guile:.7,warm:.3,risk:.5};
      G.hxNpcSchemes.push({id:'hxsc1',by:a.id,months:3,progress:50,grudge:false,status:'active'});
      hxPlotStart(b,'dig',{n:ally});
      var p=G.npcPlots[0];p.progress=60;
      G.energy=40;
      return {a:a.id,b:b.id,ally:ally.id,
        sch:hxWatchSchemes().length,pls:hxWatchPlots().length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("WATCH 可见清单：情报通的暗账 1 桩、动你盟友的谋划 1 桩都列出来",
    !!setup && !setup.err && setup.sch === 1 && setup.pls === 1, setup);

  /* 1) 识破·探底细：耗精力 6，进度看清（known），对方畏惧 +3，留一条记忆 */
  const probe = await page.eval(`(function(){
    try{
      var a=findNpc('${setup.a}');
      var e0=G.energy,f0=getRel(a.id).fear,m0=(a.mem||[]).length;
      hxPlotProbe(a.id);
      var s=G.hxNpcSchemes[0];
      return {dE:G.energy-e0,known:!!s.known,dF:getRel(a.id).fear-f0,m:(a.mem||[]).length-m0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PROBE 探底细：耗精力 6、进度看清、畏惧 +3、对方记下被打听",
    !!probe && !probe.err && probe.dE === -6 && probe.known && probe.dF === 3 && probe.m >= 1, probe);

  /* 2) 调查取证：耗精力 10，摸出 25 页材料，暗账进度净 -12（压 20 他又急推 8），风闻留痕 */
  const dig = await page.eval(`(function(){
    try{
      var a=findNpc('${setup.a}');
      var e0=G.energy,p0=G.hxNpcSchemes[0].progress,nsec=G.secrets.length;
      hxPlotDig(a.id);
      var sec=G.secrets.filter(function(x){return x.sid===a.id;})[0];
      return {dE:G.energy-e0,dP:G.hxNpcSchemes[0].progress-p0,sec:!!sec,ev:sec?sec.evidence:null,
        src:sec?sec.src:'',rm:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DIG 调查取证：耗精力 10、摸出 25 页材料、暗账净退 12、风闻「对了一遍」",
    !!dig && !dig.err && dig.dE === -10 && dig.dP === -12 && dig.sec && dig.ev === 25 &&
    dig.src === "顺着风声查的" && dig.rm.indexOf("对了一遍") >= 0, dig);

  /* 3) 反击指控：没材料时动不了（状态与精力原样）；有 60 页材料时——暗账作废、材料耗 25、好感 -20、风声 +10、记仇立暗账 */
  const strike = await page.eval(`(function(){
    try{
      var a=findNpc('${setup.a}');
      G.hxNpcSchemes[0].status='active';G.hxNpcSchemes[0].known=false;
      var sec0=G.secrets.filter(function(x){return x.sid===a.id;})[0];
      if(sec0)sec0.dead=true;
      var e0=G.energy;
      hxPlotStrike(a.id);
      var gate={st:G.hxNpcSchemes[0].status,dE:G.energy-e0};
      G.secrets.push({id:'skT1',sid:a.id,name:a.name,type:'经济问题',evidence:60,hook:0,covered:false,dead:false,year:G.year});
      a.villain=true;
      var l0=getRel(a.id).like,f0=getRel(a.id).fear,r0=a.plotRisk||0;
      e0=G.energy;
      hxPlotStrike(a.id);
      var rev=(G.hxNpcSchemes||[]).filter(function(x){return x.by===a.id&&x.status==='active';})[0];
      return {gate:gate,st:G.hxNpcSchemes[0].status,dE:G.energy-e0,
        ev:G.secrets.filter(function(x){return x.id==='skT1';})[0].evidence,
        dLike:getRel(a.id).like-l0,dFear:getRel(a.id).fear-f0,dRisk:(a.plotRisk||0)-r0,
        rev:!!rev,revProg:rev?rev.progress:null,rm:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("STRIKE 反击指控：没 30 页动不了；有材料则暗账作废、材料 60→35、好感 -20、畏惧 +15、风声 +10、记仇反扑",
    !!strike && !strike.err && strike.gate.st === "active" && strike.gate.dE === 0 &&
    strike.st === "aborted" && strike.dE === -8 && strike.ev === 35 &&
    strike.dLike === -20 && strike.dFear === 15 && strike.dRisk === 10 &&
    strike.rev && strike.revProg === 30 && strike.rm.indexOf("是谁递的材料") >= 0, strike);

  /* 4) 出面保人：耗人情 12，进度压 45，压到底的收手、风闻「担了一句话」 */
  const shield = await page.eval(`(function(){
    try{
      var ally=findNpc('${setup.ally}');
      var p=G.npcPlots.filter(function(x){return x.target===ally.id&&x.status==='active';})[0];
      var f0=getRel(ally.id).favor,l0=getRel(ally.id).like;
      hxPlotShield(ally.id);
      var by=findNpc(p.by);
      return {dF:getRel(ally.id).favor-f0,dLike:getRel(ally.id).like-l0,prog:p.progress,
        st:p.status,byFear:getRel(p.by).fear,rm:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SHIELD 出面保人：耗人情 12、盟友好感 +6、谋划压 45 到底收手、风闻「担了一句话」",
    !!shield && !shield.err && shield.dF === -12 && shield.dLike === 6 && shield.prog === 15 &&
    shield.st === "withdrawn" && shield.rm.indexOf("担了一句话") >= 0, shield);

  /* 5) 内部整顿：精力 12、同僚口碑 -8、声望 -4，在办谋划都退 25；六个月内开不了第二次 */
  const sweep = await page.eval(`(function(){
    try{
      G.rank=3;G.energy=40;G.orgSweepAm=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      G.npcPlots.length=0;hxPlotStart(ns[3],'sow',{n:ns[4]});G.npcPlots[0].progress=80;
      var p0=G.stats.peers,q0=G.stats.popularity,e0=G.energy;
      hxOrgSweep();
      var r1={dP:Math.round(G.stats.peers-p0),dQ:Math.round(G.stats.popularity-q0),dE:G.energy-e0,
        prog:G.npcPlots[0].progress,rm:(G.world.rumors[0]||{}).text||''};
      G.energy=40;var e1=G.energy;
      hxOrgSweep();
      r1.cooled=(G.energy===e1);
      return r1;
    }catch(e){return {err:e.message};}
  })()`);
  chk("SWEEP 内部整顿：耗精力 12、口碑 -8、声望 -4、谋划退 25、风闻「开了一次会」；冷却期内再开无效",
    !!sweep && !sweep.err && sweep.dP === -8 && sweep.dQ === -4 && sweep.dE === -12 &&
    sweep.prog === 55 && sweep.rm.indexOf("开了一次会") >= 0 && sweep.cooled, sweep);

  /* 6) 存读档：探明的进度与材料随存档保留 */
  const trip = await page.eval(`(function(){
    try{
      save();flushSave();
      var known=(G.hxNpcSchemes||[]).filter(function(x){return x.known;}).length;
      G=null;continueGame();
      var s=(G.hxNpcSchemes||[]).filter(function(x){return x.known;})[0];
      var sec=G.secrets.filter(function(x){return x.id==='skT1';})[0];
      return {known:known,after:!!s,ev:sec?sec.evidence:null};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 存读档：看清过的暗账、耗剩的材料原样保留",
    !!trip && !trip.err && trip.known >= 1 && trip.after && trip.ev === 35, trip);

  /* 7) 暗处的手卡：真实渲染出行与按钮，按钮真点击生效（探底细扣精力） */
  const ui = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var hs=document.querySelectorAll('.card-h h2');
      var card=null;
      for(var i=0;i<hs.length;i++){if((hs[i].textContent||'').indexOf('暗处的手')>=0){card=hs[i];break;}}
      if(!card)return {err:'no card'};
      card.scrollIntoView({block:'start'});
      var btns=document.querySelectorAll('.card .mini-btn');
      var hit=null;
      for(var j=0;j<btns.length;j++){if((btns[j].textContent||'').indexOf('探底细')>=0&&!btns[j].disabled){hit=btns[j];break;}}
      var e0=G.energy;
      if(hit)hit.click();
      return {card:!!card,btns:btns.length,clicked:!!hit,dE:G.energy-e0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 暗处的手：卡片与按钮真实渲染，点「探底细」真扣精力",
    !!ui && !ui.err && ui.card && ui.btns >= 3 && ui.clicked && ui.dE === -6, ui);
  await sleep(400);
  await page.shot("_dev/shots/v14counter-card-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval(`(function(){
    var hs=document.querySelectorAll('.card-h h2');
    for(var j=0;j<hs.length;j++){if((hs[j].textContent||'').indexOf('暗处的手')>=0){hs[j].scrollIntoView({block:'start'});break;}}
    return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14counter-card-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (9 - bad) + "/9 passed");
}