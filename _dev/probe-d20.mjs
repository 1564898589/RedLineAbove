// D20 行动判定（V10 §九）：骰面、修正、优势劣势、概率、与人物互动实链、读档往返与界面
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.d20");

  /* A. 模块在、同参数同结果、换 salt 换骰 */
  const a = await page.eval(`(function(){
    var c1=HX.d20.check(G,{dc:12,mod:2,key:"t",salt:"a"});
    var c2=HX.d20.check(G,{dc:12,mod:2,key:"t",salt:"a"});
    var c3=HX.d20.check(G,{dc:12,mod:2,key:"t",salt:"b"});
    return {same:JSON.stringify(c1)===JSON.stringify(c2),d1:c1.d1,d2:c1.d2,diff:c1.die!==c3.die||c1.d1!==c3.d1};
  })()`);
  ok("D20 模块已加载，同一事同月骰面固定，换一件事骰面会变",
    a.same && a.d1 >= 1 && a.d1 <= 20 && a.d2 >= 1 && a.d2 <= 20 && a.diff, a);

  /* B. 普通骰：1..20、合计与成败、概率按 20 面枚举 */
  const b = await page.eval(`(function(){
    var c=HX.d20.check(G,{dc:14,mod:3,key:"p",salt:1});
    var wins=0;for(var d=1;d<=20;d++)if(d+3>=14)wins++;
    return {die:c.die,total:c.total,ok:c.ok,prob:c.prob,expect:Math.round(wins/20*1000)/10,
      margin:c.margin,dc:c.dc,mod:c.mod};
  })()`);
  ok("普通判定：骰面 1–20、合计=骰面+修正、成功率按面数枚举",
    b.die >= 1 && b.die <= 20 && b.total === b.die + 3 && b.prob === b.expect && b.ok === (b.total >= b.dc) && b.margin === b.total - b.dc, b);

  /* C. 优势取高、劣势取低，概率朝各自方向走 */
  const c = await page.eval(`(function(){
    var n=HX.d20.check(G,{dc:12,mod:0,key:"adv",salt:7});
    var ad=HX.d20.check(G,{dc:12,mod:0,key:"adv",salt:7,adv:true});
    var di=HX.d20.check(G,{dc:12,mod:0,key:"adv",salt:7,dis:true});
    var both=HX.d20.check(G,{dc:12,mod:0,key:"adv",salt:7,adv:true,dis:true});
    return {n:n.prob,ad:ad.prob,di:di.prob,hi:ad.die===Math.max(ad.d1,ad.d2),
      lo:di.die===Math.min(di.d1,di.d2),bothAdv:both.adv,bothDis:both.dis};
  })()`);
  ok("优势取两骰较高、劣势取较低；两者抵消为常规",
    c.hi && c.lo && c.ad >= c.n && c.di <= c.n && !c.bothAdv && !c.bothDis, c);

  /* D. 五类本事与熟悉修正：名字各自、修正有界；熟悉度分档 */
  const d = await page.eval(`(function(){
    var gs=["联络","试探","施压","自保","权力"];
    var names=gs.map(function(g){return HX.d20.abilityScore(G,g).name;});
    var mods=gs.map(function(g){return HX.d20.abilityScore(G,g).mod;});
    return {names:names,mods:mods,sk:[0,10,30,60].map(function(k){return HX.d20.skillMod({known:k});})};
  })()`);
  ok("五类本事各有名目、修正落在 -3..+5；熟悉度越深修正越高",
    new Set(d.names).size === 5 && d.mods.every(v => v >= -3 && v <= 5) &&
    d.sk[0] === -1 && d.sk[1] === 0 && d.sk[2] === 1 && d.sk[3] === 2, d);

  /* E. 互动换算：基础 DC 由把握折出、最终 DC 加修正；亲近有优势、惧怕有劣势 */
  const e = await page.eval(`(function(){
    var n=G.world.npcs[0];
    var rel=getRel(n.id),act=INTERACT[0];
    rel.like=30;rel.fear=0;rel.known=40;n.close=true;
    var one=HX.d20.forInteract(G,act,n,rel,60);
    rel.like=-40;n.close=false;rel.fear=70;
    var bad=HX.d20.forInteract(G,act,n,rel,60);
    return {base:one.baseDc,dc:one.dc,mod:one.mod,prob:one.prob,adv:one.adv,dis:one.dis,
      badDis:bad.dis,badProb:bad.prob,ability:one.ability,skill:one.skillMod};
  })()`);
  ok("互动判定：基础 DC 由把握折出、最终 DC 叠加属性与熟悉；亲近得优势、嫌恶惧怕得劣势",
    e.base === 9 && e.dc === e.base + e.mod && e.prob > 0 && e.prob < 100 &&
    e.adv && !e.dis && e.badDis && e.badProb < e.prob && !!e.ability, e);

  /* F. 实链：人物互动真的走 D20，结果与骰面一致，精力照扣 */
  const f = await page.eval(`(function(){
    var tt=curTimeType();
    var act=INTERACT.filter(function(a){return interactDiceOn(a.key)&&a.time===tt;})[0]
      ||INTERACT.filter(function(a){return interactDiceOn(a.key);})[0];
    var n=null;
    (G.world.npcs||[]).some(function(x){
      if(!x||x.alive===false)return false;
      var r=typeof reachOf==="function"?reachOf(x):0;
      if(r>=2)return false;
      n=x;return true;
    });
    if(!n)n=G.world.npcs[0];
    var rel=getRel(n.id);
    n.close=true;
    rel.known=30;rel.like=10;rel.fear=0;
    G.screen=null;G.flow=null;G.queue=[];G.energy=100;
    G.sched.cur=G.sched.cur||0;
    var e0=G.energy;
    interact(n.id,act.key);
    var pr=G.queue[0]&&G.queue[0].personResult;
    return {has:!!pr,ok:pr&&pr.ok,die:pr&&pr.check&&pr.check.die,dc:pr&&pr.check&&pr.check.dc,
      total:pr&&pr.check&&pr.check.total,spent:e0-G.energy,act:act.key};
  })()`);
  ok("人物互动实打实走 D20：结果与骰面合计一致，精力照扣",
    f.has && f.spent > 0 && f.ok === (f.total >= f.dc), f);

  /* G. 结果卡把判定摊开（DC/属性/骰面/成功率），不是只留一句成败。
     骰面演出（0.92.24 并支）把这一步拆成"准备页→掷骰"，这里跟着先掷再看。 */
  const g0 = await page.eval(`(function(){
    var pr=G.queue[0]&&G.queue[0].personResult;
    if(pr&&pr.check&&!pr.revealed&&window.HX&&HX.dice&&HX.dice.rollResult)HX.dice.rollResult();
    return !!(pr&&pr.revealed);
  })()`);
  await new Promise((r) => setTimeout(r, 2000));
  await page.eval(`(function(){var b=document.querySelector('.hxd-actions [data-act="ok"]');if(b)b.click();return true;})()`);
  await new Promise((r) => setTimeout(r, 400));
  const g = await page.eval(`(function(){
    render();
    var card=document.querySelector(".d20-card");
    var t=card?card.textContent:"";
    return {has:!!card,dc:!card?!1:t.indexOf("基础难度 DC")>=0,rate:t.indexOf("%")>=0,
      dice:!!card&&!!card.querySelector(".d20-line"),res:!!card&&!!card.querySelector(".d20-res")};
  })()`);
  ok("办完的结果卡上有 DC、属性、骰面与成功率",
    g.has && g.dc && g.rate && g.dice && g.res, g);

  /* H. 要摊骰面的事标 D20 与把握；日常往来不报数，写「坐下来谈」 */
  const h = await page.eval(`(function(){
    var n=G.world.npcs[0],rel=getRel(n.id);
    G.personView=n.id;rel.known=100;n.close=true;G.energy=100;
    var html=personMenuHtml();
    return {d20:html.indexOf("D20")>=0,rate:/成的把握/.test(html),silent:/坐下来谈/.test(html)};
  })()`);
  ok("人物动作页：摊骰面的标 D20 与把握，日常往来写「坐下来谈」不报数", h.d20 && h.rate && h.silent, h);

  /* I. 存读档：判定是纯 JSON，读回来骰面与 DC 不变 */
  const i = await page.eval(`(function(){
    var pr=G.queue[0].personResult,c=pr.check;
    save();
    var raw=localStorage.getItem(slotKey(curSlot())),o=JSON.parse(raw);
    var q=(o.queue||[])[0]||{},c2=q.personResult&&q.personResult.check;
    var pure=JSON.stringify(pr).indexOf("function")<0;
    return {save:!!c2,pure:pure,die:c2&&c2.die,same:!!c2&&c2.die===c.die&&c2.dc===c.dc&&c2.prob===c.prob};
  })()`);
  ok("存读档后判定仍是纯 JSON，骰面、DC 与成功率原样回来", i.save && i.pure && i.same, i);

  await page.eval(`(function(){while(G.queue.length)G.queue.shift();G.personView=null;G.screen=null;render();return true;})()`);
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}