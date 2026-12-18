// V9 真实对局整合测试：自动跑若干年，验证 V9 事件在真实月份推进中被触发、选择落档、回忆录可开、无报错
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',515007,'jianglan');
    G.autoPick=true;G.pace='year';go('#/game');
    window.__V9={fired:[],picked:0,errs:[],guard:0};
    return 1;})()`);
  await page.waitFor("G && G.juris");
  await new Promise(r => setTimeout(r, 300));

  const res = await page.eval(`(function(){
    var P=window.__V9;
    function drain(){
      var n=0;
      while(G.queue.length&&n<300){
        n++;var h=G.queue[0];
        try{
          if(h.tip)closeTip();
          else if(h.event){
            if(h.event.v9 && !h._v9counted){h._v9counted=1;P.fired.push(h.event._v9.pid);}
            if(!h._done){
              var g=choiceGates(h.event),ci=0;
              for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}
              if(h.event.v9)P.picked++;
              choose(ci);
              if(G.queue[0]===h&&h.event)choose(ci);
            }
          }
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
      if(typeof simBudgetFill==='function')simBudgetFill();else fillBudget();
      confirmBudget();if(G.screen==='budget')closeBudget();
    }
    var target=6; /* G.year 相对始年：>=6 即至少走过 5 个完整年度 */
    var loops=0;
    while(G.year<target&&loops<5000&&P.guard<60000){
      loops++;P.guard++;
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
    var s=G.story||{};
    return {year:G.year,month:G.month,ended:!!G.ended,loops:loops,fired:P.fired.slice(0,40),firedN:P.fired.length,uniq:Object.keys(P.fired.reduce(function(a,x){a[x]=1;return a;},{})).length,picked:P.picked,
      chron:(s.chron||[]).length,mem:Object.keys(s.mem||{}).length,ledger:(s.ledger||[]).length,conf:(s.conf||[]).length,
      seen:Object.keys(s.seen||{}),errs:P.errs.slice(0,5),whyEnd:G.ended?String(G.endReason||''):null};
  })()`);
  ok("real game advances 5 years without V9 errors", !res.errs.length && (res.year >= 6 || res.ended), { y: res.year, ended: res.ended, loops: res.loops, errs: res.errs });
  ok("V9 narrative events fire in real month flow", (res.seen || []).length >= 10 && res.picked >= 3, { queued: res.firedN, picked: res.picked, distinctPacks: (res.seen || []).length });
  ok("real choices accumulate chron/ledger/memory", res.chron >= 3 && (res.ledger >= 1 || res.mem >= 1), { chron: res.chron, ledger: res.ledger, mem: res.mem, conf: res.conf });

  const ui = await page.eval(`(function(){
    try{ if(G.ended){return {ended:true};} openScreen('memoir');render(); }catch(e){return {err:String(e)};}
    return {ended:!!G.ended};
  })()`);
  await new Promise(r => setTimeout(r, 300));
  if (!ui.ended) {
    const mem = await page.eval(`(function(){
      var scr=document.querySelector('.v9-mem-screen');
      var ch=document.querySelectorAll('.v9-chapter');
      var txt=scr?scr.textContent:'';
      return {scr:!!scr,ch:ch.length,chron:G.story.chron.length,txtLen:txt.length};
    })()`);
    ok("memoir renders after real multi-year run", mem.scr && mem.ch === 9 && mem.txtLen > 500, mem);
    await page.shot("_dev/shot-v9story-integration.png");
  }
  ok("no runtime/console errors during real run", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter(x => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
