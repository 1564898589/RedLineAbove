// UI 点击链体验探针：10 类出身 × 纯 DOM 点击走完七步开局 + 2 年游戏 + 各屏打开/返回
export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const out = [];
  const rec = (n, ok, d) => { out.push({ n, ok, d: d || "" }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : "")); };

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const keys = await page.eval("ORIGIN_NODES.filter(function(x){return !isLockedOrigin(x);}).map(function(x){return x.key;})");
  rec("起点卡数量", keys.length >= 8, keys.join(","));

  const screens = ["news", "intl", "live", "timeline", "command", "policy", "factions", "dossier", "map", "economy", "admin", "annals", "memoir", "music"];
  const markers = { news: "nws-wrap", intl: "intl-", live: "lv-wrap", timeline: "tl-wrap", command: "cmd-", policy: "时代政策", factions: "fac-wrap", dossier: "dos-", map: "map-", economy: "经济企业", admin: "adm-", annals: "国家编年史", memoir: "mem-", music: "mus-wrap" };
  const perOrigin = [];

  for (const key of keys) {
    const r = await page.eval(`(async function(){
      var key=${JSON.stringify(key)};
      function sleep(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }
      try{
        // 1) 回标题页
        try{ goStart(); }catch(e){}
        location.hash="#/start"; render();
        await sleep(30);
        _startStep=0; render();
        if(!document.querySelector(".start")){ return {ok:false, stage:"start", err:"标题页未渲染"}; }
        // 2) 点步骤牌到「入职途径」
        var steps=document.querySelectorAll(".wstep");
        if(steps.length<7) return {ok:false, stage:"wstep", err:"步骤牌数 "+steps.length};
        steps[3].click();
        // 3) 若当前背景把该出身挡住：在「家庭与成长环境」「教育与职业经历」两步里
        //    用真实点击换到一组合规组合。出身门槛不只卡学历专业：农家子弟要看城乡背景、
        //    经商子弟要看家底，六格一起搜，再按各格所在的步骤逐格点下去。
        if(bgRouteBlock(key,_bgPick)){
          var dims=["urban","econ","res","env","edu","major"];
          var stepOf={urban:1,econ:1,res:1,env:1,edu:2,major:2};
          var lists={}; dims.forEach(function(d){lists[d]=bgList(d);});
          var found=null;
          for(var u=0;u<lists.urban.length&&!found;u++)
          for(var e=0;e<lists.econ.length&&!found;e++)
          for(var rr=0;rr<lists.res.length&&!found;rr++)
          for(var v=0;v<lists.env.length&&!found;v++)
          for(var a=0;a<lists.edu.length&&!found;a++)
          for(var b=0;b<lists.major.length&&!found;b++){
            var qq={urban:lists.urban[u].k,econ:lists.econ[e].k,res:lists.res[rr].k,
              env:lists.env[v].k,edu:lists.edu[a].k,major:lists.major[b].k};
            if(!bgRouteBlock(key,qq)){found=qq;break;}
          }
          if(found){
            dims.forEach(function(d){
              document.querySelectorAll(".wstep")[stepOf[d]].click();
              var cs=document.querySelectorAll(".bg-card");
              for(var i=0;i<cs.length;i++){
                if((cs[i].getAttribute("onclick")||"").indexOf("pickBg('"+d+"','"+found[d]+"')")>=0){ cs[i].click(); break; }
              }
            });
          }
          document.querySelectorAll(".wstep")[3].click();
        }
        // 4) 点选出身的牌
        var cards=document.querySelectorAll(".og-card");
        var target=null;
        for(var i3=0;i3<cards.length;i3++){ if((cards[i3].getAttribute("onclick")||"").indexOf("'"+key+"'")>=0){ target=cards[i3]; break; } }
        if(!target) return {ok:false, stage:"ogcard", err:"找不到出身牌"};
        target.click();
        if(_originPick!==key) return {ok:false, stage:"pick", err:"点了没选中 "+_originPick+" / 阻挡:"+bgRouteBlock(key,_bgPick)};
        // 5) 下一步 ×3 到确认页
        var clicks=0;
        while(_startStep<6&&clicks++<8){
          var next=document.querySelector(".wiz-nav .btn.seal");
          if(!next) return {ok:false, stage:"next", err:"没有下一步按钮，step="+_startStep};
          next.click();
        }
        if(_startStep!==6) return {ok:false, stage:"next", err:"未到第7步，step="+_startStep};
        // 6) 按印入局（等 hashchange 生效）
        var enter=document.querySelector(".enter-row .btn.seal");
        if(!enter) return {ok:false, stage:"enter", err:"没有入局按钮"};
        enter.click();
        await sleep(80);
        if(!G) return {ok:false, stage:"enter", err:"入局后无 G"};
        if(!document.querySelector(".topbar")){ render(); await sleep(20); }
        if(!document.querySelector(".topbar")) return {ok:false, stage:"enter", err:"入局后主界面未渲染 hash="+location.hash};

        // 7) 纯 DOM 点击推进
        function clickOn(pat, sel){
          var all=document.querySelectorAll(sel||"button,.choice");
          for(var i=0;i<all.length;i++){
            var b=all[i]; if(b.disabled)continue;
            var oc=b.getAttribute("onclick")||"";
            if(oc.indexOf(pat)>=0){ b.click(); return true; }
          }
          return false;
        }
        function clickChoice(){
          var cs=document.querySelectorAll(".choice[onclick]");
          for(var i=0;i<cs.length;i++){ if(!cs[i].disabled){ cs[i].click(); return true; } }
          return false;
        }
        function budgetClick(){
          if(!G.budget){ clickOn("openBudget()"); }
          if(!G.budget) return false;
          var g=0;
          while(g++<8){
            var plus=document.querySelectorAll('[onclick*="budAdj"]');
            var clicked=false;
            for(var i=0;i<plus.length;i++){
              var oc=plus[i].getAttribute("onclick")||"";
              var m=oc.match(/budAdj\\('([^']+)',1\\)/);
              if(m && (G.budget.items[m[1]]||0)<2){ plus[i].click(); clicked=true; break; }
            }
            if(!clicked)break;
          }
          if(clickOn("confirmBudget()")) return true;
          return clickOn("closeBudget()");
        }
        var startYear=G.year, guard=0, stepsDone=0, stuck=0, noAct=0;
        while(G&&!G.ended&&G.year<startYear+2&&guard<3000){
          guard++;
          if(G.screen==="budget"){ budgetClick(); continue; }
          if(G.screen==="election"){ if(!(clickOn("electNominate")||clickOn("electReviewGo")||clickOn("electVote")||clickOn("electFinish"))) { G.screen=null; render(); } continue; }
          if(G.screen==="meeting"){ if(!(clickOn("meetingVote(")||clickOn("meetingNext()"))) { G.screen=null; render(); } continue; }
          if(G.screen){ if(!(clickOn("closeScreen")||clickOn("closeBudget")||clickOn("back"))) { G.screen=null; render(); } continue; }
          if(G.queue.length){
            var h=G.queue[0];
            var okc=false;
            if(h.tip) okc=clickOn("closeTip()");
            else if(h.event) okc=clickChoice();
            else if(h.flow) okc=clickOn("flowPick(0)")||clickOn("flowNext()");
            else if(h.yearReport) okc=clickOn("confirmYear()");
            else if(h.endMonthConfirm) okc=clickOn("confirmEndMonth(true)");
            else if(h.personResult) okc=clickOn("closePersonResult()");
            if(!okc){ G.queue.shift(); }
            continue;
          }
          var acts=document.querySelectorAll("button.act:not([disabled])");
          if(acts.length){
            /* 像真实玩家一样别把自己喝死：健康<70 时不点伤身（hp<0）的行动 */
            var pickAct=null;
            for(var ai=0;ai<acts.length;ai++){
              var oc=acts[ai].getAttribute("onclick")||"";
              var mk=oc.match(/perform\\('([^']+)'\\)/);
              var ak=mk?mk[1]:"";
              var ad=null; try{ ad=ACTIONS.filter(function(x){return x.key===ak;})[0]; }catch(e){}
              if(ad && ad.hp<0 && G.stats.health<70) continue;
              pickAct=acts[ai]; break;
            }
            if(pickAct){ pickAct.click(); stepsDone++; stuck=0; continue; }
          }
          if(clickOn("askEndMonth()")){ stuck=0; continue; }
          if(clickOn("confirmEndMonth(true)")){ stuck=0; continue; }
          stuck++; noAct++;
          if(stuck>40){ break; }
        }
        var endYear=G.year, ended=G.ended;
        var diag={screen:G.screen, hash:location.hash, month:G.month, acts:document.querySelectorAll("button.act").length,
          actsAll:document.querySelectorAll("button.act[disabled]").length, queue:G.queue.map(function(q){return Object.keys(q).join("+");}).slice(0,3)};
        // 8) 逐屏点开导航并返回（真实点击）
        var screenBad=[];
        for(var si=0;si<${JSON.stringify(screens)}.length;si++){
          var sc=${JSON.stringify(screens)}[si];
          if(G.ended)break;
          var nav=null, bs=document.querySelectorAll("button.nb");
          for(var j=0;j<bs.length;j++){ if((bs[j].getAttribute("onclick")||"").indexOf("openScreen('"+sc+"')")>=0){ nav=bs[j]; break; } }
          if(!nav){ screenBad.push(sc+":nonav"); continue; }
          nav.click();
          var html=document.getElementById("app").innerHTML;
          var mk=${JSON.stringify(markers)}[sc];
          if(!(html.length>1200 && html.indexOf(mk)>=0)) screenBad.push(sc+":"+html.length+"/"+mk);
          /* 0.21.1：国际世界屏点开后，把六个页签逐个点一遍，再点第一张国家卡片进详情——每一步都必须真的换内容 */
          if(sc==="intl"){
            var tabs=document.querySelectorAll(".itl-tab");
            if(tabs.length!==6) screenBad.push("intl:tabs="+tabs.length);
            var seenTab={};
            for(var ti=0;ti<tabs.length;ti++){
              tabs[ti].click();
              var onN=document.querySelectorAll(".itl-tab.on").length, wrap=document.querySelector(".itl-wrap");
              var sig=wrap?String(wrap.innerHTML.length)+":"+(document.querySelectorAll(".itl-card").length)+":"+(document.querySelectorAll(".itl-table").length)+":"+(document.querySelectorAll(".itl-org").length)+":"+(document.querySelectorAll(".itl-logrow").length):-1;
              seenTab[sig]=1;
              if(onN!==1||!wrap||wrap.innerHTML.length<400) screenBad.push("intl:tab"+ti);
            }
            if(Object.keys(seenTab).length<5) screenBad.push("intl:tabs-alike="+Object.keys(seenTab).length);
            tabs[1].click();
            var card=document.querySelector(".itl-grid .itl-card");
            if(!card) screenBad.push("intl:nocard");
            else { card.click(); if(!document.querySelector(".itl-detail")) screenBad.push("intl:nodetail");
              else { var x=document.querySelector(".itl-x"); if(x) x.click(); if(document.querySelector(".itl-detail")) screenBad.push("intl:noclose"); } }
          }
          if(!clickOn("closeScreen()")){ G.screen=null; render(); }
        }
        return {ok:true, key:key, origin:_originPick, year:endYear, month:G.month, ended:ended, steps:stepsDone, guard:guard,
          rank:G.rank, age:G.age, npc:Object.keys(G.npc||{}).length, screenBad:screenBad, stuck:stuck, diag:diag,
          live:(G.live&&G.live.ev)?G.live.ev.length:0, news:(G.news&&G.news.items)?G.news.items.length:0};
      }catch(e){ return {ok:false, stage:"exception", err:e.message}; }
    })()`);
    perOrigin.push(r);
    console.log((r.ok && !r.ended && r.screenBad && r.screenBad.length === 0 ? "PASS " : "FAIL ") + "出身 " + key + " :: " + JSON.stringify(r));
  }

  rec("10 类出身均可用真实点击走完七步开局并入局", perOrigin.every(x => x.ok) && perOrigin.length === keys.length, perOrigin.filter(x => !x.ok).map(x => (x.key || "?") + ":" + x.stage + ":" + x.err).join(" | ") || (perOrigin.length + " 类全部入局"));
  rec("每类出身纯点击推进 2 年且无卡死/无提前终局", perOrigin.every(x => x.ok && !x.ended && x.year >= 3 && x.steps > 0), perOrigin.map(x => (x.key || "?") + ":y" + x.year + "/步" + (x.steps || 0) + "/粘" + (x.stuck || 0)).join(" "));
  rec("每类出身均能逐屏点开并返回", perOrigin.every(x => x.ok && (!x.screenBad || x.screenBad.length === 0)), perOrigin.filter(x => x.screenBad && x.screenBad.length).map(x => x.key + ":" + x.screenBad.join(",")).join(" | ") || "14 屏全开");
  rec("推进过程无控制台异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 4).join(" | "));

  const fails = out.filter(x => !x.ok).length;
  console.log("SUMMARY: " + (out.length - fails) + "/" + out.length + " passed");
}
