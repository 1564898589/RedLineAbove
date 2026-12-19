// 阶段10B：界面与动效验收 —— 七类界面真实渲染 + 动画运行/合成属性/帧时序/减少动态
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }
function j(o) { return JSON.stringify(o); }

const BOOT = `(function(){
  window.confirm=function(){return true;};
  localStorage.clear();
  var st={};
  st.create=!!document.querySelector('.start');
  st.homeBtns=document.querySelectorAll('.wstep').length;
  st.startLen=(document.body.innerText||"").length;
  startGame('county',515007,'jianglan');
  G.autoPick=true;G.pace='year';
  var err=null;
  try{simRunYears(3,{persona:"balanced"});}catch(e){err=""+e;}
  G.queue=[];G.screen=null;G.personView=null;
  go('#/game');render();
  st.year=G.year;st.annals=(G.annals||[]).length;st.gz=(G.gazette||[]).length;
  st.err=err;
  return st;})()`;

const SCREENS = `(function(){
  var out={};
  function grab(){
    var t=document.body.innerText||"";
    return {len:t.length,svg:document.querySelectorAll('svg').length,
      img:document.querySelectorAll('img[src^="portraits/"]').length,
      bad:/undefined|NaN|\\[object Object\\]/.test(t),head:t.slice(0,90)};
  }
  function closeAll(){try{closeScreen();}catch(e){}}

  /* 1. 全国地图 + 地区详情 */
  openScreen('map');out.map=grab();
  try{G.mapSel={k:WORLD.home,d:3,city:WORLD.city,county:WORLD.county,town:null};render();}catch(e){}
  out.mapDrill=grab();closeAll();

  /* 2. 干部档案（名录 + 画像） */
  openScreen('dossier');out.dossier=grab();closeAll();

  /* 3. 人物卡与关系 */
  var n=G.world.npcs.filter(function(x){return x.alive&&x.status==='active';})[0];
  openPerson(n.id);render();
  var t=document.body.innerText||"";
  out.person={name:n.name,svg:document.querySelectorAll('svg').length,
    len:t.length,hasRel:/关系|接触|请托|把柄/.test(t),
    hasPor:!!document.querySelector('.dz-por'),
    overlay:!!document.querySelector('.overlay')||!!document.querySelector('.modal')};
  closePerson();

  /* 4. 派系与路线画像卡 */
  var pc="";try{pc=profileCardHtml();}catch(e){pc="E:"+e.message;}
  out.profile={len:pc.length,ok:pc.indexOf('政治画像')>=0&&pc.indexOf('pfchip')>=0,
    ident:(pc.match(/pf-id[^>]*>([^<]+)/)||[])[1]||""};

  /* 5. 财政经济与建设 */
  openScreen('economy');out.econ=grab();closeAll();

  /* 6. 事件剧情演出（真实渲染管线，注入一张最小卡） */
  try{
    queueEvent({id:'ui_probe',text:'（界面验收）一份摆在桌上的材料。',
      choices:[{t:'知道了',fx:{}},{t:'先压着',fx:{}}]});
    render();
    var mt=document.body.innerText||"";
    out.ev={len:mt.length,hasText:mt.indexOf('摆在桌上的材料')>=0,
      choices:document.querySelectorAll('.choice,.modal .btn,button').length,
      overlay:document.querySelectorAll('.modal').length};
  }catch(e){out.ev={err:""+e.message};}
  G.queue=[];render();

  /* 7. 新闻与国家编年史 */
  openScreen('annals');out.annals=grab();
  var at=document.body.innerText||"";
  out.annals.rows=(at.split("年").length-1);closeAll();
  openScreen('gazette');out.gaz=grab();closeAll();

  out.end=G.ended;out.year=G.year;
  return out;})()`;

const KEYFRAMES = `(function(){
  var props={},n=0,names=[];
  for(var i=0;i<document.styleSheets.length;i++){
    var rs=null;try{rs=document.styleSheets[i].cssRules;}catch(e){continue;}
    if(!rs)continue;
    (function walk(list){
      for(var k=0;k<list.length;k++){
        var r=list[k];
        if(r.type===7){ /* CSSKeyframesRule */
          n++;names.push(r.name);
          for(var f=0;f<r.cssRules.length;f++){
            var st=r.cssRules[f].style;
            if(!st)continue;
            for(var p=0;p<st.length;p++)props[st[p]]=(props[st[p]]||0)+1;
          }
        }else if(r.cssRules)walk(r.cssRules);
      }
    })(rs);
  }
  /* 合格的动画属性：合成层（opacity/transform）或只在绘制阶段（box-shadow/filter）。
     会触发布局重算（宽高/边距/位置/字号）的才算不合格。 */
  var bad=Object.keys(props).filter(function(k){
    return /^(width|height|top|left|right|bottom|margin|padding|font-size|line-height|inset|flex)/.test(k);});
  return {n:n,names:names.slice(0,20),props:props,bad:bad};})()`;

