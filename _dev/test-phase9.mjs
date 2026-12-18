// 阶段9：人物肖像系统验收（V9 图像库版：ID 绑定 / 稳定 / 性别年龄 / 同源 / 选像 / 落档）
const BASE = "http://127.0.0.1:8766/index.html";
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
  var ns=G.world.npcs, out={};
  function raw(n){return npcPortraitHtml(n,{raw:true});}
  function srcOf(s){var m=/portraits\\/([mf]\\d\\d)\\.jpg/.exec(s||"");return m?m[1]:null;}
  /* 1. 全员出图：有 img、路径在库内、性别吻合 */
  var total=ns.length, loaded=[], bad=[], genderMismatch=[];
  ns.forEach(function(n){
    var s="", id=null;
    try{s=raw(n);id=srcOf(s);}catch(e){}
    var g=(n.gender||(n.female?"女":"男"))==="女"?"f":"m";
    if(!id||s.indexOf("<img")<0)bad.push(n.id);
    else{loaded.push(id);if(id.charAt(0)!==g)genderMismatch.push({id:n.id,g:g,p:id});}
  });
  out.draw={n:total,ok:loaded.length,bad:bad.slice(0,5),genderMismatch:genderMismatch.slice(0,5),
    lib:CACHE_LIB_SYNC()};
  /* 2. 同一 ID 两次渲染一致 + 缓存命中 */
  var a=ns[3],b=ns[7];
  out.stable={a:(raw(a)===raw(a)),b:(raw(b)===raw(b))};
  out.sampleIds=[a.id,b.id];
  /* 3. 性别 + 年龄桶：同性别不同年龄落到不同张（取“差足够大”的一对） */
  function idOf(g,age,salt){
    var n={id:salt,name:salt,gender:g,age:age,title:'科员'};
    return HX.portraits.profileOfNpc(n);
  }
  out.age={young:idOf('男',26,'t-young'),old:idOf('男',68,'t-old'),
    diff:idOf('男',26,'t-young')!==idOf('男',68,'t-old'),
    fYoung:idOf('女',26,'t-f-young'),fOld:idOf('女',68,'t-f-old')};
  out.age.fDiff=out.age.fYoung!==out.age.fOld;
  /* 4. 档案卡画像与名录小头像同源 */
  var n2=ns[5];
  var html="";
  try{G.personView=n2.id;html=personMenuHtml();}catch(e){html="E:"+e.message;}
  try{G.personView=null;}catch(e){}
  var did=srcOf(html), rid=srcOf(raw(n2));
  out.sameSrc={has:!!did&&!!rid,equal:did===rid,did:did,rid:rid};
  /* 5. 玩家官方肖像：同 rank 用玩家选的那张；不同职级标题/身份不同 */
  var o0=officialPortraitHtml(0,{raw:true}), o8=officialPortraitHtml(8,{raw:true});
  out.official={src0:srcOf(o0),src8:srcOf(o8),has0:!!srcOf(o0),has8:!!srcOf(o8)};
  /* 6. 肖像缓存已落档 */
  out.cache={size:Object.keys(G.hxPortraitProfiles||{}).length};
  return out;})()`;

const CACHE_LIB_SYNC = `(function(){
  var lib=HX.portraits.LIB, onDisk=ASSET_FILES;
  return lib.filter(function(x){return onDisk.indexOf(x.id)<0;}).length===0;
})()`;

export default async function (page) {
  const dir = path.resolve("portraits");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[mf]\d\d\.jpg$/.test(f)).map((f) => f.replace(/\.jpg$/, "")) : [];
  const lib = ["m01","m02","m03","m04","m05","m06","m07","m08","m09","m10","f01","f02","f03","f04","f05","f06","f07","f08","f09","f10"];
  rec("肖像图库 20 张齐备（m01–m10 / f01–f10）", lib.every((x) => files.indexOf(x) >= 0), j({ have: files.length, missing: lib.filter((x) => files.indexOf(x) < 0) }));

  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.__AF=" + j(files) + ";return true;})()");
  await page.eval("(function(){window.ASSET_FILES=window.__AF;CACHE_LIB_SYNC=function(){return HX.portraits.LIB.filter(function(x){return ASSET_FILES.indexOf(x.id)<0;}).length===0;};return true;})()");
  await page.eval(BOOT.replace("window.confirm=function(){return true;};", "window.confirm=function(){return true;};HX.portraits.pickPor('m05');"));
  const A = await page.eval(AUDIT);

  rec("全体 NPC 都能出肖像（img + 库内 id + 性别吻合）", A.draw.bad.length === 0 && A.draw.genderMismatch.length === 0 && A.draw.ok === A.draw.n, j(A.draw));
  rec("同一 ID 刷新重绘逐字节一致", A.stable.a === true && A.stable.b === true, j(A.stable));
  rec("年龄分层：年轻/年长落到不同肖像（男、女各验）", A.age.diff === true && A.age.fDiff === true, j(A.age));
  rec("档案卡画像与名录小头像同源", A.sameSrc.has && A.sameSrc.equal, j(A.sameSrc));
  rec("玩家官方肖像：玩家所选 m05 用于本人职级肖像", A.official.has0 && A.official.has8 && A.official.src0 === "m05", j(A.official));
  rec("肖像参数已落档（按 ID 缓存）", A.cache.size >= 10, j(A.cache));

  // ---------- 读档后仍一致（NPC + 玩家选像） ----------
  const after = await page.eval(`(function(){
    var n=findNpc(${j(A.sampleIds[0])});
    var s1=npcPortraitHtml(n,{raw:true});
    var p1=HX.portraits.profileOfNpc(n), boss=HX.portraits.profileOfNpc(findNpc(G.npc.boss.wid));
    save();G=null;continueGame();
    var n2=findNpc(${j(A.sampleIds[0])});
    var s2=npcPortraitHtml(n2,{raw:true});
    var img=document.querySelector('.id-head .por-ph img');
    return {same:s1===s2,has:s2.indexOf('<img')>=0,npc:p1===HX.portraits.profileOfNpc(n2),
      boss:boss===HX.portraits.profileOfNpc(findNpc(G.npc.boss.wid)),
      por:G.porPick,src:img?img.getAttribute('src'):null};})()`);
  rec("读档（save→清内存→continueGame）后同 ID 肖像不变", after.same === true && after.has === true && after.npc === true && after.boss === true, j(after));
  rec("读档后玩家选像仍生效（m05）", after.por === "m05" && after.src === "portraits/m05.jpg", j(after));

  // ---------- 旧 SVG 仅在缺图时兜底：主路径不出 svg ----------
  const noSvg = await page.eval(`(function(){
    var s=npcPortraitHtml(findNpc(G.npc.boss.wid),{raw:true});
    var f=npcFaceHtml(findNpc(G.npc.boss.wid));
    return {portraitImg:/<img/.test(s)&&!/<svg/.test(s),faceImg:/<img/.test(f)&&!/<svg/.test(f)};})()`);
  rec("主路径肖像为实拍图库（不再走 SVG 生成）", noSvg.portraitImg && noSvg.faceImg, j(noSvg));

  // ---------- 入局选像：男 10 / 女 10 / 选择落 G ----------
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startStepGo(3);return true;})()");
  const pk = await page.eval(`(function(){
    var male=document.querySelectorAll('.ppick').length;
    pickGender('女');
    var f=document.querySelectorAll('.ppick'), fem=true;
    for(var i=0;i<f.length;i++){if(!/portraits\\/f\\d\\d\\.jpg/.test(f[i].querySelector('img').getAttribute('src')))fem=false;}
    var on=document.querySelectorAll('.ppick.on').length;
    return {male:male,female:f.length,fem:fem,on:on};})()`);
  rec("入局第四步选像：男 10 张 / 女 10 张 / 默认选中 1 张", pk.male === 10 && pk.female === 10 && pk.fem === true && pk.on === 1, j(pk));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter(function (r) { return r.ok; }).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
