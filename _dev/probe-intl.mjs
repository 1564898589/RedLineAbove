// probe-intl.mjs —— 国际世界扩容验收探针（0.21.0，可复跑）
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-intl.mjs
import { join } from "node:path";
export default async function (page) {
  const results = [];
  const rec = (name, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + name + (detail !== undefined ? "  :: " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "")); };
  await page.goto(process.env.HX_BASE || "http://127.0.0.1:8780/index.html");
  await page.eval("localStorage.clear()");
  await page.goto(process.env.HX_BASE || "http://127.0.0.1:8780/index.html");
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<80){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event)(function(){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);})();else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else G.queue.shift();}G.queue=[];return true;})()`);

  /* 1. 数据层：国家数、洲数、字段齐全、体量分层、份额 */
  const data = await page.eval(`(function(){
    var D=HX.intlData,C=D.COUNTRIES,I=HX.intl.ensure(G),own={gdp:0,pop:0};
    G.juris.prov.list.forEach(function(r){if(!r.isNation){own.gdp+=r.gdp;own.pop+=r.pop;}});
    var sp=0,sg=0,need=['name','capital','system','leader','industry','interest','trait','pop','gdp','mil','tech','flag','fl','cont','tier','x','y','rb','term','pool','leadTitle','ik','exp','geo'];
    C.forEach(function(c){sp+=c.pop;sg+=c.gdp;});
    var miss=[];C.forEach(function(c){need.forEach(function(k){if(c[k]===undefined||c[k]==='')miss.push(c.id+'.'+k);});});
    var wp=sp+own.pop+D.WORLD_REST.pop,wg=sg+own.gdp+D.WORLD_REST.gdp;
    var pcs=C.map(function(c){return c.gdp/c.pop;});
    var tiers={};C.forEach(function(c){tiers[c.tier]=(tiers[c.tier]||0)+1;});
    return {n:C.length,conts:D.CONTINENTS.length,orgs:D.ORGS.length,miss:miss,ownGdp:Math.round(own.gdp),ownPop:Math.round(own.pop),
      sharePop:+(own.pop/wp*100).toFixed(1),shareGdp:+(own.gdp/wg*100).toFixed(1),worldPopYi:+(wp/10000).toFixed(1),worldGdpW:+(wg/10000).toFixed(0),
      pcMin:+Math.min.apply(null,pcs).toFixed(2),pcMax:+Math.max.apply(null,pcs).toFixed(2),tiers:tiers,rank:I.own.rank,
      kinds:{inland:C.filter(function(c){return c.geo==='inland';}).length,island:C.filter(function(c){return c.geo==='island';}).length,city:C.filter(function(c){return c.tier==='city';}).length,super:C.filter(function(c){return c.tier==='super';}).length,res:C.filter(function(c){return c.res>=0.1;}).length}};
  })()`);
  rec("国家数 ≥ 24（五大洲）", data.n >= 24 && data.conts === 5, { n: data.n, conts: data.conts, orgs: data.orgs, tiers: data.tiers });
  rec("每个国家字段齐全（首都/制度/领导人/产业/利益/特征/国旗/人口/GDP…）", data.miss.length === 0, data.miss.slice(0, 8));
  rec("体量分层齐全（超级大国/大国/中等/小国/城邦、内陆国/岛国/资源国）", data.tiers.super >= 2 && data.tiers.city >= 1 && data.tiers.small >= 5 && data.kinds.inland >= 3 && data.kinds.island >= 5 && data.kinds.res >= 3, data.kinds);
  rec("东澜占世界人口 8%–14%、经济 10%–18%（不再是半壁世界）", data.sharePop >= 8 && data.sharePop <= 14 && data.shareGdp >= 10 && data.shareGdp <= 18, { sharePop: data.sharePop, shareGdp: data.shareGdp, worldPopYi: data.worldPopYi, worldGdpW: data.worldGdpW });
  rec("人均产出现实分层（0.5 万 – 40 万，无离谱值）", data.pcMin >= 0.5 && data.pcMax <= 40, { pcMin: data.pcMin, pcMax: data.pcMax });
  rec("东澜经济总量开局居世界第 2", data.rank === 2, data.rank);

  /* 2. 美术：国旗与首都矢量图逐国不重样、场景库登记 */
  const art = await page.eval(`(function(){var a=HX.intlArt.selfTest(),s=HX.assets.selfTest(),caps=HX.assets.LIB.filter(function(x){return x.id.indexOf('intl-cap-')===0;}).length,svg=HX.assets.LIB.filter(function(x){return x.source==='svg';}).length;
    var uri=HX.intlArt.capitalUri('weilan'); return {art:a,lib:s,caps:caps,svg:svg,uriLen:uri.length,uriOk:uri.indexOf('data:image/svg+xml')===0,rule:HX.assets.forEvent({title:'曦和共和国首都曦京举行会谈'})};})()`);
  rec("国旗与首都矢量图 33 国互不雷同", art.art.length === 0, art.art.slice(0, 5));
  rec("场景库登记 33 国首都（含 23 张矢量图）且自检通过", art.lib.ok && art.caps === data.n && art.svg === data.n - 10, { total: art.lib.total, caps: art.caps, svg: art.svg });
  rec("矢量首都以 data URI 输出（零外链）", art.uriOk && art.uriLen > 2000, art.uriLen);
  rec("新闻配图按新国名/首都命中该国首都图", art.rule === "intl-cap-xihe", art.rule);

  /* 2b. 首都实景自动切换：外部交付 assets/scenes/intl-cap-<id>.jpg 到位即换图，未到位保持矢量 */
  const capSwap = await page.eval(`(async function(){
    var out = {}, calls = [];
    HX.extArt._resetProbe();
    out.path = HX.extArt.path("cap", "weilan");
    out.badPath = HX.extArt.path("cap", "bad key");
    var renders = 0, _r = window.render;
    window.render = function () { renders++; };
    HX.extArt._setProbe(function (src, ok, err) {
      calls.push(src);
      setTimeout(function () { src.indexOf("intl-cap-weilan") >= 0 ? ok() : err(); }, 30);
    });
    G.screen = "intl";
    var before = HX.assets.img("intl-cap-weilan");
    out.beforeSvg = before.indexOf("data:image/svg+xml") > 0;
    for (var i = 0; i < 60 && !HX.extArt.has("cap", "weilan"); i++) await new Promise(function (r) { setTimeout(r, 20); });
    await new Promise(function (r) { setTimeout(r, 30); });
    window.render = _r;
    out.renders = renders;
    out.afterHas = HX.extArt.has("cap", "weilan");
    var after = HX.assets.img("intl-cap-weilan");
    out.afterJpg = after.indexOf('src="assets/scenes/intl-cap-weilan.jpg"') > 0 && after.indexOf("capErr") > 0;
    HX.extArt.probe("cap", "weilan", function () { });
    out.calls = calls.length;
    out.otherSvg = HX.assets.img("intl-cap-cangwu").indexOf("data:image/svg+xml") > 0;
    out.otherHas = HX.extArt.has("cap", "cangwu");
    HX.extArt._resetProbe();
    return out;
  })()`);
  rec("首都实景约定路径 assets/scenes/intl-cap-<id>.jpg（非法 key 返回空）", capSwap.path === "assets/scenes/intl-cap-weilan.jpg" && capSwap.badPath === "", capSwap);
  rec("实景探到后首都图自动换 JPG 并同屏重画，未到位国家保持矢量", capSwap.beforeSvg && capSwap.afterHas && capSwap.afterJpg && capSwap.renders >= 1 && capSwap.calls === 1 && capSwap.otherSvg && !capSwap.otherHas, capSwap);

  /* 3. 状态结构：国家对、世界态势、组织 */
  const st = await page.eval(`(function(){var I=HX.intl.ensure(G),n=0;for(var k in I.p)n++;var al=0,sanc=0;HX.intlSim.eachPair(I,function(a,b,p){if(p.ally)al++;});return {v:I.v,pairs:n,expect:HX.intlData.COUNTRIES.length*(HX.intlData.COUNTRIES.length-1)/2,orgs:Object.keys(I.orgs).length,ally:al,w:['cyc','gTrade','oil','food','fx','tension'].every(function(k){return typeof I.w[k]==='number';}),feuds:Object.keys(HX.intlData.FEUD).length};})()`);
  rec("国家对齐全（528 对）、世界态势与 5 个国际组织状态就绪", st.v === 2 && st.pairs === st.expect && st.orgs === 5 && st.w && st.feuds === 5, { pairs: st.pairs, ally: st.ally });

  /* 4. 屏幕渲染：世界地图 / 列国 / 对比表 / 组织 / 大事记 / 外部环境 */
  await page.eval(`(async()=>{G.screen='intl';G.ended=null;render();return true;})()`);
  const ui1 = await page.eval(`(function(){var q=function(s){return document.querySelectorAll(s).length;};return {map:q('.itl-map'),nodes:q('.itl-map .nd'),kpi:q('.itl-kpi'),tabs:q('.itl-tab'),flags:q('.itl-flag svg'),on:q('.itl-tab.on')};})()`);
  rec("国际屏·世界地图：6 项 KPI、6 个页签、34 个国家节点", ui1.map === 1 && ui1.nodes === 34 && ui1.kpi === 6 && ui1.tabs === 6 && ui1.on === 1, ui1);
  await page.eval(`HX.intl.setView('list')`);
  const ui2 = await page.eval(`(function(){return {cards:document.querySelectorAll('.itl-grid .itl-card').length,covers:document.querySelectorAll('.itl-card .itl-cover img').length,chips:document.querySelectorAll('.itl-bar .itl-chip').length,q:!!document.getElementById('itl-q')};})()`);
  rec("国际屏·列国：33 张卡片带首都封面，洲/档位/搜索/排序控件", ui2.cards === data.n && ui2.covers === data.n && ui2.chips >= 13 && ui2.q, ui2);
  await page.eval(`HX.intl.setCont('dong')`);
  const ui3 = await page.eval(`document.querySelectorAll('.itl-grid .itl-card').length`);
  rec("按洲筛选生效（东洲 6 国）", ui3 === 6, ui3);
  await page.eval(`(function(){HX.intl.setCont('');return HX.intl.setTier('super');})()`);
  const ui4 = await page.eval(`document.querySelectorAll('.itl-grid .itl-card').length`);
  rec("按档位筛选生效（超级大国 2 国）", ui4 === 2, ui4);
  await page.eval(`(function(){HX.intl.setTier('');return HX.intl.setQuery('曦京');})()`);
  const ui5 = await page.eval(`document.querySelectorAll('.itl-grid .itl-card').length`);
  rec("搜索首都名命中（曦京 → 曦和 1 国）", ui5 === 1, ui5);
  await page.eval(`(function(){HX.intl.setQuery('');return HX.intl.setView('table');})()`);
  const ui6 = await page.eval(`(function(){var t=document.querySelector('.itl-table');return {rows:t?t.querySelectorAll('tbody tr').length:0,cols:t?t.querySelectorAll('thead th').length:0,own:t?t.querySelectorAll('tr.own').length:0,first:t?t.querySelector('tbody tr').getAttribute('data-id'):''};})()`);
  rec("国际屏·对比表：34 行（含本国高亮行）× 12 列，默认按经济总量排序", ui6.rows === 34 && ui6.cols === 12 && ui6.own === 1 && ui6.first === "weilan", ui6);
  await page.eval(`HX.intl.setSort('pop')`);
  const ui7 = await page.eval(`(function(){var t=document.querySelector('.itl-table');return {first:t.querySelector('tbody tr').getAttribute('data-id'),ownIdx:[].indexOf.call(t.querySelectorAll('tbody tr'),t.querySelector('tr.own'))};})()`);
  rec("对比表按人口排序（梵河第一、本国第二）", ui7.first === "fanhe" && ui7.ownIdx === 1, ui7);
  await page.eval(`HX.intl.setView('orgs')`);
  const ui8 = await page.eval(`document.querySelectorAll('.itl-org').length`);
  rec("国际屏·国际组织：5 个组织卡片", ui8 === 5, ui8);
  await page.eval(`HX.intl.setView('world')`);

  /* 5. 详情页 */
  await page.eval(`HX.intl.select('weilan')`);
  const det = await page.eval(`(function(){var d=document.getElementById('itl-detail');if(!d)return null;var q=function(s){return d.querySelectorAll(s).length;};return {stats:q('.itl-stats > div'),acts:q('.itl-btn'),enabled:q('.itl-btn:not([disabled])'),spark:q('.itl-spark'),ev:q('.itl-ev'),boxes:q('.itl-box'),title:(d.querySelector('h3')||{}).textContent,flag:q('.itl-flag.lg svg')};})()`);
  rec("国家详情：12 项国力读数、12 个行动按钮、关系走势、近期大事、对本国的影响", det && det.stats === 12 && det.acts === 12 && det.spark >= 1 && det.boxes >= 5 && det.title === "维朗联邦" && det.flag === 1, det);
  rec("县区级职级：涉外行动全部置灰并写明原因", det && det.enabled === 0, det && det.enabled);
  const why = await page.eval(`(document.querySelector('#itl-detail .itl-btn[disabled]')||{}).title||''`);
  rec("置灰原因为「需省级及以上职权」", /需省级及以上职权/.test(why), why);
  /* 5b. 详情页签：关系/经贸/情报 三档，默认关系；切档只亮一栏（其余留 DOM 但隐藏），内容各归其位 */
  const dt0 = await page.eval(`(function(){var d=document.getElementById('itl-detail');var b=[].map.call(d.querySelectorAll('.itl-dtab'),function(x){return x.textContent+(x.classList.contains('on')?'*':'');});
    var vis=function(){return [].filter.call(d.querySelectorAll('.itl-pane'),function(p){return getComputedStyle(p).display!=='none';}).map(function(p){return p.getAttribute('data-pane');});};
    return {btns:b,vis:vis(),panes:d.querySelectorAll('.itl-pane').length};})()`);
  rec("详情页签五档（关系/经贸/情报/区划/派系），默认亮关系", dt0.panes === 5 && dt0.btns.join(",") === "关系*,经贸,情报,区划,派系" && dt0.vis.join(",") === "rel", dt0);
  const dt1 = await page.eval(`(function(){HX.intl.setDetailTab('eco');var d=document.getElementById('itl-detail');
    var vis=[].filter.call(d.querySelectorAll('.itl-pane'),function(p){return getComputedStyle(p).display!=='none';}).map(function(p){return p.getAttribute('data-pane');});
    var p=d.querySelector('.itl-pane[data-pane="eco"]').textContent;
    return {vis:vis,tab:G.intl.ui.detailTab,quick:p.indexOf('经贸速览')>=0,imp:p.indexOf('对本国的影响')>=0,on:d.querySelector('.itl-dtab.on').textContent};})()`);
  rec("切到经贸：只显经贸栏（经贸速览＋对本国的影响）", dt1.vis.join(",") === "eco" && dt1.tab === "eco" && dt1.quick && dt1.imp && dt1.on === "经贸", dt1);
  const dt2 = await page.eval(`(function(){HX.intl.setDetailTab('intel');var d=document.getElementById('itl-detail');
    var vis=[].filter.call(d.querySelectorAll('.itl-pane'),function(p){return getComputedStyle(p).display!=='none';}).map(function(p){return p.getAttribute('data-pane');});
    var p=d.querySelector('.itl-pane[data-pane="intel"]').textContent;
    return {vis:vis,mil:p.indexOf('兵役')>=0,intel:p.indexOf('国家情报')>=0,ev:p.indexOf('近期大事')>=0};})()`);
  rec("切到情报：只显情报栏（制度军事＋国家情报＋近期大事）", dt2.vis.join(",") === "intel" && dt2.mil && dt2.intel && dt2.ev, dt2);
  await page.eval(`HX.intl.setDetailTab('rel')`);

  /* 6. 模拟：用自动玩家真实推进 20 年（行动 → 月结 → 年结），检验世界引擎与宏观传导 */
  const sim = await page.eval(`(async function () {
    window.__realConfirm = window.confirm; window.confirm = function () { return true; };
    var I = HX.intl.ensure(G), bad = [], errs = [], y0 = G.year;
    G.queue = []; G.screen = null; G.ended = null;
    /* 0.21.1 起交给内置模拟台（「按部就班」打法）推进。原先这里是脚本自己写的循环：每月点第一个能点的行动、
       事件卡取第一个可选项——科员连着两年不称职要辞退（0.21.1 规则），那种打法第 9 年就被清退，20 年跑不满。
       模拟台同样走真实的行动 → 月结 → 年结，只是选行动与选项时按打法权重来；不渲染、不写档，跑完装回。 */
    var _r = window.render, _s = window.save, rep;
    window.render = function () { }; window.save = function () { };
    try { rep = simRunYears(20, { persona: "steady" }); } finally { window.render = _r; window.save = _s; window.confirm = window.__realConfirm; }
    if (rep.stopped) errs.push('stopped:' + rep.at);
    if (rep.ended) errs.push('ended:' + rep.ended);
    for (var y = y0; y < G.year; y++) {
      var c = I.climate;
      ['oil','food','fx','tension','gTrade'].forEach(function(k){ if(!isFinite(I.w[k])) bad.push('w.'+k); });
      HX.intlData.COUNTRIES.forEach(function(co){ var s=I.c[co.id]; ['gdp','pop','mil','tech','stability','g','infl','debt','rel'].forEach(function(k){ if(!isFinite(s[k])) bad.push(co.id+'.'+k); }); if(s.gdp<=0||s.pop<=0) bad.push(co.id+' neg'); });
    }
    if (!I.climate || !isFinite(I.climate.net)) bad.push('climate');
    var led = null; G.juris.prov.list.forEach(function (r) { if (!led && !r.isNation) led = r.ledger || {}; });
    var f = HX.intlSim.selfTest(G), cats = {};
    I.log.forEach(function (e) { cats[e.kind || '(其他)'] = (cats[e.kind || '(其他)'] || 0) + 1; });
    var chron = I.chron.map(function (c) { return { y: c.y, net: c.net, oil: c.oil, wars: c.wars, rank: c.rank, share: c.share }; });
    var intlNews = (G.news.items || []).filter(function (n) { return n.eventKey && n.eventKey.indexOf('intl:') === 0; }).length;
    var provRows = G.juris.prov.list.filter(function (r) { return !r.isNation; });
    var gdpNow = provRows.reduce(function (a, r) { return a + r.gdp; }, 0), macroN = (G.macro && G.macro.nation) || {};
    return { years: G.year - y0, guard: rep.guard, ended: G.ended ? String(G.ended).slice(0, 30) : null, rank: G.rank, errs: errs, bad: bad, self: f, chron: chron,
      led: { extDemand: led.extDemand, extEnergy: led.extEnergy, extNet: led.extNet }, kinds: Object.keys(cats).length, kindCount: cats, intlNews: intlNews,
      gdp: Math.round(gdpNow), infl: macroN.inflation, unemp: macroN.unemployment, climate: I.climate };
  })()`);
  rec("20 年模拟：真实推进到位、无 NaN/负值、结构自检通过", sim.years >= 15 && sim.errs.length === 0 && sim.bad.length === 0 && sim.self.length === 0, { years: sim.years, guard: sim.guard, ended: sim.ended, errs: sim.errs, bad: sim.bad.slice(0, 6), self: sim.self.slice(0, 4) });
  rec("20 年模拟：国际大事记持续产出（≥ 10 类事件，含大选、组织决议、外交、危机）", sim.kinds >= 10 && (sim.kindCount.election || 0) >= 5 && (sim.kindCount.org || 0) >= 3, sim.kindCount);
  rec("20 年模拟：出现过国家间冲突（战争/边境冲突/制裁/世仇危机）且有收场记录", (sim.kindCount.war || 0) + (sim.kindCount.clash || 0) + (sim.kindCount.crisis || 0) + (sim.kindCount.sanction || 0) >= 2 && ((sim.kindCount.peace || 0) + (sim.kindCount.thaw || 0) + (sim.kindCount.lift || 0) >= 1), { war: sim.kindCount.war || 0, peace: sim.kindCount.peace || 0, clash: sim.kindCount.clash || 0, crisis: sim.kindCount.crisis || 0, sanction: sim.kindCount.sanction || 0, thaw: sim.kindCount.thaw || 0, lift: sim.kindCount.lift || 0 });
  rec("外部气候逐年落在 ±3.2% 内，能源价格在 30–260 内", sim.chron.length >= 15 && sim.chron.every(function (o) { return Math.abs(o.net) <= 3.2 && o.oil >= 30 && o.oil <= 260; }), sim.chron.filter(function (o, i) { return i % 4 === 0; }));
  rec("外部气候已传导进省账本（extDemand/extEnergy/extNet 为数）", typeof sim.led.extDemand === "number" && typeof sim.led.extEnergy === "number" && typeof sim.led.extNet === "number", sim.led);
  rec("全国通胀与失业始终在现实区间（通胀 <12%、失业 2%–16%）", sim.infl > -1 && sim.infl < 12 && sim.unemp >= 2 && sim.unemp <= 16, { infl: sim.infl, unemp: sim.unemp, gdp: sim.gdp });
  rec("国际大事重要事件进入新闻中心", sim.intlNews >= 10, sim.intlNews);

  /* 7. 行动：省部级可办贸易协定，按钮与 act 同源，效果按体量测算 */
  const act = await page.eval(`(function(){
    var I=HX.intl.ensure(G),id='canglan',c=I.c[id],out={};G.rank=8;G.energy=100;
    c.rel=60;c.treaties.trade=false;c.actYear={};
    out.can=HX.intl.canAct(G,id,'trade');out.desc=HX.intl.actDesc(G,id,'trade');out.e0=G.energy;
    var r=HX.intl.act(G,id,'trade');out.ok=r.ok;out.e1=G.energy;out.treaty=c.treaties.trade;out.rel=Math.round(c.rel);
    out.again=HX.intl.canAct(G,id,'trade');
    out.warLow=HX.intl.canAct(G,id,'war');G.rank=13;out.warWhyRel=HX.intl.canAct(G,id,'war').why;c.rel=10;out.warOk=HX.intl.canAct(G,id,'war').ok;
    out.energyNo=HX.intl.canAct(G,id,'energy').why;
    return out;})()`);
  rec("省级可签贸易协定：耗 6 精力、协定生效、关系上升、同年不可重复", act.can.ok && act.ok && act.e0 - act.e1 === 6 && act.treaty && !act.again.ok, { can: act.can.ok, e: act.e1, rel: act.rel, again: act.again.why });
  rec("行动说明按对方体量现算（沧澜 ≠ 固定 +0.15%）", /\+0\.\d+%/.test(act.desc) && !/\+0\.15%/.test(act.desc), act.desc);
  rec("国家级宣战需关系 ≤ 25；非能源出口国不能签能源协议", !act.warLow.ok && /缺乏宣战理由/.test(act.warWhyRel) && act.warOk && /不是主要能源出口国/.test(act.energyNo), { why: act.warWhyRel, energy: act.energyNo });

  /* 8. 世界找上门：协定要约事件卡 */
  const ev = await page.eval(`(function(){
    var I=HX.intl.ensure(G);G.ended=null;G.rank=8;G.queue=[];G.energy=100;
    I.c.jinchuan.rel=70;I.c.jinchuan.treaties.trade=false;I.c.jinchuan.treaties.invest=false;
    var e=HX.intl.onWorldEvent(G,'offer',{id:'jinchuan',kind:'trade'});
    var head=G.queue[0]&&G.queue[0].event;
    var ok=!!head&&head.id===e.id&&head.mustAsk===true&&head.choices.length===3&&head.arg==='jinchuan|trade';
    var ci=0,pre=Math.round(I.c.jinchuan.rel);choose(ci);
    return {ok:ok,title:e.title,textLen:e.text.length,signed:I.c.jinchuan.treaties.trade,rel:Math.round(I.c.jinchuan.rel),pre:pre,ach:G.stats.achievement,run:!!EVENT_RUNS['intl.offer.accept']};})()`);
  rec("协定要约：事件卡入队（必须本人作答）、签署后协定生效", ev.ok && ev.signed && ev.rel >= ev.pre, { title: ev.title, rel: ev.rel, pre: ev.pre });
  const ev2 = await page.eval(`(function(){
    var I=HX.intl.ensure(G);G.ended=null;G.queue=[];
    I.c.tieling.sanctionBy=false;I.c.tieling.rel=8;
    HX.intl.onWorldEvent(G,'retaliate',{id:'tieling'});var h=G.queue[0]&&G.queue[0].event;
    var ids=[];['mediate','aid','incident'].forEach(function(k){G.queue=[];if(k==='mediate'){var pw=I.p[HX.intlSim.pairKey('chisha','zhusha')];pw.war={on:true,since:G.year-1,yr:0,score:12,cas:0};}HX.intl.onWorldEvent(G,k,k==='mediate'?{a:'chisha',b:'zhusha'}:{id:'cangwu'});ids.push(G.queue[0]&&G.queue[0].event?G.queue[0].event.id:null);});
    var d=(G.pending||[]).length;G.queue=[];
    HX.intl.onWorldEvent(G,'offer',{id:'canglan',kind:'trade'});G.rank=1;var low=HX.intl.onWorldEvent(G,'retaliate',{id:'canglan'});
    return {ret:h&&h.id.indexOf('intl_ret:tieling')===0&&h.choices.length===3,ids:ids,pending:d};})()`);
  rec("制裁反制 / 调停请求 / 援助请求 / 边境事端 均可落成事件卡", ev2.ret && ev2.ids.every(function (x) { return x && x.indexOf("intl_") === 0; }), ev2);

  /* 9. 存档迁移：0.20.0 旧口径 10 国档 → v2 */
  const mig = await page.eval(`(function(){
    var old={v:1,seq:0,lastYear:3,sel:'yuntai',c:{},log:[],logSeq:0};
    Object.keys(HX.intlData.OLD_BASE).forEach(function(id){var co=HX.intlData.COUNTRIES.filter(function(x){return x.id===id;})[0],ob=HX.intlData.OLD_BASE[id];old.c[co.id]={rel:66,gdp:Math.round(ob.gdp*1.1),pop:ob.pop,mil:co.mil,tech:co.tech,stability:60,treaties:{trade:co.id==='canglan',invest:false,tech:false},sanction:co.id==='tieling',actYear:{},war:null,history:[{year:2,act:'visit',msg:'x'}]};});
    var G2={seed:5,year:4,month:3,juris:{prov:{list:[]}},intl:old,rank:8};
    var I=HX.intl.ensure(G2),c=I.c.yuntai,t=I.c.canglan;
    return {v:I.v,n:Object.keys(I.c).length,pairs:Object.keys(I.p).length,yt:Math.round(c.gdp),ytBase:HX.intlData.COUNTRIES.filter(function(x){return x.id==='yuntai';})[0].gdp,rel:c.rel,sel:I.sel,trade:t.treaties.trade,sanc:I.c.tieling.sanction,hist:I.c.tieling.history.length,last:I.lastYear,pairsOk:Object.keys(I.p).length===33*32/2};})()`);
  rec("旧档迁移 v1→v2：补齐 33 国与 528 对，体量按新口径换算（保留 +10% 增长），关系/协定/制裁/交往记录保留", mig.v === 2 && mig.n === 33 && mig.pairsOk && Math.abs(mig.yt - mig.ytBase * 1.1) < 2 && mig.rel === 66 && mig.sel === "yuntai" && mig.trade && mig.sanc && mig.hist === 1 && mig.last === 3, mig);

  /* 10. 存档往返 + 无异常 */
  const rt = await page.eval(`(async()=>{var I=HX.intl.ensure(G),n0=I.log.length,p0=Object.keys(I.p).length;save();flushSave();var raw=localStorage.getItem(SAVE_KEY);var j=JSON.parse(raw);try{if(typeof inflateSave==="function")j=inflateSave(j);}catch(eI){}var I2=j.intl||j.data&&j.data.intl;return {len:raw.length,has:I2&&I2.v===2,log:I2?I2.log.length:-1,pairs:I2?Object.keys(I2.p).length:-1,n0:n0,p0:p0};})()`);
  rec("存档往返：国际世界 v2 状态完整落盘", rt.has && rt.log === rt.n0 && rt.pairs === rt.p0, { KB: Math.round(rt.len / 1024), log: rt.log, pairs: rt.pairs });
  await page.eval(`(async()=>{G.screen='intl';HX.intl.setView('list');HX.intl.select('nanyu');render();return true;})()`);
  await page.shot(join(process.cwd(), "_dev", "shots", "intl-detail.png"));
  await page.eval(`(async()=>{HX.intl.clearSel();HX.intl.setView('world');render();return true;})()`);
  await page.shot(join(process.cwd(), "_dev", "shots", "intl-world.png"));
  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 5));
  const pass = results.filter(Boolean).length;
  console.log(`SUMMARY: ${pass}/${results.length} passed`);
  if (pass !== results.length) process.exitCode = 1;
}
