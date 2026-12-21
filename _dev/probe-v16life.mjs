// V16-3 履历与传记：每段任职的细节（单位/月份/层级/职责/去留）、任期跨度、validate、v2 存档升级
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  /* A. 每段实职都带细节；字段齐全、月份合法、来源可辨 */
  const a = await page.eval(`(function(){
    var P=HX.npcLife, list=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;}).slice(0,60);
    var bad=[], rows=0, withD=0, srcs={}, natures={};
    list.forEach(function(n){
      var l=P.ensure(n,G); if(!l)return;
      l.s.forEach(function(x){
        if(x[1]!=="post"&&x[1]!=="work"&&x[1]!=="school")return;
        rows++; var d=P.detailOf(n,x);
        if(!d){bad.push(n.id+":"+x[1]+"@"+x[0]+" no detail");return;}
        withD++; srcs[d.src]=(srcs[d.src]||0)+1; if(d.nature)natures[d.nature]=(natures[d.nature]||0)+1;
        if(typeof d.unit!=="string"||!d.unit)bad.push(n.id+" unit");
        if(!(d.m0>=1&&d.m0<=12))bad.push(n.id+" m0="+d.m0);
        if(typeof d.level!=="number")bad.push(n.id+" level");
        if(!d.duty)bad.push(n.id+" duty");
        if(!d.reason)bad.push(n.id+" reason");
        if(d.y0!==x[0])bad.push(n.id+" y0");
        if(d.y1<d.y0)bad.push(n.id+" y1<y0");
      });
    });
    return {npc:list.length,rows:rows,withD:withD,srcs:srcs,natures:natures,bad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("每段上学/入职/提任都带履历细节，字段齐全（单位/月份/层级/职责/去留/来源）",
    a.rows > 0 && a.withD === a.rows && a.badN === 0, a);

  /* B. 任期跨度：下一段实职的前一年为止，末段不越当下 */
  const b = await page.eval(`(function(){
    var P=HX.npcLife, now=absYear(), pick=null;
    var list=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;});
    for(var i=0;i<list.length;i++){
      var l=P.ensure(list[i],G);
      var ten=(l.s||[]).filter(function(x){return P.detailOf(list[i],x)&&x[1]!=="school";});
      if(ten.length>=3){pick=list[i];break;}
    }
    if(!pick)return {err:"no multi-post npc"};
    var l=P.ensure(pick,G), s=l.s, rows=[], bad=[];
    for(var j=0;j<s.length;j++){
      var d=P.detailOf(pick,s[j]); if(!d)continue;
      rows.push([s[j][0],s[j][1],d.y0,d.y1]);
      if(d.y1>now)bad.push("over now");
      var nxt=null;
      for(var k=j+1;k<s.length;k++){if(s[k][1]!=="sick"&&s[k][1]!=="probe"&&s[k][1]!=="retire"&&s[k][1]!=="dead"&&s[k][1]!=="gone"){nxt=s[k];break;}}
      if(nxt&&nxt[0]>s[j][0]&&d.y1!==nxt[0]-1)bad.push("span "+s[j][0]+"->"+d.y1+" next "+nxt[0]);
    }
    var appt=null; for(var q=s.length-1;q>=0;q--){if(s[q][1]==="post"){appt=s[q][0];break;}}
    return {name:pick.name,now:now,rows:rows.slice(-8),bad:bad.slice(0,5),appt:appt,last:s[s.length-1][0]};
  })()`);
  ok("任期跨度与后续节点对齐：每段到下一条实职的前一年，任何一段都不越过当下",
    !b.err && b.bad.length === 0, b);

  /* C. validate：常规人口不报时间硬伤（未来/倒挂/故后有职/跨度越界） */
  const c = await page.eval(`(function(){
    var P=HX.npcLife, codes={}, bad=[];
    G.world.npcs.filter(function(n){return n&&!n.biz;}).slice(0,120).forEach(function(n){
      var v=P.validate(n,G);
      v.forEach(function(x){codes[x]=(codes[x]||0)+1;});
      v.forEach(function(x){if(x==="future"||x==="order"||x==="post-after-dead"||x==="span")bad.push(n.id+":"+x);});
    });
    return {codes:codes,hard:bad.slice(0,6),hardN:bad.length,hasFn:typeof P.validate==="function"};
  })()`);
  ok("validate 落到 API 上，常规人口的履历不报时间硬伤（future/order/post-after-dead/span）",
    c.hasFn === true && c.hardN === 0, c);

  /* D. 旧四元组兼容：出生行仍是籍贯、任职行仍是职务原文、条数不缩水、早年在 2000 前 */
  const d = await page.eval(`(function(){
    var P=HX.npcLife, list=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;});
    var bad=[], pre2000=0, tot=0, minN=99;
    list.slice(0,80).forEach(function(n){
      var l=P.ensure(n,G); if(!l||!l.s.length)return;
      var born=l.s.filter(function(x){return x[1]==="born";})[0];
      var home=n.home||n.place||"乡里";
      if(!born||born[2]!==home)bad.push(n.id+" born");
      var lastPost=null; l.s.forEach(function(x){if(x[1]==="post")lastPost=x;});
      if(lastPost&&n.title&&lastPost[2]!==n.title)bad.push(n.id+" post="+lastPost[2]+"!="+n.title);
      if(l.s.length<4)bad.push(n.id+" short "+l.s.length);
      if(l.s.length<minN)minN=l.s.length;
      l.s.forEach(function(x){tot++; if(x[0]<2000)pre2000++;});
    });
    return {bad:bad.slice(0,6),badN:bad.length,minN:minN,pre2000:pre2000,tot:tot,ratio:(pre2000/Math.max(1,tot)).toFixed(2)};
  })()`);
  ok("旧约定不破：出生行=籍贯原文、任职行=当前职务原文、每人不少于 4 条、2000 年前节点占多数",
    d.badN === 0 && d.minN >= 4 && +d.ratio >= 0.55, d);

  /* E. 旧 v2 存档升级：去掉细节、版本回退，ensure 后重建为 v3 且细节齐全 */
  const e = await page.eval(`(function(){
    var P=HX.npcLife;
    var n=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz;})[0];
    var l=P.ensure(n,G);
    l.s.forEach(function(x){delete x[4];});
    l.v=2;
    var again=P.ensure(n,G);
    var rows=0,withD=0,flag=0;
    again.s.forEach(function(x){
      if(x[1]==="post"||x[1]==="work"||x[1]==="school"){rows++;if(P.detailOf(n,x))withD++;}
      if(x[4]===1)flag++;
    });
    var raw=JSON.parse(JSON.stringify(again));
    var d0=again.s.filter(function(x){return x[1]==="post";})[0];
    return {v:again.v,rows:rows,withD:withD,flag:flag,plain:JSON.stringify(raw).indexOf("function")<0,
      size:JSON.stringify(again).length,src:d0?P.detailOf(n,d0).src:null};
  })()`);
  ok("旧 v2 履历读进来自动重建为 v4，细节补齐且随存档仍是纯 JSON",
    e.v === 4 && e.rows > 0 && e.withD === e.rows && e.flag >= 1 && e.plain === true && e.size < 1200, e);

  /* F. 传记卡上多一行细节；原有路径行数不变 */
  const f = await page.eval(`(function(){
    var P=HX.npcLife;
    var n=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz;})[0];
    P.ensure(n,G);
    var h=P.dossierHtml(n,G);
    return {meta:(h.match(/v9-life-meta/g)||[]).length,li:(h.match(/<li>/g)||[]).length,
      hasUnit:/任至|到任|轮岗|按序提任|据现职推定/.test(h), len:h.length};
  })()`);
  ok("传记卡每段任职下多一行细节（单位 · 职务要点 · 任至年份 · 推定标注），原有条目全在",
    f.meta >= 1 && f.li >= 5 && f.hasUnit === true, f);

  /* G. lightFix：越界的年份拉回当下，不报 future */
  const g = await page.eval(`(function(){
    var P=HX.npcLife;
    var n=G.world.npcs.filter(function(x){return x&&x.alive&&!x.biz&&x.terms&&x.terms.length;})[0];
    if(!n)return {err:"no npc"};
    P.ensure(n,G);
    var now=absYear();
    n.life.s.push([now+5,"post","越界测试",1,{y0:now+5,y1:now+5,m0:0,unit:"x",dept:"",place:"",provK:"",title:"越界测试",level:1,nature:"转",duty:"x",result:"x",reason:"x",src:"fact"}]);
    n.life.s.sort(function(a,b){return a[0]-b[0];});
    var before=P.validate(n,G).indexOf("future")>=0;
    P.ensure(n,G);
    var after=P.validate(n,G).indexOf("future")<0;
    return {before:before,after:after};
  })()`);
  ok("越界年份由 lightFix 拉回当下，validate 的 future 码随之消失", !g.err && g.before === true && g.after === true, g);

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}