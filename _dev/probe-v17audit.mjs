// V17 十二 审计十项 + 十三 场景验收：遗忘 / 误引 / 乱知 / 评价有据 / 多年记得 /
// 死后不互动 / 退休改身份 / 关系数据不矛盾 / 传记与记录一致 / 长跑不膨胀
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ① 二十年长跑：不忘、不误引、不乱知、评价有据、关系与传记自洽、体积与性能 */
  const s1 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515007,"P06");
      simDrainUi();
      simRunYears(2,{persona:"balanced"});
      /* 挑一个撑得住二十年的人，给他记一笔重的、结一条线 */
      var hero=null;
      G.world.npcs.forEach(function(p){
        if(hero||p.alive===false||!(p.age<46))return;
        if(!(p.fixed||p.close||p.villain))return;
        hero=p;
      });
      if(!hero)return {err:"no hero"};
      var MT="这条线他记一辈子。";
      remember(hero,MT,"grievance");
      var hb=bondBetween(PC_ID,hero.id);
      if(!hb)try{addBond(PC_ID,hero.id,"fellow",0.6,"共过一回事","pub");hb=bondBetween(PC_ID,hero.id);}catch(e){}
      simRunYears(18,{persona:"balanced"});
      var heroNow=findNpc(hero.id);
      var heroKept=false,heroBond=false,heroRel=false;
      if(heroNow){
        heroKept=(heroNow.mem||[]).some(function(m){return m.text===MT;});
        heroBond=!!bondBetween(PC_ID,hero.id);
        var rl=getRel(hero.id);
        heroRel=!!rl&&(rl.known||0)>0;
      }
      var heroLog=heroNow?((G.world.bondLog||[]).filter(function(x){
        return (x.a===hero.id||x.b===hero.id)&&(x.a===PC_ID||x.b===PC_ID);}).length):0;
      /* ② 不误引：五个人各自引旧事，引的必须是账上原话 */
      var said=0,citeBad=[];
      G.world.npcs.forEach(function(p){
        if(said>=5||p.alive===false||!p.mem)return;
        var rl=getRel(p.id);
        if(typeof personVoiceKey==="function"&&personVoiceKey(p))return;
        if(!memTop(p,1,MEM_MAJOR)[0])return;
        rl.mSaid=0;rl.mvSeen=[];
        var rk=memRecallLine(p,"apart",rl,{next:function(){return 0.5;}},false);
        rl.mSaid=0;rl.mvSeen=[];
        if(!rk)return;
        said++;
        var g=rk.g||"";
        var okq=(p.mem||[]).some(function(m){return g.indexOf(m.text)>=0;});
        if(!okq)citeBad.push(p.id);
      });
      /* ④ 评价有据：八个人的评语里引的话，账上都有 */
      var assessN=0,assessBad=[];
      G.world.npcs.forEach(function(p){
        if(assessN>=8||p.alive===false||!p.mem||!p.mem.length)return;
        var ass=HX.dossier.assess(p).text;
        assessN++;
        (ass.match(/「([^」]+)」/g)||[]).forEach(function(q){
          q=q.slice(1,-1).replace(/…$/,"");
          var found=(p.mem||[]).some(function(m){
            var t=String((m&&(m.text||m.t))||"");return t.indexOf(q)>=0||q.indexOf(t)>=0;});
          if(!found&&G.story&&G.story.mem&&typeof G.story.mem==="object"){
            Object.keys(G.story.mem).forEach(function(k){
              var arr=G.story.mem[k];
              if(found||!Array.isArray(arr))return;
              if(arr.some(function(m){var tx=String((m&&(m.text||m.t))||"");return tx.indexOf(q)>=0||q.indexOf(tx)>=0;}))found=true;
            });
          }
          if(!found)assessBad.push(p.id+":"+q.slice(0,10));
        });
      });
      /* ⑤ 关系数据不矛盾：无自环、无重复边、权重在 0~1、不指向不存在的人 */
      var ids={};G.world.npcs.forEach(function(p){ids[p.id]=1;});
      var seen={},self=0,dupe=0,badW=0,ghost=0;
      (G.world.bonds||[]).forEach(function(b){
        if(b.a===b.b)self++;
        var k2=[b.a,b.b].sort().join("|")+":"+b.type;
        if(seen[k2])dupe++;seen[k2]=1;
        var w=fin(b.w,-1);if(!(w>=0&&w<=1))badW++;
        [b.a,b.b].forEach(function(x){if(x!==PC_ID&&!ids[x]&&!b.nm)ghost++;});
      });
      /* ⑥ 传记与事件记录一致：时间线上的任职行对得上 terms，生平行对得上 lifeEv */
      var bioBad=[];
      G.world.npcs.forEach(function(p){
        if(!p.terms||!p.terms.length)return;
        var rows=npcLifeRows(p);
        var titles={};(p.terms||[]).forEach(function(t){if(t)titles[t.title]=1;});
        var life={};(p.lifeEv||[]).forEach(function(e){if(e)life[e.t]=1;});
        rows.forEach(function(r){
          if(r.k==="任职"&&!titles[r.t])bioBad.push("term:"+p.id);
          if(r.k==="生平"&&!life[r.t])bioBad.push("life:"+p.id);
        });
      });
      /* ⑦ 长期不膨胀、不卡：体积、上限、时间线规模与耗时 */
      var maxMem=0,maxEv=0;
      G.world.npcs.forEach(function(p){
        maxMem=Math.max(maxMem,(p.mem||[]).length);
        maxEv=Math.max(maxEv,(p.lifeEv||[]).length);
      });
      var t0=Date.now(),htmlMax=0,built=0;
      G.world.npcs.forEach(function(p){
        if(!(p.lifeEv||[]).length)return;
        var h=npcLifeTimelineHtml(p);built++;
        if(h.length>htmlMax)htmlMax=h.length;
      });
      var ms=Date.now()-t0;
      var svTxt=""; try { svTxt=(typeof grabSaveText==="function"?grabSaveText(G):"")||""; } catch(eSv){}
      return {year:G.year,saveKB:Math.round((svTxt||JSON.stringify(G)).length/1024),
        hero:{id:hero.id,alive:!!heroNow,kept:heroKept,bond:heroBond,rel:heroRel,log:heroLog},
        said:said,citeBad:citeBad,
        assessN:assessN,assessBad:assessBad.slice(0,6),
        bonds:{self:self,dupe:dupe,badW:badW,ghost:ghost,n:(G.world.bonds||[]).length},
        bioBad:bioBad.slice(0,6),
        maxMem:maxMem,maxEv:maxEv,bondLog:(G.world.bondLog||[]).length,
        built:built,htmlMax:htmlMax,ms:ms};
    });
  })()`);

  ok("二十年里重的旧账没被遗忘，你与他的那条线还查得到、有账可翻",
    !!s1 && s1.hero.kept && (s1.hero.bond || s1.hero.log > 0), s1 && s1.hero);
  ok("说起旧事，引的必须是账上原话，五个人都不错引",
    !!s1 && s1.citeBad.length === 0, s1 && { said: s1.said, bad: s1.citeBad });

  ok("八个人的评语引话都能在账上找到", !!s1 && s1.assessN >= 5 && s1.assessBad.length === 0, s1 && { n: s1.assessN, bad: s1.assessBad });
  ok("关系数据自洽：无自环、无重复边、权重在 0~1、不指向不存在的人",
    !!s1 && s1.bonds.self === 0 && s1.bonds.dupe === 0 && s1.bonds.badW === 0 && s1.bonds.ghost === 0, s1 && s1.bonds);
  ok("传记与事件记录一致：任职行对得上履历，生平行对得上人生节点", !!s1 && s1.bioBad.length === 0, s1 && s1.bioBad);
  ok("二十年长跑不膨胀不卡：记忆 ≤16、人生节点 ≤24、留痕 ≤120、存档受控、时间线出得快",
    !!s1 && s1.maxMem <= 16 && s1.maxEv <= 24 && s1.bondLog <= 120 && s1.saveKB < 6500 &&
    s1.htmlMax < 40000 && s1.ms < 300,
    s1 && { saveKB: s1.saveKB, maxMem: s1.maxMem, maxEv: s1.maxEv, log: s1.bondLog, htmlMax: s1.htmlMax, ms: s1.ms, built: s1.built });

  /* ⑧ 死后不互动 / ⑨ 退休改身份 / ⑩ 陌生到相识、冲突后重逢、下属升迁后相遇 */
  const s2 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515008,"P06");
      simDrainUi();
      /* ③ 不乱知：开局时没照过面的人不开口、评语说素不相识 */
      var strangers=0,strangeBad=[];
      G.world.npcs.forEach(function(n){
        if(strangers>=3||n.close||n.fixed||n.alive===false)return;
        if(G.rel&&G.rel[n.id])return;
        if(n.mem&&n.mem.length)return;
        if(((G.story&&G.story.mem&&G.story.mem[n.id])||[]).length)return;
        if(typeof personMetOk==="function"&&personMetOk(n))return;
        var say=(typeof personFirstSayHtml==="function")?personFirstSayHtml(n):"";
        var ass=HX.dossier.assess(n).text;
        if(say.length!==0||!/素不相识/.test(ass))strangeBad.push(n.id);
        strangers++;
      });
      /* 陌生 → 相识：够得着的人点开档案才算见面，账上落一笔"头一回" */
      var st=null;
      G.world.npcs.forEach(function(n){
        if(st||n.close||n.fixed||n.alive===false)return;
        if(G.rel&&G.rel[n.id])return;
        if(n.mem&&n.mem.length)return;
        if(((G.story&&G.story.mem&&G.story.mem[n.id])||[]).length)return;
        if(reachOf(n)!==0)return;
        st=n;
      });
      var first=null;
      if(st){
        var before=(st.mem||[]).length;
        openPerson(st.id);
        first={before:before,after:(st.mem||[]).length,met:(typeof personMetOk==="function"?personMetOk(st):null)};
      }
      /* 冲突后重逢：先写一笔坏账，再隔四年打开卡片 */
      var foe=G.npc.boss?findNpc(G.npc.boss.wid):null;
      var reunion=null;
      if(foe){
        remember(foe,"你当众驳过他的面子。","bad");
        var rl=getRel(foe.id);
        rl.lastAt=pcMonthIdx();rl.prevAt=rl.lastAt-48;
        var card=npcMemHtml(foe);
        reunion={has:card.indexOf("隔了")>=0,cited:card.indexOf("你当众驳过他的面子")>=0};
      }
      /* 下属升迁后相遇：履历添一行、账上记一份压力 */
      var up=null;
      G.world.npcs.forEach(function(p){
        if(up||p.alive===false||!p.amb)return;
        var g=ambStep(p.tier,p.title,{pick:function(a){return a[0];}});
        if(!g)return;
        var t0=(p.terms||[]).length;
        var outs=[];
        applyAmbRung(p,{tier:g.tier,title:g.title},outs);
        up={termsAfter:(p.terms||[]).length,termsBefore:t0,
          pressure:(p.lifeEv||[]).filter(function(e){return e.k==="promotion";}).length>0,
          gazette:outs.some(function(o){return o.kind==="gazette";})};
      });
      /* 死后不互动：私下动作不扣精力，档案留印 */
      var dead=foe||G.world.npcs[0];
      dead.alive=false;dead.status="dead";dead.note=(G.year-1)+"年去世";
      var act=null;INTERACT.forEach(function(a){if(!act&&a.time===curTimeType())act=a;});
      var spent=null,deadCard="";
      if(act){
        G.energy=80;G.queue=[];G.screen=null;G.pendingBudget=null;
        var e0=G.energy;
        try{interact(dead.id,act.key);}catch(e){}
        spent=e0-G.energy;
      }
      openPerson(dead.id);deadCard=personMenuHtml();
      /* 退休改身份：状态转退休、履历保留、账上记归乡、卡上盖"已退休" */
      var rp=G.npc.disc?findNpc(G.npc.disc.wid):null;
      var ret=null;
      if(rp){
        var tn=(rp.terms||[]).length;
        npcRetire(rp,null,[]);
        openPerson(rp.id);
        var rc=personMenuHtml();
        ret={status:rp.status,terms:(rp.terms||[]).length>=tn,
          home:(rp.lifeEv||[]).some(function(e){return e.k==="homeRetire";}),
          stamp:rc.indexOf("已退休")>=0||rc.indexOf("退休")>=0};
      }
      return {strangers:strangers,strangeBad:strangeBad,first:first,reunion:reunion,up:up,dead:{spent:spent,stamp:deadCard.indexOf("已故")>=0,noActs:deadCard.indexOf("已故")>=0&&deadCard.indexOf("私下")<0},ret:ret};
    });
  })()`);

  ok("没见过的人不凭空开口、评语也说他素不相识",
    !!s2 && s2.strangers === 3 && s2.strangeBad.length === 0, s2 && { n: s2.strangers, bad: s2.strangeBad });
  ok("点开档案就等于照过面：账上落下头一笔，之后才算认识",
    !!s2 && !!s2.first && s2.first.after > s2.first.before && s2.first.met === true, s2 && s2.first);
  ok("隔了四年再见，先提年数、再引当年那一桩原话",
    !!s2 && !!s2.reunion && s2.reunion.has && s2.reunion.cited, s2 && s2.reunion);
  ok("升迁后履历添一行、账上多一份压力、邸报也有名",
    !!s2 && !!s2.up && s2.up.termsAfter > s2.up.termsBefore && s2.up.pressure && s2.up.gazette, s2 && s2.up);
  ok("已故的人卡上不再摆动作、私下动作也扣不动精力，档案上盖着已故",
    !!s2 && s2.dead.spent === 0 && s2.dead.stamp && s2.dead.noActs, s2 && s2.dead);
  ok("退休后身份改成退休、履历不丢、账上记着回原籍",
    !!s2 && !!s2.ret && s2.ret.status === "retire" && s2.ret.terms && s2.ret.home && s2.ret.stamp, s2 && s2.ret);

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}