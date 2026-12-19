// V8 开局全流程（第5章）验收：七步顺序与回退、六维出身与时间线、入职七件事与资格、
// 背景对属性/效率/学习成本/事件选项/成长短板的真实影响、预览与开局一致、存档往返与旧档兼容
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* 5.4 七步顺序、名称、回退 */
  const flow = await page.eval(`(function(){
    var names=START_STEPS.map(function(x){return x.t;});
    var want=["世界与时代背景","家庭与成长环境","教育与职业经历","入职途径","地区与岗位","人物预览","确认进入游戏"];
    var okOrder=names.length===7&&names.every(function(n,i){return n===want[i];});
    var seen=[];
    for(var i=0;i<7;i++){startStepGo(i);seen.push({on:document.querySelectorAll('.wstep.on').length,
      pane:document.querySelectorAll('.wiz-main .pane').length,back:!!document.querySelector('.wiz-nav .btn.ghost')});}
    startStepGo(3);startStepGo(1);
    var backOk=_startStep===1;
    return {okOrder:okOrder,names:names,seen:seen,backOk:backOk};
  })()`);
  ok("exactly 7 steps in chapter-5 order with back navigation and one pane each",
    flow.okOrder && flow.seen.every((x, i) => x.on === 1 && x.pane === 1 && (i === 0 || x.back)) && flow.backOk, flow);

  /* 5.1 六维出身、选项有给有收、年龄与时间线一致 */
  const dims = await page.eval(`(function(){
    var dims=BG_DIMS.map(function(d){return {key:d[0],label:d[1],n:d[2].length,
      allGiveTake:d[2].every(function(x){return x.gives&&x.gives.length&&x.takes&&x.takes.length;})};});
    var o=originMech('township');
    var ages={};
    ['zhongzhuan','dazhuan','bachelor','master'].forEach(function(e){
      var p=curBgPick();p.edu=e;
      var tl=bgTimeline(p,o);
      ages[e]={age:bgAgeOf(p,o),grad:(bgItem('edu',e)||{}).gradAge,tl:tl.length,
        monotonic:tl.every(function(x,i){return i===0||x.y>=tl[i-1].y;})};
    });
    var p2=curBgPick();p2.edu='bachelor';
    var yms=['township','county','student','connected','tech','veteran'].map(function(k){return bgAgeOf(p2,originMech(k));});
    return {dims:dims,ages:ages,yms:yms,
      keys:Object.keys(HX.story?{}:{}).length};
  })()`);
  ok("six background dimensions with balanced give/take options",
    dims.dims.length === 6 && dims.dims.every(d => d.n >= 3 && d.allGiveTake), dims.dims);
  ok("age and timeline derive from graduation age plus route work years",
    dims.ages.zhongzhuan.age === dims.ages.zhongzhuan.grad + 2 &&
    dims.ages.bachelor.age === 24 && dims.ages.master.age === 27 &&
    Object.keys(dims.ages).every(k => dims.ages[k].tl >= 4 && dims.ages[k].monotonic) &&
    JSON.stringify(dims.yms) === JSON.stringify([24, 25, 23, 25, 28, 33]), { ages: dims.ages, yms: dims.yms });

  /* 5.2 背景真实影响：属性、效率、学习成本、选项 */
  const eff = await page.eval(`(function(){
    var def=startBriefStats();var base=JSON.stringify(def.st);
    pickBg('urban','rural');var rural=JSON.stringify(startBriefStats().st);
    pickBg('urban','city');var city=JSON.stringify(startBriefStats().st);
    pickBg('urban','county');
    pickBg('edu','zhongzhuan');var z=startBriefStats();
    pickBg('edu','bachelor');
    var fx0=bgMergeFx(bgEffects(curBgPick()).acts,'invest',{achievement:[1,2]});
    pickBg('econ','rich');
    var fxA=bgMergeFx(bgEffects(curBgPick()).acts,'invest',{achievement:[1,2]});
    return {diff:base!==rural&&rural!==city,diffRC:rural!==city,
      zAge:z.age,zLearn:bgEffects(z.bgP).learn,fx0:fx0,fxA:fxA,
      studyBase:ACTIONS.filter(function(a){return a.key==='study';})[0].cost};
  })()`);
  ok("background changes stats, briefing age and learning baseline",
    eff.diff && eff.diffRC && eff.zAge === 21 && eff.zLearn === 1, eff);
  ok("background yields concrete action efficiency modifiers", JSON.stringify(eff.fxA) !== JSON.stringify(eff.fx0), { base: eff.fx0, rich: eff.fxA });

  /* 真实开局：属性/学习成本/效率/短板补齐 */
  const live = await page.eval(`(function(){
    window.confirm=function(){return true;};
    pickBg('urban','rural');pickBg('econ','poor');pickBg('res','none');pickBg('env','plain');pickBg('edu','zhongzhuan');pickBg('major','human');
    _originPick='township';_traitPick='';_secPick='';_homePick='jianglan';
    var B=startBriefStats();
    startGame('township',424242,'jianglan',placeSelFor('jianglan'),'','',curBgPick());
    var stStartOk=ORIGIN_STAT_ORDER.every(function(k){return Math.round(B.st[k])===Math.round(G.stats[k]);});
    if(G.queue)for(var i=0;i<200&&G.queue.length;i++){try{if(G.queue[0].event)choose(0);else G.queue.shift();}catch(e){G.queue.shift();}}
    var bg=G.bg;
    var study=ACTIONS.filter(function(a){return a.key==='study';})[0];
    var cost=actCostOf(study);
    var baseCost=study.cost;
    var statBefore=G.stats.trust;
    for(var k=0;k<10;k++)bgAfterAction(study,1);
    var after={study:bg.growth.study,work:bg.growth.work,milestone:bg.growth.milestone,trust:G.stats.trust};
    var stOk=stStartOk;
    var idHtml=(typeof idBgRowHtml==='function')?idBgRowHtml():'';
    return {bg:!!G.bg&&!G.bg.neutral,age:G.age,bgAge:bg.age,labels:bg.labels,tl:bg.timeline.length,
      cost:cost,baseCost:baseCost,after:after,trustBefore:statBefore,stOk:stOk,
      idHasBg:idHtml.indexOf('出身背景')>=0&&idHtml.indexOf('履历')>=0||idHtml.indexOf('出身背景')>=0,
      idLen:idHtml.length};
  })()`);
  ok("new game stores plain background, derives age, and learning cost reflects background",
    live.bg && live.age === live.bgAge && live.age === 21 && live.tl >= 4 && live.cost !== live.baseCost && live.stOk, live);
  ok("growth milestone after 10 study actions raises a short-board stat",
    live.after.study === 10 && live.after.milestone >= 1 && live.after.trust === live.trustBefore + 1, live.after);
  ok("id card carries background row", live.idHasBg && live.idLen > 40, { len: live.idLen });

  /* 5.2 事件选项随专业/城乡背景真实不同 */
  const story = await page.eval(`(function(){
    var p=HX.story.packById['v9-bg-first-task'];
    if(!p)return {err:'no pack'};
    var c=HX.story.ctx();
    var b=p.bind(c);
    var base=p.choices.length;
    function visible(major,urban){
      var g=G;var old=G.bg;
      G.bg=JSON.parse(JSON.stringify(old));
      G.bg.major=major;G.bg.labels=G.bg.labels||{};G.bg.labels.urban=urban;
      var shown=p.choices.filter(function(ch){return !ch.show||ch.show(c,b);}).map(function(ch){return ch.t;});
      G.bg=old;return shown;
    }
    var eng=visible('eng','city'),human=visible('human','rural'),econ=visible('econ','county');
    return {base:base,nEng:eng.length,nHuman:human.length,nEcon:econ.length,
      engHas:eng.some(function(t){return /工程量/.test(t);}),
      humanHas:human.some(function(t){return /一张桌/.test(t);}),
      econHas:econ.some(function(t){return /预算|账目/.test(t);}),
      ruralHas:human.some(function(t){return /村口/.test(t);}),
      distinct:JSON.stringify(eng)!==JSON.stringify(human)};
  })()`);
  ok("background-conditioned story offers different real options by major/urban",
    !story.err && story.engHas && story.humanHas && story.econHas && story.ruralHas && story.distinct && story.nHuman >= 3, story);

  /* 5.3 入职途径七件事 + 资格拦截 + 可转换 */
  const routes = await page.eval(`(function(){
    var keys=['cond','post','work','adv','lim','sw','future'];
    var all=ORIGINS.map(function(o){
      var en=ORIGIN_ENTRY[o.key];
      var html=entryPlanHtml(o.key);
      return {key:o.key,has:!!en&&keys.every(function(k){return !!en[k]&&(!Array.isArray(en[k])||en[k].length);}),
        labels:['进入条件','初始岗位','可接触工作','优势','限制','转换条件','后续空间'].every(function(t){return html.indexOf(t)>=0;}),
        workYears:o.workYears,priorWork:!!o.priorWork,initialJob:!!o.initialJob};
    });
    pickBg('edu','zhongzhuan');pickBg('major','human');
    var bStu=bgRouteBlock('student',_bgPick), bTech=bgRouteBlock('tech',_bgPick), bCounty=bgRouteBlock('county',_bgPick);
    _bgPick.edu='bachelor';_bgPick.major='human';var bTechMajor=bgRouteBlock('tech',_bgPick);
    _bgPick.edu='bachelor';_bgPick.major='human';_originPick='township';
    pickOrigin('county');var st1=_originPick;
    pickBg('edu','zhongzhuan');
    var auto=_originPick, msg=bgEnsureRoute();
    _bgPick.edu='bachelor';_bgPick.major='human';_originPick='township';
    var block=pickOrigin('tech');var afterBlock=_originPick;
    pickOrigin('township');
    return {all:all,bStu:bStu,bTech:bTech,bCounty:bCounty,bTechMajor:bTechMajor,st1:st1,auto:auto,blockKept:afterBlock};
  })()`);
  ok("every entry route states seven elements and keeps consistent work years/job",
    routes.all.every(r => r.has && r.labels && r.workYears >= 1 && r.priorWork && r.initialJob), routes.all);
  ok("route qualification blocks mismatched backgrounds and selection cannot bypass it",
    /中专/.test(routes.bStu || "") && /学历/.test(routes.bTech || "") && /不对口/.test(routes.bTechMajor || "") && /中专/.test(routes.bCounty || "") &&
    routes.st1 === 'county' && routes.auto !== 'county' && routes.blockKept === 'township', routes);

  /* 5.2 背景不永久锁定：短板可补 */
  const lock = await page.eval(`(function(){
    pickBg('edu','zhongzhuan');
    var z=bgEffects(curBgPick()).learn;
    pickBg('edu','master');
    var m=bgEffects(curBgPick()).learn;
    return {z:z,m:m,engine:typeof bgShortBoard==='function'};
  })()`);
  ok("education background can be changed later and growth is not permanently locked",
    lock.z > 0 && lock.m < lock.z && lock.engine, lock);

  /* 5.4 预览与存档往返 + 旧入口中性兼容 */
  const sv = await page.eval(`(function(){
    try{save();}catch(e){return {err:'save:'+e.message};}
    var raw=localStorage.getItem(slotKey(curSlot()));
    var o=raw?JSON.parse(raw):null;
    var bg=o&&o.bg;
    var pure=bg?JSON.stringify(bg).indexOf('function')<0:false;
    var keys=bg?Object.keys(bg):[];
    var neutral=null;
    var old=JSON.parse(JSON.stringify(G));G=null;
    startGame('connected',424242,'jianglan');
    neutral={bg:G.bg,age:G.age,id:typeof idBgRowHtml==='function'?idBgRowHtml():''};
    return {bg:!!bg,keys:keys,pure:pure,neutralBg:neutral.bg,neutralAge:neutral.age,
      neutralId:/旧档未记录/.test(neutral.id)};
  })()`);
  ok("save round-trips G.bg as plain JSON with labels/timeline/growth",
    !sv.err && sv.bg && sv.pure && ['labels','timeline','growth','pick','route'].every(k => sv.keys.indexOf(k) >= 0), sv);
  ok("legacy 6-arg startGame stays neutral with old-save background fallback",
    sv.neutralBg === null && sv.neutralAge === 25 && sv.neutralId, { bg: sv.neutralBg, age: sv.neutralAge, id: sv.neutralId });

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
