// 谈话（HX.talk）：多轮、三种口气、门槛、骰面摊开、周均谕前段守口、告辞吃时段并留记忆
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("G.energy=90");

  /* A. 坐下：开场有一句他那边的话，屏幕三种口气的入口都在 */
  const a = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    G.screen='visit';
    var r=HX.talk.start(G,n.id,{via:'visit'});
    var h=HX.talk.screenHtml();
    return {ok:r.ok,screen:G.screen,id:n.id,log:G.talk.log.length,
      hasChat:h.indexOf('闲话')>=0,hasBye:h.indexOf('告辞')>=0,hasMood:h.indexOf('他的脸色')>=0,len:h.length};
  })()`);
  ok("坐下就有开场：屏幕上有话题、有告辞、有脸色", a.ok && a.screen === "talk" && a.log >= 2 && a.hasChat && a.hasBye && a.hasMood, a);

  /* B. 谈一轮：日志加三条（我说、他说、骰面），关系与精力都动 */
  const b = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    var l0=G.talk.log.length,k0=rel.known,li0=rel.like,e0=G.energy;
    var r=HX.talk.say('life','soft');
    var last=G.talk.log.slice(-1)[0];
    return {ok:r.ok,okr:r.ok,add:G.talk.log.length-l0,known:rel.known-k0,like:Math.round(rel.like-li0),
      energy:e0-G.energy,face:last&&last.w,faceTxt:last&&last.t,round:G.talk.round};
  })()`);
  ok("谈一轮：日志三条、了解加深、精力减一、骰面写清楚",
    b.add === 3 && b.known >= 1 && b.energy >= 1 && b.face === "s" && /d20/.test(b.faceTxt || "") && b.round === 1, b);

  /* C. 门槛：交情不够时口风问不出口 */
  const c = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    var saved={like:rel.like,trust:rel.trust,known:rel.known};
    rel.like=-10;rel.trust=0;rel.known=0;
    var r=HX.talk.say('probe','probe');
    rel.like=saved.like;rel.trust=saved.trust;rel.known=saved.known;
    return {ok:r.ok,err:r.err||''};
  })()`);
  ok("交情不到，口风这一问被挡下并说明原因", c.ok === false && /防|交情|不/.test(c.err), c);

  /* D. 三种口气不是同一套：他吃的深浅不一样（DC 与优势随口气变） */
  const d = await page.eval(`(function(){
    var n=findNpc(G.talk.id);
    var p=HX.persona.of(G,n);
    var probe=HX.persona.stance(n,'power','t');
    return {guile:p.guile,pride:p.pride,stance:probe};
  })()`);
  ok("人格落在这张嘴上了：城府与自尊是数，对『权力』有自己的说法",
    typeof d.guile === "number" && typeof d.pride === "number" && d.stance.length > 8, d);

  /* E. 周均谕前段守口：交情不到，问往后只给台面上的话 */
  const e = await page.eval(`(function(){
    var v=G.world.npcs.filter(function(x){return x.name===(window.VILLAIN_NAME||"周均谕");})[0];
    if(!v)return {found:false};
    G.talk=null;
    var rel=getRel(v.id);rel.known=0;rel.like=10;rel.trust=20;
    HX.talk.start(G,v.id,{});
    var r=HX.talk.say('work','blunt');
    var lastN=G.talk.log.filter(function(x){return x.w==='n';}).slice(-1)[0];
    return {found:true,ok:r.ok,line:lastN&&lastN.t,guarded:/做好手里|多想无益|按文件|一步一步|年少/.test((lastN&&lastN.t)||'')};
  })()`);
  ok("周均谕交浅时守口：问工作只给台面上的话", e.found && e.guarded, e);

  /* F. 告辞：吃一个时段、会话清空、他那边留下一条记忆 */
  const f = await page.eval(`(function(){
    var id=G.talk.id,n=findNpc(id);
    var cur0=G.sched.cur,mo0=G.month,m0=(n.mem||[]).length;
    HX.talk.end();
    var mem=(n.mem||[])[(n.mem||[]).length-1];
    return {cur0:cur0,cur:G.sched.cur,mo0:mo0,mo:G.month,talk:G.talk,
      memAdd:(n.mem||[]).length-m0,memTxt:mem&&mem.text};
  })()`);
  ok("告辞：会话收了、时段走一格、他记下了这一趟",
    !f.talk && (f.cur > f.cur0 || f.mo > f.mo0) && f.memAdd >= 1 && /谈/.test(f.memTxt || ""), f);

  /* G. 存读：谈话里的关系落进存档 */
  const g = await page.eval(`(function(){
    var raw=localStorage.getItem('hongxian_save_v3')||'';
    return {hasRel:/"rel"/.test(raw),len:raw.length};
  })()`);
  ok("关系与记忆随存档落下（存档里有 rel 账）", g.hasRel === true, g);

  /* H. 话题价与界面提示一致：五档 2/2/3/3/5/6/8，提示写 2–8 */
  const h = await page.eval(`(function(){
    try{
      var n=(G.talk&&findNpc(G.talk.id))||G.world.npcs[0];
      var id=n.id,rel=getRel(id);rel.known=99;rel.like=99;rel.trust=99;
      var want={chat:2,life:2,work:3,future:3,times:5,coop:6,probe:8};
      var got={},res={},hint='',allOk=true;
      Object.keys(want).forEach(function(k){
        G.screen='visit';G.energy=90;
        var r=HX.talk.start(G,id,{via:'visit'});
        if(!hint)hint=HX.talk.screenHtml();
        var s2=HX.talk.say(k,'soft');
        got[k]=90-G.energy;
        res[k]=(s2&&s2.err)||'ran';
        if(!s2||s2.err)allOk=false;
        try{HX.talk.end();}catch(e){}
      });
      var match=Object.keys(want).every(function(k){return got[k]===want[k];});
      return {allOk:allOk,got:got,res:res,match:match,hint8:/2–8/.test(hint)};
    }catch(e){return {err:e.message};}
  })()`);
  ok("话题价与界面提示一致：闲话/近况 2、工作/往后 3、时局 5、合作 6、口风 8，提示写 2–8",
    !!h && !h.err && h.allOk && h.match && h.hint8, h);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}