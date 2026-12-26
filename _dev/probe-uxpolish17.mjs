// 体验打磨第十七批：余下页签与切换控件补齐 aria-pressed，且与选中态同步
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 400));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");

  const th = `(function(){
    var SEL='.eco-tab,.pn-tab,.gd-lay,.rom-tab,.itl-tab,.itl-chip,.mus-tab,.bk-tab,.stk-tab,.es-tab,.wa-tab,.polx-tab,.lt-chip';
    function isToggleWa(e){
      var oc=e.getAttribute('onclick')||'';
      return oc.indexOf('setNewsFilter(')>=0||e.classList.contains('on');
    }
    function isToggleItl(e){
      var oc=e.getAttribute('onclick')||'';
      return e.tagName==='BUTTON' && (oc.indexOf('setCont(')>=0 || oc.indexOf('setTier(')>=0 || oc.indexOf('setLogKind(')>=0);
    }
    function toggles(root){
      if(!root)return [];
      var out=[],els=root.querySelectorAll(SEL);
      for(var i=0;i<els.length;i++){if(els[i].classList.contains('itl-chip')&&!isToggleItl(els[i]))continue;out.push(els[i]);}
      var ws=root.querySelectorAll('.wa-chip');
      for(var j=0;j<ws.length;j++){if(isToggleWa(ws[j]))out.push(ws[j]);}
      return out;
    }
    function bad(root){
      var ts=toggles(root),out=[];
      for(var i=0;i<ts.length;i++){
        var e=ts[i],ap=e.getAttribute('aria-pressed'),on=e.classList.contains('on');
        if((ap!=='true'&&ap!=='false')||((ap==='true')!==on))
          out.push((e.className||e.tagName)+'|ap='+ap+'|on='+on+'|'+(e.getAttribute('onclick')||'').slice(0,26));
      }
      return out;
    }
    function groupInfo(sel,root){
      var els=(root||document).querySelectorAll(sel),tr=0,bd=[];
      for(var i=0;i<els.length;i++){
        var e=els[i],ap=e.getAttribute('aria-pressed'),on=e.classList.contains('on');
        if(ap==='true')tr++;
        if((ap!=='true'&&ap!=='false')||((ap==='true')!==on))bd.push(i);
      }
      return {n:els.length,tr:tr,bad:bd.length};
    }
    function clickInactive(sel,root,label){
      root=root||document;
      var els=root.querySelectorAll(sel),pick=null;
      for(var i=0;i<els.length;i++){if(!els[i].classList.contains('on')){pick=els[i];break;}}
      if(!pick){var g=groupInfo(sel,root);return {n:g.n,tr:g.tr,bad:g.bad,noInactive:true};}
      var oc=pick.getAttribute('onclick'),txt=(pick.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40);
      pick.click();
      var after=(root||document).querySelectorAll(sel),same=null;
      for(var j=0;j<after.length;j++){
        if(after[j].getAttribute('onclick')===oc&&(after[j].textContent||'').replace(/\\s+/g,' ').trim().slice(0,40)===txt){same=after[j];break;}
      }
      var g2=groupInfo(sel,root);
      return {n:after.length,tr:g2.tr,bad:g2.bad,tag:pick.tagName,
        sameAp:same?same.getAttribute('aria-pressed'):null,
        sameOn:same?same.classList.contains('on'):false};
    }
    return {toggles:toggles,bad:bad,groupInfo:groupInfo,clickInactive:clickInactive};
  })()`;

  /* A. 入局页更新公告版本页签 */
  const A = await page.eval(`(function(){
    var t=${th};
    if(!document.querySelector('.pn'))return {err:'no-pn'};
    if(!document.querySelector('.pn.pn-open'))pnToggle();
    var g=t.groupInfo('.pn-tab',document);
    var c=t.clickInactive('.pn-tab',document);
    var more=0,cur=document.querySelector('.pn-tab.on');
    if(cur){
      var oc=cur.getAttribute('onclick');
      var all=document.querySelectorAll('.pn-tab');
      for(var i=0;i<all.length;i++){if(all[i].getAttribute('onclick')!==oc)more++;}
      if(more){all[0].click();}
    }
    return {g:g,c:c};
  })()`);
  chk(!A.err && A.g.n >= 2 && A.g.bad === 0 && A.g.tr === 1 && !A.c.noInactive
      && A.c.n >= 2 && A.c.bad === 0 && A.c.tr === 1 && A.c.sameOn && A.c.sameAp === "true",
    "入局页更新公告版本页签带 aria-pressed，切换后选中态跟随", A);

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  /* B. 全屏页扫描：所有已知页签/切换组均带 aria-pressed 且与 on 态一致 */
  const B = await page.eval(`(function(){
    var t=${th};
    var names=['admin','annals','bank','budget','charter','command','crforce','crisis','dossier','economy','election','ent','estate','factions','family','forecast','gazette','globe','handbook','hh','history','intl','items','leadership','live','map','meeting','memoir','music','news','poker','policy','rank','slots','stock','timeline','travel','visit','warhome','worldarc'];
    var total=0,bad=[],opened=0;
    for(var i=0;i<names.length;i++){
      try{
        closeScreen();G.screen=names[i];render();
        if(!document.querySelector('#app .screen,#app .stk-wrap'))continue;
        opened++;
        var ts=t.toggles(document.getElementById('app'));
        total+=ts.length;
        var bd=t.bad(document.getElementById('app'));
        if(bd.length)bad.push(names[i]+':'+bd.slice(0,2).join(','));
      }catch(e){bad.push(names[i]+':err');}
    }
    closeScreen();render();
    return {opened:opened,total:total,badN:bad.length,bad:bad.slice(0,5)};
  })()`);
  chk(B.opened >= 35 && B.total >= 20 && B.badN === 0,
    "全屏页扫描到的页签/切换控件均有正确 aria-pressed 且与 on 态一致", B);

  /* C. 各模块页签实际点击切换后 aria-pressed 跟随重绘 */
  const C = await page.eval(`(function(){
    var t=${th};
    var cases=[
      ['economy','economy','.eco-tab'],
      ['bank','bank','.bk-tab'],
      ['estate','estate','.es-tab'],
      ['stock','stock','.stk-tab'],
      ['intl','intl','.itl-tab'],
      ['family','family','.rom-tab'],
      ['music','music','.mus-tab']
    ];
    var out={};
    for(var i=0;i<cases.length;i++){
      try{
        closeScreen();openScreen(cases[i][1]);
        if(cases[i][0]==='stock'){
          var sb=document.querySelector('#app .stk-btn');
          if(sb)sb.click();
        }
        out[cases[i][0]]=t.clickInactive(cases[i][2],document);
      }catch(e){out[cases[i][0]]={err:String(e).slice(0,80)};}
    }
    closeScreen();render();
    return out;
  })()`);
  let cOk = true, cInfo = {};
  for (const k of ["economy","bank","estate","stock","intl","family","music"]) {
    const r = C[k] || {};
    const ok = !r.err && r.n >= 2 && r.bad === 0 && r.tr === 1 && !r.noInactive && r.sameOn && r.sameAp === "true";
    if (!ok) { cOk = false; cInfo[k] = r; }
  }
  chk(cOk, "经济/银行/房产/证券/列国/家族/音乐页签点击切换后 aria-pressed 正确更新", cInfo);

  /* D. 世界档案新闻筛选（年份/类别/重要性） */
  const D = await page.eval(`(function(){
    var t=${th};
    closeScreen();openScreen('worldarc');
    if(window.HX&&HX.worldArc&&HX.worldArc.setTab)HX.worldArc.setTab('news');
    function group(key){
      var bs=document.querySelectorAll('#app .wa-chip'),arr=[];
      for(var i=0;i<bs.length;i++){
        var oc=bs[i].getAttribute('onclick')||'';
        if(oc.indexOf("setNewsFilter('"+key+"'")>=0)arr.push(bs[i]);
      }
      return arr;
    }
    function info(key){
      var arr=group(key),tr=0,bad=0,onCount=0;
      for(var i=0;i<arr.length;i++){
        var ap=arr[i].getAttribute('aria-pressed'),on=arr[i].classList.contains('on');
        if(ap==='true')tr++;
        if(on)onCount++;
        if((ap!=='true'&&ap!=='false')||((ap==='true')!==on))bad++;
      }
      return {n:arr.length,tr:tr,onCount:onCount,bad:bad};
    }
    function click(key){
      var before=info(key),arr=group(key),pick=null;
      for(var i=0;i<arr.length;i++){if(!arr[i].classList.contains('on')){pick=arr[i];break;}}
      if(!pick)return {before:before,noInactive:true};
      var oc=pick.getAttribute('onclick');
      pick.click();
      var after=group(key),same=null,tr=0,bad=0;
      for(var j=0;j<after.length;j++){
        var ap=after[j].getAttribute('aria-pressed'),on=after[j].classList.contains('on');
        if(ap==='true')tr++;
        if((ap!=='true'&&ap!=='false')||((ap==='true')!==on))bad++;
        if(after[j].getAttribute('onclick')===oc)same=after[j];
      }
      return {before:before,after:{n:after.length,tr:tr,bad:bad,sameAp:same?same.getAttribute('aria-pressed'):null,sameOn:same?same.classList.contains('on'):false}};
    }
    var res={year:click('year'),cat:click('cat'),imp:click('imp')};
    closeScreen();render();
    return res;
  })()`);
  const dOk = ["year","cat","imp"].every((k) => {
    const r = D[k] || {};
    return r.before && r.before.n >= 1 && r.before.bad === 0 && r.before.tr === 1
      && !r.noInactive && r.after && r.after.n >= 1 && r.after.bad === 0 && r.after.tr === 1
      && r.after.sameOn && r.after.sameAp === "true";
  });
  chk(dOk, "世界档案新闻年份/类别/重要性筛选点击后 aria-pressed 保持单选同步", D);

  /* E. 政策任期页签、地图图层、人物年代轴 */
  const E = await page.eval(`(function(){
    var t=${th};
    var out={};
    try{
      closeScreen();openScreen('policy');
      out.policy=t.groupInfo('.polx-tab',document);
      if(out.policy.n>1)out.policyClick=t.clickInactive('.polx-tab',document);
      else out.policyClick={skipped:true};
    }catch(e){out.policy={err:String(e).slice(0,80)};}
    try{
      closeScreen();openScreen('map');
      var k=(typeof mapSelGet==='function'&&mapSelGet().k)||'P01';
      mapPick(k);
      out.map=t.groupInfo('.gd-lay',document);
      out.mapClick=t.clickInactive('.gd-lay',document);
      if(typeof mapGo==='function')mapGo(0);
    }catch(e){out.map={err:String(e).slice(0,80)};}
    try{
      closeScreen();G.screen='dossier';render();
      var found=false,id=null;
      var npcs=G.world.npcs||[];
      for(var i=0;i<npcs.length&&i<40;i++){
        openPerson(npcs[i].id);
        if(document.querySelectorAll('.lt-chip').length){found=true;id=npcs[i].id;break;}
        closePerson();
      }
      out.person={found:found,id:id};
      if(found){
        out.personInfo=t.groupInfo('.lt-chip',document);
        out.personClick=t.clickInactive('.lt-chip',document);
        closePerson();
      }
    }catch(e){out.person={err:String(e).slice(0,80)};}
    closeScreen();render();
    return out;
  })()`);
  const ePolicy = !E.policy.err && E.policy.n >= 1 && E.policy.bad === 0 && E.policy.tr === 1
    && (E.policyClick.skipped || (!E.policyClick.err && E.policyClick.n >= 2 && E.policyClick.bad === 0 && E.policyClick.tr === 1 && E.policyClick.sameOn));
  const eMap = !E.map.err && E.map.n === 3 && E.map.bad === 0 && E.map.tr === 1
    && E.mapClick.n === 3 && E.mapClick.bad === 0 && E.mapClick.tr === 1 && E.mapClick.sameOn && E.mapClick.sameAp === "true";
  const ePerson = !E.person.err && E.person.found && E.personInfo.n >= 1 && E.personInfo.bad === 0
    && E.personInfo.tr === 1 && (E.personClick.noInactive || (E.personClick.n >= 1 && E.personClick.bad === 0 && E.personClick.tr === 1 && E.personClick.sameOn));
  chk(ePolicy, "政策任期页签带 aria-pressed 且切换同步", E);
  chk(eMap, "地图经济/人口/地形图层按钮带 aria-pressed 且点击切换同步", E.map || E);
  chk(ePerson, "人物档案年代筛选 chip 带 aria-pressed 且点击同步", E.person || E);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish17 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
