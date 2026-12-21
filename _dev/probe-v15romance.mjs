// V15 M2 婚恋阶段机 + 配偶筛查验收：
// 候选来源 / 九维筛查 / 推荐非纯排序 / 托人引见与拒绝 / 月度节奏 /
// 阶段机全链路（订婚可不订）/ 界面 / 成家后配偶独立 / 姻亲边与家口账 /
// 旧档迁移 / 纯 JSON 往返 / 无异常
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ---------- A：筛查、推荐、引见、全链路（订婚路径）、独立性与姻亲 ---------- */
  const a = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var R=HX.romance, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var npcs=G.world.npcs.length, relCount0=(G.rel?Object.keys(G.rel).length:0);
      var pl=R.pool(G);
      var want=(G.gender||"男")==="男"?"女":"男";
      var ids={},names={},dupe=0,fieldBad=[];
      pl.forEach(function(n){
        if(ids[n.id])dupe++;ids[n.id]=1;
        if(!n.name||names[n.name])dupe++;names[n.name]=1;
        if(n.gender!==want)fieldBad.push(n.id+":gender");
        if(!(n.age>=22&&n.age<=46))fieldBad.push(n.id+":age");
        if(!n.trait||!n.title||!n.bg||!n.edu||!n.home)fieldBad.push(n.id+":fields");
        if(!R.ageBand(n.age)||!R.jobKind(n)||!R.inflBand(R.influenceOf(n,G))||!R.tieOf(n,G))fieldBad.push(n.id+":derived");
        if(n.roster){ if(!n.parents||n.parents.length!==2||!n.famId)fieldBad.push(n.id+":fam"); }
        else { if(G.world.npcs.indexOf(n)<0)fieldBad.push(n.id+":notnpc"); }
      });
      var roster1=G.story.romRoster&&G.story.romRoster.list;
      R.pool(G);
      var roster2=G.story.romRoster&&G.story.romRoster.list;
      out.pool={n:pl.length,world:pl.filter(function(n){return !n.roster;}).length,
        roster:pl.filter(function(n){return !!n.roster;}).length,dupe:dupe,bad:fieldBad.slice(0,5),
        stable:(roster1===roster2),npcsSame:G.world.npcs.length===npcs,
        rosterStored:!!(G.story.romRoster&&G.story.romRoster.v===1),
        rosterHasParents:roster1.slice(0,6).every(function(n){return n.parents&&n.parents.length===2&&n.parents[0].name&&n.parents[1].name;})};
      /* 九维筛查 */
      var keys=R.FILTER_KEYS, filt=[];
      keys.forEach(function(k){
        var hasTitle=!!R.FILTER_TITLE[k];
        var v=null;
        var first=pl[0];
        if(k==="age")v=R.ageBand(first.age);
        else if(k==="bg")v=first.bg;
        else if(k==="job")v=R.jobKind(first);
        else if(k==="tier")v=first.tierCn||((TIER_NAME[first.tier])||first.tier||"");
        else if(k==="region")v=first.home;
        else if(k==="infl")v=R.inflBand(R.influenceOf(first,G));
        else if(k==="trait")v=first.trait;
        else if(k==="edu")v=first.edu;
        else if(k==="tie")v=R.tieOf(first,G);
        var f={};f[k]=v;
        var l=R.list(G,f);
        var allMatch=l.length>0&&l.every(function(n){
          if(k==="age")return R.ageBand(n.age)===v;
          if(k==="bg")return n.bg===v;
          if(k==="job")return R.jobKind(n)===v;
          if(k==="tier")return (n.tierCn||((TIER_NAME[n.tier])||n.tier||""))===v;
          if(k==="region")return n.home===v;
          if(k==="infl")return R.inflBand(R.influenceOf(n,G))===v;
          if(k==="trait")return n.trait===v;
          if(k==="edu")return n.edu===v;
          return R.tieOf(n,G)===v;
        });
        var subset=l.every(function(n){return pl.indexOf(n)>=0;});
        filt.push([k,hasTitle,v,l.length,allMatch&&subset]);
      });
      out.filt=filt;
      out.filtEmpty=R.list(G,{trait:"查无此性"}).length;
      /* 推荐 */
      var recs=R.recommend(G,pl);
      var sorted=pl.slice().sort(function(x,y){return R.compat(y,G)-R.compat(x,G);});
      var topIds=sorted.slice(0,3).map(function(n){return n.id;}).join(",");
      var recIds=recs.map(function(r){return r.n.id;}).join(",");
      out.rec={n:recs.length,labels:recs.map(function(r){return r.label;}),
        distinct:(new Set(recs.map(function(r){return r.n.id;}))).size===recs.length,
        sameAsTop3:(recIds===topIds),whys:recs.map(function(r){return (r.why||"").length>4;})};
      /* 未成家界面 */
      var sh=R.screenHtml();
      out.ui0={sel:(sh.match(/class="rom-sel"/g)||[]).length,rec:(sh.match(/class="rom-rec"/g)||[]).length,
        cand:(sh.match(/class="rom-cand"/g)||[]).length,hasTitle:sh.indexOf("家与婚姻")>=0,btn:sh.indexOf("托人引见")>=0};
      /* 引见：先扫一遍数被拒，挑合得来的作正主 */
      var asc=pl.slice().sort(function(x,y){return R.affBase(x,G)-R.affBase(y,G);});
      var refused=0,acceptedN=0;
      asc.forEach(function(c){
        nextM();
        var p=R.propose(c.id);
        if(p.ok){acceptedN++;R.stopPursuit();} else refused++;
      });
      out.scan={refused:refused,acceptedN:acceptedN};
      /* 已有追求时不能再引见 */
      var order=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));});
      var target=null,attempts=[];
      for(var i=0;i<order.length&&!target;i++){
        nextM();
        var pz=R.propose(order[i].id);
        attempts.push(pz.ok?1:0);
        if(pz.ok)target=order[i];
      }
      out.target={id:target&&target.id,attempts:attempts.join(""),stage:G.fam.rom&&G.fam.rom.stage,aff:G.fam.rom&&G.fam.rom.aff,
        log0:G.fam.rom&&G.fam.rom.log[0]&&G.fam.rom.log[0].t};
      var other=pl.filter(function(n){return n.id!==target.id;})[0];
      var p2=R.propose(other.id);
      out.busyBlock=!p2.ok;
      out.kinStamped=(function(){var k=(G.story.kin||{})[target.id];return !!(k&&k.spouse===null&&k.v===2&&k.res>0);})();
      return out;
    });
  })()`);

  /* ---------- D：独立沙盒走完整条婚事（含同月节奏、界面、成家后独立与姻亲） ---------- */
  const d = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var R=HX.romance, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      var order=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));});
      var target=null,attempts=[];
      for(var i=0;i<order.length&&!target;i++){
        nextM();
        var pz=R.propose(order[i].id);
        attempts.push(pz.ok?1:0);
        if(pz.ok)target=order[i];
      }
      out.target={id:target&&target.id,attempts:attempts.join(""),stage:G.fam.rom&&G.fam.rom.stage,
        aff:G.fam.rom&&G.fam.rom.aff,log0:G.fam.rom&&G.fam.rom.log[0]&&G.fam.rom.log[0].t};
      var t0={title:target.title,level:target.level,tier:target.tier,tierCn:target.tierCn,jk:target.jk,
        terms:(target.terms||[]).length,home:target.home};
      out.pcName=G.pcName||"";
      out.jobText=String(target.title||"干部")+(target.place?("（"+target.place+"）"):"");
      var steps=0,stageLog=[],midUi=null,badActs=[],guard=null;
      while(G.fam.rom && steps<900){
        var rom=G.fam.rom,st=rom.stage;
        if(!stageLog.length||stageLog[stageLog.length-1].s!==st)
          stageLog.push({s:st,y:G.year,m:G.month,aff:Math.round(rom.aff),agree:rom.agree||0});
        if(st==="casual"&&!midUi){
          var h=R.screenHtml();
          midUi={steps:(h.match(/class="rom-step[ "]/g)||[]).length,
            acts:(h.match(/HX\\.romance\\.uiAct/g)||[]).length,
            affBar:h.indexOf("rom-aff-bar")>=0,log:h.indexOf("rom-log")>=0,
            stop:h.indexOf("断了这条线")>=0};
        }
        var topic=R.talkBest(target);
        var kind=null;
        if(st==="met")kind="again";
        else if(st==="casual")kind=(rom.talk>=2&&rom.aff>=Math.max(R.NEED.aff,48))?"probe":topic;
        else if(st==="aff")kind=(rom.aff>=Math.max(R.NEED.deep,50))?"open":topic;
        else if(st==="deep")kind=(rom.aff>=Math.max(R.NEED.love,55))?"confess":topic;
        else if(st==="love")kind="familymeet";
        else if(st==="family")kind=(rom.famMeet<1)?"visit":"ownparents";
        else if(st==="nego")kind=(rom.agree>=70)?"registry":(rom.agree>=45?"engage":"nego");
        else kind="registry";
        nextM();
        var rr=R.act(kind);
        if(rr.ok&&!guard){
          var a2=R.act(kind);
          guard={firstOk:rr.ok,secondOk:a2.ok,secondMsg:a2.msg,stage:G.fam.rom&&G.fam.rom.stage};
        }
        if(!rr.ok&&badActs.length<8)badActs.push(st+":"+kind+":"+rr.msg.slice(0,20));
        steps++;
      }
      out.guard=guard;
      out.flow={steps:steps,stages:stageLog.map(function(x){return x.s;}),log:stageLog,badActs:badActs,
        married:!!G.fam.spouse,stage:G.fam.stage,court:G.fam.court||0,marry:G.fam.marry,bond:G.fam.bond};
      out.midUi=midUi;
      if(G.fam.spouse){
        var sp=G.fam.spouse;
        out.spouse={name:sp.name,job:sp.job,from:sp.from,meet:sp.meet,npcId:sp.npcId,age:sp.age};
        out.indep={titleSame:target.title===t0.title,levelSame:target.level===t0.level,tierSame:target.tier===t0.tier,
          tierCnSame:target.tierCn===t0.tierCn,jkSame:target.jk===t0.jk,termsSame:(target.terms||[]).length===t0.terms,
          jobIsOldTitle:sp.job===out.jobText,
          fromIsHome:sp.from===String(t0.home||"本地成长"),
          marriedY:target.marriedY===G.fam.marry,spouseOf:target.spouseOf};
        var bond=null;
        (G.world.bonds||[]).forEach(function(x){if((x.a===PC_ID&&x.b===sp.npcId)||(x.b===PC_ID&&x.a===sp.npcId))bond={type:x.type,w:x.w,src:x.src,nm:x.nm};});
        out.bond=bond;
        var kin=(G.story.kin||{})[sp.npcId];
        out.kinSpouse=kin&&kin.spouse;
        out.eligAfter=R.eligible(target,G);
        out.poolAfter=R.pool(G).some(function(n){return n.id===sp.npcId;});
        var p3=R.propose((pl.filter(function(n){return n.id!==sp.npcId;})[0]||{}).id);
        var a3=R.act("again");
        out.afterBlock={proposeOk:p3.ok,actOk:a3.ok};
        var sm=R.screenHtml();
        out.ui1={married:sm.indexOf("已成了家")>=0,card:sm.indexOf("fambox")>=0,name:sm.indexOf(sp.name)>=0};
      }
      return out;
    });
  })()`);

  ok("能相看的人来自同一份人物名册：世界人物与社会面人家合池，无重名重 ID，九样字段齐全且各有父母家底",
    !!a && a.pool.n >= 15 && a.pool.dupe === 0 && a.pool.bad.length === 0 && a.pool.stable && a.pool.npcsSame && a.pool.rosterStored && a.pool.roster >= 12 && a.pool.rosterHasParents,
    a && a.pool);
  ok("九样条件逐项筛得出人，筛出来的每一条都对得上那一样，且都是候选池里的人",
    !!a && a.filt.length === 9 && a.filt.every((f) => f[1] && f[3] > 0 && f[4] === true) && a.filtEmpty === 0,
    a && a.filt);
  ok("匹配推荐三位：投缘的/互补的/家世相当的，人不重复，不是按分数从高到低取前三",
    !!a && a.rec.n === 3 && a.rec.labels.join("/") === "投缘的/互补的/家世相当的" && a.rec.distinct && a.rec.sameAsTop3 === false && a.rec.whys.every(Boolean),
    a && a.rec);
  ok("未成家的「家与婚姻」页：九个筛选下拉、三张推荐卡、候选卡带「托人引见」",
    !!a && a.ui0.sel === 9 && a.ui0.rec === 3 && a.ui0.cand >= 5 && a.ui0.hasTitle && a.ui0.btn, a && a.ui0);
  ok("托人引见有人答应有人回绝；答应后进入相识并记下头一面，已有人在走动时不能再引见",
    !!a && a.scan.refused >= 1 && a.scan.acceptedN >= 1 && !!a.target.id && a.target.stage === "met" && !!a.target.log0 && a.busyBlock === true,
    a && { scan: a.scan, target: a.target, busy: a.busyBlock });
  ok("说亲当场落下这个人的家口账（未婚、有门第底子、父母在）",
    !!a && a.kinStamped === true, a && a.kinStamped);
  ok("一个月只走一趟：走动成功后同月再点被拦下并说明下月再说",
    !!d && !!d.guard && d.guard.firstOk === true && d.guard.secondOk === false && /下个月/.test(d.guard.secondMsg || ""), d && d.guard);
  ok("相处中那一页：九步阶段条、动作钮、好感条、往来流水与断线确认都在",
    !!d && !!d.midUi && d.midUi.steps === 9 && d.midUi.acts >= 4 && d.midUi.affBar && d.midUi.log && d.midUi.stop, d && d.midUi);
  ok("婚事一步一级走完：相识→初步交往→好感变化→深入交往→恋爱关系→双方家庭接触→婚姻协商→订婚→结婚，不跳级（期间挑明与登记各被婉拒过仍走成）",
    !!d && !!d.flow && d.flow.married === true && d.flow.stage === "married" && !d.flow.court &&
    d.flow.stages.join(",") === "met,casual,aff,deep,love,family,nego,engaged" && d.flow.steps >= 10 && d.flow.log[d.flow.log.length - 1].aff > d.flow.log[0].aff,
    d && { stages: d.flow.stages, steps: d.flow.steps, log: d.flow.log, bad: d.flow.badActs, guard: d.guard });
  ok("成了家：配偶进家口栏，原单位原职不动、身份阶次不变、没多出任职，两个人各过各的",
    !!d && !!d.spouse && d.indep.titleSame && d.indep.levelSame && d.indep.tierSame && d.indep.tierCnSame && d.indep.jkSame && d.indep.termsSame &&
    d.indep.jobIsOldTitle && d.indep.fromIsHome && d.indep.marriedY === true && d.spouse.meet.indexOf("托人引见") >= 0,
    d && { spouse: d.spouse, indep: d.indep });
  ok("成亲结下姻亲边（带名字）、家口账补上配偶；成家后不能再引见旁人、也不能再走动",
    !!d && !!d.bond && d.bond.type === "inlaw" && d.bond.w >= 0.9 && d.bond.nm === d.spouse.name &&
    !!d.kinSpouse && d.kinSpouse.name === d.pcName && d.kinSpouse.sid === "pc" && d.eligAfter === false && d.poolAfter === false &&
    d.afterBlock.proposeOk === false && d.afterBlock.actOk === false,
    d && { bond: d.bond, kin: d.kinSpouse, after: d.afterBlock });
  ok("成家后那一页：显示已成了家，家口卡片与配偶姓名都在",
    !!d && d.ui1.married && d.ui1.card && d.ui1.name, d && d.ui1);

  /* ---------- B：订婚可以不订、对不上路的话题掉好感 ---------- */
  const b = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var R=HX.romance, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      var target=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));})[0];
      var tries=0;
      for(var i=0;i<40&&!G.fam.rom;i++){nextM();tries++;R.propose(target.id);}
      if(!G.fam.rom)return {err:"no accept"};
      nextM();R.act("again");
      /* 错路话题：不是他最对路的话题，也不是搭把手 */
      var best=R.talkBest(target);
      var wrong=null;
      ["talk_work","talk_home","talk_idea"].forEach(function(k){if(!wrong&&k!==best)wrong=k;});
      if(wrong===best)wrong="talk_work";
      var aff0=G.fam.rom.aff;
      nextM();
      var w=R.act(wrong);
      out.topic={best:best,wrong:wrong,affBefore:aff0,affAfter:G.fam.rom&&G.fam.rom.aff,ok:w.ok,msg:w.msg.slice(0,24)};
      var stages=[],steps=0;
      while(G.fam.rom&&steps<900){
        var rom=G.fam.rom,st=rom.stage;
        if(!stages.length||stages[stages.length-1]!==st)stages.push(st);
        var topic=R.talkBest(target),kind=null;
        if(st==="met")kind="again";
        else if(st==="casual")kind=(rom.talk>=3&&rom.aff>=Math.max(R.NEED.aff,48))?"probe":topic;
        else if(st==="aff")kind=(rom.aff>=Math.max(R.NEED.deep,50))?"open":topic;
        else if(st==="deep")kind=(rom.aff>=Math.max(R.NEED.love,55))?"confess":topic;
        else if(st==="love")kind="familymeet";
        else if(st==="family")kind=(rom.famMeet<1)?"visit":"ownparents";
        else if(st==="nego")kind=(rom.agree>=70)?"registry":"nego";
        else kind="registry";
        nextM();R.act(kind);steps++;
      }
      out.flow={stages:stages,married:!!G.fam.spouse,stage:G.fam.stage,steps:steps};
      return out;
    });
  })()`);

  ok("话不对路会掉好感：不是他爱听的那一路，好感往下走",
    !!b && !!b.topic && b.topic.ok === true && b.topic.affAfter < b.topic.affBefore, b && b.topic);
  ok("订婚不是非走不可：两家条件谈拢了可以直接去登记成家，全程不经过订婚",
    !!b && !!b.flow && b.flow.married === true && b.flow.flow === undefined && b.flow.stages.indexOf("nego") >= 0 && b.flow.stages.indexOf("engaged") < 0,
    b && b.flow);

  /* ---------- C：低好感再约被拒、久不走动掉好感与名册岁数、旧档迁移、JSON 往返 ---------- */
  const c = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var R=HX.romance, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      /* 底子薄的那一位答应见面，下月再约被回绝 */
      var low=pl.slice().sort(function(x,y){return R.affBase(x,G)-R.affBase(y,G);});
      var tgt=null;
      for(var i=0;i<low.length&&!tgt;i++){
        nextM();
        var p=R.propose(low[i].id);
        if(p.ok)tgt=low[i];
      }
      out.low={id:tgt&&tgt.id,affBase:tgt&&R.affBase(tgt,G),rom:G.fam.rom&&{stage:G.fam.rom.stage,aff:G.fam.rom.aff}};
      if(G.fam.rom){
        /* 把好感压到「还不肯往下处」的那一档，再约必被回绝 */
        G.fam.rom.aff=10;
        nextM();
        var aff0=G.fam.rom.aff;
        var r1=R.act("again");
        out.rej={ok:r1.ok,msg:r1.msg,affBefore:aff0,affAfter:G.fam.rom?G.fam.rom.aff:null,
          refuseN:G.fam.rom?G.fam.rom.refuseN:null,stage:G.fam.rom?G.fam.rom.stage:null,
          logTail:G.fam.rom?G.fam.rom.log[G.fam.rom.log.length-1].t:null};
        /* 久不走动：年结掉好感并留一笔；名册岁数一年只长一岁 */
        if(G.fam.rom){
          G.fam.rom.aff=20;
          G.fam.rom.lastAt-=20;
          var a0=G.fam.rom.aff;
          var age0=G.story.romRoster.list[0].age;
          G.year+=1;
          R.yearTick(G);
          var age1=G.story.romRoster.list[0].age;
          R.yearTick(G);
          var age2=G.story.romRoster.list[0].age;
          out.idle={affBefore:a0,affAfter:G.fam.rom&&G.fam.rom.aff,aged:age1===age0+1,once:age2===age1,
            tail:G.fam.rom&&G.fam.rom.log[G.fam.rom.log.length-1].t};
        }
      }
      /* 纯 JSON 往返：名册与追求原样读回，推荐一致 */
      var snap=JSON.stringify({kin:G.story.kin,romRoster:G.story.romRoster,fam:G.fam});
      var noFn=snap.indexOf("function")<0;
      var parsed=JSON.parse(snap);
      var poolBefore=R.pool(G).map(function(n){return n.id;}).join(",");
      var recBefore=R.recommend(G,R.pool(G)).map(function(r){return r.n.id;}).join(",");
      G.story.kin=parsed.kin;G.story.romRoster=parsed.romRoster;G.fam=parsed.fam;
      var poolAfter=R.pool(G).map(function(n){return n.id;}).join(",");
      var recAfter=R.recommend(G,R.pool(G)).map(function(r){return r.n.id;}).join(",");
      out.rt={noFn:noFn,poolSame:poolBefore===poolAfter,recSame:recBefore===recAfter};
      /* 旧档：没有 stage/rom/romRoster */
      var f=G.fam;
      f.spouse={name:"旧人",gender:"女",age:30,job:"科长",from:"本地成长",meet:"旧说法",apart:0};
      f.marry=(typeof absYear==="function")?absYear():((G.startYear||2000)+((G.year||1)-1));
      delete f.stage;delete f.rom;delete f.romNote;
      var changed=R.migrate(G);
      out.mig1={changed:changed,stage:f.stage,rom:f.rom};
      f.spouse=null;f.marry=0;f.stage="";
      f.rom={id:"r01",stage:"met"};
      R.migrate(G);
      out.mig2={stage:f.stage,aff:f.rom&&f.rom.aff,talk:f.rom&&f.rom.talk,log:Array.isArray(f.rom&&f.rom.log)};
      R.stopPursuit();
      out.mig3={rom:f.rom,stage:f.stage,court:f.court||0};
      return out;
    });
  })()`);

  ok("好感还没到往下处的那一档时再约会被回绝：好感往下折、记一次回绝，还停在相识这一层",
    !!c && !!c.rej && c.rej.ok === false && c.rej.affAfter < c.rej.affBefore && c.rej.refuseN >= 1 && c.rej.stage === "met" && /回绝|改天|回话/.test(c.rej.logTail || ""),
    c && { low: c.low, rej: c.rej });
  ok("久不走动年结掉好感并留一笔；社会面名册的岁数一年只长一岁",
    !!c && !!c.idle && c.idle.affAfter < c.idle.affBefore && c.idle.aged === true && c.idle.once === true && /走动/.test(c.idle.tail || ""),
    c && c.idle);
  ok("存档纯 JSON：追求与名册序列化再读回，候选池与推荐一人不差",
    !!c && c.rt.noFn && c.rt.poolSame && c.rt.recSame, c && c.rt);
  ok("旧档迁移：已成了家的落回结婚，没有这栏的追求补齐好感/走动/流水，断线后清干净",
    !!c && c.mig1.stage === "married" && !c.mig1.rom && c.mig2.stage === "met" && c.mig2.aff >= 20 && c.mig2.talk === 0 && c.mig2.log === true && c.mig3.rom === null && c.mig3.stage === "" && c.mig3.court === 0,
    c && { m1: c.mig1, m2: c.mig2, m3: c.mig3 });

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
