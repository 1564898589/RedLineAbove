// 出行（HX.travel）：所在地、里程、方式口径、扣费与时段推进、存档往返、导航口径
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

  /* A. 立账：位置来自任职地，label 是「省 · 市」 */
  const a = await page.eval(`(function(){
    var T=HX.travel.ensure(G);
    return {loc:T.loc,label:HX.travel.label(T.loc),home:HX.travel.homeLoc(G),regions:(window.MAP_REGIONS||[]).length};
  })()`);
  ok("出行账本当场立起：住地有省有市、口径为「省 · 市」、全国省级区域可列",
    a.loc && a.loc.k && a.loc.city && /·/.test(a.label) && a.regions >= 28, a);

  /* B. 里程：两个不同省会算得出且不相等；排序后近的在前 */
  const b = await page.eval(`(function(){
    var T=HX.travel.ensure(G),h=HX.travel.homeLoc(G);
    var a=HX.travel.km(T.loc,{k:'P01',city:(regionByKey('P01')||{}).cap});
    var c=HX.travel.km(T.loc,{k:'P16',city:(regionByKey('P16')||{}).cap});
    return {a:a,c:c};
  })()`);
  ok("两省里程各自算得出，且一近一远不相等",
    b.a > 0 && b.c > 0 && b.a !== b.c, b);

  /* C. 方式口径：普速最便宜；民航只在 450km 以上出现且当程最快 */
  const c = await page.eval(`(function(){
    var T=HX.travel.ensure(G);
    var far=null,best=0;
    (window.MAP_REGIONS||[]).forEach(function(r){
      var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
      if(d&&d>best){best=d;far={k:r.k,city:r.cap,km:d};}
    });
    var ms=HX.travel.modes(G,far.km);
    var rail=ms.filter(function(m){return m.k==='rail';})[0];
    var air=ms.filter(function(m){return m.k==='air';})[0];
    var hsr=ms.filter(function(m){return m.k==='hsr';})[0];
    var cheap=ms.slice().sort(function(x,y){return x.cost-y.cost;})[0];
    var shortModes=HX.travel.modes(G,120).filter(function(m){return m.k==='air';})[0];
    return {far:far,rail:rail,air:air,hsr:hsr,cheap:cheap.k,airOk:!air.why,airFast:air.hours<hsr.hours,shortAirWhy:shortModes.why};
  })()`);
  ok("最远省会：民航开通且比高铁快；普速是全部方式里最便宜的",
    c.far && c.far.km >= 450 && c.airOk && c.airFast && c.cheap === "rail", c);
  ok("短途（120km）民航不开，给的是「太短」的理由", /短/.test(c.shortAirWhy || ""), c.shortAirWhy);

  /* D. 自驾：名下无车不可选；买车后可选，耗时按 km×1.25/95 */
  const d = await page.eval(`(function(){
    var before=HX.travel.modes(G,600).filter(function(m){return m.k==='car';})[0];
    HX.wealth.post(G,{t:'txn',from:'ext',to:'demand',amt:300000,note:'测试注资'});
    var r=HX.estate.buyCar(G,HX.estate.CAR_MODELS[0].id);
    var after=HX.travel.modes(G,600).filter(function(m){return m.k==='car';})[0];
    return {bWhy:before.why,aWhy:after.why,hours:after.hours,want:600*1.25/95,bought:r.ok};
  })()`);
  ok("无车时自驾不可选、买车后可选且耗时口径正确",
    /车/.test(d.bWhy || "") && !d.aWhy && d.bought && Math.abs(d.hours - d.want) < 0.01, d);

  /* E. 出发：扣钱等于路费、位置改为目的地、时间走一格、行程与流水各记一条 */
  const e = await page.eval(`(function(){
    var T=HX.travel.ensure(G),h=HX.travel.homeLoc(G);
    var dest=null,best=1e9;
    (window.MAP_REGIONS||[]).forEach(function(r){
      if(r.k===T.loc.k&&r.cap===T.loc.city)return;
      var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
      if(d&&d<best&&d>150){best=d;dest={k:r.k,city:r.cap,km:d};}
    });
    var W=HX.wealth.ensure(G);
    var d0=W.demand,c0=W.cash,cur0=G.sched.cur,mo0=G.month;
    var cost=HX.travel.modes(G,dest.km).filter(function(m){return m.k==='rail';})[0].cost;
    var n0=T.trips.length;
    var res=HX.travel.depart(G,dest.k,dest.city,'rail');
    var led=G.wealth.ledger.filter(function(x){return x.t==='travel'||x.ty==='travel';});
    var paid=(d0-W.demand)+(c0-W.cash);
    return {ok:res.ok,err:res.err||'',km:dest.km,cost:cost,paid:Math.round(paid*100)/100,
      loc:T.loc,dest:dest,cur0:cur0,cur:G.sched.cur,mo0:mo0,mo:G.month,
      n0:n0,n:T.trips.length,led:led.length,last:led.slice(-1)[0]||null};
  })()`);
  ok("出发成功：钱只走一笔且等于路费，人到了目的地",
    e.ok && Math.abs(e.paid - e.cost) < 0.02 && e.loc.k === e.dest.k && e.loc.city === e.dest.city, e);
  ok("时间按主循环走：当前时段前进一格（或入新月），行程与流水各记一条",
    (e.cur > e.cur0 || e.mo > e.mo0) && e.n === e.n0 + 1 && e.led === 1, e);

  /* F. 原地再出发：报「已经在这里」 */
  const f = await page.eval(`(function(){
    var T=HX.travel.ensure(G);
    return HX.travel.depart(G,T.loc.k,T.loc.city,'rail');
  })()`);
  ok("人已在目的地时再出发被挡下", f.ok === false && /这里/.test(f.err || ""), f);

  /* G. 钱不够：活期与现金清空后，路费付不出 */
  const g = await page.eval(`(function(){
    var W=HX.wealth.ensure(G);W.demand=0;W.cash=0;
    var T=HX.travel.ensure(G),dest=null;
    (window.MAP_REGIONS||[]).forEach(function(r){
      if(!dest&&r.k!==T.loc.k)dest={k:r.k,city:r.cap};
    });
    return HX.travel.depart(G,dest.k,dest.city,'hsr');
  })()`);
  ok("路费不够时出发被挡下并报数目", g.ok === false && /不够/.test(g.err || ""), g);

  /* H. 存档往返：序列化再读回，位置与行程不丢 */
  const h = await page.eval(`(function(){
    HX.wealth.post(G,{t:'txn',from:'ext',to:'demand',amt:50000,note:'测试注资'});
    var T=HX.travel.ensure(G);
    var saved=JSON.parse(JSON.stringify(G.travel));
    var home=HX.travel.homeLoc(G);
    G.travel=null;
    var T2=HX.travel.ensure(G);
    var fresh={v:T2.v,loc:T2.loc,trips:T2.trips.length};
    var back=JSON.parse(JSON.stringify(saved));
    G.travel=back;
    var T3=HX.travel.ensure(G);
    return {saved:{v:saved.v,loc:saved.loc,n:saved.trips.length},home:home,fresh:fresh,back:{loc:T3.loc,n:T3.trips.length,id:(T3.trips[0]||{}).id}};
  })()`);
  ok("旧档没有 G.travel 时按任职地当场立账；有账时位置与行程原样读回",
    h.fresh.loc.k === h.home.k && h.fresh.loc.city === h.home.city && h.fresh.trips === 0
    && h.back.loc.k === h.saved.loc.k && h.back.loc.city === h.saved.loc.city
    && h.back.n === h.saved.n && !!h.back.id, h);

  /* I. 导航口径：一句说清身在何处 */
  const i = await page.eval(`HX.travel.navHint(G)`);
  ok("导航一句话：身在何地、多少省会可达", /身在/.test(i) && /省会/.test(i), i);

  /* J. 界面渲染：出行屏能出、带方式行与出发按钮 */
  const j = await page.eval(`(function(){
    G.screen='travel';HX.travel.setDest((function(){
      var T=HX.travel.ensure(G),best=null,bd=1e9;
      (window.MAP_REGIONS||[]).forEach(function(r){
        if(r.k===T.loc.k&&r.cap===T.loc.city)return;
        var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});
        if(d&&d<bd){bd=d;best=r.k;}
      });
      return best;
    })());
    var h=HX.travel.screenHtml();
    G.screen=null;
    var map=h.indexOf('lm-card')>=0&&h.indexOf('lm-me')>=0&&h.indexOf('lm-him')>=0&&h.indexOf('位置示意图')>=0&&h.indexOf('去 <b>')>=0;
    return {len:h.length,hasNow:h.indexOf('你人现在在')>=0,hasAct:h.indexOf('出发')>=0,hasHist:h.indexOf('行程记录')>=0,hasMap:map,rel:(h.match(/(同城|同省 · 两城|跨省)/)||[])[1]||'',
      route:h.indexOf('lm-route')>=0,km:h.indexOf('约 ')>=0&&h.indexOf(' 公里')>=0};
  })()`);
  ok("出行屏出得来：当前所在地、出发按钮、行程记录都在；顶部位置小图标出你与目的地",
    j.len > 1500 && j.hasNow && j.hasAct && j.hasHist && j.hasMap && !!j.rel, j);
  ok("位置小图在你与目的地之间画一条虚线路线，并标出大约里程", j.route && j.km, { route: j.route, km: j.km });

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}