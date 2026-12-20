// 0.37.0 会议纪要：散会成文 / 文号与会头随层级 / 议题与表决 / 决议与落实 / 落档与回看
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

  const tt = await page.eval(`(function(){
    return ["党委常委会","县政府常务会","专题会议","班子碰头会","民主生活会","XX协商会议","干部大会 · 民主推荐"].map(function(n){return HX.meetdoc.title(n);});
  })()`);
  chk("TITLE 纪要标题随会名走（常委会/常务会加「会议纪要」，专题会议/协商会议/汇报会类不叠字）",
    tt[0] === "党委常委会会议纪要" && tt[1] === "县政府常务会会议纪要" && tt[2] === "专题会议纪要"
      && tt[3] === "班子碰头会纪要" && tt[4] === "民主生活会纪要" && tt[5] === "XX协商会议纪要"
      && tt[6] === "干部大会 · 民主推荐会议纪要", tt);

  // 真开一场县政府常务会：逐项投票直到散会页
  const open = await page.eval(`(function(){
    G.pcName="沈知远";
    G.rank=4;G.energy=100;G.queue=[];G.screen=null;G.meetState=null;
    var tries=0;
    while(!G.meetState&&tries++<12){
      G.month=(G.month%12)+1;G.lastMeetMo=-1;G.queue=[];G.screen=null;G.energy=100;
      openMeeting("exec");
    }
    if(!G.meetState)return {err:"没开起来"};
    var ms=G.meetState, ags=ms.agendas.length, guard=0;
    while(G.meetState&&G.meetState.phase!=="done"&&guard++<30){
      if(G.meetState.phase==="agenda")meetingVote(0);
      if(G.meetState.phase==="result")meetingNext();
    }
    return {ags:ags,phase:G.meetState?G.meetState.phase:"none",name:G.meetState?ms.name:"",guard:guard,tries:tries};
  })()`);
  chk("RUN 真实开完一场政府常务会：逐项投票走到散会页", open.phase === "done" && open.ags >= 1, open);

  const doc = await page.eval(`(function(){
    var ms=G.meetState, d=HX.meetdoc.docFor(ms), d2=HX.meetdoc.docFor(ms);
    var j=JSON.stringify(d), it0=d.items[0], v=it0?it0.vote:null;
    return {name:d.name,title:d.title,org:d.org,no:d.no,host:d.host,rec:d.recorder,
      body:d.body,present:d.present,att:d.att.length,items:d.items.length,ags:ms.agendas.length,
      decide:d.decide,dec:d.decisions.length,work:d.work,pass:d.passed,fail:d.failed,def:d.deferredN,
      same:j===JSON.stringify(d2),hasFn:j.indexOf("function")>=0,
      noFmt:new RegExp("^会纪〔[0-9]{4}〕第 [0-9]+ 号$").test(d.no),
      opt:it0?it0.opt:"",voteSum:v?(v.sup+v.opp+v.abs):-1,need:v?v.need:-1,bar:v?v.barLabel:"",
      date:d.date,abs:d.abs.length,sign:d.sign};
  })()`);
  chk("DOC 文头随会走：行政机关是政府办公室、文号「会纪〔年〕第 N 号」、主持人是你、记录人/应到实到/出席人员齐全",
    doc.name === open.name && /政府办公室$/.test(doc.org) && doc.noFmt
      && doc.host.indexOf("沈知远") >= 0 && doc.rec && doc.body >= 2 && doc.present >= 2
      && doc.att >= 2 && doc.date.indexOf("年") >= 0 && doc.sign && doc.sign.org === doc.org,
    { name: doc.name, title: doc.title, org: doc.org, no: doc.no, host: doc.host, rec: doc.rec, body: doc.body, present: doc.present, att: doc.att });
  chk("DOC 逐项议题都入纪要：条数对得上，每项有表决票数/门槛/表决方案，决议与落实要求成文",
    doc.items === doc.ags && doc.items >= 1 && doc.decide === true && doc.dec === doc.items
      && doc.opt && doc.voteSum >= 2 && doc.need >= 1 && doc.bar && doc.work && doc.work.length >= 8
      && (doc.work.indexOf("分工") >= 0 || doc.work.indexOf("无通过事项") >= 0)
      && doc.pass + doc.fail + doc.def === doc.items,
    { items: doc.items, ags: doc.ags, dec: doc.dec, opt: doc.opt, voteSum: doc.voteSum, need: doc.need, bar: doc.bar, pass: doc.pass, fail: doc.fail, def: doc.def, work: doc.work });
  chk("DOC 同一场会重放逐字一致，纪要里没有函数（可存档）", doc.same === true && doc.hasFn === false, { same: doc.same, hasFn: doc.hasFn });

  // 散会页 → 会议纪要入口 → 整页
  const doneBtn = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('button'),function(x){return x.textContent.indexOf("会议纪要")>=0;});
    var sw=document.documentElement.scrollWidth, iw=window.innerWidth;
    return {has:!!b.length, live:b.length?/openMeetDoc\\('__live'\\)/.test(b[0].getAttribute('onclick')||''):false, sw:sw, iw:iw};
  })()`);
  chk("UI 散会页出现「会议纪要」入口，桌面无横向溢出", doneBtn.has && doneBtn.live && doneBtn.sw <= doneBtn.iw + 1, doneBtn);

  await page.eval(`openMeetDoc('__live')`);
  await page.waitFor("document.querySelector('.mtd-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.mtd-modal'), p=document.querySelector('.mtd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,red:(document.querySelector('.mtd-red')||{}).textContent||"",
      title:(document.querySelector('.mtd-title')||{}).textContent||"",
      no:(document.querySelector('.mtd-no')||{}).textContent||"",
      items:document.querySelectorAll('.mtd-item').length,
      secs:["议题与表决","会议决议","落实要求"].filter(function(x){return t.indexOf(x)>=0;}).length,
      vote:t.indexOf("表决：赞成")>=0 && t.indexOf("门槛")>=0 && t.indexOf("表决方案")>=0,
      who:t.indexOf("主持人")>=0 && t.indexOf("记录人")>=0 && t.indexOf("应到 / 实到")>=0,
      dec:t.indexOf("同意《")>=0 || t.indexOf("未获通过")>=0 || t.indexOf("暂缓表决")>=0,
      sign:t.indexOf("办公室")>=0,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  chk("UI 纪要整页：红头+文号+标题、议题逐项带表决票数与方案、决议/落实/落款齐全，桌面无横向溢出",
    ui.has && ui.paper && /办公室$/.test(ui.red) && /常务会会议纪要$/.test(ui.title)
      && new RegExp("^会纪〔[0-9]{4}〕第 [0-9]+ 号$").test(ui.no)
      && ui.items === doc.items && ui.items >= 1 && ui.secs === 3 && ui.vote && ui.who && ui.dec && ui.sign
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/meetdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.mtd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var st=document.querySelector('.mtd-stamp'), sg=document.querySelector('.mtd-sign'), pp=document.querySelector('.mtd-paper');
    var r1=st?st.getBoundingClientRect():null, r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {stamp:!!st,sign:!!sg,inside:!!inside,hasDate:t.indexOf("年")>=0&&t.indexOf("月")>=0};
  })()`);
  chk("UI 落款（记录人/办公室/日期）与印章在位，印章落在纸张范围内", foot.stamp && foot.sign && foot.inside && foot.hasDate, foot);
  await page.shot("_dev/shots/meetdoc-bottom.png");

  await page.eval("closeMeetDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.mtd-modal'),scr:!!document.querySelector('.screen'),
      state:!!G.meetState,phase:G.meetState?G.meetState.phase:""};
  })()`);
  chk("UI 关闭纪要回到散会页，会议还在原处（state 未丢）", back.doc === false && back.scr === true && back.state === true && back.phase === "done", back);

  // 结束会议 → 自动落档 → 近况栏可回看
  await page.eval("meetingNext()");
  await sleep(300);
  const closed = await page.eval(`(function(){
    var list=G.meetDocs||[];
    var d=list[0]||null;
    var side=trSideHtml();
    var j=JSON.stringify(list);
    return {n:list.length,id:d?d.id:"",items:d?d.items.length:0,
      same:d?d.name===${JSON.stringify(open.name)}:false,
      noFn:j.indexOf("function")<0,
      sideHas:side.indexOf("会议纪要")>=0,
      sideBad:/undefined|NaN|\\[object/.test(side),
      state:G.meetState===null};
  })()`);
  chk("ARCH 散会即落档：G.meetDocs 一张、内容对得上、无函数；近况栏出现「会议纪要」回看链接且无脏字",
    closed.n === 1 && closed.id && closed.items >= 1 && closed.same && closed.noFn
      && closed.sideHas && closed.sideBad === false && closed.state === true, closed);

  await page.eval(`openMeetDoc()`);
  await page.waitFor("document.querySelector('.mtd-modal')");
  await sleep(300);
  const re = await page.eval(`(function(){
    return {has:!!document.querySelector('.mtd-modal'),
      title:(document.querySelector('.mtd-title')||{}).textContent||"",
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  chk("UI 从近况栏回看已落档的纪要：整页打开、无溢出", re.has && /常务会会议纪要$/.test(re.title) && re.sw <= re.iw + 1, re);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.mtd-modal'), p=document.querySelector('.mtd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      secs:t.indexOf("议题与表决")>=0&&t.indexOf("落实要求")>=0,
      items:document.querySelectorAll('.mtd-item').length,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏纪要：整页完整、议题与落实都在位、无横向溢出",
    m390.has && m390.paper && m390.secs && m390.items >= 1 && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/meetdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeMeetDoc()");
  await sleep(150);

  // 沙箱：连开两场（第二场第一项暂缓）+ 拒绝出席也能出纪要
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      G.pcName="沈知远";G.rank=4;G.energy=100;G.queue=[];
      var tries=0;
      while(!G.meetState&&tries++<12){
        G.month=(G.month%12)+1;G.lastMeetMo=-1;G.queue=[];G.screen=null;G.energy=100;
        openMeeting("exec");
      }
      if(!G.meetState)return "第一场没开起来";
      var guard=0;
      while(G.meetState&&G.meetState.phase!=="done"&&guard++<30){
        if(G.meetState.phase==="agenda")meetingVote(0);
        if(G.meetState.phase==="result")meetingNext();
      }
      var live=JSON.stringify(HX.meetdoc.docFor(G.meetState));
      meetingNext();
      if(!G.meetDocs||G.meetDocs.length!==1)return "第一场没落档";
      if(JSON.stringify(G.meetDocs[0])!==live)return "落档内容与散会前不一致";
      if(JSON.stringify(G.meetDocs[0]).indexOf("function")>=0)return "落档里混进了函数";
      var r=new RNG(G.seed+77);
      G.month=r.range(1,12);G.energy=100;G.queue=[];G.screen=null;G.lastMeetMo=null;
      tries=0;
      while(!G.meetState&&tries++<12){
        G.month=(G.month%12)+1;G.lastMeetMo=-1;G.queue=[];G.screen=null;G.energy=100;
        openMeeting("special");
      }
      if(!G.meetState)return "第二场没开起来";
      meetActDefer();
      guard=0;
      while(G.meetState&&G.meetState.phase!=="done"&&guard++<30){
        if(G.meetState.phase==="agenda")meetingVote(0);
        if(G.meetState.phase==="result")meetingNext();
      }
      meetingNext();
      if(G.meetDocs.length!==2)return "第二场没落档:"+G.meetDocs.length;
      var a=G.meetDocs[0],b=G.meetDocs[1];
      if(a.id===b.id)return "两场纪要撞了号";
      if(b.deferredN<1)return "暂缓没记进纪要";
      if((b.items[0]||{}).deferred!==true)return "第一项不是暂缓条目";
      if(b.decisions.join("").indexOf("暂缓表决")<0)return "决议里没写暂缓";
      if(!b.work||(b.work.indexOf("分工")<0&&b.work.indexOf("无通过事项")<0))return "落实要求缺失";
      if(b.items.length!==G.meetDocs[1].items.length)return "条数对不上";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱连开两场：落档内容与散会前一致、两场文号不撞、暂缓写入议题与决议、落实要求成文",
    run === 1, run);

  // 旧档兼容
  const old = await page.eval(`(function(){
    delete G.meetDocs;
    backfillSave();
    var ok=Array.isArray(G.meetDocs)&&G.meetDocs.length===0;
    var opened=true;
    try{opened=HX.meetdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var side="";
    try{side=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:side.indexOf("会议纪要")>=0,sideBad:/undefined|NaN|\\[object/.test(side)};
  })()`);
  chk("ARCH 旧档兼容：缺 meetDocs 自动补空表；没有纪要时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("MEETDOC FAILED " + bad) : "MEETDOC ALL OK");
  return true;
}
