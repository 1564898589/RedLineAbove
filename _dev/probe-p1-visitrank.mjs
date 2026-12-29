// 1.0.6 拜访托人办事按位子来：对方高你两级，一句「争取支持」落进同一本账（信任/政绩/财政）；平级下级只应个声
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (n, c, x) => { if (c) { pass++; console.log("PASS " + n); } else { fail++; console.log("FAIL " + n + " :: " + JSON.stringify(x).slice(0, 700)); } };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');return true;})()`);
  await page.waitFor("G && window.HX && HX.talk && HX.visit");
  await page.eval("(function(){G.queue=[];document.querySelectorAll('.overlay').forEach(function(e){e.remove();});document.body.classList.remove('modal-lock');G.rank=3;return true;})()");

  const R = await page.eval(`(function(){
    try{
      var ns=(G.world.npcs||[]).filter(function(n){return n&&n.alive!==false&&!n.hist;});
      function rkOf(n){ try{return fin(npcRankFine(n),0);}catch(e){return 0;} }
      var high=ns.filter(function(n){return rkOf(n)>=5;}), low=ns.filter(function(n){return rkOf(n)<=2;});
      function prep(n){ var r=getRel(n.id); r.like=100; r.trust=100; r.known=100; r.fear=0; }
      function tryTopic(n,topic,tone){
        prep(n); G.energy=100; G.talk=null; G.screen='visit';
        var s0=fin(G.stats.trust,0), a0=fin(G.stats.achievement,0), f0=fin(G.local.finance,0), c0=fin(G.stats.competence,0);
        var st=HX.talk.start(G,n.id,{via:'visit'}); if(!st.ok)return {err:st.err};
        var r=HX.talk.say(topic,tone||'soft');
        var out={ok:r.ok,tier:r.tier,tags:r.tags||[],err:r.err||'',
          dt:Math.round((fin(G.stats.trust,0)-s0)*10)/10, da:Math.round((fin(G.stats.achievement,0)-a0)*10)/10,
          df:Math.round((fin(G.local.finance,0)-f0)*10)/10, dc:Math.round((fin(G.stats.competence,0)-c0)*10)/10,
          log:(G.log||[]).map(function(x){return x.t||x.text||'';}).join('|')};
        G.talk=null; G.screen=null;
        return out;
      }
      /* 1. 上级（高两级以上）应下「争取支持」：tags 带「顶你跑半年」，信任/政绩真涨 */
      var hi=null;
      for(var i=0;i<high.length&&!hi;i++){
        for(var t=0;t<2&&!hi;t++){
          var r=tryTopic(high[i],'support',t?'blunt':'soft');
          if(r.ok&&(r.tier==='win'||r.tier==='ok')&&r.tags.join('|').indexOf('顶你跑半年')>=0)hi={who:high[i].name,rk:rkOf(high[i]),r:r};
        }
      }
      /* 2. 上级应下「求助」：tags 带「打了招呼」，政绩/财政涨 */
      var hh=null;
      for(var i2=0;i2<high.length&&!hh;i2++){
        for(var t2=0;t2<2&&!hh;t2++){
          var r2=tryTopic(high[i2],'help',t2?'blunt':'soft');
          if(r2.ok&&(r2.tier==='win'||r2.tier==='ok')&&r2.tags.join('|').indexOf('打了招呼')>=0)hh={who:high[i2].name,rk:rkOf(high[i2]),r:r2};
        }
      }
      /* 3. 平级/下级应下「争取支持」：不带「顶你跑半年」，政绩不涨 */
      var lo=null;
      for(var j=0;j<low.length&&!lo;j++){
        for(var t3=0;t3<2&&!lo;t3++){
          var r3=tryTopic(low[j],'support',t3?'blunt':'soft');
          if(r3.ok&&(r3.tier==='win'||r3.tier==='ok'))lo={who:low[j].name,rk:rkOf(low[j]),r:r3};
        }
      }
      return {hi:hi,hh:hh,lo:lo,highN:high.length,lowN:low.length};
    }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}
  })()`);

  ok("VK-1 上级（高两级以上）应下「争取支持」：话里记「一句话顶你跑半年」，信任与政绩落进同一本账",
    !!R && !R.err && !!R.hi && R.hi.r.dt > 0 && R.hi.r.da > 0 && /顶你跑半年/.test(R.hi.r.tags.join("|")) && /应下了你的事/.test(R.hi.r.log), R && (R.hi || R));
  ok("VK-2 上级应下「求助」：话里记「打了招呼」，政绩或财政真涨",
    !!R && !R.err && !!R.hh && (R.hh.r.da >= 1 || R.hh.r.df >= 1) && /打了招呼/.test(R.hh.r.tags.join("|")), R && (R.hh || R));
  ok("VK-3 平级/下级应下「争取支持」：只应个声，不带「顶你跑半年」，政绩不涨",
    !!R && !R.err && !!R.lo && R.lo.r.da === 0 && !/顶你跑半年/.test(R.lo.r.tags.join("|")), R && (R.lo || R));

  console.log("SUMMARY visitrank pass=" + pass + " fail=" + fail);
}
