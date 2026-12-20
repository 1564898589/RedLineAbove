// 0.49.0 四类故事方向与跨年故事链：迟来的平反 / 多年后的重逢 / 无法兑现的承诺 / 一个普通人的来信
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(250);
  await page.eval(`(function(){
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    G.queue=[];return true;
  })()`);

  /* 1) 静态审计：占位符必有人物来源、排程目标都存在、自检通过 */
  const audit = await page.eval(`(function(){
    var S=HX.story;
    var glob={YEAR:1,AGE:1,T:1,SPOUSE:1,CHILD:1,PLACE:1,HOME:1,COUNT:1};
    var noBind=[],pids={},refs={},missing=[],dangling=[];
    S.packs.forEach(function(p){pids[p.id]=p;});
    S.packs.forEach(function(p){
      var txt=[p.title,p.text].concat((p.choices||[]).map(function(c){return (c.t||'')+(c.d||'')+(c.v9?JSON.stringify(c.v9):'');})).join(' ');
      var toks={}; (txt.match(/\\{([A-Z_]+)\\}/g)||[]).forEach(function(m){toks[m.slice(1,-1)]=1;});
      var miss=Object.keys(toks).filter(function(k){return !glob[k];});
      if(miss.length&&!p.bind&&!p.npc)noBind.push({id:p.id,miss:miss});
      var j=JSON.stringify(p);
      (j.match(/"pid":"([^"]+)"/g)||[]).forEach(function(m){refs[m.slice(7,-1)]=1;});
      (j.match(/"pid":\\s*"[^"]+"/g)||[]).forEach(function(m){
        var id=m.split('"')[3]; refs[id]=1;
      });
    });
    Object.keys(refs).forEach(function(id){if(!pids[id])dangling.push(id);});
    var misplaced=[];
    S.packs.forEach(function(p){(p.choices||[]).forEach(function(c){if(c.schedule)misplaced.push(p.id);});});
    var dyn={ "v9-policy-review":1 };
    var unref=S.packs.filter(function(p){return p.scheduledOnly&&!refs[p.id]&&!dyn[p.id];}).map(function(p){return p.id;});
    var need=["v9-justice-late","v9-promise-late","v9-reunion-later","v9-letter-citizen","v9-letter-citizen-2","v9-letter-citizen-3"];
    missing=need.filter(function(id){return !pids[id];});
    var st=S.selfTest();
    var s=G.story;
    return {total:S.packs.length,noBind:noBind,dangling:dangling,unref:unref,missing:missing,misplaced:misplaced,
      ok:st.ok,badPacks:st.bad,plain:st.plain,schedPlain:JSON.stringify(s).indexOf("function")<0,
      newSched:need.slice(0,3).filter(function(id){return pids[id]&&!pids[id].scheduledOnly;})};
  })()`);
  chk("AUDIT 全量事件包无未绑定占位符、排程无悬空目标、无孤立排程包、六个新包在位、自检通过",
    audit.noBind.length === 0 && audit.dangling.length === 0 && audit.unref.length === 0
      && audit.missing.length === 0 && audit.newSched.length === 0 && audit.ok === true && audit.plain === true
      && audit.misplaced.length === 0 && audit.schedPlain === true && audit.total >= 89, audit);

  /* 2) 忏悔旧案与平反线不再互锁；两处漏 bind 补上真名 */
  const binds = await page.eval(`(function(){
    var S=HX.story;
    if(G.queue)G.queue.length=0;
    G.year=6;G.month=3;
    var c=S.ctx();
    if(!c.close.length){
      var n=c.active[0];
      if(n){G.npc=G.npc||{};G.npc.staff=[{wid:n.id,role:"身边人"}];c=S.ctx();}
    }
    var x=c.close[0];
    var p1=S.packById['v9-confess-friend'];
    var b1=p1.bind(c);
    var ev1=S.fire(p1,c,b1);
    var leak1=/\\{[A-Z_]+\\}/.test((ev1.title+ev1.text+ev1.choices.map(function(ch){return ch.t+ch.d;}).join('')));
    var hasName1=(ev1.title+ev1.text+ev1.choices.map(function(ch){return ch.t+ch.d;}).join('')).indexOf(b1.NAME)>=0;
    if(G.queue)G.queue.length=0;
    G.story.arcs.justice={step:1,y:1,m:1,flags:{refuse:true}};
    var p2=S.packById['v9-justice-aged'];
    var b2=p2.bind(c);
    var ev2=S.fire(p2,c,b2);
    var txt2=ev2.title+ev2.text+ev2.choices.map(function(ch){return ch.t+ch.d;}).join('');
    var leak2=/\\{[A-Z_]+\\}/.test(txt2);
    G.story.arcs={};
    if(G.queue)G.queue.length=0;
    return {npc:x&&x.n.name,role:x&&x.role,b1:!!b1,leak1:leak1,hasName1:hasName1,
      b2:!!b2,leak2:leak2,hasLaoQin:txt2.indexOf('老秦')>=0,friendChoices:ev1.choices.length,agedChoices:ev2.choices.length};
  })()`);
  chk("BIND 夹在中间的材料用同僚/对手真名、老人等答复的信写老秦，均无占位符残留",
    binds.b1 && binds.hasName1 && binds.leak1 === false && binds.b2 && binds.leak2 === false
      && binds.hasLaoQin && binds.friendChoices >= 2 && binds.agedChoices >= 2, binds);

  /* 3) 承诺：到期只回响一次（守住长局基线）；托人带话后两年补一场迟到的践诺 */
  const prom = await page.eval(`(function(){
    var S=HX.story, s=G.story;
    if(G.queue)G.queue.length=0;
    G.year=4;G.month=5;
    s.schedule=[];s.promises=[];s.regrets=[];s.seen={};s.pendingLife=[];s.lastFire='';
    S.addPromise('老同事 陈国栋','把那间漏雨的老屋修好',1,{tag:'t1'});
    S.addPromise('','给村里小学添一套新课桌',1,{tag:'t2'});
    G.year=5;
    S._yearTick();
    var due=s.schedule.filter(function(x){return x.pid==='v9-promise-check';});
    var hasOnce=due.some(function(x){return !!x.once;});
    s.schedule=due.slice();
    var fired=[],leaks=[];
    for(var k=0;k<2;k++){
      s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
      S.tick('test');
      var ev=(G.queue[0]&&G.queue[0].event)||null;
      if(!ev)break;
      var t=ev.text+ev.choices.map(function(ch){return ch.t+ch.d;}).join('');
      fired.push({pid:ev._v9&&ev._v9.pid,text:ev.text});
      if(/\\{[A-Z_]+\\}/.test(t))leaks.push(ev.id);
      choose(0);
    }
    var firedN=fired.filter(function(x){return x.pid==='v9-promise-check';}).length;
    var oneDone=s.promises.length===2&&s.promises[0].done&&!s.promises[1].done;
    var seenN=(s.seen['v9-promise-check']||{}).n||0;
    var hit1=fired.some(function(x){return x.text.indexOf('把那间漏雨的老屋修好')>=0&&x.text.indexOf('陈国栋')>=0;});
    /* 第三条路：托人带话 -> 两年后 v9-promise-late */
    s.schedule=[];s.promises=[];s.regrets=[];s.seen={};if(G.queue)G.queue.length=0;
    var p3=S.addPromise('老邻居 吴婶','帮她儿子问清安置房的事',1,{tag:'t3'});
    G.year=6;
    S._yearTick();
    s.schedule=s.schedule.filter(function(x){return x.pid==='v9-promise-check';});
    s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var evA=(G.queue[0]&&G.queue[0].event)||null;
    var okA=!!evA&&evA._v9.pid==='v9-promise-check';
    if(okA)choose(2);
    var lateIt=s.schedule.filter(function(x){return x.pid==='v9-promise-late';})[0];
    var lateSched=!!lateIt;
    if(lateIt){
      lateIt.ym=S.ym();
      s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
      S.tick('test');
      var evB=(G.queue[0]&&G.queue[0].event)||null;
      var tB=evB?evB.text+evB.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
      var late={pid:evB&&evB._v9.pid,leak:/\\{[A-Z_]+\\}/.test(tB),
        hasWho:tB.indexOf('吴婶')>=0,hasText:tB.indexOf('帮她儿子问清安置房的事')>=0,
        choices:evB?evB.choices.length:0,regret:!!s.regrets.filter(function(r){return r.tag==='promise'&&!r.resolved;}).length};
      if(evB)choose(0);
      var rg=s.regrets.filter(function(r){return r.tag==='promise';})[0];
      return {fired:fired.map(function(x){return x.pid;}),firedN:firedN,leaks:leaks,hasOnce:hasOnce,oneDone:oneDone,
        seenN:seenN,hit1:hit1,okA:okA,lateSched:lateSched,late:late,lateDone:p3.done,lateRegretResolved:rg?!!rg.resolved:false};
    }
    return {fired:fired.map(function(x){return x.pid;}),firedN:firedN,leaks:leaks,hasOnce:hasOnce,oneDone:oneDone,
      seenN:seenN,hit1:hit1,okA:okA,lateSched:lateSched};
  })()`);
  chk("PROMISE 承诺到期只回响一次（排程与包均带 once，守住长局基线），真名与原话入文、无占位符",
    prom.hasOnce === true && prom.firedN === 1 && prom.hit1 && prom.oneDone && prom.leaks.length === 0, prom);
  chk("PROMISE-LATE 托人带话 → 两年后补一场迟到的践诺，真名与原话入文、无占位符，补办后承诺与愧疚均了结",
    prom.okA && prom.lateSched && prom.late && prom.late.pid === 'v9-promise-late' && prom.late.leak === false
      && prom.late.hasWho && prom.late.hasText && prom.late.choices === 3 && prom.late.regret === true
      && prom.lateDone === true && prom.lateRegretResolved === true, prom);

  /* 4) 迟来的平反：来信 → 复查结论 → 一年后那份结论的回响（两种分支） */
  const just = await page.eval(`(function(){
    var S=HX.story, s=G.story;
    if(G.queue)G.queue.length=0;
    G.year=6;G.month=4;
    s.arcs={};s.schedule=[];s.seen={};s.regrets=[];s.pendingLife=[];s.lastFire='';
    var c=S.ctx();
    var p1=S.packById['v9-arc-justice'];
    var ev1=S.fire(p1,c,p1.bind(c));
    var leak1=/\\{[A-Z_]+\\}/.test(ev1.title+ev1.text+ev1.choices.map(function(ch){return ch.t+ch.d;}).join(''));
    choose(0);
    var it=s.schedule.filter(function(x){return x.pid==='v9-arc-justice-2';})[0];
    var sched2=!!it;
    if(!it)return {err:'no justice-2 schedule'};
    it.ym=S.ym();s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev2=(G.queue[0]&&G.queue[0].event)||null;
    var t2=ev2?ev2.text:'';
    var ok2=!!ev2&&ev2._v9.pid==='v9-arc-justice-2'&&ev2.text.indexOf('老秦')>=0&&!/\\{[A-Z_]+\\}/.test(t2);
    if(ev2)choose(0);
    var lateIt=s.schedule.filter(function(x){return x.pid==='v9-justice-late';})[0];
    var schedLate=!!lateIt;
    if(!lateIt)return {leak1:leak1,sched2:sched2,ok2:ok2,schedLate:schedLate};
    lateIt.ym=S.ym();s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev3=(G.queue[0]&&G.queue[0].event)||null;
    var t3=ev3?ev3.text+ev3.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
    var late={pid:ev3&&ev3._v9.pid,leak:/\\{[A-Z_]+\\}/.test(t3),
      bag:t3.indexOf('布包')>=0,wait:t3.indexOf('我这辈子没白等')>=0,choices:ev3?ev3.choices.length:0};
    if(ev3)choose(0);
    var lastChron=s.chron[s.chron.length-1];
    /* 内部纠正分支：枕头底下那张纸 */
    s.seen['v9-justice-late']=null;
    s.schedule.push({pid:'v9-justice-late',ym:S.ym(),meta:{branch:'quiet'},once:true});
    s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev4=(G.queue[0]&&G.queue[0].event)||null;
    var t4=ev4?ev4.text+ev4.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
    var quiet={pid:ev4&&ev4._v9.pid,leak:/\\{[A-Z_]+\\}/.test(t4),pillow:t4.indexOf('枕头底下')>=0};
    return {leak1:leak1,sched2:sched2,ok2:ok2,schedLate:schedLate,late:late,
      chronTitle:lastChron&&lastChron.title,quiet:quiet};
  })()`);
  chk("JUSTICE 来信复查 → 结论（真名老秦）→ 一年后旧案回响：布包与那句话，归档后落纪事；内部纠正分支走枕头底下",
    just.leak1 === false && just.sched2 && just.ok2 && just.schedLate && just.late
      && just.late.pid === 'v9-justice-late' && just.late.leak === false && just.late.bag && just.late.wait
      && just.late.choices === 3 && just.chronTitle === '卷宗里的回信'
      && just.quiet && just.quiet.leak === false && just.quiet.pillow === true, just);

  /* 5) 多年后的重逢：约好的饭两年后再见；人已不在时走另一套句子与选项 */
  const reun = await page.eval(`(function(){
    var S=HX.story, s=G.story;
    if(G.queue)G.queue.length=0;
    G.year=6;G.month=6;
    s.schedule=[];s.seen={};s.mem={};s.pendingLife=[];s.lastFire='';
    var c=S.ctx();
    if(!c.close.length){var n0=c.active[0];G.npc=G.npc||{};G.npc.staff=[{wid:n0.id,role:'身边人'}];c=S.ctx();}
    var p1=S.packById['v9-scene-reunion'];
    var ev1=S.fire(p1,c,p1.bind(c));
    var n=c.close[0].n;
    choose(0);
    var it=s.schedule.filter(function(x){return x.pid==='v9-reunion-later';})[0];
    var sched=!!it, metaId=it&&it.meta&&it.meta.npcId;
    if(!it)return {err:'no reunion-later schedule'};
    it.ym=S.ym();s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev2=(G.queue[0]&&G.queue[0].event)||null;
    var t2=ev2?ev2.text+ev2.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
    var alive={pid:ev2&&ev2._v9.pid,leak:/\\{[A-Z_]+\\}/.test(t2),
      hasName:t2.indexOf(n.name)>=0,meal:t2.indexOf('拖了两年才成行')>=0,
      choices:ev2?ev2.choices.length:0,npc:ev2&&ev2._v9.npcId};
    if(ev2)choose(0);
    var chA=s.chron[s.chron.length-1];
    var aliveChron=!!chA&&String(chA.text||'').indexOf(n.name)>=0;
    var memN=(s.mem[n.id]||[]).length;
    /* 人已不在：讣告那条路 */
    var c2=S.ctx();
    var m=c2.active.filter(function(x){return x.id!==n.id;})[0];
    if(!m)return {sched:sched,metaId:metaId,alive:alive,memN:memN,err:'no second npc'};
    m.alive=false;
    s.seen['v9-reunion-later']=null;
    s.schedule.push({pid:'v9-reunion-later',ym:S.ym(),meta:{npcId:m.id},once:true});
    s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev3=(G.queue[0]&&G.queue[0].event)||null;
    var t3=ev3?ev3.text+ev3.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
    var dead={pid:ev3&&ev3._v9.pid,leak:/\\{[A-Z_]+\\}/.test(t3),
      missed:t3.indexOf('没能吃成')>=0,obit:t3.indexOf('讣告')>=0,
      choices:ev3?ev3.choices.length:0,npc:ev3&&ev3._v9.npcId};
    if(ev3)choose(0);
    var ch=s.chron[s.chron.length-1];
    m.alive=true;
    return {sched:sched,metaId:metaId,name:n.name,alive:alive,aliveChron:aliveChron,memN:memN,dead:dead,
      deadChron:ch&&ch.title};
  })()`);
  chk("REUNION 重逢留约 → 两年后那顿饭（真名入文、三选项、写入人物记忆）；人已不在时改讣告句子与两选项且不带肖像绑定",
    reun.sched && reun.metaId && reun.alive && reun.alive.pid === 'v9-reunion-later'
      && reun.alive.leak === false && reun.aliveChron && reun.alive.meal && reun.alive.choices === 3
      && reun.alive.npc === reun.metaId && reun.memN >= 1
      && reun.dead && reun.dead.leak === false && reun.dead.missed && reun.dead.obit
      && reun.dead.choices === 2 && reun.dead.npc !== "" && reun.deadChron === '送还照片', reun);

  /* 6) 一个普通人的来信：一封信进系统，两三封回信把它走完 */
  const letter = await page.eval(`(function(){
    var S=HX.story, s=G.story;
    if(G.queue)G.queue.length=0;
    G.year=2;G.month=5;
    s.schedule=[];s.seen={};s.regrets=[];s.pendingLife=[];s.lastFire='';
    var c=S.ctx();
    var p1=S.packById['v9-letter-citizen'];
    var ev1=S.fire(p1,c,p1.bind(c));
    var t1=ev1.text+ev1.choices.map(function(ch){return ch.t+ch.d;}).join('');
    var step1={leak:/\\{[A-Z_]+\\}/.test(t1),juan:t1.indexOf('作业本')>=0,name:t1.indexOf('周明礼')>=0,
      place:t1.indexOf('柳溪村')>=0,choices:ev1.choices.length};
    choose(0);
    var it2=s.schedule.filter(function(x){return x.pid==='v9-letter-citizen-2';})[0];
    var sch2=!!it2,br2=it2&&it2.meta&&it2.meta.branch;
    if(!it2)return {step1:step1,sch2:sch2};
    it2.ym=S.ym();s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev2=(G.queue[0]&&G.queue[0].event)||null;
    var t2=ev2?ev2.text+ev2.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
    var step2={pid:ev2&&ev2._v9.pid,leak:/\\{[A-Z_]+\\}/.test(t2),
      beam:t2.indexOf('房梁裂了')>=0,name:t2.indexOf('周明礼')>=0,choices:ev2?ev2.choices.length:0};
    if(ev2)choose(0);
    var it3=s.schedule.filter(function(x){return x.pid==='v9-letter-citizen-3';})[0];
    var sch3=!!it3,br3=it3&&it3.meta&&it3.meta.branch;
    if(!it3)return {step1:step1,sch2:sch2,br2:br2,step2:step2,sch3:sch3};
    it3.ym=S.ym();s._tick='';s.lastFire='';s.pendingLife=[];G.queue=[];
    S.tick('test');
    var ev3=(G.queue[0]&&G.queue[0].event)||null;
    var t3=ev3?ev3.text+ev3.choices.map(function(ch){return ch.t+ch.d;}).join(''):'';
    var step3={pid:ev3&&ev3._v9.pid,leak:/\\{[A-Z_]+\\}/.test(t3),
      history:t3.indexOf('村史室')>=0,teacher:t3.indexOf('考上师范')>=0,
      beam:t3.indexOf('新木料')>=0,choices:ev3?ev3.choices.length:0};
    if(ev3)choose(1);
    var ch=s.chron[s.chron.length-1];
    var loc=(s.local.home&&s.local.home.mem||[]).map(function(x){return x.t;}).join('|');
    /* 其余分支：同一套包按分支给出不同回信 */
    G.queue=[];
    var p2=S.packById['v9-letter-citizen-2'], p3=S.packById['v9-letter-citizen-3'];
    var v=S.fire(p2,c,p2.bind(c,{branch:'visit'}));
    var f=S.fire(p2,c,p2.bind(c,{branch:'filed'}));
    var r=S.fire(p3,c,p3.bind(c,{branch:'replied'}));
    var branches={visit:v.text.indexOf('添了两扇窗')>=0,filed:f.text.indexOf('已答复')>=0,
      replied:r.text.indexOf('玻璃板底下')>=0,
      leak:/\\{[A-Z_]+\\}/.test(v.text+f.text+r.text)};
    G.queue=[];
    return {step1:step1,sch2:sch2,br2:br2,step2:step2,sch3:sch3,br3:br3,step3:step3,
      chronTitle:ch&&ch.title,loc:loc,branches:branches};
  })()`);
  chk("LETTER 作业本背面的来信（三选项）→ 一年后第二封（房梁/新墙）→ 多年后村史室与师范生，全程真名、无占位符",
    letter.step1.leak === false && letter.step1.juan && letter.step1.name && letter.step1.place && letter.step1.choices === 3
      && letter.sch2 && letter.br2 === 'assigned' && letter.step2.pid === 'v9-letter-citizen-2'
      && letter.step2.leak === false && letter.step2.beam && letter.step2.name && letter.step2.choices === 3
      && letter.sch3 && letter.br3 === 'repaired' && letter.step3.pid === 'v9-letter-citizen-3'
      && letter.step3.leak === false && letter.step3.history && letter.step3.teacher && letter.step3.beam
      && letter.step3.choices === 3 && letter.chronTitle === '给孩子的回话'
      && letter.loc.indexOf('师范') >= 0, letter);
  chk("LETTER 分支文本：走访 → 添窗；转办 → 已答复；回信 → 玻璃板底下，三路收束各不相同且无残留",
    letter.branches.visit && letter.branches.filed && letter.branches.replied && letter.branches.leak === false,
    letter.branches);

  /* 7) 界面：新事件桌面与 390 窄屏呈现 */
  const ui0 = await page.eval(`(function(){
    var S=HX.story, s=G.story;
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    G.queue=[];G.screen=null;location.hash='#/game';
    G.year=3;G.month=4;s.schedule=[];s.seen={};
    var p=S.packById['v9-letter-citizen'];
    var ev=S.fire(p,S.ctx(),p.bind(S.ctx()));
    render();
    return {id:ev.id,title:ev.title,len:ev.text.length};
  })()`);
  await page.waitFor("document.querySelector('.v9-ev')");
  await sleep(350);
  const uiD = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev');
    var t=m?m.textContent:'';
    return {has:!!m,title:t.indexOf('作业本背面')>=0,name:t.indexOf('周明礼')>=0,
      noBrace:t.indexOf('{')<0,choices:document.querySelectorAll('.v9-ev .choices > *').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 桌面：作业本来信整页弹出，标题/真名/三选项在位、无占位符、无横向溢出",
    uiD.has && uiD.title && uiD.name && uiD.noBrace && uiD.choices === 3 && uiD.sw <= uiD.iw + 1, uiD);
  await page.shot("_dev/shots/v9chains-letter-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const uiM = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev');
    var t=m?m.textContent:'';
    return {has:!!m,title:t.indexOf('作业本背面')>=0,name:t.indexOf('周明礼')>=0,
      noBrace:t.indexOf('{')<0,choices:document.querySelectorAll('.v9-ev .choices > *').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：来信事件完整可读、三选项在位、无横向溢出",
    uiM.has && uiM.title && uiM.name && uiM.noBrace && uiM.choices === 3 && uiM.sw <= uiM.iw + 1, uiM);
  await sleep(350);
  await page.shot("_dev/shots/v9chains-letter-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("(function(){if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}return true;})()");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("V9CHAINS FAILED " + bad) : "V9CHAINS ALL OK");
  return true;
}
