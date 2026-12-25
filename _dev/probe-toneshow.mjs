// 0.93.51 场面（31.8-6）：幽默与讽刺专门语调演出层
// 四场合（会议汇报/迎检述职/饭局敬酒/交办批复）三段式卡：台面官话 + 现读真实数据反差 + 旁白冷评与微表情；
// 接入会议结果区、会议纪要回看、近期记事卡；弹层交互；PERSON_SAY 未被改动；确定性与存读档。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && typeof meetingHtml==='function' && typeof meetDocHtml==='function' && typeof logCardHtml==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本/公告/存档字段/文本池结构 */
  const A = await page.eval(`(function(){try{
    var pn = (typeof PATCHNOTES!=='undefined' && PATCHNOTES && PATCHNOTES[0]) || null;
    var kinds = {};
    if (pn && pn.groups) pn.groups.forEach(function(g){ kinds[g.kind] = (g.items||[]).length; });
    var TS = HX.toneShow;
    var occOk = TS.OCC_KEYS.join(',') === 'meet,inspect,banquet,approve';
    var occNames = TS.OCC_KEYS.map(function(k){ return TS.OCC[k] && TS.OCC[k].n; }).join(',');
    var poolShape = true, poolBad = [];
    ['official','cold','micro'].forEach(function(p){
      TS.OCC_KEYS.forEach(function(k){
        var arr = TS.POOLS[p] && TS.POOLS[p][k];
        if (!Array.isArray(arr) || arr.length !== 6) { poolShape = false; poolBad.push(p+'.'+k+'='+(arr?arr.length:'x')); }
        else arr.forEach(function(s){ if (!s || typeof s !== 'string' || s.length < 8) { poolShape = false; poolBad.push(p+'.'+k+' empty'); } });
      });
    });
    // PERSON_SAY 未改动：14 池 / 136 条；且 toneShow 池与其无共用句子
    var ps = (typeof PERSON_SAY !== 'undefined' && PERSON_SAY) || null;
    var psKeys = ps ? Object.keys(ps) : [];
    var psTotal = 0, psStrings = {};
    if (ps) psKeys.forEach(function(k){
      var v = ps[k];
      if (Array.isArray(v)) { psTotal += v.length; v.forEach(function(s){ if (typeof s === 'string') psStrings[s] = 1; }); }
      else if (v && typeof v === 'object') Object.keys(v).forEach(function(kk){ if (Array.isArray(v[kk])) { psTotal += v[kk].length; v[kk].forEach(function(s){ if (typeof s === 'string') psStrings[s] = 1; }); } });
    });
    var shared = 0;
    ['official','cold','micro'].forEach(function(p){ TS.OCC_KEYS.forEach(function(k){ (TS.POOLS[p][k]||[]).forEach(function(s){ if (psStrings[s]) shared++; }); }); });
    var p051 = PATCHNOTES.filter(function(x){ return x && x.v === '0.93.51'; })[0];
    var k051 = {}; if (p051) (p051.groups || []).forEach(function(g){ k051[g.kind] = (g.items || []).length; });
    return {ver: (typeof GAME_VERSION!=='undefined'?GAME_VERSION:''), pnV: pn?pn.v:'', pnName: pn?pn.name:'', newN: kinds.new||0, tuneN: kinds.tune||0,
      has051: !!p051 && p051.name === '场面', new051: k051.new||0, tune051: k051.tune||0,
      sdTone: (typeof SAVE_DEFAULTS==='object' && SAVE_DEFAULTS && Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS,'toneShow')) ? SAVE_DEFAULTS.toneShow : 'MISSING',
      occOk: occOk, occNames: occNames, poolShape: poolShape, poolBad: poolBad, psKeys: psKeys.length, psTotal: psTotal, shared: shared};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("A1 版本≥0.93.51、公告含 0.93.51「场面」且头条为当前版本、SAVE_DEFAULTS.toneShow===null 已登记",
    !A.err && /^0\.93\.(5[1-9]|[6-9]\d)$/.test(A.ver) && A.pnV === A.ver && A.pnName.length >= 2 &&
    A.has051 && A.new051 >= 4 && A.tune051 >= 1 && A.sdTone === null, A);
  ok("A2 四场合齐全（会议汇报/迎检述职/饭局敬酒/交办批复）；官话/冷评/微表情三池各 6 句×4 场合；PERSON_SAY 仍为 14 池 136 条且无共用句",
    !A.err && A.occOk && A.occNames === "会议汇报,迎检述职,饭局敬酒,交办批复" && A.poolShape && A.psKeys === 14 && A.psTotal === 136 && A.shared === 0, A);

  /* B. collect 四场合现读真实数据 */
  const B = await page.eval(`(function(){try{
    var TS = HX.toneShow;
    var snap = {local: JSON.parse(JSON.stringify(G.local)), stats: JSON.parse(JSON.stringify(G.stats)), energy: G.energy, conn: G.conn,
      orders: G.execOrders ? JSON.parse(JSON.stringify(G.execOrders)) : null, asks: G.askDocs ? JSON.parse(JSON.stringify(G.askDocs)) : null,
      docs: G.meetDocs ? JSON.parse(JSON.stringify(G.meetDocs)) : null, ms: G.meetState ? JSON.parse(JSON.stringify(G.meetState)) : null,
      duty: G.dutyDocs ? JSON.parse(JSON.stringify(G.dutyDocs)) : null};
    // 真实 NPC 一名（用于交办单签发人）
    var n0 = (G.world && G.world.npcs || []).filter(function(x){ return x && x.alive !== false && !x.dead; })[0] || {name:'张正宇'};
    G.local.livelihood = 37.4; G.local.petition = 52.6; G.local.safety = 44.2; G.local.economy = 48.8; G.local.finance = 41.5; G.local.debt = 63.2;
    G.stats.trust = 46.5; G.stats.integrity = 55.5; G.stats.health = 61.2;
    G.energy = 23; G.conn = 41;
    var W = HX.wealth.ensure(G); W.cash = 8888;
    var BM = HX.budgetMix.ensure(G); BM.applied.biz = 13.5;
    var doc = {id:'d-test-1', no:'常纪〔2026〕7号', name:'三季度例会', title:'三季度经济形势分析会', org:'发改局', host:'李某某（常务）',
      body:12, present:10, passed:2, failed:1, deferredN:1,
      items:[{t:'议题一', vote:{sup:7, opp:2, abs:1, pass:true, need:6, margin:4}}]};
    G.meetDocs = [doc];
    var baseDue = G.year * 12 + G.month;
    G.execOrders = [
      {id:'t1', no:'交办〔2026〕1号', lg:'__none1', aid:1, t:'整治河堤隐患', ot:'x', topic:'x', dept:'水利局', due:baseDue+2, spend:0, pass:true, y:G.year, mo:G.month, status:'open', signer:n0.name},
      {id:'t2', no:'交办〔2026〕2号', lg:'__none2', aid:2, t:'农贸市场改造', ot:'x', topic:'x', dept:'商务局', due:baseDue-1, spend:1200, pass:true, y:G.year, mo:G.month, status:'late', signer:n0.name},
      {id:'t3', no:'交办〔2026〕3号', lg:'__none3', aid:3, t:'路灯加装', ot:'x', topic:'x', dept:'城管局', due:baseDue, spend:0, pass:false, y:G.year, mo:G.month, status:'void', signer:n0.name}
    ];
    G.askDocs = [{id:'q1', reply:null, t:'请示一'}, {id:'q2', reply:'ok', t:'请示二'}, {id:'q3', reply:null, t:'请示三'}];
    G.dutyDocs = [{title:'年度述职报告'}];
    var cMeet = TS.collect(G, 'meet', {doc:doc});
    var cIns = TS.collect(G, 'inspect', {});
    var cBan = TS.collect(G, 'banquet', {});
    var cApp = TS.collect(G, 'approve', {});
    // 复核 inspect dims 与 infoGate.viewRow 一致
    var rowOk = true, rowDetail = [];
    if (HX.infoGate && HX.infoGate.viewRow) {
      (cIns.inspect.dims || []).forEach(function(d){
        var row = HX.infoGate.viewRow(G, d.k);
        if (!row) { rowOk = false; rowDetail.push(d.k+':norow'); return; }
        if (row.reported !== d.reported || row.clarity !== d.clarity || row.bias !== d.bias) { rowOk = false; rowDetail.push(d.k+':'+row.reported+'/'+d.reported); }
        if (Math.abs(d.truth - Math.round((+G.local[d.k])*10)/10) > 0.001) { rowOk = false; rowDetail.push(d.k+':truth'); }
      });
    }
    return {
      meet: {vote:cMeet.meet.vote, name:cMeet.meet.name, no:cMeet.meet.no, items:cMeet.meet.items, body:cMeet.meet.body, present:cMeet.meet.present,
        passed:cMeet.meet.passed, failed:cMeet.meet.failed, deferred:cMeet.meet.deferred, who:cMeet.who, topic:cMeet.topic, dept:cMeet.dept},
      ins: {n:(cIns.inspect.dims||[]).length, dims:(cIns.inspect.dims||[]).map(function(d){return {k:d.k,name:d.name,rep:d.reported,cl:d.clarity,bias:d.bias,truth:d.truth};}),
        who:cIns.who, topic:cIns.topic, rowOk:rowOk, rowDetail:rowDetail},
      ban: {banquet:cBan.banquet, energy:cBan.energy, conn:cBan.conn, who:cBan.who},
      app: {cnt:cApp.approve.cnt, latest:cApp.approve.latest, pending:cApp.approve.pendingAsks, energy:cApp.energy, who:cApp.who, dept:cApp.dept},
      lo: cMeet.lo, stats: cMeet.stats
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("B1 meet 现读纪要：票数 7/2/1、通过/门槛 6/优势 4、应到 12 实到 10、议题 1 项、通过 2 否决 1 暂缓 1，主持人/议题/承办部门取自纪要",
    !B.err && B.meet.vote && B.meet.vote.sup === 7 && B.meet.vote.opp === 2 && B.meet.vote.abs === 1 && B.meet.vote.pass === true && B.meet.vote.need === 6 && B.meet.vote.margin === 4 &&
    B.meet.body === 12 && B.meet.present === 10 && B.meet.items === 1 && B.meet.passed === 2 && B.meet.failed === 1 && B.meet.deferred === 1 &&
    B.meet.name === "三季度例会" && B.meet.no === "常纪〔2026〕7号" && B.meet.who === "李某某" && B.meet.dept === "发改局" && B.meet.topic === "三季度经济形势分析会", B);
  ok("B2 inspect 现读 3 个维度：呈报值/把握度/偏差与 HX.infoGate.viewRow 一致，真账等于 G.local 实际值；述职人/议题取自真实 NPC 与 dutyDocs",
    !B.err && B.ins.n === 3 && B.ins.rowOk && B.ins.dims.every(function(d){ return typeof d.name === 'string' && d.name.length > 0 && typeof d.rep === 'number' && typeof d.cl === 'number' && typeof d.bias === 'number'; }) &&
    B.ins.who && B.ins.who.length > 0 && B.ins.topic === "年度述职报告", B);
  ok("B3 banquet 现读精力 23 / 人脉 41 / 现金 8888 / 招商盘 13.5% / 在办 1 件、逾期 1 件",
    !B.err && B.ban.energy === 23 && B.ban.conn === 41 && B.ban.banquet.cash === 8888 && B.ban.banquet.biz === 13.5 && B.ban.banquet.openOrders === 1 && B.ban.banquet.lateOrders === 1, B);
  ok("B4 approve 现读交办单 3 件（在办 1/逾期 1/已回告 0/未通过 1）、最近一件单号/议题/承办/期限/状态/列支、待批请示 2 件",
    !B.err && B.app.cnt.total === 3 && B.app.cnt.open === 1 && B.app.cnt.late === 1 && B.app.cnt.done === 0 && B.app.cnt.void === 1 &&
    B.app.pending === 2 && B.app.latest && B.app.latest.no === "交办〔2026〕3号" && B.app.latest.dept === "城管局" && B.app.latest.word === "未通过" &&
    typeof B.app.latest.dueText === "string" && B.app.latest.dueText.length > 0 && B.app.energy === 23, B);

  /* C. makeCard 三段文本、真实数字、确定性、幂等、上限 */
  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow;
    var doc = G.meetDocs[G.meetDocs.length - 1];
    var T = TS.ensure(G);
    T.cards = []; T.seq = 0; T.seen = {}; T.byOcc = {meet:0,inspect:0,banquet:0,approve:0};
    var cm = TS.makeCard(G, 'meet', {doc:doc});
    var ci = TS.makeCard(G, 'inspect', {});
    var cb = TS.makeCard(G, 'banquet', {});
    var ca = TS.makeCard(G, 'approve', {});
    // 无票纪要（无 vote 分支）
    var doc2 = {id:'d-test-2', no:'常纪〔2026〕8号', name:'四季度例会', title:'四季度例会', org:'政府办', host:'王某某（主任）', body:9, present:8, passed:1, failed:0, deferredN:0, items:[{t:'议题一'}]};
    var cm2 = TS.makeCard(G, 'meet', {doc:doc2});
    var phBad = [cm,ci,cb,ca,cm2].some(function(c){ return /\{who\}|\{dept\}|\{topic\}|\{meet\}/.test(c.official + c.contrast + c.cold + c.micro); });
    // 两个反差分支都真带数字：换 8 个 salt 取会议卡，应同时出现「票数+没到人数」与「民生 37.4+精力只剩 23」
    var altCons = [];
    T.cards = []; T.seq = 0; T.byOcc = {meet:0,inspect:0,banquet:0,approve:0};
    for (var s0 = 0; s0 < 8; s0++) { T.seq = s0; var cc = TS.makeCard(G, 'meet', {doc:doc}); altCons.push(cc.contrast); }
    var altHasTruth = altCons.some(function(x){ return x.indexOf('民生 37.4') >= 0 && x.indexOf('精力只剩 23') >= 0; });
    var altHasVote = altCons.some(function(x){ return x.indexOf('2 人没到') >= 0 && x.indexOf('7 票赞成') >= 0; });
    // 确定性：同一 seq/状态再生成，文本逐字相同
    var savedCards = T.cards, savedSeq = T.seq;
    T.cards = []; T.seq = 7;
    var d1 = TS.makeCard(G, 'inspect', {});
    T.cards = []; T.seq = 7;
    var d2 = TS.makeCard(G, 'inspect', {});
    var det = d1.official === d2.official && d1.contrast === d2.contrast && d1.cold === d2.cold && d1.micro === d2.micro;
    T.cards = savedCards; T.seq = savedSeq;
    // 幂等：同一纪要两次同 id 且不新增卡
    T.seen = {}; T.cards = []; T.seq = 0; T.byOcc = {meet:0,inspect:0,banquet:0,approve:0};
    var f1 = TS.cardForDoc(G, doc), n1 = T.cards.length;
    var f2 = TS.cardForDoc(G, doc), n2 = T.cards.length;
    var seenKey = T.seen['doc|d-test-1'] || '';
    // 会议场幂等
    G.meetState = {key:'live-test-1', name:'党委扩大会', hostId:(G.world.npcs[0]&&G.world.npcs[0].id)||'', lastVote:{sup:5,opp:1,abs:0,pass:true,need:4,margin:2}};
    var m1 = TS.cardForMeet(G), m2 = TS.cardForMeet(G);
    // 上限 24 与 seq 递增、byOcc 计数
    T.cards = []; T.seq = 0; T.seen = {}; T.byOcc = {meet:0,inspect:0,banquet:0,approve:0};
    for (var i = 0; i < 30; i++) TS.makeCard(G, 'banquet', {});
    return {
      cm:{off:cm.official, con:cm.contrast, cold:cm.cold, mic:cm.micro, who:cm.who, title:cm.whoTitle, occ:cm.occ, occName:cm.occName, id:cm.id, nums:cm.nums},
      ci:{off:ci.official, con:ci.contrast, cold:ci.cold, mic:ci.micro, nums:ci.nums},
      cb:{off:cb.official, con:cb.contrast, cold:cb.cold, mic:cb.micro},
      ca:{off:ca.official, con:ca.contrast, cold:ca.cold, mic:ca.micro},
      cm2:{con:cm2.contrast, off:cm2.official}, altHasTruth:altHasTruth, altHasVote:altHasVote,
      phBad:phBad, det:det, f1:f1.id, f2:f2.id, n1:n1, n2:n2, seenKey:seenKey, m1:m1.id, m2:m2.id,
      capN:T.cards.length, capSeq:T.seq, capFirst:T.cards[0].id, capLast:T.cards[T.cards.length-1].id, byBanquet:T.byOcc.banquet
    };
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("C1 会议汇报卡三段齐全：官话非空含真实部门/议题、反差含赞成 7 反对 2 弃权 1 与到会人数、冷评与微表情非空且微表情已带入人物名、无未替换占位符；换 salt 后另一分支真带民生 37.4 与精力只剩 23",
    !C.err && C.cm.off.length > 6 && C.cm.con.length > 10 && C.cm.cold.length > 6 && C.cm.mic.length > 6 &&
    C.cm.mic.indexOf("{who}") < 0 && C.cm.mic.indexOf(C.cm.who) >= 0 && !C.phBad &&
    /(赞成 7|7 票赞成)/.test(C.cm.con) && /(反对 2|2 票反对)/.test(C.cm.con) && /(弃权 1|1 票弃权)/.test(C.cm.con) &&
    /(应到 12 人、实到 10 人|2 人没到)/.test(C.cm.con) && C.altHasTruth && C.altHasVote &&
    C.cm.occ === "meet" && C.cm.occName === "会议汇报" && C.cm.nums.energy === 23, C.cm);
  ok("C2 迎检述职卡反差含「呈报 / 真账（偏差 +x，把握 x%）」与综合信任/廉洁/精力真值",
    !C.err && /呈报/.test(C.ci.con) && /真账/.test(C.ci.con) && /偏差/.test(C.ci.con) && /把握/.test(C.ci.con) &&
    /综合信任 46\.5/.test(C.ci.con) && /廉洁 55\.5/.test(C.ci.con) && /精力 23/.test(C.ci.con), C.ci);
  ok("C3 饭局敬酒卡反差含现金 8888 / 精力 23 / 人脉 41 / 招商 13.5% / 财政 41.5 / 债务 63.2 / 健康 61.2 与交办单在办或逾期件数",
    !C.err && /现金 8888 元/.test(C.cb.con) && /精力 23/.test(C.cb.con) && /人脉 41/.test(C.cb.con) && /13\.5%/.test(C.cb.con) &&
    /财政 41\.5/.test(C.cb.con) && /债务 63\.2/.test(C.cb.con) && /健康 61\.2/.test(C.cb.con) && /(在办交办单 1 件|逾期交办 1 件)/.test(C.cb.con), C.cb);
  ok("C4 交办批复卡反差含最近一件单号/议题/承办/期限/状态与四类计数、待批请示 2 件及精力/财政/信任真值",
    !C.err && /交办〔2026〕3号/.test(C.ca.con) && /城管局/.test(C.ca.con) && /状态：未通过/.test(C.ca.con) &&
    /交办单共 3 件：在办 1、逾期 1、已回告 0、未通过 1/.test(C.ca.con) && /待批请示 2 件/.test(C.ca.con) && /精力 23/.test(C.ca.con) && /财政 41\.5/.test(C.ca.con) && /信任 46\.5/.test(C.ca.con), C.ca);
  ok("C5 无表决纪要走纪要口径：反差含纪要编号/议题项数/通过否决暂缓/到会人数",
    !C.err && /常纪〔2026〕8号/.test(C.cm2.con) && /议题 1 项/.test(C.cm2.con) && /通过 1、否决 0、暂缓 0/.test(C.cm2.con) && /应到 9 人、实到 8 人/.test(C.cm2.con), C.cm2);
  ok("C6 同状态同 seq 两次生成文本逐字相同（确定性）；同一纪要/同一场会两次取卡同 id 且不重复增卡",
    !C.err && C.det && C.f1 === C.f2 && C.n1 === 1 && C.n2 === 1 && C.seenKey === C.f1 && C.m1 === C.m2 && C.m1.length > 0, C);
  ok("C7 演出卡上限 24 张（生成 30 张只留 ts7~ts30），seq 递增到 30，byOcc 计数 30",
    !C.err && C.capN === 24 && C.capSeq === 30 && C.capLast === "ts30" && C.capFirst === "ts7" && C.byBanquet === 30, C);

  /* D. 渲染与界面钩子、弹层交互 */
  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow;
    var T = TS.ensure(G); T.cards = []; T.seq = 0; T.seen = {}; T.byOcc = {meet:0,inspect:0,banquet:0,approve:0};
    var card = TS.makeCard(G, 'meet', {doc:G.meetDocs[0]});
    var full = TS.cardHtml(card);
    var mini = TS.miniCardHtml(card);
    var fullOk = full.indexOf('① 台面官话') >= 0 && full.indexOf('② 现场真实数据') >= 0 && full.indexOf('③ 旁白冷评 · 微表情') >= 0 &&
      full.indexOf('ts-official') >= 0 && full.indexOf('ts-contrast') >= 0 && full.indexOf('ts-aside') >= 0 && full.indexOf('ts-micro') >= 0 && full.indexOf('ts-cold') >= 0 &&
      full.indexOf('data-occ="meet"') >= 0 && full.indexOf('data-id="' + card.id + '"') >= 0;
    var miniOk = mini.indexOf('ts-official') >= 0 && mini.indexOf('ts-contrast') >= 0 && mini.indexOf('ts-aside') >= 0 &&
      mini.indexOf('台面：') >= 0 && mini.indexOf('真账：') >= 0 && mini.indexOf('看更多场面') >= 0 && mini.indexOf("HX.toneShow.openDom('meet')") >= 0;
    var hooks = {
      meetOpen: meetingHtml.toString().indexOf('HX.toneShow.openDom') >= 0,
      meetCard: meetingHtml.toString().indexOf('HX.toneShow.meetingCardHtml') >= 0,
      docCard: meetDocHtml.toString().indexOf('HX.toneShow.docCardHtml') >= 0,
      logCard: logCardHtml.toString().indexOf('HX.toneShow.logCardHtml') >= 0
    };
    // 实际函数输出
    var doc = {id:'d-ui-1', no:'常纪〔2026〕9号', name:'五季度例会', title:'五季度例会', org:'政府办', host:'王某某（主任）', date:'2026年12月', place:'三楼会议室',
      body:9, present:8, abs:['赵某某'], att:['王某某','钱某某'], work:'抓好贯彻落实。', decide:false, decisions:[],
      items:[{t:'议题一', vote:{sup:6,opp:1,abs:0,pass:true,need:4,margin:3,barLabel:'应到过半'}}], recorder:'记录员甲', sign:{org:'政府办', date:'2026-12-25'}};
    var docHtml = meetDocHtml(doc);
    var docOk = typeof docHtml === 'string' && docHtml.indexOf('ts-mini') >= 0 && docHtml.indexOf('台面：') >= 0 && docHtml.indexOf('记录人：记录员甲') >= 0;
    var logHtml = logCardHtml(G);
    var logOk = typeof logHtml === 'string' && logHtml.indexOf('场面 · 语调演出回看') >= 0 && logHtml.indexOf('打开语调演出层') >= 0 && logHtml.indexOf('ts-mini') >= 0;
    var meetCardHtml = TS.meetingCardHtml(G);
    var meetOk = typeof meetCardHtml === 'string' && meetCardHtml.indexOf('ts-mini') >= 0 && meetCardHtml.indexOf('场面 · 会议汇报') >= 0;
    // 弹层交互
    var opened = TS.openDom('meet');
    var ov = document.getElementById('hxToneShowOv');
    var body = document.getElementById('hxToneShowBody');
    var tabs = ov ? ov.querySelectorAll('.ts-tab').length : 0;
    var onTab0 = ov && ov.querySelector('.ts-tab.on') ? ov.querySelector('.ts-tab.on').getAttribute('data-occ') : '';
    var curBefore = T.cards.length;
    var act1 = TS.actDom('make', 'meet');
    var ov2 = document.getElementById('hxToneShowOv');
    var hasNewCard = !!(act1 && act1.card && ov2 && ov2.querySelector('.ts-card[data-id="' + act1.card.id + '"]'));
    var afterN = T.cards.length;
    var act2 = TS.actDom('tab', 'banquet');
    var ov3 = document.getElementById('hxToneShowOv');
    var onTab = ov3 && ov3.querySelector('.ts-tab.on') ? ov3.querySelector('.ts-tab.on').getAttribute('data-occ') : '';
    var curTxt = ov3 ? ov3.innerText.indexOf('当前场合：饭局敬酒') >= 0 : false;
    var closed = TS.closeDom() && !document.getElementById('hxToneShowOv');
    return {fullOk:fullOk, miniOk:miniOk, hooks:hooks, docOk:docOk, logOk:logOk, meetOk:meetOk, opened:opened, hasOv:!!ov, hasBody:!!body,
      tabs:tabs, onTab0:onTab0, act1ok:act1.ok, hasNewCard:hasNewCard, grew:afterN === curBefore + 1, act2ok:act2.ok, onTab:onTab, curTxt:curTxt, closed:closed};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("D1 cardHtml 三段标题/类名/data 属性齐全；miniCardHtml 含台面/真账/旁白与「看更多场面」按钮",
    !D.err && D.fullOk && D.miniOk, D);
  ok("D2 三处界面钩子齐备（会议入口+结果卡、纪要回看卡、记事卡），且 meetDocHtml/logCardHtml/meetingCardHtml 实际输出都带上演出卡",
    !D.err && D.hooks.meetOpen && D.hooks.meetCard && D.hooks.docCard && D.hooks.logCard && D.docOk && D.logOk && D.meetOk, D);
  ok("D3 弹层交互：打开后四枚场合标签且默认会议汇报；actDom('make') 真增一张卡并刷新 DOM 显示新卡；切到饭局敬酒标签高亮与文案同步；关闭后容器移除",
    !D.err && D.opened && D.hasOv && D.hasBody && D.tabs === 4 && D.onTab0 === "meet" && D.act1ok && D.hasNewCard && D.grew &&
    D.act2ok && D.onTab === "banquet" && D.curTxt && D.closed, D);

  /* E. 存读档与旧档兼容 */
  const E = await page.eval(`(function(){try{
    var TS = HX.toneShow;
    var T = TS.ensure(G);
    TS.cardForDoc(G, G.meetDocs[0]); // 确保 seen 里有幂等键
    var saved = JSON.stringify({cards:T.cards, seq:T.seq, seen:T.seen, byOcc:T.byOcc, v:T.v});
    var nCards = T.cards.length, seq0 = T.seq;
    G.toneShow = null; var T2 = TS.ensure(G);
    var fresh = {n:T2.cards.length, seq:T2.seq, v:T2.v, by:T2.byOcc.meet, seenN:Object.keys(T2.seen).length};
    G.toneShow = JSON.parse(saved); var T3 = TS.ensure(G);
    var back = {n:T3.cards.length, seq:T3.seq, by:T3.byOcc.banquet, seenN:Object.keys(T3.seen).length, lastId:T3.cards.length?T3.cards[T3.cards.length-1].id:''};
    G.toneShow = undefined; var T4 = TS.ensure(G);
    var oldOk = !!T4 && T4.v === 1 && Array.isArray(T4.cards) && T4.cards.length === 0 && T4.byOcc.meet === 0 && typeof T4.seen === 'object';
    // 残缺字段补齐
    G.toneShow = {v:1, cards:[{id:'tsX',occ:'meet'}]}; var T5 = TS.ensure(G);
    var partialOk = T5.byOcc && typeof T5.byOcc.inspect === 'number' && typeof T5.seq === 'number' && T5.seen && typeof T5.seen === 'object';
    return {nCards:nCards, seq0:seq0, fresh:fresh, back:back, oldOk:oldOk, partialOk:partialOk};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,300)};}})()`);
  ok("E1 存读档：JSON 往返保留卡片/seq/seen/byOcc；null 或缺失字段可 ensure 重建空册；残缺对象自动补齐 byOcc/seq/seen",
    !E.err && E.nCards > 0 && E.fresh.n === 0 && E.fresh.seq === 0 && E.fresh.v === 1 && E.fresh.by === 0 && E.fresh.seenN === 0 &&
    E.back.n === E.nCards && E.back.seq === E.seq0 && E.back.seenN > 0 && E.back.lastId.length > 0 && E.oldOk && E.partialOk, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
  if (fail > 0) process.exitCode = 1;
}
