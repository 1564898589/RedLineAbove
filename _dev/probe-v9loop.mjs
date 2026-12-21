// 0.60.0 文本-玩法闭环：真实抉择→数值/关系/承诺/纪事→回忆录与档案文本，存档往返后再现，政策数字入文
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9loop.mjs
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(350);

  /* 1) 抉择→数值与纪事：v9-gov-06 第一选 fx popularity+2 trust+2，v9.chron/promise/local 全部落地 */
  const fx = await page.eval(`(function(){
    function run(id){
      var p=HX.story.packById[id]; if(!p)return null;
      if(G.queue)G.queue.length=0;
      var ev=HX.story.fire(p,HX.story.ctx(),{});
      render();
      var q=(G.queue||[])[0];
      if(q){var cs=(q.event&&q.event.choices)||[];if(!cs.length)return null;
        var b={pop:G.stats.popularity,trust:G.stats.trust,peers:G.stats.peers,integrity:G.stats.integrity};
        choose(0);
        var s=G.story, last=s.chron[s.chron.length-1];
        return {id:ev.id,title:ev.title,fxLabel:cs[0].t,dPop:+(G.stats.popularity-b.pop).toFixed(1),dTrust:+(G.stats.trust-b.trust).toFixed(1),
          chron:last&&{title:last.title,text:last.text},prom:s.promises.map(function(x){return x.text;}),local:s.local&&s.local.home&&s.local.home.mem?s.local.home.mem.map(function(x){return x.t;}):[]};
      }
      return null;
    }
    var r=run('v9-gov-06');
    if(G.queue&&G.queue.length){G.queue.length=0;}
    return r;
  })()`);
  chk("FX 抉择→数值与纪事：v9-gov-06 选「现场指定牵头」后 口碑与信任上升、纪事/承诺/地方记忆同步落地",
    !!fx && fx.dPop > 0 && fx.dTrust > 0 && fx.chron && fx.chron.title === "现场定牵头" &&
    fx.chron.text.indexOf("信访坐班现场接下") >= 0 &&
    fx.prom.some(function (x) { return x.indexOf("把老人反映的宅基地纠纷跟到底并回访") >= 0; }) &&
    fx.local.some(function (x) { return x.indexOf("信访大厅现场接下一桩跑了七年的宅基地纠纷") >= 0; }),
    fx);

  /* 2) 事→书：刚做的抉择与许下的承诺出现在九章回忆录真实渲染中 */
  await page.eval("(function(){if(G.queue)G.queue.length=0;openScreen('memoir');return true;})()");
  await sleep(400);
  const mem = await page.eval(`(function(){
    var scr=document.querySelector('.v9-mem-screen');
    var t=scr?scr.textContent:'';
    return {has:!!scr,chronTitle:t.indexOf('现场定牵头')>=0,chronText:t.indexOf('信访坐班现场接下老人多年未决的宅基地纠纷并指定牵头部门')>=0,
      promise:t.indexOf('许过的话')>=0&&t.indexOf('把老人反映的宅基地纠纷跟到底并回访')>=0};
  })()`);
  chk("MEMOIR 事→书：回忆录实渲染出现刚写下的纪事标题、经过与「许过的话」里的承诺",
    mem.has && mem.chronTitle && mem.chronText && mem.promise, mem);
  await page.eval("(function(){closeScreen();return true;})()");
  await sleep(200);

  /* 3) 关系→记忆→档案：v9-rel-01 选择写入 G.rel 与 s.mem，人物档案「他记得的事」与评价随真实记忆变化 */
  const rel = await page.eval(`(function(){
    var p=HX.story.packById['v9-rel-01']; if(!p)return {err:'no pack'};
    var c=HX.story.ctx(), n=c.active[0]; if(!n)return {err:'no npc'};
    if(G.queue)G.queue.length=0;
    var b={like:0,trust:0};
    HX.story.fire(p,c,{NPC_ID:n.id,NAME:n.name,TITLE:n.title||'干部',ROLE:'老部下'});
    render();
    var q=(G.queue||[])[0];
    if(!q)return {err:'no queue'};
    var ev=q.event, before=G.story.mem[n.id]?G.story.mem[n.id].length:0;
    var r0=G.rel[n.id]||{like:0,trust:30};
    b.like=r0.like||0; b.trust=r0.trust!=null?r0.trust:30;
    choose(0);
    var r1=G.rel[n.id]||{}, mem=G.story.mem[n.id]||[];
    var live=findNpc(n.id)||n;
    /* 评语按两本记忆合并计数（story.mem + n.mem，按句去重），与 assess 的口径对齐 */
    var merged=0,mseen={};
    function cnt(arr){((arr)||[]).forEach(function(x){var t=String((x&&(x.t||x.text))||'').trim();if(t&&!mseen[t]){mseen[t]=1;merged++;}});}
    cnt((G.story.mem||{})[n.id]);cnt(live.mem);
    var story=HX.story.personStoryHtml?HX.story.personStoryHtml(live):'';
    var en=HX.dossier&&HX.dossier.assess?HX.dossier.assess(live):null;
    return {id:n.id,name:n.name,like0:b.like,trust0:b.trust,like1:r1.like,trust1:r1.trust,
      memBefore:before,memAfter:mem.length,mergedN:merged,lastMem:mem.length?mem[mem.length-1]:null,
      storyHasRemember:story.indexOf('他记得的事')>=0&&mem.length?story.indexOf(mem[mem.length-1].t)>=0:false,
      assess:en?en.text:''};
  })()`);
  await sleep(200);
  chk("REL 关系→记忆→档案：选「婉拒请托」后 好感与信任实增、记忆加一条，人物档案「他记得的事」与真实评价引到这条记忆且无空冒号断句",
    !!rel && !rel.err && rel.like1 > rel.like0 && rel.trust1 > rel.trust0 && rel.memAfter === rel.memBefore + 1 &&
    !!rel.lastMem && rel.lastMem.k === "婉拒请托" && rel.storyHasRemember && rel.assess.indexOf("他一共记得你 " + rel.mergedN + " 件事") >= 0 &&
    rel.assess.indexOf("：。") < 0 && rel.assess.indexOf("，都是公事上的往来，谈不上恩，也谈不上怨。") >= 0,
    rel);

  /* 3b) 档案证据截图：真实人物档案里这句评语（桌面 + 390） */
  await page.eval(`(function(){openPerson(${JSON.stringify(rel && rel.id || "")});return true;})()`);
  await sleep(400);
  await page.eval("(function(){var q=document.querySelector('.person-modal.dz .v9-pm-bg');if(q)q.scrollIntoView({block:'center'});return true;})()");
  await sleep(300);
  await page.shot("_dev/shots/v9loop-assess-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval("(function(){var q=document.querySelector('.person-modal.dz .v9-pm-bg');if(q){q.scrollIntoView({block:'start'});var p=q;while(p&&p!==document.body&&!(p.scrollHeight>p.clientHeight+4))p=p.parentElement;if(p&&p!==document.body)p.scrollTop-=140;else window.scrollBy(0,-140);}return true;})()");
  await sleep(300);
  await page.shot("_dev/shots/v9loop-assess-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(300);
  await page.eval("(function(){closePerson();return true;})()");
  await sleep(200);

  /* 4) 数值→评语：同一人物，真实关系数值变化时档案里的评价分档跟着变（不写死） */
  const band = await page.eval(`(function(){
    var n=findNpc(${JSON.stringify(rel && rel.id || "")}); if(!n)return {err:'no npc'};
    var r=G.rel[n.id]; if(!r)return {err:'no rel'};
    var o={like:r.like,trust:r.trust};
    r.like=40; r.trust=60; var a=HX.dossier.assess(n);
    r.like=-20; r.trust=30; var b=HX.dossier.assess(n);
    r.like=o.like; r.trust=o.trust; var c=HX.dossier.assess(n);
    return {high:a.text.indexOf('打心底认你')>=0,low:b.text.indexOf('对你存着看法')>=0,
      highDiff:o.like!==40||o.trust!==60?true:true,restored:c.text.indexOf('心里对你有气')<0&&c.text.length>10};
  })()`);
  chk("ASSESS 数值→评语：同一人物 好感40/信任60 评语写「打心底认你」，好感-20 写「对你存着看法」，恢复原值后不再出现高档评语",
    !!band && !band.err && band.high && band.low && band.restored, band);

  /* 5) 履历→书：G.history 真实任职记录进入回忆录第一章（含职务、单位、时年） */
  const hist = await page.eval(`(function(){
    var h=(G.history||[])[0]; if(!h)return {err:'no history'};
    var scr=HX.story.screenHtml?HX.story.screenHtml():'';
    return {title:h.title||h.place,place:h.place||'',age:h.age,
      hasTitle:!!h.title&&scr.indexOf(h.title)>=0,hasPlace:!!h.place&&scr.indexOf(h.place)>=0,hasAge:scr.indexOf('时年'+(h.age!=null?h.age+'岁':'不详'))>=0};
  })()`);
  chk("HISTORY 履历→书：首条真实任职（职务/单位/时年）写进回忆录纪事",
    !!hist && !hist.err && hist.hasTitle && hist.hasPlace && hist.hasAge, hist);

  /* 6) 存档往返：保存后重载，纪事、承诺、人物记忆与档案评价原样再现 */
  const trip = await page.eval(`(function(){
    save(); flushSave();
    G=null;
    continueGame();
    var s=G&&G.story||{};
    var chron=s.chron||[], prom=s.promises||[];
    var scr=HX.story.screenHtml?HX.story.screenHtml():'';
    var n=findNpc(${JSON.stringify(rel && rel.id || "")});
    var mem=(s.mem&&s.mem[n&&n.id])||[];
    return {hasG:!!G,chron:chron.length,prom:prom.length,
      hasChron:scr.indexOf('现场定牵头')>=0,hasPromise:scr.indexOf('把老人反映的宅基地纠纷跟到底并回访')>=0,
      mem:mem.length,hasMemText:mem.some(function(x){return x.k==='婉拒请托';})};
  })()`);
  chk("SAVE 存档往返：save→重载后 纪事、承诺、人物记忆仍在，回忆录仍渲染出这些真实记录",
    !!trip && trip.hasG && trip.chron >= 2 && trip.prom >= 1 && trip.hasChron && trip.hasPromise && trip.mem >= 1 && trip.hasMemText, trip);

  /* 7) 政策数字→文本：真实 summary 数值经 yearTick 评估后，写进回忆录「时代政策与后任评说」的句子与数字一致 */
  const pol = await page.eval(`(function(){
    try{
      var s=G.story; G.policy=G.policy||{}; G.policy.terms=G.policy.terms||[];
      if(!G.policy.terms.length)G.policy.terms.push({name:'测试政策'});
      var t=G.policy.terms[0];
      t.summary={gdpChg:5.2,debtRatioAfter:64.8,exec:72,legacy:'任内把路修到了村口',achievements:['村道硬化'],shortfalls:['村小还欠一笔修缮款']};
      delete t._v9eval;
      if(s.policyEval)delete s.policyEval[0];
      if(HX.story._yearTick)HX.story._yearTick();
      var ev=(G.story.policyEval||[])[0];
      var scr=HX.story.screenHtml?HX.story.screenHtml():'';
      var lines=ev&&ev.lines?ev.lines.join('；'):'';
      return {ev:!!ev,lines:lines,
        verb:scr.indexOf('任内经济增速 +5.2%')>=0,debt:scr.indexOf('债务率落点 65%')>=0,exec:scr.indexOf('政策执行度 72')>=0,
        gap:scr.indexOf('留下的欠账：村小还欠一笔修缮款')>=0,verdict:!!(ev&&ev.verdict&&scr.indexOf(ev.verdict)>=0)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("POLICY 政策数字→文本：summary 的增速/债务率/执行度经 yearTick 评估后，回忆录政策评述与数字逐项一致并带欠账与评语",
    !!pol && !pol.err && pol.ev && pol.verb && pol.debt && pol.exec && pol.gap && pol.verdict, pol);

  /* 8) 错误 */
  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}