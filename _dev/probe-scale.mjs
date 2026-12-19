// 数据尺度探针（REQ：32 省不能只有几家企业）：
// 每省企业名额 8~16 / 全国 300~400；企业规模上下限；营收不超省 GDP 一成；
// 行业结构随省禀赋偏科；企业名不重；省级名册 3 人/省；常驻 NPC ≤900；五年推进名额不塌
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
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
  await page.eval("startGame('county',515007,'P06')");
  await page.waitFor("G && G.juris && G.juris.prov");

  const q = await page.eval(`(function(){
    var rows=G.juris.prov.list.filter(function(e){return !e.isNation;});
    var per=rows.map(function(e){return {n:e.name,k:regionKeyByName(e.name),trait:e.trait,gdp:e.gdp,ne:e.enterprises.length};});
    var total=0, cap=null;
    per.forEach(function(x){total+=x.ne;if(x.k==='P01')cap=x.ne;});
    var lo=per.slice().sort(function(a,b){return a.ne-b.ne;})[0], hi=per.slice().sort(function(a,b){return b.ne-a.ne;})[0];
    return {prov:rows.length,total:total,cap:cap,lo:{n:lo.n,ne:lo.ne},hi:{n:hi.n,ne:hi.ne}};
  })()`);
  console.log("QUOTA", JSON.stringify(q));
  chk("QUOTA 每省 8~16 家 / 全国 300~400", q.prov === 32 && q.lo.ne >= 8 && q.hi.ne <= 16 && q.total >= 300 && q.total <= 400 && q.cap >= 8, q);

  const b = await page.eval(`(function(){
    var rows=G.juris.prov.list.filter(function(e){return !e.isNation;});
    var bad=[],names={},dup=[],mix=[];
    rows.forEach(function(e){
      var seen={},inds={},alive=0;
      e.enterprises.forEach(function(en){
        if(seen[en.name])dup.push(e.name+':'+en.name);
        seen[en.name]=1;
        if(names[en.name])dup.push('全国重复:'+en.name);
        names[en.name]=1;
        if(en.status!=='active')return;
        alive++;inds[en.industry]=(inds[en.industry]||0)+1;
        if(!(en.employees>=30&&en.employees<=4400))bad.push('emp:'+en.employees);
        if(!(en.invest>=300&&en.invest<=23000))bad.push('inv:'+en.invest);
        if(!(en.revenue>=400&&en.revenue<=80000))bad.push('rev:'+en.revenue);
        if(en.revenue>e.gdp*10000*0.10)bad.push('share:'+en.name);
      });
      mix.push({trait:e.trait,alive:alive,inds:inds});
    });
    function share(traits,keys){
      var a=0,b=0;mix.forEach(function(m){if(traits.indexOf(m.trait)<0)return;Object.keys(m.inds).forEach(function(k){b+=m.inds[k];if(keys.indexOf(k)>=0)a+=m.inds[k];});});
      return b?Math.round(a/b*100)/100:0;
    }
    var multi=mix.filter(function(m){return Object.keys(m.inds).length>=2;}).length;
    return {bad:bad.slice(0,6),dup:dup.slice(0,6),multi:multi,n:mix.length,
      coastalHeavy:share(['coastal_mfg','heavy','energy'],['manufacture','energy']),
      tech:share(['tech','metro'],['tech']),
      agri:share(['agri','outflow','transfer'],['agri']),
      mix:mix.slice(0,4)};
  })()`);
  console.log("SHAPE", JSON.stringify(b));
  chk("SHAPE 规模上下限 / 营收≤一成 GDP / 名字唯一", b.bad.length === 0 && b.dup.length === 0, b);
  chk("SHAPE 每省行业≥2 且随禀赋偏科", b.multi === b.n && b.coastalHeavy >= 0.45 && b.tech >= 0.25 && b.agri >= 0.25, { multi: b.multi, n: b.n, ch: b.coastalHeavy, tech: b.tech, agri: b.agri });

  const npc = await page.eval(`(function(){
    var npcs=G.world.npcs||[];
    var rp=npcs.filter(function(x){return x.provK;});
    var byProv={},bad=[];
    rp.forEach(function(x){
      var k=x.provK;byProv[k]=(byProv[k]||0)+1;
      if(!(x.age>=49&&x.age<=59))bad.push('age:'+x.age);
      if(!x.alive||x.status!=='active')bad.push('status');
    });
    var ks=Object.keys(byProv), worst=[];
    ks.forEach(function(k){if(byProv[k]!==3)worst.push(k+':'+byProv[k]);});
    return {total:npcs.length,roster:rp.length,provs:ks.length,worst:worst.slice(0,5),bad:bad.slice(0,4),
      home:rp.filter(function(x){return x.place===WORLD.province;}).length};
  })()`);
  console.log("NPC", JSON.stringify(npc));
  chk("NPC 省级名册 3 人/省 · 常驻≤900", npc.roster >= 90 && npc.provs === 31 && npc.worst.length === 0 && npc.home === 0 && npc.bad.length === 0 && npc.total <= 900, npc);

  const stab = await page.eval(`(function(){
    var yr=G.year, out=[];
    for(var i=0;i<5;i++){
      G.year=yr+i;
      HX.economy.tickYear(G.juris,G.seed,G.year,typeof mulberry32==='function'?mulberry32:null,{});
      var rows=G.juris.prov.list.filter(function(e){return !e.isNation;});
      var al=rows.map(function(e){return e.enterprises.filter(function(x){return x.status==='active';}).length;});
      out.push({y:G.year,lo:Math.min.apply(null,al),hi:Math.max.apply(null,al),tot:al.reduce(function(a,b){return a+b;},0)});
    }
    G.year=yr;
    return out;
  })()`);
  console.log("STAB", JSON.stringify(stab));
  const okStab = stab.every((s) => s.lo >= 6 && s.hi <= 20 && s.tot >= 260 && s.tot <= 520);
  chk("STAB 五年推进名额不塌", okStab, stab);

  console.log("errors", page.errors.length, page.errors.slice(0, 3).join(" | "));
  console.log(bad === 0 ? "SCALE ALL OK" : ("SCALE FAILED " + bad));
  return bad === 0;
}