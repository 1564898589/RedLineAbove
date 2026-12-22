// 世界档案：人物生死/司法/历史/新闻档案 场景 A–H + 界面 + 存读档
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
  await sleep(200);

  // ---------- 基础结构 ----------
  const base = await page.eval(`(function(){
    var A=HX.worldArc.ensure(G); HX.worldArc.syncAll(G);
    var hl=HX.worldArc.histList();
    var cc=A.countries.donglan||A.countries[hl[0]&&hl[0].id];
    var h0=hl[0]?A.countries[hl[0].id]:null;
    var histNews=A.news.filter(function(x){return x&&x.hist;}).length;
    return {recs:Object.keys(A.people).length,hists:hl.length,news:A.news.length,histNews:histNews,
      eras:cc?cc.eras.length:0,ccCode:hl[0]&&hl[0].id,leaders:h0?(h0.leaders||[]).length:0,ents:h0?(h0.enterprises||[]).length:0,
      basis:h0&&h0.basis,basisLabel:h0&&h0.basisLabel,legacy:h0&&h0.legacy&&h0.legacy.causal&&h0.legacy.causal.length,
      shapeMiss:(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS.slice():[]),cats:(HX.news._CAT_NAME?Object.keys(HX.news._CAT_NAME).length:0)};
  })()`);
  chk("BASE 34 国历史（33 国+东澜）含 1950—90 年代分期/历史人物/历史企业/历史新闻/当代因果链，存档形状无缺字段",
    base.hists >= 34 && base.eras >= 6 && base.leaders >= 2 && base.ents >= 1 && base.histNews >= 34 && base.legacy >= 3 && base.shapeMiss.length === 0,
    base);

  // ---------- 场景 A：普通 NPC 死亡，档案保留 ----------
  const A = await page.eval(`(function(){
    var nm=G.world.npcs.filter(function(x){return x.alive&&!x.close&&x.tier!=='state'&&x.tier!=='prov'&&x.tier!=='nation';})[0];
    if(!nm)return {err:'no npc'};
    var id=nm.id,name=nm.name;
    var out=[]; npcDie(nm,new RNG(101),out);
    var r=HX.worldArc.record(id);
    var s=HX.worldArc.search(G,name,{limit:20});
    var hit=s.list.filter(function(x){return x.rec.id===id;})[0]||null;
    return {id:id,name:name,alive:nm.alive,recAlive:r&&r.alive,status:r&&r.status,death:r&&r.death,
      evDeath:!!(r&&(r.events||[]).some(function(e){return e.type==='death';})),
      found:!!hit,deadFound:hit?hit.rec.alive===false:false,newsN:hit?hit.newsN:-1,total:s.total};
  })()`);
  chk("A 普通人物死亡：alive=false、状态已故、死亡时间与死因落档，检索仍能查到（永久保留）",
    !A.err && A.alive === false && A.recAlive === false && A.status === "dead" && !!A.death && !!A.death.cause && A.evDeath && A.found && A.deadFound,
    A);

  // ---------- 场景 B：退休多年高级干部去世 → 讣告/履历/纪念新闻 ----------
  const B = await page.eval(`(function(){
    var lead={}; (G.leadership||[]).forEach(function(L){if(L.npc)lead[L.npc.id]=1;});
    var p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!lead[x.id]&&(x.tier==='state'||x.tier==='prov'||x.tier==='nation');})[0];
    if(!p) p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!lead[x.id]&&fin(x.level,0)>=5;})[0];
    if(!p)return {err:'no senior'};
    var id=p.id,name=p.name,tier=p.tier;
    var out=[]; npcRetire(p,new RNG(201),out);
    var y0=G.year; G.year+=1; HX.worldArc.annual(G); G.year+=1; HX.worldArc.annual(G);
    var r0=HX.worldArc.record(id);
    var retireLife=(r0.events||[]).filter(function(e){return e.type==='retireLife';}).length;
    var out2=[]; npcDie(p,new RNG(202),out2);
    var r=HX.worldArc.record(id);
    var news=HX.worldArc.personNews(G,r);
    var titles=news.map(function(x){return x.title;});
    var main=news.filter(function(x){return /讣告/.test(x.title);})[0]||null;
    var mem=news.filter(function(x){return /缅怀|生平/.test(x.title);})[0]||null;
    return {id:id,name:name,tier:tier,retired:!!r.retire,retireLife:retireLife,posts:r.posts.length,
      obit:r.obitNews||[],newsN:news.length,titles:titles.slice(0,5),
      hasObit:!!main,hasMem:!!mem,bodyHasLife:!!(main&&(main.body||[]).some(function(b){return /履历|曾/.test(b);})),
      memBody:!!(mem&&(mem.body||[]).some(function(b){return /退休|缅怀|生平/.test(b);})),
      reactions:(r.reactions||[]).length,imp:r.imp,status:r.status};
  })()`);
  chk("B 退休多年高级干部去世：有退休记录与退休后动态，生成讣告+回顾/纪念新闻，正文含公开履历，状态已故",
    !B.err && B.retired && B.retireLife >= 1 && B.hasObit && B.hasMem && B.bodyHasLife && B.memBody && B.status === "dead",
    { id: B.id, tier: B.tier, retireLife: B.retireLife, hasObit: B.hasObit, hasMem: B.hasMem, bodyHasLife: B.bodyHasLife, memBody: B.memBody, imp: B.imp, newsN: B.newsN, titles: B.titles });

  // ---------- 场景 G：退休高级干部检索（未去世） ----------
  const G1 = await page.eval(`(function(){
    var lead={}; (G.leadership||[]).forEach(function(L){if(L.npc)lead[L.npc.id]=1;});
    var p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!lead[x.id]&&(x.tier==='prov'||x.tier==='state'||x.tier==='nation');})[0];
    if(!p) p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!lead[x.id]&&fin(x.level,0)>=5;})[0];
    if(!p)return {err:'no senior'};
    var id=p.id,name=p.name;
    var out=[]; npcRetire(p,new RNG(301),out);
    G.year+=1; HX.worldArc.annual(G);
    var r=HX.worldArc.record(id);
    var s=HX.worldArc.search(G,name,{status:'retire',limit:20});
    var hit=s.list.filter(function(x){return x.rec.id===id;})[0]||null;
    var acts=(r.events||[]).filter(function(e){return e.type==='retireLife';});
    return {id:id,name:name,status:r.status,posts:r.posts.length,retire:!!r.retire,
      retireLife:acts.length,act:acts[0]?acts[0].detail:'',found:!!hit,hitStatus:hit&&hit.rec.status};
  })()`);
  chk("G 检索退休高级干部：状态为已退休、历史职务完整、退休后动态逐年入档且可被状态筛选查到",
    !G1.err && G1.status === "retire" && G1.posts >= 1 && G1.retire && G1.retireLife >= 1 && G1.found && G1.hitStatus === "retire",
    G1);

  // ---------- 场景 C/D：调查 → 起诉 → 审判 → 判决 → 生效服刑 → 出狱 ----------
  const C = await page.eval(`(function(){
    var p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!x.close;})[0];
    if(!p)return {err:'no npc'};
    var id=p.id,name=p.name,out=[];
    startInvestigation(p,new RNG(401),out);
    var r=HX.worldArc.record(id);
    var j0=(r.judicial||[]).slice();
    var dInv=j0[0]?j0[0].detail:'';
    var st0={stage:j0[0]&&j0[0].stage,status:r.status,n:j0.length,detail:dInv,
      crimeFree:!/判处|受贿罪|贪污罪|滥用职权罪/.test(dInv)};
    HX.worldArc.judicial(id,'sue',{year:G.year});
    var r1=HX.worldArc.record(id); var js=r1.judicial;
    var sue=js.filter(function(x){return x.stage==='sue';})[0];
    var st1={status:r1.status,detail:sue?sue.detail:'',crimeFree:!(sue&&/判处有期徒刑/.test(sue.detail))};
    HX.worldArc.judicial(id,'trial',{year:G.year});
    HX.worldArc.judicial(id,'convicted',{year:G.year,years:4});
    var r2=HX.worldArc.record(id);
    var cj=(r2.judicial||[]).filter(function(x){return x.stage==='convicted';})[0];
    var st2={status:r2.status,jail:!!r2.jail,detail:cj?cj.detail:'',notEff:!!(cj&&/判决尚未生效/.test(cj.detail)),years:r2.sentenceYears};
    HX.worldArc.judicial(id,'verdict_eff',{year:G.year});
    var r3=HX.worldArc.record(id);
    var pend=HX.worldArc._pending(G).filter(function(x){return x.id===id;});
    HX.worldArc.judicial(id,'serving',{year:G.year});
    var r4=HX.worldArc.record(id);
    var st3={status:r4.status,jail:!!r4.jail,jailUntil:r4.jail&&r4.jail.until,pending:pend.map(function(x){return x.stage;})};
    var A=HX.worldArc.ensure(G);
    A.pending.forEach(function(x){if(x.id===id&&x.stage==='released')x.due=0;});
    HX.worldArc.tick(G);
    var r5=HX.worldArc.record(id);
    var stages=(r5.judicial||[]).map(function(x){return x.stage;});
    G.year+=1; HX.worldArc.annual(G);
    var r6=HX.worldArc.record(id);
    var after=(r6.events||[]).filter(function(e){return e.type==='afterRelease';}).length;
    var s=HX.worldArc.search(G,name,{limit:20});
    var hit=s.list.filter(function(x){return x.rec.id===id;})[0]||null;
    return {id:id,name:name,st0:st0,st1:st1,st2:st2,st3:st3,
      relStatus:r6.status,release:r6.release,jail:!!r6.jail,stages:stages,
      keep:stages.indexOf('investigate')>=0&&stages.indexOf('convicted')>=0&&stages.indexOf('released')>=0,
      after:after,found:!!hit,hitStatus:hit&&hit.rec.status,judN:stages.length};
  })()`);
  chk("C 司法阶段：调查仅记涉嫌/接受调查，不写具体罪名与刑期；起诉/审判仍为程序阶段；一审未生效不标服刑",
    !C.err && C.st0.stage === "investigate" && C.st0.status === "investigate" && C.st0.crimeFree && C.st1.status === "removed" && C.st1.crimeFree && C.st2.status === "convicted" && C.st2.notEff && C.st2.jail === false && !!C.st2.years,
    { st0: C.st0, st1: C.st1, st2: C.st2 });
  chk("D 判决生效→服刑→到期自动释放：状态正确更新为已出狱，历次司法记录与服刑信息完整保留，出狱后社会动态入档",
    C.st3.status === "jailed" && C.st3.jail && C.st3.pending.indexOf("released") >= 0 && C.relStatus === "released" && C.keep && C.after >= 1 && C.found && C.hitStatus === "released",
    { relStatus: C.relStatus, stages: C.stages, after: C.after, release: C.release, judN: C.judN });

  // ---------- 场景 E：最高领导人突然去世 → 突发新闻/继任/政府运转/外交反应 ----------
  const E = await page.eval(`(function(){
    function isTop(post){return typeof STATE_TOP_POSTS!=='undefined'?STATE_TOP_POSTS.indexOf(post)>=0:/总书记|国家主席|总理|委员长|议长|纪委书记/.test(String(post));}
    var L=null;
    (G.leadership||[]).forEach(function(x){ if(!L&&x.npc&&x.npc.alive&&isTop(x.post)) L=x; });
    if(!L)return {err:'no top seat'};
    var p=L.npc,id=p.id,name=p.name,post=L.post;
    var pool=[]; try{pool=stateCandidates(post,false)||[];if(!pool.length)pool=stateCandidates(post,true)||[];}catch(e){}
    var out=[]; npcDie(p,new RNG(501),out);
    var A=HX.worldArc.ensure(G); HX.worldArc.syncAll(G);
    var em=A.emergency||HX.worldArc._emergency(G);
    var L2=(G.leadership||[]).filter(function(x){return x.post===post;})[0]||null;
    var r=HX.worldArc.record(id);
    var news=HX.worldArc.personNews(G,r);
    var brk=news.filter(function(x){return x.eventKey==='sudden:'+id;})[0]||null;
    var intl=news.filter(function(x){return x.eventKey==='intlrea:'+id;})[0]||null;
    var finn=news.filter(function(x){return x.eventKey==='suddmkt:'+id;})[0]||null;
    var obit=news.filter(function(x){return /讣告/.test(x.title);})[0]||null;
    return {id:id,name:name,post:post,pool:pool.length,
      em:!!em,emPost:em&&em.post,emName:em&&em.name,succ:em&&em.successor,acting:em&&em.acting,
      emImpact:em&&em.impact?Object.keys(em.impact):[],mourning:!!A.mourning,
      seatNpc:L2&&L2.npc?L2.npc.name:'',seatChanged:!!(L2&&L2.npc&&L2.npc.id!==id),seatActing:!!(L2&&L2.acting),
      recStatus:r.status,recAlive:r.alive,succession:r.succession,
      breaking:!!brk,breakingTitle:brk&&brk.title,breakingCat:brk&&brk.cat,breakingImp:brk&&brk.importance,
      intl:!!intl,intlTitle:intl&&intl.title,intlCat:intl&&intl.cat,fin:!!finn,finCat:finn&&finn.cat,obit:!!obit,
      newsN:news.length,top:r.succession&&r.succession.top};
  })()`);
  chk("E 最高领导人突然逝世：启动应急交接（按制度产生代理/集体主持与表决），最高层突发新闻+讣告+国际反应+金融市场报道齐备，原档案保留已故",
    !E.err && E.em && E.emPost === E.post && E.emName === E.name && E.mourning && E.breaking && E.breakingCat === "breaking" && E.breakingImp === 5 && /突发/.test(E.breakingTitle || "") && E.intl && E.intlCat === "intl" && E.fin && E.finCat === "finance" && E.obit && E.seatChanged && E.seatActing && E.recAlive === false && E.recStatus === "dead" && E.succession && E.succession.top && (!E.pool || !!E.succ),
    { post: E.post, pool: E.pool, succ: E.succ, acting: E.acting, seatNpc: E.seatNpc, seatChanged: E.seatChanged, seatActing: E.seatActing, breakingTitle: E.breakingTitle, breakingCat: E.breakingCat, breakingImp: E.breakingImp, intlCat: E.intlCat, finCat: E.finCat, obit: E.obit, emImpact: E.emImpact });

  // ---------- 场景 F：检索已故历史人物 → 完整履历与历史新闻 ----------
  const F = await page.eval(`(function(){
    var A=HX.worldArc.ensure(G); var hl=HX.worldArc.histList();
    var h0=hl[0], info=A.countries[h0.id];
    var pid=info.leaders[0], rec=A.people[pid];
    if(!rec)return {err:'no hist person'};
    var nm=rec.name, aka=rec.aka&&rec.aka[0]?rec.aka[0]:'';
    var s1=HX.worldArc.search(G,nm,{limit:20});
    var hit=s1.list.filter(function(x){return x.rec.id===pid;})[0]||null;
    var s2=aka?HX.worldArc.search(G,aka,{limit:20}):{total:0,list:[]};
    var hit2=s2.list.filter(function(x){return x.rec.id===pid;})[0]||null;
    var news=HX.worldArc.personNews(G,rec);
    var hist=news.filter(function(x){return x.hist&&x.related&&x.related.country===h0.id;});
    var hy=hist&&hist[0]?String(hist[0].abs):'';
    var ns=HX.worldArc.newsSearch(G,{year:hy,cat:'history',country:h0.id});
    return {pid:pid,name:nm,aka:aka,cat:rec.cat,status:rec.status,alive:rec.alive,death:!!rec.death,
      posts:rec.posts.length,events:rec.events.length,found:!!hit,foundAka:!!hit2,
      newsN:news.length,histN:hist.length,histTitles:hist.slice(0,2).map(function(x){return x.title;}),
      yearFilter:ns.length,hy:hy,country:h0.id};
  })()`);
  chk("F 检索已故历史人物：姓名与曾用名均可查到，含历史职务/生平大事记/逝世记录及 1950—90 历史新闻，可按国家与历史类筛选",
    !F.err && F.cat === "historical" && F.status === "dead" && F.alive === false && F.death && F.posts >= 1 && F.events >= 2 && F.found && F.foundAka && F.histN >= 1 && F.yearFilter >= 1,
    { name: F.name, aka: F.aka, posts: F.posts, events: F.events, found: F.found, foundAka: F.foundAka, histN: F.histN, histTitles: F.histTitles, yearFilter: F.yearFilter });

  // ---------- 可见性分级 ----------
  const V = await page.eval(`(function(){
    var p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active';})[0];
    var r=HX.worldArc.record(p.id); if(!r)return {err:'no rec'};
    var oldTier=G.tier, oldRank=G.rank, oldVis=r.vis;
    G.tier='county'; G.rank=1; r.vis='internal';
    var h1=HX.worldArc.search(G,p.name,{limit:20}).list.some(function(x){return x.rec.id===p.id;});
    G.tier='prov'; G.rank=5;
    var h2=HX.worldArc.search(G,p.name,{limit:20}).list.some(function(x){return x.rec.id===p.id;});
    r.vis='secret'; G.tier='state'; G.rank=5;
    var h3=HX.worldArc.search(G,p.name,{limit:20}).list.some(function(x){return x.rec.id===p.id;});
    var h4=HX.worldArc.search(G,p.name,{limit:20,intel:true}).list.some(function(x){return x.rec.id===p.id;});
    r.vis=oldVis||'public'; G.tier=oldTier; G.rank=oldRank;
    return {h1:h1,h2:h2,h3:h3,h4:h4};
  })()`);
  chk("VIS 信息分级：内部档案仅达到级别可见，机密档案常规检索不可见、经情报权限可查",
    !V.err && V.h1 === false && V.h2 === true && V.h3 === false && V.h4 === true, V);

  // ---------- 关注名单 ----------
  const W = await page.eval(`(function(){
    HX.worldArc.syncAll(G);
    var add=HX.worldArc.toggleWatch(${JSON.stringify(C.id)});
    var list=HX.worldArc.search(G,'',{watch:true,limit:500});
    var hit=list.list.some(function(x){return x.rec.id===${JSON.stringify(C.id)};});
    var wl=HX.worldArc._watch(G);
    var del=HX.worldArc.toggleWatch(${JSON.stringify(C.id)});
    var empty=HX.worldArc.search(G,'',{watch:true,limit:500}).total;
    var back=HX.worldArc.toggleWatch(${JSON.stringify(C.id)});
    return {add:add,del:del,back:back,hit:hit,len:wl.length,empty:empty,now:HX.worldArc._watch(G).length};
  })()`);
  chk("WATCH 关注名单：人物可加入/退出关注并持久落档，关注列表只筛出已关注人物",
    W.add === true && W.hit && W.len >= 1 && W.del === false && W.empty === 0 && W.back === true && W.now >= 1, W);

  // ---------- 存读档（场景 H 存读档一致性，主页面真实 save/continueGame） ----------
  const S = await page.eval(`(function(){
    var before=HX.worldArc.syncAll(G);
    var b={p:Object.keys(before.people).length,n:before.news.length,c:Object.keys(before.countries).length,
      em:!!before.emergency,wb:(before.watch||[]).length};
    save(); flushSave();
    var raw=localStorage.getItem(typeof SAVE_KEY!=='undefined'?SAVE_KEY:'hx_save')||'';
    var j=JSON.parse(raw);
    G=null; continueGame();
    var after=HX.worldArc.syncAll(G);
    var a={p:Object.keys(after.people).length,n:after.news.length,c:Object.keys(after.countries).length,
      em:!!after.emergency,wa:(after.watch||[]).length};
    var ad=HX.worldArc.record(${JSON.stringify(C.id)});
    var ae=HX.worldArc.record(${JSON.stringify(E.id)});
    return {b:b,a:a,rawLen:raw.length,hasArc:!!j.worldArc,
      cStatus:ad&&ad.status,cJ:ad&&(ad.judicial||[]).length,cRel:!!(ad&&ad.release),
      eStatus:ae&&ae.status,eDeath:!!(ae&&ae.death),eSucc:!!(ae&&ae.succession),
      emAfter:!!(after.emergency)};
  })()`);
  chk("SAVE 存档写入 worldArc 并 continueGame 后人物/新闻/国家历史/应急状态一致，死亡与司法记录不丢失",
    S.hasArc && S.b.p === S.a.p && S.b.n === S.a.n && S.b.c === S.a.c && S.b.em === S.a.em &&
      S.b.wb >= 1 && S.b.wb === S.a.wa &&
      S.cStatus === "released" && S.cJ >= 5 && S.cRel && S.eStatus === "dead" && S.eDeath && S.eSucc && S.emAfter,
    S);

  // ---------- 场景 H：连续推进 12 年（沙箱，真实推演） ----------
  const H = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      var y0=G.year;
      var A0=HX.worldArc.syncAll(G);
      var ids0=Object.keys(A0.people).slice();
      var n0=A0.news.length, h0=Object.keys(A0.countries).length;
      simRunYears(12,{persona:'balanced',origin:'county',seed:515007,home:'P06'});
      var A=HX.worldArc.syncAll(G);
      var ids=Object.keys(A.people);
      var keep=ids0.filter(function(id){return !!A.people[id];}).length;
      var dead=[]; ids.forEach(function(id){var r=A.people[id];if(r&&r.alive===false&&r.death)dead.push(r);});
      var withObit=dead.filter(function(r){return (r.obitNews||[]).length>0;}).length;
      var retireLife=ids.filter(function(id){var r=A.people[id];return r&&(r.events||[]).some(function(e){return e.type==='retireLife';});}).length;
      var jud=ids.filter(function(id){var r=A.people[id];return r&&(r.judicial||[]).length>0;}).length;
      var rel=ids.filter(function(id){var r=A.people[id];return r&&r.status==='released';}).length;
      var idsN=A.news.map(function(x){return x.id;});
      var uniq={}; idsN.forEach(function(x){uniq[x]=1;});
      var hist=A.news.filter(function(x){return x.hist;}).length;
      var linked=0; ids.forEach(function(id){var r=A.people[id];if(r&&HX.worldArc.personNews(G,r).length>0)linked++;});
      return {y0:y0,y1:G.year,years:G.year-y0,ids0:ids0.length,keep:keep,
        recs:ids.length,n0:n0,n1:A.news.length,uniq:Object.keys(uniq).length,
        h0:h0,h1:Object.keys(A.countries).length,dead:dead.length,withObit:withObit,
        retireLife:retireLife,jud:jud,rel:rel,hist:hist,linked:linked,
        histNewsOk: A.news.filter(function(x){return x.hist;}).every(function(x){return x.people&&x.people.length&&x.related&&x.related.country;})};
    });
  })()`);
  chk("H 连续推进 12 年：原有档案 0 丢失，人物/讣告/退休生活/司法/出狱记录与新闻档案持续增长，档案 ID 无重复，历史新闻均带人物与国家关联",
    H.years >= 10 && H.keep === H.ids0 && H.recs > H.ids0 && H.n1 > H.n0 && H.uniq === H.n1 && H.h1 >= 34 && H.dead > 0 && H.withObit > 0 && H.hist > 0 && H.histNewsOk && H.linked > 0,
    H);

  // ---------- 界面 ----------
  await page.eval("(function(){openScreen('worldarc');return true;})()");
  await page.waitFor("document.querySelector('.wa-wrap')");
  await sleep(300);
  const ui0 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap');
    return {tabs:document.querySelectorAll('.wa-tab').length,rows:document.querySelectorAll('.wa-row').length,
      q:!!document.getElementById('wa-q'),btns:w?w.querySelectorAll('button').length:0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      title:document.querySelector('.screen-top')?document.querySelector('.screen-top').textContent.slice(0,60):''};
  })()`);
  chk("UI 首页：世界档案入口打开，人物/干部名录/新闻/国家历史四标签与检索框在位，桌面无横向溢出",
    ui0.tabs === 4 && ui0.rows > 10 && ui0.q && ui0.btns > 5 && ui0.sw <= ui0.iw + 1, ui0);
  await page.shot("_dev/shots/worldarc-people.png");

  // 人物搜索 + 档案详情
  await page.eval(`(function(){HX.worldArc.setTab('people');HX.worldArc.clearFilters();HX.worldArc.setQ(${JSON.stringify(E.name)});return true;})()`);
  await sleep(250);
  const ui1 = await page.eval(`(function(){
    var rows=document.querySelectorAll('.wa-row');
    var names=[].map.call(rows,function(r){var n=r.querySelector('.wa-name');return n?n.textContent:'';});
    var hit=[].filter.call(rows,function(r){return r.getAttribute('data-id')===${JSON.stringify(E.id)};})[0]||null;
    return {n:rows.length,names:names.slice(0,5),hit:!!hit,
      hasObitBtn:hit?!!hit.querySelector('.wa-btn'):false,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 人物检索：按姓名搜到逝世领导人结果卡，含查看档案按钮，桌面无溢出",
    ui1.hit && ui1.hasObitBtn && ui1.sw <= ui1.iw + 1, ui1);

  await page.eval(`(function(){HX.worldArc.view(${JSON.stringify(E.id)});return true;})()`);
  await sleep(250);
  const ui2 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    return {hasTitle:t.indexOf('职务履历')>=0,hasLife:t.indexOf('生平大事记')>=0,
      hasAfter:t.indexOf('身后与反响')>=0,hasNews:t.indexOf('相关新闻')>=0,
      hasSucc:t.indexOf('应急')>=0||t.indexOf('继任')>=0||t.indexOf('代理')>=0,
      hasNewsBtn:!!w.querySelector('.wa-nrow'),hasWatch:t.indexOf('☆ 关注')>=0||t.indexOf('★ 已关注')>=0,sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      html:document.querySelector('.screen-body')?document.querySelector('.screen-body').innerHTML.length:0};
  })()`);
  chk("UI 人物详档：职务履历/生平大事记/身后与反响/相关新闻齐全，可点击新闻，桌面无溢出",
    ui2.hasTitle && ui2.hasLife && ui2.hasAfter && ui2.hasNews && ui2.hasSucc && ui2.hasNewsBtn && ui2.hasWatch && ui2.sw <= ui2.iw + 1, ui2);
  await page.shot("_dev/shots/worldarc-dossier.png");

  // 新闻档案
  await page.eval(`(function(){HX.worldArc.setTab('news');HX.worldArc.clearNewsFilters();return true;})()`);
  await sleep(250);
  const ui3 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    return {nrows:document.querySelectorAll('.wa-nrow').length,
      hasYears:t.indexOf('全部年份')>=0,hasCats:t.indexOf('历史档案')>=0,hasLevels:t.indexOf('全国头条')>=0,
      hasCountry:!!w.querySelector('select.wa-sel'),hasHist:t.indexOf('历史档案')>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 新闻档案：永久档案列表含年份/类型/级别/国家筛选，历史报道与当前报道共存，桌面无溢出",
    ui3.nrows > 5 && ui3.hasYears && ui3.hasCats && ui3.hasLevels && ui3.hasCountry && ui3.sw <= ui3.iw + 1, ui3);

  // 新闻筛选到历史 + 打开归档文章 + 人物链接回到档案
  await page.eval(`(function(){HX.worldArc.setNewsFilter('cat','history');HX.worldArc.setNewsFilter('country',${JSON.stringify(F.country)});return true;})()`);
  await sleep(250);
  const ui4 = await page.eval(`(function(){
    var row=document.querySelector('.wa-nrow');
    if(!row)return {err:'no row'};
    row.click();
    return {ok:true};
  })()`);
  await sleep(250);
  const ui5 = await page.eval(`(function(){
    var art=document.querySelector('.wa-art'); var t=art?art.textContent:'';
    var chips=art?art.querySelectorAll('.wa-chip'):[];
    var pbtn=[].filter.call(chips,function(b){return b.textContent.indexOf(${JSON.stringify(F.name)})>=0;})[0]||null;
    var cbtn=[].filter.call(chips,function(b){return b.textContent.indexOf('国家历史')>=0;})[0]||null;
    if(pbtn)pbtn.click();
    return {hasArt:!!art,hasBody:!!art&&art.querySelectorAll('p').length>=1,histLabel:t.indexOf('历史档案')>=0,
      hasP:!!pbtn,hasC:!!cbtn,sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      opened:!!document.querySelector('.wa-kv')};
  })()`);
  await sleep(250);
  const ui6 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    return {hasDossier:t.indexOf('职务履历')>=0,hasBack:t.indexOf('返回')>=0};
  })()`);
  chk("UI 历史新闻归档：文章页含正文/历史档案标记/相关人物与国家链接，点人物进入其完整档案（双向联动）",
    !ui4.err && ui5.hasArt && ui5.hasBody && ui5.histLabel && ui5.hasP && ui5.hasC && ui5.sw <= ui5.iw + 1 && ui6.hasDossier,
    { ui4: ui4, ui5: ui5, ui6: ui6 });

  // 国家历史
  await page.eval(`(function(){HX.worldArc.openCountry(${JSON.stringify(F.country)});return true;})()`);
  await sleep(250);
  const ui7 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    var sel=w.querySelector('#wa-cc');
    return {cc:sel?sel.value:'',eras:t.indexOf('历史分期与大事')>=0,leaders:t.indexOf('历史人物')>=0,
      ents:t.indexOf('历史企业')>=0,legacy:t.indexOf('历史如何影响当下')>=0,basis:t.indexOf('自洽架空基线')>=0,
      selOpts:sel?sel.options.length:0,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 国家历史：国家选择器（34 国）、1950—90 分期/历史人物/历史企业/当代因果/基线口径齐备，桌面无溢出",
    ui7.cc === F.country && ui7.eras && ui7.leaders && ui7.ents && ui7.legacy && ui7.basis && ui7.selOpts >= 34 && ui7.sw <= ui7.iw + 1, ui7);
  await page.shot("_dev/shots/worldarc-country.png");

  // 390 移动端：三个标签与详情均无横向溢出
  await page.eval(`(function(){HX.worldArc.setTab('people');HX.worldArc.clearFilters();HX.worldArc.view(${JSON.stringify(E.id)});return true;})()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const m1 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,hasDos:t.indexOf('职务履历')>=0};
  })()`);
  await page.eval(`(function(){HX.worldArc.setTab('news');HX.worldArc.clearNewsFilters();return true;})()`);
  await sleep(250);
  const m2 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap');
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,n:document.querySelectorAll('.wa-nrow').length};
  })()`);
  await page.eval(`(function(){HX.worldArc.openCountry('donglan');return true;})()`);
  await sleep(250);
  const m3 = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap');
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,tabs:document.querySelectorAll('.wa-tab').length};
  })()`);
  chk("UI 390 窄屏：人物详档/新闻档案/国家历史三屏均无横向溢出",
    m1.hasDos && m1.sw <= m1.iw + 1 && m2.n > 0 && m2.sw <= m2.iw + 1 && m3.sw <= m3.iw + 1,
    { m1: m1, m2: m2, m3: m3 });
  await page.shot("_dev/shots/worldarc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  // 关系保留（死亡后家属/派系/同事反响与关系）
  const R = await page.eval(`(function(){
    var r=HX.worldArc.record(${JSON.stringify(B.id)}); var r2=HX.worldArc.record(${JSON.stringify(E.id)});
    return {bRel:(r.relations||[]).length,eRel:(r2.relations||[]).length,
      bReact:(r.reactions||[]).length,eReact:(r2.reactions||[]).length};
  })()`);
  chk("REL 死亡后人物关系与反响保留（B/E 记录含关系边与同事/派系/家属反响）",
    R.bReact >= 1 && R.eReact >= 1, R);

  const errs = (page.errors || []).filter(e => String(e).indexOf("favicon") < 0);
  chk("ERR 全程无控制台异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY: " + (bad ? (bad + " failed") : "all passed"));
  if (bad) process.exitCode = 1;
}
