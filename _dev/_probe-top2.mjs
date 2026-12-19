const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const res = await page.eval(`(function(){
    var out=[];
    [777001,777002,777003,777004,777005,777006,777007,777008].forEach(function(sd){
      var r40=debugSimulateYears(40,{persona:"climber",origin:"student",seed:sd,home:"P06"});
      var r46=debugSimulateYears(46,{persona:"climber",origin:"student",seed:sd,home:"P06"});
      out.push({seed:sd,y40:{rank:r40.rankEnd,title:r40.last&&r40.last.title,age:r40.last&&r40.last.age,ended:r40.ended,flags:r40.flags,forced:r40.forced},y46:{rank:r46.rankEnd,title:r46.last&&r46.last.title,age:r46.last&&r46.last.age,ended:r46.ended,flags:r46.flags,forced:r46.forced}});
    });
    return out;
  })()`);
  console.log(JSON.stringify(res));
  res.forEach(x=>console.log(x.seed,'40y',x.y40.rank,x.y40.title,x.y40.ended,'age',x.y40.age,'| 46y',x.y46.rank,x.y46.title,x.y46.ended,'age',x.y46.age,'flags',JSON.stringify(x.y40.flags)));
}
