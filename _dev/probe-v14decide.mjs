// P1b 计谋中途定夺：跨阶段待定夺（冻结推进）/ 加码 / 缓一缓 / 再摸一层 / 起疑过头败露 /
// 收网起疑折成功率 / 存读档保留 / 谋划卡真按钮可点（desk + 390 截图）
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14decide.mjs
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

  /* 开一计并把它推到岔口（进执行即待定夺）。走漏就换个月份重来。 */
  const armed = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      G.energy=100;
      var ts=schemeTargets();
      if(!ts.length)return {err:'no target'};
      var tid=ts[0].n.id;
      startScheme('sway',tid);
      var s=(G.schemes||[]).filter(function(x){return x.target===tid&&x.status==='active';}).slice(-1)[0];
      if(!s)return {err:'no scheme'};
      if(G.queue)G.queue.length=0;
      s.evil=false;s.leak=0;s.agents=[];s.witness=[];s.power=50;s.months=0;
      s.progress=30;s.phase='prep';s.intel=[];s.exposure=10;s.dec=null;
      var hit=false;
      for(var k=0;k<24&&!hit;k++){
        s.status='active';s.progress=30;s.phase='prep';s.dec=null;s.exposure=10;
        G.month=(G.month%12)+1;schemesTick();
        if(s.status==='active'&&s.dec==='exec')hit=true;
      }
      return {hit:hit,id:s.id,status:s.status,dec:s.dec,phase:s.phase,progress:s.progress,months:s.months,
        intel:(s.intel||[]).length,exposure:s.exposure,
        tip:(G.queue[0]&&G.queue[0].tip)?{title:G.queue[0].tip.title,msg:G.queue[0].tip.msg}:null};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DEC 跨进执行期即待定夺：dec=exec、留一条情报、并弹一张「该拿个主意了」",
    !!armed && !armed.err && armed.hit && armed.dec === "exec" && armed.phase === "exec" && armed.intel === 1 &&
    !!armed.tip && armed.tip.title.indexOf("拿个主意") >= 0 && armed.tip.msg.indexOf("在施谋划") >= 0, armed);

  /* 待定夺期间冻结：连走三个月，进度与起疑一动不动，月份照涨 */
  const frozen = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(armed && armed.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      var p0=s.progress,e0=s.exposure,m0=s.months;
      for(var i=0;i<3;i++){G.month=(G.month%12)+1;schemesTick();}
      return {p0:p0,p1:s.progress,e0:e0,e1:s.exposure,m0:m0,m1:s.months,dec:s.dec,status:s.status};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FREEZE 待定夺期间原地停住：三个月进度与起疑不变、月份照涨、dec 仍在",
    !!frozen && !frozen.err && frozen.p1 === frozen.p0 && frozen.e1 === frozen.e0 &&
    frozen.m1 === frozen.m0 + 3 && frozen.dec === "exec" && frozen.status === "active", frozen);

  /* 加码：把握 +7、起疑 +9、进度 +6、dec 清空、记事与弹窗到位；此后再 tick 恢复推进 */
  const push = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(armed && armed.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      var b={pow:s.power,exp:s.exposure,prog:s.progress};
      schemeDecide(s.id,'push');
      var dPow=s.power-b.pow,dExp=s.exposure-b.exp,dProg=s.progress-b.prog;
      var tip=G.queue[0]&&G.queue[0].tip?G.queue[0].tip.title:'';
      var log=G.log&&G.log[0]?G.log[0].text:'';
      if(G.queue)G.queue.length=0;
      var p1=s.progress;
      s.status='active';s.dec=null;G.month=(G.month%12)+1;schemesTick();
      return {dPow:dPow,dExp:dExp,dProg:dProg,dec:s.dec,tip:tip,log:log,
        resumed:s.progress>p1};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PUSH 加码：把握 +7、起疑 +9、进度 +6、dec 清空，弹「谋划定夺」并记一笔；之后恢复推进",
    !!push && !push.err && push.dPow === 7 && push.dExp === 9 && push.dProg === 6 && push.dec === null &&
    push.tip.indexOf("谋划定夺") >= 0 && push.log.indexOf("加码") >= 0 && push.resumed, push);

  /* 缓一缓：起疑 -12、把握 -2；再摸一层：情报 +1（词池内不重复）、把握 +3 */
  const holdProbe = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(armed && armed.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      s.dec='exec';var b1={pow:s.power,exp:s.exposure};
      schemeDecide(s.id,'hold');
      var hold={dPow:s.power-b1.pow,dExp:s.exposure-b1.exp,dec:s.dec};
      if(G.queue)G.queue.length=0;
      s.dec='exec';var b2={pow:s.power,exp:s.exposure},i0=(s.intel||[]).length;
      schemeDecide(s.id,'probe');
      var pool=(SCHEME_INTEL[s.key]||[]);
      var intelOk=(s.intel||[]).every(function(x){return pool.indexOf(x)>=0;});
      var distinct=(s.intel||[]).length===(s.intel||[]).filter(function(x,idx,a){return a.indexOf(x)===idx;}).length;
      var probe={dInt:(s.intel||[]).length-i0,dPow:s.power-b2.pow,dExp:s.exposure-b2.exp,dec:s.dec,intelOk:intelOk,distinct:distinct,cap:pool.length,now:(s.intel||[]).length};
      if(G.queue)G.queue.length=0;
      return {hold:hold,probe:probe};
    }catch(e){return {err:e.message};}
  })()`);
  chk("HOLD/PROBE 缓一缓压疑心（起疑 -12、把握 -2）；再摸一层添一条词池内不重复的情报（把握 +3）",
    !!holdProbe && !holdProbe.err && holdProbe.hold.dExp === -12 && holdProbe.hold.dPow === -2 && holdProbe.hold.dec === null &&
    holdProbe.probe.dec === null && holdProbe.probe.dPow === 3 && holdProbe.probe.dExp === 4 &&
    holdProbe.probe.dInt === 1 && holdProbe.probe.intelOk && holdProbe.probe.distinct, holdProbe);

  /* 起疑到 90：这一计当场败露，理由是「他起了疑心」 */
  const susp = await page.eval(`(function(){
    try{
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(armed && armed.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      s.status='active';s.dec=null;s.exposure=89;s.progress=40;s.phase='exec';s.leak=0;s.agents=[];s.witness=[];
      G.month=(G.month%12)+1;schemesTick();
      var r={status:s.status,msg:String(s.msg||''),exposure:s.exposure};
      if(G.queue)G.queue.length=0;
      return r;
    }catch(e){return {err:e.message};}
  })()`);
  chk("SUSP 起疑顶到 90：这一计当场败露（status failed），理由写明「他起了疑心」",
    !!susp && !susp.err && susp.status === "failed" && susp.msg.indexOf("疑心") >= 0, susp);

  /* 收网：起疑超过 50 折把握 —— 同一计同一枚骰子，清白时得手、起疑 100 时败露 */
  const pen = await page.eval(`(function(){
    try{
      var n=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
      if(!n)return {err:'no npc'};
      var id=null,u=0;
      for(var i=0;i<12;i++){
        var uu=new RNG(strHash('scPen'+i)+G.year*13+3).next();
        if(uu>0.30&&uu<0.60){id='scPen'+i;u=uu;break;}
      }
      if(!id)return {err:'no seed'};
      /* 这枚骰子落在 u 上：把握 = u*100+10 在清白时稳过得手；起疑 100 折掉 25 分后必然翻船 */
      var power=Math.round(u*100)+10;
      function run(exp){
        var s={id:id,key:'sway',name:'拉拢结交',target:n.id,tname:n.name,y:G.year,m:G.month,
          hostile:false,evil:false,grave:false,sowTarget:null,progress:100,power:power,agents:[],
          status:'active',months:2,leak:0,phase:'finalize',intel:[],exposure:exp,witness:[],dec:null};
        G.schemes.push(s);
        schemeResolve(s);
        var st=s.status;
        G.schemes=G.schemes.filter(function(x){return x!==s;});
        if(G.queue)G.queue.length=0;
        return st;
      }
      var clean=run(0),doubt=run(100);
      return {u:+u.toFixed(3),power:power,clean:clean,doubt:doubt};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PENALTY 收网折把握：同一枚骰子，起疑 0 时得手（done），起疑 100 时败露（failed）",
    !!pen && !pen.err && pen.clean === "done" && pen.doubt === "failed", pen);

  /* 存读档：dec 待定夺的状态原样保留 */
  const trip = await page.eval(`(function(){
    try{
      var s=(G.schemes||[]).filter(function(x){return x.status==='active';})[0];
      if(!s){
        var n=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
        s={id:'scTrip',key:'sway',name:'拉拢结交',target:n.id,tname:n.name,y:G.year,m:G.month,
          hostile:false,evil:false,grave:false,sowTarget:null,progress:50,power:40,agents:[],status:'active',
          months:2,leak:0,phase:'exec',intel:['探得一句'],exposure:22,witness:[]};
        G.schemes.push(s);
      }
      s.dec='exec';s.exposure=22;
      save();flushSave();
      G=null;
      continueGame();
      var s2=(G.schemes||[]).filter(function(x){return x.id===s.id;})[0];
      if(!s2)return {err:'lost'};
      return {dec:s2.dec,exp:s2.exposure,phase:s2.phase,intel:(s2.intel||[]).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 待定夺随存档保留：读档后 dec=exec，起疑 22、阶段与情报原样",
    !!trip && !trip.err && trip.dec === "exec" && trip.exp === 22 && trip.phase === "exec" && trip.intel >= 1, trip);

  /* 谋划卡真按钮：渲染出定夺块，点「加码」当场生效 */
  const ui = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      G.energy=100;
      var ts=schemeTargets();
      var pick=null;
      for(var i=0;i<ts.length;i++){if(!(G.schemes||[]).some(function(x){return x.status==='active'&&x.target===ts[i].n.id;})){pick=ts[i].n.id;break;}}
      if(pick)startScheme('gather',pick);
      if(G.queue)G.queue.length=0;
      var s=(G.schemes||[]).filter(function(x){return x.status==='active';})[0];
      if(!s)return {err:'no scheme'};
      s.phase='exec';s.progress=50;s.dec='exec';s.intel=['摸清了他经手的那几笔账'];s.exposure=30;s.power=45;
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var box=document.querySelector('.sch-dec');
      var btns=box?box.querySelectorAll('button'):[];
      var meta=document.querySelector('.sch-item .sch-meta');
      var hasMeta=!!(meta&&meta.textContent.indexOf('他的起疑')>=0);
      var labels=[];for(var j=0;j<btns.length;j++)labels.push(btns[j].textContent.replace(/\\s+/g,' ').trim());
      var b0={pow:s.power,exp:s.exposure};
      if(btns[0])btns[0].click();
      var afterTip=(G.queue[0]&&G.queue[0].tip)?G.queue[0].tip.title:'';
      return {hasBox:!!box,n:btns.length,labels:labels,hasMeta:hasMeta,
        dPow:s.power-b0.pow,dExp:s.exposure-b0.exp,dec:s.dec,afterTip:afterTip,id:s.id};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 谋划卡：定夺块三格按钮（加码/缓一缓/再摸一层）就位、起疑上榜；点「加码」真生效",
    !!ui && !ui.err && ui.hasBox && ui.n === 3 &&
    ui.labels[0].indexOf("加码") >= 0 && ui.labels[1].indexOf("缓一缓") >= 0 && ui.labels[2].indexOf("再摸一层") >= 0 &&
    ui.hasMeta && ui.dPow === 7 && ui.dExp === 9 && ui.dec === null && ui.afterTip.indexOf("谋划定夺") >= 0, ui);

  /* 证据截图：带定夺块的谋划卡（桌面 + 390） */
  await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      var s=(G.schemes||[]).filter(function(x){return x.status==='active';})[0];
      if(s){s.dec='exec';s.phase='exec';s.progress=52;s.exposure=34;}
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var h=document.querySelector('.sch-dec');var card=h;
      while(card&&card.className&&String(card.className).indexOf('card')<0)card=card.parentElement;
      if(card)card.scrollIntoView({block:'start'});
    }catch(e){}
    return true;})()`);
  await sleep(400);
  await page.shot("_dev/shots/v14decide-card-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval(`(function(){
    var h=document.querySelector('.sch-dec');var card=h;
    while(card&&card.className&&String(card.className).indexOf('card')<0)card=card.parentElement;
    if(card)card.scrollIntoView({block:'start'});
    return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14decide-card-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}