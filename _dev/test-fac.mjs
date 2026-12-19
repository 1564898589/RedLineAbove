// 辖区家当与建设（0.18.37）：种子家当 / 面板 / 开工扣账 / 竣工生效 / 存读档 / 地图徽标
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }
function j(o) { return JSON.stringify(o); }

const BOOT = `(function(){
  window.confirm=function(){return true;};
  localStorage.clear();
  startGame('county',515007,'jianglan');
  G.autoPick=true;go('#/game');
  return {rank:G.rank,tier:ROLES[G.rank].tier,k:playerRegionKey(),
    city:WORLD.city,county:WORLD.county,town:WORLD.town};})()`;

const AUDIT = `(function(){
  var out={};
  var k=playerRegionKey();
  var u={k:k,city:WORLD.city,county:WORLD.county,town:WORLD.town};
  out.unit=u; out.tier=ROLES[G.rank].tier;
  out.hxOk=!!(G.hxFac&&Array.isArray(G.hxFac.list));
  var a=hxFacRoster(u),b=hxFacRoster({k:k,city:WORLD.city,county:WORLD.county,town:WORLD.town});
  out.roster={n:a.length,det:JSON.stringify(a)===JSON.stringify(b),
    types:a.map(function(x){return x.t;}).join(','),
    names:a.map(function(x){return x.n;}).join('、'),
    years:a.map(function(x){return x.y;}).join(',')};
  out.forced=a.some(function(x){return x.t==='clinic';});
  var S={k:k,d:3,city:WORLD.city,county:WORLD.county,town:WORLD.town};
  G.mapSel=S;
  var ph=facPanelHtml(S);
  out.panel={box:ph.indexOf('fac-box')>=0,cards:ph.indexOf('fac-card')>=0,
    btn:ph.indexOf('facBuild')>=0,mine:ph.indexOf('你管的就是这一格')>=0,
    note:ph.indexOf('哪一年盖的')<0};
  var prow=G.juris.prov.list.filter(function(e){return e.name===WORLD.province;})[0];
  var ents=prow?prow.enterprises:[];
  var wc=0,wt=0;
  ents.forEach(function(en){if(en.city)wc++;if(en.county)wt++;});
  out.ent={n:ents.length,city:wc,county:wt};
  var cs=liveCitiesOf(k).filter(function(c){return c.n!==WORLD.city;});
  if(cs.length){
    var oh=facPanelHtml({k:k,d:2,city:cs[0].n,county:null,town:null});
    out.other={box:oh.indexOf('fac-box')>=0,noBuild:oh.indexOf('facBuild')<0,
      note:oh.indexOf('不归你排')>=0,name:cs[0].n};
  }
  var q0=0;
  try{var row=G.juris.town.list.filter(function(e){return e.self;})[0];q0=row.ledger.queueSpend||0;}catch(e){}
  /* 挑一样这一格还没有的：家当里已经有的那一类不许再建 */
  var pick=null;
  HX_FAC_TYPES.forEach(function(t){
    if(!pick&&!hxFacTypeInUnit(u,t.k))pick=t;
  });
  out.pick=pick?{k:pick.k,cost:pick.cost,mo:pick.mo}:null;
  var okPick=!!pick;
  if(pick)facBuild(pick.k);
  var f=G.hxFac.list[0]||null;
  var q1=0;
  try{var row2=G.juris.town.list.filter(function(e){return e.self;})[0];q1=row2.ledger.queueSpend||0;}catch(e){}
  out.build={n:G.hxFac.list.length,st:f?f.st:'',left:f?f.left:0,
    mo:f?f.mo:0,spend:q1-q0,cost:f?f.cost:0,
    uMatch:!!(f&&f.u&&f.u.town===WORLD.town),okPick:okPick};
  if(pick)facBuild(pick.k);
  out.dup={n:G.hxFac.list.length};
  var l0=f?f.left:0;
  try{hxFacTick();}catch(e){out.tickErr=e.message;}
  out.tick={l0:l0,l1:f?f.left:0,st:f?f.st:''};
  var ach0=G.stats.achievement;
  var loc0=JSON.parse(JSON.stringify(G.local));
  if(f)f.left=1;
  try{hxFacTick();}catch(e){out.doneErr=e.message;}
  var locD=0;
  Object.keys(loc0).forEach(function(kk){locD+=Math.abs((G.local[kk]||0)-(loc0[kk]||0));});
  out.done={st:f?f.st:'',ach:G.stats.achievement-ach0,locD:Math.round(locD*100)/100};
  var ph2=facPanelHtml(S);
  out.panel2={own:ph2.indexOf('你这一任建成')>=0,ing:ph2.indexOf('还剩')>=0};
  return out;})()`;

