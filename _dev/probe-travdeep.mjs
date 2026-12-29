// 0.93.106「在途」探针：出行屏深化与 goVisit/stay 逻辑修复
import { writeFileSync } from "node:fs";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 800)); }
  };
  const base = "http://127.0.0.1:8780/index.html";
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515106,'P06');return true;})()");
  await page.waitFor("G && window.HX && HX.travel");
  await page.eval("(function(){G.queue=[];document.querySelectorAll('.overlay').forEach(e=>e.remove());return true;})()");

  const A = await page.eval(`(function(){
    var pn=(PATCHNOTES||[]).filter(function(x){return x&&x.v==='0.93.106';})[0];
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||''};
  })()`);
  ok("A1 0.93.106 在途历史公告存在且当前版本为合法 semver", /^\d+\.\d+\.\d+$/.test(A.v) && A.pnV === "0.93.106" && A.name === "在途" && A.lead.endsWith("。"), A);

  // B1 位置小图：640×206 宽画幅、胶囊标签互不重叠、里程徽章与图底路费区间上屏
  const B = await page.eval(`(function(){
    var svgHtml=HX.travel.miniMap('x');
    var map=HX.travel.miniMap({k:'P06',city:'临澜市'},{k:'P01',city:'云津市'},'去');
    var host=document.createElement('div');host.innerHTML=map;document.body.appendChild(host);
    var rects=[];
    // pill rects are fill #9a3324 or #2f5d4a with width height 23
    host.querySelectorAll('rect').forEach(function(r){
      var f=r.getAttribute('fill');
      if(f==='#9a3324'||f==='#2f5d4a')rects.push({x:parseFloat(r.getAttribute('x')),y:parseFloat(r.getAttribute('y')),w:parseFloat(r.getAttribute('width')),h:parseFloat(r.getAttribute('height'))});
    });
    var overlaps=0;
    for(var i=0;i<rects.length;i++)for(var j=i+1;j<rects.length;j++){
      var a=rects[i],b=rects[j];
      if(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y)overlaps++;
    }
    host.parentNode.removeChild(host);
    // near two cities map too
    var mapNear=HX.travel.miniMap({k:'P06',city:'临澜市'},{k:'P06',city:'永州市'},'去');
    function outward(m){
      var d=document.createElement('div');d.innerHTML=m;document.body.appendChild(d);
      var me=d.querySelector('.lm-me'), him=d.querySelector('.lm-him');
      var rA=null,rB=null;
      d.querySelectorAll('rect').forEach(function(r){var f=r.getAttribute('fill');if(f==='#9a3324')rA=r;if(f==='#2f5d4a')rB=r;});
      var res={ok:false};
      if(me&&him&&rA&&rB){
        var acy=parseFloat(me.getAttribute('cy')),bcy=parseFloat(him.getAttribute('cy'));
        var ay=parseFloat(rA.getAttribute('y')),by=parseFloat(rB.getAttribute('y'));
        var aUp=acy<=bcy+2;
        res.ok=aUp?(ay+23<acy&&by>bcy):(by+23<bcy&&ay>acy);
      }
      d.parentNode.removeChild(d);
      return res.ok;
    }
    return {vb:/viewBox="0 0 640 206"/.test(map), pillN:rects.length, overlaps:overlaps, route:map.indexOf('lm-route')>=0,
      out1:outward(map), out2:outward(mapNear),
      goB:map.indexOf('去 <b>')>=0, kmTxt:/约 [0-9]+ 公里/.test(map), foot:map.indexOf('最快可用')>=0&&map.indexOf('路费区间')>=0, nearOk:mapNear.indexOf('lm-route')>=0};
  })()`);
  ok("B1 位置小图放大宽画幅、起讫胶囊不重叠且各朝外侧、里程徽章与最快/路费参考齐全",
    B.vb && B.pillN === 2 && B.overlaps === 0 && B.out1 && B.out2 && B.route && B.goB && B.kmTxt && B.foot && B.nearOk, B);

  // C1 screenHtml 旧切片约束 + 新增模块齐全
  const C = await page.eval(`(function(){
    var T=HX.travel.ensure(G);
    T.loc={k:'P06',city:'临澜市'};
    T.trips=[{id:'T1',fk:'P06',fc:'临澜市',tk:'P06',tc:'永州市',mode:'普速',km:180,cost:34,hours:3,y:2000,m:1,errand:2,carCond:86,ev:'晚点',evt:'路上耽搁了会儿'}];
    T.prefMode='rail';
    G.screen='travel';
    var h=HX.travel.screenHtml();
    var nearSeg=h.slice(h.indexOf('本省其他地市'), h.indexOf('去哪儿'));
    var nearN=(nearSeg.match(/class='tr-chip/g)||[]).length;
    var fi=h.indexOf('去哪儿'), gi=h.indexOf("<div class='tr-grid'>", fi);
    var farSeg=h.slice(fi, gi<0?h.length:gi);
    var farN=(farSeg.match(/class='tr-chip/g)||[]).length;
    return {nearN:nearN,farN:farN,hasYz:/永州市/.test(nearSeg),noLin:/临澜市<em>/.test(nearSeg),nearLabel:/一趟车就到/.test(nearSeg),
      fq:h.indexOf('常去速达')>=0, sum:h.indexOf('累计走过里程')>=0&&h.indexOf('累计花去路费')>=0,
      fav:h.indexOf('tr-fav-tag')>=0, sub:h.indexOf('顺手把 2 句')>=0&&h.indexOf('到站车况剩 86%')>=0,
      look:h.indexOf('翻档')>=0, pplTitle:h.indexOf('那边认得的人')>=0, goVisitTxt:h.indexOf('到了就去拜访')>=0};
  })()`);
  ok("C1 旧探针近 8/远 31 切片顺序保持，常去速达/总账/偏好角标/捎话车况/翻档全上屏",
    C.nearN === 8 && C.farN === 31 && C.hasYz && !C.noLin && C.nearLabel && C.fq && C.sum && C.fav && C.sub && C.look && C.pplTitle && C.goVisitTxt, C);

  // D1 goVisit 同城不扣精力直接进拜访页；异地 depart 持久化 prefMode
  const D = await page.eval(`(function(){
    var T=HX.travel.ensure(G);
    T.loc={k:'P06',city:'永州市'};
    G.energy=88; G.queue=[];
    var e0=G.energy, n0=T.trips.length;
    HX.travel.goVisit('P06','永州市');
    var scr=G.screen, e1=G.energy, n1=T.trips.length;
    // 异地 depart 测试 prefMode
    G.screen='travel';
    T.loc={k:'P06',city:'临澜市'};
    G.energy=95;
    var dep=HX.travel.depart(G,'P06','永州市','rail');
    var prefAfter=T.prefMode;
    G.screen=null;
    return {scr:scr, eSame:e1===e0, nSame:n1===n0, depOk:dep.ok, prefAfter:prefAfter, err:dep.err||''};
  })()`);
  ok("D1 已在目标城点「到了就去拜访」直接进拜访页且不白扣精力，异地出发持久化常用方式",
    D.scr === "visit" && D.eSame && D.nSame && D.depOk && D.prefAfter === "rail", D);

  // E1 歇脚状态与桌面/390 溢出
  // D1 的 depart 会关屏并可能挂 80ms 的历史回退定时器；先等它落定再清历史状态，避免 popstate 把新开的出行屏关掉
  await new Promise(r => setTimeout(r, 180));
  await page.eval("(function(){G.queue=[];G.flow=null;document.querySelectorAll('.overlay').forEach(function(o){o.remove();});document.body.classList.remove('modal-lock');try{clearTimeout(window._hxBackTimer);window._hxBackTimer=0;history.replaceState(null,'',location.href);}catch(eH){}var T=HX.travel.ensure(G);T.loc={k:'P01',city:'云津市'};T.stayYm=G.year*12+G.month;openScreen('travel');render();return true;})()");
  await new Promise(r => setTimeout(r, 120));
  const Ed = await page.eval(`(function(){
    return {restTxt:document.getElementById('app').innerText.indexOf('本月已在外歇过脚')>=0, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  const shotD = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_travel106_d.png", Buffer.from(shotD.data, "base64"));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){HX.travel.setDest('P06|永州市');return true;})()");
  await new Promise(r => setTimeout(r, 120));
  const Em = await page.eval(`(function(){
    var chips=document.querySelectorAll('#app .tr-chip').length;
    return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, chips:chips, mapW:(document.querySelector('#app .lm-card')||{clientWidth:0}).clientWidth};
  })()`);
  const shotM = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_travel106_390.png", Buffer.from(shotM.data, "base64"));
  await page.eval("(function(){closeScreen();return true;})()");
  ok("E1 歇脚月状态上屏，桌面与 390 均无横向溢出",
    Ed.restTxt && Ed.sw <= Ed.iw + 1 && Em.sw <= Em.iw + 1 && Em.chips >= 30 && Em.mapW > 300, { Ed: Ed, Em: Em });

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
