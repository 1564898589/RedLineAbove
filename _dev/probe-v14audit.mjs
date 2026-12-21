// probe-v14audit.mjs —— V14 终极版总控·阶段一「全项目功能审计」正式探针（分批扩充；A 开局与人物创建、B 人物档案/性格/肖像/关系网/记忆/生年档案）
// 只做实测取证：每一步都用真实入口/真实状态对比，不依赖代码里有没有某个函数。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  let pass = 0, fail = 0;
  const rec = (n, ok, d) => { console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? " :: " + JSON.stringify(d) : "")); ok ? pass++ : fail++; };

  /* ================= A 开局与人物创建 ================= */
  // A1 七步分步台：七步都能进、无 undefined/NaN、步骤牌 7 枚、可前进后退
  const a1 = await page.eval(`(function(){
    var o = { steps: START_STEPS.map(function(s){ return s.t; }), panes: [] };
    for (var i = 0; i < START_STEPS.length; i++) {
      startStepGo(i);
      var p = document.querySelector('.pane'), t = p ? p.textContent : '';
      o.panes.push({ i: i, len: t.length, bad: t.indexOf('undefined') >= 0 || t.indexOf('NaN') >= 0, wsteps: document.querySelectorAll('.wstep').length, nextBtn: !!document.querySelector('.wiz-nav .btn.seal') });
    }
    startStepGo(0); startNext(); o.afterNext = _startStep; startBack(); o.afterBack = _startStep;
    o.cur = _startStep;
    return o;
  })()`);
  const a1bad = a1.panes.filter(p => p.len < 120 || p.bad || p.wsteps !== 7);
  rec("A1 开局七步：七步均可进入、每步正文≥120字且无 undefined/NaN、步骤牌 7 枚", a1.steps.length === 7 && a1bad.length === 0, { steps: a1.steps, bad: a1bad });
  rec("A1 下一步/上一步可切换步骤，第六步前有下一步按钮、末步无", a1.afterNext === 1 && a1.afterBack === 0 && a1.panes.slice(0, 6).every(p => p.nextBtn) && a1.panes[6].nextBtn === false, { afterNext: a1.afterNext, afterBack: a1.afterBack, next: a1.panes.map(p => p.nextBtn) });

  // A2 家庭与成长四格 + 教育 + 专业：每格选项都真实改变草稿（属性/人脉/热值/年龄/关注）
  const a2 = await page.eval(`(function(){
    var o = { dims: {}, blocks: {}, ages: {}, defaults: {} };
    var base = JSON.parse(JSON.stringify(_bgPick));
    BG_DIMS.forEach(function(d){
      var dim = d[0], list = bgList(dim).map(function(x){ return x.k; });
      var sigs = {};
      list.forEach(function(k){
        _bgPick = JSON.parse(JSON.stringify(base)); _bgPick[dim] = k; _traitPick = ''; _secPick = '';
        var B = startBriefStats();
        var sig = JSON.stringify([B.st, B.conn, B.heat, B.watch, B.age]);
        sigs[sig] = (sigs[sig] || 0) + 1;
      });
      o.dims[dim] = { n: list.length, distinct: Object.keys(sigs).length };
    });
    _bgPick = JSON.parse(JSON.stringify(base));
    _bgPick.edu = 'zhongzhuan'; _bgPick.major = 'human';
    o.blocks.countyZZ = bgRouteBlock('county', _bgPick);
    o.blocks.studentZZ = bgRouteBlock('student', _bgPick);
    _bgPick.edu = 'bachelor'; _bgPick.major = 'human';
    o.blocks.techHuman = bgRouteBlock('tech', _bgPick);
    o.blocks.countyOK = bgRouteBlock('county', _bgPick);
    _bgPick.major = 'eng';
    o.blocks.techEng = bgRouteBlock('tech', _bgPick);
    var ageOf = function(edu){ var p = JSON.parse(JSON.stringify(base)); p.edu = edu; _bgPick = p; _traitPick = ''; _secPick = ''; return bgAgeOf(p, originMech('county')); };
    o.ages = { zz: ageOf('zhongzhuan'), dz: ageOf('dazhuan'), bk: ageOf('bachelor'), ms: ageOf('master') };
    _bgPick = JSON.parse(JSON.stringify(base));
    return o;
  })()`);
  const a2dims = Object.keys(a2.dims);
  const a2bad = a2dims.filter(k => a2.dims[k].n < 2 || a2.dims[k].distinct < 2);
  rec("A2 六格背景（城乡/家底/资源/家风/学历/专业）每格多选项且至少两档结果不同", a2dims.length === 6 && a2bad.length === 0, { dims: a2.dims });
  rec("A2 学历/专业资格门槛真实拦截（中专报不了县府办与选调生、技术岗要理工农林）", /要求大专及以上|报不了名/.test(a2.blocks.countyZZ) && /资格审查/.test(a2.blocks.studentZZ) && /不对口/.test(a2.blocks.techHuman) && a2.blocks.countyOK === '' && a2.blocks.techEng === '', a2.blocks);
  rec("A2 学历改变报到年龄（中专<大专<本科<硕士）", a2.ages.zz < a2.ages.dz && a2.ages.dz < a2.ages.bk && a2.ages.bk < a2.ages.ms, a2.ages);

  // A3 十条入职途径：每张牌有名称/初始岗位/属性，选中即改草稿，且彼此结果不同
  const a3 = await page.eval(`(function(){
    var o = { n: ORIGINS.length, list: [], sigs: {}, cards: 0, blockedCard: '' };
    var base = JSON.parse(JSON.stringify(_bgPick));
    _bgPick = JSON.parse(JSON.stringify(base)); _bgPick.edu = 'bachelor'; _bgPick.major = 'human';
    _traitPick = ''; _secPick = '';
    ORIGINS.forEach(function(or){
      _originPick = or.key;
      var m = originMech(or.key);
      var B = startBriefStats();
      o.list.push({ key: or.key, name: or.name, post: or.initialJob || (m && m.initialJob) || '', age: B.age, conn: B.conn, st: B.st });
      o.sigs[or.key] = JSON.stringify([B.age, B.conn, B.st]);
    });
    var distinct = {}; Object.keys(o.sigs).forEach(function(k){ distinct[o.sigs[k]] = 1; });
    o.distinct = Object.keys(distinct).length;
    startStepGo(3);
    o.cards = document.querySelectorAll('.og-card').length;
    _bgPick.edu = 'zhongzhuan';
    startStepGo(3);
    var html = document.querySelector('.pane') ? document.querySelector('.pane').innerHTML : '';
    o.blockedCard = /过不了资格审查|报不了名|不对口/.test(html);
    _bgPick = JSON.parse(JSON.stringify(base));
    return o;
  })()`);
  rec("A3 十条入职途径：牌数=10、每张有名称与初始岗位、选中即改草稿（年龄/属性/人脉）", a3.n === 10 && a3.cards === 10 && a3.list.every(x => x.name && x.post) && a3.distinct >= 8, { n: a3.n, cards: a3.cards, distinct: a3.distinct, list: a3.list.map(x => x.key + ':' + x.name + '/' + x.age + '岁') });
  rec("A3 学历不够时途径牌当场标出拦截理由", a3.blockedCard === true);

  // A4 地区与岗位：换省会改草稿；分口有多个选项且改变属性
  const a4 = await page.eval(`(function(){
    var o = { prov: {}, secs: {}, secDistinct: 0 };
    var base = JSON.parse(JSON.stringify(_bgPick));
    _bgPick = JSON.parse(JSON.stringify(base)); _originPick = 'county'; _traitPick = ''; _secPick = '';
    var ks = MAP_REGIONS.slice(0, 6).map(function(p){ return p.k; });
    var sigs = {};
    ks.forEach(function(k){
      _homePick = k;
      var B = startBriefStats();
      sigs[k] = JSON.stringify([B.st, B.conn, B.ps && B.ps.proj, B.band, B.watch]);
      o.prov[k] = { band: B.band, conn: B.conn, watch: B.watch, proj: B.ps ? B.ps.proj : 0, gdp: (regionByKey(k) || {}).gdp };
    });
    var d = {}; ks.forEach(function(k){ d[sigs[k]] = 1; }); o.provDistinct = Object.keys(d).length;
    var secs = secList(originNode('county'));
    o.secN = secs.length;
    var ssigs = {};
    secs.forEach(function(sc){
      _secPick = sc.k;
      var B = startBriefStats();
      ssigs[sc.k] = JSON.stringify(B.st);
      o.secs[sc.k] = sc.n;
    });
    var sd = {}; secs.forEach(function(sc){ sd[ssigs[sc.k]] = 1; }); o.secDistinct = Object.keys(sd).length;
    _secPick = ''; _homePick = 'P06';
    return o;
  })()`);
  rec("A4 换省改草稿（6 省至少 5 种不同结果：属性/人脉/工程/考核带）", a4.provDistinct >= 5, { distinct: a4.provDistinct, prov: a4.prov });
  rec("A4 报到分口多选项（≥2 间屋子）且不同分口改变属性", a4.secN >= 2 && a4.secDistinct >= 2, { secN: a4.secN, distinct: a4.secDistinct, secs: a4.secs });

  // A5 来路（特质）：不填与填不同来路结果不同；冲突组合被拦
  const a5 = await page.eval(`(function(){
    var o = { n: PC_TRAITS.length, changed: 0, valid: 0, block: '' };
    var base = JSON.parse(JSON.stringify(_bgPick));
    _bgPick = JSON.parse(JSON.stringify(base)); _bgPick.edu = 'bachelor'; _bgPick.major = 'human';
    _originPick = 'county'; _secPick = ''; _homePick = 'P06';
    _traitPick = '';
    var B0 = startBriefStats(); var s0 = JSON.stringify([B0.st, B0.conn, B0.heat, B0.watch]);
    PC_TRAITS.forEach(function(t){
      if (bgTraitBlockWhy(t.key)) return;
      o.valid++;
      _traitPick = t.key;
      var B = startBriefStats(); var s = JSON.stringify([B.st, B.conn, B.heat, B.watch]);
      if (s !== s0) o.changed++;
    });
    _bgPick = JSON.parse(JSON.stringify(base));
    _bgPick.env = 'cadre'; _bgPick.res = 'system';
    o.block = bgTraitBlockWhy('humble');
    _traitPick = '';
    return o;
  })()`);
  rec("A5 来路（特质）：≥5 项可选、每一项都改变起步属性/人脉/热值/关注", a5.n >= 5 && a5.valid >= 4 && a5.changed === a5.valid, { n: a5.n, valid: a5.valid, changed: a5.changed });
  rec("A5 与背景冲突的来路会被拦并给出理由", typeof a5.block === 'string' && a5.block.length > 6, { block: a5.block });

  // A6 真实开局：不同配置进游戏后状态确实不同；草稿数与进游戏后的属性一致；开局有事件与身份卡回看
  const a6 = await page.eval(`(function(){
    var o = {};
    function start(cfg){
      var home = cfg.home || 'P06';
      var sel = placeSelFor(home);
      startGame(cfg.origin || 'county', 12345, home, sel, cfg.trait || '', cfg.sec || '', cfg.bg);
      return { stats: JSON.parse(JSON.stringify(G.stats)), conn: G.conn, age: G.age, rank: G.rank, home: G.home, place: G.place, origin: G.origin, trait: G.trait, sec: G.sec, bg: G.bg && G.bg.pick, queue: (G.queue || []).length, watched: !!G.watched, heat: G.heat || 0 };
    }
    var baseBg = { urban: 'county', econ: 'basic', res: 'kin', env: 'plain', edu: 'bachelor', major: 'human' };
    var s1 = start({ origin: 'county', home: 'P06', bg: baseBg });
    var altBg = JSON.parse(JSON.stringify(baseBg)); altBg.urban = bgList('urban').filter(function(x){ return x.k !== 'county'; })[0].k; altBg.econ = bgList('econ').filter(function(x){ return x.k !== 'basic'; })[0].k;
    var s2 = start({ origin: 'county', home: 'P06', bg: altBg });
    var s3 = start({ origin: 'township', home: 'P06', bg: baseBg });
    var s4 = start({ origin: 'county', home: MAP_REGIONS[0].k === 'P06' ? MAP_REGIONS[1].k : MAP_REGIONS[0].k, bg: baseBg });
    var traitKey = '';
    for (var i = 0; i < PC_TRAITS.length; i++) { if (!bgTraitBlockWhy(PC_TRAITS[i].key)) { traitKey = PC_TRAITS[i].key; break; } }
    var s5 = start({ origin: 'county', home: 'P06', bg: baseBg, trait: traitKey });
    var secKey = (secList(originNode('county'))[1] || {}).k || '';
    var s6 = start({ origin: 'county', home: 'P06', bg: baseBg, sec: secKey });
    o.s1 = s1; o.s2 = s2; o.s3 = s3; o.s4 = s4; o.s5 = s5; o.s6 = s6; o.traitKey = traitKey; o.secKey = secKey;
    o.bgChanged = JSON.stringify(s1.stats) !== JSON.stringify(s2.stats) || s1.conn !== s2.conn;
    o.originChanged = s1.age !== s3.age || JSON.stringify(s1.stats) !== JSON.stringify(s3.stats) || s1.place !== s3.place;
    o.homeChanged = s1.home !== s4.home && JSON.stringify(s1.place) !== JSON.stringify(s4.place);
    o.traitChanged = JSON.stringify(s1.stats) !== JSON.stringify(s5.stats) || s1.conn !== s5.conn || s1.watched !== s5.watched;
    o.secChanged = s1.sec !== s6.sec && (JSON.stringify(s1.stats) !== JSON.stringify(s6.stats) || s1.conn !== s6.conn);
    o.queueAll = [s1.queue, s3.queue, s4.queue];
    // 草稿与进游戏一致：用最后一组配置先看草稿再入局
    _originPick = 'county'; _homePick = 'P06'; _traitPick = traitKey; _secPick = secKey; _bgPick = JSON.parse(JSON.stringify(baseBg));
    var B = startBriefStats();
    var s7 = start({ origin: 'county', home: 'P06', bg: baseBg, trait: traitKey, sec: secKey });
    o.briefSt = B.st; o.gameSt = s7.stats; o.briefConn = B.conn; o.gameConn = s7.conn; o.briefAge = B.age; o.gameAge = s7.age;
    o.briefSec = B.sec ? B.sec.k : ''; o.gameSec = s7.sec;
    // 身份卡回看（重开一局后渲染主界面）
    render();
    var idc = document.querySelector('.idcard');
    o.idcard = !!idc;
    o.idcardTxt = idc ? idc.textContent.slice(0, 120) : '';
    return o;
  })()`);
  rec("A6 背景/入职途径/省份/来路/分口各自进游戏后状态确实不同（草稿不是摆设）", a6.bgChanged && a6.originChanged && a6.homeChanged && a6.traitChanged && a6.secChanged, { bg: a6.bgChanged, origin: a6.originChanged, home: a6.homeChanged, trait: a6.traitChanged, sec: a6.secChanged, ages: [a6.s1.age, a6.s3.age], places: [a6.s1.place && a6.s1.place.city, a6.s3.place && a6.s3.place.city] });
  rec("A6 入局后草稿属性/人脉/年龄/分口与实际 G 完全一致（含选中非默认分口）", JSON.stringify(a6.briefSt) === JSON.stringify(a6.gameSt) && a6.briefConn === a6.gameConn && a6.briefAge === a6.gameAge && a6.briefSec === a6.gameSec && a6.briefSec !== '', { briefAge: a6.briefAge, gameAge: a6.gameAge, briefConn: a6.briefConn, gameConn: a6.gameConn, briefSec: a6.briefSec, gameSec: a6.gameSec, stEq: JSON.stringify(a6.briefSt) === JSON.stringify(a6.gameSt) });
  rec("A6 开局有事件队列且不同入职途径起点不同；主界面有干部身份卡可回看", a6.queueAll.every(n => n > 0) && a6.idcard === true && a6.idcardTxt.length > 20, { queue: a6.queueAll, idcard: a6.idcard, txt: a6.idcardTxt });

  // A7 难度设置：核实是否存在四档难度/自定义入口（总控第八章）
  const a7 = await page.eval(`(function(){
    var o = { gDiff: typeof (G && G.difficulty), winDiffKeys: [], hxDiffKeys: [], ctrlText: [], diffNodes: 0, startHasDiff: false };
    Object.keys(window).forEach(function(k){ if (/diff/i.test(k) && typeof window[k] === 'function') o.winDiffKeys.push(k); });
    if (window.HX) Object.keys(HX).forEach(function(m){ var x = HX[m]; if (x && typeof x === 'object') { Object.keys(x).forEach(function(k){ if (/diff/i.test(k)) o.hxDiffKeys.push(m + '.' + k); }); } });
    var words = ['轻松','标准','困难','传奇','自定义难度','难度','简单','普通'];
    Array.prototype.forEach.call(document.querySelectorAll('button,select option,label,.pill,.wstep,.chip'), function(el){
      var t = (el.textContent || '').trim();
      if (words.indexOf(t) >= 0) o.ctrlText.push(t);
    });
    o.diffNodes = document.querySelectorAll('[class*="diff"],[id*="diff"],[data-diff]').length;
    o.levelWords = (document.body.textContent.match(/轻松模式|标准模式|困难模式|传奇模式|自定义难度|轻松难度|标准难度|困难难度|传奇难度/g) || []);
    o.startPresent = !!document.querySelector('.start');
    return o;
  })()`);
  rec("A7 难度体系（四档 + 自定义）现状取证：未实现（无难度字段/全局函数/档位控件/档位文案）", a7.gDiff === 'undefined' && a7.winDiffKeys.length === 0 && a7.hxDiffKeys.length === 0 && a7.ctrlText.length === 0 && a7.diffNodes === 0 && a7.levelWords.length === 0, a7);

  /* ================= B 人物：档案 / 属性 / 性格 / 肖像 / 关系网 / 记忆 / 生年档案 ================= */

  // B1 肖像三档同脸 + NPC 属性/性格/操守参与真实判定
  const b1 = await page.eval(`(function(){
    var o = { tier: {}, seq: [], roots: [], distinct: 0, named: [], namedRoot: [], html: '', rate: {}, fac: {}, bottom: {}, st: null };
    var P = HX.portraits;
    o.tier = { y: P.tierOf(25), m: P.tierOf(45), o: P.tierOf(60), e37: P.tierOf(37), e38: P.tierOf(38) };
    var n1 = { id: 'pt1', name: '测试甲', gender: '男', age: 30 };
    var i1 = P.profileOfNpc(n1); n1.age = 45; var i2 = P.profileOfNpc(n1); n1.age = 60; var i3 = P.profileOfNpc(n1);
    o.seq = [i1, i2, i3]; o.roots = [P.rootOf(i1), P.rootOf(i2), P.rootOf(i3)];
    var rs = {};
    for (var i = 0; i < 5; i++) { var nx = { id: 'ptx' + i, name: '测试' + i, gender: '男', age: 40 }; rs[P.rootOf(P.profileOfNpc(nx))] = 1; }
    o.distinct = Object.keys(rs).length;
    var nn = { id: 'ptn', name: '曹逸凡', gender: '男', age: 30 };
    o.named = [P.profileOfNpc(nn)]; nn.age = 60; o.named.push(P.profileOfNpc(nn));
    o.namedRoot = [P.rootOf(o.named[0]), P.rootOf(o.named[1])];
    o.html = P.npcPortraitHtml({ id: 'pt1', name: '测试甲', gender: '男', age: 45 }, { w: 60 });
    o.url = P.url('m03');
    var actInv = INTERACT.filter(function(a){ return a.key === 'investigate'; })[0];
    var actWarn = INTERACT.filter(function(a){ return a.key === 'warn'; })[0];
    var actVisit = INTERACT.filter(function(a){ return a.key === 'visit'; })[0];
    var rel0 = { like: 0, trust: 30, fear: 0, favor: 0 };
    o.rate.clean = interactRate(actInv, { probity: 0.9 }, rel0);
    o.rate.dirty = interactRate(actInv, { probity: 0.1 }, rel0);
    o.rate.warnLow = interactRate(actWarn, { probity: 0.5, level: 0 }, rel0);
    o.rate.warnHigh = interactRate(actWarn, { probity: 0.5, level: 4 }, rel0);
    var c0 = G.stats.competence;
    G.stats.competence = 20; o.rate.compLow = interactRate(actVisit, { probity: 0.5 }, rel0);
    G.stats.competence = 90; o.rate.compHigh = interactRate(actVisit, { probity: 0.5 }, rel0);
    G.stats.competence = c0;
    function facCount(tr) {
      var c = {};
      for (var s = 0; s < 80; s++) {
        var nf = { id: 'q' + s, trait: tr, persona: traitProfile(tr), probity: 0.5, toneBias: 0 };
        var k = factionFor(nf, new RNG(s * 97 + 11)); c[k] = (c[k] || 0) + 1;
      }
      return c;
    }
    o.fac.bold = facCount('敢闯敢干'); o.fac.careful = facCount('谨小慎微');
    function botCount(tr) {
      var k = 0;
      for (var s = 0; s < 80; s++) {
        var nb = { id: 'b' + s, trait: tr, persona: traitProfile(tr), level: 2 };
        if (bottomFor(nb, 'prag', new RNG(s * 31 + 7))) k++;
      }
      return k;
    }
    o.bottom.guile = botCount('城府极深'); o.bottom.naive2 = botCount('书生气重');
    return o;
  })()`);
  rec("B1 肖像三档：青年/中年/老年边界正确，同一人随年龄换档不换脸，同性别同龄不撞脸，固定姓名走绑定链", b1.tier.y === 'y' && b1.tier.m === 'm' && b1.tier.o === 'o' && b1.tier.e37 === 'y' && b1.tier.e38 === 'm' && b1.seq[0] !== b1.seq[1] && b1.seq[1] !== b1.seq[2] && b1.roots[0] === b1.roots[1] && b1.roots[1] === b1.roots[2] && b1.distinct >= 4 && b1.namedRoot[0] === 'm15' && b1.namedRoot[1] === 'm15' && b1.html.indexOf('portraits/') > 0 && b1.url === 'portraits/m03.jpg', { tier: b1.tier, seq: b1.seq, roots: b1.roots, distinct: b1.distinct, named: b1.named, namedRoot: b1.namedRoot, url: b1.url });
  rec("B1 属性/操守/职级/性格参与真实判定：查访看操守、敲打看职级、走动看本人能力，性格决定派系与底线", b1.rate.dirty - b1.rate.clean >= 20 && b1.rate.warnLow > b1.rate.warnHigh && b1.rate.compHigh - b1.rate.compLow >= 8 && (b1.fac.bold.dev || 0) > (b1.fac.careful.dev || 0) && (b1.fac.careful.stab || 0) > (b1.fac.bold.stab || 0) && b1.bottom.guile > b1.bottom.naive2, { rate: b1.rate, fac: b1.fac, bottom: b1.bottom });

  // B2 真实互动改关系 + 名分按月长出/收回（合作↔对手）
  const b2 = await page.eval(`(function(){
    var o = { ok: false, err: '' };
    var bn = G.npc || {}, boss = bn.boss ? findNpc(bn.boss.wid) : null;
    var peer = (bn.peers && bn.peers[0]) ? findNpc(bn.peers[0].wid) : null;
    if (!peer) peer = G.world.npcs.filter(function(x){ return x.close && x.closeTag === 'peer'; })[0];
    if (!peer) peer = G.world.npcs.filter(function(x){ return x.close && (!boss || x.id !== boss.id); })[0];
    if (!boss || !peer) { o.err = 'no boss/peer'; return o; }
    o.boss = boss.name; o.peer = peer.name;
    var relB = JSON.stringify(getRel(boss.id)), relP = JSON.stringify(getRel(peer.id));
    var oldBonds = JSON.stringify(G.world.bonds), mem0 = (boss.mem || []).length;
    var oldCur = G.sched.cur, oldE = G.energy, oldQ = G.queue.length, oldScr = G.screen;
    /* —— 互动：私下走动 —— */
    G.screen = null; G.queue = []; G.sched.cur = 0; G.energy = 100; G.personView = boss.id;
    var rel = getRel(boss.id);
    var menu = personMenuHtml();
    var visit = INTERACT.filter(function(a){ return a.key === 'visit'; })[0];
    var shown = interactRate(visit, boss, rel);
    var lvl = intelLevel(boss), txt = shown + '%';
    if (lvl < 3) txt = shown >= 60 ? '把握不小' : (shown >= 40 ? '五五开' : '把握不大');
    if (lvl < 2) txt = shown >= 50 ? '似乎有几分把握' : '心里没底';
    o.shown = shown; o.intel = lvl;
    o.menuHasRate = menu.indexOf('成的把握 ' + txt) >= 0;
    var like0 = rel.like, known0 = rel.known || 0, trust0 = rel.trust;
    interact(boss.id, 'visit');
    var after = getRel(boss.id);
    o.knownUp = (after.known || 0) - known0; o.likeUp = after.like - like0; o.trustUp = after.trust - trust0;
    o.eSpent = 100 - G.energy; o.memUp = (boss.mem || []).length - mem0;
    o.queueRes = G.queue.length === 1 && G.queue[0].personResult && G.queue[0].personResult.name === boss.name && !!G.queue[0].personResult.msg;
    o.logged = G.log.length > 0 && G.log[0].text.indexOf('私下走动') >= 0;
    o.personClosed = G.personView === null;
    /* —— 名分：靠山 —— */
    G.queue = []; boss.metAt = pcMonthIdx() - 20; var rb = getRel(boss.id); rb.like = 60; rb.trust = 60;
    G.world.bonds = G.world.bonds.filter(function(x){ return x.a !== PC_ID && x.b !== PC_ID; });
    playerBondReview();
    o.patron = bondsOf(PC_ID).some(function(x){ return x.type === 'patron' && otherOf(x, PC_ID) === boss.id; });
    o.cardPatron = myBondsCardHtml().indexOf('我的靠山') >= 0 && myBondsCardHtml().indexOf(esc(boss.name)) >= 0;
    o.dossierPatron = npcBondsHtml(boss).indexOf('门生') >= 0 && npcBondsHtml(boss).indexOf('（你）') >= 0;
    rb.like = -30; playerBondReview();
    o.patronDropped = !bondsOf(PC_ID).some(function(x){ return x.type === 'patron' && otherOf(x, PC_ID) === boss.id; });
    /* —— 名分：对手（共事 3 个月后好感跌穿），再变盟友，再收回 —— */
    peer.metAt = pcMonthIdx() - 5; var rp = getRel(peer.id); rp.like = -40; rp.trust = 30;
    playerBondReview();
    o.rival = bondsOf(PC_ID).some(function(x){ return x.type === 'rival' && otherOf(x, PC_ID) === peer.id; });
    o.cardRival = myBondsCardHtml().indexOf('对手') >= 0 && myBondsCardHtml().indexOf(esc(peer.name)) >= 0;
    dropPlayerBond(peer.id, 'rival', '');
    peer.metAt = pcMonthIdx() - 8; rp.like = 45; rp.trust = 45;
    playerBondReview();
    o.ally = bondsOf(PC_ID).some(function(x){ return x.type === 'ally' && otherOf(x, PC_ID) === peer.id; });
    rp.like = 0; playerBondReview();
    o.allyDropped = !bondsOf(PC_ID).some(function(x){ return x.type === 'ally' && otherOf(x, PC_ID) === peer.id; });
    /* 还原 */
    G.world.bonds = JSON.parse(oldBonds);
    G.rel[boss.id] = JSON.parse(relB); G.rel[peer.id] = JSON.parse(relP);
    G.sched.cur = oldCur; G.energy = oldE; G.screen = oldScr; G.queue = [];
    boss.metAt = undefined; peer.metAt = undefined;
    o.ok = true;
    return o;
  })()`);
  rec("B2 私下走动走真实入口：精力扣减、了解度累积、好感/信任移动、记往来、进队列、写近况，菜单显示的成功率与实际掷骰同源", b2.ok && b2.menuHasRate && b2.eSpent === 5 && b2.knownUp >= 1 && b2.memUp >= 1 && b2.queueRes && b2.logged && b2.personClosed && (b2.likeUp > 0 || b2.trustUp >= 0), b2);
  rec("B2 关系网双向：靠山/盟友按月共事长出、好感跌穿即收回；合作可转对手、对手也可再转回盟友；玩家在对方档案里是「门生/你」", b2.ok && b2.patron && b2.cardPatron && b2.dossierPatron && b2.patronDropped && b2.rival && b2.cardRival && b2.ally && b2.allyDropped, b2);

  // B3 记忆与历史评价：旧选择多年后仍在他档案里回响；政策评述与承诺到期进入世界排程
  const b3 = await page.eval(`(function(){
    var o = { err: '' };
    var bn = G.npc || {}, boss = bn.boss ? findNpc(bn.boss.wid) : G.world.npcs.filter(function(x){ return x.close; })[0];
    if (!boss) { o.err = 'no npc'; return o; }
    var oldY = G.year, oldScr = G.screen, oldPV = G.personView, oldPol = JSON.stringify(G.policy || null);
    var oldSched = JSON.stringify(G.story.schedule || []), oldMem = JSON.stringify(G.story.mem[boss.id] || []);
    var oldNpcRefs = G.npc;
    G.screen = null; G.year = 1; G.personView = boss.id;
    HX.story.ensure(G);
    /* 旧事两件：一件帮他、一件驳他 */
    HX.story.addMem(boss.id, '帮助', '防汛那年你替他把责任揽了一半', 2);
    HX.story.addMem(boss.id, '否定', '会上你当众驳了他的方案', 2);
    var y1 = HX.story.absY();
    G.year = 6;
    var html = personMenuHtml();
    o.wrap = !!(personMenuHtml && personMenuHtml._v9pm);
    o.htmlHasOld = html.indexOf('他记得的事') >= 0 && html.indexOf('防汛那年') >= 0 && html.indexOf(y1 + '年') >= 0;
    var as = HX.dossier.assess(boss, G);
    o.assess = { memLen: as.memLen, pos: as.pos, neg: as.neg, like: as.like, text: as.text.slice(0, 120) };
    o.assessOK = as.memLen >= 2 && as.pos >= 1 && as.neg >= 1 && /念着/.test(as.text) && /记着/.test(as.text);
    /* 详档：家庭确定性、七栏齐全、评价随关系走 */
    var h1 = HX.dossier.dossierHtml(boss, G), h2 = HX.dossier.dossierHtml(boss, G);
    o.dossierStable = h1 === h2;
    o.dossierLabels = ['家庭', '性格', '派系', '能力与操守', '目标', '健康', '他对你的真实评价'].every(function(x){ return h1.indexOf(x) >= 0; });
    var kin = HX.dossier.kinOf(boss, G);
    o.kin = !!(kin && (kin.spouse || (kin.children && kin.children.length) || kin.parents));
    var rel = getRel(boss.id);
    var like0 = rel.like;
    rel.like = 50; rel.trust = 70;
    o.bandHi = /打心底认你/.test(HX.dossier.assess(boss, G).text);
    rel.like = -40;
    o.bandLo = /对你有气/.test(HX.dossier.assess(boss, G).text);
    rel.like = like0;
    o.lifeHtml = (HX.npcLife.dossierHtml(boss, G) || '').indexOf('一生履历') >= 0;
    /* 政策评述 + 承诺到期：走真实年度结算 */
    G.policy = { terms: [{ summary: { gdpChg: 5.2, debtRatioAfter: 70, exec: 62, legacy: '经济上去了，账也埋着' } }] };
    HX.story.ensure(G).policyEval = {};
    var pr = HX.story.addPromise('测试', '把西边那条水渠修通', 2);
    G.year = 9;
    G.npc = { boss: null, disc: null, rival: null, peers: [], staff: [] };
    HX.story._yearTick();
    G.npc = oldNpcRefs;
    o.policyEval = G.story.policyEval[0] || null;
    o.policyOK = !!o.policyEval && o.policyEval.lines.length >= 2 && /账也埋得深|增长快/.test(o.policyEval.verdict);
    o.promiseDue = (G.story.schedule || []).some(function(x){ return x.pid === 'v9-promise-check' && x.meta && x.meta.promiseId === pr.id; });
    /* 还原 */
    G.year = oldY; G.screen = oldScr; G.personView = oldPV;
    G.policy = oldPol ? JSON.parse(oldPol) : undefined;
    G.story.schedule = JSON.parse(oldSched);
    G.story.mem[boss.id] = JSON.parse(oldMem);
    return o;
  })()`);
  rec("B3 旧选择多年后回响：第 1 年帮他/驳他两件事，第 6 年人物档案仍列年份原文；「他对你的真实评价」按好感分档并数出正反各几笔", b3.wrap && b3.htmlHasOld && b3.assessOK && b3.bandHi && b3.bandLo, b3);
  rec("B3 人物详档：家庭确定性生成（两次渲染一致）、七栏齐全且落到存档；年度结算产出政策评述，过期承诺进入世界排程", b3.dossierStable && b3.dossierLabels && b3.kin && b3.lifeHtml && b3.policyOK && b3.promiseDue, { labels: b3.dossierLabels, kin: b3.kin, stable: b3.dossierStable, pe: b3.policyEval, promiseDue: b3.promiseDue });

  // B4 一般 NPC 生年档案：基础履历由真实字段推导，后续事件由真实生命周期钩子追加
  const b4 = await page.eval(`(function(){
    var o = { st: null };
    var L = HX.npcLife;
    o.st = L.selfTest(G);
    var hdr = G.startYear + G.year - 1;
    var p = { id: 'bt4', name: '测试丁', gender: '男', age: 40, edu: '本科', home: '原籍江左', title: '科员', health: 80, status: 'active', alive: true, probity: 0.6,
      terms: [{ y: 1, title: '科员' }, { y: 4, title: '副科长' }] };
    var lf = L.ensure(p, G);
    o.b = lf.b; o.bOK = Math.abs((hdr - p.age + 1) - lf.b) <= 1;
    o.codes = lf.s.map(function(x){ return x[1]; });
    o.baseOK = o.codes.indexOf('born') >= 0 && o.codes.indexOf('school') >= 0 && o.codes.indexOf('work') >= 0 && o.codes.indexOf('post') >= 0;
    p.status = 'investigate'; L.ensure(p, G);
    p.status = 'retire'; L.ensure(p, G);
    p.alive = false; L.ensure(p, G);
    var codes2 = p.life.s.map(function(x){ return x[1]; });
    o.probe = codes2.indexOf('probe') >= 0; o.retire = codes2.indexOf('retire') >= 0; o.dead = codes2.indexOf('dead') >= 0;
    o.deadYear = L.deadYear(p);
    var h = L.dossierHtml(p, G);
    o.htmlOK = h.indexOf('一生履历') >= 0 && h.indexOf('年生') >= 0 && h.indexOf('曾任') >= 0;
    o.summary = L.summary(p, G);
    o.wrapped = !!(window.npcMoveUp && window.npcMoveUp._lifeWrapped) && !!(window.npcDie && window.npcDie._lifeWrapped) && !!(window.startInvestigation && window.startInvestigation._lifeWrapped) && !!(window.npcRetire && window.npcRetire._lifeWrapped);
    var q = { id: 'bt5', name: '测试戊', gender: '男', age: 44, edu: '本科', home: '原籍淮南', tier: 'county', title: W_TITLES.county.vice[0], level: 1, health: 80, status: 'active', alive: true, probity: 0.6, terms: [{ y: 1, title: '科员' }] };
    L.ensure(q, G);
    var n0 = q.life.s.length;
    window.npcMoveUp(q, { chance: function(){ return true; }, pick: function(a){ return a[0]; }, range: function(a){ return a; } }, []);
    var ss = q.life.s;
    o.pushN = ss.length - n0;
    o.lastCode = ss[ss.length - 1][1];
    o.lastTxt = ss[ss.length - 1][2];
    o.moveTxtOK = !!q.title && o.lastTxt === q.title;
    return o;
  })()`);
  rec("B4 生年档案：出生年与年龄自洽、生/学/工/任为真实字段推导；审查/退休/去世由状态追加，去世有确切年份，详档有「一生履历」", b4.st && b4.st.ok && b4.bOK && b4.baseOK && b4.probe && b4.retire && b4.dead && b4.deadYear > 0 && b4.htmlOK, b4);
  rec("B4 是真实生命周期而非纯推导：升迁/退休/审查/去世四个真实钩子均已挂上，升迁当场追加一条任职", b4.wrapped && b4.pushN >= 1 && b4.lastCode === 'post' && b4.moveTxtOK, { wrapped: b4.wrapped, pushN: b4.pushN, lastCode: b4.lastCode, lastTxt: b4.lastTxt });

  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
