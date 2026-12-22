// 体验打磨第十三批：全屏页主区域与标题语义（role=main / heading level 1）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const names = ['admin','annals','bank','budget','charter','command','crforce','crisis','dossier','economy','election','ent','estate','factions','family','forecast','gazette','globe','handbook','hh','history','intl','items','leadership','live','map','meeting','memoir','music','news','poker','policy','rank','slots','stock','timeline','travel','visit','warhome','worldarc'];
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 300));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  const A = await page.eval(`(function(){
    var names=${JSON.stringify(names)}, noMain=[], noTitle=[], badHeading=[], skipped=[], ok=0;
    var allowed=['election','ent','meeting'];
    for(var j=0;j<names.length;j++){
      try{
        closeScreen();G.screen=names[j];render();
        var sc=document.querySelector('#app .screen,#app .stk-wrap');
        if(!sc){skipped.push(names[j]);continue;}
        var mains=document.querySelectorAll('#app [role="main"]');
        if(sc.getAttribute('role')!=='main'||mains.length!==1){noMain.push(names[j]+':'+sc.getAttribute('role')+':'+mains.length);continue;}
        var hs=sc.querySelectorAll('.st-t,.gl-title > span:not(.gl-sub),.hs-top h2,.stk-title');
        if(!hs.length){noTitle.push(names[j]);continue;}
        var bad='';
        for(var k=0;k<hs.length;k++){
          var h=hs[k];
          var roleOk=h.getAttribute('role')==='heading'||h.tagName==='H2';
          if(!roleOk||h.getAttribute('aria-level')!=='1'||!(h.textContent||'').trim()){bad=names[j]+':'+h.tagName+':'+h.getAttribute('role')+':'+h.getAttribute('aria-level');break;}
        }
        if(bad)badHeading.push(bad);else ok++;
      }catch(e){noMain.push(names[j]+':err');}
    }
    closeScreen();render();
    return {ok:ok,noMain:noMain.slice(0,6),noTitle:noTitle.slice(0,8),badHeading:badHeading.slice(0,6),
      skipped:skipped.slice(0,8),unexpected:skipped.filter(function(n){return allowed.indexOf(n)<0;})};
  })()`);
  chk(A.noMain.length === 0 && A.badHeading.length === 0 && A.unexpected.length === 0 && A.ok >= 35,
    "可打开全屏页容器均为唯一 role=main，标题为 heading level 1", A);
  chk(A.noTitle.length === 0, "全部可打开全屏页均带可访问标题", A.noTitle);

  const B = await page.eval(`(function(){
    function pick(name){
      closeScreen();openScreen(name);
      var sc=document.querySelector('#app .screen,#app .stk-wrap');
      var h=sc?sc.querySelector('.st-t,.gl-title > span:not(.gl-sub),.hs-top h2,.stk-title'):null;
      return {role:sc?sc.getAttribute('role'):'',hRole:h?h.getAttribute('role'):'',hLevel:h?h.getAttribute('aria-level'):'',tag:h?h.tagName:'',text:h?(h.textContent||'').trim().slice(0,30):''};
    }
    var hist=pick('history'), globe=pick('globe'), stock=pick('stock');
    closeScreen();render();
    return {hist:hist,globe:globe,stock:stock,homeMain:!!document.getElementById('main')};
  })()`);
  chk(B.hist.role === "main" && B.hist.tag === "H2" && B.hist.hLevel === "1" && B.hist.text.length > 0
      && B.globe.role === "main" && B.globe.hRole === "heading" && B.globe.hLevel === "1" && B.globe.text.length > 0
      && B.stock.role === "main" && B.stock.hRole === "heading" && B.stock.hLevel === "1" && B.stock.text.length > 0
      && B.homeMain,
    "历史/全球经济/证券屏主区与标题语义正确，返回首页主内容仍存在", B);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish10 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
