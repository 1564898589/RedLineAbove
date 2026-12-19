const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const res = await page.eval(`(function(){
    var ev=[];
    var oPD=planDecision;
    planDecision=function(appr){
      var d=oPD.apply(this,arguments);
      if(G.rank>=11)ev.push({y:G.year,age:G.age,rank:G.rank,tenure:G.tenure,appr:Math.round(appr),action:d.action,why:d.why||"",trB:d.trBlocked,nm:d.noNominate,au:d.audit?{eff:d.audit.eff,need:d.audit.need,cap:d.audit.cap,af:d.audit.apprFloor,tf:d.audit.trustFloor,if:d.audit.integFloor,over:d.audit.overAge,why:d.audit.why}:null});
      return d;
    };
    var r=debugSimulateYears(46,{persona:"climber",origin:"student",seed:777007,home:"P06"});
    return {rank:r.rankEnd,ev:ev};
  })()`);
  console.log(JSON.stringify(res,null,1));
}
