// 出门在外（HX.travel 旅途事件 + 到站歇脚）：事件必落且合法、熟人到账、晚点多扣、住宿一月一次、页面不横溢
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

  /* A. 每趟都结算一件事：种类合法，非「无事」的带一句正文，十二趟里不止一种 */
  const a = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G), out=[], kinds={};
      var provs=['P01','P02','P03','P16','P20','P26'];
      for(var i=0;i<12;i++){
        var k=provs[i%provs.length], cap=(regionByKey(k)||{}).cap;
        if(!cap||(T.loc.k===k&&T.loc.city===cap))continue;
        G.energy=95;G.queue=[];G.screen='travel';
        var r=HX.travel.depart(G,k,cap,'hsr');
        if(!r.ok){out.push({i:i,err:r.err});continue;}
        var t=HX.travel.ensure(G).trips[0];
        out.push({ev:t.ev||'',evt:t.evt||''});
        kinds[t.ev||'?']=1;
      }
      var valid=out.every(function(x){return !x.err&&['friend','news','late','none'].indexOf(x.ev)>=0&&(x.ev==='none'||!!x.evt);});
      return {n:out.length,valid:valid,kinds:Object.keys(kinds),sample:out.slice(0,4)};
    }catch(e){return {err:e.message};}
  })()`);
  ok("十二趟出行每趟都记一件事：种类合法、非「无事」带正文、不止一种",
    !!a && !a.err && a.n === 12 && a.valid && a.kinds.length >= 2, a);

  /* B. 碰见熟人：关系各涨 1，记忆里留下同车一句 */
  const b = await page.eval(`(function(){
    try{
      (G.world.npcs||[]).forEach(function(x){if(x.alive!==false){var r=getRel(x.id);r.known=90;r.like=40;}});
      var T=HX.travel.ensure(G), got=null;
      for(var i=0;i<40&&!got;i++){
        var k=['P01','P02','P03','P16'][i%4], cap=(regionByKey(k)||{}).cap;
        if(!cap)continue;
        var snap={};
        (G.world.npcs||[]).forEach(function(x){if(x.alive!==false){var r=getRel(x.id);snap[x.id]={like:fin(r.like,0),known:fin(r.known,0)};}});
        G.month=1+(i%12);G.energy=95;G.queue=[];G.screen='travel';
        if(T.loc.k===k&&T.loc.city===cap){T.loc={k:'P06',city:(regionByKey('P06')||{}).cap||T.loc.city};}
        var r=HX.travel.depart(G,k,cap,'hsr');
        if(!r.ok)continue;
        var t=HX.travel.ensure(G).trips[0];
        if(t.ev!=='friend')continue;
        var who=null;
        (G.world.npcs||[]).forEach(function(x){
          if(who)return;var q=snap[x.id];if(!q)return;
          var n2=getRel(x.id);
          if(fin(n2.like,0)===q.like+1&&fin(n2.known,0)===q.known+1)who=x;
        });
        var mem=who?((who.mem||[]).map(function(m){return m.text;}).join('|')):'';
        got={i:i,who:who?who.name:'',evt:t.evt||'',likeOk:!!who,mem:/车上碰见/.test(mem)};
      }
      return got||{none:true};
    }catch(e){return {err:e.message};}
  })()`);
  ok("碰见熟人：两边关系各涨 1，人物记忆里留下同车一句，行程写出人名",
    !!b && !b.err && !b.none && b.likeOk && b.mem && b.evt, b);

  /* C. 车晚点：这趟多扣 2 点精力（共 8），行程记晚点一句 */
  const c = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G), got=null;
      for(var i=0;i<60&&!got;i++){
        var k=['P02','P03','P16','P20','P26'][i%5], cap=(regionByKey(k)||{}).cap;
        if(!cap)continue;
        if(T.loc.k===k&&T.loc.city===cap){T.loc={k:'P01',city:(regionByKey('P01')||{}).cap||T.loc.city};}
        G.month=1+(i%12);G.energy=90;G.queue=[];G.screen='travel';
        var e0=G.energy;
        var r=HX.travel.depart(G,k,cap,'hsr');
        if(!r.ok)continue;
        var t=HX.travel.ensure(G).trips[0];
        if(t.ev==='late')got={de:G.energy-e0,evt:t.evt||''};
      }
      return got||{none:true};
    }catch(e){return {err:e.message};}
  })()`);
  ok("车晚点：这一趟共扣 8 点精力，行程记晚点",
    !!c && !c.err && !c.none && c.de === -8 && /耽搁/.test(c.evt || ''), c);

  /* D. 到站歇脚：扣钱回精力；一个月只歇一次；在家歇不了、满精力不歇、钱不够报得明白 */
  const d = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G), home=HX.travel.homeLoc(G);
      var far=(regionByKey('P16')||{}).cap?{k:'P16',city:regionByKey('P16').cap}:null;
      if(!far)return {err:'找不到外省'};
      T.loc=far;
      var W=HX.wealth._state();W.cash=5000;W.demand=0;
      G.energy=50;
      var e0=G.energy,c0=W.cash;
      var r1=HX.travel.stay(G,'guest');
      var pay1=c0-HX.wealth._state().cash;
      var r2=HX.travel.stay(G,'guest');
      var T2=HX.travel.ensure(G);
      T2.stayYm=0;T2.loc=home;
      var r3=HX.travel.stay(G,'guest');
      T2.loc=far;T2.stayYm=0;G.energy=100;
      var r4=HX.travel.stay(G,'guest');
      G.energy=40;T2.stayYm=0;
      var W2=HX.wealth._state();W2.cash=0;W2.demand=0;
      var r5=HX.travel.stay(G,'guest');
      return {r1:r1.ok,gain:r1.gained,pay:pay1,
        r2err:r2.err||'',r3err:r3.err||'',r4err:r4.err||'',r5err:r5.err||''};
    }catch(e){return {err:e.message};}
  })()`);
  ok("到站歇脚：招待所扣 25 回 8；同月再歇被拦；在家、满精力、钱不够都报得明白",
    !!d && !d.err && d.r1 && d.gain === 8 && d.pay === 25
    && /已经歇过/.test(d.r2err) && /家里/.test(d.r3err) && /满着/.test(d.r4err) && d.r5err.length > 0, d);

  /* E. 翻月又能歇：宾馆扣 90 回 18 */
  const e = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G);
      var far=(regionByKey('P16')||{}).cap?{k:'P16',city:regionByKey('P16').cap}:null;
      T.loc=far;G.energy=40;
      G.month=fin(G.month,1)+1;if(G.month>12){G.month=1;G.year=fin(G.year,1)+1;}
      var W=HX.wealth._state();W.cash=5000;W.demand=0;
      var c0=W.cash;
      var r=HX.travel.stay(G,'hotel');
      return {ok:r.ok,err:r.err||'',gain:r.gained,pay:c0-HX.wealth._state().cash};
    }catch(e){return {err:e.message};}
  })()`);
  ok("翻月再歇：宾馆扣 90 回 18",
    !!e && !e.err && e.ok && e.gain === 18 && e.pay === 90, e);

  /* F. 页面：行程写出事件、在外有歇脚按钮；390 宽不横溢；全程无脚本异常 */
  const f = await page.eval(`(function(){
    try{
      var T=HX.travel.ensure(G);
      var far=(regionByKey('P16')||{}).cap?{k:'P16',city:regionByKey('P16').cap}:null;
      T.loc=far;T.stayYm=0;
      var h=HX.travel.screenHtml();
      return {stay:/在外歇脚/.test(h)&&/招待所/.test(h)&&/宾馆/.test(h),
        ev:/碰见|听来一耳朵|耽搁/.test(h)};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 300));
  const m = await page.eval(`(function(){
    try{
      document.getElementById('app').innerHTML=HX.travel.screenHtml();
      return {over:document.documentElement.scrollWidth-window.innerWidth};
    }catch(e){return {err:e.message};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("页面：在外有歇脚按钮、行程记着事件；390 宽不横溢；全程无脚本异常",
    !!f && !f.err && f.stay && f.ev && !!m && !m.err && m.over <= 0 && errs.length === 0,
    { f, m, pageErrors: errs.slice(0, 3) });

  console.log("SUMMARY: " + (6 - bad) + "/6 passed");
}