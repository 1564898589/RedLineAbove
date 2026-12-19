// 阶段9：人物肖像系统验收（V9 三档年龄图库版：ID 绑定 / 稳定 / 年龄档 / 同脸随龄换档 / 旧档迁移 / 选像 / 落档）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const fs = await import("node:fs");
const path = await import("node:path");
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }
function j(o) { return JSON.stringify(o); }

const BOOT = `(function(){
  window.confirm=function(){return true;};
  localStorage.clear();
  startGame('county',515007,'jianglan');
  G.autoPick=true;go('#/game');
  return {npcs:G.world.npcs.length,rank:G.rank};})()`;

const AUDIT = `(function(){
  var ns=G.world.npcs, out={}, HL=HX.portraits;
  var BY={}; HL.LIB.forEach(function(x){BY[x.id]=x;});
  function raw(n){return npcPortraitHtml(n,{raw:true});}
  function srcOf(s){var m=/portraits\\/([mf]\\d\\d(?:_[23])?)\\.jpg/.exec(s||"");return m?m[1]:null;}
  function ageOf(n){var a=(n.age!=null)?n.age:null;if(a==null&&n.birth&&typeof absYear==='function'){try{a=absYear()-n.birth;}catch(e){}}if(a==null||isNaN(+a))a=32;return +a;}
  /* 1. 全员出图：有 img、路径在库内、性别吻合、档位与年龄吻合（青年不落老脸） */
  var total=ns.length, loaded=[], bad=[], genderMismatch=[], tierBad=[];
  ns.forEach(function(n){
    var s="", id=null;
    try{s=raw(n);id=srcOf(s);}catch(e){}
    var g=(n.gender||(n.female?"女":"男"))==="女"?"f":"m";
    if(!id||s.indexOf("<img")<0)bad.push(n.id);
    else{
      loaded.push(id);
      if(id.charAt(0)!==g)genderMismatch.push({id:n.id,g:g,p:id});
      var t=HL.tierOf(ageOf(n));
      if(!BY[id]||BY[id].tier!==t)tierBad.push({id:n.id,age:ageOf(n),t:t,por:id,pt:BY[id]&&BY[id].tier});
    }
  });
  out.draw={n:total,ok:loaded.length,bad:bad.slice(0,5),genderMismatch:genderMismatch.slice(0,5),tierBad:tierBad.slice(0,5),
    lib:CACHE_LIB_SYNC()};
  /* 2. 同一 ID 两次渲染一致 */
  var a=ns[3],b=ns[7];
  out.stable={a:(raw(a)===raw(a)),b:(raw(b)===raw(b))};
  out.sampleIds=[a.id,b.id];
  /* 3. 性别 + 年龄档：同性别不同档落到不同张（男、女各验） */
  function idOf(g,age,salt){
    var n={id:salt,name:salt,gender:g,age:age,title:'科员'};
    return HL.profileOfNpc(n);
  }
  out.age={young:idOf('男',26,'t-young'),old:idOf('男',68,'t-old'),
    diff:idOf('男',26,'t-young')!==idOf('男',68,'t-old'),
    fYoung:idOf('女',26,'t-f-young'),fOld:idOf('女',68,'t-f-old')};
  out.age.fDiff=out.age.fYoung!==out.age.fOld;
  /* 3b. 同一个人随年龄换档：同一 root（同一张脸），青年→中年→老年换图不换脸 */
  function ageChain(g, id){
    var t={id:id,name:id,gender:g,age:29,title:'科员'};
    var y=HL.profileOfNpc(t), r=HL.rootOf(y);
    t.age=46; var m=HL.profileOfNpc(t);
    t.age=64; var o=HL.profileOfNpc(t);
    if(G.hxPortraitProfiles) delete G.hxPortraitProfiles[t.id];
    var ch=HL.CHAIN[r]||{};
    return {r:r,y:y,m:m,o:o,ok:ch.y===y&&ch.m===m&&ch.o===o&&y!==m&&m!==o&&HL.rootOf(m)===r&&HL.rootOf(o)===r};
  }
  out.chainM=ageChain('男','t-chain-m'); out.chainF=ageChain('女','t-chain-f');
  /* 3c. 档位严格：20–78 岁各抽 6 个散列，全部落在年龄对应档，且与设定年龄差 ≤9 岁 */
  var badTier=0, nT=0, worst=0;
  for(var ag=20;ag<=78;ag++)for(var si=0;si<6;si++){
    var id=HL.pickId(si%2?'男':'女',ag,'ta'+ag+'-'+si), e=BY[id]; nT++;
    if(!e||e.tier!==HL.tierOf(ag))badTier++;
    else worst=Math.max(worst,Math.abs(e.age-ag));
  }
  out.tierStrict={n:nT,badTier:badTier,worst:worst};
  /* 3d. 旧存档迁移：缓存的 {por} 旧 id → 归到同 root 并按当前年龄取档 */
  G.hxPortraitProfiles['legacy-y']={por:'m05',age0:40};
  G.hxPortraitProfiles['legacy-o']={por:'m05',age0:40};
  out.migrate={
    y:HL.profileOfNpc({id:'legacy-y',name:'x',gender:'男',age:33,title:'科员'}),
    o:HL.profileOfNpc({id:'legacy-o',name:'x',gender:'男',age:60,title:'科员'})};
  delete G.hxPortraitProfiles['legacy-y']; delete G.hxPortraitProfiles['legacy-o'];
  /* 4. 档案卡画像与名录小头像同源 */
  var n2=ns[5];
  var html="";
  try{G.personView=n2.id;html=personMenuHtml();}catch(e){html="E:"+e.message;}
  try{G.personView=null;}catch(e){}
  var did=srcOf(html), rid=srcOf(raw(n2));
  out.sameSrc={has:!!did&&!!rid,equal:did===rid,did:did,rid:rid};
  /* 5. 玩家官方肖像：同 rank 用玩家所选 root 当前年龄档；年龄跨档换图 */
  var o0=officialPortraitHtml(0,{raw:true}), o8=officialPortraitHtml(8,{raw:true});
  var ag0=G.age, p46, p62;
  G.age=46; p46=HL.playerPick();
  G.age=62; p62=HL.playerPick();
  G.age=ag0;
  out.official={src0:srcOf(o0),src8:srcOf(o8),has0:!!srcOf(o0),has8:!!srcOf(o8),por:G.porPick,
    exp:{y:HL.CHAIN[G.porPick]&&HL.CHAIN[G.porPick].y,m:HL.CHAIN[G.porPick]&&HL.CHAIN[G.porPick].m,o:HL.CHAIN[G.porPick]&&HL.CHAIN[G.porPick].o},
    p46:p46,p62:p62};
  /* 6. 肖像缓存已落档 */
  out.cache={size:Object.keys(G.hxPortraitProfiles||{}).length};
  return out;})()`;

