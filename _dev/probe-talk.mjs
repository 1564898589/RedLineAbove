// 谈话（HX.talk v2）：闲话不掷骰子、交涉背后照算、摊牌才摊骰面；告辞吃时段并留记忆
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

  /* A. 坐下：开场有他那边的话，三档话题入口、告辞、脸色都在 */
  const a = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    G.screen='visit';
    var r=HX.talk.start(G,n.id,{via:'visit'});
    var h=HX.talk.screenHtml();
    return {ok:r.ok,screen:G.screen,id:n.id,log:G.talk.log.length,v:G.talk.v,
      hasPlain:h.indexOf('闲话')>=0,hasSocial:h.indexOf('交涉')>=0,hasPress:h.indexOf('摊牌')>=0,
      hasBye:h.indexOf('告辞')>=0,hasMood:h.indexOf('他此刻')>=0};
  })()`);
  ok("坐下就有开场：三档话题、告辞、他此刻的神色都在", a.ok && a.screen === "talk" && a.log >= 2 && a.v === 2
    && a.hasPlain && a.hasSocial && a.hasPress && a.hasBye && a.hasMood, a);

  /* B. 闲话：日志只有我说与他答（可带一行数值），不掷骰子、不给 check */
  const b = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    var l0=G.talk.log.length,li0=rel.like;
    var r=HX.talk.say('life','soft');
    var add=G.talk.log.length-l0;
    var hasP=G.talk.log.slice(l0).some(function(x){return x.w==='p';});
    var hasN=G.talk.log.slice(l0).some(function(x){return x.w==='n';});
    var d20Line=G.talk.log.slice(l0).some(function(x){return /d20|DC /.test(x.t||'');});
    return {ok:r.ok,add:add,hasP:hasP,hasN:hasN,check:r.check,dice:r.dice,d20Line:d20Line,
      like:Math.round(rel.like-li0),energy:90-G.energy,round:G.talk.round};
  })()`);
  ok("闲话不掷骰子：只有来去两句，没有骰面", b.ok && b.hasP && b.hasN && b.add >= 2 && b.add <= 3
    && b.check === null && b.dice === false && !b.d20Line, b);
  ok("闲话照样动关系、吃精力", b.energy >= 1 && b.round === 1, b);

  /* C. 门槛：交情不到，试探立场问不出口 */
  const c = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    var saved={like:rel.like,trust:rel.trust,known:rel.known};
    rel.like=-10;rel.trust=0;rel.known=0;
    var r=HX.talk.say('stance','blunt');
    rel.like=saved.like;rel.trust=saved.trust;rel.known=saved.known;
    return {ok:r.ok,err:r.err||''};
  })()`);
  ok("交情不到，试探立场被挡下并说明原因", c.ok === false && /防|交情|不/.test(c.err), c);

  /* D. 交涉：一趟只提一次、结果由他回话，界面上不弹骰面 */
  const d = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    rel.known=60;rel.like=40;rel.trust=50;G.energy=90;
    var r1=HX.talk.say('bond','soft');
    var r2=HX.talk.say('bond','soft');
    return {ok1:r1.ok,tier1:r1.tier,dice1:r1.dice,ok2:r2.ok,err2:r2.err||'',used:G.talk.used.bond,log:G.talk.log.length};
  })()`);
  ok("交涉：第一次成色由判果定、不摊骰面；同一趟再提被挡", d.ok1 && d.dice1 === false
    && /提过/.test(d.err2) && d.used === 1, d);

  /* E. 摊牌：真掷骰子，check 与判果同一份 */
  const e = await page.eval(`(function(){
    var n=findNpc(G.talk.id),rel=getRel(n.id);
    rel.known=60;rel.fear=10;G.energy=90;
    var r=HX.talk.say('press','hard');
    var ck=r.check||{};
    var same=typeof ck.die==='number'&&typeof ck.dc==='number'&&(ck.ok===(ck.total>=ck.dc));
    return {ok:r.ok,dice:r.dice,has:!!r.check,same:same,tier:r.tier,line:r.line};
  })()`);
  ok("摊牌摊骰面：骰值与成败是同一份账", e.ok && e.dice === true && e.has && e.same, e);

  /* E2. 记录筛选：只看交涉/只看摊牌；先过滤再截最近 16 条，摊牌不被后头闲话顶出视野；摊牌行带色条 */
  const e2 = await page.eval(`(function(){
    var S=G.talk;
    var riskN=S.log.filter(function(x){return x.k==='risky';}).length;
    var socN=S.log.filter(function(x){return x.k==='social';}).length;
    var allHtml=HX.talk.screenHtml();
    HX.talk.filter('risky');
    var h1=HX.talk.screenHtml();
    var risky1=(h1.match(/tl2-b [a-z]+ risky/g)||[]).length;
    var boxes1=(h1.match(/tl2-b /g)||[]).length;
    for(var i=0;i<20;i++)S.log.push({w:'n',k:'plain',t:'闲话垫场'+i});
    var h2=HX.talk.screenHtml();
    var risky2=(h2.match(/tl2-b [a-z]+ risky/g)||[]).length;
    HX.talk.filter('social');
    var h3=HX.talk.screenHtml();
    var socBoxes=(h3.match(/tl2-b /g)||[]).length;
    var riskyIn3=(h3.match(/ risky'/g)||[]).length;
    S.log.splice(S.log.length-20,20);
    HX.talk.filter('');
    var h4=HX.talk.screenHtml();
    return {riskN:riskN,socN:socN,risky1:risky1,boxes1:boxes1,risky2:risky2,socBoxes:socBoxes,riskyIn3:riskyIn3,
      hasFil:allHtml.indexOf('只看摊牌')>=0&&allHtml.indexOf('只看交涉')>=0,
      allBack:h4.indexOf('tl2-t on')>=0};
  })()`);
  ok("记录筛选：只看摊牌只剩摊牌、塞 20 条闲话摊牌仍在（先过滤再截 16 条）、只看交涉不含摊牌、切回全部复原",
    e2.hasFil && e2.riskN > 0 && e2.socN > 0 && e2.risky1 === e2.riskN && e2.boxes1 === e2.riskN
    && e2.risky2 === e2.riskN && e2.socBoxes === e2.socN && e2.riskyIn3 === 0 && e2.allBack, e2);

  /* F. 人格与口气：城府、自尊是数，对『权力』有自己的说法 */
  const f = await page.eval(`(function(){
    var n=findNpc(G.talk.id);
    var p=HX.persona.of(G,n);
    var probe=HX.persona.stance(n,'power','t');
    return {guile:p.guile,pride:p.pride,stance:probe,band:HX.talk._bandOf(n)};
  })()`);
  ok("人格落在这张嘴上了", typeof f.guile === "number" && typeof f.pride === "number" && f.stance.length > 8 && !!f.band, f);

  /* G. 周均谕前段守口：交情不到，问工作只给台面上的话 */
  const g = await page.eval(`(function(){
    var v=G.world.npcs.filter(function(x){return x.name===(window.VILLAIN_NAME||"周均谕");})[0];
    if(!v)return {found:false};
    G.talk=null;
    var rel=getRel(v.id);rel.known=0;rel.like=10;rel.trust=20;
    HX.talk.start(G,v.id,{});
    var r=HX.talk.say('work','blunt');
    var lastN=G.talk.log.filter(function(x){return x.w==='n';}).slice(-1)[0];
    return {found:true,ok:r.ok,line:lastN&&lastN.t,guarded:/做好手里|多想无益|按文件|一步一步|年少/.test((lastN&&lastN.t)||'')};
  })()`);
  ok("周均谕交浅时守口：问工作只给台面上的话", g.found && g.guarded, g);

  /* H. 告辞：吃一个时段、会话清空、他那边留下一条记忆 */
  const h = await page.eval(`(function(){
    var id=G.talk.id,n=findNpc(id);
    var cur0=G.sched.cur,mo0=G.month,m0=(n.mem||[]).length;
    HX.talk.end();
    var mem=(n.mem||[])[(n.mem||[]).length-1];
    return {cur0:cur0,cur:G.sched.cur,mo0:mo0,mo:G.month,talk:G.talk,
      memAdd:(n.mem||[]).length-m0,memTxt:mem&&mem.text};
  })()`);
  ok("告辞：会话收了、时段走一格、他记下了这一趟",
    !h.talk && (h.cur > h.cur0 || h.mo > h.mo0) && h.memAdd >= 1 && /谈/.test(h.memTxt || ""), h);

  /* I. 话题价：闲话 1–2、交涉 2–3、摊牌 5，界面提示一致 */
  const i = await page.eval(`(function(){
    try{
      var n=(G.talk&&findNpc(G.talk.id))||G.world.npcs[0];
      var id=n.id,rel=getRel(id);rel.known=99;rel.like=99;rel.trust=99;
      var want={chat:1,work:2,bond:2,support:3,press:5};
      var got={},res={},hint='',allOk=true;
      Object.keys(want).forEach(function(k){
        G.screen='visit';G.energy=90;
        HX.talk.start(G,id,{via:'visit'});
        if(!hint)hint=HX.talk.screenHtml();
        var s2=HX.talk.say(k,'soft');
        got[k]=90-G.energy;
        res[k]=(s2&&s2.err)||'ran';
        if(!s2||s2.err)allOk=false;
        try{HX.talk.end();}catch(e){}
      });
      var match=Object.keys(want).every(function(k){return got[k]===want[k];});
      return {allOk:allOk,got:got,res:res,match:match,hintNoDice:/闲话不掷骰子/.test(hint)};
    }catch(e){return {err:e.message};}
  })()`);
  ok("话题价与界面提示一致：闲话 1–2、交涉 2–3、摊牌 5，界面写明闲话不掷骰子",
    !!i && !i.err && i.allOk && i.match && i.hintNoDice, i);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}