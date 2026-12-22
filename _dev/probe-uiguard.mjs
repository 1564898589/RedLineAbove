// 弹窗与「继续」按钮的防重复结算、返回屏记号、屏上弹窗与点击回执（0.92.24）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = async (x, y) => {
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await sleep(200);
  };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0 && window.HX && HX.d20");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<80){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event)(function(){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);})();else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else G.queue.shift();}G.queue=[];return true;})()`);

  const prep = async (cur) => page.eval(`(function(){
    G.queue=[];G.screen=null;G.personView=null;G._personBack=null;G.ended=null;G.autoResting=false;
    G.sched.cur=${cur};G.energy=80;G.dicePrefs={speed:0,sound:false,anim:false};
    var cand=G.world.npcs.filter(function(n){return n.alive!==false&&n.status==='active'&&(typeof reachOf!=='function'||reachOf(n)<2);});
    var n=cand[0];G._pn=n.id;
    var rel=getRel(n.id);rel.like=40;rel.trust=20;rel.fear=0;rel.known=40;
    G.personView=n.id;render();return n.id;
  })()`);
  const clickPact = (txt) => page.eval(`(function(){var b=[].slice.call(document.querySelectorAll('button.pact')).filter(function(x){return x.textContent.indexOf(${JSON.stringify(txt)})>=0;})[0];if(!b||b.disabled)return false;b.click();return true;})()`);

  /* A. 同一次点击派发两遍：继续只推一格，不吞掉下一张卡（先走完骰子演出层） */
  await prep(2);
  const a0 = await page.eval(`(function(){
    var b=[].slice.call(document.querySelectorAll('button.pact')).filter(function(x){return x.textContent.indexOf('单独宴请')>=0;})[0];
    if(!b||b.disabled)return {no:1};
    b.click();
    var hasRoll=[].slice.call(document.querySelectorAll('button')).some(function(x){return x.textContent.trim()==='掷骰';});
    return {q0:G.queue.length,cur0:G.sched.cur,prep:hasRoll};
  })()`);
  if (!a0.no) {
    await page.eval(`(function(){var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='掷骰';})[0];if(b){b.click();b.click();}return true;})()`);
    await sleep(500);
    await page.eval(`(function(){var b=document.querySelector('.hxd-ov [data-act=ok]');if(b)b.click();return true;})()`);
    await sleep(500);
  }
  const d1 = await page.eval(`(function(){
    var c=document.querySelector('.overlay .modal .btn-row .btn.seal');
    if(!c)return {no:'cont'};
    var cur0=G.sched.cur,q0=G.queue.length;
    /* 第一遍正常结算后，手再点一次旧按钮（主线程被原生框挡住时真实会发生） */
    c.click();
    var cur1=G.sched.cur,q1=G.queue.length,k1=Object.keys(G.queue[0]||{})[0]||'';
    closePersonResult();
    var cur2=G.sched.cur,q2=G.queue.length,k2=Object.keys(G.queue[0]||{})[0]||'';
    return {cur0:cur0,cur1:cur1,cur2:cur2,q0:q0,q1:q1,q2:q2,k1:k1,k2:k2};
  })()`);
  ok("结果卡「继续」连点两遍：时段只推一格，新弹出来的卡不被顶掉",
    !a0.no && a0.prep && !d1.no && d1.cur1 === d1.cur0 + 1 && d1.cur2 === d1.cur1 && d1.q2 === d1.q1 && d1.k1 === d1.k2, {a0, d1});

  /* B. 关闭提示连点两遍不吃掉队里下一张 */
  const b = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.ended=null;
    G.queue.push({tip:{title:'甲',msg:'一',ok:true}},{tip:{title:'乙',msg:'二',ok:true}});
    render();
    var btn=document.querySelector('.overlay .modal .btn.seal');
    btn.click();btn.click();
    return {left:G.queue.length,title:G.queue[0]&&G.queue[0].tip&&G.queue[0].tip.title};
  })()`);
  ok("提示卡「知道了」连点两遍只关一张，下一张还在", b.left === 1 && b.title === "乙", b);

  /* C. 月末卡「下一月」连点两遍不吃掉后面排着的年报 */
  const c = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.ended=null;
    G.queue.push({endMonthConfirm:true,remain:0,digest:'案头 8 格'},{tip:{title:'后面的事',msg:'在',ok:true}});
    render();
    var btn=[].slice.call(document.querySelectorAll('.overlay .modal button')).filter(function(b){return b.textContent.indexOf('下一月')>=0;})[0];
    if(!btn)return {no:1};
    btn.click();btn.click();
    return {left:G.queue.length,key:Object.keys(G.queue[0]||{})[0]};
  })()`);
  ok("月末摘要「下一月」连点两遍不吃掉后面的卡", c.left === 1 && c.key === "tip", c);

  /* D. 从档案屏点人办完事：「回哪一屏」的记号不残留，之后从主界面点人关上不会跳档案 */
  await page.eval(`(function(){
    G.queue=[];G.screen='dossier';G.personView=null;G._personBack=null;G.ended=null;G.sched.cur=2;G.energy=80;render();
  })()`);
  const d0 = await page.eval(`(function(){
    var b=document.querySelector('button.mini-btn');if(!b)return null;
    b.scrollIntoView({block:'center'});var r=b.getBoundingClientRect();
    return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),hit:!!document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)};
  })()`);
  if (d0) await click(d0.x, d0.y);
  const dA = await page.eval(`({pv:G.personView,back:G._personBack,screen:G.screen})`);
  await clickPact("单独宴请");
  await page.eval(`(function(){var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='掷骰';})[0];if(b)b.click();return true;})()`);
  await sleep(500);
  await page.eval(`(function(){var b=document.querySelector('.hxd-ov [data-act=ok]');if(b)b.click();return true;})()`);
  await sleep(500);
  const dB = await page.eval(`(function(){var b=document.querySelector('.overlay .modal .btn-row .btn.seal');if(b)b.click();return {cur:G.sched.cur,back:G._personBack,screen:G.screen,pv:G.personView};})()`);
  ok("档案屏点人→单独宴请→继续：结果走完，返回记号清空",
    !!dA.pv && dA.back === "dossier" && dB.cur === 3 && dB.back === null, {dA, dB});
  await page.eval(`(function(){G.queue=[];G.screen=null;G.personView=null;G._personBack=null;G.ended=null;render();openPerson(G._pn);return true;})()`);
  await sleep(100);
  const dC = await page.eval(`(function(){closePerson();return {screen:G.screen,pv:G.personView,back:G._personBack};})()`);
  ok("之后从主界面点开同一个人再合上：留在主界面，不跳回档案屏",
    dC.screen === null && dC.pv === null && dC.back === null, dC);

  /* E. 手上有卡没看完时点动作按钮：看到一句回执，精力不动 */
  await page.eval(`(function(){G.queue=[];G.screen=null;G.personView=null;G._personBack=null;G.ended=null;G.sched.cur=2;G.energy=80;var rel=getRel(G._pn);render();})()`);
  const e = await page.eval(`(function(){
    G.queue.push({tip:{title:'占着',msg:'先看完',ok:true}});
    var e0=G.energy;
    interact(G._pn,'dine');
    var t=document.getElementById('toast');
    return {txt:t?t.textContent:'',shown:t?t.classList.contains('show'):false,e0:e0,e1:G.energy,q:G.queue.length,key:Object.keys(G.queue[0]||{})[0]};
  })()`);
  ok("队列里有卡时点动作：给一句提示，不扣精力、不改队列", e.e1 === 80 && e.key === "tip" && e.q === 1 && /先/.test(e.txt), e);

  /* F. 某一屏开着时排进来的卡要画在屏上，关掉后不留空壳 */
  const f = await page.eval(`(function(){
    G.queue=[];G.screen='dossier';G.personView=null;G._personBack=null;G.ended=null;render();
    enqueueTip('会前集体吹风','给屏上的弹窗用',true);
    var host=document.querySelector('.queue-host');
    var ov=host&&host.querySelector('.overlay');
    var b=ov&&ov.querySelector('.btn.seal');
    var r=b?b.getBoundingClientRect():null,hit=r?document.elementFromPoint(r.left+r.width/2,r.top+r.height/2):null;
    var onTop=!!ov&&(()=>{var all=document.elementsFromPoint(r?r.left+r.width/2:10,r?r.top+r.height/2:10);return all.some(function(el){return el===b;});})();
    var res={hasHost:!!host,hasOv:!!ov,btn:!!b,hitOk:!!hit&&(hit===b||b.contains(hit))&&!!onTop,title:(ov&&ov.querySelector('h2')||{}).textContent||''};
    if(b)b.click();
    var host2=document.querySelector('.queue-host');
    res.afterQ=G.queue.length;res.hostGone=!host2;res.stillDossier=G.screen==='dossier';
    return res;
  })()`);
  ok("屏上排进来的卡画得出来、按钮点得着，关掉后宿主清掉", f.hasHost && f.hasOv && f.btn && f.hitOk && f.afterQ === 0 && f.hostGone && f.stillDossier, f);

  /* G. 390 窄屏：点单独宴请→掷骰→演出层继续→结果卡继续，实际鼠标点得通 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(150);
  await prep(2);
  const gb = await page.eval(`(function(){var b=[].slice.call(document.querySelectorAll('button.pact')).filter(function(x){return x.textContent.indexOf('单独宴请')>=0;})[0];if(!b||b.disabled)return null;b.scrollIntoView({block:'center'});var r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
  if (gb) await click(gb.x, gb.y);
  const gr = await page.eval(`(function(){var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='掷骰';})[0];if(!b)return null;var r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),inView:r.top>=0&&r.bottom<=innerHeight,has:Object.keys(G.queue[0]||{})[0]==='personResult'};})()`);
  if (gr) await click(gr.x, gr.y);
  await sleep(500);
  await page.eval(`(function(){var b=document.querySelector('.hxd-ov [data-act=ok]');if(b)b.click();return true;})()`);
  await sleep(500);
  const gc = await page.eval(`(function(){var b=document.querySelector('.overlay .modal .btn-row .btn.seal');if(!b)return null;var r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),inView:r.top>=0&&r.bottom<=innerHeight};})()`);
  if (gc) await click(gc.x, gc.y);
  const gd = await page.eval(`({cur:G.sched.cur,q:(G.queue[0]||{}).personResult?1:0,qn:G.queue.length,headKey:(G.queue[0]&&Object.keys(G.queue[0])[0])||'',overlayLeft:!!document.querySelector('.overlay')})`);
  ok("390 窄屏：单独宴请→掷骰→揭晓→结果卡继续，一路看得见、点得动、时段往前走",
    !!gr && gr.has && gr.inView && !!gc && gc.inView && gd.cur === 3 && gd.q === 0 && (!gd.overlayLeft || gd.headKey !== 'personResult'), {gr, gc, gd});
  await page.send("Emulation.clearDeviceMetricsOverride");

  await page.eval(`(function(){G.queue=[];G.screen=null;G.personView=null;G._personBack=null;render();return true;})()`);
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}