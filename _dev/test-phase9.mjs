// 阶段9：人物肖像系统验收（ID 绑定 / 刷新与读档稳定 / 状态与年龄变化 / 全界面同源 / 体积）
const BASE = "http://127.0.0.1:8766/index.html";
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
  /* 每帧渲染的渐变/裁剪 id 带自增后缀（同一页多张图不能撞 id）；
     比"换没换脸"要先把这层运行期 id 归一化，再逐字节比。 */
  function norm(s){var p=String(s||"").split("hxp");
    for(var i=1;i<p.length;i++)p[i]=p[i].replace(/^[0-9a-z]+/,"UID");
    return p.join("hxp");}
  /* 1. 全员出图与体积 */
  var miss=0,total=0,max=0,tmax=0;
  ns.forEach(function(n){var s="";try{s=raw(n);}catch(e){s="";}
    if(!s||s.indexOf("<svg")<0)miss++;
    total+=s.length;if(s.length>max){max=s.length;tmax=n.id;}});
  out.draw={n:ns.length,miss:miss,avg:Math.round(total/ns.length),max:max,maxId:tmax};
  /* 2. 同 ID 两次渲染逐字节一致 */
  var a=ns[3],b=ns[7];
  out.stable={a:(norm(raw(a))===norm(raw(a))),b:(norm(raw(b))===norm(raw(b)))};
  out.sampleIds=[a.id,b.id];
  /* 3. 状态差异（同一身份只换 status） */
  var base={id:a.id,name:a.name,gender:a.gender,age:a.age,trait:a.trait,title:a.title,health:a.health};
  function withStatus(st){var x=JSON.parse(JSON.stringify(base));x.status=st;return raw(x);}
  var sv={active:withStatus('active'),investigate:withStatus('investigate'),
    removed:withStatus('removed'),retire:withStatus('retire')};
  out.status={invDiff:sv.active!==sv.investigate,remDiff:sv.active!==sv.removed,retDiff:sv.active!==sv.retire};
  /* 4. 年龄老化（同一 ID 只换年龄；老化字段不入缓存） */
  function withAge(ag){var x=JSON.parse(JSON.stringify(base));x.age=ag;return raw(x);}
  out.age={diff:withAge(30)!==withAge(65)};
  /* 5. 档案卡画像与目录小头像同源：把档案卡里的 svg 取出来与小头像 raw 比 */
  var n2=ns[5];
  var html="";
  try{G.personView=n2.id;html=personMenuHtml();}catch(e){html="E:"+e.message;}
  function svgOf(s){var i=s.indexOf("<svg"),k=s.indexOf("</svg>");
    return (i>=0&&k>i)?s.slice(i,k+6):"";}
  var dsvg=svgOf(html),rsvg=svgOf(raw(n2));
  try{G.personView=null;}catch(e){}
  var na=norm(dsvg),nb=norm(rsvg),p=0;
  while(p<na.length&&p<nb.length&&na[p]===nb[p])p++;
  out.sameSrc={has:!!dsvg&&!!rsvg,equal:na===nb,la:na.length,lb:nb.length,at:p,
    ca:na.slice(Math.max(0,p-60),p+60),cb:nb.slice(Math.max(0,p-60),p+60)};
  /* 6. 玩家官方肖像：职级不同图不同，且随年龄变化 */
  function official(rank,age){var s="";try{s=officialPortraitHtml(rank,{age:age,raw:true});}catch(e){s="";}return s;}
  var o0=official(0,G.age),o8=official(8,G.age);
  out.official={has0:!!o0,has8:!!o8,rankDiff:o0!==o8,
    ageDiff:official(4,30)!==official(4,62)};
  /* 7. 肖像缓存已落档：profileOf 写进 G.hxPortraitProfiles */
  out.cache={size:Object.keys(G.hxPortraitProfiles||{}).length};
  return out;})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const boot = await page.eval(BOOT);
  const A = await page.eval(AUDIT);

  rec("全体 NPC 都能出肖像（无空白/异常）", A.draw.miss === 0 && A.draw.avg > 1000,
    j(A.draw));
  rec("同一 ID 刷新重绘逐字节一致", A.stable.a === true && A.stable.b === true, j(A.stable));
  rec("状态各有其形（在任/核查/查处/退休至少三档不同）",
    (A.status.invDiff ? 1 : 0) + (A.status.remDiff ? 1 : 0) + (A.status.retDiff ? 1 : 0) >= 2, j(A.status));
  rec("年龄老化可见（30 岁 vs 65 岁不同）", A.age.diff === true, j(A.age));
  rec("档案卡画像与名录小头像同源", A.sameSrc.has && A.sameSrc.equal, j(A.sameSrc));
  rec("玩家官方肖像随职级/年龄变化", A.official.has0 && A.official.has8 && A.official.rankDiff && A.official.ageDiff,
    j(A.official));
  rec("肖像参数已落档（按 ID 缓存）", A.cache.size >= 10, j(A.cache));

  // ---------- 读档后仍逐字节一致 ----------
  const after = await page.eval(`(function(){
    var n=findNpc(${j(A.sampleIds[0])});
    function norm(s){var p=String(s||"").split("hxp");
    for(var i=1;i<p.length;i++)p[i]=p[i].replace(/^[0-9a-z]+/,"UID");
    return p.join("hxp");}
    var s1=npcPortraitHtml(n,{raw:true});
    save();G=null;continueGame();
    var n2=findNpc(${j(A.sampleIds[0])});
    var s2=npcPortraitHtml(n2,{raw:true});
    var p=npcPortraitHtml(findNpc(${j(A.sampleIds[1])}),{raw:true});
    return {same:(norm(s1)===norm(s2)),len:s1.length,has:!!s2&&s2.indexOf('<svg')>=0,b:!!p};})()`);
  rec("读档（save→清内存→continueGame）后同 ID 肖像不变", after.same === true && after.has === true, j(after));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter(function (r) { return r.ok; }).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
