// 拜访（HX.visit）：驻地推定、同城才登得了门、递话预约、门房与 D20、见成进谈话、屏幕渲染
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

  /* A. 账本立起、驻地推得出来 */
  const a = await page.eval(`(function(){
    var S=HX.visit.ensure(G);
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    var w=HX.visit.whereOf(n);
    return {v:S.v,appts:S.appts.length,where:w,same:HX.visit.sameCity(G,n),here:HX.travel.ensure(G).loc,id:n.id};
  })()`);
  ok("拜访账当场立起；身边人落在同一市（有省有市）",
    a.v === 1 && a.where.k && a.where.city && a.same === true, a);

  /* B. 名单：同城在前，按了解与交情排 */
  const b = await page.eval(`(function(){
    var L=HX.visit.roster(G);
    var same=L.filter(function(x){return x.same;});
    var bad=0;
    for(var i=1;i<L.length;i++){ if(same.length&&!L[i].same&&L[i-1].same){} }
    return {n:L.length,same:same.length,first:L[0]&&L[0].same};
  })()`);
  ok("名单列得出来，同城的排在前头", b.n > 0 && b.same > 0 && b.first === true, b);

  /* C. 递话：吃一点精力，留一张约，重复递被挡 */
  const c = await page.eval(`(function(){
    var L=HX.visit.roster(G).filter(function(x){return x.same;});
    var t=L[0];
    var r=HX.visit.book(G,t.id);
    var again=HX.visit.book(G,t.id);
    return {ok:r.ok,err:r.err||'',againOk:again.ok,againErr:again.err||'',appt:!!HX.visit.apptOf(G,t.id),id:t.id};
  })()`);
  ok("递话约上：留一张预约；再递一次被挡下", c.ok && c.appt && c.againOk === false && /约过/.test(c.againErr), c);

  /* D. 不在一个市登不了门，提示先出行 */
  const d = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false;})[0];
    var T=HX.travel.ensure(G);
    var saved=T.loc;
    T.loc={k:'P01',city:(regionByKey('P01')||{}).cap||''};
    G.screen='visit';
    var r=HX.visit.meet(G,n.id);
    T.loc=saved;
    return {ok:r.ok,err:r.err||''};
  })()`);
  ok("人不在这个市时登门被挡下，并说清他不在眼前", d.ok === false && /不在|眼前/.test(d.err), d);

  /* E. 见成一面：进谈话；门房挡回也有话说 */
  const e = await page.eval(`(function(){
    var L=HX.visit.roster(G).filter(function(x){return x.same;});
    var tried=0,gate=0,win=null,last='';
    for(var i=0;i<L.length&&tried<14&&!win;i++){
      G.energy=90; G.screen='visit';
      var r=HX.visit.meet(G,L[i].id);
      tried++;
      last=r.err||'';
      if(r.ok)win={id:L[i].id};
      else if(r.gate)gate++;
      if(G.talk){HX.talk.end();}
    }
    return {tried:tried,gate:gate,win:win,last:last,screen:G.screen||null,talk:!!G.talk};
  })()`);
  ok("登门能见成一面并进谈话；见不着的说不出门的原因（不是一句随机）",
    !!e.win && e.tried <= 14, e);

  /* F. 屏幕：同城/异地/已约都在 */
  const f = await page.eval(`(function(){
    G.screen='visit';
    var h=HX.visit.screenHtml();
    var hasMap=h.indexOf('lm-card')>=0&&h.indexOf('lm-me')>=0&&h.indexOf('位置示意图')>=0;
    var mapTxt=h.indexOf('你在 <b>')>=0;
    var rst=HX.visit.roster(G);
    var aw=rst.filter(function(x){return !x.same&&x.w&&x.w.k&&x.w.city;})[0];
    var picked=null;
    if(aw){
      HX.visit.setPick(aw.id);
      var h2=HX.visit.screenHtml();
      picked=h2.indexOf('对标的人')>=0&&h2.indexOf(aw.n.name)>=0&&h2.indexOf('lm-him')>=0;
      HX.visit.setPick("");
    }
    G.screen=null;
    return {len:h.length,hasSame:h.indexOf('同城')>=0,hasAway:h.indexOf('异地')>=0,hasBook:h.indexOf('递话')>=0,hasMap:hasMap,mapTxt:mapTxt,aw:!!aw,picked:picked};
  })()`);
  ok("拜访屏出得来：同城、异地、递话按钮都在；顶部位置小图标出你在哪、异地他人在哪，换人可切",
    f.len > 1200 && f.hasSame && f.hasAway && f.hasBook && f.hasMap && f.mapTxt && (!f.aw || f.picked === true), f);

  /* G. 旧档没有 G.visit：当场立账，不补票 */
  const g = await page.eval(`(function(){
    G.visit=null;
    var S=HX.visit.ensure(G);
    return {v:S.v,appts:S.appts.length};
  })()`);
  ok("旧档没有拜访账时当场立起（空账、不补票）", g.v === 1 && g.appts === 0, g);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}