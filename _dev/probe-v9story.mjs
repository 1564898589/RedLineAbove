// V9 叙事内核验收：事件引擎/记忆/忏悔/生命节点/跨年代线/回忆录九章/结局文学化/存档
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";

export default async function (page) {
  const out = [];
  const ok = (name, cond, extra) => out.push((cond ? "OK   " : "FAIL ") + name + (extra !== undefined ? " · " + JSON.stringify(extra) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* 1) 模块加载与自检 */
  const st = await page.eval(`(function(){
    if(!window.HX||!HX.story) return {err:'no HX.story'};
    var s=HX.story.selfTest();
    var cats=HX.story.cats();
    return {ok:s.ok,packs:s.packs,bad:s.bad,plain:s.plain,cats:cats,hasScreen:typeof HX.story.screenHtml==='function',hasEnding:typeof HX.story.injectEnding==='function'};
  })()`);
  ok("story module selfTest", st.ok === true && st.packs >= 70 && st.hasScreen && st.hasEnding, st);

  /* 2) 入局后 G.story 结构 */
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(400);
  const gs = await page.eval(`(function(){
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    render();
    var s=G.story;
    return s?{v:s.v,hasChron:Array.isArray(s.chron),hasLedger:Array.isArray(s.ledger),hasSchedule:Array.isArray(s.schedule),seen:Object.keys(s.seen).length}:null;
  })()`);
  ok("G.story initialized with schema", !!(gs && gs.v === 1 && gs.hasChron && gs.hasLedger && gs.hasSchedule), gs);

  /* 3) 普通政务事件：queued -> 弹窗带印章/体裁 -> 选择落地纪事与台账 */
  const fired = await page.eval(`(function(){
    var p=HX.story.packById['v9-gov-01'];
    if(G.queue)G.queue.length=0;
    var ev=HX.story.fire(p,HX.story.ctx(),{});
    render();
    return {id:ev&&ev.id,title:ev&&ev.title,q:(G.queue||[]).length};
  })()`);
  await sleep(300);
  const modal = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev');
    var head=document.querySelector('.v9-ev-head');
    return {modal:!!m,head:!!head,seal:!!document.querySelector('.v9-seal'),title:head?head.textContent.trim().slice(0,40):'',hasChoices:document.querySelectorAll('.v9-ev .choice, .v9-ev .opt, .v9-ev .choices button').length};
  })()`);
  ok("event fires with literary header", !!fired.id && modal.modal && modal.head && modal.seal, { fired, modal });
  const before = await page.eval("({c:G.story.chron.length,l:G.story.ledger.length})");
  await page.eval("(function(){choose(0);return true;})()");
  await sleep(250);
  const after = await page.eval(`(function(){
    var s=G.story;
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    return {c:s.chron.length,l:s.ledger.length,last:s.chron[s.chron.length-1],firstLedger:s.ledger[s.ledger.length-1]};
  })()`);
  ok("choice writes chron + ledger + closes event", after.c === before.c + 1 && after.l >= before.l + 1 && !!(after.last && after.last.title), { before, after });

  /* 4) 人物关系事件：bind NPC -> 记忆 + G.rel + 人物档案追加 */
  const rel = await page.eval(`(function(){
    var p=HX.story.packById['v9-rel-01'];
    var c=HX.story.ctx();
    var n=c.active[0];
    if(!p||!n)return {err:'no pack or npc'};
    if(G.queue)G.queue.length=0;
    var ev=HX.story.fire(p,c,{NPC_ID:n.id,NAME:n.name,TITLE:n.title||'干部',ROLE:'同事'});
    render();
    return {id:ev&&ev.id,npcId:n.id,npcName:n.name,opt:ev&&ev.choices&&ev.choices.length};
  })()`);
  await sleep(300);
  const por = await page.eval(`(function(){
    var h=document.querySelector('.v9-ev .v9-ev-por');
    return {has:!!h,img:!!(h&&h.querySelector('img')),txt:h?h.textContent.trim().slice(0,20):''};
  })()`);
  ok("npc event shows portrait header", rel.id && por.has && por.img, { rel, por });
  if (rel.id) await page.eval("(function(){choose(0);return true;})()");
  await sleep(250);
  const relAfter = await page.eval(`(function(){
    var id=${JSON.stringify(rel.npcId || "")};
    var s=G.story, m=s.mem&&s.mem[id], n=findNpc(id), r=G.rel&&G.rel[id];
    var html=(HX.story.personStoryHtml&&n)?HX.story.personStoryHtml(n):'';
    return {mem:m?m.length:0,rel:r?{like:r.like,trust:r.trust}:null,html:html.length,hasRemember:html.indexOf('他记得的事')>=0||html.indexOf('记得')>=0};
  })()`);
  ok("npc memory + rel + dossier story", relAfter.mem >= 1 && !!relAfter.rel && relAfter.html > 20, relAfter);

  /* 5) 忏悔五选项 + 后续 schedule 触发 */
  const conf = await page.eval(`(function(){
    var p=HX.story.packById['v9-confess-letters'];
    if(G.queue)G.queue.length=0;
    var ev=HX.story.fire(p,HX.story.ctx(),{});
    var choices=ev?ev.choices.length:0;
    render();
    var domN=document.querySelectorAll('.v9-ev .choices > *').length;
    return {id:ev&&ev.id,choices:choices,textLen:ev&&ev.text?ev.text.length:0,domN:domN};
  })()`);
  await sleep(300);
  ok("confession pack 5 choices", conf.choices === 5 && conf.id, conf);
  await page.eval("(function(){choose(0);return true;})()"); // reopen -> schedule letters-2
  await sleep(250);
  const sched = await page.eval(`(function(){
    var s=G.story, it=(s.schedule||[]).filter(function(x){return x.pid==='v9-confess-letters-2';})[0];
    var st=(s.conf||[]).filter(function(x){return x.id==='letters';})[0];
    return {scheduled:!!it,ym:it&&it.ym,now:HX.story.ym(),conf:!!st,branch:it&&it.meta&&it.meta.branch};
  })()`);
  ok("confession recorded + follow-up scheduled", sched.scheduled && sched.conf && sched.branch === "reopen", sched);
  const follow = await page.eval(`(function(){
    var s=G.story, it=s.schedule.filter(function(x){return x.pid==='v9-confess-letters-2';})[0];
    if(!it)return {err:'no it'};
    it.ym=HX.story.ym();
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    s._tick=''; s.lastFire='';
    var ev=HX.story.tick('test');
    render();
    var q=(G.queue&&G.queue[0]&&G.queue[0].event)||null;
    return {ev:!!ev,pid:q&&q._v9&&q._v9.pid,title:q&&q.title,once:q&&q.choices?q.choices.length:0};
  })()`);
  await sleep(300);
  ok("scheduled follow-up fires only when due", follow.pid === "v9-confess-letters-2" && follow.once === 3, follow);
  if (follow.pid) await page.eval("(function(){choose(0);return true;})()");
  await sleep(200);

  /* 6) 生命节点：同事离世/退休 -> pendingLife -> 讣告事件，死亡退出工作系统 */
  const life = await page.eval(`(function(){
    var c=HX.story.ctx(), n=c.active[c.active.length-1];
    if(!n)return {err:'no active npc'};
    if(G.queue&&G.queue.length){for(var i=0;i<G.queue.length;i++){try{choose(0);}catch(e){}}}
    var s=G.story;
    HX.story.onLife('death',n,{});
    HX.story.onLife('retire',n,{});
    var pl=s.pendingLife.length;
    s._tick=''; s.lastFire='';
    var ev=HX.story.tick('test');
    render();
    var q=(G.queue&&G.queue[0]&&G.queue[0].event)||null;
    return {npc:n.id,npcName:n.name,pl:pl,pid:q&&q._v9&&q._v9.pid,title:q&&q.title,titleHasName:q?String(q.text||'').indexOf(n.name)>=0:false};
  })()`);
  await sleep(300);
  ok("life pending fires obituary/retire event with real name", !!life.pid && (life.pid === 'v9-funeral' || life.pid === 'v9-retire') && life.titleHasName, life);
  if (life.pid) await page.eval("(function(){choose(0);return true;})()");
  await sleep(200);
  /* 死亡状态与空缺：直接检验 npcDie 路径 */
  const dead = await page.eval(`(function(){
    var c=HX.story.ctx(), n=c.active[c.active.length-1];
    if(!n)return {err:'no active'};
    var obj=findNpc(n.id);
    var beforeAlive=obj&&obj.alive!==false;
    if(typeof npcDie==='function'&&obj){ try{npcDie(obj,null,[]);}catch(e){} }
    var after=findNpc(n.id);
    var pend=G.story.pendingLife.filter(function(x){return x.kind==='death';}).length;
    return {id:n.id,before:beforeAlive,alive:after&&after.alive,status:after&&after.status,pend:pend};
  })()`);
  ok("npcDie removes from work system and queues life event", dead.before && (dead.alive === false || dead.status === 'dead' || dead.status === 'removed' || dead.pend >= 1), dead);
  await page.eval("(function(){if(G.queue)G.queue.length=0;G.story.pendingLife.length=0;render();return true;})()");

  /* 7) 跨年代故事线：对手线第一段 -> 24 月后第二段 */
  const rival = await page.eval(`(function(){
    var p=HX.story.packById['v9-arc-rival'];
    if(G.queue)G.queue.length=0;
    var c=HX.story.ctx();
    var bind=p.bind?p.bind(c):{};
    var ev=HX.story.fire(p,c,bind||{});
    render();
    return {id:ev&&ev.id};
  })()`);
  await sleep(200);
  if (rival.id) await page.eval("(function(){choose(0);return true;})()");
  await sleep(200);
  const rival2 = await page.eval(`(function(){
    var s=G.story, it=s.schedule.filter(function(x){return x.pid==='v9-arc-rival-2';})[0];
    if(!it)return {err:'no rival-2 schedule',sched:s.schedule.map(function(x){return x.pid;})};
    it.ym=HX.story.ym(); s._tick=''; s.lastFire='';
    var ev=HX.story.tick('test'); render();
    var q=(G.queue&&G.queue[0]&&G.queue[0].event)||null;
    return {pid:q&&q._v9&&q._v9.pid,textLen:q&&q.text?q.text.length:0,arc:s.arcs.rival_arc};
  })()`);
  await sleep(200);
  ok("rival arc follow-up scheduled and fires", rival2.pid === 'v9-arc-rival-2' && rival2.textLen > 20, rival2);
  if (rival2.pid) await page.eval("(function(){choose(0);return true;})()");
  await sleep(200);

  /* 8) 人生纪事屏：九章、真实内容、无编造、返回 */
  await page.eval("(function(){openScreen('memoir');return true;})()");
  await sleep(400);
  const mem = await page.eval(`(function(){
    var scr=document.querySelector('.v9-mem-screen');
    var ch=document.querySelectorAll('.v9-chapter');
    var txt=scr?scr.textContent:'';
    var s=G.story;
    var firstChron=s.chron[0]?s.chron[0].title:'';
    return {scr:!!scr,ch:ch.length,hasTitle:txt.indexOf('人生纪事')>=0,hasPeople:txt.indexOf('人物志')>=0,
      hasLedger:txt.indexOf('交代')>=0,hasPolicy:txt.indexOf('时代政策')>=0,hasChron:firstChron?txt.indexOf(firstChron)>=0:false,
      empty:txt.indexOf('此章尚无记载')>=0,css:!!document.getElementById('v9-story-css')};
  })()`);
  await page.shot("_dev/shot-v9story-memoir.png");
  ok("memoir screen 9 chapters with real records", mem.scr && mem.ch === 9 && mem.hasTitle && mem.hasPeople && mem.hasChron && mem.css, mem);
  await page.eval("(function(){closeScreen();return true;})()");
  await sleep(250);

  /* 9) 文学结局注入：依据真实记录给评价 */
  const end = await page.eval(`(function(){
    var html=HX.story.injectEnding('<div class="btn-row"><button>重开</button></div>');
    var d=document.createElement('div'); d.innerHTML=html;
    var sec=d.querySelector('.v9-end-narrative');
    var a=HX.story.archetype();
    return {has:!!sec,title:sec?sec.querySelector('h2').textContent:'',textLen:sec?sec.textContent.length:0,archetype:a.title,choices:Object.keys(a.scores).length};
  })()`);
  ok("ending injects literary historical evaluation", end.has && end.textLen > 80 && end.choices >= 8, end);

  /* 10) 存档：story JSON 往返 + 旧档无 story 字段兼容 */
  const sv = await page.eval(`(function(){
    try{save();}catch(e){return {err:'save:'+e.message};}
    var raw=localStorage.getItem(slotKey(curSlot()));
    var o=raw?JSON.parse(raw):null;
    var has=!!(o&&o.story&&Array.isArray(o.story.chron));
    var storyKeys=o&&o.story?Object.keys(o.story).length:0;
    // 旧档：删掉 story 后反序列化回 G，ensure 应重建空档案
    var gcopy=JSON.parse(JSON.stringify(G)); delete gcopy.story;
    var backed=G; G=gcopy;
    var ens=HX.story.ensure(G);
    var okEns=!!(ens&&Array.isArray(ens.chron)&&typeof ens.seq==='number');
    G=backed;
    return {has:has,keys:storyKeys,okEns:okEns,size:raw?raw.length:0};
  })()`);
  ok("save persists G.story & legacy save rebuilds via ensure", sv.has && sv.okEns && sv.keys >= 15, sv);

  /* 11) 长期运行：120 个月引擎循环，无异常、once pack 不重复、队列纯 JSON */
  const longRun = await page.eval(`(function(){
    var orig={y:G.year,m:G.month,q:G.queue};
    var firedIds={},dups=[],fired=0,lifeEvents=0;
    G.queue=[];
    for(var i=0;i<120;i++){
      G.story._tick='';
      if(G.queue&&G.queue.length){ // 只清理 V9 事件，模拟玩家已选
        for(var j=G.queue.length-1;j>=0;j--){ var e=G.queue[j]&&G.queue[j].event; if(e&&e.v9){ delete G.story.seen? null:null; G.queue.splice(j,1); } }
      }
      try{ HX.story.tick('sim'); }catch(e){ return {err:String(e&&e.stack||e),at:i}; }
      var ev=(G.queue&&G.queue[0]&&G.queue[0].event)||null;
      if(ev&&ev.v9){
        fired++;
        var pid=ev._v9.pid;
        if(firedIds[pid] && (HX.story.packById[pid]||{}).once) dups.push(pid);
        firedIds[pid]=1;
        if((HX.story.packById[pid]||{}).kind==='life') lifeEvents++;
        try{ JSON.stringify(ev); }catch(e){ return {err:'non-json',pid}; }
        G.queue.splice(0,1);
      }
      // 推进月份日期（不跑整局逻辑，只改合成日历防止 once 被 seen 锁死）
      G.month=(G.month%12)+1; if(G.month===1)G.year++;
      // 清掉 cool/seen? 不：保留 seen 检验防重复；重置 cool 仅用来观察长期
    }
    var s=G.story;
    G.year=orig.y; G.month=orig.m; G.queue=orig.q;
    return {fired:fired,uniq:Object.keys(firedIds).length,dups:dups.length,lifeEvents:lifeEvents,seen:Object.keys(s.seen).length,chron:s.chron.length};
  })()`);
  ok("120-month simulation: no once-pack duplicates, JSON-safe, no errors", !longRun.err && longRun.fired >= 10 && longRun.uniq >= 15 && longRun.dups === 0, longRun);

  /* 12) 控制台错误检查 */
  await sleep(200);
  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 5));

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
