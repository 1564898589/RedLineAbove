// 阶段20：企业主 ↔ 人脉/NPC 统一（落名册、真好感、真记忆、交班、破产带走当家人）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results=[]; function rec(n,ok,d){results.push({n,ok}); console.log((ok?"PASS ":"FAIL ")+n+(d?"  :: "+d:""));}
function j(o){return JSON.stringify(o);}

const FRESH=`(function(){
  localStorage.clear();
  window.confirm=function(){return true;};
  startGame('county',4242,'jianglan');
  G.queue=[];G.screen=null;G.energy=100;
  return true;
})()`;

const PROJ_FRESH=`(function(){
  localStorage.clear();
  window.confirm=function(){return true;};
  startGame('county',777001,'jianglan');
  G.rank=3;G.projects=[];ensureProjects();
  G.queue=[];G.screen=null;G.energy=100;
  var p=G.projects.filter(function(x){return !x.done;})[0];
  p.progress=30;p.stageIdx=2;p.contractor=null;p.awardSeen=0;p.awardWait=0;
  HX.dyn.monthTick(G);
  return true;
})()`;

const PICK_AWARD=function(idx){ return `(function(){
  var p=G.projects.filter(function(x){return !x.done;})[0];
  var h=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;})[0];
  if(!h)return {err:'no card'};
  G.queue=[h];choose(${idx});
  return {way:p.contractor?p.contractor.way:null,enId:p.contractor?p.contractor.enId:null,pid:p.id};
})()`; };

