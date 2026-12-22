// 外国国内派系下钻：33 国名录 / 年度演化 / UI 页签与下钻 / 390 / 深层研判 / 存读档
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 220));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.intl && window.HX && HX.intlModel && HX.intlModel.factions");
  await page.eval("(function(){G.queue=[];return true;})()");

  /* A. 33 国派系名录、份额、唯一性、文案与详情 */
  const A = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G),C=HX.intlData.COUNTRIES;
    var self=M.facSelfTest(I),badN=[],badS=[],badT=[],badD=[],badL=[],count=0;
    C.forEach(function(co){
      var h=M.factions(I,co.id);
      if(!h){badS.push(co.id+":none");return;}
      count++;
      if(h.list.length<3||h.list.length>5)badS.push(co.id+":n="+h.list.length);
      var sum=0,names={};
      h.list.forEach(function(f){
        sum+=f.support;
        if(names[f.name])badN.push(co.id+":dup:"+f.name); names[f.name]=1;
        if(!f.leader||!f.kindLabel||f.demands.length<2||!f.regions.length)badL.push(co.id+":"+f.name);
        if(/[{}]|undefined|NaN/.test([f.name,f.kindLabel,f.leader,f.doctrine,f.stance,f.base,h.name].join("|")))badT.push(co.id+":"+f.name);
        if(/[A-Za-z]{3,}/.test(f.name+f.kindLabel+f.leader+f.status+h.name))badT.push(co.id+":latin:"+f.name);
      });
      if(sum!==100)badS.push(co.id+":sum="+sum);
      var d=M.factionDetail(I,co.id,0);
      if(!d||d.links.length!==h.list.length-1||!Array.isArray(d.events)||!d.hidden||typeof d.hidden.ok!=="boolean")badD.push(co.id);
      else d.links.forEach(function(l){if(!/^(盟友|合作|竞争|对立)$/.test(l.label)||!/^[a-z]+$/.test(l.cls))badL.push(co.id+":link");});
    });
    return {count:count,self:self.slice(0,5),badN:badN.slice(0,5),badS:badS.slice(0,5),badT:badT.slice(0,5),badD:badD.slice(0,5),badL:badL.slice(0,5)};
  })()`);
  chk(A.count === 33 && A.self.length === 0 && !A.badN.length && !A.badS.length && !A.badT.length && !A.badD.length && !A.badL.length,
    "33 国派系名录自洽：3–5 派、支持面合计 100、名字/领袖/主张/据点齐全且为中文", A);

  /* B. 重建确定性（旧档缺 fac 自动补） */
  const B = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G);
    var h1=M.factions(I,"weilan");
    var a1=h1.list.map(function(x){return x.name+":"+x.support;}).join(",");
    delete I.c.weilan.fac;
    var h2=M.factions(I,"weilan");
    var a2=h2.list.map(function(x){return x.name+":"+x.support;}).join(",");
    var sum=0;h2.list.forEach(function(x){sum+=x.support;});
    I.c.weilan.fac.ks="gov,toString,valueOf";
    var h3=M.factions(I,"weilan");
    var ok3=h3.list.length>=3&&h3.list.length<=5&&h3.list.every(function(x){return x.kindLabel&&x.kindLabel!=="undefined"&&x.kindLabel!=="派系";})&&I.c.weilan.fac.ks===h3.list.map(function(x){return x.k;}).join(",");
    return {same:a1===a2,sum:sum,v:I.c.weilan.fac&&I.c.weilan.fac.v,hist:I.c.weilan.fac.hist.length,ok3:ok3,ks3:I.c.weilan.fac.ks};
  })()`);
  chk(B.same && B.sum === 100 && B.v === 1 && B.hist >= 1 && B.ok3, "旧档缺派系状态可确定性重建，支持面合计 100；原型链键名非法时重算", B);

  /* C. 年度演化：份额仍为 100，历史增长，同年不重复结算 */
  const C = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G),y=G.year+1;
    var h0=M.factions(I,"weilan"),y0=h0.years.slice(),ev0=I.c.weilan.fac.ev.length;
    M.factionYearTick(G,I,y);
    var h1=M.factions(I,"weilan");
    var sum=0;h1.list.forEach(function(x){sum+=x.support;});
    var grew=h1.years.length===y0.length+1&&h1.years[h1.years.length-1]===y;
    var ev1=I.c.weilan.fac.ev.length;
    M.factionYearTick(G,I,y);
    var h2=M.factions(I,"weilan");
    return {grew:grew,sum:sum,stable:h2.years.length===h1.years.length,evAdded:ev1>ev0,
      lastEvent:(I.c.weilan.fac.ev.slice(-1)[0]||{}).t||"",years:h1.years.slice(-3)};
  })()`);
  chk(C.grew && C.sum === 100 && C.stable && C.evAdded, "年度演化追加历史与事件、支持面仍合计 100 且同年幂等", C);

  /* C2. 跨年长跑：真实 yearTick 多年后派系名单不重建、历史不断档 */
  const C2 = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G),C=HX.intlData.COUNTRIES;
    var base={},before={};
    C.forEach(function(co){
      var h=M.factions(I,co.id);
      base[co.id]=h.list.map(function(x){return x.k;}).join(",");
      before[co.id]={hist:I.c[co.id].fac.hist.length,firstY:I.c[co.id].fac.hist[0].y};
    });
    var rebuilt=[],changed=[],shrink=[],lostFirst=[];
    for(var k=1;k<=14;k++){
      G.year=2000+k;
      HX.intl.yearTick(G,[]);
      C.forEach(function(co){
        var c=I.c[co.id];
        var nowKs=c.fac.ks, defs=M.factions(I,co.id).list.map(function(x){return x.k;}).join(",");
        if(nowKs!==defs)rebuilt.push(co.id+"@"+k);
        if(nowKs!==base[co.id]||defs!==base[co.id])changed.push(co.id+"@"+k);
        if(c.fac.hist.length<before[co.id].hist)shrink.push(co.id+"@"+k);
        if(c.fac.hist[0].y!==before[co.id].firstY)lostFirst.push(co.id+"@"+k);
      });
    }
    return {rebuilt:rebuilt.slice(0,5),changed:changed.slice(0,5),shrink:shrink.slice(0,5),lostFirst:lostFirst.slice(0,5),
      sample:I.c.weilan.fac.ks,hLen:I.c.weilan.fac.hist.length,lastY:I.c.weilan.fac.lastY};
  })()`);
  chk(!C2.rebuilt.length && !C2.changed.length && !C2.shrink.length && !C2.lostFirst.length && C2.hLen >= 14,
    "跨 14 年真实 yearTick：派系名单不中途重建、历史与事件不清空", C2);

  /* D. 深层研判闸门：低职权锁、国家中枢+关系够高解锁 */
  const D = await page.eval(`(function(){
    var M=HX.intlModel,I=HX.intl.ensure(G);
    G.rank=0;G.dept=null;G.track=null;I.c.weilan.rel=20;
    var lo=M.factionDetail(I,"weilan",0);
    G.rank=11;I.c.weilan.rel=65;
    var hi=M.factionDetail(I,"weilan",0);
    var keys=hi.hidden.ok?hi.hidden.lines.map(function(x){return x.k;}).join("|"):"";
    G.rank=0;I.c.weilan.rel=20;
    return {loOk:lo.hidden.ok,loWhy:lo.hidden.why,hiOk:hi.hidden.ok,keys:keys,n:hi.hidden.lines?hi.hidden.lines.length:0};
  })()`);
  chk(D.loOk === false && /需国家级|关系/.test(D.loWhy) && D.hiOk === true && D.n === 4 && /真实底线/.test(D.keys) && /接触建议/.test(D.keys),
    "深层研判按五层情报授权：低职权锁定、中枢高关系解锁四条", D);

  /* E. UI：页签、概览卡片、点击下钻、关系切换、返回与键盘 */
  const E = await page.eval(`(function(){
    openScreen("intl");HX.intl.select("weilan");
    var tab=[].slice.call(document.querySelectorAll(".itl-dtab")).filter(function(b){return b.textContent==="派系";})[0];
    if(!tab)return {err:"no-tab"};
    tab.click();
    var pane=document.querySelector('[data-pane="fac"]');
    var cards=[].slice.call(document.querySelectorAll(".ifac-card"));
    var h=HX.intlModel.factions(HX.intl.ensure(G),"weilan");
    var txt=pane?pane.textContent:"";
    var overview={cards:cards.length,count:h.count,hasSum:txt.indexOf("派系数")>=0&&txt.indexOf("执政")>=0&&txt.indexOf("碎片化")>=0,
      raw:txt.indexOf("undefined")>=0||txt.indexOf("NaN")>=0||/[{}]/.test(txt)};
    var name0=cards[0]?cards[0].querySelector(".ifac-name").textContent:"";
    cards[0].click();
    var heading=document.getElementById("itl-fac-heading");
    var detailTxt=document.querySelector('[data-pane="fac"]')?document.querySelector('[data-pane="fac"]').textContent:"";
    var detail={heading:heading?heading.textContent:"",focused:document.activeElement===heading,
      hasSections:detailTxt.indexOf("核心档案")>=0&&detailTxt.indexOf("核心主张")>=0&&detailTxt.indexOf("与其他派系的关系")>=0&&detailTxt.indexOf("近期动态")>=0,
      locked:detailTxt.indexOf("尚未解锁")>=0,noUnlock:detailTxt.indexOf("真实底线")<0,
      links:document.querySelectorAll(".ifac-link").length,back:!!document.querySelector(".ifac-back")};
    var lk=document.querySelector(".ifac-link");var lkName=lk?lk.querySelector("b").textContent:"";
    if(lk)lk.click();
    var heading2=document.getElementById("itl-fac-heading");
    var switched={name:heading2?heading2.textContent:"",idx:G.intl.ui.fac&&G.intl.ui.fac.idx,was:lkName};
    document.querySelector(".ifac-back").click();
    var back={grid:document.querySelectorAll(".ifac-card").length,uiFac:G.intl.ui.fac};
    var first=document.querySelector(".ifac-card");
    if(first){first.focus();first.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));}
    var kb={heading:!!document.getElementById("itl-fac-heading"),focused:document.activeElement&&document.activeElement.id==="itl-fac-heading"};
    document.querySelector(".ifac-back").click();
    return {overview:overview,name0:name0,detail:detail,switched:switched,back:back,kb:kb};
  })()`);
  chk(!E.err && E.overview.cards === E.overview.count && E.overview.hasSum && !E.overview.raw && E.name0,
    "派系页签渲染概览：派系数、支持面分布、碎片化与全部卡片", E);
  chk(E.detail && E.detail.heading === E.name0 && E.detail.focused && E.detail.hasSections && E.detail.locked && E.detail.noUnlock && E.detail.links >= 2 && E.detail.back,
    "点击卡片下钻：聚焦标题、核心档案/主张/关系/动态齐全、低职权锁深层研判", E.detail);
  chk(E.switched && E.switched.name === E.switched.was && E.switched.idx >= 1, "点击关系派系可切换下钻", E.switched);
  chk(E.back && E.back.grid >= 3 && E.back.uiFac === null && E.kb && E.kb.heading && E.kb.focused, "返回概览并清空选择；键盘回车可下钻", {back:E.back,kb:E.kb});

  /* F. 390 像素无横向溢出（概览与下钻） */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const F = await page.eval(`(function(){
    var checks=[];
    function snap(tag){
      var pane=document.querySelector('[data-pane="fac"]');
      checks.push({tag:tag,sw:document.documentElement.scrollWidth,iw:window.innerWidth,
        pane:pane?pane.scrollWidth<=pane.clientWidth+1:false,
        inside:pane?pane.getBoundingClientRect().right<=pane.parentElement.getBoundingClientRect().right+1:false});
    }
    snap("overview");
    var c=document.querySelector(".ifac-card");if(c)c.click();snap("detail");
    var b=document.querySelector(".ifac-back");if(b)b.click();
    return checks;
  })()`);
  chk(F.length === 2 && F.every(x => x.sw <= x.iw + 1 && x.pane && x.inside), "390 像素派系概览与下钻均无横向溢出", F);
  await page.send("Emulation.clearDeviceMetricsOverride");

  /* G. 解锁后 UI 显示四条深层研判 */
  const Gg = await page.eval(`(function(){
    G.rank=11;var I=HX.intl.ensure(G);I.c.weilan.rel=65;
    var c=document.querySelector(".ifac-card");if(c)c.click();
    var pane=document.querySelector('[data-pane="fac"]');var t=pane?pane.textContent:"";
    var out={unlocked:t.indexOf("真实底线")>=0&&t.indexOf("联盟风险")>=0&&t.indexOf("对东澜研判")>=0&&t.indexOf("接触建议")>=0,
      noLock:t.indexOf("尚未解锁")<0};
    G.rank=0;I.c.weilan.rel=20;
    return out;
  })()`);
  chk(Gg.unlocked && Gg.noLock, "高职权且关系足够时，下钻页显示四条深层研判", Gg);

  /* H. 存读档保留派系份额、历史与下钻状态 */
  const H = await page.eval(`(function(){
    var I=HX.intl.ensure(G);
    var before=I.c.weilan.fac.list.map(function(x){return x.s;}).join(",");
    var hist=I.c.weilan.fac.hist.length, y=I.c.weilan.fac.lastY;
    var uiIdx=G.intl.ui.fac?G.intl.ui.fac.idx:null;
    save();G=null;continueGame();
    if(G.screen!=="intl")openScreen("intl");
    var I2=HX.intl.ensure(G);
    var after=I2.c.weilan.fac.list.map(function(x){return x.s;}).join(",");
    var heading=document.getElementById("itl-fac-heading");
    return {same:before===after,histOk:I2.c.weilan.fac.hist.length===hist,yearOk:I2.c.weilan.fac.lastY===y,
      uiSame:G.intl.ui.fac&&G.intl.ui.fac.idx===uiIdx,heading:heading?heading.textContent:"",
      tab:G.intl.ui.detailTab};
  })()`);
  chk(H.same && H.histOk && H.yearOk && H.uiSame && H.heading && H.tab === "fac", "存读档保留派系份额、年度历史与下钻状态", H);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-intl-factions " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