const MOTION = `(function(){
  function stats(a){a=a.slice().sort(function(x,y){return x-y;});
    return {n:a.length,med:+a[Math.floor(a.length/2)].toFixed(1),
      p95:+a[Math.min(a.length-1,Math.floor(a.length*0.95))].toFixed(1),
      max:+a[a.length-1].toFixed(1),over34:a.filter(function(x){return x>34;}).length};}
  return new Promise(function(done){
    try{closeScreen();}catch(e){}
    var deltas=[],start=0,last=0,probe=null;
    function step(ts){
      if(!start){start=ts;last=ts;requestAnimationFrame(step);return;}
      deltas.push(ts-last);last=ts;
      if(!probe&&ts-start>=60){
        openScreen('map');
        var el=document.querySelector('.screen');
        var an=el?el.getAnimations():[];
        var a=an[0];
        probe={count:an.length,
          name:(a&&a.animationName)||'',
          dur:(a&&a.effect)?+(a.effect.getTiming().duration||0):0,
          state:(a&&a.playState)||'',
          t:a?+a.currentTime:null};
      }
      if(ts-start<700)requestAnimationFrame(step);
      else{
        var el2=document.querySelector('.screen');
        var an2=el2?el2.getAnimations():[];
        done({frames:stats(deltas),probe:probe,now:an2.length,
          opacity:el2?getComputedStyle(el2).opacity:null,screen:!!el2});
      }
    }
    requestAnimationFrame(step);
  });})()`;

const REDUCED = `(function(){
  return new Promise(function(done){
    try{closeScreen();}catch(e){}
    setTimeout(function(){
      openScreen('map');
      var el=document.querySelector('.screen');
      var an=el?el.getAnimations():[];
      var css=an.filter(function(a){return typeof a.animationName==='string';});
      var op=el?getComputedStyle(el).opacity:null;
      done({count:an.length,css:css.length,opacity:op});
    },40);
  });})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const boot = await page.eval(BOOT);
  rec("开始页与创建入口真实渲染", boot.create === true && boot.homeBtns >= 4 && boot.startLen > 400, j(boot));
  rec("三年真实推进有编年史/邸报", boot.err === null && boot.year >= 3 && boot.annals > 0 && boot.gz > 0,
    j({ year: boot.year, annals: boot.annals, gz: boot.gz, err: boot.err }));

  const S = await page.eval(SCREENS);
  rec("全国地图与地区详情渲染", S.map.svg > 0 && !S.map.bad && S.mapDrill.len > 200 && !S.mapDrill.bad,
    j({ map: S.map, drill: S.mapDrill }));
  rec("干部档案名录与画像成页", (S.dossier.svg + S.dossier.img) >= 5 && S.dossier.img >= 3 && !S.dossier.bad && S.dossier.len > 400, j(S.dossier));
  rec("人物卡：画像+关系+遮罩层", S.person.hasPor && S.person.overlay && S.person.hasRel && S.person.svg > 0,
    j(S.person));
  rec("派系与路线画像卡成页", S.profile.ok && S.profile.len > 300, j(S.profile));
  rec("财政经济与建设成页", S.econ.len > 400 && !S.econ.bad, j(S.econ));
  rec("事件剧情演出弹层真实渲染", S.ev && S.ev.hasText && S.ev.overlay >= 1 && S.ev.choices >= 2, j(S.ev));
  rec("新闻与国家编年史成页", S.annals.len > 300 && S.annals.rows >= 1 && S.gaz.len > 200,
    j({ an: S.annals, gz: S.gaz }));

  const K = await page.eval(KEYFRAMES);
  rec("关键帧只动合成属性（不触发布局）", K.n >= 8 && K.bad.length === 0, j(K));

  const M = await page.eval(MOTION);
  rec("整屏动效真实运行并落到终态", M.screen && M.probe && M.probe.count > 0
    && M.probe.dur > 0 && (M.probe.state === "running" || M.probe.state === "finished")
    && parseFloat(M.opacity) === 1, j(M));
  rec("开屏帧时序在预算内（p95<60ms、无>250ms 卡顿）", M.frames.p95 < 60 && M.frames.max < 250, j(M.frames));

  await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const R = await page.eval(REDUCED);
  await page.send("Emulation.setEmulatedMedia", { features: [] });
  rec("系统开启减少动态效果时动效关闭", R.css === 0 && parseFloat(R.opacity) === 1, j(R));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter((r) => r.ok).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
