// 孩子的小时候（0.92.15）：家谱孩子详情卡里四到十一岁逐年一句，取城镇幼年池、不落档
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

  /* A. 句数按岁数：四岁起、到十一岁封顶；行按年龄递增、同人一张表不重样、年=出生年+岁 */
  const a = await page.eval(`(function(){
    var ay=absYear(), k8={name:"小满",gender:"男",birth:ay-8}, k15={name:"念安",gender:"女",birth:ay-15}, k2={name:"阿团",gender:"女",birth:ay-2}, k4={name:"小豆",gender:"男",birth:ay-4};
    var r8=kidEarlyRows(k8), r15=kidEarlyRows(k15), r2=kidEarlyRows(k2), r4=kidEarlyRows(k4), bad=[];
    r8.forEach(function(r){
      if(r.age<4||r.age>8)bad.push(["a8",r.age]);
      if(r.y!==k8.birth+r.age)bad.push(["y8",r.age]);
    });
    r15.forEach(function(r){ if(r.age>11)bad.push(["cap",r.age]); });
    var last=3,order=true,seen={};
    r8.forEach(function(r){if(r.age<last)order=false;last=r.age;if(seen[r.t])bad.push(["dup",r.age]);seen[r.t]=1;});
    return {n8:r8.length,n15:r15.length,n2:r2.length,n4:r4.length,order:order,rows8:r8.slice(0,3),bad:bad.slice(0,5),badN:bad.length};
  })()`);
  ok("KID 小时候按岁数：四岁起、到十一岁封顶，行按年龄递增不重样，年＝出生年+岁；不到四岁一行不出，满四岁至少一句",
    a.badN === 0 && a.n8 >= 1 && a.n8 <= 5 && a.n15 >= 1 && a.n15 <= 8 && a.n2 === 0 && a.n4 >= 1 && a.order, a);

  /* B. 句子取自事件年份所在年代的城镇幼年池（孩子多半在城镇长大） */
  const b = await page.eval(`(function(){
    var ay=absYear(), k15={name:"念安",gender:"女",birth:ay-15};
    var rows=kidEarlyRows(k15), cp=HX.npcLife._childPools(), bad=[];
    rows.forEach(function(r){
      var bd=null;
      cp.bands.forEach(function(x){if(r.y>=x.from&&r.y<=x.to)bd=x;});
      if(!bd||(cp.pool[bd.k].u||[]).indexOf(r.t)<0)bad.push([r.age,r.y]);
    });
    return {n:rows.length,bad:bad.slice(0,5),badN:bad.length};
  })()`);
  ok("KID 幼年句与出生年所在年代带对得上，取城镇幼年池", b.n >= 1 && b.badN === 0, b);

  /* C. 复现与区分：同一人两次逐字相同；不同名字/生年换一套；句子是纯文本 */
  const c = await page.eval(`(function(){
    var ay=absYear(), k1={name:"小满",gender:"男",birth:ay-8}, k2={name:"小满",gender:"男",birth:ay-9}, k3={name:"念安",gender:"女",birth:ay-8};
    var s1=JSON.stringify(kidEarlyRows(k1)), s2=JSON.stringify(kidEarlyRows(k1));
    var sB=JSON.stringify(kidEarlyRows(k2)), sC=JSON.stringify(kidEarlyRows(k3));
    return {same:s1===s2,diffB:s1!==sB,diffC:s1!==sC,plain:s1.indexOf("function")<0};
  })()`);
  ok("KID 同一人逐字复现；换名字或换出生年就换一套小时候的事", c.same && c.diffB && c.diffC && c.plain, c);

  /* D. 不落档：调用前后整份 G 逐字相同，孩子身上也不添字段 */
  const d = await page.eval(`(function(){
    var ay=absYear(), k={name:"小满",gender:"男",birth:ay-8};
    var before=JSON.stringify(G), keys0=Object.keys(k).sort().join(",");
    kidEarlyRows(k); kidEarlyRows(k);
    var after=JSON.stringify(G), keys1=Object.keys(k).sort().join(",");
    return {same:before===after,keys:keys0===keys1&&keys0==="birth,gender,name"};
  })()`);
  ok("KID 小时候不落档：调用前后整份存档逐字相同，孩子身上不添字段", d.same && d.keys, d);

  /* E. 孩子详情卡真实渲染：点开八岁的孩子，卡里多一栏「小时候」，岁数与句数和函数一致；
     两岁的孩子这一栏是占位话不出空表、四岁的孩子至少一句；桌面不横向溢出 */
  const e = await page.eval(`(function(){
    var ay=absYear(), kids=[{name:"念安",gender:"女",birth:ay-15},{name:"小满",gender:"男",birth:ay-8},{name:"阿团",gender:"女",birth:ay-2},{name:"小豆",gender:"男",birth:ay-4}];
    var keep=G.fam;
    try{
      G.fam={spouse:{name:"秀兰",job:"县中学教师",from:"原籍本县",meet:"经人介绍",npcId:""},kids:kids,marry:ay-16};
      openScreen('family');
      HX.romance.uiTab('tree'); HX.romance.uiPick('kid1');
      var det=document.querySelector('.rom-fdet');
      if(!det)return {noDet:true};
      var ul=det.querySelector('ul.kid-early'), lis=ul?[].slice.call(ul.querySelectorAll('li')):[];
      var want=kidEarlyRows(kids[1]).map(function(r){return r.t;});
      var ems=lis.map(function(x){var y=x.querySelector('em');return y?y.textContent:"";});
      var got=lis.map(function(x){return x.textContent.replace(/^\\d+ 岁/,"");});
      var miss=want.filter(function(t){return got.indexOf(t)<0;});
      HX.romance.uiPick('kid2');
      var det2=document.querySelector('.rom-fdet');
      var young={head:!!det2&&det2.textContent.indexOf("小时候")>=0,note:!!det2&&det2.textContent.indexOf("还没到记事的岁数")>=0,ul:!!(det2&&det2.querySelector('ul.kid-early'))};
      HX.romance.uiPick('kid3');
      var det4=document.querySelector('.rom-fdet');
      var ul4=det4?det4.querySelector('ul.kid-early'):null;
      return {hasUl:!!ul,n:lis.length,want:want.length,miss:miss.slice(0,2),ems:ems,
        head:det.textContent.indexOf("小时候")>=0,young:young,four:ul4?ul4.querySelectorAll('li').length:0,
        sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    }finally{
      closeScreen(); G.fam=keep;
      if(window.HX&&HX.romance){HX.romance.uiTab('marry');HX.romance.uiPick('');}
    }
  })()`);
  ok("UI 孩子详情卡多一栏「小时候」：岁数行与句子和函数一致，两岁孩子出占位话不出空表，四岁孩子至少一句，桌面无横向溢出",
    !e.noDet && e.hasUl && e.n >= 1 && e.miss.length === 0 && e.head && e.young.head && e.young.note && !e.young.ul && e.four >= 1 && e.sw <= e.iw + 1, e);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(320);
  const m = await page.eval(`(function(){
    var ay=absYear(), kids=[{name:"念安",gender:"女",birth:ay-15},{name:"小满",gender:"男",birth:ay-8}];
    var keep=G.fam;
    try{
      G.fam={spouse:{name:"秀兰",job:"县中学教师",from:"原籍本县",meet:"经人介绍",npcId:""},kids:kids,marry:ay-16};
      openScreen('family');
      HX.romance.uiTab('tree'); HX.romance.uiPick('kid1');
      var det=document.querySelector('.rom-fdet');
      return {det:!!det,early:det?!!det.querySelector('ul.kid-early'):false,
        sw:document.documentElement.scrollWidth,iw:window.innerWidth};
    }finally{
      closeScreen(); G.fam=keep;
      if(window.HX&&HX.romance){HX.romance.uiTab('marry');HX.romance.uiPick('');}
    }
  })()`);
  ok("UI390 窄屏孩子详情卡里的「小时候」仍在且不横向溢出", m.det && m.early && m.sw <= m.iw + 1, m);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}