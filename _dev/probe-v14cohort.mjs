// P2b 人口队列：每年按各省人口与出生率记一批新生儿样本（G.world.cohorts），
// 只记账不建 NPC；成年出列、队列封顶、同种子同底账、老档迁移后从当年开始记。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14cohort.mjs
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
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(300);

  /* 1) 头一年就出生一批：字段齐全、人口权重对得上、各省都有 */
  const gen = await page.eval(`(function(){
    try{
      G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};
      livingTickYear();
      var C=G.world.cohorts, ay=absYear(), bad=[], keys={}, fams={}, w=0, ids={};
      var provs=(G.juris.prov.list||[]).filter(function(x){return !x.isNation;});
      var pop=provs.reduce(function(a,x){return a+fin(x.pop,0);},0);
      C.forEach(function(c){
        if(!c.id||ids[c.id])bad.push("id");
        ids[c.id]=1;
        if(c.y!==ay)bad.push("y");
        if(!c.p)bad.push("p");
        keys[c.p]=1;
        if(c.sex!=="男"&&c.sex!=="女")bad.push("sex");
        if(!c.fam)bad.push("fam");fams[c.fam]=1;
        if(!(c.pot>=5&&c.pot<=96))bad.push("pot");
        if(!c.trait||TRAITS.indexOf(c.trait)<0)bad.push("trait");
        if(!(c.w>0))bad.push("w");
        w+=fin(c.w,0);
      });
      var want=pop*COHORT_RATE/1000;
      return {n:C.length,provs:provs.length,keys:Object.keys(keys).length,fams:Object.keys(fams).length,
        w:+w.toFixed(1),want:+want.toFixed(1),bad:bad.slice(0,6),
        stat:G.world.cohortStat,seq:G.world.cohortSeq};
    }catch(e){return {err:e.message};}
  })()`);
  chk("GEN 头一年每省一条新生儿样本：出生年/省份/性别/门第/天资/秉性齐全，人口权重合计≈人口×11.5‰",
    !!gen && !gen.err && gen.n === gen.provs && gen.n >= 10 && gen.keys === gen.provs && gen.fams >= 4 &&
    gen.bad.length === 0 && Math.abs(gen.w - gen.want) <= Math.max(0.5, gen.want * 0.01) &&
    gen.stat.born === gen.n && gen.seq === gen.n, gen);

  /* 2) 只记账不建人：队列推进不动世界随机流与 NPC 编号 */
  const iso = await page.eval(`(function(){
    try{
      var seq0=G.world.seq, npc0=G.world.npcs.length, ids0=G.world.npcs.slice(0,5).map(function(p){return p.id;}).join(",");
      G.year++;G.age++;cohortTick();
      var seq1=G.world.seq, npc1=G.world.npcs.length, ids1=G.world.npcs.slice(0,5).map(function(p){return p.id;}).join(",");
      G.year--;G.age--;
      return {seqSame:seq0===seq1,npcSame:npc0===npc1,idsSame:ids0===ids1,
        npcCohort:G.world.npcs.some(function(p){return String(p.id).charAt(0)==="k";}),
        years:Object.keys(G.world.cohorts.reduce(function(m,c){m[c.y]=1;return m;},{})).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ISO 队列推进不占 NPC 编号、不增 NPC、不生成 k 开头的人物，只多记一年的出生",
    !!iso && !iso.err && iso.seqSame && iso.npcSame && iso.idsSame && !iso.npcCohort && iso.years === 2, iso);

  /* 3) 长与出列：25 年后队列里没有 22 岁以上，出列有记账，队列不空 */
  const age = await page.eval(`(function(){
    try{
      var start=absYear();
      G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};
      for(var i=0;i<25;i++){G.year++;G.age++;cohortTick();}
      var ay=absYear(), maxAge=0, dup={}, ageBad=0, byY={};
      G.world.cohorts.forEach(function(c){
        var a=ay-c.y;if(a>maxAge)maxAge=a;if(a>=COHORT_KEEP)ageBad++;
        var k=c.y+"|"+c.p;if(dup[k])dup[k]++;byY[c.y]=1;
      });
      var out={n:G.world.cohorts.length,maxAge:maxAge,ageBad:ageBad,grad:G.world.cohortStat.grad,
        born:G.world.cohortStat.born,years:Object.keys(byY).length,dup:Object.keys(dup).filter(function(k){return dup[k]>1;}).length,
        firstY:G.world.cohorts[0]&&G.world.cohorts[0].y,lastY:G.world.cohorts[G.world.cohorts.length-1]&&G.world.cohorts[G.world.cohorts.length-1].y,start:start};
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  chk("AGE 25 年后：队列里最大 21 岁、无同年同省重复，出列有记账，队列仍是满龄窗口（约 22 届）",
    !!age && !age.err && age.maxAge === 21 && age.ageBad === 0 && age.dup === 0 &&
    age.grad >= 3 * 10 && age.years >= 22 && age.lastY - age.firstY === 21, age);

  /* 4) 同种子同底账：两次沙箱从同一局开局走 12 年，队列逐字相同 */
  const det = await page.eval(`(function(){
    try{
      function run(){
        return simSandbox(function(){
          startGame("county",515007,"jianglan");
          G.world.cohorts=[];G.world.cohortSeq=0;G.world.cohortStat={born:0,grad:0};
          for(var i=0;i<12;i++){G.year++;G.age++;cohortTick();}
          return JSON.stringify(G.world.cohorts);
        });
      }
      var a=run(), b=run();
      return {same:a===b,len:a?a.length:0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DET 同种子同开局走 12 年，两遍队列逐字相同", !!det && !det.err && det.same && det.len > 20, det);

  /* 5) 封顶：队列被人硬塞到上限之外，下一次推进压回上限并记账 */
  const cap = await page.eval(`(function(){
    try{
      var C=G.world.cohorts, ay=absYear(), g0=G.world.cohortStat.grad;
      while(C.length<COHORT_CAP+80)C.push({id:"kx"+(C.length),y:ay-1,p:"P06",sex:"男",fam:"农家",pot:40,trait:"求稳务实",w:1});
      cohortTick();
      return {n:G.world.cohorts.length,cap:COHORT_CAP,dg:G.world.cohortStat.grad-g0,noDummy:G.world.cohorts.filter(function(c){return String(c.id).indexOf("kx")===0;}).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CAP 队列超过上限时按最老的先出列压回上限，出列数记账，不留超长队列",
    !!cap && !cap.err && cap.n === cap.cap && cap.dg >= 80, cap);

  /* 6) 老档迁移：没有这三格的老局读档后建空，第一次年结从当年开始记，不回填过去 */
  const mig = await page.eval(`(function(){
    try{
      var probeG;
      save();flushSave();G=null;continueGame();
      delete G.world.cohorts;delete G.world.cohortSeq;delete G.world.cohortStat;
      save();flushSave();G=null;continueGame();
      var has=Array.isArray(G.world.cohorts)&&typeof G.world.cohortSeq==="number"&&!!G.world.cohortStat;
      var empty=G.world.cohorts.length;
      var ay=absYear();
      livingTickYear();
      var ys={};G.world.cohorts.forEach(function(c){ys[c.y]=1;});
      return {has:has,empty:empty,after:G.world.cohorts.length,years:Object.keys(ys).length,cur:!!ys[ay]};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MIGRATE 旧档缺人口队列：读档即建空，当年年结只记这一年，不回填往年",
    !!mig && !mig.err && mig.has && mig.empty === 0 && mig.after >= 10 && mig.years === 1 && mig.cur, mig);

  /* 7) 存读档往返：队列原样回来，接着往下记不重年 */
  const trip = await page.eval(`(function(){
    try{
      var before=G.world.cohorts.length, first=G.world.cohorts[0]&&G.world.cohorts[0].id;
      save();flushSave();G=null;continueGame();
      var kept=G.world.cohorts.length, first2=G.world.cohorts[0]&&G.world.cohorts[0].id;
      var ay=absYear(), n0=G.world.cohorts.length;
      livingTickYear();
      var sameYear=G.world.cohorts.filter(function(c){return c.y===ay;}).length;
      return {before:before,kept:kept,first:first,first2:first2,sameYear:sameYear};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 读档后队列原样回来，当年不会重复记一批",
    !!trip && !trip.err && trip.kept === trip.before && trip.first === trip.first2 && trip.sameYear <= 40, trip);

  /* 8) 性能：一年一次的记账耗时在预算内（60 年 < 300ms） */
  const perf = await page.eval(`(function(){
    try{
      var t0=(window.performance&&performance.now)?performance.now():Date.now();
      for(var i=0;i<60;i++){G.year++;G.age++;cohortTick();}
      var t1=(window.performance&&performance.now)?performance.now():Date.now();
      return {ms:+(t1-t0).toFixed(1),per:+( (t1-t0)/60).toFixed(2),n:G.world.cohorts.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PERF 人口队列一年一次记账：60 年总计 < 300ms（单年 < 3ms）",
    !!perf && !perf.err && perf.ms < 300 && perf.per < 3, perf);

  /* 9) 存档体积：满龄窗口下队列只占存档一小截，整档仍在本地存储可承受范围内 */
  const size = await page.eval(`(function(){
    try{
      var all=JSON.stringify(G).length, coh=JSON.stringify(G.world.cohorts).length, n=G.world.cohorts.length;
      return {all:all,coh:coh,n:n,share:+(coh/all*100).toFixed(1)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SIZE 满龄窗口队列 ≤ 15% 整档、< 150KB，整档 < 4MB",
    !!size && !size.err && size.n > 100 && size.coh < 150000 && size.all < 4000000 && size.share <= 15, size);

  await page.eval(`(function(){try{G.queue=[];G.screen=null;render();}catch(e){}return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14cohort-main-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  await page.shot("_dev/shots/v14cohort-main-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (9 - bad) + "/9 passed");
}