// 0.93.0 走动应声：联络三件事（私下走动/单独宴请/走动看望）的应声按人物语域出句
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-intervoice.mjs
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.rank=4;G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(250);

  /* 1) 接口在，自检仍绿（走动话池并入全库后仍零重复） */
  const api = await page.eval(`(function(){
    var V=HX.voice;
    return {pool:typeof V.interPool, raw:typeof V._interPool, self:V.selfTest()};
  })()`);
  chk("API HX.voice.interPool / _interPool 在位，selfTest 零重复",
    api.pool === "function" && api.raw === "function" && api.self.dupInPool === 0,
    { pool: api.pool, raw: api.raw, self: api.self });

  /* 2) 池子：六语域 × 三件事 × 成败两边，各≥3 句、全以「，」起头、全库零重复，家人一档不在池 */
  const pool = await page.eval(`(function(){
    var V=HX.voice,regs=["grassroots","county","bureau","leader","business","oldfriend"],acts=["visit","dine","gift"];
    var miss=[],notComma=[],all=[];
    regs.forEach(function(r){ acts.forEach(function(a){ ["ok","no"].forEach(function(ok){
      var arr=V._interPool(r,a,ok==="ok");
      if(arr.length<3)miss.push(r+":"+a+":"+ok);
      arr.forEach(function(s){ if(s.charAt(0)!=="，")notComma.push(r+":"+s.slice(0,6)); all.push(s); });
    });});});
    var seen={},dup=0; all.forEach(function(s){ if(seen[s])dup++; seen[s]=1; });
    return {total:all.length,uniq:Object.keys(seen).length,dup:dup,miss:miss,notComma:notComma.slice(0,4),
      family:V._interPool("family","visit",true).length};
  })()`);
  chk("POOL 六语域×三件事×两边各≥3 句、全以「，」起头、无重复，家人不走这套",
    pool.total === 108 && pool.uniq === 108 && pool.dup === 0 && pool.miss.length === 0 &&
    pool.notComma.length === 0 && pool.family === 0,
    { total: pool.total, dup: pool.dup, miss: pool.miss, family: pool.family });

  /* 3) 人选池：interPool 按本人现算语域取池；三件以外的事不给池（回落原池） */
  const byReg = await page.eval(`(function(){
    var V=HX.voice,npcs=G.world.npcs.filter(function(n){return n&&n.alive!==false;}).slice(0,80);
    var out={n:0,mismatch:[],regs:{}};
    npcs.forEach(function(n){
      var reg=V.profile(n).reg; if(reg==="family")return;
      var arr=V.interPool(n,"visit",true), own=V._interPool(reg,"visit",true);
      out.n++;
      if(arr.length!==own.length||arr.join("|")!==own.join("|"))out.mismatch.push({id:n.id,reg:reg});
      out.regs[reg]=(out.regs[reg]||0)+1;
    });
    return {n:out.n,mismatch:out.mismatch.slice(0,5),regs:out.regs,
      other:V.interPool(npcs[0],"warn",true).length};
  })()`);
  chk("PICK 真实人物按本人语域取池、无错配，试探施压这类不给池",
    byReg.n >= 40 && byReg.mismatch.length === 0 && byReg.other === 0 &&
    Object.keys(byReg.regs).length >= 3,
    { n: byReg.n, regs: byReg.regs, other: byReg.other, mismatch: byReg.mismatch });

  /* 4) 接线：非下级走动成/败，应声就是本人语域池里的那句（称呼之后逐字等于池中句） */
  const wire = await page.eval(`(function(){
    var V=HX.voice,acts=["visit","dine","gift"],hit=0,tot=0,bad=[];
    G.world.npcs.forEach(function(n){
      if(!n||n.alive===false||n.id===PC_ID)return;
      if(!(npcRankFine(n)>=G.rank))return;           /* 只看非下级 */
      var reg=V.profile(n).reg; if(reg==="family")return;
      acts.forEach(function(ak){ [true,false].forEach(function(ok){
        var act=INTERACT.filter(function(a){return a.key===ak;})[0]; if(!act)return;
        var rel=getRel(n.id); var mk=function(){return {next:function(){return 0.42;}};};
        var s=interactSay(act,n,rel,mk(),ok); tot++;
        if(!s)return;
        var arr=V._interPool(reg,ak,ok);
        var hitLine=arr.some(function(L){return s.slice(-L.length)===L;});
        if(hitLine)hit++; else bad.push({id:n.id,reg:reg,ak:ak,ok:ok,got:s.slice(-14)});
      });});
    });
    return {hit:hit,tot:tot,bad:bad.slice(0,6)};
  })()`);
  chk("WIRE 非下级三件事成败两边：应声全部落在本人语域池里，无错配",
    wire.hit >= 6 && wire.bad.length === 0, wire);

  /* 5) 下级那一侧不动：位子比你低的人开口仍走原来的下级池，不拿这套接待口风 */
  const sub = await page.eval(`(function(){
    var V=HX.voice,n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.id!==PC_ID&&npcRankFine(x)<G.rank;})[0];
    if(!n)return {none:true};
    var act=INTERACT.filter(function(a){return a.key==="visit";})[0];
    var rel=getRel(n.id); var mk=function(){return {next:function(){return 0.42;}};};
    var s=interactSay(act,n,rel,mk(),true)||"";
    var reg=V.profile(n).reg;
    var inReg=V._interPool(reg,"visit",true).some(function(L){return s.slice(-L.length)===L;});
    var inSub=(act.sayOkSub||[]).some(function(L){return s.slice(-L.length)===L;});
    return {id:n.id,reg:reg,inReg:inReg,inSub:inSub,got:s.slice(-16)};
  })()`);
  chk("SUB 下级开口仍走下级的谨慎池（sayOkSub），不套用接待口风",
    !sub.none ? (sub.inReg === false && sub.inSub === true) : true, sub);

  /* 6) 同一人连着走动不重样：同人同池连说三次，至少出两种说法，且不逐句撞上一句 */
  const vary = await page.eval(`(function(){
    var V=HX.voice,n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.id!==PC_ID&&npcRankFine(x)>=G.rank&&V.profile(x).reg!=="family";})[0];
    if(!n)return {none:true};
    var act=INTERACT.filter(function(a){return a.key==="visit";})[0];
    var rel=getRel(n.id); rel.heard=null; rel.lastS="";
    var mk=function(){return {next:function(){return 0.42;}};};
    var out=[],i;
    for(i=0;i<3;i++)out.push(interactSay(act,n,rel,mk(),true)||"");
    var uniq={}; out.forEach(function(s){uniq[s]=1;});
    var adj=0; for(i=1;i<out.length;i++)if(out[i]===out[i-1])adj++;
    return {distinct:Object.keys(uniq).length,adj:adj,out:out.slice(0,3)};
  })()`);
  chk("VARY 同一人连走三回：说法不止一种、相邻不撞句",
    vary.none ? false : (vary.distinct >= 2 && vary.adj === 0), vary);

  /* 7) 真走一次：办一场私下走动，结果卡上的话就是语域池里的句子，页面无异常 */
  const live = await page.eval(`(function(){
    try{
      var n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.id!==PC_ID&&npcRankFine(x)>=G.rank&&HX.voice.profile(x).reg!=="family";})[0];
      if(!n)return {err:"no npc"};
      G.screen=null;G.queue=[];G.energy=100;
      G.sched.cur=G.sched.cur-(G.sched.cur%3);   /* 落到本周上午，白天的事才办得了 */
      interact(n.id,"visit");
      var q=G.queue[0]||{};
      var say=(q.personResult&&q.personResult.say)||"";
      return {say:say.length,ok:!!q.personResult,got:say.slice(-16)};
    }catch(e){return {err:e.message};}
  })()`);
  await sleep(250);
  chk("LIVE 真办一场私下走动：结果卡上有他的话、不空",
    !!live && !live.err && live.ok === true && live.say > 4,
    live && { ok: live.ok, say: live.say, got: live.got, err: live.err });

  chk("ERRORS 全程无控制台/运行异常", page.errors.length === 0, page.errors.slice(0, 3));

  console.log("SUMMARY " + (bad === 0 ? "ALL OK" : (bad + " MISMATCH")));
  if (bad) process.exitCode = 1;
}