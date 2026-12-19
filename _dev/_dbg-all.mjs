// temp probe: run HX_DEBUG.all and dump per-row verdicts
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("window.HX_DEBUG");
  await page.eval("(function(){startGame('county',515007,'jianglan');return !!(G&&G.juris);})()");
  const out = await page.eval(`new Promise(function(res){
    HX_DEBUG.all(function(res2){
      var A=res2||{};
      var rows=(A.rows||[]).map(function(r){return {ok:!!r.ok,label:r.label,flags:(r.flags||[]).slice(0,4)};});
      var keys=Object.keys(A).filter(function(k){return k!=="rows";});
      var sub={},detail={};
      keys.forEach(function(k){
        var v=A[k];
        if(v&&typeof v==="object"&&"ok" in v){
          sub[k]=v.ok;
          if(!v.ok){
            var d={};
            ["flags","issues","detail","note","problems","findings"].forEach(function(f){
              if(v[f]!==undefined)d[f]=v[f];
            });
            detail[k]=d;
          }
        }
      });
      res({rows:rows,never:(A.events&&A.events.never)||[],sub:sub,detail:detail,
        evOk:A.events&&A.events.ok,repOk:A.repetition&&A.repetition.ok});
    });
  })`);
  console.log("SUB " + JSON.stringify(out.sub));
  console.log("DETAIL " + JSON.stringify(out.detail));
  console.log("EVENT " + JSON.stringify({ ok: out.evOk, never: out.never }));
  const bad = out.rows.filter(r => !r.ok);
  console.log("ROWS " + out.rows.length + " BAD " + black(bad));
  function black(x) { return JSON.stringify(x); }
  console.log("ERRORS " + page.errors.length + (page.errors.length ? " :: " + page.errors.slice(0, 4).join(" | ") : ""));
  return bad.length === 0;
}