const CACHE_LIB_SYNC = `(function(){
  var lib=HX.portraits.LIB, onDisk=ASSET_FILES;
  return lib.filter(function(x){return onDisk.indexOf(x.id)<0;}).length===0;
})()`;

export default async function (page) {
  const dir = path.resolve("portraits");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[mf]\d\d(_[23])?\.jpg$/.test(f)).map((f) => f.replace(/\.jpg$/, "")) : [];
  const chains = ["m01","m02","m03","m04","m05","m09","m10","m11","m12","m13","m14","f01","f02","f03","f04","f05","f09","f10","f11","f12","f13","f14","m15","m16","m17","m18","m19","m20","m21","m22"];
  const solos = ["m06","m07","m08","f06","f07","f08"];
  const need = [];
  chains.forEach((r) => need.push(r, r + "_2", r + "_3"));
  solos.forEach((r) => need.push(r));
  rec("肖像图库 96 张齐备（30 组青年/中年/老年三档链 + 6 张单档老年）", need.every((x) => files.indexOf(x) >= 0) && files.length === 96, j({ have: files.length, missing: need.filter((x) => files.indexOf(x) < 0) }));

  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.__AF=" + j(files) + ";return true;})()");
  await page.eval("(function(){window.ASSET_FILES=window.__AF;CACHE_LIB_SYNC=function(){return HX.portraits.LIB.filter(function(x){return ASSET_FILES.indexOf(x.id)<0;}).length===0;};return true;})()");
  await page.eval(BOOT.replace("window.confirm=function(){return true;};", "window.confirm=function(){return true;};HX.portraits.pickPor('m05');"));
  const A = await page.eval(AUDIT);

  rec("全体 NPC 都能出肖像（img + 库内 id + 性别吻合 + 档位与年龄吻合）", A.draw.bad.length === 0 && A.draw.genderMismatch.length === 0 && A.draw.tierBad.length === 0 && A.draw.ok === A.draw.n && A.draw.lib === true, j(A.draw));
  rec("同一 ID 刷新重绘逐字节一致", A.stable.a === true && A.stable.b === true, j(A.stable));
  rec("年龄档：年轻/年长落到不同肖像（男、女各验）", A.age.diff === true && A.age.fDiff === true, j(A.age));
  rec("随年龄换像不换脸：同一人 29→46→64 岁走完同一链 青年/中年/老年（男、女各验）", A.chainM.ok === true && A.chainF.ok === true, j({ m: A.chainM, f: A.chainF }));
  rec("档位严格：20–78 岁抽样全部落在对应年龄档，与设定年龄差 ≤10 岁", A.tierStrict.badTier === 0 && A.tierStrict.worst <= 10, j(A.tierStrict));
  rec("旧存档 {por:'m05'} 迁移：33 岁归 m05、60 岁归 m05_3", A.migrate.y === "m05" && A.migrate.o === "m05_3", j(A.migrate));
  rec("档案卡画像与名录小头像同源", A.sameSrc.has && A.sameSrc.equal, j(A.sameSrc));
  rec("玩家官方肖像：所选 m05 按当前年龄取档，46 岁→m05_2，62 岁→m05_3", A.official.has0 && A.official.has8 && A.official.src0 === A.official.exp.y && A.official.por === "m05" && A.official.p46 === A.official.exp.m && A.official.p62 === A.official.exp.o, j(A.official));
  rec("肖像参数已落档（按 ID 缓存）", A.cache.size >= 10, j(A.cache));

  // ---------- 固定姓名 → 专属三档脸（五张用户提供照片，不参与随机分配） ----------
  const named = await page.eval(`(function(){
    var map=HX.portraits.NAMED, res={mismatch:[],tierBad:[],leak:[],fixed:[]};
    ['曹逸凡','陈世斌','曹征圣','刘芮州','张正宇','周均谕','陈嘉豪','李昊轩'].forEach(function(nm){
      var r=map[nm]; if(!r){res.mismatch.push(nm+':no-map');return;}
      var t={id:'nm-'+nm,name:nm,gender:'男',age:29,title:'科员'};
      var y=HX.portraits.profileOfNpc(t); t.age=46; var m=HX.portraits.profileOfNpc(t); t.age=64; var o=HX.portraits.profileOfNpc(t);
      if(HX.portraits.rootOf(y)!==r||HX.portraits.rootOf(m)!==r||HX.portraits.rootOf(o)!==r)res.mismatch.push(nm+':'+[y,m,o]);
      if(HX.portraits.tierOf(29)!=='y'||y!==r||m!==(HX.portraits.CHAIN[r].m)||o!==(HX.portraits.CHAIN[r].o))res.tierBad.push(nm+':'+[y,m,o]);
      if(G.hxPortraitProfiles)delete G.hxPortraitProfiles[t.id];
      var n=G.world.npcs.filter(function(x){return x.name===nm;})[0];
      res.fixed.push({name:nm,found:!!n,root:n?HX.portraits.rootOf(HX.portraits.profileOfNpc(n)):null,gender:n?n.gender:null,age:n?n.age:null});
    });
    /* 固定脸不参与随机分配：同档随机 10 人不得落到 m15–m19，且 10 人 10 张不同脸 */
    var used={}, probeIds=[];
    for(var i=0;i<10;i++){
      var p={id:'nm-rand-'+i,name:'路人'+i,gender:'男',age:30,title:'科员'};
      var id=HX.portraits.profileOfNpc(p), r=HX.portraits.rootOf(id);
      used[r]=(used[r]||0)+1; probeIds.push(p.id);
      if(r==='m15'||r==='m16'||r==='m17'||r==='m18'||r==='m19'||r==='m20'||r==='m21'||r==='m22')res.leak.push(r);
    }
    probeIds.forEach(function(k){if(G.hxPortraitProfiles)delete G.hxPortraitProfiles[k];});
    res.randRoots=Object.keys(used).length;
    res.everyFixedFound=res.fixed.every(function(x){return x.found&&x.root===map[x.name];});
    return res;
  })()`);
  rec("固定姓名八张脸：曹逸凡m15 / 陈世斌m16 / 曹征圣m17 / 刘芮州m18 / 张正宇m19 / 周均谕m20 / 陈嘉豪m21 / 李昊轩m22 按年龄换档不换脸", named.mismatch.length === 0 && named.tierBad.length === 0 && named.everyFixedFound, j({ mismatch: named.mismatch, tierBad: named.tierBad, fixed: named.fixed }));
  rec("专属八张脸不泄漏给随机 NPC、随机派脸尽量分散（149 人存量下 10 人≥8 张不同脸）", named.leak.length === 0 && named.randRoots >= 8, j({ leak: named.leak, randRoots: named.randRoots }));

  // ---------- 读档后仍一致（NPC + 玩家选像） ----------
  const after = await page.eval(`(function(){
    var n=findNpc(${j(A.sampleIds[0])});
    var s1=npcPortraitHtml(n,{raw:true});
    var p1=HX.portraits.profileOfNpc(n), boss=HX.portraits.profileOfNpc(findNpc(G.npc.boss.wid));
    save();G=null;continueGame();
    var n2=findNpc(${j(A.sampleIds[0])});
    var s2=npcPortraitHtml(n2,{raw:true});
    var img=document.querySelector('.id-head .por-ph img');
    var exp=HX.portraits.CHAIN[G.porPick]&&HX.portraits.CHAIN[G.porPick][HX.portraits.tierOf(G.age)];
    return {same:s1===s2,has:s2.indexOf('<img')>=0,npc:p1===HX.portraits.profileOfNpc(n2),
      boss:boss===HX.portraits.profileOfNpc(findNpc(G.npc.boss.wid)),
      por:G.porPick,age:G.age,exp:exp,src:img?img.getAttribute('src'):null};})()`);
  rec("读档（save→清内存→continueGame）后同 ID 肖像不变", after.same === true && after.has === true && after.npc === true && after.boss === true, j({ same: after.same, has: after.has, npc: after.npc, boss: after.boss }));
  rec("读档后玩家选像仍生效（m05 按当前年龄档出图）", after.por === "m05" && after.src === "portraits/" + after.exp + ".jpg", j(after));

  // ---------- 旧 SVG 仅在缺图时兜底：主路径不出 svg ----------
  const noSvg = await page.eval(`(function(){
    var s=npcPortraitHtml(findNpc(G.npc.boss.wid),{raw:true});
    var f=npcFaceHtml(findNpc(G.npc.boss.wid));
    return {portraitImg:/<img/.test(s)&&!/<svg/.test(s),faceImg:/<img/.test(f)&&!/<svg/.test(f)};})()`);
  rec("主路径肖像为实拍图库（不再走 SVG 生成）", noSvg.portraitImg && noSvg.faceImg, j(noSvg));

  // ---------- 入局选像：男 9 / 女 9 / 全为青年档 / 选择落 G ----------
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startStepGo(5);return true;})()");
  const pk = await page.eval(`(function(){
    function chk(){
      var a=document.querySelectorAll('.ppick'), ok=true, young=true;
      for(var i=0;i<a.length;i++){
        if(!/portraits\\/[mf]\\d\\d\\.jpg/.test(a[i].querySelector('img').getAttribute('src')))ok=false;
        if(parseInt(a[i].querySelector('em').textContent,10)>=38)young=false;
      }
      return {n:a.length,ok:ok,young:young};
    }
    var m=chk();
    pickGender('女');
    var f=chk();
    var on=document.querySelectorAll('.ppick.on').length;
    return {male:m.n,female:f.n,pathOk:m.ok&&f.ok,young:m.young&&f.young,on:on};})()`);
  rec("入局第四步选像：男 11 张 / 女 11 张 / 全是青年档 / 默认选中 1 张", pk.male === 11 && pk.female === 11 && pk.pathOk === true && pk.young === true && pk.on === 1, j(pk));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter(function (r) { return r.ok; }).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
