// 0.35.0 新闻来源与可信度 + 世界电讯自主运转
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(150);

  const meta = await page.eval(`(function(){
    var S=HX.news._SRC||{}, M=HX.news._SRC_BY_OUTLET||{}, out=HX.news._outlets();
    var keys=Object.keys(S), lv=[];
    keys.forEach(function(k){var s=S[k];if(s&&s.n&&s.d&&typeof s.lv==="number")lv.push(s.lv);});
    var okMap=true;
    Object.keys(out).forEach(function(id){var src=HX.news._srcOf({outlet:id});if(!S[src])okMap=false;});
    var fb=HX.news._srcOf({outlet:"no_such"});
    var add=HX.news.add;
    var a=add(G,{cat:"nation",title:"测试稿甲",outlet:"zsrb",body:["正文甲"]});
    var b=add(G,{cat:"politics",title:"测试稿乙",outlet:"dfrb",src:"chuanwen",importance:3,body:["正文乙"]});
    var altB=(G.news.items||[]).filter(function(x){return b&&x.same===b.id;})[0]||null;
    var c=add(G,{cat:"intl",title:"测试稿丙",outlet:"hqss",src:"zhuanyin",importance:2,body:["正文丙"]});
    var d=add(G,{cat:"politics",title:"测试稿丁",outlet:"dfrb",src:"bogus",body:["正文丁"]});
    return {n:keys.length,names:keys.map(function(k){return S[k].n;}),lvs:lv,
      distinctLv:Object.keys(lv.reduce(function(m,x){m[x]=1;return m;},{})).length,
      okMap:okMap,fb:fb,a:a?a.src:"",b:b?b.src:"",altB:altB?altB.src:"",altSame:!!altB,c:c?c.src:"",d:d?d.src:"",
      ids:{a:a&&a.id,b:b&&b.id,c:c&&c.id,d:d&&d.id}};
  })()`);
  chk("SRC 来源表六类齐备（官方通稿/部门通报/记者走访/驻外电讯/外媒转引/坊间传闻），可信度四档，每家媒体有默认来源，未知来源回落官方通稿",
    meta.n === 6 && meta.distinctLv === 4 && meta.okMap && meta.fb === "tonggao"
      && ["官方通稿", "部门通报", "记者走访", "驻外电讯", "外媒转引", "坊间传闻"].every(x => meta.names.indexOf(x) >= 0),
    { n: meta.n, names: meta.names, lvs: meta.lvs, okMap: meta.okMap, fb: meta.fb });
  chk("SRC 建档即落来源：官方媒体默认通稿、指定传闻照记、重要性≥3 的次稿带各自来源、表外来源名回落默认",
    meta.a === "tonggao" && meta.b === "chuanwen" && meta.altSame && meta.altB === "jizhe"
      && meta.c === "zhuanyin" && meta.d === "jizhe",
    { a: meta.a, b: meta.b, altB: meta.altB, c: meta.c, d: meta.d });

  // 沙箱里真跑四年，看新闻自主运转的存量
  const runOne = `(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      simRunYears(4,{persona:'balanced',origin:'county',seed:4242,home:'P06'});
      var N=HX.news.ensure(G);
      return (N.items||[]).map(function(x){return {id:x.id,cat:x.cat,outlet:x.outlet,src:x.src,imp:x.importance,same:x.same||"",y:x.year,title:x.title};});
    });
  })()`;
  const corpus = await page.eval(runOne);
  const corpus2 = await page.eval(runOne);
  const SRC_KEYS = ["tonggao", "tongbao", "jizhe", "waidian", "zhuanyin", "chuanwen"];
  const counts = {};
  let badSrc = [];
  for (const it of corpus) {
    if (SRC_KEYS.indexOf(it.src) < 0) badSrc.push(it.id + ":" + it.src);
    counts[it.src] = (counts[it.src] || 0) + 1;
  }
  const hi = corpus.filter(x => !x.same && x.imp >= 3).length;
  const alts = corpus.filter(x => x.same).length;
  const sig = a => a.map(x => [x.id, x.cat, x.imp, x.src, x.same, x.y, x.title].join("~")).join("|");
  chk("RUN 真实推演四年：新闻中心自主编发（≥20 条），每条稿都带表内来源，重要稿配次稿",
    corpus.length >= 20 && badSrc.length === 0 && alts >= hi && new Set(corpus.map(x => x.id)).size === corpus.length,
    { n: corpus.length, badSrc: badSrc.slice(0, 3), hi, alts, sample: corpus.slice(0, 3) });
  chk("RUN 来源至少四种同时在用（通稿 / 通报 / 走访 / 驻外或转引），不是一律盖同一个章",
    Object.keys(counts).length >= 4 && (counts.waidian || 0) + (counts.zhuanyin || 0) >= 1,
    counts);
  chk("RUN 同种子同起点重放，四年新闻逐条一致（世界电讯不是随机瞎编）",
    corpus.length > 0 && sig(corpus) === sig(corpus2), { n1: corpus.length, n2: corpus2.length });

  // 界面复核：把四种来源的稿子都摆上新闻中心
  const mk = await page.eval(`(function(){
    var add=HX.news.add;
    var t=add(G,{cat:"nation",title:"全年经济社会主要指标发布",sub:"地区核算数据汇总",outlet:"zsrb",importance:3,year:G.year,month:G.month,
      body:["全年经济社会发展主要指标发布，各地区核算数据经汇总后统一公布。","各项指标运行在合理区间，年度目标总体完成。"],
      facts:[{k:"口径",v:"统一核算"}]});
    var z=add(G,{cat:"intl",title:"外电关注本国港口吞吐走势",sub:"转引境外媒体",outlet:"hqss",src:"zhuanyin",importance:2,year:G.year,month:G.month,
      body:["境外媒体援引未署名航运人士的说法，对港口吞吐量作出估计。","有关方面数据显示全年运行平稳，与转引说法略有出入。"],
      facts:[{k:"来源",v:"境外媒体"}]});
    var c=add(G,{cat:"politics",title:"两派在预算口径上越走越近",sub:"接近两派的人士说",outlet:"ggpl",src:"chuanwen",importance:2,year:G.year,month:G.month,
      body:["接近两派的人士说，两边在预算会上的口径最近明显靠近。","没有一方公开承认这种说法，机关里观望的人不少。"],
      facts:[{k:"说法",v:"未经证实"}]});
    var s=add(G,{cat:"society",title:"老城区改造：居民盼头与眼前账本",sub:"记者走访",outlet:"mszk",importance:2,year:G.year,month:G.month,
      body:["记者在老城区走访了几户居民，听了听他们对改造的盼头。","账本上的数字，各家有各家的算法。"],facts:[]});
    return {t:t.id,alt:(G.news.items.filter(function(x){return x.same===t.id;})[0]||{}).id||"",z:z.id,c:c.id,s:s.id};
  })()`);
  await page.eval(`(function(){G.screen="news";G.news.tab="home";G.news.view=null;render();return true;})()`);
  await page.waitFor("document.querySelector('.nws-wrap')");
  await sleep(350);
  const list = await page.eval(`(function(){
    var chips=[].map.call(document.querySelectorAll('.nws-srcchip'),function(e){return e.textContent;});
    var sw=document.documentElement.scrollWidth,iw=window.innerWidth;
    return {chips:chips.slice(0,8),n:chips.length,sw:sw,iw:iw,
      has4:chips.some(function(t){return t.indexOf("官方通稿")>=0;})&&chips.some(function(t){return t.indexOf("坊间传闻")>=0;})&&chips.some(function(t){return t.indexOf("外媒转引")>=0;})&&chips.some(function(t){return t.indexOf("记者走访")>=0;})};
  })()`);
  chk("LIST 新闻中心列表卡逐条带来源标签（通稿/转引/传闻/走访同屏可见），桌面无横向溢出",
    list.has4 && list.sw <= list.iw + 1, { n: list.n, chips: list.chips, sw: list.sw, iw: list.iw });
  await page.shot("_dev/shots/newsrc-list.png");

  await page.eval(`HX.news.openArticle(${JSON.stringify(mk.t)})`);
  await page.waitFor("document.querySelector('.nws-art')");
  await sleep(300);
  const art1 = await page.eval(`(function(){
    var a=document.querySelector('.nws-art');
    var chip=a?a.querySelector('.nws-srcchip'):null, note=a?a.querySelector('.nws-srcnote'):null;
    return {chip:chip?chip.textContent:"",note:note?note.textContent:"",stance:a?a.textContent.indexOf("媒体立场")>=0:false,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth,
      cls:chip?chip.className:""};
  })()`);
  chk("ART 官方通稿稿：正文页标「来源：官方通稿 · 可信度 高」，并有来源说明（发布机关审阅、代价与异议不写）",
    art1.chip.indexOf("来源：官方通稿 · 可信度 高") >= 0 && /lv3/.test(art1.cls)
      && art1.note.indexOf("发布机关审阅后统一播发") >= 0 && art1.note.indexOf("代价与不同意见通常不写") >= 0 && art1.stance,
    { chip: art1.chip, note: art1.note, cls: art1.cls });
  chk("ART 桌面正文页无横向溢出", art1.sw <= art1.iw + 1, { sw: art1.sw, iw: art1.iw });
  await page.shot("_dev/shots/newsrc-article.png");

  await page.eval(`HX.news.openArticle(${JSON.stringify(mk.c)})`);
  await sleep(300);
  const art2 = await page.eval(`(function(){
    var a=document.querySelector('.nws-art');
    var chip=a?a.querySelector('.nws-srcchip'):null, note=a?a.querySelector('.nws-srcnote'):null;
    return {chip:chip?chip.textContent:"",note:note?note.textContent:"",cls:chip?chip.className:""};
  })()`);
  chk("ART 坊间传闻稿：标「来源：坊间传闻 · 可信度 未证实」，说明写明单一来源、未获证实，样式为 lv0",
    art2.chip.indexOf("来源：坊间传闻 · 可信度 未证实") >= 0 && /lv0/.test(art2.cls)
      && art2.note.indexOf("单一来源") >= 0 && art2.note.indexOf("未获任何一方证实") >= 0,
    { chip: art2.chip, note: art2.note });

  await page.eval(`HX.news.openArticle(${JSON.stringify(mk.z)})`);
  await sleep(300);
  const art3 = await page.eval(`(function(){
    var a=document.querySelector('.nws-art');
    var chip=a?a.querySelector('.nws-srcchip'):null, note=a?a.querySelector('.nws-srcnote'):null;
    return {chip:chip?chip.textContent:"",note:note?note.textContent:"",cls:chip?chip.className:""};
  })()`);
  chk("ART 外媒转引稿：标「来源：外媒转引 · 可信度 待核实」，说明写明未经独立核实，样式为 lv1",
    art3.chip.indexOf("来源：外媒转引 · 可信度 待核实") >= 0 && /lv1/.test(art3.cls)
      && art3.note.indexOf("未经独立核实") >= 0, { chip: art3.chip, note: art3.note });

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const m390 = await page.eval(`(function(){
    var a=document.querySelector('.nws-art');
    var chip=a?a.querySelector('.nws-srcchip'):null, note=a?a.querySelector('.nws-srcnote'):null;
    return {has:!!a,chip:!!chip,note:!!note,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("ART 390 窄屏正文页：来源标签与说明都在位、无横向溢出",
    m390.has && m390.chip && m390.note && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/newsrc-article-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("NEWSRC FAILED " + bad) : "NEWSRC ALL OK");
  return true;
}
