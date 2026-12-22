// V15 M4 家族联姻与族谱验收：
// 联姻接受度（地位/意愿/环境，确定性、有界、随门第变化、进协商）/
// 家事页两页（婚事·族谱）/ 族谱 SVG 节点与缩放 / 点人看详情 /
// 姻亲双向 / 两本家口账镜像 / 家族史与婚姻事件记录 /
// 联姻不授官 / 旧档现推事件 / 纯 JSON 往返 / 无异常
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ---------- A：接受度三样账 + 页面展示 + 进协商 ---------- */
  const a = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var R=HX.romance, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      /* 未成家页：两个页签 + 九样筛选（要在有人走动之前看） */
      var sh0=R.screenHtml();
      out.ui0={tabs:(sh0.match(/class="rom-tab[ "]/g)||[]).length,sels:(sh0.match(/class="rom-sel/g)||[]).length};
      /* 挑合得来的作正主并走到见面 */
      var order=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));});
      var target=null;
      for(var i=0;i<order.length&&!target;i++){nextM();var p=R.propose(order[i].id);if(p.ok)target=order[i];}
      out.target=target&&target.id;
      var rom=G.fam.rom;
      var p1=R.acceptParts(target,G,rom), p2=R.acceptParts(target,G,rom);
      out.det={same:JSON.stringify(p1)===JSON.stringify(p2),det:JSON.stringify(p1)===JSON.stringify(p2)};
      out.parts={base:p1.base,status:p1.status,will:p1.will,env:p1.env,total:p1.total,band:p1.band,
        notes:p1.notes.length,sumOk:p1.total===Math.max(0,Math.min(100,Math.round(p1.base+p1.status+p1.will+p1.env))),
        bounded:p1.total>=0&&p1.total<=100};
      /* 门第拉高三格，地位那一笔必须明显变差 */
      var hi=JSON.parse(JSON.stringify(target));hi.level=(+target.level||0)+3;
      var p3=R.acceptParts(hi,G,rom);
      out.level={orig:p1.status,bump:p3.status,drop:p3.status<=p1.status-18,totalDown:p3.total<=p1.total};
      var ia1=R.acceptance(target.id), ia2=R.acceptance(target.id);
      out.ia={same:JSON.stringify(ia1)===JSON.stringify(ia2),has:!!ia1&&ia1.total===p1.total};
      /* 走到恋爱关系再露面（此时才有情分），检查接受度卡片 */
      var steps=0;
      while(G.fam.rom&&G.fam.rom.stage!=="love"&&steps<120){
        var r=G.fam.rom,st=r.stage,kind=null,topic=R.talkBest(target);
        if(st==="met")kind="again";
        else if(st==="casual")kind=(r.talk>=2&&r.aff>=Math.max(R.NEED.aff,48))?"probe":topic;
        else if(st==="aff")kind=(r.aff>=Math.max(R.NEED.deep,50))?"open":topic;
        else if(st==="deep")kind=(r.aff>=Math.max(R.NEED.love,55))?"confess":topic;
        nextM();R.act(kind);steps++;
      }
      var sh1=R.screenHtml();
      out.ui1={acc:sh1.indexOf("联姻接受度")>=0,status:sh1.indexOf("家庭地位")>=0,will:sh1.indexOf("人物意愿")>=0,
        env:sh1.indexOf("社会环境")>=0,note:sh1.indexOf("两家门第")>=0||sh1.indexOf("两家")>=0};
      /* 婚事走完（这条线走订婚） */
      steps=0;
      while(G.fam.rom&&steps<900){
        var r2=G.fam.rom,st2=r2.stage,kind2=null,tp=R.talkBest(target);
        if(st2==="met")kind2="again";
        else if(st2==="casual")kind2=(r2.talk>=2&&r2.aff>=Math.max(R.NEED.aff,48))?"probe":tp;
        else if(st2==="aff")kind2=(r2.aff>=Math.max(R.NEED.deep,50))?"open":tp;
        else if(st2==="deep")kind2=(r2.aff>=Math.max(R.NEED.love,55))?"confess":tp;
        else if(st2==="love")kind2="familymeet";
        else if(st2==="family")kind2=(r2.famMeet<1)?"visit":"ownparents";
        else if(st2==="nego")kind2=(r2.agree>=70)?"registry":(r2.agree>=45?"engage":"nego");
        else kind2="registry";
        nextM();R.act(kind2);steps++;
      }
      out.married=!!G.fam.spouse;
      out.negoLog=(G.fam.marEv||[]).filter(function(e){return e.k==="rom"&&/联姻接受度/.test(e.t);}).length;
      return out;
    });
  })()`);

  /* ---------- B：族谱页、缩放、详情、姻亲、两本账、事件记录、不授官 ---------- */
  const b = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var R=HX.romance, T=HX.famTree, out={};
      function nextM(){G.month++;if(G.month>12){G.month=1;G.year++;}}
      var pl=R.pool(G);
      var order=pl.slice().sort(function(x,y){return (R.affBase(y,G)+R.compat(y,G))-(R.affBase(x,G)+R.compat(x,G));});
      var target=null;
      for(var i=0;i<order.length&&!target;i++){nextM();var p=R.propose(order[i].id);if(p.ok)target=order[i];}
      var t0={level:target.level,tier:target.tier,title:target.title};
      var steps=0;
      while(G.fam.rom&&steps<900){
        var r=G.fam.rom,st=r.stage,kind=null,tp=R.talkBest(target);
        if(st==="met")kind="again";
        else if(st==="casual")kind=(r.talk>=2&&r.aff>=Math.max(R.NEED.aff,48))?"probe":tp;
        else if(st==="aff")kind=(r.aff>=Math.max(R.NEED.deep,50))?"open":tp;
        else if(st==="deep")kind=(r.aff>=Math.max(R.NEED.love,55))?"confess":tp;
        else if(st==="love")kind="familymeet";
        else if(st==="family")kind=(r.famMeet<1)?"visit":"ownparents";
        else if(st==="nego")kind=(r.agree>=70)?"registry":(r.agree>=45?"engage":"nego");
        else kind="registry";
        nextM();R.act(kind);steps++;
      }
      out.married=!!G.fam.spouse;
      var sp=G.fam.spouse;
      out.sp={name:sp&&sp.name,npcId:sp&&sp.npcId};
      /* 添丁：本年一个，次年再一个 */
      var k1=kidMidGame();
      G.year++;k1=k1||kidMidGame();
      var k2=kidMidGame();
      out.kids={n:(G.fam.kids||[]).length,k1:!!k1,k2:!!k2};
      R.uiTab("tree");
      var sh=R.screenHtml();
      out.tree={nodes:(sh.match(/class="ftn[ "]/g)||[]).length,svg:sh.indexOf("<svg")>=0,
        title:sh.indexOf("家族族谱")>=0,hist:sh.indexOf("家族史")>=0,ev:sh.indexOf("婚姻事件记录")>=0,
        inlaw:sh.indexOf("亲家")>=0||sh.indexOf("配偶娘家")>=0,zoomBtn:sh.indexOf("复位")>=0,
        marryY:sh.indexOf(String(G.fam.marry))>=0};
      /* 缩放：放大后 transform 的 scale 变大，复位回 1；「回到我这户」把视口中心挪回你这一块 */
      out.homeBtn=sh.indexOf("回到我这户")>=0;
      R.uiZoom(1);R.uiZoom(1);
      var z1=R.famView().zoom,sh2=R.screenHtml();
      R.uiHome();
      var vh=R.famView(),shh=R.screenHtml();
      var tr0="translate("+vh.cx+","+vh.cy+") scale("+vh.zoom+") translate("+(-vh.cx)+","+(-vh.cy)+")";
      out.home={z:vh.zoom,cx:vh.cx,cy:vh.cy,tr:shh.indexOf(tr0)>=0,pickClr:vh.pick===""};
      R.uiZoom(0);
      out.zoom={z1:z1,scale:sh2.indexOf("scale("+z1+")")>=0,reset:R.famView().zoom===1&&R.famView().cx===390&&R.famView().cy===175};
      /* 点配偶看详情：姓名、详档入口、展开按钮 */
      R.uiPick("spouse");
      var sd=R.screenHtml();
      out.spDet={name:sd.indexOf(sp.name)>=0,dossier:sd.indexOf("看人物详档")>=0,exp:sd.indexOf("展开配偶那一头")>=0};
      R.uiSpExp();
      var se=R.screenHtml();
      out.spExp={open:R.famView().spExp,kin:se.indexOf("家底")>=0||se.indexOf("娘家")>=0};
      /* 点亲家：不换官 */
      R.uiPick("inlaw");
      var si=R.screenHtml();
      out.inlawDet={txt:si.indexOf("亲家")>=0,noOffice:/不换官|不换级/.test(si)};
      /* 点孩子 */
      R.uiPick("kid0");
      var sk=R.screenHtml();
      out.kidDet={name:sk.indexOf((G.fam.kids[0]||{}).name||"x")>=0,born:sk.indexOf(String((G.fam.kids[0]||{}).birth||"x"))>=0};
      /* 两本账：配偶那一页也记着这几个孩子；族谱数据层把玩家这一户译得回来 */
      var kk=G.story.kin[sp.npcId];
      out.books={mirror:!!(kk&&kk.children&&kk.children.length===(G.fam.kids||[]).length),
        names:!!(kk&&kk.children&&kk.children.every(function(c){return (G.fam.kids||[]).some(function(k){return k.name===c.name&&k.birth===c.bornY;});}))};
      var hf=T.family("F|pc",G);
      out.pcFam={has:!!hf,members:hf&&hf.members.length,inlaw:hf&&hf.inlaws.some(function(x){return x.fam===("F|"+sp.npcId);})};
      out.inlawTw={spToPc:T.inlawsOf(sp.npcId,G).some(function(x){return x.fam==="F|pc";}),
        pcToSp:T.inlawsOf("pc",G).some(function(x){return x.fam===("F|"+sp.npcId);}),
        spouseOfPc:(T.spouseOf("pc",G)||{}).id===sp.npcId};
      var st2=T.selfTest(G);
      out.treeTest={ok:st2.ok,bad:st2.bad};
      /* 事件记录：成婚与添丁都在 */
      out.ev={wed:sh.indexOf("登记成家")>=0||sh.indexOf("成家")>=0,birth:sh.indexOf(String((G.fam.kids[0]||{}).birth||"x"))>=0};
      /* 不授官：配偶原来的职务级次没动，也没多出任事 */
      out.noOffice={level:target.level===t0.level,tier:target.tier===t0.tier,title:target.title===t0.title,
        job:sp.job===String(target.title||"干部")+(target.place?("（"+target.place+"）"):"")};
      /* 旧档：抹掉流水，族谱页按既有字段现推成婚与添丁 */
      delete G.fam.marEv;
      R.uiPick("");R.uiTab("tree");
      var so=R.screenHtml();
      out.oldEv={married:so.indexOf(String(G.fam.marry))>=0,kid:so.indexOf(String((G.fam.kids[0]||{}).birth||"x"))>=0};
      /* 纯 JSON 往返 */
      var snap=JSON.stringify({fam:G.fam,kin:G.story.kin});
      var par=JSON.parse(snap);
      G.fam=par.fam;G.story.kin=par.kin;
      var sr=R.screenHtml();
      out.rt={noFn:snap.indexOf("function")<0,renders:sr.indexOf((G.fam.kids[0]||{}).name||"x")>=0};
      /* 收尾：回到婚事页，页签可用 */
      R.uiTab("marry");
      var sm=R.screenHtml();
      out.back={married:sm.indexOf("已成了家")>=0,sels:(sm.match(/class="rom-sel/g)||[]).length};
      return out;
    });
  })()`);

  ok("联姻接受度按家庭地位/人物意愿/社会环境三笔算：同一局面两次一致，总数有界且等于三笔之和",
    !!a && !!a.parts && a.det.same && a.parts.sumOk === true && a.parts.bounded && a.parts.notes >= 3 && ["两家都点了头", "大体过得去", "还在观望", "不大看好"].indexOf(a.parts.band) >= 0,
    a && a.parts);
  ok("门第拉开三格，「家庭地位」那一笔明显往下走，总接受度跟着降",
    !!a && !!a.level && a.level.drop === true && a.level.totalDown === true, a && a.level);
  ok("接受度走公开接口查得到，结果与内部一致",
    !!a && !!a.ia && a.ia.same && a.ia.has, a && a.ia);
  ok("未成家的家事页有「婚事 / 族谱」两个页签，婚事页九样筛选照旧",
    !!a && !!a.ui0 && a.ui0.tabs === 2 && a.ui0.sels === 9, a && a.ui0);
  ok("相处中的页上摆着联姻接受度与三笔账，并给出话头",
    !!a && !!a.ui1 && a.ui1.acc && a.ui1.status && a.ui1.will && a.ui1.env && a.ui1.note, a && a.ui1);
  ok("婚姻协商的每一回都按接受度结算，说亲流水里落着「联姻接受度」",
    !!a && a.married === true && a.negoLog >= 1, a && { married: a.married, negoLog: a.negoLog });
  ok("成了家的族谱页：SVG 上排着人、带家族史与婚姻事件记录、有姻亲与缩放钮",
    !!b && !!b.tree && b.tree.nodes >= 5 && b.tree.svg && b.tree.title && b.tree.hist && b.tree.ev && b.tree.inlaw && b.tree.zoomBtn && b.tree.marryY,
    b && b.tree);
  ok("族谱可以放大，复位回原样",
    !!b && !!b.zoom && b.zoom.z1 > 1 && b.zoom.scale && b.zoom.reset, b && b.zoom);
  ok("族谱有「回到我这户」：放大后一键回中到你（配偶/孩子）这一块，详情收起；复位回整谱中点",
    !!b && b.homeBtn && b.home && b.home.z > 1 && b.home.cx !== 390 && b.home.tr && b.home.pickClr, b && b.home);
  ok("点人看详情：配偶有详档入口与「展开配偶那一头」，展开后娘家家底子女都在；孩子点开有生年",
    !!b && b.spDet.name && b.spDet.dossier && b.spDet.exp && b.spExp.open && b.spExp.kin && b.kidDet.name && b.kidDet.born,
    b && { spDet: b.spDet, spExp: b.spExp, kid: b.kidDet });
  ok("亲家那一格写明姻亲不换官不换级",
    !!b && !!b.inlawDet && b.inlawDet.txt && b.inlawDet.noOffice, b && b.inlawDet);
  ok("两本家口账对得上：你添的孩子在配偶那一页同名同生年；族谱数据层译得出玩家这一户与双边姻亲，自检全绿",
    !!b && b.books.mirror && b.books.names && b.pcFam.has && b.pcFam.inlaw && b.pcFam.members >= 3 &&
    b.inlawTw.spToPc && b.inlawTw.pcToSp && b.inlawTw.spouseOfPc && b.treeTest.ok,
    b && { books: b.books, pcFam: b.pcFam, inlawTw: b.inlawTw, test: b.treeTest });
  ok("成婚与添丁都进了婚姻事件记录；旧档没有流水时按家口账的年份现推得出",
    !!b && b.ev.wed && b.ev.birth && b.oldEv.married && b.oldEv.kid, b && { ev: b.ev, old: b.oldEv });
  ok("联姻不授官：配偶原来的职务、层级、阶次一样不动，还在原单位",
    !!b && !!b.noOffice && b.noOffice.level && b.noOffice.tier && b.noOffice.title && b.noOffice.job, b && b.noOffice);
  ok("存档纯 JSON：家口与家口账序列化再读回，族谱照旧渲染",
    !!b && b.rt.noFn && b.rt.renders, b && b.rt);
  ok("切回婚事页：页签能把两页换回来，已成了家的状态与家口卡都在",
    !!b && !!b.back && b.back.married, b && b.back);

  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}