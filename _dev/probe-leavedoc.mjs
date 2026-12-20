// 0.38.0 离任评价：提拔/降职/平调各落一页，逐年考核与实绩、前后对比、意见与去向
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

  const s0 = await page.eval(`(function(){
    var s=G.postSnap;
    return {has:!!s,rank:s?s.rank:-1,ay:s?s.ay:0,start:absBase(),
      stats:!!(s&&s.stats&&typeof s.stats.achievement==="number"),
      local:!!(s&&s.local&&typeof s.local.economy==="number"),
      docs:Array.isArray(G.leaveDocs)&&G.leaveDocs.length===0};
  })()`);
  chk("SNAP 开局到任即记家底：职级/年份/指标/辖区四项齐全，离任档还是空表",
    s0.has && s0.rank === 0 && s0.ay === s0.start && s0.stats && s0.local && s0.docs, s0);

  // 摆一段真实的任期：三年县长，逐年考核两张、竣工一条、登记表一张
  const prep = await page.eval(`(function(){
    G.rank=4;G.tenure=3;G.year=5;G.month=6;G.queue=[];G.screen=null;
    G.pcName="林秋白";G.gender="男";G.age=47;
    G.postSnap={rank:4,ay:2001,m:3,appr:60,
      stats:{achievement:55,integrity:70,trust:60,popularity:62,peers:58},
      local:{economy:50,finance:52,livelihood:48,environment:55,safety:60,petition:40,sentiment:35,debt:30}};
    G.stats.achievement=70;G.stats.integrity=72;G.stats.trust=68;G.stats.popularity=66;G.stats.peers=60;
    G.local.economy=61;G.local.finance=50;G.local.livelihood=55;G.local.environment=57;
    G.local.safety=63;G.local.petition=48;G.local.sentiment=40;G.local.debt=40;
    G.apprHist=[{y:4,a:72,r:"称职"},{y:5,a:78,r:"称职"}];
    G.log=[{when:"2003年9月",text:"县城供水改造工程顺利竣工",cls:"good"},
           {when:"2002年5月",text:"县委常委会议定产业规划",cls:""}];
    G.apprDocs={"2003":{ay:2003,gaps:["财政风险是这一年相对短的一块：收支矛盾突出。"],
      merits:["任现职以来经手批办件 120 件，办结 110 件。"]}};
    var a=HX.leavedoc.docFor({kind:"promote",toTitle:titleOf(5)});
    var b=HX.leavedoc.docFor({kind:"promote",toTitle:titleOf(5)});
    var j=JSON.stringify(a);
    return {org:a.org,no:a.no,post:a.post,wantPost:titleOf(4),to:a.toTitle,
      startAy:a.startAy,years:a.years,apprs:a.apprs.length,avg:a.apprAvg,rating:a.rating,
      merits:a.merits.map(function(x){return x.t;}).join("|"),
      comps:a.compares.map(function(x){return x.l;}),compNote:a.compareNote,
      gaps:a.gaps.join("|"),clean:a.clean.join("|"),opinion:a.opinion,summary:a.summary,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,
      noFmt:new RegExp("^组离〔[0-9]{4}〕第 [0-9]+ 号$").test(a.no),
      orgOk:/组织部$/.test(a.org)};
  })()`);
  chk("DOC 任期起止与考核逐年：2001 到 2004、三年、两张考核、均分 75 评「称职」，文号「组离〔年〕第 N 号」",
    prep.orgOk && prep.noFmt && prep.post === prep.wantPost && prep.startAy === 2001
      && prep.years === 3 && prep.apprs === 2 && prep.avg === 75 && prep.rating === "称职",
    { org: prep.org, no: prep.no, post: prep.post, start: prep.startAy, years: prep.years, avg: prep.avg });
  chk("DOC 实绩取真记录（任内竣工一条）、前后对比列出真涨落、不足与廉洁各有成文，评价里写着去向",
    prep.merits.indexOf("供水") >= 0 && prep.comps.indexOf("经济活力") >= 0
      && prep.gaps.length >= 4 && prep.clean.length >= 4
      && prep.opinion.indexOf(prep.to) >= 0 && prep.summary.indexOf("任期") >= 0,
    { merits: prep.merits, comps: prep.comps, gaps: prep.gaps, clean: prep.clean, opinion: prep.opinion });
  chk("DOC 同一份输入重放逐字一致，页里没有函数（可存档）", prep.same === true && prep.hasFn === false, { same: prep.same });

  // 提拔：离任评价在改职级之前落档，内容与散档前一致
  const pr = await page.eval(`(function(){
    var before=(G.leaveDocs||[]).length;
    var want=HX.leavedoc.docFor({kind:"promote",toTitle:titleOf(5)});
    var to=titleOf(5),oldPost=titleOf(4);
    G.autoPick=true;
    promote({});
    G.autoPick=false;
    var list=G.leaveDocs||[];
    var d=list[list.length-1];
    return {n:list.length,before:before,rank:G.rank,snap:G.postSnap?G.postSnap.rank:-1,
      same:d?JSON.stringify(d)===JSON.stringify(want):false,kind:d?d.kind:"",
      post:d?d.post:"",oldPost:oldPost,to:d?d.toTitle:"",wantTo:to,
      noFn:d?JSON.stringify(d).indexOf("function")<0:false};
  })()`);
  chk("ARCH 提拔：离任评价一张落档、原职与去向对得上、任前那一页与落档逐字一致",
    pr.n === pr.before + 1 && pr.rank === 5 && pr.snap === 5 && pr.same
      && pr.kind === "promote" && pr.post === pr.oldPost && pr.to === pr.wantTo && pr.noFn, pr);

  // 降职：改任下一级，评价写"调整职务"
  const dem = await page.eval(`(function(){
    G.rank=4;G.tenure=2;G.year=9;G.month=2;G.queue=[];G.screen=null;
    G.postSnap={rank:4,ay:2006,m:1,appr:52,
      stats:{achievement:50,integrity:60,trust:50,popularity:48,peers:45},
      local:{economy:52,finance:50,livelihood:50,environment:52,safety:55,petition:45,sentiment:40,debt:35}};
    G.apprHist=[{y:7,a:50,r:"基本称职"},{y:8,a:55,r:"基本称职"}];
    var oldPost=titleOf(4),before=(G.leaveDocs||[]).length;
    var want=HX.leavedoc.docFor({kind:"demote",toTitle:titleOf(3)});
    doDemote();
    var list=G.leaveDocs||[],d=list[list.length-1];
    return {n:list.length,before:before,rank:G.rank,kind:d?d.kind:"",post:d?d.post:"",
      oldPost:oldPost,opinion:d?d.opinion:"",years:d?d.years:-1,
      same:d?JSON.stringify(d)===JSON.stringify(want):false};
  })()`);
  chk("ARCH 降职：同样落一页，原职写对、意见写「调整其职务」、一年都不少",
    dem.n === dem.before + 1 && dem.rank === 3 && dem.kind === "demote"
      && dem.post === dem.oldPost && dem.opinion.indexOf("调整其职务") >= 0
      && dem.years === 2 && dem.same, dem);

  // 平调：同级换岗，评价写"交流"
  const flat = await page.eval(`(function(){
    G.rank=4;G.tenure=4;G.year=13;G.month=4;G.queue=[];G.screen=null;
    G.postSnap={rank:4,ay:2008,m:4,appr:70,
      stats:{achievement:60,integrity:70,trust:65,popularity:64,peers:58},
      local:{economy:55,finance:52,livelihood:52,environment:55,safety:58,petition:42,sentiment:36,debt:30}};
    G.apprHist=[{y:10,a:70,r:"称职"},{y:11,a:74,r:"称职"},{y:12,a:76,r:"称职"}];
    var before=(G.leaveDocs||[]).length;
    var want=HX.leavedoc.docFor({kind:"flat",toTitle:titleOf(4)});
    flatTransfer();
    var list=G.leaveDocs||[],d=list[list.length-1];
    return {n:list.length,before:before,rank:G.rank,kind:d?d.kind:"",post:d?d.post:"",
      opinion:d?d.opinion:"",years:d?d.years:-1,apprs:d?d.apprs.length:-1,
      same:d?JSON.stringify(d)===JSON.stringify(want):false,
      ids:list.map(function(x){return x.id;})};
  })()`);
  chk("ARCH 平调：同级换岗也留一页，意见写「交流」、任期与考核条数对得上，三页号不撞",
    flat.n === flat.before + 1 && flat.rank === 4 && flat.kind === "flat"
      && flat.opinion.indexOf("交流") >= 0 && flat.years === 4 && flat.apprs === 3
      && flat.same && new Set(flat.ids).size === flat.ids.length, flat);

  // 界面：最后一页整页打开
  await page.eval(`(function(){G.queue=[];G.screen=null;render();openLeaveDoc('__last');return true;})()`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,red:(document.querySelector('.lvd-red')||{}).textContent||"",
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      no:(document.querySelector('.lvd-no')||{}).textContent||"",
      secs:["任期考核","主要实绩","任期前后","存在不足","廉洁自律","综合评价"].filter(function(x){return t.indexOf(x)>=0;}).length,
      rows:document.querySelectorAll('.lvd-row').length,
      li:document.querySelectorAll('.lvd-li').length,
      who:t.indexOf("考察组")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 离任评价整页：红头+文号+标题、六段齐、考核与对比逐行、落款在位，桌面无横向溢出",
    ui.has && ui.paper && /组织部$/.test(ui.red) && ui.title.indexOf("离任评价") >= 0
      && new RegExp("^组离〔[0-9]{4}〕第 [0-9]+ 号$").test(ui.no)
      && ui.secs === 6 && ui.rows >= 5 && ui.li >= 2 && ui.who && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/leavedoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var st=document.querySelector('.lvd-stamp'),sg=document.querySelector('.lvd-sign'),pp=document.querySelector('.lvd-paper');
    var r1=st?st.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {stamp:!!st,sign:!!sg,inside:!!inside,hasDate:t.indexOf("年")>=0&&t.indexOf("月")>=0};
  })()`);
  chk("UI 落款与印章在位，印章落在纸张范围内", foot.stamp && foot.sign && foot.inside && foot.hasDate, foot);
  await page.shot("_dev/shots/leavedoc-bottom.png");

  // 上一份/下一份：三份里走得动
  const nav = await page.eval(`(function(){
    var before=document.querySelector('.lvd-no').textContent;
    leaveDocStep(-1);
    var a=(document.querySelector('.lvd-no')||{}).textContent||"";
    leaveDocStep(1);
    var b=(document.querySelector('.lvd-no')||{}).textContent||"";
    return {moved:a!==before,back:b===before,a:a,b:b};
  })()`);
  chk("UI 档案里三份能前后翻，翻回来还是那一页", nav.moved && nav.back, nav);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      secs:t.indexOf("任期考核")>=0&&t.indexOf("综合评价")>=0,
      rows:document.querySelectorAll('.lvd-row').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：整页完整、考核与评价都在位、无横向溢出",
    m390.has && m390.paper && m390.secs && m390.rows >= 3 && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/leavedoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeLeaveDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.lvd-modal'),game:!!document.querySelector('.layout')};
  })()`);
  chk("UI 关闭回到原来那一屏", back.doc === false && back.game === true, back);

  // 任命仪式第一段：能翻到刚归档的那一页，关掉还在仪式上
  const cer = await page.eval(`(function(){
    G.rank=1;G.tenure=3;G.year=15;G.month=5;G.queue=[];G.screen=null;G.energy=100;
    G.postSnap={rank:1,ay:2012,m:2,appr:64,
      stats:{achievement:58,integrity:72,trust:63,popularity:60,peers:55},
      local:{economy:55,finance:53,livelihood:52,environment:55,safety:58,petition:42,sentiment:36,debt:30}};
    G.apprHist=[{y:13,a:66,r:"称职"},{y:14,a:70,r:"称职"}];
    var oldPost=titleOf(1);
    G.autoPick=false;
    promote({});
    var head=G.queue[0];
    var hasCer=!!(head&&head.ceremony);
    render();
    var btns=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.indexOf("离任评价")>=0;});
    var d=G.leaveDocs[G.leaveDocs.length-1];
    return {hasCer:hasCer,btn:btns.length,oldPost:oldPost,post:d?d.post:"",
      same:d?d.post===oldPost:false};
  })()`);
  chk("CER 晋升仪式第一段出现「离任评价」入口，指向的正是刚离开的那个岗位",
    cer.hasCer && cer.btn >= 1 && cer.same, cer);
  await page.eval(`openLeaveDoc('__last')`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await sleep(300);
  const cerUi = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal');
    return {has:!!m,title:(document.querySelector('.lvd-title')||{}).textContent||""};
  })()`);
  await page.eval("closeLeaveDoc()");
  await sleep(250);
  const cerBack = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal');
    var txt=document.body.textContent;
    return {doc:!!m,cer:txt.indexOf("阶段一")>=0&&txt.indexOf("阶段五")>=0};
  })()`);
  chk("UI 从仪式打开离任评价、关闭后仍停在任命仪式上",
    cerUi.has && cerUi.title.indexOf("离任评价") >= 0 && cerBack.doc === false && cerBack.cer, { open: cerUi, back: cerBack });

  // 近况栏：回看入口不脏
  const side = await page.eval(`(function(){
    var s=trSideHtml();
    return {has:s.indexOf("离任评价")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「离任评价」回看链接且无脏字", side.has && side.bad === false, side);

  // 旧档兼容
  const old = await page.eval(`(function(){
    delete G.leaveDocs;delete G.postSnap;
    backfillSave();
    var ok=Array.isArray(G.leaveDocs)&&G.leaveDocs.length===0&&G.postSnap===null;
    var opened=true;
    try{opened=HX.leavedoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("离任评价")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 leaveDocs 补空表、缺 postSnap 补 null；没有评价时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("LEAVEDOC FAILED " + bad) : "LEAVEDOC ALL OK");
  return true;
}