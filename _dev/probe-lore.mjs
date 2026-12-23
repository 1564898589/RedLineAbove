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
    var want={"张正宇":["懂车帝","豪车","吉他","重金属摇滚","金属、核"],"刘芮州":["异于常人","睾丸"],"陈世斌":["来历","岛国","忍道"],"曹征圣":["癖好","控制别人"],"曹逸凡":["习惯","鼾声如雷"]};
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
  chk(!R.err && bad.length === 0, "四位特殊 NPC 档案显示各自设定", R);
  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY lore " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
