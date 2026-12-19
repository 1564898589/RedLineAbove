// 阶段6：地图与建设 —— 在建项目真实落到全国地图与下钻图上
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515151,'jianglan')");
  await page.waitFor("G && G.world && G.world.npcs");

  // ---------- 1. 工地坐标来自实际辖区，不是猜的 ----------
  const site = await page.eval(`(function(){
    /* 科员名下不挂工地：提到副县长（县层副职）再走一次履新当天 */
    G.rank=3;G.tenure=0;
    try{projOnNewPost();}catch(e){}
    if(!G.projects||!G.projects.filter(function(p){return !p.done;}).length){
      try{ensureProjects();}catch(e){}
    }
    var s=projGeoSite(),n=projActiveCount();
    var real=G.projects.filter(function(p){return !p.done;}).length;
    return {k:s&&s.k,city:s&&s.city,county:s&&s.county,town:s&&s.town,n:n,real:real,
      provKey:playerRegionKey(),wCity:WORLD.city,wCounty:WORLD.county,tier:ROLES[G.rank].tier};})()`);
  rec("工地挂在玩家实际辖区", site.k === site.provKey && site.city === site.wCity && site.county === site.wCounty,
    JSON.stringify({ k: site.k, city: site.city, county: site.county, tier: site.tier }));
  rec("在建数与项目账一致", site.n === site.real && site.n > 0, site.n + "/" + site.real);

  // ---------- 2. 全国地图：工地徽标 + 图例 ----------
  const nat = await page.eval(`(function(){
    closeScreen();G.screen='map';G.mapSel=null;render();
    var svg=document.querySelector('.map-svg');
    var badge=svg&&svg.querySelector('.mp-proj');
    var txt=badge&&badge.querySelector('text')?badge.querySelector('text').textContent.trim():"";
    var text=document.body.innerText;
    return {hasSvg:!!svg,hasBadge:!!badge,txt:txt,
      expect:'工地 '+projActiveCount(),
      legend:text.indexOf('工地 · 在建 ')>=0&&text.indexOf(' 处')>=0};})()`);
  rec("全国地图出现工地徽标", nat.hasBadge === true && nat.txt.replace(/\s+/g, " ").trim() === nat.expect,
    JSON.stringify({ txt: nat.txt.trim(), expect: nat.expect }));
  rec("全国地图图例报出在建数", nat.legend === true, "");

  // ---------- 3. 下钻到地市层：徽标压在对应那一格 ----------
  const d1 = await page.eval(`(function(){
    var s=projGeoSite();
    closeScreen();G.screen='map';
    G.mapSel={k:s.k,d:1,city:null,county:null,town:null};render();
    var svg=document.querySelector('.map-svg');
    var badge=svg&&svg.querySelector('.pd-proj');
    var cells=svg?Array.prototype.slice.call(svg.querySelectorAll('.gd-lblg')):[];
    var hit=null;
    cells.forEach(function(c){
      var t=c.querySelector('title');
      if(t&&t.textContent.indexOf(s.city)===0)hit=c;
    });
    return {hasBadge:!!badge,badgeTxt:badge?badge.textContent.trim():"",
      onCity:!!(hit&&hit.querySelector('.pd-proj')),city:s.city,
      legend:document.body.innerText.indexOf('工地 · 在建 ')>=0};})()`);
  rec("地市层工地压在你任职的那一格", d1.hasBadge === true && d1.onCity === true,
    JSON.stringify({ city: d1.city, onCity: d1.onCity }));
  rec("地市层图例同步在建数", d1.legend === true, d1.badgeTxt);

  // ---------- 4. 下钻到县区层：同一口径 ----------
  const d2 = await page.eval(`(function(){
    var s=projGeoSite();
    closeScreen();G.screen='map';
    G.mapSel={k:s.k,d:2,city:s.city,county:null,town:null};render();
    var svg=document.querySelector('.map-svg');
    var badge=svg&&svg.querySelector('.pd-proj');
    var cells=svg?Array.prototype.slice.call(svg.querySelectorAll('.gd-lblg')):[];
    var hit=null;
    cells.forEach(function(c){
      var t=c.querySelector('title');
      if(t&&t.textContent.indexOf(s.county)===0)hit=c;
    });
    return {hasBadge:!!badge,onCounty:!!(hit&&hit.querySelector('.pd-proj')),county:s.county,
      badgeTxt:badge?badge.textContent.trim():""};})()`);
  rec("县区层工地压在你任职的那一格", d2.hasBadge === true && d2.onCounty === true,
    JSON.stringify({ county: d2.county, onCounty: d2.onCounty }));

  // ---------- 5. 竣工一条，图上数字当场减一（同一来源） ----------
  const dec = await page.eval(`(function(){
    var before=projActiveCount();
    var p=G.projects.filter(function(x){return !x.done;})[0];
    if(!p)return {skip:true};
    p.done=true;p.doneYear=G.year;
    closeScreen();G.screen='map';G.mapSel=null;render();
    var svg=document.querySelector('.map-svg');
    var badge=svg&&svg.querySelector('.mp-proj');
    var after=projActiveCount();
    var txt=badge&&badge.querySelector('text')?badge.querySelector('text').textContent.trim():"";
    p.done=false;delete p.doneYear;
    return {before:before,after:after,txt:txt,gone:!badge,expect:'工地 '+after};})()`);
  rec("竣工后徽标数当场减一", dec.skip || (dec.after === dec.before - 1
    && ((dec.after > 0 && dec.txt === dec.expect) || (dec.after === 0 && dec.gone === true))),
    JSON.stringify(dec));

  // ---------- 6. 运行时无控制台异常 ----------
  const errs = await page.eval("(window.__errs||[]).slice(0,3)");
  rec("运行时无控制台异常", !errs || errs.length === 0, JSON.stringify(errs || []));

  const pass = results.filter(function (r) { return r.ok; }).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
