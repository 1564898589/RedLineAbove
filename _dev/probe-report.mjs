// 按程序递话（V16 §2.1 六档接触流程）：六档在、递话/批复/口子、互动与登门同一道闸、人物卡写得清
const BASE = process.env.HX_BASE || "http://127.0.0.1:8781/index.html";

export default async function (page) {
  const out = [];
  let bad = 0;
  const ok = (n, c, x) => { if (!c) bad++; const line = (c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""); out.push(line); console.log(line); };
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  /* A. 六档都在：身边有逐级（3）、组织安排（4）、只读（5）这三档，够得着的档不给递话口 */
  const a = await page.eval(`(function(){
    try{
      var byTier={};
      (G.world.npcs||[]).forEach(function(n){if(!n||n.alive===false)return;var t=reachTier(n);(byTier[t]=byTier[t]||[]).push(n.id);});
      var t3=byTier[3]||[],t4=byTier[4]||[],t5=byTier[5]||[];
      var low=t3.length===0;
      /* 够得着的档（0/1/2）：递话必须被挡回去（用不着绕这一道） */
      var near=null;
      (G.world.npcs||[]).forEach(function(n){if(near||!n||n.alive===false)return;if(reachTier(n)<=2)near=n;});
      var lowErr=near?HX.reach.file(G,near.id).err:"";
      var lowBlk=near?HX.reach.block(near):"";
      return {t3:t3.length,t4:t4.length,t5:t5.length,lowErr:lowErr,lowBlk:lowBlk};
    }catch(e){return {err:e.message};}
  })()`);
  ok("六档都认得出：身边有逐级/组织安排/只读三档；够得着的人不给递话口",
    !!a && !a.err && a.t3 > 0 && a.t4 > 0 && a.t5 > 0 && /用不着/.test(a.lowErr || "") && a.lowBlk === "", a);

  /* B. 递话：费精力 3、材料压着等回话、同一人不能连递、最多两份在走、只读档递不上去 */
  const b = await page.eval(`(function(){
    try{
      var S=HX.reach.ensure(G); S.docs=[]; S.pass={};
      var t3=null,t4=null,t5=null,t3b=null;
      (G.world.npcs||[]).forEach(function(n){
        if(!n||n.alive===false)return;var t=reachTier(n);
        if(t===3){if(!t3)t3=n;else if(!t3b)t3b=n;}
        if(t===4&&!t4)t4=n; if(t===5&&!t5)t5=n;
      });
      t3b=t3b||t4||t5;
      if(!t3||!t4||!t3b||!t5)return {err:'档位不齐'};
      G.energy=90;
      var e0=G.energy;
      var r1=HX.reach.file(G,t3.id);
      var de1=G.energy-e0;
      var d=S.docs[0]||{};
      var r2=HX.reach.file(G,t3.id);
      var r3=HX.reach.file(G,t4.id);
      var r4=HX.reach.file(G,t3b.id);
      var r5=HX.reach.file(G,t5.id);
      var log=HX.reach.ensure(G).docs.length;
      return {ok1:r1.ok,de1:de1,deAll:G.energy-e0,kind:d.kind,due:d.due,ym:fin(G.year,1)*12+fin(G.month,1),st:d.status,
        err2:r2.err||'',kind2:(S.docs[1]||{}).kind||'',err3:r3.err||'',err4:r4.err||'',err5:r5.err||'',n:log};
    }catch(e){return {err:e.message};}
  })()`);
  ok("递话：费精力 3；逐级按线递、高一层按组织安排报；同一人不能连递、手头最多两份、只读档递不上去",
    !!b && !b.err && b.ok1 && b.de1 === -3 && b.kind === "line" && b.due > b.ym && b.st === "wait"
    && /已经递上去/.test(b.err2) && b.kind2 === "meet" && /两份/.test(b.err4) && /太多层/.test(b.err5) && b.n === 2, b);

  /* C. 批复：转话的开口子（逐级 3 个月、安排 2 个月），退回的写明缘由；月末推进里自动结算 */
  const c = await page.eval(`(function(){
    try{
      var S=HX.reach.ensure(G); S.docs=[]; S.pass={};
      var ym=fin(G.year,1)*12+fin(G.month,1);
      for(var i=0;i<8;i++){S.docs.push({id:'rx'+i,tgt:'ft'+i,name:'测试'+i,kind:(i%2?'meet':'line'),ym:ym,y:fin(G.year,1),m:fin(G.month,1),due:ym,status:'wait'});}
      var n=HX.reach.monthTick(G);
      var okN=0,noN=0;
      S.docs.forEach(function(d){if(d.status==='ok')okN++;if(d.status==='no')noN++;});
      var okId=null,meetTill=null,lineTill=null;
      S.docs.forEach(function(d){if(d.status==='ok'){var p=S.pass[d.tgt];if(d.kind==='line'&&lineTill===null)lineTill=fin(p.until,0)-ym;if(d.kind==='meet'&&meetTill===null)meetTill=fin(p.until,0)-ym;}});
      var logTxt=(G.log||[]).map(function(x){return x.text||'';}).join('|');
      /* 月末推进：新压一份到期的，走 advanceMonth 看是否被结算 */
      S.docs=[];S.pass={};
      S.docs.push({id:'rA',tgt:'fa',name:'测试甲',kind:'line',ym:ym,y:fin(G.year,1),m:fin(G.month,1),due:ym,status:'wait'});
      var st0=S.docs[0].status;
      var thrown='';
      try{advanceMonth();}catch(e){thrown=e.message;}
      var st1=S.docs[0].status;
      return {n:n,okN:okN,noN:noN,lineTill:lineTill,meetTill:meetTill,logOk:/转到了|挤了个口子/.test(logTxt),logNo:/退回来了/.test(logTxt),st0:st0,st1:st1,thrown:thrown};
    }catch(e){return {err:e.message};}
  })()`);
  ok("批复：八份里两头都有；转话口子逐级三个月、安排两个月；退回写缘由；月末推进自动结算",
    !!c && !c.err && c.okN > 0 && c.noN > 0 && c.okN + c.noN === 8
    && c.lineTill === 3 && c.meetTill === 2 && c.logOk && c.logNo
    && !c.thrown && c.st0 === "wait" && c.st1 !== "wait", c);

  /* D. 口子就是那道闸：没口子互动被挡；开口子后互动放行但成功率打 0.75；过期又关上 */
  const d = await page.eval(`(function(){
    try{
      var S=HX.reach.ensure(G); S.docs=[]; S.pass={};
      G.queue=[];G.screen=null;G.energy=100;G.sched=G.sched||{cur:0};
      var n=null;
      (G.world.npcs||[]).forEach(function(x){
        if(n||!x||x.alive===false)return;var t=reachTier(x),g=Math.abs(tierGapTo(x));
        if(t===3&&(g===2)){var r=getRel(x.id),tt=curTimeType();
          var acts=INTERACT.filter(function(a){return a.time===tt&&(!a.need||!a.need(x,r));});
          if(acts.length)n={x:x,key:acts[0].key,raw:acts[0].rate(x,r)};}
      });
      if(!n)return {err:'没有合适的逐级对象'};
      var ym=fin(G.year,1)*12+fin(G.month,1);
      var can0=HX.reach.canTouch(n.x);
      var rate0=interactRate(INTERACT.filter(function(a){return a.key===n.key;})[0],n.x,getRel(n.x.id));
      var e0=G.energy;
      interact(n.x.id,n.key);
      var blocked=(G.energy===e0&&!G.queue.length&&!G.screen);
      G.queue=[];G.screen=null;G.energy=100;
      S.pass[n.x.id]={until:ym+2,ym:ym,ay:(typeof absYear==='function'?absYear():fin(G.year,1)),am:fin(G.month,1),span:2,kind:'line'};
      var can1=HX.reach.canTouch(n.x);
      var rate1=interactRate(INTERACT.filter(function(a){return a.key===n.key;})[0],n.x,getRel(n.x.id));
      interact(n.x.id,n.key);
      var passed=(G.energy<100);
      G.queue=[];G.screen=null;
      S.pass[n.x.id]={until:ym-1,ym:ym,ay:(typeof absYear==='function'?absYear():fin(G.year,1)),am:fin(G.month,1),span:2,kind:'line'};
      var can2=HX.reach.canTouch(n.x);
      var actD=INTERACT.filter(function(a){return a.key===n.key;})[0];
      var rate2=interactRate(actD,n.x,getRel(n.x.id));
      var rateExp=clamp(Math.round(actD.rate(n.x,getRel(n.x.id))),2,98);
      S.pass={};
      return {can0:can0,blocked:blocked,can1:can1,passed:passed,can2:can2,
        ratio:rate1/rate0,rate0:rate0,rate1:rate1,rate2:rate2,rateExp:rateExp};
    }catch(e){return {err:e.message};}
  })()`);
  ok("口子就是那道闸：没口子互动挡回；开口子放行、成功率 0.75；过期又关上",
    !!d && !d.err && d.can0 === false && d.blocked && d.can1 === true && d.passed
    && d.can2 === false && Math.abs(d.ratio - 0.75) < 0.02 && d.rate1 === Math.round(d.rate0 * 0.75)
    && d.rateExp !== undefined && d.rate2 === d.rateExp, d);

  /* E. 登门与约见同一道闸：同城也进不去；开口子后不再被"逐级"挡 */
  const e = await page.eval(`(function(){
    try{
      var S=HX.reach.ensure(G); S.docs=[]; S.pass={};
      var fake={id:'FakeR3',name:'测试科长',level:2,title:'县发改局科长',alive:true,pos:'科长',trait:'谨慎',age:41,bg:'干部家庭',home:''};
      if(!findNpc('FakeR3'))G.world.npcs.push(fake);
      var ym=fin(G.year,1)*12+fin(G.month,1);
      G.screen='visit';G.queue=[];G.energy=95;
      var tier=reachTier(fake);
      var rMeet0=HX.visit.meet(G,'FakeR3');
      var rBook0=HX.visit.book(G,'FakeR3');
      S.pass['FakeR3']={until:ym+2,ym:ym,ay:(typeof absYear==='function'?absYear():fin(G.year,1)),am:fin(G.month,1),span:2,kind:'line'};
      G.energy=95;G.queue=[];
      var rMeet1=HX.visit.meet(G,'FakeR3');
      S.pass={};G.screen=null;G.queue=[];
      return {tier:tier,meet0:(rMeet0.err||''),book0:(rBook0.err||''),meet1:(rMeet1.err||''),meet1ok:rMeet1.ok};
    }catch(e){return {err:e.message};}
  })()`);
  ok("登门与约见同一道闸：同城也进不去（写明逐级）、开口子后不再被挡",
    !!e && !e.err && e.tier === 3 && /逐级/.test(e.meet0) && /逐级/.test(e.book0) && !/逐级/.test(e.meet1), e);

  /* F. 人物卡写得出：没路子给按钮、递了写等回话、开口子写期限、只读档写邸报；390 宽不横溢；无异常 */
  const f = await page.eval(`(function(){
    try{
      var S=HX.reach.ensure(G); S.docs=[]; S.pass={};
      var t3=null,t5=null;
      (G.world.npcs||[]).forEach(function(n){if(!n||n.alive===false)return;var t=reachTier(n);
        if(t===3&&!t3)t3=n; if(t===5&&!t5)t5=n;});
      if(!t3||!t5)return {err:'档位不齐'};
      var ym=fin(G.year,1)*12+fin(G.month,1);
      var b0=HX.reach.block(t3);
      HX.reach.file(G,t3.id);
      var b1=HX.reach.block(t3);
      S.pass[t3.id]={until:ym+3,ym:ym,ay:(typeof absYear==='function'?absYear():fin(G.year,1)),am:fin(G.month,1),span:3,kind:'line'};
      var b2=HX.reach.block(t3);
      var b5=HX.reach.block(t5);
      var near=null;
      (G.world.npcs||[]).forEach(function(n){if(!near&&n&&n.alive!==false&&reachTier(n)<=2)near=n;});
      var bNear=near?HX.reach.block(near):"";
      S.pass={};S.docs=[];
      window.__rcB=b0;
      return {btn:/按程序递话/.test(b0),wait:/等上面回话/.test(b1),pass:/口子/.test(b2),read:/邸报/.test(b5),near:bNear};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 300));
  const m = await page.eval(`(function(){
    try{
      document.getElementById('app').innerHTML='<div class="modal">'+window.__rcB+'</div>';
      return {over:document.documentElement.scrollWidth-window.innerWidth};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  /* G. 递话的账：拜访页上摊开等回话的材料与还开着的口子，过期的口子不再列 */
  const g = await page.eval(`(function(){
    try{
      var S=HX.reach.ensure(G); S.docs=[]; S.pass={};
      var empty=HX.reach.board(G);
      var t3=null;
      (G.world.npcs||[]).forEach(function(n){if(!t3&&n&&n.alive!==false&&reachTier(n)===3)t3=n;});
      if(!t3)return {err:'没有逐级对象'};
      G.energy=90;
      HX.reach.file(G,t3.id);
      var b1=HX.reach.board(G);
      var ym=fin(G.year,1)*12+fin(G.month,1);
      S.pass[t3.id]={until:ym+3,ym:ym,ay:(typeof absYear==='function'?absYear():fin(G.year,1)),am:fin(G.month,1),span:3,kind:'line',name:t3.name};
      S.pass['goneX']={until:ym-1,ym:ym,ay:(typeof absYear==='function'?absYear():fin(G.year,1)),am:fin(G.month,1),span:3,kind:'line',name:'过期某'};
      var b2=HX.reach.board(G); window.__rbH=b2;
      var upY=(typeof absYear==='function'?absYear():fin(G.year,1));
      var mm=fin(G.month,1)+3, ey=upY+Math.floor((mm-1)/12), em=((mm-1)%12)+1, expTxt='到'+ey+'年'+em+'月前';
      S.docs=[]; S.pass={};
      var t4=null;
      (G.world.npcs||[]).forEach(function(n){if(!t4&&n&&n.alive!==false&&reachTier(n)===4)t4=n;});
      if(!t4)return {err:'没有安排对象'};
      HX.reach.file(G,t4.id);
      var b3=HX.reach.board(G);
      S.docs=[]; S.pass={};
      return {empty:empty==='',wait:t3.name&&b1.indexOf(t3.name)>=0&&/等上面回话/.test(b1)&&/逐级递材料/.test(b1),
        open:b2.indexOf(t3.name)>=0&&/口子开着/.test(b2)&&b2.indexOf(expTxt)>=0,gone:b2.indexOf('过期某')<0,
        meet:b3.indexOf(t4.name)>=0&&/请上面安排照面/.test(b3),html:b2};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 300));
  const gm = await page.eval(`(function(){
    try{
      document.getElementById('app').innerHTML='<div class="screen"><div class="screen-in"><div class="screen-body">'+window.__rbH+'</div></div></div>';
      return {over:document.documentElement.scrollWidth-window.innerWidth};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  ok("递话的账：空账不显示；递上去写等上面回话；口子开着写期限、过期不列；组织安排写照面；390 宽不横溢",
    !!g && !g.err && g.empty && g.wait && g.open && g.gone && g.meet && !!gm && !gm.err && gm.over <= 0,
    { g: { empty: g.empty, wait: g.wait, open: g.open, gone: g.gone, meet: g.meet }, gm });

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("人物卡写得清：没路子给按钮、递了写等回话、开口子写期限、只读档写邸报；够得着的不加话；390 宽不横溢；无异常",
    !!f && !f.err && f.btn && f.wait && f.pass && f.read && f.near === "" && !!m && !m.err && m.over <= 0 && errs.length === 0,
    { f, m, pageErrors: errs.slice(0, 3) });

  console.log("SUMMARY: " + (7 - bad) + "/7 passed");
}