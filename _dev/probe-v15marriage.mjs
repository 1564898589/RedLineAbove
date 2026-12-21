// V15 M6 多代自动模拟验收（百年世界）：
// 底账接口 / 百年无异常 / 自主成家 / 真人成对双向 / 名册成家 / 姻亲边 /
// 添丁两本账 / 子女成年与出仕 / 离异丧偶再婚 / 族谱自检 / 人口不断代 /
// 数值有限 / 存读档往返 / 同种子可复现 / 性能
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* 世界年驱动：与 advanceMonth 跨年那一格同一路线（G.year++ → livingTickYear → yearEnd），
     只把年报从队列里收走，免得一百年的文书把队列撑满 */
  const run = (years) => page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var M=HX.npcMarriage,T=HX.famTree;
      if(!M||!T) return {err:"no M6 modules"};
      var start=absYear(), t0=Date.now(), errs=[], st0=M.stat(G);
      var W0=G.world.npcs.slice();
      var alive0=W0.filter(function(p){return p&&p.alive!==false;}).length;
      var apiFields=["wed","birth","divorce","widow","kids","far","last"].every(function(k){return k in st0;});
      for(var i=0;i<${years};i++){
        try{
          G.month=12; G.year++; G.age++;
          livingTickYear(); yearEnd();
          G.queue.length=0;
        }catch(e){errs.push(String((e&&e.message)||e).slice(0,140));}
      }
      var ms=Date.now()-t0, ay=absYear(), st=M.stat(G), W=G.world.npcs;
      var alive=W.filter(function(p){return p&&p.alive!==false;});
      /* 真人成对（两边都是世界里的 NPC）：取前三对验双向 */
      var bidi=[];
      W.forEach(function(p){
        if(bidi.length>=3)return;
        if(!p||p.alive===false||!p.mateId)return;
        var q=findNpc(p.mateId); if(!q||q.alive===false)return;
        if(String(p.id)>String(q.id))return;
        var kp=HX.dossier.kinOf(p,G), kq=HX.dossier.kinOf(q,G);
        var sp1=T.spouseOf(p.id,G), sp2=T.spouseOf(q.id,G);
        var sid1=(kp&&kp.spouse&&kp.spouse.sid)||("");
        var sid2=(kq&&kq.spouse&&kq.spouse.sid)||"";
        bidi.push({a:p.id,b:q.id,
          kAB:!!(kp&&kp.spouse&&kp.spouse.personId===q.id),
          kBA:!!(kq&&kq.spouse&&kq.spouse.personId===p.id),
          fwd:!!(sp1&&sp1.id===q.id), back:!!(sp2&&sp2.id===p.id),
          inlawFam:(T.inlawsOf(p.id,G)||[]).some(function(x){return x.fam==="F|"+sid1;}),
          inlawBack:(T.inlawsOf(sid1,G)||[]).some(function(x){return x.fam===T.familyOf(p.id,G);}),
          inlawBond:((bondBetween(p.id,q.id)||{}).type)||"", y:p.wedY});
      });
      /* 名册成家：配偶那一栏是名册人家（roster=1） */
      var rosCouples=0;
      Object.keys(G.story.kin||{}).forEach(function(pid){
        var k=G.story.kin[pid];
        if(k&&k.spouse&&k.spouse.roster===1)rosCouples++;
      });
      /* 百年之后名册婚偶多已丧偶清空，成没成过家看名册自己的印子 */
      var rosEver=!!(G.story.romRoster&&(G.story.romRoster.list||[]).some(function(r){return r&&r.marriedOnce;}));
      /* 添丁：出生年晚于开局的孩子；镜像两本账抽查第一个 */
      var births=0, adults=0, inOffice=0, mirror=null, kidSample=null;
      Object.keys(G.story.kin||{}).forEach(function(pid){
        var k=G.story.kin[pid]; if(!k||!k.children)return;
        k.children.forEach(function(c){
          if(!c||c.bornY==null||c.bornY<=start)return;
          births++;
          var age=ay-c.bornY;
          if(age>=22)adults++;
          if(c.office||c.tried&&c.office)inOffice++;
          if(!kidSample)kidSample={nid:c.nid,bornY:c.bornY,age:Math.max(0,age),name:c.name,gender:c.gender};
          if(!mirror&&k.spouse){
            var spId=k.spouse.personId;
            var rec=spId?(G.story.kin[spId]||null):null;
            mirror=!!(rec&&(rec.children||[]).some(function(x){return x&&x.nid===c.nid;}));
          }
        });
      });
      var newcomers=W.filter(function(p){return p&&p.famMeta&&p.famMeta.nid;}).length;
      var refill=W.filter(function(p){return p&&/^w/.test(String(p.id));}).length;
      var remarry=W.filter(function(p){return p&&p.wedY!=null&&(p.widowedY||p.divorcedY)&&p.wedY>Math.max(p.widowedY||0,p.divorcedY||0);}).length;
      var late=W.filter(function(p){return p&&p.alive!==false&&p.age!=null&&(ay-p.age)>start+40;}).length;
      /* 数值体检：统计底账与在世人物的岁数/健康都得是有限数 */
      var badNum=[];
      if(!isFinite(st.last.pop)||!isFinite(st.far.wed))badNum.push("stat");
      alive.forEach(function(p){
        if(!isFinite(p.age)||!isFinite(p.health))badNum.push(p.id);
      });
      /* 存读档往返：world/story/fam 原样 JSON 一圈再验 */
      var snap={w:G.world,sk:G.story,fa:G.fam};
      var trip=JSON.parse(JSON.stringify(snap));
      G.world=trip.w; G.story=trip.sk; G.fam=trip.fa;
      var stTrip=M.stat(G), tst=T.selfTest(G);
      var tripSame=stTrip.wed===st.wed&&stTrip.birth===st.birth&&stTrip.kids===st.kids;
      return {
        apiFields:apiFields, errs:errs.length?errs.slice(0,3):0, yy:G.year, ay:ay, ms:ms,
        wed:st.wed, birth:st.birth, widow:st.widow, div:st.divorce, kids:st.kids,
        singles:M.singles(G).length, n0:W0.length, alive0:alive0, alive:alive.length,
        bidi:bidi, rosCouples:rosCouples, rosEver:rosEver, births:births, adults:adults, inOffice:inOffice,
        mirror:mirror, kidSample:kidSample, newcomers:newcomers, refill:refill,
        remarry:remarry, late:late, badNum:badNum.slice(0,5), tripSame:tripSame,
        tripSelf:tst.ok, tripBad:tst.bad, tripSpouse:tst.withSpouse, tripChild:tst.withChild,
        far:st.far, last:st.last
      };
    });
  })()`);

  const R1 = await run(100);
  ok("① 底账接口齐全", R1.apiFields === true, { v: 1, fields: R1.apiFields });
  ok("② 一百年逐年推进无异常", R1.errs === 0 && R1.yy >= 101, { errs: R1.errs, yy: R1.yy });
  ok("③ 自主成家成规模", R1.wed >= 5, { wed: R1.wed, singles: R1.singles });
  const bidiOk = R1.bidi.length >= 2 && R1.bidi.every(p => p.kAB && p.kBA && p.fwd && p.back);
  ok("④ 真人成对两边对得上", bidiOk, R1.bidi);
  ok("⑤ 名册人家也成家", R1.rosEver === true || R1.rosCouples >= 1, { rosCouples: R1.rosCouples, rosEver: R1.rosEver });
  const inlawOk = R1.bidi.length >= 2 && R1.bidi.every(p => p.inlawFam && p.inlawBack);
  ok("⑥ 姻亲边两边都查得到", inlawOk, R1.bidi.map(p => [p.inlawFam, p.inlawBack, p.inlawBond]));
  ok("⑦ 添丁且两本账同记", R1.births >= 3 && R1.mirror === true, { birth: R1.birth, births: R1.births, mirror: R1.mirror, kid: R1.kidSample });
  ok("⑧ 子女成年且有人出仕入世", R1.adults >= 3 && (R1.newcomers >= 1 || R1.refill >= 5), { adults: R1.adults, inOffice: R1.inOffice, newcomers: R1.newcomers, refill: R1.refill });
  ok("⑨ 离异丧偶再婚都出现过", R1.div >= 1 && R1.widow >= 1 && R1.remarry >= 1, { div: R1.div, widow: R1.widow, remarry: R1.remarry });
  ok("⑩ 族谱自检（百年后）", R1.tripSelf === true && R1.tripBad.length === 0 && R1.tripSpouse >= 3, { ok: R1.tripSelf, spouse: R1.tripSpouse, child: R1.tripChild, bad: R1.tripBad });
  ok("⑪ 百年人口不断代", R1.alive >= 20 && R1.alive >= Math.round(R1.alive0 * 0.5) && (R1.late >= 1 || R1.refill >= 1), { alive: R1.alive, alive0: R1.alive0, late: R1.late, refill: R1.refill });
  ok("⑫ 底账与人物数值无 NaN", R1.badNum.length === 0, R1.badNum);
  ok("⑬ 存读档往返一致", R1.tripSame === true, { same: R1.tripSame });
  ok("⑭ 一百年耗时", R1.ms < 120000, { ms: R1.ms });

  /* 同种子可复现：两次四十年，关键账应当一模一样 */
  const R2 = await run(40);
  const R3 = await run(40);
  const keys = ["wed", "birth", "widow", "div", "alive", "singles"];
  const same = keys.every(k => R2[k] === R3[k]);
  ok("⑮ 同种子重跑一致", same, { a: keys.map(k => R2[k]), b: keys.map(k => R3[k]) });

  console.log(out.join("\n"));
  const fails = out.filter(l => l.startsWith("FAIL")).length;
  console.log(fails ? "V15MARRIAGE FAIL: " + fails : "V15MARRIAGE ALL OK · " + out.length + " 项");
  if (fails) process.exitCode = 1;
}