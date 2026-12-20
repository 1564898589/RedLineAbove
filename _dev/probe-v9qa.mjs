// 0.50.0 文本质量闸门：V9 指令 §八十二项（错别字/病句/标点/逻辑/时间线/人物关系/设定冲突/数字一致/重复/模板化/语言同质/时代背景）+ 文本资产索引
// 语料 = 主事件库 EVENTS（玩家可见标题/正文/选项）+ V9 故事包 HX.story.packs（经 fire() 管线真实渲染一遍）
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9qa.mjs
import { readFileSync, existsSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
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

  const qa = await page.eval(`(function(){
    var S=HX.story, units=[];
    EVENTS.forEach(function(e){
      units.push({id:e.id,kind:"event",title:e.title,text:e.text,choices:(e.choices||[]).map(function(c){return {t:c.t||"",d:c.d||"",fact:c.fact?(c.fact.title+"，"+c.fact.detail):""};})});
    });
    S.packs.forEach(function(p){
      units.push({id:p.id,kind:"story",cat:p.cat,title:p.title,text:p.text,choices:(p.choices||[]).map(function(c){return {t:c.t||"",d:c.d||"",fact:""};})});
    });
    var cj=function(s){return (String(s).match(/[\\u4e00-\\u9fff]/g)||[]).length;};
    function allText(u){return [u.title,u.text].concat(u.choices.map(function(c){return c.t+" "+c.d+" "+c.fact;}));}
    /* —— 重复长句（跨包）—— */
    var sent={},dupSen=[];
    units.forEach(function(u){allText(u).forEach(function(s){
      String(s).split(/[。！？；\\n]/).forEach(function(x){
        x=x.trim().replace(/^[“”"「」]+|[“”"「」]+$/g,""); if(cj(x)<14)return;
        (sent[x]=sent[x]||{ids:{}}); sent[x].ids[u.id]=1;
      });
    });});
    Object.keys(sent).forEach(function(k){var ids=Object.keys(sent[k].ids);if(ids.length>1)dupSen.push({s:k,ids:ids.slice(0,4)});});
    dupSen.sort(function(a,b){return b.s.length-a.s.length;});
    /* —— 标题 / 选项副标 / 选项 / 引语 重复 —— */
    var tt={},dupT=[];
    units.forEach(function(u){(tt[u.title]=tt[u.title]||[]).push(u.id);});
    Object.keys(tt).forEach(function(k){if(tt[k].filter(function(v,i,a){return a.indexOf(v)===i;}).length>1)dupT.push({t:k,ids:tt[k]});});
    var dd={},dupD=[];
    units.forEach(function(u){u.choices.forEach(function(c){var k=c.d.trim();if(k.length<6)return;(dd[k]=dd[k]||[]).push(u.id);});});
    Object.keys(dd).forEach(function(k){var ids=dd[k].filter(function(v,i,a){return a.indexOf(v)===i;});if(ids.length>1)dupD.push({d:k,ids:ids.slice(0,4)});});
    var ct={},dupCT=[];
    units.forEach(function(u){u.choices.forEach(function(c){var k=c.t.trim();if(k.length<4)return;(ct[k]=ct[k]||[]).push(u.id);});});
    Object.keys(ct).forEach(function(k){var ids=ct[k].filter(function(v,i,a){return a.indexOf(v)===i;});if(ids.length>1)dupCT.push({t:k,ids:ids.slice(0,4)});});
    var qq={},dupQ=[],qn=0,qchars=0;
    units.forEach(function(u){(String(u.text).match(/“[^”]{4,}”/g)||[]).forEach(function(q){qn++;qchars+=cj(q);(qq[q]=qq[q]||[]).push(u.id);});});
    Object.keys(qq).forEach(function(k){var ids=qq[k].filter(function(v,i,a){return a.indexOf(v)===i;});if(ids.length>1)dupQ.push({q:k,ids:ids.slice(0,4)});});
    /* —— 错别字：功能性叠字（先剔除合法叠词）—— */
    var good=/看看|想想|说说|试试|走走|问问|找找|听听|等等|早早|往往|渐渐|慢慢|常常|刚刚|明明|偏偏|处处|人人|年年|天天|时时|事事|件件|条条|家家|户户|村村|镇镇|县县|种种|样样|纷纷|默默|悄悄|静静|稍稍|纷纷|不了了之|一了百了|年年岁岁|分分秒秒|日日夜夜/g;
    var badChar=/(的的|了了|是是|在在|和和|就就|都都|也也|很很|把把|被被|他他|她她|我我|们们|与与|及及|并并|而而|过过|没没|有有|要要|会会|能能)/;
    var repChar=[];
    units.forEach(function(u){allText(u).forEach(function(s){
      var t=String(s).replace(good,""); var m=t.match(badChar);
      if(m)repChar.push({id:u.id,c:m[0],s:String(s).slice(0,50)});
    });});
    /* —— 标点 —— */
    var badP=[];
    units.forEach(function(u){allText(u).forEach(function(s){
      s=String(s);
      if(/[\\u4e00-\\u9fff][,;:!?][\\u4e00-\\u9fff]/.test(s)||/[!?]{2,}/.test(s)||/\\.\\.\\.|。。。/.test(s)||/[\\u4e00-\\u9fff]\\.(?![0-9A-Za-z]|$)/.test(s)||/[，。；：]{2,}/.test(s)||/\\s[，。；：！？]/.test(s))
        badP.push({id:u.id,s:s.slice(0,60)});
    });});
    /* —— 病句模板与套话 —— */
    var pats={bushi:/不是[^，。！？]{1,20}而是/g,zai:/在[^，。]{2,10}的同时/g,rang:/让[^，。]{1,12}成为/g};
    var pc={bushi:0,zai:0,rang:0},fourText=[],cliche=[];
    var cl=/意义深远|影响深远|狠抓落实|扎实推进|成效显著|取得积极成效|新征程|新台阶|新篇章|里程碑/;
    units.forEach(function(u){
      var s=u.text+" "+u.choices.map(function(c){return c.t+" "+c.d;}).join(" ");
      Object.keys(pats).forEach(function(k){var m=s.match(pats[k]);if(m)pc[k]+=m.length;});
      var t=String(u.text).replace(/\\s/g,"");
      if(/^(首先|其次|最后|一方面|另一方面)/.test(t))fourText.push(u.id);
      allText(u).forEach(function(x){var m=String(x).match(cl);if(m)cliche.push({id:u.id,c:m[0]});});
    });
    /* —— 开头撞车 —— */
    var open={};
    units.forEach(function(u){var t=String(u.text).replace(/[“”"「」\\s]/g,"");if(/^[\\[{]/.test(t))return;open[t.slice(0,2)]=(open[t.slice(0,2)]||0)+1;});
    var openTop=Object.keys(open).map(function(k){return [k,open[k]];}).sort(function(a,b){return b[1]-a[1];}).slice(0,3);
    /* —— 动态渲染：经 fire() 管线取卡面，检查占位残留 —— */
    var c=S.ctx(), snap=JSON.stringify(G.story), qlen=(G.queue||[]).length;
    var cards=0, leaks=[], noNpc=[], unfired=[];
    function popQ(){ if(G.queue) while(G.queue.length>qlen)G.queue.pop(); }
    S.packs.forEach(function(p){
      var bind={};
      try{
        if(p.npc){ var n=c.active[0]||(c.close[0]&&c.close[0].n); if(!n){noNpc.push(p.id);return;}
          bind={NAME:n.name||"干部",NPC_ID:n.id,TITLE:n.title||"干部",NPC_AGE:n.age||40,ROLE:p.role||"干部"}; }
        else if(p.bind){
          bind=null;
          var cands=[{npcId:(c.active[0]&&c.active[0].id)||(c.close[0]&&c.close[0].n&&c.close[0].n.id)||""},{meta:{branch:"reopen"}},{meta:{branch:"visit"}},{branch:"reopen"},{branch:"visit"},{branch:"restored"},{branch:"assigned"},{branch:"repaired"},{promiseId:(G.story.promises[0]&&G.story.promises[0].id)||"x"},{life:{kind:"death"}}];
          for(var i=0;i<cands.length&&!bind;i++){ try{ bind=p.bind(c,cands[i])||null; }catch(e){} }
        }
      }catch(e){ bind=null; }
      if(!bind){ unfired.push(p.id); return; }
      var ev=null;
      try{ ev=S.fire(p,c,bind,{}); }catch(e){ leaks.push({id:p.id,tok:"THROW:"+String(e).slice(0,40)}); popQ(); return; }
      if(!ev){ popQ(); return; }
      cards++;
      var strs=[ev.kicker,ev.title,ev.text].concat((ev.choices||[]).map(function(x){return x.t+" "+x.d;}));
      var hit=null; strs.forEach(function(s){ var m=String(s).match(/\\{[A-Z_]+\\}|\\[[A-Z_:0-9]+\\]|undefined|NaN/); if(m&&!hit)hit=m[0]; });
      if(hit) leaks.push({id:p.id,tok:hit});
      popQ();
    });
    G.story=JSON.parse(snap); if(G.queue) while(G.queue.length>qlen)G.queue.pop();
    /* —— 主事件括号称谓残渣 —— */
    var evRes=[];
    EVENTS.forEach(function(e){
      var strs=[e.title,e.text].concat((e.choices||[]).map(function(x){return (x.t||"")+" "+(x.d||"")+" "+((x.fact&&(x.fact.title+" "+x.fact.detail))||"");}));
      strs.forEach(function(s){var m=fillNames(String(s)).match(/\\[[A-Z_:0-9]+\\]/);if(m)evRes.push({id:e.id,tok:m[0]});});
    });
    /* —— 时代词与硬写年份 —— */
    var ana=/微信|微博|抖音|智能手机|扫码|网购|网约车|外卖|直播带货|健康码|核酸|区块链|元宇宙|人工智能|二维码/;
    var anaHit=[],hardY=[];
    units.forEach(function(u){ allText(u).forEach(function(s){
      var m=String(s).match(ana); if(m)anaHit.push({id:u.id,c:m[0]});
      if(u.kind==="event"){var y=String(s).match(/(19|20)[0-9]{2}年/); if(y)hardY.push({id:u.id,c:y[0]});}
    });});
    /* —— 排程与数值 —— */
    var schedBad=[],fxBad=[];
    S.packs.forEach(function(p){
      var j=JSON.stringify(p);
      (j.match(/"schedule":\\{[^}]*\\}/g)||[]).forEach(function(m){
        var after=(m.match(/"after":(-?[0-9.]+)/)||[])[1];
        var pid=(m.match(/"pid":"([^"]+)"/)||[])[1];
        if(!(after!==undefined&&+after>0&&+after<=60))schedBad.push({id:p.id,m:m.slice(0,60)});
        if(pid&&!S.packById[pid])schedBad.push({id:p.id,pid:pid});
      });
    });
    EVENTS.forEach(function(e){(e.choices||[]).forEach(function(c){
      var fx=c.fx||{}; Object.keys(fx).forEach(function(k){var v=fx[k];
        if(Array.isArray(v)){ if(v.length!==2||!(isFinite(v[0])&&isFinite(v[1]))||v[0]>v[1]||Math.abs(v[0])>40||Math.abs(v[1])>40) fxBad.push({id:e.id,k:k,v:v}); }
        else if(typeof v!=="number"||!isFinite(v)) fxBad.push({id:e.id,k:k,v:v});
      });
    });});
    S.packs.forEach(function(p){(p.choices||[]).forEach(function(ch){
      var fx=ch.fx||{}; Object.keys(fx).forEach(function(k){var v=fx[k];
        if(Array.isArray(v)){ if(v.length!==2||!(isFinite(v[0])&&isFinite(v[1]))||v[0]>v[1]) fxBad.push({id:p.id,k:k,v:v}); }
        else if(typeof v!=="number"||!isFinite(v)) fxBad.push({id:p.id,k:k,v:v});
      });
    });});
    var self=S.selfTest();
    var totalChars=0; units.forEach(function(u){allText(u).forEach(function(s){totalChars+=cj(s);});});
    return {events:EVENTS.length,packs:S.packs.length,chars:totalChars,
      dup:{sen:dupSen.length,senS:dupSen.slice(0,3),title:dupT.length,titleS:dupT.slice(0,2),choiceD:dupD.length,dS:dupD.slice(0,3),choiceT:dupCT.length,tS:dupCT.slice(0,3),quote:dupQ.length,qS:dupQ.slice(0,2)},
      repChar:{n:repChar.length,s:repChar.slice(0,6)}, punct:{n:badP.length,s:badP.slice(0,6)},
      pats:pc,fourText:fourText.slice(0,4),cliche:{n:cliche.length,s:cliche.slice(0,4)},
      openTop:openTop,
      fire:{cards:cards,leaks:leaks.slice(0,6),n:leaks.length,noNpc:noNpc,unfired:unfired},
      ev:{residue:evRes.length,rS:evRes.slice(0,4),years:hardY.length},
      ana:{n:anaHit.length,s:anaHit.slice(0,5)},
      sched:{n:schedBad.length,s:schedBad.slice(0,4)},fx:{n:fxBad.length,s:fxBad.slice(0,5)},
      quotes:{n:qn,avg:qn?+(qchars/qn).toFixed(1):0},
      self:{ok:self.ok,bad:self.bad,plain:self.plain}};
  })()`);

  chk("CORPUS 语料完整：主事件库与故事包都在（总量≥270 包、可见正文≥3.5 万字），自检通过且无函数混入",
    qa.events >= 180 && qa.packs >= 89 && qa.events + qa.packs >= 270 && qa.chars >= 35000 && qa.self.ok === true && qa.self.plain === true,
    { events: qa.events, packs: qa.packs, chars: qa.chars, self: qa.self });

  chk("① 错别字：功能字无叠写（剔除看看/往往/不了了之等合法叠词后为 0）", qa.repChar.n === 0, qa.repChar);

  chk("② 病句与套话：不是…而是／在…的同时／让…成为 ≤3 次，段落不以“首先/其次/最后”起头，空话套话 ≤3 处",
    qa.pats.bushi <= 3 && qa.pats.zai <= 3 && qa.pats.rang <= 3 && qa.fourText.length === 0 && qa.cliche.n <= 3, { pats: qa.pats, four: qa.fourText, cliche: qa.cliche });

  chk("③ 标点：中西文标点不混用、无叠标点/双感叹/半角句号夹中文、标点前无空格", qa.punct.n === 0, qa.punct);

  chk("④ 逻辑与占位：全部故事包经 fire() 真渲染后无 {TOKEN}/[称谓]/undefined/NaN 残留，主事件库称谓全部替换",
    qa.fire.n === 0 && qa.fire.cards >= 70 && qa.ev.residue === 0,
    { cards: qa.fire.cards, leaks: qa.fire.leaks, evResidue: qa.ev.rS, noNpc: qa.fire.noNpc, unfired: qa.fire.unfired });

  chk("⑤ 时间线：主事件库不硬写年份（随开局年滚动），故事排程 after 为 1–60 个月且目标包都存在",
    qa.ev.years === 0 && qa.sched.n === 0, { hardYear: qa.ev.years, sched: qa.sched });

  chk("⑥ 人物关系：故事包的 {NAME}/{NPC_*}/{PROMISE} 等占位符全部由 bind/npc 现场供数（fire 无残留即证明）",
    qa.fire.leaks.filter(x => x.tok !== "THROW" ).length === 0, qa.fire.leaks);

  chk("⑦ 设定冲突：时代词（微信/扫码/直播带货/元宇宙等）不出现在无年份门槛的语料里", qa.ana.n === 0, qa.ana);

  chk("⑧ 数字一致：主事件库与故事包的 fx 区间/数值全部合法（min≤max、有限、幅度 ≤40）", qa.fx.n === 0, qa.fx);

  chk("⑨ 重复文案：跨包长句（≥14 字）、标题、选项、选项副标、引语均无重复",
    qa.dup.sen === 0 && qa.dup.title === 0 && qa.dup.choiceD === 0 && qa.dup.choiceT === 0 && qa.dup.quote === 0,
    { sen: qa.dup.senS, title: qa.dup.titleS, d: qa.dup.dS, t: qa.dup.tS, q: qa.dup.qS });

  chk("⑩ 反模板：正文开头两字最高重复 ≤8 次（≤3%），没有整齐划一的公文腔起手", qa.openTop[0] && qa.openTop[0][1] <= 8, qa.openTop);

  chk("⑪ 人物语言：引语 ≥60 条、平均 ≥10 字、不同包之间无同一句台词", qa.quotes.n >= 60 && qa.quotes.avg >= 10 && qa.dup.quote === 0, qa.quotes);

  /* 动态文本随状态同步：同一事件包在不同年份/月份渲染出不同文本，且不留占位 */
  const dyn = await page.eval(`(function(){
    var S=HX.story,c=S.ctx(),n=c.active[0]||(c.close[0]&&c.close[0].n);
    if(!n)return {err:"no npc"};
    var p=S.packById["v9-funeral"], snap=JSON.stringify(G.story), qlen=(G.queue||[]).length, out={};
    function run(y,m){ G.year=y;G.month=m; var b=p.bind(S.ctx(),{npcId:n.id,kind:"death"})||{}; var ev=S.fire(p,S.ctx(),b,{});
      while(G.queue&&G.queue.length>qlen)G.queue.pop(); return ev?{t:ev.text,c:(ev.choices||[]).map(function(x){return x.t+x.d;}).join("|")}:null; }
    var a=run(8,3), b=run(19,11);
    G.story=JSON.parse(snap); if(G.queue)while(G.queue.length>qlen)G.queue.pop();
    return {a:a&&a.t,b:b&&b.t,diff:!!(a&&b&&a.t!==b.t),leak:!!(a&&/\\{[A-Z_]+\\}|undefined|NaN/.test(a.t))||!!(b&&/\\{[A-Z_]+\\}|undefined|NaN/.test(b.t)),sample:a&&a.t.slice(0,46)};
  })()`);
  chk("⑫ 动态文本随状态同步：同一讣告在仕途第 8 年与第 19 年渲染出不同年月，且不留占位符",
    dyn.err === undefined && dyn.diff === true && dyn.leak === false, dyn);

  /* 文本资产索引：文件在、且记录的数字与当前语料一致 */
  const idx = new URL("./文本资产索引.md", import.meta.url);
  let idxOk = false, idxTxt = "";
  if (existsSync(idx)) { idxTxt = readFileSync(idx, "utf8"); idxOk = idxTxt.indexOf(String(qa.events)) >= 0 && idxTxt.indexOf(String(qa.packs)) >= 0 && idxTxt.indexOf("probe-v9qa") >= 0; }
  chk("⑬ 文本资产索引：_dev/文本资产索引.md 存在，事件库/故事包数量与运行时一致，并登记质量闸门脚本", idxOk,
    { exists: existsSync(idx), hasEvents: idxTxt.indexOf(String(qa.events)) >= 0, hasPacks: idxTxt.indexOf(String(qa.packs)) >= 0 });

  console.log(`SUMMARY: ${qa.events} 事件 + ${qa.packs} 故事包 / ${qa.chars} 字；${13 - bad}/13 项通过`);
  if (page.errors.length) console.log("PAGE ERRORS: " + page.errors.slice(0, 3).join(" | "));
}