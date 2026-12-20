// 流程屏样板（0.28.2）：预算总盘/账本行/吸底提交条 · 排名名次主卡/七维面板 · 会议选择/会场 · 桌面1600 与 390 窄屏
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06');G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar .nb')");
  await sleep(200);

  // ---------- 预算屏 ----------
  await page.eval("(function(){openBudget();return true;})()");
  await page.waitFor("document.querySelector('.budx-hero')");
  await sleep(200);
  const bud = await page.eval(`(function(){
    var b=G.budget,rows=[].slice.call(document.querySelectorAll('.bud-row'));
    var tray=document.querySelectorAll('.budx-tray i'),trayOn=document.querySelectorAll('.budx-tray i:not(.off)');
    var foot=document.querySelector('.budx-foot'),fr=foot?foot.getBoundingClientRect():null;
    var cs=foot?getComputedStyle(foot):null;
    return {total:b.total,used:budgetUsed(),rows:rows.length,items:BUDGET_ITEMS.length,
      tray:tray.length,trayOn:trayOn.length,parts:document.querySelectorAll('.budx-parts .bh').length,
      notes:document.querySelectorAll('.budx-notes .bh.wide').length,
      lvl4:rows[0]?rows[0].querySelectorAll('.bud-lvl i').length:0,
      ctrlBtns:rows[0]?rows[0].querySelectorAll('.bud-ctrl button').length:0,
      foot:!!foot,footPos:cs?cs.position:'',footHasSubmit:!!(foot&&foot.querySelector('[onclick*="confirmBudget"]')),
      footTxt:foot?foot.textContent.replace(/\\s+/g,' ').trim():''};
  })()`);
  chk("BUD 总盘主数与托盘档数一致", bud.total > 0 && bud.tray === bud.total && bud.trayOn === bud.used, { total: bud.total, used: bud.used, tray: bud.tray, on: bud.trayOn });
  chk("BUD 来源拆解 4 格 + 两本账 2 条", bud.parts === 4 && bud.notes === 2, { parts: bud.parts, notes: bud.notes });
  chk("BUD 科目账本行齐全且带档位与步进器", bud.rows === bud.items && bud.rows >= 6 && bud.lvl4 === 4 && bud.ctrlBtns === 2, { rows: bud.rows, items: bud.items, lvl4: bud.lvl4, btns: bud.ctrlBtns });
  chk("BUD 吸底提交条在位", bud.foot && bud.footPos === 'sticky' && bud.footHasSubmit && /提交本年度预算/.test(bud.footTxt), { pos: bud.footPos, txt: bud.footTxt.slice(0, 40) });

  const budAdj = await page.eval(`(function(){
    var u0=budgetUsed(),on0=document.querySelectorAll('.budx-tray i:not(.off)').length;
    var all=[].slice.call(document.querySelectorAll('.bud-row .bud-ctrl button'));
    var minus=all.filter(function(b){return /budAdj\\('[^']+',-1\\)/.test(b.getAttribute('onclick')||'')&&!b.disabled;})[0];
    var key=null;
    if(minus){key=(minus.getAttribute('onclick')||'').match(/budAdj\\('([^']+)',-1\\)/)[1];minus.click();}
    var u1=budgetUsed(),on1=document.querySelectorAll('.budx-tray i:not(.off)').length;
    var foot1=(document.querySelector('.budx-foot-s')||{}).textContent||'';
    if(key){var plus=[].slice.call(document.querySelectorAll('.bud-row .bud-ctrl button')).filter(function(b){return b.getAttribute('onclick')==="budAdj('"+key+"',1)";})[0];if(plus)plus.click();}
    return {u0:u0,u1:u1,on0:on0,on1:on1,foot:foot1,key:key,back:budgetUsed()};
  })()`);
  chk("BUD 减档再回加联动总盘托盘与底栏", !!budAdj.key && budAdj.u1 === budAdj.u0 - 1 && budAdj.on1 === budAdj.on0 - 1 && /已分配/.test(budAdj.foot) && budAdj.back === budAdj.u0, budAdj);
  await sleep(400);
  await page.shot("_dev/shots/uiflow-budget.png");

  // ---------- 排名屏 ----------
  await page.eval("(function(){G.screen='rank';G.rankTab='total';render();return true;})()");
  await page.waitFor("document.querySelector('.rankx-hero')");
  await sleep(220);
  const rank = await page.eval(`(function(){
    var hero=document.querySelector('.rankx-hero'),pos=hero.querySelector('.rankx-pos .rxb');
    var me=document.querySelector('table.rank tr.me');
    return {pos:pos?pos.textContent.replace(/\\s+/g,' ').trim():'',mets:hero.querySelectorAll('.rankx-mets > div').length,
      dims:document.querySelectorAll('.rankx-dims .ps-row').length,dimBars:document.querySelectorAll('.rankx-dims .ps-bar i').length,
      rows:document.querySelectorAll('table.rank tbody tr').length,me:!!me,
      ladderMine:!!document.querySelector('.tabs.ladder .mine'),tabOn:!!document.querySelector('.tabs .tab.on'),
      mePill:!!document.querySelector('tr.me .pill.k')};
  })()`);
  chk("RANK 名次主卡含名次/总数与三项指标", /^\d+\s*\/\s*\d+$/.test(rank.pos.replace(/\s+/g, ' ').trim()) && rank.mets === 3, { pos: rank.pos, mets: rank.mets });
  chk("RANK 七维面板齐全", rank.dims === 7 && rank.dimBars === 7, { dims: rank.dims, bars: rank.dimBars });
  chk("RANK 榜单表格与本人高亮在位", rank.rows >= 4 && rank.me && rank.mePill && rank.ladderMine && rank.tabOn, { rows: rank.rows, me: rank.me, pill: rank.mePill, mine: rank.ladderMine });
  await page.shot("_dev/shots/uiflow-rank.png");

  // ---------- 会议选择 ----------
  await page.eval("(function(){G.screen=null;G.lastMeetMo=0;G.energy=100;G.queue=[];openMeetingPicker();return true;})()");
  await page.waitFor("document.querySelector('.meetx-grid .agenda')");
  await sleep(200);
  const pick = await page.eval(`(function(){
    var cards=[].slice.call(document.querySelectorAll('.meetx-grid .agenda'));
    return {stats:document.querySelectorAll('.meetx-head .meetx-stat').length,cards:cards.length,avail:meetingAvailable().length,
      chips:cards[0]?cards[0].querySelectorAll('.meetx-chip').length:0,rule:!!(cards[0]&&cards[0].querySelector('.meetx-rule')),
      btn:!!(cards[0]&&cards[0].querySelector('.agenda-b .btn')),kind:!!(cards[0]&&cards[0].querySelector('.meetx-kind'))};
  })()`);
  chk("MEETPICK 概览条 + 卡片网格", pick.stats === 3 && pick.cards === pick.avail && pick.cards >= 2, { stats: pick.stats, cards: pick.cards, avail: pick.avail });
  chk("MEETPICK 卡片含类型/三项规格/门槛/按钮", pick.chips === 3 && pick.rule && pick.btn && pick.kind, pick);
  await page.shot("_dev/shots/uiflow-meetpick.png");

  // ---------- 会议现场 ----------
  await page.eval(`(async function(){
    var b=[].slice.call(document.querySelectorAll('.meetx-grid .btn.seal')).filter(function(x){return !x.disabled;})[0];
    if(b)b.click();
    await new Promise(function(r){setTimeout(r,260);});
    return true;
  })()`);
  await page.waitFor("document.querySelector('.attend .att')");
  await sleep(220);
  const meet = await page.eval(`(function(){
    var ms=G.meetState;
    return {screen:G.screen||'',phase:ms&&ms.phase,agendas:ms&&ms.agendas.length,
      steps:document.querySelectorAll('.steps .step').length,stepNow:!!document.querySelector('.steps .step.now'),
      att:document.querySelectorAll('.attend .att').length,mact:document.querySelectorAll('.meet-acts .mact').length,
      opt:document.querySelectorAll('.agenda-b .pact').length,stake:!!document.querySelector('.stake'),
      agendaH:!!document.querySelector('.agenda-h'),meta:!!document.querySelector('.agenda-h .meta')};
  })()`);
  chk("MEET 进入会场：步骤条/议题/与会者/动作/表态齐全", meet.phase === 'agenda' && meet.steps >= 1 && meet.stepNow && meet.att >= 1 && meet.mact === 4 && meet.opt >= 2 && meet.stake && meet.agendaH && meet.meta,
    { phase: meet.phase, steps: meet.steps, att: meet.att, mact: meet.mact, opt: meet.opt });
  chk("MEET 步骤数等于议题数", meet.agendas === meet.steps, { agendas: meet.agendas, steps: meet.steps });
  await page.shot("_dev/shots/uiflow-meeting.png");

  await page.eval("(function(){meetingVote(0);return true;})()");
  await sleep(260);
  const res = await page.eval(`(function(){
    var r=document.querySelector('.result'),v=document.querySelector('.vote');
    return {phase:G.meetState&&G.meetState.phase,vote:!!v,segs:v?v.querySelectorAll('i').length:0,
      mark:!!(v&&v.querySelector('u')),legend:document.querySelectorAll('.vote-legend span').length,
      rt:(r&&r.querySelector('.rt')||{}).textContent||'',att:document.querySelectorAll('.attend .att').length,
      next:!!document.querySelector('.screen-top [onclick*="meetingNext"]')};
  })()`);
  chk("MEET 表决结果：票条/门槛线/图例/逐人表态/下一项", res.phase === 'result' && res.vote && res.segs >= 3 && res.mark && res.legend >= 3 && res.att >= 1 && res.next, res);
  await page.shot("_dev/shots/uiflow-meeting-result.png");

  // ---------- 390 窄屏 ----------
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const over = async (label, enter, waitSel, shot) => {
    await page.eval(enter);
    await page.waitFor(waitSel);
    await sleep(260);
    const st = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
    chk("MOBILE390 " + label + " 无横向溢出", st.sw <= st.iw + 1, st);
    await page.shot(shot);
    return st;
  };
  await page.eval("(function(){G.screen=null;G.meetState=null;G.lastMeetMo=0;G.energy=100;G.queue=[];render();return true;})()");
  await over("预算屏", "(function(){openBudget();return true;})()", "document.querySelector('.budx-hero')", "_dev/shots/uiflow-budget-390.png");
  const budM = await page.eval(`(function(){
    var row=document.querySelector('.bud-row'),rr=row.getBoundingClientRect(),main=row.querySelector('.bud-main').getBoundingClientRect(),ctrl=row.querySelector('.bud-ctrl').getBoundingClientRect(),g=row.querySelector('.bud-gauge').getBoundingClientRect();
    var foot=document.querySelector('.budx-foot').getBoundingClientRect();
    return {rowW:Math.round(rr.width),mainTop:Math.round(main.top),gTop:Math.round(g.top),ctrlTop:Math.round(ctrl.top),footW:Math.round(foot.width),vw:window.innerWidth};
  })()`);
  chk("MOBILE390 预算行重排为上下两行且底栏不溢出", budM.mainTop < budM.ctrlTop && budM.rowW <= budM.vw && budM.footW <= budM.vw, budM);
  await over("排名屏", "(function(){G.screen='rank';G.rankTab='total';render();return true;})()", "document.querySelector('.rankx-hero')", "_dev/shots/uiflow-rank-390.png");
  const rankM = await page.eval(`(function(){
    var h=document.querySelector('.rankx-hero').getBoundingClientRect(),pos=document.querySelector('.rankx-pos').getBoundingClientRect();
    var wrap=document.querySelector('.rank-wrap').getBoundingClientRect();
    return {heroW:Math.round(h.width),posW:Math.round(pos.width),wrapW:Math.round(wrap.width),vw:window.innerWidth};
  })()`);
  chk("MOBILE390 排名主卡与榜单不越界", rankM.heroW <= rankM.vw && rankM.posW <= rankM.vw && rankM.wrapW <= rankM.vw, rankM);
  await over("会议选择", "(function(){G.screen=null;G.lastMeetMo=0;G.energy=100;openMeetingPicker();return true;})()", "document.querySelector('.meetx-grid .agenda')", "_dev/shots/uiflow-meetpick-390.png");
  await page.eval(`(async function(){
    var b=[].slice.call(document.querySelectorAll('.meetx-grid .btn.seal')).filter(function(x){return !x.disabled;})[0];
    if(b)b.click();
    await new Promise(function(r){setTimeout(r,260);});
    return true;
  })()`);
  await page.waitFor("document.querySelector('.attend .att')");
  await sleep(260);
  const mst = await page.eval("(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,att:document.querySelectorAll('.attend .att').length};})()");
  chk("MOBILE390 会议现场无横向溢出", mst.sw <= mst.iw + 1 && mst.att >= 1, mst);
  await page.shot("_dev/shots/uiflow-meeting-390.png");
  await page.eval("(function(){meetingVote(0);return true;})()");
  await sleep(260);
  const rst = await page.eval("(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,vote:!!document.querySelector('.vote')};})()");
  chk("MOBILE390 表决结果无横向溢出", rst.sw <= rst.iw + 1 && rst.vote, rst);
  await page.shot("_dev/shots/uiflow-meeting-result-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("UIFLOW FAILED " + bad) : "UIFLOW ALL OK");
  return true;
}
