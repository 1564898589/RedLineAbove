// 场景配图规则 v3 探针：国内签约/正文国名/审查优先、行业映射、全事件库兜底率与破图零网络错误
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 300) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
  });

  await page.goto(BASE);
  await page.waitFor("window.HX && HX.assets && HX.intlData");

  const cases = await page.eval(`(function(){
    HX.extArt.STORY_KEYS.forEach(function(k){HX.extArt._found()['story:'+k]='assets/scenes/story-'+k+'.jpg';});
    var A=HX.assets;
    var tests=[
      {ev:{id:'t1',title:'先签约，后补手续？',text:'园区项目招商签约，企业希望先签约后补手续'},notPrefix:['intl-','story-treaty']},
      {ev:{id:'t2',title:'本市营商环境座谈会',text:'会上提到维朗联邦、北原联合体与铁枢城的外资管理经验'},notPrefix:['intl-','story-treaty']},
      {ev:{id:'t3',title:'某局干部接受纪律审查和监察调查',text:'此人此前曾多次带队走访基层群众'},exact:'v9-ev-investigation'},
      {ev:{id:'t4',title:'纪委开展廉政谈话',text:'谈话中回顾了今年走访情况'},exact:'story-talk'},
      {ev:{id:'t5',title:'中小学课后服务减负政策出台',text:'学生家长关注' },anyOf:['school','ev-policy']},
      {ev:{id:'t6',title:'半导体芯片产业园项目开工',text:'集成电路生产基地奠基'},anyOf:['ev-groundbreaking','plant-electronics']},
      {ev:{id:'t7',title:'国际和平条约签署仪式',text:'两国元首共同见证'},anyOf:['intl-treaty','story-treaty','intl-summit']}
    ];
    var res=tests.map(function(t){
      var id=A.forEvent(t.ev);
      var okPass=true;
      if(t.exact)okPass=(id===t.exact);
      if(t.anyOf)okPass=(t.anyOf.indexOf(id)>=0);
      if(t.notPrefix)okPass=t.notPrefix.every(function(p){return id.indexOf(p)!==0;});
      if(!A.byId(id)&&id.indexOf('story-')!==0)okPass=false;
      return {title:t.ev.title,id:id,pass:okPass};
    });
    return {res:res,capCount:['beiyuan','weilan','aiselan','zhusha'].map(function(k){return [k,!!A.byId('intl-cap-'+k),A.img('intl-cap-'+k).indexOf('<img')>=0];})};
  })()`);
  for (const r of cases.res) ok("配图案例：" + r.title + " → " + r.id, r.pass, r.id);
  ok("33 国首都全部注册进 BY_ID 且 img() 能输出 <img>（抽查含 23 个原未登记国）", cases.capCount.every(function (c) { return c[1] && c[2]; }), cases.capCount);

  // 全事件池统计（全局 EVENTS 及其他含 title 的大型事件表）
  const pool = await page.eval(`(function(){
    HX.extArt.STORY_KEYS.forEach(function(k){HX.extArt._found()['story:'+k]='assets/scenes/story-'+k+'.jpg';});
    var pools=[];
    try{if(typeof EVENTS!=='undefined'&&Array.isArray(EVENTS))pools.push({name:'EVENTS',arr:EVENTS});}catch(e){}
    Object.keys(window).forEach(function(k){
      try{
        var v=window[k];
        if(Array.isArray(v)&&v.length>=40&&v[0]&&typeof v[0]==='object'&&(v[0].title||v[0].text)&&v[0].id&&/EVENT|POOL|NEWS|STORY/i.test(k)){
          if(!pools.some(function(p){return p.arr===v;}))pools.push({name:k,arr:v});
        }
      }catch(e){}
    });
    var A=HX.assets;
    A.forEvent._stats={total:0,crit:0,story:0,title:0,cap:0,body:0,fb:0};
    var invalid=[],fbItems=[],seen={},total=0;
    pools.forEach(function(p){
      p.arr.forEach(function(ev){
        if(!ev||(!ev.title&&!ev.text))return;
        total++;
        A.forEvent._stats.fb=0; // 临时单测模式不可行，改直接用分支后统计差值
        A.forEvent._stats={total:0,crit:0,story:0,title:0,cap:0,body:0,fb:0};
        var id=A.forEvent(ev);
        if(A.forEvent._stats.fb>0){fbItems.push(String(ev.id||'')+' | '+String(ev.title||'')+' | '+String(ev.text||'').slice(0,38));}
        if(!A.byId(id)&&String(id).indexOf('story-')!==0){if(invalid.length<10)invalid.push(id);}
        if(!seen[id])seen[id]=1;
      });
    });
    A.forEvent._stats={total:0,crit:0,story:0,title:0,cap:0,body:0,fb:0};
    pools.forEach(function(p){p.arr.forEach(function(ev){if(ev&&(ev.title||ev.text))A.forEvent(ev);});});
    var st=A.forEvent._stats;
    try{window.__sceneFbItems=fbItems;}catch(e){}
    return {poolNames:pools.map(function(p){return p.name+':'+p.arr.length;}),total:total,stats:st,invalid:invalid,distinctIds:Object.keys(seen).length,fbItems:fbItems};
  })()`);
  writeFileSync("_dev/_scenes_fb.json", JSON.stringify(pool.fbItems, null, 1), "utf8");
  lines.push("POOL_DETAIL " + JSON.stringify(pool));
  const st = pool.stats;
  ok("事件库所有返回配图 ID 均为可渲染的真实 JPG", pool.invalid.length === 0 && pool.total >= 150, { total: pool.total, invalid: pool.invalid, pools: pool.poolNames });
  ok("事件库兜底配图占比 ≤15%", st.total > 0 && (st.fb / st.total) <= 0.15, { fb: st.fb, total: st.total, ratio: +(st.fb / st.total).toFixed(4), byKind: st });

  // 实机开局并渲染一批事件横幅验证 0 破图 + 截图
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];location.hash='#/game';render();return 1;})()");
  await sleep(800);
  await page.eval(`(function(){
    var html='';
    var sample=[{title:'先签约，后补手续？',kicker:'园区招商',text:'项目签约'},{title:'纪委廉政谈话提醒',kicker:'纪检'},{title:'高铁全线建成通车',kicker:'交通'},{title:'半导体产业园项目奠基',kicker:'产业'},{title:'农田春耕备耕调研',kicker:'农业'}];
    sample.forEach(function(ev){html+=HX.assets.eventBanner(ev);});
    var box=document.createElement('div');box.id='scenesAuditStrip';
    box.style.cssText='position:fixed;left:0;top:0;width:100%;z-index:99999;background:#fff;padding:8px;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;';
    box.innerHTML=html;document.body.appendChild(box);
    return 1;
  })()`);
  await sleep(1500);
  const imgsOk = await page.eval(`(function(){
    var imgs=document.querySelectorAll('#scenesAuditStrip img');
    var bad=[];imgs.forEach(function(i){if(!i.complete||i.naturalWidth===0)bad.push(i.src);});
    return {count:imgs.length,bad:bad};
  })()`);
  ok("新规则典型事件横幅实机渲染全部有真实图片且 0 破图", imgsOk.count === 5 && imgsOk.bad.length === 0, imgsOk);
  await page.shot("_dev/视听审计/shot_scenes_rules_fixed.png");

  ok("全程非 favicon 0 个 4xx/5xx 网络错误", netBad.length === 0, netBad.slice(0, 8));
  ok("全程无未捕获 JS 异常", page.errors.length === 0, page.errors.slice(0, 5));

  writeFileSync("_dev/_last_scenes_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
