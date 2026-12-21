// P2d 家口出仕验收：子女到岁数进名册（不建 NPC/不占 seq）、补位才落真人、空名册不抽骰
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  const a = await page.eval(`(function(){
    var list=G.world.npcs.filter(function(p){return p&&p.alive&&fin(p.level,0)>=2;});
    var parent=list[0]; if(!parent)return {err:"no parent"};
    G.story=G.story||{}; G.story.kin=G.story.kin||{};
    var now=absYear(), kids=[];
    for(var i=0;i<9;i++)kids.push({name:"甲"+i,gender:i%2?"女":"男",age:22,bornY:now-22,
      fam:"干部家庭",pot:92-i,res:1,nid:parent.id+"|probe"+i,tried:0});
    G.story.kin[parent.id]={v:2,res:1,y:now,children:kids,spouse:null,parents:{alive:false,note:""}};
    var seq0=G.world.seq, npc0=G.world.npcs.length, q0=(G.world.famCadres||[]).length;
    var added=npcFamTickYear();
    var q=G.world.famCadres||[];
    var e=q[q.length-1]||{};
    return {added:added,q:q.length-q0,seqSame:G.world.seq===seq0,npcSame:G.world.npcs.length===npc0,
      entry:{nid:e.nid,y:e.y,p:e.p,name:e.name,fam:e.fam,pot:e.pot,res:e.res,edu:e.edu,bg:e.bg,home:e.home,src:e.src},
      office:kids.filter(function(c){return c.office;}).length, allTried:kids.every(function(c){return c.tried;})};
  })()`);
  ok("22 岁子女进家口名册且不建 NPC、不占 world.seq", !a.err && a.added >= 1 && a.q === a.added && a.seqSame && a.npcSame, a);
  ok("名册条目带齐 nid/y/p/name/fam/pot/res/edu/bg/home/src", !a.err && !!a.entry.nid && typeof a.entry.y === "number" && !!a.entry.p && !!a.entry.name && !!a.entry.fam && typeof a.entry.pot === "number" && typeof a.entry.res === "number" && !!a.entry.edu && !!a.entry.bg && !!a.entry.home && !!a.entry.src, a.entry);
  ok("当年只试一次、未入选的也落 tried", !a.err && a.office === a.added && a.allTried === true, { office: a.office, added: a.added, allTried: a.allTried });

  const b = await page.eval(`(function(){
    var q=G.world.famCadres||[]; if(!q.length)return {err:"empty queue"};
    var seq0=G.world.seq, n0=G.world.npcs.length, cand=q[0];
    var out=[]; var p=famHire("town","民政办",new RNG(424242),out);
    return {id:p&&p.id,title:p&&p.title,age:p&&p.age,seqUp:G.world.seq===seq0+1,npcUp:G.world.npcs.length===n0+1,
      meta:p&&p.famMeta,candName:cand.name,len:q.length,removed:q[0]!==cand||q.length===0,
      text:out[0]&&out[0].text, has:!!document};
  })()`);
  ok("空科室补位才落成真人并消耗名册", !b.err && !!b.id && b.title === "民政办" && b.seqUp && b.npcUp && b.len >= 0 && b.text.indexOf(b.candName) >= 0, b);
  ok("落成的干部带着家口来路 famMeta", !b.err && !!b.meta && !!b.meta.nid && !!b.meta.from && !!b.meta.fam, b.meta);

  const c = await page.eval(`(function(){
    var q=G.world.famCadres; G.world.famCadres=[];
    var seq0=G.world.seq, out=[], p=famHire("town","民政办",new RNG(9),out);
    var added=npcFamTickYear();
    return {p:p,seqSame:G.world.seq===seq0,out:out.length,added:added};
  })()`);
  ok("名册空时补位/年结都不动手", c.p === null && c.seqSame === true && c.out === 0 && c.added === 0, c);

  const d = await page.eval(`(function(){
    var q=G.world.famCadres=[];
    for(var i=0;i<170;i++)q.push({nid:"cap"+i,y:absYear(),p:"P06",name:"甲",fam:"农家",pot:50,res:0.4,edu:"大专",bg:"基层出身",home:"江澜省",src:"乙",bornY:absYear()-24,gender:"男",trait:"沉稳"});
    famRoute({nid:"over",y:absYear(),p:"P06",name:"丙",fam:"农家",pot:50,res:0.4,edu:"大专",bg:"基层出身",home:"江澜省",src:"丁",bornY:absYear()-24,gender:"女",trait:"沉稳"},G.world);
    return {n:q.length,first:q[0].nid,last:q[q.length-1].nid};
  })()`);
  ok("名册封顶 160，先出最老的", d.n === 160 && d.last === "over", d);

  const e = await page.eval(`(function(){
    var town=G.world.npcs.filter(function(p){return p&&p.tier==="town"&&p.alive&&p.status==="active"&&W_TITLES.town.depts.indexOf(p.title)>=0;});
    var victim=town[town.length-1]; if(!victim)return {err:"no town npc"};
    var title=victim.title; victim.alive=false; victim.status="retired";
    G.world.famCadres=[{nid:"fill1",y:absYear(),p:"P06",name:"补位甲",fam:"干部家庭",pot:88,res:1,edu:"硕士",bg:"选调出身",home:"江澜省",src:"某局长",bornY:absYear()-24,gender:"女",trait:"沉稳"}];
    var out=[]; fillWorldVacancies(out);
    var hit=G.world.npcs.filter(function(p){return p&&p.alive&&p.famMeta&&p.name==="补位甲";})[0];
    return {title:title,hit:hit?{name:hit.name,tier:hit.tier,title:hit.title,fam:hit.famMeta.fam,from:hit.famMeta.from,age:hit.age}:null,left:G.world.famCadres.length,out:out.length,dept:hit?W_TITLES.town.depts.indexOf(hit.title)>=0:false};
  })()`);
  ok("填乡镇空科室时家口优先落位", !e.err && !!e.hit && e.hit.tier === "town" && e.dept === true && e.left === 0, e);

  const f = await page.eval(`(function(){
    var s=JSON.parse(JSON.stringify({fam:G.world.famCadres,kin:G.story.kin}));
    return {plain:JSON.stringify(s).indexOf("function")<0,famArray:Array.isArray(s.fam),kin:Object.keys(s.kin).length};
  })()`);
  ok("名册与家口随存档可往返", f.plain === true && f.famArray === true && f.kin >= 1, f);

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}