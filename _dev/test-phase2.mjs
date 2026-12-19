// 阶段2：多辖区独立性 / 国家级汇总 / 省际隔离 / 可复现
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d){ results.push({n, ok, d:d||""}); console.log((ok?"PASS ":"FAIL ")+n+(d?"  :: "+d:"")); }

export default async function(page){
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");

  // 1) 结构：10 省 + 全国行
  const provN = await page.eval("G.juris.prov.list.filter(e=>!e.isNation).length");
  const hasNat = await page.eval("!!G.juris.prov.list.find(e=>e.isNation)");
  rec("省级榜 32 省 + 全国行", provN===32 && hasNat, "prov="+provN+" nat="+hasNat);

  // 2) 全国 = Σ省（容差 <0.1%）
  const sumCheck = await page.eval(`(function(){var b=G.juris.prov,nat=b.list.find(e=>e.isNation);var s=0;b.list.forEach(e=>{if(!e.isNation)s+=e.gdp;});return {sum:Math.round(s*10)/10,nat:nat.gdp,rel:Math.abs(s-nat.gdp)/Math.max(nat.gdp,1)};})()`);
  rec("全国 GDP = Σ省 (<0.1%)", sumCheck.rel < 0.001, JSON.stringify(sumCheck));

  // 3) 快照各省 dims/gdp，推进 36 个月，验证独立漂移
  const before = await page.eval("JSON.stringify(G.juris.prov.list.filter(e=>!e.isNation).map(e=>({name:e.name,gdp:e.gdp,eco:e.dims.economy})))");
  await page.eval(`(async()=>{ window.confirm=function(){return true;}; for(var i=0;i<36;i++){ if(G.ended)break; // 推进一年
      (function(){var g=0;while(G.queue.length&&g<200){g++;var h=G.queue[0];try{
        if(h.tip)closeTip();else if(h.event){var hh=G.queue[0];var gg=choiceGates(hh.event),ci=0;for(var k=0;k<hh.event.choices.length;k++){if(!gg[k]){ci=k;break;}}if(hh._done)choose(ci);else{choose(ci);if(G.queue[0]===hh&&hh.event&&hh._done)choose(ci);}}
        else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.endMonthConfirm)confirmEndMonth(true);else if(h.personResult)closePersonResult();else G.queue.shift();}catch(e){G.queue.shift();}}})();
      if(G.pendingBudget&&G.month===1){var b=G.budget||(openBudget(),G.budget);BUDGET_ITEMS.forEach(function(it){var cur=b.items[it.k]||0;if(cur<2){try{budAdj(it.k,2-cur);}catch(e){}}});if(!b.applied)confirmBudget();closeBudget();}
      if(!G.ended){ advanceMonth(); } } return true; })()`);
  const after = await page.eval("JSON.stringify(G.juris.prov.list.filter(e=>!e.isNation).map(e=>({name:e.name,gdp:e.gdp,eco:e.dims.economy})))");
  const B = JSON.parse(before), A = JSON.parse(after);
  let moved = 0, sameDir = 0;
  const ecoDeltas = [];
  for (let i=0;i<B.length;i++){ const dg = A[i].gdp - B[i].gdp; ecoDeltas.push(A[i].eco - B[i].eco); if (Math.abs(dg)>0.01) moved++; }
  const pos = ecoDeltas.filter(d=>d>0.3).length, neg = ecoDeltas.filter(d=>d<-0.3).length;
  rec("推进后多省 GDP 独立变化", moved >= 7, "moved="+moved+"/"+B.length);
  rec("各省 dims 非同向齐步(有增有减)", pos>0 && neg>0, "eco↑"+pos+" ↓"+neg);

  // 4) 推进后汇总仍一致
  const sum2 = await page.eval(`(function(){var b=G.juris.prov,nat=b.list.find(e=>e.isNation);var s=0;b.list.forEach(e=>{if(!e.isNation)s+=e.gdp;});return {rel:Math.abs(s-nat.gdp)/Math.max(nat.gdp,1)};})()`);
  rec("推进后全国 = Σ省", sum2.rel < 0.001, "rel="+sum2.rel);

  // 5) 省际隔离：把江澜省 finance 打到 10，推进一年，他省 finance 不受直接影响
  const iso = await page.eval(`(function(){
    var b=G.juris.prov.list.filter(e=>!e.isNation);
    var target=b.find(e=>/江澜/.test(e.name))||b[0];
    var others=b.filter(e=>e!==target);
    var beforeOthers=others.map(e=>e.dims.finance);
    // 直接制造该省财政危机
    target.dims.finance=8;
    // 推进一个 rankUpdate（一年）
    rankUpdate([]);
    var afterTarget=target.dims.finance;
    var afterOthers=others.map(e=>e.dims.finance);
    // 他省只应受各自主官漂移影响（正常 ±几），不应因 target 崩盘而集体崩
    var bigDrop=0;
    for(var i=0;i<others.length;i++){ if(beforeOthers[i]-afterOthers[i] > 12) bigDrop++; }
    return {target:target.name, afterTarget, bigDrop, othersN:others.length};
  })()`);
  rec("某省财政崩盘不外溢他省", iso.bigDrop===0, JSON.stringify(iso));

  // 6) 同种子可复现：两次同种子开局，推进同步数后各省 gdp 一致
  async function runSeed(seed){
    await page.eval("localStorage.clear()");
    await page.goto(BASE);
    await page.waitFor("document.querySelector('.start')");
    await page.eval(`startGame('county', ${seed}, 'jianglan')`);
    await page.waitFor("G && G.juris");
    await page.eval(`(function(){ window.confirm=function(){return true;}; for(var y=1;y<=3;y++){ rankUpdate([]); } return true; })()`);
    return await page.eval("JSON.stringify(G.juris.prov.list.filter(e=>!e.isNation).map(e=>Math.round(e.gdp*10)/10))");
  }
  const s1 = await runSeed(424242);
  const s2 = await runSeed(424242);
  rec("同种子可复现(省 GDP 逐字节一致)", s1===s2, s1===s2?"identical":(s1+" vs "+s2));

  const fails = results.filter(r=>!r.ok).length;
  console.log(`\nSUMMARY: ${results.length-fails}/${results.length}`);
  if(fails) process.exitCode = 1;
}
