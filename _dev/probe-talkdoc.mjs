// 0.40.0 领导谈话记录：任前谈话 / 诫勉谈话 / 提醒谈话三种，读真账成文、落档、回看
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

  // 摆一份真状态：县长任上、年终前，隐患一处、批办台账在、有直接领导
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.year=2;G.month=12;G.tenure=3;
    G.stats.achievement=78;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=63;
    G.local.economy=64;G.local.finance=52;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=58;G.local.sentiment=44;G.local.debt=62;
    G.hidden.discipline=10;G.hidden.audit=12;G.expose.heat=15;
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:0,tasks:10};
    G.npc.boss={name:"周克明",role:"市委副书记",trait:""};
    G.talkDocs=[];G.queue=[];G.screen=null;
    var to=titleOf(5);
    var a=HX.talkdoc.docFor({kind:"pre",targetRank:5,toTitle:to});
    var b=HX.talkdoc.docFor({kind:"pre",targetRank:5,toTitle:to});
    var j=JSON.stringify(a);
    var t0=a.body[0].text, t1=a.body[1].text, t2=a.body[2].text, t4=a.body[4].text, m=a.body[5];
    return {ay:a.ay,id:a.id,kind:a.kind,kindName:a.kindName,title:a.title,org:a.org,place:a.place,
      talker:a.talker.name,trole:a.talker.role,rec:a.recorder,
      tn:a.target.name,tp:a.target.post,tu:a.target.unit,
      toTitle:a.toTitle,wantTo:to,fromPost:a.fromPost,wantFrom:titleOf(4),
      date:a.date,ayOk:a.date.indexOf(a.ay+"年12月")>=0,
      lines:a.body.length,whoM:m?m.who:"",mText:m?m.text:"",
      t0:t0,t1:t1,t2:t2,t4:t4,
      appr:a.appr,rating:a.rating,sign:a.sign,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,
      orgOk:/组织部$/.test(a.org),placeOk:a.place===a.org+"谈话室",
      idOk:a.id==="tk"+a.ay+"-pre"};
  })()`);
  chk("PRE 任前谈话表头：编号 tk年-pre、标题「任前谈话记录」、机关随新任层级、谈话人取直接领导、记录人与双方身份齐全",
    prep.idOk && prep.kind === "pre" && prep.kindName === "任前谈话" && prep.title === "任前谈话记录"
      && prep.orgOk && prep.placeOk && prep.ayOk
      && prep.talker === "周克明" && prep.trole === "市委副书记" && prep.rec
      && prep.tn === "林秋白" && prep.tp === prep.fromPost && prep.tu
      && prep.toTitle === prep.wantTo && prep.fromPost === prep.wantFrom
      && prep.sign.talker === "周克明" && prep.sign.target === "林秋白" && prep.sign.date === prep.date,
    { id: prep.id, title: prep.title, org: prep.org, talker: prep.talker, rec: prep.rec, from: prep.fromPost, to: prep.toTitle });
  chk("PRE 内容读真账：正文点明拟任职务与主责方向、带年度考核分与办件台账、表态是本人说的",
    prep.lines === 6 && prep.t0.indexOf("拟提任你为" + prep.wantTo) >= 0
      && prep.t1.indexOf(String(prep.appr)) >= 0 && prep.t1.indexOf(prep.rating) >= 0
      && prep.t1.indexOf("120") >= 0 && prep.t1.indexOf("110") >= 0
      && prep.t2.indexOf("主责") >= 0 && prep.t2.indexOf("请示汇报") >= 0
      && prep.whoM === "m" && prep.mText.indexOf(prep.wantTo) >= 0,
    { lines: prep.lines, t0: prep.t0, t1: prep.t1, t2: prep.t2, m: prep.mText });
  chk("PRE 同一输入重放逐字一致，记录里没有函数（可存档）", prep.same === true && prep.hasFn === false, { same: prep.same, hasFn: prep.hasFn });

  // 诫勉谈话：读评级与最弱项、隐患、整改时限；态度随廉洁状态变
  const warn = await page.eval(`(function(){
    var a=HX.talkdoc.docFor({kind:"warn",appr:48,rating:"基本称职"});
    var b=HX.talkdoc.docFor({kind:"warn",appr:48,rating:"基本称职"});
    var j=JSON.stringify(a);
    var keep=G.stats.integrity;
    G.stats.integrity=40;
    var c=HX.talkdoc.docFor({kind:"warn",appr:48,rating:"基本称职"});
    G.stats.integrity=keep;
    return {id:a.id,kindName:a.kindName,title:a.title,org:a.org,
      b0:a.body[0].text,b1:a.body[1].text,b2:a.body[2].text,b3:a.body[3].text,b4:a.body[4].text,
      lines:a.body.length,same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0,
      altResp:c.body[3].text,respDiff:c.body[3].text!==a.body[3].text};
  })()`);
  chk("WARN 诫勉谈话：写清考核定为「基本称职」48 分，问题点到债务压力与未销号隐患，限期 3 个月书面报组织部，本人照单认领",
    warn.id.slice(-5) === "-warn" && warn.kindName === "诫勉谈话" && warn.title === "诫勉谈话记录"
      && /组织部$/.test(warn.org) && warn.lines === 5
      && warn.b0.indexOf("基本称职") >= 0 && warn.b0.indexOf("48") >= 0 && warn.b0.indexOf("诫勉谈话") >= 0
      && warn.b1.indexOf("债务压力") >= 0 && warn.b1.indexOf("防汛堤段隐患") >= 0
      && warn.b2.indexOf("3 个月") >= 0 && warn.b2.indexOf("书面报") >= 0
      && warn.b3.indexOf("照单认领") >= 0 && warn.b4.indexOf("还要再谈") >= 0,
    { title: warn.title, b0: warn.b0, b1: warn.b1, b2: warn.b2, b3: warn.b3 });
  chk("WARN 本人态度随廉洁状态变（廉洁低于 50 时换口径），重放逐字一致、无函数",
    warn.respDiff && warn.altResp.indexOf("该退的退") >= 0 && warn.same && warn.hasFn === false,
    { alt: warn.altResp, same: warn.same });

  // 提醒谈话：风险抬头但考核是称职时，逐条点苗头
  const remind = await page.eval(`(function(){
    var a=HX.talkdoc.docFor({kind:"remind",appr:74,rating:"称职"});
    var b=HX.talkdoc.docFor({kind:"remind",appr:74,rating:"称职"});
    var j=JSON.stringify(a);
    var keep=G.hidden.discipline;G.hidden.discipline=52;
    var c=HX.talkdoc.docFor({kind:"remind",appr:74,rating:"称职"});
    G.hidden.discipline=keep;
    return {id:a.id,kindName:a.kindName,title:a.title,lines:a.body.length,
      b0:a.body[0].text,b1:a.body[1].text,b2:a.body[2].text,b3:a.body[3].text,
      withDisc:c.body[1].text,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0};
  })()`);
  chk("REMIND 提醒谈话：考核称职但隐患与短板在，逐条提（一）（二）（三）；纪律风险抬高时把纪律那一项点出来",
    remind.id.slice(-7) === "-remind" && remind.kindName === "提醒谈话" && remind.title === "提醒谈话记录"
      && remind.lines === 5
      && remind.b0.indexOf("称职") >= 0 && remind.b0.indexOf("74") >= 0
      && remind.b1.indexOf("（一）") >= 0 && remind.b1.indexOf("防汛堤段隐患") >= 0 && remind.b1.indexOf("（二）") >= 0
      && remind.b2.indexOf("提醒不是不信任") >= 0 && remind.b3.indexOf("虚心接受") >= 0
      && remind.withDisc.indexOf("纪律风险这一项是 52") >= 0
      && remind.same && remind.hasFn === false,
    { title: remind.title, b1: remind.b1, withDisc: remind.withDisc });

  // 提拔：任前谈话在改职级之前落档，内容与落档前算的一致，任命仪式第二段能翻到
  const pr = await page.eval(`(function(){
    G.rank=3;G.year=2;G.month=11;G.queue=[];G.screen=null;G.talkDocs=[];G.leaveDocs=[];
    var want=HX.talkdoc.docFor({kind:"pre",targetRank:4,toTitle:titleOf(4)});
    var oldPost=titleOf(3),newPost=titleOf(4);
    G.autoPick=false;
    promote({});
    var list=G.talkDocs||[];
    var d=list[list.length-1];
    var head=G.queue[0];
    return {n:list.length,rank:G.rank,hasCer:!!(head&&head.ceremony),
      same:d?JSON.stringify(d)===JSON.stringify(want):false,
      kind:d?d.kind:"",fromPost:d?d.fromPost:"",toTitle:d?d.toTitle:"",
      oldPost:oldPost,newPost:newPost,
      noFn:d?JSON.stringify(d).indexOf("function")<0:false,
      bodyTo:d?d.body[0].text.indexOf("拟提任你为"+newPost)>=0:false};
  })()`);
  chk("ARCH 提拔：任前谈话先于改职级落档（原职/新职/内容对得上、与落档前逐字一致），任命队列头部带仪式",
    pr.n === 1 && pr.rank === 4 && pr.hasCer && pr.same && pr.kind === "pre"
      && pr.fromPost === pr.oldPost && pr.toTitle === pr.newPost && pr.noFn && pr.bodyTo, pr);

  // 界面：任命仪式第二段出现「任前谈话记录」入口 → 整页
  await page.eval(`(function(){render();return true;})()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(350);
  const cerBtn = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("任前谈话记录")>=0;});
    var t=document.body.textContent;
    return {has:!!b.length,sec2:t.indexOf("阶段二")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 任命仪式第二段出现「任前谈话记录」入口，桌面无横向溢出",
    cerBtn.has && cerBtn.sec2 && cerBtn.sw <= cerBtn.iw + 1, cerBtn);

  await page.eval(`openTalkDoc('__last')`);
  await page.waitFor("document.querySelector('.tkd-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.tkd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.tkd-title')||{}).textContent||"",
      kicker:(document.querySelector('.tkd-kicker')||{}).textContent||"",
      sub:(document.querySelector('.tkd-sub')||{}).textContent||"",
      cells:document.querySelectorAll('.tkd-modal .lvd-cell').length,
      lines:document.querySelectorAll('.tkd-modal .tkd-line').length,
      me:document.querySelectorAll('.tkd-modal .tkd-me').length,
      signs:document.querySelectorAll('.tkd-modal .tkd-sl').length,
      secs:t.indexOf("谈话内容")>=0,
      who:t.indexOf("谈话人")>=0&&t.indexOf("谈话对象")>=0&&t.indexOf("记录人")>=0,
      zhou:t.indexOf("周克明")>=0,name:t.indexOf("林秋白")>=0,
      promise:t.indexOf("拟提任你为")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 谈话记录整页：标题「任前谈话记录」+机关+时间地点、八格信息栏、对白行与本人行、三方签字位齐全，桌面无溢出",
    ui.has && ui.paper && ui.title === "任前谈话记录" && /组织部/.test(ui.kicker)
      && ui.sub.indexOf("谈话室") >= 0 && ui.cells >= 8 && ui.lines === 6 && ui.me === 1
      && ui.signs === 3 && ui.secs && ui.who && ui.zhou && ui.name && ui.promise
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/talkdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.tkd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.tkd-modal .lvd-sign'),pp=document.querySelector('.tkd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t)};
  })()`);
  chk("UI 落款日期在位且落在纸张范围内", foot.sign && foot.inside && foot.hasDate, foot);
  await page.shot("_dev/shots/talkdoc-bottom.png");

  await page.eval("closeTalkDoc()");
  await sleep(250);
  const back = await page.eval(`(function(){
    var t=document.body.textContent;
    return {doc:!!document.querySelector('.tkd-modal'),cer:t.indexOf("阶段一")>=0&&t.indexOf("阶段二")>=0};
  })()`);
  chk("UI 关闭谈话记录仍停在任命仪式上", back.doc === false && back.cer, back);

  // 沙箱 1：真实推演一个考核落到「基本称职」及以下的年份 → 年报带诫勉谈话 → 确认落档
  const runWarn = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      G.talkDocs=[];G.queue=[];
      G.stats.achievement=10;G.stats.integrity=45;G.stats.trust=25;G.stats.popularity=30;G.stats.peers=30;
      Object.keys(G.local).forEach(function(k){G.local[k]=20;});
      G.hidden.discipline=0;G.hidden.audit=0;G.facts=[];G.expose.heat=0;
      G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
      var qi=-1;
      for(var q=0;q<G.queue.length;q++)if(G.queue[q]&&G.queue[q].yearReport){qi=q;break;}
      if(qi<0)return "没有年报";
      var head=G.queue[qi],tk=head.talkDoc;
      if(!tk)return "考核 "+head.appr+"（"+head.decision.rating+"）的年报没带谈话记录";
      if(tk.kind!=="warn")return "低考核年份应当是诫勉谈话，实际 "+tk.kind+" / "+head.decision.rating;
      if(tk.appr!==head.appr)return "谈话里的考核分与年报不一致";
      if(tk.body[0].text.indexOf(head.decision.rating)<0)return "谈话没写考核等次";
      var live=JSON.stringify(tk);
      G.queue=G.queue.slice(qi);
      var n0=(G.talkDocs||[]).length;
      confirmYear();
      if(!Array.isArray(G.talkDocs)||G.talkDocs.length!==n0+1)return "确认后没落档:"+(G.talkDocs?G.talkDocs.length:"none");
      var last=G.talkDocs[G.talkDocs.length-1];
      if(last.id!==tk.id)return "落档不是这一年这一份";
      if(JSON.stringify(last)!==live)return "落档内容与年报上不一致";
      if(JSON.stringify(last).indexOf("function")>=0)return "落档里混进了函数";
      if(!(last.body&&last.body.length>=4))return "谈话内容缺";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱低考核年份：年报带诫勉谈话、等次写进谈话、确认后落档与年报逐字一致且无函数",
    runWarn === 1, runWarn);

  // 沙箱 2：考核称职但纪律风险抬头 → 年报带提醒谈话 → 确认落档
  const runRemind = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      G.talkDocs=[];G.queue=[];
      G.tenure=0;G.age=61;
      G.stats.achievement=96;G.stats.integrity=88;G.stats.trust=86;G.stats.popularity=82;G.stats.peers=78;
      G.local.economy=74;G.local.finance=70;G.local.livelihood=70;G.local.environment=66;
      G.local.safety=68;G.local.petition=10;G.local.sentiment=12;G.local.debt=12;
      G.hidden.discipline=46;G.hidden.audit=10;G.facts=[];G.expose.heat=10;
      G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
      var qi=-1;
      for(var q=0;q<G.queue.length;q++)if(G.queue[q]&&G.queue[q].yearReport){qi=q;break;}
      if(qi<0)return "没有年报";
      var head=G.queue[qi],tk=head.talkDoc;
      if(head.decision.rating==="基本称职"||head.decision.rating==="不称职")
        return "这一局本意是称职以上，实际考核 "+head.appr+"（"+head.decision.rating+"）";
      if(!tk)return "纪律风险 46 的年报没带谈话记录（考核 "+head.appr+" "+head.decision.rating+"）";
      if(tk.kind!=="remind")return "应当是提醒谈话，实际 "+tk.kind;
      if(tk.body[1].text.indexOf("纪律风险")<0)return "提醒内容没点纪律风险:"+tk.body[1].text;
      var live=JSON.stringify(tk);
      G.queue=G.queue.slice(qi);
      var n0=(G.talkDocs||[]).length;
      confirmYear();
      var list=G.talkDocs||[];
      if(list.length!==n0+1)return "确认后没落档（含晋升落档）:"+list.length+"/"+n0;
      var found=null;list.forEach(function(x){if(x&&x.id===tk.id)found=x;});
      if(!found)return "落档里找不到这一份提醒谈话";
      if(JSON.stringify(found)!==live)return "落档内容不一致";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱纪律风险年份：考核称职但年报带提醒谈话、点出纪律风险、确认后落档一致",
    runRemind === 1, runRemind);

  // 界面：年报上的诫勉谈话入口与整页、档案前后翻
  /* 沙箱里死过一局会把 hash 留在 #/scene（沙箱不收 hash），回到玩家这局先拨回 #/game */
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.rank=4;G.year=2;G.month=1;G.queue=[];G.screen=null;G.talkDocs=[];
    var d0=HX.talkdoc.docFor({kind:"warn",appr:48,rating:"基本称职"});
    var d1=HX.talkdoc.docFor({kind:"remind",appr:74,rating:"称职"});
    G.talkDocs=[d0,d1];
    var live=HX.talkdoc.docFor({kind:"warn",appr:45,rating:"不称职"});
    G.queue=[{yearReport:true,reports:["这一年。"],appr:45,decision:{action:"stay",rating:"不称职"},apDoc:null,dutyDoc:null,talkDoc:live}];
    G.screen=null;render();
    return {liveId:live.id};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("谈话记录")>=0;});
    var m=document.querySelector('.modal');
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      modalHead:m?(m.querySelector('.card-h')||{}).textContent:"",modalLen:m?m.textContent.length:0,
      q:G.queue.map(function(x){return Object.keys(x).join(",");}),
      tkG:typeof _talkDoc!=="undefined"&&!!_talkDoc,br:typeof _briefKey!=="undefined"&&!!_briefKey,
      screen:G.screen};
  })()`);
  chk("UI 年报上出现「谈话记录 · 诫勉谈话」入口，桌面无横向溢出",
    yr.has && yr.html.indexOf("诫勉谈话") >= 0 && yr.sw <= yr.iw + 1, yr);

  await page.eval(`openTalkDoc('__live')`);
  await page.waitFor("document.querySelector('.tkd-modal')");
  await sleep(300);
  const uiW = await page.eval(`(function(){
    var m=document.querySelector('.tkd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.tkd-title')||{}).textContent||"",
      lines:document.querySelectorAll('.tkd-modal .tkd-line').length,
      cat:t.indexOf("不称职")>=0&&t.indexOf("45")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上打开诫勉谈话：标题与类别（不称职 45 分）对得上、对白行齐全、无溢出",
    uiW.has && uiW.paper && uiW.title === "诫勉谈话记录" && uiW.lines === 5 && uiW.cat && uiW.sw <= uiW.iw + 1, uiW);
  await page.shot("_dev/shots/talkdoc-warn-desk.png");

  // 档案里两份能前后翻
  const nav = await page.eval(`(function(){
    closeTalkDoc();
    openTalkDoc(G.talkDocs[0].id);
    var t1=(document.querySelector('.tkd-title')||{}).textContent||"";
    var b1=document.querySelectorAll('.tkd-modal button').length;
    talkDocStep(1);
    var t2=(document.querySelector('.tkd-title')||{}).textContent||"";
    talkDocStep(-1);
    var t3=(document.querySelector('.tkd-title')||{}).textContent||"";
    return {t1:t1,t2:t2,t3:t3,moved:t1!==t2,back:t1===t3,btn:b1};
  })()`);
  chk("UI 档案里两份谈话记录能前后翻，翻回来还是那一份",
    nav.moved && nav.back && nav.t1 === "诫勉谈话记录" && nav.t2 === "提醒谈话记录", nav);

  await page.eval(`openTalkDoc(G.talkDocs[1].id)`);
  await sleep(250);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.tkd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.tkd-title')||{}).textContent||"",
      lines:document.querySelectorAll('.tkd-modal .tkd-line').length,
      signs:document.querySelectorAll('.tkd-modal .tkd-sl').length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：谈话记录整页完整、对白与三方签字都在位、无横向溢出",
    m390.has && m390.paper && m390.title === "提醒谈话记录" && m390.lines === 5 && m390.signs === 3
      && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/talkdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeTalkDoc()");
  await sleep(200);

  // 近况栏
  const side = await page.eval(`(function(){
    var s=trSideHtml();
    return {has:s.indexOf("谈话记录")>=0,kind:s.indexOf("提醒谈话")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「谈话记录 · 最近一次」回看链接且无脏字", side.has && side.kind && side.bad === false, side);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];G.talkDocs=[];
    delete G.talkDocs;
    backfillSave();
    var ok=Array.isArray(G.talkDocs)&&G.talkDocs.length===0;
    var opened=true;
    try{opened=HX.talkdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("谈话记录")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 talkDocs 补空表；没有谈话记录时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("TALKDOC FAILED " + bad) : "TALKDOC ALL OK");
  return true;
}
