// P2d 家族数据层验收：子女字段/出生年派生年龄/老档 v1 惰性升级/死亡落账
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('prov',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  const a = await page.eval(`(function(){
    var D=HX.dossier; if(!D)return {err:"no dossier"};
    var list=G.world.npcs.filter(function(p){return p&&p.alive&&fin(p.level,0)>=2&&p.age>=35;});
    var n=list[0]; if(!n)return {err:"no senior npc"};
    var k=D.kinOf(n,G);
    var c=(k.children||[])[0];
    return {lv:fin(n.level,0),name:n.name,v:k.v,res:k.res,hasChild:!!c,
      c:c?{nid:c.nid,bornY:c.bornY,fam:c.fam,pot:c.pot,age:c.age}:null,
      now:absYear(), pure:JSON.stringify(k).indexOf("function")<0};
  })()`);
  ok("high-level kinOf children carry nid/bornY/fam/pot",
    !a.err && a.v === 2 && a.hasChild && !!a.c.nid && typeof a.c.bornY === "number" && !!a.c.fam && typeof a.c.pot === "number", a);
  ok("age derived from bornY matches absYear", !a.err && !!a.c && (a.now - a.c.bornY === a.c.age), a.c ? { now: a.now, bornY: a.c.bornY, age: a.c.age } : a);
  ok("family store stays plain JSON", !a.err && a.pure === true);

  const b = await page.eval(`(function(){
    var D=HX.dossier, n=G.world.npcs.filter(function(p){return p&&p.alive&&!G.story.kin[p.id];})[0];
    if(!n)return {err:"no free npc"};
    G.story.kin[n.id]={v:1,spouse:{name:"旧配",age:44,status:"在职",health:"身体尚可"},
      children:[{name:"旧子",gender:"男",age:12,life:"读小学"}],parents:{alive:true,note:"父母尚在老家"}};
    var got=D.kinOf(n,G), c=got.children[0];
    var again=D.kinOf(n,G);
    return {v:got.v,res:got.res,name:c.name,age:c.age,nid:c.nid,bornY:c.bornY,fam:c.fam,pot:c.pot,
      intact:c.name==="旧子"&&c.age===12, stable:JSON.stringify(got)===JSON.stringify(again)};
  })()`);
  ok("v1 store lazily upgrades to v2 keeping name/age",
    !b.err && b.v === 2 && b.intact === true && !!b.nid && typeof b.bornY === "number" && !!b.fam && typeof b.pot === "number", b);
  ok("lazy upgrade is deterministic across calls", !b.err && b.stable === true);

  const m = await page.eval(`(function(){
    var D=HX.dossier, ids=Object.keys(G.story.kin);
    G.story.kin["legacy|mig"]={v:1,children:[{name:"迁移子",age:9},{name:"迁移女",age:4}]};
    var n1=D.migrate(G), k=G.story.kin["legacy|mig"], left=Object.keys(G.story.kin).filter(function(id){return G.story.kin[id].v!==2;}).length;
    return {upgraded:n1>=1,v:k.v,left:left,children:k.children.map(function(c){return {nid:c.nid,bornY:c.bornY,fam:c.fam,pot:c.pot};})};
  })()`);
  ok("migrate upgrades legacy kin entries to v2", m.upgraded === true && m.v === 2 && m.left === 0 && m.children.length === 2, m);

  const d = await page.eval(`(function(){
    var D=HX.dossier, n=G.world.npcs.filter(function(p){return p&&p.alive&&p.age>=45;})[0];
    var before=HX.story.ensure(G).obits.length;
    var k=D.kinDeath(n,G), ob=HX.story.ensure(G).obits;
    var c=(k&&k.children||[])[0];
    return {has:!!k,hist:c?(c.hist||[]).map(function(h){return h.t;}):[],obits:ob.length-before,
      last:ob[ob.length-1]&&ob[ob.length-1].id===n.id};
  })()`);
  ok("kinDeath marks children and files obituary once", !d.has ? false : d.obits === 1 && d.last === true, d);

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}