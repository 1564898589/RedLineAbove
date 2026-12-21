// V17 关系演变与人生档案（§五 关系变化留痕 / §六 跨年代连续 / §十一 档案馆时间线）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ① 人生时间线：任职、旧事、关系排在一处；年代筛选真的换内容；点人名翻档案 */
  const s1 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515001,"P06");
      simDrainUi();
      simRunYears(5,{persona:"balanced"});
      var n=G.npc.boss?findNpc(G.npc.boss.wid):null;
      if(!n)return {err:"no boss"};
      var other=null;
      G.world.npcs.forEach(function(x){if(!other&&x.id!==n.id&&x.alive!==false)other=x;});
      if(other)addBond(n.id,other.id,"fellow",0.5,"共过一回事","pub");
      var e=bondBetween(PC_ID,n.id);
      if(!e){try{addBond(PC_ID,n.id,"fellow",0.5,"共过一回事","pub");}catch(e2){}e=bondBetween(PC_ID,n.id);}
      remember(n,"这一笔他记你一辈子。","good");
      var rows=npcLifeRows(n);
      var kinds={};rows.forEach(function(r){kinds[r.k]=1;});
      var html=npcLifeTimelineHtml(n);
      var r1=(html.match(/class="lt-row"/g)||[]).length;
      var decs={};rows.forEach(function(r){decs[Math.floor(r.y/10)*10]=1;});
      var pick=Object.keys(decs).map(Number).filter(function(d){
        return rows.filter(function(r){return Math.floor(r.y/10)*10===d;}).length>=1;
      })[0];
      G.personView=n.id;G.personDecade=pick;
      var html2=npcLifeTimelineHtml(n);
      var r2=(html2.match(/class="lt-row"/g)||[]).length;
      var exp=Math.min(14,rows.filter(function(r){return Math.floor(r.y/10)*10===pick;}).length);
      var chipOn=html2.indexOf('lt-chip on')>=0;
      var jumpRow=null;
      rows.forEach(function(r){if(!jumpRow&&r.pid&&r.pid!==n.id)jumpRow=r;});
      var jumped=null;
      if(jumpRow){G.personView=n.id;G.personDecade=pick;openPerson(jumpRow.pid);
        jumped={to:(G.personView===jumpRow.pid),decade:G.personDecade};}
      if(e)weakenBond(PC_ID,n.id,0.06);
      var pcLogged=(G.world.bondLog||[]).some(function(x){
        return (x.a===n.id||x.b===n.id)&&(x.a===PC_ID||x.b===PC_ID);});
      openPerson(n.id);
      var card=personMenuHtml();
      return {kinds:kinds,title:html.indexOf("人生时间线")>=0,r1:r1,r2:r2,exp:exp,chipOn:chipOn,
        jumped:jumped,pcLogged:pcLogged,cardTitle:card.indexOf("人生时间线")>=0,
        cardBondHist:pcLogged&&card.indexOf("关系怎么变的")>=0};
    });
  })()`);
  ok("时间线把任职、旧事、关系按年排在一处", !!s1 && s1.title && !!s1.kinds["任职"] && !!s1.kinds["旧事"] && !!s1.kinds["关系"], s1 && s1.kinds);
  ok("按年代筛选只留那十年的事，牌子亮着",
    !!s1 && s1.exp > 0 && s1.r2 === s1.exp && s1.r2 <= s1.r1 && s1.chipOn, s1 && { r1: s1.r1, r2: s1.r2, exp: s1.exp });
  ok("点时间线上的人名，翻到的是那个人的档案，年代筛回到全部",
    !!s1 && !!s1.jumped && s1.jumped.to && s1.jumped.decade === null, s1 && s1.jumped);
  ok("人物卡里就有这块时间线，关系变了也单列", !!s1 && s1.cardTitle && s1.cardBondHist, s1 && { c: s1.cardTitle, b: s1.cardBondHist });

  /* ② 关系变化留痕：涨、跌、断都有记录，字段齐，能过存档，条数有上限 */
  const s2 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515002,"P06");
      simDrainUi();
      var n=findNpc(G.npc.boss.wid);
      if(!n)return {err:"no boss"};
      var e=bondBetween(PC_ID,n.id);
      if(!e){addBond(PC_ID,n.id,"fellow",0.6,"共过一回事","pub");e=bondBetween(PC_ID,n.id);}
      weakenBond(PC_ID,n.id,0.1);
      var down=G.world.bondLog[G.world.bondLog.length-1];
      strengthenBond(PC_ID,n.id,0.15);
      var up=G.world.bondLog[G.world.bondLog.length-1];
      var pair=null;
      (G.world.bonds||[]).forEach(function(b){if(!pair&&b.a!==PC_ID&&b.b!==PC_ID)pair=b;});
      var npcLog=null;
      if(pair){weakenBond(pair.a,pair.b,pair.w*0.99);npcLog=G.world.bondLog[G.world.bondLog.length-1];}
      function shape(x){return !!x&&typeof x.y==="number"&&typeof x.a==="string"&&typeof x.b==="string"
        &&typeof x.w0==="number"&&typeof x.w1==="number"&&typeof x.why==="string"&&x.why.length>0;}
      var rt=JSON.parse(JSON.stringify(G.world.bondLog||[]));
      var rtOK=rt.length>=3&&shape(rt[rt.length-1]);
      var hist=npcBondHistHtml(n);
      for(var i=0;i<200;i++)bondLog("X"+(i%5),"Y"+(i%7),"fellow",0.5,0.6,"测试留痕");
      var cap=G.world.bondLog.length;
      return {down:{w0:down.w0,w1:down.w1},up:{w0:up.w0,w1:up.w1},shape:shape(down)&&shape(up)&&(npcLog?shape(npcLog):true),
        npcLogged:!!npcLog,rtOK:rtOK,cap:cap,histHas:hist.indexOf("关系怎么变的")>=0,arrow:hist.indexOf("→")>=0};
    });
  })()`);
  ok("关系淡一分、硬一分都记下来，谁跟谁都算数",
    !!s2 && s2.shape && s2.down.w0 > s2.down.w1 && s2.up.w1 > s2.up.w0 && s2.npcLogged, s2);
  ok("留痕字段齐、过一遍存档还认得；旧账多于 120 条只留最近的",
    !!s2 && s2.rtOK && s2.cap === 120, s2 && { rtOK: s2.rtOK, cap: s2.cap });
  ok("人物卡上能看见这一层怎么变、变成多少", !!s2 && s2.histHas && s2.arrow, s2 && { h: s2.histHas, a: s2.arrow });

  /* ③ 跨年代连续：换了几任、过了十年，人还是那个人，履历只增不改，重的那笔账还在 */
  const s3 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515004,"P06");
      simDrainUi();
      simRunYears(3,{persona:"balanced"});
      var pick=null;
      G.world.npcs.forEach(function(n){
        if(pick||n.alive===false||!(n.terms||[]).length)return;
        var age=G.year-fin(n.bornY,G.year-30);
        if(age<20||age>42)return;
        pick=n;
      });
      if(!pick)return {err:"none"};
      var id=pick.id,t0=pick.terms[0].title,tn=pick.terms.length,mt="这是他欠你的一笔旧账。";
      remember(pick,mt,"good");
      var mY0=null;
      (pick.mem||[]).forEach(function(m){if(m.text===mt)mY0=m.y0;});
      var y3=G.year;
      simRunYears(8,{persona:"balanced"});
      var n2=findNpc(id),kept=false,termsKeep=false,alive=!!n2;
      if(n2){
        kept=(n2.mem||[]).some(function(m){return m.text===mt;});
        termsKeep=(n2.terms||[]).length>=tn&&n2.terms[0].title===t0;
      }
      return {id:id,alive:!!(n2&&n2.alive!==false),kept:kept,termsKeep:termsKeep,mY0:mY0,y3:y3,year:G.year};
    });
  })()`);
  ok("十年之后还是同一个人，年轻时的那段履历原样留着", !!s3 && s3.alive && s3.termsKeep, s3);
  ok("当年重的一笔旧账跨着年代还在，年头也还是那一年", !!s3 && s3.kept && s3.mY0 === s3.y3, s3 && { kept: s3.kept, mY0: s3.mY0, y3: s3.y3 });

  /* ④ 故去的人在时间线上留最后一行 */
  const s4 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515005,"P06");
      simDrainUi();
      simRunYears(2,{persona:"balanced"});
      var n=G.npc.boss?findNpc(G.npc.boss.wid):null;
      if(!n)return {err:"no boss"};
      n.alive=false;n.deadYear=G.year-1;n.note="病逝于任上。";
      var rows=npcLifeRows(n);
      var has=null;
      rows.forEach(function(r){if(!has&&r.k==="故去")has=r;});
      var html=npcLifeTimelineHtml(n);
      return {has:!!has,t:has?has.t:"",htmlHas:html.indexOf("故去")>=0};
    });
  })()`);
  ok("故去的人最后一行写着他怎么走的", !!s4 && s4.has && s4.htmlHas, s4);

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}