// R4 专项：已故/陌生人对话门槛、人物卡与世界档案关系一致、判刑状态与司法履历、指挥中心开局闭环
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log((cond ? "OK   " : "FAIL ") + name + (extra !== undefined ? " " + JSON.stringify(extra) : ""));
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
  await sleep(350);

  const C = await page.eval(`(function(){
    var rs=(G.juris.prov.list||[]).filter(function(x){return x&&!x.isNation;});
    var tot={gdp:0,rev:0,exp:0,debt:0,founded:0,closed:0,jobs:0};
    rs.forEach(function(r){var L=r.ledger||{};tot.gdp+=fin(r.gdp,0);tot.rev+=fin(L.revenue,0);tot.exp+=fin(L.expenditure,0);tot.debt+=fin(L.debt,0);tot.founded+=fin(L.founded,0);tot.closed+=fin(L.closed,0);tot.jobs+=fin(L.jobsYoY,0);});
    openScreen('command');
    var w=document.querySelector('.cmd-wrap'); var t=w?w.textContent:'';
    var out={tot:tot,ratio:Math.round(tot.debt/(tot.gdp*10000)*100),txt:!!w,
      hasRatio:t.indexOf('债务率 30%')>=0, hasOldRatio:t.indexOf('债务率 300000%')>=0,
      hasNew:t.indexOf('上年新设')>=0, hasJobs:t.indexOf('上年净变动')>=0,
      snip:(t.match(/全国 GDP[^]{0,80}/)||[''])[0], snip2:(t.match(/在营企业[^]{0,80}/)||[''])[0]};
    closeScreen();
    return out;
  })()`);
  chk("A 指挥中心开局闭环：GDP 亿元/万元统一、债务率 30%、上年新设/注销/就业非零", C.txt && C.tot.gdp > 100000 && C.ratio === 30 && C.hasRatio && !C.hasOldRatio && C.hasNew && C.hasJobs && C.tot.founded > 0 && C.tot.closed > 0 && Math.abs(C.tot.jobs) > 0, C);

  const V = await page.eval(`(function(){
    var dead=G.world.npcs.filter(function(n){return n&&n.alive===false;})[0];
    var deadTxt='',deadVoice=0,deadSay=0;
    if(dead){try{deadVoice+=document.querySelectorAll('.ph-voice').length;}catch(e){}
      G.personView=dead.id;render();
      var m=document.querySelector('.person-modal.dz');
      deadTxt=m?m.textContent:'';deadVoice=m?m.querySelectorAll('.ph-voice').length:0;deadSay=m?m.querySelectorAll('.ph-say').length:0;
      closePerson();
    }
    var stranger=G.world.npcs.filter(function(n){return n&&n.alive!==false&&n.status==='active'&&!n.hist&&intelLevel(n)<1&&n.id!==dead.id;})[0];
    var sVoice=0,sSay=0;
    if(stranger){G.personView=stranger.id;render();
      var m2=document.querySelector('.person-modal.dz');
      sVoice=m2?m2.querySelectorAll('.ph-voice').length:0;
      sSay=m2?m2.querySelectorAll('.ph-say').length:0;
      closePerson();
    }
    var known=G.world.npcs.filter(function(n){return n&&n.alive!==false&&n.status==='active'&&!n.hist&&intelLevel(n)>=1;})[0];
    var kVoice=-1;
    if(known){G.personView=known.id;render();var m3=document.querySelector('.person-modal.dz');kVoice=m3?m3.querySelectorAll('.ph-voice').length:-1;closePerson();}
    return {dead:!!dead,deadVoice:deadVoice,deadSay:deadSay,stranger:!!stranger,sVoice:sVoice,sSay:sSay,kVoice:kVoice,
      helper:typeof personVoiceOk==='function'&&personVoiceOk(dead)===false};
  })()`);
  chk("B 已故档案不出台词、未相识不显示「他这会儿的话/先开口」、熟人仍可显示", V.dead && V.deadVoice === 0 && V.deadSay === 0 && V.sVoice === 0 && V.sSay === 0 && V.helper, V);
  chk("B2 已相识的存活人物仍显示或可选显示「他这会儿的话」", V.kVoice === 1, V);

  const R = await page.eval(`(function(){
    var target=null;
    var ns=G.world.npcs.filter(function(n){return n&&n.alive&&!n.hist&&n.status==='active'&&bondsOf(n.id).length>0;});
    for(var i=0;i<ns.length;i++){var bs=bondsOf(ns[i].id).filter(function(b){var o=otherOf(b,ns[i].id);return o!==PC_ID&&findNpc(o)&&findNpc(o).alive;});if(bs.length){target=ns[i];break;}}
    if(!target)return {noTarget:true};
    getRel(target.id); if(G.rel[target.id])G.rel[target.id].known=0;
    var bonds=bondsOf(target.id).filter(function(b){var o=otherOf(b,target.id);return o!==PC_ID&&findNpc(o)&&findNpc(o).alive;});
    var b0=bonds[0], o0=findNpc(otherOf(b0,target.id));
    G.personView=target.id;render();
    var m=document.querySelector('.person-modal.dz');var t=m?m.textContent:'';
    var mask=t.indexOf('未结识')>=0;
    var hasName=t.indexOf(o0.name)>=0;
    closePerson();
    var rec=HX.worldArc.record(target.id);
    var rels=rec&&rec.relations||[];
    var eng=rels.filter(function(r){return /^[a-z]+$/.test(String(r.type||''));});
    openScreen('worldarc');
    var ui=HX.worldArc.ensure(G);
    HX.worldArc.view(target.id);
    var wa=document.querySelector('.wa-wrap');var wt=wa?wa.textContent:'';
    var rawInDetail=/ · (patron|fellow|kin|inlaw|ally|school|rival|sworn)\\b/.test(wt);
    var arcName=wt.indexOf(o0.name)>=0;
    closeScreen();
    return {name:o0.name,hasName:hasName,mask:mask,rels:rels.map(function(r){return r.type;}),eng:eng.length,rawInDetail:rawInDetail,wa:!!wa,arcName:arcName};
  })()`);
  chk("C 人物卡关系网不遮（未结识）、与世界档案同名同关系，类型均为中文", !R.noTarget && R.hasName && !R.mask && R.eng === 0 && R.wa && R.arcName && !R.rawInDetail, R);

  const J = await page.eval(`(function(){
    var p=G.world.npcs.filter(function(n){return n&&n.alive&&!n.hist&&n.status==='active'&&intelLevel(n)>=1;})[0];
    if(!p)p=G.world.npcs.filter(function(n){return n&&n.alive&&!n.hist&&n.status==='active';})[0];
    if(intelLevel(p)<1)getRel(p.id).known=20;
    var id=p.id;
    function openTxt(){G.personView=id;render();var m=document.querySelector('.person-modal.dz');var t=m?m.textContent:'';var n=m?m.querySelectorAll('.ph-voice').length:0;var sy=m?m.querySelectorAll('.ph-say').length:0;closePerson();return {t:t,voice:n,say:sy};}
    HX.worldArc.judicial(id,'investigate',{year:G.year});
    HX.worldArc.judicial(id,'removed',{year:G.year});
    var a=openTxt();
    HX.worldArc.judicial(id,'convicted',{year:G.year,years:3});
    var b=openTxt();
    var cj={stamp:b.t.indexOf('已被判决')>=0,cond:b.t.indexOf('一审判决已下')>=0,jud:b.t.indexOf('司法与审查履历')>=0,detail:b.t.indexOf('判决尚未生效')>=0,block:b.t.indexOf('暂不能私下接触')>=0,voice:b.voice,say:b.say,status:p.status};
    HX.worldArc.judicial(id,'verdict_eff',{year:G.year,years:3});
    var c=openTxt();
    var jl={stamp:c.t.indexOf('服刑中')>=0,cond:c.t.indexOf('正在服刑')>=0,jud:c.t.indexOf('判决生效')>=0,block:c.t.indexOf('不能私下接触')>=0,voice:c.voice,say:c.say};
    HX.worldArc.judicial(id,'released',{year:G.year,years:3});
    var d=openTxt();
    var rl={stamp:d.t.indexOf('已出狱')>=0,cond:d.t.indexOf('刑满出狱')>=0,jud:d.t.indexOf('服刑期满')>=0,block:d.t.indexOf('案底在册')>=0,voice:d.voice,say:d.say};
    var rem=openTxt();
    return {id:id,intel:intelLevel(p),a:a.t.indexOf('已查处')>=0,aVoice:a.voice,aSay:a.say,b:cj,c:jl,d:rl,removed:a.t.indexOf('司法与审查履历')>=0,statusNow:p.status};
  })()`);
  chk("D 已查处/已被判决/服刑中/已出狱状态与司法履历、接触限制、台词均补齐", J.a && J.aVoice === 0 && J.aSay === 0 && J.b.stamp && J.b.cond && J.b.jud && J.b.detail && J.b.block && J.b.voice === 0 && J.b.say === 0 && J.c.stamp && J.c.cond && J.c.jud && J.c.block && J.c.voice === 0 && J.c.say === 0 && J.d.stamp && J.d.cond && J.d.jud && J.d.block && J.d.voice === 0 && J.d.say === 0 && J.removed && J.statusNow === 'released', J);
  await page.shot("_dev/r4-judicial.png");

  const E = await page.eval(`(function(){
    var dead=G.world.npcs.filter(function(n){return n&&n.alive===false;})[0];
    if(dead){G.personView=dead.id;render();}
    var m=document.querySelector('.person-modal.dz');var t=m?m.textContent:'';
    var sw=document.documentElement.scrollWidth,iw=window.innerWidth;
    var out={has:t.indexOf('已故')>=0,voice:m?m.querySelectorAll('.ph-voice').length:0,say:m?m.querySelectorAll('.ph-say').length:0,sw:sw,iw:iw};
    if(dead)closePerson();
    return out;
  })()`);
  chk("E 已故档案显示已故且无台词、无横向溢出", E.has && E.voice === 0 && E.say === 0 && E.sw <= E.iw + 1, E);

  const ERR = await page.eval("(function(){return (window.__errs||[]).slice(-5);})()");
  chk("F 全程无控制台异常", !ERR || !ERR.length, ERR);
  console.log("SUMMARY r4-verify " + (bad ? ("FAIL " + bad) : "ALL PASS"));
}
