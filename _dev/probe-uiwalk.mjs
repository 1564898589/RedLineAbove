// probe-uiwalk.mjs —— 全屏界面走查（正式探针，随回归保留）：逐屏真实进入 + 两档宽度（1280×860 / 390×844）× 两档职级（12 / 3）扫溢出、裁切与横向滚动
// 口径：① 越出视口（可滚动祖先内不算）；② overflow-x:hidden/clip 把文字截断；③ 非预期横向滚动。
// 有意横向滚动（.rank-wrap、.nws-ticker、任何 overflow-x auto/scroll 且确实可滚的容器）与 SVG 内部（viewBox 裁切）不算缺陷。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("window.confirm=function(){return true;}");
  // 推到中局（14 年），让各屏都有内容可查
  const prep = await page.eval(`(function(){
    startGame('county',777001,'jianglan');
    var rs=window.render,sv=window.save;
    window.render=function(){};window.save=function(){};
    var years=14;
    try{
      G.queue=[];G.screen=null;G.paceHold=true;
      simDrainUi();
      simRunYears(years,{persona:'balanced'});
    }catch(e){}
    window.render=rs;window.save=sv;
    G.screen=null;G.flow=null;G.paceHold=true;
    if(G.ended)return {ended:G.ended,year:G.year};
    render();
    return {year:G.year,rank:G.rank,ended:null};
  })()`);
  console.log("PREP :: " + JSON.stringify(prep));

  // 注入走查器（页面内常驻）
  await page.eval(`(function(){
    function cs(el){try{return getComputedStyle(el);}catch(e){return null;}}
    function ownText(el){
      var t="";
      for(var i=0;i<el.childNodes.length;i++){var n=el.childNodes[i];if(n.nodeType===3)t+=n.nodeValue;}
      return t.replace(/\\s+/g," ").trim();
    }
    function clsOf(el){
      var c=String(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className||"");
      return el.tagName.toLowerCase()+(c?("."+c.split(/\\s+/).slice(0,2).join(".")):"");
    }
    function inScrollX(el){
      var p=el.parentElement;
      while(p&&p!==document.body){
        var s=cs(p);
        if(s&&/(auto|scroll)/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1)return true;
        p=p.parentElement;
      }
      return false;
    }
    function allowed(el){
      try{
        if(el.closest(".rank-wrap,.nws-ticker"))return true;
        if(el.closest("#toast,.toast,.nws-toast"))return true;
      }catch(e){}
      return false;
    }
    window.__uiwalkScan=function(label){
      var out=[],vw=document.documentElement.clientWidth;
      var ds=document.documentElement.scrollWidth-vw;
      if(ds>1)out.push({label:label,kind:"doc-scroll",ds:ds});
      var app=document.getElementById("app")||document.body;
      var all=app.querySelectorAll("*");
      for(var i=0;i<all.length;i++){
        var el=all[i];
        try{if(el.closest("svg"))continue;}catch(e){}
        var s=cs(el);if(!s)continue;
        if(s.display==="none"||s.visibility==="hidden"||parseFloat(s.opacity)===0)continue;
        var r=el.getBoundingClientRect();
        if(r.width<1||r.height<1)continue;
        if(allowed(el)||inScrollX(el))continue;
        var own=ownText(el);
        if(own&&(r.right>vw+1.5||r.left<-1.5)){
          out.push({label:label,kind:"overflow",cls:clsOf(el),txt:own.slice(0,26),l:Math.round(r.left),r:Math.round(r.right),vw:vw});
          continue;
        }
        if(own&&/(hidden|clip)/.test(s.overflowX)&&el.scrollWidth>el.clientWidth+2){
          out.push({label:label,kind:"clip",cls:clsOf(el),txt:own.slice(0,26),sw:el.scrollWidth,cw:el.clientWidth});
        }
      }
      return out;
    };
    window.__uiwalkStates=function(rank){
      var states=[];
      function add(name,enter){states.push({name:name,enter:enter});}
      add("board",function(){G.screen=null;G.flow=null;G.queue=[];render();});
      /* 导航栏里出现的每一屏都走真实入口 openScreen */
      var seen={};
      try{
        G.screen=null;render();
        var bs=document.querySelectorAll("button.nb[onclick]");
        for(var i=0;i<bs.length;i++){
          var oc=bs[i].getAttribute("onclick")||"";
          var m=oc.match(/openScreen\\('([a-z]+)'\\)/);
          if(m&&!seen[m[1]]){seen[m[1]]=1;(function(id){add("screen:"+id,function(){G.screen=null;G.flow=null;openScreen(id);});})(m[1]);}
        }
      }catch(e){}
      if(!seen.rank)add("screen:rank",function(){G.screen="rank";render();});
      add("screen:slots",function(){G.screen="slots";render();});
      add("screen:meetpick",function(){G.screen=null;G.queue=[];openMeetingPicker();});
      add("screen:budget",function(){G.screen=null;G.queue=[];openBudget();});
      add("screen:charter",function(){G.screen=null;G.queue=[];try{charterOpen();}catch(e){}});
      if(!seen.top&&typeof isTopRank==="function"&&isTopRank())add("screen:top",function(){G.screen="top";render();});
      add("screen:meeting",function(){G.screen=null;G.queue=[];G.lastMeetMo=0;G.energy=100;try{openMeeting();}catch(e){}});
      add("screen:election",function(){G.screen=null;G.queue=[];try{startElection(12);}catch(e){}});
      add("screen:ent",function(){
        G.screen=null;G.queue=[];
        var id=null;
        try{
          var L=G.juris.prov.list;
          for(var i=0;i<L.length&&!id;i++){var es=L[i].enterprises||[];for(var j=0;j<es.length;j++)if(es[j]&&es[j].id){id=es[j].id;break;}}
        }catch(e){}
        if(id&&window.HX&&HX.assets&&HX.assets.openEnt)HX.assets.openEnt(id);
      });
      return states;
    };
    window.__uiwalkRun=function(rank){
      var keepRank=G.rank;
      G.rank=rank;
      var defects=[],reached=[],missed=[];
      var states=window.__uiwalkStates(rank);
      for(var i=0;i<states.length;i++){
        var st=states[i];
        try{st.enter();}catch(e){missed.push(st.name+":"+String(e.message||e).slice(0,40));continue;}
        var html=(document.getElementById("app")||{}).innerHTML||"";
        var ok=html.length>400&&document.querySelectorAll("#app *").length>3;
        if(ok)reached.push(st.name);else missed.push(st.name+":"+html.length);
        var ds=window.__uiwalkScan(st.name);
        for(var k=0;k<ds.length;k++)defects.push(ds[k]);
        /* 回主界面，避免上一屏状态影响下一屏 */
        try{G.screen=null;G.flow=null;G.queue=[];G.meetState=null;G.elect=G.elect||{};G.elect.st=null;render();}catch(e){}
      }
      G.rank=keepRank;G.screen=null;G.flow=null;G.queue=[];render();
      return {rank:rank,reached:reached,missed:missed,defects:defects};
    };
    return true;
  })()`);

  let pass = 0, fail = 0;
  const rec = (n, ok, d) => { console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? " :: " + JSON.stringify(d) : "")); ok ? pass++ : fail++; };

  // 走查器自检：故意注入越界块与裁切块，必须都能被检出，证明 0 缺陷不是空过
  const selfchk = await page.eval(`(function(){
    G.screen=null;render();
    var app=document.getElementById("app");
    var d=document.createElement("div");d.style.cssText="position:absolute;left:10px;top:10px;width:2200px;white-space:nowrap";d.textContent="越界测试文字越界测试文字";app.appendChild(d);
    var c=document.createElement("div");c.style.cssText="width:60px;overflow-x:hidden;white-space:nowrap";c.textContent="被裁切的很长很长很长很长的一段文字";app.appendChild(c);
    var ds=window.__uiwalkScan("selfcheck"),kinds=[];
    ds.forEach(function(x){if(kinds.indexOf(x.kind)<0)kinds.push(x.kind);});
    d.parentNode.removeChild(d);c.parentNode.removeChild(c);
    return {n:ds.length,kinds:kinds};
  })()`);
  rec("走查器自检：注入越界块与裁切块都能检出（0 缺陷不是空过）", selfchk.n >= 2 && selfchk.kinds.indexOf("overflow") >= 0 && selfchk.kinds.indexOf("clip") >= 0, selfchk);

  const widths = [{ w: 1280, h: 860, mobile: false }, { w: 390, h: 844, mobile: true }];
  const all = [];
  for (const wd of widths) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: wd.w, height: wd.h, deviceScaleFactor: wd.mobile ? 2 : 1, mobile: wd.mobile });
    await page.eval("new Promise(function(r){setTimeout(r,400)})");
    for (const rank of [12, 3]) {
      const r = await page.eval(`window.__uiwalkRun(${rank})`);
      r.width = wd.w;
      all.push(r);
      const bad = r.defects;
      console.log(`SCAN ${wd.w}px rank${rank} :: reached ${r.reached.length} · missed ${r.missed.length} · defects ${bad.length}${bad.length ? " :: " + JSON.stringify(bad.slice(0, 6)) : ""}${r.missed.length ? " :: missed " + JSON.stringify(r.missed) : ""}`);
      rec(`${wd.w}px · 职级 ${rank}：逐屏进入全部到达（${r.reached.length} 屏）且 0 缺陷`, r.missed.length === 0 && bad.length === 0, { reached: r.reached.length, missed: r.missed.slice(0, 5), defects: bad.slice(0, 5) });
      if (wd.w === 1280 && rank === 12) console.log("SCREENS :: " + r.reached.join(","));
    }
  }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
