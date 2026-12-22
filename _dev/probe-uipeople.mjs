// 人物与政治样板（0.29.0）：干部档案 / 中央领导 / 政务运行 · 桌面 1600 与 390 窄屏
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar .nb')");
  await sleep(200);

  // ---------- 干部档案 ----------
  await page.eval("(function(){G.screen='dossier';render();return true;})()");
  await page.waitFor("document.querySelector('.dosx-hero')");
  await sleep(300);
  const dos = await page.eval(`(function(){
    var hero=document.querySelector('.dosx-hero');
    var me=myJurisdiction();
    var tier=ROLES[G.rank].tier;
    var world=G.world.npcs.filter(function(x){return x.alive&&x.tier===tier&&!x.close&&x.status==='active';}).slice(0,24);
    var cols=document.querySelector('.dosx-cols');
    return {title:(document.querySelector('.st-t')||{}).textContent||'',
      name:(document.querySelector('.dosx-name')||{}).textContent||'',pc:G.pcName||'',
      mets:document.querySelectorAll('.dosx-mets .dosx-m').length,
      tags:document.querySelectorAll('.dosx-tags .dosx-tag').length,
      cols:getComputedStyle(cols).gridTemplateColumns.split(' ').length,
      sideCard:document.querySelectorAll('.dosx-side .dosx-card').length,
      home:!!document.querySelector('.dosx-side .mp-info'),
      roster:document.querySelectorAll('.dosx-roster .net-row').length,world:world.length,
      secs:document.querySelectorAll('.dosx-main .dosx-sec').length,
      rels:document.querySelectorAll('.dosx-rels .net-row').length,
      hist:document.querySelectorAll('.dosx-main .timeline .tn').length,histN:G.history.length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("DOS 档案封面：姓名/职务/五项读数", /干部档案/.test(dos.title) && dos.name === dos.pc && dos.mets === 5 && dos.tags >= 2, { t: dos.title, n: dos.name, mets: dos.mets, tags: dos.tags });
  chk("DOS 桌面左右分栏：正文 + 出生地/名录旁栏", dos.cols === 2 && dos.sideCard === 2 && dos.home && dos.roster === dos.world && dos.world > 0, { cols: dos.cols, cards: dos.sideCard, roster: dos.roster, world: dos.world });
  chk("DOS 正文各段齐全（履历/项目/隐患/已结/身边人）", dos.secs >= 5 && dos.hist === dos.histN && dos.rels >= 3, { secs: dos.secs, hist: dos.hist, histN: dos.histN, rels: dos.rels });
  chk("DOS 1600 无横向溢出", dos.sw <= dos.iw + 1, { sw: dos.sw, iw: dos.iw });
  await page.shot("_dev/shots/uipeople-dossier.png");

  // ---------- 人物档案分层与关系网（P1-3） ----------
  const pm = await page.eval(`(function(){
    var pn=G.npc.boss?findNpc(G.npc.boss.wid):null;if(!pn)return {err:'no boss'};
    var other=null;G.world.npcs.forEach(function(x){if(!other&&x.id!==pn.id&&x.alive!==false&&!x.biz)other=x;});
    if(other){try{addBond(pn.id,other.id,"ally",0.8,"探针旧交");}catch(e){}}
    G.rel[pn.id]=G.rel[pn.id]||{like:0,trust:30,fear:0,favor:0,known:30};
    G.rel[pn.id].known=30;
    openPerson(pn.id);
    var m=document.querySelector('.person-modal.dz');
    var tabs=m?m.querySelectorAll('.dz-tab'):[];
    var lbl=[].map.call(tabs,function(x){return x.textContent.replace(/[0-9]+/g,'').trim();});
    var active=m?m.querySelector('.dz-panel.on'):null;
    var v9d=m?m.querySelector('.dz-panel[data-dz-panel="id"] .v9-dossier'):null;
    var r=v9d?v9d.getBoundingClientRect():null;
    var lp=m?m.querySelector('.dz-panel[data-dz-panel="life"]'):null;
    return {id:pn.id,otherId:other?other.id:'',otherName:other?other.name:'',name:pn.name,modal:!!m,
      tabN:tabs.length,labels:lbl,active:active?active.getAttribute('data-dz-panel'):'',
      v9H:r?Math.round(r.height):0,lifeDisp:lp?getComputedStyle(lp).display:''};
  })()`);
  chk("PERSON 档案卡分五层页签，默认身份·评价层且详档可见",
    pm.modal && pm.tabN === 5 && pm.labels.join('|') === '身份·评价|履历|记忆|关系|接触' && pm.active === 'id' && pm.v9H > 40 && pm.lifeDisp === 'none', pm);
  await sleep(360);
  await page.shot("_dev/shots/uipeople-person.png");

  const life = await page.eval(`(function(){
    dzTab('life');
    var m=document.querySelector('.person-modal.dz');
    var on=m.querySelector('.dz-panel.on');
    return {act:m.querySelector('.dz-tab.on').getAttribute('data-dz-tab'),
      panel:on?on.getAttribute('data-dz-panel'):'',
      rows:on?on.querySelectorAll('.lt-row').length:0,
      chips:on?on.querySelectorAll('.lt-chip').length:0,
      disp:on?getComputedStyle(on).display:''};
  })()`);
  chk("PERSON 履历层：人生时间线与年代筛选可用", life.act === 'life' && life.panel === 'life' && life.disp === 'block' && life.rows > 0 && life.chips >= 2, life);

  const filt = await page.eval(`(async function(){
    var m=document.querySelector('.person-modal.dz');
    var before=m.querySelectorAll('.dz-panel.on .lt-row').length;
    var chip=m.querySelector('.dz-panel.on .lt-chip[data-dec]:not([data-dec="all"])');
    var dec=chip?chip.getAttribute('data-dec'):'';
    if(chip)chip.click();
    await new Promise(function(r){setTimeout(r,300);});
    var m2=document.querySelector('.person-modal.dz');
    var on=m2?m2.querySelector('.dz-panel.on'):null;
    var onChip=m2?m2.querySelector('.lt-chip.on'):null;
    return {dec:dec,before:before,after:on?on.querySelectorAll('.lt-row').length:-1,
      panel:on?on.getAttribute('data-dz-panel'):'',
      act:m2?(m2.querySelector('.dz-tab.on')||{getAttribute:function(){return '';}}).getAttribute('data-dz-tab'):'',
      chipOn:!!onChip&&onChip.getAttribute('data-dec')===dec,gdec:G.personDecade};
  })()`);
  chk("PERSON 点年代牌只留那十年，重绘后仍停在履历层",
    filt.dec !== '' && filt.panel === 'life' && filt.act === 'life' && filt.chipOn && String(filt.gdec) === filt.dec && filt.after > 0 && filt.after <= filt.before, filt);

  const rel = await page.eval(`(function(){
    dzTab('mem');var memOn=document.querySelector('.person-modal.dz .dz-panel.on').getAttribute('data-dz-panel');
    dzTab('talk');var talkOn=document.querySelector('.person-modal.dz .dz-panel.on').getAttribute('data-dz-panel');
    var acts=document.querySelectorAll('.person-modal.dz .dz-panel[data-dz-panel="talk"] .pact').length;
    dzTab('rel');
    var m=document.querySelector('.person-modal.dz');
    var on=m.querySelector('.dz-panel.on');
    var link=on.querySelector('.bond-name.link');
    return {memOn:memOn,talkOn:talkOn,acts:acts,panel:on.getAttribute('data-dz-panel'),
      rows:on.querySelectorAll('.bond-row').length,link:!!link,lname:link?link.textContent:''};
  })()`);
  chk("PERSON 记忆/接触/关系各层切换正常，关系网有人名链接",
    rel.memOn === 'mem' && rel.talkOn === 'talk' && rel.acts >= 1 && rel.panel === 'rel' && rel.rows >= 1 && rel.link && rel.lname.length > 0, rel);

  const jump = await page.eval(`(async function(){
    var m=document.querySelector('.person-modal.dz');
    var link=m.querySelector('.dz-panel.on .bond-name.link');
    if(!link)return {ok:false};
    link.click();
    await new Promise(function(r){setTimeout(r,320);});
    var m2=document.querySelector('.person-modal.dz');
    var on=m2?m2.querySelector('.dz-panel.on'):null;
    return {ok:!!m2,panel:on?on.getAttribute('data-dz-panel'):'',
      nm:m2?(m2.querySelector('.dz-name')||{}).textContent:'',view:G.personView};
  })()`);
  chk("PERSON 点关系网人名翻到对方档案，页签回到身份层",
    jump.ok && jump.view !== pm.id && jump.nm !== pm.name && jump.panel === 'id', jump);
  await page.eval("(function(){if(typeof closePerson==='function')closePerson();return true;})()");
  await page.waitFor("document.querySelector('.dosx-hero')");

  // ---------- 中央领导 ----------
  await page.eval("(function(){G.screen='leadership';render();return true;})()");
  await page.waitFor("document.querySelector('.ldx-head')");
  await sleep(280);
  const led = await page.eval(`(function(){
    var cols=document.querySelector('.ldx-cols');
    var cab=eraCabinetOf(eraTermOf(absYear()));
    return {stats:document.querySelectorAll('.ldx-head .ldx-stat').length,
      cols:getComputedStyle(cols).gridTemplateColumns.split(' ').length,
      rows:document.querySelectorAll('.ldx-list .ldx-row').length,total:G.leadership.length,
      posts:document.querySelectorAll('.ldx-list .ldx-post').length,
      faces:document.querySelectorAll('.ldx-list .net-face').length,
      seats:document.querySelectorAll('.ldx-side .cab-row').length,cabSeats:cab.seats.length,
      era:document.querySelectorAll('.ldx-notes .era-row').length,
      sheet:!!document.querySelector('.ldx-side .era-sheet-box'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("LEAD 届次读数条四项", led.stats === 4, led.stats);
  chk("LEAD 桌面左右分栏：席位名单 + 定调桌子", led.cols === 2 && led.rows === led.total && led.posts === led.total, { cols: led.cols, rows: led.rows, total: led.total });
  chk("LEAD 定调桌与三项遗留说明齐全", led.seats === led.cabSeats && led.cabSeats > 0 && led.era === 3 && led.sheet, { seats: led.seats, cab: led.cabSeats, era: led.era });
  chk("LEAD 1600 无横向溢出", led.sw <= led.iw + 1, { sw: led.sw, iw: led.iw });
  await page.shot("_dev/shots/uipeople-leadership.png");

  // ---------- 政务运行 ----------
  await page.eval("(function(){closeScreen();openScreen('admin');return true;})()");
  await page.waitFor("document.querySelector('.adm-work')");
  await sleep(300);
  const adm = await page.eval(`(function(){
    var it=document.querySelector('.ad-issue[data-ad="1"]');
    var det=document.querySelector('.adm-closed');
    return {title:(document.querySelector('.st-t')||{}).textContent||'',
      tiles:document.querySelectorAll('.adm-tile').length,
      tasks:document.querySelectorAll('.adm-work .adm-task').length,
      work:!!document.querySelector('.adm-work'),secs:document.querySelectorAll('.adm-sec').length,
      issue:!!it,steps:it?it.querySelectorAll('.ad-step').length:0,
      cur:it?it.querySelectorAll('.ad-step.cur').length:0,
      opts:it?it.querySelectorAll('.ad-opt').length:0,
      closed:!!det,closedOpen:!!(det&&det.open),
      pink:it?getComputedStyle(it,'::before').width:'',
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("ADM 读数四格 + 要务三项", adm.title === "政务运行" && adm.tiles === 4 && adm.tasks === 3 && adm.work, { t: adm.title, tiles: adm.tiles, tasks: adm.tasks });
  chk("ADM 在办件步骤条/表态齐全", adm.issue && adm.steps === 6 && adm.cur === 1 && adm.opts === 3, { steps: adm.steps, cur: adm.cur, opts: adm.opts });
  chk("ADM 已办结收进可展抽屉（在办时默认收起）", adm.closed && !adm.closedOpen, { closed: adm.closed, open: adm.closedOpen });
  chk("ADM 1600 无横向溢出", adm.sw <= adm.iw + 1, { sw: adm.sw, iw: adm.iw });
  await page.shot("_dev/shots/uipeople-admin.png");

  const flow = await page.eval(`(async function(){
    var it=document.querySelector('.ad-issue[data-ad="1"]');
    var b=it?it.querySelector('.ad-opt'):null;
    var t0=it?it.querySelectorAll('.ad-step.done').length:-1;
    if(b)b.click();
    await new Promise(function(r){setTimeout(r,260);});
    var it2=document.querySelector('.ad-issue[data-ad="1"]');
    return {t0:t0,done:it2?it2.querySelectorAll('.ad-step.done').length:-1,
      memo:!!(it2&&it2.querySelector('.ad-memo.inst')),
      stage:(it2&&it2.querySelector('.ad-stage')||{}).textContent||'',
      optRun:(it2&&it2.querySelector('.ad-opts')||{}).textContent||''};
  })()`);
  chk("ADM 请示后步骤/批示/下一步表态即时更新", flow.done === flow.t0 + 2 && flow.memo && /批示已下/.test(flow.stage) && /亲自盯办/.test(flow.optRun), flow);
  await sleep(200);

  // ---------- 390 窄屏 ----------
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const over = async (label, enter, waitSel, shot) => {
    await page.eval(enter);
    await page.waitFor(waitSel);
    await sleep(280);
    const st = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);
    chk("MOBILE390 " + label + " 无横向溢出", st.sw <= st.iw + 1, st);
    await page.shot(shot);
    return st;
  };
  await page.eval("(function(){closeScreen();return true;})()");
  await over("干部档案", "(function(){G.screen='dossier';render();return true;})()", "document.querySelector('.dosx-hero')", "_dev/shots/uipeople-dossier-390.png");
  const dosM = await page.eval(`(function(){
    var hero=document.querySelector('.dosx-hero'),r=hero.getBoundingClientRect();
    var m=document.querySelector('.dosx-mets'),cs=getComputedStyle(m);
    var side=document.querySelector('.dosx-side').getBoundingClientRect();
    return {heroW:Math.round(r.width),mCols:cs.gridTemplateColumns.split(' ').length,sideW:Math.round(side.width),vw:window.innerWidth};
  })()`);
  chk("MOBILE390 档案封面单列、读数三列、旁栏收底", dosM.heroW <= dosM.vw && dosM.mCols === 3 && dosM.sideW <= dosM.vw, dosM);
  await over("中央领导", "(function(){G.screen='leadership';render();return true;})()", "document.querySelector('.ldx-head')", "_dev/shots/uipeople-leadership-390.png");
  const ledM = await page.eval(`(function(){
    var h=document.querySelector('.ldx-head'),cs=getComputedStyle(h);
    var c=document.querySelector('.ldx-cols'),cs2=getComputedStyle(c);
    return {hCols:cs.gridTemplateColumns.split(' ').length,cCols:cs2.gridTemplateColumns.split(' ').length,
      w:Math.round(c.getBoundingClientRect().width),vw:window.innerWidth};
  })()`);
  chk("MOBILE390 领导读数两列、名单与桌子单列", ledM.hCols === 2 && ledM.cCols === 1 && ledM.w <= ledM.vw, ledM);
  await over("政务运行", "(function(){G.screen='admin';render();return true;})()", "document.querySelector('.adm-work')", "_dev/shots/uipeople-admin-390.png");
  const admM = await page.eval(`(function(){
    var sum=document.querySelector('.adm-sum'),cs=getComputedStyle(sum);
    var opts=document.querySelector('.ad-opts');
    var it=document.querySelector('.ad-issue[data-ad="1"]');
    return {sumCols:cs.gridTemplateColumns.split(' ').length,
      optCols:opts?getComputedStyle(opts).gridTemplateColumns.split(' ').length:0,
      issueW:it?Math.round(it.getBoundingClientRect().width):0,vw:window.innerWidth};
  })()`);
  chk("MOBILE390 读数两列、表态单列、批件不越界", admM.sumCols === 2 && admM.optCols === 1 && admM.issueW <= admM.vw, admM);

  await page.eval("(function(){closeScreen();var b=G.npc.boss?findNpc(G.npc.boss.wid):null;if(b)openPerson(b.id);return true;})()");
  await page.waitFor("document.querySelector('.person-modal.dz')");
  await sleep(300);
  const pmM = await page.eval(`(function(){
    var m=document.querySelector('.person-modal.dz'),r=m.getBoundingClientRect();
    var tabs=m.querySelectorAll('.dz-tab');
    var tr=tabs.length?tabs[tabs.length-1].getBoundingClientRect():null;
    return {tabs:tabs.length,modalW:Math.round(r.width),modalH:Math.round(r.height),
      tabMaxR:tr?Math.round(tr.right):0,tabMaxB:tr?Math.round(tr.bottom):0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      panel:m.querySelector('.dz-panel.on').getAttribute('data-dz-panel')};
  })()`);
  chk("MOBILE390 人物档案页签换行不越界、默认身份层", pmM.tabs === 5 && pmM.panel === 'id' && pmM.sw <= pmM.iw + 1 && pmM.modalW <= pmM.iw && pmM.tabMaxR <= pmM.iw, pmM);
  await page.shot("_dev/shots/uipeople-person-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("UIPEOPLE FAILED " + bad) : "UIPEOPLE ALL OK");
  return true;
}