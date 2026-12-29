// probe-p1-visitgift.mjs —— 1.0.5：带礼登门（花自己的钱换门好进、对方记情）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r = await page.eval(`(function(){
    try{
      window.confirm=function(){return true;};
      startGame("county",515007,"P06");
      G.screen="visit";
      var h=HX.visit.screenHtml();
      var out={ui:/actMeetGift/.test(h)};
      var list=HX.visit.roster(G).filter(function(x){return x.same;});
      out.sameN=list.length;
      if(!list.length)return out;
      /* 选一个肯见的人：把交情拉满，尽量保证门进得去 */
      var pick=null;
      for(var i=0;i<list.length&&!pick;i++){
        var n=list[i].n; if(n.alive===false)continue;
        var rl=getRel(n.id); rl.like=100; rl.trust=100; rl.known=100;
        if(list[i].free||list[i].appt){pick=list[i];}
      }
      if(!pick){ pick=list[0]; HX.visit.book(G,pick.id); }
      out.pick=pick.id;
      /* 1. 钱不够：明确报错，不扣精力、不涨交情 */
      var W=HX.wealth.ensure(G);
      var saveD=W.demand,saveC=W.cash;
      W.demand=0;W.cash=0;
      var e0=G.energy,rl0=getRel(pick.id),lk0=rl0.like,fv0=rl0.favor;
      var r1=HX.visit.meet(G,pick.id,{gift:true});
      out.poor={ok:r1.ok,err:r1.err||"",enSame:G.energy===e0,likeSame:rl0.like===lk0,favSame:rl0.favor===fv0};
      W.demand=500;W.cash=0;
      /* 2. 带礼登门：扣 120、精力 -5、记情 +2/+1、次数 +1 */
      G.screen="visit";
      var s0=HX.visit.ensure(G).n,e1=G.energy,d1=W.demand;
      var okMeet=null;
      for(var k=0;k<6&&!okMeet;k++){
        if(k>0){ try{HX.talk.close?HX.talk.close(G):null;}catch(eC){} try{closeScreen();}catch(eS){} G.screen="visit"; }
        if(k>0&&list[k]){ pick=list[k]; rl0=getRel(pick.id); rl0.like=100;rl0.trust=100;rl0.known=100; if(!list[k].free&&!list[k].appt)HX.visit.book(G,pick.id); }
        var r2=HX.visit.meet(G,pick.id,{gift:true});
        if(r2.ok)okMeet={id:pick.id,en:G.energy,d:W.demand,s:HX.visit.ensure(G).n,like:getRel(pick.id).like,fav:getRel(pick.id).favor};
      }
      out.gift=okMeet?{ok:true,spent:Math.round((d1-okMeet.d)*100)/100,enDrop:e1-okMeet.en,nInc:okMeet.s-s0,like:okMeet.like,fav:okMeet.fav,log:/薄礼/.test((G.log||[]).map(function(x){return x.t||x.text||"";}).join("|"))}:{ok:false};
      /* 3. 无礼登门：不扣这 120 */
      try{closeScreen();}catch(eS2){}
      G.screen="visit";
      var d2=W.demand,s2=HX.visit.ensure(G).n,noGift=null;
      var pick2=list.filter(function(x){return x.id!==pick.id;})[0]||pick;
      var rl2=getRel(pick2.id); rl2.like=100;rl2.trust=100;rl2.known=100;
      if(!pick2.free&&!pick2.appt)try{HX.visit.book(G,pick2.id);}catch(eB){}
      var eN=G.energy;
      var r3=HX.visit.meet(G,pick2.id);
      out.noGift={ok:r3.ok,spent:Math.round((d2-W.demand)*100)/100,enDrop:eN-G.energy};
      return out;
    }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,300)};}
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/4"); return; }
  ok("VG-1 拜访页同城行有「带礼」入口（actMeetGift）", r.ui === true, { ui: r.ui, sameN: r.sameN });
  ok("VG-2 钱不够备礼时明确报错，不扣精力也不涨交情", !!r.poor && r.poor.ok === false && /薄礼/.test(r.poor.err) && r.poor.enSame && r.poor.likeSame && r.poor.favSame, r.poor);
  ok("VG-3 带礼登门成功：扣 ¥120、精力 -5、次数 +1、对方记情", !!r.gift && r.gift.ok && r.gift.spent === 120 && r.gift.enDrop === 5 && r.gift.nInc === 1 && r.gift.like === 100 && r.gift.fav >= 1 && r.gift.log === true, r.gift);
  ok("VG-4 无礼登门不扣这份礼钱", !!r.noGift && r.noGift.spent === 0 && r.noGift.enDrop === 5, r.noGift);
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return r;
}
