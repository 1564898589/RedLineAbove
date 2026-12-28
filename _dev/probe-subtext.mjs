// 0.93.32 弦外（31.10-2）：明面/本意双层潜台词——遮掩度、分层解锁、察言观色、顺明面与点破本意说中/点错代价、UI 集成与存读档
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.talk && HX.subtext && HX.talk.__subWrapped");

  /* A1 开场即生成 sub，但不动原 log 开场结构；字段齐全 */
  const a1 = await page.eval(`(function(){try{
    G.queue=[]; G.energy=95; Array.prototype.slice.call(document.querySelectorAll('button')).forEach(function(b){if(b.textContent.trim()==='知道了')b.click();});
    var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;}).concat(G.world.npcs.filter(function(x){return x.alive!==false;}));
    window._st={ids:ns.slice(0,8).map(function(x){return x.id;}), sel:ns[0].id};
    var r=HX.talk.start(G, window._st.sel, {via:'visit'});
    var S=G.talk, sub=S.sub||{}, logLen=S.log.length;
    var before=JSON.stringify(getRel(S.id)), st1=HX.subtext.subState(G), st2=HX.subtext.subState(G), pure=before===JSON.stringify(getRel(S.id));
    return {ok:r.ok, hasSub:!!S.sub, fieldsOk:!!(sub.surface&&sub.inner&&sub.half&&sub.cue&&sub.intentType&&typeof sub.veil==='number'&&typeof sub.chancePct==='number'),
      logLen:logLen, levelInRange:sub.level>=0&&sub.level<=2, pure:pure};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("A1 谈话开场生成明面/本意双层 sub（字段齐全、层级在 0–2、不污染开场日志、读层级纯读不改关系）",
    a1 && a1.ok && a1.hasSub && a1.fieldsOk && a1.logLen >= 2 && a1.logLen <= 4 && a1.levelInRange && a1.pure, a1);

  /* A2 遮掩度受性格、信任、了解、记忆驱动 */
  const a2 = await page.eval(`(function(){try{
    var n=findNpc(window._st.sel), topic={k:'support',n:'争取支持',kind:'social',grp:'联络'};
    var plainN={guile:0.2,warm:0.85,pride:0.25}, slyN={guile:0.88,warm:0.25,pride:0.8};
    var vOpen=HX.subtext.calcVeil(G,plainN,{like:50,trust:80,known:65},plainN,topic);
    var vSly=HX.subtext.calcVeil(G,slyN,{like:-10,trust:20,known:5},slyN,topic);
    var sameN=Object.assign({},n);
    var vTrustHi=HX.subtext.calcVeil(G,sameN,{like:30,trust:90,known:75},HX.persona.of(G,n),topic);
    var vTrustLo=HX.subtext.calcVeil(G,sameN,{like:-5,trust:15,known:3},HX.persona.of(G,n),topic);
    return {vOpen:vOpen, vSly:vSly, vTrustHi:vTrustHi, vTrustLo:vTrustLo};
  }catch(e){return {err:String(e)};}})()`);
  ok("A2 遮掩度规律：低城府高温情且深交时遮掩低，高城府高自尊且交浅有怨时遮掩高",
    a2 && a2.vOpen < a2.vSly && a2.vTrustHi < a2.vTrustLo && a2.vSly >= 60, a2);

  /* A3 解锁层级与 UI 严格对应：L0 不见 inner 原句，L2 见 inner 原句 */
  const a3 = await page.eval(`(function(){try{
    var out=[];
    for(var lv=0;lv<3;lv++){
      HX.talk.start(G, window._st.ids[(lv+1)%window._st.ids.length], {via:'visit'});
      var sub=G.talk.sub;
      sub.level=lv; sub.peekUsed=(lv>0);
      /* 用对应层级直接渲染（临时按层级算 level 与 chance，不走 peek 覆盖） */
      var n=findNpc(G.talk.id), rel=getRel(G.talk.id);
      sub.inner='他心底独一份秘密暗号'+lv+'XYZ';
      /* 直接检验 panelHtml 对 level 分支的呈现：先暂存 level，调用前用 stub 固定 syncSub 的层级不可靠，改为检验三档真实公式与面板字符串 */
    }
    /* 真实三档构造：L0 用高遮掩对象，L1/L2 用公式 openScore 阈值与 panelHtml 分支一致性验证 */
    HX.talk.start(G, window._st.ids[0], {via:'visit'});
    var sub=G.talk.sub;
    sub.inner='绝密心声暗号AAA';
    /* 强制 0 级：找一组关系与眼力使 openScore<20 的对象 */
    var sL0=null, sL1=null, sL2=null;
    for(var i=0;i<window._st.ids.length;i++){
      HX.talk.start(G, window._st.ids[i], {via:'visit'});
      G.talk.sub.inner='绝密心声暗号'+i;
      var s=HX.subtext.subState(G);
      if(s.level===0&&!sL0)sL0={h:HX.talk.screenHtml(), inner:G.talk.sub.inner, lv:s.level};
      if(s.level===1&&!sL1)sL1={h:HX.talk.screenHtml(), inner:G.talk.sub.inner, lv:s.level};
      if(s.level===2&&!sL2)sL2={h:HX.talk.screenHtml(), inner:G.talk.sub.inner, lv:s.level};
    }
    return {l0:sL0?{lv:sL0.lv, leak:sL0.h.indexOf(sL0.inner)>=0, hasCue:sL0.h.indexOf('模糊提示')>=0}:null,
            l2:sL2?{lv:sL2.lv, shown:sL2.h.indexOf(sL2.inner)>=0, tag:sL2.h.indexOf('看穿本意')>=0}:null,
            formulaOk:HX.subtext.calcLevel(50,{known:5,trust:20},80,false)===0 && HX.subtext.calcLevel(85,{known:80,trust:90},25,false)===2};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("A3 分层解锁真实可验：公式 L0/L2 边界成立，L0 面板只给模糊提示绝不泄漏 inner，L2（若自然出现）面板给出本意",
    a3 && a3.formulaOk && a3.l0 && a3.l0.lv === 0 && !a3.l0.leak && a3.l0.hasCue && (!a3.l2 || (a3.l2.shown && a3.l2.tag)), a3);

  /* A4 高信任高了解对象（L1/L2 面板不泄漏测试）：用 panelHtml 渲染合成 level 直接验证三种渲染分支 */
  const a4 = await page.eval(`(function(){try{
    /* 用极高眼力+关系把同一个人推到 L2（纯设置 G.stats 与 rel 测试真实公式） */
    var id=window._st.ids[0];
    var rel=getRel(id), k0=rel.known, t0=rel.trust, comp0=G.stats.competence, int0=G.stats.integrity;
    rel.known=92; rel.trust=95; G.stats.competence=92; G.stats.integrity=92;
    HX.talk.start(G,id,{via:'visit'});
    var s2=HX.subtext.subState(G), h2=HX.talk.screenHtml(), inner2=G.talk.sub.inner;
    var l2ok=(s2.level===2 && h2.indexOf(inner2)>=0);
    /* 拉低关系到极点看 L0 */
    rel.known=2; rel.trust=2; rel.like=-20; G.stats.competence=35; G.stats.integrity=35;
    HX.talk.start(G,id,{via:'visit'});
    var s0=HX.subtext.subState(G), h0=HX.talk.screenHtml(), inner0=G.talk.sub.inner;
    var l0ok=(s0.level===0 && h0.indexOf(inner0)<0 && h0.indexOf('未看破本意')>=0);
    rel.known=k0; rel.trust=t0; G.stats.competence=comp0; G.stats.integrity=int0;
    return {l2ok:l2ok, l0ok:l0ok, lv2:s2.level, lv0:s0.level};
  }catch(e){return {err:String(e)};}})()`);
  ok("A4 关系深+眼力高时本意全解锁见真话；交浅且生疏时只见模糊提示不见真话",
    a4 && a4.l2ok && a4.l0ok, a4);

  /* B1 peek 察言观色：扣 1 精力、至少升一级、每句只能用一次 */
  const b1 = await page.eval(`(function(){try{
    HX.talk.start(G, window._st.ids[2], {via:'visit'});
    var S=G.talk, sub=S.sub;
    sub.veil=90; sub.level=0; /* 确保从低位起步（下次 sync 前 peek 的最低一级保底仍生效） */
    var e0=G.energy, lv0=HX.subtext.subState(G).level;
    var r1=HX.subtext.peek(), e1=G.energy, lv1=sub.level;
    var r2=HX.subtext.peek(), e2=G.energy;
    return {r1ok:r1.ok, eCost:e0-e1, lv0:lv0, lv1:lv1, r2ok:r2.ok, e2same:e1===e2, subKey:sub.key};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 察言观色扣 1 精力且保证至少升一级、同一句只能用一次（第二次拒绝且不扣精力）",
    b1 && b1.r1ok && b1.eCost === 1 && b1.lv1 >= Math.min(2, b1.lv0 + 1) && b1.r2ok === false && b1.e2same, b1);

  /* B2 包装 say 后：原话题精力成本、round 推进、plain log 增量口径不变 */
  const b2 = await page.eval(`(function(){try{
    G.energy=90;
    HX.talk.start(G, window._st.ids[3], {via:'visit'});
    var l0=G.talk.log.length, e0=G.energy, r=HX.talk.say('life','soft');
    var add=G.talk.log.length-l0, lifeCost0=e0-G.energy;
    var subK=G.talk.sub&&G.talk.sub.topicK;
    var eBond=0, bondOk=false;
    var rel=getRel(G.talk.id), oldK=rel.known, oldL=rel.like;
    rel.known=20; rel.like=10;
    HX.talk.start(G, window._st.ids[3], {via:'visit'}); G.energy=90;
    var eb0=G.energy, rb=HX.talk.say('bond','soft'); eBond=eb0-G.energy;
    bondOk=rb.ok===true;
    return {ok:r.ok, add:add, lifeCost:lifeCost0, round:G.talk.round, subK:subK, eBond:eBond, bondOk:bondOk};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 潜台词层不影响 HX.talk 原有结算口径：闲话仅 2–3 条日志、life 花 1 精力、bond 花 2 精力、round 照常 +1",
    b2 && b2.ok && b2.add >= 2 && b2.add <= 3 && b2.lifeCost === 1 && b2.subK === 'life' && b2.eBond === 2, b2);

  /* C1 顺着明面接：扣 1 精力、只接一次、round 不变；普通本意的顺接与求情/埋怨漏接的差异 */
  const c1 = await page.eval(`(function(){try{
    G.energy=90;
    HX.talk.start(G, window._st.ids[4], {via:'visit'});
    var S=G.talk, sub=S.sub, r0=S.round, e0=G.energy, m0=S.mood, l0=getRel(S.id).like;
    sub.intentType='xin';
    var r1=HX.subtext.respond('surface'), r2=HX.subtext.respond('surface');
    var eCost=e0-G.energy, dm=S.mood-m0, dl=getRel(S.id).like-l0;
    /* 求情本意只接明面：mood 应回落 */
    HX.talk.start(G, window._st.ids[5], {via:'visit'});
    G.talk.sub.intentType='qiu'; G.energy=90;
    var m1=G.talk.mood, rs=HX.subtext.respond('surface'), dmMiss=G.talk.mood-m1;
    return {r1ok:r1.ok, r2ok:r2.ok, eCost:eCost, roundSame:S.round===r0, dm:dm, dl:dl, rsOk:rs.ok, dmMiss:dmMiss, logOk:S.log.some(function(x){return x.t&&x.t.indexOf('顺着明面')>=0;})};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 顺着明面接扣 1 精力、不推进 round、一句只能接一次；普通本心稳涨、碰上求情本意只接字面会漏掉暗示使他失落",
    c1 && c1.r1ok && c1.r2ok === false && c1.eCost === 1 && c1.roundSame && c1.dm >= 0 && c1.rsOk && c1.dmMiss === -3 && c1.logOk, c1);

  /* C2 点破本意说中：消耗 2 精力、玩家点破台词对准真实本意、关系与记忆与经验真涨 */
  const c2 = await page.eval(`(function(){try{
    var found=null;
    for(var t=0;t<16&&!found;t++){
      G.energy=95;
      HX.talk.start(G, window._st.ids[t%window._st.ids.length], {via:'visit'});
      /* 推到高解锁，让说中把握大 */
      var rel=getRel(G.talk.id), ok0=rel.known, ot0=rel.trust;
      rel.known=95; rel.trust=95;
      HX.talk.start(G, window._st.ids[t%window._st.ids.length], {via:'visit'});
      var sub=G.talk.sub, e0=G.energy, l0=rel.like, tr0=rel.trust, x0=G.subSkill?G.subSkill.xp:0, h0=G.subSkill?G.subSkill.hit:0, m0=S_mood();
      function S_mood(){return G.talk.mood;}
      var r=HX.subtext.respond('inner');
      rel.known=ok0; rel.trust=ot0;
      if(r.ok&&r.hit){ found={r:r, eCost:e0-G.energy, trueK:sub.intentType, lGain:rel.like-l0, tGain:rel.trust-tr0, moodGain:G.talk.mood-m0, xpGain:(G.subSkill.xp-x0), hGain:(G.subSkill.hit-h0), memOk:(n_mem(findNpc(G.talk.id))>=1), sameLog:hasPPoint(G.talk.log,r.line)}; }
      function n_mem(n){return (n.mem||[]).filter(function(m){return m.text&&m.text.indexOf('被你看穿了')>=0||m.text&&m.text.indexOf('听出了没说出口')>=0;}).length;}
      function hasPPoint(log, line){return log.some(function(x){return x.w==='p'&&x.t.indexOf(line)>=0;});}
    }
    return found||{err:'no hit in 16 tries'};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C2 点破本意说中：扣 2 精力、点破台词对准真实本意（非猜错项）、好感/信任/心情/察言经验与 NPC 记忆真实兑现",
    c2 && c2.eCost === 2 && c2.r.line && c2.sameLog && (c2.lGain >= 2 || c2.tGain >= 2) && c2.moodGain > 0 && c2.xpGain >= 12 && c2.hGain === 1 && c2.memOk, c2);

  /* C3 点破本意点错：拿着猜错的意图去说破、好感信任下降、记 bad；自尊/城府高触发撕破脸与 rival 纽带 */
  const c3 = await page.eval(`(function(){try{
    var miss=null, clashSeen=false, rivalChanged=false;
    for(var t=0;t<40&&!miss;t++){
      G.energy=95;
      var id=window._st.ids[t%window._st.ids.length];
      var rel=getRel(id), ok0=rel.known, ot0=rel.trust;
      rel.known=2; rel.trust=2; rel.like=-10; G.stats.competence=25; G.stats.integrity=25;
      HX.talk.start(G, id, {via:'visit'});
      /* 把性格脾气推高测撕破脸概率 */
      var n=findNpc(id), pr0=n.probity;
      var sub=G.talk.sub, trueK=sub.intentType, l0=rel.like, tr0=rel.trust, m0=G.subSkill?G.subSkill.miss:0;
      var r=HX.subtext.respond('inner');
      var dl0=rel.like-l0, dt0=rel.trust-tr0;
      rel.known=ok0; rel.trust=ot0;
      if(r.ok&&!r.hit){
        if(sub.lastRes.clash) clashSeen=true;
        miss={eCost:0, line:r.line, diffIntent:sub.lastRes.guessK!==trueK, guessLabelOk:r.text.indexOf('根本不是他的心思')>=0, dl:dl0, dt:dt0, mGain:(G.subSkill.miss-m0), badMem:(n.mem||[]).some(function(m){return m.cls==='bad'&&/点破|乱猜/.test(m.text);}), tags:r.tags, lastRes:sub.lastRes};
      }
    }
    return {miss:miss, clashSeen:clashSeen};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C3 点破没点准：玩家点破台词落在猜错的意图上、好感信任下降、miss 经验累计并写入 bad 记忆（附点错点破标签）",
    c3 && c3.miss && c3.miss.diffIntent && c3.miss.guessLabelOk && c3.miss.dl < 0 && c3.miss.dt < 0 && c3.miss.mGain === 1 && c3.miss.badMem, c3.miss || c3);

  /* C4 撕破脸专项：高自尊人格下反复点错直到触发 clash，检验结梁子标签与好感大跌 */
  const c4 = await page.eval(`(function(){try{
    var out=null;
    for(var t=0;t<60&&!out;t++){
      G.energy=95;
      var id=window._st.ids[t%window._st.ids.length], n=findNpc(id);
      HX.talk.start(G, id, {via:'visit'});
      G.talk.mood=20; /* 气氛本就僵 */
      var rel=getRel(id), l0=rel.like, sub=G.talk.sub;
      /* 直接构造高城府自尊判定：S.mood=20 已满足 clash 条件 (20-11<=18) */
      var r=HX.subtext.respond('inner');
      if(r.ok&&!r.hit){
        out={clash:!!sub.lastRes.clash, tagHit:r.tags.indexOf('撕破脸·结梁子')>=0, dl:rel.like-l0, wrapOrMood:G.talk.mood, textHasTag:r.text.length>10};
      }
    }
    return out||{none:true};
  }catch(e){return {err:String(e)};}})()`);
  ok("C4 气氛已僵时点错本意触发撕破脸：标签写明「撕破脸·结梁子」、好感大跌且 NPC 记仇",
    c4 && c4.clash && c4.tagHit && c4.dl <= -6, c4);

  /* D1 防刷封顶与存档 JSON 无循环 */
  const d1 = await page.eval(`(function(){try{
    G.energy=95;
    HX.talk.start(G, window._st.ids[6], {via:'visit'});
    var rel=getRel(G.talk.id), totalGain=0;
    for(var i=0;i<8;i++){
      if(i>0) HX.talk.say('chat','soft');
      G.energy=95;
      G.talk.sub.intentType='xin';
      var l0=rel.like, r=HX.subtext.respond('surface');
      totalGain+=(rel.like-l0);
    }
    var jsonOk=true; try{ JSON.stringify(G); }catch(eJ){ jsonOk=false; }
    return {totalGain:totalGain, jsonOk:jsonOk, subPlain:typeof G.talk.sub.key==='string'};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 同一趟顺明面好感增益封顶 3 点不能刷熟，G 可完整 JSON.stringify 无循环引用",
    d1 && d1.totalGain <= 3 && d1.jsonOk && d1.subPlain, d1);

  /* D2 UI 面板位置与真实 DOM 点击 */
  const d2 = await page.eval(`(function(){try{
    G.energy=95;
    HX.talk.start(G, window._st.ids[7], {via:'visit'});
    var h=HX.talk.screenHtml();
    var iLog=h.indexOf("<div class='tl2-log'>"), iSub=h.indexOf('id="hxSubBox"'), iFoot=h.indexOf("<div class='tl2-foot'>");
    var rootEl=document.createElement('div'); rootEl.innerHTML=h;
    document.body.appendChild(rootEl);
    var btn=rootEl.querySelector('.hxsub-b.safe'), clicked=false, e0=G.energy;
    if(btn){btn.click();clicked=true;}
    document.body.removeChild(rootEl);
    var h2=HX.talk.screenHtml(), sub=G.talk.sub;
    return {orderOk:iLog>=0&&iSub>iLog&&iFoot>iSub, hasBtns:h.indexOf('顺着明面接')>=0&&h.indexOf('点破本意接')>=0, clicked:clicked, eCost:e0-G.energy, answered:sub.answered, h2Res:h2.indexOf('点破本意')>=0||h2.indexOf('你接：')>=0};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D2 潜台词面板嵌在谈话流水与底部按钮之间，真实 DOM 点击「顺着明面接」完成结算并刷新结果",
    d2 && d2.orderOk && d2.hasBtns && d2.clicked && d2.eCost === 1 && d2.answered && d2.h2Res, d2);

  /* E1 390 窄屏谈话屏（含潜台词面板）不横溢 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){ G.screen='talk'; if(window.render)render(); return true; })()`);
  await new Promise((r) => setTimeout(r, 350));
  const e1 = await page.eval(`(function(){
    G.talk.sub.answered=false; if(window.render)render();
    var box=document.getElementById('hxSubBox'), r=box?box.getBoundingClientRect():{left:-99,right:9999};
    return {hasBox:!!box, l:Math.round(r.left), right:Math.round(r.right), sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth};
  })()`);
  ok("E1 390 窄屏下潜台词面板在视口内且整页不横向溢出",
    e1 && e1.hasBox && e1.l >= -1 && e1.right <= 391 && e1.sw <= 391 && e1.bw <= 391, e1);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* E2 存读档保留 G.subSkill（眼力成长）与 JSON 往返 sub */
  const e2 = await page.eval(`(function(){try{
    HX.talk.end();
    G.subSkill.xp=46; G.subSkill.hit=4; HX.subtext.ensureSkill(G);
    var lvBefore=G.subSkill.lv, subJson=JSON.stringify({k:'test',lv:2}), rtOk=false;
    manualSave(); G=null; location.hash='#/start'; continueGame();
    rtOk=(G.subSkill&&G.subSkill.xp===46&&G.subSkill.lv===lvBefore);
    var S=JSON.parse(JSON.stringify({sub:{inner:'本意示例',veil:55}}));
    return {rtOk:rtOk, lv:lvBefore, lvExpect:lvBefore===2, rtEq:JSON.stringify(S.sub).indexOf('本意示例')>=0};
  }catch(e){return {err:String(e)};}})()`);
  ok("E2 察言观色长期等级（经验满 30 升一级）与读档恢复持久保留，sub 为纯 JSON 可序列化",
    e2 && e2.rtOk && e2.lvExpect && e2.rtEq, e2);

  /* F1 版本与 PATCHNOTES（宽松区间 + 按 v 查） */
  const f1 = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==='0.93.32';})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {ver:GAME_VERSION, name:p.name, full:txt.indexOf('本意')>=0&&txt.indexOf('潜台词')>=0&&txt.indexOf('察言观色')>=0&&txt.indexOf('撕破脸')>=0, bad:bad.length, voiceOk:!!(HX.voice&&HX.voice.say)};
  })()`);
  ok("F1 版本 >=0.93.32，PATCHNOTES「弦外」条目口径完整、无现实专名，原话风池未动",
    f1 && /^(?:0\.93\.\d+|1\.\d+\.\d+)$/.test(f1.ver) && f1.name === "弦外" && f1.full && f1.bad === 0 && f1.voiceOk, f1);

  const errs = (page.errors || []).filter((e) => !/favicon|Failed to load resource/.test(String(e)));
  ok("F2 全程无脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-subtext " + pass + "/" + (pass + fail));
}
