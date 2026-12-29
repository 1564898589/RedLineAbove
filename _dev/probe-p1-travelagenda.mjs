// 1.0.6 按级别视察探针：出差事由按你的职务层级开放（科员/副县长/省长/主席各能办什么不同）、落账随级别放大；上级来视察也按来的人级别定规格与落账
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (n, c, x) => { if (c) { pass++; console.log("PASS " + n); } else { fail++; console.log("FAIL " + n + " :: " + JSON.stringify(x).slice(0, 900)); } };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
  await page.waitFor("G && window.HX && HX.travel && HX.travel.agendas");
  await page.eval("(function(){G.queue=[];document.querySelectorAll('.overlay').forEach(function(e){e.remove();});document.body.classList.remove('modal-lock');var w=HX.wealth.ensure(G);w.demand=Math.max(w.demand||0,30000);w.cash=Math.max(w.cash||0,30000);return true;})()");

  /* A. 副县长（rank 3，县级）能办什么：按职务与目的地层级判 */
  const A = await page.eval(`(function(){
    try{
      G.rank=3;
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{};
      var cs=citiesOfProvince(home.k)||[], other=null;
      for(var i=0;i<cs.length;i++){ if(cs[i]&&cs[i].n&&cs[i].n!==home.city&&cs[i].n!==reg.cap){other=cs[i].n;break;} }
      var fk=null; ['P02','P03','P04','P05','P07','P08','P16','P20'].forEach(function(k){ if(!fk&&k!==home.k&&k!=='P01'&&(regionByKey(k)||{}).cap)fk=k; });
      var locOther={k:home.k,city:other}, locHomeCap={k:home.k,city:reg.cap}, locForeign={k:fk,city:regionByKey(fk).cap}, locHub={k:'P01',city:regionByKey('P01').cap};
      function pick(list,k){ return list.filter(function(a){return a.k===k;})[0]||{}; }
      var o=HX.travel.agendas(G,locOther), hcap=HX.travel.agendas(G,locHomeCap), fc=HX.travel.agendas(G,locForeign), hub=HX.travel.agendas(G,locHub);
      function valid(list){
        return list.length===4 && list.every(function(a){
          var w=a.score>=70?'成算很大':(a.score>=46?'有几分把握':(a.score>=28?'看运气':'多半白跑'));
          return typeof a.k==='string'&&!!a.n&&!!a.d&&typeof a.en==='number'&&typeof a.ok==='boolean'&&a.score>=5&&a.score<=95&&a.word===w&&(a.ok||!!a.why);
        });
      }
      return {rank:fin(G.rank,0),home:home,other:other,homeCap:reg.cap,fk:fk,
        len:[HX.travel.AGENDAS.length,o.length,hcap.length,fc.length,hub.length],
        valid:[valid(o),valid(hcap),valid(fc),valid(hub)],
        other:{survey:pick(o,'survey'),fund:pick(o,'fund'),study:pick(o,'study'),invest:pick(o,'invest')},
        homeCap:{survey:pick(hcap,'survey'),fund:pick(hcap,'fund'),study:pick(hcap,'study'),invest:pick(hcap,'invest')},
        foreign:{survey:pick(fc,'survey'),fund:pick(fc,'fund'),study:pick(fc,'study'),invest:pick(fc,'invest')},
        hub:{survey:pick(hub,'survey'),fund:pick(hub,'fund'),study:pick(hub,'study'),invest:pick(hub,'invest')}};
    }catch(e){return {err:e.message};}
  })()`);
  ok("A1 四件事由齐备，成色 5~95 且与「成算」话术一致，不可办的都写清原因",
    !!A && !A.err && A.rank === 3 && A.len.every(function(n){return n===4;}) && A.valid.every(Boolean), A);
  ok("A2 副县长去本省邻市：招商/考察可办；下去视察与跑资金不可办（去地市是汇报对接，不是视察）",
    !!A && !A.err && A.other.invest.ok && A.other.study.ok && !A.other.survey.ok && /汇报对接/.test(A.other.survey.why) && !A.other.fund.ok && !!A.other.fund.why, A && A.other);
  ok("A3 副县长去本省省城：跑资金可办；考察学习不可办（本省省城不算外省）；视察不可办",
    !!A && !A.err && A.homeCap.fund.ok && A.homeCap.invest.ok && !A.homeCap.study.ok && /本省省城/.test(A.homeCap.study.why) && !A.homeCap.survey.ok, A && A.homeCap);
  ok("A4 副县长去外省省城：考察/招商可办；跑资金不可办（外省省会不办这个）；视察不可办",
    !!A && !A.err && A.foreign.study.ok && A.foreign.invest.ok && !A.foreign.fund.ok && /外省省会/.test(A.foreign.fund.why) && !A.foreign.survey.ok, A && A.foreign);
  ok("A5 副县长去中枢：跑资金可办；考察不可办（去部委是汇报要钱）；视察不可办",
    !!A && !A.err && A.hub.fund.ok && A.hub.invest.ok && !A.hub.study.ok && /部委/.test(A.hub.study.why) && !A.hub.survey.ok && /部委/.test(A.hub.survey.why), A && A.hub);

  /* B. 省长与主席能办什么：位子越高，能去视察的范围越大，但招商/跑资金/取经随之关闭 */
  const B = await page.eval(`(function(){
    try{
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{};
      var cs=citiesOfProvince(home.k)||[], other=null;
      for(var i=0;i<cs.length;i++){ if(cs[i]&&cs[i].n&&cs[i].n!==home.city&&cs[i].n!==reg.cap){other=cs[i].n;break;} }
      var fk=null; ['P02','P03','P04','P05','P07','P08','P16','P20'].forEach(function(k){ if(!fk&&k!==home.k&&k!=='P01'&&(regionByKey(k)||{}).cap)fk=k; });
      var locOther={k:home.k,city:other}, locHomeCap={k:home.k,city:reg.cap}, locForeign={k:fk,city:regionByKey(fk).cap};
      function pick(list,k){ return list.filter(function(a){return a.k===k;})[0]||{}; }
      var r0=fin(G.rank,0);
      G.rank=8; var s8={other:pick(HX.travel.agendas(G,locOther),'survey'),hcap:pick(HX.travel.agendas(G,locHomeCap),'survey'),
        foreign:pick(HX.travel.agendas(G,locForeign),'survey'),fundHcap:pick(HX.travel.agendas(G,locHomeCap),'fund'),
        studyForeign:pick(HX.travel.agendas(G,locForeign),'study'),invest:pick(HX.travel.agendas(G,locForeign),'invest')};
      G.rank=13; var s13={other:pick(HX.travel.agendas(G,locOther),'survey'),foreign:pick(HX.travel.agendas(G,locForeign),'survey'),
        study:pick(HX.travel.agendas(G,locForeign),'study'),fund:pick(HX.travel.agendas(G,locForeign),'fund'),
        fundHcap:pick(HX.travel.agendas(G,locHomeCap),'fund'),invest:pick(HX.travel.agendas(G,locForeign),'invest')};
      G.rank=r0;
      return {r0:r0,s8:s8,s13:s13};
    }catch(e){return {err:e.message};}
  })()`);
  ok("B1 省长：本省地市可下去调研；外省省城不可视察（平级）；本省省城不跑资金（批给别人）；外省可考察；可招商",
    !!B && !B.err && B.s8.other.ok && !B.s8.hcap.ok && !B.s8.fundHcap.ok && /批给别人/.test(B.s8.fundHcap.why) && !B.s8.foreign.ok && /平级/.test(B.s8.foreign.why) && B.s8.studyForeign.ok && B.s8.invest.ok, B && B.s8);
  ok("B2 主席：到外省省城与本省地市都可视察；考察/跑资金/招商一律关闭（中枢不取经、不要钱、不谈项目）",
    !!B && !B.err && B.s13.foreign.ok && B.s13.other.ok && !B.s13.study.ok && /视察/.test(B.s13.study.why) && !B.s13.fund.ok && /中枢/.test(B.s13.fund.why) && !B.s13.invest.ok && /中枢/.test(B.s13.invest.why), B && B.s13);

  /* C. 省长下地市调研：扣精力 10（晚点再 -2）、路费照扣、正文写「省长」、落账按 1.5 倍放大且与属性变化分毫不差 */
  const C = await page.eval(`(function(){
    try{
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{}, cs=citiesOfProvince(home.k)||[], other=null;
      for(var i=0;i<cs.length;i++){ if(cs[i]&&cs[i].n&&cs[i].n!==home.city&&cs[i].n!==reg.cap){other=cs[i].n;break;} }
      var T=HX.travel.ensure(G); T.loc={k:home.k,city:home.city}; T.last=null;
      G.rank=8; G.screen='travel'; G.queue=[]; G.energy=95; if(G.sched)G.sched.cur=0;
      var w=HX.wealth.ensure(G); w.demand=30000; w.cash=30000;
      var snap={}; ['achievement','popularity','competence'].forEach(function(k){snap[k]=fin(G.stats[k],0);});
      var e0=fin(G.energy,0), m0=fin(w.demand,0)+fin(w.cash,0), n0=T.trips.length;
      var r=HX.travel.depart(G,home.k,other,'hsr','survey');
      if(!r.ok)return {err:r.err};
      var T2=HX.travel.ensure(G), last=T2.last, trip=T2.trips[0], e1=fin(G.energy,0), m1=fin(w.demand,0)+fin(w.cash,0);
      var role=roleTitle(8);
      var fxOk=!!last&&Array.isArray(last.fx)&&last.fx.length>0&&last.fx.every(function(g){
        return ['achievement','popularity','competence'].indexOf(g.k)>=0 && Math.abs((fin(G.stats[g.k],0)-snap[g.k])-g.d)<1e-6;
      });
      return {role:role,last:last,trip:trip,e0:e0,e1:e1,cost:fin(trip.cost,0),md:Math.round((m0-m1)*100)/100,n0:n0,n1:T2.trips.length,fxOk:fxOk};
    }catch(e){return {err:e.message};}
  })()`);
  ok("C1 省长下地市调研：正文写明「省长…调研」，结果带成色与真实落账的 fx，属性变化与 fx 分毫不差",
    !!C && !C.err && !!C.last && C.last.agenda === "survey" && C.last.n === "下去视察调研" && C.last.text.indexOf(C.role) === 0 && /调研/.test(C.last.text) && ["win","ok","half","no"].indexOf(C.last.tier) >= 0 && C.fxOk, C);
  ok("C2 调研扣精力 10（晚点最多再 -2）、路费按行程扣、行程记录写入事由与结果",
    !!C && !C.err && C.e0 - C.e1 >= 10 && C.e0 - C.e1 <= 12 && Math.abs(C.md - C.cost) < 0.01 && C.n1 === C.n0 + 1 && C.trip.agenda === "survey" && C.trip.agN === "下去视察调研" && C.trip.agText === C.last.text && Array.isArray(C.trip.agFx), C);

  /* D. 不该办的事真拒绝：副县长不能考察本省省城、不能视察外省、不能去外省跑资金；科员不能招商；精力不够不扣钱不扣精力 */
  const D = await page.eval(`(function(){
    try{
      G.rank=3;
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{}, cs=citiesOfProvince(home.k)||[], other=null;
      for(var i=0;i<cs.length;i++){ if(cs[i]&&cs[i].n&&cs[i].n!==home.city&&cs[i].n!==reg.cap){other=cs[i].n;break;} }
      var fk=null; ['P02','P03','P04','P05','P07','P08','P16','P20'].forEach(function(k){ if(!fk&&k!==home.k&&k!=='P01'&&(regionByKey(k)||{}).cap)fk=k; });
      var T=HX.travel.ensure(G); T.loc={k:home.k,city:other}; G.screen='travel'; G.queue=[]; G.energy=95; if(G.sched)G.sched.cur=0;
      var w=HX.wealth.ensure(G); w.demand=30000; w.cash=30000;
      var m0=fin(w.demand,0)+fin(w.cash,0), n0=T.trips.length, last0=JSON.stringify(T.last||null);
      var r1=HX.travel.depart(G,home.k,reg.cap,'hsr','study');
      var r1ok=!r1.ok&&/本省省城/.test(r1.err||'');
      var r2=HX.travel.depart(G,fk,regionByKey(fk).cap,'hsr','survey');
      var r2ok=!r2.ok&&/汇报对接/.test(r2.err||'');
      var r3=HX.travel.depart(G,fk,regionByKey(fk).cap,'hsr','fund');
      var r3ok=!r3.ok&&/外省省会/.test(r3.err||'');
      G.rank=0; var r4=HX.travel.depart(G,fk,regionByKey(fk).cap,'hsr','invest');
      var r4ok=!r4.ok&&/办文办会/.test(r4.err||''); G.rank=3;
      G.energy=8; var m1=fin(w.demand,0)+fin(w.cash,0), n1=T.trips.length;
      var r5=HX.travel.depart(G,home.k,reg.cap,'hsr','fund');
      var r5ok=!r5.ok&&/精力/.test(r5.err||'')&&fin(w.demand,0)+fin(w.cash,0)===m1&&T.trips.length===n1&&fin(G.energy,0)===8;
      G.energy=95;
      return {r1:r1.err,r2:r2.err,r3:r3.err,r4:r4.err,r5:r5.err,r1ok:r1ok,r2ok:r2ok,r3ok:r3ok,r4ok:r4ok,r5ok:r5ok,
        money:Math.round((m0-(fin(w.demand,0)+fin(w.cash,0)))*100)/100,en:fin(G.energy,0),trips:T.trips.length-n0,lastSame:JSON.stringify(T.last||null)===last0};
    }catch(e){return {err:e.message};}
  })()`);
  ok("D1 办不了的事都拒绝并说明理由：本省省城考察、外省视察、外省跑资金、科员招商",
    !!D && !D.err && D.r1ok && D.r2ok && D.r3ok && D.r4ok, D);
  ok("D2 精力不够（要 11 只有 8）直接拒办：一分钱不扣、精力不扣、行程与最近结果不动",
    !!D && !D.err && D.r5ok && D.money === 0 && D.en === 95 && D.trips === 0 && D.lastSame, D);

  /* E. 外出招商：多跑几个月，办成时真落一个在建项目进 G.projects */
  const E = await page.eval(`(function(){
    try{
      G.rank=3;
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{}, T=HX.travel.ensure(G), w=HX.wealth.ensure(G);
      var dests=[]; (citiesOfProvince(home.k)||[]).forEach(function(c){ if(c&&c.n&&c.n!==home.city&&dests.length<2)dests.push({k:home.k,city:c.n}); });
      ['P02','P03','P04','P05','P07','P08','P16','P20'].forEach(function(k){ if(k!==home.k&&k!=='P01'&&(regionByKey(k)||{}).cap)dests.push({k:k,city:regionByKey(k).cap}); });
      var got=null, tries=0, tiers={};
      for(var mo=1;mo<=12&&!got;mo++){
        for(var di=0;di<dests.length&&!got;di++){
          var to=dests[di]; if(T.loc.k===to.k&&T.loc.city===to.city)T.loc={k:home.k,city:home.city};
          G.month=mo; G.screen='travel'; G.queue=[]; G.energy=95; if(G.sched)G.sched.cur=0; w.demand=30000; w.cash=30000;
          tries++;
          var r=HX.travel.depart(G,to.k,to.city,'hsr','invest');
          if(!r.ok)continue;
          var L=T.last; if(!L||L.agenda!=='invest')continue;
          tiers[L.tier]=(tiers[L.tier]||0)+1;
          if(L.tier==='win'&&L.project){
            var hasProj=(G.projects||[]).some(function(p){return p&&p.name===L.project;});
            got={mo:mo,city:to.city,tier:L.tier,text:L.text,project:L.project,hasProj:hasProj,fx:L.fx,agProj:T.trips[0].agProj,agTier:T.trips[0].agTier};
          }
        }
      }
      return {got:got,tries:tries,tiers:tiers};
    }catch(e){return {err:e.message};}
  })()`);
  ok("E1 外出招商办成时真落一个在建项目进 G.projects，行程记下项目名与成色",
    !!E && !E.err && !!E.got && E.got.hasProj && E.got.project === E.got.agProj && E.got.tier === "win" && Array.isArray(E.got.fx) && E.got.fx.length > 0 && /签下一份落地意向/.test(E.got.text), E);

  /* F. 跑项目要资金：到省城与到部委都能办成，正文分别写「省里」「部委」，财政真涨 */
  const F = await page.eval(`(function(){
    try{
      G.rank=3;
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{}, T=HX.travel.ensure(G), w=HX.wealth.ensure(G);
      function run(to, word){
        var got=null, tiers={};
        for(var mo=1;mo<=12&&!got;mo++){
          if(T.loc.k===to.k&&T.loc.city===to.city)T.loc={k:home.k,city:home.city};
          G.month=mo; G.screen='travel'; G.queue=[]; G.energy=95; if(G.sched)G.sched.cur=0; w.demand=30000; w.cash=30000;
          var f0=fin(G.local.finance,0);
          var r=HX.travel.depart(G,to.k,to.city,'hsr','fund');
          if(!r.ok)continue;
          var L=T.last; if(!L||L.agenda!=='fund')continue;
          tiers[L.tier]=(tiers[L.tier]||0)+1;
          if(L.tier==='win'||L.tier==='ok'){
            got={mo:mo,tier:L.tier,text:L.text,fx:L.fx,finD:Math.round((fin(G.local.finance,0)-f0)*10)/10,project:L.project||'',wordOk:L.text.indexOf(word)>=0};
          }
        }
        return {got:got,tiers:tiers};
      }
      var a=run({k:home.k,city:reg.cap},'省里');
      G.rank=6;
      var b=run({k:'P01',city:regionByKey('P01').cap},'部委');
      G.rank=3;
      return {a:a,b:b};
    }catch(e){return {err:e.message};}
  })()`);
  ok("F1 跑项目要资金（本省省城）：办成时财政/政绩/信任落账，正文写「省里」",
    !!F && !F.err && !!F.a.got && ["win","ok"].indexOf(F.a.got.tier) >= 0 && F.a.got.wordOk && F.a.got.finD > 0 && Array.isArray(F.a.got.fx) && F.a.got.fx.some(function(g){return g.k==='finance'||g.k==='achievement'||g.k==='trust';}), F && F.a);
  ok("F2 跑项目要资金（中枢部委）：副县长也能进京跑部，正文写「部委」、财政真涨",
    !!F && !F.err && !!F.b.got && ["win","ok"].indexOf(F.b.got.tier) >= 0 && F.b.got.wordOk && F.b.got.finD > 0, F && F.b);

  /* G. 考察学习：外省省城办成，能力真涨、正文提到那座城 */
  const Gq = await page.eval(`(function(){
    try{
      G.rank=3;
      var home=HX.travel.homeLoc(G), reg=regionByKey(home.k)||{}, T=HX.travel.ensure(G), w=HX.wealth.ensure(G);
      var fk=null; ['P02','P03','P04','P05','P07','P08','P16','P20'].forEach(function(k){ if(!fk&&k!==home.k&&k!=='P01'&&(regionByKey(k)||{}).cap)fk=k; });
      var to={k:fk,city:regionByKey(fk).cap}, got=null;
      for(var mo=1;mo<=12&&!got;mo++){
        if(T.loc.k===to.k&&T.loc.city===to.city)T.loc={k:home.k,city:home.city};
        G.month=mo; G.screen='travel'; G.queue=[]; G.energy=95; if(G.sched)G.sched.cur=0; w.demand=30000; w.cash=30000;
        var c0=fin(G.stats.competence,0);
        var r=HX.travel.depart(G,to.k,to.city,'hsr','study');
        if(!r.ok)continue;
        var L=T.last; if(!L||L.agenda!=='study')continue;
        if(L.tier==='win'||L.tier==='ok'){
          got={mo:mo,tier:L.tier,text:L.text,fx:L.fx,compD:Math.round((fin(G.stats.competence,0)-c0)*10)/10,city:to.city};
        }
      }
      return {got:got};
    }catch(e){return {err:e.message};}
  })()`);
  ok("G1 考察学习（外省省城）：办成时能力真涨、fx 记 competence、正文提到那座城",
    !!Gq && !Gq.err && !!Gq.got && ["win","ok"].indexOf(Gq.got.tier) >= 0 && Gq.got.compD > 0 && Gq.got.fx.some(function(g){return g.k==='competence'&&g.d>0;}) && Gq.got.text.indexOf(Gq.got.city) >= 0, Gq);

  /* H. 界面：最近一趟办事结果卡、四件事由选项、选中标 on、导航提示 */
  const H = await page.eval(`(function(){
    try{
      G.rank=3; G.screen='travel'; G.queue=[];
      var h1=HX.travel.screenHtml();
      var c1={res:h1.indexOf('tr-res')>=0,resTxt:h1.indexOf('最近一趟办事')>=0,ags:h1.indexOf('tr-ags')>=0,
        names:['只赶路','下去视察调研','外出招商','跑项目要资金','考察学习'].filter(function(s){return h1.indexOf(s)>=0;}),
        agCount:(h1.match(/class='tr-ag/g)||[]).length,nav:HX.travel.navHint(G)};
      HX.travel.setAgenda('invest');
      var h2=HX.travel.screenHtml();
      var onHit=(h2.match(/class='tr-ag on'[^>]*><b>([^<]+)</)||[])[1]||'';
      HX.travel.setAgenda('');
      var h3=HX.travel.screenHtml();
      var onHit3=(h3.match(/class='tr-ag on'[^>]*><b>([^<]+)</)||[])[1]||'';
      return {c1:c1,onHit:onHit,onHit3:onHit3};
    }catch(e){return {err:e.message};}
  })()`);
  ok("H1 出行屏有「最近一趟办事」结果卡与四件事由选项，导航提示写明可办的事",
    !!H && !H.err && H.c1.res && H.c1.resTxt && H.c1.ags && H.c1.names.length === 5 && H.c1.agCount >= 5 && /出门可办调研\/招商\/跑项目\/考察/.test(H.c1.nav), H);
  ok("H2 选中的事由在界面上标 on（选招商亮招商、清掉回到只赶路）",
    !!H && !H.err && H.onHit === "外出招商" && H.onHit3 === "只赶路", H);

  /* I. 上级来视察按级别：县级招来市长/副省长/省长，省级招来部长/副总理/总理，中枢招来总理/主席/总议事长；级别越高落账越重 */
  const I = await page.eval(`(function(){
    try{
      function whoAt(rk){ G.rank=rk; G.queue=[]; openFlow("inspect"); var f=G.queue[0]&&G.queue[0].flow; var o={who:f&&f.who,title:f&&f.title,intro:f&&f.script&&f.script[0].d}; G.queue=[]; return o; }
      var r0=fin(G.rank,0);
      var w3=whoAt(3), w8=whoAt(8), w13=whoAt(13);
      function runAt(rk){
        G.rank=rk; G.queue=[]; G.energy=95; if(G.sched)G.sched.cur=0;
        var t0=fin(G.stats.trust,0);
        openFlow("inspect"); var f=G.queue[0].flow;
        for(var k=0;k<3;k++)flowPick(0);
        var res=f.result||{};
        G.queue=[]; var t1=fin(G.stats.trust,0);
        return {who:f.who&&f.who.title,mul:f.who&&f.who.mul,title:f.title,done:f.done,resT:res.t,resWho:res.who,resMul:res.mul,trustD:Math.round((t1-t0)*10)/10};
      }
      var d3=runAt(3), d13=runAt(13);
      G.rank=r0;
      return {w3:w3,w8:w8,w13:w13,d3:d3,d13:d13};
    }catch(e){return {err:e.message};}
  })()`);
  ok("I1 上级视察按你的位子请人来：县级来市长/副省长/省长，省级来部长/副总理/总理，中枢来总理/主席/总议事长；标题与开场白写明是谁来",
    !!I && !I.err && I.w3.who && ["市长","副省长","省长"].indexOf(I.w3.who.title) >= 0 && I.w3.title === I.w3.who.title + "视察" && I.w3.intro.indexOf(I.w3.who.title) === 0
      && ["部长","副总理","总理"].indexOf(I.w8.who.title) >= 0 && ["总理","主席","总议事长"].indexOf(I.w13.who.title) >= 0, I);
  ok("I2 同一套选择，主席来视察的落账明显重于市长来：结果记下来的人与倍数，信任涨得更多",
    !!I && !I.err && I.d3.done && I.d13.done && I.d3.resWho === I.d3.who && I.d13.resWho === I.d13.who && I.d13.mul > I.d3.mul && I.d13.trustD > I.d3.trustD && I.d3.trustD >= Math.round(4 * I.d3.mul), I && {d3: I.d3, d13: I.d13});

  console.log("SUMMARY travelagenda pass=" + pass + " fail=" + fail);
}
