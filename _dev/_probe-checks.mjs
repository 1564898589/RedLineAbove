const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};pickBg('urban','rural');pickBg('econ','poor');pickBg('res','none');pickBg('env','plain');pickBg('edu','zhongzhuan');pickBg('major','human');_originPick='township';_traitPick='';_secPick='';startGame('township',777001,'P06');G.queue=[];G.energy=80;render();return 1})()");
  await page.waitFor("G && G.juris"); 
  const res = await page.eval(`(async function(){
    return await new Promise(function(resolve){
      var r=debugRunAll(function(){});
      var fails=[];
      (r.rows||[]).forEach(function(x){if(!x.ok)fails.push({where:"row",label:x.label,rank:x.rank,detail:x.detail,flags:x.flags});});
      Object.keys(r).forEach(function(k){
        var v=r[k];
        if(v&&typeof v==="object"&&typeof v.ok==="boolean"&&!v.ok&&k!=="rows")fails.push({where:k,label:v.label||v.name||k,flags:v.flags||v.issues||v.detail||""});
      });
      resolve({ok:r.ok,rows:(r.rows||[]).length,fails:fails, electInt:r.electInt, electRe:r.electRe, electSteps:r.electSteps&&{ok:r.electSteps.ok,flags:r.electSteps.flags}, topHov:r.topHov&&{ok:r.topHov.ok,flags:r.topHov.flags}, replay:r.replay&&{ok:r.replay.ok,forced:r.replay.forced,flags:r.replay.flags,notes:r.replay.notes}});
    });
  })()`);
  console.log(JSON.stringify(res,null,1));
}
