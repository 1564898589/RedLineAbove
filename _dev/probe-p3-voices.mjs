// P3 文本去模板第六批（0.93.157「心声」）：四份立场自述引语去仪表盘小数念数腔、多模板轮换、真值锚点保留
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515107,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  const r = await page.eval(`(function(){
    try{
      var MV = HX.multiVoice;
      function r1(v){ return Math.round((+v)*10)/10; }
      function mvHash(s){ s=String(s==null?"":s); var h=2166136261; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
      var place = "东城区";
      function titlesCovering(kind, roleKey, part, n){
        var buckets={}, pref=kind+"|"+roleKey+"|"+part+"|";
        for(var i=0;i<5000;i++){
          var t="关于推进重点工作第"+i+"号试点办法";
          var h=mvHash(pref+t+"|"+place)%n;
          if(!buckets[h]) buckets[h]=t;
          if(Object.keys(buckets).length===n) break;
        }
        var out=[]; for(var k=0;k<n;k++) out.push(buckets[k]);
        return out;
      }
      function collectTitles(kind, isPos){
        var m={}, list=[];
        ["direct","hurt","rival","superior"].forEach(function(rk){
          var rkEff = (kind==="personnel" && rk==="direct") ? (isPos?"directP":"directN") : rk;
          ["cause","text"].forEach(function(part){
            titlesCovering(kind, rkEff, part, 4).forEach(function(t){ if(!m[t]){ m[t]=1; list.push(t); } });
          });
        });
        return list;
      }
      var snap = JSON.stringify({lo:G.local, st:G.stats, mv:G.multiVoice, rp:G.rumors, lg:G.log});
      var rolesOk=0, rolesBad=0, quoteNumHits=[], badTxt=0, anchorFail=[], shortN=0;
      var skels={pD:[],aD:[],pPosD:[],pNegD:[]}, skelSeen={pD:{},aD:{},pPosD:{},pNegD:{}};
      function pushSkel(key, title, text){ var k=text.split(title).join("§"); if(!skelSeen[key][k]){ skelSeen[key][k]=1; skels[key].push(k); } }
      function has(t, sub){ return String(t).indexOf(sub) >= 0; }

      var lo0=Object.assign({},G.local), st0=Object.assign({},G.stats);
      function runSet(kind, isPos, titles, statLabel){
        titles.forEach(function(title, idx){
          var input={ kind:kind, title:title, place:place, dept:"住建局", ref:"pv:"+statLabel+":"+idx };
          if(kind==="personnel" && !isPos) input.title="关于免去"+title.slice(0,4)+"副局长职务的决定（"+idx+"）";
          var vs=MV.buildVoices(G, kind, input);
          if(!Array.isArray(vs)||vs.length!==4){ rolesBad++; return; }
          rolesOk++;
          var mergedCause=vs.map(function(v){return v.cause;}).join(" ");
          vs.forEach(function(v){
            if(!v.cause || v.cause.length<=12 || !v.text || v.text.length<=12) shortN++;
            if(/undefined|NaN/.test(v.cause+v.text)) badTxt++;
            if(/(民生|信访|安全|财政|债务|廉洁|满意度) [0-9-]/.test(v.text)) quoteNumHits.push({role:v.role, text:v.text.slice(0,40)});
          });
          if(kind==="policy"){
            vs.forEach(function(v){
              if(v.role==="direct" && !(has(v.cause,"财政 ")&&has(v.cause,"债务 "))) anchorFail.push("pd");
            });
            var okA = vs.every(function(v){
              if(v.role==="direct") return has(v.cause,"财政 ") && has(v.cause,"债务 ");
              if(v.role==="hurt") return has(v.cause,"民生 ") && has(v.cause,"满意度只有 ") && has(v.cause,"占全区 ");
              if(v.role==="rival") return has(v.cause,"在册 ") && has(v.cause,"平均信任只有 ") && has(v.cause,"信访 ");
              return has(v.cause,"安全 ");
            });
            if(!okA || !(has(mergedCause,"信访 ") && has(mergedCause,"安全 "))) anchorFail.push("p:"+title);
            var dT = vs.filter(function(v){return v.role==="direct";})[0].text;
            if(statLabel==="base") pushSkel("pD", title, dT);
          } else if(kind==="accident"){
            var dV=vs.filter(function(v){return v.role==="direct";})[0], hV=vs.filter(function(v){return v.role==="hurt";})[0];
            if(!(has(dV.cause,"安全 ") && has(dV.text, place) && has(hV.cause,"民生 "))) anchorFail.push("a:"+title);
            if(statLabel==="base") pushSkel("aD", title, dV.text);
          } else {
            var dVC=vs[0].cause, rVC=vs[2].cause;
            var okP = has(dVC,"廉洁 ") && has(rVC,"财政 ") && has(rVC,"民生 ");
            if(!okP) anchorFail.push("g:"+title+":"+(isPos?"pos":"neg"));
            var dVT=vs[0].text;
            if(statLabel==="base") pushSkel(isPos?"pPosD":"pNegD", input.title, dVT);
          }
        });
      }

      // 三组不同真实数值档位下都跑一遍锚点检查（确保数值随存档走）
      var profiles=[
        {tag:"base", lo:{livelihood:41.2, petition:63.5, safety:36.8, finance:44.6, debt:58.2}, st:{trust:47.3, integrity:39.7}},
        {tag:"high", lo:{livelihood:78.4, petition:18.2, safety:84.1, finance:76.5, debt:22.3}, st:{trust:71.8, integrity:82.4}},
        {tag:"low",  lo:{livelihood:24.7, petition:81.9, safety:27.3, finance:19.4, debt:76.8}, st:{trust:22.5, integrity:18.6}}
      ];
      var bandDiffTitles=0;
      profiles.forEach(function(pf){
        G.local=Object.assign({},lo0,pf.lo); G.stats=Object.assign({},st0,pf.st);
        runSet("policy", true, collectTitles("policy",true), pf.tag);
        runSet("accident", true, collectTitles("accident",true), pf.tag);
        runSet("personnel", true, collectTitles("personnel",true), pf.tag);
        runSet("personnel", false, collectTitles("personnel",false), pf.tag);
      });
      // 精确核对具体数值字符串与存档一致（含小数）
      G.local=Object.assign({},lo0,profiles[0].lo); G.stats=Object.assign({},st0,profiles[0].st);
      var exP=MV.buildVoices(G,"policy",{kind:"policy",title:"老旧小区加装电梯试点",place:place,dept:"住建局"});
      var exC=exP.map(function(v){return v.cause;}).join(" ");
      var exactOk = has(exC,"民生 41.2") && has(exC,"信访 63.5") && has(exC,"安全 36.8") && has(exC,"财政 44.6") && has(exC,"债务 58.2");

      // 档位词变化检验：同一标题在 liv 低/高两种值下 text 是否随档位变化
      var lowVs=MV.buildVoices(G,"policy",{kind:"policy",title:"民生补贴发放细则",place:place,dept:"民政局"});
      G.local.livelihood=86.4;
      var highVs=MV.buildVoices(G,"policy",{kind:"policy",title:"民生补贴发放细则",place:place,dept:"民政局"});
      var bandChanges=0;
      for(var ti=0; ti<24; ti++){
        var tT="民生保障事项第"+ti+"号方案";
        var aT=MV.buildVoices(G,"policy",{kind:"policy",title:tT,place:place,dept:"民政局"});
        G.local.livelihood=24.1; var vLow=MV.buildVoices(G,"policy",{kind:"policy",title:tT,place:place,dept:"民政局"})[1].text;
        G.local.livelihood=86.4; var vHigh=MV.buildVoices(G,"policy",{kind:"policy",title:tT,place:place,dept:"民政局"})[1].text;
        G.local.livelihood=86.4;
        if(vLow!==vHigh) bandChanges++;
      }

      // 确定性与真实落地/界面渲染
      var detIn={kind:"policy",title:"就业优先专项行动",place:place,dept:"人社局"};
      var det1=JSON.stringify(MV.buildVoices(G,"policy",detIn)), det2=JSON.stringify(MV.buildVoices(G,"policy",detIn));
      var detOk = det1===det2;
      G.local=Object.assign({},lo0); G.stats=Object.assign({},st0);
      var ev=MV.land(G,{kind:"policy",title:"基层政务服务一网通办改革",place:place,dept:"政数局",ref:"pv:land"});
      var htmlOk=false, cardN=0;
      try{ var h=MV.eventHtml(ev); htmlOk = h.indexOf("mv-v")>=0 && h.indexOf(ev.voices[0].text.slice(0,10))>=0; cardN=(h.match(/class="mv-v"/g)||[]).length; }catch(eR){ htmlOk=String(eR); }

      var lo=G.local, st=G.stats;
      G.local=lo0; G.stats=st0;
      var s=JSON.parse(snap); G.local=s.lo; G.stats=s.st; G.multiVoice=s.mv; G.rumors=s.rp; G.log=s.lg;
      return {
        rolesOk:rolesOk, rolesBad:rolesBad, shortN:shortN, badTxt:badTxt,
        quoteNumN:quoteNumHits.length, quoteSample:quoteNumHits.slice(0,3),
        anchorFailN:anchorFail.length, anchorSample:anchorFail.slice(0,3),
        pDSkel:skels.pD.length, aDSkel:skels.aD.length, pPosSkel:skels.pPosD.length, pNegSkel:skels.pNegD.length,
        exactOk:exactOk, bandChanges:bandChanges, lowChanged:JSON.stringify(lowVs[1].text)!==JSON.stringify(highVs[1].text),
        detOk:detOk, htmlOk:htmlOk, cardN:cardN
      };
    }catch(e){ return {err:String(e), stack:String(e&&e.stack||"").slice(0,300)}; }
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/6"); return r; }
  ok("PV-1 全哈希余数与三档指标下四份自述生成齐全、字段无残缺与 undefined/NaN", r.rolesOk >= 48 && r.rolesBad === 0 && r.shortN === 0 && r.badTxt === 0, { rolesOk: r.rolesOk, rolesBad: r.rolesBad, shortN: r.shortN, badTxt: r.badTxt });
  ok("PV-2 人物开口引语（text）零仪表盘小数念数腔", r.quoteNumN === 0, { quoteNumN: r.quoteNumN, sample: r.quoteSample });
  ok("PV-3 四类代表口吻各 4 套引语模板全部命中且骨架互不重复", r.pDSkel === 4 && r.aDSkel === 4 && r.pPosSkel === 4 && r.pNegSkel === 4, { pD: r.pDSkel, aD: r.aDSkel, pPos: r.pPosSkel, pNeg: r.pNegSkel });
  ok("PV-4 因果注脚完整保留现读存档真值锚点（含具体小数核对）", r.anchorFailN === 0 && r.exactOk === true, { anchorFailN: r.anchorFailN, sample: r.anchorSample, exactOk: r.exactOk });
  ok("PV-5 引语口语档位判断随真实民生指标变化且同状态生成逐字确定", r.bandChanges >= 6 && r.detOk === true, { bandChanges: r.bandChanges, detOk: r.detOk });
  ok("PV-6 真实落地与界面渲染正常（4 张角色卡含新引语）", r.htmlOk === true && r.cardN === 4, { htmlOk: r.htmlOk, cardN: r.cardN });
  out.forEach(function (s) { console.log(s); });
  console.log("SUMMARY " + out.filter(function (s) { return s.indexOf("PASS ") === 0; }).length + "/" + out.length);
  return r;
}