export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // 1) 没打过交道：名册里没有生意人，人脉卡也没有这一栏
  await page.eval(FRESH);
  const pre=await page.eval(`(function(){
    HX.dyn.ensureAll(G);
    var biz=G.world.npcs.filter(function(x){return x.biz;}).length;
    return {biz:biz,hasSub:peopleCardHtml().indexOf('生意上的人')>=0};
  })()`);
  rec("没打过交道：企业主还没进名册、人脉卡没有这一栏", pre.biz===0&&pre.hasSub===false, j(pre));

  // 2) 收礼 → 企业主落成真 NPC
  const take=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(x){return x.status!=='bankrupt';})[0];
    var ev=HX.dyn.giftEvent(G,en,null);
    G.queue=[];queueEvent(ev);choose(0);
    var npc=en.ownerId?findNpc(en.ownerId):null;
    var rel=npc?getRel(npc.id):null;
    window.__bizEn=en.id;window.__bizNpc=npc?npc.id:null;
    return {id:en.ownerId,biz:!!(npc&&npc.biz),tier:npc&&npc.tier,level:npc&&npc.level,
      title:npc&&npc.title,alive:!!(npc&&npc.alive),status:npc&&npc.status,
      name:npc&&npc.name,enName:en.name,like:rel&&rel.like,ownerLike:en.owner.like,
      mem:(npc&&npc.mem||[]).map(function(m){return m.text;}).join('|'),
      nBiz:G.world.npcs.filter(function(x){return x.biz;}).length};
  })()`);
  rec("收礼后企业主落成真 NPC（biz/level 0/董事长）",
    take.biz===true&&take.tier==='biz'&&take.level===0&&take.title===take.enName+'董事长'&&take.alive===true&&take.status==='active',
    j({id:take.id,biz:take.biz,tier:take.tier,level:take.level,title:take.title,status:take.status}));
  rec("好感与旧账两头对齐：rel.like 与 en.owner.like 同涨 25",
    take.like===25&&take.ownerLike===25, j({rel:take.like,owner:take.ownerLike}));
  rec("企业主记住了这一笔", take.mem.indexOf('送了一份礼给你')>=0, take.mem);

  // 3) 人脉卡「生意上的人」+ 人物卡打得开、不受行政层级限制
  const card=await page.eval(`(function(){
    var npc=findNpc(window.__bizNpc);
    var c=peopleCardHtml();
    var reach=reachOf(npc);
    var nameInCard=c.indexOf(npc.name)>=0,sub=c.indexOf('生意上的人')>=0;
    G.screen=null;G.queue=[];G.ended=false;
    openPerson(npc.id);render();
    var t=document.body.innerText;
    var opened=G.personView===npc.id;
    var txtOk=t.indexOf(npc.name)>=0&&t.indexOf('董事长')>=0&&t.indexOf('undefined')<0;
    closePerson();
    return {sub:sub,nameInCard:nameInCard,reach:reach,opened:opened,txtOk:txtOk};
  })()`);
  rec("人脉卡出现「生意上的人」并念出他的名字", card.sub===true&&card.nameInCard===true, j(card));
  rec("企业主不受行政层级限制：reachOf=0、人物卡头衔无 undefined", card.reach===0&&card.opened===true&&card.txtOk===true, j(card));

  // 4) 企业主不是官：不进同级对手册、不参与官员腐化推演
  const notOff=await page.eval(`(function(){
    var npc=findNpc(window.__bizNpc);
    var rk=G.rank;G.rank=0;
    var inPeer=peerRivals().some(function(p){return p.id===npc.id;});
    G.rank=rk;
    var r0=npc.risk,p0=npc.probity,s0=npc.status;
    npcGovernTick([]);
    return {inPeer:inPeer,riskSame:npc.risk===r0,probSame:npc.probity===p0,status:npc.status,level0:npc.level===0};
  })()`);
  rec("企业主不进同级对手册、不被官员腐化推演碰", notOff.inPeer===false&&notOff.riskSame===true&&notOff.probSame===true&&notOff.status==='active', j(notOff));

  // 5) 陪标：中选的 +30，另外两家也落成 NPC、+8
  await page.eval(PROJ_FRESH);
  const ring=await page.eval(`(function(){
    var p=G.projects.filter(function(x){return !x.done;})[0];
    var cands=HX.dyn.awardCandidates(G,p).map(function(en){return {id:en.id,name:en.name};});
    var h=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;})[0];
    G.queue=[h];choose(2);
    var winId=p.contractor&&p.contractor.enId;
    var rows=cands.map(function(c){
      var en=HX.dyn.findEnt(G,c.id);var npc=en.ownerId?findNpc(en.ownerId):null;var rel=npc?getRel(npc.id):null;
      return {name:c.name,win:c.id===winId,biz:!!(npc&&npc.biz),like:rel?rel.like:null,known:rel?rel.known:null,
        mem:(npc&&npc.mem&&npc.mem.length)?npc.mem[0].text:''};
    });
    return {n:cands.length,rows:rows};
  })()`);
  const rw=ring.rows.filter(function(x){return x.win;})[0]||{};
  const ro=ring.rows.filter(function(x){return !x.win;});
  rec("陪标：中选的 +30，陪标的一家或两家各 +8、都落成 NPC",
    ring.n>=2&&ring.rows.every(function(x){return x.biz;})&&rw.like===30&&rw.mem.indexOf('中了标')>=0
      &&ro.length===ring.n-1&&ro.every(function(x){return x.like===8&&x.mem==='陪了一趟标';}),
    j(ring));

  // 6) 退居二线：名誉董事长留名册、新当家人接班、好感按四成带过来
  await page.eval(FRESH);
  const retire=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(x){return x.status!=='bankrupt';})[0];
    G.queue=[];queueEvent(HX.dyn.giftEvent(G,en,null));choose(0);
    var p=findNpc(en.ownerId);var r0=getRel(p.id).like;
    p.age=70;p.health=90;
    var stub={range:function(){return 0;},chance:function(){return true;}};
    var out=[];var res=HX.dyn.bizTick(G,p,stub,out);
    var nx=en.ownerId?findNpc(en.ownerId):null;var nr=nx?getRel(nx.id):null;
    window.__succEn=en.id;
    return {res:res,status:p.status,title:p.title,alive:p.alive,oldId:p.id,newId:nx&&nx.id,
      newStatus:nx&&nx.status,newTitle:nx&&nx.title,newAlive:nx&&nx.alive,newLevel:nx&&nx.level,
      sameSur:nx&&p.name&&nx.name.charAt(0)===p.name.charAt(0),newAge:nx&&nx.age,
      like:nr&&nr.like,known:nr&&nr.known,r0:r0,mem:(nx&&nx.mem||[]).map(function(m){return m.text;}).join('|'),
      cacheName:en.owner&&en.owner.name,npcName:nx&&nx.name,again:HX.dyn.ownerNpc(G,en).id};
  })()`);
  rec("退居二线：老的成名誉董事长留在名册，新的当家人接班",
    retire.res==='retire'&&retire.status==='retire'&&/名誉董事长$/.test(retire.title)&&retire.alive===true
      &&retire.newId&&retire.newId!==retire.oldId&&retire.newStatus==='active'&&retire.newAlive===true
      &&/董事长$/.test(retire.newTitle)&&!/名誉/.test(retire.newTitle)&&retire.newLevel===0
      &&retire.newId===retire.again,
    j(retire));
  rec("接班认得出来：同姓、年轻一截、好感按四成带过来、记忆里有交班",
    retire.sameSur===true&&retire.newAge>=24&&retire.newAge<=52&&retire.like===Math.round(retire.r0*0.4)
      &&retire.cacheName===retire.npcName&&retire.mem.indexOf('接了班')>=0,
    j({sameSur:retire.sameSur,newAge:retire.newAge,like:retire.like,r0:retire.r0,mem:retire.mem}));

  // 7) 去世：发商界讣闻，摊子交班，ownerNpc 认新人不认故人
  const die=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(x){return x.status!=='bankrupt'&&x.id!==window.__succEn;})[0];
    G.queue=[];queueEvent(HX.dyn.giftEvent(G,en,null));choose(0);
    var p=findNpc(en.ownerId);p.health=5;
    var stub={range:function(){return 0;},chance:function(){return false;}};
    var out=[];var res=HX.dyn.bizTick(G,p,stub,out);
    var nx=en.ownerId?findNpc(en.ownerId):null;
    return {res:res,alive:p.alive,status:p.status,kind:out[0]&&out[0].kind,text:out[0]&&out[0].text,
      newId:nx&&nx.id,oldId:p.id,newAlive:nx&&nx.alive,cache:en.owner&&en.owner.name,npcName:nx&&nx.name,
      ownerNpcId:HX.dyn.ownerNpc(G,en).id,cardHasOld:peopleCardHtml().indexOf(p.name)>=0,
      cardHasNew:peopleCardHtml().indexOf(nx?nx.name:'')>=0};
  })()`);
  rec("去世：商界讣闻进风闻，摊子交班，ownerNpc 认新当家人",
    die.res==='die'&&die.alive===false&&die.status==='dead'&&die.kind==='death'&&/商界人物/.test(die.text)
      &&die.newId&&die.newId!==die.oldId&&die.newAlive===true&&die.ownerNpcId===die.newId
      &&die.cache===die.npcName&&die.cardHasOld===false&&die.cardHasNew===true,
    j(die));

  // 8) 承建企业破产：当家人跟着出局，人脉卡不再挂他
  await page.eval(PROJ_FRESH);
  const dir=await page.eval(PICK_AWARD(1));
  const bust=await page.eval(`(function(){
    var p=G.projects.filter(function(x){return x.id==='${dir.pid}'||!x.done;})[0];
    var en=HX.dyn.findEnt(G,p.contractor.enId);
    var npc=en.ownerId?findNpc(en.ownerId):null;
    var before=npc?npc.status:null;
    p.spent=Math.round(p.cost*0.5);p.spentLast=0;
    en.risk=80;en.status='bankrupt';
    HX.dyn.contractTick(G,null);
    var after=npc?npc.status:null;
    var card=peopleCardHtml();
    var inContacts=bizContacts().some(function(x){return npc&&x.wid===npc.id;});
    return {hadNpc:!!npc,before:before,after:after,note:npc&&npc.note,
      cardHas:inContacts,hasSub:card.indexOf('生意上的人')>=0,
      feed:(G.dyn.feed[0]||{}).text||''};
  })()`);
  rec("承建企业破产：当家人跟着出局，人脉卡不再挂他",
    bust.hadNpc===true&&bust.before==='active'&&bust.after==='removed'&&bust.cardHas===false&&bust.hasSub===false,
    j(bust));

  // 9) 年度推演：livingTickYear 把企业主交给 bizTick（年纪 +1，不被当官提拔）
  await page.eval(FRESH);
  const live=await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(x){return x.status!=='bankrupt';})[0];
    G.queue=[];queueEvent(HX.dyn.giftEvent(G,en,null));choose(0);
    var npc=findNpc(en.ownerId);npc.age=40;
    var a0=npc.age,term0=(npc.terms||[]).length,err=null;
    try{G.year+=1;livingTickYear();}catch(e){err=e&&e.message;}
    return {err:err,a0:a0,a1:npc.age,term0:term0,term1:(npc.terms||[]).length,stillBiz:npc.biz===true,status:npc.status};
  })()`);
  rec("年度推演不炸：企业主按 biz 走（年纪 +1、不进官员提拔）",
    live.err===null&&live.a1===live.a0+1&&live.term1===live.term0&&live.stillBiz===true, j(live));

  // 10) 存档往返：当家人的指针与记忆原样回来
  const rt=await page.eval(`(function(){
    function snap(en){
      var npc=en.ownerId?findNpc(en.ownerId):null,rel=en.ownerId?getRel(en.ownerId):null;
      return JSON.stringify({oid:en.ownerId,name:en.owner&&en.owner.name,like:en.owner&&en.owner.like,
        npc:npc?{id:npc.id,name:npc.name,biz:npc.biz,enId:npc.enId,tier:npc.tier,level:npc.level,
          title:npc.title,status:npc.status,alive:npc.alive,age:npc.age,mem:npc.mem,terms:npc.terms}:null,
        rel:rel?{like:rel.like,known:rel.known,trust:rel.trust}:null});
    }
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(x){return x.ownerId;})[0];
    var before=snap(en),id=en.id;
    save();G=null;continueGame();
    var row2=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en2=row2.enterprises.filter(function(x){return x.id===id;})[0];
    var after=snap(en2);
    return {same:before===after,len:before.length,biz:!!(findNpc(en2.ownerId)||{}).biz};
  })()`);
  rec("企业主 NPC、ownerId 与关系随存档往返不变", rt.same===true&&rt.biz===true, j({same:rt.same,len:rt.len}));

  // 11) 自检与异常
  const self=await page.eval(`(function(){return {flags:HX.dyn.selfTest(G),dbg:HX_DEBUG.dynamics()};})()`);
  rec("HX.dyn 闭环自检无告警", Array.isArray(self.flags)&&self.flags.length===0&&self.dbg.ok===true, j(self));
  rec("运行时无控制台异常", page.errors.length===0, page.errors.slice(0,3).join(" | "));

  const pass=results.filter(function(r){return r.ok;}).length;
  console.log("SUMMARY: "+pass+"/"+results.length);
  return pass===results.length;
}
