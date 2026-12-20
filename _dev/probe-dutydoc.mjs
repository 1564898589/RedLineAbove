// 0.39.0 述职报告：本人第一人称年终交账 —— 履职数据、工作进展、存在问题、下一步安排、廉洁自律、接受评议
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

  // 摆了年末的底账：个人五项、辖区八项、台账、隐患、上年在建与竣工记录
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;
    G.year=2;G.month=1;G.tenure=2;
    G.stats.achievement=78;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=63;
    G.local.economy=64;G.local.finance=52;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=58;G.local.sentiment=44;G.local.debt=62;
    G.hidden.discipline=10;G.hidden.audit=12;G.expose.heat=15;
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:0,tasks:10};
    G.apprHist=[{y:1,a:70,r:"称职"}];
    G.log=[{when:"2000年9月",text:"县城供水改造工程顺利竣工",cls:"good"},
           {when:"2001年2月",text:"今年的另一件事",cls:""}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1},
                {name:"城区污水厂",done:true,doneYear:1,ruined:true},
                {name:"新二中",done:false}];
    var head={appr:80,rating:"优秀",apDoc:{gaps:["年度考核表中的一条不足。"]}};
    var a=HX.dutydoc.docFor(head), b=HX.dutydoc.docFor(head);
    var j=JSON.stringify(a);
    var pd=a.poll;
    return {id:a.id,ay:a.ay,org:a.org,post:a.post,wantPost:titleOf(4),unit:a.unit,duty:a.duty,
      appr:a.appr,rating:a.rating,prev:a.prevAppr,delta:a.delta,
      rankLine:a.rankLine,tallyLine:a.tallyLine,
      opening:a.opening,idx:a.index.length,idxFirst:a.index[0].l,
      merits:a.merits.join("|"),
      gaps:a.gaps.join("|"),next:a.nextSteps.join("|"),clean:a.clean.join("|"),
      poll:pd,pollSum:pd.a+pd.b+pd.c,
      comment:a.comment,attitude:a.attitude,sign:a.sign,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,
      orgOk:/组织部$/.test(a.org)};
  })()`);
  chk("DOC 表头与身份：述职年头年册对齐、职务单位分管成文，呈报机关随层级，上年考核与增幅算自考核记录",
    prep.orgOk && prep.id === "dy" + prep.ay && prep.post === prep.wantPost && prep.unit && prep.duty
      && prep.appr === 80 && prep.rating === "优秀" && prep.prev === 70 && prep.delta === 10
      && prep.sign.who === "林秋白" && prep.sign.date.indexOf("年12月") >= 0
      && prep.opening.indexOf("主持县政府全面工作") >= 0,
    { id: prep.id, org: prep.org, post: prep.post, prev: prep.prev, delta: prep.delta, opening: prep.opening });
  chk("DOC 实际数据：位次与政务台账入报告（批办件 120/110），辖区八项指标带档位",
    prep.rankLine.indexOf("名") >= 0 && prep.tallyLine.indexOf("120") >= 0 && prep.tallyLine.indexOf("110") >= 0
      && prep.idx === 8 && prep.idxFirst === "经济活力",
    { rank: prep.rankLine, tally: prep.tallyLine, idx: prep.idx });
  chk("DOC 工作进展取真记录：上年竣工日志与完工项目在列，烂尾项目与来年记录不混进来",
    prep.merits.indexOf("供水") >= 0 && prep.merits.indexOf("滨河路") >= 0
      && prep.merits.indexOf("污水厂") < 0 && prep.merits.indexOf("今年的另一件事") < 0,
    prep.merits);
  chk("DOC 存在问题与下一步成对：隐患、最弱项（债务）与考核表短板入问题，债务与信访各有下一步动作，在建项目有人盯",
    prep.gaps.indexOf("隐患") >= 0 && prep.gaps.indexOf("债务压力") >= 0 && prep.gaps.indexOf("考核表中的一条不足") >= 0
      && prep.next.indexOf("债务压力方面") >= 0 && prep.next.indexOf("信访压力方面") >= 0
      && prep.next.indexOf("1 个重点项目") >= 0,
    { gaps: prep.gaps, next: prep.next });
  chk("DOC 廉洁与评议：廉洁句无脏账按实写，评议人数与三档票数相加正好、满意率对得上，评议意见跟等次走",
    prep.clean.indexOf("未发现记录在册的廉洁问题") >= 0
      && prep.poll.n === 86 && prep.pollSum === prep.poll.n && prep.poll.rate === Math.round(prep.poll.a / prep.poll.n * 100)
      && prep.comment.indexOf("同意述职报告") >= 0 && prep.attitude.indexOf("照单认领") >= 0,
    { clean: prep.clean, poll: prep.poll, sum: prep.pollSum, comment: prep.comment });
  chk("DOC 同一份输入重放逐字一致，文书里没有函数（可存档）", prep.same === true && prep.hasFn === false, { same: prep.same, hasFn: prep.hasFn });

  // 评级不同的评议意见、无上年记录时不编同比
  const mk = await page.eval(`(function(){
    var a=HX.dutydoc.docFor({appr:55,rating:"基本称职"}).comment;
    var b=HX.dutydoc.docFor({appr:40,rating:"不称职"}).comment;
    G.apprHist=[];
    var c=HX.dutydoc.docFor({appr:74,rating:"称职"});
    G.apprHist=[{y:1,a:70,r:"称职"}];
    return {a:a,b:b,deltaNull:c.delta===null,prevNull:c.prevAppr===null,
      html:HX.dutydoc.html(c).indexOf("上年考核分未留档")>=0};
  })()`);
  chk("DOC 评议随等次：基本称职点整改时限、不称职要求作出说明；没有上年记录就不写同比也不编数",
    mk.a.indexOf("整改时限") >= 0 && mk.b.indexOf("不满意") >= 0
      && mk.deltaNull && mk.prevNull && mk.html, mk);

  // 真实推演两年：年结带述职 → 确认落档 → 一年一份、内容一致、可序列化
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
        var head=G.queue[qi],dy=head.dutyDoc;
        if(!dy)return "年报没带上述职报告";
        if(dy.appr!==head.appr)return "述职报告分数与年报不一致";
        if(dy.id!=="dy"+dy.ay)return "年度与编号对不上";
        G.queue=G.queue.slice(qi);
        var live=JSON.stringify(dy);
        confirmYear();
        if(!Array.isArray(G.dutyDocs))return "G.dutyDocs 不是数组";
        var last=G.dutyDocs[G.dutyDocs.length-1];
        if(!last||last.id!==dy.id)return "确认后没落档这一年";
        if(JSON.stringify(last)!==live)return "落档内容与年报上的不一致";
        if(JSON.stringify(last).indexOf("function")>=0)return "落档里混进了函数";
        ids[dy.id]=1;found++;
        simDrainUi();
      }
      if(found<1)return "两年都没走到年报";
      if(G.dutyDocs.length!==found)return "落档份数对不上:"+G.dutyDocs.length+"/"+found;
      if(Object.keys(ids).length!==G.dutyDocs.length)return "两份撞了号";
      return 1;
    });
  })()`);
  chk("ARCH 真实推演两年：年报带述职报告 → 确认落档一年一份、内容与年报上逐字一致、编号不撞且可序列化",
    run === 1, run);

  // 界面：摆一份已落档的和一份今年在年报上的
  const ui0 = await page.eval(`(function(){
    G.rank=4;G.year=2;G.month=1;G.queue=[];G.screen=null;
    G.log=[{when:"2000年9月",text:"县城供水改造工程顺利竣工",cls:"good"}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1},{name:"新二中",done:false}];
    G.apprHist=[{y:1,a:70,r:"称职"}];
    G.dutyDocs=[];
    var d0=HX.dutydoc.docFor({appr:72,rating:"称职"});
    G.dutyDocs.push(d0);
    G.year=3;
    var d1=HX.dutydoc.docFor({appr:80,rating:"优秀"});
    G.year=2;
    G.queue=[{yearReport:true,reports:["这一年，手上的几件事都收了口。"],appr:d1.appr,
      decision:{action:"stay",rating:"称职"},dutyDoc:d1,apDoc:null}];
    G.screen=null;render();
    return {ay1:d1.ay,ay0:d0.ay};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("述职报告")>=0;});
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上出现「述职报告 · 本人」入口，桌面无横向溢出",
    yr.has && yr.html.indexOf("本人") >= 0 && yr.sw <= yr.iw + 1, yr);
  await page.shot("_dev/shots/dutydoc-year.png");

  await page.eval(`openDutyDoc('__live')`);
  await page.waitFor("document.querySelector('.dsr-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.dsr-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.dsr-title')||{}).textContent||"",
      kicker:(document.querySelector('.dsr-kicker')||{}).textContent||"",
      secs:["履职与工作进展","存在的主要问题","下一步工作安排","廉洁自律情况","接受评议情况"].filter(function(x){return t.indexOf(x)>=0;}).length,
      rows:document.querySelectorAll('.dsr-modal .lvd-row').length,
      li:document.querySelectorAll('.dsr-modal .lvd-li').length,
      who:t.indexOf("述职人")>=0,att:t.indexOf("照单认领")>=0,
      data:t.indexOf("政务运行台账")>=0||t.indexOf("位次")>=0,
      poll:t.indexOf("满意率")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 述职报告整页：年度标题+呈报机关、五段齐、数据行与指标行、落款在位，桌面无横向溢出",
    ui.has && ui.paper && ui.title.indexOf("年度述职报告") >= 0 && ui.title.indexOf(String(ui0.ay1)) >= 0
      && ui.kicker.indexOf("呈报") >= 0 && ui.secs === 5 && ui.rows >= 12 && ui.li >= 3
      && ui.who && ui.att && ui.data && ui.poll && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/dutydoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.dsr-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.dsr-modal .lvd-sign'),pp=document.querySelector('.dsr-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasWho:t.indexOf("述职人")>=0,hasDate:t.indexOf("年12月")>=0};
  })()`);
  chk("UI 落款（述职人/日期）在位且落在纸张范围内", foot.sign && foot.inside && foot.hasWho && foot.hasDate, foot);
  await page.shot("_dev/shots/dutydoc-bottom.png");

  await page.eval("closeDutyDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.dsr-modal'),rep:!!document.querySelector('.modal')};
  })()`);
  chk("UI 关闭述职报告回到年报", back.doc === false && back.rep === true, back);

  // 档案翻看：两份能上一年度/下一年度
  const nav = await page.eval(`(function(){
    G.year=3;
    var d2=HX.dutydoc.docFor({appr:80,rating:"优秀"});
    G.year=2;
    G.dutyDocs=[G.dutyDocs[0],d2];
    openDutyDoc(G.dutyDocs[0].ay);
    var t1=(document.querySelector('.dsr-title')||{}).textContent||"";
    dutyDocStep(1);
    var t2=(document.querySelector('.dsr-title')||{}).textContent||"";
    dutyDocStep(-1);
    var t3=(document.querySelector('.dsr-title')||{}).textContent||"";
    return {t1:t1,t2:t2,t3:t3,moved:t1!==t2,back:t1===t3};
  })()`);
  chk("UI 档案里两份年册能前后翻，翻回来还是那一年", nav.moved && nav.back, nav);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.dsr-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      secs:t.indexOf("工作进展")>=0&&t.indexOf("接受评议情况")>=0,
      rows:document.querySelectorAll('.dsr-modal .lvd-row').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：整页完整、进展与评议都在位、无横向溢出",
    m390.has && m390.paper && m390.secs && m390.rows >= 10 && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/dutydoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeDutyDoc()");
  await sleep(200);

  // 近况栏
  const side = await page.eval(`(function(){
    var s=trSideHtml();
    return {has:s.indexOf("述职报告")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「述职报告」回看链接且无脏字", side.has && side.bad === false, side);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.dutyDocs;
    backfillSave();
    var ok=Array.isArray(G.dutyDocs)&&G.dutyDocs.length===0;
    var opened=true;
    try{opened=HX.dutydoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("述职报告")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 dutyDocs 补空表；没有述职报告时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("DUTYDOC FAILED " + bad) : "DUTYDOC ALL OK");
  return true;
}