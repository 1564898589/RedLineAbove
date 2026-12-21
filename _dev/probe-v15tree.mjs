// V15 M1 关系数据层验收：家庭实体 / 双向一致（配偶·子女·父母·兄弟姐妹·姻亲）/
// 旧档迁移 / 纯 JSON 往返 / 不另起人物库
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const r = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      simRunYears(2,{persona:"balanced"});
      var T=HX.famTree;
      if(!T)return {err:"no HX.famTree"};
      var npcs0=G.world.npcs.length;
      /* 取头 24 个人，走 sync（内部 kinOf）建户 */
      var picked=[];
      G.world.npcs.slice(0,24).forEach(function(n){ if(n&&n.id){ picked.push(T.sync(n.id)); } });
      /* ① 家庭实体 */
      var famBad=[],famN=0;
      picked.forEach(function(s){
        if(!s.family){ famBad.push(s.id+":nofam"); return; }
        famN++;
        if(s.family.head!==s.head) famBad.push(s.id+":head");
        if(String(s.family.id).indexOf("F|")!==0) famBad.push(s.id+":fid");
        if(!s.family.members.some(function(m){return m.id===s.id;})) famBad.push(s.id+":mem-self");
        if(s.family.inlaws.length && s.spouse && !s.family.inlaws.some(function(x){return x.fam==="F|"+s.spouse.id;})) famBad.push(s.id+":fam-inlaw");
        if(!/一家$|娘家$/.test(s.family.name||"")) famBad.push(s.id+":name");
        if(!(s.family.res>=0&&s.family.res<=1)) famBad.push(s.id+":res");
      });
      /* ② 配偶·子女·父母·兄弟姐妹·姻亲 双向 */
      var bad=[],stat={sp:0,kids:0,sib:0,inl:0};
      picked.forEach(function(s){
        var id=s.id,k=HX.dossier.kinOf(findNpc(id));
        if(k.spouse){
          stat.sp++;
          var sid=k.spouse.sid;
          var sp=T.spouseOf(id), sp2=T.spouseOf(sid);
          if(!sp||sp.id!==sid||sp.name!==k.spouse.name) bad.push(id+":sp");
          if(!sp2||sp2.id!==id) bad.push(id+":sp-back");
          var fam=T.family(T.familyOf(id)), nf=T.family("F|"+sid);
          if(!nf||!nf.inlaws.some(function(x){return x.fam===fam.id;})) bad.push(id+":inl-back");
          if(!fam.inlaws.some(function(x){return x.fam===nf.id;})) bad.push(id+":inl-fwd");
          if(!T.inlawsOf(sid).some(function(x){return x.fam===fam.id;})) bad.push(id+":inl-q");
          /* 配偶与头人同看一份子女 */
          if(T.childrenOf(sid).length!==T.childrenOf(id).length) bad.push(id+":sp-kids");
        }
        var chs=k.children||[];
        if(chs.length){
          stat.kids++;
          var kids=T.childrenOf(id);
          if(kids.length!==chs.length) bad.push(id+":kids-len");
          kids.forEach(function(c){
            var ps=T.parentsOf(c.id);
            if(!ps.some(function(p){return p.id===id;})) bad.push(id+":c2p");
            if(k.spouse&&!ps.some(function(p){return p.id===k.spouse.sid;})) bad.push(id+":c2m");
            var sibs=T.siblingsOf(c.id).map(function(x){return x.id;});
            kids.forEach(function(o){ if(o.id!==c.id&&sibs.indexOf(o.id)<0) bad.push(id+":sib"); });
            if(sibs.length!==kids.length-1) bad.push(id+":sib-len");
            if(!fam.members.some(function(m){return m.id===c.id;})) bad.push(id+":mem-c");
          });
          if(kids.length>1&&T.siblingsOf(kids[0].id).length) stat.sib++;
        }
      });
      /* ③ 自检 */
      var st=T.selfTest(G);
      /* ④ 旧档迁移：老账只有 name/age，没有 sid/nid；famTree 记号缺失 */
      var oldN=findNpc(G.world.npcs[0].id);
      var oldId="_legacy_"+oldN.id;
      G.story.kin[oldId]={v:2,res:0.4,y:G.year,spouse:{name:"旧配",age:50},children:[{name:"旧子",gender:"男",age:20},{name:"旧女",gender:"女",age:16}],parents:{alive:true,note:"x"}};
      delete G.story.famTree;
      var fixed=T.migrate(G);
      var lk=G.story.kin[oldId];
      var mig={v:G.story.famTree&&G.story.famTree.v,fixed:fixed,
        sid:lk.spouse&&lk.spouse.sid,nid0:lk.children[0]&&lk.children[0].nid,nid1:lk.children[1]&&lk.children[1].nid,
        back:T.parentsOf(lk.children[0].nid).some(function(p){return p.id===oldId;})};
      delete G.story.kin[oldId];
      /* ⑤ 纯 JSON 往返：序列化再解析回填，查询结果一致 */
      var snap=JSON.stringify({kin:G.story.kin,famTree:G.story.famTree});
      var noFn=snap.indexOf("function")<0;
      var probeIds=[];
      picked.forEach(function(s){ if(s.spouse)probeIds.push([s.id,s.spouse.id]); });
      var before=probeIds.map(function(pr){return [T.spouseOf(pr[0])&&T.spouseOf(pr[0]).id, T.childrenOf(pr[0]).map(function(c){return c.id;})];});
      var parsed=JSON.parse(snap);
      G.story.kin=parsed.kin; G.story.famTree=parsed.famTree;
      var after=probeIds.map(function(pr){return [T.spouseOf(pr[0])&&T.spouseOf(pr[0]).id, T.childrenOf(pr[0]).map(function(c){return c.id;})];});
      var rtSame=JSON.stringify(before)===JSON.stringify(after);
      var st2=T.selfTest(G);
      /* ⑥ 不另起人物库、不存派生大索引 */
      var all=T.all(),famKeys=Object.keys(G.story.famTree).length;
      var npcs1=G.world.npcs.length;
      return {famN:famN,famBad:famBad.slice(0,6),stat:stat,bad:bad.slice(0,8),
        self:{ok:st.ok,checked:st.checked,withSpouse:st.withSpouse,withChild:st.withChild,bad:st.bad},
        mig:mig,noFn:noFn,rtSame:rtSame,rtOk:st2.ok,
        famKeys:famKeys,allN:all.length,kinN:Object.keys(G.story.kin).length,
        npcsSame:npcs0===npcs1,saveKB:Math.round(JSON.stringify(G).length/1024)};
    });
  })()`);

  ok("每个头人都查得到一户：编号 F|头人、成员含本人、带门第与户名", !!r && r.famN >= 20 && r.famBad.length === 0, r && { n: r.famN, bad: r.famBad });
  ok("配偶双向：头人查得到配偶，配偶查回本人；夫妻同看一份子女",
    !!r && r.stat.sp > 0 && r.bad.filter((x) => /:sp|:sp-back|:sp-kids|:mem-c|:sib-len|:kids-len/.test(x)).length === 0,
    r && { sp: r.stat.sp, bad: r.bad });
  ok("子女与父母双向、兄弟姐妹互查", !!r && r.stat.kids > 0 && r.stat.sib > 0 && r.bad.length === 0, r && { kids: r.stat.kids, sib: r.stat.sib, bad: r.bad });
  ok("姻亲边双向：夫家↔外家 两边查得到", !!r && r.stat.sp > 0 && r.bad.length === 0, r && { sp: r.stat.sp, bad: r.bad });
  ok("数据层自检全绿（双向一致）", !!r && r.self.ok && r.self.withSpouse > 0 && r.self.withChild > 0, r && r.self);
  ok("旧档迁移：补 famTree 记号与配偶 sid / 子女 nid，子女查得回父母",
    !!r && r.mig.v === 1 && !!r.mig.sid && !!r.mig.nid0 && r.mig.nid1 !== r.mig.nid0 && r.mig.back === true, r && r.mig);
  ok("存档纯 JSON、序列化再读回查询结果不变", !!r && r.noFn && r.rtSame && r.rtOk, r && { noFn: r.noFn, rtSame: r.rtSame, rtOk: r.rtOk });
  ok("不另起人物库、不存派生索引：famTree 只一个版本记号、名册人数不变",
    !!r && r.famKeys === 1 && r.allN === r.kinN && r.npcsSame === true, r && { famKeys: r.famKeys, allN: r.allN, kinN: r.kinN, npcsSame: r.npcsSame });
  ok("无控制台异常", page.errors.length === 0, page.errors.slice(0, 4));

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}