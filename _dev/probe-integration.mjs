// 系统串联（我的四块：出行/拜访/谈话/物件）：房车→出行→登门带礼→关系与记忆→跨月人情往来
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  let bad = 0;
  const chk = (n, c, x) => { if (!c) bad++; const line = (c ? "OK   " : "MISMATCH ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""); out.push(line); console.log(line); };

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];G.rank=4;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");

  /* 1) 房车→出行：名下有车才开得了自驾；加上车就能走，走一趟扣 6 精力并记进行程 */
  const car = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=60000;W.demand=0;
      G.screen='travel';G.energy=80;
      var T=HX.travel.ensure(G);
      var reg=null,km=0,keys=Object.keys(MAP_REGIONS||{});
      for(var i=0;i<keys.length;i++){var r=MAP_REGIONS[keys[i]];if(!r||!r.k||!r.cap)continue;
        if(r.k===T.loc.k&&r.cap===T.loc.city)continue;
        var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});if(d&&d>=40){reg={k:r.k,city:r.cap};km=d;break;}}
      if(!reg)return {err:'找不到够远的省会'};
      var m0=HX.travel.modes(G,km).filter(function(x){return x.k==='car';})[0];
      var noCarWhy=(m0&&m0.why)||'';
      var r0=HX.travel.depart(G,reg.k,reg.city,'car');
      if(!G.estate){try{HX.estate.ensure(G);}catch(e){}}
      G.estate=G.estate||{v:1,seq:0,base:{},idx:{},lastAbs:0,houses:[],cars:[],rent:null,carUse:"",arrears:0,warnY:0,hist:[],ui:null};
      G.estate.cars=G.estate.cars||[];
      G.estate.cars.push({id:'ic1',model:(HX.estate.CAR_MODELS[0]||{}).id,price:0,buyAbs:0});
      var m1=HX.travel.modes(G,km).filter(function(x){return x.k==='car';})[0];
      var e0=fin(G.energy,0),loc0=T.loc.k+'|'+T.loc.city;
      G.screen='travel';
      var r1=HX.travel.depart(G,reg.k,reg.city,'car');
      var T2=HX.travel.ensure(G);
      return {km:km,noCarWhy:noCarWhy,r0ok:r0.ok,r0err:r0.err||'',carOk:!!m1&&!m1.why,r1ok:r1.ok,r1err:r1.err||'',
        de:fin(G.energy,0)-e0,locNow:T2.loc.k+'|'+T2.loc.city,locWas:loc0,
        trip:T2.trips.length?T2.trips[0]:null};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 车→出行：没车时自驾列着但不让开；有车就能自己开走，扣 6 精力（途中晚点再扣 2）、落省会、行程记自驾",
    !!car && !car.err && String(car.noCarWhy).indexOf("名下有车") >= 0 && car.r0ok === false && car.carOk && car.r1ok
    && car.de === (car.trip && car.trip.ev === "late" ? -8 : -6)
    && car.locNow !== car.locWas && car.trip && car.trip.mode === "自驾", car);

  /* 2) 精力见底出不了远门：报得明白，人不动、精力不掉 */
  const en = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G);
      var reg=null,keys=Object.keys(MAP_REGIONS||{});
      for(var i=0;i<keys.length;i++){var r=MAP_REGIONS[keys[i]];if(!r||!r.k||!r.cap)continue;
        if(r.k===T.loc.k&&r.cap===T.loc.city)continue;
        var d=HX.travel.km(T.loc,{k:r.k,city:r.cap});if(d&&d>=40){reg={k:r.k,city:r.cap};break;}}
      G.screen='travel';G.energy=3;
      var e0=G.energy,loc0=T.loc.k+'|'+T.loc.city;
      var r=HX.travel.depart(G,reg.k,reg.city,'hsr');
      return {ok:r.ok,msg:r.err||'',de:fin(G.energy,0)-e0,locSame:(T.loc.k+'|'+T.loc.city)===loc0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 精力关：只剩 3 点出不了远门，说清先歇一口；人没动、精力没扣",
    !!en && en.ok === false && /精力不够/.test(en.msg || '') && en.de === 0 && en.locSame, en);

  /* 3) 物件→登门带礼→关系与记忆：真走一次登门，礼出包、人收下、关系涨、谈话接通 */
  const chain = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      var L=HX.visit.roster(G).filter(function(x){return x.same&&!(typeof reachOf==='function'&&reachOf(x.n)>=2);});
      if(!L.length)return {err:'没有同城的人'};
      L.slice(0,6).forEach(function(t){var rel=getRel(t.id);rel.known=88;rel.like=50;rel.favor=3;});
      var g=HX.items.GOODS.filter(function(x){return x.sku==='hz-qc';})[0]||HX.items.GOODS[0];
      var st=null;for(var i=0;i<HX.items.STORES.length&&!st;i++){if(HX.items.STORES[i].cats.indexOf(g.cat)>=0)st=HX.items.STORES[i].id;}
      HX.items.buy(G,st,g.sku,1);
      var it=S.bag.filter(function(x){return x.sku===g.sku;})[0];
      S.visIid=it.iid;
      var bag0=S.bag.length,got=null,rel0=null;
      for(var k=0;k<10&&!got;k++){
        G.energy=90;G.screen='visit';
        var t=L[k%L.length];rel0=JSON.parse(JSON.stringify(getRel(t.id)));
        var r=HX.visit.meet(G,t.id);
        if(r.ok){var nn=findNpc(t.id);got={id:t.id,name:nn?nn.name:''};}
        if(G.talk){HX.talk.end();}
      }
      var after=got?getRel(got.id):null;
      var mem=got?(((findNpc(got.id)||{}).mem||[]).map(function(m){return m.text;}).join('|')):'';
      var h=HX.visit.screenHtml();
      return {met:!!got,visCleared:S.visIid==='',bagShrank:S.bag.length<bag0,
        likeUp:got?after.like>rel0.like:false,memGift:/登门时带了/.test(mem),
        talkClosed:!G.talk,barGone:String(h).indexOf('这次上门带')<0,screen:G.screen||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 物件→登门：带礼上门见成，礼出包、携礼位清空、关系上涨、记忆留下送礼一条、谈话收尾干净",
    !!chain && !chain.err && chain.met && chain.visCleared && chain.bagShrank && chain.likeUp && chain.memGift && chain.talkClosed && chain.barGone, chain);

  /* 4) 跨月人情往来：同月只生成一次；过月再走一批，旧账不重不丢 */
  const tr = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      S.stamp=0;S.transfers=[];
      var n1=S.transfers.length;
      HX.items.transfersTick(G);
      var a1=S.transfers.length;
      HX.items.transfersTick(G);
      var a2=S.transfers.length;
      var old=S.transfers.slice();
      G.month=fin(G.month,1)+1;if(G.month>12){G.month=1;G.year=fin(G.year,1)+1;}
      HX.items.transfersTick(G);
      var a3=S.transfers.length;
      var kept=old.every(function(o){return S.transfers.indexOf(o)>=0;});
      var ym=fin(G.year,1)+'-'+fin(G.month,1);
      return {a1:a1,a2:a2,a3:a3,idle:a2===a1,kept:kept,grew:a3>a1,ym:ym};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 人情往来跨月：同月再 tick 不重复生成；翻月再出一批，旧记录一条不丢",
    !!tr && !tr.err && tr.a1 >= 1 && tr.idle && tr.grew && tr.kept, tr);

  /* 5) 页面串联：物件屏带房车摘要、出行页正常、拜访页正常，全程无脚本异常 */
  const ui = await page.eval(`(function(){
    try{
      if(!G.estate){try{HX.estate.ensure(G);}catch(e){}}
      G.estate=G.estate||{v:1,seq:0,base:{},idx:{},lastAbs:0,houses:[],cars:[],rent:null,carUse:"",arrears:0,warnY:0,hist:[],ui:null};
      G.estate.houses=G.estate.houses||[];G.estate.cars=G.estate.cars||[];
      if(!G.estate.houses.length){var dk=Object.keys(HX.estate.DISTRICTS)[0];
        G.estate.houses.push({id:'ih1',district:dk,area:120,unit0:0,cost:0,deco:0,buyAbs:0,live:true,rentOut:false,mortId:''});}
      var hi=HX.items.screenHtml();
      var ht=HX.travel.screenHtml();
      var hv=HX.visit.screenHtml();
      return {items:/宅院/.test(hi)&&/陈列/.test(hi),travel:/出行/.test(ht)&&/行程记录/.test(ht),visit:/拜访/.test(hv)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 页面：物件屏带宅院陈列摘要、出行页与拜访页都画得出来",
    !!ui && !ui.err && ui.items && ui.travel && ui.visit, ui);

  /* 5b) 真买房→物件页：全款买下一套 120 平，背包页立刻认这套宅子并给 3 个陈列位；陈设落位到新房 */
  const buy = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=2000000;W.demand=0;
      G.estate.houses=[];G.estate.cars=G.estate.cars||[];
      var r=HX.estate.buyHouse(G,{district:0,area:120,deco:1});
      if(!r.ok)return {err:r.err||'没买成'};
      var hid=r.house.id;
      var S=HX.items.ensure(G);
      var it=null;
      for(var i=0;i<S.bag.length;i++){var g=HX.items.sku[S.bag[i].sku];if(g&&g.use==='display'&&!S.bag[i].disp){it=S.bag[i];break;}}
      if(!it){for(var j=0;j<S.bag.length;j++){var gg=HX.items.sku[S.bag[j].sku];if(gg&&gg.use==='display'){HX.items.use(G,S.bag[j].iid);it=S.bag[j];break;}}}
      if(!it){
        var dg=HX.items.GOODS.filter(function(x){return x.use==='display';});
        for(var q=0;q<dg.length&&!it;q++){
          for(var si=0;si<HX.items.STORES.length;si++){
            if(HX.items.STORES[si].cats.indexOf(dg[q].cat)<0)continue;
            if(HX.items.stock(G,HX.items.STORES[si].id,dg[q])<=0)continue;
            var br=HX.items.buy(G,HX.items.STORES[si].id,dg[q].sku,1);
            if(!br.ok)continue;
            for(var m2=0;m2<S.bag.length;m2++){if(S.bag[m2].sku===dg[q].sku){it=S.bag[m2];break;}}
            break;
          }
        }
      }
      if(!it)return {err:'包里没有能陈设的'};
      var h0=HX.items.screenHtml();
      var rr=HX.items.use(G,it.iid);
      var atDisp=it.at||'';
      var h1=HX.items.screenHtml();
      var sold=HX.estate.sellHouse(G,hid);
      var h2=HX.items.screenHtml();
      var S2=HX.items.ensure(G);
      var it2=null;for(var z=0;z<S2.bag.length;z++){if(S2.bag[z].iid===it.iid){it2=S2.bag[z];break;}}
      return {bought:true,hid:hid,live:!!r.house.live,
        sumBefore:h0.indexOf('宅院 <b>1')>=0&&h0.indexOf('陈列 0/3')>=0,
        dispOk:!!rr.ok,at:atDisp,sumAfter:h1.indexOf('陈列 1/3')>=0,
        soldOk:!!sold.ok,atAfter:it2?(it2.at||''):'gone',dispKept:!!(it2&&it2.disp),
        sumGone:h2.indexOf('宅院')<0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 买房→物件：全款落一套 120 平，物件页认宅给 3 位（0/3）；陈设落进新房转 1/3；卖房后陈设收回住处、摘要不再挂宅院",
    !!buy && !buy.err && buy.bought && buy.live && buy.sumBefore && buy.dispOk && buy.at === buy.hid && buy.sumAfter
    && buy.soldOk && buy.atAfter === "home" && buy.dispKept && buy.sumGone, buy);

  /* 6) 出行↔拜访：人到了异地，当地的人立刻进得了名单、登得了门（位置决定名单） */
  const loc = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G);
      var ns=(G.world.npcs||[]).filter(function(x){return x.alive!==false;});
      var target=null,where=null;
      for(var i=0;i<ns.length;i++){var w=HX.visit.whereOf(ns[i]);if(w&&w.k&&w.city&&!(w.k===T.loc.k&&w.city===T.loc.city)){target=ns[i];where=w;break;}}
      if(!target)return {err:'找不到异地的人'};
      var L0=HX.visit.roster(G).filter(function(x){return x.id===target.id;})[0];
      var sameBefore=!!(L0&&L0.same);
      T.loc={k:where.k,city:where.city};
      var L1=HX.visit.roster(G).filter(function(x){return x.id===target.id;})[0];
      var sameAfter=!!(L1&&L1.same);
      G.energy=90;G.screen='visit';try{HX.visit.book(G,target.id);}catch(e){}
      var got=false,tried=0,lastMsg='';
      for(var k=0;k<16&&!got;k++){G.energy=90;G.screen='visit';var r=HX.visit.meet(G,target.id);tried++;lastMsg=r.err||'';if(r.ok)got=true;if(G.talk)HX.talk.end();}

      return {sameBefore:sameBefore,sameAfter:sameAfter,got:got,at:where.k+'|'+where.city,tried:tried,lastMsg:lastMsg};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 出行→拜访：人在异地时对方标不同城；人一到，同城立起来并登得成门",
    !!loc && !loc.err && loc.sameBefore === false && loc.sameAfter === true && loc.got, loc);

  /* 6b) 生活层长跑：连走 36 个月，人情往来逐月推进、NPC 家中物件按月重算，账不胀不丢 */
  const life = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      var ns=(G.world.npcs||[]).filter(function(x){return x.alive!==false;}).slice(0,5);
      var months=0,ticks=0,okN=0,maxLog=0,maxTr=0;
      var ym0=fin(G.year,1)*12+fin(G.month,1);
      for(var m=0;m<36;m++){
        G.month=fin(G.month,1)+1;if(G.month>12){G.month=1;G.year=fin(G.year,1)+1;}
        var before=S.transfers.length;
        var made=HX.items.transfersTick(G);
        if(made>0)ticks++;
        if(S.transfers.length<before)return {err:'往来记录少了'};
        ns.forEach(function(n){var rec=HX.items.npcItems(G,n);if(rec&&rec.ym===fin(G.year,1)*12+fin(G.month,1))okN++;});
        if(S.log.length>maxLog)maxLog=S.log.length;
        if(S.transfers.length>maxTr)maxTr=S.transfers.length;
        months++;
      }
      var ym1=fin(G.year,1)*12+fin(G.month,1);
      return {months:months,ticks:ticks,npcOk:okN>=months,
        logCap:S.log.length<=120,trCap:S.transfers.length<=40,maxLog:maxLog,maxTr:maxTr,
        advanced:ym1-ym0===36};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 生活层 36 个月：人情往来逐月推进、NPC 家中物件按月重算、流水与往来有上限",
    !!life && !life.err && life.months === 36 && life.ticks >= 30 && life.npcOk && life.logCap && life.trCap && life.advanced, life);

  /* 7) 390 宽：带宅院摘要的背包页不横溢 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 300));
  const mob = await page.eval(`(function(){
    try{
      document.getElementById('app').innerHTML=HX.items.screenHtml();
      return {over:document.documentElement.scrollWidth-window.innerWidth,
        sum:document.querySelectorAll('.iy-sum').length};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  chk("CHAIN 390 宽：背包页连同宅院摘要一行行折下去，不横溢",
    !!mob && !mob.err && mob.over <= 0 && mob.sum >= 2, mob);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  chk("ERRORS 全程无脚本异常", errs.length === 0, { pageErrors: errs.slice(0, 3) });

  console.log("SUMMARY: " + (10 - bad) + "/10 passed");
}