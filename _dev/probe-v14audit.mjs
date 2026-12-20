// probe-v14audit.mjs —— V14 终极版总控·阶段一「全项目功能审计」正式探针（分批扩充；本批覆盖 A 开局与人物创建）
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
  rec("A2 学历/专业资格门槛真实拦截（中专报不了县府办与选调生、技术岗要理工农林）", /报不了名/.test(a2.blocks.countyZZ) && /资格审查/.test(a2.blocks.studentZZ) && /不对口/.test(a2.blocks.techHuman) && a2.blocks.countyOK === '' && a2.blocks.techEng === '', a2.blocks);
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

  rec("全程无控制台异常", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY: " + pass + "/" + (pass + fail) + " passed");
}
