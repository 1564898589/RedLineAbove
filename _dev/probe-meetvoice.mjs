// 0.92.0 会上开口：会议逐人表态按人物语域出句（HX.voice.meetLine 接入 meetSpeech）
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-meetvoice.mjs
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

  /* 1) 接口在 */
  const api = await page.eval(`(function(){
    var V=HX.voice;
    return {meet:typeof V.meetLine, pool:typeof V._meetPool, lines:typeof V._lines, self:V.selfTest()};
  })()`);
  chk("API HX.voice.meetLine / _meetPool 在位，selfTest 仍绿（含会上话池清零重复）",
    api.meet === "function" && api.pool === "function" && api.self.dupInPool === 0 && api.self.profiles >= 6,
    { meet: api.meet, pool: api.pool, self: api.self });

  /* 2) 池子：六种能上桌的语域 × 三立场 × 三句，句句以「，」起头、全库无重 */
  const pool = await page.eval(`(function(){
    var V=HX.voice,regs=["grassroots","county","bureau","leader","business","oldfriend"],sts=["support","oppose","abstain"];
    var miss=[],notComma=[],sizes={},all=[];
    regs.forEach(function(r){ sizes[r]={}; sts.forEach(function(st){
      var arr=V._meetPool(r,st); sizes[r][st]=arr.length;
      if(arr.length<3)miss.push(r+":"+st);
      arr.forEach(function(s){ if(s.charAt(0)!=="，")notComma.push(r+":"+s.slice(0,6)); all.push(s); });
    });});
    var seen={},dup=0; all.forEach(function(s){ if(seen[s])dup++; seen[s]=1; });
    return {total:all.length,uniq:Object.keys(seen).length,dup:dup,miss:miss,notComma:notComma.slice(0,4),
      family:V._meetPool("family","support").length, sizes:sizes};
  })()`);
  chk("POOL 六语域×三立场各≥3 句、全以「，」起头、54 句零重复，家人一档不上桌",
    pool.total === 54 && pool.uniq === 54 && pool.dup === 0 && pool.miss.length === 0 &&
    pool.notComma.length === 0 && pool.family === 0, { total: pool.total, dup: pool.dup, miss: pool.miss, family: pool.family });

  /* 3) 真实 NPC 走完整链路：meetSpeech 吐出来的就是本人语域里的那句话（无语气尾、无数据句时逐字等于池中句） */
  const wire = await page.eval(`(function(){
    var V=HX.voice,sts=["support","oppose","abstain"],npcs=G.world.npcs.filter(function(n){return n&&n.alive!==false;}).slice(0,60);
    var byReg={},bad=[],hit=0;
    npcs.forEach(function(n){
      var reg=V.profile(n).reg; if(reg==="family")return;
      sts.forEach(function(st,si){
        var s=meetSpeech(n.id,st,0,7000+si*131,[],null);
        var withComma="，"+s;
        var arr=V._meetPool(reg,st);
        if(arr.indexOf(withComma)<0) bad.push({id:n.id,reg:reg,st:st,got:s.slice(0,18)});
        else { byReg[reg]=(byReg[reg]||0)+1; hit++; }
      });
    });
    return {n:npcs.length,hit:hit,bad:bad.slice(0,5),regs:Object.keys(byReg)};
  })()`);
  chk("WIRE 40 个真实人物 × 三立场：每人说出口的都是他自己语域池里的那句，无错配",
    wire.hit >= 40 && wire.bad.length === 0 && wire.regs.length >= 3, { hit: wire.hit, regs: wire.regs, bad: wire.bad });

  /* 4) 同场 ≠ 复读：同一立场、同一场会里连点 8 人，台词有多个版本，且 used 里不留重句 */
  const vary = await page.eval(`(function(){
    var ids=G.world.npcs.filter(function(n){return n&&n.alive!==false;}).slice(0,8).map(function(n){return n.id;});
    var used=[],out=[];
    ids.forEach(function(id,i){ out.push(meetSpeech(id,"support",0,9100+i*37,used,null)); });
    var uniq={}; out.forEach(function(s){uniq[s]=1;});
    var u2={},dups=0; used.forEach(function(s){ if(u2[s])dups++; u2[s]=1; });
    var doubled=out.filter(function(s){return /，，|，。|。，|！，/.test(s);}).length;
    return {n:out.length,distinct:Object.keys(uniq).length,used:used.length,dupInUsed:dups,doubled:doubled,
      sample:out.slice(0,4)};
  })()`);
  chk("VARY 同一场会八人表态：说法不止一种、同场无重复台词、不出现叠标点",
    vary.n === 8 && vary.distinct >= 4 && vary.dupInUsed === 0 && vary.doubled === 0,
    { distinct: vary.distinct, dupInUsed: vary.dupInUsed, doubled: vary.doubled });

  /* 5) 家人不上桌：临时把一名真实干部标成家人，meetSpeech 回落通用池；企业主经 meetLine 走企业主语域 */
  const edge = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&HX.voice.profile(x).reg!=="family";})[0];
    var out={id:n.id};
    var keepKin=n.kin,keepTag=n.closeTag,keepRole=n.role;
    n.kin=true;n.closeTag="family";n.role="family";
    var s=meetSpeech(n.id,"support",0,555,[],null);
    out.kinGeneric=MEET_SPEECH.support.indexOf("，"+s)>=0;
    out.kinLine=s.slice(0,18);
    n.kin=keepKin;n.closeTag=keepTag;n.role=keepRole;
    var fake={id:"biz-x",name:"某厂长",biz:true,level:1,tier:"county",title:"厂长",age:48};
    var bl=HX.voice.meetLine(fake,"oppose",12345);
    out.bizOwn=HX.voice._meetPool("business","oppose").indexOf(bl)>=0;
    out.bizLine=bl.slice(0,18);
    return out;
  })()`);
  chk("EDGE 家人不上桌回落通用池、企业主走企业主语域，两句都成句",
    !!edge && edge.kinGeneric === true && edge.bizOwn === true, edge);

  /* 6) 确定性：同人同立场同种子逐字相同；换种子可换句；纯函数不动 n.vsaid（不进存档） */
  const det = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(n){return n&&n.alive!==false&&HX.voice.profile(n).reg==="county";})[0]||G.world.npcs[0];
    var a=meetSpeech(n.id,"oppose",0,31337,[],null);
    var b=meetSpeech(n.id,"oppose",0,31337,[],null);
    var set={},i;
    for(i=0;i<10;i++){ set[meetSpeech(n.id,"oppose",0,31337+i*101,[],null)]=1; }
    return {same:a===b,distinct:Object.keys(set).length,vsaid:n.vsaid===undefined};
  })()`);
  chk("DET 同人同立场同种子逐字相同、换种子出不同句、发言纯现算不进人物账",
    det.same && det.distinct >= 2 && det.vsaid, det);

  /* 7) 真开一场会：预算题真表决后，逐人表态卡上的发言都成句、无叠标点、无空句 */
  const live = await page.eval(`(function(){
    try{
      for(var i=0;i<6;i++){
        G.screen=null;G.queue=[];G.energy=100;G.rank=4;
        G.month=(G.month%12)+1;G.lastMeetMo=-1;
        try{openMeeting("exec");}catch(e){}
        if(G.meetState&&G.meetState.phase==="agenda")break;
      }
      var ms=G.meetState; if(!ms)return {err:"no meeting"};
      var src=null;AGENDAS.forEach(function(a){if(a.id==="bud_budget")src=a;});
      if(!src)return {err:"no agenda"};
      var ag=deep(src);ms.agendas[0]=ag;ms.idx=0;
      ms.attendees.forEach(function(id){var n=findNpc(id);if(n)n.follow=true;});
      meetingVote(0);
      var rows=[].slice.call(document.querySelectorAll(".att-said")).map(function(h){return h.textContent.trim();});
      var doubled=rows.filter(function(s){return /，，|，。|。，|！，|？，/.test(s);}).length;
      return {rows:rows.length,empty:rows.filter(function(s){return !s;}).length,
        doubled:doubled,sample:rows.slice(0,3)};
    }catch(e){return {err:e.message};}
  })()`);
  await sleep(250);
  chk("LIVE 真开一场会真表决：逐人表态卡发言条条成句、无空句、无叠标点",
    !!live && !live.err && live.rows >= 3 && live.empty === 0 && live.doubled === 0,
    live && { rows: live.rows, empty: live.empty, doubled: live.doubled, sample: live.sample, err: live.err });

  chk("ERRORS 全程无控制台/运行异常", page.errors.length === 0, page.errors.slice(0, 3));

  console.log("SUMMARY " + (bad === 0 ? "ALL OK" : (bad + " MISMATCH")));
  if (bad) process.exitCode = 1;
}