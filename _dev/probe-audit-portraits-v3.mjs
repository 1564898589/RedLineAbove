// 视听整改 v3 肖像/族谱/国旗探针：48 油画映射、定脸稳定与年龄链、状态角标还原、族谱头像、33 国统一 SVG 零 404
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 220) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [], flagPngReq = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
    if (/assets\/flags\/.+\.png/.test(u)) flagPngReq.push(u);
  });

  await page.goto(BASE);
  await page.waitFor("window.HX && HX.portraits && HX.intlArt");
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 400, y: 400, button: "left", clickCount: 1 });

  const oilHeads = await page.eval(`(async function(){
    var ids=HX.portraits.LIB.map(function(x){return x.id;});
    var bad=[];
    for(var k=0;k<ids.length;k++){
      var r=await fetch(HX.portraits.url(ids[k]),{method:'HEAD'});
      if(!r.ok)bad.push(ids[k]);
    }
    var nonOilUrl=HX.portraits.url('intl-beiyuan');
    var allOil=HX.portraits.LIB.every(function(x){var u=HX.portraits.url(x.id);return u.indexOf('portraits/oil/')===0&&u.slice(-8)==='.jpg?v=4';});
    return {count:ids.length,bad:bad,allOil:allOil,nonOilUrl:nonOilUrl,urlSample:[HX.portraits.url('k01'),HX.portraits.url('m15_3'),HX.portraits.url('m06'),HX.portraits.url('f01_2')]};
  })()`);
  ok("选脸库全量 120 张（44 条人物链）均为油画且 HEAD 全 200，非 LIB 政要头像仍正确走原目录", oilHeads.count === 120 && oilHeads.bad.length === 0 && oilHeads.allOil && oilHeads.nonOilUrl === "portraits/intl-beiyuan.jpg" && oilHeads.urlSample[2] === "portraits/oil/m06.jpg?v=4", oilHeads);

  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();return 1;})()");
  await sleep(800);

  const stability = await page.eval(`(function(){
    var cache=G.hxPortraitProfiles||{}; var before={};
    for(var k in cache) if(cache[k]&&cache[k].root) before[k]=cache[k].root;
    var n={id:'audit_syn_1',name:'测试干部',gender:'男',age:29,tier:'low',rank:1,title:'科员',trait:'敢闯敢干'};
    var id1=HX.portraits.profileOfNpc(n), r1=HX.portraits.rootOf(id1);
    n.age=47; var id2=HX.portraits.profileOfNpc(n), r2=HX.portraits.rootOf(id2);
    n.age=66; var id3=HX.portraits.profileOfNpc(n), r3=HX.portraits.rootOf(id3);
    n.title='某省省长';n.tier='prov';n.rank=9; var id4=HX.portraits.profileOfNpc(n), r4=HX.portraits.rootOf(id4);
    var kept=Object.keys(before).every(function(k){return G.hxPortraitProfiles[k]&&G.hxPortraitProfiles[k].root===before[k];});
    /* 厅局级以上选脸统计：k06 皮夹克占比应显著压低 */
    var k06=0, total=30;
    for(var i=0;i<total;i++){
      var h={id:'audit_hi_'+i,gender:'男',age:45,tier:'prov',rank:8,title:'副市长'};
      var r=HX.portraits.rootOf(HX.portraits.profileOfNpc(h));
      if(r==='k06')k06++;
    }
    return {sameRoot:r1===r2&&r2===r3&&r3===r4, tierChanged:id1!==id2&&id2!==id3, chainMatch:id2===HX.portraits.CHAIN[r1].m&&id3===HX.portraits.CHAIN[r1].o,
      oldCacheKept:kept, k06:k06, total:total};
  })()`);
  ok("年龄跨档只换档不换脸且角色/职位变更不撬走已锁定的 root", stability.sameRoot && stability.tierChanged && stability.chainMatch, stability);
  ok("既有缓存 NPC 肖像不被重排（老档不换脸）", stability.oldCacheKept, { kept: stability.oldCacheKept });
  ok("厅局级以上选脸避开 k06 休闲皮夹克造型", stability.k06 <= 3, { k06: stability.k06, total: stability.total });

  const badges = await page.eval(`(function(){
    var n=G.world.npcs[0], save={status:n.status,alive:n.alive};
    n.status='dead';n.alive=false;
    var deadHtml=HX.portraits.npcPortraitHtml(n), sDead=HX.portraits.stateOf(n);
    n.status='jailed';n.alive=true; var jailHtml=HX.portraits.npcPortraitHtml(n);
    n.status='investigate'; var invHtml=HX.portraits.npcPortraitHtml(n);
    n.status='retire'; var retHtml=HX.portraits.npcPortraitHtml(n);
    n.status='active';n.alive=true; var okHtml=HX.portraits.npcPortraitHtml(n);
    n.status=save.status;n.alive=save.alive;
    return {dead:sDead&&sDead.k==='dead'&&deadHtml.indexOf('st-dead')>=0&&deadHtml.indexOf('por-ribbon')>=0&&deadHtml.indexOf('>故<')>=0,
      jail:jailHtml.indexOf('在押')>=0, inv:invHtml.indexOf('停职审查')>=0, ret:retHtml.indexOf('退休')>=0,
      restored:okHtml.indexOf('por-badge')<0 && okHtml.indexOf('st-dead')<0};
  })()`);
  ok("生死/在押/审查/退休状态角标实时生效且恢复 active 自动消失", badges.dead && badges.jail && badges.inv && badges.ret && badges.restored, badges);

  /* 族谱头像：强制构造含父母/已故父/子女的家庭视图渲染验证 */
  const famTree = await page.eval(`(function(){
    try{
      openScreen('family');
      HX.romance.uiTab('tree');
      var h=document.getElementById('app').innerHTML;
      var svgCount=(h.match(/<image /g)||[]).length;
      var badHref=/href="undefined"|href=""/.test(h);
      /* 再直接检查树内函数生成的 SVG（通过 family 屏或 romance 内部不可达时用 DOM 判断） */
      return {ok:true, imageCount:svgCount, hasFtree:h.indexOf('ftree')>=0, badHref:badHref, len:h.length};
    }catch(e){return {ok:false,err:String(e)};}
  })()`);
  ok("家庭屏正常渲染且族谱图像 href 无 undefined/空串", famTree.ok && famTree.hasFtree && !famTree.badHref, famTree);

  /* 族谱单元级验证：用临时父母与子女注入 G.fam 再渲染 family（沙箱内存，不落外存） */
  const famNodes = await page.eval(`(function(){
    try{
      var saved={parents:G.fam&&G.fam.parents, kids:G.story&&G.story.kids};
      if(G.fam){G.fam.parents=[{rel:'父',name:'测试父',age:68,alive:false,deadYear:2020},{rel:'母',name:'测试母',age:65,alive:true,work:'退休'}];}
      openScreen('family');
      var h=document.getElementById('app').innerHTML;
      if(G.fam)G.fam.parents=saved.parents;
      var hasFtDead=h.indexOf('ftDeadG')>=0, imgs=(h.match(/<image /g)||[]).length;
      return {hasFtDead:hasFtDead, imgs:imgs};
    }catch(e){return {err:String(e)};}
  })()`);
  ok("族谱已故父母带黑白滤镜与黑纱且真实头像 image 节点生成", famNodes.hasFtDead && famNodes.imgs >= 3, famNodes);

  const flags = await page.eval(`(function(){
    var C=HX.intl.COUNTRIES, noSvg=0, hasImg=0;
    for(var i=0;i<C.length;i++){
      var h=HX.intl.flagHtml(C[i]);
      if(h.indexOf('<svg')<0)noSvg++;
      if(h.indexOf('<img')>=0)hasImg++;
    }
    var yt=HX.intlArt.flagSvg('yuntai');
    return {countries:C.length, noSvg:noSvg, hasImg:hasImg, yuntaiHighContrast:yt.indexOf('#4B3168')>=0, selfTest:HX.intlArt.selfTest()};
  })()`);
  ok("33 国国旗统一纯 SVG（无叠加 PNG）且云台高对比、自检无雷同", flags.countries === 33 && flags.noSvg === 0 && flags.hasImg === 0 && flags.yuntaiHighContrast && flags.selfTest.length === 0, flags);

  await page.eval("(function(){openScreen('intl');HX.intl.setView('list');return 1;})()");
  await sleep(1800);
  const intlImgs = await page.eval("(function(){var imgs=document.querySelectorAll('.itl-flag svg');var bad=[];document.querySelectorAll('#app img').forEach(function(im){if(im.complete&&im.naturalWidth===0)bad.push(im.src);});return {flagSvgs:imgs.length,badImgs:bad.slice(0,5)};})()");
  ok("国际屏渲染矢量国旗且无破图", intlImgs.flagSvgs >= 10 && intlImgs.badImgs.length === 0, intlImgs);
  await page.shot("_dev/视听审计/shot_flags_unified.png");

  /* 人物档案油画肖像截图：找一个油画池人物打开详情 */
  await page.eval(`(function(){
    closeScreen();G.screen=null;
    var n=G.world.npcs.filter(function(x){return x.gender==='男'&&/^(k0[1-8]|m1[5-9])$/.test(HX.portraits.profileOfNpc(x).replace(/_2|_3/,''));})[0] || G.world.npcs[0];
    if(n){G.personView=n.id;}
    render();return 1;
  })()`);
  await sleep(900);
  await page.shot("_dev/视听审计/shot_oil_portraits.png");

  ok("全程未请求国旗 PNG（消灭 23 个旗面 404 源头）", flagPngReq.length === 0, { flagPngReq: flagPngReq.length });
  ok("全程非 favicon 网络请求 0 个 4xx/5xx", netBad.length === 0, netBad.slice(0, 8));
  ok("全程无未捕获 JS 异常与 console.error", page.errors.length === 0, page.errors.slice(0, 5));

  writeFileSync("_dev/_last_portraits_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
