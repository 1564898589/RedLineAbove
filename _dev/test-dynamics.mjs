const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results=[]; function rec(n,ok,d){results.push({n,ok}); console.log((ok?"PASS ":"FAIL ")+n+(d?"  :: "+d:""));}
export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',12345,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");

  // 1) 在营企业都有老板，且老板是种子派生的
  const own=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var alive=row.enterprises.filter(function(en){return en.status!=='bankrupt';});
    return {n:alive.length,noown:alive.filter(function(en){return !en.owner||!en.owner.name;}).length,
      sample:alive.slice(0,3).map(function(en){return en.owner.name+"/"+en.owner.age+"/"+en.owner.style;}).join(" "),
      names:alive.map(function(en){return en.owner.name;}).join(",")};
  })()`);
  rec("在营企业都有老板（名字/年龄/性子）", own.noown===0&&own.n>0, "n="+own.n+" "+own.sample);

  // 2) 预算是气候的一路：产业扶持拉高扩张与新设，且只落在本省
  const clim=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var c0=HX.dyn.climateForRow(G,row);
    window.confirm=function(){return true;};
    G.screen=null;G.queue=[];openBudget();
    var b=G.budget;b.items.industry=4;b.items.infra=4;b.items.livelihood=3;b.total=999;
    confirmBudget();
    var c1=HX.dyn.climateForRow(G,row);
    var others=G.entClimate.filter(function(c){return c.prov&&c.prov!==WORLD.province;}).length;
    return {g0:c0.grow,e0:c0.entry,g1:c1.grow,e1:c1.entry,
      n:G.entClimate.length,others:others,src:(G.entClimate[G.entClimate.length-1]||{}).src};
  })()`);
  rec("预算落成企业气候（扩张/新设抬升）", clim.g1>clim.g0+0.002&&clim.e1>clim.e0+0.005&&clim.src==="budget", JSON.stringify(clim));
  rec("气候只记本省（不外溢）", clim.others===0, "others="+clim.others);

  // 3) 会议决议也是气候的一路：真开一场会、真表决通过、真落气候
  const pol=await page.eval(`(function(){
    G.screen=null;G.queue=[];G.lastMeetMo=0;G.energy=100;
    if(typeof openMeeting!=='function')return {skip:'no openMeeting'};
    openMeeting('special');
    var ms=G.meetState;
    if(!ms)return {skip:'会没开成'};
    ms.attendees.forEach(function(id){var n=findNpc(id);if(n)n.follow=true;});
    var before=G.entClimate.filter(function(c){return c.src==='policy';}).length;
    meetingVote(0);
    var lv=ms.lastVote||{};
    var after=G.entClimate.filter(function(c){return c.src==='policy';});
    G.meetState=null;G.screen=null;G.queue=[];render();
    return {pass:!!lv.pass,before:before,after:after.length,
      name:(after[after.length-1]||{}).name,prov:(after[after.length-1]||{}).prov};
  })()`);
  rec("会议决议落成企业气候（通过才落）", !pol.skip&&!!pol.pass&&pol.after===pol.before+1, JSON.stringify(pol));

  // 4) 企业气候真的进了企业账：扩张抬营收、用工抬人数、税负降税
  const eff=await page.eval(`(function(){
    function mk(){return {id:'probe',name:'探针',industry:'manufacture',stage:'growing',age:3,
      employees:120,invest:2000,revenue:3000,profit:120,tax:0,debt:400,risk:30,status:'active'};}
    var ind=HX.economy.INDUSTRY.filter(function(x){return x.k==='manufacture';})[0];
    function run(cl){var e=mk();HX.economy.tickEnterprise(e,ind,HX.economy._rngFrom('probeA'),1,cl,2020);return e;}
    var a=run(HX.dyn._blankClimate());
    var g=HX.dyn._blankClimate();g.grow=0.4;
    var h=HX.dyn._blankClimate();h.hire=0.02;
    var t=HX.dyn._blankClimate();t.tax=-0.15;
    var b=run(g),c=run(h),d=run(t);
    return {ra:a.revenue,rb:b.revenue,ea:a.employees,ec:c.employees,ta:a.tax,td:d.tax};
  })()`);
  rec("气候传进企业营收/用工/税负", eff.rb>eff.ra&&eff.ec>eff.ea&&eff.td<eff.ta, JSON.stringify(eff));

  // 5) 企业 → 你的成绩单：减员与注销要压到信访/舆情上
  const fb=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var alive=row.enterprises.filter(function(en){return en.status!=='bankrupt';}).length;
    G.local.petition=20;G.local.sentiment=20;G.local.livelihood=60;
    G.dyn.lastAgg={year:G.year-1,emp:1e9,alive:alive+5,tax:1};
    G.dyn.fbYear=0;
    var p0=G.local.petition,s0=G.local.sentiment;
    HX.dyn.yearTick(G,[]);
    return {p0:p0,p1:G.local.petition,s0:s0,s1:G.local.sentiment,fb:G.dyn.fbYear,
      feed:(G.dyn.feed[0]||{}).text};
  })()`);
  rec("企业减员/注销回到信访与舆情", fb.p1>fb.p0&&fb.s1>fb.s0, JSON.stringify({p:fb.p0+"→"+fb.p1,s:fb.s0+"→"+fb.s1,feed:fb.feed}));

  // 6) 老板的饭局：收礼 → 照顾 + 审计/廉洁 + 伏笔；退回 → 关系变冷
  const bribe=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var ents=row.enterprises.filter(function(en){return en.status!=='bankrupt';}).slice(0,2);
    G.queue=[];G.screen=null;G.facts=G.facts.filter(function(f){return f.id!=='bribe';});
    var en=ents[0],owner=en.owner;
    var ev=HX.dyn.giftEvent(G,en,null);
    queueEvent(ev);
    var queued=G.queue.some(function(q){return q.event&&q.event.id===ev.id;});
    var i0=G.stats.integrity,a0=G.hidden.audit,l0=owner.like,g0=G.dyn.gifts;
    choose(0);
    var take={queued:queued,fav:!!(en.favor&&en.favor.until>=G.year),like:owner.like-l0,
      gifts:G.dyn.gifts-g0,integ:G.stats.integrity-i0,audit:G.hidden.audit-a0,
      fact:G.facts.some(function(f){return f.id==='bribe';}),
      feed:(G.dyn.feed[0]||{}).tag};
    var en2=ents[1],o2=en2.owner;
    G.queue=[];var ev2=HX.dyn.giftEvent(G,en2,null);queueEvent(ev2);
    var l2=o2.like;choose(1);
    var decline={fav:en2.favor===null,like:o2.like-l2};
    return {take:take,decline:decline,qleft:G.queue.length};
  })()`);
  rec("收礼：受照顾+廉洁降+审计升+埋下旧案", bribe.take.queued&&bribe.take.fav&&bribe.take.like>0&&bribe.take.gifts===1&&bribe.take.integ<0&&bribe.take.audit>0&&bribe.take.fact, JSON.stringify(bribe.take));
  rec("退回：不照顾，关系变冷", bribe.decline.fav&&bribe.decline.like<0, JSON.stringify(bribe.decline));

  // 6b) 照顾不是白给的：企业还在受照顾，审计要跟着升；抽屉里的钱要烫手
  const risk=await page.eval(`(function(){
    var a0=G.hidden.audit,h0=G.expose?G.expose.heat:0,cash=G.dyn.cash;
    G.year+=1;G.dyn.fbYear=G.year;   /* 跳过年度反馈，单独看照顾与现金这一笔 */
    HX.dyn.yearTick(G,[]);
    return {a0:a0,a1:G.hidden.audit,h0:h0,h1:G.expose?G.expose.heat:0,cash:cash};
  })()`);
  rec("受照顾与现金都记在审计/曝光上", risk.a1>risk.a0&&risk.h1>risk.h0, JSON.stringify(risk));

  // 7) 饭局会自己找上门：连续月份里至少来一次
  const giftRate=await page.eval(`(function(){
    var fired=0,y,m;
    for(y=3;y<=10&&!fired;y++){
      for(m=1;m<=12;m++){
        G.year=y;G.month=m;G.queue=[];G.screen=null;
        var ev=HX.dyn.maybeGift(G);
        if(ev){fired=1;break;}
      }
    }
    return {fired:fired,last:G.dyn.lastGiftMonth};
  })()`);
  rec("饭局按月份自己找上门", giftRate.fired===1, JSON.stringify(giftRate));

  // 8) 同种子气候→企业逐字节可复现
  const det=await page.eval(`(function(){
    function run(){
      startGame('county',4242,'jianglan');
      var b={items:{industry:4,infra:3,livelihood:2,education:2,healthcare:2,eco:2,safety:2,admin:2,debt:2}};
      HX.dyn.budgetShift(G,b);
      for(var i=0;i<5;i++)economyYearTick();
      var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
      return row.enterprises.map(function(e){return e.revenue+':'+e.tax+':'+e.employees;}).join('|');
    }
    var a=run(),b=run();
    return {same:a===b,len:a.length};
  })()`);
  rec("同种子 气候→企业 逐字节复现", det.same, "len="+det.len);

  // 9) 界面：世情卡 / 经济屏老板列与气候 / 邸报商情
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'jianglan');return true;})()");
  await page.eval("(function(){G.screen=null;G.queue=[];render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('世情')>=0");
  const uiDyn=await page.eval("document.body.innerText.indexOf('在营企业')>=0 && document.body.innerText.indexOf('政策·预算气候')>=0");
  rec("仪表盘出现「世情·世界在转」", uiDyn===true, "");
  await page.eval("(function(){G.screen='economy';render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('企业名录')>=0");
  const uiEco=await page.eval("document.body.innerText.indexOf('老板')>=0 && document.body.innerText.indexOf('企业气候')>=0");
  rec("经济屏有老板列与企业气候", uiEco===true, "");
  try{await page.shot("_dev/shots/phase3/dyn-economy.png");}catch(e){}
  await page.eval("(function(){closeScreen();G.screen='gazette';render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('中央邸报')>=0");
  const uiGz=await page.eval("document.body.innerText.indexOf('商情')>=0");
  rec("邸报有「商情·企业界」栏", uiGz===true, "");
  try{await page.shot("_dev/shots/phase3/dyn-gazette.png");}catch(e){}
  await page.eval("(function(){closeScreen();return true;})()");

  // 10) 老板随存档往返不变（钉在种子与企业 id 上）
  const own0=await page.eval("(function(){var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];return row.enterprises.map(function(e){return e.name+'='+(e.owner&&e.owner.name);}).join('|');})()");
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';render();return true;})()");
  await page.eval("continueGame()");
  const own1=await page.eval("(function(){if(!G||!G.juris||!G.juris.prov)return 'none';var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];return row.enterprises.map(function(e){return e.name+'='+(e.owner&&e.owner.name);}).join('|');})()");
  rec("老板随存档往返不变", own0===own1&&own1!=="none", own0===own1?"同串":"不同");

  // 11) 闭环自检
  const st=await page.eval("JSON.stringify(HX.dyn.selfTest(G))");
  rec("HX.dyn 闭环自检无告警", st==="[]", st);
  const st2=await page.eval("JSON.stringify(HX_DEBUG.dynamics())");
  rec("HX_DEBUG.dynamics 可跑且 ok", JSON.parse(st2).ok===true, st2);

  rec("运行时无控制台异常", page.errors.length===0, page.errors.slice(0,3).join(" | "));
  const f=results.filter(r=>!r.ok).length; console.log(`\nSUMMARY: ${results.length-f}/${results.length}`); if(f)process.exitCode=1;
}
