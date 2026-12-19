// 阶段5：事件链（历史回声）+ 国家编年史 —— 真实一局里验证"旧事回门"与年度归档
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }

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
  await page.eval("startGame('county',515151,'jianglan')");
  await page.waitFor("G && G.world && G.world.npcs");

  // ---------- 1. 事件链：埋下一件带回声的旧事 ----------
  const seeded = await page.eval(`(function(){
    var a=G.world.npcs.filter(function(n){return n.alive!==false&&n.status==='active';})[10];
    var b=G.world.npcs.filter(function(n){return n.alive!==false&&n.status==='active';})[20];
    var ev={id:"t_echo",echo:1,title:"城郊那次搬迁",publicVersion:"按程序办理，无一人受损",
      cast:{push:{id:a.id,name:a.name},blame:{id:b.id,name:b.name}},
      unresolved:["两户的过渡安置没交接"],revisitYears:[0,0],
      choices:[{t:"先按程序走完，安置后补",d:"当年是这么定的",fact:null}]};
    var e=recordEcho(ev,0,new RNG(3));
    e.revisitYear=G.year;
    var hit=G.world.npcs.filter(function(n){return n.id===b.id;})[0];
    return {ok:!!e,id:e&&e.eventId,due:echoDue(e),blameMem:(hit&&hit.mem||[]).some(function(m){return /那件事上，你选了/.test(m.text||"");}),
      castN:(echoLiveCast(e)||[]).length};})()`);
  rec("带回声的事件落进旧事簿", seeded.ok === true, seeded.id);
  rec("当事人（背锅者）记住了这次选择", seeded.blameMem === true, "cast=" + seeded.castN);

  // ---------- 2. 到点回门：旧事真的作为新事件被端出来 ----------
  const fire = await page.eval(`(function(){
    var q0=G.queue.length;
    var out=[];var fired=echoTickYear(out);
    var h=G.queue[G.queue.length-1];
    var e=(G.echoes||[]).filter(function(x){return x.eventId==='t_echo';})[0];
    return {fired:fired.length,revisits:e&&e.revisits,lastY:e&&e.lastRevisitYear,y:G.year,
      queued:(G.queue.length>q0)||(h&&h.event),kicker:h&&h.event&&h.event.kicker,
      reports:out.join(" | "),choices:h&&h.event&&h.event.choices.length};})()`);
  rec("旧事按年份回门成一次新事件", fire.fired === 1 && fire.queued === true && fire.revisits === 1,
    JSON.stringify({ fired: fire.fired, kicker: fire.kicker, choices: fire.choices }));
  rec("回声事件是真三选一（有后果可点）", fire.choices >= 3, "choices=" + fire.choices);
  await page.eval(DRAIN);

  // ---------- 3. 终身只翻两次，第三次不再来 ----------
  const cap = await page.eval(`(function(){
    var n=0;
    for(var i=0;i<4;i++){
      G.year++;
      var e=(G.echoes||[]).filter(function(x){return x.eventId==='t_echo';})[0];
      if(!e)break;
      e.revisitYear=G.year;
      var f=echoTickYear([]);
      n+=f.length;
      ${DRAIN};
    }
    var e2=(G.echoes||[]).filter(function(x){return x.eventId==='t_echo';})[0];
    return {extra:n,revisits:e2&&e2.revisits,cap:ECHO_MAX_REVISIT};})()`);
  rec("同一件旧事最多被翻两次", cap.extra === 1 && (cap.revisits || 0) <= cap.cap,
    JSON.stringify(cap));

  // ---------- 4. 真实年度推进 → 编年史落页 ----------
  const seededGaz = await page.eval(`(function(){
    G.month=12;G.energy=100;G.queue=[];
    /* 年结发生在 G.year++ 之后，公报按"下一年的1月"入报才会被当年的编年史摘到 */
    pushGazette("plenum","全体会议公报","全会强调要把民生底线兜牢。",{year:G.year+1,month:1});
    pushGazette("plenum","全体会议公报","全会强调要把民生底线兜牢。",{year:G.year+2,month:2});
    window.confirm=function(){return true;};
    var y0=G.year;
    for(var i=0;i<2;i++){G.month=12;advanceMonth();${DRAIN};if(G.ended)break;G.energy=100;}
    var kinds={};(G.annals||[]).forEach(function(e){kinds[e.k]=1;});
    var econ=(G.annals||[]).filter(function(e){return e.k==='econ';}).slice(-1)[0];
    var polAll=(G.annals||[]).filter(function(e){return e.k==='pol';}).map(function(e){return e.t;}).join(" | ");
    return {y0:y0,y1:G.year,total:(G.annals||[]).length,kinds:Object.keys(kinds),
      econ:econ&&econ.t,polAll:polAll};})()`);
  rec("年度结算真的往编年史落页", seededGaz.total >= 3 && seededGaz.y1 > seededGaz.y0,
    JSON.stringify({ y: seededGaz.y0 + "→" + seededGaz.y1, total: seededGaz.total, kinds: seededGaz.kinds }));
  rec("经济页读的是真账（全国GDP/企业/债务）",
    /全国GDP/.test(seededGaz.econ || "") && /(万亿|在营企业)/.test(seededGaz.econ || ""),
    seededGaz.econ);
  rec("政事页摘到了当年公报/换届", /全会|公报|新一届/.test(seededGaz.polAll || ""), seededGaz.polAll);

  // ---------- 5. 编年史屏幕真实渲染 ----------
  const ui = await page.eval(`(function(){
    closeScreen();G.screen='annals';render();
    var t=document.body.innerText;
    var rows=document.querySelectorAll('.screen-body > div').length;
    return {open:t.indexOf('国家编年史')>=0,hasKind:/政事|经济|人事|派系|旧事/.test(t),
      yearHead:t.indexOf(' 年')>=0,rows:rows,screen:G.screen};})()`);
  rec("编年史屏幕可打开且按年归栏", ui.open === true && ui.hasKind === true && ui.yearHead === true,
    JSON.stringify(ui));
  try { await page.shot("_dev/shots/phase5/annals-screen.png"); } catch (e) {}
  await page.eval("(function(){closeScreen();return true;})()");

  // ---------- 6. 邸报被挤掉，编年史仍在 ----------
  const durable = await page.eval(`(function(){
    var before=(G.annals||[]).length;
    for(var i=0;i<40;i++)pushGazette("personnel","第"+i+"号任免","测试条目，用来把邸报挤满。");
    return {before:before,after:(G.annals||[]).length,gz:(G.gazette||[]).length,
      cap:GZ_CAP.big+GZ_CAP.personnel};})()`);
  rec("邸报定容淘汰不影响编年史", durable.after === durable.before,
    JSON.stringify(durable));

  // ---------- 7. 存档往返：编年史与旧事簿都在 ----------
  const trip = await page.eval(`(function(){
    var n0=(G.annals||[]).length,e0=(G.echoes||[]).length;
    manualSave();G=null;location.hash='#/start';render();continueGame();
    return {annals:n0,annals2:(G.annals||[]).length,echoes:e0,echoes2:(G.echoes||[]).length};})()`);
  rec("存档往返保留编年史与旧事簿",
    trip.annals === trip.annals2 && trip.echoes === trip.echoes2,
    JSON.stringify(trip));

  // ---------- 8. 无控制台异常 ----------
  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const f = results.filter(r => !r.ok).length;
  console.log(`\nSUMMARY: ${results.length - f}/${results.length}`);
  if (f) process.exitCode = 1;
}
