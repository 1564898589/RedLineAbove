const BASE = process.env.HX_BASE;
export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const out = await page.eval(`(async function(){
    var elog=[],dec=[];
    var _sd=simElectDrive;
    simElectDrive=function(){
      var st=G.elect&&G.elect.st;
      if(st&&st.phase==='campaign'){
        if(!st.elder&&G.stats.trust>=BAL.electElderTrustCost+8)try{electElder();}catch(e){}
        if(!st.media)try{electMedia();}catch(e){}
        if(!st.promise&&G.stats.integrity>=60)try{electPromise();}catch(e){}
      }
      return _sd();
    };
    var _ev=electVote;
    electVote=function(){
      var r=_ev.apply(this,arguments);
      try{var st=G.elect&&G.elect.st,res=st&&st.result;
        if(res)elog.push({y:G.year,age:G.age,t:st.target,score:st.score,sup:res.sup,total:res.total,rate:Math.round(res.rate*100),need:Math.round(res.need*100),pass:res.pass});}catch(e){}
      return r;
    };
    var _pd=planDecision;
    planDecision=function(appr){
      var r=_pd.apply(this,arguments);
      try{if(G.rank>=11||r.action==='elect'||r.action==='promote')dec.push({y:G.year,age:G.age,rank:G.rank,ten:G.tenure,appr:appr,act:r.action,why:(r.why||'').slice(0,30),cap:r.audit&&r.audit.cap,eff:r.audit&&r.audit.eff,tr:Math.round(G.stats.trust),int:Math.round(G.stats.integrity),peers:Math.round(G.stats.peers),pd:r.action==='top'?'top':undefined});}catch(e){}
      return r;
    };
    var res=[];
    var seeds=[777001,777002,777003,777004,777005,777006];
    for(var i=0;i<seeds.length;i++){
      elog.length=0;dec.length=0;
      var rep=null,err=null;
      try{rep=debugSimulateYears(46,{persona:'climber',origin:'student',home:'P06',seed:seeds[i]});}
      catch(e){err=String(e&&e.message||e);}
      if(!rep){res.push({seed:seeds[i],err:err});continue;}
      res.push({seed:seeds[i],rank:rep.rankEnd,age:rep.last&&rep.last.age,ended:rep.ended,endedReason:(rep.endedReason||'').slice(0,40),
        last:{ach:Math.round(rep.last.achievement),tr:Math.round(rep.last.trust),int:Math.round(rep.last.integrity),comp:Math.round(rep.last.competence),peers:Math.round(rep.last.peers)},
        hist:(rep.rows||[]).filter(function(r){return r.rank>=10;}).map(function(r){return r.y+':'+r.rank+':'+r.age;}),
        elog:elog.slice(), dec:dec.slice(-14)});
    }
    return res;
  })()`);
  for (const r of out) console.log(JSON.stringify(r));
  return true;
}
