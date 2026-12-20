// 0.48.0 函与复函：平行机关之间的商洽往来 —— 发函商洽 / 次月复函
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

  // 摆一份真底账：区长任上，9 月，手上有跨分口在办件（民生口）
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=9;G.tenure=2;
    G.stats.achievement=70;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=65;
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:2,overdue:0,tasks:10};
    G.admin.issues=[
      {no:1,t:"重点项目用地卡壳",track:"drc",stage:"closed"},
      {no:3,t:"医保报销窗口排长队",track:"social",stage:"inst",log:[]}
    ];
    G.log=[];G.facts=[];
    var a=HX.letterdoc.docFor({}), b=HX.letterdoc.docFor({});
    var j=JSON.stringify(a);
    return {id:a.id,ay:a.ay,month:a.month,kind:a.kind,kindName:a.kindName,
      from:a.fn.from,to:a.fn.to,toShort:a.fn.toShort,no:a.fn.no,title:a.fn.title,
      date:a.fn.date,signer:a.fn.signer,opening:a.fn.opening,
      matters:a.fn.matters,closing:a.fn.closing,stamp:a.fn.sign.stamp,signOrg:a.fn.sign.org,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0};
  })()`);
  chk("DOC 商洽函表头：编号 lf+年度-月份、红头岭山区人民政府、主送临澜市民政局、文号「岭山府函〔年〕第 9 号」、标题与签发人真",
    prep.id === "lf" + prep.ay + "-09" && prep.month === 9
      && prep.kind === "consult" && prep.kindName === "商洽函"
      && prep.from === "岭山区人民政府" && prep.to === "临澜市民政局" && prep.toShort === "市民政局"
      && prep.no === "岭山府函〔" + prep.ay + "〕第 9 号"
      && prep.title === "关于商请配合办理医保报销窗口排长队事项的函"
      && prep.date === prep.ay + "年9月" && prep.signer === "林秋白"
      && prep.opening.indexOf("函告") >= 0 && prep.closing.indexOf("函复") >= 0, prep);

  chk("DOC 商洽函正文：三段（事项来由 / 分管口 / 商请事项），第 3 号批办件与民生治理线入文、落款印章随单位",
    prep.matters.length === 3
      && prep.matters[0].indexOf("第 3 号") >= 0 && prep.matters[0].indexOf("医保报销窗口排长队") >= 0
      && prep.matters[1].indexOf("民生治理线") >= 0
      && prep.matters[2].indexOf("联络员") >= 0 && prep.matters[2].indexOf("函复") >= 0
      && prep.stamp === "区政府" && prep.signOrg === prep.from, { matters: prep.matters });

  chk("DOC 重放逐字一致、无函数（可存档）", prep.same === true && prep.hasFn === false, { same: prep.same, hasFn: prep.hasFn });

  // 复函：同意档，真后果落到那件批办件
  const rep = await page.eval(`(function(){
    G.month=9;
    var d=HX.letterdoc.docFor({});
    var before=JSON.stringify(G.admin.issues[1]);
    var rec={id:d.id,ay:d.ay,month:d.month,kind:d.kind,issue:d.issue,fn:d.fn,reply:null};
    var got=null;
    // 直接走沙箱外的批复口径：HX 只导出 decide/resolve，这里借 resolve 走真实路径
    G.letterDocs=[rec];G.month=10;
    HX.letterdoc.resolve();
    got=rec.reply;
    var after=G.admin.issues[1];
    return {from:got.from,to:got.to,no:got.no,title:got.title,date:got.date,decision:got.decision,decisionName:got.decisionName,
      opening:got.opening,items:got.items,closing:got.closing,signer:got.signer,stamp:got.sign.stamp,
      sup:after.support||0,ilog:(after.log||[]).length,ilogLast:((after.log||[])[(after.log||[]).length-1]||{}).t||"",
      hasFn:JSON.stringify(rec).indexOf("function")>=0,before:before.length>0};
  })()`);
  chk("DOC 复函表头：红头对方机关（临澜市民政局）、主送本单位、文号「临澜民政函〔年〕第 10 号」、标题改复函、开篇引文号",
    rep.from === "临澜市民政局" && rep.to === "岭山区人民政府"
      && rep.no === "临澜民政函〔2001〕第 10 号"
      && rep.title === "关于商请配合办理医保报销窗口排长队事项的复函"
      && rep.date === "2001年10月" && rep.decision === "approved" && rep.decisionName === "同意"
      && rep.opening.indexOf("岭山府函〔2001〕第 9 号") >= 0
      && rep.items.length === 3 && rep.closing === "专此函复。"
      && rep.stamp === "市民政局" && /^.{2,3}$/.test(rep.signer), rep);

  chk("DOC 复函后果：同意 → 那件批办件推进支持 +1，办理记录写入函商结果，档案无函数",
    rep.sup === 1 && rep.ilog >= 1 && rep.ilogLast.indexOf("函商一致") >= 0 && rep.hasFn === false, rep);

  // 复函分档：部分同意 / 不同意
  const tiers = await page.eval(`(function(){
    function mk(){
      return {id:"x",ay:2001,month:9,kind:"consult",issue:{no:3,t:"医保报销窗口排长队",track:"social"},
        fn:{from:"岭山区人民政府",to:"临澜市民政局",toShort:"市民政局",peerPre:"临澜民政",
          no:"岭山府函〔2001〕第 9 号",title:"关于商请配合办理医保报销窗口排长队事项的函",
          date:"2001年9月",signer:"林秋白",opening:"",matters:[],closing:"",sign:{}},reply:null};
    }
    G.stats.peers=40;G.stats.trust=45;G.stats.achievement=50;
    var a=mk();G.letterDocs=[a];G.month=10;HX.letterdoc.resolve();
    G.stats.peers=20;G.stats.trust=30;G.stats.achievement=30;
    var b=mk();G.letterDocs=[b];G.month=10;HX.letterdoc.resolve();
    return {a:a.reply.decision,aItems:a.reply.items.length,b:b.reply.decision,bPeers:G.stats.peers};
  })()`);
  chk("DEC 复函分档：分数中段 → 部分同意（两条意见）；分数低 → 不同意且同僚评价 -1",
    tiers.a === "partial" && tiers.aItems === 2 && tiers.b === "rejected" && tiers.bPeers === 19, tiers);

  // 文种：有跨分口在办件才发函
  const kinds = await page.eval(`(function(){
    G.track="drc";
    G.admin.issues=[{no:1,t:"重点项目用地卡壳",track:"drc",stage:"inst"}];
    var none=HX.letterdoc.kindOf();
    G.admin.issues=[{no:3,t:"医保报销窗口排长队",track:"social",stage:"inst"}];
    var yes=HX.letterdoc.kindOf();
    G.admin.issues=[{no:4,t:"已办结的跨口件",track:"social",stage:"closed"}];
    var closed=HX.letterdoc.kindOf();
    return {none:none,yes:yes,closed:closed};
  })()`);
  chk("KIND 文种随真账：同口在办 / 跨口已办结 → 不发函；跨口在办 → 商洽函",
    kinds.none === "" && kinds.closed === "" && kinds.yes === "consult", kinds);

  // 对方机关随层级
  const orgs = await page.eval(`(function(){
    var out=[];
    [2,4,6,8,10].forEach(function(r){
      var save=G.rank;G.rank=r;
      G.dept=(r===10)?"mof":"drc";
      var p=HX.letterdoc.peerOf((r===10)?"fiscal":"drc");
      G.rank=save;
      out.push({unit:p.unit,short:p.short,noPre:p.noPre});
    });
    return out;
  })()`);
  const u = orgs;
  chk("ORG 对方机关随层级：镇→区发改局、区县→市发改委、市→省发改委、省→工信部、财经口部委→商务部；文号前缀各用简称",
    u[0].unit === "岭山区发展和改革局" && u[0].short === "区发改委" && u[0].noPre === "岭山发改"
      && u[1].unit === "临澜市发展和改革委员会" && u[1].short === "市发改委" && u[1].noPre === "临澜发改"
      && u[2].unit === "东澜省发展和改革委员会" && u[2].short === "省发改委" && u[2].noPre === "东澜发改"
      && u[3].unit === "工业和信息化部" && u[3].noPre === "工业和信息化"
      && u[4].unit === "商务部" && u[4].noPre === "商务", orgs);

  // 界面：摆两份（9 月已复、10 月待复），打开 9 月那份
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.pcName="林秋白";G.track="drc";G.rank=4;G.year=2;G.month=9;G.queue=[];G.screen=null;
    G.stats.peers=65;G.stats.trust=70;G.stats.achievement=70;
    G.admin.issues=[{no:3,t:"医保报销窗口排长队",track:"social",stage:"inst",log:[]}];
    G.log=[];G.letterDocs=[];
    var d1=HX.letterdoc.docFor({});G.letterDocs.push(d1);
    G.month=10;HX.letterdoc.resolve();
    var d2=HX.letterdoc.docFor({});G.letterDocs.push(d2);
    G.month=9;
    openLetterDoc(d1.id);render();
    return {id1:d1.id,id2:d2.id,replyTitle:d1.reply.title,replyNo:d1.reply.no,org:d1.reply.from};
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
      secs:["一、来函事项","二、复函意见"].filter(function(x){return t.indexOf(x)>=0;}).length,
      lis:document.querySelectorAll('.lvd-modal .lvd-li').length,
      agree:t.indexOf("同意就上述事项建立会商机制")>=0,
      closing:t.indexOf("专此函复")>=0,
      issue:t.indexOf("第 3 号")>=0&&t.indexOf("医保报销窗口排长队")>=0,
      signer:t.indexOf("周海峰")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      nav:document.querySelectorAll('.lvd-modal .card-h .icon-btn').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 复函整页：红头对方机关+文号+标题、六格信息栏、来函事项与复函意见二段、三条同意意见、印章在位、两件可翻，桌面无溢出",
    ui.has && ui.paper && ui.red === ui0.org && ui.no === ui0.replyNo
      && ui.title === ui0.replyTitle && ui.cells === 6 && ui.secs === 2 && ui.lis >= 5
      && ui.agree && ui.closing && ui.issue && ui.signer && ui.stamp && ui.nav >= 3
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/letterdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),hasOrg:t.indexOf("临澜市民政局")>=0};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内，落款写对方机关全称与日期",
    foot.sign && foot.inside && foot.hasDate && foot.hasOrg, foot);
  await page.shot("_dev/shots/letterdoc-bottom.png");

  // 上一件/下一件：复函 ↔ 待复函
  const nav = await page.eval(`(function(){
    var t1=(document.querySelector('.lvd-title')||{}).textContent||"";
    letterDocStep(1);
    var r2=(document.querySelector('.lvd-red')||{}).textContent||"";
    var t2=(document.querySelector('.lvd-title')||{}).textContent||"";
    var body=document.querySelector('.lvd-modal').textContent;
    letterDocStep(-1);
    var t3=(document.querySelector('.lvd-title')||{}).textContent||"";
    return {t1:t1,r2:r2,t2:t2,pending:body.indexOf("尚未复函")>=0&&body.indexOf("函告事项")>=0,
      back:t1===t3,titleAsk:t2.indexOf("的函")>0};
  })()`);
  chk("UI 两期前后翻：复函 → 待复函（红头本单位、标题仍为函、提示待次月回话）→ 翻回原件",
    nav.r2 === "岭山区人民政府" && nav.titleAsk && nav.pending && nav.back, nav);

  await page.eval("closeLetterDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){return {doc:!!document.querySelector('.lvd-modal')};})()`);
  chk("UI 关闭往来函回到游戏屏", back.doc === false, back);

  // 近况栏
  const side = await page.eval(`(function(){
    G.queue=[];render();
    var s=trSideHtml();
    return {has:s.indexOf("往来函")>=0,mo:s.indexOf("2001年10月 待复函")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「往来函 · 2001年10月 待复函」回看链接且无脏字", side.has && side.mo && side.bad === false, side);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    openLetterDoc(G.letterDocs[0].id);
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:t.indexOf("一、来函事项")>=0&&t.indexOf("二、复函意见")>=0,
      org:t.indexOf("临澜市民政局")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：复函整页完整、六格信息栏与二段在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("复函") > 0
      && m390.cells === 6 && m390.secs && m390.org && m390.sw <= m390.iw + 1, m390);
  await sleep(350);
  await page.shot("_dev/shots/letterdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeLetterDoc()");
  await sleep(200);

  // 真实沙箱：召集会商 → 发一件函；同月不重复；次月复函落地；换月再发第二件
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      maybeSlotEvent=function(){};
      afterActionRecord=function(){return false;};
      G.year=2;G.month=9;G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      G.track="drc";G.rank=4;
      G.stats.peers=65;G.stats.trust=70;G.stats.achievement=70;
      G.admin.issues=[{no:3,t:"医保报销窗口排长队",track:"social",stage:"inst",log:[]}];
      G.letterDocs=[];
      var ay=absYear();
      perform("coordinate");
      if(!Array.isArray(G.letterDocs)||G.letterDocs.length!==1)return "会商后没落函:"+(G.letterDocs&&G.letterDocs.length);
      var d=G.letterDocs[0];
      if(d.id!=="lf"+ay+"-09")return "编号与年月对不上:"+d.id;
      if(!d.fn||!d.fn.from||!d.fn.to||d.fn.title.indexOf("商请配合办理")<0)return "机关或标题缺失";
      if(!d.fn.matters||d.fn.matters.length!==3)return "函告事项不是三段";
      if(JSON.stringify(d).indexOf("function")>=0)return "落档里混进了函数";
      G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("coordinate");
      if(G.letterDocs.length!==1)return "同月重复落函:"+G.letterDocs.length;
      advanceMonth();
      if(G.month!==10)return "没走到十月:"+G.month;
      var r=G.letterDocs[0].reply;
      if(!r)return "次月没复函";
      if(r.no!=="临澜民政函〔"+ay+"〕第 10 号")return "复函文号不对:"+r.no;
      if(r.decision!=="approved")return "同意档没定对:"+r.decision;
      if(G.admin.issues[0].support!==1)return "推进支持没加:"+G.admin.issues[0].support;
      if(!(G.admin.issues[0].log||[]).length)return "办理记录没写";
      if(JSON.stringify(G.letterDocs).indexOf("function")>=0)return "复函里混进了函数";
      G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("coordinate");
      if(G.letterDocs.length!==2)return "换月没发第二件:"+G.letterDocs.length;
      if(G.letterDocs[1].id!=="lf"+ay+"-10")return "第二件编号不对:"+G.letterDocs[1].id;
      var n=G.letterDocs.length;
      advanceMonth();
      G.admin.issues=[{no:3,t:"医保报销窗口排长队",track:"drc",stage:"inst",log:[]}];
      G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("coordinate");
      if(G.letterDocs.length!==n)return "同口在办也发函了";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演：召集会商落一件函、同月不重复、次月复函落地（文号/同意/推进支持+1/办理记录）、换月发第二件、无跨口件不发",
    run === 1, run);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.letterDocs;
    backfillSave();
    var ok=Array.isArray(G.letterDocs)&&G.letterDocs.length===0;
    var opened=true;
    try{opened=HX.letterdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("往来函")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 letterDocs 补空表；没有往来函时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("LETTERDOC FAILED " + bad) : "LETTERDOC ALL OK");
  return true;
}