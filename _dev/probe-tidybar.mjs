// 0.93.101「清朗」探针：国际屏外部冲击词条胶囊、经济走势横轴统一单位、窄屏导航右缘渐隐
import { writeFileSync } from "node:fs";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 700)); }
  };
  const base = "http://127.0.0.1:8780/index.html";
  const shot = async (name) => {
    const s = await page.send("Page.captureScreenshot", { format: "png" });
    writeFileSync("_dev/_tidy_" + name + ".png", Buffer.from(s.data, "base64"));
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515101,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && typeof openScreen==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(e){e.remove();});document.body.classList.remove('modal-lock');render();return true;})()");

  // A1 版本与公告
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.101';})[0])||null;
    var st=document.getElementById('hx-polish-093101');
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||'', style:!!st};
  })()`);
  ok("A1 0.93.101 清朗版本、公告与样式块挂载", /^(1\.\d+\.\d+|0\.93\.\d+)$/.test(A.v) && A.pnV === "0.93.101" && A.name === "清朗" && A.lead.endsWith("。") && A.style, A);

  // B1 国际屏外部冲击胶囊词条不拆词、不溢出、原关键数值与措辞保留
  await page.eval("(function(){openScreen('intl');var sc=document.querySelector('.screen');if(sc)sc.scrollTop=0;return true;})()");
  await new Promise(r => setTimeout(r, 120));
  const B = await page.eval(`(function(){
    var bar=document.getElementById('hxExtPolBar');if(!bar)return {err:'no bar'};
    var chips=bar.querySelectorAll('.itl-chip'), out=[];
    for(var i=0;i<chips.length;i++){var cs=getComputedStyle(chips[i]),r=chips[i].getBoundingClientRect();out.push({ws:cs.whiteSpace,h:Math.round(r.height),w:Math.round(r.width),txt:chips[i].innerText});}
    var br=bar.getBoundingClientRect();
    return {n:chips.length, items:out, barH:Math.round(br.height), sub:document.querySelector('.screen-top .st-s')?document.querySelector('.screen-top .st-s').innerText:'', txt:bar.innerText, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  ok("B1 外部冲击速览四枚胶囊均 nowrap 单行、不撑破横向宽度、关键措辞保留",
    B.n === 4 && B.items.every(x => x.ws === "nowrap" && x.h > 0 && x.h <= 34) &&
    /政局稳定度/.test(B.txt) && /对外路线/.test(B.txt) && /世界经济·/.test(B.sub) && B.sw <= B.iw, B);
  await page.eval("(function(){var bar=document.getElementById('hxExtPolBar');if(bar)bar.scrollIntoView({block:'center'});return true;})()");
  await new Promise(r => setTimeout(r, 80));
  await shot("intl");

  // C1 经济屏本省走势横轴：右列仅年份、中列 GDP 统一量级无千亿万亿混排
  await page.eval("(function(){openScreen('economy');var sc=document.querySelector('.screen');if(sc)sc.scrollTop=0;return true;})()");
  await new Promise(r => setTimeout(r, 120));
  const C = await page.eval(`(function(){
    var cards=document.querySelectorAll('.eco-card'), rows=[];
    for(var i=0;i<cards.length;i++){
      var ax=cards[i].querySelector('.eco-axis');if(!ax)continue;
      var l=ax.querySelector('.ea-l'), m=ax.querySelector('.ea-m'), r=ax.querySelector('.ea-r');
      rows.push({h:cards[i].querySelector('h4').innerText.replace(/\\s+/g,' '),l:l?l.innerText:null,m:m?m.innerText:null,r:r?r.innerText:null,mWs:m?getComputedStyle(m).whiteSpace:null});
    }
    return {cards:cards.length, rows:rows.slice(0,4), sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  const gdpRow = C.rows[0] || {};
  ok("C1 走势横轴右列仅末年年份、GDP 区间统一量级无千亿万亿混排",
    C.rows.length >= 4 && C.rows.every(r => r.r && /年$/.test(r.r) && r.r.indexOf(" ") < 0 && r.mWs === "nowrap") &&
    !!gdpRow.m && /^\d+(\.\d+)?–\d+(\.\d+)?(万亿|亿)$/.test(gdpRow.m) && !(gdpRow.m.indexOf("千亿") >= 0 && gdpRow.m.indexOf("万亿") >= 0) && parseFloat(gdpRow.m) > 0.5 && C.sw <= C.iw, C);
  await page.eval("(function(){var el=document.querySelector('.eco-card');if(el){el.scrollIntoView({block:'start'});var p=el.parentNode;while(p&&!p.classList.contains('screen'))p=p.parentNode;if(p)p.scrollTop=Math.max(0,p.scrollTop-105);}return true;})()");
  await new Promise(r => setTimeout(r, 80));
  await shot("eco");

  // D1 窄屏主导航：收成一枚「全部功能」按钮，点开面板列全分组入口且不溢出
  await page.eval("(function(){closeScreen();var sc=document.querySelector('.screen');window.scrollTo(0,0);return true;})()");
  await new Promise(r => setTimeout(r, 150));
  const D = await page.eval(`(async function(){
    var nb=document.querySelector('.main.has-nav > .navbar');if(!nb)return {err:'no navbar'};
    var tg=nb.querySelector('.nav-toggle');var tr=tg?tg.getBoundingClientRect():null;
    if(tg)tg.click(); await new Promise(r=>setTimeout(r,220));
    var ov=document.getElementById('hxNavSheet');
    var its=ov?ov.querySelectorAll('.hx-navsheet-it').length:0, gts=ov?ov.querySelectorAll('.hx-navsheet-gt').length:0;
    var fit=ov?[].every.call(ov.querySelectorAll('.hx-navsheet-it'),function(b){var r=b.getBoundingClientRect();return r.right<=innerWidth+1&&r.left>=-1;}):false;
    if(typeof navSheetClose==='function')navSheetClose();
    return {tgOk:!!tr&&tr.width>0&&tr.height>0&&/全部功能/.test(tg.innerText),its:its,groups:gts,fit:fit,sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  ok("D1 窄屏导航收成「全部功能」按钮，点开面板列全分组入口且不溢出", D.tgOk && D.its >= 19 && D.groups === 5 && D.fit && D.sw <= D.iw, D);
  await shot("home");

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
