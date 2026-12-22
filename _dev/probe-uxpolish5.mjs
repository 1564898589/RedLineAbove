// 体验打磨第八批：390 下剩余触控热区（地图缩放、快讯条、全球经济行、世界档案筛选、目标/退出页小控件）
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

  await page.send("Emulation.setDeviceMetricsOverride", { width:390, height:844, deviceScaleFactor:1, mobile:true });
  const R = await page.eval(`(function(){
    function h(sel){var a=Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function(e){return e.getClientRects().length;});return a.map(function(e){return Math.round(e.getBoundingClientRect().height*10)/10;});}
    function w(sel){var a=Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function(e){return e.getClientRects().length;});return a.map(function(e){return Math.round(e.getBoundingClientRect().width*10)/10;});}
    function ov(){var sc=document.querySelector('.screen')||document.getElementById('app');return {screen:sc?sc.scrollWidth:0,doc:document.documentElement.scrollWidth,iw:window.innerWidth};}
    function hitSize(e){
      e.scrollIntoView({block:'center'});
      var r=e.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
      function hit(x,y){var h=document.elementFromPoint(x,y);return !!h&&(h===e||e.contains(h));}
      var l=0,rr=0,u=0,dn=0;
      while(l<50&&hit(cx-l-1,cy))l++;
      while(rr<50&&hit(cx+rr+1,cy))rr++;
      while(u<50&&hit(cx,cy-u-1))u++;
      while(dn<50&&hit(cx,cy+dn+1))dn++;
      return {w:l+rr+1,h:u+dn+1};
    }
    var out={};
    closeScreen();render();

    openScreen('map');
    var mh=h('.mp-zooms button'), mw=w('.mp-zooms button');
    out.map={h:mh,w:mw,n:mh.length,ov:ov()};

    openScreen('news');
    var nh=h('.nws-ticker span');
    var tk=document.querySelector('.nws-ticker'), b=tk?tk.querySelector('b'):null, sp=tk?tk.querySelector('span'):null;
    var diff=null;
    if(b&&sp){var rb=b.getBoundingClientRect(),rs=sp.getBoundingClientRect();diff=Math.round(Math.abs((rb.top+rb.height/2)-(rs.top+rs.height/2))*10)/10;}
    out.news={h:nh,diff:diff,ov:ov()};

    openScreen('globe');
    var gh=h('.gl-row');
    out.globe={h:gh,n:gh.length,ov:ov()};

    openScreen('worldarc');
    var wh=h('.wa-chip');
    out.worldarc={h:wh,n:wh.length,ov:ov()};

    closeScreen();render();
    var ask=document.querySelector('.mk-ask'), askBox=ask?hitSize(ask):null;
    var aq=document.querySelector('.act-q'), aqBox=aq?hitSize(aq):null;
    out.home={ask:!!ask,askBox:askBox,askH:h('.mk-ask'),got:h('.mk-got'),gone:h('.gone-tog'),aqBox:aqBox,ov:ov()};

    closeScreen();render();
    return out;
  })()`);
  await page.send("Emulation.clearDeviceMetricsOverride");

  const min = (a) => a.length ? Math.min.apply(null, a) : 0;
  chk(R.map.n > 0 && min(R.map.h) >= 30 && min(R.map.w) >= 30 && R.map.ov.screen <= R.map.ov.iw && R.map.ov.doc <= R.map.ov.iw,
    "390 地图缩放按钮达 30px 触控尺寸且无横向溢出", R.map);
  chk(R.news.h.length > 0 && min(R.news.h) >= 29.5 && R.news.diff !== null && R.news.diff <= 2 && R.news.ov.screen <= R.news.ov.iw && R.news.ov.doc <= R.news.ov.iw,
    "390 快讯条条目达 30px 触控尺寸、标签居中且无横向溢出", R.news);
  chk(R.globe.n > 0 && min(R.globe.h) >= 30 && R.globe.ov.screen <= R.globe.ov.iw && R.globe.ov.doc <= R.globe.ov.iw,
    "390 全球经济行高达到 30px 且无横向溢出", R.globe);
  chk(R.worldarc.n > 0 && min(R.worldarc.h) >= 30 && R.worldarc.ov.screen <= R.worldarc.ov.iw && R.worldarc.ov.doc <= R.worldarc.ov.iw,
    "390 世界档案筛选芯片达到 30px 且无横向溢出", R.worldarc);
  chk(R.home.ask && R.home.askBox && R.home.askBox.w >= 32 && R.home.askBox.h >= 32 && R.home.askH.length > 0 && R.home.got.length > 0 && min(R.home.got) >= 30
      && (R.home.gone.length === 0 || min(R.home.gone) >= 30) && R.home.aqBox && R.home.aqBox.w >= 32 && R.home.aqBox.h >= 32 && R.home.ov.screen <= R.home.ov.iw && R.home.ov.doc <= R.home.ov.iw,
    "390 首页问号与行动问号有效热区均达 32px、知道了与展开按钮达 30px 且无横向溢出", R.home);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish5 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
