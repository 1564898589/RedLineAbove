// 灾害应急调度：省账列支/省情/GDP/受灾户/个人代价/未处置自动结算
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 1000));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.live && HX.hh");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(120);

  const A = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    function seqR(){var a=[0.11,0.73,0.31,0.58,0.22,0.47,0.19,0.64],i=0;return function(){return a[(i++)%a.length];};}
    function mk(){var o=HX.live._gen.disaster(G,seqR(),G.year);o.kind='disaster';o.year=G.year;o.month=G.month;return o;}
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0; L.sel=null;
    var o=mk(), ev=HX.live.start(G,o);
    var meta=ev.disaster&&ev.disaster.prov===ev.place&&ev.disaster.moved>0;
    G.energy=90; G.stats.popularity=50; G.stats.achievement=50; G.stats.trust=50;
    closeScreen(); openScreen('live'); HX.live.select(ev.id); await wait(180);
    var panel=document.querySelector('.lv-relief');
    var btnN=document.querySelectorAll('.lv-ropt').length;
    var panelTxt=panel?panel.textContent:'';
    var prov=ev.place||ev.disaster.prov;
    var row=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    var q0=row.ledger.queueSpend||0, gdp0=row.gdp, saf0=row.dims.safety, liv0=row.dims.livelihood;
    var r=HX.live.respond(ev.id,'full'); await wait(180);
    var row2=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    var hh=r&&r.household;
    var h2=hh?G.hh.prov[prov].samples.filter(function(x){return x.id===hh.id;})[0]:null;
    HX.hh.ensure(G).sel=prov;
    var hhHtml=HX.hh.screenHtml();
    var done=document.querySelector('.lv-relief.done');
    var r2=HX.live.respond(ev.id,'standard');
    return {meta:meta,btnN:btnN,panelTxt:panelTxt.slice(0,260),
      full:{key:r&&r.key,label:r&&r.label,costWan:r&&r.costWan,costTxt:r&&r.costTxt,
        qDelta:Math.round((row2.ledger.queueSpend||0)-q0),disSpend:row2.ledger.disasterSpend||0,
        gdpDrop:Math.round((gdp0-row2.gdp)*100)/100,safetyUp:Math.round((row2.dims.safety-saf0)*10)/10,
        livUp:Math.round((row2.dims.livelihood-liv0)*10)/10,
        energy:G.energy,pop:G.stats.popularity,ach:G.stats.achievement,trust:G.stats.trust,
        hh:hh, h2:h2&&{income:h2.income,sat:h2.sat,note:h2.disasterNote}},
      hhScreenHasNote:!!(h2&&h2.disasterNote&&hhHtml.indexOf(h2.disasterNote)>=0),
      done:{exists:!!done,text:done?done.textContent.slice(0,300):'',buttons:document.querySelectorAll('.lv-ropt').length},
      secondNull:r2===null, qAfterSecond:(row2.ledger.queueSpend||0)===q0+((r&&r.costWan)||0)
    };
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  const f = A.full || {};
  chk(!A.err && A.meta && A.btnN === 3 && /启动一级响应/.test(A.panelTxt) && /按预案分级响应/.test(A.panelTxt) && /保生产为主/.test(A.panelTxt)
    && f.key === "full" && /一级响应/.test(f.label || "") && f.costWan > 0 && f.qDelta === f.costWan && f.disSpend >= f.costWan
    && f.gdpDrop > 0 && f.safetyUp > 0 && f.livUp > 0 && f.energy < 90 && f.pop > 50 && f.ach > 50 && f.trust > 50
    && f.hh && f.h2 && f.h2.income < f.hh.incomeBefore && f.h2.sat > f.hh.satBefore && !!f.h2.note && A.hhScreenHasNote
    && A.done.exists && /应急处置已落账/.test(A.done.text) && A.done.text.indexOf(f.hh.name) >= 0 && A.done.buttons === 0
    && A.secondNull && A.qAfterSecond,
    "灾害三档调度面板、全力抢险真实落账到省财政/省情/GDP/受灾户/个人且不可重复", A);

  const B = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    function seqR(){var a=[0.42,0.13,0.77,0.29,0.61,0.34],i=0;return function(){return a[(i++)%a.length];};}
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0; L.sel=null;
    var o=HX.live._gen.disaster(G,seqR(),G.year); o.kind='disaster'; o.year=G.year; o.month=G.month;
    var ev=HX.live.start(G,o);
    var prov=ev.place||ev.disaster.prov;
    var row=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    var q0=row.ledger.queueSpend||0, gdp0=row.gdp;
    G.energy=90; G.stats.popularity=50; G.stats.achievement=50;
    ev.startAbs-=12;
    HX.live.sync(G); await wait(120);
    var row2=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    var hh=ev.relief&&ev.relief.household;
    var h2=hh?G.hh.prov[prov].samples.filter(function(x){return x.id===hh.id;})[0]:null;
    HX.live.select(ev.id); await wait(140);
    var done=document.querySelector('.lv-relief.done');
    var facts=(ev.result&&ev.result.facts)||[];
    return {ended:ev.ended,relief:ev.relief&&{key:ev.relief.key,auto:ev.relief.auto,costWan:ev.relief.costWan,label:ev.relief.label},
      qDelta:Math.round((row2.ledger.queueSpend||0)-q0),gdpDrop:Math.round((gdp0-row2.gdp)*100)/100,
      hh:hh,h2:h2&&{income:h2.income,sat:h2.sat},
      facts:facts.map(function(x){return x.k;}),text:(ev.result&&ev.result.text)||'',
      pop:G.stats.popularity,energy:G.energy,
      respNull:HX.live.respond(ev.id,'full')===null,
      doneText:done?done.textContent.slice(0,300):'',doneExists:!!done};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  chk(!B.err && B.ended && B.relief && B.relief.key === "none" && B.relief.auto === true && B.relief.costWan === 0
    && B.qDelta === 0 && B.gdpDrop > 0 && B.hh && B.h2 && B.h2.income < B.hh.incomeBefore && B.h2.sat < B.hh.satBefore
    && B.facts.indexOf("应急处置") >= 0 && B.facts.indexOf("受灾户") >= 0 && /未作专项调度/.test(B.text)
    && B.pop === 50 && B.energy === 90 && B.respNull && B.doneExists && /未作专项调度/.test(B.doneText) && /收官自动结算/.test(B.doneText),
    "未处置的灾害收官时自动按兜底口径结算：不列支但扣GDP/省情/受灾户且不可再改", B);

  const C = await page.eval(`(async function(){try{
    function seqR(){var a=[0.25,0.67,0.12,0.83,0.45,0.36],i=0;return function(){return a[(i++)%a.length];};}
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0; L.sel=null;
    var o=HX.live._gen.disaster(G,seqR(),G.year); o.kind='disaster'; o.year=G.year; o.month=G.month;
    var ev=HX.live.start(G,o);
    var prov=ev.place||ev.disaster.prov;
    var row=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    var q0=row.ledger.queueSpend||0, gdp0=row.gdp, eco0=row.dims.economy, saf0=row.dims.safety;
    G.energy=90; G.stats.popularity=50; G.stats.achievement=50;
    var r=HX.live.respond(ev.id,'lite');
    var row2=G.juris.prov.list.filter(function(x){return x.name===prov;})[0];
    return {key:r&&r.key,label:r&&r.label,costWan:r&&r.costWan,
      qDelta:Math.round((row2.ledger.queueSpend||0)-q0),gdpDrop:Math.round((gdp0-row2.gdp)*100)/100,
      ecoUp:Math.round((row2.dims.economy-eco0)*10)/10,safetyDown:Math.round((row2.dims.safety-saf0)*10)/10,
      pop:G.stats.popularity,hh:r&&r.household,secondNull:HX.live.respond(ev.id,'lite')===null};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  chk(!C.err && C.key === "lite" && /保生产为主/.test(C.label || "") && C.costWan > 0 && C.qDelta === C.costWan
    && C.gdpDrop > 0 && C.ecoUp > 0 && C.safetyDown < 0 && C.pop < 50 && C.hh && C.secondNull,
    "保生产档只列小额支出、经济指标略升但安全/满意度与口碑下降", C);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-disaster-relief " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
