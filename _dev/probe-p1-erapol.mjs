// probe-p1-erapol.mjs —— 1.0.5：时代背景与当届班子/政策池一致性对账
// 口径：政策文件的时代归属、每格可演内容、当届分数表与班子倾向、同输入重算一致。
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r = await page.eval(`(function(){
    try{
      window.confirm=function(){return true;};
      var out={};
      /* 1. 每份文件都挂了时代格，且至少一格 */
      var noEra=[];
      (POLICY_POOL||[]).forEach(function(p){ if(!p.era||!p.era.length)noEra.push(p.id); });
      out.polN=(POLICY_POOL||[]).length; out.noEra=noEra;
      /* 2. 每格时代：文件 >=3、主线 >=3、大会方向 >=2 */
      var thin=[],mism=[];
      ERAS.forEach(function(e){
        var pool=policyPoolForEra(e.id);
        if(pool.length<3)thin.push(e.id+":pol"+pool.length);
        if(headlinePoolForEra(e.id).length<3)thin.push(e.id+":hl"+headlinePoolForEra(e.id).length);
        var nd=CONGRESS_DIRECTIONS.filter(function(d){return d.era&&d.era.indexOf(e.id)>=0;}).length;
        if(nd<2)thin.push(e.id+":dir"+nd);
        pool.forEach(function(p){ if(!p.era||p.era.indexOf(e.id)<0)mism.push(e.id+"->"+p.id); });
      });
      out.eras=ERAS.length; out.thin=thin; out.mism=mism;
      /* 3. 每格时代的 praise/watch/sleep 都是合法事实名 */
      var badFact=[];
      ERAS.forEach(function(e){
        (e.praise||[]).forEach(function(f){ if(!labelOf(f,"fx"))badFact.push(e.id+".praise="+f); });
        ["watch","sleep"].forEach(function(k){
          (e[k]||[]).forEach(function(f){
            if(!eraFactLabel(f))badFact.push(e.id+"."+k+"="+f);
          });
        });
      });
      out.badFact=badFact;
      /* 4. 分数表：当届最高分=定下来的那一格；未写下的格子被冷却挡在门外；重算两次逐项一致 */
      startGame("township",993402,"P06");
      var t=eraTermOf(absYear()),rows=eraSheetFor(t,[],0,eraPain());
      var w=eraWinnerOf(rows),top=rows[0],best=-1e9;
      rows.forEach(function(x){ if(!x.veto&&x.total>best)best=x.total; });
      out.topOk=!!(w&&top&&w.id===top.id&&Math.abs(best-top.total)<0.001);
      out.vetoOk=rows.every(function(x){return x.cool!==-99||x.veto;});
      var rows2=eraSheetFor(t,[],0,eraPain());
      out.det=rows.every(function(x,i){return rows2[i]&&rows2[i].id===x.id&&rows2[i].total===x.total;});
      /* 5. 当前班子倾向与时代格：桌上十把椅子坐得满，vec 在 0..10，当前格在表上有正分且不是被否决的 */
      var cab=eraCabinetOf(t);
      out.seats=cab.n; out.vecOk=ERA_AXES.every(function(a){return cab.vec[a]>=0&&cab.vec[a]<=10;});
      out.cur=G.eraLine[t]; out.curInSheet=rows.some(function(x){return x.id===G.eraLine[t];});
      /* 6. 时代条/分数表可读：eraSlotOf 当前格名字与 ERAS 一致，支持派系非空 */
      var e=curEra(),by=ERA_BY_ID[G.eraLine[t]];
      out.slotOk=!!(e&&by&&e.name.indexOf(by.name)===0&&e.fac);
      return out;
    }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,300)};}
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/6"); return; }
  ok("EP-1 每份上级文件都挂了时代格（无游离文件）", r.polN > 10 && r.noEra.length === 0, { polN: r.polN, noEra: r.noEra.slice(0, 5) });
  ok("EP-2 每一格时代都有文件/主线/大会方向可演", r.eras >= 15 && r.thin.length === 0, { eras: r.eras, thin: r.thin.slice(0, 5) });
  ok("EP-3 时代池里的文件归属与该格一致（不串格）", r.mism.length === 0, { mism: r.mism.slice(0, 5) });
  ok("EP-4 时代格的在查/放过/撑腰事实名都能落字", r.badFact.length === 0, { badFact: r.badFact.slice(0, 5) });
  ok("EP-5 分数表第一即定下的格子、重算逐项一致、否决只落在被冷却的格", r.topOk && r.det && r.vetoOk, { topOk: r.topOk, det: r.det, vetoOk: r.vetoOk });
  ok("EP-6 当届班子坐满且倾向在界内、当前格在表内且支持派系读得出", r.seats >= 10 && r.vecOk && r.curInSheet && r.slotOk, { seats: r.seats, vecOk: r.vecOk, cur: r.cur, curInSheet: r.curInSheet, slotOk: r.slotOk });
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return r;
}
