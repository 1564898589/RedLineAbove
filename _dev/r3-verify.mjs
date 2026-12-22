// R3 专项：东澜年表单一来源/旧档迁移、司法筛选、自动司法阶段存盘前写入
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log((cond ? "OK   " : "FAIL ") + name + (extra !== undefined ? " " + JSON.stringify(extra) : ""));
  if (!cond) bad++;
}
const OLD = ["土地改革", "工商秩序恢复", "重工业与交通体系扩张", "改革开放", "沿海特区", "亚洲金融风暴",
  "东澜第一机械厂", "东澜电力公司", "东澜航运总公司"];

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(300);

  const A = await page.eval(`(function(){
    HX.worldArc.syncAll(G);
    var arc=HX.worldArc.ensure(G);
    var cc=arc.countries.donglan;
    var st=HX.globe.ensure(G);
    var ow=HX.globe.history(G,'own');
    var aTxt=JSON.stringify(cc), gTxt=JSON.stringify(ow);
    var old=${JSON.stringify(OLD)};
    return {src:cc.src,arcEras:cc.eras.length,arcEraY:cc.eras.map(function(e){return e.y;}),
      gSrc:ow.histSrc,gEras:ow.eras.length,gEraY:ow.eras.map(function(e){return e.y;}),
      oldArc:old.filter(function(x){return aTxt.indexOf(x)>=0;}),oldGlb:old.filter(function(x){return gTxt.indexOf(x)>=0;}),
      sameFirst:cc.eras[0]&&ow.eras[0]&&cc.eras[0].title===ow.eras[0].title,
      arcEnts:cc.enterprises.length,gEnts:ow.enterprises.length,
      h0:cc.leaders[0],h0rec:arc.people[cc.leaders[0]]&&{cat:arc.people[cc.leaders[0]].cat,status:arc.people[cc.leaders[0]].status,aka:arc.people[cc.leaders[0]].aka}};
  })()`);
  chk("A 东澜历史单一来源：世界档案与全球经济同为 histsim 年表、无旧年表/旧企业", A.src === "histsim" && A.gSrc === "histsim" && A.arcEras >= 6 && A.gEras >= 6 && A.sameFirst && !A.oldArc.length && !A.oldGlb.length && A.arcEnts > 0 && A.gEnts > 0 && A.h0rec && A.h0rec.cat === "historical" && A.h0rec.aka && A.h0rec.aka.length > 0, A);
  chk("A2 东澜年表覆盖 1940—1999 关键节点（1940 起始、1991 证券开市、1999 收束）", A.arcEraY[0] === 1940 && A.arcEraY.indexOf(1991) >= 0 && A.arcEraY[A.arcEraY.length - 1] === 1999, A.arcEraY);

  const J = await page.eval(`(function(){
    HX.worldArc.syncAll(G);
    var A=HX.worldArc.ensure(G);
    var ps=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!x.hist;});
    var p1=ps[0], p2=ps[1];
    HX.worldArc.judicial(p1.id,'investigate',{year:G.year});
    HX.worldArc.judicial(p1.id,'convicted',{year:G.year,years:3});
    HX.worldArc.judicial(p2.id,'verdict_eff',{year:G.year,years:2});
    var s1=HX.worldArc.search(G,'',{status:'convicted',limit:200});
    var s2=HX.worldArc.search(G,'',{jstage:'convicted',limit:200});
    var s3=HX.worldArc.search(G,'',{jstage:'verdict_eff',limit:200});
    var has1=s1.list.some(function(x){return x.rec.id===p1.id;});
    var has2=s2.list.some(function(x){return x.rec.id===p1.id;});
    var has3=s3.list.some(function(x){return x.rec.id===p2.id;});
    openScreen('worldarc');
    HX.worldArc.setTab('people');
    var sel=document.getElementById('wa-jstage');
    var opts=sel?[].map.call(sel.options,function(o){return o.textContent;}):[];
    HX.worldArc.setFilter('jstage','convicted');
    var rows=document.querySelectorAll('.wa-row').length;
    var sel2=document.getElementById('wa-jstage');
    var uiSelected=sel2?sel2.value:HX.worldArc._ui.jstage;
    HX.worldArc.clearFilters();
    return {has1:has1,has2:has2,has3:has3,sel:!!sel,opts:opts,rows:rows,uiSelected:uiSelected,
      cleared:HX.worldArc._ui.jstage, total:s1.total, js2:s2.total, js3:s3.total};
  })()`);
  chk("B 司法筛选：已被判决状态筛选 + 一审判决/判决生效司法阶段筛选可用", J.has1 && J.has2 && J.has3 && J.sel && J.opts.indexOf("一审判决") >= 0 && J.opts.indexOf("判决生效") >= 0 && J.uiSelected === "convicted" && J.rows >= 1 && J.cleared === "", J);
  chk("B2 无案件时人物档案页正常渲染（司法阶段下拉 13 项）", J.opts.length === 13, { n: J.opts.length });

  const T = await page.eval(`(function(){
    var A=HX.worldArc.ensure(G);
    var p=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!x.hist&&x.id!==${JSON.stringify("")}&&!HX.worldArc.record(x.id).judicial.length;})[0];
    var id=p.id;
    var now=G.year*12+(G.month||1);
    A.pending.push({id:id,stage:'sue',due:now+1});
    var before=HX.worldArc.record(id).judicial.length;
    advanceMonth();
    if(typeof flushSave==='function')flushSave();
    var after=HX.worldArc.record(id).judicial.filter(function(j){return j.stage==='sue';}).length;
    var hasFlag=function(fn,key){var x=fn;while(x){if(x[key])return true;x=x._waOrig;}return false;};
    var flags={start:hasFlag(startOfMonth,'_waStartOfMonth'),yearTick:hasFlag(yearEnd,'_waYearTick'),adv:hasFlag(advanceMonth,'_waAdv')};
    G=null; continueGame();
    var r2=HX.worldArc.record(id);
    var reloaded=(r2&&r2.judicial||[]).filter(function(j){return j.stage==='sue';}).length;
    var A2=HX.worldArc.ensure(G);
    var p2=G.world.npcs.filter(function(x){return x.alive&&x.status==='active'&&!x.hist&&x.id!==id&&!HX.worldArc.record(x.id).judicial.length;})[0];
    var now2=G.year*12+(G.month||1);
    A2.pending.push({id:p2.id,stage:'sue',due:now2});
    yearEnd();
    if(typeof flushSave==='function')flushSave();
    var yAfter=HX.worldArc.record(p2.id).judicial.filter(function(j){return j.stage==='sue';}).length;
    G=null; continueGame();
    var yReload=(HX.worldArc.record(p2.id).judicial||[]).filter(function(j){return j.stage==='sue';}).length;
    return {id:id,before:before,after:after,reloaded:reloaded,flags:flags,yId:p2.id,yAfter:yAfter,yReload:yReload};
  })()`);
  chk("C 自动司法阶段在当月/跨年 save 之前写入并刷新保留", T.before === 0 && T.after === 1 && T.reloaded === 1 && T.yAfter === 1 && T.yReload === 1 && T.flags.start && T.flags.yearTick && !T.flags.adv, T);

  const M = await page.eval(`(function(){
    var A=HX.worldArc.ensure(G);
    var oldRec={id:'fh:donglan:0',name:'旧档人物',cat:'historical',hist:true,country:'donglan',status:'dead',posts:[],events:[]};
    A.people['fh:donglan:0']=oldRec;
    A.news.push({id:'ah:fh:donglan:0:1940:0',cat:'history',title:'旧东澜报道',abs:1940,people:['fh:donglan:0'],related:{country:'donglan'},hist:true});
    A.newsSeen['ah:fh:donglan:0:1940:0']=1;
    A.countries.donglan={id:'donglan',name:'东澜共和国',src:'legacy',eras:[{y:1950,type:'economy',title:'土地改革与工商秩序恢复',detail:'旧',legacy:'旧'}],
      leaders:['fh:donglan:0'],enterprises:[{id:'own-h1',name:'东澜第一机械厂',founded:1953,industry:'工业'}],
      baseline:{gdp1950:1,gdp1975:2,gdp1995:3,gdp2000:4},basisLabel:'自洽架空基线',legacy:{causal:[]},histNews:['ah:fh:donglan:0:1940:0']};
    var st=G.globecon;
    if(!st){HX.globe.ensure(G); st=G.globecon;}
    st.base.own={id:'own',name:'东澜共和国',short:'东澜',capital:'云津市',basisLabel:'自洽架空基线',
      eras:[{y:1950,type:'制度奠基',title:'土地改革与工商秩序恢复',legacy:'旧',detail:'旧'}],
      enterprises:[{id:'own-h1',name:'东澜第一机械厂',industry:'工业',founded:1953,status:'改制存续'}],
      gdp1950:1,gdp1975:2,gdp1995:3,gdp2000:4,histEffect:{riskPrem:0,openness:0,tradeBoost:0,maturity:0,commodityBeta:0,stabilityLegacy:0,tags:[]}};
    HX.worldArc.syncAll(G);
    var cc=HX.worldArc.ensure(G).countries.donglan;
    var ow=HX.globe.ensure(G).base.own;
    var txt=JSON.stringify(cc)+JSON.stringify(ow);
    var old=${JSON.stringify(OLD)};
    return {src:cc.src,arcEras:cc.eras.length,oldLeft:old.filter(function(x){return txt.indexOf(x)>=0;}),
      oldPerson:!!A.people['fh:donglan:0'],oldNews:A.news.some(function(x){return x.id==='ah:fh:donglan:0:1940:0';}),
      gSrc:ow.histSrc,gEras:ow.eras.length,
      hist:!!HX.globe.history(G,'own').eras.length};
  })()`);
  chk("D 旧档迁移：旧东澜年表/人物/新闻清理并重建 canonical，旧 globe 基线同步迁移", M.src === "histsim" && M.gSrc === "histsim" && M.arcEras >= 6 && M.gEras >= 6 && !M.oldLeft.length && !M.oldPerson && !M.oldNews && M.hist, M);

  await page.eval("(function(){openScreen('worldarc');HX.worldArc.setTab('countries');HX.worldArc.setCountry('donglan');return true;})()");
  await sleep(250);
  const U = await page.eval(`(function(){
    var w=document.querySelector('.wa-wrap'); var t=w?w.textContent:'';
    var old=${JSON.stringify(OLD)};
    return {has1940:t.indexOf('1940—1999 历史')>=0,hasOld:old.filter(function(x){return t.indexOf(x)>=0;}),
      eras:document.querySelectorAll('.wa-tl li').length,leaders:t.indexOf('历史人物')>=0,ents:t.indexOf('历史企业')>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("E 国家历史页展示东澜 1940—1999 年表且无旧表述/无溢出", U.has1940 && !U.hasOld.length && U.eras >= 6 && U.leaders && U.ents && U.sw <= U.iw + 1, U);
  await page.shot("_dev/r3-history.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(200);
  await page.eval("(function(){HX.worldArc.setTab('people');return true;})()");
  await sleep(250);
  const R = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,hasSel:!!document.getElementById('wa-jstage'),hasRow:document.querySelectorAll('.wa-row').length};})()`);
  chk("F 390 窄屏人物档案含司法阶段筛选且无横向溢出", R.sw <= R.iw + 1 && R.hasSel && R.hasRow >= 1, R);
  await page.shot("_dev/r3-people-390.png");

  const ERR = await page.eval("(function(){return (window.__errs||[]).slice(-5);})()");
  chk("G 全程无控制台异常", !ERR || !ERR.length, ERR);

  console.log("SUMMARY r3-verify " + (bad ? ("FAIL " + bad) : "ALL PASS"));
}
