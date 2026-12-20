// P1a 计谋数据模型：phase / intel / exposure / witness 字段、阶段状态机、旧档迁移、存读档往返
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14scheme.mjs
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

  /* 1) 新开一计：四个新字段就位，初始阶段为准备 */
  const created = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      G.energy=100;
      var ts=schemeTargets();
      if(!ts.length)return {err:'no target'};
      var tid=ts[0].n.id;
      startScheme('sway',tid);
      var s=(G.schemes||[]).filter(function(x){return x.target===tid&&x.status==='active';}).slice(-1)[0];
      if(!s)return {err:'no scheme'};
      return {id:s.id,key:s.key,phase:s.phase,intel:Array.isArray(s.intel)?s.intel.length:'not-array',
        intelIsArr:Array.isArray(s.intel),exposure:s.exposure,witnessIsArr:Array.isArray(s.witness),witness:s.witness.length,
        progress:s.progress};
    }catch(e){return {err:e.message};}
  })()`);
  chk("NEW 新定一计：带 phase=prep、intel=[]、exposure=0、witness=[] 四字段",
    !!created && !created.err && created.phase === "prep" && created.intelIsArr && created.intel === 0 &&
    created.exposure === 0 && created.witnessIsArr && created.witness === 0, created);

  /* 2) 阶段状态机：进度跨 34 进执行（添第 1 条情报、起疑上升），跨 80 进收网（添第 2 条） */
  const phase = await page.eval(`(function(){
    try{
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(created && created.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      s.evil=false;s.leak=0;s.agents=[];s.witness=[];s.power=60;
      /* 偶尔抽到走漏风声就换个月份重来，保证跨阶段那次 tick 收尾仍在施 */
      function cross(prog){
        for(var k=0;k<24;k++){
          s.status='active';s.progress=prog;s.dec=null;G.month=(G.month%12)+1;schemesTick();
          if(s.status==='active')return true;
        }
        return false;
      }
      /* 跨 34：从 33 起跳 */
      s.months=0;s.phase='prep';s.intel=[];s.exposure=0;
      var ok1=cross(33);
      var p1=s.phase,i1=(s.intel||[]).length,e1=s.exposure;
      /* 跨 80：从 79 起跳 */
      var ok2=cross(79);
      var p2=s.phase,i2=(s.intel||[]).length,e2=s.exposure;
      var pool=(SCHEME_INTEL[s.key]||[]);
      var intelOk=(s.intel||[]).every(function(x){return pool.indexOf(x)>=0;});
      var distinct=(s.intel||[]).length===(s.intel||[]).filter(function(x,idx,a){return a.indexOf(x)===idx;}).length;
      return {ok1:ok1,p1:p1,i1:i1,e1:e1,ok2:ok2,p2:p2,i2:i2,e2:e2,intelOk:intelOk,distinct:distinct,status:s.status,progress:s.progress};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PHASE 阶段状态机：进度过 34 进 exec 并添第 1 条情报、起疑上升；过 80 进 finalize 并添第 2 条；情报都在该类词池内且不重复",
    !!phase && !phase.err && phase.ok1 && phase.p1 === "exec" && phase.i1 === 1 && phase.e1 > 0 &&
    phase.ok2 && phase.p2 === "finalize" && phase.i2 === 2 && phase.e2 > phase.e1 &&
    phase.intelOk && phase.distinct, phase);

  /* 3) 拉人入伙成功时知情者同步记名（witness 含帮手） */
  const wit = await page.eval(`(function(){
    try{
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(created && created.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      s.status='active';s.witness=[];s.agents=[];
      var cands=agentCandidates(s.id);
      if(!cands.length)return {err:'no candidate'};
      var cand=cands[0],got=false,tries=0;
      var r0=getRel(cand.id);var keep={like:r0.like,trust:r0.trust,favor:r0.favor};
      r0.like=100;r0.trust=100;r0.favor=20;
      for(tries=0;tries<40&&!got;tries++){
        G.energy=100;G.month=(G.month%12)+1;
        addAgent(s.id,cand.id);
        if(s.agents.indexOf(cand.id)>=0)got=true;
      }
      r0.like=keep.like;r0.trust=keep.trust;r0.favor=keep.favor;
      return {got:got,tries:tries,candId:cand.id,agents:s.agents.slice(),witness:s.witness.slice(),
        has:got&&s.witness.indexOf(cand.id)>=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("WITNESS 拉帮手成功：witness 自动记下这名帮手（不重复）",
    !!wit && !wit.err && wit.got && wit.has && wit.witness.length === wit.agents.length, wit);

  /* 4) 旧档迁移：缺四个字段的旧计谋，读档补全且按进度推导阶段、知情者从帮手补记 */
  const mig = await page.eval(`(function(){
    try{
      var s0=(G.schemes||[])[0];
      var tid=s0?s0.target:(G.world.npcs[0]&&G.world.npcs[0].id);
      var aid=(G.world.npcs||[]).filter(function(x){return x.id!==tid&&x.alive;})[0];
      var aidId=aid?aid.id:'x1';
      var old1={id:'scOldExec',key:'gather',name:'搜集铁证',target:tid,tname:'旧档甲',hostile:true,evil:false,grave:false,
        y:G.year-1,m:3,progress:55,power:40,agents:[aidId],status:'active',months:3,leak:0};
      var old2={id:'scOldPrep',key:'poison',name:'下毒',target:tid,tname:'旧档乙',hostile:true,evil:true,grave:true,
        y:G.year-1,m:4,progress:12,power:22,agents:[],status:'active',months:1,leak:0.1};
      var old3={id:'scOldFin',key:'sway',name:'拉拢结交',target:tid,tname:'旧档丙',hostile:false,evil:false,grave:false,
        y:G.year-2,m:8,progress:100,power:30,agents:[],status:'done',months:5,leak:0,msg:'旧档结论'};
      G.schemes.push(old1,old2,old3);
      migrateSaveData();
      var a=G.schemes.filter(function(x){return x.id==='scOldExec';})[0];
      var b=G.schemes.filter(function(x){return x.id==='scOldPrep';})[0];
      var c=G.schemes.filter(function(x){return x.id==='scOldFin';})[0];
      return {a:{phase:a.phase,intelArr:Array.isArray(a.intel),exp:a.exposure,wit:Array.isArray(a.witness)?a.witness.slice():null,agents:a.agents.slice()},
        b:{phase:b.phase,exp:b.exposure,intelArr:Array.isArray(b.intel),witArr:Array.isArray(b.witness)},
        c:{phase:c.phase,intelArr:Array.isArray(c.intel),exp:c.exposure,witArr:Array.isArray(c.witness)}};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MIGRATE 旧档迁移：缺字段的计谋补齐 phase(按进度 55→exec / 12→prep / 100→finalize)、intel=[]、exposure=0、witness 从 agents 补记",
    !!mig && !mig.err && mig.a.phase === "exec" && mig.a.intelArr && mig.a.exp === 0 && mig.a.wit && mig.a.wit.length === 1 && mig.a.wit[0] === mig.a.agents[0] &&
    mig.b.phase === "prep" && mig.b.exp === 0 && mig.b.intelArr && mig.b.witArr &&
    mig.c.phase === "finalize" && mig.c.intelArr && mig.c.exp === 0 && mig.c.witArr, mig);

  /* 5) 存读档往返：phase/intel/exposure/witness 原样再现 */
  const trip = await page.eval(`(function(){
    try{
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(created && created.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      var snap={phase:s.phase,intel:(s.intel||[]).slice(),exposure:s.exposure,witness:(s.witness||[]).slice()};
      save();flushSave();
      G=null;
      continueGame();
      var s2=(G.schemes||[]).filter(function(x){return x.id===s.id;})[0];
      if(!s2)return {err:'lost after reload'};
      return {phase:s2.phase,phaseSame:s2.phase===snap.phase,
        intelSame:JSON.stringify(s2.intel)===JSON.stringify(snap.intel),
        exposureSame:s2.exposure===snap.exposure,
        witnessSame:JSON.stringify(s2.witness)===JSON.stringify(snap.witness),
        intel:s2.intel.length,witness:s2.witness.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 存读档往返：phase、intel、exposure、witness 与存档前逐项一致",
    !!trip && !trip.err && trip.phaseSame && trip.intelSame && trip.exposureSame && trip.witnessSame, trip);

  /* 6) 现有判定未动：进度推到 100 左右仍照旧结算（得手或败露），新字段不拦路 */
  const res = await page.eval(`(function(){
    try{
      var s=(G.schemes||[]).filter(function(x){return x.id===${JSON.stringify(created && created.id || "")};})[0];
      if(!s)return {err:'no scheme'};
      s.status='active';s.progress=96;s.power=80;s.evil=false;s.leak=0;s.agents=[];s.witness=[];s.dec=null;
      var done=false;
      for(var i=0;i<6&&!done;i++){
        G.month=(G.month%12)+1;s.progress=96;schemesTick();
        if(s.status!=='active')done=true;
      }
      return {done:done,status:s.status,msg:s.msg?String(s.msg).slice(0,40):'',phase:s.phase,intel:s.intel.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("RESOLVE 现有结算不变：进度推满照旧得更手或败露（status done/failed），新字段随结算保留",
    !!res && !res.err && res.done && (res.status === "done" || res.status === "failed") &&
    (res.phase === "exec" || res.phase === "finalize") && res.intel >= 1, res);

  /* 证据截图：谋划卡（数据模型批次不改界面，只确认原卡片照常渲染） */
  await page.eval(`(function(){
    if(G.queue)G.queue.length=0;
    try{G.schemes=G.schemes.filter(function(x){return String(x.id).indexOf('scOld')!==0;});}catch(e){}
    try{
      G.energy=100;
      var ts=schemeTargets();
      var pick=null;
      for(var i=0;i<ts.length;i++){if(!(G.schemes||[]).some(function(x){return x.status==='active'&&x.target===ts[i].n.id;})){pick=ts[i].n.id;break;}}
      if(pick)startScheme('gather',pick);
    }catch(e){}
    if(G.queue)G.queue.length=0;
    G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
    var cards=document.querySelectorAll('.card-h h2');
    for(var i=0;i<cards.length;i++){if((cards[i].textContent||'').indexOf('谋划')>=0){cards[i].scrollIntoView({block:'start'});break;}}
    return true;})()`);
  await sleep(400);
  await page.shot("_dev/shots/v14scheme-p1a-card-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval(`(function(){
    var cards=document.querySelectorAll('.card-h h2');
    for(var i=0;i<cards.length;i++){if((cards[i].textContent||'').indexOf('谋划')>=0){cards[i].scrollIntoView({block:'start'});break;}}
    return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14scheme-p1a-card-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (7 - bad) + "/7 passed");
}
