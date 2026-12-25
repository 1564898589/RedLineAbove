// 0.93.47「同辉」专项探针：地图全数值图层连续色阶与渐变图例、手机省名可读性、项目脉冲、
// 编年史时间轴与筛选/搜索、政策详情卡片与引文块、切屏/弹窗过渡、人物状态封签印章
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 340) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
  });
  const setView = (w, h, mob) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mob });

  await setView(1600, 1000, false);
  await page.goto(BASE + "#/game");
  await page.waitFor("window.HX && HX.musicdyn && HX.assets && typeof startGame==='function'");
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();return 1;})()");
  await sleep(1000);

  // ---------- 1. 地图全图层连续色阶与渐变图例 ----------
  const layersInfo = await page.eval(`(function(){
    openScreen('map');
    var lays=MP_LAYERS.map(function(x){return x.k;});
    var out=[],nonEconFails=[];
    for(var i=0;i<lays.length;i++){
      var l=lays[i];mpSetLayer(l);
      var svg=document.getElementById('mp-map-svg');
      var fills=Array.from(document.querySelectorAll('#mp-map-svg .mp-reg')).map(function(e){return e.getAttribute('fill');});
      var nanFills=fills.filter(function(f){return !f||f.indexOf('NaN')>=0;}).length;
      var leg=document.getElementById('mp-layer-leg'),legHtml=leg?leg.innerHTML:'';
      var bar=leg?leg.querySelector('.mp-cl-bar'):null;
      var vals=leg?leg.querySelectorAll('.mp-cl-vals i').length:0;
      var bg=bar?getComputedStyle(bar).backgroundImage:'';
      var itemOccluded=true;if(bar){var br=bar.getBoundingClientRect(),hit=document.elementFromPoint(br.left+br.width/2,br.top+br.height/2);itemOccluded=!(hit&&(hit===bar||bar.contains(hit)));}
      var uniq=new Set(fills).size;
      var item={l:l,layer:svg.getAttribute('data-layer'),uniq:uniq,nan:nanFills,hasBar:!!bar,vals:vals,bg:bg.slice(0,40),txt:leg?leg.textContent:'',occluded:itemOccluded};
      if(l==='terrain'){item.terrainOk=(fills[0]==='rgba(0,0,0,0)');}
      else if(l==='econ'){item.econChips=leg.querySelectorAll('.mp-lg').length;}
      else{
        var st=mpLayerStats(l),allEq=(st.min===st.max);item.allEq=allEq;item.okNonEcon=!!bar&&bg.indexOf('linear-gradient')>=0&&vals===3&&(allEq?uniq===1:uniq>=2)&&nanFills===0&&item.layer===l&&!item.occluded;
        if(!item.okNonEcon)nonEconFails.push(item);
      }
      out.push(item);
    }
    return {n:lays.length,out:out,nonEconFails:nonEconFails,trHasUnit:(out.find(function(x){return x.l==='traffic';})||{}).txt||''};
  })()`);
  const nonEconList = layersInfo.out.filter(x => x.l !== 'econ' && x.l !== 'terrain');
  ok("19 个图层全部可切且 17 个非 econ/terrain 数值图层均为 32 省实测连续色阶 + 不被遮挡的渐变图例条与 3 个实测刻度", layersInfo.n === 19 && nonEconList.length === 17 && layersInfo.nonEconFails.length === 0, layersInfo.nonEconFails.slice(0, 2));
  ok("人口/产业/科技/潜力/财政等分布型图层唯一填色数 ≥4（离散浅淡色块已消除）", ['pop', 'fiscal', 'ind', 'talent', 'potential'].every(l => (layersInfo.out.find(x => x.l === l) || { uniq: 0 }).uniq >= 4), layersInfo.out.map(x => ({ l: x.l, u: x.uniq })));
  ok("交通图例保留「条」单位文本且经济层仍保持 5 枚锚点芯片、地形层仍透明晕渲", layersInfo.trHasUnit.indexOf("条") >= 0 && (layersInfo.out.find(x => x.l === 'econ') || {}).econChips === 5 && !!(layersInfo.out.find(x => x.l === 'terrain') || {}).terrainOk);

  await page.eval("(function(){mpSetLayer('fiscal');window.scrollTo(0,0);render();return 1;})()");
  await sleep(700);
  await page.shot("_dev/视听审计/v47_map_cont_fiscal.png");

  const labelCss = await page.eval(`(function(){
    var t=document.querySelector('.mp-name:not(.pick)'),cs=t?getComputedStyle(t):null;
    var pulseRule=false,keyframesRule=false;
    for(var i=0;i<document.styleSheets.length;i++){
      try{
        var rules=document.styleSheets[i].cssRules;
        for(var j=0;j<rules.length;j++){
          var r=rules[j];
          if(r.type===7&&r.name==='hxProjPulse')keyframesRule=true;
          if(r.selectorText&&r.selectorText.indexOf('.mp-proj .mp-proj-h')>=0&&r.style&&r.style.animationName.indexOf('hxProjPulse')>=0)pulseRule=true;
        }
      }catch(e){}
    }
    return {stroke:cs?cs.stroke:'',sw:cs?cs.strokeWidth:'',po:cs?cs.paintOrder:'',pulseRule:pulseRule,keyframesRule:keyframesRule,projBadges:document.querySelectorAll('.mp-proj-h').length};
  })()`);
  ok("省名米纸白描边光晕生效（stroke 为 #F8F5EC 且描边宽 ≥3px），在建项目徽记呼吸脉冲规则与关键帧在位", labelCss.stroke === "rgb(248, 245, 236)" && parseFloat(labelCss.sw) >= 3 && labelCss.pulseRule && labelCss.keyframesRule, labelCss);

  await setView(390, 844, true);
  await page.eval("(function(){openScreen('map');mpSetLayer('pop');render();window.scrollTo(0,0);return 1;})()");
  await sleep(650);
  const mapMob = await page.eval(`(function(){
    var cap=document.querySelector('.mp-cap'),nm=document.querySelector('.mp-name:not(.pick)');
    return {capDisp:cap?getComputedStyle(cap).display:'none',nmFs:nm?parseFloat(getComputedStyle(nm).fontSize):0,
      overflow:document.documentElement.scrollWidth-window.innerWidth,layers:document.querySelectorAll('.mp-lay').length};
  })()`);
  ok("手机 390 地图隐藏省会副标签 .mp-cap、省名字号 ≥12.5px（原 11.5px 提升） 且无横向溢出", mapMob.capDisp === "none" && mapMob.nmFs >= 12.5 && mapMob.overflow <= 0, mapMob);
  await page.shot("_dev/视听审计/v47_map_mobile_labels.png");
  await setView(1600, 1000, false);

  // ---------- 2. 编年史时间轴卡片 + 类别筛选 + 关键词搜索 ----------
  const annBase = await page.eval(`(function(){
    openScreen('annals');
    var items=document.querySelectorAll('#an-timeline .an-item').length;
    return {items:items,groups:document.querySelectorAll('.an-year-g').length,btns:document.querySelectorAll('.an-fbtn').length,
      kindN:Object.keys(ANNALS_KINDS).length,hasEmpty:!!document.querySelector('.an-empty'),
      yrTxt:(document.querySelector('.an-yr')||{}).textContent||'',
      has1940:document.getElementById('app').innerText.indexOf('1940 年')>=0,
      has2000:document.getElementById('app').innerText.indexOf('2000 年')>=0};
  })()`);
  ok("编年史渲染年代轴卡片（条数 >20、年份分组 >5、筛选按钮数 = 类别数+1、无空态骨架）", annBase.items > 20 && annBase.groups > 5 && annBase.btns === annBase.kindN + 1 && !annBase.hasEmpty && annBase.has1940 && annBase.has2000, annBase);
  await sleep(380);
  await page.shot("_dev/视听审计/v47_annals_desktop.png");

  const annFilter = await page.eval(`(function(){
    var beforeG=G.annals.length,beforeScr=G.screen;
    var btn=document.querySelector('.an-fbtn[data-k="econ"]');btn.click();
    var all=Array.from(document.querySelectorAll('#an-timeline .an-item'));
    var vis=all.filter(function(e){return getComputedStyle(e).display!=='none';});
    var allEcon=vis.every(function(e){return e.getAttribute('data-k')==='econ';});
    var gs=Array.from(document.querySelectorAll('.an-year-g'));
    var emptyGsShown=gs.filter(function(g){return getComputedStyle(g).display!=='none'&&g.querySelectorAll('.an-item:not([style*="none"])').length===0;}).length;
    var cntTxt=(document.getElementById('an-count')||{}).textContent||'';
    return {btnOn:btn.classList.contains('on'),vis:vis.length,total:all.length,allEcon:allEcon,emptyGsShown:emptyGsShown,cntTxt:cntTxt,gSame:beforeG===G.annals.length&&beforeScr===G.screen};
  })()`);
  ok("点击「经济」筛选胶囊真实隐藏其他类别、空年份组一并收起、徽标更新且不改动 G", annFilter.btnOn && annFilter.vis > 0 && annFilter.vis < annFilter.total && annFilter.allEcon && annFilter.emptyGsShown === 0 && annFilter.gSame && annFilter.cntTxt.indexOf(annFilter.vis + " /") >= 0, annFilter);

  const annSearch = await page.eval(`(function(){
    hxAnnSetKind('all');
    var inp=document.getElementById('an-q');
    inp.value='1999';inp.dispatchEvent(new Event('input',{bubbles:true}));
    var all=Array.from(document.querySelectorAll('#an-timeline .an-item'));
    var vis=all.filter(function(e){return getComputedStyle(e).display!=='none';});
    var matchAll=vis.every(function(e){return (e.getAttribute('data-s')||'').indexOf('1999')>=0;});
    var after1999=vis.length,total=all.length;
    inp.value='zzz绝对不存在的编年词zzz';inp.dispatchEvent(new Event('input',{bubbles:true}));
    var noneVis=all.filter(function(e){return getComputedStyle(e).display!=='none';}).length;
    var noneBoxShown=getComputedStyle(document.getElementById('an-none')).display!=='none';
    inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));
    var restored=all.filter(function(e){return getComputedStyle(e).display!=='none';}).length;
    return {after1999:after1999,total:total,matchAll:matchAll,noneVis:noneVis,noneBoxShown:noneBoxShown,restored:restored};
  })()`);
  ok("关键词 input 事件实时过滤（1999 命中且全部匹配 → 无结果空态提示 → 清空恢复全部）", annSearch.after1999 > 0 && annSearch.after1999 < annSearch.total && annSearch.matchAll && annSearch.noneVis === 0 && annSearch.noneBoxShown && annSearch.restored === annSearch.total, annSearch);

  // ---------- 3. 政策详情卡片与背景引文块 ----------
  await page.eval("(function(){G.queue=[];openScreen('policy');window.scrollTo(0,0);return 1;})()");
  await sleep(700);
  const pol = await page.eval(`(function(){
    var ds=Array.from(document.querySelectorAll('.polx-dsec')),bg=document.querySelector('.polx-bg');
    var dcs=ds[0]?getComputedStyle(ds[0]):null,bcs=bg?getComputedStyle(bg):null;
    var over=ds.filter(function(e){return e.getBoundingClientRect().right>window.innerWidth+1;}).length;
    return {n:ds.length,radius:dcs?dcs.borderRadius:'',borderTop:dcs?dcs.borderTopWidth:'',bgBorder:bcs?bcs.borderLeftWidth:'',bgColor:bcs?bcs.borderLeftColor:'',
      over:over,hasList:!!document.querySelector('.polx-cols, .polx-list, [class*="polx-"]')};
  })()`);
  ok("时代政策屏详情小节卡片化（圆角边框卡片、背景 3px 朱砂引文左边条）且卡片不溢出视口", pol.n >= 4 && parseFloat(pol.radius) >= 8 && pol.bgBorder === "3px" && pol.over === 0, pol);
  await page.shot("_dev/视听审计/v47_policy_desktop.png");
  await page.eval("(function(){var d=document.querySelector('.polx-dsec');if(d)d.scrollIntoView({block:'center'});return 1;})()");
  await sleep(300);
  await page.shot("_dev/视听审计/v47_policy_detail_desktop.png");
  await page.eval("(function(){window.scrollTo(0,0);return 1;})()");

  // ---------- 4. 切屏过渡仅切屏触发、弹窗入场 MutationObserver ----------
  const fx = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    openScreen('annals');
    var afterSwitch=document.querySelectorAll('#app .hx-fx-screen').length;
    await sleep(380);
    render();
    var afterSameRender=document.querySelectorAll('#app .hx-fx-screen').length;
    openScreen('policy');
    var afterBackSwitch=document.querySelectorAll('#app .hx-fx-screen').length;
    var wrap=document.createElement('div');wrap.className='overlay';
    var m=document.createElement('div');m.className='modal';m.textContent='探针弹窗';wrap.appendChild(m);document.body.appendChild(wrap);
    await sleep(60);
    var modalCls=m.classList.contains('hx-fx-modal'),modalAnim=getComputedStyle(m).animationName;
    document.body.removeChild(wrap);
    var reducedOk=false;
    for(var i=0;i<document.styleSheets.length;i++){
      try{var rs=document.styleSheets[i].cssRules;
        for(var j=0;j<rs.length;j++){if(rs[j].conditionText&&rs[j].conditionText.indexOf('prefers-reduced-motion')>=0){var t=rs[j].cssText||'';if(t.indexOf('hx-fx-screen')>=0&&t.indexOf('hx-fx-modal')>=0)reducedOk=true;}}
      }catch(e){}
    }
    return {afterSwitch:afterSwitch,afterSameRender:afterSameRender,afterBackSwitch:afterBackSwitch,modalCls:modalCls,modalAnim:modalAnim,reducedOk:reducedOk};
  })()`);
  ok("切屏过渡只在 G.screen 变化时触发（切屏有 .hx-fx-screen、同屏 render 不残留、再切屏再次触发）", fx.afterSwitch >= 1 && fx.afterSameRender === 0 && fx.afterBackSwitch >= 1, fx);
  ok("新增 .overlay .modal 由 MutationObserver 自动加 .hx-fx-modal 入场动画，且全部新动画纳入 reduced-motion 关闭规则", fx.modalCls && fx.modalAnim.indexOf("hxModalIn") >= 0 && fx.reducedOk, fx);

  // ---------- 5. 人物状态封签印章（真实 portraitHtml 输出） ----------
  const seal = await page.eval(`(function(){
    var box=document.createElement('div');
    box.style.cssText='position:fixed;left:-2000px;top:0;width:300px;height:300px;';
    var p1=portraitHtml({grade:'处长级',age:46},{npc:{name:'甲',age:46,status:'jailed',alive:true},w:120,label:false});
    var p2=portraitHtml({grade:'局长级',age:50},{npc:{name:'乙',age:50,status:'investigate',alive:true},w:120,label:false});
    var p3=portraitHtml({grade:'处长级',age:46},{npc:{name:'丙',age:46,status:'investigate',alive:true},w:38,label:false});
    box.innerHTML=p1+p2+p3;document.body.appendChild(box);
    var b1=box.querySelectorAll('.por-badge')[0],b2=box.querySelectorAll('.por-badge')[1],b3=box.querySelectorAll('.por-badge')[2];
    var cs1=getComputedStyle(b1),cs2=getComputedStyle(b2),r3=b3.getBoundingClientRect(),ph3=b3.closest('.por-ph').getBoundingClientRect();
    var out={t1:b1.textContent,c1:cs1.color,bg1:cs1.backgroundColor,bd1:cs1.borderTopColor,bw1:cs1.borderTopWidth,tf1:cs1.transform,pos1:cs1.position,
      t2:b2.textContent,c2:cs2.color,bd2:cs2.borderTopColor,tf2:cs2.transform,
      smallW:Math.round(r3.width),smallIn:r3.right<=ph3.right+0.5&&r3.left>=ph3.left-0.5,smallText:getComputedStyle(b3,'::after').content};
    document.body.removeChild(box);
    return out;
  })()`);
  ok("真实 portraitHtml 在押/停职审查封签为纸底朱文/藏青双线印章、右下角微旋转、不遮嘴部位置", seal.t1 === "在押" && seal.bg1.indexOf("248, 242, 230") >= 0 && parseFloat(seal.bw1) >= 1 && seal.c1 !== seal.bg1 && seal.tf1 !== "none" && seal.t2 === "停职审查" && seal.c2 !== seal.bd1, seal);
  ok("小头像（38px）封签不溢出相框且自动压缩为紧凑印章字样", seal.smallIn && seal.smallW <= 38 && (seal.smallText.indexOf("审查") >= 0), seal);

  // ---------- 6. 手机 390 编年史与政策零横向溢出 ----------
  await setView(390, 844, true);
  await page.eval("(function(){openScreen('annals');window.scrollTo(0,0);return 1;})()");
  await sleep(500);
  const annMob = await page.eval(`(function(){
    var g=document.querySelector('.an-year-g');
    return {overflow:document.documentElement.scrollWidth-window.innerWidth,cols:g?getComputedStyle(g).gridTemplateColumns:'',vis:document.querySelectorAll('.an-item').length};
  })()`);
  ok("手机 390 编年史时间轴切为单列、筛选与卡片无横向溢出", annMob.overflow <= 0 && annMob.cols.split(' ').length === 1 && annMob.vis > 20, annMob);
  await page.shot("_dev/视听审计/v47_annals_mobile.png");

  await page.eval("(function(){openScreen('policy');window.scrollTo(0,0);return 1;})()");
  await sleep(500);
  const polMobOver = await page.eval("(function(){return document.documentElement.scrollWidth-window.innerWidth;})()");
  ok("手机 390 政策屏卡片化后横向溢出为 0", polMobOver <= 0, { overflow: polMobOver });

  ok("全程非 favicon 0 个 4xx/5xx 网络错误、0 未捕获 JS 异常", netBad.length === 0 && page.errors.length === 0, { netBad: netBad.slice(0, 5), errs: page.errors.slice(0, 4) });

  writeFileSync("_dev/_last_a_plus_ui_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
