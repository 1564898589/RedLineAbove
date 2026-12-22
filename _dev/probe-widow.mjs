// 先走的那一个（0.92.18）：配偶大病之后过世，家口、年报、近况、婚事页与事件门控都认这一笔
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(400);

  /* A. 年度结算里的那一道坎：大病之后六十往上，推下去总会走到那一年；走了要落年份与流水 */
  const a = await page.eval(`(function(){
    var keepF=G.fam, keepY=G.year, ay=absYear();
    var f={marry:ay-20,bond:62,court:0,dual:0,
      spouse:{name:"周静",age:90,sick:2,sickYear:ay-6,apart:1,job:"乡中心小学教书",meet:"经人介绍"},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    G.fam=f;
    var steps=0;
    for(var i=0;i<300&&f.spouse.alive!==false;i++){G.year++;famStoryTick(f);steps++;}
    var dead=f.spouse.alive===false, yr=f.spouse.deadYear||0, evs=(f.marEv||[]).slice(-1)[0]||{};
    var res={dead:dead,steps:steps,deadYear:yr,evKey:evs.k||"",evT:evs.t||"",apart:f.spouse.apart,frozenAge:f.spouse.age,
      absAfter:absYear()};
    G.fam=keepF; G.year=keepY;
    return res;
  })()`);
  ok("WID 大病之后推到那一年会走：落过世年份、落一笔流水、两地分居一笔划掉", a.dead && a.deadYear === a.absAfter && a.evKey === "death" && !a.apart && a.steps > 0, a);

  /* B. 走了以后：身体那栏读作 0、那一句清空；再往上写也不动它；年度结算不再给那一位添岁 */
  const b = await page.eval(`(function(){
    var keepF=G.fam, keepY=G.year, ay=absYear();
    var f={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,sickYear:ay-2,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay-1},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    G.fam=f;
    var s0=spSick(), line=spSickLine(), back=spSickSet(1), sick=f.spouse.sick, age0=f.spouse.age;
    G.year++; famTickYear();
    var res={s0:s0,line:line,back:back,sick:sick,ageSame:f.spouse.age===age0,aliveNow:f.spouse.alive};
    G.fam=keepF; G.year=keepY;
    return res;
  })()`);
  ok("WID 过世以后身体那栏读作 0、那一句空着，再写不进；年度结算不添岁", b.s0 === 0 && b.line === "" && b.back === 0 && b.sick === 2 && b.ageSame && b.aliveNow === false, b);

  /* C. 门控：两口子的事不再上桌，孩子那几道杠照旧；没成过家的人那一栏不受影响 */
  const c = await page.eval(`(function(){
    var keepF=G.fam, ay=absYear();
    G.fam={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay-1},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    var spCheck=condFail({married:true,spAlive:true,spSickMin:1});
    var kidOk=condFail({kidMin:6,kidMax:14});
    var stillMarried=isMarried();
    var meetBlocked=condFail({married:false});
    var ids={};
    EVENTS.forEach(function(e){
      if(e.id==="fm_kid_enroll")ids.enrollMarried=e.cond&&e.cond.married, ids.enrollAlive=e.cond&&e.cond.spAlive;
      if(e.id==="fm_sp_check")ids.spAlive=e.cond&&e.cond.spAlive;
      if(e.id==="fm_kid")ids.kidAlive=e.cond&&e.cond.spAlive;
    });
    G.fam=keepF;
    return {spCheck:spCheck,kidOk:kidOk,stillMarried:stillMarried,meetBlocked:meetBlocked,ids:ids};
  })()`);
  ok("WID 人走了两口子的事被门挡住；孩子升学照样轮得到；没成过家的说亲不受影响",
    !!c.spCheck && !c.kidOk && c.stillMarried === true && !!c.meetBlocked
    && c.ids.enrollMarried === undefined && c.ids.enrollAlive === undefined && c.ids.spAlive === true && c.ids.kidAlive === true, c);

  /* D. 家口卡：名字后面写已故与年份，不再报年龄与病；孩子还在；底下换成一句持家的话 */
  const d = await page.eval(`(function(){
    var keepF=G.fam, ay=absYear();
    G.fam={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,sickYear:ay-2,apart:1,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay-1},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    var h=famCardHtml();
    var res={hasName:h.indexOf("周静")>=0,gone:h.indexOf("已故")>=0,yr:h.indexOf(String(ay-1)+"年")>=0,
      sickGone:h.indexOf("慢病在身")<0&&h.indexOf("身体那栏有字")<0,apartGone:h.indexOf("两地分居")<0,
      kid:h.indexOf("周小满")>=0,note:h.indexOf("走了以后")>=0,bond:h.indexOf("两口子的事")<0};
    G.fam=keepF;
    return res;
  })()`);
  ok("WID 家口卡写已故与年份，不报年龄、病与分居，孩子还在，感情那一句换成持家的话",
    d.hasName && d.gone && d.yr && d.sickGone && d.apartGone && d.kid && d.note && d.bond, d);

  /* E. 年报：走的那一年点名；往后只说家里剩谁，孩子那一栏照报 */
  const e = await page.eval(`(function(){
    var keepF=G.fam, ay=absYear();
    G.fam={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    var r1=[];famYearNote(r1);
    G.fam.spouse.deadYear=ay-1;
    var r2=[];famYearNote(r2);
    var res={y1:r1.join(" "),y2:r2.join(" ")};
    G.fam=keepF;
    return res;
  })()`);
  ok("WID 年报：那一年点名写走了，往后的年份只说家里剩谁，孩子照报",
    e.y1.indexOf("周静这一年走了") >= 0 && e.y1.indexOf("周小满") >= 0
    && e.y2.indexOf("家里还是你带着孩子过") >= 0 && e.y2.indexOf("周小满") >= 0
    && e.y1.indexOf("后方") < 0 && e.y2.indexOf("后方") < 0, e);

  /* F. 近况那一句与档案：名字加走了；记忆页伴侣写已故与年份；[SPOUSE] 换称谓不换出故人名字 */
  const f = await page.eval(`(function(){
    var keepF=G.fam, ay=absYear();
    G.fam={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay-1},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    var side=famSideLine();
    var tok=fillNames("[SPOUSE]");
    var res={side:side,tok:tok};
    G.fam=keepF;
    return res;
  })()`);
  ok("WID 近况写那一位走了；[SPOUSE] 不再把故人的名字带进新事里",
    f.side.indexOf("周静走了") >= 0 && f.side.indexOf("周小满") >= 0 && f.tok !== "周静", f);

  /* G. 婚事页真实渲染：家里那一栏写「成过家」与（已故），卡片同室显示；桌面不横向溢出 */
  const g = await page.eval(`(function(){
    var keepF=G.fam, ay=absYear();
    try{
      G.fam={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay-1},
        kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
      openScreen('family');
      var txt=document.body.textContent;
      var res={gone:txt.indexOf("（已故）")>=0,madeHome:txt.indexOf("成过家")>=0,card:txt.indexOf("走了以后")>=0,
        sw:document.documentElement.scrollWidth,iw:window.innerWidth};
      return res;
    }finally{ closeScreen(); G.fam=keepF;
      if(window.HX&&HX.romance){try{HX.romance.uiTab('marry');HX.romance.uiPick('');}catch(e){}} }
  })()`);
  ok("UI 婚事页写「成过家」与（已故），家口卡同屏；桌面无横向溢出",
    g.gone && g.madeHome && g.card && g.sw <= g.iw + 1, g);

  /* H. 自检台把这一条也认了：家口自检仍全绿（配偶可能推到后头过世，不许因此报红） */
  const h = await page.eval(`(function(){
    try{ var r=debugCheckFamilyLine(); return {ok:!!r.ok,flags:(r.flags||[]).slice(0,4)}; }
    catch(e){ return {err:String(e&&e.message||e)}; }
  })()`);
  ok("SELFTEST 家口自检全绿（四十六年推演里配偶过世不报红）", h.ok === true, h);

  /* I. 退下来那一屏：故人不再算身边人，「把时间还给家里」这一格如实关掉 */
  const i = await page.eval(`(function(){
    var keepF=G.fam, ay=absYear();
    G.fam={marry:ay-20,bond:62,spouse:{name:"周静",age:66,sick:2,job:"乡中心小学教书",meet:"经人介绍",alive:false,deadYear:ay-1},
      kids:[{name:"周小满",gender:"男",birth:ay-8}],parents:[]};
    var c=retireCtx(), opt=null;
    RETIRE_AXES.forEach(function(a){if(a.k==="hearth")opt=(a.opts||[])[0];});
    var need=!!(opt&&opt.need&&opt.need(c)), line=(opt&&opt.line)?String(opt.line(c)):"";
    G.fam=keepF;
    return {sp:!!c.sp,need:need,sv:c.spSick,line:line};
  })()`);
  ok("RET 退下来那一屏不把故人算作身边人，那一格如实关掉", i.sp === false && i.need === false && i.sv === 0, i);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}