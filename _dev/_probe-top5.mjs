const BASE = process.env.HX_BASE;
export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const out = await page.eval(`(async function(){
    var elog=[];
    var _aw=simActWeight;
    simActWeight=function(p,a){
      if(a&&a.top)return Math.max(_aw(p,a), a.once?4.2:3.8);
      return _aw(p,a);
    };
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
    var res=[];
    var seeds=[777001,777002,777003,777004,777005,777006,777007,777008];
    for(var i=0;i<seeds.length;i++){
      elog.length=0;
      var rep=null,err=null;
      try{rep=debugSimulateYears(46,{persona:'climber',origin:'student',home:'P06',seed:seeds[i]});}
      catch(e){err=String(e&&e.message||e);}
      if(!rep){res.push({seed:seeds[i],err:err});continue;}
      res.push({seed:seeds[i],rank:rep.rankEnd,age:rep.last&&rep.last.age,ended:rep.ended,endedReason:(rep.endedReason||'').slice(0,36),
        last:{ach:Math.round(rep.last.achievement),tr:Math.round(rep.last.trust),int:Math.round(rep.last.integrity),peers:Math.round(rep.last.peers)},
        hist:(rep.rows||[]).filter(function(r){return r.rank>=11;}).map(function(r){return r.y+':'+r.rank+':'+r.age;}),
        elog:elog.slice()});
    }
    return res;
  })()`);
  for (const r of out) console.log(JSON.stringify(r));
  return true;
}
