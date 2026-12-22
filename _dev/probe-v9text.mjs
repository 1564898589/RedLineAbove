// 文本与标签回归：事件占位符替换 / 现场图不叠两张 / 等级标签不说制服术语 / 来路牌面只摆能选的
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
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
  await page.eval("(function(){startGame('county',515007,'P06'); G.autoPick=true; go('#/game'); return 1;})()");
  await page.waitFor("G && G.world");

  // 1. readyPack 路径触发带自定义 bind 的包（v9-arc-youth），文本里不许留 {TOKEN}
  const r = await page.eval(`(function(){
    var S=HX.story, pk=S.packById['v9-arc-youth'];
    var orig=S.packs.slice();
    S.packs.length=0; S.packs.push(pk);
    S.ensure();
    G.story.seen={}; G.story.cool={}; G.story._tick=null; G.story.lastFire=''; G.story.schedule=[]; G.story.pendingLife=[];
    G.queue=[]; G.flow=null; G.ended=null; G.screen=null; G.year=3;
    /* 保证有 38 岁以下的年轻干部 */
    var ys=G.world.npcs.filter(function(n){return n.alive!==false&&n.status==='active'&&(+n.age||40)<=38;});
    var made=0;
    if(!ys.length){
      for(var i=0;i<G.world.npcs.length&&made<2;i++){
        var n=G.world.npcs[i];
        if(n.alive!==false&&n.status==='active'){n.age=34;made++;}
      }
    }
    S.tick();
    S.packs.length=0; orig.forEach(function(x){S.packs.push(x);});
    var h=G.queue[0], ev=h&&h.event;
    var html=ev&&typeof eventHtml==='function'?eventHtml(h):'';
    return {fired:!!ev,title:ev?ev.title:'',text:ev?ev.text:'',kick:ev?ev.kicker:'',
      raw:ev?/[{}]/.test(ev.title+ev.text+ev.choices.map(function(c){return c.t+c.d;}).join('')):false,
      banners:html?(html.match(/class="hxa-banner/g)||[]).length:0,
      head:html.indexOf('v9-ev-head')>=0,rawInHtml:html.indexOf('{NAME}')>=0||html.indexOf('{NPC_AGE}')>=0};
  })()`);
  chk("readyPack 触发自定义 bind 事件并替换占位符", r.fired && !r.raw && r.text.length > 20 && r.text.indexOf("岁") > 0, { fired: r.fired, title: r.title, head: r.text.slice(0, 26), raw: r.raw });
  chk("事件弹窗只有一张现场图且有版头", r.banners === 1 && r.head && !r.rawInHtml, { banners: r.banners, head: r.head });

  // 2. 等级标签不吐「肩章」等制服术语
  const lbl = await page.eval(`(function(){return {k:porInsigniaLabel('科员级'),c:porInsigniaLabel('县处级正职'),s:porInsigniaLabel('省部级正职')};})()`);
  chk("科员级标签不含肩章/星等制服术语", lbl.k.indexOf("肩章") < 0 && lbl.k.indexOf("星") < 0, lbl);

  // 3. 来路牌面：七格全部摆出，对不上的灰显，理由逐条写明
  const tr = await page.eval(`(function(){
    var deck=traitChipsHtml();
    var bad=PC_TRAITS.filter(function(t){return bgTraitBlocked(_originPick,t.key);}).length;
    var offCount=(deck.match(/tr-card off/g)||[]).length;
    return {off:deck.indexOf('tr-card off')>=0,offCount:offCount,no:/trc-no/.test(deck),n:PC_TRAITS.length,bad:bad,note:traitBlockedNote()};
  })()`);
  chk("来路七格全部摆出、对不上的灰显（无甲乙编号）", tr.off === (tr.bad > 0) && tr.offCount === tr.bad && !tr.no, tr);
  chk("灰格逐条写明对不上的理由", tr.bad === 0 || (tr.note && tr.note.indexOf("灰掉的 " + tr.bad + " 格") >= 0 && tr.note.indexOf("对不上") >= 0), tr);

  // 4. 档案弹窗：「他先开口」跟身份区走，不在接触区最底
  const dz = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&intelLevel(x)>=1;})[0];
    if(!n)n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active';})[0];
    if(n&&typeof intelLevel==='function'&&intelLevel(n)<1){var rr=(typeof getRel==='function'?getRel(n.id):G.rel[n.id]);if(rr)rr.known=12;else G.rel[n.id]={like:0,trust:30,fear:0,favor:0,known:12};}
    G.personView=n.id; var h=personMenuHtml();
    var iSay=h.indexOf('ph-say'), iId=h.indexOf('dz-id'), iTabs=h.indexOf('dz-tabs'), iActs=h.indexOf('dz-acts');
    return {hasSay:iSay>=0, beforeCols:iSay>=0&&iId>=0&&iTabs>=0&&iSay>iId&&iSay<iTabs, afterActs:iActs>=0&&iSay>iActs,
      code:(h.match(/档案 № HX-([0-9A-Za-z]+)/)||[])[1]||'', nan:h.indexOf('NaN')>=0};
  })()`);
  chk("档案弹窗先开口一句贴在身份区下、页签之前", dz.hasSay && dz.beforeCols && !dz.afterActs, dz);
  chk("档案编号无 NaN", !dz.nan && /^\d{5}$/.test(dz.code), dz);

  console.log("errors", page.errors.length, page.errors.slice(0, 3).join(" | "));
  console.log(bad === 0 ? "V9TEXT ALL OK" : ("V9TEXT FAILED " + bad));
  return bad === 0;
}
