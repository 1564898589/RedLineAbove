// 体验打磨第十批：筛选/页签 aria-pressed 状态与世界档案司法阶段下拉可访问名称
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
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
    closeScreen();openScreen('worldarc');
    var sel=document.getElementById('wa-jstage');
    var chips=Array.prototype.slice.call(document.querySelectorAll('.wa-chip'));
    var first=chips[0], second=chips[1];
    var before={f:first?first.getAttribute('aria-pressed'):'',s:second?second.getAttribute('aria-pressed'):''};
    if(second)second.click();
    var chips2=Array.prototype.slice.call(document.querySelectorAll('.wa-chip'));
    var after={f:chips2[0]?chips2[0].getAttribute('aria-pressed'):'',s:chips2[1]?chips2[1].getAttribute('aria-pressed'):''};
    var wbtn=chips2.filter(function(c){return c.textContent.indexOf('关注名单')>=0;})[0];
    var wb=wbtn?wbtn.getAttribute('aria-pressed'):'';
    if(wbtn)wbtn.click();
    var wbtn2=Array.prototype.slice.call(document.querySelectorAll('.wa-chip')).filter(function(c){return c.textContent.indexOf('关注名单')>=0;})[0];
    var wa=wbtn2?wbtn2.getAttribute('aria-pressed'):'';
    closeScreen();render();
    return {selLabel:sel?sel.getAttribute('aria-label'):'',before:before,after:after,watchBefore:wb,watchAfter:wa};
  })()`);
  chk(A.selLabel === "司法阶段" && A.before.f === "true" && A.before.s === "false" && A.after.f === "false" && A.after.s === "true" && A.watchBefore === "false" && A.watchAfter === "true",
    "世界档案司法阶段下拉有可访问名称，状态/关注筛选 aria-pressed 随点击切换", A);

  const B = await page.eval(`(function(){
    openScreen('news');
    var tabs=Array.prototype.slice.call(document.querySelectorAll('.nws-tab'));
    var on=document.querySelector('.nws-tab.on');
    var off=tabs.filter(function(t){return !t.classList.contains('on');})[0];
    var before={on:on?on.getAttribute('aria-pressed'):'',off:off?off.getAttribute('aria-pressed'):'',n:tabs.length};
    if(off)off.click();
    var on2=document.querySelector('.nws-tab.on');
    var after=on2?on2.getAttribute('aria-pressed'):'';
    closeScreen();render();
    return {before:before,after:after};
  })()`);
  chk(B.before.n >= 2 && B.before.on === "true" && B.before.off === "false" && B.after === "true",
    "新闻页签 on 项 aria-pressed=true、其余 false，切换后新页签为 true", B);

  const C = await page.eval(`(function(){
    openScreen('globe');
    var tabs=Array.prototype.slice.call(document.querySelectorAll('.gl-tab'));
    var on=document.querySelector('.gl-tab.on');
    var off=tabs.filter(function(t){return !t.classList.contains('on');})[0];
    var res={n:tabs.length,on:on?on.getAttribute('aria-pressed'):'',off:off?off.getAttribute('aria-pressed'):''};
    closeScreen();openScreen('history');
    var htabs=Array.prototype.slice.call(document.querySelectorAll('.hs-tab'));
    var hon=document.querySelector('.hs-tab.on');
    var hoff=htabs.filter(function(t){return !t.classList.contains('on');})[0];
    res.hn=htabs.length;res.hon=hon?hon.getAttribute('aria-pressed'):'';res.hoff=hoff?hoff.getAttribute('aria-pressed'):'';
    closeScreen();render();
    return res;
  })()`);
  chk(C.n >= 2 && C.on === "true" && C.off === "false" && C.hn >= 2 && C.hon === "true" && C.hoff === "false",
    "全球经济与历史档案页签 on 项 aria-pressed=true、其余 false", C);

  const D = await page.eval(`(function(){
    var names=['admin','annals','bank','budget','charter','command','crforce','crisis','dossier','economy','election','ent','estate','factions','family','forecast','gazette','globe','handbook','hh','history','intl','items','leadership','live','map','meeting','memoir','music','news','poker','policy','rank','slots','stock','timeline','travel','visit','warhome','worldarc'];
    var bad=[];
    for(var i=0;i<names.length;i++){
      try{
        closeScreen();G.screen=names[i];render();
        var els=document.querySelectorAll('#app [aria-pressed]');
        for(var j=0;j<els.length;j++){var v=els[j].getAttribute('aria-pressed');if(v!=='true'&&v!=='false'){bad.push(names[i]+':'+v);break;}}
      }catch(e){}
    }
    closeScreen();render();
    return {bad:bad.slice(0,5)};
  })()`);
  chk(D.bad.length === 0, "全屏 aria-pressed 取值仅 true/false", D);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish7 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
