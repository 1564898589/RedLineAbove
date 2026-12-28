// probe-clickgate.mjs —— P0-2 点击反馈防回归闸门（正式探针）
// 口径：复用 probe-uiwalk 的进屏方式，逐屏/逐弹窗收集可见 [onclick]：
//  (a) 处理函数必须已定义（顶层函数根名 typeof !== undefined）
//  (b) 控件要么可点，要么 disabled 且带原因（title / aria-label / 内联原因文字）
//  (c) 可点的控件真实 click 后 540ms 内必须有反馈：G 变化 / DOM 变化 / toast / alert 之一
// 白名单（不算缺陷，输出计数）：选中态页签（class 含 on/active/cur/sel/current）、window.print()、
// 纯 event.stopPropagation()/return false、会离开本局的入口（location.reload/href、window.open）。
// 恢复：每点一次用 G 快照 + 清浮层全局变量还原，再重进该状态，避免互相污染。
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");

  // 推到中局（14 年），让各屏都有内容可查（同 probe-uiwalk）
  const prep = await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',777001,'jianglan');
    var rs=window.render,sv=window.save;
    window.render=function(){};window.save=function(){};
    try{
      G.queue=[];G.screen=null;G.paceHold=true;
      simDrainUi();
      simRunYears(14,{persona:'balanced'});
    }catch(e){}
    window.render=rs;window.save=sv;
    G.screen=null;G.flow=null;G.paceHold=true;
    return {year:G.year,rank:G.rank,ended:G.ended||null,npc:(G.npcs||[]).length,queue:(G.queue||[]).length};
  })()`);
  console.log("PREP :: " + JSON.stringify(prep));

  /* 模拟期排定的「风闻」定时 toast 会在随后 450ms 内陆续弹出；等它们走完再开闸，避免误记成点击反馈 */
  await new Promise(r => setTimeout(r, 1000));
  await page.eval(`(function(){var t=document.getElementById("toast");if(t){t.textContent="";t.classList.remove("show");}return true;})()`);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });

  // 注入闸门（页面内常驻）
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    window.prompt=function(){return null;};
    window.alert=function(){window.__cgAlert=(window.__cgAlert||0)+1;};
    /* headless 下文档无焦点，clipboard.writeText 必抛 NotAllowedError；真机点击是用户手势。此处换成可解析实现，专测提示链路 */
    try{Object.defineProperty(window.navigator,"clipboard",{configurable:true,value:{writeText:function(){return Promise.resolve();}}});}catch(e){}

    window.__cgClean=function(){
      try{
        _apDoc=null;_meetDoc=null;_leaveDoc=null;_dutyDoc=null;_talkDoc=null;_aptDoc=null;
        _deptDoc=null;_invDoc=null;_sumDoc=null;_repDoc=null;_noticeDoc=null;_askDoc=null;_letterDoc=null;_briefKey=null;
      }catch(e){}
      /* 挂在 body 上的弹层（场面/外部政局/大会看板/各说/弧光等）每次点前收掉：旧节点复用时只换 innerHTML，不再算作新弹层 */
      try{
        var sel=((typeof _MODAL_SEL==="string")?_MODAL_SEL:".overlay,.hs-modal")+",.annc-ov,.annc-rem-ov";
        var kids=document.body.children;
        for(var ci=kids.length-1;ci>=0;ci--){
          var kk=kids[ci];
          if(!kk||kk.id==="app")continue;
          try{ if(kk.matches&&kk.matches(sel))kk.parentNode.removeChild(kk); }catch(eRm){}
        }
      }catch(e){}
      try{if(location.hash!=="#/game")location.hash="#/game";}catch(e){}
    };

    window.__cgStates=function(){
      var states=[];
      function add(name,enter){states.push({name:name,enter:enter});}
      function reset(){
        try{G.screen=null;G.flow=null;G.queue=[];G.personView=null;G.sowPick=null;G.meetState=null;}catch(e){}
        window.__cgClean();
      }
      add("board",function(){reset();render();});
      /* 导航栏里出现的每一屏都走真实入口 openScreen */
      var seen={};
      try{
        reset();render();
        var bs=document.querySelectorAll("button.nb[onclick]");
        for(var i=0;i<bs.length;i++){
          var oc=bs[i].getAttribute("onclick")||"";
          var m=oc.match(/openScreen\\('([a-z]+)'\\)/);
          if(m&&!seen[m[1]]){seen[m[1]]=1;(function(id){add("screen:"+id,function(){reset();openScreen(id);});})(m[1]);}
        }
      }catch(e){}
      if(!seen.rank)add("screen:rank",function(){reset();G.screen="rank";render();});
      add("screen:slots",function(){reset();G.screen="slots";render();});
      add("screen:meetpick",function(){reset();openMeetingPicker();});
      add("screen:budget",function(){reset();openBudget();});
      add("screen:charter",function(){reset();try{charterOpen();}catch(e){}});
      if(typeof isTopRank==="function"&&isTopRank())add("screen:top",function(){reset();G.screen="top";render();});
      add("screen:meeting",function(){reset();G.lastMeetMo=0;G.energy=100;try{openMeeting();}catch(e){}});
      add("screen:election",function(){reset();try{startElection(12);}catch(e){}});
      add("screen:ent",function(){
        reset();
        var id=null;
        try{
          var L=G.juris.prov.list;
          for(var i=0;i<L.length&&!id;i++){var es=L[i].enterprises||[];for(var j=0;j<es.length;j++)if(es[j]&&es[j].id){id=es[j].id;break;}}
        }catch(e){}
        if(id&&window.HX&&HX.assets&&HX.assets.openEnt)HX.assets.openEnt(id);
      });
      /* 弹窗类浮层：事件卡 / 人物卡 / 提示 / 办后纪要 / 人物结果卡 / 年终报告 / 三步剧本 / 月末确认 / 行动预览 */
      add("modal:event",function(){
        reset();
        try{
          var p=HX.story.packById["v9-gov-06"];
          if(p)HX.story.fire(p,HX.story.ctx(),{});
        }catch(e){}
        render();
      });
      add("modal:person",function(){
        reset();
        try{
          var c=HX.story.ctx(),n=c.active&&c.active[0];
          if(n)openPerson(n.id);
        }catch(e){}
      });
      add("modal:tip",function(){
        reset();
        G.queue=[{tip:{title:"提示",msg:"这是一条测试提示，点一下知道了就关掉。",ok:true}}];
        render();
      });
      add("modal:actRecord",function(){
        reset();
        G.queue=[{actRecord:{title:"信访接访",when:absYear()+"年"+G.month+"月",did:"在现场坐班一上午，接了三桩来访。",effects:"口碑 +1，信任 +1"}}];
        render();
      });
      add("modal:personResult",function(){
        reset();
        G.queue=[{personResult:{act:"谈心谈话",name:"刘宇立",ok:true,msg:"话说到一半，对方态度松动了些。",say:"这事我心里有数。"}}];
        render();
      });
      add("modal:yearReport",function(){
        reset();
        G.queue=[{yearReport:true,decision:{rating:"称职",action:""},reports:["这一年按部就班。"],appr:82}];
        render();
      });
      add("modal:flow",function(){
        reset();
        try{openFlow("nego");}catch(e){}
        render();
      });
      add("modal:endMonth",function(){
        reset();
        G.queue=[{endMonthConfirm:true,remain:2}];
        render();
      });
      add("modal:brief",function(){
        reset();
        _briefKey=ACTIONS[0].key;
        render();
      });
      return states;
    };
    window.__cgStatesList=window.__cgStates();

    function cgVisible(el){
      if(!el)return false;
      var s=null;try{s=getComputedStyle(el);}catch(e){}
      if(s&&(s.display==="none"||s.visibility==="hidden"||parseFloat(s.opacity)===0))return false;
      var r=el.getBoundingClientRect();
      if(r.width<1||r.height<1)return false;
      return true;
    }
    window.__cgCollect=function(){
      var app=document.getElementById("app")||document.body;
      /* 弹窗打开时只扫浮层里的控件：底层主屏被遮住，不在本次状态的可点范围 */
      var ov=app.querySelector(".overlay");
      var root=ov||app;
      var all=root.querySelectorAll("[onclick]");
      var out=[];
      for(var i=0;i<all.length;i++){if(cgVisible(all[i]))out.push(all[i]);}
      return out;
    };

    var CG_KW={if:1,for:1,while:1,switch:1,return:1,function:1,catch:1,typeof:1,new:1,delete:1,void:1,in:1,of:1,var:1,let:1,const:1,else:1,do:1,throw:1};
    var CG_BUILTIN={this:1,event:1,document:1,window:1,console:1,String:1,Number:1,Array:1,Math:1,JSON:1,Object:1,Date:1,parseInt:1,parseFloat:1,isNaN:1,RegExp:1,Error:1,Boolean:1,setTimeout:1,clearTimeout:1,encodeURIComponent:1,decodeURIComponent:1,alert:1,confirm:1,prompt:1,G:1,HX:1};
    window.__cgUndef=function(src){
      var re=/\\b([A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*)\\s*\\(/g;
      var bad=[],m;
      while((m=re.exec(src))){
        var name=m[1],root=name.split(".")[0];
        if(CG_KW[root]||CG_BUILTIN[root])continue;
        if(typeof window[root]==="undefined")bad.push(name);
      }
      return bad;
    };

    window.__cgDisabled=function(el){
      if(el.disabled===true)return true;
      if(el.getAttribute("aria-disabled")==="true")return true;
      var cls=String(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className||"");
      if(/(^|\\s)(locked|disabled|is-disabled)(\\s|$)/.test(cls))return true;
      return false;
    };
    window.__cgReason=function(el){
      var t=el.getAttribute("title")||el.getAttribute("aria-label")||"";
      if(t.trim())return t.trim();
      try{var p=el.closest("[title]");if(p&&p!==el){var pt=p.getAttribute("title")||"";if(pt.trim())return pt.trim();}}catch(e){}
      if(el.querySelector&&el.querySelector(".choice-lock"))return "inline-lock";
      var txt=(el.textContent||"").replace(/\\s+/g," ").trim();
      if(txt.length>=14&&/[，。；：！？]|原因|需|先|不满|不够|已|没有|暂|无法/.test(txt))return "inline";
      return null;
    };

    window.__cgSkip=function(el,src){
      var cls=String(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className||"");
      if(/(^|\\s)(on|active|cur|sel|current|is-on|is-active|chosen|selected)(\\s|$)/.test(cls))return "selected-tab";
      if(/window\\.print\\s*\\(/.test(src))return "print";
      if(/^\\s*(event\\.stopPropagation\\(\\);?|return\\s+false;?)\\s*$/.test(src))return "noop-guard";
      if(/location\\.(reload|href|assign|replace)|window\\.open\\s*\\(/.test(src))return "leave-game";
      if(/(^|\\s)wm-sea(\\s|$)/.test(cls))return "map-surface";
      if(/(^|\\s)hb-it(\\s|$)/.test(cls)&&/(^|\\s)op(\\s|$)/.test(cls))return "selected-entry";
      if(/^\\s*impBrowse\\(\\)\\s*;?\\s*$/.test(src))return "file-dialog";
      if(/(^|\s)skip-link(\s|$)/.test(cls))return "skip-focus";
      var am=src.match(/HX\.news\.openArticle\('([^']+)'\)/);
      if(am&&window.G&&G.news&&G.news.view===am[1])return "already-open-article";
      return null;
    };

    window.__cgClick=async function(el){
      var app=document.getElementById("app")||document.body;
      var tEl=document.getElementById("toast");
      if(tEl){tEl.textContent="";tEl.classList.remove("show");}
      var domBefore=app.innerHTML;
      function ovSig(){
        try{
          var sel=((typeof _MODAL_SEL==="string")?_MODAL_SEL:".overlay,.hs-modal")+",.annc-ov,.annc-rem-ov";
          var ovs=document.querySelectorAll(sel), s="";
          for(var oi=0;oi<ovs.length;oi++){ s+=(ovs[oi].id||ovs[oi].className||"ov")+"#"+String(ovs[oi].innerHTML||"").length+"|"; }
          return document.body.children.length+":"+s;
        }catch(e){ return ""; }
      }
      var ovBefore=ovSig();
      var gBefore="";try{gBefore=JSON.stringify(G);}catch(e){}
      /* 只认文本变化：toast 的自动收起定时器只摘 show 类，不能算反馈 */
      var toastBefore=tEl?tEl.textContent:"";
      window.__cgAlert=window.__cgAlert||0;
      var alertBefore=window.__cgAlert;
      var err=null;
      try{
        /* SVG 节点没有 .click()，统一走真实点击事件派发（冒泡 + 可取消） */
        var evt=new MouseEvent("click",{bubbles:true,cancelable:true,view:window});
        el.dispatchEvent(evt);
      }catch(e){err=String(e&&e.message||e);}
      var t0=Date.now(),hit=null;
      if(err)hit="error";
      while(!hit&&Date.now()-t0<540){
        await new Promise(function(r){setTimeout(r,25);});
        if((window.__cgAlert||0)!==alertBefore){hit="alert";break;}
        if(tEl&&tEl.textContent!==toastBefore){hit="toast";break;}
        var domNow=app.innerHTML;
        if(domNow!==domBefore){hit="dom";break;}
        /* 挂在 body 上的弹层（各说/弧光/外部政局/场面演出/会议枢纽）不在 #app 里，也算反馈 */
        if(ovSig()!==ovBefore){hit="modal";break;}
        var gNow="";try{gNow=JSON.stringify(G);}catch(e){}
        if(gNow!==gBefore){hit="g";break;}
      }
      return {hit:hit||"none",err:err};
    };

    window.__cgRunState=async function(st,snap){
      var res={name:st.name,buttons:0,clickable:0,disabled:0,whitelist:0,undef:[],badsyn:[],noTitle:[],nofeedback:[],cerr:[]};
      function enter(){
        try{G=JSON.parse(snap);}catch(e){}
        window.__cgClean();
        try{st.enter();}catch(e){res.enterErr=String(e&&e.message||e);}
      }
      enter();
      var els=window.__cgCollect();
      res.buttons=els.length;
      var metas=[];
      for(var i=0;i<els.length;i++){
        var el=els[i],src=el.getAttribute("onclick")||"";
        var meta={i:i,src:src,label:(el.textContent||"").replace(/\\s+/g," ").trim().slice(0,24),cls:String(el.className||"").slice(0,30)};
        var bad=window.__cgUndef(src);
        if(bad.length)res.undef.push({label:meta.label,src:src.slice(0,60),bad:bad});
        try{new Function("event",src);}catch(e){res.badsyn.push({label:meta.label,src:src.slice(0,80),err:String(e.message)});}
        if(window.__cgDisabled(el)){
          res.disabled++;
          if(!window.__cgReason(el))res.noTitle.push({label:meta.label,src:src.slice(0,60),cls:meta.cls});
        }else{
          var sk=window.__cgSkip(el,src);
          if(sk)res.whitelist++;
          else{res.clickable++;metas.push(meta);}
        }
      }
      for(var k=0;k<metas.length;k++){
        var m=metas[k];
        enter();
        var els2=window.__cgCollect();
        var el2=els2[m.i];
        if(!el2||(el2.getAttribute("onclick")||"")!==m.src){
          el2=null;
          for(var j=0;j<els2.length;j++){if((els2[j].getAttribute("onclick")||"")===m.src){el2=els2[j];break;}}
        }
        if(!el2)continue;
        var r=await window.__cgClick(el2);
        if(r.hit==="none")res.nofeedback.push({label:m.label,src:m.src.slice(0,80),cls:m.cls});
        if(r.hit==="error"||r.err)res.cerr.push({label:m.label,src:m.src.slice(0,60),err:r.err||"throw"});
      }
      return res;
    };
    window.__cgRunIdx=function(i){return window.__cgRunState(window.__cgStatesList[i],window.__cgSnap);};
    return true;
  })()`);

  let pass = 0, fail = 0;
  const rec = (n, ok, d) => { console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? " :: " + JSON.stringify(d) : "")); ok ? pass++ : fail++; };

  // 自检：注入死键 / 禁用无原因 / 点了无反馈 三类都必须能检出，证明 0 缺陷不是空过
  const sc = await page.eval(`(async function(){
    G.screen=null;G.queue=[];G.personView=null;render();
    /* 自检只验闸门本身：把 #app 临时让给一个静止容器，后台钟点改真屏也不算反馈 */
    var realApp=document.getElementById("app");
    if(realApp)realApp.id="__cgRealApp";
    var app=document.createElement("div");app.id="app";document.body.appendChild(app);
    var b1=document.createElement("button");b1.setAttribute("onclick","__cgNoSuchFn(1)");b1.textContent="自检死键";
    var b2=document.createElement("button");b2.setAttribute("onclick","window.__cgSelfNop=1");b2.disabled=true;b2.textContent="禁用无原因";
    var b3=document.createElement("button");b3.setAttribute("onclick","window.__cgSelfNop=(window.__cgSelfNop||0)+1");b3.textContent="点了也无反馈";
    var b4=document.createElement("button");b4.setAttribute("onclick","__cgBroken(");b4.textContent="引号断掉";
    app.appendChild(b1);app.appendChild(b2);app.appendChild(b3);app.appendChild(b4);
    var undef=window.__cgUndef(b1.getAttribute("onclick"));
    var noTitle=window.__cgDisabled(b2)&&!window.__cgReason(b2);
    var synBad=false;try{new Function("event",b4.getAttribute("onclick")||"");}catch(e){synBad=true;}
    var rs=window.render,sv=window.save;window.render=function(){};window.save=function(){};
    var r=await window.__cgClick(b3);
    window.render=rs;window.save=sv;
    if(app.parentNode)app.parentNode.removeChild(app);
    if(realApp)realApp.id="app";
    return {undef:undef.length,noTitle:!!noTitle,synBad:synBad,hit:r.hit};
  })()`);
  rec("自检：注入死键 / 禁用无原因 / 引号断掉 / 点了无反馈 四类都能检出（0 缺陷不是空过）",
    sc.undef >= 1 && sc.noTitle && sc.synBad && sc.hit === "none", sc);

  /* 文书入口实测：主屏「近三年」这一批 attrCallArg 修复的链接，真点必须弹出文书 */
  const doc = await page.eval(`(async function(){
    try{
      G.screen=null;G.queue=[];G.flow=null;G.personView=null;
      try{_apDoc=null;}catch(e){}
      render();
      var a=document.querySelector('[onclick^="openAppDoc("]');
      if(!a)return {err:"no link"};
      var src=a.getAttribute("onclick"),synOk=true;
      try{new Function("event",src);}catch(e){synOk=false;}
      a.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window}));
      await new Promise(function(r){setTimeout(r,150);});
      var ov=document.querySelector(".overlay"),t=ov?ov.textContent:"";
      var hasTitle=t.indexOf("考核登记表")>=0;
      try{HX.apprdoc.close();}catch(e){}
      return {src:src.slice(0,46),synOk:synOk,overlay:!!ov,hasTitle:hasTitle};
    }catch(e){return {err:String(e&&e.message||e)};}
  })()`);
  rec("文书入口实测：主屏「近三年」的考核登记表链接语法合法，点开真的出现文书弹窗",
    !!doc && !doc.err && doc.synOk && doc.overlay && doc.hasTitle, doc);

  /* 证据截图：同一入口重开一次，桌面 + 390 各一张 */
  await page.eval(`(function(){
    G.screen=null;G.queue=[];G.flow=null;G.personView=null;G.paceHold=true;render();
    var a=document.querySelector('[onclick^="openAppDoc("]');
    if(a)a.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window}));
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 350));
  await page.shot("_dev/shots/clickgate-appdoc-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 350));
  await page.shot("_dev/shots/clickgate-appdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await new Promise(r => setTimeout(r, 200));
  await page.eval("(function(){try{HX.apprdoc.close();}catch(e){}return true;})()");
  await new Promise(r => setTimeout(r, 200));

  const totals = { states: 0, buttons: 0, clickable: 0, disabled: 0, whitelist: 0, undef: [], badsyn: [], noTitle: [], nofeedback: [], cerr: [], missed: [] };
  /* 抽检开关：HX_CG_ONLY=board,screen:budget 只跑指定状态；HX_CG_RANKS=12 只跑指定职级档。不设时为全量 90 状态。 */
  const onlyStates = String(process.env.HX_CG_ONLY || "").split(",").map(s => s.trim()).filter(Boolean);
  const rankList = String(process.env.HX_CG_RANKS || "12,3").split(",").map(s => Number(s.trim())).filter(x => isFinite(x));
  for (const rank of rankList) {
    await page.eval(`(function(){var keep=G.rank;G.rank=${rank};window.__cgSnap=JSON.stringify(G);G.rank=keep;return true;})()`);
    const n = await page.eval("window.__cgStatesList.length");
    for (let i = 0; i < n; i++) {
      if (onlyStates.length) {
        const nm = await page.eval(`window.__cgStatesList[${i}].name`);
        if (onlyStates.indexOf(nm) < 0) continue;
      }
      const r = await page.eval(`window.__cgRunIdx(${i})`);
      totals.states++;
      totals.buttons += r.buttons; totals.clickable += r.clickable; totals.disabled += r.disabled; totals.whitelist += r.whitelist;
      const tag = "r" + rank + " " + r.name;
      if (r.enterErr) totals.missed.push(tag + ": " + r.enterErr);
      r.undef.forEach(x => totals.undef.push(Object.assign({ state: tag }, x)));
      r.badsyn.forEach(x => totals.badsyn.push(Object.assign({ state: tag }, x)));
      r.noTitle.forEach(x => totals.noTitle.push(Object.assign({ state: tag }, x)));
      r.nofeedback.forEach(x => totals.nofeedback.push(Object.assign({ state: tag }, x)));
      r.cerr.forEach(x => totals.cerr.push(Object.assign({ state: tag }, x)));
      const bad = r.undef.length + r.badsyn.length + r.noTitle.length + r.nofeedback.length + r.cerr.length + (r.enterErr ? 1 : 0);
      console.log(`CG ${tag} :: buttons ${r.buttons} · clickable ${r.clickable} · disabled ${r.disabled} · whitelist ${r.whitelist}` + (bad ? ` · undef ${r.undef.length} badsyn ${r.badsyn.length} noTitle ${r.noTitle.length} nofeedback ${r.nofeedback.length} cerr ${r.cerr.length}` : ""));
    }
  }
  await page.send("Emulation.clearDeviceMetricsOverride");

  rec(`全部屏与弹窗都到达（${totals.states} 状态，无进入失败）`, totals.missed.length === 0, totals.missed.slice(0, 5));
  rec(`(a) onclick 处理函数全部已定义（${totals.buttons} 个控件，未定义 ${totals.undef.length}）`, totals.undef.length === 0, totals.undef.slice(0, 8));
  rec(`(a2) onclick 内联处理器语法全部合法（引号/符号未断，非法 ${totals.badsyn.length}）`, totals.badsyn.length === 0, totals.badsyn.slice(0, 8));
  rec(`(b) disabled 控件全部带原因（${totals.disabled} 个禁用，无原因 ${totals.noTitle.length}）`, totals.noTitle.length === 0, totals.noTitle.slice(0, 8));
  rec(`(c) 可点控件点击后 540ms 内有反馈（${totals.clickable} 次点击，无反馈 ${totals.nofeedback.length}，点击异常 ${totals.cerr.length}）`,
    totals.nofeedback.length === 0 && totals.cerr.length === 0, { nofeedback: totals.nofeedback.slice(0, 8), cerr: totals.cerr.slice(0, 8) });
  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("TOTALS :: " + JSON.stringify({ states: totals.states, buttons: totals.buttons, clickable: totals.clickable, disabled: totals.disabled, whitelist: totals.whitelist }));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
