// 体验打磨第十八批：剩余页签/切换控件补齐 aria-pressed，含地图图层直接改 DOM 的同步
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
    function okOne(e){
      var ap=e.getAttribute('aria-pressed'),on=e.classList.contains('on');
      return (ap==='true'||ap==='false')&&((ap==='true')===on);
    }
    function badOf(els){
      var out=[];
      for(var i=0;i<els.length;i++){
        if(!okOne(els[i]))out.push((els[i].className||els[i].tagName)+'|ap='+els[i].getAttribute('aria-pressed')+'|on='+els[i].classList.contains('on'));
      }
      return out;
    }
    function key(e){return (e.getAttribute('onclick')||'');}
    function byClick(root,sel,part){
      var els=(root||document).querySelectorAll(sel),out=[];
      for(var i=0;i<els.length;i++){if(!part||(els[i].getAttribute('onclick')||'').indexOf(part)>=0)out.push(els[i]);}
      return out;
    }
    function info(els){
      var tr=0,onN=0;
      for(var i=0;i<els.length;i++){
        if(els[i].getAttribute('aria-pressed')==='true')tr++;
        if(els[i].classList.contains('on'))onN++;
      }
      return {n:els.length,tr:tr,onN:onN,bad:badOf(els).slice(0,3)};
    }
    function clickInactive(root,sel,part){
      root=root||document;
      var els=byClick(root,sel,part),pick=null;
      for(var i=0;i<els.length;i++){if(!els[i].classList.contains('on')){pick=els[i];break;}}
      if(!pick)return {before:info(els),noInactive:true};
      var k=key(pick);
      pick.click();
      var after=byClick(root,sel,part),same=null;
      for(var j=0;j<after.length;j++){if(key(after[j])===k){same=after[j];break;}}
      return {before:info(els),after:info(after),sameOn:same?same.classList.contains('on'):false,sameAp:same?same.getAttribute('aria-pressed'):null};
    }
    return {okOne:okOne,badOf:badOf,byClick:byClick,info:info,clickInactive:clickInactive};
  })()`;

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  /* A. 地图全国图层按钮（含 mpSetLayer 直接改 DOM 的 aria 同步）与下钻公路开关 */
  const A = await page.eval(`(function(){
    var t=${th};
    closeScreen();openScreen('map');
    if(typeof mapGo==='function')mapGo(0);
    var root=document.getElementById('app');
    var lays=t.byClick(root,'.mp-lay','mpSetLayer');
    var before=t.info(lays),data0=[];
    for(var i=0;i<lays.length;i++)data0.push(lays[i].getAttribute('data-layer'));
    var pick=null;
    for(var j=0;j<lays.length;j++){if(!lays[j].classList.contains('on')){pick=lays[j];break;}}
    if(!pick)return {before:before,noInactive:true};
    var pk=pick.getAttribute('data-layer');
    pick.click();
    var lays2=t.byClick(document.getElementById('app'),'.mp-lay','mpSetLayer');
    var cls=null;
    for(var k=0;k<lays2.length;k++){if(lays2[k].getAttribute('data-layer')===pk)cls=lays2[k];}
    var afterClick=t.info(lays2);
    var clickSameOn=cls?cls.classList.contains('on'):false,clickSameAp=cls?cls.getAttribute('aria-pressed'):null;
    var other=null;
    for(var m=0;m<data0.length;m++){if(data0[m]!==pk){other=data0[m];break;}}
    if(other&&typeof mpSetLayer==='function')mpSetLayer(other);
    var lays3=t.byClick(document.getElementById('app'),'.mp-lay','mpSetLayer');
    var afterDirect=t.info(lays3);
    var directSame=null;
    for(var n=0;n<lays3.length;n++){if(lays3[n].getAttribute('data-layer')===other)directSame=lays3[n];}
    var hwRes=null;
    try{
      closeScreen();openScreen('map');
      var k0=(typeof mapSelGet==='function'&&mapSelGet().k)||'P01';
      mapPick(k0);
      var hw=t.byClick(document.getElementById('app'),'.gd-hwbtn','toggleHighway');
      var hwBefore=hw.length?t.okOne(hw[0]):null,hwOn0=hw.length?hw[0].classList.contains('on'):null;
      if(hw.length)hw[0].click();
      var hw2=t.byClick(document.getElementById('app'),'.gd-hwbtn','toggleHighway');
      hwRes={n:hw.length,n2:hw2.length,before:hwBefore,on0:hwOn0,on1:hw2.length?hw2[0].classList.contains('on'):null,ap1:hw2.length?hw2[0].getAttribute('aria-pressed'):null,ok2:hw2.length?t.okOne(hw2[0]):false};
      if(typeof mapGo==='function')mapGo(0);
    }catch(e){hwRes={err:String(e).slice(0,80)};}
    closeScreen();render();
    return {before:before,afterClick:afterClick,sameOn:clickSameOn,sameAp:clickSameAp,
      afterDirect:afterDirect,directOn:directSame?directSame.classList.contains('on'):false,directAp:directSame?directSame.getAttribute('aria-pressed'):null,hw:hwRes};
  })()`);
  const aLay = A.before && A.before.n >= 3 && A.before.bad.length === 0 && A.before.tr === 1 && !A.noInactive
    && A.afterClick && A.afterClick.n >= 3 && A.afterClick.bad.length === 0 && A.afterClick.tr === 1 && A.sameOn && A.sameAp === "true"
    && A.afterDirect && A.afterDirect.n >= 3 && A.afterDirect.bad.length === 0 && A.afterDirect.tr === 1 && A.directOn && A.directAp === "true";
  const aHw = A.hw && !A.hw.err && A.hw.n === 1 && A.hw.n2 === 1 && A.hw.before && A.hw.ok2 && A.hw.on1 !== A.hw.on0
    && ((A.hw.ap1 === "true") === A.hw.on1);
  chk(aLay, "地图全国图层按钮 aria-pressed 与选中态一致，点击与 mpSetLayer 直接切换均同步", A);
  chk(aHw, "地图下钻公路图层按钮点击后 aria-pressed 与状态同步翻转", A.hw);

  /* B. 列国详情子页签 */
  const B = await page.eval(`(function(){
    var t=${th};
    closeScreen();openScreen('intl');
    if(HX.intl && HX.intl.setView)HX.intl.setView('list');
    var card=document.querySelector('#app .itl-card')||document.querySelector('#app [data-id]');
    if(!card)return {err:'no-card'};
    card.click();
    var tabs=t.byClick(document.getElementById('app'),'.itl-dtab','HX.intl.setDetailTab');
    var before=t.info(tabs);
    var c=t.clickInactive(document.getElementById('app'),'.itl-dtab','HX.intl.setDetailTab');
    closeScreen();render();
    return {before:before,c:c};
  })()`);
  chk(!B.err && B.before.n === 5 && B.before.bad.length === 0 && B.before.tr === 1
      && B.c && !B.c.noInactive && B.c.after.n === 5 && B.c.after.bad.length === 0 && B.c.after.tr === 1 && B.c.sameOn && B.c.sameAp === "true",
    "列国详情关系/经贸/情报/区划/派系页签带 aria-pressed 且点击切换同步", B);

  /* C. 年表筛选按钮 */
  const C = await page.eval(`(function(){
    var t=${th};
    closeScreen();openScreen('timeline');
    var root=document.getElementById('app');
    var before=t.info(t.byClick(root,'.tl-f','HX.timeline.setFilter'));
    var c=t.clickInactive(root,'.tl-f','HX.timeline.setFilter');
    closeScreen();render();
    return {before:before,c:c};
  })()`);
  chk(C.before && C.before.n >= 2 && C.before.bad.length === 0 && C.before.tr === 1
      && C.c && !C.c.noInactive && C.c.after.n >= 2 && C.c.after.bad.length === 0 && C.c.after.tr === 1 && C.c.sameOn && C.c.sameAp === "true",
    "年表筛选按钮带 aria-pressed 且点击切换同步", C);

  /* D. 谈话记录筛选 */
  const D = await page.eval(`(function(){
    var t=${th};
    var npcs=(G.world.npcs||[]).filter(function(n){return !n.dead;});
    if(!npcs.length)return {err:'no-npc'};
    var id=npcs[0].id;
    var r=HX.talk.start(G,id,{via:'visit'});
    if(!r.ok)return {err:r.err||'start-fail'};
    var root=document.getElementById('app');
    var before=t.info(t.byClick(root,'.tl2-t','HX.talk.filter'));
    var c=t.clickInactive(root,'.tl2-t','HX.talk.filter');
    closeScreen();render();
    return {before:before,c:c};
  })()`);
  chk(!D.err && D.before && D.before.n >= 2 && D.before.bad.length === 0 && D.before.tr === 1
      && D.c && !D.c.noInactive && D.c.after.n >= 2 && D.c.after.bad.length === 0 && D.c.after.tr === 1 && D.c.sameOn && D.c.sameAp === "true",
    "谈话记录全部/交涉/摊牌筛选带 aria-pressed 且点击同步", D);

  /* E. 全球经济个股详情 K 线周期与缩放 */
  const E = await page.eval(`(function(){
    var t=${th};
    closeScreen();openScreen('globe');
    HX.globe.act('tab','firms');
    var f=document.querySelector('#app .gl-firm');
    if(!f)return {err:'no-firm'};
    f.click();
    var root=document.getElementById('app');
    var tf=t.byClick(root,'.gl-tf','HX.globe.act');
    var tfBefore=t.info(tf);
    var tfC=t.clickInactive(root,'.gl-tf','HX.globe.act');
    var z=t.byClick(root,'.gl-z','HX.globe.act');
    var zBefore=t.info(z);
    var zC=t.clickInactive(root,'.gl-z','HX.globe.act');
    closeScreen();render();
    return {tfBefore:tfBefore,tfC:tfC,zBefore:zBefore,zC:zC};
  })()`);
  function okGroup(g, c, n) {
    return g && g.n === n && g.bad.length === 0 && g.tr === 1 && c && !c.noInactive
      && c.after.n === n && c.after.bad.length === 0 && c.after.tr === 1 && c.sameOn && c.sameAp === "true";
  }
  chk(!E.err && okGroup(E.tfBefore, E.tfC, 5) && okGroup(E.zBefore, E.zC, 3),
    "全球经济详情 K 线周期与区间缩放按钮带 aria-pressed 且点击同步", E);

  /* F. 历史档案 年份/大事记类别/企业所有制/省级区域 筛选 */
  const F = await page.eval(`(function(){
    var t=${th};
    var out={};
    function test(tab,part,label){
      try{
        closeScreen();openScreen('history');
        HX.histsim.setTab(tab);
        var root=document.getElementById('app');
        var before=t.info(t.byClick(root,'.hs-chip',part));
        var c=t.clickInactive(root,'.hs-chip',part);
        out[label]={before:before,c:c};
      }catch(e){out[label]={err:String(e).slice(0,80)};}
    }
    test('year','HX.histsim.setYear(','year');
    test('chronicle','HX.histsim.setEvType(','chronicle');
    test('enterprises','HX.histsim.setEntKind(','enterprises');
    test('regions','HX.histsim.setProv(','regions');
    closeScreen();render();
    return out;
  })()`);
  let fOk = true, fInfo = {};
  for (const k of ["year","chronicle","enterprises","regions"]) {
    const r = F[k] || {};
    const ok = !r.err && r.before && r.before.n >= 2 && r.before.bad.length === 0 && r.before.tr === 1
      && r.c && !r.c.noInactive && r.c.after.n >= 2 && r.c.after.bad.length === 0 && r.c.after.tr === 1 && r.c.sameOn && r.c.sameAp === "true";
    if (!ok) { fOk = false; fInfo[k] = r; }
  }
  chk(fOk, "历史档案年份/大事记类别/企业所有制/省级区域筛选点击后 aria-pressed 单选同步", fInfo);

  /* G. 出行目的地、物件页签、排行榜、音乐收藏 */
  const G1 = await page.eval(`(function(){
    var t=${th};
    var out={};
    try{
      closeScreen();openScreen('travel');
      var root=document.getElementById('app');
      out.travel={before:t.info(t.byClick(root,'.tr-chip','HX.travel.setDest')),c:t.clickInactive(root,'.tr-chip','HX.travel.setDest')};
    }catch(e){out.travel={err:String(e).slice(0,80)};}
    try{
      closeScreen();openScreen('items');
      var r2=document.getElementById('app');
      out.items={before:t.info(t.byClick(r2,'.iy-chip','HX.items.tab')),c:t.clickInactive(r2,'.iy-chip','HX.items.tab')};
    }catch(e){out.items={err:String(e).slice(0,80)};}
    try{
      closeScreen();openScreen('rank');
      var r3=document.getElementById('app');
      out.rankView={before:t.info(t.byClick(r3,'.tab','setRankView')),c:t.clickInactive(r3,'.tab','setRankView')};
      var r4=document.getElementById('app');
      out.rankMode={before:t.info(t.byClick(r4,'.tab','setRankTab')),c:t.clickInactive(r4,'.tab','setRankTab')};
    }catch(e){out.rank={err:String(e).slice(0,80)};}
    try{
      closeScreen();openScreen('music');
      var r5=document.getElementById('app');
      out.musicFav={before:t.info(t.byClick(r5,'.mus-btn','HX.music.toggleFav')),c:t.clickInactive(r5,'.mus-btn','toggleFav')};
    }catch(e){out.music={err:String(e).slice(0,80)};}
    closeScreen();render();
    return out;
  })()`);
  function gOk(r, min) {
    return r && !r.err && r.before && r.before.n >= min && r.before.bad.length === 0 && r.before.tr === 1
      && r.c && r.c.after && r.c.after.n >= min && r.c.after.bad.length === 0 && r.c.after.tr === 1 && r.c.sameOn && r.c.sameAp === "true";
  }
  chk(gOk(G1.travel, 2), "出行目的地 chip 带 aria-pressed 且点击切换同步", G1.travel);
  chk(gOk(G1.items, 3), "物件背包/商城/流水页签带 aria-pressed 且点击切换同步", G1.items);
  chk(gOk(G1.rankView, 2) && gOk(G1.rankMode, 2), "排行榜职级切换与榜单模式切换 aria-pressed 独立同步", G1.rankView || G1.rankMode);
  const mf = G1.musicFav;
  chk(mf && !mf.err && mf.before && mf.before.n >= 1 && mf.before.bad.length === 0
      && mf.c && !mf.c.noInactive && mf.c.after && mf.c.after.n >= 1 && mf.c.after.bad.length === 0
      && mf.c.after.tr >= 1 && mf.c.sameOn && mf.c.sameAp === "true",
    "音乐收藏按钮带 aria-pressed 且点击切换同步", G1.musicFav);

  /* H. 入户调查选中与政策清单/任期选中按钮 */
  const H = await page.eval(`(function(){
    var t=${th};
    var out={};
    try{
      closeScreen();openScreen('hh');
      var root=document.getElementById('app');
      out.hh={before:t.info(t.byClick(root,'.hh-pick','HX.hh.select')),c:t.clickInactive(root,'.hh-pick','HX.hh.select')};
    }catch(e){out.hh={err:String(e).slice(0,80)};}
    try{
      closeScreen();openScreen('policy');
      var r2=document.getElementById('app');
      var listBtns=[];
      var mbs=r2.querySelectorAll('.mini-btn');
      for(var i=0;i<mbs.length;i++){
        var oc=mbs[i].getAttribute('onclick')||'';
        if(oc.indexOf('HX.policy.uiPick(')>=0)listBtns.push(mbs[i]);
      }
      var lc=t.clickInactive(r2,'.mini-btn','HX.policy.uiPick(');
      var termBtns=[];
      for(var j=0;j<mbs.length;j++){
        var oc2=mbs[j].getAttribute('onclick')||'';
        if(oc2.indexOf('HX.policy.uiPickTerm(')>=0&&!mbs[j].classList.contains('polx-tab'))termBtns.push(mbs[j]);
      }
      closeScreen();openScreen('policy');
      var r3=document.getElementById('app');
      var tc=termBtns.length?t.clickInactive(r3,'.mini-btn:not(.polx-tab)','HX.policy.uiPickTerm('):{skipped:true};
      out.policy={listBefore:t.info(listBtns),listClick:lc,termBefore:t.info(termBtns),termClick:tc};
    }catch(e){out.policy={err:String(e).slice(0,80)};}
    closeScreen();render();
    return out;
  })()`);
  chk(gOk(H.hh, 1), "入户调查地区选中按钮带 aria-pressed 且点击切换同步", H.hh);
  const pListOk = H.policy && !H.policy.err && H.policy.listBefore && H.policy.listBefore.bad.length === 0
    && H.policy.listBefore.tr <= 1 && H.policy.listClick && !H.policy.listClick.noInactive
    && H.policy.listClick.after.bad.length === 0 && H.policy.listClick.after.tr === 1
    && H.policy.listClick.sameOn && H.policy.listClick.sameAp === "true";
  const pTermSkip = H.policy && !H.policy.err && H.policy.termClick && H.policy.termClick.skipped;
  const pTermOk = pTermSkip || (H.policy && !H.policy.err && H.policy.termBefore && H.policy.termBefore.bad.length === 0
    && H.policy.termBefore.tr === 1 && H.policy.termClick && !H.policy.termClick.noInactive
    && H.policy.termClick.after.bad.length === 0 && H.policy.termClick.after.tr === 1
    && H.policy.termClick.sameOn && H.policy.termClick.sameAp === "true");
  chk(pListOk, "政策清单查看/已选按钮带 aria-pressed 且点击后单选同步", H.policy);
  chk(pTermOk, "政策任期档案查看按钮带 aria-pressed 且点击后单选同步（无历史任期时跳过）", H.policy);

  /* I. 地图候选区县/地市行（存在时校验） */
  const I = await page.eval(`(function(){
    var t=${th};
    try{
      closeScreen();openScreen('map');
      var k0=(typeof mapSelGet==='function'&&mapSelGet().k)||'P01';
      mapPick(k0);
      var rows=t.byClick(document.getElementById('app'),'.pd-row','');
      if(!rows.length)return {skipped:true};
      var before=t.info(rows);
      var c=t.clickInactive(document.getElementById('app'),'.pd-row','');
      closeScreen();render();
      return {skipped:false,before:before,c:c};
    }catch(e){return {err:String(e).slice(0,80)};}
  })()`);
  chk(I.skipped || (!I.err && I.before && I.before.bad.length === 0 && I.before.tr <= 1
      && I.c && I.c.after && I.c.after.bad.length === 0 && I.c.after.tr === 1 && I.c.sameOn && I.c.sameAp === "true"),
    "地图候选地市行（若出现）带 aria-pressed 且选中态同步", I);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish18 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
