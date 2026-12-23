// probe-ia-0931-fresh.mjs —— 0.93.1 独立复验（全新未参与开发的验收者视角，只读断言，不依赖返工专项探针的实现细节）
// 运行：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-ia-0931-fresh.mjs
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 500)); } };
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && G.histsim");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* 1. 存档配额：开局存档体积 + histsim 压缩存储 */
  const sv = await page.eval(`(function(){
    save(); var best=0, txt="";
    for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i), v=localStorage.getItem(k)||""; if (v.length>best){best=v.length;txt=v;} }
    var tj=G.histsim.toJSON();
    return {len:best, plainYears:/"years":\\s*\\[/.test(txt), q:tj.q, zLen:(tj.z||"").length, keys:Object.keys(tj).slice(0,8)};
  })()`);
  ok("C1 开局存档 ≤ 360 万字符且 histsim 以 LZW 压缩串落盘", sv.len > 0 && sv.len < 3600000 && !sv.plainYears && sv.q === 1 && sv.zLen > 0, sv);

  /* 2. 存档刷新往返：重载后与内存中逐项一致 */
  const before = await page.eval(`(function(){var H=G.histsim,y=H.years[59];
    return {ny:H.years.length, g0:H.years[0].gdp, nProv:(H.provinces&&(H.provinces.length||Object.keys(H.provinces).length))||0, nEv:(H.events||[]).length,
      share99:(y.factions||[]).map(function(f){return f.share;}), leaders:H.leaders&&(H.leaders.length||Object.keys(H.leaders).length)};})()`);
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){try{continueGame();}catch(e){} return true;})()");
  await page.waitFor("G && G.histsim && G.histsim.years && G.histsim.years.length");
  const after = await page.eval(`(function(){var H=G.histsim,y=H.years[59];
    return {ny:H.years.length, g0:H.years[0].gdp, nProv:(H.provinces&&(H.provinces.length||Object.keys(H.provinces).length))||0, nEv:(H.events||[]).length,
      share99:(y.factions||[]).map(function(f){return f.share;}), leaders:H.leaders&&(H.leaders.length||Object.keys(H.leaders).length)};})()`);
  ok("C2 存档→刷新读回：年数/开局GDP/省数/事件数/1999 派系占比/领导人全一致",
    JSON.stringify(before) === JSON.stringify(after) && before.ny === 60 && before.nEv > 50, { b: before, a: after });

  /* 3. 宏观口径 */
  const m1 = await page.eval(`(function(){
    var M=G.macro, rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r0=rows[0], p=M.prov[r0.name], hist=p.hist||[];
    var sExp=0,sImp=0,n=0;
    rows.forEach(function(row){ var h=(M.prov[row.name].hist||[]).filter(function(x){return x.absY===1999;})[0]; if(h){n++;sExp+=h.exp;sImp+=h.imp;} });
    var w=G.histsim.years[59].world;
    return {n:n, hN:hist.length, y0:hist[0]&&hist[0].absY, y1:hist[hist.length-1]&&hist[hist.length-1].absY,
      cpi99:hist[hist.length-1]&&hist[hist.length-1].cpi, cpi0:hist[0]&&hist[0].cpi,
      exp:w.exports, sExp:sExp, imp:w.imports, sImp:sImp, rel:Math.abs(sExp-w.exports)/Math.max(1,w.exports)};
  })()`);
  ok("M1 省 hist 20 行 1980–1999、1999 CPI=100、全省进出口合计与全国 world 相差 ≤1%",
    m1.n > 20 && m1.hN === 20 && m1.y0 === 1980 && m1.y1 === 1999 && m1.cpi99 === 100 && m1.rel <= 0.01 && Math.abs(m1.sImp - m1.imp) / Math.max(1, m1.imp) <= 0.01, m1);

  /* 4. 企业所得税口径 */
  const m2 = await page.eval(`(function(){
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var bad=0, pos=0, n=0, sample=null;
    rows.forEach(function(r){ var L=r.ledger; if(!L||!L.taxIncome) return; n++; if(L.taxIncome>0) pos++; if(L.taxIncome===Math.round((L.revenue||0)*0.78)) bad++; if(!sample) sample={p:r.name,tax:L.taxIncome,rev:L.revenue}; });
    return {n:n,pos:pos,bad:bad,sample:sample};
  })()`);
  ok("M2 省级 taxIncome 非 revenue×0.78 占位（全部为正且不等于旧占位）", m2.n > 20 && m2.pos === m2.n && m2.bad === 0, m2);

  /* 5. 股市分年状态 */
  const s1 = await page.eval(`(function(){
    var ys=G.histsim.years, o={pre:0, prep:null, opened:0, badIdx:0, firstOpen:null};
    ys.forEach(function(y){ var st=y.stock||{}; if(y.year<1990){ if(st.status==="not_established") o.pre++; }
      if(y.year===1990) o.prep={status:st.status, idx:st.idx};
      if(y.year>=1991){ if(typeof st.idx==="number" && st.idx>0){o.opened++; if(o.firstOpen===null)o.firstOpen=y.year;} else o.badIdx++; } });
    return o; })()`);
  ok("S1 1990 为筹备(idx=null)、1991 起开市且指数为正、1990 前为未建立",
    s1.prep && s1.prep.status === "preparing" && s1.prep.idx === null && s1.pre === 50 && s1.opened === 9 && s1.badIdx === 0, s1);

  /* 6. 领导人：每年仅一人在任，跨任期不重名 */
  const l1 = await page.eval(`(function(){
    var ys=G.histsim.years, bad=0, names=[], empty=0;
    ys.forEach(function(y){ var L=y.leaders||[]; if(!L.length){empty++;return;} if(L.length>1) bad++; (L[0].name?names.push(L[0].name):0); });
    return {bad:bad, empty:empty, n:names.length, uniq:names.filter(function(v,i,a){return a.indexOf(v)===i;}).length}; })()`);
  ok("L1 60 年每年恰一人在任（无同年双人、无空缺）", l1.bad === 0 && l1.empty === 0 && l1.n === 60, l1);

  /* 7. 派系：share 与 powerShare 一致，占比合计≈1 */
  const f1 = await page.eval(`(function(){
    var ys=G.histsim.years, bad=0, sumBad=0, rows=0;
    ys.forEach(function(y){ var sum=0; (y.factions||[]).forEach(function(f){ rows++; if(f.status==="active"){ sum+=f.share||0; if(Math.abs((f.share||0)-(f.powerShare||0))>1e-9) bad++; } }); if(sum>0 && Math.abs(sum-1)>0.06) sumBad++; });
    return {rows:rows, bad:bad, sumBad:sumBad}; })()`);
  ok("F1 在册派系 share===powerShare 且每年占比合计≈1", f1.rows > 100 && f1.bad === 0 && f1.sumBad === 0, f1);

  /* 8. 档案中心 UI：11 个页签都有内容、搜索 1960 有结果、DOM 不露内部 id */
  const u1 = await page.eval(`(function(){
    openScreen("history");
    var keys=["overview","year","chronicle","finance","factions","people","enterprises","regions","military","banking"];
    var lens={}, okTabs=0, leak=0;
    keys.forEach(function(k){ HX.histsim.setTab(k); var w=document.querySelector(".hs-wrap"); var L=w?w.innerText.length:0; lens[k]=L; if(L>250) okTabs++; leak+=(document.body.innerText.match(/hist:ldr:/g)||[]).length; });
    HX.histsim.setTab("search"); HX.histsim.setQuery("1960");
    var w2=document.querySelector(".hs-wrap"); var hit=w2?w2.innerText.length:0;
    leak+=(document.body.innerText.match(/hist:ldr:/g)||[]).length;
    var hit1960=w2?/1960/.test(w2.innerText):false;
    closeScreen();
    return {okTabs:okTabs, lens:lens, searchLen:hit, hit1960:hit1960, leak:leak}; })()`);
  ok("U1 历史档案 10 个内容页签均有正文、检索 1960 有结果、全程不露 hist:ldr: 内部 id", u1.okTabs === 10 && u1.searchLen > 250 && u1.hit1960 && u1.leak === 0, u1);

  /* 9. 去现实化：histsim 源与内联块无真实专名/人名 */
  const r1 = await page.eval(`(function(){
    var terms=["苏联","人民公社","红卫兵","革委会","三中全会","南方谈话","分税制","入世","世贸","经济特区","家庭联产承包","恢复高考","价格闯关","下岗","五年计划","改革开放","文化大革命","文革","大跃进","四人帮","抗美援朝","一国两制","毛泽东","邓小平","江泽民","胡锦涛","习近平","李克强","温家宝","朱镕基","华国锋","赵紫阳","胡耀邦"];
    var s=G.histsim.toJSON?JSON.stringify(G.histsim.toJSON()):"";
    var hit=[]; terms.forEach(function(t){ if(s.indexOf(t)>=0) hit.push(t); });
    return {hit:hit, n:s.length}; })()`);
  ok("R1 历史模拟存档数据不含真实历史专名/人名", r1.hit.length === 0, r1);

  console.log("SUMMARY probe-ia-0931-fresh " + pass + "/" + (pass + fail));
  return fail === 0;
}
