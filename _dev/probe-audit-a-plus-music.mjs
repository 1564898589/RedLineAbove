// 0.93.46 音乐冲 A 专项：33 外国专属曲互不重复全覆盖、72 首全部 HTTP 200、危机曲独立、加长曲时长翻倍
export default async function (page) {
  const results = [];
  const ok = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' · ' + JSON.stringify(detail))); };
  await page.goto('http://127.0.0.1:8780/index.html#/game');
  await page.waitFor("typeof startGame==='function' && !!(window.HX&&HX.music&&HX.musicdyn)");
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;return 1;})()");
  await new Promise((r) => setTimeout(r, 900));

  const cov = await page.eval(`(function(){
    var oldScr=G.screen, oldSel=G.intl&&G.intl.sel;
    var list=HX.intlData.COUNTRIES.map(function(c){return {id:c.id,name:c.name};});
    var hits=[],ids={};
    for(var i=0;i<list.length;i++){
      if(!G.intl)HX.intl.ensure(G);
      G.screen='intl';G.intl.sel=list[i].id;
      if(G.intl.ui)G.intl.ui.view='detail';
      HX.musicdyn._gap(0);
      var w=HX.musicdyn._want();
      var t=HX.music.tracks.find(function(x){return x.id===w.id;});
      hits.push({co:list[i].id,want:w.id,reason:w.reason,cat:t&&t.cat,ready:t&&t.status==='ready',file:t&&t.file});
      if(w.id)ids[w.id]=1;
    }
    G.screen=oldScr;G.intl.sel=oldSel;
    var cTracks=HX.music.tracks.filter(function(t){return t.cat==='country';});
    return {n:list.length,hits:hits,uniqueCount:Object.keys(ids).length,cTracksCount:cTracks.length,total:HX.music.tracks.length};
  })()`);
  ok('33 个外国 100% 命中各自国家专属曲（cat=country、ready，且 33 个曲目 id 两两不同绝不串曲）',
    cov.n === 33 && cov.hits.every((h) => h.want && h.want.indexOf('c-') === 0 && h.cat === 'country' && h.ready) && cov.uniqueCount === 33,
    { n: cov.n, unique: cov.uniqueCount, misses: cov.hits.filter((h) => !(h.want && h.want.indexOf('c-') === 0 && h.cat === 'country')) });

  // 全部 72 首 HEAD 检查
  const net = await page.evaluate ? null : null;
  const netRes = await page.eval(`(async function(){
    var bad=[],okN=0;
    var list=HX.music.tracks;
    for(var i=0;i<list.length;i+=12){
      await Promise.all(list.slice(i,i+12).map(async function(t){
        try{var r=await fetch(t.file+'?h='+Date.now(),{method:'HEAD'});if(r.status===200)okN++;else bad.push(t.id+':'+r.status);}catch(e){bad.push(t.id+':err');}
      }));
    }
    return {okN:okN,bad:bad,total:list.length};
  })()`);
  ok('72 首曲目全部 ready 且 72/72 MP3 文件 HEAD 返回 200', netRes.total === 72 && netRes.okN === 72 && netRes.bad.length === 0, netRes);

  // 实际播放槽切入测试：挑 3 个不同文化圈新国家曲验证播放器槽真实切入
  const playTest = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    G.screen='intl';if(!G.intl)HX.intl.ensure(G);G.intl.sel='hanhai';if(G.intl.ui)G.intl.ui.view='detail';
    HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();await sleep(1800);
    var a={want:HX.musicdyn._want().id,id:HX.musicdyn.status().id,playing:HX.musicdyn.status().playing,live:HX.musicdyn.status().liveAudios};
    G.intl.sel='zhusha';HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();await sleep(1800);
    var b={want:HX.musicdyn._want().id,id:HX.musicdyn.status().id,playing:HX.musicdyn.status().playing,live:HX.musicdyn.status().liveAudios};
    G.intl.sel='aiselan';HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();await sleep(1800);
    var c={want:HX.musicdyn._want().id,id:HX.musicdyn.status().id,playing:HX.musicdyn.status().playing,live:HX.musicdyn.status().liveAudios};
    G.screen='crisis';HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();await sleep(1800);
    var d={want:HX.musicdyn._want().id,id:HX.musicdyn.status().id,playing:HX.musicdyn.status().playing};
    G.screen='factions';HX.musicdyn._gap(0);HX.musicdyn.backToAuto();HX.musicdyn.frame();await sleep(1800);
    var e={want:HX.musicdyn._want().id,id:HX.musicdyn.status().id};
    G.screen=null;return {a:a,b:b,c:c,crisis:d,fac:e};
  })()`);
  ok('国家曲实切播放槽验证：瀚海/朱砂/艾瑟兰依次真实切入各自 c-* 曲且保持 ≤1 路在响',
    playTest.a.id === 'c-hanhai' && playTest.b.id === 'c-zhusha' && playTest.c.id === 'c-aiselan' && playTest.a.live <= 1 && playTest.b.live <= 1 && playTest.c.live <= 1, playTest);
  ok('国内危机专属《风暴前线》与派系《暗流》彻底分离并各自真实切入播放槽',
    playTest.crisis.id === 'crisis-front' && playTest.crisis.playing && playTest.fac.id === 'anliu', { crisis: playTest.crisis, fac: playTest.fac });

  const extInfo = await page.eval(`(function(){
    var ids=['shanhe','shitu','anliu','meet-council','econ-market','gov-night','renjian','intl-neg'];
    return ids.map(function(id){var t=HX.music.tracks.find(function(x){return x.id===id;});return {id:id,dur:t&&t.dur,loop:t&&t.loop,status:t&&t.status};});
  })()`);
  ok('8 首核心场景曲全部为 loop=true 的 A+B 加长母带（时长均 ≥110 秒，较原 ~65–80 秒近乎翻倍）',
    extInfo.every((x) => x && x.loop === true && x.status === 'ready' && x.dur >= 110), extInfo);
  ok('鉴赏室曲库含全部 34 首国家主题曲（33 外国 + 本国东澜）', cov.cTracksCount === 34, { cTracksCount: cov.cTracksCount });

  const failed = results.filter((r) => !r.pass).length;
  console.log('SUMMARY ' + (results.length - failed) + '/' + results.length);
  if (failed) throw new Error('a-plus music probe failed: ' + failed);
}
