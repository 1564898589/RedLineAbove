// V17 七 八：人物目标与人生大事（十三类节点、条件触发、进时间线）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const s1 = await page.eval(`(function(){
    return simSandbox(function(){
      /* ① 十三类节点本身：键唯一、各有判断与落笔 */
      var keys={},dup=[],noimpl=[];
      LIFE_EVENTS.forEach(function(E){
        if(keys[E.key])dup.push(E.key);keys[E.key]=1;
        if(typeof E.cond!=="function"||typeof E.make!=="function")noimpl.push(E.key);
      });
      startGame("county",515006,"P06");
      simDrainUi();
      /* ② 每人心里那点打算：七种里的一种，且不是人人都想往上走 */
      var goals={},noGoal=0,ladder=0;
      G.world.npcs.forEach(function(p){
        if(!p.amb||!p.amb.rungs)return;
        ladder++;
        if(!p.amb.goal)noGoal++;
        else goals[p.amb.goal]=1;
      });
      simRunYears(12,{persona:"balanced"});
      /* ③ 十二年里，他们身上真发生过事：字段齐、不越年头、每人有上限 */
      var total=0,bad=[],kinds={},maxLen=0,over=0;
      G.world.npcs.forEach(function(p){
        if(!p.lifeEv||!p.lifeEv.length)return;
        maxLen=Math.max(maxLen,p.lifeEv.length);
        if(p.lifeEv.length>LIFE_EV_CAP)over++;
        p.lifeEv.forEach(function(e){
          total++;
          if(typeof e.y!=="number"||e.y>G.year)bad.push("y");
          if(!keys[e.k])bad.push("k:"+e.k);
          if(typeof e.t!=="string"||!e.t)bad.push("t");
          kinds[e.k]=1;
        });
      });
      var adv=0,prom=0;
      G.world.npcs.forEach(function(p){
        if(p.amb&&p.amb.i>0)adv++;
        (p.lifeEv||[]).forEach(function(e){if(e.k==="promotion")prom++;});
      });
      /* ④ 条件按年纪走：年轻才进修、上了年纪才忆旧 */
      var evOf={};LIFE_EVENTS.forEach(function(E){evOf[E.key]=E;});
      function condAt(key,age,status){
        var p={age:age,status:status===undefined?"active":status,probity:0.7,
          tier:"county",title:"副县长",terms:[{y:G.year-3,title:"副县长"}],home:"原籍"};
        try{return !!evOf[key].cond(p,{chance:function(){return true;}});}catch(e){return "ERR:"+e.message;}
      }
      var cond={studyYoung:condAt("study",25),studyOld:condAt("study",40),
        recallOld:condAt("recall",60),recallMid:condAt("recall",45),
        recallRetired:condAt("recall",60,"retire")};
      /* ⑤ 退休归乡：走真实的 npcRetire */
      var rp=null;
      G.world.npcs.forEach(function(p){if(!rp&&p.alive!==false&&p.status==="active"&&p!==rp)rp=p;});
      var retOk=null;
      if(rp){
        var out2=[];
        npcRetire(rp,null,out2);
        var ev=(rp.lifeEv||[]).filter(function(e){return e.k==="homeRetire";})[0];
        retOk={has:!!ev,t:ev?ev.t:"",home:rp.home,status:rp.status};
      }
      /* ⑥ 档案与时间线：生平行在，打算也写着 */
      var host=null;
      G.world.npcs.forEach(function(p){if(!host&&p.amb&&p.amb.goal&&(p.lifeEv||[]).length&&p.alive!==false)host=p;});
      var tl=host?npcLifeTimelineHtml(host):"";
      var rows=host?npcLifeRows(host):[];
      var goalTxt=(host&&host.amb&&typeof ambGoalName==="function")?ambGoalName(host.amb.goal):"";
      return {n:LIFE_EVENTS.length,dup:dup,noimpl:noimpl,
        ladder:ladder,noGoal:noGoal,goals:Object.keys(goals),
        total:total,bad:bad.slice(0,6),kinds:Object.keys(kinds),maxLen:maxLen,over:over,
        adv:adv,prom:prom,cond:cond,retOk:retOk,
        host:host?{id:host.id,name:host.name}:null,
        tlHasLife:tl.indexOf("生平")>=0,tlHasGoal:goalTxt?tl.indexOf("他心里的打算")>=0:false,
        lifeRows:rows.filter(function(x){return x.k==="生平";}).length,year:G.year,
        saveKB:Math.round(JSON.stringify(G).length/1024)};
    });
  })()`);

  ok("十三类人生节点齐备，键不重、各有判断与落笔",
    !!s1 && s1.n === 13 && s1.dup.length === 0 && s1.noimpl.length === 0, s1 && { n: s1.n, dup: s1.dup, noimpl: s1.noimpl });
  ok("每人心里那点打算落在七种里，不是人人都只想往上走",
    !!s1 && s1.ladder > 0 && s1.noGoal === 0 && s1.goals.length >= 3 && s1.goals.some((g) => g !== "career"),
    s1 && { ladder: s1.ladder, noGoal: s1.noGoal, goals: s1.goals });
  ok("十二年里他们身上真发生过事，字段齐、不越年头、每人守着上限",
    !!s1 && s1.total > 0 && s1.bad.length === 0 && s1.over === 0 && s1.maxLen <= 24,
    s1 && { total: s1.total, bad: s1.bad, maxLen: s1.maxLen, over: s1.over, saveKB: s1.saveKB });
  ok("发生的事是好几类，不是同一件翻来覆去", !!s1 && s1.kinds.length >= 3, s1 && s1.kinds);
  ok("升了的人记着那份压力，退了的人记着回原籍",
    !!s1 && (s1.adv === 0 ? s1.prom === 0 : s1.prom > 0) && !!s1.retOk && s1.retOk.has && s1.retOk.t.indexOf(s1.retOk.home) >= 0,
    s1 && { adv: s1.adv, prom: s1.prom, ret: s1.retOk });
  ok("节点跟着条件走：年轻才有进修机会，上了年纪在位才忆旧，退了不再忆旧",
    !!s1 && s1.cond.studyYoung === true && s1.cond.studyOld === false &&
    s1.cond.recallOld === true && s1.cond.recallMid === false && s1.cond.recallRetired === false, s1 && s1.cond);
  ok("档案的时间线上能看到这些事，也写着他心里的打算",
    !!s1 && !!s1.host && s1.lifeRows > 0 && s1.tlHasLife && s1.tlHasGoal,
    s1 && { host: s1.host, lifeRows: s1.lifeRows, tl: s1.tlHasLife, goal: s1.tlHasGoal });

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}