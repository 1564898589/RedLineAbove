// 阶段19：工程发包闭环 —— 项目定承建单位、四条道各有一本账、工地上的钱进企业账
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results=[]; function rec(n,ok,d){results.push({n,ok}); console.log((ok?"PASS ":"FAIL ")+n+(d?"  :: "+d:""));}
function j(o){return JSON.stringify(o);}

const FRESH=`(function(){
  localStorage.clear();
  window.confirm=function(){return true;};
  startGame('county',777001,'jianglan');
  G.rank=3;G.projects=[];ensureProjects();   /* 一级科员名下不挂工地，抬到有工地的位子上验 */
  G.queue=[];G.screen=null;G.energy=100;
  var p=G.projects.filter(function(x){return !x.done;})[0];
  return {pid:p?p.id:null,name:p?p.name:null,type:p?p.type:null,cost:p?p.cost:null,
    due:p?p.dueMonths:null,risk:p?p.risk:null,stage:p?p.stageIdx:null};
})()`;

/* 把工地推到该定承建单位的那一刻，再让月度那一层自己把卡推上桌 */
const FORCE=`(function(){
  var p=G.projects.filter(function(x){return !x.done;})[0];
  p.progress=30;p.stageIdx=2;p.contractor=null;p.awardSeen=0;p.awardWait=0;
  HX.dyn.monthTick(G);
  var h=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;})[0];
  return {queued:!!h,title:h?h.event.title:null,n:h?h.event.choices.length:0,
    texts:h?h.event.choices.map(function(c){return c.t;}):null,
    text:h?h.event.text.slice(0,120):null,arg:h?h.event.arg:null};
})()`;

const RUN=`(function(){
  var p=G.projects.filter(function(x){return !x.done;})[0];
  var h=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;})[0];
  if(!h)return {err:'no card'};
  G.queue=[h];
  var before={cash:(G.dyn&&G.dyn.cash)||0,heat:(G.expose&&G.expose.heat)||0,
    audit:G.hidden.audit,facts:G.facts.length,due:p.dueMonths,risk:p.risk,prog:p.progress,
    news:(G.dyn&&G.dyn.news||[]).length,rumor:(G.world&&G.world.rumors||[]).length};
  choose(${'{IDX}'});
  var en=p.contractor?HX.dyn.findEnt(G,p.contractor.enId):null;
  return {before:before,
    way:p.contractor?p.contractor.way:null,name:p.contractor?p.contractor.name:null,
    owner:p.contractor?p.contractor.owner:null,paid:p.contractor?p.contractor.paid:null,
    due:p.dueMonths,risk:p.risk,prog:p.progress,
    cash:(G.dyn&&G.dyn.cash)||0,heat:(G.expose&&G.expose.heat)||0,audit:G.hidden.audit,
    facts:G.facts.map(function(f){return f.id;}),
    favor:en&&en.favor?en.favor.until:null,ring:(G.projects&&0)||0,
    news:(G.dyn&&G.dyn.news||[]).length,newest:((G.dyn&&G.dyn.news||[])[0]||{}).text||'',
    rumor:(G.world&&G.world.rumors||[]).length,
    awardSeen:p.awardSeen,awardWait:p.awardWait||0,
    feed:((G.dyn&&G.dyn.feed)||[])[0]||null,q:G.queue.length};
})()`;

