import { writeFileSync } from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 500)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); window.scrollTo(0,0); return true;})()");
  await sleep(300);

  // A. 全量行动图标补齐（含别名与兜底）
  const A = await page.eval(`(function(){
    var seen={}, list=[], missing=[];
    function walk(o,depth){
      if(!o||typeof o!=='object'||depth>5)return;
      if(Array.isArray(o)){o.forEach(function(x){walk(x,depth+1);});return;}
      if(typeof o.key==='string' && (typeof o.name==='string'||typeof o.cost==='number')){
        if(!seen[o.key]){seen[o.key]=1;list.push(o);}
        return;
      }
      Object.keys(o).forEach(function(k){walk(o[k],depth+1);});
    }
    [ACTIONS,TIER_ACTIONS,TOP_EXTRA].forEach(function(p){walk(p,0);});
    list.forEach(function(a){
      var html=iconFor(a.icon||a.key);
      var inner=html.replace(/^<svg[^>]*>/,'').replace(/<\\/svg>$/,'').trim();
      if(!inner || inner.indexOf('<path')<0 && inner.indexOf('<circle')<0 && inner.indexOf('<rect')<0) missing.push(a.key);
    });
    var svgs=Array.from(document.querySelectorAll('.action-grid .act .at svg'));
    var emptyShown=svgs.filter(function(s){return !s.innerHTML.trim() || s.getBBox().width<2;}).length;
    var fb=iconFor('__no_such_key__');
    return {total:list.length, missing:missing, svgN:svgs.length, emptyShown:emptyShown,
      fbOk:/<(path|circle|rect)/.test(fb), visitOk:iconFor('visit').indexOf('M14 12h8')>0,
      aliasN:Object.keys(ICON_ALIAS).length, iconN:Object.keys(ICONS).length};
  })()`);
  ok("A1 全部行动（含各职级专属）都有非空线条图标，首页行动卡无空框", !A.missing.length && A.emptyShown === 0 && A.svgN >= 4 && A.fbOk && A.visitOk && A.iconN >= 49, A);

  // B. 桌面主界面：音乐坞与回顶归位
  const B1 = await page.eval(`(function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var dk=document.getElementById('mxDock'), bar=document.querySelector('#app .topbar-in'), tb=document.querySelector('#app .topbar');
    var acts=document.querySelector('#app .tb-acts'), slot=document.getElementById('tbDockSlot');
    var r=R(dk), br=R(bar), tr=R(tb), ar=R(acts), sr=R(slot);
    var cx=r.l+r.w/2, cy=r.t+r.h/2;
    var hit=document.elementsFromPoint(cx,cy).slice(0,4).map(function(n){return n.id||n.className||n.tagName;});
    return {bodyParent:dk.parentNode===document.body, inBar:dk.classList.contains('in-bar'), pos:getComputedStyle(dk).position,
      r:r, bar:br, top:tr, acts:ar, slot:sr, hit:hit, sw:document.documentElement.scrollWidth, iw:window.innerWidth,
      nameDisp:getComputedStyle(dk.querySelector('.mx-dock-name')).display};
  })()`);
  ok("B1 桌面音乐坞在顶栏预留槽位内（不压按钮与行动卡、无横向溢出、显示曲名）",
    B1.bodyParent && B1.inBar && B1.pos === "fixed" && B1.r.t >= B1.bar.t - 1 && B1.r.b <= B1.bar.b + 1 && B1.r.l >= B1.acts.r - 1 && Math.abs(B1.r.l - B1.slot.l) <= 36 && B1.r.r <= B1.iw && B1.sw <= B1.iw + 1 && B1.hit.some(function(x){return /mx-dock/.test(x);}) && B1.nameDisp !== "none", B1);

  const B2 = await page.eval(`(async function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var dk=document.getElementById('mxDock'), btn=dk.querySelector('.mx-dock-btn');
    btn.click();
    await new Promise(function(r){setTimeout(r,80);});
    var pop=dk.querySelector('.mx-dock-pop'), pr=R(pop), open=dk.classList.contains('open'), exp=btn.getAttribute('aria-expanded'), disp=getComputedStyle(pop).display;
    btn.click();
    await new Promise(function(r){setTimeout(r,50);});
    return {open:open, exp:exp, disp:disp, pop:pr, iw:window.innerWidth, ih:window.innerHeight, closed:!dk.classList.contains('open')};
  })()`);
  ok("B2 桌面音乐坞点击展开设置弹层（向下右对齐、完全在视口内、再点收起）",
    B2.open && B2.exp === "true" && B2.disp !== "none" && B2.pop.l >= 0 && B2.pop.r <= B2.iw && B2.pop.t >= 0 && B2.pop.b <= B2.ih && B2.closed, B2);

  await page.eval("window.scrollTo(0,1200)");
  await sleep(320);
  const B3 = await page.eval(`(function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var tb=document.getElementById('toTopBtn'), cardH=document.querySelector('#side-stat .card-h'), slot=document.getElementById('railTopSlot');
    var fold=document.querySelector('#side .sh-fold');
    var r=R(tb), hr=R(cardH), fr=fold?R(fold):null, sr=R(slot);
    var hit=document.elementsFromPoint(r.l+r.w/2,r.t+r.h/2).slice(0,4).map(function(n){return n.id||n.className||n.tagName;});
    var overlapFold=fr?!(r.r<=fr.l||r.l>=fr.r||r.b<=fr.t||r.t>=fr.b):false;
    return {bodyParent:tb.parentNode===document.body, show:tb.classList.contains('show'), inRail:tb.classList.contains('in-rail'),
      pos:getComputedStyle(tb).position, r:r, cardH:hr, slot:sr, fold:fr, overlapFold:overlapFold, hit:hit, y:window.scrollY};
  })()`);
  ok("B3 桌面滚屏后回顶钮贴合近况卡头槽位（不压折叠项与正文）",
    B3.bodyParent && B3.show && B3.inRail && B3.pos === "fixed" && Math.abs(B3.r.l - B3.slot.l) <= 2 && Math.abs(B3.r.t - B3.slot.t) <= 2 && B3.r.t >= B3.cardH.t - 1 && B3.r.b <= B3.cardH.b + 1 && !B3.overlapFold && B3.hit.some(function(x){return /toTopBtn/.test(x);}), B3);

  let shot = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_home71_d.png", Buffer.from(shot.data, "base64"));

  const B4 = await page.eval(`(async function(){
    var tb=document.getElementById('toTopBtn');
    tb.click();
    var t0=Date.now(); while(window.scrollY>10 && Date.now()-t0<2000){await new Promise(function(r){setTimeout(r,60);});}
    await new Promise(function(r){setTimeout(r,80);});
    return {y:window.scrollY, show:tb.classList.contains('show')};
  })()`);
  ok("B4 桌面回顶钮点击后平滑回到顶部并自动隐去", B4.y <= 10 && !B4.show, B4);

  const B5 = await page.eval(`(async function(){
    openScreen('history');
    await new Promise(function(r){setTimeout(r,180);});
    var tb=document.getElementById('toTopBtn'), dk=document.getElementById('mxDock');
    var out={parentBody:tb.parentNode===document.body, noInRail:!tb.classList.contains('in-rail')&&!tb.classList.contains('in-bar'),
      dkBody:dk.parentNode===document.body, dkNoBar:!dk.classList.contains('in-bar'), styleCleared:tb.style.left===''&&dk.style.left===''};
    var scr=document.querySelector('.screen');
    if(scr)scr.scrollTop=420;
    await new Promise(function(r){setTimeout(r,160);});
    out.show=!!(tb&&tb.classList.contains('show'));
    out.pos=tb?getComputedStyle(tb).position:'';
    out.dkPos=dk?getComputedStyle(dk).position:'';
    if(tb)tb.click();
    var t0=Date.now(); while(scr&&scr.scrollTop>10&&Date.now()-t0<1800){await new Promise(function(r){setTimeout(r,60);});}
    out.top=scr?Math.round(scr.scrollTop):-1;
    closeScreen(); await new Promise(function(r){setTimeout(r,140);});
    return out;
  })()`);
  ok("B5 子屏保持原样：音乐坞与回顶回到底部悬浮位，回顶可用", B5.parentBody && B5.noInRail && B5.dkBody && B5.dkNoBar && B5.styleCleared && B5.show && B5.pos === "fixed" && B5.dkPos === "fixed" && B5.top <= 10, B5);

  // C. 手机 390 主界面
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){window.scrollTo(0,0); render(); window.scrollTo(0,0); return true;})()");
  await sleep(320);
  const C1 = await page.eval(`(async function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var dk=document.getElementById('mxDock'), btn=dk.querySelector('.mx-dock-btn'), nm=dk.querySelector('.mx-dock-name'), bar=document.querySelector('#app .topbar-in');
    var r=R(btn), dr=R(dk), br=R(bar);
    btn.click(); await new Promise(function(r){setTimeout(r,80);});
    var pop=dk.querySelector('.mx-dock-pop'), pr=R(pop), open=dk.classList.contains('open'), disp=getComputedStyle(pop).display;
    btn.click(); await new Promise(function(r){setTimeout(r,50);});
    return {bodyParent:dk.parentNode===document.body, inBar:dk.classList.contains('in-bar'), w:r.w, h:r.h, nm:getComputedStyle(nm).display,
      dr:dr, br:br, open:open, disp:disp, pop:pr, iw:window.innerWidth, ih:window.innerHeight, closed:!dk.classList.contains('open'),
      sw:document.documentElement.scrollWidth};
  })()`);
  ok("C1 手机音乐坞收成 30px 小钮贴合顶栏槽位，展开弹层不溢出视口",
    C1.bodyParent && C1.inBar && C1.w <= 36 && C1.h <= 36 && C1.nm === "none" && C1.dr.t >= C1.br.t - 1 && C1.dr.b <= C1.br.b + 1 && C1.open && C1.disp !== "none" && C1.pop.l >= 0 && C1.pop.r <= C1.iw && C1.pop.b <= C1.ih && C1.closed && C1.sw <= C1.iw, C1);

  await page.eval("window.scrollTo(0,700)");
  await sleep(320);
  const C2 = await page.eval(`(function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    function ov(a,b){return !(a.r<=b.l||a.l>=b.r||a.b<=b.t||a.t>=b.b);}
    var tb=document.getElementById('toTopBtn'), bar=document.querySelector('#app .topbar-in'), slot=document.getElementById('tbTopSlot');
    var r=R(tb), br=R(bar), sr=R(slot);
    var qs=Array.from(document.querySelectorAll('.action-grid .act-q')).map(R).filter(function(x){return x&&x.t>=br.b-1&&x.t<window.innerHeight;});
    var qOv=qs.filter(function(q){return ov(r,q);}).length;
    var acts=Array.from(document.querySelectorAll('.action-grid .act')).map(R).filter(function(x){return x&&x.t>=br.b-1&&x.t<window.innerHeight;});
    var actOv=acts.filter(function(a){return ov(r,a);}).length;
    var hit=document.elementsFromPoint(r.l+r.w/2,r.t+r.h/2).slice(0,4).map(function(n){return n.id||n.className||n.tagName;});
    return {bodyParent:tb.parentNode===document.body, inBar:tb.classList.contains('in-bar'), show:tb.classList.contains('show'), r:r, bar:br, slot:sr,
      qOv:qOv, actOv:actOv, hit:hit, sw:document.documentElement.scrollWidth, iw:window.innerWidth, y:window.scrollY};
  })()`);
  ok("C2 手机滚屏后回顶钮贴合顶栏槽位，不压行动卡与 ? 角标，无横向溢出",
    C2.bodyParent && C2.inBar && C2.show && C2.r.t >= C2.bar.t - 1 && C2.r.b <= C2.bar.b + 1 && Math.abs(C2.r.l - C2.slot.l) <= 2 && C2.qOv === 0 && C2.actOv === 0 && C2.hit.some(function(x){return /toTopBtn/.test(x);}) && C2.sw <= C2.iw, C2);

  shot = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_home71_m.png", Buffer.from(shot.data, "base64"));

  const C3 = await page.eval(`(async function(){
    var tb=document.getElementById('toTopBtn');
    tb.click();
    var t0=Date.now(); while(window.scrollY>10 && Date.now()-t0<2000){await new Promise(function(r){setTimeout(r,60);});}
    await new Promise(function(r){setTimeout(r,80);});
    return {y:window.scrollY, show:tb.classList.contains('show')};
  })()`);
  ok("C3 手机回顶钮点击后回到顶部并隐去", C3.y <= 10 && !C3.show, C3);

  // D. 公告与版本
  const D = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.71';})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has071:!!p&&p.name==='归位', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("D1 公告含 0.93.71「归位」且头条为当前版本", /^(1\.\d+\.\d+|0\.93\.\d+)$/.test(D.v) && D.pnV === D.v && D.has071 && D.lead === "。", D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
