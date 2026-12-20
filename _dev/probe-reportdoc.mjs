// 0.45.0 工作汇报：向上汇报带上去的汇报材料 —— 进展、问题、求支持、打算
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(200);

  // 摆一份真底账：区长任上，9 月，批办台账、在办件、指标、竣工与表彰、债务高
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=9;G.tenure=2;
    G.stats.achievement=78;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=63;
    G.local.economy=64;G.local.finance=52;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=58;G.local.sentiment=44;G.local.debt=85;
    G.hidden.discipline=10;G.hidden.audit=12;G.expose.heat=15;
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.admin.issues=[
      {no:1,t:"重点项目用地卡壳",track:"drc",stage:"closed"},
      {no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"},
      {no:3,t:"医保报销窗口排长队",track:"social",stage:"inst"}
    ];
    G.log=[{when:"2000年9月",text:"县城供水改造工程顺利竣工",cls:"good"},
           {when:"2001年6月",text:"年度考核获市政府通报表彰",cls:"good"}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1},
                {name:"城区污水厂",done:true,doneYear:1,ruined:true}];
    var meta=HX.repdoc.metaOf(4);
    var a=HX.repdoc.docFor({}), b=HX.repdoc.docFor({});
    var j=JSON.stringify(a);
    return {id:a.id,ay:a.ay,month:a.month,from:a.from,to:a.to,toShort:a.toShort,short:a.short,
      no:a.no,title:a.title,signer:a.signer,date:a.date,opening:a.opening,
      progress:a.progress,problems:a.problems,requests:a.requests,next:a.next,
      stamp:a.sign.stamp,signOrg:a.sign.org,signDate:a.sign.date,
      metaTo:meta.to,metaShort:meta.toShort,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0};
  })()`);
  const pad = n => (n < 10 ? "0" : "") + n;
  chk("DOC 表头：编号 rp+年度-月份、报送机关随辖区（岭山区人民政府）、主送上一级（市政府）、文号「岭山府呈〔年〕第 9 号」、标题与签发人真",
    prep.id === "rp" + prep.ay + "-" + pad(prep.month) && prep.month === 9
      && prep.from === "岭山区人民政府" && prep.short === "区政府"
      && prep.to === prep.metaTo && /市人民政府$/.test(prep.to) && prep.toShort === "市政府"
      && prep.no === "岭山府呈〔" + prep.ay + "〕第 9 号"
      && prep.title === "关于" + prep.ay + "年9月工作情况的汇报"
      && prep.signer === "林秋白" && prep.date === prep.ay + "年9月"
      && prep.opening.indexOf("现将") >= 0, prep);

  chk("DOC 进展取真账：台账 120/110/70/25/15 与逾期 2、办实率 64%、全区八项指标、上年竣工与当年获表彰——不拿套话顶数",
    prep.progress.some(s => s.indexOf("120") >= 0 && s.indexOf("110") >= 0 && s.indexOf("逾期 2 件次") >= 0)
      && prep.progress.some(s => s.indexOf("办实率 64%") >= 0)
      && prep.progress.some(s => s.indexOf("全区主要指标") >= 0 && s.indexOf("经济活力") >= 0)
      && prep.progress.some(s => s.indexOf("供水") >= 0)
      && prep.progress.some(s => s.indexOf("通报表彰") >= 0)
      && !prep.progress.some(s => s.indexOf("污水厂") >= 0), { progress: prep.progress });

  chk("DOC 问题与求支持：逾期/空转/半截与隐患入问题；债务高→求政策和资金支持，并在办件请上级协调；打算里在办件定人定时、空转回炉",
    prep.problems.some(s => s.indexOf("逾期 2 件次") >= 0)
      && prep.problems.some(s => s.indexOf("空转") >= 0)
      && prep.problems.some(s => s.indexOf("半截") >= 0)
      && prep.requests.some(s => s.indexOf("债务") >= 0 && s.indexOf("支持") >= 0)
      && prep.requests.some(s => s.indexOf("跨层级事项") >= 0)
      && prep.next.some(s => s.indexOf("在办的 2 件") >= 0)
      && prep.next.some(s => s.indexOf("回炉") >= 0), { problems: prep.problems, requests: prep.requests, next: prep.next });

  chk("DOC 重放逐字一致、无函数（可存档），落款机关与印章随单位",
    prep.same === true && prep.hasFn === false
      && prep.signOrg === prep.from && prep.stamp === "区政府", { same: prep.same, hasFn: prep.hasFn, stamp: prep.stamp });

  // 主送机关随层级与正国三职制度口径
  const orgs = await page.eval(`(function(){
    var t=HX.repdoc.metaOf(2), c=HX.repdoc.metaOf(4), city=HX.repdoc.metaOf(6),
        p=HX.repdoc.metaOf(8), n=HX.repdoc.metaOf(10),
        pm=HX.repdoc.metaOf(12), ch=HX.repdoc.metaOf(13), gs=HX.repdoc.metaOf(14);
    return {t:t,c:c,city:city,p:p,n:n,pm:pm,ch:ch,gs:gs};
  })()`);
  chk("ORG 主送随层级：镇→县政府/区政府，区县→市政府，市→省政府，省→国务院，部委→党中央；总理/主席→全国议会，总书记→中央委员会",
    /人民政府$/.test(orgs.t.to) && (orgs.t.toShort === "区政府" || orgs.t.toShort === "县政府")
      && orgs.c.toShort === "市政府" && orgs.city.toShort === "省政府"
      && orgs.p.to === "国务院" && orgs.n.to === "党中央"
      && orgs.pm.to === "全国议会" && orgs.ch.to === "全国议会" && orgs.gs.toShort === "中央委员会", orgs);

  // 界面：摆两份（9 月 / 10 月），打开 9 月那份，整页四段
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.track="drc";G.rank=4;G.year=2;G.month=9;G.queue=[];G.screen=null;
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.admin.issues=[{no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"}];
    G.facts=[];G.log=[{when:"2001年6月",text:"年度考核获市政府通报表彰",cls:"good"}];
    G.projects=[];G.hidden.discipline=10;G.hidden.audit=10;G.expose.heat=0;
    G.local.debt=85;G.local.finance=52;
    G.repDocs=[];
    var d1=HX.repdoc.docFor({});G.repDocs.push(d1);
    G.month=10;var d2=HX.repdoc.docFor({});G.repDocs.push(d2);G.month=9;
    openRepDoc(d1.id);render();
    return {id1:d1.id,id2:d2.id,ay:d1.ay,title:d1.title,org:d1.from};
  })()`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await sleep(300);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      red:(document.querySelector('.lvd-red')||{}).textContent||"",
      no:(document.querySelector('.lvd-no')||{}).textContent||"",
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:["一、主要工作进展","二、存在的主要问题","三、需上级支持事项","四、下一步工作打算"].filter(function(x){return t.indexOf(x)>=0;}).length,
      lis:document.querySelectorAll('.lvd-modal .lvd-li').length,
      tally:t.indexOf("120")>=0&&t.indexOf("办实率 64%")>=0,
      honor:t.indexOf("通报表彰")>=0,
      req:t.indexOf("债务")>=0,
      to:t.indexOf("市政府")>=0,
      name:t.indexOf("林秋白")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      nav:document.querySelectorAll('.lvd-modal .card-h .icon-btn').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 工作汇报整页：红头机关+文号+标题、六格信息栏、四段齐、台账与表彰入文、求支持在位、印章在位、有两期可翻，桌面无溢出",
    ui.has && ui.paper && ui.red === ui0.org && ui.no.indexOf("岭山府呈〔") === 0
      && ui.title === ui0.title && ui.cells === 6 && ui.secs === 4 && ui.lis >= 4
      && ui.tally && ui.honor && ui.req && ui.to && ui.name && ui.stamp && ui.nav >= 3
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/reportdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),hasOrg:t.indexOf("岭山区人民政府")>=0};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内，落款写单位全称与日期",
    foot.sign && foot.inside && foot.hasDate && foot.hasOrg, foot);
  await page.shot("_dev/shots/reportdoc-bottom.png");

  // 两期前后翻
  const nav = await page.eval(`(function(){
    var n1=(document.querySelector('.lvd-no')||{}).textContent||"";
    repDocStep(1);
    var n2=(document.querySelector('.lvd-no')||{}).textContent||"";
    repDocStep(-1);
    var n3=(document.querySelector('.lvd-no')||{}).textContent||"";
    return {n1:n1,n2:n2,n3:n3,moved:n1!==n2,back:n1===n3};
  })()`);
  chk("UI 档案里两份工作汇报能上一期 / 下一期前后翻，翻回来还是那一期", nav.moved && nav.back, nav);

  await page.eval("closeRepDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){return {doc:!!document.querySelector('.lvd-modal')};})()`);
  chk("UI 关闭工作汇报回到游戏屏", back.doc === false, back);

  // 近况栏
  const side = await page.eval(`(function(){
    G.queue=[];render();
    var s=trSideHtml();
    return {has:s.indexOf("工作汇报")>=0,yr:s.indexOf("10月 报市政府")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「工作汇报 · 10月 报市政府」回看链接且无脏字", side.has && side.yr && side.bad === false, side);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    openRepDoc(G.repDocs[0].id);
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:t.indexOf("一、主要工作进展")>=0&&t.indexOf("四、下一步工作打算")>=0,
      org:t.indexOf("岭山区人民政府")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：工作汇报整页完整、六格信息栏与四段在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("工作情况的汇报") >= 0
      && m390.cells === 6 && m390.secs && m390.org && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/reportdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeRepDoc()");
  await sleep(200);

  // 真实沙箱：向上汇报这一格真的会落一份；同月不重复；下月再落一份
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      maybeSlotEvent=function(){};
      afterActionRecord=function(){return false;};
      G.year=2;G.month=9;G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      G.repDocs=[];
      var ay=absYear();
      perform("reportup");
      if(!Array.isArray(G.repDocs)||G.repDocs.length!==1)return "汇报后没落档:"+(G.repDocs&&G.repDocs.length);
      var d=G.repDocs[0];
      if(d.id!=="rp"+ay+"-09")return "编号与年月对不上:"+d.id;
      if(!d.from||!d.to||!d.title||d.title.indexOf("工作情况的汇报")<0)return "机关或标题缺失";
      if(!d.progress.length||!d.problems.length||!d.requests.length||!d.next.length)return "进展/问题/求支持/打算有空段";
      if(!d.no||d.no.indexOf("呈〔")<0)return "文号缺失";
      if(JSON.stringify(d).indexOf("function")>=0)return "落档里混进了函数";
      // 同月再汇报：不重复落账
      G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("reportup");
      if(G.repDocs.length!==1)return "同月重复落账:"+G.repDocs.length;
      // 换月再汇报：落第二份
      G.month=10;G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("reportup");
      if(G.repDocs.length!==2)return "换月没落第二份:"+G.repDocs.length;
      if(G.repDocs[1].id!=="rp"+ay+"-10")return "第二份编号不对:"+G.repDocs[1].id;
      if(JSON.stringify(G.repDocs[1]).indexOf("function")>=0)return "第二份混进了函数";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演：向上汇报这一格落一份、同月不重复、换月再落第二份，编号对且可序列化",
    run === 1, run);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.repDocs;
    backfillSave();
    var ok=Array.isArray(G.repDocs)&&G.repDocs.length===0;
    var opened=true;
    try{opened=HX.repdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("工作汇报")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 repDocs 补空表；没有工作汇报时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("REPORTDOC FAILED " + bad) : "REPORTDOC ALL OK");
  return true;
}