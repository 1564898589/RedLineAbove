// P3 文本去模板第七批（0.93.158「回话」）：约谈台词、后账回执、回忆录履历与故地/家事段落抽检
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515108,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  const r = await page.eval(`(function(){
    try{
      var MV = HX.multiVoice, ST = HX.story, S = ST.ensure(G);
      var snap = {};
      ["history","story","multiVoice","local","stats","hidden","rel","log","rumors","energy","fam"].forEach(function(k){
        snap[k] = (G[k] === undefined ? undefined : JSON.parse(JSON.stringify(G[k])));
      });
      function nextM(){ if(G.month>=12){ G.month=1; G.year++; } else G.month++; }
      var F={n:0,bad:0,sk:{handle:{},check:{},hush:{}},samples:{}};
      ["handle","check","hush"].forEach(function(kind){
        for(var i=0;i<16;i++){
          var ev=MV.land(G,{kind:(i%2?"policy":"accident"),title:"测试后账事项"+kind+i+"号工程",place:"西郊",ref:"pt:f:"+kind+":"+i});
          G.energy=100;
          var rr=MV.respond(G,ev.id,kind);
          if(!rr || rr.ok===false){ F.bad++; continue; }
          for(var step=0; step<5 && !ev.resp.followDone; step++){ nextM(); MV.tickMonth(G); }
          var f=ev.resp.follow;
          F.n++;
          if(!f || !f.text){ F.bad++; continue; }
          var t=f.text;
          if(/undefined|NaN/.test(t)) F.bad++;
          if(kind==="handle" && !(t.indexOf("回访到了")>=0 && t.indexOf("信访 ")>=0 && t.indexOf("口碑 ")>=0 && t.indexOf("廉洁 ")>=0)) F.bad++;
          if(kind==="check" && !(t.indexOf("核查组把")>=0 && t.indexOf("纪律热度")>=0)) F.bad++;
          if(kind==="hush" && t.indexOf("又把材料递了上来")<0) F.bad++;
          var kNorm=t.split(ev.title).join("§");
          F.sk[kind][kNorm]=(F.sk[kind][kNorm]||0)+1;
          if(!F.samples[kind]) F.samples[kind]=t;
        }
      });
      var fSk={handle:Object.keys(F.sk.handle).length, check:Object.keys(F.sk.check).length, hush:Object.keys(F.sk.hush).length};

      // 约谈四角色各 32 次独立事件约谈
      var T={tot:0,bad:0,sets:{direct:{},hurt:{},rival:{},superior:{}},cost:MV.TALK.cost, names:{}};
      ["direct","hurt","rival","superior"].forEach(function(role){
        for(var i=0;i<32;i++){
          var ev=MV.land(G,{kind:"policy",title:"约谈场景测试方案第"+role+i+"号",place:"东城",ref:"pt:t:"+role+":"+i});
          var v=ev.voices.filter(function(x){return x.role===role;})[0];
          if(!v || !v.whoId) v.whoId = "";
          var en0=G.energy=100;
          var tr=MV.talkRole(G,ev.id,role);
          T.tot++;
          if(!tr.ok || tr.talk.name!==MV.TALK.n[role] || Math.round((en0-G.energy)*100)/100!==T.cost){ T.bad++; continue; }
          if(!tr.talk.text || tr.talk.text.indexOf(v.who)<0 || /undefined|NaN/.test(tr.talk.text) || !tr.talk.fxText){ T.bad++; continue; }
          if(MV.talkHtml(v).indexOf(tr.talk.text.slice(0,12))<0) T.bad++;
          T.sets[role][tr.talk.text.split(ev.title).join("§")]=1;
          T.names[role]=tr.talk.name;
        }
      });
      var tU={direct:Object.keys(T.sets.direct).length, hurt:Object.keys(T.sets.hurt).length, rival:Object.keys(T.sets.rival).length, superior:Object.keys(T.sets.superior).length};

      // 回忆录履历：6 条真实结构记录（含晋升、平级调动）
      G.history=[
        {year:1,age:25,rank:0,title:"办事员",place:"青溪县"},
        {year:4,age:29,rank:2,title:"镇长",place:"柳河镇"},
        {year:9,age:34,rank:4,title:"县长",place:"青溪县"},
        {year:13,age:38,rank:4,title:"县委书记",place:"临河县"},
        {year:17,age:42,rank:6,title:"市长",place:"云津市"},
        {year:22,age:47,rank:7,title:"副省长",place:"东澜省"}
      ];
      G.local=Object.assign({},G.local,{livelihood:66,petition:30});
      S.local={_ptloc:{place:"云津市",mem:[{y:2009,t:"修通了环城路"}],hist:[{y:2001,gdp:100,livelihood:40,debt:30},{y:2010,gdp:180,livelihood:62,debt:55}]}};
      G.fam=G.fam||{}; G.fam.spouse={name:"林兰",alive:true}; G.fam.bond=76; G.stats.family=68;
      var html=HX.story.screenHtml();
      var hisTitles=["办事员","镇长","县长","县委书记","市长","副省长"], hisOk=true;
      hisTitles.forEach(function(t){ if(html.indexOf(t)<0) hisOk=false; });
      [25,29,34,38,42,47].forEach(function(a){ if(html.indexOf("时年"+a+"岁")<0) hisOk=false; });
      // 抽这 6 条的正文句
      var liRe=/<li class="v9-mem-li">[\\s\\S]*?<\\/li>/g, lis=html.match(liRe)||[], histSkel={}, hisLines=0, oldHistFmt=0;
      lis.forEach(function(li){
        if(li.indexOf("_hist")<0 && hisTitles.some(function(t){return li.indexOf(t)>=0 && li.indexOf("时年")>=0;})){
          var m=li.match(/<p>([\\s\\S]*?)<\\/p>/);
          if(m){
            var s=m[1];
            hisTitles.forEach(function(t){ s=s.split(t).join("§"); });
            s=s.replace(/（[^）]*）/g,"§").replace(/时年[0-9]+岁/g,"时年N岁");
            histSkel[s]=1; hisLines++;
          }
        }
      });
      var noOldLoc = html.indexOf("经济 100→180")<0 && html.indexOf("民生 40→62")<0;
      var locNewOk = html.indexOf("云津市")>=0 && html.indexOf("180")>=0 && html.indexOf("62")>=0 && html.indexOf("55")>=0;
      var famNewOk = html.indexOf("一家老小")>=0 && html.indexOf("家庭牵挂 68")<0 && html.indexOf("林兰")>=0;
      var htmlClean = !/undefined|NaN/.test(html);

      var s2=JSON.parse(JSON.stringify(snap));
      ["history","story","multiVoice","local","stats","hidden","rel","log","rumors","energy","fam"].forEach(function(k){ G[k]=s2[k]; });
      return {
        fN:F.n, fBad:F.bad, fSk:fSk, fSample:F.samples.handle,
        tTot:T.tot, tBad:T.bad, tU:tU, tNames:T.names,
        hisOk:hisOk, hisLines:hisLines, hisSkelN:Object.keys(histSkel).length,
        noOldLoc:noOldLoc, locNewOk:locNewOk, famNewOk:famNewOk, htmlClean:htmlClean
      };
    }catch(e){ return {err:String(e), stack:String(e&&e.stack||"").slice(0,400)}; }
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/6"); return r; }
  ok("PT-1 后账回执 3 类 ×16 次全部到期生成、契约锚词与真值齐全且无 undefined", r.fN === 48 && r.fBad === 0, { fN: r.fN, fBad: r.fBad, sk: r.fSk });
  ok("PT-2 三类后账回执句式各自去重骨架 ≥3 种（不再一句包打天下）", r.fSk.handle >= 3 && r.fSk.check >= 3 && r.fSk.hush >= 3, r.fSk);
  ok("PT-3 四角色约谈 128 次全部成功、精力按价扣除、台词含约谈对象且回执 UI 正常", r.tTot === 128 && r.tBad === 0, { tot: r.tTot, bad: r.tBad, names: r.tNames });
  ok("PT-4 四角色约谈台词各自 4 套写法全部覆盖（标题归一化后恰好 4 种骨架）", r.tU.direct === 4 && r.tU.hurt === 4 && r.tU.rival === 4 && r.tU.superior === 4, r.tU);
  ok("PT-5 回忆录履历写入职务/单位/时年真值且多模板分方向叙述", r.hisOk && r.hisLines === 6 && r.hisSkelN >= 3, { hisOk: r.hisOk, hisLines: r.hisLines, skelN: r.hisSkelN });
  ok("PT-6 回忆录地方记忆与家事数字串改写为自然句、保留数值且页面无 undefined/NaN", r.noOldLoc && r.locNewOk && r.famNewOk && r.htmlClean, { noOldLoc: r.noOldLoc, locNewOk: r.locNewOk, famNewOk: r.famNewOk, clean: r.htmlClean });
  out.forEach(function (s) { console.log(s); });
  console.log("SUMMARY " + out.filter(function (s) { return s.indexOf("PASS ") === 0; }).length + "/" + out.length);
  return r;
}
