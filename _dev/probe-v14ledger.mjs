// P1f 台账与 UI：谋划卡显示阶段 / 已掌握情报 / 怀疑度 / 知情者；
// 因果链在人物档案「他记得的事」与历史年表（谋划筛选）可回看。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14ledger.mjs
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

  /* 0) 准备：两桩在施谋划（一桩执行中带情报与知情者，一桩准备中空台账） */
  const setup = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      G.energy=100;if(!G.schemes)G.schemes=[];
      var ts=schemeTargets().filter(function(x){return !G.schemes.some(function(s){return s.status==='active'&&s.target===x.n.id;});});
      if(ts.length<3)return {err:'few targets '+ts.length};
      var t1=ts[0].n,t2=ts[1].n,t3=ts[2].n;
      startScheme('sway',t1.id);
      startScheme('sway',t2.id);
      var s1=G.schemes.filter(function(s){return s.target===t1.id&&s.status==='active';})[0];
      var s2=G.schemes.filter(function(s){return s.target===t2.id&&s.status==='active';})[0];
      if(!s1||!s2)return {err:'no schemes'};
      var helpers=G.world.npcs.filter(function(n){return n.alive!==false&&n.status==='active'&&n.id!==PC_ID&&n.id!==t1.id&&n.id!==t2.id&&n.id!==t3.id;});
      var aid=helpers[0].id,aname=helpers[0].name;
      s1.phase='exec';s1.progress=52;s1.exposure=37;s1.power=44;
      s1.intel=['摸清了他的脾性与忌讳','知道他眼下最在意的那件事'];
      s1.agents=[aid];s1.witness=[aid];
      s2.phase='prep';s2.progress=8;s2.exposure=0;s2.power=40;s2.intel=[];s2.agents=[];s2.witness=[];
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var its=document.querySelectorAll('.sch-item');
      var it1=null,it2=null;
      for(var i=0;i<its.length;i++){
        var nm=(its[i].querySelector('.sch-t')||{}).textContent||'';
        if(nm===t1.name)it1=its[i];
        if(nm===t2.name)it2=its[i];
      }
      return {ok:true,t1:t1.id,n1:t1.name,t2:t2.id,n2:t2.name,t3:t3.id,n3:t3.name,aid:aid,aname:aname,
        nItems:its.length,
        it1:it1?{txt:it1.textContent,ph:!!it1.querySelector('.sch-phase.ph-exec'),
          intel:it1.querySelectorAll('.sch-intel li').length,
          meta:(it1.querySelector('.sch-meta')||{}).textContent||''}:null,
        it2:it2?{txt:it2.textContent,phPrep:!!it2.querySelector('.sch-phase'),intel:it2.querySelectorAll('.sch-intel li').length}:null};
    }catch(e){return {err:e.message};}
  })()`);
  const it1 = setup && setup.it1, it2 = setup && setup.it2;
  chk("CARD 执行中的谋划：阶段「执行」+ 已摸到的底细两条 + 知情者具名 + 起疑 37/100",
    !!setup && !setup.err && !!it1 && it1.ph && it1.intel === 2 &&
    it1.txt.indexOf("执行") >= 0 && it1.txt.indexOf("已摸到的底细") >= 0 &&
    it1.txt.indexOf("摸清了他的脾性与忌讳") >= 0 && it1.txt.indexOf("知道他眼下最在意的那件事") >= 0 &&
    it1.txt.indexOf("知情者：" + setup.aname) >= 0 && it1.meta.indexOf("他的起疑 37/100") >= 0,
    {err:setup && setup.err, it1:it1 && {ph:it1.ph,intel:it1.intel,meta:it1.meta,txt:it1.txt.slice(0,220)}});
  chk("CARD 准备中的谋划：阶段「准备」+ 空台账写「还在摸底」+ 知情者只有你自己",
    !!setup && !setup.err && !!it2 && it2.phPrep && it2.intel === 0 &&
    it2.txt.indexOf("准备") >= 0 && it2.txt.indexOf("还在摸底") >= 0 && it2.txt.indexOf("知情者：只有你自己") >= 0,
    {err:setup && setup.err, it2:it2 && {prep:it2.phPrep,intel:it2.intel,txt:it2.txt.slice(0,220)}});

  /* 1) 收网阶段：进度过 80 标「收网」 */
  const fin = await page.eval(`(function(){
    try{
      var s=G.schemes.filter(function(x){return x.target===${JSON.stringify(setup && setup.t1 || "")};})[0];
      s.progress=88;s.phase=schemePhaseOf(s);
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var its=document.querySelectorAll('.sch-item');
      for(var i=0;i<its.length;i++){
        var nm=(its[i].querySelector('.sch-t')||{}).textContent||'';
        if(nm===${JSON.stringify(setup && setup.n1 || "")}){
          return {phase:s.phase,cls:!!its[i].querySelector('.sch-phase.ph-fin'),txt:(its[i].querySelector('.sch-phase')||{}).textContent||''};
        }
      }
      return {err:'not found'};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CARD 进度过 80：阶段标「收网」",
    !!fin && !fin.err && fin.phase === "finalize" && fin.cls && fin.txt === "收网", fin);

  /* 2) 因果链·人物档案：排挤落空后目标记得这一手，「他记得的事」实渲染出来 */
  const memo = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      var t=findNpc(${JSON.stringify(setup && setup.t2 || "")});
      if(!t)return {err:'no t'};
      var s={id:'scL1',key:'marginalize',name:'排挤',target:t.id,tname:t.name,status:'active',months:2,
        power:45,progress:100,agents:[],evil:false,phase:'finalize',intel:[],exposure:0,witness:[]};
      var c0=(G.story&&G.story.chron)?G.story.chron.length:0;
      schemeAftermath(s,false);
      var arr=(G.story.mem&&G.story.mem[t.id])||[];
      var m0=arr[0]||{};
      var ch=G.story.chron[G.story.chron.length-1]||{};
      openPerson(t.id);
      var body=document.body.textContent||'';
      var hasMemo=body.indexOf('挡了一手')>=0&&body.indexOf('有人伸手来动我的位子')>=0;
      var hasSec=body.indexOf('他记得的事')>=0;
      closePerson();
      return {k:m0.k,t:m0.t,chKind:ch.kind,chTitle:ch.title,dChron:(G.story.chron.length-c0),hasMemo:hasMemo,hasSec:hasSec};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DOSSIER 排挤落空：目标记住「挡了一手」，人物档案「他记得的事」实渲染；纪事同步留痕",
    !!memo && !memo.err && memo.k === "挡了一手" && memo.t.indexOf("有人伸手来动我的位子") >= 0 &&
    memo.chKind === "scheme" && memo.chTitle === "有人把你的手挡了回来" && memo.dChron === 1 && memo.hasMemo && memo.hasSec, memo);

  /* 3) 因果链·延迟后续：构陷的初步结论过几个月落地，目标记得「立案」 */
  const later = await page.eval(`(function(){
    try{
      var t=findNpc(${JSON.stringify(setup && setup.t3 || "")});
      if(!t)return {err:'no t3'};
      t.probity=0.2;t.status='active';
      var y0=G.year,m0=G.month;
      schemeLater('fabricate_after',{id:'scL2',key:'fabricate',target:t.id,tname:t.name,months:2},3);
      var fired=0;
      for(var i=0;i<4;i++){G.month=(G.month%12)+1;if(G.month===1)G.year++;schemesAfterTick();fired=G.schemeAfter.length;}
      var arr=(G.story.mem&&G.story.mem[t.id])||[];
      var m0ch=arr[0]||{};
      var ch=G.story.chron[G.story.chron.length-1]||{};
      return {left:fired,k:m0ch.k,t:m0ch.t,status:t.status,chTitle:ch.title,chKind:ch.kind};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DELAY 构陷落地：三个月后初步结论出来，目标状态 investigate 且记住「立案」",
    !!later && !later.err && later.left === 0 && later.k === "立案" &&
    later.status === "investigate" && later.chTitle === "一纸材料立住了" && later.chKind === "scheme", later);

  /* 4) 历史年表：谋划因果链单列筛选，条目带「谋划」标与年月，可回看 */
  const tl = await page.eval(`(function(){
    try{
      G.screen='timeline';render();
      var wrap=document.querySelector('.tl-wrap');if(!wrap)return {err:'no tl'};
      var fbtns=document.querySelectorAll('.tl-f');
      var hasF=false;for(var i=0;i<fbtns.length;i++){if((fbtns[i].textContent||'').trim()==='谋划')hasF=true;}
      var allTxt=wrap.textContent||'';
      var items=wrap.querySelectorAll('.tl-item');
      var schItems=0,schTags=0;
      for(var j=0;j<items.length;j++){
        var tg=items[j].querySelector('.tl-tag');
        var tl=tg?(tg.textContent||''):'';
        if(tl==='谋划'){schTags++;}
      }
      var hasChain=allTxt.indexOf('有人把你的手挡了回来')>=0&&allTxt.indexOf('一纸材料立住了')>=0;
      HX.timeline.setFilter('scheme');
      var w2=document.querySelector('.tl-wrap');
      var it2=w2.querySelectorAll('.tl-item');
      var allSch=true;
      for(var k=0;k<it2.length;k++){var g2=it2[k].querySelector('.tl-tag');if(!g2||(g2.textContent||'').trim()!=='谋划')allSch=false;}
      var n2=it2.length;
      return {hasF:hasF,hasChain:hasChain,schTags:schTags,n2:n2,allSch:allSch};
    }catch(e){return {err:e.message};}
  })()`);
  chk("TIMELINE 历史年表：「谋划」筛选在位，当场留痕与延迟后续都进年表；筛选后只剩谋划条目",
    !!tl && !tl.err && tl.hasF && tl.hasChain && tl.schTags >= 2 && tl.n2 >= 2 && tl.allSch, tl);

  /* 5) 截图：谋划卡（桌面 + 390）与年表谋划筛选（桌面） */
  await page.eval(`(function(){
    try{
      HX.timeline.setFilter('all');
      if(typeof closePerson==='function')closePerson();
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var items=document.querySelectorAll('.sch-item');
      var el=items[0];
      for(var i=0;i<items.length;i++){
        var nm=(items[i].querySelector('.sch-t')||{}).textContent||'';
        if(nm===${JSON.stringify(setup && setup.n1 || "")})el=items[i];
      }
      if(el){var card=el;while(card&&card.className&&String(card.className).indexOf('card')<0)card=card.parentElement;if(card)card.scrollIntoView({block:'start'});}
    }catch(e){}
    return true;})()`);
  await sleep(400);
  await page.shot("_dev/shots/v14ledger-card-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval(`(function(){
    try{
      var items=document.querySelectorAll('.sch-item');
      var el=items[0];
      for(var i=0;i<items.length;i++){
        var nm=(items[i].querySelector('.sch-t')||{}).textContent||'';
        if(nm===${JSON.stringify(setup && setup.n1 || "")})el=items[i];
      }
      if(el){var card=el;while(card&&card.className&&String(card.className).indexOf('card')<0)card=card.parentElement;if(card)card.scrollIntoView({block:'start'});}
    }catch(e){}
    return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14ledger-card-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);
  await page.eval(`(function(){
    try{G.screen='timeline';HX.timeline.setFilter('scheme');}catch(e){}
    return true;})()`);
  await sleep(400);
  await page.shot("_dev/shots/v14ledger-timeline-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.shot("_dev/shots/v14ledger-timeline-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (7 - bad) + "/7 passed");
}
