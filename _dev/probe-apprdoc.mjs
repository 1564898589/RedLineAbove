// 0.36.0 考核结果文书：考核登记表 / 分项评鉴 / 组织评语 / 等次处置 / 落档与回看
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

  const base = await page.eval(`(function(){
    G.pcName="林秋白";
    G.stats.achievement=84;G.stats.competence=78;G.stats.integrity=66;
    G.stats.trust=72;G.stats.popularity=69;G.stats.peers=58;
    G.local.economy=74;G.local.livelihood=71;G.local.petition=52;
    G.local.environment=63;G.local.safety=70;G.local.finance=55;G.local.sentiment=38;
    G.hidden.discipline=22;G.hidden.audit=30;
    var head={appr:82,rating:"优秀",decision:{action:"promote",toTitle:"副县长",rating:"优秀"}};
    var a=HX.apprdoc.docFor(head), b=HX.apprdoc.docFor(head);
    var json=JSON.stringify(a);
    var pollSum=a.poll.a+a.poll.b+a.poll.c+a.poll.d;
    return {org:a.org,no:a.no,post:a.post,unit:a.unit,duty:a.duty,since:a.since,ay:a.ay,
      name:a.name,score:a.appr,rating:a.rating,rows:a.rows.length,rowL:a.rows.map(function(r){return r.l;}),
      rowS:a.rows.map(function(r){return r.s;}),comment:a.comment,opinion:a.opinion,
      poll:a.poll,pollSum:pollSum,merits:a.merits,gaps:a.gaps,sign:a.sign,
      same:json===JSON.stringify(b),hasFn:json.indexOf("function")>=0,
      noFmt:new RegExp("^组考〔[0-9]{4}〕第 [0-9]+ 号$").test(a.no),
      tier:a.tierName,orgOk:/委组织部$/.test(a.org)};
  })()`);
  chk("DOC 表头与结构：发文机关、文号、姓名职务单位分管、任现职时间、分项≥6、评语≥4句、落款齐全",
    base.orgOk && base.noFmt && base.name === "林秋白" && base.score === 82 && base.rating === "优秀"
      && base.post && base.unit && base.duty && base.since > 0 && base.ay >= 2000
      && base.rows >= 6 && base.rows <= 10 && base.comment.length >= 4
      && base.sign.who && base.sign.date.indexOf("12月") >= 0,
    { org: base.org, no: base.no, post: base.post, unit: base.unit, rows: base.rows, tier: base.tier, sign: base.sign });
  chk("DOC 同一份输入重放逐字一致，落进文书里没有函数（可存档）",
    base.same === true && base.hasFn === false, { same: base.same, hasFn: base.hasFn });
  chk("DOC 组织意见随等次去向写清（拟提拔为副县长）",
    base.opinion.indexOf("拟提拔为副县长") >= 0, base.opinion);

  const nums = await page.eval(`(function(){
    var d=HX.apprdoc.docFor({appr:82,rating:"优秀",decision:{action:"promote",toTitle:"副县长",rating:"优秀"}});
    var row=null;d.rows.forEach(function(r){if(r.k==="achievement")row=r;});
    var allOk=d.rows.every(function(r){return r.s>=0&&r.s<=100&&r.g>=0&&r.g<=3&&r.n&&r.gn;});
    var pd=d.poll,sum=pd.a+pd.b+pd.c+pd.d;
    return {ach:row?row.s:null,achie:G.stats.achievement,allOk:allOk,sum:sum,n:pd.n,
      merits:d.merits,gaps:d.gaps};
  })()`);
  chk("NUM 分项分数取真实状态（履职实绩=政绩）、全部在 0–100 且带档位评语",
    nums.ach === Math.round(nums.achie) && nums.allOk === true, { row: nums.ach, stat: nums.achie });
  chk("NUM 民主测评四项相加正好 100、参加人数有数，主要实绩与不足都不是空话",
    nums.sum === 100 && nums.n >= 40 && nums.merits.length >= 2 && nums.gaps.length >= 1,
    { sum: nums.sum, n: nums.n, merits: nums.merits.length, gaps: nums.gaps.length });

  const disp = await page.eval(`(function(){
    var mk=function(appr,rating,decision){return HX.apprdoc.docFor({appr:appr,rating:rating,decision:decision}).opinion;};
    return {
      demote:mk(45,"不称职",{action:"demote",rating:"不称职",reason:"年度考核不称职，被调整职务"}),
      fire:mk(38,"不称职",{action:"fire",rating:"不称职",reason:"考核不称职且问题线索集中"}),
      merit:mk(60,"基本称职",{action:"stay",rating:"基本称职",meritSave:true}),
      block:mk(72,"称职",{action:"stay",rating:"称职",trBlocked:true}),
      stay:mk(70,"称职",{action:"stay",rating:"称职"})
    };
  })()`);
  chk("DISP 不称职降职/辞退、诫勉、影响期、留任五种去向各说各话",
    disp.demote.indexOf("调整职务") >= 0 && disp.fire.indexOf("按有关规定办理") >= 0
      && disp.merit.indexOf("诫勉") >= 0 && disp.block.indexOf("影响期未满") >= 0
      && disp.stay.indexOf("继续担任现职") >= 0,
    disp);

  const tier = await page.eval(`(function(){
    var r0=G.rank;
    var mk=function(rk,appr){G.rank=rk;var d=HX.apprdoc.docFor({appr:appr,rating:"称职",decision:{action:"stay",rating:"称职"}});
      return {org:d.org,tier:d.tierName,open:d.comment[0],rows:d.rows.length,duty:d.duty};};
    var a0=mk(0,70),a4=mk(4,70),a6=mk(6,74),a8=mk(8,74),a10=mk(10,74);
    G.rank=r0;
    return {a0:a0,a4:a4,a6:a6,a8:a8,a10:a10};
  })()`);
  chk("TIER 发文机关随层级换（乡镇与县归县委/区委、市归市委、省归省委、部委与中央归中央组织部）",
    /委组织部$/.test(tier.a0.org) && /委组织部$/.test(tier.a4.org)
      && /市委组织部$/.test(tier.a6.org) && tier.a6.org !== tier.a4.org
      && /省委组织部$/.test(tier.a8.org) && tier.a10.org === "中央组织部",
    { r0: tier.a0.org, r4: tier.a4.org, r6: tier.a6.org, r8: tier.a8.org, r10: tier.a10.org });
  chk("TIER 评语开头的站位随岗位走（科员办具体事 / 县长算三本账 / 省长对全省盘子 / 部委管全国尺度），分项随分管口变宽",
    tier.a0.open.indexOf("具体事务") >= 0 && tier.a4.open.indexOf("三本账") >= 0
      && tier.a8.open.indexOf("全省的盘子") >= 0 && tier.a10.open.indexOf("全国") >= 0
      && tier.a8.rows > tier.a0.rows && tier.a0.open !== tier.a4.open,
    { o0: tier.a0.open, o4: tier.a4.open, o8: tier.a8.open, o10: tier.a10.open, r0: tier.a0.rows, r8: tier.a8.rows });

  const real = await page.eval(`(function(){
    var ks=Object.keys(G.apprDocs||{});
    return {n:ks.length};
  })()`);
  chk("ARCH 开局旧档形态：apprDocs 是空表而不是缺字段",
    real.n === 0, real);

  // 真跑两年：年报带上登记表，确认后落档
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      var found=0,lastAy=0;
      for(var i=0;i<2;i++){
        if(G.ended)break;
        G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
        var qi=-1;
        for(var q=0;q<G.queue.length;q++)if(G.queue[q]&&G.queue[q].yearReport){qi=q;break;}
        if(qi<0){simDrainUi();continue;}
        var head=G.queue[qi],ap=head.apDoc;
        if(!ap)return "年报没带上考核登记表";
        if(ap.appr!==head.appr)return "登记表分数与年报不一致";
        G.queue=G.queue.slice(qi);
        confirmYear();
        if(!G.apprDocs||!G.apprDocs[ap.ay])return "确认后没落档";
        if(G.apprDocs[ap.ay].appr!==ap.appr)return "落档的不是这一张";
        found++;lastAy=ap.ay;
        simDrainUi();
      }
      if(!found)return "两年都没走到年报";
      if(Object.keys(G.apprDocs).length!==found)return "落档张数对不上";
      if(JSON.stringify(G.apprDocs).indexOf("function")>=0)return "落档里混进了函数";
      var ks=Object.keys(G.apprDocs).sort();
      if(ks.length&&+ks[ks.length-1]!==lastAy)return "最后一年没落到最新一档";
      return 1;
    });
  })()`);
  chk("ARCH 真实推演：年报带表 → 确认落档 → 一年一张、分数对得上、可 JSON 序列化",
    run === 1, run);

  const old = await page.eval(`(function(){
    delete G.apprDocs;
    backfillSave();
    var ok=G.apprDocs&&typeof G.apprDocs==="object"&&!Array.isArray(G.apprDocs);
    var opened=false;
    try{opened=HX.apprdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var side="";
    try{side=String(trSideHtml());}catch(e){return "近况那格抛错："+e;}
    return {ok:ok,opened:opened,sideUndef:/undefined|NaN|\\[object/.test(side),sideHas:side.indexOf("考核登记表")>=0};
  })()`);
  chk("ARCH 旧档兼容：缺 apprDocs 自动补空表；没有表时回看返回 false、近况栏不画按钮也不抛错",
    old.ok === true && old.opened === false && old.sideUndef === false && old.sideHas === false, old);

  // 界面：先把一张表摆回手上，走年报入口与回看入口
  const mk = await page.eval(`(function(){
    var d=HX.apprdoc.docFor({appr:82,rating:"优秀",decision:{action:"promote",toTitle:"副市长",rating:"优秀"}});
    G.apprDocs[d.ay]=d;
    G.queue.unshift({yearReport:true,reports:["这一年，手上的几件事都收了口。"],appr:82,
      decision:{action:"promote",toTitle:"副市长",rating:"优秀"},apDoc:d});
    G.screen=null;render();
    return {ay:d.ay};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("考核登记表")>=0;});
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上出现「考核登记表 · 组织评语」入口，桌面无横向溢出",
    yr.has && yr.sw <= yr.iw + 1, yr);
  await page.shot("_dev/shots/apprdoc-year.png");

  await page.eval(`openAppDoc(${JSON.stringify(mk.ay)})`);
  await page.waitFor("document.querySelector('.apdoc')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var a=document.querySelector('.apd-modal'),p=document.querySelector('.apd-paper');
    var t=a?a.textContent:"";
    return {has:!!a,paper:!!p,
      title:(document.querySelector('.apd-title')||{}).textContent||"",
      secs:["分项评鉴","主要实绩","存在不足","组织评语","等次与组织意见"].filter(function(x){return t.indexOf(x)>=0;}).length,
      bands:document.querySelectorAll('.apd-band').length,
      rows:document.querySelectorAll('.apd-row').length,
      poll:t.indexOf("参加测评")>=0,sign:t.indexOf("考核组组长")>=0,
      chip:t.indexOf("优秀")>=0&&t.indexOf("民主测评")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 登记表整页：五段齐、分项至少六行带档位、测评与落款在位、桌面无溢出",
    ui.has && ui.paper && ui.title.indexOf("年度考核登记表") >= 0 && ui.secs === 5
      && ui.rows >= 6 && ui.bands >= 6 && ui.poll && ui.sign && ui.sw <= ui.iw + 1,
    ui);
  await page.shot("_dev/shots/apprdoc-desk.png");
  await page.eval(`(function(){var b=document.querySelector('.apd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var st=document.querySelector('.apd-stamp'),sg=document.querySelector('.apd-sign'),pp=document.querySelector('.apd-paper');
    var r1=st?st.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var txt=sg?sg.textContent:"";
    return {stamp:!!st,sign:!!sg,inside:!!inside,hasWho:txt.indexOf("考核组组长")>=0,hasDate:txt.indexOf("年12月")>=0};
  })()`);
  chk("UI 落款（组长/成员/日期）与考核组印章都在位，印章落在纸张范围内",
    foot.stamp && foot.sign && foot.inside && foot.hasWho && foot.hasDate, foot);
  await page.shot("_dev/shots/apprdoc-bottom.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    var a=document.querySelector('.apd-modal'),p=document.querySelector('.apd-paper');
    var t=a?a.textContent:"";
    return {has:!!a,paper:!!p,secs:t.indexOf("组织评语")>=0&&t.indexOf("主要实绩")>=0,
      bands:document.querySelectorAll('.apd-band').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：登记表完整、分项与评语都在位、无横向溢出",
    m390.has && m390.paper && m390.secs && m390.bands >= 6 && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/apprdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  await page.eval("closeAppDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.apdoc'),rep:!!document.querySelector('.modal'),
      side:trSideHtml().indexOf("考核登记表")>=0};
  })()`);
  chk("UI 关闭登记表回到年报；近况栏能回看已落档的那一张",
    back.doc === false && back.rep === true && back.side === true, back);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("APPDOC FAILED " + bad) : "APPDOC ALL OK");
  return true;
}