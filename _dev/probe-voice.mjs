// V10.1-T 人物语域与官场行动文本链（HX.voice）探针：十项
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-voice.mjs
// 说明：探针自己读 _dev/_text_patch.js，剥掉 <script> 标签后把源码塞进页面执行，
//       不要求 index.html 已集成这个模块。
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(join(HERE, "_text_patch.js"), "utf8")
  .replace(/^<script[^>]*>/, "")
  .replace(/<\/script>\s*$/, "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.rank=4;G.queue=[];G.lastMeetMo=0;G.energy=100;return true;})()";

/* 页面里造 30 个字段各不相同的 NPC：位子、年纪、廉洁、管的那一摊、企业主、家里人都要有 */
const MKNPC = `(function(){
  window.__VN={};
  G.rel=G.rel||{};
  var sets=[
    {n:5,level:0,tier:"town",title:"副乡长",age:34,probity:0.82,focus:["petition"]},
    {n:4,level:1,tier:"county",title:"县长",age:46,probity:0.66,focus:["finance"]},
    {n:4,level:2,tier:"city",title:"局长",age:50,probity:0.45,focus:["economy"]},
    {n:4,level:3,tier:"prov",title:"副省长",age:57,probity:0.7,focus:["environment"]},
    {n:4,level:0,tier:"town",title:"厂长",age:48,probity:0.4,biz:true,focus:["economy"]},
    {n:3,level:1,tier:"county",title:"家属",age:38,probity:0.9,kin:true},
    {n:6,level:1,tier:"county",title:"旧友",age:42,probity:0.75,focus:["peers"],like:85,trust:70,known:60}
  ];
  var k=0;
  sets.forEach(function(s){
    for(var i=0;i<s.n;i++){
      var id="v"+k; k++;
      var p={id:id,name:"某"+k,level:s.level,tier:s.tier,title:s.title,age:s.age,
        probity:s.probity,focus:s.focus||["competence"],edu:"本科",trait:"求稳务实",
        bg:"基层出身",home:"本地成长",gender:i%2?"女":"男",alive:true,status:"active",biz:!!s.biz,kin:!!s.kin};
      window.__VN[id]=p;
      G.rel[id]={like:(s.like||0)+i,trust:(s.trust===undefined?30:s.trust)+i,fear:2,favor:0,known:(s.known||0)+i};
    }
  });
  return {total:Object.keys(window.__VN).length};
})()`;

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(250);

  const injected = await page.eval(`(function(){
    try{
      window.__HXVOICE_SRC = ${JSON.stringify(SRC)};
      (new Function(window.__HXVOICE_SRC))();
      return !!(window.HX && window.HX.voice);
    }catch(e){ return "ERR:"+e.message; }
  })()`);
  chk("LOAD 模块源码注入页面并挂到 window.HX.voice", injected === true, injected);

  await page.eval(MKNPC);
  await page.eval(`(function(){ window.__V=window.HX.voice; return Object.keys(window.__VN).length; })()`);

  /* 1) 五件套 */
  const api = await page.eval(`(function(){
    var V=window.__V,out={};
    ["profile","say","chain","actHint","selfTest"].forEach(function(k){ out[k]=(typeof V[k]==="function"); });
    return out;
  })()`);
  chk("API 五件套 profile / say / chain / actHint / selfTest 都在",
    !!api && Object.keys(api).every((k) => api[k] === true), api);

  /* 2) 语域覆盖：30 个 NPC 里出现 ≥4 种语域，同一人两次调用一致 */
  const prof = await page.eval(`(function(){
    try{
      var V=window.__V,ids=Object.keys(window.__VN),count={},unstable=[],sample={};
      ids.forEach(function(id){
        var a=V.profile(window.__VN[id]),b=V.profile(window.__VN[id]);
        count[a.reg]=(count[a.reg]||0)+1;
        if(a.reg!==b.reg||a.formality!==b.formality)unstable.push(id);
        if(!sample[a.reg])sample[a.reg]={formality:a.formality,warmth:a.warmth};
      });
      return {n:ids.length,distinct:Object.keys(count).length,count:count,unstable:unstable.slice(0,3),sample:sample};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PROFILE 30 人里出现至少四种语域，同一人两次调用语域与正式度都不变",
    !!prof && !prof.err && prof.n === 30 && prof.distinct >= 4 && prof.unstable.length === 0, prof);

  /* 3) 台词总量与池内无重复 */
  const pool = await page.eval(`(function(){
    try{
      var V=window.__V,st=V.selfTest(),ls=V._lines(),seen={},dup=0;
      ls.forEach(function(s){ if(seen[s])dup++; seen[s]=1; });
      var perReg={}; V._regs().forEach(function(r){ perReg[r]=V._pool(r,"greet").length; });
      return {st:st,total:ls.length,uniq:Object.keys(seen).length,dup:dup,perReg:perReg};
    }catch(e){return {err:e.message};}
  })()`);
  chk("POOL 台词 ≥120 句、池内零重复、自检 dupInPool 为 0、七种语域各有池子",
    !!pool && !pool.err && pool.total >= 120 && pool.dup === 0 && pool.uniq === pool.total &&
    pool.st.dupInPool === 0 && pool.st.profiles >= 6 && pool.st.lines >= 120 &&
    Object.keys(pool.perReg).length >= 7, pool);

  /* 4) 同一 NPC 同一场景连取 40 次：一轮之内不重复 */
  const fresh = await page.eval(`(function(){
    try{
      var V=window.__V,npcs=Object.keys(window.__VN).slice(0,3),bad=[];
      npcs.forEach(function(id){
        var n=window.__VN[id],reg=V.profile(n).reg,sz=V._pool(reg,"greet").length,out=[];
        for(var i=0;i<40;i++) out.push(V.say(n,"greet",{}));
        for(var p=0;p<out.length;p+=sz){
          var seg=out.slice(p,p+sz),u={};
          seg.forEach(function(s){u[s]=1;});
          if(Object.keys(u).length!==seg.length)bad.push(id+"@"+p);
        }
        if(out.some(function(s){return !s||s.indexOf("undefined")>=0||s.indexOf("{ADDR}")>=0;}))bad.push(id+"$raw");
      });
      return {bad:bad.slice(0,4)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FRESH 同一人同一场景连取 40 次，按池容量成轮、每轮内不重句",
    !!fresh && !fresh.err && fresh.bad.length === 0, fresh);

  /* 5) 称谓：冷淡档只称职务、正式档姓加职务、没名字退回「你」、空 NPC 不炸 */
  const addr = await page.eval(`(function(){
    try{
      var V=window.__V,boss=window.__VN["v25"];
      var sur=pcSurname(),post=postShortOf(G.rank);
      var cold=V.say(boss,"greet",{ctx:"cold"});
      var formal=V.say(boss,"greet",{ctx:"formal"});
      var priv=V.say(boss,"greet",{ctx:"private"});
      var oldName=G.pcName;G.pcName="";
      var noname=V.say(boss,"greet",{});
      G.pcName=oldName;
      var nullNpc="",err="";
      try{ nullNpc=V.say(null,"greet",{}); }catch(e){ err=e.message; }
      return {sur:sur,post:post,cold:cold.slice(0,8),formal:formal.slice(0,10),priv:priv.slice(0,6),
        noname:noname.slice(0,4),nullNpc:String(nullNpc).slice(0,6),err:err};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ADDR 冷淡档只称职务（不带姓）、正式档姓加职务、没名字一律回「你」、传空 NPC 也不炸",
    !!addr && !addr.err && !!addr.post && addr.cold.indexOf(addr.post) === 0 &&
    addr.cold.indexOf(addr.sur + addr.post) !== 0 &&
    addr.formal.indexOf(addr.sur + addr.post) === 0 && addr.noname.indexOf("你") === 0 &&
    addr.nullNpc && addr.nullNpc.indexOf("undefined") < 0, addr);

  /* 6) 十个动作齐全：成败两分支都有，九段都有字，结果 80–140 字 */
  const chainOk = await page.eval(`(function(){
    try{
      var V=window.__V,n=window.__VN["v10"],need=["praise","peeryield","probe","investigate","warn","peerword","coord","recommend","askhelp","report"],bad=[],lens=[];
      need.forEach(function(k){
        [true,false].forEach(function(ok){
          var c=V.chain(k,n,{ok:ok});
          ["bg","move","cost","cond","risk","proc","result","react","after"].forEach(function(f){
            if(!c[f]||typeof c[f]!=="string"||!c[f].length)bad.push(k+"/"+ok+"/"+f);
          });
          var L=[...c.result].length;lens.push(L);
          if(L<80||L>140)bad.push(k+"/"+ok+"/len"+L);
          if(c.name!==({
            praise:"替他美言",peeryield:"托他让一手",probe:"旁敲侧击",investigate:"暗中查访",
            warn:"当面敲打",peerword:"考察谈话里放一句",coord:"工作协调",recommend:"人事推荐",
            askhelp:"请求帮助",report:"汇报工作"})[k])bad.push(k+"/name");
        });
      });
      return {bad:bad.slice(0,6),min:Math.min.apply(null,lens),max:Math.max.apply(null,lens)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CHAIN 十件事各有成败两分支，九段全有字，结果段落在 80–140 字之间",
    !!chainOk && !chainOk.err && chainOk.bad.length === 0 && chainOk.min >= 80 && chainOk.max <= 140, chainOk);

  /* 7) 暗中查访三情形：查出问题 / 干净没查出 / 惊动了人 */
  const kase = await page.eval(`(function(){
    try{
      var V=window.__V;
      var dirty={id:"q1",name:"某甲",level:1,tier:"county",title:"局长",age:45,probity:0.2,focus:["finance"]};
      var clean={id:"q2",name:"某乙",level:1,tier:"county",title:"局长",age:45,probity:0.95,focus:["finance"]};
      var a=V.chain("investigate",dirty,{ok:true});
      var b=V.chain("investigate",clean,{ok:true});
      var c=V.chain("investigate",clean,{ok:false});
      var texts=[a.result,b.result,c.result];
      return {ka:a.kase,kb:b.kase,kc:c.kase,distinct:new Set(texts).size,
        a:a.result.slice(0,18),b:b.result.slice(0,18),c:c.result.slice(0,18)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("INTEL 暗中查访能分出「查出问题 / 干净没查出 / 惊动了人」三种结果，三段话互不相同",
    !!kase && !kase.err && kase.ka === "found" && kase.kb === "clean" && kase.kc === "alert" &&
    kase.distinct === 3, kase);

  /* 8) 确定性：同人同动作同年月两次结果逐字相同 */
  const det = await page.eval(`(function(){
    try{
      var V=window.__V,n=window.__VN["v10"],same=true,keys=["praise","probe","investigate","warn","report"];
      keys.forEach(function(k){
        [true,false].forEach(function(ok){
          if(JSON.stringify(V.chain(k,n,{ok:ok}))!==JSON.stringify(V.chain(k,n,{ok:ok})))same=false;
        });
      });
      var h1=V.actHint("praise",n),h2=V.actHint("praise",n);
      return {same:same,hintSame:h1===h2,year:G.year,month:G.month};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DET 同一个人同一个动作同一年月，两次取链逐字相同，提示句也相同",
    !!det && !det.err && det.same && det.hintSame, det);

  /* 9) 文本闸门 */
  const gate = await page.eval(`(function(){
    try{
      var V=window.__V,t=V._texts();
      var raw=V._lines();
      var rendered=[];
      V._acts().forEach(function(k){
        [true,false].forEach(function(ok){
          var c=V.chain(k,window.__VN["v10"],{ok:ok});
          rendered.push(V.chainText(c));
        });
      });
      ["greet","report","refuse","agree","aftermath","comfort"].forEach(function(sc){
        rendered.push(V.say(window.__VN["v24"],sc,{}));
        rendered.push(V.say(window.__VN["v0"],sc,{ctx:"cold"}));
      });
      var all=raw.concat(t.texts,t.results,rendered);
      var rules=[
        {re:/不是[^。！？]{0,14}而是/,name:"不是…而是"},
        {re:/在[^。！？]{0,12}的同时/,name:"在…的同时"},
        {re:/^首先/,name:"首先起头"},{re:/^其次/,name:"其次起头"},{re:/^最后/,name:"最后起头"},
        {re:/undefined|NaN/,name:"undefined/NaN"},
        {re:/[,;:!?()"'<>]/,name:"西文标点"}
      ];
      var extra=[{re:/\\{ADDR\\}/,name:"ADDR 残留"}];
      var hit=[];
      all.forEach(function(s){
        rules.forEach(function(r){ if(r.re.test(s))hit.push(r.name+"|"+String(s).slice(0,14)); });
      });
      rendered.forEach(function(s){
        extra.forEach(function(r){ if(r.re.test(s))hit.push(r.name+"|"+String(s).slice(0,14)); });
      });
      return {n:all.length,rendered:rendered.length,hit:hit.slice(0,6)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("TEXT 全部文本无「不是…而是」「在…的同时」，无首先其次最后起头，无中西混标、无占位残留、无 undefined",
    !!gate && !gate.err && gate.hit.length === 0, gate);

  /* 10) 390 视口渲染冒烟：链文本塞进临时 div，不横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  const ui = await page.eval(`(function(){
    try{
      var V=window.__V,box=document.createElement("div");
      box.id="__voiceProbe";
      box.style.cssText="width:auto;max-width:100%;box-sizing:border-box;padding:12px 14px;font-size:15px;line-height:1.9;word-break:break-word;overflow-wrap:anywhere;background:#faf7f2;color:#222;";
      var html="";
      ["praise","investigate","coord"].forEach(function(k){
        var c=V.chain(k,window.__VN["v10"],{ok:true});
        html+="<p style='margin:0 0 10px'>"+c.result+"</p><p style='margin:0 0 14px'>"+c.react+"</p>";
      });
      box.innerHTML=html;
      document.body.appendChild(box);
      var sw=box.scrollWidth,cw=box.clientWidth,ih=window.innerWidth;
      var r={sw:sw,cw:cw,inner:ih,overflow:sw>cw+1,bodyOverflow:document.documentElement.scrollWidth>ih+2};
      document.body.removeChild(box);
      return r;
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI390 390 视口下把链结果拼进临时 div，不横向溢出",
    !!ui && !ui.err && ui.sw <= ui.cw + 1 && !ui.overflow && !ui.bodyOverflow, ui);
  await page.shot("_dev/shots/v073-voice-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (11 - bad) + "/11 passed");
}