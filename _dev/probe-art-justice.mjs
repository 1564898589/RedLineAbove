// 司法/讣告写实配图：资源加载、规则映射、档案/人物卡/讣告新闻接线
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IMGS = ["v9-ev-obituary", "v9-ev-court", "v9-ev-verdict", "v9-ev-jail", "v9-ev-investigation", "v9-ev-release"];

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 800));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* A. 6 张新图 HTTP 200 且解码为 1280x720 */
  const A = await page.eval(`(async function(){
    var out=[]; var ids=${JSON.stringify(IMGS)};
    for (var i=0;i<ids.length;i++){
      var f=ids[i];
      var r=await fetch('assets/scenes/'+f+'.jpg');
      var dim=await new Promise(function(res){
        var im=new Image(); im.onload=function(){res({w:im.naturalWidth,h:im.naturalHeight});}; im.onerror=function(){res({w:0,h:0});};
        im.src='assets/scenes/'+f+'.jpg'; setTimeout(function(){res({w:0,h:0});},3000);
      });
      out.push({f:f, ok:r.ok, bytes:r.ok?(await r.blob()).size:0, w:dim.w, h:dim.h});
    }
    return out;
  })()`);
  const badA = A.filter(x => !x.ok || x.bytes < 40000 || x.w !== 1280 || x.h !== 720);
  chk(badA.length === 0, "6 张司法/讣告配图可加载且规格 1280x720", badA);

  /* B. 事件规则映射到新图 */
  const B = await page.eval(`(function(){try{
    var A=HX.assets;
    function fe(t,x,k){return A.forEvent({title:t,text:x||'',kicker:k||''});}
    return {
      obit: fe('市长逝世讣告','各界悼念缅怀'),
      verdict: fe('一审判决生效 判刑七年','法院判决书公布'),
      court: fe('职务犯罪案开庭审理','法庭庭审结束'),
      jail: fe('移送监狱服刑','入狱服刑'),
      inv: fe('接受纪律审查和监察调查','被留置调查'),
      rel: fe('刑满释放','出狱归途'),
      story: A.storyScene({theme:'jail'}),
      story2: A.storyScene({theme:'court'})
    };
  }catch(e){return {err:String(e)};}})()`);
  chk(!B.err && B.obit === "v9-ev-obituary" && B.verdict === "v9-ev-verdict" && B.court === "v9-ev-court"
    && B.jail === "v9-ev-jail" && B.inv === "v9-ev-investigation" && B.rel === "v9-ev-release"
    && B.story === "v9-ev-jail" && B.story2 === "v9-ev-court", "司法/讣告/出狱事件归类到对应写实图", B);

  /* C. 讣告新闻配图 */
  const C = await page.eval(`(function(){try{
    var h=HX.news&&HX.news.articleImage?HX.news.articleImage({title:'沉痛讣告',type:'obituary',body:[]}):'';
    return {h:String(h).slice(0,160), has:/v9-ev-obituary/.test(h)};
  }catch(e){return {err:String(e)};}})()`);
  chk(!C.err && C.has, "讣告新闻使用专用讣告场景图", C);

  /* D. 世界档案详情页按状态显示场景图 */
  await page.eval("(function(){try{closeScreen();G.screen='worldarc';render();}catch(e){}return true;})()");
  await sleep(200);
  const D = await page.eval(`(async function(){try{
    var npcs=G.world.npcs||[]; var used={}; var out={};
    function pick(e){for(var i=0;i<npcs.length;i++){var n=npcs[i]; if(!used[n.id] && n.status!=='dead' && (n.name||'').length>=2){used[n.id]=1;return n;}}return null;}
    var cases=[['serving','v9-ev-jail'],['convicted','v9-ev-verdict'],['investigate','v9-ev-investigation']];
    for(var i=0;i<cases.length;i++){
      var st=cases[i][0], want=cases[i][1]; var n=pick(st);
      if(!n){out[st]={err:'no-npc'};continue;}
      HX.worldArc.judicial(n.id, st, {noRelease:true, crime:'受贿罪'});
      HX.worldArc.view(n.id);
      await new Promise(function(r){setTimeout(r,120);});
      var ban=document.querySelector('.wa-banner'); var im=ban?ban.querySelector('img'):null;
      out[st]={want:want, ok:!!(im&&/v9-ev-/.test(im.getAttribute('src')||'')&&im.getAttribute('src').indexOf(want)>=0),
        src:im?im.getAttribute('src'):'', cap:ban&&ban.querySelector('figcaption')?ban.querySelector('figcaption').textContent:'',
        nat:im?im.naturalWidth:0};
    }
    HX.worldArc.closeView();
    return out;
  }catch(e){return {err:String(e), stack:String(e.stack||'').slice(0,200)};}})()`);
  chk(!D.err && D.serving && D.serving.ok && D.serving.nat === 1280 && D.convicted && D.convicted.ok && D.investigate && D.investigate.ok,
    "世界档案详情按服刑/判决/审查状态显示对应场景图", D);

  /* E. 人物卡司法履历显示配图 */
  const E = await page.eval(`(async function(){try{
    var id=null; var npcs=G.world.npcs||[];
    for(var i=0;i<npcs.length;i++){ if(npcs[i].status==='jailed'){id=npcs[i].id;break;} }
    if(!id) return {err:'no-jailed'};
    openPerson(id);
    await new Promise(function(r){setTimeout(r,200);});
    var ban=document.querySelector('.dz-jud-ban'); var im=ban?ban.querySelector('img'):null;
    var res={src:im?im.getAttribute('src'):'', nat:im?im.naturalWidth:0, txt:ban?ban.getBoundingClientRect().height:0};
    try{closePerson();}catch(e){}
    return res;
  }catch(e){return {err:String(e)};}})()`);
  chk(!E.err && /v9-ev-jail\.jpg/.test(E.src || "") && E.nat === 1280 && E.txt >= 120,
    "人物卡司法履历配服刑场景图", E);

  /* F. 390 窄屏档案详情无溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){try{G.screen='worldarc';render();}catch(e){}return true;})()");
  await sleep(150);
  const F = await page.eval(`(async function(){try{
    var n=null; for(var i=0;i<(G.world.npcs||[]).length;i++){if(G.world.npcs[i].status==='jailed'){n=G.world.npcs[i];break;}}
    if(!n) return {err:'no-npc'};
    HX.worldArc.view(n.id); await new Promise(function(r){setTimeout(r,150);});
    var ban=document.querySelector('.wa-banner'); var im=ban?ban.querySelector('img'):null;
    var r=ban?ban.getBoundingClientRect():null;
    return {sw:document.documentElement.scrollWidth, iw:innerWidth, w:r?Math.round(r.width):0, nat:im?im.naturalWidth:0};
  }catch(e){return {err:String(e)};}})()`);
  chk(!F.err && F.nat === 1280 && F.w > 200 && F.w <= 400 && F.sw <= F.iw + 1, "390 窄屏档案配图不溢出", F);
  await page.eval("(function(){try{HX.worldArc.closeView();closeScreen();render();}catch(e){}return true;})()");
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-art-justice " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
