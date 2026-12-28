// probe-p1-ageecon.mjs —— 0.93.162 第二阶段 P1：人口抚养比相对项进入省账增速（只做相对差，不动全国潜在增速）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){try{G.observe={on:true};G.ended='retire';}catch(e){}return 1;})()");
  const r = await page.eval(`(function(){
    try {
      HX.worldClock.fastForward(G, 12, { allowEnded: true });
      var out = {};
      out.fn = typeof econGrowth;
      out.hasPS = !!(G.popStruct && G.popStruct.nat && G.popStruct.prov);
      var names = Object.keys((G.popStruct && G.popStruct.prov) || {});
      out.provN = names.length;
      out.bad65 = names.filter(function(n){ var s = G.popStruct.prov[n]; return !(s && s.old65 > 0 && s.young14 > 0 && s.old65 + s.young14 < 90); }).length;
      var nat = G.popStruct.nat;
      out.natOld = nat.old65; out.natYoung = nat.young14;

      var P = G.popStruct;
      var savedNat = { old65: P.nat.old65, young14: P.nat.young14 };
      var testName = names[0] || "测试省";
      var savedProv = P.prov[testName] ? Object.assign({}, P.prov[testName]) : null;
      var r0 = { range: function(){ return 0; } };
      var eBase = { name: testName, gdp: 100000, pop: 1000, dims: { economy: 50 } };
      var pcMean = eBase.gdp / eBase.pop;
      function g(){
        P.nat.old65 = 15; P.nat.young14 = 15;
        return econGrowth(eBase, r0, pcMean);
      }
      // 中性（与全国同抚养比）
      P.prov[testName] = { old65: 15, young14: 15 };
      var gN = g();
      // 高抚养比（老龄化重）
      P.prov[testName] = { old65: 26, young14: 20 };
      var gOld = g();
      // 低抚养比（人口红利）
      P.prov[testName] = { old65: 10, young14: 10 };
      var gYoung = g();
      // 非省份行不受影响
      var eOther = { name: "不存在的辖区", gdp: 100000, pop: 1000, dims: { economy: 50 } };
      var gOther = econGrowth(eOther, r0, pcMean);
      P.prov[testName] = { old65: 26, young14: 20 };
      var gOther2 = econGrowth(eOther, r0, pcMean);

      // 还原
      P.nat.old65 = savedNat.old65; P.nat.young14 = savedNat.young14;
      if (savedProv) P.prov[testName] = savedProv; else delete P.prov[testName];

      out.gN = gN; out.gOld = gOld; out.gYoung = gYoung;
      out.dOld = +(gOld - gN).toFixed(8); out.dYoung = +(gYoung - gN).toFixed(8);
      out.gOther = gOther; out.gOther2 = gOther2;
      out.otherSame = gOther === gOther2;
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/6"); return; }
  ok("AE-1 econGrowth 可用且 popStruct 全国/各省结构就绪", r.fn === "function" && r.hasPS && r.provN >= 5, { fn: r.fn, hasPS: r.hasPS, provN: r.provN });
  ok("AE-2 各省 65+/0–14 占比为正且合计 <90", r.bad65 === 0 && r.natOld > 0 && r.natYoung > 0, { bad65: r.bad65, natOld: r.natOld, natYoung: r.natYoung });
  ok("AE-3 抚养比高于全国的省增速低于中性", r.dOld < 0, { gN: r.gN, gOld: r.gOld, dOld: r.dOld });
  ok("AE-4 抚养比低于全国的省增速高于中性", r.dYoung > 0, { gYoung: r.gYoung, dYoung: r.dYoung });
  ok("AE-5 相对项幅度受控（|Δ| ≤ 0.0004，约 0.04 个百分点）", Math.abs(r.dOld) <= 0.0004 && Math.abs(r.dYoung) <= 0.0004 && Math.abs(r.dOld) < 0.01 && Math.abs(r.dYoung) < 0.01, { dOld: r.dOld, dYoung: r.dYoung });
  ok("AE-6 非省份辖区不受抚养比项影响", r.otherSame === true, { gOther: r.gOther, gOther2: r.gOther2 });

  const d = await page.eval(`(function(){
    try {
      var out = {};
      out.fn = typeof ageDimAdj;
      if (out.fn !== "function") return out;
      var P = G.popStruct;
      var names = Object.keys(P.prov || {});
      var nm = names[0] || "测试省";
      var savedProv = P.prov[nm] ? Object.assign({}, P.prov[nm]) : null;
      var savedNat = { old65: P.nat.old65 };
      P.nat.old65 = 15;
      P.prov[nm] = { old65: 15 };
      var base = ageDimAdj({ name: nm }, "prov");
      P.prov[nm] = { old65: 23 };
      var high = ageDimAdj({ name: nm }, "prov");
      P.prov[nm] = { old65: 7 };
      var low = ageDimAdj({ name: nm }, "prov");
      out.base = base; out.high = high; out.low = low;
      out.city = ageDimAdj({ name: nm }, "city");
      out.nat = ageDimAdj({ name: nm, isNation: true }, "prov");
      out.unknown = ageDimAdj({ name: "不存在的辖区" }, "prov");
      P.nat.old65 = savedNat.old65;
      if (savedProv) P.prov[nm] = savedProv; else delete P.prov[nm];
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  if (d.err) { console.log("FAIL 探针运行(维度) :: " + JSON.stringify(d)); console.log("SUMMARY 0/10"); return; }
  ok("AD-1 ageDimAdj 可用，同全国时民生/财政均为 0", d.fn === "function" && d.base.liv === 0 && d.base.fin === 0, d.base);
  ok("AD-2 老龄化重的省民生与财政被往下拽", d.high.liv < 0 && d.high.fin < 0, d.high);
  ok("AD-3 老龄化轻的省民生与财政略占便宜", d.low.liv > 0 && d.low.fin > 0, d.low);
  ok("AD-4 幅度受控（|liv|≤0.45、|fin|≤0.30），非省/全国行恒 0", Math.abs(d.high.liv) <= 0.45 && Math.abs(d.high.fin) <= 0.30 && Math.abs(d.low.liv) <= 0.45 && Math.abs(d.low.fin) <= 0.30 && d.city.liv === 0 && d.city.fin === 0 && d.nat.liv === 0 && d.unknown.liv === 0, { high: d.high, low: d.low, city: d.city });
  out.forEach(function (s) { console.log(s); });
  console.log("SUMMARY " + out.filter(function (s) { return s.indexOf("PASS ") === 0; }).length + "/" + out.length);
  return r;
}
