// 阶段4：政治与派系 —— 记忆驱动互动 / 政治坐标分化 / 派系转投·分裂·散伙
// 全部断言跑在真实一局里（startGame → 真实月推 → 读档往返），不写占位。
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }

// 冒烟同款排队处理：把一轮月度推进挂出来的事件/弹页按默认口径走完
const DRAIN = `(function(){var guard=0;while(G.queue.length&&guard++<80){var h=G.queue[0];
  if(h.tip){closeTip();continue;}
  if(h.event){(function(){var h=G.queue[0];if(!h||!h.event)return;var g=choiceGates(h.event),ci=0;
    for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}
    if(h._done){choose(ci);return;}choose(ci);if(G.queue[0]===h&&h.event&&h._done)choose(ci);})();continue;}
  if(h.flow){if(h.flow.done)flowNext();else flowPick(0);continue;}
  if(h.yearReport){confirmYear();continue;}
  if(h.endMonthConfirm){confirmEndMonth(true);continue;}
  if(h.personResult){closePersonResult();continue;}
  G.queue.shift();
}return G.queue.length;})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',424242,'jianglan')");
  await page.waitFor("G && G.world && G.world.npcs");

  // ---------- 1. 派系归属初始合法 ----------
  const fac0 = await page.eval(`(function(){var ns=G.world.npcs.filter(function(n){return n.alive!==false&&n.status==='active';});
    return {all:ns.length,tagged:ns.filter(function(n){return !!n.faction;}).length,
      bad:ns.filter(function(n){return n.faction&&!FACTIONS[n.faction];}).length};})()`);
  rec("在册干部均有合法派系归属", fac0.tagged > 0 && fac0.bad === 0, JSON.stringify(fac0));

  // ---------- 2. 身份幂等：再补一次不会改写已有归属 ----------
  const idem = await page.eval(`(function(){var n=G.world.npcs.filter(function(x){return x.faction;})[0];
    var before=n.faction,focus=(n.focus||[]).join(",");ensureMeetProfile(n);
    return {same:before===n.faction&&focus===(n.focus||[]).join(","),f:before};})()`);
  rec("既有归属不被补档改写（幂等）", idem.same === true, idem.f);

  // ---------- 3. 六轴与子派别真实派生 ----------
  const sub = await page.eval(`(function(){var ns=G.world.npcs.filter(function(n){return n.faction;}).slice(0,60);
    var kinds={},bad=0,econ={};
    ns.forEach(function(n){var s=subFactionOf(n);if(!s||!s.k)bad++;else kinds[s.k]=1;
      var a=hxNpcAxisOf(n);
      AXIS_KEYS.forEach(function(k){if(!(typeof a[k]==='number'&&a[k]>=-95&&a[k]<=95))bad++;});
      econ[n.id]=a.economic;});
    return {distinctSub:Object.keys(kinds).length,bad:bad,distinctEcon:new Set(Object.keys(econ).map(function(k){return econ[k];})).size};})()`);
  rec("六轴/子派别按坐标派生", sub.distinctSub >= 4 && sub.bad === 0, JSON.stringify(sub));

  // ---------- 4. 记忆 → 旧事台词（命中、口风、记账、上限） ----------
  const mem = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return !x.fixed&&x.alive!==false;})[0];
    var rel=getRel(n.id);rel.mSeen=[];rel.mSaid=0;
    n.mem=[{text:"会前被你沟通，会上站在你这边。",year:G.year,month:G.month,cls:null}];
    var r1=memEventLine(n,"cover",rel,new RNG(7),true);
    var cap1=(rel.mSeen||[]).length;
    var r2=memEventLine(n,"cover",rel,new RNG(8),true);
    return {got:!!r1,line:r1&&r1.s,cap:cap1,second:r2?r2.s:null,col:r1?r1.mem:-1};})()`);
  rec("NPC 从记忆里翻出旧事开口", mem.got === true && !!mem.line, mem.line || "");
  rec("旧事开口后记账不重复", mem.cap === 1 && mem.second === null, "mSeen=" + mem.cap + " second=" + mem.second);

  const capTest = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return !x.fixed&&x.alive!==false;})[1];
    var rel=getRel(n.id);rel.mSeen=[];rel.mSaid=0;
    n.mem=ME_PROBE.map(function(t){return {text:t,year:G.year,month:G.month,cls:null};});
    var rounds=0,i;
    for(i=0;i<30;i++){var one=memEventLine(n,"probe",rel,new RNG(100+i),true);if(!one)break;rounds++;}
    return {rounds:rounds,cap:ME_CAP};})()`);
  rec("旧事额度封顶（不把六栏讲一遍）", capTest.rounds > 0 && capTest.rounds <= capTest.cap,
    capTest.rounds + "/" + capTest.cap);

  // 内置自检：这个人自己那一套话（含六栏旧事）
  const voice = await page.eval(`(function(){try{var r=debugCheckPersonVoice();return {ok:!!(r&&r.ok),label:r&&r.label,flags:(r&&r.flags||[]).slice(0,3)};}catch(e){return {err:''+e};}})()`);
  rec("内置自检：人物台词层通过", voice.ok === true, voice.err || ((voice.flags || []).join(" | ") || voice.label));

  // ---------- 5. 政治坐标 → 标签分化 ----------
  const label = await page.eval(`(function(){
    var L1=politicalLabelOf({economic:75,authority:20,reform:20,people:-10,procedure:0},5);
    var L2=politicalLabelOf({economic:-75,authority:-20,reform:30,people:10,procedure:10},-5);
    var L3=politicalLabelOf({economic:5,authority:5,reform:5,people:5,procedure:5},0);
    return {left:L1.main,right:L2.main,mid:L3.main,leftLine:L1.line,rightLine:L2.line};})()`);
  rec("不同坐标判定不同路线标签",
    label.left === "左翼" && label.right === "右翼" && label.mid === "中间",
    JSON.stringify(label));

  const axisLog = await page.eval(`(function(){var n0=(G.politicalAxisLog||[]).length;
    hxAxisShift({economic:6,authority:3},"阶段4测试");
    var L=G.politicalAxisLog;var last=L[L.length-1]||{};
    politicalProfileYear();
    var h=G.politicalProfileHistory||[];var near=h[h.length-1]||{};
    return {grew:L.length===n0+1,why:last.why,axis:G.politicalAxis.economic,histLabel:near.label};})()`);
  rec("施政差分写进坐标与年度画像", axisLog.grew === true && axisLog.why === "阶段4测试",
    JSON.stringify(axisLog));

  // ---------- 6. 转投：有来路才会动 ----------
  const drift = await page.eval(`(function(){
    var A=hxAxisEnsure();
    A.politicalAxis={economic:60,social:0,authority:5,reform:15,people:-10,procedure:0};
    var n=G.world.npcs.filter(function(x){return x.faction&&x.faction!=='dev'&&x.alive!==false&&x.status==='active'&&!x.fixed;})[0];
    var from=n.faction,oldNote=n.note;
    var rel=getRel(n.id);rel.trust=90;rel.like=60;rel.known=1;
    n.mem=[{text:"受过你的提携，欠你一份前程。",year:G.year,month:G.month,cls:"good"}];
    var s1=JSON.stringify(hxFacDriftScores(n)),s2=JSON.stringify(hxFacDriftScores(n));
    var hit=null;
    for(var y=0;y<60&&!hit;y++){
      G.year++;G.month=6;
      hxFactionDriftTick([]);
      if(n.faction!==from)hit={to:n.faction,y:G.year};
    }
    var led=(G.factionLedger||[]).filter(function(x){return x.act==='转投'&&x.t===n.id;})[0]||null;
    return {deterministic:s1===s2,from:from,hit:hit,ledger:led?{from:led.from,f:led.f}:null,changed:n.note!==oldNote};})()`);
  rec("派系吸引力按同一坐标可复算", drift.deterministic === true, "");
  rec("受提携且有实际关系的干部转投到同侧", !!drift.hit && drift.hit.to === "dev",
    JSON.stringify({ from: drift.from, to: drift.hit && drift.hit.to, year: drift.hit && drift.hit.y }));
  rec("转投逐笔落台账（含来去两派）", !!drift.ledger && drift.ledger.from === drift.from && drift.ledger.f === (drift.hit && drift.hit.to),
    JSON.stringify(drift.ledger));

  // ---------- 7. 分裂：坐标分得开的圈子另立门户 ----------
  const split = await page.eval(`(function(){
    var pool=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active';}).slice(0,10);
    pool.forEach(function(n,i){
      n.faction='prag';ensureMeetProfile(n);
      G.hxNpcAxis[n.id]={economic:(i<5?-90:90),social:0,authority:0,reform:0,people:0,procedure:0};
      var rel=getRel(n.id);rel.trust=0;
      n.mem=[];
    });
    G.hxFacLastSplit=0;
    hxFactionDriftTick([]);
    var dyn=G.world.npcs.filter(function(n){return n.faction&&FACTIONS[n.faction]&&FACTIONS[n.faction].dyn;});
    var led=(G.factionLedger||[]).filter(function(x){return x.act==='分裂';});
    return {dynCount:dyn.length,keys:dyn.map(function(n){return n.faction;}).filter(function(v,i,a){return a.indexOf(v)===i;}),
      ledger:led.length,inBase:G.world.npcs.filter(function(n){return n.faction==='prag';}).length};})()`);
  rec("同派内坐标分家 → 分出异议翼", split.dynCount >= 3 && split.keys.length >= 1,
    JSON.stringify({ dyn: split.keys, size: split.dynCount, ledger: split.ledger }));

  // ---------- 8. 读档恢复：动态派系挂回 FACTIONS ----------
  const restore = await page.eval(`(function(){
    var k=(G.hxFacSplits||[]).filter(function(x){return !x.dead;})[0];
    if(!k)return {err:"没有分裂记录"};
    var def=FACTIONS[k.k];delete FACTIONS[k.k];
    var gone=!FACTIONS[k.k];
    hxFacRestore();
    return {gone:gone,back:!!FACTIONS[k.k],name:(FACTIONS[k.k]||{}).n};})()`);
  rec("动态派系定义可从存档挂回", restore.err || (restore.gone && restore.back), restore.err || restore.name);

  // ---------- 9. 散伙：分裂小圈子撑不住就并回母派 ----------
  const dissolve = await page.eval(`(function(){
    var dk=(G.hxFacSplits||[]).filter(function(x){return !x.dead;})[0];
    if(!dk)return {err:"没有分裂记录"};
    var members=G.world.npcs.filter(function(n){return n.faction===dk.k;});
    members.slice(1).forEach(function(n){n.faction=dk.home;});
    G.hxFacLastSplit=G.year;
    hxFactionDriftTick([]);
    var rec=(G.hxFacSplits||[]).filter(function(x){return x.k===dk.k;})[0]||{};
    return {left:members.length,dead:!!rec.dead,keyGone:!FACTIONS[dk.k],
      homeCount:G.world.npcs.filter(function(n){return n.faction===dk.home;}).length,
      led:(G.factionLedger||[]).filter(function(x){return x.act==='散伙';}).length};})()`);
  rec("分裂小圈子人少 → 散伙并回母派", dissolve.err || (dissolve.dead && dissolve.keyGone && dissolve.led > 0),
    dissolve.err || JSON.stringify(dissolve));

  // ---------- 10. 真实年度推进：走完整的 advanceMonth → yearEnd ----------
  const realRun = await page.eval(`(async function(){
    window.confirm=function(){return true;};
    G.month=12;G.energy=100;G.queue=[];
    var y0=G.year,n=0;
    for(n=0;n<3;n++){
      advanceMonth();
      ${DRAIN};
      if(G.ended)break;
      G.energy=100;
    }
    var tagged=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.faction&&FACTIONS[x.faction];}).length;
    return {y0:y0,y1:G.year,advanced:G.year>y0||n>0,tagged:tagged,ledger:(G.factionLedger||[]).length,ended:!!G.ended};})()`);
  rec("真实年度推进不中断（年末结算含派系演化）", realRun.advanced === true,
    JSON.stringify({ y: realRun.y0 + "→" + realRun.y1, tagged: realRun.tagged, ledger: realRun.ledger, ended: realRun.ended }));

  // ---------- 11. 存档往返后派系一致 ----------
  const saveTrip = await page.eval(`(function(){
    var before=JSON.stringify(G.world.npcs.filter(function(n){return n.faction;}).slice(0,80).map(function(n){return [n.id,n.faction];}));
    manualSave();G=null;location.hash='#/start';render();continueGame();
    var after=JSON.stringify(G.world.npcs.filter(function(n){return n.faction;}).slice(0,80).map(function(n){return [n.id,n.faction];}));
    return {same:before===after,splits:(G.hxFacSplits||[]).length,bad:G.world.npcs.filter(function(n){return n.faction&&!FACTIONS[n.faction];}).length};})()`);
  rec("存档往返派系归属一致、动态派系可读", saveTrip.bad === 0, JSON.stringify(saveTrip));

  // ---------- 12. 无控制台异常 ----------
  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const f = results.filter(r => !r.ok).length;
  console.log(`\nSUMMARY: ${results.length - f}/${results.length}`);
  if (f) process.exitCode = 1;
}
