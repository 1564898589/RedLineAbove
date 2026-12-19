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
    var _ce=checkEnding;
    checkEnding=function(){
      try{
        if(G&&G.rank>=11&&G.rank<14&&G.tenure>=BAL.termAskTenure){
          var w=exitWindow();
          if(w&&w.renew)renewTerm();
        }
      }catch(e){}
      return _ce.apply(this,arguments);
    };
    var _ev=electVote;
    electVote=function(){
      var r=_ev.apply(this,arguments);
      try{var st=G.elect&&G.elect.st,res=st&&st.result;
        if(res)elog.push({y:G.year,age:G.age,t:st.target,score:st.score,rate:Math.round(res.rate*100),need:Math.round(res.need*100),pass:res.pass});}catch(e){}
      return r;
    };
    function run(persona,origin,seed){
      elog.length=0;
      var rep=null,err=null;
      try{rep=debugSimulateYears(46,{persona:persona,origin:origin,home:'P06',seed:seed});}
      catch(e){err=String(e&&e.message||e);}
      if(!rep)return {persona:persona,seed:seed,err:err};
      return {persona:persona,seed:seed,rank:rep.rankEnd,age:rep.last&&rep.last.age,ended:rep.ended,why:(rep.endedReason||'').slice(0,24),
        peers0:rep.rows&&Math.round(rep.rows[0].peers),peersMin:rep.rows&&Math.round(Math.min.apply(null,rep.rows.map(function(r){return r.peers;}))),
        peersMax:rep.rows&&Math.round(Math.max.apply(null,rep.rows.map(function(r){return r.peers;}))),
        elog:elog.slice()};
    }
    var res=[];
    var seeds=[777001,777002,777003,777004,777005,777006,777007,777008];
    for(var i=0;i<seeds.length;i++)res.push(run('climber','student',seeds[i]));
    return res;
  })()`);
  for (const r of out) console.log(JSON.stringify(r));
  return true;
}
