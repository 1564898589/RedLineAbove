// probe-p1-aging.mjs —— 0.93.171 第二阶段 P1：人口年龄结构向干部/家庭样本池与市县传导
// 用法：node _dev/cdp.mjs _dev/probe-p1-aging.mjs
let bad = 0, pass = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
}
const SUMMARY = () => console.log("SUMMARY " + pass + "/" + (pass + bad));

export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov && window.HX && HX.popStruct && HX.hh && HX.cityPop");
  await page.waitFor("typeof makePerson==='function' && typeof RNG==='function'");

  // AG-1 无人口台账时退回原基准（开局世界生成序列不变）
  const A1 = await page.eval(`(function(){try{
    var had = G.popStruct; G.popStruct = null;
    var cs = HX.popStruct.cadreShift();
    var hf = HX.popStruct.hhFactors('某省');
    var cst = HX.popStruct.cityStruct('east', '某市');
    var p0 = makePerson(new RNG(4242), { id:'t1', tier:'county', title:'科员', name:'测试甲' });
    G.popStruct = had;
    return { cs: cs, pChild: hf.pChild, pElder: hf.pElder, head: hf.headShift, medK: hf.medK, eduK: hf.eduK, cst: cst, age: p0.age };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-1 无人口台账：干部偏移=0、家庭样本因子=原基准(0.75/0.45/0)、市县折算返回空",
    !A1.err && A1.cs === 0 && Math.abs(A1.pChild - 0.75) < 1e-9 && Math.abs(A1.pElder - 0.45) < 1e-9
      && A1.head === 0 && Math.abs(A1.medK - 1) < 1e-9 && Math.abs(A1.eduK - 1) < 1e-9 && A1.cst === null, A1);

  // AG-2 首年台账后：因子由本省 old65/young14 推出
  const A2 = await page.eval(`(function(){try{
    HX.popStruct.yearTick(G);
    var P = G.popStruct, ks = Object.keys(P.prov);
    var name = ks[0], st = P.prov[name], hf = HX.popStruct.hhFactors(name);
    var expShift = HX.popStruct.ageShiftOf(st.old65);
    return { old65: st.old65, young14: st.young14, natOld: P.nat.old65, cs: HX.popStruct.cadreShift(),
      head: hf.headShift, expShift: expShift, pChild: hf.pChild, pElder: hf.pElder, medK: hf.medK, eduK: hf.eduK,
      expChild: Math.max(0.35, Math.min(0.92, 0.75 * st.young14 / 22.9)), expElder: Math.max(0.12, Math.min(0.9, 0.45 * st.old65 / 6.98)) };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-2 首年台账后：干部偏移与家庭因子由本省/全国 65+、少儿占比折算一致",
    !A2.err && A2.cs === HX_A2(A2, 'cs') && A2.head === A2.expShift && Math.abs(A2.pChild - A2.expChild) < 1e-9
      && Math.abs(A2.pElder - A2.expElder) < 1e-9 && A2.medK >= 0.6 && A2.medK <= 2.4, A2);

  // AG-3 老龄化情景：干部自动年龄整体上移、层级封顶、显式年龄不动
  const A3 = await page.eval(`(function(){try{
    var keep = G.popStruct;
    function ageWith(old65, young14, opt){
      G.popStruct = { v:1, y:1, prov:{}, nat:{ old65: old65, young14: young14 } };
      var r = new RNG(777001);
      return makePerson(r, opt);
    }
    var baseOpt = { id:'t2', tier:'county', title:'科员', name:'测试乙' };
    var b = ageWith(6.98, 22.9, baseOpt).age;
    var a = ageWith(30, 12, baseOpt).age;
    var st = ageWith(30, 12, { id:'t3', tier:'state', title:'副省长', name:'测试丙' }).age;
    var stB = ageWith(6.98, 22.9, { id:'t3', tier:'state', title:'副省长', name:'测试丙' }).age;
    var fix = ageWith(30, 12, { id:'t4', tier:'county', title:'科员', name:'测试丁', age: 29 }).age;
    var mid = ageWith(18, 18, baseOpt).age;
    G.popStruct = keep;
    return { b: b, a: a, d: a - b, st: st, stB: stB, std: st - stB, fix: fix, mid: mid, midD: mid - b,
      csHi: HX.popStruct.ageShiftOf(30), csMid: HX.popStruct.ageShiftOf(18), csBase: HX.popStruct.ageShiftOf(6.98) };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-3 老龄化情景：新晋干部自动年龄上移（县级 +5 封顶 / 省级 +3 封顶）、显式年龄不动、偏移随 65+ 单调",
    !A3.err && A3.d === 5 && A3.std === 3 && A3.fix === 29 && A3.midD >= 2 && A3.midD <= A3.d
      && A3.csBase === 0 && A3.csMid === 3 && A3.csHi === 5, A3);

  // AG-4 家庭样本池：老龄化省老人同住率升高、少儿同住率下降；同种子同结构逐字确定
  const A4 = await page.eval(`(function(){try{
    var keepPS = G.popStruct, keepHh = G.hh;
    function run(old65, young14){
      G.popStruct = { v:1, y:1, prov:{}, nat:{ old65: old65, young14: young14, c: HX.popStruct.INIT_C } };
      G.hh = null;
      var H = HX.hh.ensure(G), rows = G.juris.prov.list.filter(function(e){ return !e.isNation; });
      var child = 0, elder = 0, tot = 0, headSum = 0;
      rows.forEach(function(row){
        var pack = H.prov[row.name]; if (!pack || !pack.samples) return;
        pack.samples.forEach(function(h){
          tot++;
          if (h.members.some(function(m){ return m.role === '子女'; })) child++;
          if (h.members.some(function(m){ return m.role === '老人'; })) elder++;
          headSum += h.members[0].age;
        });
      });
      return { tot: tot, child: child / tot, elder: elder / tot, head: headSum / tot, snap: JSON.stringify(H.prov[rows[0].name].samples) };
    }
    var y0 = run(6.98, 22.9);
    var old = run(30, 12);
    var old2 = run(30, 12);
    var mid = run(10, 20);
    G.popStruct = keepPS; G.hh = keepHh;
    return { y0: y0, old: old, old2: old2, mid: mid, same: old.snap === old2.snap };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-4 家庭样本池：老龄化省老人同住率明显升高、少儿同住率明显下降、户主年龄上移，同种子逐字确定",
    !A4.err && A4.same && A4.y0.tot >= 150 && A4.old.elder > A4.y0.elder + 0.25 && A4.old.child < A4.y0.child - 0.25
      && A4.mid.elder > A4.y0.elder && A4.mid.elder < A4.old.elder && A4.old.head > A4.y0.head + 3,
    A4.err ? A4 : { y0: { c: A4.y0.child, e: A4.y0.elder, h: A4.y0.head }, old: { c: A4.old.child, e: A4.old.elder, h: A4.old.head }, mid: { e: A4.mid.elder }, same: A4.same });

  // AG-5 家庭年结：医疗负担增速随老龄化放大、教育负担增速随少儿占比回落
  const A5 = await page.eval(`(function(){try{
    var keepPS = G.popStruct, keepHh = G.hh, keepYear = G.year;
    function oneYear(old65, young14){
      G.popStruct = { v:1, y:1, prov:{}, nat:{ old65: old65, young14: young14, c: HX.popStruct.INIT_C } };
      G.hh = null; HX.hh.ensure(G);
      G.year = keepYear + 1; G.hh.lastYear = 0;
      var before = {};
      Object.keys(G.hh.prov).forEach(function(pn){ before[pn] = G.hh.prov[pn].samples.map(function(h){ return [h.medBurden, h.eduBurden]; }); });
      HX.hh.yearTick(G, []);
      var mR = [], eR = [];
      Object.keys(G.hh.prov).forEach(function(pn){
        G.hh.prov[pn].samples.forEach(function(h, i){
          var b = before[pn][i];
          if (b[0] > 0) mR.push(h.medBurden / b[0]);
          if (b[1] > 0) eR.push(h.eduBurden / b[1]);
        });
      });
      function avg(a){ return a.reduce(function(x,y){return x+y;},0) / Math.max(1, a.length); }
      return { m: avg(mR), e: avg(eR), n: mR.length };
    }
    var y0 = oneYear(6.98, 22.9);
    var old = oneYear(30, 12);
    G.popStruct = keepPS; G.hh = keepHh; G.year = keepYear;
    return { y0: y0, old: old };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-5 家庭年结：老龄化省医疗负担年增速≈基准 2.4 倍、少儿减少省教育负担年增速回落，两组家庭数一致",
    !A5.err && A5.y0.n >= 100 && A5.y0.n === A5.old.n
      && (A5.old.m - 1) > (A5.y0.m - 1) * 1.7 && (A5.old.m - 1) < (A5.y0.m - 1) * 3.0
      && (A5.old.e - 1) < (A5.y0.e - 1) * 0.8 && (A5.old.e - 1) > (A5.y0.e - 1) * 0.3,
    A5);

  // AG-6 市县折算：按省 18 组结构 + 净迁移偏斜，合计守恒、流入市偏年轻
  const A6 = await page.eval(`(function(){try{
    HX.cityPop.yearTick(G);
    var regs = MAP_REGIONS || [], best = null;
    for (var i = 0; i < regs.length; i++) {
      var k = regs[i].k, cs = liveCitiesOf(k) || [];
      if (cs.length < 3) continue;
      var arr = cs.map(function(c){ var s = HX.popStruct.cityStruct(k, c.n); return s ? { n: c.n, rel: s.rel, old: s.old65, work: s.workShare, sum: s.c.reduce(function(x,y){return x+y;},0), young: s.young14, med: s.medAge } : null; }).filter(Boolean);
      if (arr.length < 3) continue;
      arr.sort(function(a,b){ return b.rel - a.rel; });
      var hi = arr[0], lo = arr[arr.length - 1];
      if (!best || (hi.rel - lo.rel) > (best.hi.rel - best.lo.rel)) best = { k: k, hi: hi, lo: lo, all: arr };
    }
    return best ? { k: best.k, hi: best.hi, lo: best.lo, n: best.all.length,
      sumMin: Math.min.apply(null, best.all.map(function(x){return x.sum;})),
      sumMax: Math.max.apply(null, best.all.map(function(x){return x.sum;})) } : { none: 1 };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-6 市县折算：各市年龄结构合计≈100，净流入居首市比净流出市更年轻（65+ 更低、劳动年龄占比更高）",
    !A6.err && !A6.none && A6.hi.rel > 0.05 && A6.lo.rel < -0.05 && A6.hi.old < A6.lo.old - 0.3
      && A6.hi.work > A6.lo.work && Math.abs(A6.sumMin - 100) < 0.05 && Math.abs(A6.sumMax - 100) < 0.05, A6);

  // AG-7 地图屏城市人口表渲染「65岁+（折算）」列且逐市有值
  const A7 = await page.eval(`(function(){try{
    var k = MAP_REGIONS.filter(function(p){ return (citiesOfProvince(p.k)||[]).length > 5; })[3].k;
    G.screen = 'map'; render(); mapPick(k); render();
    var t = document.body.innerText, trs = document.querySelectorAll('.cp-tb tbody tr').length;
    var cells = document.querySelectorAll('.cp-tb tbody tr td:nth-child(5)').length;
    var vals = Array.prototype.map.call(document.querySelectorAll('.cp-tb tbody tr td:nth-child(5)'), function(td){ return String(td.textContent || '').trim(); });
    var okVals = vals.filter(function(v){ return v.charAt(v.length - 1) === '%' && isFinite(parseFloat(v)) && parseFloat(v) > 0; }).length;
    return { hasCol: t.indexOf('65岁+（折算）') >= 0, hasHead: t.indexOf('今年净迁移') >= 0 && t.indexOf('常住人口（万人）') >= 0,
      hasHelp: t.indexOf('全省常住人口总量不变') >= 0, rows: trs, cells: cells, okVals: okVals, want: liveCitiesOf(k).length, v0: vals[0], v1: vals[1] };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-7 地图屏城市人口表新增「65岁+（折算）」列，行数不变且逐市均为百分数",
    !A7.err && A7.hasCol && A7.hasHead && A7.hasHelp && A7.rows === A7.want && A7.cells === A7.want && A7.okVals === A7.want, A7);

  // AG-8 存档往返：人口结构台账与家庭样本均完整保留
  const A8 = await page.eval(`(function(){try{
    var ps = JSON.stringify(G.popStruct), hh = JSON.stringify(G.hh);
    manualSave(); G = null; location.hash = '#/start'; continueGame();
    var same = JSON.stringify(G.popStruct) === ps && JSON.stringify(G.hh) === hh;
    return { same: same, psN: Object.keys(G.popStruct.prov).length, hhN: Object.keys(G.hh.prov).length };
  }catch(e){return {err:String(e)};}})()`);
  ok("AG-8 存档往返后人口结构台账与家庭样本逐字一致", !A8.err && A8.same && A8.psN >= 10 && A8.hhN >= 10, A8);

  ok("AG-9 全程无脚本异常", page.errors.length === 0, page.errors.slice(0, 2));
  SUMMARY();
}
function HX_A2(A2, k) { return Math.max(0, Math.min(5, Math.round((A2.natOld - 6.98) / 4))); }
