// 0.41.0 任免通知：晋升通知 / 调任通知 / 任职通知三种，读真状态成文、随换岗落档、可回看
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

  // 摆一份真状态：区长任上，有上年考核记录
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=3;G.year=2;G.month=3;G.tenure=4;
    G.apprHist=[{y:1,a:78,r:"称职"}];
    G.aptDocs=[];G.queue=[];G.screen=null;
    return {ap0:Array.isArray(G.aptDocs)&&G.aptDocs.length===0,rank:G.rank,
      t3:titleOf(3),t4:titleOf(4),p3:placeOf(3),p4:placeOf(4)};
  })()`);
  chk("开局台账：aptDocs 初始为空表，职级职务地名可读", prep.ap0 && !!prep.t3 && !!prep.t4, prep);

  // 晋升通知纯数据：读上年考核与任职年限，重放逐字一致、无函数
  const pro = await page.eval(`(function(){
    var o={kind:"promote",fromRank:3,fromPost:titleOf(3),fromPlace:placeOf(3),toRank:4,tenure:4,yearSeq:2,seq:1};
    var a=HX.appointdoc.docFor(o), b=HX.appointdoc.docFor(o);
    var j=JSON.stringify(a);
    var ap0=a.body[0].s, ap1=a.body[1].s, ap2=a.body[2].s, ap3=a.body[3].s;
    return {id:a.id,ay:a.ay,kind:a.kind,kindName:a.kindName,title:a.title,org:a.org,no:a.no,
      fromPost:a.fromPost,toPost:a.toPost,toPlace:a.toPlace,appr:a.appr,rating:a.rating,
      ap0:ap0,ap1:ap1,ap2:ap2,ap3:ap3,lines:a.body.length,to:a.to,
      signOrg:a.sign.org,signStamp:a.sign.stamp,signDate:a.sign.date,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,
      orgOk:/组织部$/.test(a.org)};
  })()`);
  chk("PROMOTE 晋升通知：编号 apt年-promote、文号「组任〔年〕第 2 号」、标题「关于林秋白同志晋升职务的通知」、发文机关随层级",
    pro.id === "apt" + pro.ay + "-promote" && pro.kindName === "晋升通知"
      && pro.title === "关于林秋白同志晋升职务的通知" && pro.orgOk && /^组任〔[0-9]{4}〕第 2 号$/.test(pro.no)
      && pro.to.indexOf("主送：") === 0 && pro.signOrg === pro.org && pro.signStamp === "组织部", pro);
  chk("PROMOTE 正文四段：考核考察依据 / 任新职免原职 / 任职 4 年上年度 78 分（称职）符合晋升条件 / 交接按时到任；重放一致无函数",
    pro.lines === 4
      && pro.ap0.indexOf("年度考核") >= 0 && pro.ap0.indexOf("经研究决定") >= 0
      && pro.ap1.indexOf("林秋白 同志任 " + pro.toPost) >= 0 && pro.ap1.indexOf("免去其 " + pro.fromPost) >= 0
      && pro.ap2.indexOf("任职 4 年") >= 0 && pro.ap2.indexOf("78 分") >= 0 && pro.ap2.indexOf("称职") >= 0 && pro.ap2.indexOf("符合晋升条件") >= 0
      && pro.ap3.indexOf("交接") >= 0 && pro.ap3.indexOf("按时到任") >= 0
      && pro.appr === 78 && pro.rating === "称职"
      && pro.same && pro.hasFn === false,
    { ap0: pro.ap0, ap1: pro.ap1, ap2: pro.ap2, ap3: pro.ap3 });

  // 调任通知、任职通知：文种口径不同，不互相串台词
  const tr = await page.eval(`(function(){
    var a=HX.appointdoc.docFor({kind:"transfer",fromRank:4,fromPost:titleOf(4),fromPlace:"甲县人民政府",toRank:4,toPlace:"乙县人民政府",tenure:2,yearSeq:1,seq:1});
    var b=HX.appointdoc.docFor({kind:"assign",fromRank:4,fromPost:titleOf(4),fromPlace:"海平县人民政府",toRank:3,toPlace:"岭山区人民政府",tenure:1,yearSeq:5,seq:1});
    return {tKind:a.kindName,tTitle:a.title,tId:a.id,t0:a.body[0].s,t1:a.body[1].s,t2:a.body[2].s,t3:a.body[3].s,
      aKind:b.kindName,aTitle:b.title,aNo:b.no,a0:b.body[0].s,a1:b.body[1].s,a2:b.body[2].s,aLines:b.body.length,
      tHasPromote:a.body.some(function(p){return p.s.indexOf("晋升")>=0||p.s.indexOf("符合")>=0;}),
      tHasFn:JSON.stringify(a).indexOf("function")>=0};
  })()`);
  chk("TRANSFER 调任通知：写「因工作需要」任新职免原职、注明同级交流、按时到新岗位报到，不夹晋升口径",
    tr.tKind === "调任通知" && tr.tTitle === "关于林秋白同志调任的通知" && tr.tId.slice(-9) === "-transfer"
      && tr.t0.indexOf("因工作需要") >= 0 && tr.t1.indexOf("免去其") >= 0 && tr.t1.indexOf("甲县人民政府") >= 0
      && tr.t2.indexOf("同级交流") >= 0 && tr.t3.indexOf("新岗位报到") >= 0 && tr.tHasPromote === false && tr.tHasFn === false, tr);
  chk("ASSIGN 任职通知：文号按年度序号、写「经研究决定」降职另行任职与原单位、不写同级交流或晋升条件",
    tr.aKind === "任职通知" && tr.aTitle === "关于林秋白同志任职的通知" && tr.aNo.indexOf("第 5 号") >= 0
      && tr.a0.indexOf("经研究决定") >= 0 && tr.a1.indexOf("免去其") >= 0 && tr.a1.indexOf("海平县人民政府") >= 0
      && tr.a2.indexOf("交接") >= 0 && tr.aLines === 3
      && tr.a0.indexOf("同级交流") < 0 && JSON.stringify(tr).indexOf("符合晋升条件") < 0, tr);

  // 提拔：晋升通知在改职级之后落档，原职/新职/年限/考核都对，任命队列头带仪式
  const pr = await page.eval(`(function(){
    G.rank=3;G.year=2;G.month=11;G.tenure=4;G.aptDocs=[];G.talkDocs=[];G.leaveDocs=[];G.queue=[];G.screen=null;
    G.apprHist=[{y:1,a:78,r:"称职"}];
    G.autoPick=false;
    var oldPost=titleOf(3), oldPlace=placeOf(3);
    promote({});
    var list=G.aptDocs||[];
    var d=list[list.length-1];
    var head=G.queue[0];
    var again=HX.appointdoc.docFor({kind:"promote",fromRank:d.fromRank,fromPost:d.fromPost,fromPlace:d.fromPlace,
      toRank:d.toRank,toPost:d.toPost,toPlace:d.toPlace,tenure:d.tenure,yearSeq:1,seq:1});
    return {n:list.length,rank:G.rank,hasCer:!!(head&&head.ceremony),
      id:d?d.id:"",kind:d?d.kind:"",no:d?d.no:"",
      fromPost:d?d.fromPost:"",oldPost:oldPost,fromPlace:d?d.fromPlace:"",oldPlace:oldPlace,
      toPost:d?d.toPost:"",newPost:titleOf(4),toPlace:d?d.toPlace:"",
      tenure:d?d.tenure:-1,appr:d?d.appr:-1,rating:d?d.rating:"",
      same:d?JSON.stringify(d)===JSON.stringify(again):false,
      hasFn:d?JSON.stringify(d).indexOf("function")>=0:true,
      body1:d?d.body[1].s:"",body2:d?d.body[2].s:""};
  })()`);
  chk("ARCH 提拔：晋升通知在职务落定后落档（原副区长→区长、原职/年限/考核对得上、与重放逐字一致），任命队列头带仪式",
    pr.n === 1 && pr.rank === 4 && pr.hasCer && pr.kind === "promote"
      && pr.fromPost === pr.oldPost && pr.toPost === pr.newPost
      && pr.fromPlace === pr.oldPlace && !!pr.toPlace
      && pr.tenure === 4 && pr.appr === 78 && pr.rating === "称职"
      && pr.same && pr.hasFn === false
      && pr.body1.indexOf("林秋白 同志任 " + pr.newPost) >= 0 && pr.body2.indexOf("任职 4 年") >= 0, pr);

  // 界面：任命仪式第二段出现「晋升通知」入口 → 整页
  await page.eval(`(function(){render();return true;})()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(350);
  const cerBtn = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("晋升通知")>=0;});
    var t=document.body.textContent;
    return {has:!!b.length,sec2:t.indexOf("阶段二")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 任命仪式第二段出现「晋升通知」入口，桌面无横向溢出",
    cerBtn.has && cerBtn.sec2 && cerBtn.sw <= cerBtn.iw + 1, cerBtn);

  await page.eval(`openAptDoc('__last')`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      red:(document.querySelector('.lvd-red')||{}).textContent||"",
      no:(document.querySelector('.lvd-no')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      lis:document.querySelectorAll('.lvd-modal .lvd-li').length,
      notes:document.querySelectorAll('.lvd-modal .lvd-note').length,
      appoint:t.indexOf("免去其")>=0,req:t.indexOf("交接")>=0,qc:t.indexOf("符合晋升条件")>=0,
      name:t.indexOf("林秋白")>=0,to:t.indexOf("主送：")>=0,stamp:t.indexOf("组织部")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 任免通知整页：红头+文号+标题、八格信息栏、正文（任命/考核条件/交接）、主送、落款与印章齐全，桌面无溢出",
    ui.has && ui.paper && ui.title === "关于林秋白同志晋升职务的通知"
      && /组织部/.test(ui.red) && /组任〔[0-9]{4}〕第 1 号/.test(ui.no)
      && ui.cells === 8 && ui.lis >= 3 && ui.notes >= 2
      && ui.appoint && ui.req && ui.qc && ui.name && ui.to && ui.stamp
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/aptdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),stamp:!!document.querySelector('.lvd-modal .lvd-stamp')};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内", foot.sign && foot.inside && foot.hasDate && foot.stamp, foot);
  await page.shot("_dev/shots/aptdoc-bottom.png");

  await page.eval("closeAptDoc()");
  await sleep(250);
  const back = await page.eval(`(function(){
    var t=document.body.textContent;
    return {doc:!!document.querySelector('.lvd-modal'),cer:t.indexOf("阶段一")>=0&&t.indexOf("阶段二")>=0};
  })()`);
  chk("UI 关闭任免通知仍停在任命仪式上", back.doc === false && back.cer, back);
  await page.eval("closeCeremony()");
  await sleep(150);

  // 平调交流 → 调任通知；降职 → 任职通知；文号不撞号
  const trArch = await page.eval(`(function(){
    G.queue=[];G.screen=null;G.aptDocs=[];G.rank=4;G.tenure=5;G.year=2;G.month=6;
    var before=titleOf(4), beforePlace=placeOf(4);
    flatTransfer();
    var list=G.aptDocs||[], d=list[list.length-1];
    var afterPlace=placeOf(4);
    G.queue=[];
    G.tenure=2;
    doDemote();
    var d2=G.aptDocs[G.aptDocs.length-1];
    var r={n:G.aptDocs.length,rank:G.rank};
    r.tKind=d?d.kind:"";r.tName=d?d.kindName:"";r.tId=d?d.id:"";r.tNo=d?d.no:"";
    r.tFrom=d?d.fromPost:"";r.tTo=d?d.toPost:"";r.before=before;
    r.tFromPlace=d?d.fromPlace:"";r.beforePlace=beforePlace;
    r.tToPlace=d?d.toPlace:"";r.afterPlace=afterPlace;
    r.tBody0=d?d.body[0].s:"";r.tTenure=d?d.tenure:-1;
    r.aKind=d2?d2.kind:"";r.aName=d2?d2.kindName:"";r.aId=d2?d2.id:"";r.aNo=d2?d2.no:"";
    r.aFrom=d2?d2.fromPost:"";r.aTo=d2?d2.toPost:"";r.aBody0=d2?d2.body[0].s:"";
    r.uniq=r.tId!==r.aId;
    G.queue=[];
    return r;
  })()`);
  chk("ARCH 平调：调任通知落档（同职级、原单位=换辖区前单位、新单位=换后单位、正文写因工作需要，年限带入）",
    trArch.n === 2 && trArch.tKind === "transfer" && trArch.tName === "调任通知"
      && trArch.tId.indexOf("-transfer") >= 0 && trArch.tFrom === trArch.before && trArch.tTo === trArch.before
      && trArch.tFromPlace === trArch.beforePlace && trArch.tToPlace === trArch.afterPlace
      && trArch.tBody0.indexOf("因工作需要") >= 0 && trArch.tTenure === 5
      && trArch.tNo.indexOf("第 1 号") >= 0, trArch);
  chk("ARCH 降职：任职通知落档（原职区长为原任、新任副区长、文号接续第 2 号不撞号、写经研究决定）",
    trArch.aKind === "assign" && trArch.aName === "任职通知" && trArch.aId.indexOf("-assign") >= 0
      && trArch.rank === 3 && trArch.aFrom === "区长" && trArch.aTo === "副区长"
      && trArch.aBody0.indexOf("经研究决定") >= 0 && trArch.aNo.indexOf("第 2 号") >= 0 && trArch.uniq, trArch);

  // 界面：390 窄屏
  await page.eval(`(function(){
    location.hash="#/game";G.screen=null;G.queue=[];render();
    openAptDoc(G.aptDocs[G.aptDocs.length-1].id);
    return true;
  })()`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      appoint:t.indexOf("免去其")>=0,stamp:t.indexOf("组织部")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：任职通知整页完整、信息栏与正文印章在位、无横向溢出",
    m390.has && m390.paper && m390.title === "关于林秋白同志任职的通知"
      && m390.cells === 8 && m390.appoint && m390.stamp && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/aptdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeAptDoc()");
  await sleep(150);

  // 近况栏链接
  const side = await page.eval(`(function(){
    var s=trSideHtml();
    return {has:s.indexOf("任免通知")>=0,kind:s.indexOf("任职通知")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「任免通知 · 最近一份」回看链接且无脏字", side.has && side.kind && side.bad === false, side);

  // 真实沙箱：开局→提拔（自动挑口），晋升通知随换岗落档且可序列化
  const sb = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      if(!Array.isArray(G.aptDocs))return "开局没有 aptDocs 空表";
      var n0=G.aptDocs.length;
      G.tenure=2;G.autoPick=true;
      promote({});
      var list=G.aptDocs||[];
      if(list.length!==n0+1)return "提拔后没落档:"+list.length+"/"+n0;
      var d=list[list.length-1];
      if(d.kind!=="promote")return "落档不是晋升通知:"+d.kind;
      if(!d.toPost||d.toPost!==titleOf(G.rank))return "通知新任职务与现职对不上:"+d.toPost+" vs "+titleOf(G.rank);
      if(d.tenure!==2)return "任职年限没带上:"+d.tenure;
      if(d.body[1].s.indexOf("免去其")<0)return "正文没写免去原职";
      if(JSON.stringify(d).indexOf("function")>=0)return "落档里混进了函数";
      if(d.id!=="apt"+d.ay+"-promote")return "编号不对:"+d.id;
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实提拔：晋升通知随换岗落档，新任职务/年限/正文/编号对得上且无函数",
    sb === 1, sb);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];G.aptDocs=[];
    delete G.aptDocs;
    backfillSave();
    var ok=Array.isArray(G.aptDocs)&&G.aptDocs.length===0;
    var opened=true;
    try{opened=HX.appointdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("任免通知")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 aptDocs 补空表；没有任免通知时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("APPOINTDOC FAILED " + bad) : "APPOINTDOC ALL OK");
  return true;
}
