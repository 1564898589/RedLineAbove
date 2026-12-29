// 1.0.2 整改探针：重复操作拦截 / 回执配图 / 现场生成限额
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, bad = 0;
function ok(name, cond, extra) {
  if (cond) pass++;
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? " :: " + JSON.stringify(extra).slice(0, 600) : "")); }
}
export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(300);

  /* A. toneShow：同场合每自然月只许现场生成一次，按钮禁用，旧档补 made */
  const A = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    return {madeObj:!!T.made && typeof T.made==='object'};
  })()`);
  ok("A1 ensure 给旧档补齐 made 对象", A.madeObj, A);

  const A2 = await page.eval(`(function(){
    var TS=HX.toneShow;
    G.toneShow={v:1,seq:0,lastYm:0,cards:[],byOcc:{meet:0,inspect:0,banquet:0,approve:0},seen:{},stand:{meet:0,inspect:0,banquet:0,approve:0},standGot:{}};
    var opened=TS.openDom('meet');
    var r1=TS.actDom('make','meet');
    var T=TS.ensure(G);
    var ov=document.getElementById('hxToneShowOv');
    var btn=ov?ov.querySelector('button[onclick*="actDom(\\'make\\',\\'meet\\')"]'):null;
    var n1=T.cards.length, ym1=T.made.meet;
    var r2=TS.actDom('make','meet');
    var n2=T.cards.length;
    var ov2=document.getElementById('hxToneShowOv');
    var btn2=ov2?ov2.querySelector('button[onclick*="actDom(\\'make\\',\\'meet\\')"]'):null;
    var r3=TS.actDom('make','inspect');
    var T2=TS.ensure(G);
    TS.closeDom();
    return {opened:opened,r1ok:r1&&r1.ok,r1card:!!(r1&&r1.card),disabled:!!(btn&&btn.disabled),madeTxt:btn?btn.textContent:'',
      n1:n1,n2:n2,ym1:ym1,ymNow:(typeof T.year==='number'?T.year:0),
      r2ok:r2&&r2.ok,r2err:r2&&r2.err,disabled2:!!(btn2&&btn2.disabled),madeTxt2:btn2?btn2.textContent:'',
      r3ok:r3&&r3.ok,madeInspect:!!T2.made.inspect};
  })()`);
  ok("A2 首次生成成功并禁用按钮；同月同场合第二次被拒且卡片不增；另一场合仍可生成",
    A2.opened && A2.r1ok && A2.r1card && A2.disabled && A2.madeTxt.indexOf("本月已生成") >= 0 &&
    A2.n1 === 1 && A2.n2 === 1 && !A2.r2ok && A2.r2err === "本月已生成过" && A2.disabled2 && A2.madeTxt2.indexOf("本月已生成") >= 0 &&
    A2.r3ok && A2.madeInspect, A2);

  /* B. addAgent：回绝者从候选消失、再次调用不扣精力不增 leak、卡片显示已回绝且无按钮 */
  const B = await page.eval(`(function(){
    G.energy=80; G.queue.length=0; G.screen=null;
    var npcs=G.world.npcs.filter(function(n){return n.close&&n.alive&&n.status==='active';});
    if(npcs.length<2) return {err:'not enough npc'};
    var target=npcs[0], cand=npcs[1];
    var base={id:'scT',key:'fabricate',name:'罗织材料',target:target.id,tname:target.name,hostile:true,evil:true,grave:false,
      progress:10,power:20,agents:[],status:'active',months:0,leak:0,phase:'prep',intel:[],exposure:0,witness:[]};
    var chosen=null, okRate=-1;
    for(var i=0;i<800;i++){
      var sid='scP'+i;
      var rate=agentRate(cand,true);
      var r=new RNG(strHash(sid+cand.id)+G.year*131+G.month*17);
      if(!r.chance(rate/100)){ chosen=sid; okRate=rate; break; }
    }
    if(!chosen) return {err:'cannot find failing seed'};
    base.id=chosen; G.schemes=[base];
    var before=agentCandidates(chosen).map(function(n){return n.id;});
    var e0=G.energy, l0=base.leak||0;
    addAgent(chosen,cand.id);
    var e1=G.energy, l1=base.leak||0, ref1=(base.refused||[]).slice();
    var tip1=G.queue.length&&G.queue[G.queue.length-1].tip?G.queue[G.queue.length-1].tip:{};
    var candsAfter=agentCandidates(chosen).map(function(n){return n.id;});
    G.queue.length=0; G.energy=100;
    addAgent(chosen,cand.id);
    var e2=G.energy, l2=base.leak||0, ref2=(base.refused||[]).slice();
    var tip2=G.queue.length&&G.queue[G.queue.length-1].tip?G.queue[G.queue.length-1].tip:{};
    var html=schemeCardHtml();
    var hasBtn=html.indexOf("addAgent('"+chosen+"','"+cand.id+"')")>=0;
    var hasRef=html.indexOf('已回绝：')>=0 && html.indexOf(cand.name)>=0;
    return {inBefore:before.indexOf(cand.id)>=0,inAfter:candsAfter.indexOf(cand.id)>=0,e0:e0,e1:e1,e2:e2,l0:l0,l1:l1,l2:l2,ref1:ref1,ref2:ref2,
      tip1:tip1.title||'',tip2:tip2.title||'',hasBtn:hasBtn,hasRef:hasRef,okRate:okRate};
  })()`);
  ok("B1 回绝：首次失败扣 3 精力并记入 refused，候选区移除",
    !B.err && B.inBefore && !B.inAfter && B.e1 === B.e0 - 3 && B.l1 > B.l0 && B.ref1.length === 1 && B.ref1[0] && B.tip1.indexOf("他没有答应") >= 0, B);
  ok("B2 重复找同一回绝者：不扣精力、不增 leak、提示已经回绝过",
    !B.err && B.e2 === 100 && B.l2 === B.l1 && B.ref2.length === 1 && B.tip2.indexOf("已经回绝过") >= 0, B);
  ok("B3 谋划卡不再给回绝者按钮，改显示已回绝名单",
    !B.err && B.hasRef && !B.hasBtn, B);

  /* C. 人物互动防重复：suppress / frame / appoint 对已处理状态拦截且不扣精力 */
  const C = await page.eval(`(function(){
    G.rank=6; G.energy=100; G.queue.length=0; G.screen=null; G.sched.cur=0; G.month=6;
    var n=G.world.npcs.filter(function(x){return x.alive&&x.status==='active';})[0];
    if(!n) return {err:'no npc'};
    var rel=getRel(n.id);
    var out={};
    function needOf(k){var a=INTERACT.filter(function(x){return x.key===k;})[0];return a?a.need(n,rel):'NOACT';}
    n.status='transfer';
    out.supNeed=needOf('suppress'); out.supMsg=needOf('suppress');
    G.energy=100; var q0=G.queue.length;
    interact(n.id,'suppress');
    out.supEnergy=G.energy; out.supQueue=G.queue.length-q0;
    n.status='investigate'; n.caseBy='power';
    out.framNeed=needOf('frame'); G.energy=100; q0=G.queue.length;
    interact(n.id,'frame');
    out.framEnergy=G.energy; out.framQueue=G.queue.length-q0;
    n.status='active'; n.closeTag='appointee';
    out.apptNeed=needOf('appoint'); G.energy=100; q0=G.queue.length;
    interact(n.id,'appoint');
    out.apptEnergy=G.energy; out.apptQueue=G.queue.length-q0;
    return out;
  })()`);
  ok("C1 已调走者再打压被拦、不扣精力",
    !C.err && /不在原来的位子上/.test(C.supNeed || '') && C.supEnergy === 100 && C.supQueue === 0, C);
  ok("C2 已立案者再安排罪名被拦、不扣精力",
    !C.err && /已经立了案/.test(C.framNeed || '') && C.framEnergy === 100 && C.framQueue === 0, C);
  ok("C3 已提拔者再提拔被拦、不扣精力",
    !C.err && /已经是你提拔上来的人/.test(C.apptNeed || '') && C.apptEnergy === 100 && C.apptQueue === 0, C);

  /* D. 人物结果与回执配图：key/文本规则按事由配图，不再掉到 meet-report */
  const D = await page.eval(`(function(){
    G.rank=6; G.energy=100; G.queue.length=0; G.screen=null; G.sched.cur=0; G.month=6;
    var n=G.world.npcs.filter(function(x){return x.alive&&x.status==='active';})[0];
    if(!n) return {err:'no npc'};
    n.status='active'; n.closeTag=''; n.close=true;
    var rel=getRel(n.id); rel.trust=85; rel.like=60; rel.fear=20;
    /* 确保够得着：同层或高一级以内 */
    try{ if(typeof reachOf==='function' && reachOf(n)>=2){ G.rank=npcRankFine(n); } }catch(e){}
    G.world.bonds=G.world.bonds||[];
    var canTouch=(typeof HX!=='undefined'&&HX.reach&&HX.reach.canTouch)?HX.reach.canTouch(n):true;
    var res={canTouch:canTouch,rank:G.rank,ntier:n.tier};
    if(!canTouch){ return res; }
    interact(n.id,'probe');
    var pr=G.queue.length&&G.queue[G.queue.length-1].personResult?G.queue[G.queue.length-1].personResult:null;
    res.prKey=pr?pr.key:'';
    res.prAct=pr?pr.act:'';
    render();
    var m=document.querySelector('.modal .hxa-tip .hxa-img');
    res.prSrc=m?m.getAttribute('src'):'';
    G.queue=[{personResult:{name:n.name,act:'打压排挤',ok:true,msg:'几番运作，'+n.name+'被挪去了闲职。',key:'suppress'}}];
    render();
    var m2=document.querySelector('.modal .hxa-tip .hxa-img');
    res.supSrc=m2?m2.getAttribute('src'):'';
    G.queue=[{tip:{title:'他没有答应 · '+n.name,msg:n.name+'听完只是笑了笑，说“这种事我不掺和”。\\n你没法确定他会不会转头就说出去。',ok:false}}];
    render();
    var m3=document.querySelector('.tip-modal .hxa-tip .hxa-img');
    res.noSrc=m3?m3.getAttribute('src'):'';
    G.queue=[{tip:{title:'拉来帮手 · '+n.name,msg:n.name+'答应暗中相助。',ok:true}}];
    render();
    var m4=document.querySelector('.tip-modal .hxa-tip .hxa-img');
    res.helpSrc=m4?m4.getAttribute('src'):'';
    G.queue.length=0; render();
    res.ids={
      probe:HX.assets.forEvent({title:'旁敲侧击',text:'',key:'probe'}),
      suppress:HX.assets.forEvent({title:'打压排挤',text:'',key:'suppress'}),
      no:HX.assets.forEvent({title:'他没有答应 · 某',text:'这种事我不掺和',key:''}),
      help:HX.assets.forEvent({title:'拉来帮手 · 某',text:'答应暗中相助',key:''})
    };
    return res;
  })()`);
  ok("D1 人物结果携带动作 key，配图按事由落到实景且不是 meet-report",
    !D.err && D.canTouch && D.prKey === 'probe' && /office-staff\.jpg/.test(D.prSrc) && D.ids.probe === 'office-staff', D);
  ok("D2 打压排挤回执配 meet-appoint",
    !D.err && /meet-appoint\.jpg/.test(D.supSrc) && D.ids.suppress === 'meet-appoint', D);
  ok("D3 他没有答应/拉来帮手回执不落会议汇报",
    !D.err && /office-staff\.jpg/.test(D.noSrc) && D.ids.no === 'office-staff' && D.ids.help === 'office-staff', D);

  /* E. 旧档/旧对象兼容：scheme 无 refused 不报错；toneShow 无 made 可生成一次 */
  const E = await page.eval(`(function(){
    var oldS={id:'scOld',key:'sway',name:'拉拢',target:'x',tname:'旧',status:'active',agents:[],power:20,leak:0,progress:10,phase:'prep'};
    G.schemes=[oldS];
    var list=agentCandidates('scOld');
    var refusedOk=Array.isArray(oldS.refused);
    return {refusedOk:refusedOk,listArr:Array.isArray(list)};
  })()`);
  ok("E1 旧谋划无 refused 字段兼容为空数组", E.refusedOk && E.listArr, E);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY batch101b " + (bad === 0 ? (pass + " OK") : ("FAIL " + bad + "/" + (pass + bad))));
  if (bad) process.exitCode = 1;
}
