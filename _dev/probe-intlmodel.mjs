// probe-intlmodel.mjs —— 列国内部模型（V13 10/38/39/43/44）验收探针
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-intlmodel.mjs
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0 && window.HX && HX.intlModel && HX.intl");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<80){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event)(function(){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);})();else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else G.queue.shift();}G.queue=[];return true;})()`);

  /* A. 模块与自检：33 国全部有模型，三套制度互不重名 */
  const a = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G),C=HX.intlData.COUNTRIES;
    var st=M.selfTest(I),s=[];
    ["weilan","tieling","xihe","jinchuan"].forEach(function(id){var m=M.model(I,id);s.push({id:id,pol:m.pol.n,ide:m.ide.n,eco:m.eco.kind,cons:m.mil.cons});});
    return {n:C.length,st:st.slice(0,5),sample:s};
  })()`);
  ok("列国内部模型已加载：33 国全部建模，自检无缺陷", a.n === 33 && a.st.length === 0, a);

  /* B. 意识形态、政治制度、经济制度三套独立字段 */
  const b = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G),C=HX.intlData.COUNTRIES,fam={},pol={},eco={},bad=[];
    C.forEach(function(co){var m=M.model(I,co.id);fam[m.ide.fam]=1;pol[m.pol.n]=1;eco[m.eco.kind]=1;
      if(m.ide.n===m.pol.n||m.ide.n===m.eco.kind||m.pol.n===m.eco.kind)bad.push(co.id);});
    return {fam:Object.keys(fam),pol:Object.keys(pol),eco:Object.keys(eco),bad:bad};
  })()`);
  ok("意识形态、政治制度、经济制度各自独立建模且互不重名",
    b.fam.length >= 6 && b.pol.length >= 8 && b.eco.length >= 6 && b.bad.length === 0, b);

  /* C. 兵役与军种：八军种、预算八科目、劳动力影响 */
  const c = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G),C=HX.intlData.COUNTRIES,fail=[];
    C.forEach(function(co){var m=M.model(I,co.id),mil=m.mil,bs=0,bp=0;
      mil.branches.forEach(function(x){bs+=x.share;});
      mil.budgetCats.forEach(function(x){bp+=x.pct;});
      if(mil.branches.length!==8)fail.push(co.id+'.branches');
      if(Math.abs(bs-1)>0.001)fail.push(co.id+'.share');
      if(bp!==100)fail.push(co.id+'.budget');
      if(mil.reserve<mil.active)fail.push(co.id+'.reserve');
      if(!(mil.labor>0&&mil.labor<12))fail.push(co.id+'.labor');
      if(["志愿兵役制","义务兵役制","混合兵役制"].indexOf(mil.cons)<0)fail.push(co.id+'.cons');
      if(!(mil.conscripts>0&&mil.budget>0&&mil.households>0))fail.push(co.id+'.fx');});
    return {fail:fail.slice(0,8)};
  })()`);
  ok("兵役制度、八大军种、国防预算八科目与劳动力/家庭影响均自洽", c.fail.length === 0, c);

  /* D. 低职权：公开可查，其他四层全部受限并写明理由 */
  const d = await page.eval(`(function(){
    var I=HX.intl.ensure(G);G.rank=0;G.dept=null;G.track=null;
    I.c.weilan.rel=20;I.c.weilan.treaties={trade:false,invest:false,tech:false,energy:false};I.c.weilan.sanction=false;I.c.weilan.sanctionBy=false;
    var r=HX.intlModel.report(G,I,"weilan"),o={};
    r.layers.forEach(function(l){o[l.meta.k]={ok:l.ok,n:l.items.length,why:l.why.slice(0,18)};});
    return o;
  })()`);
  ok("低职权下只有公开资料可查，外交/经济/军事/深层均受限且给出原因",
    d.pub.ok && d.pub.n === 3 && !d.dip.ok && !d.eco.ok && !d.mil.ok && !d.deep.ok && !!d.deep.why, d);

  /* E. 职位与机构：部委级+商务部解锁外交/经济/军事；国家级+关系解锁深层 */
  const e = await page.eval(`(function(){
    var I=HX.intl.ensure(G),M=HX.intlModel,stateRank=null;
    for(var i=0;i<ROLES.length;i++)if(ROLES[i].tier==="state"){stateRank=i;break;}
    G.rank=10;G.dept="mofcom";I.c.weilan.rel=50;
    var r1=M.report(G,I,"weilan"),o1={};r1.layers.forEach(function(l){o1[l.meta.k]=l.ok;});
    G.rank=stateRank;I.c.weilan.rel=30;
    var r2=M.report(G,I,"weilan"),o2={};r2.layers.forEach(function(l){o2[l.meta.k]=l.ok;});
    I.c.weilan.rel=70;
    var r3=M.report(G,I,"weilan"),o3={};r3.layers.forEach(function(l){o3[l.meta.k]=l.ok;});
    return {stateRank:stateRank,nation:o1,lowRel:o2,highRel:o3};
  })()`);
  ok("职位+机构+关系三层授权：部委级商务部解锁前三层，深层需国家级且关系≥60",
    e.nation.dip && e.nation.eco && e.nation.mil && !e.nation.deep &&
    e.lowRel.deep === false && e.highRel.deep === true, e);

  /* F. 情报条目：来源/时间/可信度/完整度/事实估计推测/结论齐全 */
  const f = await page.eval(`(function(){
    var I=HX.intl.ensure(G),r=HX.intlModel.report(G,I,"weilan"),o={};
    r.layers.forEach(function(l){o[l.meta.k]=(l.items[0]||null);});
    var it=o.eco;
    return {has:!!it,src:it&&it.src,date:it&&it.date,year:G.year,conf:it&&it.conf,comp:it&&it.comp,cls:it&&it.cls,
      concl:it&&it.concl,stale:it&&it.stale,deepCls:o.deep&&o.deep.cls,pubCls:o.pub&&o.pub.cls};
  })()`);
  ok("每条情报都有来源、时间、可信度、完整度、事实/估计/推测与结论",
    f.has && !!f.src && f.conf >= 10 && f.conf <= 97 && f.comp > 0 && f.concl && f.pubCls === "事实" && f.deepCls === "推测" && f.date <= f.year, f);

  /* G. 核实：耗精力、可信度上升、本年度不可重复，且落进存档 */
  const g = await page.eval(`(function(){
    var I=HX.intl.ensure(G);G.energy=50;
    var before=HX.intlModel.report(G,I,"weilan").layers.filter(function(l){return l.meta.k==="eco";})[0].items[0];
    var r1=HX.intlModel.verify("weilan","eco",0);
    var after=HX.intlModel.report(G,I,"weilan").layers.filter(function(l){return l.meta.k==="eco";})[0].items[0];
    var r2=HX.intlModel.verify("weilan","eco",0);
    var key="weilan:eco:0";
    return {ok1:r1.ok,e1:G.energy,conf0:before.conf,conf1:after.conf,ver:after.ver,ok2:r2.ok,key:!!I.intel[key],
      json:JSON.stringify(I.intel).indexOf(key)>=0};
  })()`);
  ok("核实情报耗 2 精力、可信度上升、本年度不可重复并写入存档状态",
    g.ok1 && g.e1 === 48 && g.conf1 > g.conf0 && g.ver === "已核实" && g.ok2 === false && g.key && g.json, g);

  /* H. 详情页：制度/兵役/情报面板、八军种、五层情报与核实按钮 */
  const h = await page.eval(`(function(){
    var I=HX.intl.ensure(G);G.rank=12;G.dept="mofcom";I.c.weilan.rel=70;
    G.screen="intl";HX.intl.select("weilan");render();
    var d=document.getElementById("itl-detail");if(!d)return {none:true};
    var q=function(s){return d.querySelectorAll(s).length;};
    return {cells:q(".itlm-cell"),brs:q(".itlm-br"),dets:q(".itlm-det"),items:q(".itlm-item"),vbtn:q(".itlm-vbtn"),
      stats:q(".itl-stats > div"),boxes:q(".itl-box"),txt:d.textContent.indexOf("三套独立建模")>=0&&d.textContent.indexOf("兵役")>=0&&d.textContent.indexOf("国家情报")>=0};
  })()`);
  ok("国家详情出现三套制度、兵役与八军种、五层情报与核实按钮，原 12 项国力读数不变",
    !h.none && h.cells >= 6 && h.brs === 8 && h.dets === 5 && h.items >= 12 && h.vbtn >= 1 && h.stats === 12 && h.txt, h);

  /* I. 详情页点核实按钮真的生效（DOM 实链） */
  const i = await page.eval(`(function(){
    var btn=document.querySelector("#itl-detail .itlm-vbtn"),e0=G.energy;
    if(!btn)return {none:true};
    btn.click();
    var I=HX.intl.ensure(G);
    return {e0:e0,e1:G.energy,keys:Object.keys(I.intel||{}).length,gone:!document.querySelector("#itl-detail .itlm-vbtn")||document.getElementById("itl-detail").textContent.indexOf("已核实")>=0};
  })()`);
  ok("详情页点「核实」后精力扣除且该条标为已核实", !i.none && i.e1 < i.e0 && i.keys > 0 && i.gone, i);

  await page.eval(`(function(){G.screen=null;G.queue=[];render();return true;})()`);
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}