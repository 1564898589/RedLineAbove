// 0.46.0 通报：以单位名义印发的年度通报 —— 表彰 / 批评 / 情况三种文种按真账定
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

  // 摆一份真底账：区长任上，考核优秀、有表彰、台账 120/110/70/25/15
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=12;G.tenure=2;
    G.stats.achievement=78;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=63;
    G.local.economy=64;G.local.finance=52;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=58;G.local.sentiment=44;G.local.debt=45;
    G.hidden.discipline=10;G.hidden.audit=12;G.expose.heat=15;
    G.facts=[];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:2,overdue:0,tasks:10};
    G.admin.issues=[
      {no:1,t:"重点项目用地卡壳",track:"drc",stage:"closed"},
      {no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"}
    ];
    G.log=[{when:"2001年6月",text:"年度考核获市政府通报表彰",cls:"good"}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1}];
    G.apprHist=[{a:85,r:"优秀"}];
    G.noticeDocs=[];
    var a=HX.noticedoc.docFor({appr:85,rating:"优秀"}), b=HX.noticedoc.docFor({appr:85,rating:"优秀"});
    var j=JSON.stringify(a);
    return {kind:a.kind,kindName:a.kindName,id:a.id,ay:a.ay,from:a.from,to:a.to,short:a.short,
      no:a.no,title:a.title,date:a.date,signer:a.signer,opening:a.opening,
      secs:(a.sections||[]).map(function(s){return s.h;}),
      all:(a.sections||[]).map(function(s){return s.lines.join("|");}).join("##"),
      stamp:a.sign.stamp,signOrg:a.sign.org,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0};
  })()`);
  chk("DOC 表彰通报表头：文种表彰、编号 nt+年度、发文机关岭山区人民政府、主送全区各单位、文号「岭山府通〔年〕第 1 号」、标题与签发人、落款随单位",
    prep.kind === "praise" && prep.kindName === "表彰通报"
      && prep.id === "nt" + prep.ay && prep.ay === 2001
      && prep.from === "岭山区人民政府" && prep.short === "区政府" && prep.to === "全区各单位"
      && prep.no === "岭山府通〔" + prep.ay + "〕第 1 号"
      && prep.title === "关于表彰" + prep.ay + "年度工作先进单位的通报"
      && prep.date === prep.ay + "年12月" && prep.signer === "林秋白"
      && prep.opening.indexOf("表彰") >= 0
      && prep.stamp === "区政府" && prep.signOrg === prep.from, prep);

  chk("DOC 表彰通报正文：三段（总体情况 / 表彰事项 / 希望和要求），台账 120/110/办实率 64%、考核 85 分优秀、通报表彰入文",
    prep.secs.length === 3 && prep.secs[0] === "一、总体情况" && prep.secs[1] === "二、表彰事项" && prep.secs[2] === "三、希望和要求"
      && prep.all.indexOf("120") >= 0 && prep.all.indexOf("110") >= 0 && prep.all.indexOf("办实率 64%") >= 0
      && prep.all.indexOf("85 分") >= 0 && prep.all.indexOf("优秀") >= 0
      && prep.all.indexOf("通报表彰") >= 0 && prep.all.indexOf("珍惜荣誉") >= 0, { all: prep.all });

  chk("DOC 重放逐字一致、无函数（可存档）", prep.same === true && prep.hasFn === false, { same: prep.same, hasFn: prep.hasFn });

  // 文种判定：批评 / 情况
  const kinds = await page.eval(`(function(){
    G.hidden.discipline=60;G.hidden.audit=20;
    var c=HX.noticedoc.kindOf({appr:66,rating:"基本称职"});
    G.hidden.discipline=10;
    G.admin.tally={opened:40,closed:35,real:30,half:3,empty:2,overdue:0,tasks:3};
    G.log=[];G.facts=[];
    var b=HX.noticedoc.kindOf({appr:70,rating:"称职"});
    G.apprHist=[];G.admin.tally={opened:0,closed:0,real:0,half:0,empty:0,overdue:0,tasks:0};
    var b2=HX.noticedoc.kindOf({});
    return {c:c,b:b,b2:b2};
  })()`);
  chk("KIND 文种随真账：基本称职 / 风险高 → 批评；平稳称职 → 情况；空账无记录 → 情况",
    kinds.c === "criticize" && kinds.b === "briefing" && kinds.b2 === "briefing", kinds);

  const docs = await page.eval(`(function(){
    var r=[];
    G.hidden.discipline=60;G.hidden.audit=20;G.apprHist=[{a:66,r:"基本称职"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:4,tasks:10};
    G.log=[];G.facts=[{id:"fx1",kind:"severe",title:"防汛堤段隐患"}];
    G.admin.issues=[{no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"}];
    var c=HX.noticedoc.docFor({appr:66,rating:"基本称职"});
    r.push({kind:c.kind,title:c.title,secs:c.sections.map(function(s){return s.h;}).join("|"),
      all:c.sections.map(function(s){return s.lines.join("|");}).join("##")});
    G.hidden.discipline=10;G.hidden.audit=10;G.apprHist=[{a:72,r:"称职"}];
    G.admin.tally={opened:40,closed:35,real:30,half:3,empty:2,overdue:0,tasks:3};
    G.log=[];G.facts=[];G.admin.issues=[];
    var b=HX.noticedoc.docFor({appr:72,rating:"称职"});
    r.push({kind:b.kind,title:b.title,secs:b.sections.map(function(s){return s.h;}).join("|"),
      all:b.sections.map(function(s){return s.lines.join("|");}).join("##")});
    return r;
  })()`);
  chk("DOC 批评通报：标题写批评、三段为基本情况 / 存在的问题 / 整改要求，逾期 4 与逐条整改入文",
    docs[0].kind === "criticize" && docs[0].title.indexOf("批评通报") > 0
      && docs[0].secs === "一、基本情况|二、存在的问题|三、整改要求"
      && docs[0].all.indexOf("逾期 4 件次") >= 0 && docs[0].all.indexOf("逐条整改") >= 0, docs[0]);

  chk("DOC 情况通报：标题写推进情况、三段为总体进展 / 存在的问题 / 下一步工作要求，台账与占位齐",
    docs[1].kind === "briefing" && docs[1].title.indexOf("推进情况的通报") > 0
      && docs[1].secs === "一、总体进展|二、存在的问题|三、下一步工作要求"
      && docs[1].all.length > 20, docs[1]);

  // 单位名随层级
  const orgs = await page.eval(`(function(){
    G.dept="drc";
    return {t:HX.noticedoc.docFor({appr:70,rating:"称职"}).from, c0:0,
      units:[2,4,6,8,10].map(function(r){
        var save=G.rank;G.rank=r;
        var d=HX.noticedoc.docFor({appr:70,rating:"称职"});
        G.rank=save;
        return {unit:d.from,to:d.to,no:d.no,short:d.short,stamp:d.sign.stamp};
      })};
  })()`);
  const u = orgs.units;
  chk("ORG 单位名随层级：镇/区县/市/省/部委各自红头、主送「{辖区}各单位」、文号用各自简称",
    /人民政府$/.test(u[0].unit) && u[0].short === "镇政府" && u[0].to.indexOf("各单位") > 0
      && u[1].unit === "岭山区人民政府" && u[1].to === "全区各单位" && u[1].no.indexOf("岭山府通〔") === 0
      && /市人民政府$/.test(u[2].unit) && u[2].to === "全市各单位"
      && /省人民政府$/.test(u[3].unit) && u[3].to === "全省各单位"
      && u[4].unit === "发展改革部" && u[4].to === "部属各单位" && u[4].no.indexOf("发展改革部通〔") === 0, orgs);

  // 界面：年报按钮 + 整页
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.pcName="林秋白";G.track="drc";G.rank=4;G.year=2;G.month=12;G.queue=[];G.screen=null;
    G.age=47;
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:2,overdue:0,tasks:10};
    G.admin.issues=[{no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"}];
    G.facts=[];G.log=[{when:"2001年6月",text:"年度考核获市政府通报表彰",cls:"good"}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1}];
    G.hidden.discipline=5;G.hidden.audit=5;G.expose.heat=0;
    G.apprHist=[{a:85,r:"优秀"}];
    G.noticeDocs=[];G.sumDocs=[];G.invDocs=[];
    var d=HX.noticedoc.docFor({appr:85,rating:"优秀"});
    G.noticeDocs.push(d);
    G.queue=[{yearReport:true,reports:["这一年，手上的几件事都收了口。"],appr:85,
      decision:{action:"stay",rating:"优秀"},deptDoc:null,dutyDoc:null,talkDoc:null,apDoc:null,invDoc:null,sumDoc:null,noticeDoc:d}];
    render();
    return {ay:d.ay,title:d.title,kindName:d.kindName,from:d.from};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("通报")>=0;});
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上出现「通报 · 表彰通报」入口，桌面无横向溢出",
    yr.has && yr.html.indexOf("表彰通报") >= 0 && yr.sw <= yr.iw + 1, yr);
  await page.shot("_dev/shots/noticedoc-year.png");

  await page.eval(`openNoticeDoc('__live')`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      red:(document.querySelector('.lvd-red')||{}).textContent||"",
      no:(document.querySelector('.lvd-no')||{}).textContent||"",
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:document.querySelectorAll('.lvd-modal .lvd-sec').length,
      secText:["一、总体情况","二、表彰事项","三、希望和要求"].filter(function(x){return t.indexOf(x)>=0;}).length,
      kind:t.indexOf("表彰通报")>=0,
      tally:t.indexOf("120")>=0&&t.indexOf("办实率 64%")>=0,
      appr:t.indexOf("85 分")>=0,
      honor:t.indexOf("通报表彰")>=0,
      name:t.indexOf("林秋白")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 通报整页：红头机关+文号+标题、六格信息栏（含文种）、三段齐、台账与表彰入文、印章在位，桌面无溢出",
    ui.has && ui.paper && ui.red === ui0.from && ui.no.indexOf("岭山府通〔") === 0
      && ui.title === ui0.title && ui.cells === 6 && ui.secs === 3 && ui.secText === 3
      && ui.kind && ui.tally && ui.appr && ui.honor && ui.name && ui.stamp
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/noticedoc-desk.png");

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
  await page.shot("_dev/shots/noticedoc-bottom.png");

  // 两年度前后翻
  const nav = await page.eval(`(function(){
    G.year=3;G.apprHist=[{a:72,r:"称职"}];
    G.admin.tally={opened:40,closed:35,real:30,half:3,empty:2,overdue:0,tasks:3};
    var d2=HX.noticedoc.docFor({appr:72,rating:"称职"});
    G.year=2;
    G.noticeDocs=[G.noticeDocs[0],d2];
    openNoticeDoc(G.noticeDocs[0].id);
    var n1=(document.querySelector('.lvd-no')||{}).textContent||"";
    noticeDocStep(1);
    var n2=(document.querySelector('.lvd-no')||{}).textContent||"";
    var t2=(document.querySelector('.lvd-title')||{}).textContent||"";
    noticeDocStep(-1);
    var n3=(document.querySelector('.lvd-no')||{}).textContent||"";
    return {n1:n1,n2:n2,n3:n3,t2:t2,moved:n1!==n2,back:n1===n3};
  })()`);
  chk("UI 档案里两年度通报能上一年度 / 下一年度前后翻，翻回来还是那一份",
    nav.moved && nav.back && nav.t2.indexOf("推进情况的通报") > 0, nav);

  await page.eval("closeNoticeDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){return {doc:!!document.querySelector('.lvd-modal'),rep:!!document.querySelector('.modal')};})()`);
  chk("UI 关闭通报回到年报", back.doc === false && back.rep === true, back);

  // 近况栏
  await page.eval(`(function(){G.queue=[];render();return true;})()`);
  const side = await page.eval(`(function(){
    var s=trSideHtml();
    return {has:s.indexOf("通报")>=0,yr:s.indexOf("2002年度 情况通报")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「通报 · 2001年度 情况通报」回看链接且无脏字", side.has && side.yr && side.bad === false, side);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    openNoticeDoc(G.noticeDocs[0].id);
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:t.indexOf("一、总体情况")>=0&&t.indexOf("三、希望和要求")>=0,
      org:t.indexOf("岭山区人民政府")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：通报整页完整、六格信息栏与三段在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("表彰") >= 0
      && m390.cells === 6 && m390.secs && m390.org && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/noticedoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeNoticeDoc()");
  await sleep(200);

  // 真实沙箱：两年年报各带一份通报 → 落档一年一份、内容逐字一致、不撞号
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      var found=0,ids={};
      for(var i=0;i<2;i++){
        if(G.ended)break;
        G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
        var qi=-1;
        for(var q=0;q<G.queue.length;q++)if(G.queue[q]&&G.queue[q].yearReport){qi=q;break;}
        if(qi<0){simDrainUi();continue;}
        var head=G.queue[qi],nd=head.noticeDoc;
        if(!nd)return "年报没带上通报";
        if(nd.id!=="nt"+nd.ay)return "编号与年度对不上";
        if(["praise","criticize","briefing"].indexOf(nd.kind)<0)return "文种不在三类里";
        if(!nd.from||!nd.title||nd.title.indexOf("通报")<0)return "机关或标题缺失";
        if(!nd.sections||nd.sections.length!==3)return "正文不是三段";
        if(JSON.stringify(nd).indexOf("function")>=0)return "落档里混进了函数";
        G.queue=G.queue.slice(qi);
        var live=JSON.stringify(nd);
        confirmYear();
        if(!Array.isArray(G.noticeDocs))return "G.noticeDocs 不是数组";
        var last=G.noticeDocs[G.noticeDocs.length-1];
        if(!last||last.id!==nd.id)return "确认后没落档这一年";
        if(JSON.stringify(last)!==live)return "落档内容与年报上的不一致";
        ids[nd.id]=1;found++;
        simDrainUi();
      }
      if(found<1)return "两年都没走到年报";
      if(G.noticeDocs.length!==found)return "落档份数对不上:"+G.noticeDocs.length+"/"+found;
      if(Object.keys(ids).length!==G.noticeDocs.length)return "两份撞了号";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演两年：年报带通报 → 确认落档一年一份、内容逐字一致、编号不撞且可序列化",
    run === 1, run);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.noticeDocs;
    backfillSave();
    var ok=Array.isArray(G.noticeDocs)&&G.noticeDocs.length===0;
    var opened=true;
    try{opened=HX.noticedoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("通报")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 noticeDocs 补空表；没有通报时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("NOTICEDOC FAILED " + bad) : "NOTICEDOC ALL OK");
  return true;
}