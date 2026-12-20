// NPC 全生命周期与真实履历（0.30.0）：生/学/工/任前史、四代样本、最高领导人任命年、详档「一生履历」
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar .nb')");
  await sleep(300);

  const r = await page.eval(`(function(){
    var L=HX.npcLife, now=G.startYear+G.year-1, npcs=G.world.npcs;
    var st=L.selfTest(G), bad=[], tally={n:0,pre2000:0};
    npcs.forEach(function(n){
      var arr=L.stages(n,G), b=n.life?n.life.b:0;
      if(!b||b>now){bad.push([n.id,'born']);return;}
      var sch=arr.filter(function(x){return x[1]==='school';})[0];
      var work=arr.filter(function(x){return x[1]==='work';})[0];
      if(!sch)bad.push([n.id,'noschool']);
      else{var ea=sch[0]-b;if(ea<16||ea>28)bad.push([n.id,'eduAge',ea]);}
      if(!work)bad.push([n.id,'nowork']);
      else{
        var wa=work[0]-b;if(wa<16||wa>34)bad.push([n.id,'workAge',wa]);
        if(work[0]===now&&b<now-25)bad.push([n.id,'workNow',b]);
        if(work[0]<2000)tally.pre2000++;
      }
      for(var i=1;i<arr.length;i++)if(arr[i][0]<arr[i-1][0])bad.push([n.id,'mono']);
      var posts=arr.filter(function(x){return x[1]==='post';});
      if((n.tier==='prov'||n.tier==='nation'||n.tier==='state')&&n.age>=44&&posts.length<3)bad.push([n.id,'fewposts',n.tier,posts.length]);
      tally.n++;
    });
    var bands={};
    npcs.forEach(function(n){
      if(n.close||n.status!=='active'||!n.life)return;
      var a=now-n.life.b;
      var k=a<35?'b20':a<50?'b40':a<58?'b50':'b60';
      if(!bands[k]){var arr=L.stages(n,G);bands[k]={name:n.name,age:a,tier:n.tier,title:n.title,stages:arr.length,born:arr[0],work:arr.filter(function(x){return x[1]==='work';})[0],last:arr[arr.length-1]};}
    });
    var lead=null;
    (G.leadership||[]).forEach(function(x){
      if(lead||!x.npc||!x.npc.alive)return;
      var p=x.npc, arr=L.stages(p,G), t0=(p.terms||[])[0]||{};
      var apptAbs=G.startYear+(t0.y==null?1:t0.y)-1;
      var lastPost=arr.filter(function(y){return y[1]==='post';}).slice(-1)[0]||[];
      lead={post:x.post,name:p.name,age:now-p.life.b,born:p.life.b,t0:t0,apptAbs:apptAbs,
        lastPostYear:lastPost[0],lastPostTxt:lastPost[2],stages:arr.length,
        span:lastPost[0]-p.life.b,no2000Work:arr.filter(function(y){return y[1]==='work';})[0][0]!==now};
    });
    return {st:{ok:st.ok,checked:st.checked,withLife:st.withLife},bad:bad.slice(0,10),badN:bad.length,n:npcs.length,pre2000:tally.pre2000,bands:bands,lead:lead};
  })()`);
  chk("LIFE 全员生/学/工节点齐全、入学与参加工作在实龄内、年份单调", r.st.ok && r.badN === 0, { bad: r.bad, N: r.n });
  chk("LIFE 开局前入职场者占多数（历史不从 2000 年开始）", r.pre2000 >= Math.floor(r.n * 0.55), { pre2000: r.pre2000, N: r.n });
  chk("LIFE 四代样本（20s基层/40s中层/50s地方/60s高层）均有完整前史", Object.keys(r.bands).length === 4 && Object.keys(r.bands).every(k => r.bands[k].stages >= 4), r.bands);
  chk("LIFE 最高领导人：履历跨数十年、任命年与 terms 同源、不是 2000 年参加工作",
    !!r.lead && r.lead.span >= 20 && r.lead.apptAbs === r.lead.lastPostYear && r.lead.apptAbs < 2000 && r.lead.no2000Work, r.lead);

  const mv = await page.eval(`(function(){
    var L=HX.npcLife;
    var p=G.world.npcs.filter(function(x){return x.tier==='county'&&x.alive&&x.status==='active'&&!x.close;})[0];
    var n0=L.stages(p,G).length;
    window.npcMoveUp(p,{chance:function(){return true;},pick:function(a){return a[0];},range:function(a){return a;}},[]);
    var ss=L.stages(p,G);
    return {n0:n0,n1:ss.length,last:ss[ss.length-1],title:p.title,txtOK:ss[ss.length-1][2]===p.title};
  })()`);
  chk("LIFE 真升迁当场写入履历（末条为 post 且与现职同名）", mv.n1 === mv.n0 + 1 && mv.last[1] === "post" && mv.txtOK, mv);

  const ui = await page.eval(`(function(){
    var lead=(G.leadership||[]).filter(function(x){return x.npc&&x.npc.alive;})[0];
    var id=lead?lead.npc.id:G.world.npcs[0].id;
    G.screen=null;G.personView=id;render();
    return {id:id};
  })()`);
  await page.waitFor("document.querySelector('.v9-dossier')");
  await sleep(350);
  await page.eval("(function(){var l=document.querySelector('.v9-life');if(l&&l.scrollIntoView)l.scrollIntoView({block:'center'});return true;})()");
  await sleep(250);
  const dz = await page.eval(`(function(){
    var d=document.querySelector('.v9-dossier');
    var life=document.querySelector('.v9-life');
    var dzWrap=life?life.closest('.dz'):document.querySelector('.dz');
    var lis=document.querySelectorAll('.v9-life-list li');
    var t=dzWrap?dzWrap.textContent:(d?d.textContent:'');
    var lt=life?life.textContent.slice(0,160):'';
    var lifeInDz=!!(life&&life.closest('.dz'));
    var h4=life?life.querySelector('h4'):null;
    return {has:!!d,life:!!life,lis:lis.length,inv:!!(d&&d.closest('.dz')),
      span:t.indexOf('一生履历')>=0&&/\\d{4}年生/.test(t),
      noStale:t.indexOf('2000年，参加工作')<0||t.indexOf('195')>=0,
      len:t.length,tail:t.slice(-260),dzn:document.querySelectorAll('.dz').length,dzSame:dzWrap===d.parentElement,lt:lt,lifeInDz:lifeInDz,h4:h4?h4.textContent:'',sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("DOSSIER 详档含「一生履历」时间线（≥5 条、年份+生年摘要）", dz.has && dz.life && dz.lis >= 5 && dz.inv && dz.span && dz.len > 300, dz);
  chk("DOSSIER 桌面 1600 无横向溢出", dz.sw <= dz.iw + 1, { sw: dz.sw, iw: dz.iw });
  await page.shot("_dev/shots/npclife-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const m = await page.eval(`(function(){
    var d=document.querySelector('.v9-dossier');
    return {has:!!d,lis:document.querySelectorAll('.v9-life-list li').length,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("DOSSIER 390 窄屏仍渲染履历且无横向溢出", m.has && m.lis >= 5 && m.sw <= m.iw + 1, m);
  await page.shot("_dev/shots/npclife-390.png");

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("NPCLIFE FAILED " + bad) : "NPCLIFE ALL OK");
  return true;
}