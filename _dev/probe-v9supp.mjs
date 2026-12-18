// V9 遗留补齐验收：政策逐项深度评估 / 一般 NPC 全人生史 / 退休密度 / 追悼与重逢场景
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

  /* 1) 政策深度评估模块自检与真实数据 */
  const pd = await page.eval(`(function(){
    if(!HX.polDepth)return {err:'no polDepth'};
    var d=HX.polDepth.refresh(G), st=HX.polDepth.selfTest(G);
    var its=HX.polDepth.items(G);
    var imp=its.filter(function(x){return x.implemented;});
    var sample=imp[0]||its[0];
    var fields=['background','debate','execDiff','dataImpact','groupReaction','shortTerm','longTerm','legacy'];
    var badF=its.filter(function(it){return fields.some(function(k){return !it[k]||String(it[k]).length<6;});}).length;
    return {ok:st.ok,total:st.total,implemented:st.implemented,bad:st.bad,badF:badF,
      sampleName:sample&&sample.name,sampleData:sample&&sample.dataImpact,sampleDiff:sample&&sample.execDiff,
      stored:!!(G.policy.depth&&G.policy.depth.items&&Object.keys(G.policy.depth.items).length===st.total),
      plain:JSON.stringify(G.policy.depth).indexOf('function')<0};
  })()`);
  ok("polDepth covers >=17 policies with 8 dimensions each", pd.ok && pd.total >= 17 && pd.badF === 0 && pd.implemented >= 1, pd);
  ok("policy depth uses real policy data & persists plain JSON", pd.stored && pd.plain && /预算/.test(pd.sampleData || "") && /省|尚未/.test(pd.sampleDiff || ""), { sample: pd.sampleName, data: pd.sampleData, diff: pd.sampleDiff });

  /* 2) 回忆录政策页展示逐项深度评估 */
  await page.eval("(function(){openScreen('memoir');return true;})()");
  await sleep(400);
  const mem = await page.eval(`(function(){
    var scr=document.querySelector('.v9-mem-screen');
    var txt=scr?scr.textContent:'';
    return {txt:txt.length,head:txt.indexOf('逐项政策深度评估')>=0,det:document.querySelectorAll('.v9-depth-item').length,
      labels:['背景','争论与分歧','执行差异','真实数据','群体反应','短期后果','长期后果','后世评价'].filter(function(k){return txt.indexOf(k)>=0;}).length,
      sampleTitle:(document.querySelector('.v9-depth-item summary b')||{}).textContent||''};
  })()`);
  await page.shot("_dev/shot-v9supp-policy.png");
  ok("memoir shows per-policy depth assessment", mem.head && mem.det >= 1 && mem.labels === 8, mem);
  await page.eval("(function(){closeScreen();return true;})()");
  await sleep(200);

  /* 3) 一般 NPC 全人生史 */
  const life = await page.eval(`(function(){
    if(!HX.npcLife)return {err:'no npcLife'};
    var st=HX.npcLife.selfTest(G);
    var ns=G.world.npcs.filter(function(n){return n.alive&&!n.close&&!n.biz;});
    var n=ns[0], n2=ns[1];
    var cyc=HX.npcLife.ensure(n,G);
    var codes=cyc.s.map(function(x){return x[1];});
    var dossier=HX.npcLife.dossierHtml(n);
    var sum=HX.npcLife.summary(n);
    var before=n2.life.s.length;
    if(typeof npcDie==='function'){ try{npcDie(n2,null,[]);}catch(e){} }
    var after=HX.npcLife.stages(n2).map(function(x){return x[1];});
    return {ok:st.ok,checked:st.checked,withLife:st.withLife,bad:st.bad,birth:cyc.b,codes:codes,
      hasBorn:codes.indexOf('born')>=0,hasSchool:codes.indexOf('school')>=0,hasWork:codes.indexOf('work')>=0,
      dossierLen:dossier.length,hasLifeHead:dossier.indexOf('一生履历')>=0,sum:sum,
      deadRecorded:after.indexOf('dead')>=0,deadName:n2.name};
  })()`);
  ok("every sampled NPC has birth/school/work life record", life.ok && life.withLife === life.checked && life.hasBorn && life.hasSchool && life.hasWork, { checked: life.checked, birth: life.birth, codes: life.codes });
  ok("dossier renders life history & death appends real stage", life.hasLifeHead && life.dossierLen > 60 && life.deadRecorded, { len: life.dossierLen, sum: life.sum });

  /* 4) 人物档案 UI 中出现「一生履历」 */
  const personUi = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive&&!x.biz;})[0];
    if(!n)return {err:'no npc'};
    var html=HX.story.decorateEventHtml ? '' : '';
    var ps=HX.story.personStoryHtml(n);
    return {id:n.id,name:n.name,len:ps.length,life:ps.indexOf('一生履历')>=0};
  })()`);
  ok("person dossier integrates life history", personUi.life && personUi.len > 100, personUi);

  /* 5) 身边人退休密度：一年至多一位、不连续两年 */
  const retire = await page.eval(`(function(){
    var fam=G.npc, ids=[];
    ['boss','disc','rival'].forEach(function(k){if(fam[k]&&fam[k].wid)ids.push(fam[k].wid);});
    (fam.peers||[]).concat(fam.staff||[]).forEach(function(x){if(x&&x.wid)ids.push(x.wid);});
    var cands=[];
    ids.forEach(function(id){var n=findNpc(id);if(n&&n.close&&n.alive!==false&&cands.length<4&&cands.indexOf(n)<0){n.status='active';n.alive=true;n.age=63;cands.push(n);}});
    if(cands.length<3)return {skip:true,n:cands.length};
    var s=HX.story.ensure(); s.pendingLife=[]; s.lastCloseRetireY=0;
    var oy=G.year, perYear=[], retired=[];
    for(var y=0;y<5;y++){
      G.year=oy+y;
      var before=s.pendingLife.length;
      HX.story._closeAging();
      var neu=s.pendingLife.slice(before).filter(function(x){return x.kind==='retire';});
      perYear.push(neu.length);
      neu.forEach(function(x){retired.push({y:G.year,id:x.npcId});});
    }
    G.year=oy;
    var consecutive=false; for(var i=1;i<retired.length;i++){ if(retired[i].y===retired[i-1].y+1) consecutive=true; }
    return {n:cands.length,perYear:perYear,total:retired.length,consecutive:consecutive,last:s.lastCloseRetireY};
  })()`);
  ok("close retirement paced: <=1 per year and never consecutive", !retire.skip && retire.perYear.every((x) => x <= 1) && !retire.consecutive && retire.total >= 1 && retire.total <= 3, retire);

  /* 6) 追悼大图 + 重逢大图（复用真实肖像） */
  const scene = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive&&!x.biz&&x.id;})[0];
    if(G.queue)G.queue.length=0;
    var fp=HX.story.packById['v9-funeral'];
    var bind={NPC_ID:n.id,NAME:n.name,TITLE:n.title||'干部',TERM:(n.terms&&n.terms.length?n.terms[n.terms.length-1].title:'干部'),NPC_AGE:n.age,PLACE:n.place||'原籍'};
    try{npcDie(n,null,[]);}catch(e){}
    HX.story.fire(fp,HX.story.ctx(),bind); render();
    return {id:n.id,name:n.name};
  })()`);
  await sleep(350);
  const fun = await page.eval(`(function(){
    var b=document.querySelector('.v9-scene-funeral');
    return {has:!!b,stamp:b?(b.querySelector('.v9-sb-stamp')||{}).textContent:'',img:!!(b&&b.querySelector('.v9-sb-por img')),txt:b?b.textContent.length:0,ribbon:!!(b&&b.querySelector('.v9-sb-ribbon'))};
  })()`);
  await page.shot("_dev/shot-v9supp-funeral.png");
  ok("funeral event renders dedicated tribute banner with portrait", fun.has && fun.stamp === '追悼' && fun.img && fun.txt > 80 && fun.ribbon, fun);
  await page.eval("(function(){for(var i=0;i<10&&G.queue&&G.queue.length;i++){try{choose(0);}catch(e){}}return true;})()");
  await sleep(250);

  const reunion = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive&&!x.biz;})[0];
    if(G.queue)G.queue.length=0;
    var p=HX.story.packById['v9-scene-reunion'];
    HX.story.fire(p,HX.story.ctx(),{NPC_ID:n.id,NAME:n.name,TITLE:n.title||'干部',PLACE:n.place||''}); render();
    return {name:n.name};
  })()`);
  await sleep(350);
  const reu = await page.eval(`(function(){
    var b=document.querySelector('.v9-scene-reunion');
    return {has:!!b,stamp:b?(b.querySelector('.v9-sb-stamp')||{}).textContent:'',img:!!(b&&b.querySelector('.v9-sb-por img')),txt:b?b.textContent.length:0};
  })()`);
  await page.shot("_dev/shot-v9supp-reunion.png");
  ok("reunion event renders dedicated reunion banner with portrait", reu.has && reu.stamp === '重逢' && reu.img && reu.txt > 60, reu);
  await page.eval("(function(){for(var i=0;i<10&&G.queue&&G.queue.length;i++){try{choose(0);}catch(e){}}return true;})()");

  /* 7) v2 宿主政策适配：S.pol 14 主题，落 S.pol.depth */
  const v2 = await page.eval(`(function(){
    if(!HX.polDepth)return {err:'no polDepth'};
    var S={day:365*3+1,sat:55,policy:{welfare:0.26,investRate:0.58,adminSave:0.16},nat:{grp:105,pop:1},pol:{
      term:{no:1,startYear:2027,endYear:2032,title:'2027—2032 年国家发展纲要'},
      guides:[{no:1,themes:['infra','edu']}],
      factions:[{k:'dev',name:'发展建设',influence:32.5},{k:'welfare',name:'民生保障',influence:27}],
      policies:[
        {id:'P01',k:'infra',name:'基础设施攻坚',lean:'dev',desc:'交通、市政、水利等重大项目集中建设',stage:'evaluate',startYear:2027,stageYear:2029,age:2,renews:0,score:72,note:'',evals:[{year:2029,score:72,text:'经济增速 4.2%，群众满意度变化 1.5'}]},
        {id:'P02',k:'edu',name:'教育优质均衡',lean:'welfare',desc:'扩大学位供给、改善乡村学校条件',stage:'adopt',startYear:2028,stageYear:2028,age:1,renews:0,score:null,note:'',evals:[]}
      ]
    }};
    var d=HX.polDepth.refresh(S), st=HX.polDepth.selfTest(S), its=HX.polDepth.items(S);
    var inf=d.items.infra, edu=d.items.edu, care=d.items.care;
    return {ok:st.ok,total:st.total,implemented:st.implemented,items:its.length,
      stored:!!(S.pol.depth&&S.pol.depth.items&&Object.keys(S.pol.depth.items).length===14),plain:JSON.stringify(S.pol.depth).indexOf('function')<0,
      infraScore:inf.score,infraVerdict:inf.verdict,infraData:inf.dataImpact,infraDiff:inf.execDiff,
      eduStage:edu.status,careUnimpl:care.status,careImpl:care.implemented};
  })()`);
  ok("v2 S.pol: 14 themes depth with real stage/score/factions & plain JSON", v2.ok && v2.total === 14 && v2.items === 14 && v2.implemented === 2 && v2.stored && v2.plain && v2.infraScore === 72 && /满意度 55/.test(v2.infraData || '') && /影响力 32\.5/.test(v2.infraDiff || '') && v2.careUnimpl === '未立项' && v2.careImpl === false, v2);
  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
