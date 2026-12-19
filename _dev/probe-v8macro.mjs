// V8-5 宏观经济探针：CPC/通胀 · 失业率 · 进出口 · 投资消费独立建模 ·
// 企业涉外生命周期(外资/合资/并购/撤资) · 供应链上游断供 · 招商全流程(线索→洽谈→签约→落地→达产→退出) ·
// 招商谈判联动 · 企业地图定位高亮 · 存档往返 · 自检 · UI 渲染
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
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
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',20261218,'P06');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];render();return true;})()");

  // 1) 启动：模块挂载、省级/全国初始账本、已登记存档字段
  const boot = await page.eval(`(function(){
    var M=HX.macro.ensure(G);
    var provN=Object.keys(M.prov).length;
    var pv=HX.macro.provView(G,WORLD.province);
    var miss=(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS.slice():['no']);
    return {hx:!!HX.macro, provN:provN, hasNat:!!HX.macro.nationView(G),
      cpi:pv&&pv.cpi, u:pv&&pv.unemployment, lfr:pv&&pv.laborForceRate,
      miss:miss, self:HX.macro.selfTest(G), saved:!!(SAVE_DEFAULTS&&SAVE_DEFAULTS.macro)};
  })()`);
  chk("BOOT 宏观模块/省级账本/存档登记", boot.hx && boot.provN >= 32 && boot.hasNat &&
    boot.cpi === 100 && boot.u >= 2.5 && boot.u <= 9 && boot.lfr >= 50 &&
    boot.miss.length === 0 && boot.self.length === 0 && boot.saved, boot);

  // 2) 推进 5 年：CPI/通胀、失业率、进出口、投资消费独立建模并进账本/全国汇总
  const yres = await page.eval(`(function(){
    var snaps=[];
    for(var y=0;y<5;y++){
      rankUpdate([]); economyYearTick();
      var pv=HX.macro.provView(G,WORLD.province);
      snaps.push({cpi:pv.cpi,inf:pv.inflation,u:pv.unemployment,ex:pv.exports,im:pv.imports,
        inv:pv.inv,cons:pv.cons,ir:pv.investmentRate,cr:pv.consumptionRate,
        gdp:G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0].gdp});
    }
    var row=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var nv=HX.macro.nationView(G);
    var led=row.ledger;
    var keys=['cpi','inflation','unemployment','exports','imports','tradeBalance','investment','consumption','investmentRate','consumptionRate','employed','unemployed'];
    return {snaps:snaps, nat:nv, self:HX.macro.selfTest(G),
      hasLedger:keys.every(function(k){return typeof led[k]==='number'&&!isNaN(led[k]);}),
      led:{cpi:led.cpi,inf:led.inflation,u:led.unemployment,ex:led.exports,im:led.imports,inv:led.investment,cons:led.consumption,ir:led.investmentRate,cr:led.consumptionRate},
      dims:{eco:row.dims.economy,liv:row.dims.livelihood}};
  })()`);
  const s0 = yres.snaps[0], s4 = yres.snaps[4];
  chk("D08 CPI/通胀累积并压低/抬升实际收入", s4.cpi > 100 && s4.inf !== 0 && yres.led.cpi > 100 && yres.self.length === 0,
    { cpi0: s0.cpi, cpi4: s4.cpi, inf: s4.inf });
  chk("D09 失业率建模并传导（在合理区间且波动）", yres.snaps.every(x => x.u >= 2 && x.u <= 16) &&
    yres.snaps.some((x, i) => i > 0 && x.u !== yres.snaps[i - 1].u) && yres.led.u >= 2,
    yres.snaps.map(x => x.u));
  chk("D10 进出口进账本并派生顺差/逆差", yres.led.ex > 0 && yres.led.im > 0 && yres.nat.exports > 0 && yres.nat.imports > 0,
    { ex: yres.led.ex, im: yres.led.im, nat: { ex: yres.nat.exports, im: yres.nat.imports } });
  chk("D11 投资/消费独立入账并影响 GDP", yres.led.inv > 0 && yres.led.cons > 0 && yres.led.ir > 0 && yres.led.cr > 0 &&
    s4.gdp !== s0.gdp && yres.nat.investmentRate > 0 && yres.nat.consumptionRate > 0,
    { inv: yres.led.inv, cons: yres.led.cons, ir: yres.led.ir, cr: yres.led.cr, gdp0: s0.gdp, gdp4: s4.gdp });
  chk("全国汇总按人口加权一致", yres.nat.provCount >= 32 && yres.nat.cpi > 100 && yres.nat.unemployment >= 2 && yres.nat.unemployment <= 16, yres.nat);

  // 3) 供应链：链接存在；令上游破产后下游断供（supplyCut/supplyRisk + 账本计数 + 企业下年增速受罚）
  const sup = await page.eval(`(function(){
    var sv=HX.macro.supplyView(G,WORLD.province);
    var link=sv.links.filter(function(l){return l.prov===WORLD.province;})[0];
    if(!link)return {none:true};
    var from=HX.macro.findEnterprise(G,link.fromId), to=HX.macro.findEnterprise(G,link.toId);
    var before={cut:to.supplyCut||0,risk:to.supplyRisk||0};
    from.status='bankrupt'; from.stage='bankrupt';
    HX.macro.yearTick(G);
    var sv2=HX.macro.supplyView(G,WORLD.province);
    var l2=sv2.links.filter(function(l){return l.id===link.id;})[0];
    var after={cut:to.supplyCut||0,risk:to.supplyRisk||0};
    var row=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var en0=to.revenue;
    // 下一年 economy tick 应吃到 supplyCut 罚速
    economyYearTick();
    return {link:link,before:before,after:after,status:l2&&l2.status,reason:l2&&l2.reason,
      disrupted:sv2.disrupted,ledLinks:row.ledger.supplyLinks,ledDis:row.ledger.supplyDisrupted,
      revBefore:en0,revAfter:to.revenue,self:HX.macro.selfTest(G)};
  })()`);
  chk("D13 供应链建链与上游断供传导下游", !sup.none && sup.status === "disrupted" &&
    (sup.after.cut < sup.before.cut) && sup.after.risk > sup.before.risk && sup.ledLinks > 0 && sup.ledDis > 0 && sup.self.length === 0,
    sup);

  // 4) 企业涉外四种行为（人工操作 + 字段/台账/行为记录）
  //    这四项与招商线索按设计有职权门槛（引进外资／合资需地市级，并购／撤资需省级，见 CORP_ACT_META）：
  //    开局是科员，直接测必然被挡。第 4–8 段按省级职权测，第 9 段存档往返前还原成开局职级。
  await page.eval("(function(){window.__rk0=G.rank;G.rank=7;return G.rank;})()");
  const corp = await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var alive=row.enterprises.filter(function(e){return e.status==='active';});
    var a=alive[0], b=alive[1]||alive[0], c=alive[2]||alive[0];
    // 挑一个内资企业做合资
    var dom=alive.filter(function(e){return !(e.foreignShare>0)&&e.id!==a.id&&e.id!==c.id;})[0]||b;
    var fdi=HX.macro.corpAct(G,'fdi',a.id,{});
    var fdiOk=!!(fdi.ok&&fdi.en.ownership==='foreign'&&fdi.en.foreignShare>0&&(fdi.en.corpActions||[]).length>0);
    // 撤资须先有外资：同一企业先引外资再撤出，再引回以便后续并购逻辑可继续
    var div=HX.macro.corpAct(G,'divest',a.id,{});
    var divOk=!!(div.ok&&div.en.foreignShare===0&&div.en.ownership==='domestic');
    HX.macro.corpAct(G,'fdi',a.id,{});
    var jv=HX.macro.corpAct(G,'jv',dom.id,{});
    var jvOk=!!(jv.ok&&jv.en.ownership==='jv'&&jv.en.foreignShare>0);
    // 并购：买方取体量最大，目标取同业最小（避免「体量过大」规则拦截）
    var buyer=alive.slice().sort(function(x,y){return y.revenue-x.revenue;})[0]||a;
    var target=alive.filter(function(e){return e.id!==buyer.id&&e.status==='active'&&e.industry===buyer.industry;})
      .sort(function(x,y){return x.revenue-y.revenue;})[0];
    if(!target){var cand2=alive.filter(function(e){return e.id!==buyer.id&&e.status==='active';}).sort(function(x,y){return x.revenue-y.revenue;});target=cand2[0];}
    var mna=target?HX.macro.corpAct(G,'mna',buyer.id,{targetId:target.id}):{ok:false,msg:'no target'};
    var mnaOk=!!(mna.ok&&target&&target.status==='merged'&&target.mergedInto===buyer.id&&buyer.subsidiaries.length>=1);
    return {fdi:fdiOk,jv:jvOk,mna:mnaOk,div:divOk,
      msgs:{fdi:fdi.msg,jv:jv.msg,mna:mna.msg,div:div.msg},
      led:{fdi:row.ledger.fdiIn,jv:row.ledger.jvCount,mna:row.ledger.mnaCount,div:row.ledger.divestCount},
      views:HX.macro.corpView(G,WORLD.province).counts, self:HX.macro.selfTest(G)};
  })()`);
  chk("D12 外资/合资/并购/撤资四行为可操作并记账", corp.fdi && corp.jv && corp.mna && corp.div &&
    corp.views.fdi >= 1 && corp.views.jv >= 1 && corp.views.mna >= 1 && corp.views.divest >= 1 && corp.self.length === 0, corp);

  // 5) 招商全流程：线索→洽谈→签约→落地→达产→退出（逐步操作，落地真实企业）
  //    新增线索要精力、一个月只许一条、推进也是一月一步：上面几年账本是在同一个月里反复结的，
  //    年结自动落下的那条线索还占着「本月」。这里挪到下一个月、补满精力再测；每推进一步也换到下个月。
  await page.eval("(function(){G.month++;G.energy=100;return G.month;})()");
  const promo = await page.eval(`(function(){
    var it=HX.macro.addLead(G,{}); function adv(){G.month++;G.energy=100;return HX.macro.advancePromote(G,it.id,{});}
    var seq=[it.stage];
    var steps=[];
    for(var i=0;i<5;i++){
      var res=adv();
      steps.push({ok:res.ok,stage:it.stage,msg:res.msg});
      if(it.stage==='talk' && res.ok){
        // 如果签约随机没过，重试一次（确定性）
      }
    }
    // 若签约首轮未过，补一次
    if(it.stage==='talk'){ var rr=adv(); steps.push({ok:rr.ok,stage:it.stage,msg:rr.msg}); }
    if(it.stage==='talk'){ var rr2=adv(); steps.push({ok:rr2.ok,stage:it.stage,msg:rr2.msg}); }
    for(var j=0;j<5 && it.stage!=='exit';j++){
      var r2=adv();
      steps.push({ok:r2.ok,stage:it.stage,msg:r2.msg});
    }
    var ent=it.entId?HX.macro.findEnterprise(G,it.entId):null;
    var pv=HX.macro.promoteView(G,WORLD.province);
    return {stages:it.history.map(function(h){return h.stage;}),final:it.stage,status:it.status,
      entName:ent&&ent.name, entStage:ent&&ent.stage, entEmp:ent&&ent.employees,
      exitYear:it.exitYear, exitedInView:pv.items.some(function(x){return x.id===it.id&&x.status==='exited';}),
      steps:steps, self:HX.macro.selfTest(G)};
  })()`);
  const stSeq = promo.stages.join(">");
  chk("D14 招商全流程 线索→洽谈→签约→落地→达产→退出 逐步可操作", /lead>talk>sign>land>ramp>exit/.test(stSeq) &&
    promo.final === "exit" && promo.status === "exited" && !!promo.entName && promo.entStage === "mature" &&
    promo.exitedInView && promo.steps.filter(x => !x.ok).length === 0 && promo.self.length === 0,
    { seq: stSeq, steps: promo.steps, ent: promo.entName, entStage: promo.entStage });

  // 6) 招商谈判三步式剧本联动：绑定线索→走完 nego→自动入「签约/落地」台账且企业挂上
  //    换到下一个月再增一条线索（同月不重复），精力补满
  await page.eval("(function(){G.month++;G.energy=100;return G.month;})()");
  const nego = await page.eval(`(function(){
    var it=HX.macro.addLead(G,{}); function adv(){G.month++;G.energy=100;return HX.macro.advancePromote(G,it.id,{});}
    adv(); // lead→talk
    macroUiNego(it.id);
    var f=G.queue[0]&&G.queue[0].flow;
    if(!f||f.kind!=='nego')return {bad:'no flow',q:G.queue.length};
    var guard=0;
    while(!f.done && guard<12){
      guard++;
      var st=f.script[f.step], best=0, bd=-99;
      for(var i=0;i<st.opts.length;i++){ var d=st.opts[i].deal||0; if(d>bd){bd=d;best=i;} }
      flowPick(best);
    }
    var res=f.result||{};
    var item=G.macro.promote.items.filter(function(x){return x.id===it.id;})[0];
    var ent=item&&item.entId?HX.macro.findEnterprise(G,item.entId):null;
    flowNext();
    return {meter:f.meter,resT:res.t,itemStage:item&&item.stage,entId:item&&item.entId,
      entName:ent&&ent.name, entStatus:ent&&ent.status,
      hist:(item&&item.history||[]).map(function(h){return h.stage;}),q:G.queue.length,
      self:HX.macro.selfTest(G)};
  })()`);
  chk("D14 招商谈判结果自动接入招商台账并落地企业", (nego.itemStage === "land" || nego.itemStage === "sign") &&
    (nego.meter >= 66 ? (nego.itemStage === "land" && !!nego.entName && nego.entStatus === "active") : true) &&
    nego.q === 0 && nego.self.length === 0, nego);

  // 7) 企业详情 → 地图定位高亮（REQ-M10）
  const loc = await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(e){return e.status==='active'&&e.city&&e.county&&e.town;})[0]
      ||row.enterprises.filter(function(e){return e.status==='active';})[0];
    if(!en)return {none:true};
    G.screen='ent'; G.entView=en.id; render();
    var entHtml=document.querySelector('.screen')?document.querySelector('.screen').innerHTML:'';
    var hasBtn=/在地图上定位注册地/.test(entHtml) && /macroLocateEnt/.test(entHtml) &&
      /macroEntAct/.test(entHtml);
    macroLocateEnt(en.id);
    var sel=G.screen==='map'&&G.mapSel;
    var el=document.querySelectorAll('.gd-sel').length;
    var body=document.body.innerText;
    return {hasBtn:hasBtn,id:en.id,name:en.name,prov:en.prov,city:en.city,county:en.county,town:en.town,
      screen:G.screen,sel:sel,gdSel:el,crumb:(document.querySelector('.pd-crumb')||{}).innerText||'',
      hasName:body.indexOf(en.name)>=0,self:HX.macro.selfTest(G)};
  })()`);
  chk("M10 企业详情定位入口与地图选中高亮", loc.hasBtn && loc.screen === "map" && loc.sel && loc.sel.k &&
    loc.sel.d >= 1 && (loc.sel.focusEnt === loc.id) && loc.gdSel > 0 && loc.self.length === 0, loc);

  // 8) 经济屏 UI：宏观面板 + 招商/供应链/涉外面板可渲染（真实数据）
  await page.eval("(function(){G.screen='economy';render();return true;})()");
  await page.waitFor("document.body.innerText.indexOf('宏观账本')>=0");
  const ui = await page.eval(`(function(){
    var t=document.body.innerText;
    return {macro:t.indexOf('宏观账本')>=0&&t.indexOf('CPI')>=0&&t.indexOf('失业率')>=0&&t.indexOf('贸易差额')>=0,
      inv:t.indexOf('投资率')>=0&&t.indexOf('消费率')>=0,
      supply:t.indexOf('供应链')>=0, promote:t.indexOf('招商全流程')>=0&&t.indexOf('新增招商线索')>=0,
      corp:t.indexOf('企业涉外行为')>=0,
      btns:document.querySelectorAll('.screen button').length,
      rows:document.querySelectorAll('.screen table tbody tr').length};
  })()`);
  chk("经济屏渲染宏观/招商/供应链/涉外面板", ui.macro && ui.inv && ui.supply && ui.promote && ui.corp && ui.rows >= 5, ui);

  // 9) 存档往返：G.macro（省级指标/供应链/招商/行为计数）完整保留
  await page.eval("(function(){G.rank=window.__rk0;return G.rank;})()");
  const save = await page.eval(`(function(){
    var M=HX.macro.ensure(G);
    var snap={prov:Object.keys(M.prov).length,
      cpi:M.prov[WORLD.province].cpi, u:M.prov[WORLD.province].unemployment,
      links:M.supply.links.length, items:M.promote.items.length,
      open:M.promote.items.filter(function(x){return x.status==='open';}).length,
      fdi:M.corp.fdi, jv:M.corp.jv, mna:M.corp.mna, div:M.corp.divest};
    window.__macSnap=JSON.stringify(snap);
    manualSave(); G=null; location.hash='#/start';
    continueGame();
    var M2=HX.macro.ensure(G);
    var snap2={prov:Object.keys(M2.prov).length,
      cpi:M2.prov[WORLD.province].cpi, u:M2.prov[WORLD.province].unemployment,
      links:M2.supply.links.length, items:M2.promote.items.length,
      open:M2.promote.items.filter(function(x){return x.status==='open';}).length,
      fdi:M2.corp.fdi, jv:M2.corp.jv, mna:M2.corp.mna, div:M2.corp.divest};
    return {same:JSON.stringify(snap2)===window.__macSnap, snap:snap, snap2:snap2,
      self:HX.macro.selfTest(G), miss:(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS.slice():['no'])};
  })()`);
  chk("存档往返保留宏观账本/供应链/招商台账", save.same && save.self.length === 0 && save.miss.length === 0, save);

  // 10) 无控制台异常 + 自检台宏模块
  const dbg = await page.eval("(function(){var r=HX_DEBUG.macro();return {ok:r.ok,name:r.name,flags:r.flags};})()");
  chk("HX_DEBUG.macro 自检通过", dbg.ok === true && dbg.flags.length === 0, dbg);
  chk("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));

  try { G.screen = "economy"; render(); await page.shot("_dev/shots/v8macro/economy-macro.png"); } catch (e) { }
  try {
    var eid = await page.eval("(function(){var r=G.juris.prov.list.filter(function(x){return !x.isNation&&x.name===WORLD.province;})[0];var e=r.enterprises.filter(function(x){return x.status==='active';})[0];return e?e.id:'';})()");
    if (eid) { await page.eval("(function(){G.screen='ent';G.entView=" + JSON.stringify(eid) + ";render();return true;})()"); await page.shot("_dev/shots/v8macro/ent-detail.png"); }
  } catch (e) { }

  console.log(`\nSUMMARY: ${bad === 0 ? "ALL OK" : bad + " MISMATCH"}`);
  if (bad) process.exitCode = 1;
}
