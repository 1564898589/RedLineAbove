// V10.1-T 接线探针：HX.voice 已进包，并且真的接在人物菜单与动作结果页上
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-voiceui.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.rank=4;G.queue=[];G.energy=100;G.sched.cur=0;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.voice");
  await sleep(250);

  /* 1) 进包：模块随构建加载，自检十件事都在 */
  const load = await page.eval(`(function(){
    try{
      var st=HX.voice.selfTest();
      var tag=/data-build="story\\/voice.js"/.test(document.documentElement.outerHTML||"");
      return {st:st,tag:tag,acts:HX.voice._acts()};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BUILD HX.voice 随构建加载（story/voice.js 在页面里），自检十件事、台词池零重复",
    !!load && !load.err && load.tag && load.st.actions === 10 && load.st.dupInPool === 0 &&
    load.st.profiles === 7 && load.acts.length === 10, load);

  /* 2) appoint 走人事推荐，不再落回「协调」范本 */
  const alias = await page.eval(`(function(){
    try{
      var n=G.world.npcs[0];
      var c=HX.voice.chain("appoint",n,{ok:true,rel:{like:40,trust:50,fear:10}});
      var d=HX.voice.chain("appoint",n,{ok:false,rel:{like:40,trust:50,fear:10}});
      return {act:c.act,name:c.name,okTxt:/扶|提|推荐|举/.test(c.result||""),fail:d.result.slice(0,24)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ALIAS 提拔亲信接到「人事推荐」那一套（act=recommend，name=人事推荐），不拿协调的范本套",
    !!alias && !alias.err && alias.act === "recommend" && alias.name === "人事推荐" && alias.okTxt, alias);

  /* 3) 人物菜单：五件有链的事各带一句「现在做意味着什么」；其余动作不带 */
  const menu = await page.eval(`(function(){
    try{
      var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=="dead";})[0];
      G.screen=null;G.personView=n.id;
      document.getElementById("app").innerHTML=personMenuHtml();
      var hints=[].slice.call(document.querySelectorAll(".pact-hint")).map(function(x){return (x.textContent||"").slice(0,14);});
      var acts=[].slice.call(document.querySelectorAll(".pact")).length;
      var voiced=[].slice.call(document.querySelectorAll(".pact")).filter(function(b){
        return VOICE_ACTS[b.getAttribute("onclick").split("'")[3]];}).length;
      return {id:n.id,acts:acts,voiced:voiced,hints:hints.length,sample:hints.slice(0,2)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MENU 人物菜单五件有链的动作各带一句提示（美言/旁敲/查访/敲打/提拔），其余照旧不硬加",
    !!menu && !menu.err && menu.acts >= 11 && menu.voiced === 5 && menu.hints === 5, menu);

  /* 4) 动作结果页：前段背景过程 + 引擎那句结果 + 他的一句 + 后段交代，四层都在 */
  const res = await page.eval(`(function(){
    try{
      /* 美言要对着职级比你高的人做（need 卡的是平级及以下）；
         成功与否仍由引擎按成功率算——这里只是换月换时段，等到它真成功的那一次 */
      var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=="dead"&&npcRankOf(x)>G.rank&&reachOf(x)===0;})[0];
      if(!n)return {err:"no eligible npc"};
      getRel(n.id).trust=Math.max(getRel(n.id).trust||0,60);
      var pr=null, mo0=G.month;
      for(var i=0;i<36&&!pr;i++){
        G.screen=null;G.queue=[];G.energy=100;G.sched.cur=i%4;G.month=(G.month%12)+1;
        G.personView=n.id;interact(n.id,"praise");
        var q=G.queue[0]&&G.queue[0].personResult;
        if(q&&q.ok)pr=q;
      }
      if(!pr)return {err:"praise never succeeded"};
      G.month=mo0;G.screen=null;G.queue=[{personResult:pr}];
      render();
      var lead=document.querySelector(".pr-more"),note=document.querySelector(".pr-note");
      var msg=document.querySelector(".scene-text"),say=document.querySelector(".say-line");
      return {leadLen:lead?(lead.textContent||"").length:0,noteLen:note?(note.textContent||"").length:0,
        msgLen:msg?(msg.textContent||"").length:0,sayLen:say?(say.textContent||"").length:0,
        prLead:(pr.voiceLead||"").length,prAfter:(pr.voiceAfter||"").length,ok:pr.ok,
        leadHit:!!lead&&(lead.textContent||"").indexOf("你")>=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("RESULT 结果页四层：前段（背景→过程）≥60 字、引擎结果、他的一句、后段交代 ≥8 字，真渲染出来",
    !!res && !res.err && res.prLead >= 60 && res.prAfter >= 8 && res.leadLen >= 60 &&
    res.noteLen >= 8 && res.msgLen >= 6 && res.sayLen >= 4, res);

  /* 5) 没写链的动作不套范本：私下走动结果页只有结果与他的话，没有前段后段 */
  const plain = await page.eval(`(function(){
    try{
      closePersonResult();G.screen=null;G.queue=[];G.energy=100;G.sched.cur=0;
      var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=="dead"&&reachOf(x)===0;})[0];
      G.personView=n.id;
      interact(n.id,"visit");
      var pr=G.queue[0]&&G.queue[0].personResult;
      if(!pr)return {err:"no result"};
      render();
      return {lead:pr.voiceLead,after:pr.voiceAfter,domLead:!!document.querySelector(".pr-more"),
        domNote:!!document.querySelector(".pr-note"),msgLen:(pr.msg||"").length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PLAIN 没写链的「私下走动」不外借范本：voiceLead/voiceAfter 为空，结果页不出现前段后段",
    !!plain && !plain.err && !plain.lead && !plain.after && !plain.domLead && !plain.domNote &&
    plain.msgLen >= 6, plain);

  /* 6) 同一个人同一月同一结果，链文字逐字相同（不碰世界随机流） */
  const det = await page.eval(`(function(){
    try{
      var n=G.world.npcs[0],rel={like:20,trust:40,fear:8};
      var a=HX.voice.chain("warn",n,{ok:true,rel:rel}),b=HX.voice.chain("warn",n,{ok:true,rel:rel});
      var t1=[a.bg,a.move,a.cost,a.cond,a.risk,a.proc,a.after].join("");
      var t2=[b.bg,b.move,b.cost,b.cond,b.risk,b.proc,b.after].join("");
      var seed0=G.seed,sched0=G.sched.cur;
      return {same:t1===t2,len:t1.length,seedKeep:G.seed===seed0&&G.sched.cur===sched0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DET 同一人同月同结果取链逐字相同，且不动 G.seed / 排程指针",
    !!det && !det.err && det.same && det.len >= 80 && det.seedKeep, det);

  /* 7) 390：人物菜单与结果页都不横溢，提示与四层文本都在 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval(`(function(){
    G.screen=null;G.queue=[];G.personView=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=="dead";})[0].id;
    render();return true;
  })()`);
  await sleep(250);
  const m390 = await page.eval(`(function(){
    var app=document.getElementById("app");
    var box=document.querySelector(".person-modal");
    var hint=document.querySelector(".pact-hint");
    return {over:Math.max(0,app.scrollWidth-app.clientWidth),overBox:box?Math.max(0,box.scrollWidth-box.clientWidth):-1,
      hints:document.querySelectorAll(".pact-hint").length,hintTxt:hint?(hint.textContent||"").slice(0,16):""};
  })()`);
  await page.shot("_dev/shots/v073-voice-menu-390.png");
  await page.eval(`(function(){
    G.screen=null;G.queue=[];G.energy=100;G.sched.cur=0;
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=="dead"&&npcRankFine(x)<G.rank&&reachOf(x)===0;})[0];
    G.personView=n.id;interact(n.id,"warn");render();return true;
  })()`);
  await sleep(250);
  const r390 = await page.eval(`(function(){
    var app=document.getElementById("app");
    var lead=document.querySelector(".pr-more"),note=document.querySelector(".pr-note");
    return {over:Math.max(0,app.scrollWidth-app.clientWidth),lead:!!lead,note:!!note,
      leadLen:lead?(lead.textContent||"").length:0};
  })()`);
  await page.shot("_dev/shots/v073-voice-result-390.png");
  chk("UI390 390 宽下人物菜单与结果页都不横溢，提示句与四层正文都在",
    !!m390 && m390.over === 0 && m390.overBox === 0 && m390.hints === 5 &&
    !!r390 && r390.over === 0 && r390.lead && r390.note && r390.leadLen >= 60,
    {menu: m390, result: r390});
  await page.send("Emulation.clearDeviceMetricsOverride");

  /* 8) 档案卡「他这会儿的话」：一人一月一句，重开卡片不换口，{ADDR} 已换成称呼 */
  await page.eval("(function(){G.screen=null;G.queue=[];G.personView=G.world.npcs.filter(function(x){return x.alive!==false&&x.status!=='dead';})[0].id;openPerson(G.personView);if(G.queue)G.queue.length=0;render();return true;})()");
  await page.waitFor("document.querySelector('.person-modal')");
  await sleep(250);
  const vq = await page.eval(`(function(){
    try{
      function grab(){var el=document.querySelector(".person-modal .ph-voice-q");return el?(el.textContent||"").replace(/^“|”$/g,""):"";}
      var q1=grab(), k=document.querySelector(".person-modal .ph-voice-k");
      G.screen=null;G.queue=[];openPerson(G.personView);if(G.queue)G.queue.length=0;render();
      var q2=grab();
      return {hasVoice:!!document.querySelector(".person-modal .ph-voice"),k:k?(k.textContent||""):"",
        q1:q1,q2:q2,same:q1===q2,raw:q1.indexOf("{")>=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("QUOTE 档案卡带「他这会儿的话」，同一月两次渲染同一句，占位已替换",
    !!vq && !vq.err && vq.hasVoice && vq.k === "他这会儿的话" && vq.q1.length >= 8 && vq.same && !vq.raw, vq);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (9 - bad) + "/9 passed");
}
