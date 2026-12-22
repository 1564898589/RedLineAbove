// 体验打磨第二十二批：非按钮可点击元素（含 SVG 地图节点）的键盘可达性
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 600));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");

  const elig = `(function(){
    function native(tag){return tag==='button'||tag==='a'||tag==='input'||tag==='select'||tag==='textarea'||tag==='option'||tag==='summary'||tag==='label';}
    function eligible(el){
      var tag=el.tagName?el.tagName.toLowerCase():'';
      if(native(tag))return null;
      var cls=el.className&&typeof el.className==='string'?el.className:'';
      if(/\\b(overlay|hs-modal)\\b/.test(cls))return null;
      if(!el.getAttribute('onclick'))return null;
      var isSvg=!!(el.namespaceURI&&el.namespaceURI.indexOf('svg')>=0);
      if(isSvg&&(tag==='svg'||(tag==='rect'&&el.classList&&el.classList.contains('wm-sea'))))return null;
      if(!isSvg&&el.parentElement&&el.parentElement.closest('button,a,[tabindex="0"]'))return null;
      if(isSvg&&el.parentNode&&el.parentNode.closest&&el.parentNode.closest('button,a,[tabindex="0"]'))return null;
      var tx=(el.textContent||'').trim();
      if(!tx&&!el.hasAttribute('aria-label'))return null;
      return isSvg?'svg:'+tag:'html:'+tag+(cls?'.'+cls.trim().split(/\\s+/).slice(0,2).join('.'):'');
    }
    function scan(){
      var out={total:0,enh:0,svg:0,bad:[]};
      var els=document.body.querySelectorAll('[onclick]');
      for(var i=0;i<els.length;i++){
        var el=els[i],w=eligible(el);
        if(w===null)continue;
        out.total++;
        if(w.indexOf('svg:')===0)out.svg++;
        if(el.getAttribute('role')==='button'&&el.getAttribute('tabindex')==='0')out.enh++;
        else out.bad.push(w+'|role='+el.getAttribute('role')+'|tb='+el.getAttribute('tabindex'));
      }
      return out;
    }
    return {scan:scan,eligible:eligible};
  })()`;

  /* A. 开局页：公告折叠头可聚焦并用 Enter/空格切换 */
  const A = await page.eval(`(function(){
    var head=document.querySelector('.pn-head');
    var res={head:!!head,scan:(${elig}).scan()};
    if(head){
      res.kbd={tab:head.getAttribute('tabindex'),role:head.getAttribute('role')};
      head.focus();
      res.focused=document.activeElement===head;
      var o0=document.querySelector('.pn')&&document.querySelector('.pn').classList.contains('pn-open');
      head.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
      var h2=document.querySelector('.pn-head'),o1=document.querySelector('.pn')&&document.querySelector('.pn').classList.contains('pn-open');
      res.enter={before:o0,after:o1};
      if(h2){
        h2.focus();
        h2.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));
      }
      res.space={after:document.querySelector('.pn')?document.querySelector('.pn').classList.contains('pn-open'):null};
    }
    return res;
  })()`);
  chk(A.head && A.scan.bad.length === 0 && A.scan.total >= 1 && A.kbd && A.kbd.tab === "0" && A.kbd.role === "button" && A.focused
      && A.enter && A.enter.before !== A.enter.after && A.space && A.space.after === A.enter.before,
    "开局页公告头可聚焦且 Enter/空格均能键盘切换", A);

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");
  await sleep(50);

  /* B. 首页节奏切换 chip 可用空格切换 */
  const B = await page.eval(`(function(){
    closeScreen();render();
    var chip=document.querySelector('#app .pace-chip');
    if(!chip)return {err:'no-chip'};
    var before=paceKey();
    var res={before:before,kbd:{tab:chip.getAttribute('tabindex'),role:chip.getAttribute('role')}};
    chip.focus();
    res.focused=document.activeElement===chip;
    chip.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));
    res.after=paceKey();
    res.changed=res.after!==before;
    return res;
  })()`);
  chk(!B.err && B.kbd.tab === "0" && B.kbd.role === "button" && B.focused && B.changed,
    "首页节奏 chip 可聚焦且空格切换档位", B);

  /* C. 各屏（含地图 SVG）自动增强覆盖 */
  const screens = ["home", "news", "intl", "stock", "live", "globe", "worldarc", "history", "economy", "timeline", "policy", "map"];
  let total = 0, enh = 0, svgN = 0;
  const badAll = [], emptyScreens = [];
  for (const s of screens) {
    await page.eval(`(function(){try{closeScreen();G.screen=${JSON.stringify(s)};render();if(${JSON.stringify(s)}==='intl'&&HX.intl&&HX.intl.setView)HX.intl.setView('world');}catch(e){}return true;})()`);
    await sleep(25);
    const r = await page.eval(`(function(){return (${elig}).scan();})()`);
    total += r.total; enh += r.enh; svgN += r.svg;
    if (r.total === 0) emptyScreens.push(s);
    for (const x of r.bad) badAll.push({ screen: s, x });
    if (badAll.length > 5) break;
  }
  chk(total >= 20 && enh === total && svgN >= 5 && badAll.length === 0,
    "主要全屏页（含地图 SVG 节点）的非按钮可点击元素均具备 tabindex/role=button 与可访问名称", { total, enh, svgN, badN: badAll.length, bad: badAll.slice(0, 4), emptyScreens });

  /* D. 世界地图 SVG 国家节点 Enter 选中 */
  await page.eval("(function(){closeScreen();G.screen='intl';render();if(HX.intl&&HX.intl.setView)HX.intl.setView('world');return true;})()");
  await sleep(30);
  const D = await page.eval(`(function(){
    var nodes=document.querySelectorAll('#app .wm-svg g.nd[data-id][onclick]');
    var pick=null;
    for(var i=0;i<nodes.length;i++){if(nodes[i].getAttribute('data-id')!=='own'&&nodes[i].getAttribute('tabindex')==='0'){pick=nodes[i];break;}}
    if(!pick)return {err:'no-node',n:nodes.length};
    var id=pick.getAttribute('data-id');
    var res={n:nodes.length,id:id,role:pick.getAttribute('role'),tb:pick.getAttribute('tabindex'),label:(pick.getAttribute('aria-label')||'').slice(0,20)};
    pick.focus();
    res.focused=document.activeElement===pick;
    var before=document.getElementById('app').innerHTML.length;
    pick.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    res.changed=document.getElementById('app').innerHTML.length!==before;
    return res;
  })()`);
  chk(!D.err && D.n >= 5 && D.role === "button" && D.tb === "0" && D.label.length > 0 && D.focused && D.changed,
    "世界地图 SVG 国家节点可聚焦、有名称且 Enter 可选中", D);

  /* E. 全国地图省份 SVG 节点 Enter 切换选中 */
  await page.eval("(function(){closeScreen();G.screen='map';render();if(typeof mapGo==='function')mapGo(0);return true;})()");
  await sleep(30);
  const E = await page.eval(`(function(){
    var cur=(typeof mapSelGet==='function'&&mapSelGet().k)||'';
    var paths=document.querySelectorAll('#app .mp-reg[data-k][onclick]');
    var pick=null;
    for(var i=0;i<paths.length;i++){if(paths[i].getAttribute('data-k')!==cur&&paths[i].getAttribute('tabindex')==='0'){pick=paths[i];break;}}
    if(!pick)return {err:'no-prov',n:paths.length,cur:cur};
    var k=pick.getAttribute('data-k');
    var res={n:paths.length,k:k,cur:cur,role:pick.getAttribute('role'),tb:pick.getAttribute('tabindex'),label:(pick.getAttribute('aria-label')||'').slice(0,24)};
    pick.focus();
    res.focused=document.activeElement===pick;
    pick.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    res.after=(typeof mapSelGet==='function')?mapSelGet().k:null;
    return res;
  })()`);
  chk(!E.err && E.n >= 20 && E.role === "button" && E.tb === "0" && E.label.length > 0 && E.focused && E.after === E.k,
    "全国地图省份 SVG 区域可聚焦、有名称且 Enter 切换选中", E);

  /* F. 人物档案弹层内可点击元素也可聚焦 */
  const F = await page.eval(`(function(){
    closeScreen();G.screen='dossier';render();
    var npcs=(G.world.npcs||[]);
    if(!npcs.length)return {skipped:true};
    openPerson(npcs[0].id);
    var m=document.querySelector('.modal');
    if(!m)return {err:'no-modal'};
    var r=(${elig}).scan();
    closePerson();
    return r;
  })()`);
  chk(F.skipped || (!F.err && F.bad.length === 0 && F.total >= 0),
    "人物档案弹层内非按钮可点击元素具备 role/tabindex", F);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish22 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
