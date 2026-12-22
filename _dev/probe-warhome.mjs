// 战火家户（HX.warHome）：年结按户落地、同年不重算、风闻/编年/年报/家书/屏与导航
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

  /* 布景：一个对我国开战的国家、一个适龄的自家孩子 */
  const a = await page.eval(`(function(){
    var I=HX.intl.ensure(G);
    var co=HX.intl.COUNTRIES.filter(function(x){return x.id!==HX.intl.COUNTRIES[0].id;})[0];
    I.c[co.id].war={status:"ongoing",battles:3,score:-4,startYear:absYear()-3};
    G.fam=G.fam||{}; G.fam.kids=G.fam.kids||[];
    G.fam.kids.push({name:"束小军",gender:"男",birth:absYear()-20,nodes:[],nodeY:0});
    var W=HX.warHome.ensure(G);
    return {v:W.v,log:W.log.length,lastY:W.lastY,co:co.name,mod:!!(window.HX&&HX.warHome&&HX.warHome.screenHtml)};
  })()`);
  ok("模块注册、账本当场立起", a.v === 1 && a.log === 0 && a.mod === true, a);

  /* B. 第一个年结：征调至少一条，风闻带 warHome 来源，编年与年报各留一句 */
  const b = await page.eval(`(function(){
    var W=G.warHome, r0=G.world.rumors.length, an0=(G.annals||[]).length;
    var rep=[];
    HX.warHome.yearTick(G,rep);
    window.__WH_REP=rep.slice();
    var kinds={}; W.log.forEach(function(x){kinds[x.kind]=(kinds[x.kind]||0)+1;});
    var whRum=G.world.rumors.filter(function(x){return x.from==="warHome";}).length;
    var an=(G.annals||[]).slice(an0).map(function(x){return x.t;});
    return {n:W.log.length,kinds:kinds,lastY:W.lastY,y:G.year,whRum:whRum,an:an,rep:rep.slice()};
  })()`);
  ok("年结落征调，风闻进世界，编年写「战时」，年报留一行",
    (b.kinds.levy || 0) >= 1 && b.whRum >= 1 && b.an.some((t) => /战时/.test(t)) && b.rep.some((t) => /^战时：/.test(t)) && b.lastY === b.y, b);

  /* C. 同一年再算一次，不动账 */
  const c = await page.eval(`(function(){
    var n0=G.warHome.log.length, r0=G.world.rumors.length;
    HX.warHome.yearTick(G,[]);
    return {n0:n0,n1:G.warHome.log.length,r0:r0,r1:G.world.rumors.length};
  })()`);
  ok("同年重算不落第二遍", c.n0 === c.n1 && c.r0 === c.r1, c);

  /* D. 往后推三十年：伤亡与玩家家书都要出现；伤亡进孩子履历与「丧子」人生事件 */
  const d = await page.eval(`(function(){
    var rep=[];
    for(var k=0;k<30;k++){ G.year+=1; HX.warHome.yearTick(G,rep); }
    var kinds={}; G.warHome.log.forEach(function(x){kinds[x.kind]=(kinds[x.kind]||0)+1;});
    var loss=G.warHome.log.filter(function(x){return x.kind==="loss";});
    var kin=G.warHome.log.filter(function(x){return x.kind==="kin";});
    var hit=0, life=0;
    G.world.npcs.forEach(function(n){
      try{
        var kk=HX.dossier&&HX.dossier.kinOf?HX.dossier.kinOf(n,G):null;
        if(kk&&kk.children)kk.children.forEach(function(ch){
          if((ch.hist||[]).some(function(h){return /牺牲/.test(h.t||"");}))hit++;
        });
      }catch(e){}
      if((n.lifeEv||[]).some(function(e){return e.k==="war_child";}))life++;
    });
    var kid=G.fam.kids[0];
    var mail=(window.__WH_REP||[]).concat(rep).filter(function(t){return /^战时家书/.test(t);}).length;
    return {kinds:kinds,lossWho:loss.map(function(x){return x.who;}),kinN:kin.length,
      kidWar:kid.war||null,hit:hit,life:life,reps:mail};
  })()`);
  ok("三十年内出伤亡记录，且写进孩子履历与人生事件",
    d.kinds.loss >= 1 && d.lossWho.every(Boolean) && d.hit >= 1 && d.life >= 1, d);
  ok("自家孩子应征有家书：账一条、年报一行", d.kinN >= 1 && !!d.kidWar && d.reps >= 1, d);

  /* E. 屏与导航 */
  const e = await page.eval(`(function(){
    var h=HX.warHome.screenHtml();
    var hint=HX.warHome.navHint(G);
    return {rows:(h.match(/wh-row/g)||[]).length,yrs:(h.match(/wh-yr/g)||[]).length,
      title:/战火下的家户/.test(h),hint:hint,n:G.warHome.log.length};
  })()`);
  ok("屏按年列出这些人家，导航提示带条数", e.rows >= e.n && e.yrs >= 1 && e.title && new RegExp(String(e.n)).test(e.hint), e);

  /* F. 渲染与存档：无异常、纯 JSON */
  await page.eval(`(function(){var bs=document.querySelectorAll('button');for(var i=0;i<bs.length;i++){if(/知道了|开始|继续/.test(bs[i].textContent||''))bs[i].click();}return true;})()`);
  await page.eval(`(function(){for(var t=0;t<4;t++){var b=document.querySelector('.rg-ev-opts button');if(b)b.click();}return true;})()`);
  await page.eval(`(function(){openScreen('warhome');return true;})()`);
  const rendered = await page.waitFor("document.querySelector('.wh-wrap .wh-row')");
  await page.eval(`(function(){document.querySelectorAll('div').forEach(function(d){try{if(getComputedStyle(d).position==='fixed'&&(d.innerText||'').indexOf('开年第一天')>=0)d.style.display='none';}catch(e){}});return true;})()`);
  await page.eval("new Promise(r=>setTimeout(r,700))");
  await page.shot("_dev/shots/warhome.png").catch(() => {});
  const f = await page.eval(`(function(){
    var s=JSON.stringify(G.warHome);
    return {json:s.indexOf("function")<0,rows:document.querySelectorAll('.wh-row').length,head:(document.querySelector('.screen-top')||{}).textContent||''};
  })()`);
  ok("屏真实渲染出行，存档是纯 JSON", rendered && f.json && f.rows >= 1, f);
  ok("无页面异常", page.errors.length === 0, page.errors.slice(0, 4));

  console.log(out.join("\n"));
  console.log("SUMMARY " + out.filter((x) => x.startsWith("OK")).length + "/" + out.length);
  if (out.some((x) => x.startsWith("FAIL"))) process.exitCode = 1;
}