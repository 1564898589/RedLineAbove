// 性能探针：20 年存档上的 render / 地图 / save / 存档体积
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
function j(o) { return JSON.stringify(o); }

const INIT = `(function(){
  window.confirm=function(){return true;};
  localStorage.clear();
  startGame('county',515007,'jianglan');
  G.autoPick=true;G.pace='year';go('#/game');
  window.__P={guard:0,errs:[]};
  return 1;})()`;

const STEP = (limitYear, quantum) => `(function(){
  var P=window.__P;
  function drain(){
    var n=0;
    while(G.queue.length&&n<300){
      n++;var h=G.queue[0];
      try{
        if(h.tip)closeTip();
        else if(h.event){if(!h._done){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}
          choose(ci);if(G.queue[0]===h&&h.event)choose(ci);}}
        else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}
        else if(h.yearReport)confirmYear();
        else if(h.endMonthConfirm)confirmEndMonth(true);
        else if(h.personResult)closePersonResult();
        else G.queue.shift();
      }catch(e){P.errs.push('queue:'+e.message);G.queue.shift();}
    }
  }
  function budgetFill(){
    if(!G.budget)G.budget=initBudget();
    if(typeof simBudgetFill==="function")simBudgetFill();else fillBudget();
    confirmBudget();if(G.screen==='budget')closeBudget();
  }
  var n=0;
  while(n<${quantum}&&G.year<=${limitYear}&&P.guard<40000){
    n++;P.guard++;
    if(G.ended)break;
    try{
      if(G.screen==='election'){if(G.elect&&G.elect.st){if(G.elect.st.phase==='campaign'){if(G.elect.st.result)electFinish();else electVote();}else electFinish();}else{G.screen=null;render();}continue;}
      if(G.screen==='budget'){budgetFill();continue;}
      if(G.meetState){var ms=G.meetState;if(ms.phase==='agenda'){meetingVote(0);continue;}meetingNext();continue;}
      if(G.screen==='meetpick'){var c0=G.sched&&G.sched.cur;closeScreen();var mt=meetingAvailable()[0];if(mt)openMeeting(mt);if(G.screen!=='meeting'&&G.sched&&G.sched.cur===c0)advanceSlot();continue;}
      if(G.screen){closeScreen();continue;}
      if(G.queue.length){drain();continue;}
      if(G.pendingBudget){budgetFill();continue;}
      paceStep();
    }catch(e){P.errs.push('loop:'+e.message);break;}
  }
  return {year:G.year,month:G.month,ended:G.ended,errs:P.errs.slice(0,3)};})()`;

const PERF = `(function(){
  function stats(a){a=a.slice().sort(function(x,y){return x-y;});
    return {n:a.length,med:+a[Math.floor(a.length/2)].toFixed(2),p95:+a[Math.min(a.length-1,Math.floor(a.length*0.95))].toFixed(2),max:+a[a.length-1].toFixed(2)};}
  /* 工位屏：连渲 15 次 */
  go('#/game');render();
  var rt=[];for(var i=0;i<15;i++){var a=performance.now();render();rt.push(performance.now()-a);}
  /* 地图：把地图层打开再渲 10 次 */
  var mapT=null;
  try{
    if(typeof mapSel!=="undefined")mapSel={d:0};
    var b=[];for(var k=0;k<10;k++){var t0=performance.now();render();b.push(performance.now()-t0);}
    mapT=stats(b);
  }catch(e){mapT='ERR:'+e.message;}
  /* 下钻一层县区图 */
  var drillT=null;
  try{
    G.tab='map';
    var b2=[];for(var k2=0;k2<10;k2++){var t1=performance.now();render();b2.push(performance.now()-t1);}
    drillT=stats(b2);
  }catch(e){drillT='ERR:'+e.message;}
  /* 存档：连存 5 次 */
  var sv=[];for(var s=0;s<5;s++){var t2=performance.now();save();sv.push(performance.now()-t2);}
  var bytes=0;try{bytes=(localStorage.getItem(slotKey(1))||'').length;}catch(e){}
  var nodes=document.querySelectorAll('*').length;
  return {year:G.year,npcs:G.world.npcs.length,render:stats(rt),map:mapT,drill:drillT,
    save:stats(sv),saveKB:+(bytes/1024).toFixed(0),domNodes:nodes,
    hist:G.history.length,annals:(G.annals||[]).length};})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(INIT);
  let st = null;
  for (let i = 0; i < 40; i++) {
    st = await page.eval(STEP(20, 300));
    if (st.ended || st.year >= 20) break;
  }
  console.log("RUN  :: " + j(st));
  const perf = await page.eval(PERF);
  console.log("PERF :: " + j(perf));
  console.log("ERRORS :: " + j(page.errors.slice(0, 3)));
  return true;
}
