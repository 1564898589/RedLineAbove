// 0.52.0–0.55.0 薄卡加厚：四轮共 48 张最短事件卡补足场景/对白/未了结的钩子，桌面与 390 实渲染复核
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9lit.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TARGETS = ["v9-rel-04","v9-hid-01","v9-pol-04","v9-gov-03","v9-eco-03","v9-rel-01",
  "v9-fam-04","v9-career-02","v9-gov-05","v9-liv-04","v9-pol-03","v9-hid-02",
  "v9-fam-03","v9-local-03","v9-pol-01","v9-death-02","v9-scene-apology","v9-scene-night",
  "v9-gov-01","v9-gov-07","v9-career-01","v9-eco-04","v9-career-04","v9-fam-02",
  "v9-gov-04","v9-eco-01","v9-death-01","v9-confess-chance","v9-liv-05","v9-liv-06",
  "v9-gov-02","v9-liv-02","v9-pol-02","v9-hist-01","v9-career-03","v9-liv-01",
  "v9-rel-02","v9-local-01","v9-local-05","v9-scene-first","v9-arc-rival","v9-local-04",
  "v9-arc-rival-2","v9-gov-06","v9-hist-02","v9-confess-project-2","v9-politics-enemy-kind","v9-rel-03"];
const VOICE = ["自家鸡下的","纸霉味","牵头单位不是自己","小刘抱着","工钱也欠着","实在没别的路了",
  "那条鱼","纸角还带着体温","两个字：难缠","这是给人喝的","就想听句实话","被雨水冲出几道白印",
  "你表弟不挑","几十车货往哪儿放","明年的窟窿谁补","想看看你们","手心里全是汗","续了半杯热水",
  "这事你定","先按往年的写法","把笔帽拧开","就是账不好做","绿萝带走不","把袋子放在台阶上",
  "还提不提","下周就能签","家长会","自己说过的话","等着这笔钱过年","先腾两间屋",
  "雨刮器来回摆着","鞋上全是泥","封皮已经磨白","蓝黑钢笔","纸张翻动的声音","拍了照发到群里",
  "绩效考核","我在这屋里生的","听了二十年","手腕有点发酸","扛沙袋","人也是上面统一配的吗",
  "此议不妥","这事儿到底归谁","单据压在抽屉里","电焊的火花","纸角被手指压得很平","胶鞋"];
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");

  const lit = await page.eval(`(function(){
    var S=HX.story, c=S.ctx(), qlen=(G.queue||[]).length, snap=JSON.stringify(G.story), out={};
    function popQ(){ if(G.queue) while(G.queue.length>qlen)G.queue.pop(); }
    ${JSON.stringify(TARGETS)}.forEach(function(id){
      var p=S.packById[id]; if(!p){ out[id]={miss:true}; return; }
      var bind={};
      if(p.npc){ var n=c.active[0]||(c.close[0]&&c.close[0].n); bind={NAME:n.name||"干部",NPC_ID:n.id,TITLE:n.title||"干部",NPC_AGE:n.age||40,ROLE:p.role||"干部"}; }
      else if(p.bind){ bind=null; var cands=[{npcId:(c.active[0]&&c.active[0].id)||""},{meta:{branch:"reopen"}},{meta:{branch:"visit"}},{branch:"reopen"},{branch:"visit"},{branch:"restored"},{branch:"assigned"},{branch:"repaired"},{promiseId:(G.story.promises[0]&&G.story.promises[0].id)||"x"},{life:{kind:"death"}}];
        for(var i=0;i<cands.length&&!bind;i++){ try{ bind=p.bind(c,cands[i])||null; }catch(e){} } }
      if(!bind){ out[id]={nobind:true}; return; }
      var ev=null; try{ ev=S.fire(p,c,bind,{}); }catch(e){ popQ(); out[id]={thr:String(e).slice(0,40)}; return; } popQ();
      if(!ev){ out[id]={noev:true}; return; }
      var t=String(ev.text), paras=t.split(/\\n/).filter(function(x){return x.trim();});
      var sents=t.split(/[。！？]/).filter(function(x){return x.trim().length>1;});
      out[id]={len:t.length,np:paras.length,q:(t.match(/[「“]/g)||[]).length,ns:sents.length,
        mx:Math.max.apply(null,sents.map(function(x){return x.trim().length;}).concat([0])),
        brace:t.indexOf("{")>=0, choices:(ev.choices||[]).length, text:t};
    });
    G.story=JSON.parse(snap); if(G.queue) while(G.queue.length>qlen)G.queue.pop();
    return out;
  })()`);

  const short = TARGETS.filter(id => !lit[id] || lit[id].len < 120 || lit[id].np < 3 || lit[id].brace || lit[id].choices !== 3);
  chk("DEEP 48 张薄卡加厚（四轮）：每张 ≥120 字、≥3 段、无占位符、三选项在位",
    short.length === 0, { failures: short.map(id => ({ id, v: lit[id] })) });
  const voiced = TARGETS.filter(id => lit[id] && lit[id].q >= 1);
  chk("DIALOGUE 其中至少 36 张写进了人物原话（引号对白），不再全是旁白", voiced.length >= 36,
    { voiced: voiced.length, ids: voiced });
  const voiceMissing = TARGETS.filter((id, i) => !lit[id] || !lit[id].text || lit[id].text.indexOf(VOICE[i]) < 0);
  chk("VOICE 新增对白与细节全部入文（48 处锚点）", voiceMissing.length === 0, { missing: voiceMissing });
  const rhythm = TARGETS.filter(id => lit[id] && (lit[id].ns < 4 || lit[id].mx > 52));
  chk("RHYTHM 句数与句长：每张 ≥4 句、最长句 ≤52 字，不靠长句堆篇幅", rhythm.length === 0,
    { bad: rhythm.map(id => ({ id, ns: lit[id].ns, mx: lit[id].mx })) });

  await page.eval("(function(){if(G.queue)G.queue.length=0;G.screen=null;location.hash='#/game';G.year=4;G.month=6;return true;})()");
  const fired = await page.eval(`(function(){
    var S=HX.story, c=S.ctx(), p=S.packById['v9-gov-06'];
    var ev=S.fire(p,c,{},{}); render();
    var lines=String(ev.text).split('\\n').filter(function(x){return x.trim().length>0;});
    return {lines:lines.length,text:ev.text};
  })()`);
  await page.waitFor("document.querySelector('.v9-ev')");
  await sleep(350);
  const desk = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev'), ps=m?m.querySelectorAll('.v9-prose p'):[];
    var p0=ps[0], cs=p0?getComputedStyle(p0):null;
    var t=m?m.querySelector('.v9-prose').textContent:'';
    return {has:!!m,pCount:ps.length,noBrace:t.indexOf('{')<0,
      font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,align:cs&&cs.textAlign,
      choices:m?m.querySelectorAll('.choices > *').length:0,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsD = parseFloat(desk.font) || 0, lhD = parseFloat(desk.lh) || 0, inD = parseFloat(desk.indent) || 0;
  chk("UI 桌面：四轮加厚的信访大厅事件按 3 段排版（缩进/两端对齐/行距），三选项在位、无横向溢出",
    desk.has && desk.pCount === fired.lines && desk.noBrace && fsD >= 15 && lhD / fsD >= 1.8 &&
    inD >= fsD * 1.9 && desk.align === "justify" && desk.choices === 3 && desk.sw <= desk.iw + 1,
    { pCount: desk.pCount, lines: fired.lines, font: desk.font, ratio: +(lhD / fsD).toFixed(2), indent: desk.indent, choices: desk.choices, sw: desk.sw, iw: desk.iw });
  await page.shot("_dev/shots/v9lit-desk.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const mob = await page.eval(`(function(){
    var m=document.querySelector('.v9-ev'), ps=m?m.querySelectorAll('.v9-prose p'):[];
    var p0=ps[0], cs=p0?getComputedStyle(p0):null;
    return {pCount:ps.length,font:cs&&cs.fontSize,lh:cs&&cs.lineHeight,indent:cs&&cs.textIndent,
      choices:m?m.querySelectorAll('.choices > *').length:0,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  const fsM = parseFloat(mob.font) || 0, lhM = parseFloat(mob.lh) || 0, inM = parseFloat(mob.indent) || 0;
  chk("UI 390：加厚正文仍 3 段、字号 ≥15px、缩进 2 字、行距 ≥1.8、三选项、无横向溢出",
    mob.pCount === fired.lines && fsM >= 15 && lhM / fsM >= 1.8 && inM >= fsM * 1.9 && mob.choices === 3 && mob.sw <= mob.iw + 1,
    { pCount: mob.pCount, font: mob.font, ratio: +(lhM / fsM).toFixed(2), indent: mob.indent, choices: mob.choices, sw: mob.sw, iw: mob.iw });
  await sleep(300);
  await page.shot("_dev/shots/v9lit-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);

  chk("ERRORS 渲染与选择流程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (6 - bad) + "/6 passed");
}