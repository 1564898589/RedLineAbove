// V8 地图探针：真实底图结构 · 缩放 · 拖动 · 图层 · 搜索 · 点击下钻 · 自检 · 入局页紧凑图
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("startGame('county',515007,'P06')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen='map';render();return true;})()");
  await page.waitFor("document.getElementById('mp-map-svg')");

  const dom = await page.eval(`(function(){
    var svg=document.getElementById('mp-map-svg');
    var q=function(s){return svg.querySelectorAll(s).length;};
    return {svg:!!svg,reg:q('.mp-reg'),bord:q('.mp-bord'),lbl:q('.mp-lblg'),lake:q('.mp-lake'),river:q('.mp-river'),
      hill:q('.mp-hill'),res:q('.mp-res'),resRow:q('.mp-res-row'),bar:!!document.querySelector('.mp-bar'),
      lays:[].map.call(document.querySelectorAll('.mp-lay'),function(b){return b.textContent+(b.classList.contains('on')?'*':'');}),
      layer:svg.getAttribute('data-layer'),vb:svg.getAttribute('viewBox'),
      view:document.getElementById('mp-view').getAttribute('transform')};
  })()`);
  console.log("DOM", JSON.stringify(dom));
  const okDom = dom.svg && dom.reg === 32 && dom.bord === 32 && dom.lbl >= 32 && dom.lake === 5 && dom.river === 36 &&
    dom.hill === 1 && dom.res >= 64 && dom.resRow === 32 && dom.bar && dom.lays.length >= 13 && dom.lays[0].indexOf('*') > 0 && dom.layer === 'econ';
  console.log("DOM EXPECT", okDom ? "OK" : "MISMATCH");

  // 1) 缩放按钮 + 标注反向缩放
  const zoom = await page.eval(`(async function(){
    var t0=document.getElementById('mp-view').getAttribute('transform');var lb0=document.querySelector('.mp-lblg[data-k="P06"]').getAttribute('transform');
    mpZoom(1.35);mpZoom(1.35);
    await new Promise(r=>setTimeout(r,320));
    var t1=document.getElementById('mp-view').getAttribute('transform');
    var lb=document.querySelector('.mp-lblg[data-k="P06"]').getAttribute('transform');
    var zv=document.getElementById('mp-zoom-val').textContent;
    var z1=MP_VIEW.z;
    mpResetView();
    await new Promise(r=>setTimeout(r,480));
    var t2=document.getElementById('mp-view').getAttribute('transform');
    return {t0:t0,t1:t1,lb:lb,lb0:lb0,zv:zv,z1:z1,t2:t2,z2:MP_VIEW.z};
  })()`);
  console.log("ZOOM", JSON.stringify(zoom));
  console.log("ZOOM EXPECT", (zoom.z1 > 1.8 && zoom.t1 !== zoom.t0 && zoom.lb !== zoom.lb0 && /scale\(/.test(zoom.lb) && zoom.z2 === 1 && zoom.t2 === zoom.t0) ? "OK" : "MISMATCH");

  // 2) 滚轮朝光标缩放
  const wheel = await page.eval(`(async function(){
    var svg=document.getElementById('mp-map-svg'),r=svg.getBoundingClientRect();
    var ev=new WheelEvent('wheel',{deltaY:-260,clientX:r.left+r.width*0.3,clientY:r.top+r.height*0.4,bubbles:true,cancelable:true});
    svg.dispatchEvent(ev);
    await new Promise(r=>setTimeout(r,260));
    var z=MP_VIEW.z,px=MP_VIEW.px,py=MP_VIEW.py,def=ev.defaultPrevented;
    mpResetView();
    await new Promise(r=>setTimeout(r,480));
    return {z:z,px:px,py:py,def:def};
  })()`);
  console.log("WHEEL", JSON.stringify(wheel));
  console.log("WHEEL EXPECT", (wheel.z > 1.1 && wheel.def) ? "OK" : "MISMATCH");

  // 3) 指针拖动平移（先放大到 2x 再拖）
  const drag = await page.eval(`(async function(){
    var svg=document.getElementById('mp-map-svg'),r=svg.getBoundingClientRect();
    var cx=r.left+r.width/2,cy=r.top+r.height/2;
    mpZoomAt(2,340,240);
    await new Promise(r=>setTimeout(r,260));
    var b=MP_VIEW.px, by=MP_VIEW.py;
    function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,cancelable:true,pointerId:1,button:0,buttons:t==='pointerup'?0:1});}
    svg.dispatchEvent(pe('pointerdown',cx,cy));
    svg.dispatchEvent(pe('pointermove',cx-40,cy+30));
    svg.dispatchEvent(pe('pointermove',cx-80,cy+60));
    var a=MP_VIEW.px, ay=MP_VIEW.py, tr=document.getElementById('mp-view').getAttribute('transform');
    svg.dispatchEvent(pe('pointerup',cx-80,cy+60));
    return {z:MP_VIEW.z,bx:b,ax:a,by:by,ay:ay,tr:tr};
  })()`);
  console.log("DRAG", JSON.stringify(drag));
  console.log("DRAG EXPECT", (drag.ax !== drag.bx && drag.ay !== drag.by) ? "OK" : "MISMATCH");

  // 4) 图层切换：>=13 个真实图层逐一可切、填充/说明/标题随层变，地形层山影全显
  const layerKeys = ['econ', 'pop', 'terrain', 'res', 'fac', 'fiscal', 'ent', 'proj', 'road', 'rail', 'policy', 'eco', 'live'];
  const layers = {};
  for (const l of layerKeys) {
    await page.eval("(function(){mpResetView();mpSetLayer('" + l + "');return true;})()");
    await new Promise(r => setTimeout(r, 320));
    layers[l] = await page.eval("(function(){var svg=document.getElementById('mp-map-svg');var e=svg.querySelector('.mp-reg[data-k=\"P01\"]');return {layer:svg.getAttribute('data-layer'),fill:e.getAttribute('fill'),hill:getComputedStyle(svg.querySelector('.mp-hill')).opacity,regop:getComputedStyle(e).fillOpacity,note:document.getElementById('mp-layer-note').textContent,on:[].filter.call(document.querySelectorAll('.mp-lay'),function(b){return b.classList.contains('on');}).length};})()");
  }
  console.log("LAYERS", JSON.stringify(layers));
  const lk = layers;
  const allLayersOk = layerKeys.every((l) => lk[l] && lk[l].layer === l && lk[l].on === 1 &&
    lk[l].fill && lk[l].fill !== 'NaN' && lk[l].note && lk[l].note.indexOf('undefined') < 0 && lk[l].note.indexOf('NaN') < 0);
  const distinctNotes = new Set(layerKeys.map((l) => lk[l].note)).size;
  const distinctFills = new Set(layerKeys.map((l) => lk[l].fill)).size;
  const okLayers = allLayersOk && distinctNotes >= 12 && distinctFills >= 10 &&
    lk.pop.fill !== lk.econ.fill && lk.terrain.hill === '1' && Number(lk.terrain.regop) === 0 &&
    lk.res.fill !== lk.pop.fill && lk.fac.fill !== lk.res.fill && lk.econ.layer === 'econ' && lk.econ.on === 1 &&
    /人口/.test(lk.pop.note) && /地形/.test(lk.terrain.note);
  console.log("LAYER COUNT", JSON.stringify({ n: dom.lays.length, distinctNotes, distinctFills, allLayersOk }));
  console.log("LAYERS EXPECT", okLayers ? "OK" : "MISMATCH");

  // 5) 搜索定位
  const locate = await page.eval(`(function(){
    mpLocate('岭西');
    var sel=document.querySelectorAll('.mp-reg.sel');
    var a={z:MP_VIEW.z,sel:sel.length?sel[0].getAttribute('data-k'):'',note:document.getElementById('mp-layer-note').textContent};
    var tr=document.getElementById('mp-view').getAttribute('transform');
    mpLocate('不存在的地名');
    var b={note:document.getElementById('mp-layer-note').textContent};
    mpResetView();
    var sc=(function(){var e=document.querySelector('.mp-reg.sel');return e?e.getAttribute('data-k'):'';})();
    return {a:a,b:b,tr:tr,stillSel:sc};
  })()`);
  console.log("LOCATE", JSON.stringify(locate));
  console.log("LOCATE EXPECT", (locate.a.z === 2 && locate.a.sel === 'P07' && /已定位/.test(locate.a.note) && /没找到/.test(locate.b.note)) ? "OK" : "MISMATCH");

  await new Promise(r => setTimeout(r, 200));
  await page.shot("_dev/shots/map-v8.png");

  await page.eval("(function(){mpSetLayer('pop');return true;})()");
  // 6) 点省进入下钻（用真实 click 事件）
  const pick = await page.eval(`(function(){
    var e=document.querySelector('.mp-reg[data-k="P07"]');
    e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return {k:G.mapSel&&G.mapSel.k,d:G.mapSel&&G.mapSel.d,drill:!!document.querySelector('.map-svg.place-drill')};
  })()`);
  console.log("PICK", JSON.stringify(pick));
  console.log("PICK EXPECT", (pick.k === 'P07' && pick.d === 1 && pick.drill) ? "OK" : "MISMATCH");

  // 7) 回全国层：图层选择要保留
  const back = await page.eval(`(async function(){
    G.screen='map';mapGo(0);render();
    await new Promise(r=>setTimeout(r,560));
    var svg=document.getElementById('mp-map-svg');
    return {svg:!!svg,layer:svg?svg.getAttribute('data-layer'):'',z:MP_VIEW.z};
  })()`);
  console.log("BACK", JSON.stringify(back));
  console.log("BACK EXPECT", (back.svg && back.layer === 'pop' && back.z === 1) ? "OK" : "MISMATCH");
  await page.eval("(function(){mpSetLayer('econ');return true;})()");

  // 8) 自检（履历线/公文线/落笔点/下钻三层）
  const chk = await page.eval(`(function(){
    var r=debugCheckMapFlow();
    return {ok:r.ok,flags:r.flags.slice(0,6),cases:r.cases,lines:r.lines};
  })()`);
  console.log("SELFCHECK", JSON.stringify(chk));
  console.log("SELFCHECK EXPECT", chk.ok ? "OK" : "MISMATCH");

  // 9) 入局页：全国图点省，原地切成该省地市图（同一块图位，不再两副图）
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("localStorage.clear()");
  await page.goto(BASE + "#/start");
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){startStepGo(4);return true;})()");
  await page.waitFor("document.querySelector('.geo-map .map-svg')");
  const start = await page.eval(`(function(){
    var svg=document.querySelector('.geo-map .map-svg');
    var bar=!!document.querySelector('.geo-map .mp-bar');
    var reg=svg.querySelectorAll('.mp-reg').length, res=svg.querySelectorAll('.mp-res').length;
    var maps0=document.querySelectorAll('.geo-map .map-svg').length;
    svg.querySelector('.mp-reg[data-k="P10"]').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    var dsvg=document.querySelector('.geo-map #gd-map-svg');
    return {bar:bar,reg:reg,res:res,maps0:maps0,k:_homePick,d:dsvg?dsvg.getAttribute('data-d'):'',
      cells:dsvg?dsvg.querySelectorAll('.gd-cell').length:0,exp:citiesOfProvince('P10').length,
      maps1:document.querySelectorAll('.map-svg').length,
      crumb:[].map.call(document.querySelectorAll('.pd-crumb button'),function(b){return b.textContent;}).join('>')};
  })()`);
  console.log("START", JSON.stringify(start));
  /* TD-21-4：入局页地图 0.20.x 起带 .mp-bar.mp-bar-entry（缩放与提示条），旧断言要求无工具条已过时 */
  console.log("START EXPECT", (start.bar && start.reg === 32 && start.maps0 === 1 && start.k === 'P10' && start.d === '1' &&
    start.cells === start.exp && start.maps1 === 1 && start.crumb === '全国>望海省') ? "OK" : "MISMATCH");

  console.log("V8MAP OK errors:", page.errors.length, page.errors.slice(0, 5).join(" | "));
  return true;
}