export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // ---------- 1. 卡自己上桌 ----------
  const init=await page.eval(FRESH);
  rec("开局名下有在建工地", !!init.pid, j(init));
  const q=await page.eval(FORCE);
  rec("工地进到施工阶段，发包那张卡自己上桌", q.queued===true&&q.n===4,
    j({title:q.title,n:q.n,texts:q.texts,text:q.text}));
  rec("卡上写的是本地企业的真名字（不是占位）", !!q.text&&/「.+」/.test(q.text)&&q.texts.some(function(t){return /直接发包给「.+」/.test(t);}),
    j({texts:q.texts,text:q.text}));

  // ---------- 2. 公开招标 ----------
  await page.eval(FRESH); await page.eval(FORCE);
  const bid=await page.eval(RUN.replace("{IDX}","0"));
  rec("公开招标：定下承建单位、工期多给一个月、隐患降下来",
    bid.way==="bid"&&!!bid.name&&bid.due===bid.before.due+1&&bid.risk<bid.before.risk,
    j({way:bid.way,name:bid.name,due0:bid.before.due,due1:bid.due,risk0:bid.before.risk,risk1:bid.risk}));
  rec("公开招标：抽屉里不落钱、审计不加热", bid.cash===bid.before.cash&&bid.audit<=bid.before.audit,
    j({cash0:bid.before.cash,cash1:bid.cash,audit0:bid.before.audit,audit1:bid.audit}));
  rec("中标进邸报/风闻（公开的事）", bid.news>bid.before.news&&bid.rumor>bid.before.rumor&&/中标/.test(bid.newest),
    j({news:bid.newest,rumors:bid.rumor-bid.before.rumor}));

  // ---------- 3. 直接发包（先让那一家受过照顾） ----------
  await page.eval(FRESH);
  await page.eval(`(function(){
    var p=G.projects.filter(function(x){return !x.done;})[0];
    var c=HX.dyn.awardCandidates(G,p)[0];
    c.favor={until:G.year+2,taxCut:0.2,riskCut:3,grow:0.006,hire:0.003};
    c.favorNote="收过你的礼";
    return {id:c.id,name:c.name};
  })()`);
  await page.eval(FORCE);
  const dir=await page.eval(RUN.replace("{IDX}","1"));
  rec("直接发包：钱进抽屉、审计与举报热值都往上走",
    dir.way==="direct"&&dir.cash>dir.before.cash&&dir.heat>dir.before.heat&&dir.audit>dir.before.audit,
    j({way:dir.way,cash0:dir.before.cash,cash1:dir.cash,heat0:dir.before.heat,heat1:dir.heat,
       audit0:dir.before.audit,audit1:dir.audit}));
  rec("直接发包：埋下旧案伏笔，照顾期限再往后推",
    dir.facts.indexOf("proj_direct")>=0&&dir.favor>=4&&dir.prog>dir.before.prog,
    j({facts:dir.facts,favor:dir.favor,prog0:dir.before.prog,prog1:dir.prog}));

  // ---------- 4. 陪标 ----------
  await page.eval(FRESH); await page.eval(FORCE);
  const ring=await page.eval(RUN.replace("{IDX}","2"));
  rec("几家陪标：落钱、审计更重、也埋下伏笔",
    ring.way==="ring"&&ring.cash>ring.before.cash
      &&ring.facts.indexOf("proj_ring")>=0&&ring.audit>ring.before.audit&&ring.heat>ring.before.heat,
    j({way:ring.way,cash:ring.cash-ring.before.cash,facts:ring.facts,audit0:ring.before.audit,audit1:ring.audit}));

  // ---------- 5. 先不定：三个月后再来 ----------
  await page.eval(FRESH); await page.eval(FORCE);
  const hold=await page.eval(RUN.replace("{IDX}","3"));
  const again=await page.eval(`(function(){
    var p=G.projects.filter(function(x){return !x.done;})[0];
    G.queue=[];HX.dyn.monthTick(G);
    var soon=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;}).length;
    G.year+=1;   /* 跨过那三个月 */
    G.queue=[];HX.dyn.monthTick(G);
    var later=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;}).length;
    return {contractor:!!p.contractor,wait:p.awardWait||0,soon:soon,later:later,risk:p.risk};
  })()`);
  rec("先不定：没定承建单位、工期压力往上挪，三个月后这张卡再来一遍",
    hold.way===null&&!again.contractor&&again.soon===0&&again.later===1&&again.risk>hold.before.risk,
    j({holdWay:hold.way,soon:again.soon,later:again.later,risk0:hold.before.risk,risk1:again.risk,wait:again.wait}));

  // ---------- 6. 工地上的钱进企业账 ----------
  const money=await page.eval(`(function(){
    var p=G.projects.filter(function(x){return !x.done;})[0];
    var c=HX.dyn.awardCandidates(G,p)[0];
    HX.dyn.setContractor(G,p,c,"bid");
    p.spent=Math.round(p.cost*0.6);p.spentLast=0;
    var reports=[];
    HX.dyn.contractTick(G,reports);
    var ind=HX.economy.INDUSTRY.filter(function(x){return x.k===c.industry;})[0]||HX.economy.INDUSTRY[0];
    function mk(withC){var e={id:'probe',name:'探针',industry:ind.k,stage:'growing',age:3,employees:120,
      invest:2000,revenue:3000,profit:120,tax:0,debt:400,risk:30,status:'active'};
      if(withC)e.contract={wan:1200,n:1,names:[p.name],year:G.year};
      HX.economy.tickEnterprise(e,ind,HX.economy._rngFrom('projA'),1,HX.dyn._blankClimate(),G.year);
      return e;}
    var a=mk(false),b=mk(true);
    return {wan:(c.contract||{}).wan,n:(c.contract||{}).n,names:(c.contract||{}).names,
      ra:a.revenue,rb:b.revenue,ea:a.employees,eb:b.employees,reports:reports.slice(0,2),
      paid:p.contractor.paid};
  })()`);
  rec("承建单位拿到工地上的钱（年度进账按已投入结算）", money.wan>0&&money.paid>0&&Array.isArray(money.names)&&money.names.length>0,
    j({wan:money.wan,paid:money.paid,names:money.names,reports:money.reports}));
  rec("这笔钱真的进了企业营收与用工", money.rb>money.ra&&money.eb>=money.ea,
    j({ra:money.ra,rb:money.rb,ea:money.ea,eb:money.eb}));

  // ---------- 7. 承建方自己撑不住：工地隐患往上走 ----------
  const bust=await page.eval(`(function(){
    var p=G.projects.filter(function(x){return !x.done&&x.contractor;})[0];
    p.spent=Math.round(p.cost*0.7);p.spentLast=0;
    var c=HX.dyn.findEnt(G,p.contractor.enId);
    c.risk=80;c.status='bankrupt';
    var r0=p.risk,n0=(G.dyn.news||[]).length;
    HX.dyn.contractTick(G,null);
    return {r0:r0,r1:p.risk,news:(G.dyn.news||[]).length-n0,newest:((G.dyn.news||[])[0]||{}).text||''};
  })()`);
  rec("承建企业资金链断了，工地隐患与邸报都跟着动", bust.r1>bust.r0&&bust.news>0&&/资金链/.test(bust.newest),
    j(bust));

  // ---------- 8. 同种子逐字节复现 ----------
  const det=await page.eval(`(function(){
    function run(){
      localStorage.clear();G=null;
      startGame('county',777001,'jianglan');
      G.rank=3;G.projects=[];ensureProjects();
      G.queue=[];G.screen=null;
      var p=G.projects.filter(function(x){return !x.done;})[0];
      p.progress=30;p.stageIdx=2;
      HX.dyn.monthTick(G);
      var h=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;})[0];
      G.queue=[h];choose(0);
      var reps=[];for(var i=0;i<3;i++){p.spent=Math.round(p.cost*(0.3+i*0.2));HX.dyn.contractTick(G,reps);}
      return JSON.stringify({c:p.contractor,rep:reps,clim:G.entClimate.length});
    }
    var a=run(),b=run();
    return {same:a===b,len:a.length,head:a.slice(0,160)};
  })()`);
  rec("同种子发包与工地结算逐字节复现", det.same===true, j(det));

  // ---------- 9. 界面 ----------
  const ui=await page.eval(`(function(){
    localStorage.clear();G=null;
    startGame('county',777001,'jianglan');
    G.rank=3;G.projects=[];ensureProjects();
    G.queue=[];G.screen=null;
    var p=G.projects.filter(function(x){return !x.done;})[0];
    p.progress=30;p.stageIdx=2;HX.dyn.monthTick(G);
    var h=G.queue.filter(function(x){return x.event&&String(x.event.id).indexOf('proj_award:')===0;})[0];
    G.queue=[h];choose(1);
    p.spent=Math.round(p.cost*0.4);p.spentLast=0;HX.dyn.contractTick(G,null);
    go('#/game');render();
    var t=document.body.innerText;
    var econ='';try{G.screen='economy';render();econ=document.body.innerText;G.screen=null;}catch(e){}
    render();
    return {hasContract:t.indexOf('承建 · ')>=0,hasWay:t.indexOf('直接发包')>=0||t.indexOf('公开招标')>=0,
      hasCell:t.indexOf('工程发包')>=0,econBadge:econ.indexOf('在手工程')>=0,
      noUndef:t.indexOf('undefined')<0,econUndef:econ.indexOf('undefined')<0};
  })()`);
  rec("项目卡写出承建单位与走的那条道", ui.hasContract===true&&ui.hasWay===true&&ui.noUndef===true, j(ui));
  rec("世情卡有「工程发包」、经济屏有「在手工程」", ui.hasCell===true&&ui.econBadge===true&&ui.econUndef===true, j(ui));

  // ---------- 10. 存档往返与自检 ----------
  const rt=await page.eval(`(function(){
    var p=G.projects.filter(function(x){return x.contractor;})[0];
    if(!p)return {skip:'没有已发包的工地'};
    var before=JSON.stringify(p.contractor);
    save();G=null;continueGame();
    var p2=G.projects.filter(function(x){return x.id===p.id;})[0];
    return {before:before,after:JSON.stringify(p2.contractor),same:before===JSON.stringify(p2.contractor)};
  })()`);
  rec("承建单位随存档往返不变", rt.skip||rt.same===true, j(rt));

  const self=await page.eval(`(function(){
    return {flags:HX.dyn.selfTest(G),dbg:HX_DEBUG.dynamics()};
  })()`);
  rec("HX.dyn 闭环自检无告警", Array.isArray(self.flags)&&self.flags.length===0&&self.dbg.ok===true, j(self));

  rec("运行时无控制台异常", page.errors.length===0, page.errors.slice(0,3).join(" | "));

  const pass=results.filter(function(r){return r.ok;}).length;
  console.log("SUMMARY: "+pass+"/"+results.length);
  return pass===results.length;
}
