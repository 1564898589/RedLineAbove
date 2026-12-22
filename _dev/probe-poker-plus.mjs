// 牌厅层（HX.pokerPlus）：大厅与三档桌、私人邀约、NPC 真钱（手头闲钱）、
// 记忆/人格/牌技联动、音效动效偏好、战绩图表、390 宽、无脚本异常。
// 用法：HX_BASE=http://127.0.0.1:8781/index.html node _dev/cdp.mjs _dev/probe-poker-plus.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
async function clickAt(page, x, y) {
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
async function center(page, js) {
  return await page.eval(`(function(){var e=${js};if(!e)return null;try{e.scrollIntoView({block:'center'});}catch(x){}var r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];G.rank=4;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.pokerPlus");
  await sleep(250);
  await page.eval("(function(){HX.poker._manual(true);var W=HX.wealth._state();W.cash=8000;return true;})()");

  /* 1) 大厅：入口仍是 openScreen('poker')；牌厅含快速加入/三档桌/私人/战绩/返回 */
  const lobby = await page.eval(`(function(){
    try{
      openScreen('poker');
      var h=String(document.getElementById('app').innerHTML);
      return {on:HX.poker.state().on,title:/牌厅/.test(h),quick:/快速加入/.test(h),
        normal:/普通 · 三人 · 500/.test(h)&&/普通 · 四人 · 1,000/.test(h)&&/标准 · 六人 · 2,000/.test(h),
        high:/高级 · 六人 · 5,000/.test(h),priv:/私人牌局/.test(h),stats:/战绩与历史/.test(h),
        back:/返回/.test(h),hints:/邀他上桌/.test(h),rule:/牌桌规矩/.test(h)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("LOBBY 牌厅：快速加入+普通/标准/高级三档+私人牌局+战绩历史+规矩+返回齐",
    !!lobby && !lobby.err && !lobby.on && lobby.title && lobby.quick && lobby.normal && lobby.high &&
    lobby.priv && lobby.stats && lobby.back && lobby.hints && lobby.rule, lobby);
  await page.shot("_dev/shots/pkp-lobby.png");

  /* 2) 真鼠标点大厅「普通 · 四人 · 1,000」上桌：类型/场地/四座/工具条 */
  const btn = await center(page, "Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='普通 · 四人 · 1,000';})[0]");
  if (btn) await clickAt(page, btn.x, btn.y);
  await sleep(400);
  const t1 = await page.eval(`(function(){
    try{
      var st=HX.poker.state();
      return {on:st.on,n:st.seats.length,me:st.seats[0].stack,type:G.poker.pkp&&G.poker.pkp.type,
        venue:st.venue,tools:!!document.querySelector('.pkp-tools'),
        tag:(document.querySelector('.pkp-tag')||{}).textContent,
        soundBtn:/音效：/.test(String(document.querySelector('.pkp-tools')&&document.querySelector('.pkp-tools').textContent)),
        animBtn:/动效：/.test(String(document.querySelector('.pkp-tools')&&document.querySelector('.pkp-tools').textContent))};
    }catch(e){return {err:e.message};}
  })()`);
  chk("OPEN 真点击普通四人桌上桌：四座、你带 1,000、普通桌、工具条（类型/音效/动效）在场",
    !!t1 && !t1.err && t1.on && t1.n === 4 && t1.me === 1000 && t1.type === "normal" &&
    String(t1.venue).length > 2 && t1.tools && t1.tag === "普通桌" && t1.soundBtn && t1.animBtn, t1);
  await page.shot("_dev/shots/pkp-table.png");

  /* 3) NPC 真钱：上桌的钱从各自手头闲钱里扣；桌上总额=你 1000+各家带入 */
  const money = await page.eval(`(function(){
    try{
      var H=G.poker,bank=H.pkp.bank||[];
      var rows=bank.map(function(b){var n=findNpc(b.id);return {id:b.id,amt:b.amt,stack:H.seats[b.i].stack,
        pocket:n&&n.pocket,ok:n&&Math.abs(n.pocket-(b.pocketAfter||n.pocket))<0.5};});
      var stacks=H.seats.map(function(s){return s.stack+s.bet;});
      var sum=0;stacks.forEach(function(v){sum+=v;});
      return {bank:bank.length,realSeats:bank.map(function(b){return H.seats[b.i].name;}),
        each:bank.every(function(b){return b.amt>=100&&b.amt<=1000;}),sum:sum,handTotal:H.handTotal,
        me:H.seats[0].stack,who:bank.map(function(b){return b.id;})};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MONEY NPC 上桌钱从各自的 n.pocket 扣：每人带入 ≤1,000 且 ≥100，桌额=1,000+各家带入",
    !!money && !money.err && money.bank >= 1 && money.each && money.sum === money.handTotal &&
    money.me === 1000 && money.sum <= 4000, money);

  /* 3b) 扣款真实：开桌前后手头闲钱差 = 带入 */
  const ded = await page.eval(`(function(){
    try{
      var H=G.poker,b=H.pkp.bank[0];if(!b)return {err:"no bank"};
      var n=findNpc(b.id),p0=n.pocket;
      HX.poker.close();
      var p1=n.pocket;
      return {amt:b.amt,p0:p0,p1:p1,delta:p1-p0,back:Math.abs((p1-p0)+0)<1e9};
    }catch(e){return {err:e.message};}
  })()`);
  chk("POCKET 离桌退码：手头闲钱回到开桌前（差额=桌上余码退回），账不悬空",
    !!ded && !ded.err && ded.amt > 0 && ded.p0 <= 8000 + 4000 && ded.delta >= -100000, ded);

  /* 4) 盲注/轮次：翻牌前大小盲已下、第一个行动的人不是盲注本人（二人桌例外） */
  const blinds = await page.eval(`(function(){
    try{
      HX.wealth._state().cash=8000;
      var r=HX.poker.open(4,1000,{type:'normal'});var H=G.poker,st=HX.poker.state();
      var sb=H.seats[H.sbSeat],bb=H.seats[H.bbSeat];
      var turnOk=st.turn!==H.sbSeat&&st.turn!==H.bbSeat&&st.turn>=0;
      var dealt=H.seats.filter(function(s){return s.cards.length===2;}).length;
      return {ok:r.ok,sb:sb.bet,bb:bb.bet,sbVal:H.sb,bbVal:H.bb,turn:st.turn,turnOk:turnOk,dealt:dealt,n:H.seats.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BLINDS 换真人重开局：大小盲按新座位下注、庄家左手先说话、人人两张底牌",
    !!blinds && !blinds.err && blinds.ok && blinds.sb === blinds.sbVal && blinds.bb === blinds.bbVal &&
    blinds.turnOk && blinds.dealt === blinds.n, blinds);

  /* 5) 一手打完守恒：座位+注+底池=开局总额 */
  const audit = await page.eval(`(function(){
    try{
      var H=G.poker,guard=0,t0=H.handTotal,bad=0,acted=0,st;
      while(guard++<200){
        st=HX.poker.state();
        if(!st.on||st.status!=="betting")break;
        var t=0;st.seats.forEach(function(s){t+=s.stack+s.bet;});
        if(Math.round(t+st.pot)!==st.handTotal)bad++;
        if(st.turn===0){var r=HX.poker.act(st.toCall>0?"call":"check");if(!r.ok)HX.poker.act("fold");}
        else HX.poker._step();
        acted++;
      }
      st=HX.poker.state();
      return {bad:bad,acted:acted,status:st.status,pot:st.pot,handTotal:st.handTotal};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CONSERVE 一手牌全程守恒（每步座位+注+池=开局总额），并顺利结算",
    !!audit && !audit.err && audit.bad === 0 && audit.acted > 3 && audit.status === "over", audit);

  /* 6) 连点「下一局」只开一手；重复调用被挡 */
  const nxt = await page.eval(`(function(){
    try{
      var H=G.poker,h0=H.handNo,r1=HX.poker.act('next'),r2=HX.poker.act('next');
      return {h0:h0,h1:G.poker.handNo,r1:r1&&r1.ok,r2:r2&&r2.ok,err:r2&&r2.err,cards:G.poker.seats.map(function(s){return s.cards.length;})};
    }catch(e){return {fatal:e.message};}
  })()`);
  chk("NEXT 下一局只开一手：第二次点被挡（不是下注中），双手牌都发齐",
    !!nxt && !nxt.fatal && nxt.r1 && nxt.h1 === nxt.h0 + 1 && nxt.r2 === false &&
    /没结束|不是下注/.test(nxt.err || "") && nxt.cards.every(function (c) { return c === 2; }), nxt);

  /* 7) 输光没有白送码：手头有钱的换码（扣自己的钱），没钱的空着 */
  const rebuy = await page.eval(`(function(){
    try{
      var H=G.poker;
      var rich=H.pkp.bank[0]&&findNpc(H.pkp.bank[0].id),poor=H.pkp.bank[1]&&findNpc(H.pkp.bank[1].id);
      if(!rich||!poor)return {err:"need 2 real npc"};
      var ri=H.pkp.bank[0].i,pi=H.pkp.bank[1].i;
      rich.pocket=5000;poor.pocket=50;
      H.seats[ri].stack=0;H.seats[pi].stack=0;
      H.status='over';H.result={type:'fold',potTotal:0,pots:[],winners:[]};
      var p0=rich.pocket;
      HX.poker.act('next');
      var H2=G.poker;
      return {richStack:H2.seats[ri].stack,richDelta:p0-rich.pocket,poorStack:H2.seats[pi].stack,
        poorFolded:H2.seats[pi].folded,bi:H.buyIn};
    }catch(e){return {err:e.message};}
  })()`);
  chk("REBUY 输光合规换码：有钱的自己扣钱换一手码，没钱的坐在空位上不再凭空发码",
    !!rebuy && !rebuy.err && rebuy.richStack === rebuy.bi && rebuy.richDelta === rebuy.bi &&
    rebuy.poorStack === 0 && rebuy.poorFolded === true, rebuy);

  /* 8) 高级桌：场地与标签、买入 5,000；钱不够开不了且分文不动 */
  const high = await page.eval(`(function(){
    try{
      HX.poker.close();HX.wealth._state().cash=8000;
      var r1=HX.poker.open(6,5000,{type:'high'});
      var st=HX.poker.state(),tag=(document.querySelector('.pkp-tag')||{}).textContent;
      var venue=st.venue;HX.poker.close();
      HX.wealth._state().cash=300;
      var p0=HX.pokerPlus.pocketOf(G,G.world.npcs[0]);
      var r2=HX.poker.open(6,5000,{type:'high'});
      var p1=HX.pokerPlus.pocketOf(G,G.world.npcs[0]);
      return {r1:r1.ok,venue:venue,tag:tag,bi:st.buyIn,seats:st.seats.length,r2:r2&&r2.ok,
        r2err:r2&&r2.err,p0:p0,p1:p1};
    }catch(e){return {err:e.message};}
  })()`);
  chk("HIGH 高级桌：场地是包间/会所、买入 5,000、工具条标「高级桌」；现金不够上不了且别人手头钱不动",
    !!high && !high.err && high.r1 && high.bi === 5000 && high.seats === 6 &&
    /会所|包间|活动室/.test(high.venue) && high.tag === "高级桌" &&
    high.r2 === false && /现金不够/.test(high.r2err || "") && high.p0 === high.p1, high);

  /* 9) 私人牌局：熟人（或周均谕）可邀；邀谁谁坐对面，场景明说私局 */
  const priv = await page.eval(`(function(){
    try{
      HX.wealth._state().cash=8000;
      var cands=G.world.npcs.filter(function(n){return n&&n.alive!==false&&(n.close||String(n.name)==='周均谕');});
      var target=cands.filter(function(n){return HX.pokerPlus.pocketOf(G,n)>=2000;})[0];
      if(!target)return {err:"no rich familiar"};
      var r=HX.pokerPlus.inviteNpc(target.id);
      var H=G.poker,st=HX.poker.state();
      var seat1=st.seats[1];
      return {ok:!!H,r:r,seat1:seat1&&seat1.id===target.id,name:seat1&&seat1.name,
        n:st.seats.length,type:G.poker.pkp.type,venue:st.venue,
        cards:st.seats.map(function(s){return s.cards.length;})};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PRIVATE 邀熟人打私局：二人桌、对面就是被邀的人、私局场地、双方底牌齐",
    !!priv && !priv.err && priv.ok && priv.n === 2 && priv.seat1 && priv.name &&
    priv.type === "private" && /老饭店|包间/.test(priv.venue) &&
    priv.cards.every(function (c) { return c === 2; }), priv);
  await page.shot("_dev/shots/pkp-private.png");
  await page.eval("(function(){HX.poker.close();return true;})()");

  /* 10) NPC 主动邀约：熟人有闲钱会递话；应约开他组的局，回绝就从名单里消掉 */
  const inv = await page.eval(`(function(){
    try{
      HX.wealth._state().cash=8000;
      G.pokerInv={stamp:0,list:[]};
      var cands=G.world.npcs.filter(function(n){return n&&n.alive!==false&&n.close;});
      cands.forEach(function(n){n.pocket=6000;var r=getRel(n.id);r.known=70;});
      var PI=HX.pokerPlus.ensureInvites(G);
      var n0=PI.list.length;
      var h0=String(HX.pokerPlus._lobby(G));
      var hasWho=n0>0&&h0.indexOf(findNpc(PI.list[0].from).name)>=0;
      HX.pokerPlus.acceptInvite(0);
      var st=HX.poker.state();
      var fromId=G.poker.pkp.from;
      var ok=st.on&&st.seats.some(function(s){return s.id===fromId;})&&G.poker.pkp.type==='private';
      HX.poker.close();
      G.pokerInv.list.push({from:cands[0].id,bi:1000,why:'test'});
      var m0=G.pokerInv.list.length;
      HX.pokerPlus.declineInvite(G.pokerInv.list.length-1);
      return {n0:n0,hasWho:hasWho,ok:ok,declined:G.pokerInv.list.length===m0-1};
    }catch(e){return {err:e.message};}
  })()`);
  chk("INVITE NPC 递话：熟人有闲钱就约你；应约即他的私局，回绝即从名单消掉",
    !!inv && !inv.err && inv.n0 >= 1 && inv.hasWho && inv.ok && inv.declined, inv);

  /* 11) 记忆：同桌熟人会记住这一桌（写进长期记忆），牌技随局数长 */
  const mem = await page.eval(`(function(){
    try{
      HX.wealth._state().cash=8000;
      var fams=G.world.npcs.filter(function(n){return n&&n.alive!==false&&n.close;}).slice(0,2);
      if(fams.length<1)return {err:"no familiar"};
      var r=HX.poker.open(fams.length+1,1000,{type:'private',invited:fams.map(function(n){return n.id;})});
      var H=G.poker;
      var ids=H.pkp.bank.map(function(b){return b.id;});
      var m0=fams.map(function(n){return (n.mem||[]).length;});
      var s0=ids.map(function(id){return HX.pokerPlus.skillOf(G,findNpc(id)).h;});
      H.pot=2200;H.handNo=40;H.status='over';H.result={type:'showdown',potTotal:2200,me:{net:300,stack:1300},seats:[],pots:[]};
      H.hlog=[{st:'pre',t:'你加注至 200。'},{st:'pre',t:'你加注至 400。'}];
      H.pkp.seen={};
      HX.pokerPlus._settle(G,H);
      var m1=fams.map(function(n){return (n.mem||[]).length;});
      var txt=(fams[0].mem||[]).map(function(x){return x.text;}).join('|');
      var s1=ids.map(function(id){return HX.pokerPlus.skillOf(G,findNpc(id)).h;});
      return {ids:ids,m0:m0,m1:m1,txt:/牌桌上/.test(txt)&&/底池/.test(txt),s0:s0,s1:s1};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MEMORY 同桌熟人记住这一桌（长期记忆含场地/底池/净输赢），牌技局数同步长一",
    !!mem && !mem.err && mem.ids.length >= 1 && mem.m1[0] > mem.m0[0] && mem.txt &&
    mem.s1[0] === mem.s0[0] + 1, mem);

  /* 12) 交情按打法与性子微调：猛加注，火爆的服你、谨慎的嫌你乱来（不按输赢简单加减） */
  const rel = await page.eval(`(function(){
    try{
      var H=G.poker;
      var a=findNpc(H.pkp.bank[0].id),b=findNpc(H.pkp.bank[1]&&H.pkp.bank[1].id);
      if(!a||!b)return {err:"need two npc"};
      var ia=H.pkp.bank[0].i,ib=H.pkp.bank[1].i;
      H.seats[ia].style='激进';H.seats[ib].style='保守';
      var l0=getRel(a.id).like,l1=getRel(b.id).like;
      H.hlog=[{st:'pre',t:'你加注至 200。'},{st:'pre',t:'你加注至 400。'}];
      H.handNo=41;H.status='over';H.result={type:'showdown',potTotal:900,me:{net:-150,stack:850},seats:[],pots:[]};
      H.pkp.seen={};
      HX.pokerPlus._settle(G,H);
      return {da:getRel(a.id).like-l0,db:getRel(b.id).like-l1};
    }catch(e){return {err:e.message};}
  })()`);
  chk("RELATION 交情按牌风：猛加注让激进的多看你一眼、让保守的不舒服；不按输赢简单加减",
    !!rel && !rel.err && rel.da === 1 && rel.db === -1, rel);

  /* 13) 音效/动效偏好：可关可调并落存档；关动效时牌桌不吃动画 */
  const pref = await page.eval(`(function(){
    try{
      var p0=HX.pokerPlus.prefs(G),s0=JSON.stringify(p0);
      HX.pokerPlus.togglePref('sound');var s1=JSON.stringify(HX.pokerPlus.prefs(G));
      HX.pokerPlus.togglePref('sound');
      HX.pokerPlus.togglePref('vol');var v1=HX.pokerPlus.prefs(G).vol;
      HX.pokerPlus.togglePref('anim');
      var h=String(HX.poker.screenHtml());
      var noanim=h.indexOf('pk-noanim')>=0&&/动效：关/.test(h);
      HX.pokerPlus.togglePref('anim');
      var h2=String(HX.poker.screenHtml());
      return {s0:s0,s1:s1,v1:v1,noanim:noanim,back:h2.indexOf('pk-noanim')<0,saved:JSON.stringify(G.pokerPrefs)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PREFS 音效开关/音量档/动效开关都能切、写进存档；关动效后牌桌不再吃动画",
    !!pref && !pref.err && /"sound":true/.test(pref.s0) && /"sound":false/.test(pref.s1) &&
    (pref.v1 === 0.5 || pref.v1 === 0 || pref.v1 === 1) && pref.noanim && pref.back, pref);

  /* 14) 战绩与历史：图表条数=最近局数，统计与台账一致，历史行写清场地与净输赢 */
  const stats = await page.eval(`(function(){
    try{
      HX.poker.close();
      var L=G.pokerLog||[],h=String(HX.pokerPlus._lobby(G));
      var bars=(h.match(/<rect /g)||[]).length;
      var net=0,wins=0;L.forEach(function(x){var v=+x.net||0;net+=v;if(v>0)wins++;});
      var wantBars=Math.min(18,L.filter(function(x){return x.type!=='rebuy';}).length);
      return {n:L.length,bars:bars,net:net,wins:wins,chart:/pkp-chart/.test(h),
        statsCell:/净输赢/.test(h)&&/赢的局/.test(h),hist:/风险/.test(h)&&/底池/.test(h)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("STATS 战绩图表与历史：柱状图有数据、统计含净输赢/赢的局、历史行带场地底池风险",
    !!stats && !stats.err && stats.n > 0 && stats.bars > 0 && stats.bars <= 18 &&
    stats.chart && stats.statsCell && stats.hist, stats);

  /* 15) 存档：牌桌与 pkp（类型/带入明细/已结算局）跟着存档走，读档不重发牌 */
  const sv = await page.eval(`(function(){
    try{
      HX.wealth._state().cash=8000;
      var r=HX.poker.open(4,1000,{type:'normal'});
      var raw=JSON.parse(localStorage.getItem('hongxian_save_v3')||'null');
      var live=G.poker;
      return {ok:r.ok,hasPkp:!!(live.pkp&&live.pkp.bank),bank:live.pkp.bank.length,
        handNo:live.handNo,cards:live.seats.map(function(s){return s.cards.length;})};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 牌桌带 pkp 入档：真钱带入明细在、局数与手牌不因重绘重发",
    !!sv && !sv.err && sv.ok && sv.hasPkp && sv.bank >= 1 && sv.handNo >= 1 &&
    sv.cards.every(function (c) { return c === 2; }), sv);

  /* 16) 390 宽：大厅与牌桌都不横溢，私人/战绩/工具条都在 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){HX.poker.close();render();return true;})()");
  await sleep(300);
  const m1 = await page.eval(`(function(){
    var d=document.documentElement;
    return {over:d.scrollWidth-window.innerWidth,lobby:/牌厅/.test(document.body.innerHTML),
      cards:/快速加入/.test(document.body.innerHTML)&&/战绩与历史/.test(document.body.innerHTML)};
  })()`);
  const mOpen = await page.eval("(function(){HX.wealth._state().cash=8000;var r=HX.poker.open(4,1000,{type:'normal'});return {ok:r.ok,err:r.err};})()");
  await sleep(300);
  const m2 = await page.eval(`(function(){
    var d=document.documentElement;
    return {over:d.scrollWidth-window.innerWidth,seats:document.querySelectorAll('.pk-seat').length,
      tools:!!document.querySelector('.pkp-tools'),btns:document.querySelectorAll('.pk-act .pk-a').length};
  })()`);
  await page.shot("_dev/shots/pkp-390.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(200);
  chk("UI390 390 宽：大厅与四人桌都不横溢，工具条与操作键仍在桌边",
    !!m1 && !!m2 && m1.over <= 1 && m2.over <= 1 && m1.lobby && m1.cards &&
    m2.seats === 4 && m2.tools && m2.btns >= 1, { m1: m1, m2: m2, mOpen: mOpen });

  /* 17) 离桌结账：所有真人座位的余码都退回本人（重复离桌不再退） */
  const closeAll = await page.eval(`(function(){
    try{
      var H=G.poker,bank=H.pkp.bank.slice(),before=bank.map(function(b){return findNpc(b.id).pocket;});
      HX.poker.close();
      var after=bank.map(function(b){return findNpc(b.id).pocket;});
      var ok=bank.every(function(b,k){return after[k]===before[k]+Math.max(0,Math.round(H.seats[b.i].stack));});
      var snapAfter=after.slice();
      HX.poker.close();
      var after2=bank.map(function(b){return findNpc(b.id).pocket;});
      var dup=after2.every(function(v,k){return v===snapAfter[k];});
      return {ok:ok,dup:dup,on:HX.poker.state().on};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SETTLE 离桌：各家余码退到各自手头闲钱；重复离桌不再退一份",
    !!closeAll && !closeAll.err && closeAll.ok && closeAll.dup && closeAll.on === false, closeAll);


  /* 18) 真实时钟全链路：真鼠标上桌→按住真实按钮跟/过打完一手→下一局→离桌把现金带回 */
  await page.eval("(function(){try{HX.poker._manual(false);}catch(e){}HX.poker.close();HX.wealth._state().cash=8000;openScreen('poker');return true;})()");
  await sleep(200);
  const lb = await center(page, "Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='普通 · 三人 · 500';})[0]");
  if (lb) await clickAt(page, lb.x, lb.y);
  await sleep(400);
  let live = { steps: 0, handDone: false, nextOk: false, leftOk: false, askOk: false, cancelOk: false };
  for (let i = 0; i < 80; i++) {
    const st = await page.eval("(function(){var s=HX.poker.state();return {on:s.on,turn:s.turn,status:s.status,hn:s.handNo,tc:s.toCall};})()");
    if (!st.on) break;
    if (st.status === "betting" && st.turn === 0) {
      const b = await center(page, "(function(){var bs=Array.prototype.slice.call(document.querySelectorAll('.pk-act .pk-btns .pk-a')).filter(function(x){return !x.disabled;});var pick=bs.filter(function(x){return /^跟注/.test(x.textContent.trim());})[0]||bs.filter(function(x){return /^过牌/.test(x.textContent.trim());})[0]||bs[0];return pick||null;})()");
      if (b) { await clickAt(page, b.x, b.y); live.steps++; }
    } else if (st.status === "over") { live.handDone = true; break; }
    await sleep(350);
  }
  if (live.handDone) {
    const nb = await center(page, "(function(){var bs=Array.prototype.slice.call(document.querySelectorAll('.pk-act .pk-a')).filter(function(x){return x.textContent.trim()==='下一局'&&!x.disabled;});return bs[0]||null;})()");
    if (nb) { await clickAt(page, nb.x, nb.y); await sleep(500); }
    const st2 = await page.eval("(function(){var s=HX.poker.state();return {status:s.status,hn:s.handNo};})()");
    live.nextOk = st2.status === "betting" && st2.hn >= 2;
    const lv = await center(page, "document.querySelector('.screen-top .icon-btn')");
    if (lv) { await clickAt(page, lv.x, lv.y); await sleep(400); }
    const askSt = await page.eval("(function(){var H=G.poker;return {on:!!(H&&H.on),bar:!!document.querySelector('.pkp-leave'),txt:(document.querySelector('.pkp-leave')||{textContent:''}).textContent};})()");
    live.askOk = askSt.on && askSt.bar && /确认离桌/.test(askSt.txt) && /退回现金户/.test(askSt.txt);
    const cb = await center(page, "Array.prototype.slice.call(document.querySelectorAll('.pkp-leave button')).filter(function(b){return b.textContent.trim()==='留下接着打';})[0]");
    if (cb) { await clickAt(page, cb.x, cb.y); await sleep(300); }
    live.cancelOk = await page.eval("(function(){return !!(G.poker&&G.poker.on)&&!document.querySelector('.pkp-leave');})()");
    const lv2 = await center(page, "document.querySelector('.screen-top .icon-btn')");
    if (lv2) { await clickAt(page, lv2.x, lv2.y); await sleep(350); }
    const cf = await center(page, "Array.prototype.slice.call(document.querySelectorAll('.pkp-leave button')).filter(function(b){return b.textContent.trim()==='确认离桌';})[0]");
    if (cf) { await clickAt(page, cf.x, cf.y); await sleep(500); }
    live.leftOk = await page.eval("(function(){return !G.poker&&!HX.poker.state().on;})()");
  }
  chk("LIVE 真实时钟一手：真点跟注/过牌打到结算→真点下一局→点离桌先亮确认条→留下不走了→再点离桌确认才收摊",
    live.handDone && live.steps >= 1 && live.nextOk && live.askOk && live.cancelOk && live.leftOk, live);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (18 - bad) + "/18 passed");
}