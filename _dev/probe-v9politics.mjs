// V9 政治斗争人性化验收：重估理念 / 盟友交换两包真实触发、选择落入关系·记忆·纪事·台账·遗憾，且正文无占位符
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(500);
  await page.eval(`(function(){ if(G.queue){for(var i=0;i<200&&G.queue.length;i++){try{ if(G.queue[0].event)choose(0); else G.queue.shift(); }catch(e){G.queue.shift();}}} render(); return true; })()`);

  const packs = await page.eval(`(function(){
    var ps=HX.story.packs.filter(function(p){return p.cat==='政治斗争';});
    var by={};ps.forEach(function(p){by[p.id]=p;});
    return {n:ps.length,ids:ps.map(function(p){return p.id;}),
      minCh:ps.reduce(function(m,p){return Math.min(m,p.choices?p.choices.length:99);},99),
      hasReassess:!!by['v9-politics-reassess'],hasAllyAsk:!!by['v9-politics-ally-ask'],
      oldHuman:['v9-politics-ally','v9-politics-enemy-kind','v9-arc-rival','v9-arc-rival-2'].every(function(id){return !!by[id];})};
  })()`);
  ok("political struggle packs present with multiple stances", packs.n >= 10 && packs.hasReassess && packs.hasAllyAsk && packs.oldHuman && packs.minCh >= 3, packs);

  /* 1) 重估理念：公开认错 -> 关系上升、记忆与纪事入档，无占位符 */
  const reA = await page.eval(`(function(){
    var p=HX.story.packById['v9-politics-reassess'];
    var c=HX.story.ctx();
    var b=p.bind(c);
    if(!b) return {err:'no bind'};
    if(G.queue)G.queue.length=0;
    var id=b.NPC_ID;
    var before=G.rel[id]?JSON.parse(JSON.stringify(G.rel[id])):{like:0,trust:30};
    var regrets0=G.story.regrets.length, chron0=G.story.chron.length, led0=G.story.ledger.length;
    var ev=HX.story.fire(p,c,b,{npcId:id});
    render();
    var okText=ev && /^\s*/.test(ev.text||'') ? true : !!ev;
    return {ev:!!ev,title:ev&&ev.title,textLen:ev&&ev.text?ev.text.length:0,
      placeholder:ev?/\{[A-Z_]+\}/.test(ev.text+ev.choices.map(function(x){return x.t+x.d;}).join('')):true,
      choices:ev?ev.choices.length:0,npc:id,name:b.NAME,before:before,
      chron0:chron0,led0:led0,regrets0:regrets0};
  })()`);
  await sleep(300);
  const reDom = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev');
    var por=document.querySelector('.v9-ev .v9-ev-por');
    return {modal:!!m,head:!!document.querySelector('.v9-ev-head'),title:document.querySelector('.v9-ev-head b')?document.querySelector('.v9-ev-head b').textContent:'',por:!!por};
  })()`);
  ok("reassess event fires with real NPC and literary header", reA.ev && reA.choices === 3 && !reA.placeholder && reA.textLen > 80 && reDom.modal && reDom.head, { reA, reDom });
  await page.eval("(function(){choose(0);return true;})()");
  await sleep(250);
  const reAfter = await page.eval(`(function(){
    var s=G.story;
    var id=Object.keys(s.mem).filter(function(k){return (s.mem[k]||[]).some(function(x){return x.k==='认错';});})[0]||'';
    var last=s.chron[s.chron.length-1], lg=s.ledger[s.ledger.length-1];
    var mem=(s.mem[id]||[]).slice(-1)[0]||null;
    var r=G.rel[id]||null;
    return {id:id,chronTitle:last&&last.title,chronText:last&&last.text,ledgerTitle:lg&&lg.title,
      mem:mem&&{k:mem.k,t:mem.t},rel:r?{like:r.like,trust:r.trust}:null,
      regrets:s.regrets.length};
  })()`);
  ok("reassess choosing public admission writes chron/mem/ledger/rel", reAfter.chronTitle === "公开重估" && /重估|认/.test(reAfter.chronText || "") && reAfter.mem && reAfter.mem.k === "认错" && reAfter.ledgerTitle === "重估旧决策" && !!reAfter.rel && reAfter.rel.trust === reA.before.trust + 8 && reAfter.rel.like === reA.before.like + 6 && reAfter.regrets === reA.regrets0, reAfter);

  /* 2) 盟友交换：签字压下 -> 人情/好感升、遗憾入档、台账与纪事落账 */
  const alA = await page.eval(`(function(){
    var p=HX.story.packById['v9-politics-ally-ask'];
    var c=HX.story.ctx();
    var b=p.bind(c);
    if(!b) return {err:'no bind'};
    if(G.queue)G.queue.length=0;
    var id=b.NPC_ID;
    var before=G.rel[id]?JSON.parse(JSON.stringify(G.rel[id])):{like:0,trust:30,favor:0};
    var r0=G.story.regrets.length, c0=G.story.chron.length, l0=G.story.ledger.length;
    var ev=HX.story.fire(p,c,b,{npcId:id});
    render();
    return {ev:!!ev,title:ev&&ev.title,textLen:ev&&ev.text?ev.text.length:0,
      placeholder:ev?/\{[A-Z_]+\}/.test(ev.text+ev.choices.map(function(x){return x.t+x.d;}).join('')):true,
      choices:ev?ev.choices.length:0,npc:id,name:b.NAME,role:b.ROLE,before:before,r0:r0,c0:c0,l0:l0};
  })()`);
  await sleep(300);
  const alDom = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev');
    return {modal:!!m,head:!!document.querySelector('.v9-ev-head'),choices:document.querySelectorAll('.v9-ev .choice, .v9-ev .opt, .v9-ev .choices button').length};
  })()`);
  ok("ally-ask event fires with real close NPC and 3 choices", alA.ev && alA.choices === 3 && !alA.placeholder && alA.textLen > 80 && alDom.modal && alDom.head, { alA, alDom });
  await page.eval("(function(){choose(1);return true;})()");
  await sleep(250);
  const alAfter = await page.eval(`(function(){
    var s=G.story;
    var id=Object.keys(s.mem).filter(function(k){return (s.mem[k]||[]).some(function(x){return x.k==='签了字';});})[0]||'';
    var last=s.chron[s.chron.length-1], lg=s.ledger[s.ledger.length-1], rg=s.regrets[s.regrets.length-1];
    var mem=(s.mem[id]||[]).slice(-1)[0]||null;
    var r=G.rel[id]||null;
    return {id:id,chronTitle:last&&last.title,ledgerTitle:lg&&lg.title,
      mem:mem&&{k:mem.k,t:mem.t},regret:rg&&{text:rg.text,tag:rg.tag},
      rel:r?{like:r.like,trust:r.trust,favor:r.favor}:null,
      regretText:rg?String(rg.text||''):''};
  })()`);
  ok("ally-ask signing writes chron/mem/ledger/regret/rel", alAfter.chronTitle === "签字担保" && alAfter.mem && alAfter.mem.k === "签了字" && alAfter.ledgerTitle === "签字担保盟友" && !!alAfter.regret && alAfter.regret.tag === "pol" && alAfter.regretText.indexOf(alA.name) >= 0 && !!alAfter.rel && alAfter.rel.favor >= 3, alAfter);

  /* 3) 会议桌上的反对/支持都有人情与立场来由，不是干巴巴的站队 */
  const meet = await page.eval(`(function(){
    if(typeof openMeeting!=='function') return {err:'no openMeeting'};
    G.lastMeetMo=0; G.energy=100; G.queue=[]; G.screen=null;
    try{ openMeeting(); }catch(e){ return {err:String(e&&e.message||e)}; }
    var ms=G.meetState;
    if(!ms) return {no:true};
    var rs=ms.attendees.map(function(id){
      var n=findNpc(id)||{};
      return {id:id,name:n.name||'',st:attendeeStance(id,0),why:stanceReason(id,0)};
    });
    var good=rs.filter(function(x){ return /派|底线|通气|拉走|关系|看重|合拍|胃口|划算|拿定主意|站|帮/.test(x.why||''); }).length;
    return {key:ms.key,n:rs.length,good:good,empty:rs.filter(function(x){return !x.why;}).length,sample:rs.slice(0,3)};
  })()`);
  ok("meeting stance reasons explain human/faction motives", !meet.err && !meet.no && meet.n >= 2 && meet.empty === 0 && meet.good === meet.n, meet);

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
