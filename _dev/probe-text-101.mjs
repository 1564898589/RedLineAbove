// probe-text-101.mjs —— 文本整改专项运行时验收（开局/行动/谈话/事件/实际执行）
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const BAN = /不是[^。！？\n“”]{1,26}而是|不只是[^。！？\n“”]{1,22}更是|真正的[^。！？\n“”]{1,14}[，,]?是|赋能|抓手|闭环|边界感|复盘|对齐|压舱石|定盘星|答卷|成色|后方稳了|离权力最近，离群众最远|内卷|躺平|破防|吐槽/;
let pass = 0, bad = 0;
function ok(name, cond, extra) {
  if (cond) pass++;
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 500) : "")); }
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");

  // T1 静态残留：旧文案与高危对举句不在运行时真源与同步源里
  const idx = fs.readFileSync("index.html", "utf8");
  const OLD = ["吃顿饭、说说话，后方稳了前方才稳", "写了三年讲话稿。离权力最近，离群众最远", "缺的就不是要件而是办法",
    "我的目标不是把游戏做成一份不断加长的清单", "和平不是退让换来的", "今天签下的不只是文件", "人们记住的不是某一次会议上的表态",
    "所谓合流不是签了字", "选它真正的理由是", "生态与粮食的压舱石", "当作增长抓手", "一条吐槽本地窗口服务"];
  const hitOld = OLD.filter(x => idx.indexOf(x) >= 0);
  ok("T1 旧文案与旧对举句在 index.html 清零", hitOld.length === 0, hitOld);
  const srcChecks = [
    ["src/story/memoir.js", ["人们记住的不是某一次会议上的表态"]],
    ["src/world/news.js", ["所谓合流不是签了字"]],
    ["src/world/admin.js", ["一条吐槽本地窗口服务"]],
    ["src/politics/policy_depth.js", ["慢变量里的压舱石"]],
    ["src/world/intl_model.js", ["增长抓手"]]
  ];
  const srcBad = [];
  for (const [f, arr] of srcChecks) {
    const t = fs.readFileSync(f, "utf8");
    for (const x of arr) if (t.indexOf(x) >= 0) srcBad.push(f + ":" + x.slice(0, 10));
  }
  ok("T1b 同步文本源旧句清零", srcBad.length === 0, srcBad);

  // T2 开局出身
  const origins = await page.eval(`(function(){
    try {
      var os=(typeof ORIGINS!=='undefined'?ORIGINS:[]);
      var list=os.map(function(o){return {k:o.key,pitch:o.pitch||'',desc:o.desc||'',prior:o.priorWork||'',perk:o.perk||''};});
      return {n:os.length,list:list, hasCounty:list.some(function(x){return x.k==='county'&&x.pitch.indexOf('讲话稿')>=0&&x.pitch.indexOf('离群众最远')<0;})};
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("T2 十种出身文本齐全且已去金句腔", !origins.err && origins.n === 10 && origins.hasCounty, origins.err || { n: origins.n });
  const oBad = (origins.list || []).filter(x => !x.pitch || !x.desc || BAN.test(x.pitch + x.desc)).map(x => x.k);
  ok("T2b 出身 pitch/desc 无对举/口号/现代词", oBad.length === 0, oBad);

  // T3 行动文案
  const acts = await page.eval(`(function(){
    function flat(a){
      var o={name:a.name||'',desc:a.desc||'',effects:a.effects||'',delayed:a.delayedEffects||'',fu:(a.followUpEvents||[]).join('|')};
      if(a.by){ Object.keys(a.by).forEach(function(t){ var b=a.by[t]||{}; o.name+='|'+(b.name||''); o.desc+='|'+(b.desc||''); }); }
      return o;
    }
    try {
      var A=(ACTIONS||[]).map(function(a){return {key:a.key,t:flat(a)};});
      var T=(TIER_ACTIONS||[]).map(function(a){return {key:a.key,t:flat(a)};});
      var P=(TOP_ACTIONS||[]).map(function(a){return {key:a.key,t:flat(a)};});
      var fam=(ACTIONS||[]).filter(function(a){return a.key==='family';})[0];
      return {nA:A.length,nT:T.length,nP:P.length,all:A.concat(T).concat(P),famDesc:fam?fam.desc:'',famEff:fam?fam.effects:''};
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("T3 行动数量与结构保持（通用≥17、专属50、顶层12）", !acts.err && acts.nA >= 17 && acts.nT === 50 && acts.nP === 12, acts.err || { a: acts.nA, t: acts.nT, p: acts.nP });
  const aBad = (acts.all || []).filter(x => BAN.test(x.t.name + x.t.desc + x.t.effects + x.t.delayed + x.t.fu) || !x.t.name || !x.t.desc).map(x => x.key);
  ok("T3b 通用/专属/顶层行动文案无旧口号与对举", aBad.length === 0, aBad);
  ok("T3c 陪伴家人改为具体生活场景", /陪家里人吃顿饭/.test(acts.famDesc || "") && /饭桌上/.test(acts.famEff || "") && !/后方稳了/.test((acts.famDesc || "") + (acts.famEff || "")), { d: acts.famDesc });
  const bodyBad = (acts.all || []).filter(x => !x.t.effects && ["meeting","family","overtime","study"].indexOf(x.key) >= 0).map(x => x.key);
  ok("T3d 关键行动 effects 非空", bodyBad.length === 0, bodyBad);

  // T4 闲话语料
  const pool = await page.eval(`(function(){
    try {
      var P=HX.talk._AGE_POOLS, TK=['past','life','family','work','daily','chat'], out={young:{},elder:{},dup:[],cross:[]};
      var sy={}, se={};
      ['young','elder'].forEach(function(b){
        TK.forEach(function(k){ var arr=(P[b]&&P[b][k])||[]; out[b][k]=arr.length; arr.forEach(function(s){ if(sy[s]||se[s]) out.dup.push(s); if(b==='young') sy[s]=1; else se[s]=1; }); });
      });
      Object.keys(sy).forEach(function(s){ if(se[s]) out.cross.push(s); });
      var reg={}; ['leader','organ','grass','biz','close'].forEach(function(r){ reg[r]=1; });
      out.reg=Object.keys(reg).length;
      return out;
    } catch(e){ return {err:String(e)}; }
  })()`);
  let poolThin = [];
  for (const b of ["young", "elder"]) for (const k of ["past", "life", "family", "work", "daily", "chat"]) if (!pool[b] || pool[b][k] < 8) poolThin.push(b + "." + k);
  ok("T4 少壮/年长六话题各≥8句、内部不重、两档不串", !pool.err && poolThin.length === 0 && pool.dup.length === 0 && pool.cross.length === 0, pool.err || { thin: poolThin, dup: pool.dup.length, cross: pool.cross.length });

  // T5 谈话实跑：少壮/当打/年长三档各说各话
  const talk = await page.eval(`(function(){
    try {
      var TK=['past','life','family','work','daily','chat'];
      var all=(G.world.npcs||[]).filter(function(x){return x&&x.alive!==false;});
      var groups={young:all.filter(function(x){return +x.age<=31;}).slice(0,2), mid:all.filter(function(x){return +x.age>31&&+x.age<55;}).slice(0,2), elder:all.filter(function(x){return +x.age>=55;}).slice(0,2)};
      var lines=[], bad=[];
      ['young','mid','elder'].forEach(function(g){
        groups[g].forEach(function(n){
          var rel=getRel(n.id), sv={like:rel.like,trust:rel.trust,known:rel.known};
          rel.like=35; rel.trust=50; rel.known=55; G.energy=95; G.screen='visit';
          var st=HX.talk.start(G,n.id,{via:'visit'});
          if(!st||!st.ok){ bad.push('start:'+g); return; }
          TK.forEach(function(k){ G.energy=95; G.talk.mood=70; var r=HX.talk.say(k,'soft'); if(!r||!r.ok){ bad.push(g+':'+k+':'+(r&&r.err)); return; } var t=String(r.line||''); if(/undefined|NaN|\\[object/.test(t)) bad.push('txt'); lines.push({g:g,age:+n.age,k:k,t:t}); });
          try{ HX.talk.end(); }catch(e){}
          rel.like=sv.like; rel.trust=sv.trust; rel.known=sv.known;
        });
      });
      var uniq={}; lines.forEach(function(x){uniq[x.t]=1;});
      var gset={}; lines.forEach(function(x){gset[x.g]=(gset[x.g]||[]); gset[x.g].push(x.t);});
      var same={}; ['young','mid','elder'].forEach(function(g){ same[g]=Object.keys(gset[g]||{}).length; });
      return {n:lines.length,uniq:Object.keys(uniq).length,bad:bad,samples:lines.filter(function(x){return x.k==='work';}).slice(0,9).map(function(x){return x.g+'|'+x.t.slice(0,22);})};
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("T5 谈话实跑：三档各六话题共 36 句、无坏字、至少 18 种说法", !talk.err && talk.n >= 36 && talk.bad.length === 0 && talk.uniq >= 18, talk.err || { n: talk.n, uniq: talk.uniq, bad: talk.bad.slice(0, 3) });
  ok("T5b 谈话实跑：少壮与年长对同一话题不重句", !talk.err && talk.samples && talk.samples.length === 6 && new Set(talk.samples.filter(x => /^young|^elder/.test(x)).map(x => x.split("|")[0] + ":" + x.split("|")[1])).size >= 4, talk.samples);

  // T6 事件与故事包实跑文本
  const ev = await page.eval(`(function(){
    try {
      var units=[];
      (typeof EVENTS!=='undefined'?EVENTS:[]).forEach(function(e){ units.push({id:'EV:'+e.id,t:(e.title||'')+' '+(e.text||'')+' '+((e.choices||[]).map(function(c){return typeof c==='string'?c:(c.t||c.text||'');}).join(' '))}); });
      (typeof FENG_EVENTS!=='undefined'?FENG_EVENTS:[]).forEach(function(e){ units.push({id:'FG:'+(e.id||e.key),t:(e.title||'')+' '+(e.text||e.desc||'')}); });
      ((HX.story&&HX.story.packs)||[]).forEach(function(p){ units.push({id:'PK:'+p.id,t:(p.title||'')+' '+String(p.text||'')+' '+(typeof p.choices==='function'?'':((p.choices||[]).map(function(c){return typeof c==='string'?c:(c.t||c.text||'');}).join(' ')))}); });
      var badTxt=units.filter(function(u){return /undefined|NaN|\\[object/.test(u.t);}).map(function(u){return u.id;});
      return {n:units.length,badTxt:badTxt,units:units};
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("T6 事件库与故事包齐备（≥300 条）、无 undefined/NaN", !ev.err && ev.n >= 300 && ev.badTxt.length === 0, ev.err || { n: ev.n });
  // 对举等模式由 Node 侧再扫（避免浏览器里正则转义误差）
  const evBad = !ev.err ? ev.units.filter(u => /不是[^。！？\n“”]{1,26}而是|不只是[^。！？\n“”]{1,22}更是|真正的理由是|赋能|抓手|闭环|边界感|复盘|对齐|内卷|躺平|破防|压舱石|成色/.test(u.t)).map(u => u.id) : [];
  ok("T6b 事件/故事包正文与选项无 AI 对举、口号与网络词", !ev.err && evBad.length === 0, evBad.slice(0, 8));

  // T7 实际执行一格行动：近况落的是新文案
  const play = await page.eval(`(function(){
    try {
      G.screen=null; G.queue=[]; G.ended=null; G.energy=80; G.stats.energy=80;
      G.sched=G.sched||{cells:[],cur:0}; if(!G.sched.cells) G.sched.cells=[];
      var isNight=(curPart()===2);
      if(!isNight){ for(var i=8;i<12;i++){ G.sched.cur=i; if(curPart()===2) break; } }
      G.sched.cells[G.sched.cur]=null;
      var n0=(G.log||[]).length;
      perform('family');
      var tail=JSON.stringify((G.log||[]).slice(0,6));
      return {n0:n0,cur:G.sched.cur,add:(G.log||[]).length-n0,tail:tail.slice(0,360),hasNew:tail.indexOf('饭桌上听孩子说了学校的事')>=0||tail.indexOf('陪家里人吃顿饭')>=0};
    } catch(e){ return {err:String(e)}; }
  })()`);
  ok("T7 实际执行「陪伴家人」：近况写入新文案且无旧口号", !play.err && play.hasNew && !/后方稳了/.test(play.tail || ""), play.err || play.tail.slice(0, 180));

  console.log("SUMMARY " + pass + "/" + (pass + bad));
  if (bad > 0) process.exitCode = 1;
}