const AFTER = `(function(){
  var k=playerRegionKey();
  var u={k:k,city:WORLD.city,county:WORLD.county,town:WORLD.town};
  var out={n:G.hxFac.list.length,id:G.hxFac.list[0]&&G.hxFac.list[0].id,
    st:G.hxFac.list[0]&&G.hxFac.list[0].st,
    roster:hxFacRoster(u).length,
    seq:G.hxFac.seq};
  G.mapSel={k:k,d:3,city:WORLD.city,county:WORLD.county,town:WORLD.town};
  var h=mapScreenHtml();
  out.map={badge:h.indexOf('pd-fac')>=0,legend:h.indexOf('公共设施')>=0,panel:h.indexOf('fac-box')>=0};
  G.mapSel=null;
  var h2=mapScreenHtml();
  out.nat={col:h2.indexOf('<th>设施</th>')>=0,legend:h2.indexOf('lg-fac')>=0};
  G.hxFac=undefined;
  backfillSave();
  out.backfill=!!(G.hxFac&&Array.isArray(G.hxFac.list)&&typeof G.hxFac.seq==='number');
  return out;})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const boot = await page.eval(BOOT);
  console.log("BOOT " + j(boot));
  const A = await page.eval(AUDIT);
  console.log("AUDIT " + j(A));

  rec("种子家当至少一处且逐字节可复现",
    A.roster.n >= 1 && A.roster.det === true, j(A.roster));
  rec("乡级家当含卫生院（硬规则）", A.forced === true, A.roster.types);
  rec("辖区面板列出家当与建设目录",
    A.panel.box && A.panel.cards && A.panel.btn && A.panel.mine, j(A.panel));
  rec("本省企业落到县（不止市）", A.ent.n === 0 || A.ent.county >= A.ent.n - 1, j(A.ent));
  rec("别人那一格只读、不出开工按钮",
    !A.other || (A.other.box && A.other.noBuild && A.other.note), j(A.other || {}));
  rec("开工：入册、工期、扣本级账本",
    A.build.n === 1 && A.build.st === "ing" && A.build.left === A.build.mo
    && A.build.spend === A.build.cost && A.build.uMatch, j(A.build));
  rec("同一处不可重复开工", A.dup.n === 1, j(A.dup));
  rec("按月推进一格", A.tick.l1 === A.tick.l0 - 1 && A.tick.st === "ing", j(A.tick));
  rec("竣工：状态定格、民生账生效、政绩 +1",
    A.done.st === "done" && A.done.ach === 1 && A.done.locD > 0, j(A.done));
  rec("面板上出现「你这一任建成」", A.panel2.own === true, j(A.panel2));

  // 存读档
  const snap = await page.eval("JSON.stringify({n:G.hxFac.list.length,id:G.hxFac.list[0].id,st:G.hxFac.list[0].st})");
  await page.eval(`(async()=>{manualSave();G=null;location.hash='#/start';render();return true;})()`);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("continueGame()");
  const B = await page.eval(AFTER);
  console.log("AFTER " + j(B));
  const snap2 = JSON.stringify({ n: B.n, id: B.id, st: B.st });
  rec("存读档保留你建的设施", snap === snap2, snap + " vs " + snap2);
  rec("读档后家当仍可复现（未撑大存档）", B.roster >= 1, j({ roster: B.roster, seq: B.seq }));
  rec("下钻图出现设施徽标与图例", B.map.badge && B.map.legend && B.map.panel, j(B.map));
  rec("全国表新增设施一列与图例", B.nat.col && B.nat.legend, j(B.nat));
  rec("旧档补 hxFac 字段", B.backfill === true, j({ backfill: B.backfill }));

  // 截图
  await page.eval(`(function(){
    var k=playerRegionKey();
    G.mapSel={k:k,d:3,city:WORLD.city,county:WORLD.county,town:WORLD.town};
    G.screen="map";render();return true;})()`);
  await new Promise(r => setTimeout(r, 900));
  await page.shot("_dev/shots/fac-map.png");
  const sc = await page.eval(`(function(){
    var el=document.querySelector('.pd-fac');
    var box=document.querySelector('.fac-box');
    var cards=document.querySelectorAll('.fac-card').length;
    return {badge:!!el,box:!!box,cards:cards};})()`);
  rec("屏上真的画出徽标与建设卡", sc.badge && sc.box && sc.cards >= 8, j(sc));
  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  rec("运行时无控制台异常", errs.length === 0, j(errs.slice(0, 3)));

  const okN = results.filter(x => x.ok).length;
  console.log("\nSUMMARY: " + okN + "/" + results.length + " passed");
  if (okN !== results.length) process.exitCode = 1;
}
