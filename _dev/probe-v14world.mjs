// V14 P2e / V15 M6 配套：百年世界长跑验收
// 每年推进无异常 / 全国宏观逐年可读 / 省级账本与企业池 / 国际列国 /
// 市县榜名次合法 / 存档 JSON 往返 / 全量数值有限 / 性能
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const R = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("township",515103,"P06");
      simDrainUi();
      var t0=Date.now(), errs=[], samples=[], numBad=[];
      var C0=HX.intlSim.C.length;
      function fin(v){ return typeof v==="number"&&isFinite(v); }
      function walk(o,tag){
        var n=0;
        Object.keys(o||{}).forEach(function(k){
          if(n>=3)return;
          if(typeof o[k]==="number"&&!isFinite(o[k])){numBad.push(tag+"."+k);n++;}
        });
      }
      function snap(){
        var M=G.macro||{}, N=M.nation||{};
        var rows=(G.juris&&G.juris.prov&&G.juris.prov.list)||[];
        var provs=rows.filter(function(x){return x&&!x.isNation;});
        var ents=provs.reduce(function(s,x){return s+((x.enterprises||[]).length);},0);
        var cs=HX.intlSim.C;
        return {y:G.year, ay:absYear(), gdp:N.gdp, cpi:N.cpi, inflation:N.inflation, unemp:N.unemployment,
          trade:N.tradeBalance,
          provGdp:provs.reduce(function(s,x){return s+(fin(x.gdp)?x.gdp:0);},0),
          provPop:provs.reduce(function(s,x){return s+(fin(x.pop)?x.pop:0);},0),
          rows:rows.length, provs:provs.length, ents:ents, intl:cs.length,
          intlBad:cs.filter(function(c){return !(c&&fin(c.gdp)&&c.gdp>0&&fin(c.pop)&&c.pop>0
            &&fin(c.mil)&&c.mil>=0&&c.mil<=100&&fin(c.tech)&&c.tech>=0&&c.tech<=100);}).length,
          rankBad:G.juris.city.list.filter(function(e){return e&&(!fin(e.total)||!(e.rank>=1&&e.rank<=G.juris.city.list.length));}).length
        };
      }
      for(var i=0;i<100;i++){
        try{
          G.month=12; G.year++; G.age++;
          livingTickYear(); yearEnd();
          G.queue.length=0;
        }catch(e){errs.push(String((e&&e.message)||e).slice(0,140));}
        if(i===0||(i+1)%10===0)samples.push(snap());
      }
      var ms=Date.now()-t0, ay=absYear();
      var M=G.macro||{}, N=M.nation||{};
      var rows=(G.juris&&G.juris.prov&&G.juris.prov.list)||[];
      var provs=rows.filter(function(x){return x&&!x.isNation;});
      /* 存档往返：宏观、属地账 JSON 一圈原样回来 */
      var snapJ={macro:G.macro,juris:G.juris};
      var trip=JSON.parse(JSON.stringify(snapJ));
      var g2=(trip.macro&&trip.macro.nation)||{};
      var tripSame=(g2.gdp===N.gdp&&g2.cpi===N.cpi&&trip.juris.prov.list.length===rows.length);
      walk(N,"nation"); walk(M.corp,"corp");
      provs.forEach(function(x){walk(x,"prov."+x.name); (x.enterprises||[]).slice(0,3).forEach(function(e){walk(e,"ent");});});
      HX.intlSim.C.slice(0,6).forEach(function(c){walk(c,"intl."+c.id);});
      var final=snap();
      return {errs:errs.length?errs.slice(0,3):0, ms:ms, yy:G.year, samples:samples,
        intl0:C0, intl1:HX.intlSim.C.length, final:final, tripSame:tripSame, numBad:numBad.slice(0,8)};
    });
  })()`);

  ok("① 一百年逐年推进无异常", R.errs === 0 && R.yy >= 101, { errs: R.errs, yy: R.yy });
  const S = R.samples || [];
  const nationOk = S.length >= 10 && S.every(s => isFinite(s.gdp) && s.gdp > 0 && isFinite(s.cpi) && s.cpi > 0
    && isFinite(s.provGdp) && s.provGdp > 0 && isFinite(s.provPop) && s.provPop > 0);
  ok("② 全国与省级账本逐年可读", nationOk, S.map(s => [s.y, Math.round(s.gdp), Math.round(s.cpi), Math.round(s.provPop)]));
  const inflOk = S.every(s => isFinite(s.inflation) && s.inflation > -20 && s.inflation < 60
    && isFinite(s.unemp) && s.unemp >= 0 && s.unemp < 40 && isFinite(s.trade));
  const growthOk = S.every((s, i) => i === 0 || (() => {
    const yrs = s.y - S[i - 1].y;
    const g = Math.pow(s.gdp / S[i - 1].gdp, 1 / yrs) - 1;
    return isFinite(g) && g > -0.15 && g < 0.3;
  })());
  ok("③ 物价、失业与增速不越界", inflOk && growthOk, S.map(s => [s.y, s.inflation, s.unemp]));
  const provOk = S.every(s => s.provs === 32 && s.rows >= 33 && s.ents >= 100);
  ok("④ 三十二省账本与企业池在册", provOk, S.map(s => [s.y, s.rows, s.provs, s.ents]));
  const intlOk = S.every(s => s.intl === R.intl0 && s.intlBad === 0) && R.intl1 === R.intl0 && R.intl0 >= 30;
  ok("⑤ 国际列国数值有限且在界内", intlOk, { n: R.intl0, final: R.intl1, bad: S.map(s => s.intlBad) });
  ok("⑥ 地市榜名次合法", S.every(s => s.rankBad === 0), S.map(s => [s.y, s.rankBad]));
  ok("⑦ 全量数值无 NaN", R.numBad.length === 0, R.numBad);
  ok("⑧ 存档 JSON 往返一致", R.tripSame === true, { gdp: R.final.gdp, trip: R.tripSame });
  ok("⑨ 一百年耗时", R.ms < 120000, { ms: R.ms });

  console.log(out.join("\n"));
  console.log("末态：国民生产总值 " + Math.round(R.final.gdp) + " · 省级人口 " + Math.round(R.final.provPop)
    + " · 物价指数 " + R.final.cpi + " · 通胀 " + R.final.inflation + " · 企业 " + R.final.ents);
  const fails = out.filter(l => l.startsWith("FAIL")).length;
  console.log(fails ? "V14WORLD FAIL: " + fails : "V14WORLD ALL OK · " + out.length + " 项");
  if (fails) process.exitCode = 1;
}