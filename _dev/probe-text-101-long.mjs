// probe-text-101-long.mjs —— 文本整改专项：多种子三年推进，扫描玩家可见动态文本
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const BAN = /不是[^。！？\n“”]{1,26}而是|不只是[^。！？\n“”]{1,22}更是|真正的[^。！？\n“”]{1,14}[，,]?是|赋能|抓手|闭环|边界感|复盘|对齐|压舱石|定盘星|答卷|内卷|躺平|破防|吐槽|后方稳了/;
let pass=0,bad=0;
function ok(n,c,x){ if(c)pass++; else {bad++; console.log("FAIL "+n+(x!==undefined?" :: "+JSON.stringify(x).slice(0,500)+"":""));} }
const seeds=[515007,731129,20261228];
const origins=["county","township","bureau"];
export default async function(page){
  let totalText=0;
  for(let si=0;si<seeds.length;si++){
    await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
    await page.waitFor("document.querySelector('.start')");
    await page.eval(`(function(){window.confirm=function(){return true;};startGame('${origins[si]}',${seeds[si]},'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()`);
    await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
    const r=await page.eval(`(function(){
      var errs=[];
      for(var m=0;m<36;m++){
        if(G.ended)break;
        G.queue=[];G.meetState=null;G.screen=null;G.personView=null;G.energy=100;
        try{advanceMonth();}catch(e){errs.push(String(e&&e.stack||e).slice(0,200));break;}
      }
      G.queue=[];G.screen=null;G.personView=null;
      function col(a,keys){
        var out=[]; if(!Array.isArray(a))return out;
        a.forEach(function(x){
          if(x==null)return;
          if(typeof x==="string"){out.push(x);return;}
          keys.forEach(function(k){ if(typeof x[k]==="string"&&x[k]) out.push(x[k]); });
        });
        return out;
      }
      var items=(G.news&&Array.isArray(G.news.items))?G.news.items:[];
      var newsTexts=[];
      items.forEach(function(x){ if(!x)return; ["title","summary","lead","text","head","sub"].forEach(function(k){ if(typeof x[k]==="string"&&x[k])newsTexts.push(x[k]); });
        if(Array.isArray(x.body))x.body.forEach(function(b){ if(typeof b==="string"&&b)newsTexts.push(b); else if(b&&typeof b==="object"){ ["t","text","h"].forEach(function(k){ if(typeof b[k]==="string"&&b[k])newsTexts.push(b[k]); }); } }); });
      var texts=[].concat(
        col(G.log,["text","when"]),
        col(G.annals,["t"]),
        newsTexts,
        col(G.repDocs,["t","title","body","text","b"]),
        col(G.facts,["t","title","text"]),
        col(G.projLog,["t","text","title"])
      );
      var maxY=0; (G.annals||[]).forEach(function(a){ if(a&&+a.y>maxY)maxY=+a.y; });
      return {errs:errs,logN:(G.log||[]).length,annN:(G.annals||[]).length,newsN:items.length,newsTextN:newsTexts.length,repN:(G.repDocs||[]).length,
        texts:texts,year:G.year,age:G.age,maxY:maxY,ended:G.ended||null};
    })()`);
    const joined=r.texts.join("\n");
    totalText+=r.texts.length;
    const ban=joined.match(BAN)||[];
    const dirty=joined.match(/undefined|NaN|\[object/g)||[];
    const sents={};
    for(const t of r.texts){
      const arr=t.match(/[^。！？\n]{16,}[。！？]?/g)||[];
      for(const s of arr){ const k=s.trim(); if(k.length>=16) sents[k]=(sents[k]||0)+1; }
    }
    const dups=Object.keys(sents).filter(k=>sents[k]>=5).sort((a,b)=>sents[b]-sents[a]);
    ok("S"+(si+1)+" 三年推进无异常且年份推进", r.errs.length===0 && r.year>=4 && r.maxY>=2003 && dirty.length===0, {year:r.year,maxY:r.maxY,errs:r.errs.slice(0,2),dirty:dirty.slice(0,3)});
    ok("S"+(si+1)+" 动态文本无 AI 对举/口号/旧文案", ban.length===0, ban.slice(0,4));
    ok("S"+(si+1)+" 近况/编年/新闻/报告有产出且长句不机械重复", r.logN>=50 && r.annN>=20 && r.newsTextN>=6 && dups.length<=3, {log:r.logN,ann:r.annN,newsN:r.newsN,newsTextN:r.newsTextN,rep:r.repN,dupN:dups.length,dupTop:dups.slice(0,12).map(k=>sents[k]+"x "+k.slice(0,46))});
  }
  ok("三种子合计动态文本样本量充足", totalText>=450, {totalText});
  console.log("SUMMARY "+pass+"/"+(pass+bad));
  if(bad)process.exitCode=1;
}
