// 幼年与求学逐年事件（0.92.5）：一般 NPC 出生后到毕业前，按年份从年代池里取一句
// 不落档（渲染时按 id+年份 现取，存读档零增重）；年代词按事件所在年分带，不出现错位。
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  /* A. 池子：六个年代带齐全，每带幼年/初中/城镇幼年/高中·中专/大学各 ≥6 句，全池无一句重复 */
  const a = await page.eval(`(function(){
    var P=HX.npcLife;
    if(!P.childRows||!P._childPools)return {miss:true};
    var cp=P._childPools(), bands=cp.bands||[], all=[], bad=[];
    if(bands.length<6)bad.push(["bands",bands.length]);
    bands.forEach(function(b){
      var g=cp.pool[b.k];
      if(!g){bad.push([b.k,"none"]);return;}
      ["c","s","u","h","d"].forEach(function(ph){
        var arr=g[ph]||[];
        if(arr.length<6)bad.push([b.k,ph,arr.length]);
        arr.forEach(function(t){
          if(t.length<8)bad.push([b.k,ph,"short",t]);
          if(all.indexOf(t)>=0)bad.push([b.k,ph,"dup",t]);
          all.push(t);
        });
      });
    });
    return {bands:bands.length,lines:all.length,bad:bad.slice(0,8),badN:bad.length};
  })()`);
  ok("CHILD 年代池齐全：六带 × 幼年/初中/城镇幼年/高中·中专/大学各 ≥6 句，全池零重复", !a.miss && a.badN === 0, a);

  /* B. 年代词不错位：早期带不出现后来的物事，晚期带不出现票证年代的词 */
  const b = await page.eval(`(function(){
    var cp=HX.npcLife._childPools(), bands=cp.bands||[], bad=[];
    var late=/电视|网吧|手机|录像|春晚|打工|微信/;
    var early=/粮票|工分|大队|合作社/;
    bands.forEach(function(b){
      var g=cp.pool[b.k]||{};
      var texts=(g.c||[]).concat(g.s||[],g.u||[],g.h||[],g.d||[]);
      texts.forEach(function(t){
        if(b.to<=1977&&late.test(t))bad.push([b.k,"late",t]);
        if(b.from>=1993&&early.test(t))bad.push([b.k,"early",t]);
        if(b.from>=2006&&/供销社/.test(t))bad.push([b.k,"sup",t]);
        if(/微信|扫码|直播/.test(t))bad.push([b.k,"now",t]);
      });
    });
    return {bad:bad.slice(0,8),badN:bad.length};
  })()`);
  ok("CHILD 年代词分带正确：票证年代不提电视网吧，后来的人不说粮票工分", b.badN === 0, b);

  /* B2. 幼年两池（乡野 c / 城镇 u）不预设已上学：四岁也读得通，不带上学、放学、书包、作业、网课这些词 */
  const b2 = await page.eval(`(function(){
    var cp=HX.npcLife._childPools(), bands=cp.bands||[], bad=[];
    var sch=/上学|放学|书包|校服|作业|网课|课堂|课间|上课|小学|学校|老师|同学|幼儿园|托儿所/;
    bands.forEach(function(b){
      var g=cp.pool[b.k]||{};
      (g.c||[]).concat(g.u||[]).forEach(function(t){
        if(sch.test(t))bad.push([b.k,t]);
      });
    });
    return {bad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("CHILD 幼年两池不预设已上学：四岁孩子也读得通，不带上学、作业、网课这类词", b2.badN === 0, b2);

  /* C. 逐年取句：事件年落在出生后到毕业前，岁段与学段对得上，同一年最多一条 */
  const c = await page.eval(`(function(){
    var P=HX.npcLife, list=G.world.npcs.filter(function(n){return n&&!n.biz;}).slice(0,240);
    var bad=[],n=0,total=0,minN=99;
    var cp=P._childPools(), bands=cp.bands, cpool=cp.pool;
    function poolOf(y){for(var i=0;i<bands.length;i++)if(y<=bands[i].to)return cpool[bands[i].k];return cpool[bands[bands.length-1].k];}
    list.forEach(function(x){
      var bio=P.bioOf(x,G), rows=P.childRows(x,G);
      if(!bio||!bio.b)return;
      n++; total+=rows.length; minN=Math.min(minN,rows.length);
      var seen={};
      rows.forEach(function(r){
        if(seen[r.y])bad.push([x.id,"same-year",r.y]);
        seen[r.y]=1;
        if(r.y<bio.b+2||r.y>bio.grad-1)bad.push([x.id,"range",r.y,bio.b,bio.grad]);
        if(r.k==="幼年"){if(r.y>=bio.b+12)bad.push([x.id,"age",r.y-bio.b]);}
        else if(r.k==="求学"){
          var sm=bio.sch.filter(function(s){return s.y0<=r.y&&r.y<=s.y1;})[0];
          if(!sm)bad.push([x.id,"not-in-school",r.y]);
          else{
            var age=r.y-bio.b, ga=bio.grad-bio.b;
            var st=age<=15?"s":(age<=17||ga<=19?"h":"d");
            var bd=poolOf(r.y);
            if(!bd)bad.push([x.id,"band",r.y]);
            else if((bd[st]||[]).indexOf(r.t)<0)bad.push([x.id,"pool",age,st]);
          }
        } else bad.push([x.id,"kind",r.k]);
        if(!r.t||r.t.length<8)bad.push([x.id,"txt"]);
      });
      rows.sort(function(p,q){return p.y-q.y;});
    });
    return {n:n,total:total,minN:minN,avg:n?Math.round(total/n*10)/10:0,bad:bad.slice(0,8),badN:bad.length};
  })()`);
  ok("CHILD 逐年事件：年落在出生后到毕业前，幼年不晚于十二岁、求学落在学段内，同年不重", c.n > 100 && c.minN >= 2 && c.badN === 0, c);

  /* D. 不落档、可复现：同人反复取、JSON 克隆、删 bio 重建，逐字相同；bio 键集不增 */
  const d = await page.eval(`(function(){
    var P=HX.npcLife, x=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;})[0];
    P.bioOf(x,G);
    var r1=JSON.stringify(P.childRows(x,G));
    var r2=JSON.stringify(P.childRows(x,G));
    var clone=JSON.parse(JSON.stringify(x));
    var r3=JSON.stringify(P.childRows(clone,G));
    var keys=Object.keys(x.bio||{}).sort().join(",");
    x.bio=null;
    var r4=JSON.stringify(P.childRows(x,G));
    return {same:r1===r2,clone:r1===r3,rebuild:r1===r4,keys:keys,
      plain:r1.indexOf("function")<0,rows:JSON.parse(r1).length};
  })()`);
  ok("CHILD 逐年事件不落档：bio 键集不变（v,b,sch,grad,first），同人/克隆/重建逐字相同",
    d.same && d.clone && d.rebuild && d.plain && d.keys === "b,first,grad,sch,v", d);

  /* E. 复现还带区分度：同一批人里，事件组合相同的占比不过半 */
  const e = await page.eval(`(function(){
    var P=HX.npcLife, sig={}, n=0;
    G.world.npcs.filter(function(x){return x&&!x.biz;}).slice(0,120).forEach(function(x){
      var rows=P.childRows(x,G); if(!rows.length)return;
      var s=rows.map(function(r){return r.y+":"+r.t;}).join("|");
      sig[s]=(sig[s]||0)+1; n++;
    });
    var dup=0; Object.keys(sig).forEach(function(k){if(sig[k]>1)dup+=sig[k]-1;});
    return {n:n,uniq:Object.keys(sig).length,dup:dup,ratio:n?Math.round(Object.keys(sig).length/n*100):0};
  })()`);
  ok("CHILD 各有各的早年：百人里事件组合去重超过一半", e.n > 60 && e.ratio >= 55, e);

  /* F. 时间线接线：幼年/求学行按年落进人生时间线，与逐年事件一一对应 */
  const f = await page.eval(`(function(){
    var P=HX.npcLife, x=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;})[0];
    var rows=npcLifeRows(x), cr=P.childRows(x,G);
    var got=rows.filter(function(r){return r.k==="幼年"||(r.k==="求学"&&String(r.t).indexOf("读满")<0);});
    var miss=cr.filter(function(r){return !got.some(function(g){return g.y===r.y&&g.t===r.t;});});
    return {child:cr.length,inRows:got.length,missN:miss.length,hasBorn:rows.some(function(r){return r.k==="出生";})};
  })()`);
  ok("CHILD 人生时间线里逐年可见：幼年/求学事件行与逐年取句一一对应", f.child >= 2 && f.missN === 0 && f.hasBorn, f);

  /* G. 存读档零增重：逐年事件不写进存档 */
  const g = await page.eval(`(function(){
    var key=slotKey(curSlot());
    save();
    var s1=localStorage.getItem(key);
    var texts=[];
    G.world.npcs.slice(0,240).forEach(function(x){
      HX.npcLife.childRows(x,G).forEach(function(r){if(texts.length<3)texts.push(r.t);});
    });
    save();
    var s2=localStorage.getItem(key);
    var leaked=texts.filter(function(t){return (s2||"").indexOf(t)>=0;});
    return {d1:s1?s1.length:0,d2:s2?s2.length:0,same:s1===s2,leaked:leaked};
  })()`);
  ok("CHILD 存档不增重：逐年事件现取现渲染，前后两次存档逐字相同、句子不入档",
    g.d2 > 0 && g.same && g.leaked.length === 0, g);

  /* H. 真实渲染：翻到出生那个年代，时间线上出现幼年/求学行，桌面不横向溢出 */
  const ui = await page.eval(`(function(){
    var lead=(G.leadership||[]).filter(function(x){return x.npc&&x.npc.alive;})[0];
    var id=lead?lead.npc.id:G.world.npcs[0].id;
    G.screen=null;G.personView=id;render();
    return {id:id};
  })()`);
  await page.waitFor("document.querySelector('.pgrp')");
  await sleep(350);
  const uz = await page.eval(`(function(){
    var x=findNpc(G.personView), cr=HX.npcLife.childRows(x,G);
    var best={}, d=null;
    cr.forEach(function(r){var dd=Math.floor(r.y/10)*10;best[dd]=(best[dd]||0)+1;});
    Object.keys(best).forEach(function(k){if(d===null||best[k]>best[d])d=+k;});
    if(d===null){var bio=HX.npcLife.bioOf(x,G);d=Math.floor(bio.b/10)*10;}
    personDecade(d);
    var rows=[].slice.call(document.querySelectorAll('.lt-row')).map(function(r){return r.textContent;});
    var kid=rows.filter(function(t){return /幼年|求学/.test(t);}).length;
    return {decade:d,rows:rows.length,kid:kid,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  ok("UI 人物时间线出生年代：幼年/求学逐年行可见，桌面无横向溢出",
    uz.kid >= 2 && uz.sw <= uz.iw + 1, uz);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const m = await page.eval(`(function(){
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      kid:document.body.textContent.indexOf("幼年")>=0};
  })()`);
  ok("UI390 窄屏幼年行仍在且不横向溢出", m.kid && m.sw <= m.iw + 1, m);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}