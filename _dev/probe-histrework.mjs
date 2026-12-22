// probe-histrework.mjs —— 0.93.1 独立验收返工专项（存档配额/宏观口径/企业所得税/玩家决策/续跑动态/股市与领导人/档案中心 UI/去现实化）
// 运行：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-histrework.mjs
import { referenceCategories } from "./audit-hist-content.mjs";

const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let fails = 0, pass = 0;
function ok(name, cond, info) {
  if (cond) pass++; else fails++;
  if (!cond) {
    const details = info === undefined ? "" : " · " + JSON.stringify(info).slice(0, 165);
    console.log("FAIL " + name + details);
  }
}
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && G.histsim");
  await page.eval("(function(){ while(G.queue&&G.queue.length) G.queue.shift(); return true; })()");
  const adv = async () => page.eval("(function(){G.month=12;HX.stock.tick(G);G.month=1;G.year++;G.age++;livingTickYear();HX.stock.tick(G);yearEnd();while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* ============ B. 宏观与经济页口径 ============ */
  const b1 = await page.eval(`(function(){
    var H=G.histsim, M=G.macro, rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r0=rows[0], p=M.prov[r0.name], L=r0.ledger;
    var hist=p.hist||[];
    var lastW=H.years[59].world;
    var sumExp=0,sumImp=0; rows.forEach(function(row){var h=M.prov[row.name].hist.find(function(h){return h.absY===1999;}); sumExp+=h.exp;sumImp+=h.imp;});
    return {startYear:G.startYear,cpi:M.nation.cpi, pcpi:p.cpi, realIncome:p.realIncome, nominal:p.nominalResident, ledRes:L.residentIncome, gdpWan:r0.gdp*10000,
      histN:hist.length, y0:hist[0]&&hist[0].absY, y1:hist[hist.length-1]&&hist[hist.length-1].absY, rel0:hist[0]&&hist[0].y, cpi99:hist[hist.length-1]&&hist[hist.length-1].cpi,
      keys:Object.keys(hist[0]||{}), invR:hist[0]&&hist[0].invR, consR:hist[0]&&hist[0].consR, exp:lastW.exports, sumExp:sumExp, imp:lastW.imports, sumImp:sumImp};
  })()`);
  ok("B1 宏观口径：G.macro CPI=100、省 CPI=100；居民总收入为全省万元口径（≥ GDP×0.7，非人均）", b1.cpi === 100 && b1.pcpi === 100 && b1.realIncome === b1.nominal && b1.ledRes === b1.realIncome && b1.realIncome >= b1.gdpWan * 0.69 && b1.realIncome < b1.gdpWan * 3, { cpi: b1.cpi, realIncome: b1.realIncome, nominal: b1.nominal, ledRes: b1.ledRes, gdpWan: b1.gdpWan });
  ok("B2 省 hist 为 1980–1999 真实行：20 行、relY/absY 对位、CPI 回推至 1999=100、进出口按省 share 分摊", b1.histN === 20 && b1.y0 === 1980 && b1.y1 === 1999 && b1.rel0 === 1980 - b1.startYear + 1 && b1.cpi99 === 100 && Math.abs(b1.sumExp - b1.exp) < b1.exp * 0.02 && Math.abs(b1.sumImp - b1.imp) < b1.imp * 0.02 && b1.invR > 0 && b1.invR < 1 && b1.consR > 0 && b1.consR < 1.2, { n: b1.histN, y0: b1.y0, rel0: b1.rel0, cpi99: b1.cpi99, exp: b1.exp, sumExp: b1.sumExp, invR: b1.invR, consR: b1.consR, keys: b1.keys });

  const eco = await page.eval(`(function(){
    openScreen('economy');
    var t=document.querySelector('#app').innerText;
    var me=WORLD.province||'松川省';
    var prow=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===me;})[0];
    var led=prow.ledger, mv=HX.macro.provView(G,me), nv=HX.macro.nationView(G);

    return {txt:t.slice(0, 3000), taxLine:/本年企业所得税/.test(t), cpiLine:/CPI/.test(t), cpi100:nv.cpi, ledTax:led.taxIncome, taxInTxt:t.indexOf(fmtWan(led.taxIncome))>=0, realInTxt:t.indexOf(fmtWan(mv.realIncome))>=0, mvReal:mv.realIncome, mvUnemp:mv.unemployment, realNotPerCap: mv.realIncome > prow.gdp*10000*0.5};
  })()`);
  ok("B3 经济页读取新口径：CPI 以 100 为基期、本年企业所得税/实际收入按万元口径显示且量级正常", eco.taxLine && eco.cpi100 === 100 && eco.taxInTxt && eco.realInTxt && eco.realNotPerCap, { cpi100: eco.cpi100, ledTax: eco.ledTax, mvReal: eco.mvReal, taxInTxt: eco.taxInTxt, realInTxt: eco.realInTxt });
  await page.eval("(function(){closeScreen();return true;})()");

  /* ============ C. 企业所得税口径 ============ */
  const c1 = await page.eval(`(function(){
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var bad=[], natSum=0;
    rows.forEach(function(r){
      var sum=0; (r.enterprises||[]).forEach(function(e){ if(e.status==='active') sum+=(Number(e.tax)||0); });
      natSum+=sum;
      if(Math.abs((r.ledger.taxIncome||0)-sum)>Math.max(1,sum*0.001)) bad.push({n:r.name, led:r.ledger.taxIncome, sum:sum});
    });
    var nrow=G.juris.prov.list.filter(function(x){return x.isNation;})[0];
    return {bad:bad.slice(0,3), badN:bad.length, natLed:nrow&&nrow.ledger?nrow.ledger.taxIncome:null, natSum:natSum, rev:nrow&&nrow.ledger?nrow.ledger.revenue:null};
  })()`);
  ok("C1 ledger.taxIncome = 在营企业实缴税合计（省与全国同口径）", c1.badN === 0 && c1.natLed === c1.natSum && c1.natLed > 0, c1);

  /* ============ A. 存档配额与压缩 ============ */
  const opening = await page.eval(`(function(){
    HX.histsim.setTab("year"); openScreen("history");
    var button=Array.from(document.querySelectorAll(".hs-chip")).find(function(x){return x.textContent.trim()==="2000";});
    if(button) button.click();
    var w=document.querySelector(".hs-wrap"), result=!!button && G.histsim.ui.year===2000 && /尚未落档/.test(w.innerText);
    closeScreen();
    return result;
  })()`);
  ok("F0 开局点击 2000 年档案按钮，显示尚未落档", opening);
  const a1 = await page.eval(`(function(){
    save();
    var raw=JSON.parse(localStorage.getItem(slotKey(curSlot())));
    var hs=raw.histsim||{};
    var total=0; for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i); total+=(localStorage.getItem(k)||"").length;}
    var H=G.histsim, yrs=JSON.stringify(H.years).length, provs=JSON.stringify(H.provinces).length, ents=JSON.stringify(H.enterprises).length;
    return {fail:SAVE_FAIL, slot:(localStorage.getItem(slotKey(curSlot()))||"").length, total:total, z:(hs.z||"").length, q:hs.q, rev:hs.rev, hasYears:!!hs.years, yrs:yrs, provs:provs, ents:ents};
  })()`);
  ok("A1 开局存档压缩落盘：histsim 以 LZW 压缩串存储（无明文 years），总存档明显低于 500 万字符", a1.fail === "" && a1.q === 1 && a1.z > 10000 && !a1.hasYears && a1.total < 4200000, a1);

  const rt = await page.eval(`(function(){
    var H=G.histsim, before=JSON.stringify({y:1940,g:H.years[0],p:H.provinces[Object.keys(H.provinces)[0]][0],e:H.events[0],f:H.factions.dev.history[0],c:H.stock.history[10]});
    var packed=JSON.parse(JSON.stringify(G)).histsim;
    // 直接用模块迁移路径验证解包一致
    var g2={seed:G.seed,startYear:G.startYear,year:G.year,histsim:packed}; HX.histsim.migrate(g2);
    var H2=g2.histsim;
    var after=JSON.stringify({y:1940,g:H2.years[0],p:H2.provinces[Object.keys(H2.provinces)[0]][0],e:H2.events[0],f:H2.factions.dev.history[0],c:H2.stock.history[10]});
    return {same:before===after, z:packed.z.length, hasYears:!!packed.years, evN:H2.events.length, yN:H2.years.length};
  })()`);
  ok("A2 LZW 往返：toJSON 压缩 → migrate 解包后 1940 年/省行/事件/派系/股市逐字一致", rt.same && rt.yN === 60 && rt.evN > 180, rt);

  await adv();
  const a3 = await page.eval(`(function(){
    const H = G.histsim;
    save();
    var raw=JSON.parse(localStorage.getItem(slotKey(curSlot())));
    var total=0; for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i); total+=(localStorage.getItem(k)||"").length;}
    return {fail:SAVE_FAIL, total:total, histsimZ:(raw.histsim&&raw.histsim.z||"").length, last:H.years[H.years.length-1].year, n:H.years.length};
  })()`);
  ok("A3 推进 1 年后写入成功：SAVE_FAIL 为空、总存档 < 450 万字符", a3.fail === "" && a3.total < 4500000 && a3.last === 2000, a3);

  await page.eval("(function(){closeScreen();save();G=null;continueGame();return true;})()");
  await page.waitFor("G && G.histsim && G.world && G.world.npcs");
  const a4 = await page.eval(`(function(){var H=G.histsim;return {yN:H.years.length,last:H.years[H.years.length-1].year, macroYear:G.macro.year, relativeYear:G.year, cpi:G.macro.nation.cpi, npcN:G.world.npcs.length, histN:(G.world.npcs||[]).filter(function(n){return n.hist;}).length, seeded:!!G.stock.histSeeded, evN:H.events.length, rev:H.rev, fail:SAVE_FAIL};})()`);
  ok("A4 刷新读档后 2000 年账本/宏观/历史 NPC/股市标记均保留且不重复", a4.yN === 61 && a4.last === 2000 && a4.macroYear === a4.relativeYear && a4.histN === 80 && a4.seeded && a4.fail === "", a4);

  for (let i = 0; i < 4; i++) await adv();
  const a5 = await page.eval(`(function(){
    const H = G.histsim;
    save();
    var raw=JSON.parse(localStorage.getItem(slotKey(curSlot())));
    var total=0; for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i); total+=(localStorage.getItem(k)||"").length;}
    return {fail:SAVE_FAIL, total:total, last:H.years[H.years.length-1].year, n:H.years.length};
  })()`);
  ok("A5 连续推进到 2004 年：仍可写盘，SAVE_FAIL 为空，总存档受控", a5.fail === "" && a5.total < 4600000 && a5.n === 65, a5);

  await page.eval("(function(){closeScreen();save();G=null;continueGame();return true;})()");
  await page.waitFor("G && G.histsim && G.world && G.world.npcs");
  const a6 = await page.eval(`(function(){var H=G.histsim;return {n:H.years.length,last:H.years[H.years.length-1].year, basisA:H.years.filter(function(y){return y.basis==='A';}).length, macroY:G.macro.year};})()`);
  ok("A6 多年推进后刷新读档：61—65 年账本（含 5 年 A 级实账）完整保留", a6.n === 65 && a6.last === 2004 && a6.basisA === 5, a6);

  /* 用真正的明文对象验证迁移和重新打包。 */
  const a7 = await page.eval(`(function(){
    var H=G.histsim, plain=JSON.parse(JSON.stringify(Object.assign({},H,{toJSON:undefined})));
    var raw=JSON.parse(localStorage.getItem(slotKey(curSlot())));
    raw.histsim=plain; raw.histsim.toJSON=undefined;
    var legacy=JSON.parse(JSON.stringify(raw)); HX.histsim.migrate(legacy);
    var H2=legacy.histsim;
    return {packed:JSON.parse(JSON.stringify(H2)).q === 1, yN:H2.years&&H2.years.length, last:H2.years&&H2.years[H2.years.length-1].year, rev:H2.rev};
  })()`);
  ok("A7 旧式无压缩存档兼容：读档后自动补 toJSON，年份/条数保留", a7.packed && a7.yN === 65 && a7.last === 2004 && a7.rev === 2, a7);

  /* ============ C. 玩家决策归档 ============ */
  const pev0 = await page.eval(`(function(){
    var abs=absYear();
    G.policy.log=G.policy.log||[];
    G.policy.history=[];   // 空数组不得挡住 log
    G.policy.log.push({y:abs, kind:'player', text:'【市长】提请新增《滨河民生教育工程》获准立项，年度预算 8000 万元。'});
    G.policy.history.push({g:G.year, absY:abs, kind:'player', text:'【市长】决定恢复《流域生态治理方案》实施。'});
    return {abs:abs, logN:G.policy.log.length, histN:G.policy.history.length};
  })()`);
  await adv();
  const pev1 = await page.eval(`(function(){
    var H=G.histsim, y=${pev0.abs}, rec=H.years.filter(function(x){return x.year===y;})[0];
    var pevs=H.events.filter(function(e){return e.y===y&&e.pev;});
    return {n:pevs.length, titles:pevs.map(function(e){return e.title;}), imp:pevs.map(function(e){return e.impact;}), recPev:rec&&rec.pev, inRec:rec?rec.events.filter(function(id){return /^pev/.test(id);}).length:0, ledger:H.pevLedger?H.pevLedger.length:0, carry:H.pevCarry?H.pevCarry.from:null};
  })()`);
  ok("C2 玩家决策归档：history 为空数组也读 log，绝对年匹配生成 pev 事件（含影响参数）", pev1.n === 2 && pev1.recPev && pev1.recPev.decisions === 2 && pev1.inRec === 2 && pev1.imp.every(function(x) { return x && x.growth !== undefined && x.fac; }), pev1);

  await adv();
  const pev2 = await page.eval(`(function(){
    var H=G.histsim, last=H.years[H.years.length-1];
    return {y:last.year, carry:last.pev&&last.pev.carryApplied, carryFrom:H.pevCarry&&H.pevCarry.from, sup:last.factions.map(function(f){return {k:f.k,s:f.supportRate};})};
  })()`);
  ok("C3 玩家决策传导到后续年份：次年记录 carryApplied（通胀/派系支持）", pev2.carry && pev2.carry.from === pev0.abs, pev2);

  /* ============ C. tick 续跑字段动态化 ============ */
  const d1 = await page.eval(`(function(){
    var H=G.histsim, ys=H.years.filter(function(y){return y.basis==='A';});
    var out=[];
    ys.forEach(function(y){ out.push({y:y.year, exp:y.world.exports, open:y.world.openness, dep:y.banking.deposits, depG:y.banking.depositGrowth, loanG:y.banking.loanGrowth, bud:y.military.budget, tr:y.military.activeTroops, idx:y.stock&&y.stock.idx, mcap:y.stock&&y.stock.marketCap, listed:y.stock&&y.stock.listed, wBasis:y.world.basis, bMethod:y.banking.method}); });
    var uniq=function(k){ var s={}; out.forEach(function(o){ s[String(o[k])]=1; }); return Object.keys(s).length; };
    return {rows:out, uniqExp:uniq('exp'), uniqDep:uniq('dep'), uniqBud:uniq('bud'), uniqIdx:uniq('idx'), stockNow:G.stock.idx, mcapNow:out[out.length-1].mcap, macroExp:G.macro.nation.exports};
  })()`);
  ok("D1 tick 续跑字段按当年真实状态推导：世界/银行/军事/股市逐年变化且非固定占位", d1.rows.length >= 4 && d1.uniqExp >= 2 && d1.uniqDep >= 2 && d1.uniqBud >= 2 && d1.uniqIdx >= 2 && d1.rows.at(-1).idx === Math.round(d1.stockNow * 10) / 10 && d1.rows.at(-1).exp === d1.macroExp && d1.mcapNow > 0 && d1.rows.every(function(r) { return r.wBasis === "A" && /实账/.test(r.bMethod || ""); }), { uniqExp: d1.uniqExp, uniqDep: d1.uniqDep, uniqBud: d1.uniqBud, uniqIdx: d1.uniqIdx, mcapNow: d1.mcapNow });
  ok("D2 续跑联动写回 G：G.banking/G.military 与最新年账本一致", await page.eval(`(function(){var H=G.histsim, b=H.banking.current, m=H.military.current; return G.banking.deposits===b.deposits && G.banking.loans===b.loans && G.military.budget===m.budget && G.military.activeTroops===m.activeTroops && G.banking.year===b.year;})()`));

  /* ============ C. 股市与领导人 ============ */
  const e1 = await page.eval(`(function(){
    var H=G.histsim, sh=H.stock.history;
    var y90=sh.filter(function(x){return x.year===1990;})[0], y91=sh.filter(function(x){return x.year===1991;})[0], y89=sh.filter(function(x){return x.year===1989;})[0];
    var dz=(H.stock.coList||[]).filter(function(c){return c.id==='DZ01';})[0];
    var dzG=(G.stock.listedYears||[]).filter(function(c){return c.id==='DZ01';})[0];
    var badYears=[], terms=H.leaders.map(function(l){return {n:l.name, f:l.termFrom, t:l.termTo, posts:(l.posts||[]).map(function(p){return [p.from,p.to];})};});
    for(var y=1940;y<=1999;y++){ var r=H.years[y-1940]; if(!r||!r.leaders||r.leaders.length!==1) badYears.push({y:y,n:r&&r.leaders?r.leaders.length:0}); }
    var overlap=[]; for(var i=0;i<terms.length;i++){ if(terms[i].f>terms[i].t) overlap.push(terms[i].n+' 起>止'); for(var j=i+1;j<terms.length;j++){ if(terms[i].f<=terms[j].t&&terms[j].f<=terms[i].t) overlap.push(terms[i].n+'×'+terms[j].n); } }
    return {y89:y89&&y89.status, y90:y90&&{s:y90.status, idx:y90.idx}, y91:y91&&{s:y91.status, idx:y91.idx}, dz:dz&&dz.listed, dzG:dzG&&dzG.listed, badYears:badYears.slice(0,5), badN:badYears.length, overlap:overlap, terms:terms.map(function(t){return t.f+'-'+t.t;})};
  })()`);
  ok("E1 股市：1989 前未建立、1990 筹备且 idx=null、1991 开市有指数；DZ01 上市年=1991", e1.y89 === "not_established" && e1.y90 && e1.y90.s === "preparing" && e1.y90.idx === null && e1.y91 && e1.y91.s === "operating" && e1.y91.idx > 0 && e1.dz === 1991 && e1.dzG === 1991, { y90: e1.y90, y91: e1.y91, dz: e1.dz, dzG: e1.dzG });
  ok("E2 领导人：1940—1999 每年恰一位在任、任期不重叠不越界", e1.badN === 0 && e1.overlap.length === 0 && e1.terms.every(function(t) { var p = t.split("-"); return +p[0] >= 1940 && +p[1] <= 1999; }), { badYears: e1.badYears, overlap: e1.overlap, terms: e1.terms });

  /* ============ D. 档案中心 UI ============ */
  const ui = await page.eval(`(function(){
    openScreen('history');
    var out={};
    out.tabs=document.querySelectorAll('.hs-tab').length;
    var names=['overview','year','chronicle','finance','factions','people','enterprises','regions','military','banking','search'], okTabs=0, lens={};
    names.forEach(function(t){ HX.histsim.setTab(t); var w=document.querySelector('.hs-wrap'); var L=w?w.innerText.length:0; lens[t]=L; if(t==="search" ? !!w.querySelector("input") && /国家历史档案检索/.test(w.innerText) : L>400) okTabs++; });
    out.okTabs=okTabs; out.lens=lens;
    return out;
  })()`);
  ok("F1 11 个页签全部可用且有内容", ui.tabs === 11 && ui.okTabs === 11, ui.lens);

  const f2 = await page.eval(`(function(){
    HX.histsim.setTab('regions');
    var me=WORLD.province||'松川省';
    var w=document.querySelector('.hs-wrap');
    // 地区数字溯源到本省
    HX.histsim.setProv(me);
    var q=(G.histsim.provinces[me]||[]).filter(function(x){return x.year===1999;})[0];
    HX.histsim.trace('gdp',1999,me);
    var t=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    HX.histsim.trace('income',1999,me);
    var t2=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    HX.histsim.trace('unemployment',1999,me);
    var t3=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    HX.histsim.trace('residentIncome',1999,me);
    var t4=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    // 卡片点击（人均收入卡）
    HX.histsim.setTab('regions');
    var cards=[].slice.call(document.querySelectorAll('.hs-card'));
    var c=cards.filter(function(x){return x.textContent.indexOf('人均收入')>=0;})[0];
    var lk=c?c.querySelector('.hs-link'):null; if(lk) lk.click();
    var t5=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    var txt=document.querySelector('.hs-wrap').innerText;
    return {prov:me, gdpTrace:t, incomeTrace:t2, unempTrace:t3, resTrace:t4, cardTrace:t5, qgdp:q.gdp, hasHierarchy:/地级市/.test(txt)&&/县（区）/.test(txt)&&/乡镇（街道）/.test(txt), hasAdminHist:/行政区划变迁/.test(txt)};
  })()`);
  ok("F2 地区页数字溯源到本省（省级）：GDP 弹窗含省名+记录值；人均收入卡接 income 而非失业率；居民总收入口径说明在位", f2.gdpTrace.includes(f2.prov) && f2.gdpTrace.includes(Math.round(f2.qgdp * 10) / 10 + " 亿元") && /省级/.test(f2.gdpTrace) && f2.incomeTrace.indexOf("人均收入") >= 0 && /省级/.test(f2.incomeTrace) && f2.cardTrace.indexOf("人均收入") >= 0 && f2.cardTrace.indexOf("失业率") < 0 && /全省居民总收入/.test(f2.resTrace) && /万元\/人/.test(f2.cardTrace), { g: f2.gdpTrace.slice(0, 90), inc: f2.incomeTrace.slice(0, 70), card: f2.cardTrace.slice(0, 70), res: f2.resTrace.slice(0, 90) });
  ok("F3 地区页含省/市/县/乡镇层级与行政区划变迁", f2.hasHierarchy && f2.hasAdminHist, { h: f2.hasHierarchy, a: f2.hasAdminHist });

  const f4 = await page.eval(`(function(){
    HX.histsim.setTab('year'); HX.histsim.setYear(2000);
    var y1=G.histsim.ui.year, head1=document.querySelector('.hs-wrap').innerText.indexOf('2000 年')>=0, has2000=/2000 年 · 国家全貌/.test(document.querySelector('.hs-wrap').innerText);
    HX.histsim.setYear(1960);
    var y2=G.histsim.ui.year, t1960=document.querySelector('.hs-wrap').innerText;
    HX.histsim.setTab('search'); HX.histsim.setQuery('1960');
    var st=document.querySelector('.hs-wrap').innerText;
    HX.histsim.setQuery(''); HX.histsim.setTab('year'); HX.histsim.setYear(1999);
    return {y1:y1, head1:head1, has2000:has2000, y2:y2, ev1960:/本年事件（[1-9]/.test(t1960), s1960:/事件 [1-9]/.test(st), sHead:st.slice(0,160)};
  })()`);
  ok("F4 2000 年按钮不再被 clamp 回 1999（已落档时可见实账）；1960 年可选可看；检索 1960 有结果", f4.y1 === 2000 && f4.has2000 && f4.y2 === 1960 && f4.ev1960 && f4.s1960, f4);

  const f5 = await page.eval(`(function(){
    var H=G.histsim, out={};
    // 人物弹窗
    HX.histsim.openPerson(H.people[0].id);
    var pt=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    out.personNoId = pt.indexOf('hist:') < 0 && pt.indexOf('person:') < 0;
    out.personFields = /学历/.test(pt) && /绩效考核/.test(pt) && /人物关系/.test(pt);
    // 卒年年龄
    var badAge=[]; H.people.concat(H.leaders).forEach(function(p){ if(p.death && p.bornY && p.death.age !== p.death.y - p.bornY) badAge.push(p.name); });
    out.badAge=badAge.slice(0,5); out.badAgeN=badAge.length;
    // 任期不越界不重叠
    var badPost=[];
    H.people.concat(H.leaders).forEach(function(p){
      var ps=p.posts||[]; var last=-1;
      ps.forEach(function(q){ if(q.from<1940||q.to>1999||q.from>q.to||q.from<=last) badPost.push(p.name+':'+q.from+'-'+q.to); last=q.to; });
    });
    out.badPost=badPost.slice(0,5); out.badPostN=badPost.length;
    // 不与现任重名
    var curNames={}; (G.world.npcs||[]).forEach(function(n){ if(n&&!n.hist) (curNames[n.name] ||= []).push(n.id); });
    var dup=[]; H.leaders.concat(H.people).forEach(function(p){ if((curNames[p.name]||[]).some(function(id){return id!==p.id;})) dup.push(p.name); });
    var histNames={}; var dupHist=[]; H.leaders.concat(H.people).forEach(function(p){ if(histNames[p.name]) dupHist.push(p.name); histNames[p.name]=1; });
    out.dupCur=dup.slice(0,5); out.dupHist=dupHist.slice(0,5);
    // 年度事件去重
    var dupEv=[];
    H.years.forEach(function(y){ var seen={}; (y.events||[]).forEach(function(id){ if(seen[id]) dupEv.push(y.year+':'+id); seen[id]=1; }); });
    out.dupEv=dupEv.slice(0,5); out.dupEvN=dupEv.length;
    return out;
  })()`);
  ok("F5 人物弹窗不露内部 id，补学历/绩效/关系；卒年年龄=卒年−生年；任期不越界不重叠；不与现任重名、历史人物不重名", f5.personNoId && f5.personFields && f5.badAgeN === 0 && f5.badPostN === 0 && f5.dupCur.length === 0 && f5.dupHist.length === 0, { noId: f5.personNoId, fields: f5.personFields, badAge: f5.badAge, badPost: f5.badPost, dupCur: f5.dupCur, dupHist: f5.dupHist });

  const f6 = await page.eval(`(function(){
    var H=G.histsim, out={};
    // 企业弹窗（在营）
    var e0=H.enterprises[0];
    HX.histsim.openEnterprise(e0.id);
    var t=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    out.entFields=/主要股东/.test(t)&&/注册资本/.test(t)&&/企业规模/.test(t)&&/净资产/.test(t);
    out.entNoEn=!/\\b(service|manufacture|energy|agri|tech)\\b/.test(t);
    out.entHasFields = !!(e0.holders&&e0.holders.length&&e0.regCap>0&&e0.scale&&e0.net99>=0);
    // 已退出企业弹窗
    var leg=H.legacyEnterprises[0];
    HX.histsim.openEnterprise(leg.id);
    var lt=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    out.legNA=/不适用/.test(lt)&&/退出/.test(lt)&&!/1999 营收\\n0/.test(lt);
    out.legInd=leg.industryName||'';
    // 列表行业中文
    HX.histsim.setTab('enterprises');
    var lt2=document.querySelector('.hs-wrap').innerText;
    out.listEn=!/\\b(service|manufacture|energy|agri|tech)\\b/.test(lt2);
    // 事件弹窗
    var ev=H.events.filter(function(x){return x.impact&&Object.keys(x.impact).length;})[0];
    HX.histsim.openEvent(ev.id);
    var et=document.querySelector('.hs-modal')?document.querySelector('.hs-modal').innerText:'';
    HX.histsim.closeModal();
    out.evImp=/影响参数/.test(et);
    out.evNoId=et.indexOf('hist:')<0;
    out.allImp=H.events.every(function(e){return e.impact&&Object.keys(e.impact).length>0&&e.cause&&e.process&&e.result&&e.long;});
    return out;
  })()`);
  ok("F6 企业：股东/注册资本/规模/净资产齐备且行业中文；已退出企业显示不适用/退场不显 1999 假零值；事件弹窗含影响参数且不露内部 id", f6.entFields && f6.entHasFields && f6.legNA && f6.listEn && f6.evImp && f6.evNoId && f6.allImp, f6);

  const f7 = await page.eval(`(function(){
    var H=G.histsim, out={};
    HX.histsim.setTab('factions');
    var t=document.querySelector('.hs-wrap').innerText;
    out.fields=/意识形态/.test(t)&&/核心利益/.test(t)&&/1999→2000 成员衔接/.test(t);
    var badShare=[]; Object.keys(H.factions).forEach(function(k){ (H.factions[k].history||[]).forEach(function(r){ if(Math.abs((r.share!=null?r.share:r.powerShare)-(r.powerShare!=null?r.powerShare:r.share))>1e-9) badShare.push(k+':'+r.year); }); });
    out.badShare=badShare.slice(0,5);
    var led=H.facLedger||[];
    var types={}; led.forEach(function(l){ types[l.type]=1; });
    out.ledN=led.length; out.ledTypes=Object.keys(types);
    var relH=0; Object.keys(H.factions).forEach(function(k){ (H.factions[k].relations||[]).forEach(function(r){ if(k<r.b&&r.history&&r.history.length>10) relH++; }); });
    out.relH=relH;
    var metaOk=FAC_KEYS_ok();
    function FAC_KEYS_ok(){ return HX.histsim.FAC_KEYS.every(function(k){ var m=HX.histsim.FAC_META[k]; return m.id===k&&m.ideology&&m.interests; }); }
    out.metaOk=metaOk;
    out.cont=(function(){ var f=Object.fromEntries(Object.entries(H.factions).map(function(pair){return [pair[0],pair[1].current];})); return HX.histsim.FAC_KEYS.every(function(k){ var fh=H.factions[k].history||[]; var last=fh[fh.length-1]; return last && last.members===f[k].members; }); })();
    return out;
  })()`);
  ok("F7 派系：显式 id/意识形态/利益齐备；share=powerShare；1999 成员与 2000 开局连续；关系有逐年曲线；台账由事件生成（多类型）", f7.fields && f7.metaOk && f7.badShare.length === 0 && f7.cont && f7.relH >= 5 && f7.ledN >= 10 && f7.ledTypes.length >= 3, f7);

  const content = await page.eval(`(function(){
    const H = G.histsim, fragments = [];
    const tabs = ["overview","year","chronicle","finance","factions","people","enterprises","regions","military","banking","search"];
    const collect = function(label, value) { fragments.push({label:label, text:value}); };
    for (const tab of tabs) {
      HX.histsim.setTab(tab);
      if(tab === "search") HX.histsim.setQuery("1960");
      collect("页签 " + tab, document.querySelector(".hs-wrap").innerText);
    }
    const event = H.events.find(function(e){ return e.type === "企业" && e.entId; });
    for (const pair of [["事件", () => HX.histsim.openEvent(event.id)],["人物", () => HX.histsim.openPerson(H.leaders[0].id)],
      ["企业", () => HX.histsim.openEnterprise(event.entId)],["退出企业", () => HX.histsim.openEnterprise(H.legacyEnterprises[0].id)]]) {
      pair[1]();
      collect("弹窗 " + pair[0], document.querySelector(".hs-modal").innerText);
      HX.histsim.closeModal();
    }
    const history = H.events.filter(e => e.y <= 1999);
    const enterprise = history.filter(e => e.type === "企业");
    const enterprises = new Map(H.enterprises.concat(H.legacyEnterprises).map(e => [e.id,e]));
    const bad = history.filter(e => ![e.title,e.cause,e.process,e.result,e.long].every(t => typeof t === "string" && t.trim()) ||
      !e.impact || !Object.keys(e.impact).length).map(e => e.id);
    const badEffects = enterprise.filter(e => {
      const en = enterprises.get(e.entId), effect = e.impact.enterprise;
      if (!en || !effect || !en.hist.length) return true;
      const sign = en.ended ? -1 : 1, row = en.ended ? en.hist.at(-1) : en.hist[0];
      return effect.active !== sign || effect.revenue !== sign * row[1] || effect.jobs !== sign * row[3];
    }).map(e => e.id);
    history.forEach(e => collect("事件 " + e.id, [e.type,e.title,e.cause,e.process,e.result,e.long,e.region,e.rel,(e.tags || []).join(" ")].join("\\n")));
    for (const key of ["institutions","adminHistory","factions","facLedger","leaders","people","policyHistory","intlTimeline","military","banking","enterprises","legacyEnterprises","stock"]) {
      function strings(value) {
        if (typeof value === "string") { collect(key, value); return; }
        if (value && typeof value === "object") Object.values(value).forEach(strings);
      }
      strings(H[key]);
    }
    return {fragments:fragments, bad:bad, badEffects:badEffects, events:history.length, enterprise:enterprise.length};
  })()`);
  const hits = [];
  for (const fragment of content.fragments) {
    const kinds = new Set(fragment.text.split(/\r?\n/).flatMap(referenceCategories));
    if (kinds.size) hits.push([fragment.label, [...kinds]]);
  }
  ok("F8 档案数据、全部页签和事件/人物/企业弹窗现实专名命中为零", hits.length === 0, hits.slice(0, 8));
  ok("F8a 全部事件五字段齐全，企业影响与对应经营明细一一相符",
    content.bad.length === 0 && content.badEffects.length === 0 && content.enterprise > 0,
    { events:content.events, enterprise:content.enterprise, bad:content.bad.slice(0,5), effects:content.badEffects.slice(0,5) });
  console.log("CONTENT totals events=" + content.events + " enterprise=" + content.enterprise + " matches=" + hits.length);

  const ux = await page.eval(`(() => {
    const H=G.histsim, hist=HX.histsim;
    const mod=()=>document.querySelector(".hs-modal");
    hist.setTab("finance"); hist.trace("debt",1960);
    [...mod().querySelectorAll("button")].find(b=>b.textContent.includes("年全貌")).click();
    const finance=H.ui.tab==="year"&&H.ui.year===1960&&!mod();
    hist.setTab("regions"); hist.setProv(WORLD.province);
    const card=[...document.querySelectorAll(".hs-card")].find(x=>x.innerText.includes("失业率"));
    const badge=(card.innerText.match(/已记录/g)||[]).length;
    hist.trace("gdp",1999,WORLD.province);
    const fields=/置信度/.test(mod().innerText)&&/年度事件/.test(mod().innerText);
    [...mod().querySelectorAll("button")].find(b=>b.textContent.includes("年全貌")).click();
    const province=H.ui.tab==="year"&&H.ui.year===1999&&!mod();
    hist.setTab("search"); hist.setQuery("发展派");
    const wrap=document.querySelector(".hs-wrap");
    const linked=H.events.filter(e=>e.impact&&e.impact.fac&&Object.hasOwn(e.impact.fac,"dev"));
    const visible=linked.every(e=>wrap.innerText.includes(e.title));
    const eventTargets=H.events.filter(e=>e.y<=1999&&(e.tags||[]).includes("设施保障"));
    return {finance,province,badge,fields,visible,linked:linked.length,
      parameters:eventTargets.length===8&&eventTargets.every(e=>Number.isFinite(e.impact.inflation)),
      role:ROLES[14].title};
  })()`);
  ok("F8b 核心职名与 8 条设施保障事件影响参数", ux.parameters && ux.role === "东澜国总议事长", ux);
  ok("F8c 财政和地区溯源正确跳年，地区字段与状态齐全，派系影响事件全部可见",
    ux.finance && ux.province && ux.badge === 1 && ux.fields && ux.visible && ux.linked >= 39, ux);

  const f9 = await page.eval(`(function(){
    var H=G.histsim, bad=[];
    H.years.forEach(function(y){ var seen={}; (y.events||[]).forEach(function(id){ if(seen[id]) bad.push(y.year+':'+id); seen[id]=1; }); });
    // 渲染 2000 年与 1999 年，标题不重复
    HX.histsim.setTab('year'); HX.histsim.setYear(1999);
    var titles=[].slice.call(document.querySelectorAll('.hs-row .hs-link')).map(function(x){return x.textContent;});
    var dup={}; titles.forEach(function(t){ dup[t]=(dup[t]||0)+1; });
    var dupT=Object.keys(dup).filter(function(k){return dup[k]>1;});
    return {bad:bad.slice(0,5), dupT:dupT.slice(0,5)};
  })()`);
  ok("F9 年度事件列表不重复（数据与渲染两层）", f9.bad.length === 0 && f9.dupT.length === 0, f9);

  /* ============ 截图 ============ */
  if (process.env.HX_HIST_SCREENSHOTS === "1" && fails === 0) {
    await page.eval("HX.histsim.setTab('regions')");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 960, deviceScaleFactor: 1, mobile: false });
    await page.shot("_dev/histrework-desktop.png");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const width = await page.eval("({actual:document.documentElement.scrollWidth,target:innerWidth})");
    ok("G2 390 像素档案地区页无横向溢出", width.target === 390 && width.actual <= width.target, width);
    await page.shot("_dev/histrework-390.png");
    await page.send("Emulation.clearDeviceMetricsOverride");
  }
  if (process.env.HX_HIST_LEGACY_URL) {
    const snapshot = `(function(){
      const H=G.histsim;
      return {story:H.story || 0, years:H.years.map(y=>[y.year,y.gdp,y.fiscal.debt]),
        ids:H.events.filter(e=>e.y>=2000).map(e=>e.id), historicalIds:H.events.filter(e=>e.y<2000).map(e=>e.id).sort(),
        pevs:H.events.filter(e=>e.pev).map(e=>e.process), title:H.events.find(e=>e.y===1960).title,
        npcIds:G.world.npcs.filter(n=>n.hist).map(n=>n.id),
        refreshed:H.events.filter(e=>e.y<2000&&e.type==="企业").every(e=>!!(e.entId&&e.impact.enterprise))};
    })()`;
    await page.goto(process.env.HX_HIST_LEGACY_URL);
    await page.eval("localStorage.clear()");
    await page.goto(process.env.HX_HIST_LEGACY_URL);
    await page.waitFor("document.querySelector('.start')");
    await page.eval(`(function(){window.confirm=()=>true;startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
    await page.eval("G.policy.log.push({kind:'player',y:2000,text:'【县长】调整灌渠维修预算。'})");
    await adv(); await adv();
    await page.eval("save()");
    const before = await page.eval(snapshot);
    await page.goto(BASE);
    await page.waitFor("document.querySelector('.start')");
    await page.eval("continueGame()");
    await page.waitFor("G && G.histsim && G.histsim.story");
    const after = await page.eval(snapshot);
    const same = key => JSON.stringify(before[key]) === JSON.stringify(after[key]);
    ok("G3 旧版实档读入更新历史叙事，保留 60 年数值、实账、事件编号和人物身份",
      before.story === 0 && after.story > 0 && after.title.includes("双闸排淤") && after.refreshed &&
      before.years.length === 62 && before.pevs.length > 0 && ["years","ids","historicalIds","pevs","npcIds"].every(same),
      {years:after.years.length, title:after.title, refreshed:after.refreshed, pevs:after.pevs.length});
    const legacyText = await page.eval(`(function(){const H=G.histsim, t=[];
      H.events.filter(e=>e.y<2000).forEach(e=>t.push([e.title,e.cause,e.process,e.result,e.long,e.rel].join("\\n")));
      for(const key of ["leaders","people","facLedger","institutions","policyHistory","adminHistory","military","banking","intlTimeline"]) {
        function add(v){if(typeof v==="string")t.push(v);else if(v&&typeof v==="object")Object.values(v).forEach(add);}
        add(H[key]);
      }
      return t;
    })()`);
    const legacyHits = legacyText.flatMap(t=>t.split(/\r?\n/)).flatMap(referenceCategories);
    ok("G4 旧版实档加载后的历史文本扫描为零", legacyHits.length === 0, [...new Set(legacyHits)]);
  }
  const errs = page.errors.filter(function (e) { return !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(e); });
  ok("G1 全程无未捕获脚本错误", errs.length === 0, errs.slice(0, 5));
  console.log("\nSUMMARY: " + pass + "/" + (pass + fails) + " passed");
  if (fails > 0) process.exitCode = 1;
}
