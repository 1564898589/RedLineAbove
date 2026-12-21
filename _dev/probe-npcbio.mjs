// 一般 NPC 生年档案（0.92.3）：出生/求学/首任一次落定，详档与时间线都读这一份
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

  /* A. 生年档案全员齐全：出生年、各段校名与起止、毕业年、首任年，链首链尾接得上 */
  const a = await page.eval(`(function(){
    var P=HX.npcLife, now=absYear(), list=G.world.npcs.filter(function(n){return n&&!n.biz;}).slice(0,240);
    var bad=[],n=0;
    list.forEach(function(x){
      var b=P.bioOf(x,G);
      if(!b){bad.push([x.id,"none"]);return;}
      n++;
      if(!b.b||b.b>now)bad.push([x.id,"b"]);
      if(!(b.sch&&b.sch.length)){bad.push([x.id,"sch0"]);return;}
      var s=b.sch;
      if(s[0].y0!==b.b+6)bad.push([x.id,"start",s[0].y0,b.b]);
      for(var i=1;i<s.length;i++)if(s[i].y0!==s[i-1].y1)bad.push([x.id,"gap",i]);
      if(s[s.length-1].y1!==b.grad)bad.push([x.id,"grad"]);
      s.forEach(function(e){if(!e.n||!e.k||e.y1<=e.y0)bad.push([x.id,"seg",e.k]);});
      if(!(b.first&&b.first.y>=b.grad))bad.push([x.id,"first"]);
      if(b.first.y<b.b+16)bad.push([x.id,"early",b.first.y-b.b]);
      if(x.life&&x.life.b&&x.life.b!==b.b)bad.push([x.id,"lifeb"]);
      if(b.b<now-14&&s[s.length-1].y1>now-1)bad.push([x.id,"future"]);
    });
    return {n:n,bad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("BIO 全员生年档案齐全：出生年/求学各段/毕业年/首任年，链首 b+6、段段相接、毕业即末段", a.n > 100 && a.badN === 0, a);

  /* B. 上学那一段的履历细节：校名进单位、职责写学段、详档带上起止年 */
  const b = await page.eval(`(function(){
    var P=HX.npcLife, list=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;}).slice(0,80);
    var bad=[],hit=0;
    list.forEach(function(x){
      var l=P.ensure(x,G), bio=P.bioOf(x,G);
      var row=l.s.filter(function(r){return r[1]==="school";})[0];
      var d=row?P.detailOf(x,row):null;
      if(!row||!d)return;
      hit++;
      var last=bio.sch[bio.sch.length-1];
      if(d.unit!==last.n)bad.push([x.id,"unit",d.unit,last.n]);
      if(String(d.duty).indexOf("读满")<0)bad.push([x.id,"duty"]);
      if(d.y0!==row[0])bad.push([x.id,"y0"]);
      var h=P.dossierHtml(x,G);
      if(h.indexOf("读满")>=0&&h.indexOf(last.n)<0)bad.push([x.id,"html"]);
    });
    return {hit:hit,bad:bad.slice(0,6),badN:bad.length};
  })()`);
  ok("BIO 上学段的细节落到具体学校：单位=校名、职责写学段、详档行里校名与起止年同现", b.hit > 50 && b.badN === 0, b);

  /* C. 反复归档、存读档往返、删档重建，生年档案与履历逐字相同 */
  const c = await page.eval(`(function(){
    var P=HX.npcLife, x=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;})[0];
    P.ensure(x,G);
    var b1=JSON.stringify(P.bioOf(x,G));
    P.ensure(x,G); P.ensure(x,G);
    var b2=JSON.stringify(P.bioOf(x,G));
    var clone=JSON.parse(JSON.stringify(x));
    var b3=JSON.stringify(P.bioOf(clone,G));
    var s1=JSON.stringify(P.stages(x,G));
    x.life=null; x.bio=null;
    P.ensure(x,G);
    var s2=JSON.stringify(P.stages(x,G));
    var b4=JSON.stringify(P.bioOf(x,G));
    return {same12:b1===b2,clone:b1===b3,rebuild:b1===b4,stages:s1===s2,plain:b2.indexOf("function")<0,
      b:b1.slice(0,120)};
  })()`);
  ok("BIO 反复归档/存读档/删档重建结果逐字相同，随档为纯 JSON", c.same12 && c.clone && c.rebuild && c.stages && c.plain, c);

  /* D. 人生时间线：出生与求学两行按档案年份落在该在的地方 */
  const d = await page.eval(`(function(){
    var x=G.world.npcs.filter(function(n){return n&&n.alive&&!n.biz;})[0];
    HX.npcLife.ensure(x,G);
    var rows=npcLifeRows(x);
    var born=rows.filter(function(r){return r.k==="出生";})[0];
    var sch=rows.filter(function(r){return r.k==="求学";})[0];
    var bio=HX.npcLife.bioOf(x,G), last=bio.sch[bio.sch.length-1];
    return {bornOk:!!born&&born.y===bio.b&&String(born.t).indexOf("出生")>=0,
      schOk:!!sch&&sch.y===last.y1&&String(sch.t).indexOf("读满")>=0&&String(sch.t).indexOf(last.n)>=0,
      born:born,sch:sch};
  })()`);
  ok("BIO 人物时间线新增出生/求学两行，年份与文字都取自档案", d.bornOk && d.schOk, d);

  /* E. 不引入履历时序硬伤 */
  const v = await page.eval(`(function(){
    var P=HX.npcLife, codes={},bad=[];
    G.world.npcs.filter(function(n){return n&&!n.biz;}).slice(0,120).forEach(function(n){
      P.ensure(n,G);
      P.validate(n,G).forEach(function(x){
        codes[x]=(codes[x]||0)+1;
        if(x==="school-age"||x==="work-age"||x==="born-order"||x==="future"||x==="order"||x==="span")bad.push(n.id+":"+x);
      });
    });
    return {codes:codes,badN:bad.length,bad:bad.slice(0,6)};
  })()`);
  ok("BIO 生年档案不引入入学/入职年龄段、出生序、倒挂与越界硬伤", v.badN === 0, v);

  /* F. 详档真实渲染：求学行带校名与「YYYY—YYYY年」，桌面不横向溢出 */
  const ui = await page.eval(`(function(){
    var lead=(G.leadership||[]).filter(function(x){return x.npc&&x.npc.alive;})[0];
    var id=lead?lead.npc.id:G.world.npcs[0].id;
    G.screen=null;G.personView=id;render();
    return {id:id};
  })()`);
  await page.waitFor("document.querySelector('.v9-dossier')");
  await sleep(350);
  const uz = await page.eval(`(function(){
    var life=document.querySelector('.v9-life');
    var li=null;
    document.querySelectorAll('.v9-life-list li').forEach(function(x){if(!li&&x.querySelector('.k-school'))li=x;});
    var t=life?life.textContent:"";
    return {hasLife:!!life,schoolTxt:li?li.textContent:"",
      ranges:(t.match(/\\d{4}—\\d{4}年/g)||[]).length,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  ok("UI 详档求学行：校名 · 读满说辞 · 起止年，桌面无横向溢出",
    uz.hasLife && /读满/.test(uz.schoolTxt) && uz.ranges >= 1 && uz.sw <= uz.iw + 1, uz);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const m = await page.eval(`(function(){
    var li=null;
    document.querySelectorAll('.v9-life-list li').forEach(function(x){if(!li&&x.querySelector('.k-school'))li=x;});
    return {school:!!li,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  ok("UI390 窄屏求学行仍在且不横向溢出", m.school && m.sw <= m.iw + 1, m);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}