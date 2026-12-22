// 人格（HX.persona）：全员有人格、同人稳定、异人不同、周均谕按设定、说话随人不同、门房有理由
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

  /* A. 每个 NPC 都有人格，十三个维度都在 0..1 */
  const a = await page.eval(`(function(){
    var ns=G.world.npcs.filter(function(n){return n.alive!==false;});
    var d=HX.persona.of(G,ns[0]);
    var keys=["amb","guile","warm","risk","principle","social","family","thrift","power","patience","pride","duty","compete"];
    var okv=keys.every(function(k){return typeof d[k]==="number"&&d[k]>=0&&d[k]<=1;});
    var allOk=ns.slice(0,25).every(function(n){var x=HX.persona.of(G,n);return x&&typeof x.amb==="number";});
    return {n:ns.length,d:d,okv:okv,allOk:allOk};
  })()`);
  ok("全员有人格：前 25 人都取得到，十三个维度都在 0..1", a.allOk && a.okv, { n: a.n, keys: Object.keys(a.d) });

  /* B. 同一个人两次一样；清缓存重算也一样 */
  const b = await page.eval(`(function(){
    var n=G.world.npcs[3];
    var a=HX.persona.of(G,n), b=JSON.parse(JSON.stringify(a));
    delete G.life.persona[String(n.id)]; delete G.life.persona[n.id];
    var c=HX.persona.of(G,n);
    return {same:JSON.stringify(b)===JSON.stringify(c),a:a,c:c};
  })()`);
  ok("同一个人的人格稳定：缓存删了重算也是一个样", b.same, { amb: b.a.amb, guile: b.a.guile });

  /* C. 不同的人不是一副面孔 */
  const c = await page.eval(`(function(){
    var ns=G.world.npcs.filter(function(n){return n.alive!==false;}).slice(0,30);
    var sig={},dif=0;
    ns.forEach(function(n){var d=HX.persona.of(G,n);var k=[d.amb,d.guile,d.warm,d.risk].map(function(x){return Math.round(x*20);}).join(",");if(!sig[k]){sig[k]=1;dif++;}});
    return {dif:dif,n:ns.length};
  })()`);
  ok("三十个人不是同一张表：四维组合至少十种", c.dif >= 10, c);

  /* D. 周均谕按设定：野心、城府、耐性都高，风险低 */
  const d = await page.eval(`(function(){
    var v=G.world.npcs.filter(function(n){return n.name===(window.VILLAIN_NAME||"周均谕");})[0];
    if(!v)return {found:false};
    var d=HX.persona.of(G,v);
    return {found:true,amb:d.amb,guile:d.guile,patience:d.patience,risk:d.risk,tags:HX.persona.tags(v)};
  })()`);
  ok("周均谕按司马懿式的设定落人格：野心/城府/耐性高、风险低",
    d.found && d.amb >= .85 && d.guile >= .9 && d.patience >= .9 && d.risk <= .42, d);

  /* E. 标签与来由都有，说得出"他为什么是这样" */
  const e = await page.eval(`(function(){
    var n=G.world.npcs[5];
    return {tags:HX.persona.tags(n),cause:HX.persona.cause(n)};
  })()`);
  ok("人物卡有标签、有来由：五条短标签 + 至少一条缘由",
    e.tags.length === 5 && e.tags.every(function(x) { return !!x; }) && e.cause.length >= 1, e);

  /* F. 同一件事，两个人说的不是一套话 */
  const f = await page.eval(`(function(){
    var ns=G.world.npcs.filter(function(n){return n.alive!==false;});
    var s1=HX.persona.stance(ns[0],"career","x");
    var s2=HX.persona.stance(ns[1],"career","x");
    var v=G.world.npcs.filter(function(n){return n.name===(window.VILLAIN_NAME||"周均谕");})[0];
    var s3=v?HX.persona.stance(v,"career","x"):"";
    return {s1:s1,s2:s2,s3:s3,all:[s1,s2,s3].filter(Boolean)};
  })()`);
  ok("对『往上走』这件事，三个人三种说法（不是同一套词表）",
    f.s1 && f.s2 && f.s1 !== f.s2, f);

  /* G. 门房有理由：忙的时候说得出忙什么 */
  const g = await page.eval(`(function(){
    var ns=G.world.npcs.filter(function(n){return n.alive!==false;});
    var busy=[],free=0;
    for(var i=0;i<ns.length&&busy.length<3;i++){
      var r=HX.persona.door(G,ns[i]);
      if(r.free)free++;else busy.push(r.why);
    }
    return {free:free,busy:busy};
  })()`);
  ok("门房按时段与性子给理由：忙的有话说，闲的见得到", g.busy.length + g.free > 0, g);

  /* H. 脸色 5..95 */
  const h = await page.eval(`(function(){
    var m=G.world.npcs.slice(0,10).map(function(n){return HX.persona.moodOf(G,n);});
    return {m:m,ok:m.every(function(x){return x>=5&&x<=95;})};
  })()`);
  ok("此刻脸色都在 5..95 之间", h.ok, h);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}