// 体验打磨第二十一批：开局向导与选择控件的可访问语义（aria-pressed / aria-current / aria-disabled）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 600));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");

  const th = `(function(){
    function ap(e){return e.getAttribute('aria-pressed');}
    function okOne(e){var a=ap(e),on=e.classList.contains('on');return (a==='true'||a==='false')&&((a==='true')===on);}
    function info(els){
      var bad=[],tr=0,dis=0;
      for(var i=0;i<els.length;i++){
        if(els[i].getAttribute('aria-disabled')==='true')dis++;
        if(!okOne(els[i]))bad.push((els[i].className||els[i].tagName)+'|ap='+ap(els[i])+'|on='+els[i].classList.contains('on'));
        if(ap(els[i])==='true')tr++;
      }
      return {n:els.length,tr:tr,disabled:dis,bad:bad.slice(0,3)};
    }
    function q(sel){return document.querySelectorAll('#app '+sel);}
    function stepOf(sel){for(var s=0;s<=6;s++){startStepGo(s);if(q(sel).length)return s;}return -1;}
    function clickInactive(sel){
      var els=q(sel),pick=null;
      for(var i=0;i<els.length;i++){if(els[i].getAttribute('aria-disabled')!=='true'&&!els[i].classList.contains('on')){pick=els[i];break;}}
      if(!pick)return {noInactive:true};
      var oc=pick.getAttribute('onclick')||'';
      pick.click();
      var after=q(sel),same=null;
      for(var j=0;j<after.length;j++){if((after[j].getAttribute('onclick')||'')===oc){same=after[j];break;}}
      return {after:info(after),sameOn:same?same.classList.contains('on'):false,sameAp:same?ap(same):null};
    }
    return {ap:ap,okOne:okOne,info:info,q:q,stepOf:stepOf,clickInactive:clickInactive};
  })()`;

  /* A. 步骤条 aria-current */
  const A = await page.eval(`(function(){
    var t=${th},res={};
    startStepGo(0);
    var ws=t.q('.wstep');
    var cur=[],bad=[];
    for(var i=0;i<ws.length;i++){
      var c=ws[i].getAttribute('aria-current'),on=ws[i].classList.contains('on');
      if(c==='step')cur.push(i);
      if((c==='step')!==on)bad.push(i+'|c='+c+'|on='+on);
    }
    res.n=ws.length;res.cur=cur.slice();res.bad=bad;
    var pick=null;
    for(var j=0;j<ws.length;j++){if(!ws[j].classList.contains('on')){pick=j;break;}}
    if(pick!==null){
      ws[pick].click();
      var ws2=t.q('.wstep'),cur2=[],on2=[];
      for(var k=0;k<ws2.length;k++){if(ws2[k].getAttribute('aria-current')==='step')cur2.push(k);if(ws2[k].classList.contains('on'))on2.push(k);}
      res.pick=pick;res.cur2=cur2;res.on2=on2;
    }
    startStepGo(0);
    return res;
  })()`);
  chk(A.n === 7 && A.cur.length === 1 && A.cur[0] === 0 && A.bad.length === 0 && A.pick !== null
      && A.cur2.length === 1 && A.cur2[0] === A.pick && A.on2.length === 1 && A.on2[0] === A.pick,
    "开局向导 7 步步骤条 aria-current=\"step\" 与当前步一致且点击切换同步", A);

  /* B. 难度卡 */
  const B = await page.eval(`(function(){
    var t=${th};
    startStepGo(t.stepOf('.diff-card'));
    var els=t.q('.diff-card'),before=t.info(els),c=t.clickInactive('.diff-card');
    startStepGo(0);
    return {before:before,c:c};
  })()`);
  chk(B.before.n === 5 && B.before.bad.length === 0 && B.before.tr === 1
      && B.c && !B.c.noInactive && B.c.after.bad.length === 0 && B.c.after.tr === 1 && B.c.sameOn && B.c.sameAp === "true",
    "开局第 1 步难度四档/自定义卡 aria-pressed 单选一致且点击同步", B);

  /* C. 家庭与成长四组背景卡 */
  const C = await page.eval(`(function(){
    var t=${th};
    startStepGo(t.stepOf('.bg-group .bg-card'));
    var groups=t.q('.bg-group'),out={groups:groups.length,bad:[],trBad:0,pick:null};
    for(var g=0;g<groups.length;g++){
      var cards=groups[g].querySelectorAll('.bg-card'),inf=t.info(cards);
      if(inf.tr!==1)out.trBad++;
      if(inf.bad.length)out.bad.push({g:g,bad:inf.bad});
    }
    var first=groups[0].querySelectorAll('.bg-card'),pick=null;
    for(var i=0;i<first.length;i++){if(!first[i].classList.contains('on')){pick=first[i];break;}}
    if(pick){
      var oc=pick.getAttribute('onclick');
      pick.click();
      var g0=t.q('.bg-group')[0],after=t.info(g0.querySelectorAll('.bg-card'));
      var same=null,els=g0.querySelectorAll('.bg-card');
      for(var j=0;j<els.length;j++){if((els[j].getAttribute('onclick')||'')===oc){same=els[j];break;}}
      out.pick={after:after,sameOn:same?same.classList.contains('on'):false,sameAp:same?same.getAttribute('aria-pressed'):null};
    }
    startStepGo(0);
    return out;
  })()`);
  chk(C.groups === 4 && C.bad.length === 0 && C.trBad === 0 && C.pick
      && C.pick.after.bad.length === 0 && C.pick.after.tr === 1 && C.pick.sameOn && C.pick.sameAp === "true",
    "开局第 2 步四组背景卡各自 aria-pressed 单选一致且点击同步", C);

  /* D. 档案来路（含灰格不可选、不填一项） */
  const D = await page.eval(`(function(){
    var t=${th};
    startStepGo(t.stepOf('.tr-card'));
    var els=t.q('.tr-card'),inf=t.info(els),out={before:inf};
    var offN=0,offBad=[];
    for(var i=0;i<els.length;i++){
      if(els[i].classList.contains('off')){
        offN++;
        if(els[i].getAttribute('aria-disabled')!=='true'||els[i].getAttribute('aria-pressed')!=='false'||els[i].classList.contains('on'))offBad.push(i);
      }else if(els[i].getAttribute('aria-disabled')==='true')offBad.push('en'+i);
    }
    out.offN=offN;out.offBad=offBad;
    var offPick=null,onPick=null;
    for(var j=0;j<els.length;j++){
      if(offPick===null&&els[j].classList.contains('off'))offPick=els[j];
      if(onPick===null&&!els[j].classList.contains('off')&&!els[j].classList.contains('on')&&(els[j].getAttribute('onclick')||'').indexOf("pickTrait('')")<0)onPick=els[j];
    }
    if(offPick){
      offPick.click();
      var sameOff=null,els2=t.q('.tr-card');
      for(var k=0;k<els2.length;k++){if((els2[k].getAttribute('onclick')||'')===(offPick.getAttribute('onclick')||''))sameOff=els2[k];}
      out.offClick=sameOff?{on:sameOff.classList.contains('on'),ap:sameOff.getAttribute('aria-pressed')}:null;
    }
    if(onPick){
      var oc=onPick.getAttribute('onclick');
      onPick.click();
      var same=null,els3=t.q('.tr-card');
      for(var m=0;m<els3.length;m++){if(els3[m].getAttribute('onclick')===oc){same=els3[m];break;}}
      out.onClick={after:t.info(els3),sameOn:same?same.classList.contains('on'):false,sameAp:same?same.getAttribute('aria-pressed'):null};
    }
    startStepGo(0);
    return out;
  })()`);
  chk(D.before.n >= 8 && D.before.bad.length === 0 && D.before.tr <= 1 && D.offBad.length === 0
      && D.offN >= 1 && (!D.offClick || (!D.offClick.on && D.offClick.ap === "false"))
      && D.onClick && D.onClick.after.bad.length === 0 && D.onClick.after.tr === 1 && D.onClick.sameOn && D.onClick.sameAp === "true",
    "开局第 3 步档案来路卡片 aria-pressed 一致，灰格 aria-disabled 且点击不被选中", D);

  /* E. 入职途径起步牌 */
  const E = await page.eval(`(function(){
    var t=${th};
    startStepGo(t.stepOf('.og-card'));
    var els=t.q('.og-card'),inf=t.info(els),out={before:inf};
    var offBad=[],offN=0;
    for(var i=0;i<els.length;i++){
      if(els[i].classList.contains('off')){
        offN++;
        if(els[i].getAttribute('aria-disabled')!=='true'||els[i].getAttribute('aria-pressed')!=='false')offBad.push(i);
      }
    }
    out.offN=offN;out.offBad=offBad;
    out.c=t.clickInactive('.og-card');
    startStepGo(0);
    return out;
  })()`);
  chk(E.before.n >= 3 && E.before.bad.length === 0 && E.before.tr === 1 && E.offBad.length === 0
      && E.c && !E.c.noInactive && E.c.after.bad.length === 0 && E.c.after.tr === 1 && E.c.sameOn && E.c.sameAp === "true",
    "开局第 4 步入职途径起步牌 aria-pressed 单选一致，资格不符牌 aria-disabled", E);

  /* F. 报到省份与报到分口 chips */
  const F = await page.eval(`(function(){
    var t=${th};
    var s=t.stepOf('.geo-map .geo-chips button');
    startStepGo(s);
    var home=t.q('.geo-map .geo-chips button'),hInfo=t.info(home),hc=t.clickInactive('.geo-map .geo-chips button');
    startStepGo(s);
    var sec=t.q('.sec-pick .sp-chips button'),sInfo=t.info(sec),sc=sec.length?t.clickInactive('.sec-pick .sp-chips button'):{skipped:true};
    startStepGo(0);
    return {step:s,home:{before:hInfo,c:hc},sec:{before:sInfo,c:sc}};
  })()`);
  function fOk(g, min) {
    return g && g.before && g.before.n >= min && g.before.bad.length === 0 && g.before.tr === 1
      && g.c && (g.c.skipped || (!g.c.noInactive && g.c.after.bad.length === 0 && g.c.after.tr === 1 && g.c.sameOn && g.c.sameAp === "true"));
  }
  chk(F.step >= 0 && fOk(F.home, 5) && fOk(F.sec, 1),
    "开局第 5 步报到省份与报到分口 chips 带 aria-pressed 且单选点击同步", F);

  /* G. 人物预览：性别分段按钮与肖像选择 */
  const G = await page.eval(`(function(){
    var t=${th};
    var s=t.stepOf('.seg button');
    startStepGo(s);
    var seg=t.q('.seg button'),segInfo=t.info(seg),segC=t.clickInactive('.seg button');
    startStepGo(s);
    var pp=t.q('.ppick'),ppInfo=t.info(pp),labels={},dup=0,empty=0;
    for(var i=0;i<pp.length;i++){
      var lb=pp[i].getAttribute('aria-label');
      if(!lb)empty++;else if(labels[lb])dup++;else labels[lb]=1;
    }
    var ppC=t.clickInactive('.ppick');
    startStepGo(0);
    return {step:s,seg:{before:segInfo,c:segC},pp:{n:pp.length,before:ppInfo,empty:empty,dup:dup,c:ppC}};
  })()`);
  chk(G.step >= 0 && G.seg.before.n === 2 && G.seg.before.bad.length === 0 && G.seg.before.tr === 1
      && G.seg.c && !G.seg.c.noInactive && G.seg.c.after.bad.length === 0 && G.seg.c.after.tr === 1 && G.seg.c.sameOn && G.seg.c.sameAp === "true"
      && G.pp.n >= 1 && G.pp.before.bad.length === 0 && G.pp.before.tr === 1 && G.pp.empty === 0 && G.pp.dup === 0
      && (!G.pp.c.skipped && !G.pp.c.noInactive ? (G.pp.c.after.bad.length === 0 && G.pp.c.after.tr === 1 && G.pp.c.sameOn && G.pp.c.sameAp === "true") : true),
    "开局第 6 步性别分段按钮与肖像选择 aria-pressed 一致、肖像标签唯一且点击同步", G);

  /* H. 确认进入：存档位写这档与导入目标档 */
  const H = await page.eval(`(function(){
    var t=${th};
    var s=t.stepOf('.sl-row .ibtn');
    startStepGo(s);
    var slots=t.q('.sl-row .ibtn');
    var pickBtns=[];
    for(var i=0;i<slots.length;i++){if((slots[i].getAttribute('onclick')||'').indexOf('pickSlot(')>=0)pickBtns.push(slots[i]);}
    var sBefore=t.info(pickBtns);
    var pick=null;
    for(var j=0;j<pickBtns.length;j++){if(!pickBtns[j].classList.contains('on')){pick=pickBtns[j];break;}}
    var sClick=null;
    if(pick){
      var oc=pick.getAttribute('onclick');pick.click();
      var els=t.q('.sl-row .ibtn'),same=null,all=[];
      for(var k=0;k<els.length;k++){if((els[k].getAttribute('onclick')||'').indexOf('pickSlot(')>=0)all.push(els[k]);if((els[k].getAttribute('onclick')||'')===oc)same=els[k];}
      sClick={after:t.info(all),sameOn:same?same.classList.contains('on'):false,sameAp:same?same.getAttribute('aria-pressed'):null};
    }
    var imp=[];
    var allb=document.querySelectorAll('#app .mp-pick button');
    for(var m=0;m<allb.length;m++){if((allb[m].getAttribute('onclick')||'').indexOf('setImpSlot(')>=0)imp.push(allb[m]);}
    var iBefore=t.info(imp),iClick=null;
    var ipick=null;
    for(var n=0;n<imp.length;n++){if(!imp[n].classList.contains('on')){ipick=imp[n];break;}}
    if(ipick){
      var oc2=ipick.getAttribute('onclick');ipick.click();
      var els2=document.querySelectorAll('#app .mp-pick button'),all2=[],same2=null;
      for(var q=0;q<els2.length;q++){if((els2[q].getAttribute('onclick')||'').indexOf('setImpSlot(')>=0){all2.push(els2[q]);if((els2[q].getAttribute('onclick')||'')===oc2)same2=els2[q];}}
      iClick={after:t.info(all2),sameOn:same2?same2.classList.contains('on'):false,sameAp:same2?same2.getAttribute('aria-pressed'):null};
    }
    startStepGo(0);
    return {step:s,slot:{before:sBefore,c:sClick},imp:{before:iBefore,c:iClick}};
  })()`);
  function hOk(g, min) {
    return g && g.before && g.before.n >= min && g.before.bad.length === 0 && g.before.tr === 1
      && g.c && !g.c.noInactive && g.c.after.bad.length === 0 && g.c.after.tr === 1 && g.c.sameOn && g.c.sameAp === "true";
  }
  chk(H.step >= 0 && hOk(H.slot, 3) && hOk(H.imp, 3),
    "开局确认步保存档选择与导入目标档 chips 带 aria-pressed 且单选点击同步", H);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish21 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
