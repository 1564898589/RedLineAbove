const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const res = await page.eval(`(function(){
    var oW=simActWeight; simActWeight=function(p,a){if(a.top)return 6.0;return oW(p,a);};
    var oD=simElectDrive;
    simElectDrive=function(){
      var st=G.elect&&G.elect.st; if(!st){G.screen=null;return;}
      var p=st.phase,nom=st.nom||{};
      if(p==="campaign"){
        for(var i=0;i<st.units.length;i++){var u=st.units[i];
          if(!u.visited&&!u.shut&&st.visits<st.quota&&G.energy>=electVisitCost()){electVisit(i);return;}}
        if(!st.elder&&G.stats.trust>=BAL.electElderTrustCost+8){electElder();return;}
        if(!st.media){electMedia();return;}
        var c=electCount(),need=electNeed(st.cfg);
        if(!st.promise&&c.rate<need+0.06){electPromise();return;}
        electToAddress();return;
      }
      return oD();
    };
    simChoose=function(ev){
      var p=simPersona(),best=0,bv=-1e9;
      var gs=(typeof choiceGates==="function")?choiceGates(ev):[];
      var head=G.queue&&G.queue[0],pol=isPolicyCard(ev);
      ev.choices.forEach(function(c,i){
        if(gs[i])return; if(c.intelOnly&&!(head&&head.intel))return;
        var v=simFxScore(c.fx,p);
        if(c.fact){var sev=c.fact.kind==="severe"?1:c.fact.kind==="major"?0.55:0.3;v-=sev*14*(1-p.riskTol);if(c.fact.kind==="good")v+=6;}
        if(c.to)v-=4; if(c.runKey==="purge.talk.clear")v-=60;
        if(v>bv){bv=v;best=i;}
      });
      choose(best);
    };
    var oS=simStepAction;
    simStepAction=function(){
      if(G.rank>=11&&G.rank<14&&G.tenure>=BAL.termAskTenure){
        var w=exitWindow(); if(w.renew&&G.age<=promoAgeCapFor(G.rank,100)){renewTerm();return true;}
      }
      return oS();
    };
    var evlog=[];
    var oSE=startElection;
    startElection=function(t){
      var hc=(G.facts||[]).filter(function(f){return f.kind==="severe";}).length;
      oSE(t);
      var st=G.elect&&G.elect.st;
      if(st)evlog.push({y:G.year,t:t,phase:"start",hardFacts:hc,severeTitles:(G.facts||[]).filter(function(f){return f.kind==="severe";}).slice(0,4).map(function(f){return f.title;}),score:st.score,peers:Math.round(G.stats.peers),trust:Math.round(G.stats.trust)});
    };
    var oRev=electReviewGo;
    electReviewGo=function(how){var st=G.elect&&G.elect.st;var hc=st&&st.rev?st.rev.hard.length:-1;oRev(how);var st2=G.elect&&G.elect.st;evlog.push({y:G.year,phase:"review",how:how,hard:hc,after:st2&&st2.phase,rej:st2&&st2.rejected});};
    var oF=electFinish;
    electFinish=function(){var st=G.elect&&G.elect.st;evlog.push({y:G.year,phase:"finish",rej:st&&st.phase==="rejected",why:st&&st.rejected,pass:st&&st.result&&st.result.pass,rate:st&&st.result&&Math.round(st.result.rate*100)});return oF();};
    var out=[];
    [777008,777007].forEach(function(sd){
      evlog=[];
      var r=debugSimulateYears(46,{persona:"climber",origin:"student",seed:sd,home:"P06"});
      out.push({seed:sd,rank:r.last.rank,title:r.last.title,ended:r.ended,age:r.last.age,evlog:evlog});
    });
    return out;
  })()`);
  console.log(JSON.stringify(res, null, 1));
}
