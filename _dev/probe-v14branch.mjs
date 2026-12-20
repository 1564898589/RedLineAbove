// P1c 计谋结果分支与后续链：八类计谋得手/败露各有当场留痕（纪事/风闻/旁人关系/同派牵扯），
// 后续链定时落地（靠山按下/反查/当众被顶/假材料结论/旧事重提），随存档保留，风闻卡实渲染
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14branch.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(300);

  /* 1) 八类计谋：得手与败露各有当场留痕（纪事至少一条；部分带风闻） */
  const all8 = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      HX.story.ensure();
      var n=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
      var keys=['sway','gather','marginalize','sow','fabricate','poison','ambush','plant'];
      var out={},bad=[];
      keys.forEach(function(k){
        ['ok','no'].forEach(function(w){
          var s={id:'scB'+k+w,key:k,name:k,tname:n.name,target:n.id,sowTarget:n.id,months:2,power:50};
          var c0=G.story.chron.length;
          schemeAftermath(s,w==='ok');
          var d=G.story.chron.length-c0;
          if(d<1)bad.push(k+':'+w);
          out[k+':'+w]=d;
        });
      });
      return {bad:bad,out:out,sched:G.schemeAfter.length,
        kinds:G.schemeAfter.map(function(a){return a.kind;})};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ALL8 八类计谋得手/败露均落纪事（16 路全有）且挂出后续链（sway_after/gather_after/fabricate_after/grave_old/plant_after 等）",
    !!all8 && !all8.err && all8.bad.length === 0 && all8.sched >= 5 &&
    all8.kinds.indexOf("gather_after") >= 0 && all8.kinds.indexOf("fabricate_after") >= 0 &&
    all8.kinds.indexOf("grave_old") >= 0 && all8.kinds.indexOf("plant_after") >= 0 && all8.kinds.indexOf("sway_after") >= 0, all8);

  /* 2) 旁人/同派真的被改到：排挤得手 → 同派同僚好感下降；拉拢得手 → 身边那位外人好感下降并进风闻 */
  const third = await page.eval(`(function(){
    try{
      var pick=null;
      for(var i=0;i<G.world.npcs.length;i++){
        var t=G.world.npcs[i];if(!t.alive||t.id===PC_ID)continue;
        var co=G.world.npcs.filter(function(x){return x.alive&&x.id!==t.id&&x.id!==PC_ID&&x.faction&&x.faction===t.faction;});
        if(co.length){pick={t:t,co:co[0]};break;}
      }
      if(!pick)return {err:'no faction pair'};
      var r0=getRel(pick.co.id);r0.like=0;var b0=r0.like;
      schemeAftermath({id:'scBm',key:'marginalize',name:'排挤架空',tname:pick.t.name,target:pick.t.id,months:2,power:50},true);
      var dFac=r0.like-b0;
      var n=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID&&x.id!==pick.t.id;})[0];
      var s={id:'scBs',key:'sway',name:'拉拢结交',tname:pick.t.name,target:pick.t.id,months:2,power:50};
      var th=schemeThird(s);
      if(th)getRel(th.id).like=0;
      var b1=th?getRel(th.id).like:null;
      var rm0=G.world.rumors.length;
      schemeAftermath(s,true);
      var dTh=th?(getRel(th.id).like-b1):null;
      return {dFac:dFac,hasThird:!!th,dTh:dTh,rumorAdded:G.world.rumors.length-rm0,
        rumor:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("THIRD 旁人被改到：排挤得手同派同僚好感 -8；拉拢得手那位第三人好感 -7 并进风闻",
    !!third && !third.err && third.dFac === -8 && third.hasThird && third.dTh === -7 &&
    third.rumorAdded >= 1 && third.rumor.indexOf('近来和') >= 0, third);

  /* 3) 后续链到期落地：查账后续——有第三人则「按下去」（证据下降、第三人好感降、风闻），到期项从队列移除 */
  const follow = await page.eval(`(function(){
    try{
      var t=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
      var th=schemeThird({key:'gather',target:t.id});
      var sec={id:'skT',sid:t.id,name:t.name,type:'经济问题',evidence:60,hook:0,covered:false,dead:false,year:G.year};
      G.secrets.push(sec);
      if(G.schemeAfter)G.schemeAfter.length=0;
      schemeLater('gather_after',{id:'scBg',key:'gather',name:'搜集铁证',tname:t.name,target:t.id},3,{third:th?th.id:null});
      if(th)getRel(th.id).like=0;
      var before=G.story.chron.length;
      schemesAfterTick();
      var notYet=G.schemeAfter.length;
      G.year+=1;G.month=G.month;   /* 到期 */
      var l0=th?getRel(th.id).like:null;
      schemesAfterTick();
      var left=G.schemeAfter.length;
      return {notYet:notYet,left:left,dChron:G.story.chron.length-before,ev:sec.evidence,
        hasThird:!!th,dThird:th?(getRel(th.id).like-l0):null,
        rumor:(G.world.rumors[0]||{}).text||'',chron:(G.story.chron[G.story.chron.length-1]||{}).title||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FOLLOW 后续链：未到期不动，到期后落地——靠山按下（证据-12、第三人好感-10、纪事+风闻），队列清空",
    !!follow && !follow.err && follow.notYet === 1 && follow.left === 0 && follow.dChron >= 1 &&
    follow.hasThird && follow.dThird === -10 && follow.ev === 48 &&
    follow.rumor.indexOf("按了下去") >= 0 && follow.chron.indexOf("按下") >= 0, follow);

  /* 4) 构陷后续两分：底子不干净 → 坐实（立案）；底子干净 → 澄清（好感-25、记一笔愧疚、纪事点名没能扳倒） */
  const fab = await page.eval(`(function(){
    try{
      if(G.schemeAfter)G.schemeAfter.length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;});
      var lo=ns[0], hi=ns[1]||ns[0];
      lo.probity=0.2; hi.probity=0.85;
      lo.status='active'; hi.status='active';
      var reg0=(G.story.regrets||[]).length;
      schemeLater('fabricate_after',{id:'scBf1',key:'fabricate',name:'罗织构陷',tname:lo.name,target:lo.id},3);
      schemeLater('fabricate_after',{id:'scBf2',key:'fabricate',name:'罗织构陷',tname:hi.name,target:hi.id},3);
      G.year+=1;
      var hl0=getRel(hi.id).like;
      schemesAfterTick();
      var reg=(G.story.regrets||[]).length-reg0;
      var titles=G.story.chron.slice(-3).map(function(x){return x.title;});
      var rm=G.world.rumors.slice(0,4).map(function(x){return x.text;}).join('|');
      return {loStatus:lo.status,hiStatus:hi.status,hiDLike:getRel(hi.id).like-hl0,reg:reg,
        titles:titles,rmHasClarify:rm.indexOf('澄清')>=0,rmHasConclusion:rm.indexOf('有了初步结论')>=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FABRICATE 构陷后续：底子差的坐实立案；底子干净的澄清回岗、好感 -25、记一笔愧疚、纪事写明没能扳倒",
    !!fab && !fab.err && fab.loStatus === "investigate" && fab.hiStatus === "active" &&
    fab.hiDLike === -25 && fab.reg === 1 && fab.titles.indexOf("一纸材料没能扳倒他") >= 0 &&
    fab.rmHasClarify && fab.rmHasConclusion, fab);

  /* 5) 重罪旧事重提：一年多后落地——嫌疑 +3、愧疚 +1、纪事「旧事重提」、风闻见报 */
  const grave = await page.eval(`(function(){
    try{
      if(G.schemeAfter)G.schemeAfter.length=0;
      var t=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
      var s0=G.hidden.suspicion||0, r0=(G.story.regrets||[]).length;
      schemeLater('grave_old',{id:'scBp',key:'poison',name:'下毒',tname:t.name,target:t.id},14);
      G.year+=1;G.month=G.month;
      schemesAfterTick();
      var notYet=G.schemeAfter.length;
      G.year+=1;
      schemesAfterTick();
      var last=G.story.chron[G.story.chron.length-1]||{};
      return {notYet:notYet,left:G.schemeAfter.length,dSusp:(G.hidden.suspicion||0)-s0,dReg:(G.story.regrets||[]).length-r0,
        title:last.title,rumor:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("GRAVE 重罪旧事重提：14 个月内不落地，满一年多后嫌疑 +3、愧疚 +1、纪事「旧事重提」、风闻「私下议论」",
    !!grave && !grave.err && grave.notYet === 1 && grave.left === 0 && grave.dSusp === 3 && grave.dReg === 1 &&
    grave.title === "旧事重提" && grave.rumor.indexOf("私下议论") >= 0, grave);

  /* 6) 后续链随存档：挂一桩、存盘、重载后仍在 */
  const trip = await page.eval(`(function(){
    try{
      if(G.schemeAfter)G.schemeAfter.length=0;
      var t=G.world.npcs.filter(function(x){return x.alive&&x.id!==PC_ID;})[0];
      schemeLater('marg_back',{id:'scBz',key:'marginalize',name:'排挤架空',tname:t.name,target:t.id},2);
      save();flushSave();
      G=null;
      continueGame();
      var a=(G.schemeAfter||[])[0];
      return {n:(G.schemeAfter||[]).length,kind:a?a.kind:'',tid:a?a.tid:''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 后续链随存档保留：读档后 G.schemeAfter 仍在且条目原样",
    !!trip && !trip.err && trip.n === 1 && trip.kind === "marg_back" && trip.tid.length > 0, trip);

  /* 7) 风闻卡实渲染：新落下的风闻出现在主屏风闻卡里（桌面 + 390 截图） */
  const ui = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      pushRumor("insider","风闻 有人在会上顶了你一句，说你手伸得太长。",1,[]);
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var rows=document.querySelectorAll('.rumor-row');
      var hit=false;
      for(var i=0;i<rows.length;i++){if((rows[i].textContent||'').indexOf('手伸得太长')>=0)hit=true;}
      var targets=document.querySelectorAll('.card-h h2');
      var card=null;
      for(var j=0;j<targets.length;j++){if((targets[j].textContent||'').indexOf('风闻')>=0){card=targets[j];break;}}
      if(card)card.scrollIntoView({block:'start'});
      return {hit:hit,rows:rows.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 风闻卡：新落的谋划风闻真实渲染在风闻行里",
    !!ui && !ui.err && ui.hit && ui.rows >= 1, ui);
  await sleep(400);
  await page.shot("_dev/shots/v14branch-rumor-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval(`(function(){
    var hs=document.querySelectorAll('.card-h h2');
    for(var j=0;j<hs.length;j++){if((hs[j].textContent||'').indexOf('风闻')>=0){hs[j].scrollIntoView({block:'start'});break;}}
    return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14branch-rumor-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}
