// 捎句话（HX.visit errands ↔ HX.travel）：见成有人托一句、走到那座城自动带到、两边记情、一年作废、最多压四句、页面写得出
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  let bad = 0;
  const ok = (n, c, x) => { if (!c) bad++; const line = (c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""); out.push(line); console.log(line); };
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");

  /* A. 见成有人托一句：见成次数够了必出现；托付有来有回、写进人物记忆 */
  const a = await page.eval(`(function(){
    try{
      (G.world.npcs||[]).forEach(function(x){if(x.alive!==false){var r=getRel(x.id);r.known=90;r.like=50;}});
      var W=HX.wealth._state();W.cash=200000;W.demand=0;
      var got=null, tried=0;
      for(var k=0;k<60&&!got;k++){
        var L=HX.visit.roster(G).filter(function(x){return x.same;});
        if(!L.length)return {err:'没有同城的人'};
        G.energy=95;G.screen='visit';G.queue=[];
        var t=L[k%L.length];
        var r=HX.visit.meet(G,t.id);tried++;
        if(G.talk)HX.talk.end();
        var ers=HX.visit.errands(G);
        if(ers.length){var e=ers[ers.length-1];var a1=findNpc(e.from),b1=findNpc(e.to);
          got={id:e.id,from:!!a1,to:!!b1,city:e.city,k:e.k,text:e.text,
            memFrom:!!a1&&/托你/.test((a1.mem||[]).map(function(m){return m.text;}).join('|'))};}
      }
      return {got:got,tried:tried};
    }catch(e){return {err:e.message};}
  })()`);
  ok("见成有人托一句：来回都有此人、指向另一座城、原话在、托付人记忆里留了一笔",
    !!a && !a.err && !!a.got && a.got.from && a.got.to && !!a.got.text && !!a.got.city && !!a.got.k && a.got.memFrom, a);

  /* B. 不路过就压着：去别的城不丢；到了那座城自动带到，两边关系记账、记忆留痕 */
  const b = await page.eval(`(function(){
    try{
      var ers=HX.visit.errands(G);
      if(!ers.length)return {err:'手上没有话'};
      var e=ers[0];
      var home=(HX.travel.homeLoc(G)||{}).k||'P06';
      var other=null;
      (window.MAP_REGIONS||[]).forEach(function(r){if(!other&&r&&r.k&&r.cap&&r.k!==e.k&&r.k!==home)other={k:r.k,city:r.cap};});
      G.energy=95;G.screen='travel';G.queue=[];
      var r0=HX.travel.depart(G,other.k,other.city,'hsr');
      var kept=HX.visit.errands(G).some(function(x){return x.id===e.id;});
      var ra0=getRel(e.from),rb0=getRel(e.to);
      var s0={aLike:fin(ra0.like,0),aFav:fin(ra0.favor,0),bLike:fin(rb0.like,0),bKnown:fin(rb0.known,0)};
      G.energy=95;G.screen='travel';G.queue=[];
      var r1=HX.travel.depart(G,e.k,e.city,'hsr');
      var after=HX.visit.errands(G).some(function(x){return x.id===e.id;});
      var ra=getRel(e.from),rb=getRel(e.to);
      var A=findNpc(e.from),B=findNpc(e.to);
      var memA=((A||{}).mem||[]).map(function(m){return m.text;}).join('|');
      var memB=((B||{}).mem||[]).map(function(m){return m.text;}).join('|');
      var trip=HX.travel.ensure(G).trips[0];
      /* 到站这一趟可能顺带「车上碰见熟人」（同城熟人 +1 情 +1 相识），单独算出来再加 */
      var exA=(trip.ev==='friend'&&A&&(trip.evt||'').indexOf(A.name)>=0)?1:0;
      var exB=(trip.ev==='friend'&&B&&(trip.evt||'').indexOf(B.name)>=0)?1:0;
      return {r0:r0.ok,kept:kept,r1:r1.ok,gone:!after,tripEr:fin(trip.errand,0),ev:trip.ev,
        aUp:fin(ra.like,0)===s0.aLike+1+exA&&fin(ra.favor,0)===s0.aFav+1,
        bUp:fin(rb.like,0)===s0.bLike+1+exB&&fin(rb.known,0)===s0.bKnown+2+exB,
        memA:/带给了/.test(memA),memB:/捎了句话/.test(memB)};
    }catch(e){return {err:e.message};}
  })()`);
  ok("路过别的城话不丢；到站自动带到：两边各记一次情、两边记忆留痕、行程记送达",
    !!b && !b.err && b.r0 && b.kept && b.r1 && b.gone && b.tripEr === 1 && b.aUp && b.bUp && b.memA && b.memB, b);

  /* C. 压在手上过一年作废；同时压超过四句只留最新四句 */
  const c = await page.eval(`(function(){
    try{
      var S=HX.visit.ensure(G), ym=fin(G.year,1)*12+fin(G.month,1);
      S.errands.push({id:'Ex1',from:'x',to:'y',k:'P01',city:'甲',ym:ym-13,y:fin(G.year,1),m:1,text:'t'});
      HX.visit.ensure(G);
      var oldGone=!S.errands.some(function(e){return e.id==='Ex1';});
      for(var i=0;i<6;i++){S.errands.push({id:'Ed'+i,from:'x'+i,to:'y'+i,k:'P01',city:'甲',ym:ym,y:fin(G.year,1),m:fin(G.month,1),text:'t'});}
      HX.visit.ensure(G);
      var n=S.errands.length;
      var newest=S.errands.filter(function(e){return e.id==='Ed5';}).length===1;
      S.errands=[];
      return {oldGone:oldGone,cap:n,newest:newest};
    }catch(e){return {err:e.message};}
  })()`);
  ok("压在手上过一年作废；一次最多压四句、留的是最新的",
    !!c && !c.err && c.oldGone && c.cap === 4 && c.newest, c);

  /* D. 拜访页把「手上的话」写出来；390 宽不横溢；全程无脚本异常 */
  const d = await page.eval(`(function(){
    try{
      var S=HX.visit.ensure(G), ym=fin(G.year,1)*12+fin(G.month,1);
      var ns=(G.world.npcs||[]).filter(function(x){return x.alive!==false;});
      if(ns.length>=2){S.errands.push({id:'Eu1',from:ns[0].id,to:ns[1].id,k:'P16',city:'临港市',ym:ym,y:fin(G.year,1),m:fin(G.month,1),text:'就说老地方那件事'});}
      var h=HX.visit.screenHtml();
      return {bar:/手上的话/.test(h),city:/临港市/.test(h)};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 300));
  const m = await page.eval(`(function(){
    try{
      document.getElementById('app').innerHTML=HX.visit.screenHtml();
      return {over:document.documentElement.scrollWidth-window.innerWidth};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("拜访页写出「手上的话」和目的地城；390 宽不横溢；全程无脚本异常",
    !!d && !d.err && d.bar && d.city && !!m && !m.err && m.over <= 0 && errs.length === 0,
    { d, m, pageErrors: errs.slice(0, 3) });

  console.log("SUMMARY: " + (4 - bad) + "/4 passed");
}