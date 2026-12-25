// 0.93.100「原位」探针：八弹层原位刷新保留滚动与焦点、切标签回顶、背景滚动锁不丢
import { writeFileSync } from "node:fs";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 700)); }
  };
  const base = "http://127.0.0.1:8780/index.html";

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515100,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.infoGate && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay').forEach(function(e){e.remove();});HX.infoGate.ensure(G);HX.toneShow.ensure(G);return true;})()");

  // A1 版本、公告与全局函数
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.100';})[0])||null;
    return {v:GAME_VERSION, build:GAME_BUILD, topV:PATCHNOTES[0]&&PATCHNOTES[0].v, name:pn&&pn.name, lead:pn&&pn.lead||'', keep:typeof window.hxModalRefreshKeep==='function'};
  })()`);
  ok("A1 0.93.100 原位版本、公告与 hxModalRefreshKeep 导出", A.v === "0.93.100" && A.build === "2026-12-25.55" && A.topV === A.v && A.name === "原位" && A.lead.endsWith("。") && A.keep, A);

  // B1 八弹层 refreshDom() 原位保留：节点引用不变、滚动保持、焦点回到同 onclick 新按钮、modal-lock 不丢
  const B = await page.eval(`(function(){
    var mods=[
      {k:'extTrade',id:'hxExtTradeOv'},
      {k:'intGroups',id:'hxIntGroupsOv'},
      {k:'hhDetail',id:'hxHhDetailOv'},
      {k:'arcLight',id:'hxArcLightOv'},
      {k:'multiVoice',id:'hxMultiVoiceOv'},
      {k:'toneShow',id:'hxToneShowOv'},
      {k:'extPol',id:'hxExtPolOv'},
      {k:'infoGate',id:'hxInfoGateOv'}
    ];
    var out=[];
    for(var m=0;m<mods.length;m++){
      var M=mods[m], opened=false;
      try{
        if(M.k==='hhDetail' && HX.hh && HX.hh.ensure){
          var H=HX.hh.ensure(G), pr=(H&&H.prov)||{}, hid=null;
          for(var pk in pr){var ss=(pr[pk]&&pr[pk].samples)||[];if(ss.length){hid=ss[0].id;break;}}
          if(hid)opened=HX.hhDetail.openMember(hid,0);
        }else{
          opened=HX[M.k].openDom();
        }
      }catch(eO){out.push({k:M.k,err:String(eO)});continue;}
      var el=document.getElementById(M.id);
      if(!opened||!el){out.push({k:M.k,opened:opened,hasEl:!!el});continue;}
      var maxY=el.scrollHeight-el.clientHeight;
      el.scrollTop=maxY>200?Math.min(360,maxY-10):0;
      var y0=el.scrollTop;
      var btns=el.querySelectorAll('button[onclick]'), target=null;
      for(var b=0;b<btns.length;b++){
        var bc=btns[b].className||'';
        if(bc.indexOf('hxm-close')<0 && !btns[b].disabled){target=btns[b];break;}
      }
      if(!target&&btns.length)target=btns[btns.length-1];
      var oc=target?target.getAttribute('onclick'):null;
      if(target)target.focus({preventScroll:true});
      var hadFocus=document.activeElement===target;
      HX[M.k].refreshDom();
      var y1=el.scrollTop;
      var ae=document.activeElement;
      var sameOc=false, inEl=false, connected=false;
      if(ae&&ae!==document.body){
        sameOc=!!oc&&ae.getAttribute&&ae.getAttribute('onclick')===oc;
        inEl=el.contains(ae);
        connected=!!ae.isConnected;
      }
      var lockOn=document.body.classList.contains('modal-lock');
      out.push({k:M.k,opened:opened,maxY:maxY,y0:y0,y1:y1,dy:Math.abs(y1-y0),hasBtn:!!target,hadFocus:hadFocus,sameOc:sameOc,inEl:inEl,connected:connected,lockOn:lockOn});
      try{HX[M.k].closeDom();}catch(eC){}
    }
    return out;
  })()`);
  const bBad = B.filter(x => !(x.opened && (x.maxY < 50 ? x.y0 === 0 : x.y0 > 0) && x.dy <= 2 && x.hasBtn && x.hadFocus && x.sameOc && x.inEl && x.connected && x.lockOn));
  ok("B1 八个弹层 refreshDom() 全部原位保留滚动与按钮焦点且不丢背景锁", bBad.length === 0 && B.length === 8, { bad: bBad, all: B.map(x => ({ k: x.k, y0: x.y0, y1: x.y1, sameOc: x.sameOc })) });

  // C1 真实动作原位、切 tab 回顶、make 回顶
  const C = await page.eval(`(function(){
    var r={};
    HX.infoGate.openDom();
    var el=document.getElementById('hxInfoGateOv');
    el.scrollTop=260;
    var sbtn=el.querySelector('.ig-sbtn');
    var t=sbtn&&sbtn.getAttribute('data-t'), y0=el.scrollTop;
    if(sbtn)sbtn.focus({preventScroll:true});
    var res=HX.infoGate.actDom('peek', t);
    var el2=document.getElementById('hxInfoGateOv');
    var ae=document.activeElement;
    r.peek={t:t,hasSbtn:!!sbtn,y0:y0,y1:el2?el2.scrollTop:-1,dy:el2?Math.abs(el2.scrollTop-y0):999,
      focusNew:!!(ae&&ae!==sbtn&&ae.classList&&ae.classList.contains('ig-sbtn')&&ae.getAttribute('data-t')===t),
      lockOn:document.body.classList.contains('modal-lock'),okField:typeof res==='object'};
    HX.infoGate.closeDom();

    HX.toneShow.openDom('meet');
    var ts=document.getElementById('hxToneShowOv');
    ts.scrollTop=300;
    var yTab0=ts.scrollTop;
    HX.toneShow.actDom('tab','inspect');
    r.tsTab={y0:yTab0,y1:ts.scrollTop,onOcc:(ts.querySelector('.ts-tab.on')||{}).getAttribute?(ts.querySelector('.ts-tab.on')).getAttribute('data-occ'):null,lockOn:document.body.classList.contains('modal-lock')};
    ts.scrollTop=280;
    HX.toneShow.actDom('make','inspect');
    r.tsMake={y1:ts.scrollTop};
    HX.toneShow.closeDom();

    HX.arcLight.openDom('all');
    var al=document.getElementById('hxArcLightOv');
    al.scrollTop=260;
    var tabs=al.querySelectorAll('.al-tab'), other=null;
    for(var i=0;i<tabs.length;i++){if(tabs[i].getAttribute('data-stage')!=='all'){other=tabs[i].getAttribute('data-stage');break;}}
    if(other)HX.arcLight.actDom('tab',other);
    r.alTab={other:other||null,y1:al.scrollTop,lockOn:document.body.classList.contains('modal-lock')};
    HX.arcLight.closeDom();
    return r;
  })()`);
  ok("C1 infoGate.peek 动作原位保滚动与焦点，toneShow/arcLight 切标签回顶且锁不丢",
    C.peek.y0 > 0 && C.peek.dy <= 2 && C.peek.focusNew && C.peek.lockOn &&
    C.tsTab.y0 > 0 && C.tsTab.y1 === 0 && C.tsTab.onOcc === "inspect" && C.tsTab.lockOn &&
    C.tsMake.y1 === 0 && (!C.alTab.other || C.alTab.y1 === 0), C);

  // D1 弹层开着时背景滚轮被拦截（捕获阶段 preventDefault），关闭后微任务解锁
  const bgBefore = await page.eval("(function(){HX.infoGate.openDom();var el=document.getElementById('hxInfoGateOv');el.scrollTop=200;var sc=document.querySelector('.screen');if(sc)sc.scrollTop=0;return sc?sc.scrollTop:window.scrollY;})()");
  const D = await page.eval(`(function(){
    var sc=document.querySelector('.screen');
    var ev=new WheelEvent('wheel',{deltaY:700,bubbles:true,cancelable:true});
    (sc||document.body).dispatchEvent(ev);
    var bgAfter=sc?sc.scrollTop:window.scrollY;
    var lockDuring=document.body.classList.contains('modal-lock');
    HX.infoGate.closeDom();
    return {bgAfter:bgAfter, prevented:ev.defaultPrevented, lockDuring:lockDuring};
  })()`);
  await new Promise(r => setTimeout(r, 60));
  const lockAfter = await page.eval("document.body.classList.contains('modal-lock')");
  ok("D1 弹层原位刷新后背景滚轮锁依然有效且关闭后解锁", D.bgAfter === bgBefore && D.prevented === true && D.lockDuring === true && lockAfter === false, { bgBefore: bgBefore, D: D, lockAfter: lockAfter });

  // E1 手机截图目检：会议汇报声望页
  await page.eval("(function(){HX.toneShow.openDom('meet');return true;})()");
  await new Promise(r => setTimeout(r, 120));
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_093100_toneshow.png", Buffer.from(shot.data, "base64"));
  await page.eval("(function(){HX.toneShow.closeDom();return true;})()");

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
