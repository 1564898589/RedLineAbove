// 0.47.0 请示与批复：办文时递上去的请示，次月上级批复回来，有来有往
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

  // 摆一份真底账：区长任上，9 月，债务吃紧、财政偏弱
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=9;G.tenure=2;
    G.stats.achievement=70;G.stats.integrity=70;G.stats.trust=70;G.stats.popularity=70;G.stats.peers=65;
    G.local.economy=60;G.local.finance=42;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=50;G.local.sentiment=55;G.local.debt=78;
    G.facts=[];
    G.admin.tally={opened:40,closed:35,real:30,half:3,empty:2,overdue:0,tasks:3};
    G.admin.issues=[{no:1,t:"重点项目用地卡壳",track:"drc",stage:"inst"}];
    G.askDocs=[];
    var k=HX.askdoc.kindOf();
    var a=HX.askdoc.docFor(), b=HX.askdoc.docFor();
    var j=JSON.stringify(a);
    return {kind:k,id:a.id,ay:a.ay,month:a.month,kindName:a.kindName,
      from:a.ask.from,to:a.ask.to,toShort:a.ask.toShort,no:a.ask.no,title:a.ask.title,
      date:a.ask.date,signer:a.ask.signer,matters:a.ask.matters,opening:a.ask.opening,closing:a.ask.closing,
      stamp:a.ask.sign.stamp,signOrg:a.ask.sign.org,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0};
  })()`);
  const pad = n => (n < 10 ? "0" : "") + n;
  chk("DOC 请示（资金支持）：文种与编号 qs年-月、红头岭山区人民政府、主送临澜市人民政府、文号「岭山府请〔年〕第 9 号」、标题与签发人、落款随单位",
    prep.kind === "fund" && prep.kindName === "资金支持"
      && prep.id === "qs" + prep.ay + "-" + pad(prep.month) && prep.month === 9
      && prep.from === "岭山区人民政府" && prep.to === "临澜市人民政府" && prep.toShort === "市政府"
      && prep.no === "岭山府请〔" + prep.ay + "〕第 9 号"
      && prep.title === "关于请求给予全区财政支持的请示"
      && prep.date === prep.ay + "年9月" && prep.signer === "林秋白"
      && prep.opening.indexOf("请示") >= 0 && prep.closing === "妥否，请批示。"
      && prep.stamp === "区政府" && prep.signOrg === prep.from, prep);

  chk("DOC 请示事项取真账：债务 78、财政 42、转移支付与债务化解入文；重放逐字一致、无函数（可存档）",
    prep.matters.some(s => s.indexOf("78") >= 0 && s.indexOf("42") >= 0)
      && prep.matters.some(s => s.indexOf("转移支付") >= 0 && s.indexOf("债务化解") >= 0)
      && prep.same === true && prep.hasFn === false, { matters: prep.matters, same: prep.same });

  // 请示三种来源：隐患 / 资金 / 跨部门协调；平稳时无所请
  const kinds = await page.eval(`(function(){
    var r={};
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    r.hzKind=HX.askdoc.kindOf();
    var hz=HX.askdoc.docFor();
    r.hzTitle=hz.ask.title;r.hzMatters=hz.ask.matters;
    G.facts=[];
    G.local.debt=40;G.local.finance=62;
    G.admin.issues=[{no:2,t:"招商承诺兑现不到位",track:"social",stage:"inst"}];
    r.coKind=HX.askdoc.kindOf();
    var co=HX.askdoc.docFor();
    r.coTitle=co.ask.title;r.coMatters=co.ask.matters;
    G.admin.issues=[];
    r.cleanKind=HX.askdoc.kindOf();
    r.cleanDoc=HX.askdoc.docFor();
    return r;
  })()`);
  chk("KIND 请示来源随真状态：重大隐患→风险处置（标题写风险隐患、点名隐患）；财政平稳+跨部门在办件→跨部门协调（点名事项）；平稳无困难→无所请",
    kinds.hzKind === "hazard" && kinds.hzTitle === "关于请求支持处置重大风险隐患的请示"
      && kinds.hzMatters.some(s => s.indexOf("防汛堤段隐患") >= 0)
      && kinds.coKind === "coord" && kinds.coTitle === "关于请求协调解决跨部门事项的请示"
      && kinds.coMatters.some(s => s.indexOf("招商承诺兑现不到位") >= 0)
      && kinds.cleanKind === "" && kinds.cleanDoc === null, kinds);

  // 批复：同意 / 不同意 / 债务警戒线 / 隐患 / 协调，各带真后果
  const rep = await page.eval(`(function(){
    function setup(o){
      G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";G.year=2;G.month=9;
      G.stats.achievement=o.ach;G.stats.integrity=o.integ;G.stats.trust=o.trust;G.stats.popularity=70;G.stats.peers=o.peers;
      G.local.economy=60;G.local.finance=o.fin;G.local.livelihood=59;G.local.environment=61;
      G.local.safety=o.safety;G.local.petition=o.petition;G.local.sentiment=55;G.local.debt=o.debt;
      G.facts=o.facts||[];
      G.admin.issues=o.issues||[];
      G.askDocs=[];G.log=[];
    }
    var out={};
    // 1) 资金支持 高分 → 同意，财政+6 债务-4 信任+1
    setup({ach:70,integ:70,trust:70,peers:65,fin:42,safety:66,petition:50,debt:78});
    var r1=HX.askdoc.docFor();G.askDocs=[r1];
    G.month=10;
    var f1=G.local.finance,d1=G.local.debt,t1=G.stats.trust;
    out.n1=HX.askdoc.resolve();
    out.r1={reply:!!r1.reply,dec:r1.reply.decision,decName:r1.reply.decisionName,from:r1.reply.from,to:r1.reply.to,
      no:r1.reply.no,title:r1.reply.title,date:r1.reply.date,opening:r1.reply.opening,items:r1.reply.items,
      closing:r1.reply.closing,stamp:r1.reply.sign.stamp,signOrg:r1.reply.sign.org,
      dfin:G.local.finance-f1,ddebt:G.local.debt-d1,dtrust:G.stats.trust-t1,
      log:G.log.length?G.log[0].text:"",hasFn:JSON.stringify(r1).indexOf("function")>=0};
    // 2) 资金支持 低分 → 不同意，信任-1 财政不动
    setup({ach:30,integ:40,trust:30,peers:30,fin:42,safety:66,petition:50,debt:78});
    var r2=HX.askdoc.docFor();G.askDocs=[r2];G.month=10;
    var f2=G.local.finance,t2=G.stats.trust;
    HX.askdoc.resolve();
    out.r2={dec:r2.reply.decision,dfin:G.local.finance-f2,dtrust:G.stats.trust-t2};
    // 3) 债务≥90 高分也只能原则同意
    setup({ach:85,integ:80,trust:80,peers:70,fin:40,safety:66,petition:50,debt:92});
    var r3=HX.askdoc.docFor();G.askDocs=[r3];G.month=10;
    HX.askdoc.resolve();
    out.r3={dec:r3.reply.decision};
    // 4) 隐患 高分 → 同意，安全+4 信访-3 信任+1
    setup({ach:70,integ:70,trust:70,peers:65,fin:60,safety:60,petition:55,debt:40,
      facts:[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}]});
    var r4=HX.askdoc.docFor();G.askDocs=[r4];G.month=10;
    var s4=G.local.safety,p4=G.local.petition;
    HX.askdoc.resolve();
    out.r4={kind:r4.kind,dec:r4.reply.decision,dsafety:G.local.safety-s4,dpet:G.local.petition-p4};
    // 5) 跨部门协调 同僚够硬 → 同意，同僚+3 政绩+2 信任+1
    setup({ach:55,integ:70,trust:55,peers:65,fin:62,safety:66,petition:50,debt:40,
      issues:[{no:2,t:"招商承诺兑现不到位",track:"social",stage:"inst"}]});
    var r5=HX.askdoc.docFor();G.askDocs=[r5];G.month=10;
    var pe5=G.stats.peers,ach5=G.stats.achievement;
    HX.askdoc.resolve();
    out.r5={kind:r5.kind,dec:r5.reply.decision,dpeers:G.stats.peers-pe5,dach:G.stats.achievement-ach5};
    return out;
  })()`);
  chk("DOC 批复（资金·同意）：红头临澜市人民政府、主送岭山区人民政府、文号「临澜复〔年〕第 10 号」、标题与开头引来文标题文号、三条批复意见、此复、落款市政府章，财政+3 债务-2，记批复日志",
    rep.n1 === 1 && rep.r1.reply && rep.r1.dec === "approved" && rep.r1.decName === "同意"
      && rep.r1.from === "临澜市人民政府" && rep.r1.to === "岭山区人民政府"
      && rep.r1.no === "临澜复〔2001〕第 10 号" && rep.r1.title === "关于请求给予全区财政支持的批复"
      && rep.r1.date === "2001年10月"
      && rep.r1.opening.indexOf("关于请求给予全区财政支持的请示") >= 0 && rep.r1.opening.indexOf("岭山府请〔2001〕第 9 号") >= 0
      && rep.r1.items.length === 3 && rep.r1.items[0].indexOf("同意") >= 0
      && rep.r1.closing === "此复。" && rep.r1.stamp === "市政府" && rep.r1.signOrg === "临澜市人民政府"
      && rep.r1.dfin === 3 && rep.r1.ddebt === -2 && rep.r1.dtrust === 0
      && rep.r1.log.indexOf("批复") >= 0 && rep.r1.log.indexOf("同意") >= 0
      && rep.r1.hasFn === false, rep);

  chk("DOC 批复随真账分档：低分资金→不同意且财政不动、信任-1；债务≥90 高分也只原则同意；隐患同意（安全+2 信访-1）；跨部门协调同意（同僚+2 政绩+1）",
    rep.r2.dec === "rejected" && rep.r2.dfin === 0 && rep.r2.dtrust === -1
      && rep.r3.dec === "partial"
      && rep.r4.kind === "hazard" && rep.r4.dec === "approved" && rep.r4.dsafety === 2 && rep.r4.dpet === -1
      && rep.r5.kind === "coord" && rep.r5.dec === "approved" && rep.r5.dpeers === 2 && rep.r5.dach === 1,
    { r2: rep.r2, r3: rep.r3, r4: rep.r4, r5: rep.r5 });

  // 单位名随层级
  const orgs = await page.eval(`(function(){
    var save=G.rank;G.dept="drc";
    var out=[2,4,6,8,10].map(function(r){
      G.rank=r;G.month=3;
      var d=HX.askdoc.docFor({kind:"fund"});
      return {from:d.ask.from,to:d.ask.to,no:d.ask.no,stamp:d.ask.sign.stamp};
    });
    G.rank=save;G.month=9;
    return out;
  })()`);
  chk("ORG 请示红头与主送随层级：镇→区政府/县政府、区县→市政府、市→省政府、省→国务院、部委→党中央，文号各用本级简称",
    /人民政府$/.test(orgs[0].from) && /^岭山区人民政府$/.test(orgs[0].to) && orgs[0].no.indexOf("请〔") > 0
      && orgs[1].from === "岭山区人民政府" && orgs[1].to === "临澜市人民政府" && orgs[1].no.indexOf("岭山府请〔") === 0
      && orgs[2].from === "临澜市人民政府" && orgs[2].to === "东澜省人民政府"
      && orgs[3].from === "东澜省人民政府" && orgs[3].to === "国务院"
      && orgs[4].from === "发展改革部" && orgs[4].to === "党中央" && orgs[4].no.indexOf("发展改革部请〔") === 0, orgs);

  // 界面：摆两件（一件待批、一件已批）
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";G.year=2;G.month=9;G.queue=[];G.screen=null;
    G.stats.achievement=70;G.stats.integrity=70;G.stats.trust=70;G.stats.popularity=70;G.stats.peers=65;
    G.local.economy=60;G.local.finance=42;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=50;G.local.sentiment=55;G.local.debt=78;
    G.facts=[];G.admin.issues=[{no:1,t:"重点项目用地卡壳",track:"drc",stage:"inst"}];
    G.askDocs=[];
    var d1=HX.askdoc.docFor();G.askDocs.push(d1);
    G.month=10;HX.askdoc.resolve();
    G.local.debt=78;G.local.finance=42;
    var d2=HX.askdoc.docFor();G.askDocs.push(d2);
    G.month=9;
    openAskDoc(d1.id);render();
    return {id1:d1.id,id2:d2.id,askTitle:d1.ask.title,replyTitle:d1.reply.title,replyNo:d1.reply.no};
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
      secs:["一、来文事项","二、批复意见"].filter(function(x){return t.indexOf(x)>=0;}).length,
      lis:document.querySelectorAll('.lvd-modal .lvd-li').length,
      kind:t.indexOf("批复")>=0,
      dec:t.indexOf("同意")>=0,
      closing:t.indexOf("此复")>=0,
      amount:t.indexOf("78")>=0&&t.indexOf("42")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 已批复整页：红头临澜市人民政府+文号+标题「批复」、六格信息栏、来文事项与批复意见两段、同意与此复入文、来文数字在里面、印章在位，桌面无溢出",
    ui.has && ui.paper && ui.red === "临澜市人民政府" && ui.no === ui0.replyNo
      && ui.title === ui0.replyTitle && ui.cells === 6 && ui.secs === 2 && ui.lis >= 5
      && ui.kind && ui.dec && ui.closing && ui.amount && ui.stamp
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/askdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),hasOrg:t.indexOf("临澜市人民政府")>=0};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内，落款写上级机关全称与日期",
    foot.sign && foot.inside && foot.hasDate && foot.hasOrg, foot);
  await page.shot("_dev/shots/askdoc-bottom.png");

  // 前后翻 + 待批页
  const nav = await page.eval(`(function(){
    var n1=(document.querySelector('.lvd-no')||{}).textContent||"";
    askDocStep(1);
    var n2=(document.querySelector('.lvd-no')||{}).textContent||"";
    var t2=(document.querySelector('.lvd-title')||{}).textContent||"";
    var red=(document.querySelector('.lvd-red')||{}).textContent||"";
    var body=document.querySelector('.lvd-modal').textContent;
    askDocStep(-1);
    var n3=(document.querySelector('.lvd-no')||{}).textContent||"";
    return {n1:n1,n2:n2,n3:n3,t2:t2,red:red,pending:body.indexOf("上级尚未批复")>=0&&body.indexOf("请示事项")>=0,back:n1===n3};
  })()`);
  chk("UI 两件请示批复可上一件 / 下一件翻：翻到待批那件显示请示红头、请示事项与「上级尚未批复」，翻回来还是那件批复",
    nav.n1 !== nav.n2 && nav.n2.indexOf("请〔") > 0 && nav.red === "岭山区人民政府"
      && nav.t2.indexOf("财政支持的请示") > 0 && nav.pending && nav.back, nav);

  await page.eval("closeAskDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){return {doc:!!document.querySelector('.lvd-modal')};})()`);
  chk("UI 关闭请示批复回到游戏屏", back.doc === false, back);

  // 近况栏
  const side = await page.eval(`(function(){
    G.queue=[];render();
    var s=trSideHtml();
    return {has:s.indexOf("请示批复")>=0,yr:s.indexOf("2001年10月 待批复")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「请示批复 · 年+月 已批复/待批复」回看链接且无脏字", side.has && side.yr && side.bad === false, side);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  const m390 = await page.eval(`(function(){
    openAskDoc(G.askDocs[0].id);
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:t.indexOf("一、来文事项")>=0&&t.indexOf("二、批复意见")>=0,
      org:t.indexOf("临澜市人民政府")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：批复整页完整、六格信息栏与两段在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("批复") > 0
      && m390.cells === 6 && m390.secs && m390.org && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/askdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeAskDoc()");
  await sleep(200);

  // 真实沙箱：9 月处理日常递一件 → 同月不重复 → 翻月自动批复并落地 → 10 月再递一件
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      maybeSlotEvent=function(){};
      afterActionRecord=function(){return false;};
      G.rank=4;G.track="drc";G.pcName="林秋白";
      G.year=2;G.month=9;G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      G.askDocs=[];
      G.stats.trust=70;G.stats.achievement=70;G.stats.integrity=70;G.stats.peers=65;
      G.local.debt=78;G.local.finance=42;G.local.safety=66;G.local.petition=50;
      G.facts=[];G.admin={tally:{opened:40,closed:35,real:30,half:3,empty:2,overdue:0,tasks:3},
        issues:[{no:1,t:"重点项目用地卡壳",track:"drc",stage:"inst"}]};
      var ay=absYear();
      perform("desk");
      if(!Array.isArray(G.askDocs)||G.askDocs.length!==1)return "办文后没递出请示:"+(G.askDocs&&G.askDocs.length);
      var r=G.askDocs[0];
      if(r.id!=="qs"+ay+"-09")return "编号与年月对不上:"+r.id;
      if(r.kind!=="fund")return "请示来源不对:"+r.kind;
      if(!r.ask.from||!r.ask.to||!r.ask.title||r.ask.no.indexOf("请〔")<0)return "请示机关/标题/文号缺失";
      if(r.reply)return "还没翻月就批复了";
      if(JSON.stringify(r).indexOf("function")>=0)return "刚落档就混进函数";
      // 同月再办文：不重复递
      G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("desk");
      if(G.askDocs.length!==1)return "同月重复递请示:"+G.askDocs.length;
      // 翻月：上级批复回来
      var f0=G.local.finance,d0=G.local.debt;
      G.queue=[];G.screen=null;
      advanceMonth();
      if(G.month!==10)return "翻月没到 10 月:"+G.month;
      var r2=G.askDocs[0];
      if(!r2.reply)return "翻月后没批复";
      if(r2.reply.no!=="临澜复〔"+ay+"〕第 10 号")return "批复文号不对:"+r2.reply.no;
      if(r2.reply.title.indexOf("批复")<0)return "批复标题缺失";
      if(r2.reply.decision!=="approved")return "高分申请没获同意:"+r2.reply.decision;
      if(G.local.finance<=f0)return "批复落地没动财政";
      if(G.local.debt>=d0)return "批复落地没动债务";
      if(JSON.stringify(r2).indexOf("function")>=0)return "批复后混进函数";
      if(!G.log.some(function(x){return x&&x.text&&x.text.indexOf("批复")>=0;}))return "批复没记日志";
      // 10 月再办文：新递一件
      G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      perform("desk");
      if(G.askDocs.length!==2)return "10 月没递新请示:"+G.askDocs.length;
      if(G.askDocs[1].id!=="qs"+ay+"-10")return "第二件编号不对:"+G.askDocs[1].id;
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演：处理日常按真困难递请示、同月不重复、翻月自动批复并落地财政债务与日志、下月再递一件，全程可序列化",
    run === 1, run);

  // 平稳时候办文不递请示
  const calm = await page.eval(`(function(){
    return simSandbox(function(){
      simDrainUi();
      G.rank=4;G.track="drc";G.year=2;G.month=9;G.energy=90;G.queue=[];G.screen=null;G.sched.cur=0;
      G.askDocs=[];
      G.local.debt=35;G.local.finance=66;G.facts=[];
      G.admin={tally:{opened:10,closed:10,real:9,half:0,empty:0,overdue:0,tasks:1},issues:[]};
      perform("desk");
      return G.askDocs.length;
    });
  })()`);
  chk("ARCH 平稳状态办文不递请示（没有困难就不必往上要）", calm === 0, calm);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.askDocs;
    backfillSave();
    var ok=Array.isArray(G.askDocs)&&G.askDocs.length===0;
    var opened=true;
    try{opened=HX.askdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("请示批复")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 askDocs 补空表；没有请示批复时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("ASKDOC FAILED " + bad) : "ASKDOC ALL OK");
  return true;
}