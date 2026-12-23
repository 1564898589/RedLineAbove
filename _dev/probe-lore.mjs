const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) { if (ok) { passed++; return; } failed++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 700)); }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  const R = await page.eval(`(async function(){try{
    var want={"张正宇":["懂车帝","豪车","吉他","重金属","金属核"],"刘芮州":["异于常人","睾丸"],"陈世斌":["来历","岛国","忍道"],"曹征圣":["癖好","控制别人"],"曹逸凡":["习惯","鼾声如雷"],"周均谕":["股神","炒股","第一桶金"]};
    var out={}, npcs=G.world.npcs||[];
    for(var nm in want){
      var n=null; for(var i=0;i<npcs.length;i++){ if(npcs[i].name===nm){n=npcs[i];break;} }
      if(!n){out[nm]={err:"missing"};continue;}
      openPerson(n.id); await new Promise(function(r){setTimeout(r,150);});
      var txt=document.querySelector('.person-modal')?document.querySelector('.person-modal').textContent:'';
      try{closePerson();}catch(e){}
      var miss=want[nm].filter(function(w){return txt.indexOf(w)<0;});
      out[nm]={ok:miss.length===0, miss:miss};
    }
    return out;
  }catch(e){return {err:String(e)};}})()`);
  const bad = Object.keys(R).filter(k => !R[k] || !R[k].ok);
  chk(!R.err && bad.length === 0, "六位特殊 NPC 档案显示各自设定", R);
  /* 周均谕早期炒股：年度人物推演后赚下一笔、档案出现家底行、风闻留一句、不重复触发 */
  const S = await page.eval(`(async function(){try{
    var v=G.world.npcs.filter(function(x){return x.villain;})[0];
    if(!v||v.name!=="周均谕") return {err:"no-vill", name:v&&v.name};
    var y0=G.year, r0=(G.world.rumors||[]).length;
    G.year=2; try{livingTickYear();}catch(e){}
    var sw=v.stockWin, r1=(G.world.rumors||[]).length, top=(G.world.rumors||[])[0];
    var harr=(G.world.rumors||[]).filter(function(x){return /炒股赚了一笔/.test(x.text||"")&&(x.related||[]).indexOf(v.id)>=0;}); var hits1=harr.length, rtxt=harr.length?harr[0].text:"";
    try{livingTickYear();}catch(e){}
    var sw2=v.stockWin, r2=(G.world.rumors||[]).length;
    G.year=y0;
    openPerson(v.id); await new Promise(function(r){setTimeout(r,150);});
    var txt=document.querySelector(".person-modal")?document.querySelector(".person-modal").textContent:"";
    try{closePerson();}catch(e){}
    var hits=(G.world.rumors||[]).filter(function(x){return /炒股赚了一笔/.test(x.text||"")&&(x.related||[]).indexOf(v.id)>=0;});
    return {ok:!!(sw&&sw.wan>=40&&sw.wan<=90), sw:sw, sw2:sw2, hits:hits1, rumor:rtxt, txtOk:/股神/.test(txt)&&/炒股赚下一笔/.test(txt)&&/万/.test(txt)};
  }catch(e){return {err:String(e)};}})()`);
  chk(!S.err && S.ok && S.sw2 && S.sw2.wan === S.sw.wan && S.hits === 1 && /炒股赚了一笔/.test(S.rumor || "") && S.txtOk, "周均谕早期炒股赚一笔：档案加家底行、风闻一条且只触发一次", S);
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY lore " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
