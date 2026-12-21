// 玩家自己的早年（0.92.6）：身份卡的履历从出生写起，小时候一句按年代池、不落档
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BGQ = `{urban:"rural",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  /* A. 早年行：出生在最前，幼年落在四到十一岁，十三岁读中学，行数够一张表 */
  const a = await page.eval(`(function(){
    var rows=pcYearRows();
    var bad=[];
    if(!rows.length)return {miss:true};
    if(rows[0].y!==0)bad.push(["first",rows[0]]);
    var home=(WORLD&&(WORLD.town||WORLD.county))||"";
    if(!home||rows[0].t!==home)bad.push(["home",rows[0].t,home]);
    var kid=rows.filter(function(r){return r.y>=4&&r.y<=11;});
    if(kid.length<1)bad.push(["kid0"]);
    kid.forEach(function(r){if(!r.t||r.t.length<8)bad.push(["kidtxt",r.y]);});
    var seen={};
    kid.forEach(function(r){if(seen[r.t])bad.push(["kiddup",r.y]);seen[r.t]=1;});
    var seenAll={};
    rows.forEach(function(r){if(r.y>0&&seenAll[r.t])bad.push(["dup",r.y]);seenAll[r.t]=1;});
    var mid=rows.filter(function(r){return r.y===13;});
    var hi=rows.filter(function(r){return r.y===16;});
    if(!mid.length||!hi.length)bad.push(["mid",mid.length,hi.length]);
    var last=-1,order=true;
    rows.forEach(function(r){if(r.y<=last)order=false;last=r.y;});
    if(!order)bad.push(["order"]);
    return {n:rows.length,kid:kid.length,rows:rows.slice(0,4),bad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("PEARLY 早年行：出生在最前、四到十一岁的幼年句、十三岁读中学、十六岁上高中，按年递增且同一张表不重样",
    !a.miss && a.badN === 0 && a.n >= 5 && a.kid >= 1, a);

  /* B. 句子取自事件年份所在年代的幼年池，出生年按当前岁数倒推；农村背景取乡野池 */
  const b = await page.eval(`(function(){
    var rows=pcYearRows(), b0=absYear()-fin(G.age,30);
    var cp=HX.npcLife._childPools(), bad=[], kk=(G.bg&&G.bg.urban==="rural")?"c":"u";
    rows.forEach(function(r){
      if(r.y<4||r.y>11)return;
      var y=b0+r.y, band=null;
      cp.bands.forEach(function(x){if(y>=x.from&&y<=x.to)band=x;});
      if(!band){bad.push(["band",r.y]);return;}
      if((cp.pool[band.k][kk]||[]).indexOf(r.t)<0)bad.push(["pool",r.y,band.k,kk]);
    });
    return {b0:b0,kk:kk,kidBad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("PEARLY 幼年句与事件年份的年代带对得上，农村背景取乡野池", b.badN === 0, b);

  /* B2. 上学那些年：十二到十五岁取初中池，十六到十七岁取高中池，十八岁到毕业前取大学池；
     十三/十六岁两行锚点，毕业年后不再有上学行 */
  const b2 = await page.eval(`(function(){
    var rows=pcYearRows(), b0=absYear()-fin(G.age,30);
    var grad=(G.bg&&G.bg.gradAge)||22, cp=HX.npcLife._childPools(), bad=[], pool=0, stages={s:0,h:0,d:0};
    var anchors={"在县里读中学，功课紧了起来":13,"读高中，一个月才回一趟家":16};
    var hit13=false,hit16=false;
    var sch=rows.filter(function(r){return r.y>=12&&r.y<=grad-1;});
    sch.forEach(function(r){
      if(anchors[r.t]!==undefined){if(anchors[r.t]!==r.y)bad.push(["anchor",r.y]);else{if(r.y===13)hit13=true;if(r.y===16)hit16=true;}return;}
      pool++;
      var st=r.y<=15?"s":(r.y<=17?"h":"d");
      stages[st]++;
      var y=b0+r.y, band=null;
      cp.bands.forEach(function(x){if(y>=x.from&&y<=x.to)band=x;});
      if(!band||(cp.pool[band.k][st]||[]).indexOf(r.t)<0)bad.push(["pool",r.y,st]);
    });
    var beyond=rows.filter(function(r){return r.y>=grad;}).length;
    /* 换十来个种子直取三池，确认高中池/大学池真的会被抽到且抽到的句子在对应池里 */
    var hits={s:0,h:0,d:0};
    for(var sd=1;sd<=12;sd++){
      [["s",12,15],["h",16,17],["d",18,21]].forEach(function(kk){
        HX.npcLife.childPatches("pc|"+sd+"|probe",1975,kk[1],kk[2],70,kk[0]).forEach(function(x){
          var y=1975+x.age, bd=null;
          cp.bands.forEach(function(bb){if(y>=bb.from&&y<=bb.to)bd=bb;});
          if(bd&&(cp.pool[bd.k][kk[0]]||[]).indexOf(x.t)>=0)hits[kk[0]]++;
          else bad.push(["hit",sd,kk[0],x.age]);
        });
      });
    }
    return {grad:grad,n:sch.length,pool:pool,stages:stages,hit13:hit13,hit16:hit16,hits:hits,beyond:beyond,bad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("PEARLY 上学那些年按学段取池：初中(12–15)/高中(16–17)/大学(18–毕业前)各取各池，十三/十六岁两行锚点在位，毕业年后不再出上学行",
    b2.badN === 0 && b2.n >= 6 && b2.beyond === 0 && b2.hit13 && b2.hit16 && b2.stages.s >= 1 && b2.stages.d >= 1
      && b2.hits.s > 0 && b2.hits.h > 0 && b2.hits.d > 0, b2);

  /* B3. 中专：十六岁起读满三年，那几行取高中·中专池不取大学池，不出现「读高中」锚点，毕业年后不再有上学行 */
  const b3 = await page.eval(`(function(){
    var Q=${BGQ.replace('edu:"bachelor"','edu:"zhongzhuan"')};
    startGame('county',515007,'P06',null,null,null,Q);
    var rows=pcYearRows(), b0=absYear()-fin(G.age,30);
    var grad=(G.bg&&G.bg.gradAge)||19, cp=HX.npcLife._childPools(), bad=[], n16=0;
    var sch=rows.filter(function(r){return r.y>=12&&r.y<=grad-1;});
    sch.forEach(function(r){
      if(r.y===13)return;
      var st=r.y<=15?"s":"h";
      if(r.t==="读高中，一个月才回一趟家")bad.push(["gao-anchor",r.y]);
      var y=b0+r.y, band=null;
      cp.bands.forEach(function(x){if(y>=x.from&&y<=x.to)band=x;});
      if(!band||(cp.pool[band.k][st]||[]).indexOf(r.t)<0)bad.push(["pool",r.y,st]);
      if(r.y>=16)n16++;
    });
    var beyond=rows.filter(function(r){return r.y>=grad;}).length;
    var res={grad:grad,n:n16,beyond:beyond,bad:bad.slice(0,6),badN:bad.length};
    startGame('county',515007,'P06',null,null,null,${BGQ});
    return res;
  })()`);
  ok("PEARLY 中专十六到十八岁取高中·中专池，不取大学池，不出「读高中」锚点，十九岁毕业后不再出上学行",
    b3.grad === 19 && b3.n >= 1 && b3.beyond === 0 && b3.badN === 0, b3);

  /* C. 复现：同一局两次取句相同；换种子换一套；县城长大取城镇池，与农村背景措辞不同 */
  const c = await page.eval(`(function(){
    var r1=JSON.stringify(pcYearRows()), r2=JSON.stringify(pcYearRows());
    var first=pcYearRows().map(function(x){return x.t;}).join("|");
    startGame('county',9001,'P06',null,null,null,${BGQ});
    var second=pcYearRows().map(function(x){return x.t;}).join("|");
    var ruralKid=pcYearRows().filter(function(x){return x.y>=4&&x.y<=11;}).map(function(x){return x.t;});
    var CITYQ=${BGQ.replace('urban:"rural"','urban:"city"')};
    startGame('county',515007,'P06',null,null,null,CITYQ);
    var cp=HX.npcLife._childPools(), b0=absYear()-fin(G.age,30), bad=[];
    var cityKid=pcYearRows().filter(function(x){return x.y>=4&&x.y<=11;});
    cityKid.forEach(function(r){
      var y=b0+r.y, band=null;
      cp.bands.forEach(function(x){if(y>=x.from&&y<=x.to)band=x;});
      if(!band||(cp.pool[band.k].u||[]).indexOf(r.t)<0)bad.push([r.y]);
    });
    return {same:r1===r2,diff:first!==second,plain:r1.indexOf("function")<0,
      cityN:cityKid.length,cityBad:bad.slice(0,5),
      rural:RURALSAMPLE(ruralKid),city:RURALSAMPLE(cityKid.map(function(x){return x.t;}))};
    function RURALSAMPLE(a){return a.slice(0,2);}
  })()`);
  ok("PEARLY 同一局逐字复现，换种子换了一套小时候的事；县城长大取城镇池不取乡野池",
    c.same && c.diff && c.plain && c.cityN >= 1 && c.cityBad.length === 0, c);

  /* D. 不落档：前后两次存档逐字相同，出生地/句子不进档 */
  const d = await page.eval(`(function(){
    var key=slotKey(curSlot());
    save();
    var s1=localStorage.getItem(key);
    var rows=pcYearRows();
    var texts=rows.filter(function(r){return r.y>0&&r.y<12;}).map(function(r){return r.t;}).slice(0,3);
    G.screen=null;render();
    save();
    var s2=localStorage.getItem(key);
    var leaked=texts.filter(function(t){return (s2||"").indexOf(t)>=0;});
    var bgKeys=Object.keys(G.bg||{}).sort().join(",");
    return {same:s1===s2,leaked:leaked,bgKeys:bgKeys};
  })()`);
  ok("PEARLY 早年不落档：两次存档逐字相同，句子不入档，出身背景键集不变",
    d.same && d.leaked.length === 0 && d.bgKeys.indexOf("edu") >= 0, d);

  /* E. 身份卡真实渲染：履历表里出现「出生」与多岁行，桌面不横向溢出 */
  const u = await page.eval(`(function(){
    G.screen=null;render();
    var det=document.querySelector('.id-fold');
    if(det)det.open=true;
    var tl=document.querySelector('.v9-bg-sum .bg-tl');
    var lis=tl?[].slice.call(tl.querySelectorAll('li')):[];
    var txt=lis.map(function(x){return x.textContent;});
    var hasBorn=txt.some(function(t){return t.indexOf("出生")>=0;});
    var ages=txt.filter(function(t){return /\\d+ 岁/.test(t);}).length;
    var seq=txt.map(function(t){var m=t.match(/^(\\d+) 岁/);return m?+m[1]:(t.indexOf("出生")>=0?0:-1);}).filter(function(a){return a>=0;});
    var ordered=true;
    for(var i=1;i<seq.length;i++)if(seq[i]<seq[i-1]){ordered=false;break;}
    /* 每行带公历年：年份 = 出生年 + 岁数，出生行就是出生年 */
    var b0=absYear()-fin(G.age,30), yearBad=[];
    lis.forEach(function(el){
      var ageM=(el.textContent||"").match(/^(\\d+) 岁/);
      var want=b0+(ageM?+ageM[1]:0);
      var ye=el.querySelector("em.bg-ye");
      if(!ye||parseInt(ye.textContent,10)!==want)yearBad.push([ageM?ageM[1]:0,ye?ye.textContent:"-"]);
    });
    /* 同龄时「考入/毕业/报到」排在校园句之前 */
    var tieBad=[];
    lis.forEach(function(el,i){
      if(!/考入|毕业|报到/.test(el.textContent))return;
      var m=(el.textContent||"").match(/^(\\d+) 岁/); if(!m)return;
      for(var j=0;j<i;j++){
        var m2=(lis[j].textContent||"").match(/^(\\d+) 岁/);
        if(m2&&+m2[1]===+m[1]&&!/考入|毕业|入职前|报到/.test(lis[j].textContent))tieBad.push([+m[1],txt[j].slice(0,8)]);
      }
    });
    return {hasTl:!!tl,lis:lis.length,hasBorn:hasBorn,ages:ages,ordered:ordered,seq:seq,yearBad:yearBad.slice(0,5),tieBad:tieBad.slice(0,4),
      sample:txt.slice(0,4),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  ok("UI 身份卡履历表从出生写起：出生一行、多岁行若干、按年龄归并成序、每行带出生年+岁数的公历年、同龄时节点行在前，桌面无横向溢出",
    u.hasTl && u.lis >= 6 && u.hasBorn && u.ages >= 4 && u.ordered && u.yearBad.length === 0 && u.tieBad.length === 0 && u.sw <= u.iw + 1, u);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const m = await page.eval(`(function(){
    var det=document.querySelector('.id-fold');
    if(det)det.open=true;
    return {tl:!!document.querySelector('.v9-bg-sum .bg-tl'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  ok("UI390 窄屏履历表仍在且不横向溢出", m.tl && m.sw <= m.iw + 1, m);
  await page.send("Emulation.clearDeviceMetricsOverride");

  /* F. 老档（没有出身背景）不硬造：早年为空，身份卡照旧写「旧档未记录」 */
  const f = await page.eval(`(function(){
    var keep=G.bg,bg=null;
    try{
      G.bg=null;
      var rows=pcYearRows();
      var h=bgSummaryHtml(true);
      return {n:rows.length,old:h.indexOf("旧档未记录出身背景")>=0};
    }finally{G.bg=keep;}
  })()`);
  ok("PEARLY 旧档不给早年硬造：没有出身背景就不出早年行，卡片照写旧档未记录", f.n === 0 && f.old, f);

  /* G. 回忆录序：入仕之前一页在，出生行按纪事体写「出生在」，行头是公历年，九章计数不变 */
  const w = await page.eval(`(function(){
    openScreen('memoir');
    var pre=document.querySelector('.v9-pre');
    var lis=pre?[].slice.call(pre.querySelectorAll('li')):[];
    var txt=pre?pre.textContent:'';
    var b0=absYear()-fin(G.age,30), yearBad=[];
    lis.forEach(function(el){
      var y=el.querySelector('.v9-mem-y');
      var yr=parseInt((y&&y.textContent)||"",10);
      if(!y||!/年$/.test(y.textContent)||!isFinite(yr)||yr<b0)yearBad.push(y?y.textContent:"-");
    });
    /* 同年里「考入/毕业/报到」排在过日子句之前 */
    var tieBad=[];
    lis.forEach(function(el,i){
      if(!/考入|毕业|报到/.test(el.textContent))return;
      var my=el.querySelector('.v9-mem-y'), myv=my?my.textContent:"";
      for(var j=0;j<i;j++){
        var yj=lis[j].querySelector('.v9-mem-y');
        if(yj&&yj.textContent===myv&&!/考入|毕业|入职前|报到/.test(lis[j].textContent))tieBad.push([myv,lis[j].textContent.slice(0,10)]);
      }
    });
    var r={pre:!!pre,lis:lis.length,born:txt.indexOf("出生在")>=0,years:(txt.match(/\\d{4}年/g)||[]).length,
      kaoru:txt.indexOf("考入")>=0,baodao:txt.indexOf("报到")>=0,
      yearBad:yearBad.slice(0,4),tieBad:tieBad.slice(0,4),chapters:document.querySelectorAll('.v9-chapter').length};
    closeScreen();
    return r;
  })()`);
  ok("PEARLY 回忆录开篇有「入仕之前」一页：出生行写「出生在」、行头都是公历年、同年节点行在前、末了接到考入与报到，九章计数不变",
    w.pre && w.born && w.lis >= 10 && w.years >= 10 && w.kaoru && w.baodao && w.yearBad.length === 0 && w.tieBad.length === 0 && w.chapters === 9, w);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}