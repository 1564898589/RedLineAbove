// V9 视觉资产接入验收：注册表 / 肖像 / 场景匹配 / 企业详情 / 地图实景 / 存档
import fs from "node:fs";
import path from "node:path";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";

export default async function (page) {
  const out = [];
  const ok = (name, cond, extra) => {
    out.push((cond ? "OK   " : "FAIL ") + name + (extra !== undefined ? " · " + JSON.stringify(extra) : ""));
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* 1) 注册表自检 + 文件核对 */
  const st = await page.eval("HX.assets.selfTest()");
  ok("registry selfTest", st.ok, st);
  const stats = await page.eval("HX.assets.stats()");
  ok("registry total", stats.total >= 100, stats);
  /* 0.21.0 起：source:"svg" 的场景（各国首都）由程序生成 data URI，不占 assets/scenes 文件；其余仍逐个对文件 */
  const libAll = await page.eval("HX.assets.LIB.map(function(x){return {id:x.id,src:x.source||''};})");
  const lib = libAll.filter((x) => x.src !== "svg").map((x) => x.id);
  const svgIds = libAll.filter((x) => x.src === "svg").map((x) => x.id);
  const dir = path.resolve("assets/scenes");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".jpg")).map((f) => f.replace(/\.jpg$/, "")) : [];
  const missing = lib.filter((id) => files.indexOf(id) < 0);
  const extra = files.filter((id) => lib.indexOf(id) < 0);
  ok("scene files exist", missing.length === 0, { missing, extra, svg: svgIds.length });
  const svgBad = await page.eval(`(function(){return HX.assets.LIB.filter(function(x){return x.source==='svg';}).filter(function(x){var h=HX.assets.img(x.id);return !/data:image\\/svg\\+xml/.test(h)||h.length<800;}).map(function(x){return x.id;});})()`);
  ok("svg scenes render as inline data URI", svgIds.length > 0 && svgBad.length === 0, { n: svgIds.length, bad: svgBad });

  /* 2) 开局页：四格实景条 */
  await page.eval("(function(){window.scrollTo(0,0);return true;})()");
  await sleep(900);
  const rib = await page.eval(`(function(){
    var r=document.querySelectorAll('.hxa-ribbon .hxa-rib img');
    var ld=0;for(var i=0;i<r.length;i++){if(r[i].complete&&r[i].naturalWidth>0)ld++;}
    return {n:r.length,loaded:ld};
  })()`);
  ok("start ribbon 4/4 loaded", rib.n === 4 && rib.loaded === 4, rib);

  /* 3) 入局第四步：肖像选择 */
  await page.eval("(function(){startStepGo(5);return true;})()");
  await sleep(300);
  let pk = await page.eval(`(function(){
    var b=document.querySelectorAll('.ppick');
    return {n:b.length,srcs:Array.from(b).map(function(x){return x.querySelector('img').getAttribute('src');})};
  })()`);
  /* 肖像库扩充后候选不再固定为 11 张、且混入童年肖像（k 系列）：断言「成年肖像 ≥ 11 张、其余为童年肖像、没有异性」 */
  const adult = (re) => pk.srcs.filter((s) => re.test(s)).length;
  const kid = pk.srcs.filter((s) => /\/k\d\d\.jpg$/.test(s)).length;
  ok("picker male >=11 adult + kids only", pk.n >= 11 && adult(/\/m\d\d\.jpg$/) >= 11 && adult(/\/m\d\d\.jpg$/) + kid === pk.n, { n: pk.n, kid });
  await page.eval("(function(){pickGender('女');return true;})()");
  await sleep(250);
  pk = await page.eval(`(function(){
    var b=document.querySelectorAll('.ppick');
    return {n:b.length,srcs:Array.from(b).map(function(x){return x.querySelector('img').getAttribute('src');}),on:document.querySelectorAll('.ppick.on').length};
  })()`);
  const fA = pk.srcs.filter((s) => /\/f\d\d\.jpg$/.test(s)).length, fK = pk.srcs.filter((s) => /\/k\d\d\.jpg$/.test(s)).length;
  ok("picker female >=11 adult + kids only + one selected", pk.n >= 11 && fA >= 11 && fA + fK === pk.n && pk.on === 1, { n: pk.n, adult: fA, kid: fK, on: pk.on });
  const picked = await page.eval("(function(){HX.portraits.pickPor('f03');return _porPick;})()");
  ok("pickPor f03", picked === "f03");

  /* 4) 入局：玩家肖像进入 G */
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(500);
  const gm = await page.eval(`(function(){
    var img=document.querySelector('.id-head .por-ph img');
    var exp=HX.portraits.CHAIN[G.porPick]&&HX.portraits.CHAIN[G.porPick][HX.portraits.tierOf(G.age)];
    return {por:G.porPick,exp:exp,src:img?img.getAttribute('src'):null,loaded:img?(img.complete&&img.naturalWidth>0):false,rank:G.rank};
  })()`);
  ok("player porPick f03 in G", gm.por === "f03", gm);
  ok("id-card portrait image f03 loaded", gm.src === "portraits/" + gm.exp + ".jpg" && gm.loaded, gm);

  /* 5) NPC 肖像：稳定 + 图库 + 缓存 */
  const npc = await page.eval(`(function(){
    var boss=findNpc(G.npc.boss.wid); if(!boss)return {err:'no boss'};
    var a=npcPortraitHtml(boss), b=npcPortraitHtml(boss);
    var f1=npcFaceHtml(boss), f2=npcFaceHtml(boss);
    var id=HX.portraits.profileOfNpc(boss);
    return {same:a===b,faceSame:f1===f2,id:id,hasImg:/portraits\\/[mf]\\d\\d(?:_[23])?\\.jpg/.test(a),
      faceImg:/portraits\\/[mf]\\d\\d(?:_[23])?\\.jpg/.test(f1),cache:G.hxPortraitProfiles&&G.hxPortraitProfiles[boss.id]&&G.hxPortraitProfiles[boss.id].por,
      gender:boss.gender,age:boss.age,title:boss.title};
  })()`);
  ok("npc portrait image + stable", npc.hasImg && npc.faceImg && npc.same && npc.faceSame && npc.cache === npc.id, npc);
  const ages = await page.eval(`(function(){
    var a={id:'t-young',name:'年轻科员',gender:'男',age:26,title:'科员'};
    var b={id:'t-old',name:'老领导',gender:'男',age:66,title:'省长'};
    return {y:HX.portraits.profileOfNpc(a),o:HX.portraits.profileOfNpc(b)};
  })()`);
  ok("npc age buckets differ", ages.y !== ages.o, ages);
  const uniq = await page.eval(`(function(){
    var seen={}, ids=[], names=[];
    for(var i=0;i<10;i++){
      var n={id:'uniq-probe-'+i,name:'测试'+i,gender:'男',age:30,title:'科员'};
      var id=HX.portraits.profileOfNpc(n), r=HX.portraits.rootOf(id);
      seen[r]=(seen[r]||0)+1; ids.push(r); names.push(n.id);
    }
    if(G.hxPortraitProfiles) names.forEach(function(k){delete G.hxPortraitProfiles[k];});
    return {n:ids.length,roots:Object.keys(seen).length,ids:ids};
  })()`);
  ok("npc unique faces: 10 same-cohort = 10 roots", uniq.roots === 10, uniq);
  const labelProbe = await page.eval(`(function(){
    var h=npcPortraitHtml({id:'label-probe',name:'标签',gender:'男',age:30,title:'科员'},{w:84,label:true});
    var d=document.createElement('div');d.innerHTML=h;var t=d.textContent||"";
    if(G.hxPortraitProfiles) delete G.hxPortraitProfiles['label-probe'];
    return {text:t,clean:t.indexOf('肩章')<0&&t.indexOf('档案照')>=0};
  })()`);
  ok("portrait label has no uniform jargon", labelProbe.clean, labelProbe);

  /* 5b) 固定姓名 → 专属三档肖像（m15–m19），选像池仍为 11 */
  const named = await page.eval(`(function(){
    var map=HX.portraits.NAMED, out={}, bad=[];
    [['曹逸凡','m15'],['陈世斌','m16'],['曹征圣','m17'],['刘芮州','m18'],['张正宇','m19'],['周均谕','m20'],['陈嘉豪','m21'],['李昊轩','m22']].forEach(function(p){
      var nm=p[0], root=p[1], t={id:'nm-'+root,name:nm,gender:'男',age:29,title:'科员'};
      var y=HX.portraits.profileOfNpc(t); t.age=46; var m=HX.portraits.profileOfNpc(t); t.age=62; var o=HX.portraits.profileOfNpc(t);
      out[nm]=[y,m,o];
      if(map[nm]!==root||y!==root||!m||!o||m.indexOf(root)!==0||o.indexOf(root)!==0)bad.push(nm+':'+[y,m,o]);
      if(G.hxPortraitProfiles) delete G.hxPortraitProfiles[t.id];
    });
    return {out:out,bad:bad};
  })()`);
  ok("named faces fixed by name across age tiers", named.bad.length === 0, named.bad);

  /* 6) 匹配规则（禁随机配图） */
  const rules = await page.eval(`(function(){
    return {
      ev1:HX.assets.forEvent({title:'高铁正式通车',kicker:'重大项目',text:''}),
      ev2:HX.assets.forEvent({title:'防汛抢险紧急部署',kicker:'汛情',text:''}),
      ev3:HX.assets.forEvent({title:'招商项目集中签约',kicker:'招商',text:''}),
      ent1:HX.assets.forIndustry('manufacture','bankrupt','云岭精工'),
      ent2:HX.assets.forIndustry('tech','mature','华胥电子'),
      pj1:HX.assets.forProject({name:'青澜城际铁路',progress:12,cost:9000}),
      pj2:HX.assets.forProject({name:'青澜城际铁路',done:true,progress:100,cost:9000}),
      mt1:HX.assets.forMeeting({def:{key:'standing'},name:'党委常委会'}),
      mt2:HX.assets.forMeeting({def:{key:'exec'},name:'政府常务会'}),
      rg1:HX.assets.forRegion({k:'jianglan',d:1}),
      rg2:HX.assets.forRegion({k:'haiyun',d:1}),
      rg3:HX.assets.forRegion({k:'jianglan',d:2,city:'青州市'}),
      rg4:HX.assets.forRegion({k:'jianglan',d:3,city:'青州市',county:'枫鼓区',town:'云栖镇'}),
      of1:HX.assets.forOffice({rank:0}),
      of2:HX.assets.forOffice({rank:12})
    };
  })()`);
  ok("event: completion", rules.ev1 === "ev-completion", rules.ev1);
  ok("event: flood", rules.ev2 === "ev-flood", rules.ev2);
  ok("event: signing", rules.ev3 === "ev-signing", rules.ev3);
  ok("industry: bankrupt", rules.ent1 === "ent-bankrupt", rules.ent1);
  ok("industry: tech/mature image", !!rules.ent2, rules.ent2);
  ok("project: building rail", rules.pj1 === "rail-construction", rules.pj1);
  ok("project: done rail", rules.pj2 === "rail-station", rules.pj2);
  ok("meeting: standing", rules.mt1 === "meet-party", rules.mt1);
  ok("meeting: exec", rules.mt2 === "meet-gov", rules.mt2);
  ok("region: province levels", rules.rg1 === "prov-inland" && rules.rg2 === "prov-coastal", [rules.rg1, rules.rg2]);
  ok("region: county/town", rules.rg3 === "county-seat" && rules.rg4 === "town-street", [rules.rg3, rules.rg4]);
  ok("office tiers differ", rules.of1 !== rules.of2, [rules.of1, rules.of2]);

  /* 6b) 第二轮规则：设施 / 高铁 / 铁路桥 / 新增事件关键词 / 发布厅 / 文种 */
  const r2 = await page.eval(`(function(){
    var rLead=ROLES.findIndex(function(x){return /主持.*全面工作/.test(x.duty||"");});
    return {
      fClinicTown:HX.assets.forFacility('clinic',4),
      fClinicCity:HX.assets.forFacility('clinic',3),
      fSchoolTown:HX.assets.forFacility('school',4),
      fRoadTown:HX.assets.forFacility('road',4),
      fRoadCounty:HX.assets.forFacility('road',3),
      fPlant:HX.assets.forFacility('plant',3),
      fCultureTown:HX.assets.forFacility('culture',4),
      fCare:HX.assets.forFacility('care',4),
      pHsr:HX.assets.forProject({name:'青澜至临川高铁客运专线',progress:60,cost:9000}),
      pHsrDone:HX.assets.forProject({name:'青澜至临川高铁客运专线',done:true,progress:100,cost:9000}),
      pRailBridge:HX.assets.forProject({name:'青澜跨江铁路大桥',progress:50,cost:9000}),
      eMedical:HX.assets.forEvent({title:'医保支付方式改革推进会',kicker:'民生',text:''}),
      eResid:HX.assets.forEvent({title:'老旧小区改造现场会',kicker:'民生',text:''}),
      ePress:HX.assets.forEvent({title:'省政府新闻办召开新闻发布会',kicker:'发布',text:''}),
      eHall:HX.assets.forEvent({title:'市政务大厅新址启用',kicker:'政务',text:''}),
      eRecepHX:HX.assets.forEvent({title:'会见来青客商',kicker:'招商',text:''}),
      gzCongress:HX.assets.newsImg({type:'congress',title:'全国人民代表大会开幕',text:''}),
      oStaff:HX.assets.forOffice({rank:0}),
      oLeader:rLead>=0?HX.assets.forOffice({rank:rLead}):'none'
    };
  })()`);
  ok("facility: town vs city scenes", r2.fClinicTown === "village-clinic" && r2.fClinicCity === "hospital", [r2.fClinicTown, r2.fClinicCity]);
  ok("facility: school/road/culture vary by level", r2.fSchoolTown === "rural-school" && r2.fRoadTown === "village-road" && r2.fRoadCounty === "road-rural" && r2.fCultureTown === "village-service", r2);
  ok("facility: plant/care", r2.fPlant === "industrial-park" && r2.fCare === "elderly", [r2.fPlant, r2.fCare]);
  ok("project: hsr under construction → rail-hsr / done → rail-station", r2.pHsr === "rail-hsr" && r2.pHsrDone === "rail-station", [r2.pHsr, r2.pHsrDone]);
  ok("project: rail bridge → rail-bridge", r2.pRailBridge === "rail-bridge", r2.pRailBridge);
  ok("event: medical / residential / press / hall / reception", r2.eMedical === "medical-care" && r2.eResid === "residential" && r2.ePress === "press-hall" && r2.eHall === "service-hall" && r2.eRecepHX === "reception-room", [r2.eMedical, r2.eResid, r2.ePress, r2.eHall, r2.eRecepHX]);
  ok("gazette congress → press-hall", r2.gzCongress.indexOf("assets/scenes/press-hall.jpg") >= 0, r2.gzCongress.slice(0, 60));
  ok("office: clerk → office-staff / leader → office-leader", r2.oStaff === "office-staff" && r2.oLeader === "office-leader", [r2.oStaff, r2.oLeader]);

  /* 7) 事件弹窗实际出现现场图 */
  await page.eval(`(function(){
    G.queue=[{event:{id:'probe_ev',title:'青澜高铁正式通车',kicker:'重大项目 · 通车',text:'全线通车。',choices:[{t:'知道了',d:'',fx:{}}]}}];
    render();return true;
  })()`);
  await sleep(700);
  const em = await page.eval(`(function(){
    var f=document.querySelector('.overlay .hxa-banner img');
    return {has:!!f,src:f?f.getAttribute('src'):null,loaded:f?(f.complete&&f.naturalWidth>0):false};
  })()`);
  ok("event modal banner loaded", em.has && em.src === "assets/scenes/ev-completion.jpg" && em.loaded, em);
  await page.eval("(function(){G.queue=[];render();return true;})()");

  /* 8) 企业详情屏 */
  const entId = await page.eval(`(function(){
    var ps=G.juris.prov.list.filter(function(p){return !p.isNation&&p.enterprises&&p.enterprises.length;});
    return ps.length?ps[0].enterprises[0].id:null;
  })()`);
  if (entId) {
    await page.eval(`(function(){HX.assets.openEnt(${JSON.stringify(entId)});return true;})()`);
    await sleep(600);
    const ed = await page.eval(`(function(){
      var b=document.querySelector('.screen-body .hxa-banner img');
      return {screen:G.screen,grid:document.querySelectorAll('.ent-cell').length,hist:document.querySelectorAll('.ent-hist').length,
        src:b?b.getAttribute('src'):null,loaded:b?(b.complete&&b.naturalWidth>0):false};
    })()`);
    ok("enterprise detail screen", ed.screen === "ent" && ed.grid >= 10 && ed.hist >= 1 && ed.loaded, ed);
    await page.eval("(function(){HX.assets.closeEnt();return true;})()");
    await sleep(200);
  } else ok("enterprise detail screen", false, "no enterprise");

  /* 9) 地图下钻实景：32 省按省域类型取 1280×720 实景，且 13 类 traits 全部有图 */
  await page.eval("(function(){G.screen='map';G.mapSel={k:'P06',d:1,city:null,county:null,town:null};render();return true;})()");
  await sleep(500);
  const mm = await page.eval(`(function(){
    var b=document.querySelector('.screen-body .hxa-banner img');
    var id=HX.assets.forRegion({k:'P06',d:1});
    var bad=[];
    (MAP_REGIONS||[]).forEach(function(p){
      var x=HX.assets.forRegion({k:p.k,d:1});
      if(!/^prov-(metro|coastalmfg|porttrade|logi|tech|heavy|energy|agri|eco|tourism|outflow|rich|transfer)-[ab]$/.test(x))bad.push(p.k+':'+x);
      else if(!HX.assets.byId(x))bad.push(p.k+':missing:'+x);
    });
    return {src:b?b.getAttribute('src'):null,loaded:b?(b.complete&&b.naturalWidth>0):false,id:id,bad:bad};
  })()`);
  ok("map province scene", mm.loaded && mm.src === "assets/scenes/" + mm.id + ".jpg" && /^prov-/.test(mm.id) && mm.bad.length === 0, mm);
  await page.eval("(function(){G.screen=null;render();return true;})()");

  /* 10) 存档往返：porPick 与 NPC 缓存 */
  const rt = await page.eval(`(function(){
    save();
    var pc=G.porPick, boss=findNpc(G.npc.boss.wid), bossPor=HX.portraits.profileOfNpc(boss);
    G=null; continueGame();
    var boss2=findNpc(G.npc.boss.wid);
    var img=document.querySelector('.id-head .por-ph img');
    var exp=HX.portraits.CHAIN[G.porPick]&&HX.portraits.CHAIN[G.porPick][HX.portraits.tierOf(G.age)];
    return {pc:G.porPick,exp:exp,bossPorAfter:HX.portraits.profileOfNpc(boss2),same:pc===G.porPick,
      src:img?img.getAttribute('src'):null};
  })()`);
  ok("save roundtrip porPick", rt.pc === "f03" && rt.src === "portraits/" + rt.exp + ".jpg", rt);
  ok("save roundtrip npc portrait stable", rt.bossPorAfter === npc.id, { before: npc.id, after: rt.bossPorAfter });

  ok("no console errors", page.errors.length === 0, page.errors.slice(0, 5));

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.indexOf("FAIL") === 0).length;
  console.log("V9ASSETS", fails === 0 ? "ALL OK" : fails + " FAIL", "(" + out.length + ")");
  return fails === 0;
}