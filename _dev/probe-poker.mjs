// V18 德州扑克：上桌与底牌、逐街发牌、五个操作的可用/禁用理由、最少加注与不足额全押、
// 边池分层、七选五比牌、NPC 按牌风真决策、筹码守恒、390 宽不横溢、存档往返、
// 牌局台账与风闻、无脚本异常。共 14 项。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-poker.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];G.rank=4;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.poker");
  await sleep(300);

  /* 页内助手：不挂计时器，自己推；每走一步核对筹码守恒；整手自动打完 */
  await page.eval(`(function(){
    HX.poker._manual(true);
    window._pkAudit=function(hands){
      var bad=0,acted=0,st,t,guard,i,h;
      for(h=0;h<(hands||2);h++){
        st=HX.poker.state();
        if(st.on&&st.status!=="betting"){
          var nr=HX.poker.act("next");
          if(!nr||!nr.ok)break;
        }
        guard=0;
        while(guard++<900){
          st=HX.poker.state();
          if(!st.on)break;
          t=0;st.seats.forEach(function(s){t+=s.stack+s.bet;});
          if(Math.round(t+st.pot)!==st.handTotal)bad++;
          if(st.status!=="betting")break;
          if(st.turn===0){
            var r=HX.poker.act(st.toCall>0?"call":"check");
            if(!r||!r.ok)r=HX.poker.act("allin");
            if(!r||!r.ok)HX.poker.act("fold");
          }else{
            HX.poker._step();
          }
          acted++;
        }
      }
      return {bad:bad,acted:acted,st:HX.poker.state()};
    };
    window._pkTotal=function(){
      var st=HX.poker.state(),t=0;
      if(!st.on)return -1;
      st.seats.forEach(function(s){t+=s.stack+s.bet;});
      return Math.round(t+st.pot);
    };
    return true;
  })()`);

  /* 1) 开局：没上桌时给选桌屏；open(4,1000) 建桌、发盲注、记手数 */
  const open = await page.eval(`(function(){
    try{
      var pre={on:HX.poker.state().on,setup:String(HX.poker.screenHtml()).indexOf("牌厅")>=0,
       openBtn:String(HX.poker.screenHtml()).indexOf("HX.pokerPlus.open(")>=0};
      var r=HX.poker.open(4,1000);
      var st=HX.poker.state();
      return {pre:pre,ok:r.ok,on:st.on,sc:st.seatCount,n:st.seats.length,buyIn:st.buyIn,
        sb:st.sb,bb:st.bb,venue:st.venue,handNo:st.handNo,status:st.status,
        button:st.button,sbSeat:st.sbSeat,bbSeat:st.bbSeat,
        sbet:st.seats.map(function(s){return s.bet;}),cur:st.currentBet,bets:st.bets,
        total:st.handTotal,me:st.seats[0].stack};
    }catch(e){return {err:e.message};}
  })()`);
  chk("OPEN 选桌屏→open(4,1000)：四人桌、盲注 5/10、庄位与大小盲落位、盲注已下、全场筹码 4000",
    !!open && !open.err && open.pre.on === false && open.pre.setup && open.pre.openBtn &&
    open.ok && open.on && open.sc === 4 && open.n === 4 && open.buyIn === 1000 &&
    open.sb === 5 && open.bb === 10 && String(open.venue).length > 2 && open.handNo === 1 &&
    open.status === "betting" && open.button === 0 && open.sbSeat === 1 && open.bbSeat === 2 &&
    open.sbet[1] === 5 && open.sbet[2] === 10 && open.cur === 10 && open.bets === 15 &&
    open.total >= 1000 && open.total <= 4000 && open.me === 1000, open);

  /* 2) 底牌：自己两张看得见、别人是 ??；桌上座位数与样式都注入了 */
  const hole = await page.eval(`(function(){
    try{
      var st=HX.poker.state();
      var html=String(HX.poker.screenHtml());
      var seats=(html.match(/class="pk-seat/g)||[]).length;
      var style=document.getElementById("pk-style-v1");
      return {me:st.seats[0].cards,npc:st.seats.slice(1).map(function(s){return s.cards;}).join("|"),
        hasHide:html.indexOf("pk-card back")>=0,backs:(html.match(/pk-card back/g)||[]).length,seats:seats,style:!!style,
        css:style?String(style.textContent).indexOf(".pk-seat")>=0:false,
        hasPot:html.indexOf("pk-pot")>=0,hasBoard:html.indexOf("pk-board")>=0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("HOLE 底牌：自己两张明牌、同桌全是 ??，桌上四把椅子、pot/board 都在，样式表注入 .pk-",
    !!hole && !hole.err && hole.me.length === 2 && hole.me[0] !== "??" && hole.me[1] !== "??" &&
    hole.npc.indexOf("??") >= 0 && hole.hasHide && hole.backs === 6 && hole.seats === 4 && hole.style && hole.css &&
    hole.hasPot && hole.hasBoard, hole);

  /* 3) 逐街发牌：整手打完，公共牌按 0/3/4/5 张逐街记下，结算有底池 */
  const board = await page.eval(`(function(){
    try{
      var a=_pkAudit(1);
      var st=a.st,h=(st.boardHist||[]).map(function(b){return b.street+":"+b.n;}).join(",");
      return {act:a.acted,status:st.status,hist:h,board:st.board.length,
        type:st.result&&st.result.type,pot:st.result&&st.result.potTotal};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BOARD 逐街：翻牌前 0 张→翻牌 3→转牌 4→河牌 5，整手收完并结算底池",
    !!board && !board.err && board.act > 5 && board.status === "over" &&
    /pre:0,flop:3,turn:4,river:5/.test(board.hist || "") && board.board === 5 &&
    (board.type === "showdown" || board.type === "fold") && board.pot > 0, board);

  /* 4) 五个操作：按牌面给出可用/禁用，禁用都带理由，禁用项真点下去会被挡住 */
  const ops = await page.eval(`(function(){
    try{
      function mk(stack,cur,minR){
        return HX.poker._force({seats:[
          {id:"pc",name:"我",isMe:true,stack:stack,cards:["As","Kd"]},
          {id:"n1",name:"甲",stack:1000,cards:["7c","7d"]},
          {id:"n2",name:"乙",stack:1000,cards:["8c","8d"]}
        ],board:["Ah","2c","9d"],street:"flop",pot:150,currentBet:cur,minRaise:minR||20,turn:0,status:"betting"});
      }
      function pick(st){
        var o={};st.actions.forEach(function(a){o[a.k]={ok:a.ok,why:a.why,label:a.label};});return o;
      }
      var A=pick(mk(500,0,20));
      var B=pick(mk(50,100,100));
      var C=pick(mk(0,0,20));
      mk(50,100,100);
      var blocked2=HX.poker.act("check");
      return {A:A,B:B,C:C,
        b2:!!(blocked2&&blocked2.ok===false&&/不能过牌/.test(blocked2.err||"")),err2:blocked2&&blocked2.err};
    }catch(e){return {err:e.message};}
  })()`);
  chk("OPS 过牌/跟注/加注/弃牌/全押按注况可用：无人下注时跟注禁用有理由、只够跟注时加注禁用、没筹码全押禁用，禁用项点不动（b2：" +
    (ops && ops.err2 ? ops.err2 : "") + "）",
    !!ops && !ops.err && ops.A.check.ok && !ops.A.call.ok && /没人下注/.test(ops.A.call.why || "") &&
    ops.A.raise.ok && ops.A.fold.ok && ops.A.allin.ok &&
    !ops.B.check.ok && /不能过牌/.test(ops.B.check.why || "") && ops.B.call.ok &&
    !ops.B.raise.ok && /只够跟注或全押/.test(ops.B.raise.why || "") &&
    !ops.C.call.ok && !ops.C.raise.ok && /没有筹码/.test(ops.C.raise.why || "") &&
    !ops.C.allin.ok && /没有筹码/.test(ops.C.allin.why || "") && ops.C.check.ok &&
    ops.b2 && /不能过牌/.test(ops.err2 || ""), ops);

  /* 5) 加注合法性：低于最少加注、超过手上筹码都拒；正好最少加注、不足额全押可以 */
  const raise = await page.eval(`(function(){
    try{
      function mk(stack,cur,minR){
        return HX.poker._force({seats:[
          {id:"pc",name:"我",isMe:true,stack:stack,cards:["As","Kd"]},
          {id:"n1",name:"甲",stack:1000,cards:["7c","7d"]},
          {id:"n2",name:"乙",stack:1000,cards:["8c","8d"]}
        ],board:["Ah","2c","9d"],street:"flop",pot:300,currentBet:cur,minRaise:minR,turn:0,status:"betting"});
      }
      mk(400,100,100);
      var low=HX.poker.act("raise",150);
      var over=HX.poker.act("raise",900);
      var ok=HX.poker.act("raise",200);
      var s1=HX.poker.state();
      mk(150,100,100);
      var all=HX.poker.act("allin");
      var s2=HX.poker.state();
      return {low:low.ok,lowErr:low.err,over:over.ok,overErr:over.err,ok:ok.ok,
        bet:s1.seats[0].bet,cur:s1.currentBet,minR:s1.minRaise,
        all:all.ok,allCur:s2.currentBet,allMin:s2.minRaise,allIn:s2.seats[0].allIn};
    }catch(e){return {err:e.message};}
  })()`);
  chk("RAISE 加注合法性：加 150 被拒（最少到 200）、加到 900 被拒（只有 400）；到 200 成、最少加注额更新；150 全押可以（不足额也收）",
    !!raise && !raise.err && raise.low === false && /最少要加注到 200/.test(raise.lowErr || "") &&
    raise.over === false && /你只有 400/.test(raise.overErr || "") &&
    raise.ok && raise.bet === 200 && raise.cur === 200 && raise.minR === 100 &&
    raise.all && raise.allCur === 150 && raise.allMin === 100 && raise.allIn, raise);

  /* 6) 边池：200/400/1000 三层合并；实打一局 400 短码赢主池、1000 赢边池 */
  const side = await page.eval(`(function(){
    try{
      var p1=HX.poker._pots([400,1000,1000],[false,false,false]);
      var p2=HX.poker._pots([400,1000,1000,200],[false,false,false,true]);
      var st=HX.poker._force({seats:[
        {id:"pc",name:"我",isMe:true,stack:0,total:400,allIn:true,cards:["Ac","Ad"]},
        {id:"n1",name:"甲",stack:0,total:1000,allIn:true,cards:["Ks","Kc"]},
        {id:"n2",name:"乙",stack:0,total:1000,allIn:true,cards:["Qs","Qc"]}
      ],board:["As","Kd","7c","2h","9s"],street:"river",pot:0,currentBet:0,turn:0,status:"betting"});
      var sh=HX.poker._toShowdown();
      var r=sh.result;
      var t=0;sh.seats.forEach(function(s){t+=s.stack;});
      return {p1:p1,p2:p2,type:r&&r.type,
        amts:(r.pots||[]).map(function(x){return x.amt;}),
        ids:(r.pots||[]).map(function(x){return (x.ids||[]).join("+");}),
        names:(r.pots||[]).map(function(x){return (x.winners||[]).join("、");}),
        stacks:sh.seats.map(function(s){return s.stack;}),total:t,handTotal:sh.handTotal};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SIDEPOT 边池：400/1000/1000 分主池 1200 与边池 1200（弃牌者的 200 只进最低层并合并）；实打 400 短码收主池、1000 收边池，总额守恒",
    !!side && !side.err &&
    side.p1.length === 2 && side.p1[0].amt === 1200 && side.p1[0].elig.join("+") === "0+1+2" &&
    side.p1[1].amt === 1200 && side.p1[1].elig.join("+") === "1+2" &&
    side.p2.length === 2 && side.p2[0].amt === 1400 && side.p2[1].amt === 1200 &&
    side.p2[1].elig.join("+") === "1+2" &&
    side.type === "showdown" && side.amts.join(",") === "1200,1200" &&
    side.ids.join(",") === "0,1" && side.stacks.join(",") === "1200,1200,0" &&
    side.total === side.handTotal && side.total === 2400, side);

  /* 7) 比牌：七选五取最大，同花顺/葫芦/轮子顺/同花都认得 */
  const ev = await page.eval(`(function(){
    try{
      var e1=HX.poker._eval(["As","Ks","Qs","Js","Ts"]);
      var e2=HX.poker._eval(["Ah","Ad","Ac","Kd","Ks","2c","7h"]);
      var e3=HX.poker._eval(["Ah","2d","3c","4s","5h"]);
      var e4=HX.poker._eval(["Ah","Kh","Qh","Jh","9h"]);
      var e5=HX.poker._eval(["Ah","Ad","7c","7d","Qs","9h","2c"]);
      var e6=HX.poker._eval(["2h","5c","9d","Js","Kh"]);
      var e7=HX.poker._eval(["Ah","Ad","Ac","As","Kd","Qs","2c"]);
      return {c1:e1.cat,c2:e2.cat,n2:e2.hand,b2:e2.best.length,c3:e3.cat,
        c4:e4.cat,c5:e5.cat,c6:e6.cat,c7:e7.cat,n7:e7.hand};
    }catch(e){return {err:e.message};}
  })()`);
  chk("EVAL 比牌七选五：同花顺8、葫芦6（A带K）、轮子顺4、同花5、两对2、高牌0、四条7",
    !!ev && !ev.err && ev.c1 === 8 && ev.c2 === 6 && /葫芦/.test(ev.n2 || "") && ev.b2 === 5 &&
    ev.c3 === 4 && ev.c4 === 5 && ev.c5 === 2 && ev.c6 === 0 && ev.c7 === 7 &&
    /四条/.test(ev.n7 || ""), ev);

  /* 8) NPC 真决策：同一手牌同一赔率下，五种牌风打出不同招；同风格同种子可复现 */
  const ai = await page.eval(`(function(){
    try{
      var ctx={hole:["As","Kd"],board:["Ah","7c","2d"],pot:300,currentBet:100,stack:900};
      var sig={},i,j,k,kind;
      var styles=["激进","保守","计算","情绪","新手"];
      styles.forEach(function(s){
        var arr=[];
        for(j=1;j<=4;j++){
          var d=HX.poker._ai(s,j,ctx);
          arr.push(d.kind+(d.amount?(":"+d.amount):""));
        }
        sig[s]=arr.join(",");
      });
      var seen={},uniq=0,folds=0,raises=0,calls=0;
      for(k in sig){
        if(!seen[sig[k]]){seen[sig[k]]=1;uniq++;}
        sig[k].split(",").forEach(function(x){
          if(x.indexOf("fold")===0)folds++;
          else if(x.indexOf("raise")===0||x.indexOf("allin")===0)raises++;
          else if(x.indexOf("call")===0)calls++;
        });
      }
      var a=HX.poker._ai("计算",9,ctx),b=HX.poker._ai("计算",9,ctx);
      var c=HX.poker._ai("新手",9,{hole:["2d","7c"],board:["Ah","Kd","9s"],pot:60,currentBet:10,stack:900});
      return {uniq:uniq,folds:folds,raises:raises,calls:calls,same:a.kind===b.kind&&a.amount===b.amount,
        tight:HX.poker._styleOf({trait:"谨小慎微"}),loose:HX.poker._styleOf({trait:"锋芒毕露"}),
        calc:HX.poker._styleOf({trait:"绵里藏针"}),rookie:HX.poker._styleOf({trait:"书生气重"}),
        ck:c&&c.kind,keys:sig};
    }catch(e){return {err:e.message};}
  })()`);
  chk("AI 牌风可分：五种性格在同牌同赔率下至少三种不同招、弃/跟/加都有出现，同风格同种子可复现；性情映射到牌风",
    !!ai && !ai.err && ai.uniq >= 3 && ai.folds > 0 && ai.raises > 0 && ai.calls > 0 && ai.same &&
    ai.tight === "保守" && ai.loose === "激进" && ai.calc === "计算" && ai.rookie === "新手" &&
    /^(fold|call|raise|check|allin)/.test(ai.ck || ""), ai);

  /* 9) 筹码守恒：连打三手，每一步「台上筹码+注+池」都等于开局筹码 */
  const keep = await page.eval(`(function(){
    try{
      HX.poker.close();
      var r=HX.poker.open(4,1000);
      var a=_pkAudit(3);
      return {ok:r.ok,bad:a.bad,acted:a.acted,hands:a.st.stat.hands,
        total:_pkTotal(),handTotal:a.st.handTotal,status:a.st.status};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CONSERVE 连打三手：每一步筹码+注+底池=开局筹码，无凭空生钱/丢钱",
    !!keep && !keep.err && keep.ok && keep.bad === 0 && keep.acted > 30 && keep.hands >= 2 &&
    keep.total === keep.handTotal && keep.total > 0, keep);

  /* 12) 台账：每手进 G.pokerLog，字段齐（手数/年月/场地/底池/净赢/座位/熟人/风险） */
  const rec = await page.eval(`(function(){
    try{
      var L=G.pokerLog||[];
      var H2=L.filter(function(x){return x.type!=="rebuy";});
      var e=H2[H2.length-1]||{};
      return {n:L.length,cap:L.length<=80,fields:{n:e.n,y:e.y,m:e.m,venue:e.venue,type:e.type,
        buyIn:e.buyIn,pot:e.pot,net:e.net,me:e.me,seats:Array.isArray(e.seats)&&e.seats.length>0,
        fam:Array.isArray(e.fam),risk:e.risk,why:typeof e.why,note:e.note},
        risk:e.risk,note:String(e.note||"").slice(0,50),seats:e.seats};
    }catch(e){return {err:e.message};}
  })()`);
  chk("RECORD 牌局台账：G.pokerLog 每手一条，手数/年月/场地/类型/买入/底池/净赢/余码/座位/熟人/风险/说明齐全",
    !!rec && !rec.err && rec.n >= 2 && rec.cap && rec.fields.n > 0 && rec.fields.y > 0 && rec.fields.m > 0 &&
    String(rec.fields.venue).length > 2 && /^(showdown|fold)$/.test(rec.fields.type) &&
    rec.fields.buyIn === 1000 && rec.fields.pot >= 0 && typeof rec.fields.net === "number" &&
    rec.fields.me >= 0 && rec.fields.seats && rec.fields.fam && /^[低中高]$/.test(rec.risk) &&
    rec.fields.why === "string" && /第\d+局/.test(rec.note), rec);

  /* 13) 风闻：输赢与底池写进 G.log（牌桌一行，同桌熟人看得见） */
  const wind = await page.eval(`(function(){
    try{
      var hits=(G.log||[]).filter(function(x){return String(x.text||"").indexOf("牌桌")>=0;});
      var t=hits.length?String(hits[0].text):"";
      return {n:hits.length,text:t,hasNet:/净赢|净输|不输不赢/.test(t),hasPot:/底池/.test(t),
        cls:hits.length?hits[0].cls:""};
    }catch(e){return {err:e.message};}
  })()`);
  chk("WIND 风闻：牌桌一行进 G.log，写清净输赢与底池（同桌熟人也会被点名）",
    !!wind && !wind.err && wind.n >= 1 && wind.hasNet && wind.hasPot, wind);

  /* 11) 存档往返：桌子、座位、底牌、台账原样回来 */
  const trip = await page.eval(`(function(){
    try{
      var st=HX.poker.state();
      var snap={sc:st.seatCount,hn:st.handNo,pot:st.pot,turn:st.turn,
        cards:st.seats[0].cards.join(""),npc:st.seats.slice(1).map(function(s){return s.stack;}).join(","),
        log:(G.pokerLog||[]).length,debt:st.seats[0].stack};
      save();flushSave();
      G=null;continueGame();
      var s2=HX.poker.state();
      return {on:s2.on&&!!G.poker,sc:s2.seatCount===snap.sc,hn:s2.handNo===snap.hn,pot:s2.pot===snap.pot,
        cards:s2.seats&&s2.seats[0].cards.join("")===snap.cards,
        npc:s2.seats&&s2.seats.slice(1).map(function(s){return s.stack;}).join(",")===snap.npc,
        log:(G.pokerLog||[]).length===snap.log&&snap.log>0,stack:s2.seats&&s2.seats[0].stack===snap.debt,
        snap:snap};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 读档往返：牌桌、座次、底牌、各家筹码、牌局台账原样回来（不重开一手）",
    !!trip && !trip.err && trip.on && trip.sc && trip.hn && trip.pot && trip.cards && trip.npc &&
    trip.log && trip.stack, trip);

  /* 12) 现金联动：开桌买入从现金户扣、离桌把余码退回；钱不够上不了桌；再点离桌不重复退款 */
  const cash = await page.eval(`(function(){
    try{
      HX.poker.close();
      var W=HX.wealth._state();
      if(!W)return {err:"no wealth"};
      W.cash=5000;
      var r1=HX.poker.open(4,1000,{cash:1});
      var afterIn=+W.cash;
      var mode=!!(G.poker&&G.poker.cashMode);
      G.poker.turn=0;
      var stk=G.poker.seats[0].stack;
      var r2=HX.poker.close();
      var afterOut=+W.cash;
      var r3=HX.poker.close();
      var afterDup=+W.cash;
      W.cash=300;
      var r4=HX.poker.open(4,1000,{cash:1});
      var afterPoor=+W.cash;
      return {r1:r1.ok,inOk:afterIn===4000,mode:mode,stk:stk,r2:r2.ok,
        outOk:afterOut===4000+stk,dupOk:afterDup===afterOut&&r3.ok,
        poor:(r4&&r4.ok)===false,poorErr:r4&&r4.err,poorKeep:afterPoor===300};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CASH 现金桌：买入 1000 从现金户扣（5000→4000）、离桌按余码退回，再点离桌不重复退；现金不够上不了桌且分文不动",
    !!cash && !cash.err && cash.r1 && cash.inOk && cash.mode && cash.stk === 1000 &&
    cash.r2 && cash.outOk && cash.dupOk &&
    cash.poor && /现金不够/.test(cash.poorErr || "") && cash.poorKeep, cash);

  /* 10) 390 宽：六人桌一屏放得下，不横溢；牌桌、公共牌、按钮、理由都在 */
  await page.eval(`(function(){
    HX.poker._force({seats:[
      {id:"pc",name:"我",isMe:true,stack:600,total:200,cards:["As","Ks"]},
      {id:"n1",name:"甲",stack:600,total:200,cards:["7c","7d"]},
      {id:"n2",name:"乙",stack:600,total:200,cards:["8c","8d"]},
      {id:"n3",name:"丙",stack:600,total:200,cards:["9c","9d"]},
      {id:"n4",name:"丁",stack:600,total:200,cards:["Jc","Td"]},
      {id:"n5",name:"戊",stack:600,total:200,cards:["3c","3d"]}
    ],board:["Ah","Qd","7s","2c","9h"],street:"river",pot:1200,currentBet:100,minRaise:100,turn:0,status:"betting"});
    G.screen="poker";location.hash="#/game";
    document.getElementById("app").innerHTML=HX.poker.screenHtml();
    return true;
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const ui = await page.eval(`(function(){
    try{
      document.getElementById("app").innerHTML=HX.poker.screenHtml();
      var app=document.getElementById("app");
      var bet={over:document.documentElement.scrollWidth-window.innerWidth,
        overApp:app.scrollWidth-app.clientWidth,inner:window.innerWidth,
        seats:document.querySelectorAll(".pk-seat").length,
        cards:document.querySelectorAll(".pk-board .pk-card").length,
        btns:document.querySelectorAll(".pk-act .pk-a").length,
        why:!!document.querySelector(".pk-why"),
        ctx:!!document.querySelector(".pk-act .pk-ctx"),
        log:!!document.querySelector(".pk-log"),
        top:!!document.querySelector(".screen .screen-top .st-t"),
        raise:!!document.getElementById("pkRaise")};
      HX.poker._toShowdown();
      document.getElementById("app").innerHTML=HX.poker.screenHtml();
      var over2=document.documentElement.scrollWidth-window.innerWidth;
      bet.over2=over2;
      bet.res=!!document.querySelector(".pk-res");
      bet.talk=!!document.querySelector(".pk-res .pk-talk");
      bet.talkTxt=(document.querySelector(".pk-res .pk-talk")||{}).textContent||"";
      bet.win=document.querySelectorAll(".pk-seat.pk-win").length;
      bet.next=!!document.querySelector(".pk-act .pk-a");
      return bet;
    }catch(e){return {err:e.message};}
  })()`);
  await page.shot("_dev/shots/v18-poker-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(250);
  chk("UI390 六人桌 390 宽不横溢；六座、五张公共牌、五个操作与理由、摊牌结算与同桌闲话都在",
    !!ui && !ui.err && ui.over <= 1 && ui.overApp <= 1 && ui.over2 <= 1 && ui.seats === 6 &&
    ui.cards === 5 && ui.btns >= 5 && ui.why && ui.ctx && ui.log && ui.top && ui.raise &&
    ui.res && ui.talk && String(ui.talkTxt).length > 6 && ui.win >= 1 && ui.next, ui);

  await page.eval(`(function(){
    document.getElementById("app").innerHTML=HX.poker.screenHtml();
    return true;
  })()`);
  await sleep(250);
  await page.shot("_dev/shots/v18-poker-table.png");

  /* 15) 卡面动效只在真发新牌时放一次：同一状态重绘不再弹；逐街只弹新发的牌 */
  const fx = await page.eval(`(function(){
    try{
      var P=HX.poker, st=P.state();
      if(!st.on)return {err:"no table"};
      if(st.status!=="over")P._toShowdown();
      var r=P.act("next");
      st=P.state();
      function cnt(){return document.querySelectorAll(".pk-card.anim").length;}
      var a0=cnt();                       /* 新一手发底牌：入场的底牌在弹 */
      render(); var a1=cnt();             /* 同一状态重绘：不该再弹 */
      P._force({board:["7h","Jc","10c"]});
      var f0=cnt();                       /* 翻牌：只有三张新公共牌在弹 */
      render(); var f1=cnt();
      P._force({board:["7h","Jc","10c","Ad","Kh"]});
      var f2=cnt();                       /* 转河连发：只弹后两张 */
      render(); var f3=cnt();
      return {ok:r&&r.ok,handNo:st.handNo,seats:st.seats.length,a0:a0,a1:a1,f0:f0,f1:f1,f2:f2,f3:f3};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FX 卡面动效只在新牌落下时放一次：同状态重绘不弹，翻牌只弹 3 张、转河只弹后 2 张",
    !!fx && !fx.err && fx.ok && fx.a0 >= 4 && fx.a1 === 0 && fx.f0 === 3 && fx.f1 === 0 &&
    fx.f2 === 2 && fx.f3 === 0, fx);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (15 - bad) + "/15 passed");
}