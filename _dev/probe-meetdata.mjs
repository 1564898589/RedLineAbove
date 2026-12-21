// 0.75.0 会上发言接地：数据句只念真数（本级账本/本地态势/个人栏），无账不编数；
// 一场会里数据句不重复；同种子同输出；来路「统考第一」与故旧先容、老乡镇两对矛盾划掉。
// 用法：HX_BASE=http://127.0.0.1:8781/index.html node _dev/cdp.mjs _dev/probe-meetdata.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8781/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.rank=4;G.queue=[];G.lastMeetMo=0;G.energy=100;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && typeof openMeeting==='function'");
  await sleep(300);

  await page.eval(`(function(){
    window._mdOpen=function(k){
      for(var i=0;i<6;i++){
        G.screen=null;G.queue=[];G.energy=100;G.rank=4;
        G.month=(G.month%12)+1;G.lastMeetMo=-1;
        try{openMeeting(k);}catch(e){}
        if(G.meetState&&G.meetState.phase==="agenda")return G.meetState;
      }
      return null;
    };
    window._mdAgenda=function(id){
      var src=null;AGENDAS.forEach(function(a){if(a.id===id)src=a;});
      var ag=deep(src);G.meetState.agendas[0]=ag;G.meetState.idx=0;
      return ag;
    };
    return true;
  })()`);

  /* 1) 每个议题的数据句要么为空，要么只用真数：句中出现的金额都能在本级账本里对上 */
  const truth = await page.eval(`(function(){
    try{
      var L=selfJurisLedger(),V=G.local||{},S=G.stats||{};
      var keys=Object.keys(MEET_DATA);
      var out={topics:keys,emit:0,allAmtOk:true,bad:[],samples:[]};
      var allowed={"budget":[], "debt":[], "project":[]};
      function amountKnown(s){
        var toks=s.match(/-?[\\d.,]+ ?亿|\\d+ 万/g)||[];
        for(var i=0;i<toks.length;i++){
          var t=toks[i].trim();
          if(t.indexOf("亿")>=0){
            var n=parseFloat(t);
            var okL=L&&[L.revenue,L.expenditure,L.balance,L.budget,L.debt,L.taxIncome,L.investment].some(function(v){
              return v!==undefined&&Math.abs(Math.round(v/1000)/10-n)<0.011;});
            if(!okL)return t;
          }else{
            var m=parseInt(t,10);
            var okM=L&&[L.revenue,L.expenditure,L.balance,L.budget,L.debt,L.taxIncome,L.investment].some(function(v){
              return v!==undefined&&Math.abs(Math.abs(v)-m)<=0;});
            if(!okM)return t;
          }
        }
        return "";
      }
      var dimOk={"livelihood":V.livelihood,"eco":V.environment,"safety":V.safety,"reform":V.economy};
      var statOk={"cadre":S.trust,"discipline":S.integrity,"policy":S.popularity};
      keys.forEach(function(k){
        var arr=MEET_DATA[k](L)||[];
        arr.forEach(function(s){
          out.emit++;
          if(allowed[k]){
            var miss=amountKnown(s);
            if(miss){out.allAmtOk=false;out.bad.push(k+":"+miss);}
          }else if(dimOk[k]!==undefined){
            if(s.indexOf(Math.round(dimOk[k])+" 分")<0){out.allAmtOk=false;out.bad.push(k+":分");}
          }else if(statOk[k]!==undefined){
            if(s.indexOf(Math.round(statOk[k]||0)+" 分")<0){out.allAmtOk=false;out.bad.push(k+":分");}
          }
        });
        if(arr.length)out.samples.push(k+"->"+arr[0]);
      });
      out.ledger=!!L;
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  chk("DATA-TRUTH 十个议题的数据句逐条对账：金额在本级账本里、分数与本地态势/个人栏一致，没有查无出处的数",
    !!truth && !truth.err && truth.ledger && truth.emit >= 8 && truth.allAmtOk, truth && {emit: truth.emit, bad: truth.bad, err: truth.err});

  /* 2) 无账不编数：把本级账本摘掉，钱那三类议题不出数句，分数类照常 */
  const noledger = await page.eval(`(function(){
    try{
      var row=selfJurisRow();var keep=row?row.ledger:null;
      if(row)row.ledger=null;
      var out={budget:(MEET_DATA.budget(null)||[]).length,
        debt:(MEET_DATA.debt(null)||[]).length,
        project:(MEET_DATA.project(null)||[]).length,
        livelihood:(MEET_DATA.livelihood(null)||[]).length};
      if(row)row.ledger=keep;
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  chk("DATA-NOFAB 账本缺位时预算/债务/项目三题一句数都不编；分数类议题照常拿本地态势",
    !!noledger && !noledger.err && noledger.budget === 0 && noledger.debt === 0 &&
    noledger.project === 0 && noledger.livelihood === 1, noledger);

  /* 3) 真会现场：预算题表决后，逐人表态里至少有一句把钱念出来，且数字对得上账本 */
  const live = await page.eval(`(function(){
    try{
      var ms=_mdOpen("exec");if(!ms)return {err:"no meeting"};
      _mdAgenda("bud_budget");
      ms.attendees.forEach(function(id){var n=findNpc(id);if(n)n.follow=true;});
      var L=selfJurisLedger();
      meetingVote(0);
      var rows=[].slice.call(document.querySelectorAll(".att-said")).map(function(h){return h.textContent;});
      var money=rows.filter(function(s){return /收入|支出|结余|短口|盘子/.test(s);});
      var revHit=money.some(function(s){return s.indexOf(fmtWan(L.revenue))>=0;});
      var expHit=money.some(function(s){return s.indexOf(fmtWan(L.expenditure))>=0;});
      return {rows:rows.length,money:money.length,revHit:revHit,expHit:expHit,
        sample:money[0]||"",rev:fmtWan(L.revenue),exp:fmtWan(L.expenditure)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DATA-LIVE 预算题真表决：结果页的逐人表态里有人把本级收入/支出念出来，数字与账本一字不差",
    !!live && !live.err && live.money >= 1 && live.revHit && live.expHit, live && {money: live.money, sample: live.sample, err: live.err});
  const shotOk = await page.eval(`(function(){
    var els=[].slice.call(document.querySelectorAll(".att-said"));
    var t=els.filter(function(h){return /账我核过|全年盘子|债务余额/.test(h.textContent);})[0];
    if(!t)return false; t.scrollIntoView({block:"center"}); return true;
  })()`);
  if (shotOk) { await sleep(300); await page.shot("_dev/shots/v075-meetdata.png"); }

  /* 4) 一场会里数据句不复读：同一句数只由一个人说 */
  const dedupe = await page.eval(`(function(){
    try{
      var id=G.meetState.attendees[0];
      var ag={topic:"budget"},used=[],hits=[];
      for(var i=0;i<4;i++){
        var s=meetSpeech(id,"support",0,9001+i*77,used,ag);
        (s.match(/账我核过|全年盘子/g)||[]).forEach(function(w){hits.push(w);});
      }
      var firstLine=null;
      for(var j=0;j<used.length;j++){if(/账我核过|全年盘子/.test(used[j])){firstLine=used[j];break;}}
      var dupCount=used.filter(function(s){return s===firstLine;}).length;
      return {clauses:hits.length,dupCount:dupCount,used:used.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DATA-ONCE 同一场会里同一条数据句只出现一次（撞上就整句舍弃，不换个字重说）",
    !!dedupe && !dedupe.err && dedupe.clauses >= 1 && dedupe.dupCount === 1, dedupe);

  /* 5) 同种子同输出：现算不落存档，反复调用逐字相同 */
  const det = await page.eval(`(function(){
    try{
      var id=G.meetState.attendees[0];
      var ag={topic:"project"};
      var a=meetSpeech(id,"oppose",-0.5,424242,[],ag);
      var b=meetSpeech(id,"oppose",-0.5,424242,[],ag);
      var c=meetSpeech(id,"oppose",-0.5,424242,[],{topic:"eco"});
      return {same:a===b,diff:a!==c,len:a.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DATA-DET 同种子同议题逐字相同，换议题换数据句；台词现算、不进存档",
    !!det && !det.err && det.same && det.diff && det.len >= 12, det);

  /* 6) 来路：统考第一与故旧先容、老乡镇两对划掉，并读表里不再留这两句 */
  const origin = await page.eval(`(function(){
    try{
      var a=debugCheckOriginRead();
      var b1=originTraitRead("connected","topscorer");
      var b2=originTraitRead("veteran","topscorer");
      var w1=originTraitBlock("connected","topscorer");
      var w2=originTraitBlock("veteran","topscorer");
      var s1=originTraitRead("student","topscorer"),s2=originTraitRead("worker","topscorer");
      return {ok:a.ok,flags:(a.flags||[]).slice(0,4),blocked1:!!w1,blocked2:!!w2,
        read1:b1,read2:b2,keep1:!!s1,keep2:!!s2};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ORIGIN 来路自检通过：「故旧先容×统考第一」「老乡镇×统考第一」两对划掉并写清对不上的地方，其余并读照旧",
    !!origin && !origin.err && origin.ok && origin.blocked1 && origin.blocked2 &&
    !origin.read1 && !origin.read2 && origin.keep1 && origin.keep2, origin);

  /* 7) 划掉的两格在报到屏上真消失：同一份成长环境口径下，选故旧先容比选调生少一格，少的正是统考第一 */
  const screen = await page.eval(`(function(){
    try{
      function left(o){return PC_TRAITS.filter(function(t){return !bgTraitBlocked(o,t.key);})
        .map(function(t){return t.key;});}
      var a=left("connected"),b=left("student");
      return {aN:a.length,bN:b.length,aHas:a.indexOf("topscorer")>=0,bHas:b.indexOf("topscorer")>=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ORIGIN-UI 同一口径下「选调生」有「统考第一」可选，「故旧先容」没有这一格",
    !!screen && !screen.err && !screen.aHas && screen.bHas, screen);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}