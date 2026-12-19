// 阶段16：连载事件与信息不完整（then 下文 · 打听遮账 · intelOnly · 读档 · 不代答）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',618007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.pace='fine';G.screen=null;render();return true;})()");

  /* ① 模块与登记 */
  const reg = await page.eval(`(function(){
    var C=window.HX&&HX.chain;
    if(!C)return {ok:false};
    var ids={};EVENTS.forEach(function(e){if(e&&e.id)ids[e.id]=1;});
    var miss=C.events.filter(function(e){return !ids[e.id];}).map(function(e){return e.id;});
    var entry=["hc_a1","hc_b1","hc_c1"];
    var bad=C.events.filter(function(e){
      if(entry.indexOf(e.id)>=0)return e.chainOnly||!e.tier||!e.tier.length;
      return e.series&&(!e.chainOnly||!e.tier||e.tier.length||!e.once);
    }).map(function(e){return e.id;});
    var follow=C.events.filter(function(e){return entry.indexOf(e.id)<0;});
    var series={};(C.events||[]).forEach(function(e){if(e.series&&e.series.name)series[e.series.name]=1;});
    return {ok:true,n:C.events.length,miss:miss,bad:bad,follow:follow.length,
      series:Object.keys(series)};})()`);
  rec("连载模块装载并登记进事件库", reg.ok && reg.n === 14 && reg.miss.length === 0, JSON.stringify(reg));
  rec("第一段进抽取池，续段全挡在池外", reg.bad.length === 0 && reg.follow === 11, JSON.stringify(reg));
  rec("三串连载都在（纸条/饭/托付）", reg.series && ["一张纸条", "那顿饭", "一句托付"].every(s => reg.series.indexOf(s) >= 0), JSON.stringify(reg.series));

  /* ② 抽取器看不见连载段：连抽 400 次 */
  const pool = await page.eval(`(function(){
    var r=new RNG(90210),hit=0,tot=0;
    for(var i=0;i<400;i++){var e=pickEvent(null,r);if(!e)continue;tot++;if(e.chainOnly)hit++;}
    return {hit:hit,tot:tot};})()`);
  rec("随机抽取器一次也抽不到连载段", pool.hit === 0 && pool.tot > 20, JSON.stringify(pool));

  /* ③ 第一段上桌：遮账 + 打听 */
  const before = await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_a1'){e=EVENTS[i];break;}}
    G.queue=[];G.screen=null;G.energy=70;openEvent(e);render();
    var t=document.querySelector('.modal')?document.querySelector('.modal').innerText:'';
    return {series:t.indexOf('第一段')>=0,bar:t.indexOf('精力 6')>=0,
      fogged:t.indexOf('去向，纸上没写')>=0,hasAudit:t.indexOf('审计关注')>=0,
      hasSusp:t.indexOf('嫌疑')>=0,energy:G.energy};})()`);
  rec("第一段标出「第几段」并给打听入口", before.series && before.bar, JSON.stringify(before));
  rec("没打听时账目被遮住（审计/嫌疑不出现）", before.fogged && !before.hasAudit && !before.hasSusp, JSON.stringify(before));

  const after = await page.eval(`(function(){
    var ok=HX.chain.intel(),t=document.querySelector('.modal')?document.querySelector('.modal').innerText:'';
    return {ok:ok,energy:G.energy,said:t.indexOf('打听来的')>=0,
      hasAudit:t.indexOf('审计关注')>=0,hasSusp:t.indexOf('嫌疑')>=0,
      fogged:t.indexOf('去向，纸上没写')>=0};})()`);
  rec("打听一次花 6 精力并把内情摊开", after.ok && after.energy === before.energy - 6 && after.said, JSON.stringify(after));
  rec("打听之后被遮的那几笔露出来", after.hasAudit && after.hasSusp && !after.fogged, JSON.stringify(after));

  /* ④ 选一格就挂下文：一个月后它自己回来（③里那张 hc_a1 还留在队首，直接答） */
  const chain = await page.eval(`(function(){
    choose(0);
    var p=(G.pending||[]).filter(function(x){return x.id==='hc_a2a';})[0]||null;
    var at=p?p.at:0,want=monthSeq()+1;
    G.queue=[];advanceMonth();
    var hit=G.queue.filter(function(h){return h.event&&h.event.id==='hc_a2a';})[0]||null;
    return {pending:!!p,at:at,want:want,got:!!hit,month:G.month,
      series:hit?HX.chain.series(hit.event):''};})()`);
  rec("选中的那一格把下文挂到次月", chain.pending && chain.at === chain.want, JSON.stringify(chain));
  rec("次月月初，下文自己上桌（带段号）", chain.got && chain.series.indexOf('第二段') >= 0, JSON.stringify(chain));

  /* ⑤ 打听过才走得出来的那一格（hc_b1 第一次上桌） */
  const gate = await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_b1'){e=EVENTS[i];break;}}
    G.queue=[];G.screen=null;G.energy=70;openEvent(e);render();
    var t0=document.querySelector('.modal').innerText;
    var lockedBefore=t0.indexOf('还有一步棋')>=0;
    HX.chain.intel();
    var t1=document.querySelector('.modal').innerText;
    var openAfter=t1.indexOf('把采购的事当场挑明')>=0&&t1.indexOf('还有一步棋')<0;
    return {lockedBefore:lockedBefore,openAfter:openAfter,energy:G.energy};})()`);
  rec("没打听时那一格是关着的", gate.lockedBefore, JSON.stringify(gate));
  rec("打听之后那一手棋写字上桌", gate.openAfter, JSON.stringify(gate));

  /* ⑥ 分支到另一张卡：a2b 选「报县里」落到 a3b 而不是 a3a */
  const branch = await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_a2b'){e=EVENTS[i];break;}}
    G.queue=[];G.screen=null;openEvent(e);render();
    choose(0);
    var ids=(G.pending||[]).map(function(x){return x.id;});
    return {ids:ids};})()`);
  rec("不同格子挂出不同的下文（a2b→a3b）", branch.ids.indexOf('hc_a3b') >= 0 && branch.ids.indexOf('hc_a3a') < 0, JSON.stringify(branch));

  /* ⑦ 下文跨月按 after 算：b2「收下」两月后到 b3 */
  const delay = await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_b2'){e=EVENTS[i];break;}}
    G.queue=[];G.screen=null;openEvent(e);render();
    G.pending=[];
    choose(1);
    var p=(G.pending||[]).filter(function(x){return x.id==='hc_b3';})[0]||null;
    var want=monthSeq()+2;
    G.month+=1;var mid=(HX.chain.tick()||0);
    var midHas=G.queue.some(function(h){return h.event&&h.event.id==='hc_b3';});
    G.month+=1;HX.chain.tick();
    var got=G.queue.some(function(h){return h.event&&h.event.id==='hc_b3';});
    return {at:p?p.at:0,want:want,mid:mid,midHas:midHas,got:got};})()`);
  rec("after:2 的段次月不到、再下月才到", delay.at === delay.want && delay.midHas === false && delay.got, JSON.stringify(delay));

  /* ⑧ 读档后下文还在 */
  const sav = await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_c1'){e=EVENTS[i];break;}}
    G.queue=[];G.screen=null;openEvent(e);render();
    G.pending=[];
    choose(0);
    var was=(G.pending||[]).map(function(x){return x.id+'@'+x.at;}).join(',');
    manualSave();G=null;location.hash='#/start';render();continueGame();
    var now=(G.pending||[]).map(function(x){return x.id+'@'+x.at;}).join(',');
    return {was:was,now:now};})()`);
  rec("存读档后挂着的下文原样还在", sav.was === sav.now && sav.was.indexOf('hc_c2') >= 0, JSON.stringify(sav));

  /* ⑨ 连载段一律不代答（授权档也不会被秘书批掉） */
  const pace = await page.eval(`(function(){
    var e=null;for(var i=0;i<EVENTS.length;i++){if(EVENTS[i].id==='hc_c2'){e=EVENTS[i];break;}}
    G.pace='year';G.stopLeft=0;G.queue=[];G.screen=null;
    var before=G.autoAns||0;
    openEvent(e);render();
    var queued=G.queue.length===1&&G.queue[0].event&&G.queue[0].event.id==='hc_c2';
    G.pace='fine';G.stopLeft=4;G.queue=[];
    return {queued:queued,autoAns:(G.autoAns||0)-before};})()`);
  rec("授权档也不代答连载段", pace.queued && pace.autoAns === 0, JSON.stringify(pace));

  /* ⑩ 新年第一个月那一处接线在（预算之后再看下文） */
  const jan = await page.eval("startNewYearMonth.toString().indexOf('HX.chain.tick')>=0");
  rec("新年首月的下文排在预算之后（接线在）", jan === true, String(jan));

  /* ⑪ 自检台：事件库静态检查仍全绿 */
  const dbg = await page.eval(`(function(){var d=debugCheckEventDuplicates();
    var lint=(d.lint&&d.lint.issues)||[];
    var hcLint=lint.filter(function(x){return x.indexOf('hc_')>=0;});
    return {ok:d.ok,total:d.total,dup:d.dupIds.length,noChoices:d.noChoices.length,hcLint:hcLint};})()`);
  rec("事件库静态检查全绿（含新增 14 段）", dbg.ok && dbg.dup === 0 && dbg.noChoices === 0 && dbg.hcLint.length === 0, JSON.stringify(dbg));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));
  console.log("SUMMARY: " + results.filter(r => r.ok).length + "/" + results.length);
  return results.every(r => r.ok);
}
