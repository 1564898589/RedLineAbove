// 0.42.0 部门报告：分管部门年末呈文 —— 数据、进展、问题、下一步、请求协调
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

  // 摆一份真实的年末底账：发改线副县长/县长任上，批办台账、在办件、指标、隐患都在
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=1;G.tenure=2;
    G.stats.achievement=78;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=63;
    G.local.economy=64;G.local.finance=52;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=58;G.local.sentiment=44;G.local.debt=85;
    G.hidden.discipline=10;G.hidden.audit=12;G.expose.heat=15;
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.admin.issues=[
      {no:1,t:"重点项目用地卡壳",track:"drc",stage:"closed"},
      {no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"},
      {no:3,t:"医保报销窗口排长队",track:"social",stage:"inst"},
      {no:4,t:"河道断面水质连续超标",track:"agri",stage:"closed"}
    ];
    G.apprHist=[{y:1,a:70,r:"称职"}];
    G.log=[{when:"2000年9月",text:"县城供水改造工程顺利竣工",cls:"good"},
           {when:"2001年2月",text:"今年的另一件事",cls:""}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1},
                {name:"城区污水厂",done:true,doneYear:1,ruined:true},
                {name:"新二中",done:false}];
    var head={appr:80,rating:"优秀",apDoc:{gaps:["年度考核表中的一条不足。"]}};
    var a=HX.deptdoc.docFor(head), b=HX.deptdoc.docFor(head);
    var j=JSON.stringify(a);
    var raw=JSON.stringify((HX.deptdoc.orgOf(4)));
    return {id:a.id,ay:a.ay,org:a.org,no:a.no,title:a.title,stamp:a.deptShort,to:a.to,
      track:a.track,trackName:a.trackName,duty:a.duty,opening:a.opening,
      tally:a.tallyLine,closed:a.closedLine,live:a.liveLine,idx:a.index.length,idxFirst:a.index[0].l,
      merits:a.merits.join("|"),gaps:a.gaps.join("|"),next:a.nextSteps.join("|"),req:a.requests.join("|"),
      sign:a.sign,same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,wantPost:titleOf(4),
      raw:raw};
  })()`);
  chk("DOC 表头：报送机关随路线与层级（岭山区发展和改革局）、文号「岭山发改〔年〕第 1 号」、标题与报送对象对得上，路线分管写实",
    prep.id === "dp" + prep.ay && prep.org === "岭山区发展和改革局" && prep.stamp === "发改局"
      && prep.no === "岭山发改〔" + prep.ay + "〕第 1 号"
      && prep.title === "关于" + prep.ay + "年度重点工作情况的报告"
      && prep.to.indexOf("林秋白") >= 0 && prep.to.indexOf(prep.wantPost) >= 0
      && prep.track === "drc" && prep.trackName === "发展改革线" && !!prep.duty
      && prep.opening.indexOf("岭山区发展和改革局") >= 0 && prep.opening.indexOf("围绕") >= 0,
    { id: prep.id, org: prep.org, no: prep.no, title: prep.title, to: prep.to, opening: prep.opening });
  chk("DOC 实际数据：批办台账累计 120/110 入文，八项辖区指标带档位，年内办结与在办只列本部门线（社会线/农业线不混入）",
    prep.tally.indexOf("120") >= 0 && prep.tally.indexOf("110") >= 0 && prep.tally.indexOf("逾期 2 件次") >= 0
      && prep.idx === 8 && prep.idxFirst === "经济活力"
      && prep.closed.indexOf("重点项目用地卡壳") >= 0 && prep.closed.indexOf("河道断面水质") < 0
      && prep.live.indexOf("招商承诺兑现不到位") >= 0 && prep.live.indexOf("医保报销") < 0,
    { tally: prep.tally, closed: prep.closed, live: prep.live, idx: prep.idx });
  chk("DOC 工作进展取真记录：上年竣工日志与完工项目在列，烂尾与来年记录不混入",
    prep.merits.indexOf("供水") >= 0 && prep.merits.indexOf("滨河路") >= 0
      && prep.merits.indexOf("污水厂") < 0 && prep.merits.indexOf("今年的另一件事") < 0, prep.merits);
  chk("DOC 存在问题：逾期件次、在办件、空转件、未销号隐患逐条写实；下一步对在办件定人定时、空转回炉、短板有动作",
    prep.gaps.indexOf("逾期 2 件次") >= 0 && prep.gaps.indexOf("招商承诺兑现不到位") >= 0
      && prep.gaps.indexOf("空转") >= 0 && prep.gaps.indexOf("未了结的隐患") >= 0
      && prep.next.indexOf("1 件批办件") >= 0 && prep.next.indexOf("回炉") >= 0
      && prep.next.indexOf("债务压力方面") >= 0, { gaps: prep.gaps, next: prep.next });
  chk("DOC 请求协调：在办件请求出面、最弱项（债务压力）请求支持、隐患请求牵头督办",
    prep.req.indexOf("招商承诺兑现不到位") >= 0 && prep.req.indexOf("债务压力") >= 0
      && prep.req.indexOf("牵头督办") >= 0, prep.req);
  chk("DOC 同一份输入重放逐字一致，文书里没有函数（可存档），落款机关与印章随部门",
    prep.same === true && prep.hasFn === false
      && prep.sign.org === prep.org && prep.sign.stamp === "发改局"
      && prep.sign.date.indexOf("年12月") >= 0, { same: prep.same, hasFn: prep.hasFn, sign: prep.sign });

  // 清爽状态：无在办/无逾期/无空转/无短板时，不编问题、不编请求
  const clean = await page.eval(`(function(){
    G.admin.tally={opened:0,closed:0,real:0,half:0,empty:0,overdue:0,tasks:0};
    G.admin.issues=[];
    G.facts=[];
    G.hidden.audit=5;
    G.local.economy=70;G.local.finance=70;G.local.livelihood=70;G.local.environment=70;
    G.local.safety=70;G.local.petition=10;G.local.sentiment=10;G.local.debt=10;
    var a=HX.deptdoc.docFor({appr:74,rating:"称职"});
    return {tally:a.tallyLine,closed:a.closedLine,live:a.liveLine,
      req:a.requests.join("|"),gaps:a.gaps.join("|"),next:a.nextSteps.join("|"),
      html:HX.deptdoc.html(a)};
  })()`);
  chk("DOC 清爽状态不编数：无台账时数据行留空、问题退到泛论、请求写「暂无需要领导专门协调的事项」",
    clean.tally === "" && clean.closed === "" && clean.live === ""
      && clean.req.indexOf("暂无需要领导专门协调的事项") >= 0
      && clean.gaps.indexOf("工作还有差距") >= 0 && clean.next.indexOf("方面") >= 0, clean);

  // 各部门机关名随层级与路线走，不张冠李戴
  const orgs = await page.eval(`(function(){
    G.track="drc";
    var oTown=HX.deptdoc.orgOf(2).org;
    G.track="fiscal";
    var oProv=HX.deptdoc.orgOf(8).org;
    var oCity=HX.deptdoc.orgOf(6).org;
    G.track="org";
    var oCounty=HX.deptdoc.orgOf(3).org;
    G.track="drc";G.dept="drc";
    var oNation=HX.deptdoc.orgOf(10).org;
    G.track="party";
    var oState1=HX.deptdoc.orgOf(12).org;
    var oState2=HX.deptdoc.orgOf(14).org;
    return {oTown:oTown,oProv:oProv,oCity:oCity,oCounty:oCounty,oNation:oNation,oState1:oState1,oState2:oState2};
  })()`);
  chk("ORG 机关名随层级与路线：乡镇经济发展办公室 / 省财政厅 / 市财政局 / 县区委组织部 / 部委办公厅 / 政务院与中央办公厅",
    /经济发展办公室$/.test(orgs.oTown) && /财政厅$/.test(orgs.oProv) && /财政局$/.test(orgs.oCity)
      && /委组织部$/.test(orgs.oCounty) && orgs.oNation === "发展改革部办公厅"
      && orgs.oState1 === "政务院办公厅" && orgs.oState2 === "中央办公厅", orgs);

  // 近况栏与界面：摆年报上的这一份
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.track="drc";G.rank=4;G.year=2;G.month=1;G.queue=[];G.screen=null;
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.admin.issues=[
      {no:1,t:"重点项目用地卡壳",track:"drc",stage:"closed"},
      {no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"}
    ];
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    G.hidden.audit=50;
    G.log=[{when:"2000年9月",text:"县城供水改造工程顺利竣工",cls:"good"}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1},{name:"新二中",done:false}];
    G.deptDocs=[];
    var d0=HX.deptdoc.docFor({appr:72,rating:"称职"});
    G.deptDocs.push(d0);
    G.year=3;
    var d1=HX.deptdoc.docFor({appr:80,rating:"优秀"});
    G.year=2;
    G.queue=[{yearReport:true,reports:["这一年，手上的几件事都收了口。"],appr:d1.appr,
      decision:{action:"stay",rating:"称职"},deptDoc:d1,dutyDoc:null,talkDoc:null,apDoc:null}];
    G.screen=null;render();
    return {ay1:d1.ay,ay0:d0.ay};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("部门报告")>=0;});
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上出现「部门报告 · 发改局」入口，桌面无横向溢出",
    yr.has && yr.html.indexOf("发改局") >= 0 && yr.sw <= yr.iw + 1, yr);
  await page.shot("_dev/shots/deptdoc-year.png");

  await page.eval(`openDeptDoc('__live')`);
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
      secs:["主要工作进展","存在的主要问题","下一步工作安排","需要领导协调解决的事项"].filter(function(x){return t.indexOf(x)>=0;}).length,
      rows:document.querySelectorAll('.lvd-modal .lvd-row').length,
      li:document.querySelectorAll('.lvd-modal .lvd-li').length,
      tally:t.indexOf("120")>=0&&t.indexOf("110")>=0,
      live:t.indexOf("招商承诺兑现不到位")>=0,
      req:t.indexOf("出面协调")>=0,
      name:t.indexOf("林秋白")>=0,to:t.indexOf("报送对象")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 部门报告整页：红头机关+文号+标题、六格信息栏、四段齐、台账与在办件入文、请求协调在位、印章在位，桌面无溢出",
    ui.has && ui.paper && ui.red === "岭山区发展和改革局" && ui.no.indexOf("岭山发改〔") === 0
      && ui.title === "关于" + ui0.ay1 + "年度重点工作情况的报告"
      && ui.cells === 6 && ui.secs === 4 && ui.rows >= 8 && ui.li >= 4
      && ui.tally && ui.live && ui.req && ui.name && ui.to && ui.stamp
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/deptdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),hasOrg:t.indexOf("发展和改革局")>=0};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内，落款写部门全称与日期",
    foot.sign && foot.inside && foot.hasDate && foot.hasOrg, foot);
  await page.shot("_dev/shots/deptdoc-bottom.png");

  await page.eval("closeDeptDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.lvd-modal'),rep:!!document.querySelector('.modal')};
  })()`);
  chk("UI 关闭部门报告回到年报", back.doc === false && back.rep === true, back);

  // 档案翻看：两份能上一年度/下一年度
  const nav = await page.eval(`(function(){
    G.year=3;
    var d2=HX.deptdoc.docFor({appr:80,rating:"优秀"});
    G.year=2;
    G.deptDocs=[G.deptDocs[0],d2];
    openDeptDoc(G.deptDocs[0].id);
    var t1=(document.querySelector('.lvd-title')||{}).textContent||"";
    deptDocStep(1);
    var t2=(document.querySelector('.lvd-title')||{}).textContent||"";
    deptDocStep(-1);
    var t3=(document.querySelector('.lvd-title')||{}).textContent||"";
    return {t1:t1,t2:t2,t3:t3,moved:t1!==t2,back:t1===t3};
  })()`);
  chk("UI 档案里两份年度报告能前后翻，翻回来还是那一年", nav.moved && nav.back, nav);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:t.indexOf("主要工作进展")>=0&&t.indexOf("需要领导协调解决的事项")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp')||t.indexOf("发展和改革局")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：部门报告整页完整、信息栏与四段在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("年度重点工作情况的报告") >= 0
      && m390.cells === 6 && m390.secs && m390.stamp && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/deptdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeDeptDoc()");
  await sleep(200);

  // 近况栏
  const side = await page.eval(`(function(){
    G.queue=[];render();
    var s=trSideHtml();
    return {has:s.indexOf("部门报告")>=0,yr:s.indexOf("年度 发改局")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「部门报告 · 年度 发改局」回看链接且无脏字", side.has && side.yr && side.bad === false, side);

  // 真实沙箱：两年年报各带一份部门报告 → 确认落档一年一份、逐字一致、不撞号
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
        var head=G.queue[qi],dp=head.deptDoc;
        if(!dp)return "年报没带上部门报告";
        if(dp.id!=="dp"+dp.ay)return "编号与年度对不上";
        if(!dp.org||!dp.title||dp.title.indexOf("年度重点工作情况的报告")<0)return "机关或标题缺失";
        if(!dp.gaps.length||!dp.nextSteps.length||!dp.requests.length)return "问题/下一步/请求为空";
        if(!dp.index||dp.index.length!==8)return "辖区指标不是八项";
        G.queue=G.queue.slice(qi);
        var live=JSON.stringify(dp);
        confirmYear();
        if(!Array.isArray(G.deptDocs))return "G.deptDocs 不是数组";
        var last=G.deptDocs[G.deptDocs.length-1];
        if(!last||last.id!==dp.id)return "确认后没落档这一年";
        if(JSON.stringify(last)!==live)return "落档内容与年报上的不一致";
        if(JSON.stringify(last).indexOf("function")>=0)return "落档里混进了函数";
        ids[dp.id]=1;found++;
        simDrainUi();
      }
      if(found<1)return "两年都没走到年报";
      if(G.deptDocs.length!==found)return "落档份数对不上:"+G.deptDocs.length+"/"+found;
      if(Object.keys(ids).length!==G.deptDocs.length)return "两份撞了号";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演两年：年报带部门报告 → 确认落档一年一份、内容逐字一致、编号不撞且可序列化",
    run === 1, run);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.deptDocs;
    backfillSave();
    var ok=Array.isArray(G.deptDocs)&&G.deptDocs.length===0;
    var opened=true;
    try{opened=HX.deptdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("部门报告")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 deptDocs 补空表；没有部门报告时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("DEPTDOC FAILED " + bad) : "DEPTDOC ALL OK");
  return true;
}
