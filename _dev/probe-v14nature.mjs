// P2a 国家性格：33 国各有 nature（8 类 + 强度），军费/结盟/贸易/危机反应四条判定
// 都会读它；同一串骰子下性格不同则行为可区分；国家详情把性格摆出来。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14nature.mjs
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

  /* 0) 数据：33 国都带性格与强度，八类齐全，散文 trait 仍在 */
  const data = await page.eval(`(function(){
    try{
      var D=HX.intlData,C=D.COUNTRIES,types={},bad=[];
      C.forEach(function(c){
        if(!c.nature||!D.NATURES[c.nature])bad.push(c.id+'.nature');
        if(c.natureW!==1&&c.natureW!==2)bad.push(c.id+'.w');
        if(!c.trait)bad.push(c.id+'.trait');
        types[c.nature]=(types[c.nature]||0)+1;
      });
      return {n:C.length,bad:bad,types:types,kinds:Object.keys(D.NATURES).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DATA 33 国都有 nature 与 1/2 强度，八类齐全，trait 散文保留",
    !!data && !data.err && data.n === 33 && data.bad.length === 0 && data.kinds === 8 &&
    Object.keys(data.types).length === 8 && data.types.military >= 2 && data.types.peace >= 3 && data.types.trade >= 3 &&
    data.types.resource >= 6 && data.types.tech >= 3 && data.types.balance >= 3 && data.types.regional >= 2 && data.types.opportunist >= 1, data);

  /* 1) 军费目标：同起点下军事强国明显抬、和平主义明显压 */
  const mil = await page.eval(`(function(){
    try{
      var S=HX.intlSim;
      function t(k,w){return S.milTarget({mil:50,nature:k,natureW:w},0,0);}
      return {mil:t("military",2),peace:t("peace",1),trade:t("trade",2),balance:t("balance",1),tech:t("tech",2),plain:S.milTarget({mil:50},0,0)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("MIL 军费目标：军事强国 56 > 均势 50.5 > 和平 48；未知性格不动基线 50",
    !!mil && !mil.err && mil.mil === 56 && mil.balance === 50.5 && mil.peace === 48 &&
    mil.tech === 50 && mil.plain === 50 && mil.mil - mil.peace >= 6, mil);

  /* 2) 四条事件概率：结盟 / 贸易 / 制裁 / 战争都随性格分开 */
  const prob = await page.eval(`(function(){
    try{
      var S=HX.intlSim;
      function co(k,w){return {nature:k,natureW:w};}
      return {allyBal:S.allyChance(co("balance",1),co("balance",1)),
        allyOpp:S.allyChance(co("opportunist",2),co("opportunist",2)),
        tradeTrade:S.tradeChance(co("trade",2),co("trade",2)),
        tradeMil:S.tradeChance(co("military",2),co("military",2)),
        sancMil:S.sancChance(co("military",2)),sancPeace:S.sancChance(co("peace",1)),
        warMil:S.warChance(co("military",2),co("military",2),{}),
        warPeace:S.warChance(co("peace",1),co("peace",1),{})};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PROB 同条件概率：均势结盟 > 机会主义；贸易立国贸易 > 军事强国；军事制裁/开战 > 和平",
    !!prob && !prob.err && prob.allyBal - prob.allyOpp >= 0.05 && prob.tradeTrade - prob.tradeMil >= 0.04 &&
    prob.sancMil - prob.sancPeace >= 0.06 && prob.warMil - prob.warPeace >= 0.02, prob);

  /* 3) 同一串骰子：性格不同，同样 400 次机会里被选中次数明显不同 */
  const draws = await page.eval(`(function(){
    try{
      var S=HX.intlSim,r=S.rng("v14nature|same|seed"),us=[];for(var i=0;i<400;i++)us.push(r());
      function cnt(p){var n=0;for(var j=0;j<us.length;j++)if(us[j]<p)n++;return n;}
      function co(k,w){return {nature:k,natureW:w};}
      return {trade:cnt(S.tradeChance(co("trade",2),co("trade",2))),milTrade:cnt(S.tradeChance(co("military",2),co("military",2))),
        allyBal:cnt(S.allyChance(co("balance",1),co("balance",1))),allyOpp:cnt(S.allyChance(co("opportunist",2),co("opportunist",2))),
        sancMil:cnt(S.sancChance(co("military",2))),sancPeace:cnt(S.sancChance(co("peace",1)))};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DRAW 同一串骰子 400 次：贸易立国比军事强国多签贸易、均势比机会主义多结盟、军事比和平多制裁",
    !!draws && !draws.err && draws.trade >= draws.milTrade * 2 && draws.trade > 10 &&
    draws.allyBal > draws.allyOpp && draws.sancMil > draws.sancPeace + 10, draws);

  /* 4) 存档：旧存档没有 nature 字段也照常读档，性格从静态国家表补齐 */
  const trip = await page.eval(`(function(){
    try{
      save();flushSave();G=null;continueGame();
      var I=HX.intl.ensure(G);
      var co=HX.intlSim.BY.weilan,c=I&&I.c&&I.c.weilan;
      return {loaded:!!I,co:co?co.nature:null,w:co?co.natureW:null,hasState:!!c};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 读档后性格仍在静态国家表里（军力/贸易判定照读），国家状态完整",
    !!trip && !trip.err && trip.loaded && trip.co === "military" && trip.w === 2 && trip.hasState, trip);

  /* 5) 国家详情：国家性格一行 + 头部标签，维朗军事、翠洲和平 */
  await page.eval(`(function(){try{G.queue=[];G.screen='intl';G.ended=null;HX.intl.ensure(G);render();HX.intl.select('weilan');}catch(e){}return true;})()`);
  await sleep(300);
  const ui1 = await page.eval(`(function(){
    try{
      var d=document.getElementById('itl-detail');if(!d)return {err:'no detail'};
      var txt=d.textContent||'',tags=[];
      d.querySelectorAll('.itl-tag').forEach(function(t){tags.push((t.textContent||'').trim());});
      return {hasRow:txt.indexOf('国家性格')>=0,hasMil:txt.indexOf('军事强国（鲜明）')>=0,tag:tags.indexOf('军事强国')>=0,txt:txt.slice(0,180)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 维朗详情：「国家性格 · 军事强国（鲜明）」成行，头部也有「军事强国」标",
    !!ui1 && !ui1.err && ui1.hasRow && ui1.hasMil && ui1.tag, ui1);
  await page.shot("_dev/shots/v14nature-detail-desk.png");
  await page.eval(`(function(){try{HX.intl.select('cuizhou');}catch(e){}return true;})()`);
  await sleep(250);
  const ui2 = await page.eval(`(function(){var d=document.getElementById('itl-detail');var txt=d?d.textContent:'';return {peace:txt.indexOf('国家性格')>=0&&txt.indexOf('和平主义')>=0};})()`);
  chk("UI 翠洲详情：性格显示「和平主义」", !!ui2 && ui2.peace, ui2);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  await page.eval(`(function(){try{HX.intl.select('weilan');var d=document.getElementById('itl-detail');if(d)d.scrollIntoView({block:'start'});}catch(e){}return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14nature-detail-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (7 - bad) + "/7 passed");
}