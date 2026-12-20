// 0.57.0 多国文风：六种外交腔调、三十三国归属、72 条措辞库、大事记自动附当事国与回应国表态，真实 20 年日志与新闻详情复核
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v9intlstyle.mjs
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
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && HX.intl && HX.intl.ensure(G)");

  /* 1. 国别归属与六种风格 */
  const st = await page.eval(`(function(){
    var S=HX.intlSim,C=S.C,styles={},miss=[],badmap=[],frames={};
    C.forEach(function(co){var s=S.dipStyleOf(co);styles[s]=(styles[s]||0)+1;
      if(!S.DIP_TONE[s]||!S.DIP_FRAME[s]||!S.DIP_REPLY[s])miss.push(co.id);
      if(S.DIP_STYLE[co.id]!==s)badmap.push(co.id);});
    return {n:C.length,styles:styles,miss:miss,badmap:badmap,names:S.DIP_STYLES,frames:S.DIP_FRAME,replies:S.DIP_REPLY,sum:C.length};
  })()`);
  const styleKeys = Object.keys(st.styles || {});
  chk("STYLES 三十三国各归一种外交腔调：六种风格齐备、每类至少 3 国、归属与显式表一致",
    st.n === 33 && styleKeys.length === 6 && Object.values(st.styles).every(v => v >= 3) &&
    Object.values(st.styles).reduce((a, b) => a + b, 0) === 33 && st.miss.length === 0 && st.badmap.length === 0,
    { styles: st.styles, miss: st.miss, badmap: st.badmap });
  const frameSet = new Set(Object.values(st.frames || {}));
  const replySet = new Set(Object.values(st.replies || {}));
  chk("FRAMES 六种风格各有独立的官方发声框架与回应框架，互不重复",
    frameSet.size === 6 && replySet.size === 6 && Object.values(st.frames).every(x => x && x.length >= 6),
    { frames: st.frames, replies: st.replies });

  /* 2. 措辞库 6×6×2 */
  const lib = await page.eval(`(function(){
    var S=HX.intlSim,styles=Object.keys(S.DIP_STYLES),cats=["treaty","sanction","war","peace","internal","general"];
    var out={},all=[],bad=[];
    styles.forEach(function(s){out[s]={};cats.forEach(function(c){
      var a=S.dipTone(s,c);out[s][c]=a?a.length:0;
      if(!a||a.length!==2){bad.push(s+"."+c);return;}
      a.forEach(function(x){all.push(x);if(!x||x.length<12||x.length>70||x.indexOf("{")>=0||x.indexOf("}")>=0)bad.push(s+"."+c+":"+x.slice(0,12));});
    });});
    var dup=all.length-new Set(all).size;
    return {styles:styles,cats:cats,counts:out,bad:bad,total:all.length,dup:dup};
  })()`);
  chk("TONE 六风格×六事类×两条措辞：72 条齐备、句长 12–70 字、无占位符、互不重复",
    lib.total === 72 && lib.bad.length === 0 && lib.dup === 0,
    { total: lib.total, bad: lib.bad.slice(0, 6), dup: lib.dup });

  /* 3. 事类判定 */
  const cat = await page.eval(`(function(){var S=HX.intlSim,f=S.dipCatOf;return {
    treaty:f({title:"东澜与沧澜签署贸易协定"}),sanction:f({title:"维朗宣布对罗加实施制裁"}),
    war:f({title:"边境爆发武装冲突"}),peace:f({title:"东澜与罗加宣布停火"}),internal:f({title:"东江州大选结果揭晓"}),
    general:f({title:"两国举办文化交流年"})};})()`);
  chk("CAT 事类判定：协定/制裁/战事/停和/内政/一般交涉各归其类",
    cat.treaty === "treaty" && cat.sanction === "sanction" && cat.war === "war" && cat.peace === "peace" &&
    cat.internal === "internal" && cat.general === "general", cat);

  /* 4. 挂接：logPush 自动补表态，不改入参数组，涉一国则一人表态 */
  const att = await page.eval(`(function(){
    var S=HX.intlSim,I=HX.intl.ensure(G),n0=I.log.length,q0=I.logSeq,out={};
    var b1=["第一段旁白。","第二段旁白。","第三段旁白。"];
    var e1=S.logPush(G,I,{title:"测试：缇泠与沧澜签署贸易协定",body:b1,related:{country:"tieling",country2:"canglan"},month:11,eventKey:"probe:tone:1"});
    out.multi={len:e1.body.length,tone:(e1.tone||[]).length,styles:(e1.tone||[]).map(function(x){return x.style;}),
      quoted:(e1.tone||[]).every(function(x){return e1.body.join("\\n").indexOf("：“"+x.line+"”")>=0;}),
      names:e1.body.join("\\n"),month:e1.month,src:b1.length,b1untouched:b1.length===3};
    var e2=S.logPush(G,I,{title:"测试：罗加宣布制裁维朗",body:["旁白。"],related:{country:"luojia",country2:"luojia"},eventKey:"probe:tone:2"});
    out.same={len:e2.body.length,tone:(e2.tone||[]).length,style:(e2.tone||[])[0]&&e2.tone[0].style};
    var e3=S.logPush(G,I,{title:"测试：无涉国内政",body:["旁白。","旁白二。"],related:{},eventKey:"probe:tone:3"});
    out.none={len:e3.body.length,tone:(e3.tone||[]).length};
    var e4=S.logPush(G,I,{title:"测试：东澜与维朗发表联合声明",body:["旁白。"],related:{country:"own",country2:"weilan"},eventKey:"probe:tone:4"});
    out.own={len:e4.body.length,tone:(e4.tone||[]).length,style:(e4.tone||[])[0]&&e4.tone[0].style};
    I.log.length=n0;I.logSeq=q0;
    return out;
  })()`);
  chk("ATTACH 大事记自动附当事国与回应国表态：引语入正文、原数组不动、同国去重、本国不计",
    att.multi.len === 5 && att.multi.tone === 2 && att.multi.quoted && att.multi.src === 3 && att.multi.b1untouched &&
    att.multi.styles[0] === "steel" && att.multi.styles[1] === "charter" &&
    att.same.len === 2 && att.same.tone === 1 && att.none.len === 2 && att.none.tone === 0 &&
    att.own.len === 2 && att.own.tone === 1 && att.own.style === "steel",
    { multi: { len: att.multi.len, tone: att.multi.tone, styles: att.multi.styles, quoted: att.multi.quoted }, same: att.same, none: att.none, own: att.own });

  /* 5. 真实 20 年：日志带表态、风格多样、字段齐全 */
  const sim = await page.eval(`(async function(){
    window.__realConfirm=window.confirm;window.confirm=function(){return true;};
    var I=HX.intl.ensure(G),y0=G.year,rep;
    G.queue=[];G.screen=null;G.ended=null;
    var _r=window.render,_s=window.save;
    window.render=function(){};window.save=function(){};
    try{rep=simRunYears(20,{persona:"steady"});}finally{window.render=_r;window.save=_s;window.confirm=window.__realConfirm;}
    var toned=I.log.filter(function(e){return e.tone&&e.tone.length;});
    var styles={},broken=[],missField=[];
    toned.forEach(function(e){
      if(!e.year||!(e.month>=1&&e.month<=12)||!e.title||!e.related||(!e.related.country&&!e.related.country2))missField.push(e.id);
      e.tone.forEach(function(t){styles[t.style]=(styles[t.style]||0)+1;
        if(e.body.join("\\n").indexOf("：“"+t.line+"”")<0)broken.push(e.id+"|"+t.id);});
    });
    var withRelated=I.log.filter(function(e){return (e.related&&(e.related.country||e.related.country2))&&e.related.country!=="own";});
    var noTone=withRelated.filter(function(e){return !(e.tone&&e.tone.length);}).length;
    var place=toned.filter(function(e){return e.place;}).length,facts=toned.filter(function(e){return e.facts&&e.facts.length;}).length;
    var news=G.news.items.filter(function(n){return n.body&&n.body.some(function(p){return String(p).indexOf("：“")>=0;});});
    return {years:G.year-y0,stopped:!!rep.stopped,ended:G.ended?String(G.ended).slice(0,20):null,
      toned:toned.length,styles:styles,broken:broken.slice(0,5),missField:missField.slice(0,5),
      withRelated:withRelated.length,noTone:noTone,place:place,facts:facts,news:news.length};
  })()`);
  chk("LOG 真实 20 年大事记：涉国事件全部带上表态、六个字段（年月/标题/涉及国）齐全",
    sim.years >= 15 && !sim.stopped && sim.toned >= 12 && sim.noTone === 0 && sim.missField.length === 0 && sim.broken.length === 0,
    { years: sim.years, toned: sim.toned, noTone: sim.noTone, missField: sim.missField, broken: sim.broken });
  chk("LOG 真实日志里至少出现 4 种以上风格；带地点的条目与事实条目同在",
    Object.keys(sim.styles || {}).length >= 4 && sim.place >= 3 && sim.facts >= 3,
    { styles: sim.styles, place: sim.place, facts: sim.facts });

  /* 6. 新闻中心：表态段落随报道入文，来源/时间/涉及国齐全 */
  const art = await page.eval(`(function(){
    var list=G.news.items.filter(function(n){return n.body&&n.body.some(function(p){return String(p).indexOf("：“")>=0;});});
    if(!list.length)return {none:true};
    var n=list[list.length-1];
    var line=null;
    n.body.forEach(function(p){var m=String(p).match(/：“(.+?)”/);if(m&&!line)line=m[1];});
    return {id:n.id,title:n.title,body:n.body.length,line:line,quote:(n.body.join("\\n")).indexOf("：“"+line+"”")>=0,
      year:n.year,month:n.month,cat:n.cat,outlet:n.outlet,eventKey:n.eventKey||""};
  })()`);
  chk("NEWS 国际报道正文保留当事国表态引语，且带年份、月份、分类与来源",
    !art.none && art.quote && art.body >= 3 && !!art.year && art.month >= 1 && art.month <= 12 && !!art.outlet,
    art);

  if (!art.none) {
    await page.eval(`(function(){G.screen='news';HX.news.openArticle('${art.id}');render();return true;})()`);
    await page.waitFor("document.querySelector('.nws-p')");
    await sleep(350);
    const desk = await page.eval(`(function(){
      var ps=document.querySelectorAll('.nws-p'),meta=document.querySelector('.nws-meta');
      var t=[];for(var i=0;i<ps.length;i++)t.push(ps[i].textContent);
      var p0=ps[0],cs=p0?getComputedStyle(p0):null;
      return {n:ps.length,txt:t.join('\\n'),meta:meta?meta.textContent:'',font:cs&&cs.fontSize,
        sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    })()`);
    chk("UI 桌面：新闻详情分段排版，当事国表态作为独立段落出现，来源时间在页眉",
      desk.n >= 3 && desk.txt.indexOf(art.line) >= 0 && desk.meta.length > 0 && parseFloat(desk.font) >= 15 &&
      desk.sw <= desk.iw + 1,
      { n: desk.n, font: desk.font, meta: desk.meta.slice(0, 60), sw: desk.sw, iw: desk.iw });
    await page.shot("_dev/shots/v9intlstyle-desk.png");

    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(450);
    const mob = await page.eval(`(function(){
      var ps=document.querySelectorAll('.nws-p'),t=[];for(var i=0;i<ps.length;i++)t.push(ps[i].textContent);
      return {n:ps.length,has:t.join('\\n').indexOf('${String(art.line).replace(/'/g, "\\'")}')>=0,
        sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    })()`);
    chk("UI 390：表态段落仍在文中，无横向溢出",
      mob.n >= 3 && mob.has && mob.sw <= mob.iw + 1,
      { n: mob.n, has: mob.has, sw: mob.sw, iw: mob.iw });
    await sleep(300);
    await page.shot("_dev/shots/v9intlstyle-390.png");
    await page.send("Emulation.clearDeviceMetricsOverride");
    await sleep(200);
  }

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (8 - bad) + "/8 passed");
}