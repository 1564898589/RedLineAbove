// V14 P3 四档难度 + 自定义十项验收：
// 默认标准 / 四档落地与收紧次序 / 晋升门槛 / 政治底盘 / 经济景气 / 财政增量 /
// 外交达成 / 他国智能 / 开战 / 制裁 / 同侪动频 / 随机事件 / 自定义缺项回标准 /
// 旧档补标准 / 标准档与旧版逐位一致 / 同种子四档分布不同
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const R = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("township",515103,"P06");
      simDrainUi();
      var D=HX.diff, res={};
      res.std={tier:G.difficulty&&G.difficulty.tier, v:G.difficulty&&G.difficulty.v,
        p:D.KEYS.map(function(k){return D.p(k);})};
      function setD(tier,custom){G.difficulty=D.make(tier,custom||{});}
      function floors(){var a=promoAudit(50);return a?{a:a.apprFloor,t:a.trustFloor,i:a.integFloor}:null;}
      res.floorsStd=floors();
      res.floors={};
      ["easy","std","hard","legend"].forEach(function(t){setD(t);res.floors[t]=floors();});
      /* 逐项：同一处判定在自定义两端各读一次 */
      setD("custom",{promo:0.6});var fLo=floors();
      setD("custom",{promo:1.6});var fHi=floors();
      res.promo={lo:fLo.a,hi:fHi.a};
      var intSaved=G.stats.integrity;G.stats.integrity=20;G.hidden.discipline=50;G.hidden.audit=50;
      setD("custom",{politics:0.6});var rLo=normalizeRisk();
      G.hidden.discipline=50;G.hidden.audit=50;
      setD("custom",{politics:1.6});var rHi=normalizeRisk();
      G.stats.integrity=intSaved;
      res.pol={lo:rLo.floorD,hi:rHi.floorD};
      function econOut(mul){
        var W=JSON.parse(JSON.stringify(G.juris));
        try{HX.economy.tickYear(W,G.seed,3,mulberry32,{diffMul:mul});}catch(e){return -1;}
        var s=0;(W.prov.list||[]).forEach(function(e){
          if(e.isNation)return;
          s+=fin(e.ledger&&e.ledger.enterpriseOutput,0);});
        return Math.round(s);
      }
      res.econ={lo:econOut(0.8),hi:econOut(1.2)};
      function finDelta(val){
        setD("custom",{finance:val});
        var lo=G.local,b=lo.economy,f=lo.finance;
        lo.economy=60;lo.finance=50;
        annualFinance([]);
        var d=Math.round((lo.finance-50)*1000)/1000;
        lo.economy=b;lo.finance=f;
        return d;
      }
      res.fin={lo:finDelta(0.6),hi:finDelta(1.6)};
      var C=HX.intlSim.C,a=C[0],b=C[1];
      setD("custom",{diplo:0.6});
      var dipLo={a:HX.intlSim.allyChance(a,b),t:HX.intlSim.tradeChance(a,b)};
      setD("custom",{diplo:1.6});
      var dipHi={a:HX.intlSim.allyChance(a,b),t:HX.intlSim.tradeChance(a,b)};
      res.dip={lo:dipLo,hi:dipHi};
      var I=HX.intlSim.ensure(G),co=a,c=I.c[co.id];
      setD("custom",{ai:0.6});var aiLo=HX.intlSim.aiGrowth(co,c);
      setD("custom",{ai:1.6});var aiHi=HX.intlSim.aiGrowth(co,c);
      res.ai={lo:aiLo,hi:aiHi};
      setD("custom",{war:0.6});var wLo=HX.intlSim.warChance(a,b,{tension:70,sameCont:true});
      setD("custom",{war:1.6});var wHi=HX.intlSim.warChance(a,b,{tension:70,sameCont:true});
      res.war={lo:wLo,hi:wHi};
      setD("custom",{comp:0.6});var sLo=HX.intlSim.sancChance(a);
      setD("custom",{comp:1.6});var sHi=HX.intlSim.sancChance(a);
      res.comp={lo:sLo,hi:sHi};
      function npcMarks(val){
        setD("custom",{npc:val});
        G.year=6;G.month=3;
        var M=G.year*12+G.month;
        G.world.npcs.forEach(function(n){delete n._hxAcd;});
        try{hxNpcActTick([]);}catch(e){return -1;}
        return G.world.npcs.filter(function(n){return n._hxAcd===M;}).length;
      }
      res.npc={lo:npcMarks(0.6),hi:npcMarks(1.6)};
      function evCount(val){
        setD("custom",{event:val});
        var n=0,oldQ=window.queueEvent;
        window.queueEvent=function(ev){if(ev)n++;};
        var slots=[0,1,3,4,6,7,9,10];
        try{
          for(var i=0;i<72;i++){
            G.sched.cur=slots[i%slots.length];
            G.year=3+Math.floor(i/slots.length);
            G.hidden.discipline=20;G.hidden.audit=20;
            maybeSlotEvent();
          }
        }catch(e){window.queueEvent=oldQ;return -1;}
        window.queueEvent=oldQ;
        return n;
      }
      res.evt={lo:evCount(0.6),hi:evCount(1.6)};
      /* 自定义只给一项时，其余回标准 */
      setD("custom",{promo:1.6});
      res.partial={war:D.p("war"),event:D.p("event")};
      /* 旧档：没有这一栏 → migrate 补标准 */
      G.difficulty=null;
      var noErr=true;try{HX.diff.migrate(G);}catch(e){noErr=false;}
      res.mig={err:noErr,tier:G.difficulty&&G.difficulty.tier,custom:G.difficulty&&G.difficulty.custom};
      /* 标准档的概率与旧公式逐位一致 */
      setD("std");
      var rawA=0.14+HX.intlSim.natBias(a,"ally",0.005)+HX.intlSim.natBias(b,"ally",0.005);
      var rawW=0.05+Math.max(0,70-40)/900+0.05
        +(HX.intlSim.natBias(a,"war",0.003)+HX.intlSim.natBias(b,"war",0.003))*0.5;
      res.stdSame={ally:Math.abs(HX.intlSim.allyChance(a,b)-Math.min(0.3,Math.max(0.04,rawA)))<1e-9,
        war:Math.abs(HX.intlSim.warChance(a,b,{tension:70,sameCont:true})
          -Math.min(0.25,Math.max(0.01,rawW)))<1e-9};
      res.keys=D.KEYS.slice();
      return res;
    });
  })()`);

  ok("① 默认按标准档开局", R.std.tier === "std" && R.std.v === 1
    && R.std.p.every(x => x === 1), R.std);
  ok("② 四档落地且逐档收紧", R.floors.easy.a < R.floors.std.a && R.floors.std.a < R.floors.hard.a
    && R.floors.hard.a < R.floors.legend.a && R.floors.std.t < R.floors.legend.t
    && R.floors.std.i < R.floors.legend.i,
    { easy: R.floors.easy, std: R.floors.std, hard: R.floors.hard, legend: R.floors.legend }
  );
  ok("③ 晋升门槛随自定义改", R.promo.hi - R.promo.lo >= 8, R.promo);
  ok("④ 纪律审计底盘随自定义改", R.pol.hi > R.pol.lo * 1.8, R.pol);
  ok("⑤ 企业景气随自定义改", R.econ.lo > 0 && R.econ.hi > R.econ.lo * 1.03, R.econ);
  ok("⑥ 财政增量随自定义改", R.fin.lo > 0 && R.fin.lo > R.fin.hi * 1.5, R.fin);
  ok("⑦ 外交达成随自定义改", R.dip.lo.a > R.dip.hi.a * 1.4 && R.dip.lo.t > R.dip.hi.t * 1.4, R.dip);
  ok("⑧ 他国潜在增速随自定义改", R.ai.hi - R.ai.lo > 1, R.ai);
  ok("⑨ 开战概率随自定义改", R.war.hi > R.war.lo * 1.6, R.war);
  ok("⑩ 制裁概率随自定义改", R.comp.hi > R.comp.lo * 1.6, R.comp);
  ok("⑪ 同侪月度动频随自定义改", R.npc.lo >= 0 && R.npc.hi > R.npc.lo, R.npc);
  ok("⑫ 随机事件频次随自定义改", R.evt.lo >= 0 && R.evt.hi > R.evt.lo * 1.3, R.evt);
  ok("⑬ 自定义缺项回标准", R.partial.war === 1 && R.partial.event === 1, R.partial);
  ok("⑭ 旧档补标准且不报错", R.mig.err === true && R.mig.tier === "std"
    && R.mig.custom && Object.keys(R.mig.custom).length === 0, R.mig);
  ok("⑮ 标准档与旧公式逐位一致", R.stdSame.ally === true && R.stdSame.war === true, R.stdSame);
  ok("⑯ 十项参数齐全", R.keys.length === 10
    && ["promo", "npc", "politics", "econ", "finance", "diplo", "ai", "war", "comp", "event"]
      .every(k => R.keys.indexOf(k) >= 0), R.keys);

  /* 同种子、同打法、同起点：四档各跑 22 年，末态签名应当分得开 */
  const runTier = (tier) => page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      G.difficulty=HX.diff.make("${tier}");
      simDrainUi();
      var r=simRunYears(22,{persona:"balanced"});
      var s=r.last||{};
      return {rank:s.rank,age:s.age,fired:s.fired,discipline:s.discipline,
        achievement:s.achievement,trust:s.trust,plots:(G.npcPlots||[]).length,
        ev:Object.keys(G.evPlays||{}).length,y:r.years};
    });
  })()`);
  const T = {};
  for (const t of ["easy", "std", "hard", "legend"]) T[t] = await runTier(t);
  const sig = (x) => [x.rank, x.fired, x.discipline, x.achievement, x.trust, x.plots, x.ev].join("|");
  const sigs = ["easy", "std", "hard", "legend"].map(t => sig(T[t]));
  const uniq = new Set(sigs).size;
  ok("⑰ 同种子四档末态分布不同", uniq >= 2 && T.easy.y === T.legend.y,
    { sigs, T });

  console.log(out.join("\n"));
  const fails = out.filter(l => l.startsWith("FAIL")).length;
  console.log(fails ? "V14DIFFICULTY FAIL: " + fails : "V14DIFFICULTY ALL OK · " + out.length + " 项");
  if (fails) process.exitCode = 1;
}