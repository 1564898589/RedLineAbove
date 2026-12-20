// 0.43.0 调查材料：初核 / 审计核查 —— 线索、经过、问题、责任、建议、本人说明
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

  // 摆一份真底账：副县长任上，在册两条问题，廉政风险 70、审计 30、说明是"经教育后配合"
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=1;G.tenure=3;
    G.stats.integrity=48;
    G.hidden.discipline=70;G.hidden.audit=30;G.expose.heat=20;
    G.facts=[
      {id:"fx_sev",kind:"severe",title:"工程转包问题",detail:"有反映称项目经熟人转包"},
      {id:"fx_eco",kind:"economic",title:"旧账未清",detail:"前任遗留的工程款尚未结清"}
    ];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.apprHist=[{y:1,a:70,r:"称职"},{y:2,a:74,r:"称职"}];
    G.npc.staff=[{},{}];G.npc.peers=[{}];
    var a=HX.invdoc.docFor({}), b=HX.invdoc.docFor({});
    var j=JSON.stringify(a);
    return {id:a.id,ay:a.ay,kind:a.kind,kindName:a.kindName,org:a.org,no:a.no,title:a.title,
      post:a.post,duty:a.duty,name:a.name,lead:a.lead,date:a.date,wantPost:titleOf(4),
      opening:a.opening,process:a.process,problems:a.problems,
      resp:a.responsibility,sug:a.suggestions,st:a.statement,
      stamp:a.sign.stamp,signOrg:a.sign.org,signDate:a.sign.date,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,orgOk:/纪委监委$/.test(a.org)};
  })()`);
  chk("DOC 初核表头：编号 iv+年度、「纪核〔年〕第 1 号」、机关随辖区（岭山区纪委监委）、标题读被核查人、现任职务真",
    prep.id === "iv" + prep.ay && prep.kind === "discipline" && prep.kindName === "初步核实"
      && prep.no === "纪核〔" + prep.ay + "〕第 1 号" && prep.orgOk
      && prep.title === "关于反映林秋白同志有关问题的初步核实情况报告"
      && prep.name === "林秋白" && prep.post === prep.wantPost && !!prep.duty
      && prep.date === prep.ay + "年12月" && prep.lead === "本委主要领导", prep);

  chk("DOC 核查经过取真账：批办卷宗 120 卷、考核材料 2 份、谈话 3 人都在，不是套话",
    prep.process.indexOf("120 卷") >= 0 && prep.process.indexOf("2 份") >= 0
      && prep.process.indexOf("3 人") >= 0 && prep.process.indexOf("逐一核对") >= 0,
    prep.process);

  chk("DOC 在册问题逐条入文：两条 fact 带详情与类目（重大问题/经济旧账），线索集中另起一条",
    prep.problems.length === 3
      && prep.problems[0].indexOf("工程转包问题") >= 0 && prep.problems[0].indexOf("熟人转包") >= 0
      && prep.problems[0].indexOf("重大问题") >= 0
      && prep.problems[1].indexOf("旧账未清") >= 0 && prep.problems[1].indexOf("经济旧账") >= 0
      && prep.problems[2].indexOf("问题线索较为集中") >= 0, prep.problems);

  chk("DOC 责任认定与处理建议按分值走：主要责任在本人，廉政 70 + 两件重大问题 → 诫勉谈话",
    prep.resp.length >= 2 && prep.resp[0].indexOf("主要责任在本人") >= 0
      && prep.resp[1].indexOf("直接责任或领导责任") >= 0
      && prep.sug.length === 1 && prep.sug[0].indexOf("诫勉谈话") >= 0
      && prep.st === "本人对有关问题作了说明，经教育后表示配合核查、按要求整改。"
      && prep.stamp === "核查组" && prep.signOrg === prep.org && prep.signDate === prep.date, prep);

  chk("DOC 重放逐字一致、无函数（可存档）", prep.same === true && prep.hasFn === false, { same: prep.same, hasFn: prep.hasFn });

  // 分值再高一层：建议立案；审计独高：走审计核查，问题与建议换成经济口径
  const tier = await page.eval(`(function(){
    G.hidden.discipline=80;G.hidden.audit=30;
    var hi=HX.invdoc.docFor({});
    G.hidden.discipline=10;G.hidden.audit=60;G.facts=[];G.expose.heat=0;G.stats.integrity=70;
    var au=HX.invdoc.docFor({});
    G.hidden.audit=20;
    var cl=HX.invdoc.docFor({});
    return {hiSug:hi.suggestions.join("|"),hiKind:hi.kind,
      auKind:au.kind,auName:au.kindName,auOrg:au.org,auNo:au.no,auTitle:au.title,auLead:au.lead,
      auProb:au.problems.join("|"),auSug:au.suggestions.join("|"),auSt:au.statement,
      clProb:cl.problems.join("|"),clResp:cl.responsibility.join("|"),clSug:cl.suggestions.join("|"),
      clSt:cl.statement,clKind:cl.kind};
  })()`);
  chk("DOC 廉政 80 → 建议立案审查调查", tier.hiKind === "discipline" && tier.hiSug.indexOf("立案审查调查") >= 0, tier.hiSug);
  chk("DOC 审计独高 → 审计核查：岭山区审计局、「审核〔年〕第 1 号」、经济责任口径与限期整改，不写立案",
    tier.auKind === "audit" && tier.auName === "审计核查" && /审计局$/.test(tier.auOrg)
      && tier.auNo.indexOf("审核〔") === 0 && tier.auTitle.indexOf("经济责任审计发现问题核查情况的报告") >= 0
      && tier.auLead === "本机关党组" && tier.auProb.indexOf("程序不规范") >= 0
      && tier.auSug.indexOf("限期整改") >= 0 && tier.auSug.indexOf("立案") < 0, tier);
  chk("DOC 清爽状态不编问题：写未发现、不作责任认定、建议了结、说明如实配合",
    tier.clProb.indexOf("未发现反映的具体问题") >= 0
      && tier.clResp.indexOf("不作责任认定") >= 0 && tier.clResp.indexOf("存档备查") >= 0
      && tier.clSug.indexOf("予以了结") >= 0 && tier.clSt === "本人表示配合核查，对有关情况作了如实说明。", tier);

  // 机关名随层级与文种：纪检/system 审计各走各的门
  const orgs = await page.eval(`(function(){
    return {tD:HX.invdoc.orgOf(2,"discipline"),cD:HX.invdoc.orgOf(3,"discipline"),
      pD:HX.invdoc.orgOf(8,"discipline"),sD:HX.invdoc.orgOf(12,"discipline"),
      cA:HX.invdoc.orgOf(3,"audit"),pA:HX.invdoc.orgOf(8,"audit"),nA:HX.invdoc.orgOf(12,"audit"),
      tA:HX.invdoc.orgOf(2,"audit")};
  })()`);
  chk("ORG 机关名随层级与文种：镇纪委 / 区纪委监委 / 省纪委监委 / 中央纪委国家监委；区审计局 / 省审计厅 / 审计署 / 镇财政所",
    /纪委$/.test(orgs.tD) && /纪委监委$/.test(orgs.cD) && /纪委监委$/.test(orgs.pD)
      && orgs.sD === "中央纪委国家监委"
      && /审计局$/.test(orgs.cA) && /审计厅$/.test(orgs.pA) && orgs.nA === "审计署"
      && /财政所$/.test(orgs.tA), orgs);

  // 界面：年报上摆这一份，整页六段
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.track="drc";G.rank=4;G.year=2;G.month=1;G.queue=[];G.screen=null;
    G.hidden.discipline=70;G.hidden.audit=30;G.expose.heat=20;G.stats.integrity=48;
    G.facts=[{id:"fx_sev",kind:"severe",title:"工程转包问题",detail:"有反映称项目经熟人转包"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.apprHist=[{y:1,a:70,r:"称职"}];
    G.invDocs=[];G.deptDocs=[];
    var d=HX.invdoc.docFor({});
    G.invDocs.push(d);
    G.queue=[{yearReport:true,reports:["这一年，手上的几件事都收了口。"],appr:76,
      decision:{action:"stay",rating:"称职"},deptDoc:null,dutyDoc:null,talkDoc:null,apDoc:null,invDoc:d}];
    render();
    return {ay:d.ay,title:d.title,org:d.org,post:d.post};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("调查材料")>=0;});
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上出现「调查材料 · 初步核实」入口，桌面无横向溢出",
    yr.has && yr.html.indexOf("初步核实") >= 0 && yr.sw <= yr.iw + 1, yr);
  await page.shot("_dev/shots/investdoc-year.png");

  await page.eval(`openInvDoc('__live')`);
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
      secs:["一、线索来源与核查依据","二、核查经过","三、查明的主要问题","四、责任认定","五、处理建议","六、被核查人说明"].filter(function(x){return t.indexOf(x)>=0;}).length,
      lis:document.querySelectorAll('.lvd-modal .lvd-li').length,
      tally:t.indexOf("120 卷")>=0,prob:t.indexOf("工程转包问题")>=0,
      sug:t.indexOf("诫勉谈话")>=0,st:t.indexOf("配合核查")>=0,
      name:t.indexOf("林秋白")>=0,duty:t.indexOf((HX.invdoc.get()||{}).post||"")>=0&&!!((HX.invdoc.get()||{}).post),
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 调查材料整页：红头机关+文号+标题、六格信息栏、六段齐、问题/建议/说明入文、印章在位，桌面无溢出",
    ui.has && ui.paper && ui.red === ui0.org && ui.no.indexOf("纪核〔") === 0
      && ui.title === ui0.title && ui.cells === 6 && ui.secs === 6 && ui.lis >= 4
      && ui.tally && ui.prob && ui.sug && ui.st && ui.name && ui.duty && ui.stamp
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/investdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),hasOrg:t.indexOf("纪委监委")>=0};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内，落款写核查机关与日期",
    foot.sign && foot.inside && foot.hasDate && foot.hasOrg, foot);
  await page.shot("_dev/shots/investdoc-bottom.png");

  await page.eval("closeInvDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.lvd-modal'),rep:!!document.querySelector('.modal')};
  })()`);
  chk("UI 关闭调查材料回到年报", back.doc === false && back.rep === true, back);

  // 档案翻看：上一年度 / 下一年度
  const nav = await page.eval(`(function(){
    G.year=3;
    var d2=HX.invdoc.docFor({});
    G.year=2;
    G.invDocs=[G.invDocs[0],d2];
    openInvDoc(G.invDocs[0].id);
    var n1=(document.querySelector('.lvd-no')||{}).textContent||"";
    invDocStep(1);
    var n2=(document.querySelector('.lvd-no')||{}).textContent||"";
    invDocStep(-1);
    var n3=(document.querySelector('.lvd-no')||{}).textContent||"";
    return {n1:n1,n2:n2,n3:n3,moved:n1!==n2,back:n1===n3};
  })()`);
  chk("UI 档案里两份调查材料能前后翻，翻回来还是那一年", nav.moved && nav.back, nav);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:t.indexOf("一、线索来源与核查依据")>=0&&t.indexOf("六、被核查人说明")>=0,
      stamp:t.indexOf("纪委监委")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：调查材料整页完整、信息栏与六段在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("初步核实情况报告") >= 0
      && m390.cells === 6 && m390.secs && m390.stamp && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/investdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeInvDoc()");
  await sleep(200);

  // 近况栏
  const side = await page.eval(`(function(){
    G.queue=[];render();
    var s=trSideHtml();
    return {has:s.indexOf("调查材料")>=0,yr:s.indexOf("年度 初步核实")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「调查材料 · 年度 初步核实」回看链接且无脏字", side.has && side.yr && side.bad === false, side);

  // 真实沙箱：风险抬头的一年 → yearEnd 自带调查材料 → 确认年报落档、逐字一致、不撞号
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      var found=0,ids={};
      for(var i=0;i<2;i++){
        if(G.ended)break;
        G.hidden.discipline=60;
        G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
        var qi=-1;
        for(var q=0;q<G.queue.length;q++)if(G.queue[q]&&G.queue[q].yearReport){qi=q;break;}
        if(qi<0){simDrainUi();continue;}
        var head=G.queue[qi],iv=head.invDoc;
        if(!iv)return "年报没带上调查材料";
        if(iv.id!=="iv"+iv.ay)return "编号与年度对不上";
        if(iv.kind!=="discipline"&&iv.kind!=="audit")return "类别不对:"+iv.kind;
        if(!iv.problems.length||!iv.responsibility.length||!iv.suggestions.length)return "问题/责任/建议为空";
        if(iv.no.indexOf("〔")<0)return "文号缺失";
        G.queue=G.queue.slice(qi);
        var live=JSON.stringify(iv);
        confirmYear();
        if(!Array.isArray(G.invDocs))return "G.invDocs 不是数组";
        var last=G.invDocs[G.invDocs.length-1];
        if(!last||last.id!==iv.id)return "确认后没落档这一年";
        if(JSON.stringify(last)!==live)return "落档内容与年报上的不一致";
        if(JSON.stringify(last).indexOf("function")>=0)return "落档里混进了函数";
        ids[iv.id]=1;found++;
        simDrainUi();
      }
      if(found<1)return "两年都没走到年报";
      if(G.invDocs.length!==found)return "落档份数对不上:"+G.invDocs.length+"/"+found;
      if(Object.keys(ids).length!==G.invDocs.length)return "两份撞了号";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演两年：风险抬头年报带调查材料 → 确认落档一年一份、内容逐字一致、编号不撞且可序列化",
    run === 1, run);

  // 低风险年份：年报不该凭空多一份调查材料
  const calm = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      G.hidden.discipline=10;G.hidden.audit=10;G.expose.heat=0;
      G.facts=[];
      G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
      for(var q=0;q<G.queue.length;q++){
        if(G.queue[q]&&G.queue[q].yearReport)return G.queue[q].invDoc?("低风险也出了调查材料"):1;
      }
      return "没走到年报";
    });
  })()`);
  chk("ARCH 低风险年份不硬塞调查材料", calm === 1, calm);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.invDocs;
    backfillSave();
    var ok=Array.isArray(G.invDocs)&&G.invDocs.length===0;
    var opened=true;
    try{opened=HX.invdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("调查材料")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 invDocs 补空表；没有调查材料时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("INVESTDOC FAILED " + bad) : "INVESTDOC ALL OK");
  return true;
}